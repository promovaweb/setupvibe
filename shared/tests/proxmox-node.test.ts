/**
 * Reads of a Proxmox node: state, services, updates, DNS, time, certificates,
 * system log and tasks, through the commands and the real parser, over a fake
 * API (spec 0106, AC-001 to AC-004).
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
const NOW = new Date("2026-12-27T12:00:00Z");
const EPOCH = NOW.getTime() / 1000;
const DAY = 86_400;
const upid = (type: string, id = "", user = "root@pam", node = "pve1") => `UPID:${node}:0001A2B3:0C0D0E0F:676E9A00:${type}:${id}:${user}:`;
const FAILED = upid("vzdump", "100");
const CURSOR = "s=0a1b2c;i=1f;b=9d8e;m=1;t=2;x=3";

/** pve1 is online and has everything to read; pve2 is offline. */
function cluster() {
  const self = {
    status: {
      pveversion: "pve-manager/8.3.2/3e76eec21c4a14a7", uptime: "90061", cpu: 0.25, loadavg: ["0.50", "0.40", "0.30"],
      kversion: "Linux 6.8.12-4-pve #1 SMP", "current-kernel": { release: "6.8.12-4-pve", sysname: "Linux" }, "boot-info": { mode: "efi", secureboot: 1 },
      cpuinfo: { model: "AMD EPYC", sockets: 1, cores: 8, cpus: "16" }, memory: { used: 4000, total: 16000, free: 12000 }, swap: { used: 0, total: 8000 }, rootfs: { used: 30, total: 100, avail: 65 },
    } as Row,
    versions: [
      { Package: "proxmox-ve", CurrentState: "Installed", RunningKernel: "6.8.12-4-pve" },
      { Package: "proxmox-kernel-6.8.12-4-pve-signed", CurrentState: "Installed" },
      { Package: "proxmox-kernel-6.8.12-10-pve-signed", CurrentState: "Installed" },
      { Package: "proxmox-kernel-6.8", CurrentState: "Installed" },
    ] as Row[],
    subscription: { status: "notfound", message: "There is no subscription key", serverid: "SERVER-ID-1", key: "pve2c-secretkey" } as Row,
    repositories: {
      files: [{ path: "/etc/apt/sources.list.d/pve-enterprise.list", repositories: [
        { Types: ["deb"], URIs: ["https://enterprise.proxmox.com/debian/pve"], Suites: ["bookworm"], Components: ["pve-enterprise"], Enabled: 1 },
        { Types: ["deb"], URIs: ["https://bob:hunter2@mirror.example.com/debian"], Suites: ["bookworm"], Components: ["main"], Enabled: 0 },
      ] }],
      errors: [],
    } as Row,
    services: [
      { service: "pveproxy", name: "pveproxy", desc: "PVE API Proxy Server", state: "running", "active-state": "active", "unit-state": "enabled" },
      { service: "chrony", name: "chrony", desc: "chrony, an NTP client/server", state: "dead", "active-state": "inactive", "unit-state": "disabled" },
      { service: "postfix", name: "postfix", desc: "Postfix", state: "failed", "active-state": "failed", "unit-state": "enabled" },
      ...["pvedaemon", "pve-cluster", "corosync", "sshd"].map((s) => ({ service: s, name: s, desc: s, state: "running", "active-state": "active", "unit-state": "enabled" })),
    ] as Row[],
    updates: [
      { Package: "pve-manager", Title: "Proxmox VE", OldVersion: "8.3.2", Version: "8.3.3", Origin: "Proxmox" },
      { Package: "proxmox-kernel-6.8", Title: "Latest kernel", OldVersion: "6.8.12-4", Version: "6.8.12-11", Origin: "Proxmox" },
      { Package: "libnew", Title: "New one", Version: "1.0", Origin: "Debian" },
    ] as Row[],
    changelog: "pve-manager (8.3.3) bookworm; urgency=medium\n\n  * fix the thing\n",
    dns: { dns1: "192.0.2.53", dns2: "2001:db8::53", search: "casa.lan" } as Row,
    time: { timezone: "America/Sao_Paulo", time: EPOCH, localtime: EPOCH - 3 * 3600 } as Row,
    certificates: [
      { filename: "pve-root-ca.pem", issuer: "/CN=Proxmox CA", subject: "/CN=Proxmox CA", san: [], notbefore: EPOCH - DAY, notafter: EPOCH + 3000 * DAY, fingerprint: "AA:BB", pem: "-----BEGIN CERTIFICATE-----" },
      { filename: "pve-ssl.pem", issuer: "/CN=Proxmox CA", subject: "/CN=pve1", san: ["pve1", "192.0.2.10"], notbefore: EPOCH - DAY, notafter: EPOCH + 10 * DAY, fingerprint: "CC:DD" },
      { filename: "pveproxy-ssl.pem", issuer: "/CN=R3", subject: "/CN=pve.example.com", san: ["pve.example.com"], notbefore: EPOCH - 90 * DAY, notafter: EPOCH - DAY, fingerprint: "EE:FF" },
    ] as Row[],
    journal: ["Dec 27 11:58:00 pve1 pveproxy[10]: worker started", "Dec 27 11:58:30 pve1 sshd[11]: Accepted publickey for root", "Dec 27 11:59:00 pve1 systemd[1]: Reloaded pveproxy.service - PVE API Proxy Server."] as string[],
    tasks: [
      { upid: FAILED, node: "pve1", type: "vzdump", id: "100", user: "root@pam", starttime: EPOCH - 600, endtime: EPOCH - 540, status: "job errors, password=hunter2" },
      { upid: upid("qmstart", "101", "bob@pve"), node: "pve1", type: "qmstart", id: "101", user: "bob@pve", tokenid: "ci", starttime: EPOCH - 300, status: "RUNNING" },
    ] as Row[],
    taskLog: ["INFO: starting", "export PASSWORD=hunter2", "TASK ERROR: job errors"] as string[],
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; query: Row }>,
    query: (path: string) => self.calls.find((c) => c.path === path)?.query,
    handle(method: string, path: string, query: Row): Response {
      self.calls.push({ method, path, query });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "offline" }]);
      switch (path.replace("/nodes/pve1/", "")) {
        case "status": return ok(self.status);
        case "apt/versions": return ok(self.versions);
        case "subscription": return ok(self.subscription);
        case "apt/repositories": return ok(self.repositories);
        case "services": return ok(self.services);
        case "apt/update": return ok(self.updates);
        case "apt/changelog": return ok(self.changelog);
        case "dns": return ok(self.dns);
        case "time": return ok(self.time);
        case "certificates/info": return ok(self.certificates);
        case "journal": return ok([CURSOR, ...(query.lastentries ? self.journal.slice(-Number(query.lastentries)) : self.journal), CURSOR]);
        case "tasks": return ok(query.typefilter === "aptupdate" ? [{ upid: upid("aptupdate"), node: "pve1", type: "aptupdate", id: "", user: "root@pam", starttime: EPOCH - 3600, endtime: EPOCH - 3500, status: "OK" }] : self.tasks);
        case `tasks/${FAILED}/status`: return ok({ upid: FAILED, node: "pve1", type: "vzdump", id: "100", user: "root@pam", starttime: EPOCH - 600, status: "stopped", exitstatus: "job errors" });
        case `tasks/${FAILED}/log`: return ok(self.taskLog.map((t, i) => ({ n: i + 1, t })));
      }
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-node-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  pve = cluster();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  expect(pve.calls.filter((c) => c.method !== "GET")).toEqual([]);
});

/** `setupvibe proxmox node <argv>`, from the parser to the result. */
async function node(...argv: string[]) {
  const fake = pve;
  const root = createProxmoxCommand({
    db, now: () => NOW,
    fetch: async (url, init) => {
      const { pathname, searchParams } = new URL(url);
      return fake.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(searchParams));
    },
  });
  try {
    const { command, args, options, path } = parse(root, ["node", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}

describe("proxmox node show, dns, time and certificate", () => {
  // SPECSFY: AC-001
  test("AC-001 the state has version, kernel, processor, load, memory, swap, disk, uptime and boot", async () => {
    const r = await node("show", "pve1", "--json");
    expect(r.code).toBe(0);
    expect(r.data.node).toMatchObject({
      name: "pve1", version: "8.3.2", kernel: "6.8.12-4-pve", cpu: { model: "AMD EPYC", sockets: 1, cores: 8, threads: 16, used: 0.25 }, load: [0.5, 0.4, 0.3],
      memory: { usedBytes: 4000, totalBytes: 16000 }, swap: { usedBytes: 0, totalBytes: 8000 }, rootDisk: { usedBytes: 30, totalBytes: 100 }, uptimeSeconds: 90061, bootMode: "efi", secureBoot: true,
    });
    for (const part of ["8.3.2", "6.8.12-4-pve", "AMD EPYC", "0.5"]) expect(r.text).toContain(part);
  });

  // SPECSFY: AC-001
  test("AC-001 a newer kernel that is installed waits for a restart, and what cannot be known is null", async () => {
    // By number, not by text: 10 is after 4.
    expect((await node("show", "pve1")).data.node).toMatchObject({ rebootPending: true, newestKernel: "6.8.12-10-pve" });
    pve.versions = pve.versions.filter((v) => !v.Package.includes("-10-"));
    expect((await node("show", "pve1")).data.node.rebootPending).toBe(false);
    pve.fail["/nodes/pve1/apt/versions"] = { status: 500, message: "no cache" };
    const r = await node("show", "pve1");
    expect(r.data.node.rebootPending).toBeNull();
    expect(r.text).toContain("no cache");
  });

  // SPECSFY: AC-001
  test("AC-001 the subscription and the repositories, with the warning of the enterprise one", async () => {
    const r = await node("show", "pve1", "--json");
    expect(r.data.node.subscription).toMatchObject({ status: "notfound" });
    expect(r.data.node.repositories).toMatchObject([{ enabled: true, enterprise: true, uris: ["https://enterprise.proxmox.com/debian/pve"], components: ["pve-enterprise"] }, { enabled: false, enterprise: false }]);
    expect(r.data.node.warning).toMatch(/enterprise.*without.*subscription/i);
    // Neither the key, the id of the server nor the password of a mirror comes out.
    for (const secret of ["secretkey", "SERVER-ID-1", "hunter2"]) expect(r.all).not.toContain(secret);
    pve.subscription.status = "active";
    expect((await node("show", "pve1")).data.node.warning).toBeNull();
  });

  // SPECSFY: AC-001
  test("AC-001 DNS and time", async () => {
    const dns = await node("dns", "show", "pve1", "--json");
    expect(dns.data.dns).toEqual({ servers: ["192.0.2.53", "2001:db8::53"], search: "casa.lan" });
    const time = await node("time", "show", "pve1", "--json");
    expect(time.data.time).toEqual({ timezone: "America/Sao_Paulo", utc: "2026-12-27T12:00:00.000Z", local: "2026-12-27 09:00:00" });
    expect(time.text).toContain("America/Sao_Paulo");
  });

  // SPECSFY: AC-001
  test("AC-001 certificates have issuer, names, days left and state", async () => {
    const r = await node("certificate", "list", "pve1", "--json");
    expect(r.data.certificates.map((c: Row) => [c.file, c.daysLeft, c.state])).toEqual([["pve-root-ca.pem", 3000, "ok"], ["pve-ssl.pem", 10, "expiring"], ["pveproxy-ssl.pem", -1, "expired"]]);
    expect(r.data.certificates[1]).toMatchObject({ issuer: "/CN=Proxmox CA", subject: "/CN=pve1", names: ["pve1", "192.0.2.10"], fingerprint: "CC:DD", notAfter: "2027-01-06T12:00:00.000Z" });
    expect(r.text).toMatch(/! .*pve-ssl\.pem.*10 days/);
    expect(r.text).toMatch(/! .*pveproxy-ssl\.pem.*expired/);
    pve.certificates[1]!.notafter = EPOCH + 30 * DAY;
    expect((await node("certificate", "list", "pve1")).data.certificates[1].state).toBe("ok");
  });
});

describe("proxmox node service list and update", () => {
  // SPECSFY: AC-002
  test("AC-002 each service has name, description, state, boot and essential", async () => {
    const r = await node("service", "list", "pve1", "--json");
    const of = (name: string) => r.data.services.find((s: Row) => s.name === name);
    expect(of("pveproxy")).toMatchObject({ description: "PVE API Proxy Server", state: "running", enabled: true, essential: true });
    expect(of("chrony")).toMatchObject({ state: "stopped", enabled: false, essential: false });
    expect(of("postfix")).toMatchObject({ state: "failed", enabled: true, essential: false });
    expect(r.data.services.filter((s: Row) => s.essential).map((s: Row) => s.name).sort()).toEqual(["corosync", "pve-cluster", "pvedaemon", "pveproxy", "sshd"]);
    expect(r.text).toMatch(/pveproxy.*running.*yes/);
  });

  // SPECSFY: AC-002
  test("AC-002 each update has the installed and the new version, the origin and whether it needs a restart", async () => {
    const r = await node("update", "list", "pve1", "--json");
    expect(r.data.updates).toMatchObject([
      { package: "libnew", installed: null, version: "1.0", origin: "Debian", reboot: false },
      { package: "proxmox-kernel-6.8", installed: "6.8.12-4", version: "6.8.12-11", origin: "Proxmox", reboot: true },
      { package: "pve-manager", installed: "8.3.2", version: "8.3.3", reboot: false },
    ]);
    expect(r.data.refreshedAt).toBe("2026-12-27T11:01:40.000Z");
  });

  // SPECSFY: AC-002
  test("AC-002 the notes of a package are the ones of its new version", async () => {
    const r = await node("update", "changelog", "pve-manager", "--node", "pve1");
    expect(r.text).toContain("fix the thing");
    expect(pve.query("/nodes/pve1/apt/changelog")).toEqual({ name: "pve-manager", version: "8.3.3" });
    pve.changelog = "E: Failed to fetch changelog\nRC: 100";
    expect(await node("update", "changelog", "pve-manager", "--node", "pve1")).toMatchObject({ code: ExitCode.NETWORK_OR_API, text: expect.stringContaining("Failed to fetch changelog") });
  });

  // SPECSFY: AC-002
  test("AC-002 without updates it says so and when the list was refreshed", async () => {
    pve.updates = [];
    const r = await node("update", "list", "pve1");
    expect(r.text).toMatch(/up to date/i);
    expect(r.text).toContain("2026-12-27");
    pve.fail["/nodes/pve1/tasks"] = { status: 403, message: "no" };
    expect((await node("update", "list", "pve1")).data).toMatchObject({ updates: [], refreshedAt: null });
  });
});

describe("proxmox node log and task", () => {
  // SPECSFY: AC-003
  test("AC-003 the last lines of the log, without the cursors", async () => {
    const r = await node("log", "pve1", "--lines", "2");
    expect(r.data.log.lines).toEqual(pve.journal.slice(-2));
    expect(pve.query("/nodes/pve1/journal")).toEqual({ lastentries: "2" });
    await node("log", "pve1");
    expect(pve.calls.at(-1)!.query).toEqual({ lastentries: "100" });
  });

  // SPECSFY: AC-003
  test("AC-003 secrets of the lines are masked", async () => {
    const line = (text: string) => `Dec 27 11:00:00 pve1 app[1]: ${text}`;
    pve.journal = [
      "login password=hunter2 ok", "Authorization: PVEAPIToken=root@pam!ci=aaaa-hunter2", "Authorization: Bearer hunter2.abc", "GET /?token=hunter2&x=1", "api_key: 'hunter2'", "pull https://bob:hunter2@example.com/x",
      'client_secret="hunter2 with space"', "mount -o username=bob%hunter2,ro", "TS_AUTHKEY=tskey-auth-hunter2", "-----BEGIN PRIVATE KEY-----", "MIIhunter2", "-----END PRIVATE KEY-----", "after the key",
    ].map(line);
    const r = await node("log", "pve1", "--json");
    expect(r.all).not.toContain("hunter2");
    expect(r.data.log.lines).toHaveLength(13);
    expect(r.data.log.lines.at(-1)).toContain("after the key");
    // What is no secret stays.
    pve.journal = [line("password check for user bob succeeded"), line("token refreshed")];
    expect((await node("log", "pve1")).data.log.lines).toEqual(pve.journal);
  });

  // SPECSFY: AC-003
  test("AC-003 --since and --service leave only the lines of the period and of the service", async () => {
    const r = await node("log", "pve1", "--since", "1h", "--service", "pveproxy", "--json");
    // A range and a number of lines do not go together in Proxmox.
    expect(pve.query("/nodes/pve1/journal")).toEqual({ since: String(EPOCH - 3600) });
    expect(r.data.log.lines).toEqual([pve.journal[0], pve.journal[2]]);
    pve.journal = Array.from({ length: 5000 }, (_, i) => `Dec 27 11:00:00 pve1 kernel: line ${i}`);
    const few = await node("log", "pve1", "--service", "pveproxy");
    expect(few.data.log.lines).toEqual([]);
    expect(few.text).toMatch(/last 5000 lines.*--since/);
  });

  // SPECSFY: AC-003
  test("AC-003 the tasks that failed, with type, target, user, start, duration and state", async () => {
    const r = await node("task", "list", "pve1", "--errors", "--limit", "20", "--type", "vzdump", "--user", "root@pam", "--since", "1d", "--vmid", "100", "--json");
    expect(pve.query("/nodes/pve1/tasks")).toEqual({ limit: "20", source: "archive", statusfilter: "error,unknown", typefilter: "vzdump", userfilter: "root@pam", since: String(EPOCH - DAY), vmid: "100" });
    expect(r.data.tasks.find((t: Row) => t.upid === FAILED)).toMatchObject({ type: "vzdump", target: "100", user: "root@pam", startedAt: "2026-12-27T11:50:00.000Z", durationSeconds: 60, state: "failed" });
    expect(r.all).not.toContain("hunter2");
  });

  // SPECSFY: AC-003
  test("AC-003 without --errors the running ones come too", async () => {
    const r = await node("task", "list", "pve1");
    expect(pve.query("/nodes/pve1/tasks")).toEqual({ limit: "50", source: "all" });
    expect(r.data.tasks[0]).toMatchObject({ type: "qmstart", user: "bob@pve!ci", state: "running", endedAt: null, durationSeconds: null });
    pve.tasks = [];
    expect((await node("task", "list", "pve1")).text).toMatch(/no task/i);
  });

  // SPECSFY: AC-003
  test("AC-003 one task has its state and the last lines of its log, masked", async () => {
    const r = await node("task", "show", FAILED, "--lines", "2", "--json");
    expect(r.data.task).toMatchObject({ upid: FAILED, node: "pve1", type: "vzdump", state: "failed", status: "job errors", log: { total: 3 } });
    expect(r.data.task.log.lines).toHaveLength(2);
    expect(r.data.task.log.lines[1]).toBe("TASK ERROR: job errors");
    expect(r.all).not.toContain("hunter2");
  });
});

describe("proxmox node: reads that fail", () => {
  // SPECSFY: AC-004
  test("AC-004 a node or a package that does not exist is refused with the ones that do", async () => {
    expect(await node("show", "nada")).toMatchObject({ code: ExitCode.NOT_FOUND, text: expect.stringMatching(/"nada".*pve1, pve2/) });
    expect(await node("update", "changelog", "nada", "--node", "pve1")).toMatchObject({ code: ExitCode.NOT_FOUND, text: expect.stringMatching(/"nada".*update list/) });
    expect(pve.query("/nodes/pve1/apt/changelog")).toBeUndefined();
  });

  // SPECSFY: AC-004
  test("AC-004 lines, period, limit and identifier are checked before any request", async () => {
    for (const [argv, message] of [
      [["log", "pve1", "--lines", "0"], /--lines.*1 to 5000/], [["log", "pve1", "--lines", "5001"], /--lines/], [["log", "pve1", "--since", "ontem"], /--since.*15m/], [["log", "pve1", "--since", "0h"], /--since/],
      [["log", "pve1", "--service", "a b"], /--service/], [["task", "list", "pve1", "--limit", "0"], /--limit/], [["task", "list", "pve1", "--type", "a/b"], /--type/], [["task", "list", "pve1", "--vmid", "x"], /vmid/],
      [["task", "show", "abc"], /identifier.*UPID/], [["task", "show", FAILED.replace("vzdump", "../x")], /identifier/], [["task", "show", FAILED, "--lines", "5001"], /--lines/],
    ] as Array<[string[], RegExp]>) {
      expect(await node(...argv)).toMatchObject({ code: ExitCode.USAGE, text: expect.stringMatching(message) });
    }
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 a token without permission gets the privilege that is missing", async () => {
    for (const [path, argv, privilege] of [
      ["status", ["show", "pve1"], "Sys.Audit on /nodes/pve1"], ["services", ["service", "list", "pve1"], "Sys.Audit on /nodes/pve1"], ["journal", ["log", "pve1"], "Sys.Syslog on /nodes/pve1"],
      ["apt/changelog", ["update", "changelog", "pve-manager", "--node", "pve1"], "Sys.Modify on /nodes/pve1"], [`tasks/${FAILED}/status`, ["task", "show", FAILED], "Sys.Audit on /nodes/pve1"],
    ] as Array<[string, string[], string]>) {
      pve.fail = { [`/nodes/pve1/${path}`]: { status: 403, message: "Permission check failed (password=hunter2)" } };
      const r = await node(...argv);
      expect(r).toMatchObject({ code: ExitCode.PERMISSION, text: expect.stringContaining(privilege) });
      expect(r.all).not.toContain("hunter2");
    }
  });

  // SPECSFY: AC-004
  test("AC-004 an offline node is told without asking it", async () => {
    for (const argv of [["show", "pve2"], ["service", "list", "pve2"], ["log", "pve2"], ["task", "list", "pve2"], ["task", "show", upid("vzdump", "1", "root@pam", "pve2")]]) {
      expect(await node(...argv)).toMatchObject({ code: ExitCode.NETWORK_OR_API, text: expect.stringMatching(/pve2 is offline/) });
    }
    expect(pve.calls.every((c) => c.path === "/nodes")).toBe(true);
  });
});
