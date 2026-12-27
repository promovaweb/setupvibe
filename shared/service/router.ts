/**
 * Route table of the service HTTP server (spec 0029, FR-001 and NFR-002).
 *
 * Specs 0030 to 0033 add their routes with
 * `registerRoute({ method, path, auth, handler })`. `auth` is mandatory and
 * takes `none`, `first-run`, `session` or `session-or-key`; a route without a
 * valid rule makes the registration throw, so the service does not start.
 * The checker comes from spec 0030 and 0031 through `setAuthGuard()`; until
 * one is installed, every route whose rule is not `none` answers 503.
 * WebSocket routes use `upgradeWebSocket(path, auth, handlers)` with the
 * same rules.
 *
 * The router answers 404 for an unknown path and 405 for a known path with
 * another method, refuses a body above 1 MiB with 413 before reading it (a
 * route may declare another limit in `maxBody`, spec 0104),
 * turns errors into the envelope `{ ok: false, error: { code, message } }`
 * and adds the security headers to every response. Paths accept `:name`
 * segments, handed to the handler in `params`.
 */
import type { Server, ServerWebSocket, WebSocketHandler } from "bun";

/** Authentication rules a route may declare. */
export const AUTH_RULES = ["none", "first-run", "session", "session-or-key"] as const;
export type AuthRule = (typeof AUTH_RULES)[number];

export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

/** Largest request body the service reads. */
export const MAX_BODY_BYTES = 1024 * 1024;

/** Headers added to every response. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store",
});

/** HTTP status codes of the error envelope. */
/** 303 sends a page route to `/setup` or `/login` (spec 0030); 415 refuses a body that is not JSON. */
export type ErrorStatus = 303 | 400 | 401 | 403 | 404 | 405 | 409 | 413 | 415 | 429 | 500 | 503;

/** Error a handler or guard throws to answer with the envelope. */
export class HttpError extends Error {
  constructor(readonly status: ErrorStatus, readonly code: string, message: string, readonly headers: Record<string, string> = {}) {
    super(message);
    this.name = "HttpError";
  }
}

/** What a handler receives. */
export interface RouteContext {
  request: Request;
  url: URL;
  params: Record<string, string>;
  /** Client address. */
  ip: string;
  /** Rule of the route. */
  auth: AuthRule;
  /** What the guard returned for this request (account, key), when it set one. */
  principal?: unknown;
  /** Server that took the request, for streams that turn its idle timeout off (spec 0031). */
  server?: Server<WebSocketData>;
  /** The route takes a file as `application/octet-stream` (spec 0104); every other one only takes JSON. */
  binaryBody?: boolean;
}

export type RouteHandler = (ctx: RouteContext) => Response | Promise<Response>;

export interface RouteDefinition {
  method: HttpMethod;
  /** Absolute path; `:name` segments become params. */
  path: string;
  auth: AuthRule;
  handler: RouteHandler;
  /** Largest `Content-Length`, MAX_BODY_BYTES by default. A handler with a larger one reads in pieces, or with its own limit. */
  maxBody?: number;
  /** Takes a file as `application/octet-stream` instead of JSON. */
  binaryBody?: boolean;
}

/** Answer of the guard: allow (with an optional principal) or refuse with a status. */
export type AuthDecision =
  | { ok: true; principal?: unknown }
  | { ok: false; status: 303 | 401 | 403 | 409 | 415 | 429 | 503; code: string; message: string; headers?: Record<string, string> };

/** Checker of the rules other than `none`, installed by specs 0030 and 0031. */
export type AuthGuard = (rule: Exclude<AuthRule, "none">, ctx: RouteContext) => AuthDecision | Promise<AuthDecision>;

/** Data attached to an upgraded WebSocket. */
export interface WebSocketData {
  path: string;
  params: Record<string, string>;
  principal?: unknown;
  ip: string;
  /** Cookie, Authorization, Origin and Host of the upgrade, kept in memory to check the credential again (spec 0031); never logged. */
  headers?: Record<string, string>;
}

/** Handlers of one WebSocket route. */
export interface WebSocketRouteHandlers {
  /** Runs after the guard and before the upgrade; a response refuses the upgrade (spec 0031: client limit). */
  beforeUpgrade?(ctx: RouteContext): Response | undefined | Promise<Response | undefined>;
  open?(ws: ServerWebSocket<WebSocketData>): void | Promise<void>;
  message?(ws: ServerWebSocket<WebSocketData>, message: string | Buffer): void | Promise<void>;
  close?(ws: ServerWebSocket<WebSocketData>, code: number, reason: string): void | Promise<void>;
}

interface Compiled {
  method: HttpMethod | "WS";
  path: string;
  auth: AuthRule;
  parts: string[];
  handler?: RouteHandler;
  maxBody?: number;
  binaryBody?: boolean;
  ws?: WebSocketRouteHandlers;
}

/** JSON success envelope. */
export function jsonOk(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ ok: true, data }), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}

/** JSON error envelope. */
export function jsonError(status: ErrorStatus, code: string, message: string, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ ok: false, error: { code, message } }), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}

/** Returns the response with the security headers set. */
export function secure(response: Response): Response {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
  response.headers.delete("Server");
  return response;
}

/**
 * Reads the request body up to `limit` bytes; a larger body fails with 413
 * without being read to the end.
 */
export async function readBody(request: Request, limit = MAX_BODY_BYTES): Promise<Uint8Array> {
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > limit) throw new HttpError(413, "payload_too_large", `The body is larger than ${limit} bytes.`);
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      throw new HttpError(413, "payload_too_large", `The body is larger than ${limit} bytes.`);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/** Reads and parses a JSON body up to 1 MiB; invalid JSON fails with 400. */
export async function readJson<T = unknown>(request: Request, limit = MAX_BODY_BYTES): Promise<T> {
  const bytes = await readBody(request, limit);
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    throw new HttpError(400, "invalid_json", "The body is not valid JSON.");
  }
}

const split = (path: string) => path.split("/").filter(Boolean);

function validatePath(path: unknown): asserts path is string {
  if (typeof path !== "string" || !path.startsWith("/") || /[?#\s]/.test(path)) throw new Error(`Route path must be absolute without query: ${String(path)}.`);
}

function validateAuth(path: string, auth: unknown): asserts auth is AuthRule {
  if (!AUTH_RULES.includes(auth as AuthRule)) {
    throw new Error(`Route ${path} must declare auth as one of ${AUTH_RULES.join(", ")}; got ${JSON.stringify(auth)}.`);
  }
}

function match(parts: string[], target: string[]): Record<string, string> | undefined {
  if (parts.length !== target.length) return undefined;
  const params: Record<string, string> = {};
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    const value = target[i]!;
    if (part.startsWith(":")) {
      try {
        params[part.slice(1)] = decodeURIComponent(value);
      } catch {
        return undefined;
      }
    } else if (part !== value) return undefined;
  }
  return params;
}

/** One route table with its guard. */
export class Router {
  private readonly table: Compiled[] = [];
  private guard?: AuthGuard;

  /**
   * Adds a route.
   *
   * @throws when `auth` is missing or invalid, the method is unknown or the route already exists
   */
  registerRoute(definition: RouteDefinition): void {
    const { method, path, auth, handler, maxBody, binaryBody } = definition ?? ({} as RouteDefinition);
    validatePath(path);
    validateAuth(path, auth);
    if (!HTTP_METHODS.includes(method)) throw new Error(`Route ${path} has an unknown method: ${String(method)}.`);
    if (typeof handler !== "function") throw new Error(`Route ${method} ${path} needs a handler.`);
    if (this.table.some((r) => r.method === method && r.path === path)) throw new Error(`Route ${method} ${path} is already registered.`);
    this.table.push({ method, path, auth, parts: split(path), handler, maxBody, binaryBody });
  }

  /** Adds a WebSocket route with the same authentication rules. */
  upgradeWebSocket(path: string, auth: AuthRule, handlers: WebSocketRouteHandlers): void {
    validatePath(path);
    validateAuth(path, auth);
    if (this.table.some((r) => r.method === "WS" && r.path === path)) throw new Error(`WebSocket route ${path} is already registered.`);
    this.table.push({ method: "WS", path, auth, parts: split(path), ws: handlers });
  }

  /** Installs (or with undefined removes) the authentication checker. */
  setAuthGuard(guard: AuthGuard | undefined): void {
    this.guard = guard;
  }

  /**
   * Runs the installed guard for a rule, as a route would (spec 0031 checks
   * the credential of a live connection again with it).
   */
  async checkAuth(rule: Exclude<AuthRule, "none">, ctx: RouteContext): Promise<AuthDecision> {
    if (!this.guard) return { ok: false, status: 503, code: "auth_unavailable", message: "Authentication is not configured on this service yet." };
    return this.guard(rule, ctx);
  }

  /** True when a route with this method and path exists. */
  has(method: HttpMethod, path: string): boolean {
    return this.table.some((r) => r.method === method && r.path === path);
  }

  /** Registered routes, for diagnostics and documentation. */
  routes(): Array<{ method: string; path: string; auth: AuthRule }> {
    return this.table.map(({ method, path, auth }) => ({ method, path, auth }));
  }

  private async authorize(route: Compiled, ctx: RouteContext): Promise<Response | undefined> {
    if (route.auth === "none") return undefined;
    if (!this.guard) return jsonError(503, "auth_unavailable", "Authentication is not configured on this service yet.");
    const decision = await this.guard(route.auth, ctx);
    if (decision.ok) {
      ctx.principal = decision.principal;
      return undefined;
    }
    return jsonError(decision.status, decision.code, decision.message, decision.headers);
  }

  /**
   * Answers one request; returns undefined when the request became a
   * WebSocket. Every response carries the security headers.
   */
  async handle(request: Request, server: Server<WebSocketData> | undefined, ip: string): Promise<Response | undefined> {
    try {
      const url = new URL(request.url);
      const target = split(url.pathname);
      const declared = Number(request.headers.get("content-length") ?? "");
      const tooLarge = (limit: number) => (Number.isFinite(declared) && declared > limit ? secure(jsonError(413, "payload_too_large", `The body is larger than ${limit} bytes.`)) : undefined);
      const wantsSocket = request.headers.get("upgrade")?.toLowerCase() === "websocket";
      let pathMatched = false;
      for (const route of this.table) {
        const params = match(route.parts, target);
        if (!params) continue;
        pathMatched = true;
        if (route.method === "WS" ? !wantsSocket || request.method !== "GET" : route.method !== request.method) continue;
        const large = tooLarge(route.maxBody ?? MAX_BODY_BYTES);
        if (large) return large;
        const ctx: RouteContext = { request, url, params, ip, auth: route.auth, ...(server ? { server } : {}), ...(route.binaryBody ? { binaryBody: true } : {}) };
        const refused = await this.authorize(route, ctx);
        if (refused) return secure(refused);
        if (route.method === "WS") {
          const before = await route.ws!.beforeUpgrade?.(ctx);
          if (before) return secure(before);
          const headers: Record<string, string> = {};
          for (const name of ["cookie", "authorization", "origin", "host"]) {
            const value = request.headers.get(name);
            if (value !== null) headers[name] = value;
          }
          const data: WebSocketData = { path: route.path, params, principal: ctx.principal, ip, headers };
          if (server?.upgrade(request, { data, headers: { ...SECURITY_HEADERS } })) return undefined;
          return secure(jsonError(400, "upgrade_failed", "WebSocket upgrade failed."));
        }
        return secure(await route.handler!(ctx));
      }
      return tooLarge(MAX_BODY_BYTES) ?? secure(pathMatched ? jsonError(405, "method_not_allowed", "Method not allowed.") : jsonError(404, "not_found", "Not found."));
    } catch (error) {
      if (error instanceof HttpError) return secure(jsonError(error.status, error.code, error.message, error.headers));
      return secure(jsonError(500, "internal_error", "Internal error."));
    }
  }

  /** WebSocket handlers for Bun.serve, dispatching to the route of each socket. */
  websocketHandler(): WebSocketHandler<WebSocketData> {
    const find = (ws: ServerWebSocket<WebSocketData>) => this.table.find((r) => r.method === "WS" && r.path === ws.data.path)?.ws;
    return {
      open: (ws) => void find(ws)?.open?.(ws),
      message: (ws, message) => void find(ws)?.message?.(ws, message),
      close: (ws, code, reason) => void find(ws)?.close?.(ws, code, reason),
    };
  }
}

/** Router of the service process; specs 0030 to 0033 register on it. */
export const defaultRouter = new Router();

/** Adds a route to the service router. */
export function registerRoute(definition: RouteDefinition): void {
  defaultRouter.registerRoute(definition);
}

/** Installs the authentication checker of the service router. */
export function setAuthGuard(guard: AuthGuard | undefined): void {
  defaultRouter.setAuthGuard(guard);
}

/** Adds a WebSocket route to the service router. */
export function upgradeWebSocket(path: string, auth: AuthRule, handlers: WebSocketRouteHandlers): void {
  defaultRouter.upgradeWebSocket(path, auth, handlers);
}
