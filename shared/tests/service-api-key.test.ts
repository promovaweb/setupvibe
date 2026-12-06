/**
 * API key of the service (spec 0030, US-005): generation shown once,
 * Bearer authentication, revocation and uniform refusals without leaks.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { API_KEY_PATTERN, digest, newApiKey, safeEqual } from "../service/auth/tokens";
import { call, createAccount, persistedText, startAuthService, tempHome, type TestService } from "./fixtures/service-auth";

let env: ReturnType<typeof tempHome>;
let service: TestService | undefined;

beforeEach(() => {
  env = tempHome("sv-key-");
});
afterEach(async () => {
  await service?.stop();
  service = undefined;
  env.restore();
});

const credential = (s: TestService) => s.handle.db.query("SELECT * FROM credentials WHERE kind = 'api_key'").get() as Record<string, unknown> | null;

describe("api key", () => {
  // SPECSFY: SPEC-0030 AC-017 US-005 FR-009 FR-005 NFR-001
  test("chave gerada aparece uma vez e autentica com Bearer", async () => {
    const sample = newApiKey();
    expect(sample.key).toMatch(API_KEY_PATTERN);
    expect(sample.prefix).toBe(sample.key.slice(0, 8));
    expect(safeEqual(digest(sample.key), digest(sample.key))).toBe(true);
    expect(safeEqual(digest(sample.key), digest(`${sample.key}x`))).toBe(false);

    service = await startAuthService();
    const cookie = await createAccount(service);
    const reply = await call(service.base, "POST", "/api/v1/settings/api-key", { cookie });
    expect(reply.status).toBe(201);
    const key = reply.json.data.key as string;
    expect(key).toMatch(/^svk_[A-Za-z0-9_-]{43}$/);
    expect(reply.json.data.prefix).toBe(key.slice(0, 8));
    expect(typeof reply.json.data.createdAt).toBe("string");
    const row = credential(service)!;
    expect(row.prefix).toBe(key.slice(0, 8));
    expect(Buffer.from(row.digest as Uint8Array).toString("hex")).toBe(createHash("sha256").update(key).digest("hex"));
    const view = await call(service.base, "GET", "/api/v1/settings", { cookie });
    expect(view.text).not.toContain(key);
    expect(view.json.data.apiKey.prefix).toBe(key.slice(0, 8));
    const used = await call(service.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer ${key}` } });
    expect(used.status).toBe(200);
    expect(credential(service)!.last_used_at).toBeTruthy();
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie })).json.data.apiKey.lastUsedAt).toBeTruthy();
    const again = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;
    expect(again).not.toBe(key);
    expect((await call(service.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer ${key}` } })).status).toBe(401);
    expect((await call(service.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer ${again}` } })).status).toBe(200);

    const cross = await call(service.base, "POST", "/api/v1/settings/api-key", { cookie, headers: { "Sec-Fetch-Site": "cross-site" } });
    expect(cross.status).toBe(403);
    expect(Buffer.from(credential(service)!.digest as Uint8Array).toString("hex")).toBe(createHash("sha256").update(again).digest("hex"));
  });

  // SPECSFY: SPEC-0030 AC-018 US-005 FR-009 NFR-004
  test("revogação invalida a chave e repete com 204", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const key = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;
    const removed = await call(service.base, "DELETE", "/api/v1/settings/api-key", { cookie });
    expect(removed.status).toBe(204);
    expect(removed.text).toBe("");
    const old = await call(service.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer ${key}` } });
    expect(old.status).toBe(401);
    expect(old.json.error.code).toBe("invalid_key");
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie })).json.data.apiKey).toEqual({ exists: false });
    expect((await call(service.base, "DELETE", "/api/v1/settings/api-key", { cookie })).status).toBe(204);
    expect(credential(service)).toBeNull();
    expect(persistedText(service)).toContain("api_key_revoked");
  });

  // SPECSFY: SPEC-0030 AC-019 US-005 FR-009 FR-006 FR-011 NFR-001
  test("chave malformada dá 401 igual e chave não entra no log", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const revoked = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;
    const key = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;
    const replies = await Promise.all(["Bearer abc", "Basic xyz", `Bearer ${revoked}`].map((value) => call(service!.base, "GET", "/api/v1/test/echo", { headers: { Authorization: value } })));
    for (const r of replies) {
      expect(r.status).toBe(401);
      expect(r.json.error.code).toBe("invalid_key");
    }
    expect(new Set(replies.map((r) => r.text)).size).toBe(1);
    const sessionOnly = await call(service.base, "POST", "/api/v1/settings/api-key", { headers: { Authorization: `Bearer ${key}` } });
    expect(sessionOnly.status).toBe(403);
    expect(sessionOnly.json.error.code).toBe("session_required");
    const persisted = persistedText(service);
    for (const leak of [key, revoked, key.slice(8), revoked.slice(8), "Authorization", "Bearer"]) expect(persisted).not.toContain(leak);
    expect(readFileSync(service.logPath, "utf8")).toContain("api_key_created");
  });
});
