/**
 * Proxmox transports: the REST API over a fake `fetch` and `pvesh` over a
 * fake `run` (spec 0090, AC-005, AC-006, AC-016 and AC-021).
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
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, getConnection, type ProxmoxDeps } from "../proxmox/connections";
import { apiTransport, localTransport, ProxmoxError, type ProxmoxFetch } from "../proxmox/transport";
import { openServiceDb } from "../service/db";

const SECRET = "test-secret-0000";
const TOKEN_ID = "root@pam!setupvibe";
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-tr-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

async function run(path: string, args: string[], options: Record<string, string | boolean>, deps: ProxmoxDeps) {
  let command: Command = createProxmoxCommand({ db, ...deps });
  for (const name of path.split(" ")) command = command.subcommands!.find((c) => c.name === name)!;
  try {
    const r = (await withEdition("linux", () => command.run!({ args, options, json: false, path: ["proxmox", ...path.split(" ")], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = typeof r.text === "function" ? r.text() : r.text;
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}

const addCasa = (insecure = false) => addConnection({ name: "casa", url: "https://pve.casa:8006", tokenId: TOKEN_ID, secret: SECRET, insecure }, { db });
const answer = (data: unknown, status = 200) => Response.json({ data }, { status });
const coded = (code: string, message: string) => Object.assign(new Error(message), { code });

/** A server that answers `/version` and `/nodes`. */
const healthy: ProxmoxFetch = async (url) => answer(url.endsWith("/version") ? { version: "8.4.1", release: "8.4", repoid: "abc" } : [{ node: "pve1", status: "online" }, { node: "pve2", status: "offline" }]);

describe("proxmox transports", () => {
  // SPECSFY: AC-005
  test("AC-005 connection test returns the version and the number of nodes and records them", async () => {
    addCasa();
    const tested = await run("connection test", ["casa"], {}, { fetch: healthy, now: () => new Date("2026-12-25T12:00:00Z") });
    expect(tested.code).toBe(0);
    expect(tested.data).toMatchObject({ connection: "casa", version: "8.4.1", release: "8.4", nodes: 2 });
    expect(tested.text).toContain("8.4.1");
    expect(tested.text).toContain("2 nodes");
    expect(getConnection("casa", { db })).toMatchObject({ version: "8.4.1", testedAt: "2026-12-25T12:00:00.000Z" });
  });

  // SPECSFY: AC-005
  test("AC-005 a refused token fails with its own message, without the secret", async () => {
    addCasa();
    const tested = await run("connection test", ["casa"], {}, { fetch: async () => new Response(`bad token ${SECRET}`, { status: 401 }) });
    expect(tested.code).toBe(ExitCode.NETWORK_OR_API);
    expect(tested.text).toContain("refused the API token");
    expect(tested.all).not.toContain(SECRET);
    expect(getConnection("casa", { db })).toMatchObject({ version: null, testedAt: null });
  });

  // SPECSFY: AC-005
  test("AC-005 the API transport sends the token header, the query of a GET and the form of a POST", async () => {
    const calls: Array<{ url: string; init: any }> = [];
    const fetch: ProxmoxFetch = async (url, init) => { calls.push({ url, init }); return answer("ok"); };
    const api = apiTransport({ url: "https://pve.casa:8006", tokenId: TOKEN_ID, secret: SECRET, tlsVerify: true, fetch });
    expect(await api.request<string>("GET", "/cluster/resources", { type: "vm" })).toBe("ok");
    await api.request("POST", "/nodes/pve1/qemu/100/status/shutdown", { timeout: 60, forceStop: true });
    await api.request("GET", "/nodes/pve1/tasks/UPID:pve1:0001:root@pam!setupvibe:/status");
    expect(calls[0]!.url).toBe("https://pve.casa:8006/api2/json/cluster/resources?type=vm");
    expect(calls[0]!.init).toMatchObject({ method: "GET", redirect: "manual" });
    expect(calls[0]!.init.headers.Authorization).toBe(`PVEAPIToken=${TOKEN_ID}=${SECRET}`);
    expect(calls[0]!.init.signal).toBeInstanceOf(AbortSignal);
    expect(calls[0]!.init.body).toBeUndefined();
    expect(calls[1]!.url).toBe("https://pve.casa:8006/api2/json/nodes/pve1/qemu/100/status/shutdown");
    expect(calls[1]!.init.headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
    expect(calls[1]!.init.body).toBe("timeout=60&forceStop=1");
    expect(new URL(calls[2]!.url).pathname.split("/").map(decodeURIComponent)).toContain("UPID:pve1:0001:root@pam!setupvibe:");
  });

  // SPECSFY: AC-006
  test("AC-006 a self-signed certificate fails citing --insecure and TLS stays verified", async () => {
    addCasa();
    let init: any;
    const tested = await run("connection test", ["casa"], {}, { fetch: async (_url, i) => { init = i; throw coded("DEPTH_ZERO_SELF_SIGNED_CERT", "self signed certificate"); } });
    expect(tested.code).toBe(ExitCode.NETWORK_OR_API);
    expect(tested.text).toMatch(/certificate/i);
    expect(tested.text).toContain("--insecure");
    expect(init.tls).toBeUndefined();
  });

  // SPECSFY: AC-006
  test("AC-006 a connection added with --insecure skips the check and is listed with the warning", async () => {
    addCasa(true);
    let init: any;
    await run("connection test", ["casa"], {}, { fetch: async (url, i) => { init = i; return healthy(url, i); } });
    expect(init.tls).toEqual({ rejectUnauthorized: false });
    const listed = await run("connection list", [], {}, {});
    expect(listed.text).toContain("TLS not verified");
    expect(listed.data.connections[0]).toMatchObject({ tlsVerify: false, warning: "TLS not verified" });
  });

  // SPECSFY: AC-006
  test("AC-006 a certificate for another host or an expired one is also a TLS failure", async () => {
    for (const code of ["ERR_TLS_CERT_ALTNAME_INVALID", "CERT_HAS_EXPIRED", "UNABLE_TO_VERIFY_LEAF_SIGNATURE"]) {
      const api = apiTransport({ url: "https://pve.casa:8006", tokenId: TOKEN_ID, secret: SECRET, tlsVerify: true, fetch: async () => { throw coded(code, "x"); } });
      expect(await api.request("GET", "/version").catch((e) => e)).toMatchObject({ name: "ProxmoxError", kind: "tls" });
    }
  });

  // SPECSFY: SPEC-0120 US-003 FR-008 AC-009
  test("AC-009 an expired certificate says it expired and points to renewing or editing the connection", async () => {
    for (const [code, message] of [["CERT_HAS_EXPIRED", "x"], ["", "certificate has expired"]] as Array<[string, string]>) {
      const api = apiTransport({ url: "https://pve.casa:8006", tokenId: TOKEN_ID, secret: SECRET, tlsVerify: true, fetch: async () => { throw coded(code, message); } });
      const failure = (await api.request("GET", "/version").catch((e: unknown) => e)) as ProxmoxError;
      expect(failure, code || message).toMatchObject({ name: "ProxmoxError", kind: "tls", details: { reason: "expired" } });
      expect(failure.message).toMatch(/expired/i);
      expect(failure.message).not.toMatch(/self-signed/i);
      expect(failure.message).toContain("proxmox connection edit");
      expect(failure.message).toMatch(/renew/i);
    }
  });

  // SPECSFY: SPEC-0120 US-003 FR-008 AC-009
  test("AC-009 a self-signed certificate keeps kind tls without a reason and points to editing the connection", async () => {
    const api = apiTransport({ url: "https://pve.casa:8006", tokenId: TOKEN_ID, secret: SECRET, tlsVerify: true, fetch: async () => { throw coded("DEPTH_ZERO_SELF_SIGNED_CERT", "self signed certificate"); } });
    const failure = (await api.request("GET", "/version").catch((e: unknown) => e)) as ProxmoxError;
    expect(failure).toMatchObject({ kind: "tls" });
    expect(failure.details.reason).toBeUndefined();
    expect(failure.message).toContain("proxmox connection edit");
    expect(failure.message).not.toMatch(/add the connection again/i);
  });

  // SPECSFY: SPEC-0120 US-003 FR-008 NFR-003 AC-017
  test("AC-017 the TUI names the expired certificate in Portuguese and English", async () => {
    const { failureOf, failureText } = await import("../tui/proxmox-data");
    const { tr } = await import("../tui/i18n");
    const expired = failureOf(new ProxmoxError("tls", "x", { reason: "expired" }));
    expect(expired.kind).toBe("tls-expired");
    expect(failureOf(new ProxmoxError("tls", "x")).kind).toBe("tls");
    expect(failureText(expired).cause).toBe(tr("px.err.tls-expired"));
    expect(tr("px.err.tls-expired", {}, "pt-BR")).toMatch(/venceu/);
    expect(tr("px.err.tls-expired", {}, "en")).toMatch(/expired/);
    expect(tr("px.err.tls-expired.fix", {}, "pt-BR")).toMatch(/edit/i);
  });

  // SPECSFY: AC-016
  test("AC-016 a local connection reads, acts and follows the task through pvesh, once per second", async () => {
    addConnection({ name: "local", local: true }, { db, which: () => true });
    const upid = "UPID:pve1:0001:0002:0003:qmstart:100:root@pam:";
    const calls: string[][] = [];
    const sleeps: number[] = [];
    let polls = 0;
    let started = false;
    const pvesh: ProxmoxDeps["run"] = async (argv) => {
      calls.push(argv);
      const path = argv[2]!;
      const out = (data: unknown) => ({ code: 0, stdout: JSON.stringify(data), stderr: "" });
      if (argv[1] === "create") { started = true; return { code: 0, stdout: `generating cloud-init ISO\n${JSON.stringify(upid)}\n`, stderr: "" }; }
      if (path === "/cluster/resources") return out([{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" }]);
      if (path === "/nodes") return out([{ node: "pve1", status: "online" }]);
      if (path === `/nodes/pve1/tasks/${upid}/status`) return out(++polls < 3 ? { status: "running" } : { status: "stopped", exitstatus: "OK" });
      return out({ status: started ? "running" : "stopped", qmpstatus: started ? "running" : "stopped" });
    };
    const deps: ProxmoxDeps = { run: pvesh, isRoot: () => true, sleep: async (ms) => { sleeps.push(ms); } };
    const listed = await run("guests", [], {}, deps);
    expect(listed.data.guests).toHaveLength(1);
    expect(calls).toContainEqual(["pvesh", "get", "/cluster/resources", "--type", "vm", "--output-format", "json"]);
    const acted = await run("guest start", ["100"], { yes: true }, deps);
    expect(acted.code).toBe(0);
    expect(acted.data).toMatchObject({ upid, exitStatus: "OK", status: "running" });
    expect(calls).toContainEqual(["pvesh", "create", "/nodes/pve1/qemu/100/status/start", "--output-format", "json"]);
    expect(polls).toBe(3);
    expect(sleeps).toEqual([1000, 1000]);
  });

  // SPECSFY: AC-016
  test("AC-016 a regular user goes through sudo -n and a refusal explains how to allow pvesh", async () => {
    const calls: string[][] = [];
    const local = localTransport({ isRoot: () => false, run: async (argv) => { calls.push(argv); return { code: 1, stdout: "", stderr: "sudo: a password is required" }; } });
    const failure = await local.request("GET", "/version").catch((e: any) => e) as any;
    expect(calls).toEqual([["sudo", "-n", "pvesh", "get", "/version", "--output-format", "json"]]);
    expect(failure).toBeInstanceOf(ProxmoxError);
    expect(failure.kind).toBe("permission");
    expect(failure.message).toContain("NOPASSWD");
  });

  // SPECSFY: AC-016
  test("AC-016 pvesh failures keep their cause", async () => {
    const kind = async (result: { code: number; stdout?: string; stderr?: string }) =>
      (await localTransport({ isRoot: () => true, run: async () => ({ stdout: "", stderr: "", ...result }) }).request<any>("GET", "/version").catch((e: any) => e)).kind;
    expect(await kind({ code: 124 })).toBe("timeout");
    expect(await kind({ code: 127 })).toBe("unreachable");
    expect(await kind({ code: 2, stderr: "Configuration file 'nodes/pve1/qemu-server/9.conf' does not exist" })).toBe("not-found");
    expect(await kind({ code: 255, stderr: "something broke" })).toBe("unexpected-response");
    expect(await kind({ code: 0, stdout: "not json" })).toBe("unexpected-response");
  });

  // SPECSFY: AC-008
  test("AC-008 (spec 0091) a DELETE takes its parameters in the query, without a body", async () => {
    const calls: Array<{ url: string; init: any }> = [];
    const api = apiTransport({ url: "https://pve.casa:8006", tokenId: TOKEN_ID, secret: SECRET, tlsVerify: true, fetch: async (url, init) => { calls.push({ url, init }); return answer("UPID:x"); } });
    expect(await api.request<string>("DELETE", "/nodes/pve1/qemu/102", { purge: true, "destroy-unreferenced-disks": 1 })).toBe("UPID:x");
    expect(calls[0]!.url).toBe("https://pve.casa:8006/api2/json/nodes/pve1/qemu/102?purge=1&destroy-unreferenced-disks=1");
    expect(calls[0]!.init.method).toBe("DELETE");
    expect(calls[0]!.init.body).toBeUndefined();
    expect(calls[0]!.init.headers["Content-Type"]).toBeUndefined();
  });

  // SPECSFY: AC-008
  test("AC-008 (spec 0091) pvesh delete takes each parameter as an option, with the limit of a write and the log before the answer", async () => {
    const calls: Array<{ argv: string[]; timeoutMs: number }> = [];
    const local = localTransport({ isRoot: () => true, writeTimeoutMs: 60_000, run: async (argv, { timeoutMs }) => { calls.push({ argv, timeoutMs }); return { code: 0, stdout: "removing disk\nUPID:pve1:1:2:3:qmdestroy:102:root@pam:\n", stderr: "" }; } });
    expect(await local.request<string>("DELETE", "/nodes/pve1/qemu/102", { purge: 1 })).toBe("UPID:pve1:1:2:3:qmdestroy:102:root@pam:");
    expect(calls).toEqual([{ argv: ["pvesh", "delete", "/nodes/pve1/qemu/102", "--purge", "1", "--output-format", "json"], timeoutMs: 60_000 }]);
  });

  // SPECSFY: AC-021
  test("AC-021 each network and permission failure has a readable cause", async () => {
    addCasa();
    const cases: Array<[ProxmoxFetch, RegExp, ExitCode]> = [
      [async () => Response.json({ data: null, message: "Permission check failed (/nodes, Sys.Audit)\n" }, { status: 403 }), /token lacks permission.*Sys\.Audit/, ExitCode.PERMISSION],
      [async () => { throw coded("ConnectionRefused", "Unable to connect. Is the computer able to access the url?"); }, /Cannot reach/, ExitCode.NETWORK_OR_API],
      [async () => { throw new DOMException("The operation timed out.", "TimeoutError"); }, /did not answer in 10 s/, ExitCode.NETWORK_OR_API],
      [async () => new Response("<html>gateway</html>", { status: 200 }), /unexpected response.*200/i, ExitCode.NETWORK_OR_API],
      [async () => new Response("<html>bad gateway</html>", { status: 502 }), /unexpected response.*502/i, ExitCode.NETWORK_OR_API],
      [async () => new Response(null, { status: 302, headers: { Location: "https://other/" } }), /unexpected response.*302/i, ExitCode.NETWORK_OR_API],
    ];
    for (const [fetch, message, code] of cases) {
      const tested = await run("connection test", ["casa"], {}, { fetch });
      expect(tested.text).toMatch(message);
      expect(tested.code).toBe(code);
      expect(tested.all).not.toContain(SECRET);
    }
  });

  // SPECSFY: AC-021
  test("AC-021 a server that never answers is cut at the time limit, also while the body arrives", async () => {
    const hang: ProxmoxFetch = (_url, init) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason)));
    const slowBody: ProxmoxFetch = async (_url, init) => new Response(new ReadableStream({ start(c) { init.signal!.addEventListener("abort", () => c.error(init.signal!.reason)); } }));
    for (const fetch of [hang, slowBody]) {
      const api = apiTransport({ url: "https://pve.casa:8006", tokenId: TOKEN_ID, secret: SECRET, tlsVerify: true, timeoutMs: 20, fetch });
      expect(await api.request("GET", "/version").catch((e) => e)).toMatchObject({ kind: "timeout" });
    }
  });

  // SPECSFY: AC-021
  test("AC-021 a runtime error that quotes the header never shows the secret", async () => {
    const api = apiTransport({ url: "https://pve.casa:8006", tokenId: TOKEN_ID, secret: SECRET, tlsVerify: true, fetch: async () => { throw new TypeError(`Header 'Authorization' has invalid value: 'PVEAPIToken=${TOKEN_ID}=${SECRET}'`); } });
    const failure = await api.request("GET", "/version").catch((e: any) => e) as any;
    expect(failure).toBeInstanceOf(ProxmoxError);
    expect(`${failure.message}${failure.stack}${Bun.inspect(failure)}`).not.toContain(SECRET);
  });
});
