/**
 * Changes of the cluster of Proxmox: options of the datacenter, resources and
 * groups of the high availability, and what Proxmox lets only root@pam do
 * (create a cluster, join one and remove a node), through the commands and the
 * real parser, over a fake API and a fake pvesh (spec 0103, AC-005 to AC-011).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
const PASSWORD = "S3nha-Do/Outro&Nó!";
const PROXY_PASSWORD = "Pr0xy-S3nha!";
const FINGERPRINT = Array.from({ length: 32 }, () => "AB").join(":");
const UPID = "UPID:pve1:0000AAAA:0000BBBB:676E0000:clustercreate:lab:root@pam:";
let home: string;
let db: Database;
let pve: ReturnType<typeof server>;

type Row = Record<string, any>;

function server() {
  const self = {
    status: [
      { type: "cluster", id: "cluster", name: "lab", nodes: 3, version: 5, quorate: 1 },
      { type: "node", name: "pve1", nodeid: 1, ip: "10.10.0.11", local: 1, online: 1 },
      { type: "node", name: "pve2", nodeid: 2, ip: "10.10.0.12", local: 0, online: 1 },
      { type: "node", name: "pve3", nodeid: 3, local: 0, online: 0 },
    ] as Row[],
    corosync: ["pve1", "pve2", "pve3"].map((name, i) => ({ name, node: name, nodeid: String(i + 1), quorum_votes: "1", ring0_addr: `10.10.0.1${i + 1}` })) as Row[],
    options: { mac_prefix: "BC:24:11", description: "", migration: { type: "secure", network: "10.0.0.0/8" }, email_from: "pve@example.com" } as Row,
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" },
      { vmid: 101, type: "lxc", node: "pve2", name: "dns", status: "stopped" },
      { vmid: 102, type: "qemu", node: "pve2", name: "banco", status: "running" },
      { vmid: 103, type: "qemu", node: "pve3", name: "antiga", status: "running" },
      { vmid: 900, type: "qemu", node: "pve1", name: "modelo", status: "stopped", template: 1 },
    ] as Row[],
    resources: [{ sid: "vm:102", type: "vm", state: "started", group: "restrito", max_restart: 1, comment: "Banco", digest: "d1" }] as Row[],
    groups: [
      { group: "principal", type: "group", nodes: "pve1:2,pve2:1", digest: "g1" },
      { group: "restrito", type: "group", nodes: "pve1,pve2", restricted: 1, comment: "Só estes", digest: "g1" },
    ] as Row[],
    moved: { sid: "vm:102", "requested-node": "pve1" } as Row | null,
    rules: false,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; form: Record<string, string> }>,
    argv: [] as string[],
    /** Writes as `METHOD path` and form, without the digest. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map(({ method, path, form: { digest: _, ...form } }) => [`${method} ${path}`, form]),
    handle(method: string, path: string, form: Record<string, string>): Response {
      self.calls.push({ method, path, form });
      const ok = (data: unknown = null) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      const online = (name: string) => self.status.some((s) => s.name === name && s.type === "node" && s.online);
      if (path === "/nodes") return ok(self.status.filter((s) => s.type === "node").map((s) => ({ node: s.name, status: online(s.name) ? "online" : "offline" })));
      if (path === "/cluster/resources") return ok(self.guests);
      if (path === "/cluster/status") return ok(self.status);
      if (path === "/cluster/config/nodes") return ok(self.corosync);
      if (path === "/cluster/config/join") return ok({ preferred_node: "pve1", config_digest: "x", totem: { cluster_name: "lab", secauth: "on" }, nodelist: [
        { name: "pve1", nodeid: "1", quorum_votes: "1", ring0_addr: "10.10.0.11", pve_addr: "10.10.0.11", pve_fp: FINGERPRINT },
        { name: "pve2", nodeid: "2", quorum_votes: "1", ring0_addr: "10.10.0.12", pve_addr: "10.10.0.12", pve_fp: FINGERPRINT.replace("AB", "CD") },
      ] });
      if (path === "/cluster/config" && method === "POST") return ok(UPID);
      if (path === `/nodes/pve1/tasks/${UPID}/status`) return ok({ status: "stopped", exitstatus: "OK" });
      if (path.startsWith("/cluster/config/nodes/") && method === "DELETE") return ok();
      if (path === "/cluster/options") return ok(method === "GET" ? self.options : null);
      if (path === "/cluster/ha/status/current") return ok([{ type: "quorum", node: "pve1", status: "OK", quorate: 1 }, ...self.resources.map((r) => ({ type: "service", sid: r.sid, node: "pve2", state: "started" }))]);
      if (path === "/cluster/ha/groups" && method === "GET" && self.rules) return Response.json({ data: null, message: "cannot index groups: ha groups have been migrated to rules" }, { status: 500 });
      if (path === "/cluster/ha/groups") return ok(method === "GET" ? self.groups : null);
      if (path === "/cluster/ha/resources") return ok(method === "GET" ? self.resources : null);
      if (/^\/cluster\/ha\/resources\/[^/]+\/(migrate|relocate)$/.test(path)) return ok(self.moved);
      if (/^\/cluster\/ha\/(resources|groups)\/[^/]+$/.test(path) && method !== "GET") return ok();
      if (method === "GET" && /\/(qemu|lxc)\/\d+\/config$/.test(path)) return ok({ digest: "x" });
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

/** A server alone and without machines, which can create a cluster or join one. */
const alone = () => {
  pve.status = [{ type: "node", name: "pve1", nodeid: 0, ip: "10.10.0.11", local: 1, online: 1 }];
  pve.guests = [];
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-cluster-write-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000", insecure: true }, { db });
  addConnection({ name: "no", local: true }, { db, which: () => true });
  pve = server();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };

/** `setupvibe proxmox <argv> --connection <connection>`, from the parser to the result. */
async function on(connection: "casa" | "no", argv: string[]) {
  const fake = pve;
  const root = createProxmoxCommand({
    db, isRoot: () => true,
    run: async (command) => {
      fake.argv.push(command.join(" "));
      const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
      const body = (await fake.handle(VERBS[command[1]!]!, command[2]!, form).json()) as { data: unknown; message?: string };
      return body.message ? { code: 2, stdout: "", stderr: body.message } : { code: 0, stdout: JSON.stringify(body.data), stderr: "" };
    },
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return fake.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
    },
  });
  try {
    const { command, args, options, path } = parse(root, [...argv, "--connection", connection]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}
const api = (...argv: string[]) => on("casa", argv);
const local = (...argv: string[]) => on("no", argv);

/** Refused with the message and without another write. */
async function refused(argv: string[], message: RegExp, code: ExitCode = ExitCode.USAGE, connection: "casa" | "no" = "casa") {
  const before = pve.sent().length;
  const r = await on(connection, argv);
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.sent()).toHaveLength(before);
  return r;
}

/** Refused without even a read: Proxmox would not take it from this connection. */
async function refusedAtOnce(argv: string[], message: RegExp, connection: "casa" | "no") {
  const before = pve.calls.length;
  const r = await refused(argv, message, ExitCode.USAGE, connection);
  expect(pve.calls).toHaveLength(before);
  return r;
}

const filesText = () => readdirSync(home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");

/** A secret is in no output, no file, no request and no argument of a process. */
function expectHidden(secret: string, ...results: Array<{ all: string }>) {
  const everything = [...results.map((r) => r.all), filesText(), JSON.stringify(pve.calls), ...pve.argv].join("\n");
  for (const form of [secret, encodeURIComponent(secret), new URLSearchParams({ p: secret }).toString().slice(2)]) expect(everything).not.toContain(form);
}

describe("proxmox cluster options set", () => {
  const MIGRATION = ["cluster", "options", "set", "--migration-network", "10.10.0.0/24", "--migration-type", "insecure"];

  // SPECSFY: AC-005
  test("AC-005 the plan shows the present and the new value, and writes nothing", async () => {
    const plan = await api(...MIGRATION, "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "migrationType", current: "secure", next: "insecure" }, { field: "migrationNetwork", current: "10.0.0.0/8", next: "10.10.0.0/24" }]);
    expect(plan.text).toContain("10.0.0.0/8 → 10.10.0.0/24");
    expect(plan.text).toMatch(/! .*insecure.*not encrypted/i);
    expect(pve.sent()).toEqual([]);
    await refused(MIGRATION, /needs confirmation.*--yes/);
  });

  // SPECSFY: AC-005
  test("AC-005 sends the migration as Proxmox writes it, keeping the part that was not mentioned", async () => {
    await api("cluster", "options", "set", "--migration-network", "10.10.0.0/24", "--migration-type", "secure", "--yes");
    await api("cluster", "options", "set", "--migration-type", "insecure", "--yes");
    delete pve.options.migration;
    await api("cluster", "options", "set", "--migration-network", "fd00::/64", "--yes");
    expect(pve.sent()).toEqual([
      ["PUT /cluster/options", { migration: "type=secure,network=10.10.0.0/24" }],
      ["PUT /cluster/options", { migration: "type=insecure,network=10.0.0.0/8" }],
      ["PUT /cluster/options", { migration: "type=secure,network=fd00::/64" }],
    ]);
  });

  // SPECSFY: AC-005
  test("AC-005 every other option goes with its name in Proxmox", async () => {
    const r = await api("cluster", "options", "set", "--keyboard", "pt-br", "--language", "pt_BR", "--console", "xtermjs", "--bwlimit", "default=1000,migration=2000", "--mac-prefix", "bc:24:12", "--email-from", "a@example.com",
      "--http-proxy", "http://proxy.example.com:3128", "--ha-shutdown-policy", "migrate", "--description", "Lab\nda sede", "--max-workers", "8", "--yes");
    expect(r.code).toBe(0);
    expect(pve.sent()).toEqual([["PUT /cluster/options", {
      keyboard: "pt-br", language: "pt_BR", console: "xtermjs", bwlimit: "default=1000,migration=2000", mac_prefix: "BC:24:12", email_from: "a@example.com", http_proxy: "http://proxy.example.com:3128",
      ha: "shutdown_policy=migrate", description: "Lab\nda sede", max_workers: "8",
    }]]);
  });

  // SPECSFY: AC-005
  test("AC-005 an empty value takes the option out", async () => {
    pve.options.ha = { shutdown_policy: "freeze" };
    const plan = await api("cluster", "options", "set", "--email-from=", "--dry-run");
    expect(plan.text).toMatch(/pve@example\.com → root@<node> \(default\)/);
    await api("cluster", "options", "set", "--email-from=", "--yes");
    await api("cluster", "options", "set", "--migration-network=", "--ha-shutdown-policy=", "--yes");
    await api("cluster", "options", "set", "--migration-network=", "--migration-type=", "--yes");
    expect(pve.sent()).toEqual([
      ["PUT /cluster/options", { delete: "email_from" }],
      ["PUT /cluster/options", { migration: "type=secure", delete: "ha" }],
      ["PUT /cluster/options", { delete: "migration" }],
    ]);
  });

  // SPECSFY: AC-005
  test("AC-005 the same values change nothing and are not sent", async () => {
    const r = await api("cluster", "options", "set", "--email-from", "pve@example.com", "--migration-type", "secure", "--mac-prefix", "bc:24:11", "--console=", "--yes");
    expect(r).toMatchObject({ code: 0, data: { changed: false } });
    expect(r.text).toMatch(/nothing to do/);
    expect(pve.sent()).toEqual([]);
    await refused(["cluster", "options", "set", "--yes"], /Nothing to change/);
  });
});

describe("proxmox ha resource add and remove", () => {
  const ADD = ["ha", "resource", "add", "100", "--group", "principal", "--max-restart", "2"];

  // SPECSFY: AC-006
  test("AC-006 the plan shows the machine, the group, the state and the limits", async () => {
    const plan = await api(...ADD, "--dry-run");
    expect(plan.data.plan).toMatchObject({ sid: "vm:100", vmid: 100, name: "web", state: "started", group: "principal", maxRestart: 2, maxRelocate: 1, method: "POST", path: "/cluster/ha/resources" });
    for (const part of ["vm:100", "web", "principal", "started", "2"]) expect(plan.text).toContain(part);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-006
  test("AC-006 sends the sid, the group and the limit; a container is ct", async () => {
    const r = await api(...ADD, "--yes", "--json");
    expect(r.data).toMatchObject({ changed: true, plan: { sid: "vm:100" } });
    const plan = await api("ha", "resource", "add", "101", "--dry-run");
    expect(plan.text).toMatch(/! .*starts it/);
    await api("ha", "resource", "add", "101", "--state", "stopped", "--max-relocate", "0", "--comment", "DNS", "--yes");
    expect(pve.sent()).toEqual([
      ["POST /cluster/ha/resources", { sid: "vm:100", group: "principal", max_restart: "2" }],
      ["POST /cluster/ha/resources", { sid: "ct:101", state: "stopped", max_relocate: "0", comment: "DNS" }],
    ]);
  });

  // SPECSFY: AC-006
  test("AC-006 a template and a machine already there are refused", async () => {
    await refused(["ha", "resource", "add", "900", "--yes"], /900.*template/);
    await refused(["ha", "resource", "add", "102", "--yes"], /102 is already in the high availability/);
  });

  // SPECSFY: AC-006
  test("AC-006 taking it out leaves the machine as it is", async () => {
    const plan = await api("ha", "resource", "remove", "102", "--dry-run");
    expect(plan.text).toMatch(/! .*stays as it is.*no longer watched/i);
    expect(pve.sent()).toEqual([]);
    await api("ha", "resource", "remove", "102", "--yes");
    expect(pve.sent()).toEqual([["DELETE /cluster/ha/resources/vm:102", {}]]);
    await refused(["ha", "resource", "remove", "100", "--yes"], /100 is not in the high availability/, ExitCode.NOT_FOUND);
  });
});

describe("proxmox ha resource set, migrate and relocate", () => {
  // SPECSFY: AC-007
  test("AC-007 stopped and disabled say that the machine is turned off", async () => {
    for (const state of ["stopped", "disabled"]) {
      const plan = await api("ha", "resource", "set", "102", "--state", state, "--dry-run");
      expect(plan.data.plan.changes).toEqual([{ field: "state", current: "started", next: state }]);
      expect(plan.text).toMatch(/! .*turns the machine off/);
    }
    await api("ha", "resource", "set", "102", "--state", "stopped", "--yes");
    expect(pve.sent()).toEqual([["PUT /cluster/ha/resources/vm:102", { state: "stopped" }]]);
    expect(pve.calls.at(-1)!.form.digest).toBe("d1");
  });

  // SPECSFY: AC-007
  test("AC-007 the other values: empty takes them out and the same ones are not sent", async () => {
    await api("ha", "resource", "set", "102", "--group=", "--comment=", "--max-relocate", "3", "--yes");
    expect(pve.sent()).toEqual([["PUT /cluster/ha/resources/vm:102", { max_relocate: "3", delete: "group,comment" }]]);
    expect((await api("ha", "resource", "set", "102", "--state", "started", "--max-restart", "1", "--yes")).text).toMatch(/nothing to do/);
    expect(pve.sent()).toHaveLength(1);
    await refused(["ha", "resource", "set", "102", "--yes"], /Nothing to change/);
  });

  // SPECSFY: AC-007
  test("AC-007 migrate and relocate send the node; the second one says that it stops", async () => {
    pve.moved = { sid: "vm:102", "requested-node": "pve1", "comigrated-resources": ["vm:100"] };
    const done = await api("ha", "resource", "migrate", "102", "--target", "pve1", "--yes");
    expect(done.data).toMatchObject({ changed: true, comigrated: ["vm:100"], blocking: [] });
    expect(done.text).toMatch(/asked.*vm:100.*ha resource show 102/is);
    const plan = await api("ha", "resource", "relocate", "102", "--target", "pve1", "--dry-run");
    expect(plan.text).toMatch(/! .*turned off.*started again on pve1/);
    // Older versions answer without a body.
    pve.moved = null;
    expect((await api("ha", "resource", "relocate", "102", "--target", "pve1", "--yes")).code).toBe(0);
    expect(pve.sent()).toEqual([["POST /cluster/ha/resources/vm:102/migrate", { node: "pve1" }], ["POST /cluster/ha/resources/vm:102/relocate", { node: "pve1" }]]);
  });

  // SPECSFY: AC-007
  test("AC-007 a target that cannot take it is refused, with the nodes of a restricted group", async () => {
    pve.status[3]!.online = 1;
    await refused(["ha", "resource", "migrate", "102", "--target", "pve3", "--yes"], /restrito.*restricted.*pve1, pve2/);
    await refused(["ha", "resource", "migrate", "102", "--target", "pve2", "--yes"], /already on pve2/);
    await refused(["ha", "resource", "relocate", "102", "--target", "pve9", "--yes"], /No node "pve9".*pve1, pve2, pve3/, ExitCode.NOT_FOUND);
    await refused(["ha", "resource", "migrate", "102", "--yes"], /--target/);
    pve.status[1]!.online = 0;
    await refused(["ha", "resource", "migrate", "102", "--target", "pve1", "--yes"], /pve1 is offline/, ExitCode.NETWORK_OR_API);
  });

  // SPECSFY: AC-007
  test("AC-007 a move that another resource blocks ends as a failure", async () => {
    pve.moved = { sid: "vm:102", "requested-node": "pve1", "blocking-resources": [{ sid: "vm:100", cause: "resource-affinity" }] };
    const r = await api("ha", "resource", "migrate", "102", "--target", "pve1", "--yes");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toMatch(/blocked.*vm:100 \(resource-affinity\)/);
  });
});

describe("proxmox ha group", () => {
  // SPECSFY: AC-008
  test("AC-008 creates with the nodes, the priorities and restricted", async () => {
    const create = ["ha", "group", "create", "novo", "--nodes", "pve1:2, pve2:1", "--restricted"];
    expect((await api(...create, "--dry-run")).data.plan).toMatchObject({ group: "novo", nodes: [{ node: "pve1", priority: 2 }, { node: "pve2", priority: 1 }], restricted: true, nofailback: false });
    await api(...create, "--yes");
    await api("ha", "group", "create", "outro", "--nodes", "pve3", "--nofailback", "--comment", "Reserva", "--yes");
    expect(pve.sent()).toEqual([
      ["POST /cluster/ha/groups", { group: "novo", nodes: "pve1:2,pve2:1", restricted: "1" }],
      ["POST /cluster/ha/groups", { group: "outro", nodes: "pve3", nofailback: "1", comment: "Reserva" }],
    ]);
  });

  // SPECSFY: AC-008
  test("AC-008 the plan of a change shows the present and the new nodes", async () => {
    const plan = await api("ha", "group", "set", "principal", "--nodes", "pve1:2,pve2:1,pve3", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "nodes", current: "pve1:2,pve2:1", next: "pve1:2,pve2:1,pve3" }]);
    expect(plan.text).toContain("pve1:2,pve2:1 → pve1:2,pve2:1,pve3");
    await api("ha", "group", "set", "restrito", "--no-restricted", "--comment=", "--yes");
    expect(pve.sent()).toEqual([["PUT /cluster/ha/groups/restrito", { restricted: "0", delete: "comment" }]]);
    expect((await api("ha", "group", "set", "principal", "--nodes", "pve2:1,pve1:2", "--yes")).text).toMatch(/nothing to do/);
  });

  // SPECSFY: AC-008
  test("AC-008 a group in use is not removed, and says by what", async () => {
    await refused(["ha", "group", "remove", "restrito", "--yes"], /restrito is used by vm:102/);
    await api("ha", "group", "remove", "principal", "--yes");
    expect(pve.sent()).toEqual([["DELETE /cluster/ha/groups/principal", {}]]);
  });

  // SPECSFY: AC-008
  test("AC-008 an unknown node, a repeated one and a bad name are refused", async () => {
    await refused(["ha", "group", "create", "novo", "--nodes", "pve1,pve9", "--yes"], /No node "pve9".*pve1, pve2, pve3/, ExitCode.NOT_FOUND);
    await refused(["ha", "group", "create", "novo", "--nodes", "pve1:1,pve1:2", "--yes"], /pve1.*twice/);
    await refused(["ha", "group", "create", "novo", "--nodes", "pve1:alta", "--yes"], /Invalid --nodes/);
    await refused(["ha", "group", "create", "novo", "--yes"], /--nodes/);
    await refused(["ha", "group", "create", "1x", "--nodes", "pve1", "--yes"], /Invalid group name "1x"/);
    await refused(["ha", "group", "create", "principal", "--nodes", "pve1", "--yes"], /principal already exists/);
  });

  // SPECSFY: AC-008
  test("AC-008 a server with rules in place of groups refuses the group commands and --group", async () => {
    pve.rules = true;
    delete pve.resources[0]!.group;
    for (const argv of [["group", "create", "novo", "--nodes", "pve1"], ["group", "set", "principal", "--restricted"], ["group", "remove", "principal"], ["resource", "add", "100", "--group", "principal"]]) await refused(["ha", ...argv, "--yes"], /no longer has groups.*rules/i);
    await api("ha", "resource", "add", "100", "--yes");
    await api("ha", "resource", "migrate", "102", "--target", "pve1", "--yes");
    expect(pve.sent()).toHaveLength(2);
  });
});

describe("proxmox cluster create", () => {
  const CREATE = ["cluster", "create", "lab", "--link0", "10.10.0.11"];

  // SPECSFY: AC-009
  test("AC-009 the plan shows the name, the link and what cannot be undone, on both kinds of connection", async () => {
    alone();
    const plan = await local(...CREATE, "--dry-run");
    expect(plan.data.plan).toMatchObject({ name: "lab", node: "pve1", links: ["10.10.0.11"], refusal: null, method: "POST", path: "/cluster/config" });
    for (const part of ["lab", "10.10.0.11"]) expect(plan.text).toContain(part);
    expect(plan.text).toMatch(/! .*name cannot be changed.*services of the cluster are started/i);
    const remote = await api(...CREATE, "--dry-run");
    expect(remote.data.plan.refusal).toMatch(/root@pam/);
    expect(remote.text).toMatch(/pvecm create lab --link0 10\.10\.0\.11/);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 through pvesh it creates and follows the task, with the name typed again", async () => {
    alone();
    await refused([...CREATE, "--yes"], /--confirm-name lab/, ExitCode.USAGE, "no");
    await refused([...CREATE, "--confirm-name", "lib", "--yes"], /--confirm-name lab/, ExitCode.USAGE, "no");
    await refused([...CREATE, "--confirm-name", "lab"], /--yes/, ExitCode.USAGE, "no");
    const r = await local(...CREATE, "--confirm-name", "lab", "--yes");
    expect(r).toMatchObject({ code: 0, data: { changed: true, upid: UPID, exitStatus: "OK" } });
    expect(pve.sent()).toEqual([["POST /cluster/config", { clustername: "lab", link0: "10.10.0.11" }]]);
  });

  // SPECSFY: AC-009
  test("AC-009 Proxmox takes it from no API token: refused before any request, with the pvecm command", async () => {
    alone();
    await refusedAtOnce([...CREATE, "--confirm-name", "lab", "--yes"], /only root@pam itself.*API token.*pvecm create lab --link0 10\.10\.0\.11/, "casa");
  });

  // SPECSFY: AC-009
  test("AC-009 a server already in a cluster and a bad name are refused", async () => {
    await refused([...CREATE, "--confirm-name", "lab", "--yes"], /already in the cluster lab/, ExitCode.USAGE, "no");
    alone();
    for (const name of ["lab_1", "lab-", "laboratorio-da-sede"]) await refusedAtOnce(["cluster", "create", name, "--confirm-name", name, "--yes"], /Invalid cluster name.*15/, "no");
    await refusedAtOnce(["cluster", "create", "lab", "--link0", "nada", "--yes"], /Invalid --link0/, "no");
  });
});

describe("proxmox cluster join", () => {
  const JOIN = ["cluster", "join", "--hostname", "10.10.0.11", "--fingerprint", FINGERPRINT];

  // SPECSFY: AC-010
  test("AC-010 join-info has the address, the fingerprint and the nodes, and no secret", async () => {
    const r = await api("cluster", "join-info");
    expect(r.data.join).toEqual({ cluster: "lab", node: "pve1", address: "10.10.0.11", fingerprint: FINGERPRINT, nodes: [
      { name: "pve1", id: 1, address: "10.10.0.11", fingerprint: FINGERPRINT, votes: 1 }, { name: "pve2", id: 2, address: "10.10.0.12", fingerprint: FINGERPRINT.replace("AB", "CD"), votes: 1 },
    ] });
    expect(r.text).toContain(`pvecm add 10.10.0.11 --fingerprint ${FINGERPRINT}`);
    expect(r.all).not.toMatch(/totem|secauth|password=/);
    pve.fail["GET /cluster/config/join"] = { status: 424, message: "node is not in a cluster, no join info available!" };
    await refused(["cluster", "join-info"], /not in a cluster.*cluster create/s, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-010
  test("AC-010 the plan has the host, the fingerprint, the link, every warning and the pvecm command", async () => {
    alone();
    for (const run of [api, local]) {
      const plan = await run(...JOIN, "--link0", "10.10.0.14", "--dry-run");
      expect(plan.code).toBe(0);
      expect(plan.data.plan).toMatchObject({ node: "pve1", hostname: "10.10.0.11", fingerprint: FINGERPRINT, links: ["10.10.0.14"], guests: [], method: "POST", path: "/cluster/config/join" });
      expect(plan.data.plan.params).toEqual({ hostname: "10.10.0.11", fingerprint: FINGERPRINT, link0: "10.10.0.14" });
      expect(plan.text).toMatch(/! .*must have no machine.*replaced by the one of the cluster.*connection .*drops/is);
      expect(plan.text).toContain(`pvecm add 10.10.0.11 --fingerprint ${FINGERPRINT} --link0 10.10.0.14`);
    }
    expect(pve.sent()).toEqual([]);
    await refused(["cluster", "join", "--hostname", "10.10.0.11", "--fingerprint", "AA:BB", "--dry-run"], /Invalid --fingerprint.*SHA-256/);
    await refused(["cluster", "join", "--hostname", "https://10.10.0.11", "--fingerprint", FINGERPRINT, "--dry-run"], /Invalid --hostname/);
  });

  // SPECSFY: AC-010
  test("AC-010 it is never sent: refused before any request, with the reason and the pvecm command", async () => {
    alone();
    for (const argv of [JOIN, [...JOIN, "--yes"]]) {
      await refusedAtOnce(argv, /only root@pam itself.*API token.*pvecm add 10\.10\.0\.11 --fingerprint AB:/, "casa");
      await refusedAtOnce(argv, /pvesh.*argument.*pvecm add 10\.10\.0\.11 --fingerprint AB:/, "no");
    }
  });

  // SPECSFY: AC-010
  test("AC-010 the plan warns about the machines of the node, and one already in a cluster cannot join", async () => {
    await refused([...JOIN, "--dry-run"], /already in the cluster lab/);
    const guests = pve.guests;
    alone();
    pve.guests = guests.slice(0, 1);
    const plan = await api(...JOIN, "--dry-run");
    expect(plan.data.plan.guests).toEqual([{ vmid: 100, name: "web" }]);
    expect(plan.text).toMatch(/! pve1 must have no machine, and it has 100: back them up and remove them first/);
  });

  // SPECSFY: AC-010
  test("AC-010 no option takes a password or a typed name: refused as unknown, without repeating the value", async () => {
    alone();
    const { command } = parse(createProxmoxCommand({ db }), ["cluster", "join", "--help"]);
    expect(command.options!.map((o) => o.name)).toEqual(["--connection", "--hostname", "--fingerprint", "--link0", "--link1", "--yes", "--dry-run"]);
    expect(JSON.stringify(command.options)).not.toContain("password");
    const results = [];
    for (const argv of [["--password", PASSWORD], [`--password=${PASSWORD}`], ["--password-stdin"], [`--password-stdin=${PASSWORD}`], ["--password-env", PASSWORD]]) {
      results.push(await refusedAtOnce([...JOIN, ...argv, "--dry-run"], /Unknown option: --password/, "casa"));
    }
    await refusedAtOnce([...JOIN, "--confirm-node", "pve1"], /Unknown option: --confirm-node/, "casa");
    expectHidden(PASSWORD, ...results);
  });
});

describe("proxmox cluster node remove", () => {
  const REMOVE = ["cluster", "node", "remove", "pve3", "--confirm-node", "pve3"];

  // SPECSFY: AC-011
  test("AC-011 removes an offline node, and says what it never does again and what is lost", async () => {
    const plan = await local("cluster", "node", "remove", "pve3", "--dry-run");
    expect(plan.data.plan).toMatchObject({ removed: "pve3", guests: [{ vmid: 103, name: "antiga" }], votes: { expected: 2, total: 2, needed: 2 }, refusal: null, method: "DELETE", path: "/cluster/config/nodes/pve3" });
    expect(plan.text).toMatch(/! .*never be turned on again in the same network.*103.*configuration is lost/s);
    const r = await local(...REMOVE, "--yes");
    expect(r.code).toBe(0);
    expect(r.text).toMatch(/never be turned on again/);
    expect(pve.sent()).toEqual([["DELETE /cluster/config/nodes/pve3", {}]]);
  });

  // SPECSFY: AC-011
  test("AC-011 Proxmox takes it from no API token: refused before any request, with the pvecm command", async () => {
    await refusedAtOnce([...REMOVE, "--yes"], /only root@pam itself.*API token.*pvecm delnode pve3/, "casa");
    expect((await api("cluster", "node", "remove", "pve3", "--dry-run")).text).toContain("pvecm delnode pve3");
  });

  // SPECSFY: AC-011
  test("AC-011 a node that is on, the one of the connection, an unknown one and a missing name", async () => {
    const remove = (node: string) => ["cluster", "node", "remove", node, "--confirm-node", node, "--yes"];
    await refused(remove("pve2"), /pve2 is online: turn it off/, ExitCode.USAGE, "no");
    await refused(remove("pve1"), /pve1 is the node of this connection/, ExitCode.USAGE, "no");
    await refused(remove("pve9"), /No node "pve9".*pve1, pve2, pve3/, ExitCode.NOT_FOUND, "no");
    await refused(["cluster", "node", "remove", "pve3", "--yes"], /--confirm-node pve3/, ExitCode.USAGE, "no");
    alone();
    await refused(remove("pve3"), /not in a cluster/, ExitCode.USAGE, "no");
  });

  // SPECSFY: AC-011
  test("AC-011 the cluster must have quorum, before and after", async () => {
    pve.status = pve.status.filter((s) => s.name !== "pve2");
    pve.corosync = pve.corosync.filter((s) => s.name !== "pve2");
    pve.status[0]!.quorate = 0;
    await refused([...REMOVE, "--yes"], /no quorum/, ExitCode.USAGE, "no");
    // `pvecm expected 1` gives quorum by hand: the votes that stay still do not make it.
    pve = server();
    pve.status[2]!.online = 0;
    pve.corosync[1]!.quorum_votes = "3";
    await refused([...REMOVE, "--yes"], /would have no quorum: 1 of 4 votes.*3/, ExitCode.USAGE, "no");
  });
});

describe("values refused before anything is sent", () => {
  // SPECSFY: AC-011
  test("AC-011 options with a bad value", async () => {
    const set = (...argv: string[]) => ["cluster", "options", "set", ...argv, "--yes"];
    for (const [argv, message] of [
      [["--migration-type", "rapido"], /Invalid --migration-type "rapido".*secure, insecure/], [["--migration-network", "nada"], /Invalid --migration-network "nada"/], [["--migration-network", "10.0.0.0/40"], /Invalid --migration-network/],
      [["--console", "applet"], /Invalid --console/], [["--keyboard", "xx"], /Invalid --keyboard/], [["--language", "xx"], /Invalid --language/], [["--bwlimit", "tudo=1"], /Invalid --bwlimit/], [["--bwlimit", "clone=1,clone=2"], /Invalid --bwlimit/],
      [["--mac-prefix", "01:00:5E"], /Invalid --mac-prefix/], [["--email-from", "nada"], /Invalid --email-from/], [["--ha-shutdown-policy", "nada"], /Invalid --ha-shutdown-policy/], [["--max-workers", "0"], /Invalid --max-workers/],
      [["--http-proxy", "https://proxy.example.com"], /Invalid --http-proxy/], [["--description", "x".repeat(65537)], /Invalid --description/],
    ] as Array<[string[], RegExp]>) await refused(set(...argv), message);
    const results = [];
    for (const url of [`http://ana:${PROXY_PASSWORD}@proxy.example.com:3128`, `ana:${PROXY_PASSWORD}@proxy`]) results.push(await refused(set("--http-proxy", url), /--http-proxy does not take a user and a password/));
    expectHidden(PROXY_PASSWORD, ...results);
    // Without Sys.Audit the present values are not known, and half of the migration could be lost.
    pve.options = { console: "html5" };
    await refused(set("--migration-type", "insecure"), /Sys\.Audit on \//, ExitCode.PERMISSION);
  });

  // SPECSFY: AC-011
  test("AC-011 resources with a bad value", async () => {
    await refused(["ha", "resource", "add", "999", "--yes"], /No VM or container 999/, ExitCode.NOT_FOUND);
    await refused(["ha", "resource", "add", "100", "--group", "nada", "--yes"], /No group "nada".*principal, restrito/, ExitCode.NOT_FOUND);
    await refused(["ha", "resource", "set", "102", "--state", "talvez", "--yes"], /Invalid --state "talvez".*started, stopped, disabled, ignored/);
    await refused(["ha", "resource", "add", "100", "--max-restart", "-1", "--yes"], /--max-restart/);
    await refused(["ha", "resource", "set", "102", "--max-relocate", "muitos", "--yes"], /Invalid --max-relocate/);
    await refused(["ha", "resource", "add", "100", "--comment", "a\nb", "--yes"], /Invalid --comment/);
  });

  // SPECSFY: AC-011
  test("AC-011 the message of Proxmox comes whole, with secrets masked, and a 403 names the privilege", async () => {
    pve.fail["POST /cluster/ha/resources"] = { status: 500, message: `cannot lock: proxy http://ana:${PROXY_PASSWORD}@proxy.example.com, password=${PROXY_PASSWORD} refused` };
    const r = await api("ha", "resource", "add", "100", "--yes", "--json");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toMatch(/cannot lock: proxy http:\/\/\*\*\*@proxy\.example\.com, password=\*\*\*/);
    expectHidden(PROXY_PASSWORD, r);
    pve.fail["PUT /cluster/options"] = { status: 403, message: "Permission check failed" };
    expect(await api("cluster", "options", "set", "--max-workers", "2", "--yes")).toMatchObject({ code: ExitCode.PERMISSION, text: expect.stringContaining("Sys.Modify on /") });
    pve.fail["DELETE /cluster/ha/groups/principal"] = { status: 403, message: "Permission check failed" };
    expect(await api("ha", "group", "remove", "principal", "--yes")).toMatchObject({ code: ExitCode.PERMISSION, text: expect.stringContaining("Sys.Console on /") });
  });
});
