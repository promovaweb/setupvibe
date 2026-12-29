/**
 * Editing a Proxmox connection (spec 0120): only what is given changes, the
 * new data is tested in memory before anything is written, a failure leaves
 * the row and the vault as they were, and the stored token goes to a new
 * address only by the person (CLI, TUI or a signed-in session), never by the
 * API key nor by the MCP.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import type { Command, Result } from "../core/cli/registry";
import { getCredential, setCredential } from "../core/config/credentials";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, editConnection, getConnection, planConnectionEdit, type ProxmoxDeps } from "../proxmox/connections";
import type { ProxmoxFetch, ProxmoxRequestInit } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

const OLD = "old-secret-0000";
const NEW = "new-secret-1111";
const TOKEN_ID = "root@pam!setupvibe";
const NOW = new Date("2026-12-29T10:00:00.000Z");

let requests: Array<{ host: string; path: string; init: ProxmoxRequestInit }>;

/** Simulated servers: `down-*` refuses the connection, `deny-*` refuses the token, `old-*` has an expired certificate. */
const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  const path = url.pathname.replace("/api2/json", "");
  requests.push({ host: url.hostname, path, init });
  if (url.hostname.startsWith("down")) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ConnectionRefused" });
  if (url.hostname.startsWith("old") && !init.tls) throw Object.assign(new Error("certificate has expired"), { code: "CERT_HAS_EXPIRED" });
  if (url.hostname.startsWith("deny")) return Response.json({ data: null }, { status: 401 });
  if (path === "/version") return Response.json({ data: { version: "9.1.2", release: "9.1" } });
  if (path === "/nodes") return Response.json({ data: [{ node: "pve1" }, { node: "pve2" }] });
  return Response.json({ message: "no route" }, { status: 500 });
};

/** Every file under the data folder except the encrypted vault, as text. */
function dataFiles(): string {
  const dir = process.env[HOME_VARIABLE]!;
  return readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== "credentials.json").map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");
}

describe("core and CLI", () => {
  const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
  let home: string;
  beforeEach(() => {
    home = mkdtempSync(join(homedir(), ".cache", "tmp", "sv-pve-edit-"));
    process.env[HOME_VARIABLE] = join(home, ".setupvibe");
    delete process.env[MASTER_KEY_VARIABLE];
    requests = [];
  });
  afterEach(() => {
    rmSync(home, { recursive: true, force: true });
    for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  const deps: ProxmoxDeps = { fetch: pve, env: { PVE_TOKEN: NEW }, readStdin: async () => `${NEW}\n`, now: () => NOW, which: () => true };
  const casa = (url = "https://pve.casa", insecure = false) => addConnection({ name: "casa", url, tokenId: TOKEN_ID, secret: OLD, insecure }, deps);

  /** Runs `proxmox connection edit` in process, as the CLI does. */
  async function edit(args: string[], options: Record<string, string | boolean> = {}, extra: ProxmoxDeps = {}) {
    let command: Command = createProxmoxCommand({ ...deps, ...extra });
    for (const name of ["connection", "edit"]) command = command.subcommands!.find((c) => c.name === name)!;
    try {
      const r = (await withEdition("linux", () => command.run!({ args, options, json: false, path: ["proxmox", "connection", "edit"], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
      const text = typeof r.text === "function" ? r.text() : r.text;
      return { code: r.code ?? 0, data: r.data as any, text: text ?? "", all: (text ?? "") + JSON.stringify(r.data) };
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      return { code: e.code, data: undefined as any, details: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
    }
  }

  // SPECSFY: SPEC-0120 US-001 FR-001 NFR-002 AC-001
  test("AC-001 changes only the token given, keeps the address and the check, and puts the new secret in the vault", async () => {
    casa();
    const done = await edit(["casa"], { "token-id": "root@pam!novo", "token-env": "PVE_TOKEN" });
    expect(done.code, done.text).toBe(0);
    expect(getConnection("casa")).toMatchObject({ name: "casa", mode: "api", url: "https://pve.casa:8006", tokenId: "root@pam!novo", tlsVerify: true, testedAt: NOW.toISOString(), version: "9.1.2" });
    expect(getCredential("proxmox.casa")).toBe(NEW);
    expect(done.data).toMatchObject({ changed: true, tested: { version: "9.1.2", nodes: 2 } });
    expect(done.all).not.toContain(NEW);
    expect(done.all).not.toContain(OLD);
    expect(dataFiles()).not.toContain(NEW);
  });

  // SPECSFY: SPEC-0120 US-001 FR-001 NFR-002 AC-001
  test("AC-001 without anything to change it says so and writes nothing", async () => {
    casa();
    const before = getConnection("casa");
    for (const options of [{}, { url: "https://pve.casa:8006" }, { "token-id": TOKEN_ID, verify: true }] as Array<Record<string, string | boolean>>) {
      const same = await edit(["casa"], options);
      expect(same.code, JSON.stringify(options)).toBe(0);
      expect(same.data.changed).toBe(false);
      expect(same.text).toMatch(/nothing to change/i);
    }
    expect(getConnection("casa")).toEqual(before);
    expect(requests).toEqual([]);
  });

  // SPECSFY: SPEC-0120 US-001 FR-001 NFR-002 AC-001
  test("AC-001 the help says the name does not change, and a local connection or an unknown one is refused", async () => {
    let command: Command = createProxmoxCommand(deps);
    command = command.subcommands!.find((c) => c.name === "connection")!.subcommands!.find((c) => c.name === "edit")!;
    expect(command.longDescription).toMatch(/name does not change/i);
    expect(command.options!.map((o) => o.name)).toEqual(["--url", "--token-id", "--token-env", "--token-stdin", "--insecure", "--verify", "--no-test", "--dry-run"]);
    addConnection({ name: "no", local: true }, deps);
    const local = await edit(["no"], { url: "https://pve.casa" });
    expect(local.code).toBe(ExitCode.USAGE);
    expect(local.text).toMatch(/local connection has nothing to edit/i);
    expect((await edit(["outra"], { url: "https://pve.casa" })).code).toBe(ExitCode.NOT_FOUND);
  });

  // SPECSFY: SPEC-0120 US-001 US-002 FR-001 FR-002 NFR-001 AC-002
  test("AC-002 tests the new address in memory and writes the row, the secret and the test at once", async () => {
    casa();
    const done = await edit(["casa"], { url: "https://novo.casa:8443", "token-stdin": true });
    expect(done.code, done.text).toBe(0);
    expect(requests.map((r) => `${r.host} ${r.path}`)).toEqual(["novo.casa /version", "novo.casa /nodes"]);
    expect(requests[0]!.init.headers.Authorization).toBe(`PVEAPIToken=${TOKEN_ID}=${NEW}`);
    expect(getConnection("casa")).toMatchObject({ url: "https://novo.casa:8443", testedAt: NOW.toISOString(), version: "9.1.2" });
    expect(getCredential("proxmox.casa")).toBe(NEW);
    expect(done.text).toContain("https://novo.casa:8443");
  });

  // SPECSFY: SPEC-0120 US-001 US-002 FR-001 FR-002 NFR-001 AC-002
  test("AC-002 a failed test writes nothing, keeps the old secret and shows the cause; --no-test saves anyway and clears the test", async () => {
    casa();
    await edit(["casa"], { verify: true });
    const before = getConnection("casa");
    for (const host of ["down.casa", "deny.casa"]) {
      const failed = await edit(["casa"], { url: `https://${host}`, "token-env": "PVE_TOKEN" });
      expect(failed.code, host).toBe(ExitCode.NETWORK_OR_API);
      expect(failed.text).toMatch(/nothing was saved/i);
      expect(failed.text).toContain("--no-test");
      expect(failed.details).toMatchObject({ saved: false });
      expect(failed.all).not.toContain(NEW);
      expect(getConnection("casa")).toEqual(before);
      expect(getCredential("proxmox.casa")).toBe(OLD);
    }
    const anyway = await edit(["casa"], { url: "https://down.casa", "token-env": "PVE_TOKEN", "no-test": true });
    expect(anyway.code, anyway.text).toBe(0);
    expect(anyway.data).toMatchObject({ changed: true, tested: null });
    expect(getConnection("casa")).toMatchObject({ url: "https://down.casa:8006", testedAt: null, version: null });
    expect(getCredential("proxmox.casa")).toBe(NEW);
  });

  // SPECSFY: SPEC-0120 US-001 US-002 FR-001 FR-002 NFR-001 AC-002
  test("AC-002 --dry-run shows before and after without calling the server or writing", async () => {
    casa();
    const before = getConnection("casa");
    const plan = await edit(["casa"], { url: "https://novo.casa", insecure: true, "token-env": "PVE_TOKEN", "dry-run": true });
    expect(plan.code, plan.text).toBe(0);
    expect(plan.data.dryRun).toBe(true);
    expect(plan.data.changes).toEqual([
      { field: "url", from: "https://pve.casa:8006", to: "https://novo.casa:8006" },
      { field: "tlsVerify", from: true, to: false },
      { field: "secret", from: "kept", to: "replaced" },
    ]);
    expect(plan.text).toContain("https://pve.casa:8006");
    expect(plan.text).toContain("https://novo.casa:8006");
    expect(plan.all).not.toContain(NEW);
    expect(requests).toEqual([]);
    expect(getConnection("casa")).toEqual(before);
    expect(getCredential("proxmox.casa")).toBe(OLD);
  });

  // SPECSFY: SPEC-0120 US-001 US-002 FR-002 NFR-001 AC-003
  test("AC-003 a vault that fails to save leaves the row and the old secret as they were", async () => {
    casa();
    const before = getConnection("casa");
    const vault = join(process.env[HOME_VARIABLE]!, "credentials.json");
    chmodSync(vault, 0o400);
    try {
      const failed = await edit(["casa"], { url: "https://novo.casa", "token-env": "PVE_TOKEN" });
      expect(failed.code).not.toBe(0);
    } finally {
      chmodSync(vault, 0o600);
    }
    expect(getConnection("casa")).toEqual(before);
    expect(getCredential("proxmox.casa")).toBe(OLD);
  });

  // SPECSFY: SPEC-0120 US-001 US-002 FR-002 NFR-001 AC-003
  test("AC-003 invalid values are refused with the field and without repeating the value", async () => {
    casa();
    const cases: Array<[Record<string, string | boolean>, string]> = [
      [{ url: "http://novo.casa" }, "url"],
      [{ url: "https://novo.casa/path" }, "url"],
      [{ "token-id": `${TOKEN_ID}=${NEW}` }, "token-id"],
    ];
    for (const [options, field] of cases) {
      const refused = await edit(["casa"], options);
      expect(refused.code, JSON.stringify(options)).toBe(ExitCode.USAGE);
      expect(refused.details.field).toBe(field);
      expect(refused.all).not.toContain(NEW);
    }
    expect(requests).toEqual([]);
  });

  // SPECSFY: SPEC-0120 US-001 US-002 FR-002 NFR-001 AC-003
  test("AC-003 options in conflict are refused before the test", async () => {
    casa();
    expect((await edit(["casa"], { insecure: true, verify: true })).code).toBe(ExitCode.USAGE);
    expect((await edit(["casa"], { "token-env": "PVE_TOKEN", "token-stdin": true })).code).toBe(ExitCode.USAGE);
    expect(requests).toEqual([]);
  });

  // SPECSFY: SPEC-0120 US-002 FR-003 FR-004 FR-005 NFR-002 AC-004
  test("AC-004 the plan of a new address says the stored token goes there", () => {
    casa();
    const plan = planConnectionEdit({ name: "casa", url: "https://outro.example" }, deps);
    expect(plan.tokenGoesTo).toBe("https://outro.example:8006");
    expect(planConnectionEdit({ name: "casa", tokenId: "root@pam!novo" }, deps).tokenGoesTo).toBeUndefined();
  });

  // SPECSFY: SPEC-0120 US-002 FR-003 FR-004 FR-005 NFR-002 AC-004
  test("AC-004 the CLI review says the stored token is sent to the new address", async () => {
    casa();
    const plan = await edit(["casa"], { url: "https://outro.example", "dry-run": true });
    expect(plan.text).toContain("The stored token will be sent to https://outro.example:8006");
    expect(plan.data.tokenGoesTo).toBe("https://outro.example:8006");
  });

  // SPECSFY: SPEC-0120 US-002 FR-003 FR-004 FR-005 NFR-002 AC-004
  test("AC-004 turning the check back on is tested with the certificate checked", async () => {
    casa("https://old.casa", true);
    const back = await edit(["casa"], { verify: true });
    expect(back.code).toBe(ExitCode.NETWORK_OR_API);
    expect(back.details).toMatchObject({ kind: "tls", reason: "expired", saved: false });
    expect(back.text).toMatch(/expired/i);
    expect(getConnection("casa")!.tlsVerify).toBe(false);
    const result = await editConnection({ name: "casa", insecure: true }, { test: true }, deps);
    expect(result.changed).toBe(false);
  });
});

describe("PATCH /api/v1/proxmox/connections/:name", () => {
  const savedKey = process.env[MASTER_KEY_VARIABLE];
  let fx: ApiFixture;
  beforeEach(async () => {
    delete process.env[MASTER_KEY_VARIABLE];
    requests = [];
    Object.assign(proxmoxDeps, { fetch: pve, which: () => true, now: () => NOW });
    fx = await startApiFixture({ edition: "server" });
    addConnection({ name: "casa", url: "https://pve.casa", tokenId: TOKEN_ID, secret: OLD }, { db: fx.db });
  });
  afterEach(async () => {
    await fx?.stop();
    for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
    if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
    else process.env[MASTER_KEY_VARIABLE] = savedKey;
  });
  const patch = (body: unknown, init: { auth?: "session" | "key"; headers?: Record<string, string>; name?: string } = {}) =>
    fx.call("PATCH", `/api/v1/proxmox/connections/${init.name ?? "casa"}`, { body, ...(init.auth ? { auth: init.auth } : {}), ...(init.headers ? { headers: init.headers } : {}) });
  const row = () => getConnection("casa", { db: fx.db });

  // SPECSFY: SPEC-0120 US-003 FR-001 FR-002 FR-004 NFR-002 AC-005
  test("AC-005 a signed-in session edits, tests and answers the connection without the secret", async () => {
    const reply = await patch({ url: "https://novo.casa", tokenSecret: NEW });
    expect(reply.status, reply.text).toBe(200);
    expect(reply.json.data).toMatchObject({ changed: true, connection: { name: "casa", url: "https://novo.casa:8006", testedAt: NOW.toISOString(), version: "9.1.2" }, tested: { nodes: 2 } });
    expect(requests.map((r) => r.host)).toEqual(["novo.casa", "novo.casa"]);
    expect(getCredential("proxmox.casa")).toBe(NEW);
    expect(reply.text + fx.log() + dataFiles()).not.toContain(NEW);
    const same = await patch({ url: "https://novo.casa:8006" });
    expect([same.status, same.json.data.changed]).toEqual([200, false]);
  });

  // SPECSFY: SPEC-0120 US-003 FR-001 FR-002 FR-004 NFR-002 AC-005
  test("AC-005 a failed test is 502 with saved false, and test false saves anyway", async () => {
    const failed = await patch({ url: "https://down.casa" });
    expect(failed.status, failed.text).toBe(502);
    expect(failed.json.error.details).toMatchObject({ kind: "unreachable", saved: false });
    expect(row()!.url).toBe("https://pve.casa:8006");
    const anyway = await patch({ url: "https://down.casa", test: false });
    expect(anyway.status, anyway.text).toBe(200);
    expect(anyway.json.data).toMatchObject({ changed: true, tested: null, connection: { url: "https://down.casa:8006", testedAt: null, version: null } });
  });

  // SPECSFY: SPEC-0120 US-003 FR-004 NFR-001 NFR-002 AC-010
  test("AC-010 unknown is 404, invalid is 422 without the value, local is 400, too large is 413 and another origin is 403", async () => {
    expect((await patch({ url: "https://x.casa" }, { name: "outra" })).status).toBe(404);
    for (const [body, field] of [[{ url: "http://x.casa" }, "url"], [{ tokenId: `${TOKEN_ID}=${NEW}` }, "tokenId"], [{ tokenSecret: `${NEW} x` }, "tokenSecret"], [{ insecure: "yes" }, "insecure"], [{ name: "outro" }, "body"]] as const) {
      const refused = await patch(body);
      expect([refused.status, refused.json.error.code, refused.json.error.details.field], JSON.stringify(body)).toEqual([422, "invalid_field", field]);
      expect(refused.text).not.toContain(NEW);
    }
    addConnection({ name: "no", local: true }, { db: fx.db, which: () => true });
    expect((await patch({ url: "https://x.casa" }, { name: "no" })).status).toBe(400);
    expect((await patch({ tokenSecret: "x".repeat(70_000) })).status).toBe(413);
    const crossed = await patch({ tokenId: "root@pam!novo" }, { headers: { Origin: "https://evil.example" } });
    expect([crossed.status, crossed.json.error.code]).toEqual([403, "cross_origin"]);
    expect(row()!.tokenId).toBe(TOKEN_ID);
  });

  // SPECSFY: SPEC-0120 US-002 FR-003 FR-004 FR-005 NFR-002 AC-004
  test("AC-004 the API key cannot change the address, turn the check off or send the secret", async () => {
    for (const body of [{ url: "https://outro.example" }, { insecure: true }, { tokenSecret: NEW }]) {
      const refused = await patch(body, { auth: "key" });
      expect([refused.status, refused.json.error.code], JSON.stringify(body)).toEqual([403, "session_required"]);
      expect(refused.text).not.toContain(NEW);
    }
    expect(row()).toMatchObject({ url: "https://pve.casa:8006", tlsVerify: true });
    expect(requests).toEqual([]);
    setCredential("proxmox.casa", NEW);
    const allowed = await patch({ tokenId: "root@pam!novo", insecure: false }, { auth: "key" });
    expect(allowed.status, allowed.text).toBe(200);
    expect(row()!.tokenId).toBe("root@pam!novo");
  });

  // SPECSFY: SPEC-0120 US-003 FR-001 FR-002 FR-004 NFR-002 AC-005
  test("AC-005 the OpenAPI document describes the route with the secret write only", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const route = (openApiDocument("server").paths as Record<string, any>)["/api/v1/proxmox/connections/{name}"]?.patch;
    expect(route).toBeDefined();
    const body = route.requestBody.content["application/json"].schema;
    expect(Object.keys(body.properties).sort()).toEqual(["insecure", "test", "tokenId", "tokenSecret", "url"]);
    expect(body.properties.tokenSecret.writeOnly).toBe(true);
    expect(Object.keys(route.responses)).toEqual(expect.arrayContaining(["200", "400", "403", "404", "413", "422", "502"]));
    expect(JSON.stringify(route.responses)).not.toContain("tokenSecret");
  });
});
