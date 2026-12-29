/**
 * What changes a Proxmox node: services, list of packages, DNS, time zone and
 * power, with their protections, through the commands and the real parser, over
 * a fake API and a fake pvesh (spec 0106, AC-005 to AC-011).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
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
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

type Row = Record<string, any>;
const UPID = "UPID:pve1:0001A2B3:0C0D0E0F:676E9A00:srvrestart:chrony:root@pam:";
const service = (name: string, state = "running", more: Row = {}): Row => ({ service: name, name, desc: `The ${name}`, state, "active-state": state === "running" ? "active" : "inactive", "unit-state": "enabled", ...more });

/** A cluster of three nodes, all online; the connection goes to pve1. */
function cluster() {
  const self = {
    online: { pve1: 1, pve2: 1, pve3: 1 } as Record<string, number>,
    clustered: true,
    services: ["chrony", "pveproxy", "pvedaemon", "pve-cluster", "corosync", "sshd"].map((s) => service(s)) as Row[],
    updates: [
      { Package: "pve-manager", OldVersion: "8.3.2", Version: "8.3.3", Origin: "Proxmox" },
      { Package: "proxmox-kernel-6.8", OldVersion: "6.8.12-4", Version: "6.8.12-11", Origin: "Proxmox" },
    ] as Row[],
    enterprise: 0,
    dns: { dns1: "192.0.2.53", dns2: "192.0.2.54", search: "casa.lan" } as Row,
    timezone: "UTC",
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" }, { vmid: 101, type: "lxc", name: "dns", status: "running", node: "pve1" },
      { vmid: 102, type: "qemu", name: "off", status: "stopped", node: "pve1" }, { vmid: 200, type: "qemu", name: "other", status: "running", node: "pve2" },
    ] as Row[],
    ha: [] as Row[],
    options: { mac_prefix: "BC:24:11" } as Row,
    exitstatus: "OK",
    taskLog: ["starting apt-get update"] as string[],
    /** Refusals by `METHOD path`; a function answers by itself. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; form: Row }>,
    sent: () => self.calls.filter((c) => c.method !== "GET").map((c) => [`${c.method} ${c.path}`, c.form]),
    handle(method: string, path: string, form: Row): Response {
      self.calls.push({ method, path, form });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (method === "PUT") return ok(null);
      // Proxmox answers the power of a node with nothing, not with a task.
      if (method === "POST") return ok(path.endsWith("/status") ? null : UPID);
      const names = self.clustered ? Object.keys(self.online) : ["pve1"];
      if (path === "/nodes") return ok(names.map((node) => ({ node, status: self.online[node] ? "online" : "offline" })));
      if (path === "/cluster/status") {
        return ok([
          ...(self.clustered ? [{ type: "cluster", name: "casa", quorate: 1, nodes: 3 }] : []),
          ...names.map((name, i) => ({ type: "node", name, nodeid: i + 1, ip: `192.0.2.1${i}`, local: name === "pve1" ? 1 : 0, online: self.online[name] })),
        ]);
      }
      if (path === "/cluster/config/nodes") return ok(names.map((name, i) => ({ name, nodeid: i + 1, quorum_votes: "1", ring0_addr: `192.0.2.1${i}` })));
      if (path === "/cluster/resources") return ok(self.guests);
      if (path === "/cluster/options") return ok(self.options);
      if (path === "/cluster/ha/resources") return ok(self.ha);
      if (path === "/cluster/ha/status/current") return ok([]);
      if (path === "/access/permissions") return ok({ [form.path]: { "VM.Audit": 1 } });
      if (/\/tasks\/UPID[^/]*\/status$/.test(path)) return ok({ status: "stopped", exitstatus: self.exitstatus });
      if (/\/tasks\/UPID[^/]*\/log$/.test(path)) return ok(self.taskLog.map((t, i) => ({ n: i + 1, t })));
      switch (path.replace(/^\/nodes\/pve\d\//, "")) {
        case "services": return ok(self.services);
        case "apt/update": return ok(self.updates);
        case "apt/repositories": return ok({ files: [{ path: "/etc/apt/sources.list", repositories: [{ Types: ["deb"], URIs: ["https://enterprise.proxmox.com/debian/pve"], Suites: ["bookworm"], Components: ["pve-enterprise"], Enabled: self.enterprise }] }] });
        case "subscription": return ok({ status: "notfound" });
        case "tasks": return ok([]);
        case "dns": return ok(self.dns);
        case "time": return ok({ timezone: self.timezone, time: 1_798_372_800, localtime: 1_798_372_800 });
      }
      if (method === "GET" && /\/(qemu|lxc)\/\d+\/config$/.test(path)) return ok({ digest: "x" });
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-node-write-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  addConnection({ name: "no", local: true }, { db, which: () => true });
  pve = cluster();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const METHODS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };

/** `setupvibe proxmox node <argv>`, from the parser to the result. */
async function on(connection: "casa" | "no", argv: string[]) {
  const fake = pve;
  const root = createProxmoxCommand({
    db, isRoot: () => true, clock: () => 0, sleep: async () => {},
    run: async (command) => {
      const [, verb, path, ...rest] = command;
      const form: Row = {};
      for (let i = 0; i < rest.length; i += 2) if (rest[i] !== "--output-format") form[rest[i]!.replace(/^--?/, "")] = rest[i + 1];
      const body = (await fake.handle(METHODS[verb!]!, path!, form).json()) as { data: unknown; message?: string };
      return body.message ? { code: 2, stdout: "", stderr: body.message } : { code: 0, stdout: JSON.stringify(body.data), stderr: "" };
    },
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return fake.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
    },
  });
  try {
    const { command, args, options, path } = parse(root, ["node", ...argv, "--connection", connection]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}
const api = (...argv: string[]) => on("casa", argv);

/** Refused with the message and without a write. */
async function refused(argv: string[], message: RegExp, code: ExitCode = ExitCode.USAGE, connection: "casa" | "no" = "casa") {
  const r = await on(connection, argv);
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.sent()).toEqual([]);
  return r;
}
const stateOf = (name: string, state: string) => Object.assign(pve.services.find((s) => s.name === name)!, service(name, state));

describe("proxmox node service", () => {
  // SPECSFY: AC-005
  test("AC-005 the plan shows the service, its state and the request, and sends nothing", async () => {
    const r = await api("service", "restart", "chrony", "--node", "pve1", "--dry-run");
    expect(r.data.plan).toMatchObject({ node: "pve1", action: "restart", service: { name: "chrony", state: "running", essential: false } });
    for (const part of ["The chrony", "running", "POST /nodes/pve1/services/chrony/restart"]) expect(r.text).toContain(part);
    expect(pve.sent()).toEqual([]);
    await refused(["service", "restart", "chrony", "--node", "pve1"], /needs confirmation.*--yes/);
  });

  // SPECSFY: AC-005
  test("AC-005 restart sends the request and follows the task", async () => {
    const r = await api("service", "restart", "chrony", "--node", "pve1", "--yes");
    expect(r.data).toMatchObject({ changed: true, upid: UPID, exitStatus: "OK" });
    expect(pve.sent()).toEqual([["POST /nodes/pve1/services/chrony/restart", {}]]);
    pve.exitstatus = "command failed";
    expect(await api("service", "restart", "chrony", "--node", "pve1", "--yes")).toMatchObject({ code: ExitCode.NETWORK_OR_API, text: expect.stringContaining("command failed") });
  });

  // SPECSFY: AC-005
  test("AC-005 start, stop and reload", async () => {
    await api("service", "stop", "chrony", "--node", "pve1", "--yes");
    await api("service", "reload", "chrony", "--node", "pve1", "--yes");
    stateOf("chrony", "dead");
    await api("service", "start", "chrony", "--node", "pve1", "--yes");
    expect(pve.sent().map(([request]) => request)).toEqual(["stop", "reload", "start"].map((a) => `POST /nodes/pve1/services/chrony/${a}`));
  });

  // SPECSFY: AC-005
  test("AC-005 a service already as asked is told, without a request", async () => {
    const r = await api("service", "start", "chrony", "--node", "pve1", "--yes");
    expect(r).toMatchObject({ code: 0, data: { changed: false }, text: expect.stringMatching(/already running/) });
    stateOf("chrony", "dead");
    expect((await api("service", "stop", "chrony", "--node", "pve1", "--yes")).text).toMatch(/already stopped/);
    // Proxmox would do nothing, and say that it worked.
    await refused(["service", "reload", "chrony", "--node", "pve1", "--yes"], /not running.*start/);
  });

  // SPECSFY: AC-006
  test("AC-006 an essential service is never stopped, with any option or connection", async () => {
    for (const name of ["pveproxy", "pvedaemon", "pve-cluster", "corosync", "sshd"]) {
      await refused(["service", "stop", name, "--node", "pve1", "--yes", "--allow-essential"], /never stops.*connection.*node console/);
    }
    pve.services.push(service("ssh"));
    await refused(["service", "stop", "ssh", "--node", "pve1", "--yes"], /never stops/);
    await refused(["service", "stop", "pveproxy", "--node", "pve1", "--dry-run"], /never stops/);
    await refused(["service", "stop", "pveproxy", "--node", "pve2", "--yes"], /never stops/, ExitCode.USAGE, "no");
  });

  // SPECSFY: AC-006
  test("AC-006 its restart and its reload ask for --allow-essential, and the plan warns", async () => {
    await refused(["service", "restart", "pveproxy", "--node", "pve1", "--yes"], /--allow-essential/);
    await refused(["service", "reload", "sshd", "--node", "pve1", "--yes"], /--allow-essential/);
    const plan = await api("service", "restart", "pveproxy", "--node", "pve1", "--dry-run");
    expect(plan.data.plan.refusal).toMatch(/--allow-essential/);
    expect(plan.text).toMatch(/! .*connection may drop/);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-006
  test("AC-006 with --allow-essential it is sent, and losing the task is no failure", async () => {
    expect(await api("service", "restart", "pveproxy", "--node", "pve1", "--allow-essential", "--yes")).toMatchObject({ code: 0, data: { changed: true, exitStatus: "OK" } });
    pve.fail[`GET /nodes/pve1/tasks/${UPID}/status`] = { status: 500, message: "no such cluster" };
    const r = await api("service", "restart", "pve-cluster", "--node", "pve1", "--allow-essential", "--yes");
    expect(r).toMatchObject({ code: 0, data: { changed: true, followed: false }, text: expect.stringMatching(/could not be followed/) });
    expect(pve.sent()).toHaveLength(2);
  });
});

describe("proxmox node update", () => {
  // SPECSFY: AC-007
  test("AC-007 refresh sends the request, follows the task and tells how many wait", async () => {
    expect((await api("update", "refresh", "pve1", "--dry-run")).text).toContain("POST /nodes/pve1/apt/update");
    expect(pve.sent()).toEqual([]);
    const r = await api("update", "refresh", "pve1", "--yes");
    expect(pve.sent()).toEqual([["POST /nodes/pve1/apt/update", {}]]);
    expect(r.data).toMatchObject({ changed: true, pending: 2, exitStatus: "OK" });
    expect(r.text).toMatch(/2 updates/);
  });

  // SPECSFY: AC-007
  test("AC-007 the guide has the packages, the kernel, the machines that are on and the command", async () => {
    const r = await api("update", "plan", "pve1");
    expect(r.data.guide).toMatchObject({ updates: [{ package: "proxmox-kernel-6.8" }, { package: "pve-manager" }], kernel: "6.8.12-11", reboot: true, guests: [{ vmid: 100, name: "web" }, { vmid: 101, name: "dns" }], command: "apt update && apt dist-upgrade" });
    for (const part of ["pve-manager", "6.8.12-11", "100", "101", "apt update && apt dist-upgrade", "proxmox node console pve1"]) expect(r.text).toContain(part);
    pve.updates = [];
    expect((await api("update", "plan", "pve1")).text).toMatch(/up to date/);
  });

  // SPECSFY: AC-007
  test("AC-007 the guide never sends a write, with any option", async () => {
    for (const more of [[], ["--json"], ["--yes"], ["-y"], ["--dry-run"], ["--force"], ["--confirm-name", "pve1"], ["--allow-essential"]]) {
      for (const connection of ["casa", "no"] as const) {
        const r = await on(connection, ["update", "plan", "pve1", ...more]);
        // An option it does not have is refused; the others only read.
        expect(r.code).toBe(!more.length || more[0] === "--json" ? 0 : ExitCode.USAGE);
      }
    }
    expect(pve.calls.length).toBeGreaterThan(0);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 an enterprise repository without subscription is told, with how to change it", async () => {
    pve.enterprise = 1;
    expect((await api("update", "plan", "pve1")).text).toMatch(/enterprise.*fails.*no-subscription/is);
    expect((await api("update", "refresh", "pve1", "--dry-run")).text).toMatch(/! .*enterprise/);
    // The task only tells the code: the reason is in its log.
    pve.exitstatus = "command 'apt-get update' failed: exit code 100";
    pve.taskLog = ["Hit:1 http://deb.debian.org", "Err:2 https://bob:hunter2@enterprise.proxmox.com/debian/pve", "E: Failed to fetch InRelease 401 Unauthorized", "TASK ERROR: x"];
    const r = await api("update", "refresh", "pve1", "--yes");
    expect(r).toMatchObject({ code: ExitCode.NETWORK_OR_API, text: expect.stringMatching(/exit code 100.*401 Unauthorized/s) });
    expect(r.all).not.toContain("hunter2");
  });
});

describe("proxmox node dns and time", () => {
  const change = ["dns", "set", "pve1", "--server", "1.1.1.1", "--server", "9.9.9.9", "--search", "nova.lan"];

  // SPECSFY: AC-008
  test("AC-008 the plan of the DNS has the present and the new value of each field", async () => {
    const r = await api(...change, "--dry-run");
    expect(r.data.plan.changes).toEqual([{ field: "servers", current: "192.0.2.53, 192.0.2.54", next: "1.1.1.1, 9.9.9.9" }, { field: "search", current: "casa.lan", next: "nova.lan" }]);
    for (const part of ["192.0.2.53", "1.1.1.1", "casa.lan", "nova.lan"]) expect(r.text).toContain(part);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-008
  test("AC-008 the DNS is sent whole, because Proxmox erases what does not come", async () => {
    await api(...change, "--yes");
    await api("dns", "set", "pve1", "--server", "1.1.1.1", "--yes");
    await api("dns", "set", "pve1", "--search", "nova.lan", "--yes");
    delete pve.dns.search;
    await api("dns", "set", "pve1", "--server", "2001:db8::1", "--yes");
    expect(pve.sent()).toEqual([
      ["PUT /nodes/pve1/dns", { dns1: "1.1.1.1", dns2: "9.9.9.9", search: "nova.lan" }], ["PUT /nodes/pve1/dns", { dns1: "1.1.1.1", search: "casa.lan" }],
      ["PUT /nodes/pve1/dns", { dns1: "192.0.2.53", dns2: "192.0.2.54", search: "nova.lan" }], ["PUT /nodes/pve1/dns", { dns1: "2001:db8::1", search: "" }],
    ]);
  });

  // SPECSFY: AC-008
  test("AC-008 the time zone", async () => {
    const plan = await api("time", "set", "pve1", "--timezone", "America/Sao_Paulo", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "timezone", current: "UTC", next: "America/Sao_Paulo" }]);
    expect(pve.sent()).toEqual([]);
    await api("time", "set", "pve1", "--timezone", "America/Sao_Paulo", "--yes");
    expect(pve.sent()).toEqual([["PUT /nodes/pve1/time", { timezone: "America/Sao_Paulo" }]]);
  });

  // SPECSFY: AC-008
  test("AC-008 the same values are told, and nothing is sent", async () => {
    const dns = await api("dns", "set", "pve1", "--server", "192.0.2.53", "--server", "192.0.2.54", "--search", "casa.lan", "--yes");
    expect(dns).toMatchObject({ code: 0, data: { changed: false }, text: expect.stringMatching(/already/) });
    expect(await api("time", "set", "pve1", "--timezone", "UTC", "--yes")).toMatchObject({ code: 0, data: { changed: false } });
    expect(pve.sent()).toEqual([]);
  });
});

describe("proxmox node power", () => {
  // SPECSFY: AC-009
  test("AC-009 the plan has the machines that are on, what happens to them, the quorum and the connection", async () => {
    const r = await api("power", "reboot", "pve1", "--dry-run");
    expect(r.data.plan).toMatchObject({ node: "pve1", action: "reboot", guests: [{ vmid: 100, name: "web", type: "vm" }, { vmid: 101, name: "dns", type: "lxc" }], quorum: { clustered: true, total: 3, needed: 2, after: 2, kept: true }, connection: "casa", throughNode: true, refusal: null });
    for (const part of ["100 (web)", "101 (dns)", "shuts", "2 of 3 votes", "connection", "POST /nodes/pve1/status"]) expect(r.text).toContain(part);
    expect(r.text).not.toContain("102");
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 reboot and shutdown are sent with the name of the node", async () => {
    expect((await api("power", "reboot", "pve1", "--confirm-name", "pve1")).code).toBe(0);
    expect((await api("power", "shutdown", "pve2", "--confirm-name", "pve2")).code).toBe(0);
    expect(pve.sent()).toEqual([["POST /nodes/pve1/status", { command: "reboot" }], ["POST /nodes/pve2/status", { command: "shutdown" }]]);
  });

  // SPECSFY: AC-009
  test("AC-009 --yes alone is refused and tells the option that is missing", async () => {
    await refused(["power", "reboot", "pve1", "--yes"], /--confirm-name pve1/);
    await refused(["power", "shutdown", "pve1"], /--confirm-name pve1/);
    await refused(["power", "shutdown", "pve1", "--yes"], /--confirm-name pve1/, ExitCode.USAGE, "no");
  });

  // SPECSFY: AC-009
  test("AC-009 machines in the high availability follow its policy", async () => {
    pve.ha = [{ sid: "vm:100", state: "started" }];
    const reboot = await api("power", "reboot", "pve1", "--dry-run");
    expect(reboot.data.plan).toMatchObject({ haPolicy: "conditional", guests: [{ vmid: 100, ha: true }, { vmid: 101, ha: false }] });
    expect(reboot.text).toMatch(/frozen/);
    expect((await api("power", "shutdown", "pve1", "--dry-run")).text).toMatch(/another node/);
    pve.options.ha = { shutdown_policy: "migrate" };
    expect((await api("power", "reboot", "pve1", "--dry-run")).text).toMatch(/moved to another node/);
  });

  // SPECSFY: AC-010
  test("AC-010 losing the quorum is refused without --allow-quorum-loss", async () => {
    pve.online.pve3 = 0;
    await refused(["power", "reboot", "pve2", "--confirm-name", "pve2"], /without quorum.*--allow-quorum-loss/);
    const plan = await api("power", "reboot", "pve2", "--dry-run");
    expect(plan.data.plan).toMatchObject({ quorum: { kept: false, total: 2, after: 1, needed: 2 }, refusal: expect.stringContaining("--allow-quorum-loss") });
    // The option does not take the place of the name.
    await refused(["power", "reboot", "pve2", "--allow-quorum-loss", "--yes"], /--confirm-name pve2/);
    expect((await api("power", "reboot", "pve2", "--confirm-name", "pve2", "--allow-quorum-loss")).code).toBe(0);
    expect(pve.sent()).toHaveLength(1);
  });

  // SPECSFY: AC-010
  test("AC-010 without the quorum known nothing is sent, and a node alone has none to lose", async () => {
    pve.fail["GET /cluster/status"] = { status: 403, message: "Permission check failed" };
    await refused(["power", "reboot", "pve2", "--confirm-name", "pve2"], /Sys\.Audit on \//, ExitCode.PERMISSION);
    pve.fail = {};
    pve.clustered = false;
    const r = await api("power", "reboot", "pve1", "--confirm-name", "pve1");
    expect(r).toMatchObject({ code: 0, data: { plan: { quorum: { clustered: false, kept: true }, refusal: null } } });
  });

  // SPECSFY: AC-010
  test("AC-010 the node of the connection is told, and the command does not wait", async () => {
    const plan = await api("power", "reboot", "pve1", "--dry-run");
    expect(plan.text).toMatch(/! .*connection casa goes through pve1/);
    const before = pve.calls.length;
    const r = await api("power", "reboot", "pve1", "--confirm-name", "pve1");
    expect(r.data).toMatchObject({ changed: true, followed: false });
    expect(r.text).toMatch(/not wait/);
    // The write is the last request.
    expect(pve.calls.slice(before).at(-1)!.method).toBe("POST");
    expect((await api("power", "reboot", "pve2", "--dry-run")).data.plan.throughNode).toBe(false);
  });

  // SPECSFY: AC-010
  test("AC-010 a local connection tells that this machine goes down", async () => {
    const r = await on("no", ["power", "shutdown", "pve1", "--dry-run"]);
    expect(r.data.plan).toMatchObject({ throughNode: true, thisMachine: true });
    expect(r.text).toMatch(/! .*this machine, where SetupVibe runs/);
    expect((await on("no", ["power", "reboot", "pve2", "--dry-run"])).data.plan.thisMachine).toBe(false);
  });

  // SPECSFY: AC-010
  test("AC-010 a node without machines on says so", async () => {
    pve.guests = pve.guests.filter((g) => g.vmid === 102);
    expect((await api("power", "reboot", "pve1", "--dry-run")).text).toMatch(/no machine is on/);
  });
});

describe("proxmox node: values refused before a write", () => {
  // SPECSFY: AC-011
  test("AC-011 service, node and action that do not exist", async () => {
    await refused(["service", "restart", "nada", "--node", "pve1", "--yes"], /"nada".*chrony/, ExitCode.NOT_FOUND);
    await refused(["service", "restart", "chrony", "--node", "nada", "--yes"], /"nada".*pve1/, ExitCode.NOT_FOUND);
    expect(() => parse(createProxmoxCommand({ db }), ["node", "power", "hibernate", "pve1"])).toThrow(/hibernate/);
    await refused(["update", "refresh", "nada", "--yes"], /"nada"/, ExitCode.NOT_FOUND);
    // With more than one node, it has to be named.
    await refused(["service", "restart", "chrony", "--yes"], /--node.*pve1, pve2, pve3/);
  });

  // SPECSFY: AC-011
  test("AC-011 DNS and time zone are checked before any request", async () => {
    const server = (...ips: string[]) => ["dns", "set", "pve1", ...ips.flatMap((ip) => ["--server", ip]), "--yes"];
    await refused(server("999.1.1.1"), /address.*999\.1\.1\.1/);
    await refused(server("fe80::1%eth0"), /address/);
    await refused(server("0.0.0.0"), /address/);
    await refused(server("1.1.1.1", "2.2.2.2", "3.3.3.3", "4.4.4.4"), /three/);
    await refused(server("1.1.1.1", "1.1.1.1"), /twice/);
    await refused(["dns", "set", "pve1", "--search", "casa lan", "--yes"], /domain.*casa lan/);
    await refused(["dns", "set", "pve1", "--yes"], /nothing to change/i);
    await refused(["time", "set", "pve1", "--timezone", "Marte/Olimpo", "--yes"], /time zone.*Marte\/Olimpo/);
    await refused(["time", "set", "pve1", "--timezone", "america/sao_paulo", "--yes"], /America\/Sao_Paulo/);
    await refused(["time", "set", "pve1", "--yes"], /--timezone/);
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 the name of another node does not confirm, and an offline node is refused", async () => {
    await refused(["power", "reboot", "pve1", "--confirm-name", "pve2", "--yes"], /--confirm-name pve1/);
    pve.online.pve3 = 0;
    await refused(["power", "reboot", "pve3", "--confirm-name", "pve3", "--allow-quorum-loss"], /offline/, ExitCode.NETWORK_OR_API);
  });

  // SPECSFY: AC-011
  test("AC-011 the error of Proxmox comes whole, masked and with the privilege", async () => {
    pve.fail["PUT /nodes/pve1/dns"] = { status: 500, message: "cannot write resolv.conf: password=hunter2" };
    const dns = await api("dns", "set", "pve1", "--server", "1.1.1.1", "--yes");
    expect(dns).toMatchObject({ code: ExitCode.NETWORK_OR_API, text: expect.stringContaining("cannot write resolv.conf") });
    expect(dns.all).not.toContain("hunter2");
    for (const [path, argv, privilege] of [
      ["POST /nodes/pve1/services/chrony/restart", ["service", "restart", "chrony", "--node", "pve1", "--yes"], "Sys.Modify on /nodes/pve1"],
      ["POST /nodes/pve1/status", ["power", "reboot", "pve1", "--confirm-name", "pve1"], "Sys.PowerMgmt on /nodes/pve1"],
    ] as Array<[string, string[], string]>) {
      pve.fail[path] = { status: 403, message: "Permission check failed" };
      expect(await api(...argv)).toMatchObject({ code: ExitCode.PERMISSION, text: expect.stringContaining(privilege) });
    }
  });
});
