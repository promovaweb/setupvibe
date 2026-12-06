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
 * with a generic answer. `GET /api/v1/openapi.json` sits behind the same
 * guard as the rest.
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

const STATUS_TEXT: Record<number, string> = { 400: "Bad request", 401: "No valid session or key", 403: "Refused", 404: "Not found", 409: "Conflict", 413: "Body too large", 415: "Body is not JSON", 429: "Too many failed attempts", 503: "Unavailable" };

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
