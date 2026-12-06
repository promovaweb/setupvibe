/**
 * Settings routes (spec 0030, FR-006 to FR-009), all with auth `session`:
 * - `GET /api/v1/settings` returns `SettingsView`: permissions, Docker socket
 *   access and the API key metadata, never a secret, plus `connection`
 *   (spec 0036): whether this connection protects a password, so the web
 *   warns before the sudo password field;
 * - `PATCH /api/v1/settings` changes `apiEnabled` and `dockerEnabled`,
 *   records `settings_changed` per field and, when Docker is turned on,
 *   checks the socket (`socketAccessible` with a hint when it fails; the
 *   choice is kept anyway);
 * - `POST /api/v1/settings/password` checks the current password (403
 *   `invalid_current_password`, counted in the attempt limit), stores the
 *   new hash and revokes every other session;
 * - `POST /api/v1/settings/api-key` creates `svk_...`, shown only in this
 *   answer, and invalidates the previous key; `DELETE` revokes it (204,
 *   idempotent);
 * - `GET /api/v1/settings/mcp-url` returns the state of the URL of the MCP
 *   over HTTP (spec 0032) without the hash; `POST` generates or replaces it
 *   with `rotateMcpUrl` and returns the full URL only in this answer (201);
 *   `DELETE` revokes it (204, idempotent). The URL starts with the address
 *   the browser used (`X-Forwarded-Host` and `-Proto` from a local proxy).
 *   Only a session reaches them, never the API key (FR-013).
 */
import { accessSync, constants, existsSync } from "node:fs";
import type { Router } from "../router.ts";
import { HttpError, jsonOk } from "../router.ts";
import { audit, FieldsError, guarded, noContent, readFields, seconds, type AuthRuntime, type DockerProbeResult } from "./guard.ts";
import { hashPassword, PASSWORD_MAX, validatePassword, verifyPassword } from "./passwords.ts";
import { connectionSecurity } from "./connection.ts";
import { clientIp, failure, retryAfter, tooManyAttempts } from "./rate-limit.ts";
import { deleteCredential, getAccount, getCredential, getPermissions, replaceCredential, revokeSessions, setSetting, updatePassword } from "./store.ts";
import { digest, newApiKey } from "./tokens.ts";
import { mcpUrlStatus, revokeMcpUrl, rotateMcpUrl } from "../mcp-http/token.ts";
import { isLoopback } from "./rate-limit.ts";
import type { RouteContext } from "../router.ts";
import type { FieldCode, Principal, SettingsView } from "./types.ts";

/** Hint shown when the service user cannot open the Docker socket. */
export function dockerHint(socket: string): string {
  if (!existsSync(socket)) return `The Docker socket ${socket} does not exist: install Docker or start it, then turn the access on again.`;
  return `The service user cannot open ${socket}. Add it to the docker group (sudo usermod -aG docker <user>) and restart the service.`;
}

/** Checks read and write access to the socket without connecting. */
export function socketAccess(socket: string): DockerProbeResult {
  try {
    accessSync(socket, constants.R_OK | constants.W_OK);
    return { accessible: true };
  } catch {
    return { accessible: false, hint: dockerHint(socket) };
  }
}

/** Access check plus `GET /_ping` with a 2 s timeout; any HTTP answer proves the socket opens. */
export async function probeDockerSocket(socket: string): Promise<DockerProbeResult> {
  const access = socketAccess(socket);
  if (!access.accessible) return access;
  try {
    await fetch("http://docker/_ping", { unix: socket, signal: AbortSignal.timeout(2000) });
    return { accessible: true };
  } catch {
    return { accessible: false, hint: dockerHint(socket) };
  }
}

/** Settings without secrets; `probe` connects to the socket (only right after Docker is turned on). */
export async function settingsView(runtime: AuthRuntime, probe: boolean): Promise<SettingsView> {
  const account = getAccount(runtime.db);
  const permissions = getPermissions(runtime.db);
  const key = getCredential(runtime.db, "api_key");
  const mcp = mcpUrlStatus(runtime.db);
  const check = probe && permissions.dockerEnabled ? await runtime.dockerProbe(runtime.dockerSocket) : runtime.dockerAccess(runtime.dockerSocket);
  return {
    username: account?.username ?? "",
    apiEnabled: permissions.apiEnabled,
    dockerEnabled: permissions.dockerEnabled,
    docker: { socketAccessible: check.accessible, ...(check.accessible ? {} : { hint: check.hint ?? dockerHint(runtime.dockerSocket) }) },
    apiKey: key ? { exists: true, prefix: key.prefix, createdAt: key.createdAt, lastUsedAt: key.lastUsedAt } : { exists: false },
    mcpUrl: { enabled: mcp.enabled, prefix: mcp.prefix, createdAt: mcp.created_at, lastUsedAt: mcp.last_used_at },
  };
}

/** Address the browser used: the request origin, or the forwarded host and scheme of a local proxy. */
export function requestBase(ctx: RouteContext): string {
  const url = new URL(ctx.request.url);
  if (isLoopback(ctx.ip)) {
    const host = ctx.request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const proto = ctx.request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    if (host && /^[A-Za-z0-9.:\[\]-]{1,255}$/.test(host)) return `${proto === "https" ? "https" : "http"}://${host}`;
  }
  return url.origin;
}

/** Registers the settings routes. */
export function registerSettingsRoutes(router: Router, runtime: AuthRuntime): void {
  router.registerRoute({
    method: "GET",
    path: "/api/v1/settings",
    auth: "session",
    handler: guarded(async (ctx) => jsonOk({ ...(await settingsView(runtime, false)), connection: connectionSecurity(ctx.request, ctx.ip) })),
  });

  router.registerRoute({
    method: "PATCH",
    path: "/api/v1/settings",
    auth: "session",
    handler: guarded(async (ctx) => {
      const body = await readFields(ctx.request, ["apiEnabled", "dockerEnabled"]);
      const fields: Record<string, FieldCode> = {};
      for (const key of ["apiEnabled", "dockerEnabled"] as const) if (body[key] !== undefined && typeof body[key] !== "boolean") fields[key] = "invalid_type";
      if (Object.keys(fields).length) throw new FieldsError(fields);
      const before = getPermissions(runtime.db);
      const ip = clientIp(ctx.request, ctx.ip);
      const now = new Date(runtime.now());
      const changes: Array<{ field: "apiEnabled" | "dockerEnabled"; key: "api.enabled" | "docker.enabled" }> = [
        { field: "apiEnabled", key: "api.enabled" },
        { field: "dockerEnabled", key: "docker.enabled" },
      ];
      runtime.db.transaction(() => {
        for (const { field, key } of changes) {
          const value = body[field];
          if (typeof value !== "boolean" || value === before[field]) continue;
          setSetting(runtime.db, key, String(value), now);
          audit(runtime, "settings_changed", ip, { field, from: before[field], to: value });
        }
      }).immediate();
      const turnedOn = body.dockerEnabled === true && !before.dockerEnabled;
      return jsonOk(await settingsView(runtime, turnedOn || body.dockerEnabled === true));
    }),
  });

  router.registerRoute({
    method: "POST",
    path: "/api/v1/settings/password",
    auth: "session",
    handler: guarded(async (ctx) => {
      const body = await readFields(ctx.request, ["currentPassword", "newPassword"]);
      const fields: Record<string, FieldCode> = {};
      if (typeof body.currentPassword !== "string" || body.currentPassword === "") fields.currentPassword = body.currentPassword === undefined || body.currentPassword === "" ? "required" : "invalid_type";
      else if (body.currentPassword.length > PASSWORD_MAX) fields.currentPassword = "too_long";
      const fresh = validatePassword(body.newPassword);
      if (fresh) fields.newPassword = fresh;
      if (Object.keys(fields).length) throw new FieldsError(fields);
      const ip = clientIp(ctx.request, ctx.ip);
      const wait = retryAfter(runtime.db, ip, seconds(runtime));
      if (wait) throw tooManyAttempts(wait);
      const account = getAccount(runtime.db)!;
      if (!(await verifyPassword(body.currentPassword as string, account.passwordHash))) {
        failure(runtime.db, ip, "current_password", seconds(runtime));
        throw new HttpError(403, "invalid_current_password", "The current password is wrong.");
      }
      if (body.newPassword === body.currentPassword) throw new FieldsError({ newPassword: "same_as_current" });
      const hash = await hashPassword(body.newPassword as string, runtime.passwordParams);
      const principal = ctx.principal as Extract<Principal, { kind: "session" }>;
      let revoked = 0;
      runtime.db.transaction(() => {
        updatePassword(runtime.db, hash, new Date(runtime.now()));
        revoked = revokeSessions(runtime.db, { except: principal.sessionId });
      }).immediate();
      audit(runtime, "password_changed", ip, { sessionsRevoked: revoked });
      return jsonOk({ sessionsRevoked: revoked });
    }),
  });

  router.registerRoute({
    method: "POST",
    path: "/api/v1/settings/api-key",
    auth: "session",
    handler: guarded(async (ctx) => {
      await readFields(ctx.request, []);
      const { key, prefix } = newApiKey();
      const info = replaceCredential(runtime.db, "api_key", digest(key), prefix, new Date(runtime.now()));
      audit(runtime, "api_key_created", clientIp(ctx.request, ctx.ip), { prefix });
      return jsonOk({ key, prefix, createdAt: info.createdAt }, 201);
    }),
  });

  router.registerRoute({
    method: "GET",
    path: "/api/v1/settings/mcp-url",
    auth: "session",
    handler: guarded(() => jsonOk(mcpUrlStatus(runtime.db))),
  });

  router.registerRoute({
    method: "POST",
    path: "/api/v1/settings/mcp-url",
    auth: "session",
    handler: guarded(async (ctx) => {
      await readFields(ctx.request, []);
      const generated = rotateMcpUrl(requestBase(ctx), runtime.db, runtime.now());
      audit(runtime, "mcp_url_created", clientIp(ctx.request, ctx.ip), { prefix: generated.prefix });
      return jsonOk(generated, 201);
    }),
  });

  router.registerRoute({
    method: "DELETE",
    path: "/api/v1/settings/mcp-url",
    auth: "session",
    handler: guarded((ctx) => {
      if (revokeMcpUrl(runtime.db).revoked) audit(runtime, "mcp_url_revoked", clientIp(ctx.request, ctx.ip));
      return noContent();
    }),
  });

  router.registerRoute({
    method: "DELETE",
    path: "/api/v1/settings/api-key",
    auth: "session",
    handler: guarded((ctx) => {
      if (deleteCredential(runtime.db, "api_key")) audit(runtime, "api_key_revoked", clientIp(ctx.request, ctx.ip));
      return noContent();
    }),
  });
}
