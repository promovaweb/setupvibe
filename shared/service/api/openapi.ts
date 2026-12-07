/**
 * OpenAPI 3.1 document of the API (spec 0031, FR-009).
 *
 * Built at start from the declared routes of the running edition, so a
 * route the edition does not have never appears (QEMU only on Omarchy).
 * Query parameters, request bodies and the `data` of each answer come from
 * the zod schemas of the routes (`z.toJSONSchema`). Every operation declares
 * both credentials: the session cookie `setupvibe_session` and the API key
 * as `Authorization: Bearer`. Routes registered by other specs on the same
 * router (the settings and session routes of spec 0030) are listed too,
 * with a generic answer. The entry routes of spec 0039 (setup, login, session
 * state and PIN change, all with the 6-digit PIN) are written out with their
 * bodies and errors, including 423 `login_locked`. `GET /api/v1/openapi.json`
 * sits behind the same guard as the rest.
 */
import { z } from "zod";
import { manifest } from "../../core/app/manifest.ts";
import type { EditionId } from "../../core/app/edition.ts";
import type { Router } from "../router.ts";
import { API_ERROR_STATUS } from "./errors.ts";
import type { ApiRoute } from "./runtime.ts";

const json = (schema: z.ZodType) => z.toJSONSchema(schema, { unrepresentable: "any", io: "input" }) as Record<string, unknown>;

const errorSchema = {
  type: "object",
  required: ["ok", "error"],
  properties: {
    ok: { const: false },
    error: {
      type: "object",
      required: ["code", "message"],
      properties: {
        code: { type: "string", description: `Error code: ${Object.keys(API_ERROR_STATUS).join(", ")}, or a code of the guard.` },
        message: { type: "string" },
        details: { type: "object", additionalProperties: true },
      },
    },
  },
};

const STATUS_TEXT: Record<number, string> = { 400: "Bad request", 401: "No valid session or key", 403: "Refused", 404: "Not found", 409: "Conflict", 413: "Body too large", 415: "Body is not JSON", 423: "Entry locked after too many wrong PINs (login_locked)", 429: "Too many failed attempts", 503: "Unavailable" };

const errorRef = (status: number) => ({ description: STATUS_TEXT[status] ?? "Error", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } });

const toOpenPath = (path: string) => path.replace(/:([A-Za-z_]+)/g, "{$1}");

/** One operation object. */
function operation(route: ApiRoute) {
  const parameters: Array<Record<string, unknown>> = [];
  for (const match of route.path.matchAll(/:([A-Za-z_]+)/g)) parameters.push({ name: match[1], in: "path", required: true, schema: { type: "string" } });
  if (route.query) {
    const schema = json(route.query) as { properties?: Record<string, Record<string, unknown>>; required?: string[] };
    for (const [name, property] of Object.entries(schema.properties ?? {})) {
      const { description, ...rest } = property;
      parameters.push({ name, in: "query", required: (schema.required ?? []).includes(name), ...(description ? { description } : {}), schema: rest });
    }
  }
  const success = String(route.success ?? 200);
  const content = route.raw === "text/event-stream"
    ? { "text/event-stream": { schema: { type: "string" } } }
    : { "application/json": { schema: { type: "object", required: ["ok", "data"], properties: { ok: { const: true }, data: route.data ? json(route.data) : {} } } } };
  const responses: Record<string, unknown> = { [success]: { description: "Success", content } };
  if (route.method === "POST" && route.path === "/api/v1/operations") responses["202"] = { description: "Run started", content };
  for (const status of new Set([401, 403, 429, ...(route.errors ?? [])])) responses[String(status)] = errorRef(status);
  return {
    summary: route.summary,
    tags: [route.tag],
    operationId: `${route.method.toLowerCase()}${route.path.replace(/^\/api\/v1/, "").replace(/[/:.](\w)/g, (_m, c: string) => c.toUpperCase()).replace(/[^A-Za-z0-9]/g, "")}`,
    ...(parameters.length ? { parameters } : {}),
    ...(route.body ? { requestBody: { required: true, content: { "application/json": { schema: json(route.body) } } } } : {}),
    responses,
    security: [{ cookieAuth: [] }, { bearerAuth: [] }],
  };
}

const PIN_SCHEMA = { type: "string", pattern: "^[0-9]{6}$", description: "Exactly 6 digits. On creation and change a weak PIN is refused (400 weak_pin): six equal digits, runs like 123456 or 654321 and common PINs." };
const okData = (data: Record<string, unknown>) => ({ type: "object", required: ["ok", "data"], properties: { ok: { const: true }, data } });
const body = (properties: Record<string, unknown>, required: string[]) => ({ required: true, content: { "application/json": { schema: { type: "object", additionalProperties: false, required, properties } } } });
const answer = (status: number, description: string, data: Record<string, unknown>) => ({ [String(status)]: { description, content: { "application/json": { schema: okData(data) } } } });
const errors = (...statuses: number[]) => Object.fromEntries(statuses.map((status) => [String(status), errorRef(status)]));

/** Entry routes of spec 0039: the account has a 6-digit PIN and no username. */
export const PIN_ROUTES: Record<string, Record<string, unknown>> = {
  "/api/v1/setup": {
    post: {
      summary: "First run: create the account with the setup code of the terminal and a 6-digit PIN (400 invalid_pin, 400 weak_pin, 403 invalid_setup_code, 409 already_configured).",
      tags: ["auth"],
      operationId: "postSetup",
      requestBody: body({ setupCode: { type: "string" }, pin: PIN_SCHEMA, apiEnabled: { type: "boolean" }, dockerEnabled: { type: "boolean" } }, ["setupCode", "pin", "apiEnabled", "dockerEnabled"]),
      responses: { ...answer(201, "Account created; the session cookie is set", { type: "object" }), ...errors(400, 403, 409, 415, 429) },
      security: [],
    },
  },
  "/api/v1/auth/login": {
    post: {
      summary: "Sign in with the PIN: 400 invalid_pin (format), 401 invalid_credentials (wrong PIN), 429 too_many_attempts (5 wrong in 15 min from one IP), 423 login_locked (20 wrong PINs in one hour from every IP lock the entry for 15 min; Retry-After and error.retry_after).",
      tags: ["auth"],
      operationId: "postAuthLogin",
      requestBody: body({ pin: PIN_SCHEMA }, ["pin"]),
      responses: { ...answer(200, "Signed in; the session cookie is set", { type: "object", required: ["expiresAt"], properties: { expiresAt: { type: "string", format: "date-time" } } }), ...errors(400, 401, 409, 415, 423, 429) },
      security: [],
    },
  },
  "/api/v1/auth/session": {
    get: {
      summary: "State of the session: authenticated, setupRequired and the two permissions.",
      tags: ["auth"],
      operationId: "getAuthSession",
      responses: answer(200, "Session state", { type: "object", required: ["authenticated", "setupRequired", "apiEnabled", "dockerEnabled"], properties: { authenticated: { type: "boolean" }, setupRequired: { type: "boolean" }, apiEnabled: { type: "boolean" }, dockerEnabled: { type: "boolean" } } }),
      security: [],
    },
  },
  "/api/v1/settings/pin": {
    post: {
      summary: "Change the PIN with the current one: 400 invalid_pin or weak_pin, 403 invalid_current_pin (counted in both limits), 423 login_locked, 429 too_many_attempts. Every other session ends.",
      tags: ["settings"],
      operationId: "postSettingsPin",
      requestBody: body({ currentPin: PIN_SCHEMA, newPin: PIN_SCHEMA }, ["currentPin", "newPin"]),
      responses: { ...answer(200, "PIN changed", { type: "object", required: ["sessionsRevoked"], properties: { sessionsRevoked: { type: "integer" } } }), ...errors(400, 401, 403, 415, 423, 429) },
      security: [{ cookieAuth: [] }],
    },
  },
};

/** OpenAPI document of the declared routes of an edition, plus the other API routes of the router. */
export function buildOpenApi(routes: ApiRoute[], edition: EditionId, router?: Router) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of routes) {
    const path = toOpenPath(route.path);
    (paths[path] ??= {})[route.method.toLowerCase()] = operation(route);
  }
  for (const route of router?.routes() ?? []) {
    if (route.method === "WS" || !route.path.startsWith("/api/v1/") || route.auth !== "session-or-key") continue;
    const path = toOpenPath(route.path);
    const method = route.method.toLowerCase();
    if (paths[path]?.[method]) continue;
    (paths[path] ??= {})[method] = operation({ method: route.method as ApiRoute["method"], path: route.path, summary: "Route of the service.", tag: "service", handler: () => undefined });
  }
  for (const [path, item] of Object.entries(PIN_ROUTES)) paths[path] ??= item;
  return {
    openapi: "3.1.0",
    info: {
      title: "SetupVibe service API",
      version: manifest.version,
      description: `HTTP API of the SetupVibe service for the ${edition} edition. Live topics are served by the WebSocket /api/v1/live (send {"type":"subscribe","topics":["stats","docker","operations","overview"]}) and by the server-sent events of /api/v1/events.`,
    },
    servers: [{ url: "/" }],
    paths,
    components: {
      schemas: { Error: errorSchema },
      securitySchemes: {
        cookieAuth: { type: "apiKey", in: "cookie", name: "setupvibe_session" },
        bearerAuth: { type: "http", scheme: "bearer", description: "API key svk_..., created in the settings of the service." },
      },
    },
  };
}
