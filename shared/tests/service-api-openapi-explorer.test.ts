/**
 * The OpenAPI document that the API screen explores (spec 0050, FR-004,
 * FR-005 and FR-006): every route of the real service (authentication,
 * settings, API, MCP over HTTP and `/healthz`) with tag, short summary,
 * description, success answer and the error envelope; security per access
 * rule; the write mark; a valid OpenAPI 3.1 document in the four editions
 * with the service; the same access rule as the other routes; and no secret
 * of the machine inside it.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import SwaggerParser from "@apidevtools/swagger-parser";
import { HOME_VARIABLE } from "../core/config/paths";
import { openApiDocument } from "../service/api/openapi";
import { createAccount, createSession, replaceCredential, setSetting } from "../service/auth/store";
import { digest, newApiKey, newSessionToken } from "../service/auth/tokens";
import { rotateMcpUrl } from "../service/mcp-http/token";
import { openServiceLog } from "../service/log";
import { Router } from "../service/router";
import { startService, type ServiceHandle } from "../service/server";
import { FakeExecutor, FakeLive, freePort } from "./fixtures/service-api";

let handle: ServiceHandle | undefined;
let home: string | undefined;
let saved: string | undefined;

afterEach(async () => {
  await handle?.stop();
  handle = undefined;
  if (saved === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved;
  if (home) rmSync(home, { recursive: true, force: true });
  home = undefined;
});

/** The real service (authentication, API and MCP over HTTP) with an account and a session. */
async function start(edition: "server" | "linux" = "server") {
  saved = process.env[HOME_VARIABLE];
  home = mkdtempSync(join(tmpdir(), "sv-openapi-0050-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  const router = new Router();
  handle = await startService({
    host: "127.0.0.1",
    port: freePort(),
    router,
    handleSignals: false,
    collector: false,
    log: openServiceLog({ stdout: false }),
    auth: { announce: () => {} },
    api: { edition, live: new FakeLive(), executor: new FakeExecutor().exec },
  });
  createAccount(handle.db, { pinHash: "not-used-here", settings: { apiEnabled: false, dockerEnabled: false } });
  const token = newSessionToken();
  createSession(handle.db, digest(token), Math.floor(Date.now() / 1000), "127.0.0.1", "test");
  const cookie = `setupvibe_session=${token}`;
  const fetchDoc = async (headers: Record<string, string> = { Cookie: cookie }) => fetch(`${handle!.url}/api/v1/openapi.json`, { headers });
  return { router, db: handle.db, url: handle.url, token, cookie, fetchDoc, doc: async () => (await (await fetchDoc()).json()) as any };
}

const toOpenPath = (path: string) => path.replace(/:([A-Za-z_]+)/g, "{$1}");
const operations = (doc: any) => Object.entries<any>(doc.paths).flatMap(([path, item]) => Object.entries<any>(item).map(([method, op]) => ({ path, method, op })));

describe("SPEC-0050 documento OpenAPI do explorador", () => {
  // SPECSFY: SPEC-0050 AC-009 US-002 FR-004 FR-005
  test("AC-009 as rotas que escrevem levam a marca e o aviso; operations descreve plano e confirmação", async () => {
    const s = await start();
    const doc = await s.doc();
    const writes = operations(doc).filter((o) => o.method !== "get");
    expect(writes.length).toBeGreaterThan(10);
    for (const { path, method, op } of writes) {
      expect(op["x-setupvibe-writes"], `${method} ${path}`).toBe(true);
      expect(String(op.description), `${method} ${path}`).toStartWith("**Changes this machine.**");
    }
    for (const { path, op } of operations(doc).filter((o) => o.method === "get")) expect(op["x-setupvibe-writes"], path).toBeUndefined();
    const run = doc.paths["/api/v1/operations"].post.description as string;
    for (const word of ["dry_run", "plan_id", "confirm", "sudo_secret"]) expect(run).toContain(word);
  });

  // SPECSFY: SPEC-0050 AC-010 US-003 FR-005
  test("AC-010 toda rota HTTP registrada aparece com tag descrita, resumo, descrição, sucesso e erros no envelope", async () => {
    const s = await start();
    const doc = await s.doc();
    const tags = new Map<string, string>((doc.tags ?? []).map((t: any) => [t.name, t.description]));
    const routes = s.router.routes().filter((r) => r.method !== "WS" && !(r.path === "/mcp/:hash" && r.method !== "POST") && !r.path.startsWith("/api/v1/test/"));
    expect(routes.length).toBeGreaterThan(40);
    for (const route of routes) {
      const op = doc.paths[toOpenPath(route.path)]?.[route.method.toLowerCase()];
      expect(op, `${route.method} ${route.path}`).toBeTruthy();
    }
    for (const { path, method, op } of operations(doc)) {
      const where = `${method} ${path}`;
      expect(op.tags?.length, where).toBe(1);
      expect(tags.get(op.tags[0]), `${where} tag ${op.tags[0]}`).toBeTruthy();
      expect(op.summary?.length, where).toBeGreaterThan(5);
      expect(op.summary.length, `${where} summary is short`).toBeLessThanOrEqual(80);
      expect(op.description?.length ?? 0, where).toBeGreaterThan(op.summary.length);
      const success = Object.keys(op.responses).filter((status) => status.startsWith("2"));
      expect(success.length, where).toBeGreaterThan(0);
      for (const status of success) if (status !== "204") expect(Object.values<any>(op.responses[status].content ?? {})[0]?.schema, `${where} ${status}`).toBeTruthy();
      for (const [status, answer] of Object.entries<any>(op.responses)) {
        if (Number(status) < 400) continue;
        expect(Object.values<any>(answer.content ?? {})[0]?.schema?.$ref, `${where} ${status}`).toBe("#/components/schemas/Error");
      }
    }
  });

  // SPECSFY: SPEC-0050 AC-011 US-003 FR-005
  test("AC-011 o documento é OpenAPI 3.1 válido nas quatro edições com serviço, com info e servers", async () => {
    const s = await start();
    const served = await s.doc();
    for (const doc of [served, openApiDocument("linux"), openApiDocument("remote"), openApiDocument("omarchy")]) {
      await SwaggerParser.validate(structuredClone(doc));
      expect(doc.openapi).toBe("3.1.0");
      expect(doc.info.title).toBeTruthy();
      expect(doc.info.version).toMatch(/^\d+\.\d+\.\d+/);
      expect(doc.info.description.length).toBeGreaterThan(200);
      expect(doc.servers[0].url).toBe("/");
      expect(doc.servers[0].description).toBeTruthy();
    }
  });

  // SPECSFY: SPEC-0050 AC-012 US-003 FR-005 FR-006
  test("AC-012 security de cada operação segue a regra de acesso registrada", async () => {
    const s = await start();
    const doc = await s.doc();
    expect(doc.components.securitySchemes.cookieAuth).toMatchObject({ type: "apiKey", in: "cookie", name: "setupvibe_session" });
    expect(doc.components.securitySchemes.bearerAuth).toMatchObject({ type: "http", scheme: "bearer" });
    const expected = (auth: string) => (auth === "session-or-key" ? [{ cookieAuth: [] }, { bearerAuth: [] }] : auth === "session" ? [{ cookieAuth: [] }] : []);
    for (const route of s.router.routes().filter((r) => r.method !== "WS" && !(r.path === "/mcp/:hash" && r.method !== "POST"))) {
      const op = doc.paths[toOpenPath(route.path)][route.method.toLowerCase()];
      expect(op.security, `${route.method} ${route.path} (${route.auth})`).toEqual(expected(route.auth));
    }
    expect(doc.paths["/mcp/{hash}"].post.description).toContain("hash");
    expect(doc.paths["/healthz"].get.security).toEqual([]);
  });

  // SPECSFY: SPEC-0050 AC-013 US-003 FR-006 NFR-001
  test("AC-013 openapi.json exige credencial: 401 sem nada, 200 com sessão e com a chave da API", async () => {
    const s = await start();
    const none = await s.fetchDoc({});
    expect(none.status).toBe(401);
    const text = await none.text();
    expect(text).not.toContain("/api/v1/system");
    expect((await s.fetchDoc()).status).toBe(200);
    const { key, prefix } = newApiKey();
    replaceCredential(s.db, "api_key", digest(key), prefix);
    setSetting(s.db, "api.enabled", "true");
    expect((await s.fetchDoc({ Authorization: `Bearer ${key}` })).status).toBe(200);
  });

  // SPECSFY: SPEC-0050 AC-014 US-002 FR-005 NFR-001
  test("AC-014 nenhum segredo da máquina aparece no documento servido", async () => {
    const s = await start();
    const { key, prefix } = newApiKey();
    replaceCredential(s.db, "api_key", digest(key), prefix);
    const mcp = rotateMcpUrl(s.url, s.db);
    const hash = mcp.url.split("/mcp/")[1]!;
    const text = await (await s.fetchDoc()).text();
    for (const secret of [s.token, key, prefix, hash, hash.slice(0, 12)]) expect(text).not.toContain(secret);
    expect(text).toContain("svk_...");
    expect(JSON.parse(text)).toEqual(JSON.parse(JSON.stringify(openApiDocument("server"))));
  });
});
