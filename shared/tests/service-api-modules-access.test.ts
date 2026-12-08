/**
 * Spec 0043, FR-006: `GET /api/v1/modules` keeps every module of the TUI
 * (spec 0031, AC-025) and says who can read each route: `access` is
 * `session-or-key` when the API key reads it and `session` when only the
 * session of the web does (the Service module, read by /api/v1/settings).
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { createAccount, replaceCredential } from "../service/auth/store";
import { digest, newApiKey } from "../service/auth/tokens";
import { openServiceLog } from "../service/log";
import { Router } from "../service/router";
import { startService, type ServiceHandle } from "../service/server";
import { FakeExecutor, FakeLive, freePort, startApiFixture, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
let handle: ServiceHandle | undefined;
let home: string | undefined;
const savedHome = process.env[HOME_VARIABLE];
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
  await handle?.stop();
  handle = undefined;
  if (savedHome === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = savedHome;
  if (home) rmSync(home, { recursive: true, force: true });
  home = undefined;
});

/** The service with the real guard of spec 0030, an account with the API on and an API key. */
async function realService() {
  home = mkdtempSync(join(tmpdir(), "sv-modules-access-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  handle = await startService({
    host: "127.0.0.1",
    port: freePort(),
    router: new Router(),
    handleSignals: false,
    collector: false,
    log: openServiceLog({ stdout: false }),
    auth: { announce: () => {} },
    api: { edition: "server", live: new FakeLive(), executor: new FakeExecutor().exec, revalidateMs: 100 },
  });
  createAccount(handle.db, { pinHash: "not-used-here", settings: { apiEnabled: true, dockerEnabled: false } });
  const { key, prefix } = newApiKey();
  replaceCredential(handle.db, "api_key", digest(key), prefix);
  const url = handle.url;
  return (path: string) => fetch(`${url}${path}`, { headers: { Authorization: `Bearer ${key}` } });
}

type Entry = { id: string; route: string; access: string };

describe("SPEC-0043 FR-006: who reads each module route", () => {
  // SPECSFY: SPEC-0043 AC-016 US-001 FR-006 NFR-001
  test("AC-016: the service module is marked session; the others session-or-key", async () => {
    fx = await startApiFixture({ edition: "server" });
    const modules = (await fx.call("GET", "/api/v1/modules", { auth: "key" })).json.data as Entry[];
    const service = modules.find((m) => m.id === "service")!;
    expect(service).toMatchObject({ route: "/api/v1/settings", access: "session" });
    for (const entry of modules.filter((m) => m.id !== "service")) expect(entry.access).toBe("session-or-key");
    // The session sees the same list.
    expect((await fx.call("GET", "/api/v1/modules", { auth: "session" })).json.data).toEqual(modules);
  });

  // SPECSFY: SPEC-0043 AC-017 US-001 FR-006
  test("AC-017: the API key reads every route marked session-or-key and is refused on the one marked session", async () => {
    const get = await realService();
    const modules = ((await (await get("/api/v1/modules")).json()) as { data: Entry[] }).data;
    expect(modules.length).toBeGreaterThan(3);
    // Refusals of the credential; a read may still fail for its own reasons (Docker access off answers 403 docker_disabled).
    const credentialRefusal = new Set(["unauthorized", "invalid_key", "session_required", "api_disabled"]);
    for (const entry of modules) {
      const reply = await get(entry.route);
      const code = reply.ok ? "" : String(((await reply.json()) as { error?: { code?: string } }).error?.code);
      if (entry.access === "session-or-key") expect([entry.id, credentialRefusal.has(code)]).toEqual([entry.id, false]);
      else expect([entry.id, reply.status, code]).toEqual([entry.id, 403, "session_required"]);
    }
  });

  // SPECSFY: SPEC-0043 AC-018 US-001 FR-006
  test("AC-018: the OpenAPI document declares access on each module", async () => {
    fx = await startApiFixture({ edition: "server" });
    const doc = (await fx.call("GET", "/api/v1/openapi.json", { auth: "key" })).json;
    const text = JSON.stringify(doc);
    expect(text).toContain("session-or-key");
    expect(text).toMatch(/"access"/);
  });
});
