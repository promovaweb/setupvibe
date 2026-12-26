/**
 * HTTP API of the cloud-init of Proxmox VMs: the three operations, the field of
 * the guest detail, the generated configuration, the OpenAPI document and the
 * refusals, with no way in or out for the password (spec 0097, AC-016 to
 * AC-018).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = ["guest cloudinit drive", "guest cloudinit regenerate", "guest cloudinit set"];
// Made for the tests, from 32 equal bytes.
const KEY_A = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB luiz@notebook";
const KEY_B = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIC ci@build";
const PRINT_A = "SHA256:RXm/ruZ0eTzRXKwi1AQEDynB0VgHQ2ac9KPSFdf/YnA";
const FAKE_PASSWORD = "FAKE-PASSWORD-VALUE";
const DETAIL = "/api/v1/proxmox/casa/guests";
const VM = "/nodes/pve1/qemu/100";

const GUESTS = [
  { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" },
  { vmid: 110, type: "qemu", node: "pve1", name: "bare", status: "stopped" },
  { vmid: 200, type: "lxc", node: "pve1", name: "app01", status: "stopped" },
];
const CONFIGS: Record<string, Record<string, string>> = {
  100: {
    name: "web", scsi0: "local-lvm:vm-100-disk-0,size=32G", ide2: "local-lvm:vm-100-cloudinit,media=cdrom,size=4M", net0: "virtio=BC:24:11:AA:BB:CC,bridge=vmbr0", net1: "virtio=BC:24:11:AA:BB:CD,bridge=vmbr1",
    ciuser: "deploy", cipassword: FAKE_PASSWORD, sshkeys: encodeURIComponent(`${KEY_A}\n`), ipconfig0: "ip=192.168.1.10/24,gw=192.168.1.1", nameserver: "1.1.1.1",
  },
  110: { name: "bare", scsi0: "local-lvm:vm-110-disk-0,size=10G" },
  200: { hostname: "app01", rootfs: "local-lvm:vm-200-disk-0,size=8G" },
};
const DUMPS: Record<string, string> = { user: `#cloud-config\nuser: deploy\npassword: ${FAKE_PASSWORD}\n`, network: "version: 1\nconfig:\n", meta: "instance-id: 0123\n" };

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: Array<{ line: string; params: Record<string, string> }>;
/** The dump route of the server fails with this message. */
let dumpFailure: string | undefined;
const writes = () => requests.filter((r) => !r.line.startsWith("GET"));

const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  requests.push({ line: `${init.method} ${path}`, params });
  const ok = (data: unknown) => Response.json({ data });
  if (init.method === "PUT") return ok(null);
  if (init.method !== "GET") return ok("UPID:pve1:0001:0002:0003:qmconfig:100:root@pam:");
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/cluster/resources") return ok(params.type === "storage" ? [{ node: "pve1", storage: "local-lvm", content: "images,rootdir", plugintype: "dir", status: "available" }] : GUESTS);
  if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
  const [, id = "", what] = path.match(/^\/nodes\/pve1\/(?:qemu|lxc)\/(\d+)\/(.+)$/) ?? [];
  if (what === "status/current") return ok({ status: "stopped" });
  if (what === "config") return ok(CONFIGS[id]);
  if (what === "cloudinit") return ok([{ key: "ciuser", value: "deploy", pending: "admin" }, { key: "cipassword", value: FAKE_PASSWORD, pending: FAKE_PASSWORD }]);
  if (what === "cloudinit/dump") return dumpFailure === undefined ? ok(DUMPS[params.type!]) : Response.json({ data: null, message: dumpFailure }, { status: 500 });
  return Response.json({ message: `no route ${path}` }, { status: 500 });
};

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, fetch: pve, sleep: async () => {} })] } as Command;
  const { command, args, options, path } = parse(root, argv);
  return (await withEdition("server", () => command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
}

/** Executor that runs the registered command in this process and answers its envelope as `core/cli/index.ts` prints it. */
const realCommand: Executor = (argv, onLine) => {
  const done = (async () => {
    const write = process.stdout.write;
    // The run log prints its events straight to the output of the process.
    process.stdout.write = ((chunk: string | Uint8Array) => {
      for (const line of String(chunk).split("\n")) if (line.trim()) onLine(line);
      return true;
    }) as typeof process.stdout.write;
    let exitCode = 0;
    let envelope: unknown;
    try {
      const { code = 0, data, text } = await runCommand(argv.slice(1));
      exitCode = code;
      envelope = code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data } : { ok: true, data };
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      exitCode = e.code;
      envelope = { ok: false, error: e.toJSON() };
    } finally {
      process.stdout.write = write;
    }
    const stdout = JSON.stringify(envelope);
    onLine(stdout);
    return { exitCode, stdout };
  })();
  return { done, kill: () => {} };
};

async function start(edition: EditionId = "server", executor?: Executor) {
  fx = await startApiFixture({ edition, executor });
  addConnection({ name: "casa", url: "https://casa.example.com", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
}
const operate = (action: string, options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, { auth, vmid = "100" }: { auth?: "none"; vmid?: string } = {}) =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", "guest", "cloudinit", ...action.split(" ").filter(Boolean)], args: [vmid], options, ...extra }, ...(auth ? { auth } : {}) });
const read = (path: string, auth?: "none") => fx.call("GET", `${DETAIL}/${path}`, auth ? { auth } : {});

/** Plans and runs an operation, and returns it when it ends. */
async function execute(action: string, options: Record<string, unknown> = {}, vmid = "100") {
  const planned = await operate(action, options, {}, { vmid });
  expect(planned.json.data?.status, planned.text).toBe("planned");
  const run = await operate(action, options, { confirm: true, plan_id: planned.json.data.id }, { vmid });
  expect(run.status, run.text).toBe(202);
  const { id } = run.json.data;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status !== "running");
  return (await fx.call("GET", `/api/v1/operations/${id}`)).json.data;
}
/** Everything that the service keeps about the operations. */
const stored = () => JSON.stringify([fx.db.query("SELECT * FROM operations").all(), fx.db.query("SELECT * FROM operation_events").all()]);

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  requests = [];
  dumpFailure = undefined;
  Object.assign(proxmoxDeps, { fetch: pve, which: () => false });
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

describe("operations", () => {
  // SPECSFY: AC-016
  test("AC-016 the catalog takes the three writes, each one with a real plan, and neither the read nor the dump", () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path.includes("cloudinit"));
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
  });

  // SPECSFY: AC-016
  test("AC-016 each command answers 201 with its plan and writes nothing", async () => {
    await start("server", realCommand);
    for (const [action, vmid, options, plan] of [
      ["set", "100", { user: "admin" }, { changes: [{ field: "user", from: "deploy", to: "admin" }], regenerates: true }],
      ["drive", "110", { storage: "local-lvm" }, { action: "create", drive: "ide2", storage: "local-lvm" }],
      ["drive", "100", { remove: true }, { action: "remove", drive: "ide2", volume: "local-lvm:vm-100-cloudinit" }],
      ["regenerate", "100", {}, { drive: "ide2", pending: ["user", "password"] }],
    ] as const) {
      const reply = await operate(action, options, {}, { vmid });
      expect([reply.status, reply.json.data?.status], `${action} ${reply.text}`).toEqual([201, "planned"]);
      expect(reply.json.data.plan.data, action).toMatchObject({ dryRun: true, plan });
      expect(reply.text).not.toContain(FAKE_PASSWORD);
    }
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 the run saves the configuration and regenerates the image", async () => {
    await start("server", realCommand);
    const done = await execute("set", { user: "admin", nameserver: "" });
    expect(done.status, JSON.stringify(done.result)).toBe("succeeded");
    expect(done.result.data).toMatchObject({ changed: true, regenerated: true });
    expect(writes()).toEqual([{ line: `POST ${VM}/config`, params: { ciuser: "admin", delete: "nameserver" } }, { line: `PUT ${VM}/cloudinit`, params: {} }]);
    expect(`${JSON.stringify(done)}${stored()}`).not.toContain(FAKE_PASSWORD);
  });

  // SPECSFY: AC-016
  test("AC-016 a list goes to the command one value per line, and the plan counts the keys", async () => {
    await start("server", realCommand);
    const options = { "ssh-key": [KEY_A, KEY_B], ip: ["net0=dhcp", "net1="], ip6: "net0=auto" };
    const planned = await operate("set", options);
    expect(planned.json.data?.status, planned.text).toBe("planned");
    expect(planned.json.data.plan.data.plan.params).toMatchObject({ sshkeys: "(2 public keys)", ipconfig0: "ip=dhcp,ip6=auto" });
    await execute("set", options);
    expect(writes()[0]!.params).toMatchObject({ sshkeys: encodeURIComponent(`${KEY_A}\n${KEY_B}`), ipconfig0: "ip=dhcp,ip6=auto" });
  });

  // SPECSFY: AC-016
  test("AC-016 the options reach the command, with --yes", async () => {
    await start();
    for (const [action, options, argv] of [
      ["set", { user: "", nameserver: "", searchdomain: "", "clear-password": true, "no-regenerate": true }, ["--clear-password", "--nameserver=", "--no-regenerate", "--searchdomain=", "--user="]],
      ["set", { "ssh-key": [KEY_A, KEY_B], ip: ["net0=dhcp", "net1="], upgrade: "off" }, ["--ip", "net0=dhcp\nnet1=", "--ssh-key", `${KEY_A}\n${KEY_B}`, "--upgrade", "off"]],
      // The text of a stored operation can be sent again.
      ["set", { "ssh-key": `${KEY_A}\n${KEY_B}`, upgrade: false }, ["--ssh-key", `${KEY_A}\n${KEY_B}`, "--upgrade", "off"]],
      ["drive", { storage: "local-lvm", drive: "scsi1", remove: false }, ["--drive", "scsi1", "--storage", "local-lvm"]],
      ["regenerate", { connection: "casa" }, ["--connection", "casa"]],
    ] as const) {
      await execute(action, options);
      expect(fx.exec.realRuns().at(-1)!.argv.slice(2), action).toEqual(["guest", "cloudinit", action, "100", ...argv, "--yes", "--json"]);
    }
  });

  // SPECSFY: AC-016
  test("AC-016 the document describes the operations, the field of the detail and the generated configuration", () => {
    for (const edition of WITH) {
      const document = openApiDocument(edition);
      const paths = document.paths as Record<string, any>;
      const detail = paths["/api/v1/proxmox/{connection}/guests/{vmid}"].get;
      const { cloudInit } = detail.responses["200"].content["application/json"].schema.properties.data.properties.guest.properties;
      const { properties } = cloudInit.anyOf.find((s: { type: string }) => s.type === "object");
      for (const [name, property] of Object.entries(properties as Record<string, { description?: string }>)) expect(property.description, name).toBeTruthy();
      expect(Object.keys(properties)).toContain("passwordSet");
      for (const command of OPERATIONS) expect(detail.description, command).toContain(`proxmox ${command}`);
      const dump = paths["/api/v1/proxmox/{connection}/guests/{vmid}/cloudinit-dump"].get;
      const type = dump.parameters.find((p: { name: string }) => p.name === "type");
      expect([type.required, type.schema.enum]).toEqual([false, ["user", "network", "meta"]]);
      expect(dump.summary.length).toBeLessThanOrEqual(80);
      expect(dump.description).toContain("proxmox guest cloudinit dump");
      expect(Object.keys(dump.responses)).toEqual(expect.arrayContaining(["200", "400", "401", "404", "502"]));
      const option = paths["/api/v1/operations"].post.requestBody.content["application/json"].schema.properties.options.additionalProperties;
      expect(option.anyOf.map((s: { type: string }) => s.type)).toContain("array");
    }
  });
});

describe("reads", () => {
  // SPECSFY: AC-017
  test("AC-017 the detail of a VM brings its cloud-init, without the password", async () => {
    await start();
    const reply = await read("100");
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data.guest.cloudInit).toMatchObject({
      drive: { id: "ide2", volume: "local-lvm:vm-100-cloudinit", storage: "local-lvm" }, user: "deploy", passwordSet: true,
      sshKeys: [{ type: "ssh-ed25519", comment: "luiz@notebook", fingerprint: PRINT_A }],
      networks: [{ net: "net0", configured: true, ip: "192.168.1.10/24", gateway: "192.168.1.1" }, { net: "net1", configured: false }],
      nameserver: "1.1.1.1", pending: ["user", "password"],
    });
    expect(reply.text).not.toContain(FAKE_PASSWORD);
  });

  // SPECSFY: AC-017
  test("AC-017 a container has no cloud-init, and a VM without the drive has it null", async () => {
    await start();
    expect((await read("200")).json.data.guest.cloudInit).toBeNull();
    expect((await read("110")).json.data.guest.cloudInit).toMatchObject({ drive: null, user: null, passwordSet: false });
  });

  // SPECSFY: AC-017
  test("AC-017 the generated configuration comes with its type, the password masked and the data of the command", async () => {
    await start();
    for (const [query, type, text] of [["?type=user", "user", "#cloud-config\nuser: deploy\npassword: (oculta)\n"], ["", "user", "#cloud-config\nuser: deploy\npassword: (oculta)\n"], ["?type=network", "network", DUMPS.network], ["?type=meta", "meta", DUMPS.meta]] as const) {
      const reply = await read(`100/cloudinit-dump${query}`);
      expect(reply.status, reply.text).toBe(200);
      expect(reply.json.data, query).toMatchObject({ type, text });
      expect(reply.json.data).toEqual((await runCommand(["proxmox", "guest", "cloudinit", "dump", "100", "--type", type])).data);
      expect(reply.text).not.toContain(FAKE_PASSWORD);
    }
    expect(writes()).toEqual([]);
  });
});

describe("refusals", () => {
  // SPECSFY: AC-018
  test("AC-018 a drive without storage or remove, or with both, is 400 invalid_argument", async () => {
    await start();
    for (const options of [{}, { remove: false }, { drive: "ide2" }, { storage: "local-lvm", remove: true }]) {
      const reply = await operate("drive", options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], JSON.stringify(options)).toEqual([400, "invalid_argument", "--storage"]);
    }
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-018
  test("AC-018 the generated configuration refuses another type, a container and what does not exist", async () => {
    await start();
    for (const [path, status, code] of [
      ["100/cloudinit-dump?type=vendor", 400, "invalid_argument"], ["200/cloudinit-dump", 400, "invalid_argument"], ["abc/cloudinit-dump", 400, "invalid_argument"], ["999/cloudinit-dump", 404, "guest_not_found"],
    ] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code], `${path} ${reply.text}`).toEqual([status, code]);
    }
    const missing = await fx.call("GET", "/api/v1/proxmox/sumiu/guests/100/cloudinit-dump");
    expect([missing.status, missing.json.error.code]).toEqual([404, "connection_not_found"]);
    expect(requests.filter((r) => r.line.endsWith("/dump"))).toEqual([]);
  });

  // SPECSFY: AC-018
  test("AC-018 a failure of the server is 502, with any password in its message masked", async () => {
    await start();
    dumpFailure = `cannot generate: password: ${FAKE_PASSWORD}`;
    const reply = await read("100/cloudinit-dump");
    expect(reply.status, reply.text).toBe(502);
    expect(reply.text).not.toContain(FAKE_PASSWORD);
  });

  // SPECSFY: AC-018
  test("AC-018 without a session or a key everything is 401 and nothing runs", async () => {
    await start();
    for (const [action, options] of [["set", { user: "admin" }], ["drive", { remove: true }], ["regenerate", {}]] as const) {
      const reply = await operate(action, options, {}, { auth: "none" });
      expect([reply.status, reply.json.error.code], action).toEqual([401, "session_required"]);
    }
    const dump = await read("100/cloudinit-dump", "none");
    expect([dump.status, dump.json.error.code]).toEqual([401, "session_required"]);
    expect([fx.exec.runs, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-018
  // The text of a key that is not one cannot even look like it: the API never takes a path or a private key.
  test("AC-018 a key that only the command can refuse gives a failed plan, which cannot be run", async () => {
    await start("server", realCommand);
    const options = { "ssh-key": [KEY_A, `ssh-ed25519 ${"A".repeat(42)} broken`] };
    const reply = await operate("set", options);
    expect([reply.status, reply.json.data?.status, reply.json.data?.plan], reply.text).toEqual([201, "failed", null]);
    expect(reply.json.data.result.error).toMatchObject({ code: ExitCode.USAGE, message: expect.stringContaining("Key 2 is not an SSH public key") });
    const run = await operate("set", options, { confirm: true, plan_id: reply.json.data.id });
    expect([run.status, run.json.error.code]).toEqual([409, "plan_mismatch"]);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-018
  test("AC-018 a private key, a path, an empty list and a list in another option are 400, without the value", async () => {
    await start();
    for (const [options, option] of [
      [{ "ssh-key": "-----BEGIN OPENSSH PRIVATE KEY----- FAKEBODY" }, "--ssh-key"], [{ "ssh-key": [KEY_A, "/root/.ssh/FAKEBODY"] }, "--ssh-key"], [{ "ssh-key": [] }, "--ssh-key"], [{ "ssh-key": true }, "--ssh-key"],
      [{ ip: [] }, "--ip"], [{ ip: ["net0=dhcp", 5] }, "--ip"], [{ ip: ["net0=dhcp", ""] }, "--ip"], [{ ip6: true }, "--ip6"],
      [{ user: ["FAKEBODY"] }, "--user"], [{ nameserver: ["1.1.1.1"] }, "--nameserver"],
    ] as const) {
      const reply = await operate("set", options as Record<string, unknown>);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], JSON.stringify(options)).toEqual([400, "invalid_argument", option]);
      expect(reply.text).not.toContain("FAKEBODY");
    }
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-018
  test("AC-018 a password is 400 invalid_argument in the three operations, and its value stays nowhere", async () => {
    await start();
    for (const action of ["set", "drive", "regenerate"]) {
      for (const name of ["password", "cipassword", "--password"]) {
        const reply = await operate(action, { [name]: FAKE_PASSWORD });
        expect([reply.status, reply.json.error?.code], `${action} ${name}`).toEqual([400, "invalid_argument"]);
        expect(reply.text).not.toContain(FAKE_PASSWORD);
      }
    }
    const body = await operate("set", { user: "admin" }, { password: FAKE_PASSWORD });
    const query = await read(`100/cloudinit-dump?password=${FAKE_PASSWORD}`);
    for (const reply of [body, query]) expect([reply.status, reply.text.includes(FAKE_PASSWORD)]).toEqual([400, false]);
    expect(fx.exec.runs).toEqual([]);
    expect(stored()).not.toContain(FAKE_PASSWORD);
  });

  // SPECSFY: AC-018
  test("AC-018 an option of another command, the read, the dump and an edition without Proxmox are refused", async () => {
    await start();
    for (const [action, options, option] of [["set", { user: "a", storage: "local-lvm" }, "--storage"], ["drive", { remove: true, user: "a" }, "--user"], ["regenerate", { force: true }, "--force"]] as const) {
      const reply = await operate(action, options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], action).toEqual([400, "unknown_option", option]);
    }
    for (const action of ["", "dump"]) {
      const reply = await operate(action);
      expect([reply.status, reply.json.error?.code], action).toEqual([403, "command_not_allowed"]);
    }
    for (const edition of WITHOUT) expect(operationCatalog(edition).filter((e) => e.path[0] === "proxmox"), edition).toEqual([]);
    expect(fx.exec.runs).toEqual([]);
  });
});
