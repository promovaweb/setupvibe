/**
 * API of the one Tailscale credential (spec 0117, lot 2, AC-018, AC-022 and
 * AC-023): the reads answer what the commands answer with `--json`, the
 * credential enters only by its own route, from a session, on the stdin of the
 * executor, and the changes go through the operations, with the refusals of
 * `credential connect` and `key create`.
 *
 * The service is the real one, on 127.0.0.1 and a free port, with a home of its
 * own. Its executor runs the registered command tree in this process, over a
 * fake Tailscale API and a fake local client; one case uses the real executor,
 * which starts the binary, with a value refused before the network. No case
 * reaches the network, the real `tailscale` or the real vault, and every case
 * looks for the secret values in all that was answered, stored and logged.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createSpawnExecutor } from "../service/api/operations/runner";
import { CLIENT_ID, CLIENT_SECRET, DEVICES, ENTRY_KEY, ETAG, everythingStored, leaked, LOCAL_LOGGED_OUT, TailscaleLab } from "./fixtures/tailscale-network";
import { startApiFixture, type ApiFixture, type Reply } from "./fixtures/service-api";

const repo = join(import.meta.dir, "..", "..");
let fx: ApiFixture | undefined;
let lab: TailscaleLab | undefined;
let answers: string[] = [];

afterEach(async () => {
  await fx?.stop();
  lab?.restore();
  fx = lab = undefined;
  answers = [];
});

/** The real service of the server edition over the lab, with a stored credential unless `connected` is false. */
async function start(options: { connected?: boolean; executor?: "lab" | "real" } = {}) {
  lab = new TailscaleLab().install();
  const real = createSpawnExecutor(() => [process.execPath, join(repo, "main.ts")]);
  fx = await startApiFixture({ edition: "server", executor: options.executor === "real" ? real : lab.executor });
  if (options.connected !== false) await lab.connect();
  return { fx, lab };
}

async function call(method: string, path: string, init?: Parameters<ApiFixture["call"]>[2]): Promise<Reply> {
  const reply = await fx!.call(method, path, init);
  answers.push(reply.text);
  return reply;
}

/** What the command answers with `--json`, run directly. */
async function command(argv: string[]): Promise<any> {
  const r = await lab!.cli(["server", "tailscale", ...argv, "--json"]);
  return r.envelope?.data;
}

/** Nothing secret anywhere the service writes or answers, nor in an argv. */
function noLeak(): void {
  const everything = [everythingStored(fx!.home, fx!.db, fx!.log()), ...answers, JSON.stringify(lab!.runs.map((r) => r.argv)), JSON.stringify(lab!.detached.map((d) => d.argv))].join("\n");
  expect(leaked(everything)).toBeUndefined();
}

const plan = (body: Record<string, unknown>) => call("POST", "/api/v1/operations", { body: { ...body, dry_run: true } });

/** Plans, confirms and waits for the end of an operation. */
async function operate(body: Record<string, unknown>): Promise<any> {
  const planned = await plan(body);
  expect(planned.status, planned.text).toBe(201);
  expect(planned.json.data.status, planned.text).toBe("planned");
  const started = await call("POST", "/api/v1/operations", { body: { ...body, confirm: true, plan_id: planned.json.data.id } });
  expect(started.status, started.text).toBe(202);
  for (;;) {
    const read = await call("GET", `/api/v1/operations/${started.json.data.id}`);
    if (read.json?.data?.status !== "running") return read.json.data;
    await Bun.sleep(5);
  }
}

describe("AC-022 API: leituras e rota da credencial", () => {
  // SPECSFY: SPEC-0117 US-007 FR-010 FR-004 NFR-001 AC-022
  test("AC-022 as leituras respondem o mesmo que os commands com --json, sem o valor", async () => {
    await start();
    const pairs: Array<[string, string[]]> = [
      ["/api/v1/tailscale/credential", ["credential", "show"]],
      ["/api/v1/tailscale/network", ["devices"]],
      ["/api/v1/tailscale/network/devices/web-2", ["device", "show", "web-2"]],
      ["/api/v1/tailscale/network/policy", ["network", "prepare", "--dry-run"]],
      ["/api/v1/tailscale/network/key", ["key", "create", "--dry-run"]],
    ];
    for (const [path, argv] of pairs) {
      const reply = await call("GET", path);
      expect(reply.status, `${path}: ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual(await command(argv));
    }
    const credential = (await call("GET", "/api/v1/tailscale/credential")).json.data;
    expect(credential).toMatchObject({ configured: true, kind: "oauth", tailnet: "tail1234.ts.net" });
    // The read of the key only shows the command: no key was created.
    const key = (await call("GET", "/api/v1/tailscale/network/key")).json.data;
    expect(key.command).toMatch(/tailscale key create --reveal$/);
    expect(lab!.calls.some((c) => c.method === "POST" && c.path.endsWith("/keys"))).toBe(false);
    // The API key reads too.
    expect((await call("GET", "/api/v1/tailscale/network", { auth: "key" })).status).toBe(200);
    // A name of a third party comes clean.
    expect(JSON.stringify((await call("GET", "/api/v1/tailscale/network")).json.data)).not.toContain("\u001b");
    expect(lab!.changes()).toEqual([]);
    noLeak();
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-004 NFR-001 AC-022
  test("AC-022 sem credencial as leituras saem com 200, available false e o motivo", async () => {
    await start({ connected: false });
    const network = await call("GET", "/api/v1/tailscale/network");
    expect(network.status).toBe(200);
    expect(network.json.data).toMatchObject({ available: false });
    expect(network.json.data.reason).toMatch(/credential connect/);
    expect((await call("GET", "/api/v1/tailscale/credential")).json.data).toMatchObject({ configured: false });
    expect(lab!.calls).toEqual([]);
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-004 NFR-001 AC-022
  test("AC-022 a sessão manda a credencial: o valor vai só ao stdin do executor e a resposta traz os metadados", async () => {
    await start({ connected: false });
    const reply = await call("POST", "/api/v1/tailscale/credential", { body: { kind: "oauth", clientId: CLIENT_ID, secret: CLIENT_SECRET } });
    expect(reply.status, reply.text).toBe(201);
    expect(reply.json.data).toMatchObject({ kind: "oauth", tailnet: "tail1234.ts.net", saved: true, dryRun: false });
    expect(Array.isArray(reply.json.data.scopes)).toBe(true);
    const run = lab!.runs.at(-1)!;
    expect(run.argv.slice(0, 4)).toEqual(["server", "tailscale", "credential", "connect"]);
    expect(run.stdin).toBe(`${CLIENT_ID}\n${CLIENT_SECRET}\n`);
    expect((await call("GET", "/api/v1/tailscale/credential")).json.data).toMatchObject({ configured: true, kind: "oauth" });
    // A second one needs replace, and the plan saves nothing.
    const again = await call("POST", "/api/v1/tailscale/credential", { body: { kind: "oauth", clientId: CLIENT_ID, secret: CLIENT_SECRET } });
    expect(again.status, again.text).toBe(400);
    expect(again.json.error.message).toMatch(/replace/);
    const dry = await call("POST", "/api/v1/tailscale/credential", { body: { kind: "oauth", clientId: CLIENT_ID, secret: CLIENT_SECRET, dryRun: true } });
    expect(dry.status, dry.text).toBe(200);
    expect(dry.json.data).toMatchObject({ saved: false, dryRun: true });
    noLeak();
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-004 NFR-001 AC-022
  test("AC-022 um valor com aspas ou uma letra só recusa a credencial sem quebrar a resposta", async () => {
    await start();
    for (const secret of ['"', "e", 'tskey-"x\\y']) {
      const reply = await call("POST", "/api/v1/tailscale/credential", { body: { kind: "oauth", clientId: CLIENT_ID, secret } });
      expect(reply.status, reply.text).toBe(400);
      expect(reply.json.error.details).toMatchObject({ exit_code: 2 });
    }
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-004 NFR-001 AC-022
  test("AC-022 com a chave da API a rota responde session_required e nada é lido nem gravado", async () => {
    await start({ connected: false });
    const reply = await call("POST", "/api/v1/tailscale/credential", { auth: "key", body: { kind: "oauth", clientId: CLIENT_ID, secret: CLIENT_SECRET } });
    expect([reply.status, reply.json.error.code]).toEqual([403, "session_required"]);
    expect(lab!.runs).toEqual([]);
    expect(lab!.calls).toEqual([]);
    expect((await call("GET", "/api/v1/tailscale/credential")).json.data).toMatchObject({ configured: false });
    noLeak();
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-004 NFR-001 AC-022
  test("AC-022 um corpo inválido é recusado pelo campo, sem repetir o valor e sem chamar o command", async () => {
    await start({ connected: false });
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ kind: "oauth", clientId: CLIENT_ID, secret: `${CLIENT_SECRET} extra` }, "secret"],
      [{ kind: "oauth", clientId: CLIENT_ID, secret: `${CLIENT_SECRET}\nsecond` }, "secret"],
      [{ kind: "oauth", secret: CLIENT_SECRET }, "clientId"],
      [{ kind: "api-token", clientId: CLIENT_ID, secret: CLIENT_SECRET }, "clientId"],
      [{ kind: "oauth", clientId: CLIENT_ID, secret: CLIENT_SECRET, token: CLIENT_SECRET }, "body"],
      [{ kind: "oauth", clientId: CLIENT_ID, secret: "x".repeat(600) }, "secret"],
    ];
    for (const [body, field] of cases) {
      const reply = await call("POST", "/api/v1/tailscale/credential", { body });
      expect(reply.status, JSON.stringify(body).slice(0, 60)).toBe(400);
      expect(reply.json.error.details?.field ?? "body").toBe(field);
      expect(reply.text).not.toContain("SecretProbeValue");
    }
    expect(lab!.runs).toEqual([]);
    noLeak();
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-004 NFR-001 AC-022
  test("AC-022 uma credencial recusada pelo Tailscale não é guardada e o erro não traz o valor", async () => {
    await start({ connected: false });
    lab!.use({ "POST /api/v2/oauth/token": { status: 401, body: { message: `invalid client ${CLIENT_SECRET}` } } });
    const reply = await call("POST", "/api/v1/tailscale/credential", { body: { kind: "oauth", clientId: CLIENT_ID, secret: CLIENT_SECRET } });
    expect(reply.status, reply.text).toBe(409);
    expect(reply.json.error.code).toBe("credentials");
    expect((await call("GET", "/api/v1/tailscale/credential")).json.data).toMatchObject({ configured: false });
    noLeak();
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-004 NFR-001 AC-022
  test("AC-022 pelo executor real, o valor chega ao stdin do binário e a recusa antes da rede não o repete", async () => {
    await start({ connected: false, executor: "real" });
    const token = "tskey-api-kREAL0117-SecretProbeValue0117lot2";
    const reply = await call("POST", "/api/v1/tailscale/credential", { body: { kind: "api-token", secret: token } });
    // An API token without expires is refused by the command itself, before the network.
    expect(reply.status, reply.text).toBe(400);
    expect(reply.json.error.details?.field).toBe("expires");
    expect(reply.text).not.toContain("SecretProbeValue");
    expect((await call("GET", "/api/v1/tailscale/credential")).json.data).toMatchObject({ configured: false });
    expect(everythingStored(fx!.home, fx!.db, fx!.log())).not.toContain("SecretProbeValue");
  }, 30_000);
});

describe("AC-023 API: operações e recusas", () => {
  // SPECSFY: SPEC-0117 US-007 FR-010 FR-003 FR-009 NFR-003 AC-023
  test("AC-023 aprovar, vencimento da chave e remover máquina passam pelas operações com plano e confirmação", async () => {
    await start();
    const approved = await operate({ command: ["tailscale", "device", "approve"], args: ["web-2"] });
    expect(approved.status, JSON.stringify(approved.result)).toBe("succeeded");
    expect(lab!.calls.some((c) => c.method === "POST" && c.path === "/api/v2/device/nWEB2API/authorized")).toBe(true);
    const expiry = await operate({ command: ["tailscale", "device", "expiry"], args: ["web-2", "off"] });
    expect(expiry.status, JSON.stringify(expiry.result)).toBe("succeeded");
    expect(lab!.calls.some((c) => c.method === "POST" && c.path === "/api/v2/device/nWEB2API/key")).toBe(true);
    // Without the name typed, the plan already refuses.
    const unnamed = await plan({ command: ["tailscale", "device", "remove"], args: ["web-2"] });
    expect(unnamed.json.data.status).toBe("failed");
    expect(JSON.stringify(unnamed.json.data.result)).toMatch(/confirm-name web-2/);
    const removed = await operate({ command: ["tailscale", "device", "remove"], args: ["web-2"], options: { "confirm-name": "web-2" } });
    expect(removed.status, JSON.stringify(removed.result)).toBe("succeeded");
    expect(lab!.calls.some((c) => c.method === "DELETE" && c.path === "/api/v2/device/nWEB2API")).toBe(true);
    // This machine is never removed.
    const self = await plan({ command: ["tailscale", "device", "remove"], args: ["vps-01"], options: { "confirm-name": "vps-01" } });
    expect(self.json.data.status).toBe("failed");
    expect(JSON.stringify(self.json.data.result)).toMatch(/tailscale logout/);
    expect(lab!.calls.some((c) => c.method === "DELETE" && c.path.includes("nSELF1API"))).toBe(false);
    noLeak();
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-003 FR-009 NFR-003 AC-023
  test("AC-023 preparar a rede e remover a credencial são operações, e a remoção pede o nome da rede", async () => {
    await start();
    const prepared = await operate({ command: ["tailscale", "network", "prepare"] });
    expect(prepared.status, JSON.stringify(prepared.result)).toBe("succeeded");
    const write = lab!.calls.find((c) => c.method === "POST" && c.path === "/api/v2/tailnet/-/acl")!;
    expect(write.headers["if-match"]).toBe(ETAG);
    expect(write.body).toContain("tag:setupvibe");
    const unnamed = await plan({ command: ["tailscale", "credential", "remove"] });
    expect(unnamed.json.data.status).toBe("failed");
    const removed = await operate({ command: ["tailscale", "credential", "remove"], options: { "confirm-name": "tail1234.ts.net" } });
    expect(removed.status, JSON.stringify(removed.result)).toBe("succeeded");
    expect((await call("GET", "/api/v1/tailscale/credential")).json.data).toMatchObject({ configured: false });
    noLeak();
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-003 FR-009 NFR-003 AC-023
  test("AC-023 entrar com a credencial roda com --after: a resposta sai antes e o resultado vem do registro", async () => {
    await start();
    lab!.status = LOCAL_LOGGED_OUT;
    const entered = await operate({ command: ["tailscale", "enroll"] });
    expect(entered.status, JSON.stringify(entered.result)).toBe("succeeded");
    const argv = lab!.runs.at(-1)!.argv;
    expect(argv).toContain("--after");
    expect(argv).toContain("--yes");
    expect(entered.result.data).toMatchObject({ scheduled: true, after: 5 });
    // The key went only to the stdin of the detached half, never to an argv.
    expect(lab!.detached.length).toBe(1);
    expect(lab!.detached[0]!.input).toContain(ENTRY_KEY);
    expect(lab!.local.some((c) => c.argv.includes("up"))).toBe(false);
    // The record of the detached half, without the key, is read by its route.
    expect((await call("GET", "/api/v1/tailscale/enroll")).json.data).toMatchObject({ available: false });
    writeFileSync(join(fx!.home, ".setupvibe", "tailscale-enroll.json"), JSON.stringify({ ok: true, keyId: "kENTRY0117API", state: "Running", at: "2026-12-29T12:00:05.000Z" }), { mode: 0o600 });
    const record = await call("GET", "/api/v1/tailscale/enroll");
    expect(record.status, record.text).toBe(200);
    expect(record.json.data).toMatchObject({ available: true, ok: true, keyId: "kENTRY0117API", state: "Running" });
    noLeak();
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-003 FR-009 NFR-003 US-005 FR-007 FR-011 NFR-001 AC-023 AC-018
  test("AC-023 credential connect é recusada com a rota própria e key create com a CLI", async () => {
    await start();
    const connect = await plan({ command: ["tailscale", "credential", "connect"] });
    expect(connect.status).toBe(400);
    expect(connect.json.error.code).toBe("invalid_argument");
    expect(connect.json.error.message).toContain("POST /api/v1/tailscale/credential");
    const key = await plan({ command: ["tailscale", "key", "create"], options: { reveal: true } });
    expect(key.status).toBe(400);
    expect(key.json.error.code).toBe("invalid_argument");
    expect(key.json.error.message).toContain("tailscale key create --reveal");
    const hidden = await plan({ command: ["tailscale", "enroll"], options: { "detached-run": true } });
    expect([hidden.status, hidden.json.error.code]).toEqual([400, "unknown_option"]);
    expect(lab!.runs).toEqual([]);
    expect(lab!.changes()).toEqual([]);
  });

  // SPECSFY: SPEC-0117 US-007 FR-010 FR-003 FR-009 NFR-003 AC-023
  test("AC-023 as rotas novas estão no OpenAPI com o acesso de cada uma", async () => {
    await start({ connected: false });
    const doc = (await call("GET", "/api/v1/openapi.json")).json;
    for (const path of ["/api/v1/tailscale/credential", "/api/v1/tailscale/network", "/api/v1/tailscale/network/devices/{id}", "/api/v1/tailscale/network/policy", "/api/v1/tailscale/network/key", "/api/v1/tailscale/enroll"]) {
      expect(doc.paths[path]?.get, path).toBeDefined();
      expect(doc.paths[path].get.description).toMatch(/session or the API key/);
    }
    const post = doc.paths["/api/v1/tailscale/credential"].post;
    expect(post.description).toMatch(/signed-in session/);
    expect(post.description).toMatch(/session_required/);
    const secret = post.requestBody.content["application/json"].schema.properties.secret;
    expect(secret.writeOnly).toBe(true);
    expect(doc.tags.some((t: { name: string }) => t.name === "tailscale")).toBe(true);
    expect(DEVICES.length).toBe(3);
  });
});
