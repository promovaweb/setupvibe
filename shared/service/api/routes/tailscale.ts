/**
 * Routes of the one Tailscale credential (spec 0117, FR-010), only in the
 * editions with the `tailscale` command (remote, server, linux and omarchy).
 *
 * Each route runs the registered command it stands for, through the executor
 * of the service (`setupvibe <edition> tailscale ... --json`), and answers its
 * data, so the API, the web and the MCP see the same thing:
 *
 * | route | command |
 * | --- | --- |
 * | `GET /api/v1/tailscale/credential` | `tailscale credential show` |
 * | `GET /api/v1/tailscale/network` | `tailscale devices` |
 * | `GET /api/v1/tailscale/network/devices/:id` | `tailscale device show <id>` |
 * | `GET /api/v1/tailscale/network/policy` | `tailscale network prepare --dry-run` |
 * | `GET /api/v1/tailscale/network/key` | `tailscale key create --dry-run` (the plan and the command, no key) |
 * | `POST /api/v1/tailscale/credential` | `tailscale credential connect`, with the value on its stdin |
 *
 * `GET /api/v1/tailscale/enroll` reads the record that the detached half of
 * `tailscale enroll --after` writes, without the key: the operation answers
 * before the tailnet drops, and the result comes from there.
 *
 * The credential comes in the body of its own route, only from a signed-in
 * session, because operations are stored: it reaches the command only as its
 * standard input, never argv, environment, operation, log, answer or error.
 * The API key gets 403 `session_required` before the body is read. Every
 * other change (remove the credential, prepare the policy, enroll, approve,
 * key expiry, remove a machine) is an operation of `POST /api/v1/operations`;
 * `credential connect` and `key create` are refused there (catalog.ts).
 */
import { z } from "zod";
import { EDITION_CAPABILITIES, type EditionId } from "../../../core/app/edition.ts";
import { AppError } from "../../../core/app/errors.ts";
import { ExitCode } from "../../../core/app/exit-codes.ts";
import { readEnrollRecord } from "../../../tailscale/enroll-record.ts";
import { redactSecrets } from "../../../tailscale/manage.ts";
import { readJson } from "../../router.ts";
import { ApiError, apiError, fromAppError } from "../errors.ts";
import { lastEnvelope } from "../operations/runner.ts";
import { Answer, type ApiInput, type ApiRoute } from "../runtime.ts";

/** Largest body of the credential route: two lines of at most 512 characters and the flags. */
const BODY_LIMIT = 4 * 1024;

/** One value of the credential: no space, no control character, at most 512 characters (FR-001). */
const CREDENTIAL_VALUE = /^[^\s\u0000-\u001f\u007f]{1,512}$/;
/** A machine of the tailnet: a name or an ID, never an option. */
const DEVICE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,252}$/;

/** Field of the body behind each option of `credential connect`. */
const FIELDS: Record<string, string> = { "--expires": "expires", "--replace": "replace" };

/**
 * Turns the failure of a command into the answer of the API: 400 for the
 * request, 409 for a credential the Tailscale refused or a policy that
 * changed, 404 for a machine that is not there and 503 for the network. The
 * message never carries a value that came in.
 */
function commandError(exitCode: number, error: unknown, values: string[]): ApiError {
  const raw = (error && typeof error === "object" ? error : {}) as { message?: unknown; details?: Record<string, unknown> };
  const mask = (text: string) => redactSecrets(values.reduce((t, value) => (value ? t.split(value).join("••••") : t), text));
  const message = mask(String(raw.message ?? `The command failed with exit ${exitCode}.`));
  const { exit_code: _drop, ...details } = { ...(raw.details ?? {}) } as Record<string, unknown>;
  const safe = JSON.parse(JSON.stringify(details), (_key, value) => (typeof value === "string" ? mask(value) : value)) as Record<string, unknown>;
  const withCode = { ...safe, exit_code: exitCode };
  if (exitCode === ExitCode.USAGE) {
    const field = FIELDS[String(safe.option)];
    return apiError("invalid_argument", message, { ...withCode, ...(field ? { field } : {}) });
  }
  if (exitCode === ExitCode.CREDENTIALS) return new ApiError("credentials", message, withCode, {}, 409);
  if (exitCode === ExitCode.CONFIG) return new ApiError("config", message, withCode, {}, 409);
  return fromAppError(new AppError(exitCode as ExitCode, message, safe));
}

/** Runs `tailscale <words> --json` through the executor; `stdin`, when given, is the only way a value enters. */
async function runCommand({ ctx, runtime }: ApiInput, words: string[], stdin?: { text: string; values: string[] }): Promise<unknown> {
  // The test of a credential and the reads of the Tailscale API may outlast the idle limit of the HTTP server.
  ctx.server?.timeout(ctx.request, 0);
  const result = await runtime.executor([runtime.edition, "tailscale", ...words, "--json"], () => {}, stdin?.text).done;
  const envelope = lastEnvelope(result.stdout);
  if (result.exitCode === 0 && envelope?.ok === true) return envelope.data;
  throw commandError(result.exitCode || ExitCode.GENERIC_ERROR, envelope?.error, stdin?.values ?? []);
}

/* -------------------------------------------------------------- Credential */

const credentialBody = z.strictObject({
  kind: z.enum(["oauth", "api-token"]).describe("oauth: an OAuth client, with clientId and secret (recommended, scope all). api-token: an API access token in secret."),
  clientId: z.string().regex(CREDENTIAL_VALUE).optional().describe("ID of the OAuth client; only with kind oauth."),
  secret: z.string().regex(CREDENTIAL_VALUE).meta({ writeOnly: true, description: "Secret of the OAuth client, or the API token. It goes only to the stdin of the command and to the encrypted vault, and is never stored elsewhere, logged or answered." }),
  expires: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Expiry date of an API token (YYYY-MM-DD, from 1 to 90 days ahead), the same of the Tailscale admin console; required for kind api-token."),
  replace: z.boolean().optional().describe("Replace the stored credential; the new one is tested before the old one leaves."),
  dryRun: z.boolean().optional().describe("Test the credential without saving it."),
});

/** Reads the body of the credential, only from a session. A refusal names the field and never repeats what came. */
async function credentialRequest({ ctx }: ApiInput): Promise<z.output<typeof credentialBody>> {
  if ((ctx.principal as { kind?: string } | undefined)?.kind !== "session") {
    throw apiError("session_required", "The Tailscale credential is accepted only from a signed-in session, not with the API key. Nothing was read or saved.");
  }
  const parsed = credentialBody.safeParse(await readJson(ctx.request, BODY_LIMIT));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.code === "unrecognized_keys" ? "body" : String(issue?.path[0] ?? "body");
    throw apiError("invalid_argument", field === "body"
      ? "The body takes only kind, clientId, secret, expires, replace and dryRun."
      : field === "secret" || field === "clientId"
      ? `Invalid ${field}: one line, without spaces or control characters, up to 512 characters.`
      : `Invalid or missing field: ${field}.`, { field });
  }
  const body = parsed.data;
  if (body.kind === "oauth" && body.clientId === undefined) throw apiError("invalid_argument", "An OAuth client needs clientId and secret.", { field: "clientId" });
  if (body.kind === "api-token" && body.clientId !== undefined) throw apiError("invalid_argument", "An API token goes alone in secret, without clientId.", { field: "clientId" });
  return body;
}

async function connectCredential(input: ApiInput): Promise<Answer> {
  const body = await credentialRequest(input);
  const words = ["credential", "connect", ...(body.expires ? ["--expires", body.expires] : []), ...(body.replace ? ["--replace"] : []), ...(body.dryRun ? ["--dry-run"] : [])];
  const text = body.kind === "oauth" ? `${body.clientId}\n${body.secret}\n` : `${body.secret}\n`;
  const data = await runCommand(input, words, { text, values: [body.secret] });
  return new Answer(body.dryRun ? 200 : 201, data);
}

/* ----------------------------------------------------------------- Answers */

const text = z.string();
const nullable = z.string().nullable();
const scope = z.object({ name: text, status: z.enum(["granted", "missing", "unchecked"]), enables: text }).describe("A permission of the credential and what it enables.");
const device = z.looseObject({
  id: text, name: text, tags: z.array(text), user: text, lastSeen: nullable, connected: z.boolean(), keyExpiry: nullable, keyExpiryDisabled: z.boolean(),
  updateAvailable: z.boolean(), authorized: z.boolean(), addresses: z.array(text), os: text, clientVersion: text, self: z.boolean().describe("True for this machine."),
});
const unavailable = { available: z.boolean().describe("False without a credential or without the permission; reason says why and scope names the permission."), reason: text.optional(), scope: text.optional() };
const plan = z.array(z.object({ id: text, description: text, commands: z.array(text) }));

/* ------------------------------------------------------------------ Routes */

const available = (edition: EditionId) => EDITION_CAPABILITIES[edition].includes("tailscale-serve");
const BASE = "/api/v1/tailscale";

export const tailscaleNetworkRoutes: ApiRoute[] = ([
  {
    method: "GET", path: `${BASE}/credential`, summary: "The stored Tailscale credential without its value: kind, tailnet, permissions, dates and expiry.",
    data: z.looseObject({ configured: z.boolean(), kind: z.enum(["oauth", "api-token"]).optional(), tailnet: text.optional(), scopes: z.array(scope).optional(), savedAt: text.optional(), checkedAt: text.optional(), expiresAt: text.optional(), expiresSoon: z.boolean().optional(), expired: z.boolean().optional(), page: text.optional(), next: text.optional() }),
    errors: [409],
    handler: (input) => runCommand(input, ["credential", "show"]),
  },
  {
    method: "POST", path: `${BASE}/credential`, summary: "Test the Tailscale credential and save it encrypted, only from a signed-in session.",
    body: credentialBody, maxBody: BODY_LIMIT, success: 201, errors: [400, 409, 413, 503],
    data: z.looseObject({ kind: z.enum(["oauth", "api-token"]), tailnet: text, tailnetKnown: z.boolean(), scopes: z.array(scope), devices: z.number().describe("Machines the test read."), expiresAt: text.optional(), warnings: z.array(text), saved: z.boolean(), dryRun: z.boolean() }),
    handler: connectCredential,
  },
  {
    method: "GET", path: `${BASE}/network`, summary: "Machines of the tailnet through the Tailscale API, with tags, owner, connection, key expiry, update and approval.",
    data: z.looseObject({ ...unavailable, tailnet: text.optional(), devices: z.array(device).optional(), summary: z.object({ total: z.number(), approved: z.number(), waiting: z.number(), expiringSoon: z.number() }).optional() }),
    errors: [409, 503],
    handler: (input) => runCommand(input, ["devices"]),
  },
  {
    method: "GET", path: `${BASE}/network/devices/:id`, summary: "One machine of the tailnet, by name or ID, with addresses, system and client version.",
    data: z.looseObject({ ...unavailable, tailnet: text.optional(), device: device.optional() }), errors: [400, 404, 409, 503],
    handler: (input) => {
      const id = input.params.id ?? "";
      if (!DEVICE.test(id)) throw apiError("invalid_argument", "The machine is a name or an ID of the tailnet.", { field: "id" });
      return runCommand(input, ["device", "show", id]);
    },
  },
  {
    method: "GET", path: `${BASE}/network/policy`, summary: "The plan of tailscale network prepare: whether tag:setupvibe is in tagOwners, the exact difference, the check of the Tailscale and the snippet to paste.",
    data: z.looseObject({ tailnet: text, tag: text, status: text, changed: z.boolean(), diff: text.optional(), snippet: text, reason: text.optional(), validation: z.looseObject({ ok: z.boolean() }).optional(), written: z.boolean(), dryRun: z.boolean().optional(), steps: plan.optional() }),
    errors: [409, 503],
    handler: (input) => runCommand(input, ["network", "prepare", "--dry-run"]),
  },
  {
    method: "GET", path: `${BASE}/network/key`, summary: "The plan of an entry key for a new server and the command that shows it, in a terminal. No key is created.",
    data: z.looseObject({ dryRun: z.boolean(), key: z.looseObject({ reusable: z.boolean(), preauthorized: z.boolean(), ephemeral: z.boolean(), tags: z.array(text) }), expirySeconds: z.number(), command: text.describe("Run it in a terminal of this machine: the key is shown there once."), steps: plan }),
    errors: [400],
    handler: (input) => runCommand(input, ["key", "create", "--dry-run"]),
  },
  {
    method: "GET", path: `${BASE}/enroll`, summary: "The result of the last entry of this machine in the background (tailscale enroll --after), without the key.",
    data: z.object({ available: z.boolean(), reason: text.optional(), ok: z.boolean().optional(), at: nullable.optional(), keyId: nullable.optional(), state: nullable.optional(), keyDeleted: z.boolean().nullable().optional(), message: nullable.optional(), next: nullable.optional() }),
    handler: () => readEnrollRecord(),
  },
] satisfies Array<Omit<ApiRoute, "tag" | "available">>).map((route) => ({ ...route, tag: "tailscale", available }));
