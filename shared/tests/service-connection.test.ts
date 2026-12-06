/**
 * Whether the current connection protects a password (spec 0036, FR-008):
 * `GET /api/v1/settings` carries `connection: { secure, reason }`, secure
 * over HTTPS (directly or from a local proxy), on loopback and inside the
 * tailnet (100.64.0.0/10, fd7a:115c:a1e0::/48), plain otherwise. The web
 * warns before the sudo password field when it is not secure.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { connectionSecurity } from "../service/auth/connection";
import { createAccount, createSession } from "../service/auth/store";
import { digest, newSessionToken } from "../service/auth/tokens";
import { openServiceLog } from "../service/log";
import { Router } from "../service/router";
import { startService, type ServiceHandle } from "../service/server";
import { FakeExecutor, FakeLive, freePort } from "./fixtures/service-api";

const req = (url: string, headers: Record<string, string> = {}) => new Request(url, { headers });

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

describe("segurança da conexão", () => {
  // SPECSFY: SPEC-0036 AC-012 US-003 FR-008
  test("AC-012 loopback e tailnet dão connection secure true, também em GET /api/v1/settings", async () => {
    expect(connectionSecurity(req("http://127.0.0.1:7373/"), "127.0.0.1")).toEqual({ secure: true, reason: "loopback" });
    expect(connectionSecurity(req("http://[::1]:7373/"), "::1")).toEqual({ secure: true, reason: "loopback" });
    for (const ip of ["100.101.102.103", "100.64.0.1", "100.127.255.254", "::ffff:100.100.1.1", "fd7a:115c:a1e0::1", "FD7A:115C:A1E0:ab12::9"]) {
      expect(connectionSecurity(req("http://host:7373/"), ip), ip).toEqual({ secure: true, reason: "tailnet" });
    }
    expect(connectionSecurity(req("http://host:7373/"), "100.128.0.1").secure).toBe(false);

    saved = process.env[HOME_VARIABLE];
    home = mkdtempSync(join(tmpdir(), "sv-conn-"));
    process.env[HOME_VARIABLE] = join(home, ".setupvibe");
    handle = await startService({
      host: "127.0.0.1",
      port: freePort(),
      router: new Router(),
      handleSignals: false,
      collector: false,
      log: openServiceLog({ stdout: false }),
      auth: { announce: () => {} },
      api: { edition: "linux", live: new FakeLive(), executor: new FakeExecutor().exec },
    });
    createAccount(handle.db, { username: "luiz", passwordHash: "not-used-here", settings: { apiEnabled: true, dockerEnabled: false } });
    const token = newSessionToken();
    createSession(handle.db, digest(token), Math.floor(Date.now() / 1000), "127.0.0.1", "test");
    const settings = await fetch(`${handle.url}/api/v1/settings`, { headers: { Cookie: `setupvibe_session=${token}` } });
    expect(settings.status).toBe(200);
    const body = (await settings.json()) as { data: { connection: unknown } };
    expect(body.data.connection).toEqual({ secure: true, reason: "loopback" });
    const proxied = await fetch(`${handle.url}/api/v1/settings`, { headers: { Cookie: `setupvibe_session=${token}`, "X-Forwarded-For": "192.168.0.20" } });
    expect(((await proxied.json()) as { data: { connection: unknown } }).data.connection).toEqual({ secure: false, reason: "plain" });
  });

  // SPECSFY: SPEC-0036 AC-013 US-003 FR-008 NFR-001
  test("AC-013 HTTPS por proxy local é seguro e o cabeçalho forjado de IP comum não", () => {
    expect(connectionSecurity(req("http://127.0.0.1:7373/", { "X-Forwarded-Proto": "https", "X-Forwarded-For": "203.0.113.9" }), "127.0.0.1")).toEqual({ secure: true, reason: "https" });
    expect(connectionSecurity(req("https://host/"), "203.0.113.9")).toEqual({ secure: true, reason: "https" });
    expect(connectionSecurity(req("http://host:7373/", { "X-Forwarded-Proto": "https" }), "203.0.113.9")).toEqual({ secure: false, reason: "plain" });
    expect(connectionSecurity(req("http://host:7373/", { "X-Forwarded-For": "127.0.0.1" }), "203.0.113.9")).toEqual({ secure: false, reason: "plain" });
    expect(connectionSecurity(req("http://127.0.0.1:7373/", { "X-Forwarded-For": "100.90.1.2" }), "127.0.0.1")).toEqual({ secure: true, reason: "tailnet" });
  });

  // SPECSFY: SPEC-0036 AC-015 US-003 FR-008
  test("AC-015 IP da rede local por HTTP dá connection secure false com reason plain", () => {
    for (const ip of ["192.168.0.20", "10.0.0.5", "::ffff:192.168.1.7", "2001:db8::1", "172.16.0.9"]) {
      expect(connectionSecurity(req("http://host:7373/"), ip), ip).toEqual({ secure: false, reason: "plain" });
    }
  });
});
