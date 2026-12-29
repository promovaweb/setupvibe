/**
 * Read routes of managed SSH machines (spec 0118, FR-016, AC-030, AC-032 and
 * AC-042), only in the four editions with the `machines` module (remote,
 * server, linux and omarchy).
 *
 * Each route runs the registered command through the service executor
 * (`setupvibe <edition> machines ... --json`), so the API, the web and the
 * MCP answer the same data:
 *
 * | route | command |
 * | --- | --- |
 * | `GET /api/v1/machines` | `machines list [--tag <tag>]` |
 * | `GET /api/v1/machines/keys` | `machines keys list` |
 * | `GET /api/v1/machines/import/:source` | `machines import <source>` (passive preview, never writes, never opens SSH) |
 * | `GET /api/v1/machines/:name/status` | last saved status from `machines show <name>` (no SSH) |
 * | `GET /api/v1/machines/:name` | `machines show <name>` (with module links and warnings) |
 *
 * No route accepts an SSH password, sudo password, private key or passphrase.
 * Every mutation and every live status read goes through `POST /api/v1/operations`
 * under the closed catalog (`catalog.ts`).
 */
import { z } from "zod";
import { hasMachines } from "../../../commands/machines.ts";
import type { EditionId } from "../../../core/app/edition.ts";
import { AppError } from "../../../core/app/errors.ts";
import { ExitCode } from "../../../core/app/exit-codes.ts";
import { IMPORT_SOURCES, type ImportSource } from "../../../machines/sources.ts";
import { cleanRemote } from "../../../machines/status.ts";
import { MACHINE_NAME_PATTERN, RESERVED_MACHINE_NAMES } from "../../../machines/store.ts";
import { redactSecrets } from "../../../tailscale/manage.ts";
import { ApiError, apiError, fromAppError } from "../errors.ts";
import { lastEnvelope } from "../operations/runner.ts";
import type { ApiInput, ApiRoute } from "../runtime.ts";

/** Safe single-token query parameter: never starts with `-`, no whitespace or control characters. */
const SAFE_TOKEN = /^[^\s\u0000-\u001f\u007f-][^\s\u0000-\u001f\u007f]{0,63}$/;
const TAG_PARAM = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

function sanitizeMessage(text: string): string {
  return cleanRemote(redactSecrets(text), { maxLength: 500 });
}

/** Validates `:name` so it can never become an SSH option or carry whitespace/control characters. */
function requireNameParam(raw: string | undefined): string {
  const name = raw ?? "";
  if (!name || name.startsWith("-") || /[\s\u0000-\u001f\u007f]/.test(name) || RESERVED_MACHINE_NAMES.has(name) || !MACHINE_NAME_PATTERN.test(name)) {
    throw apiError("invalid_argument", "Invalid machine name: use lower-case letters, digits and hyphens, never starting with -.", { field: "name" });
  }
  return name;
}

/** Validates `:source` against the closed list of passive import sources. */
function requireSourceParam(raw: string | undefined): ImportSource {
  const source = raw ?? "";
  if (!IMPORT_SOURCES.includes(source as ImportSource)) {
    throw apiError("invalid_argument", `Invalid import source: use one of ${IMPORT_SOURCES.join(", ")}.`, { field: "source" });
  }
  return source as ImportSource;
}

/** Turns a command failure into an API error with sanitized, secret-free messages. */
function commandError(exitCode: number, error: unknown): ApiError {
  const raw = (error && typeof error === "object" ? error : {}) as { message?: unknown; details?: Record<string, unknown> };
  const message = sanitizeMessage(String(raw.message ?? `The command failed with exit ${exitCode}.`));
  const { exit_code: _drop, ...details } = { ...(raw.details ?? {}) } as Record<string, unknown>;
  const safe = JSON.parse(JSON.stringify(details), (_key, value) => (typeof value === "string" ? sanitizeMessage(value) : value)) as Record<string, unknown>;
  const withCode = { ...safe, exit_code: exitCode };
  if (exitCode === ExitCode.USAGE) return apiError("invalid_argument", message, withCode);
  if (exitCode === ExitCode.CREDENTIALS) return new ApiError("credentials", message, withCode, {}, 409);
  if (exitCode === ExitCode.CONFIG) return new ApiError("config", message, withCode, {}, 409);
  return fromAppError(new AppError(exitCode as ExitCode, message, safe));
}

/** Runs `machines <words> --json` through the service executor. */
async function runCommand({ ctx, runtime }: ApiInput, words: string[]): Promise<unknown> {
  ctx.server?.timeout(ctx.request, 0);
  const result = await runtime.executor([runtime.edition, "machines", ...words, "--json"], () => {}).done;
  const envelope = lastEnvelope(result.stdout);
  if (result.exitCode === 0 && envelope?.ok === true) return envelope.data;
  throw commandError(result.exitCode || ExitCode.GENERIC_ERROR, envelope?.error);
}

/* ----------------------------------------------------------------- Schemas */

const text = z.string();
const nullableText = z.string().nullable();

const machineOrigin = z.object({
  machine: text,
  kind: z.enum(["manual", "ssh-config", "tailscale", "swarm", "ansible", "proxmox"]),
  ref: text,
  importedAt: text,
});

const machineLink = z.looseObject({
  kind: z.enum(["swarm", "ansible", "proxmox", "tailscale"]),
  ref: text,
  webPath: text,
});

const machineSchema = z.looseObject({
  name: text,
  address: text,
  user: text,
  port: z.number().int(),
  keyPath: nullableText,
  sshAlias: nullableText,
  tags: z.array(text),
  hostFingerprint: nullableText,
  previousAddress: nullableText,
  lastState: z.record(z.string(), z.unknown()).nullable(),
  lastCheckedAt: nullableText,
  createdAt: text,
  updatedAt: text,
  origins: z.array(machineOrigin),
  links: z.array(machineLink),
  warnings: z.array(text).optional(),
});

const localKeySchema = z.looseObject({
  name: text,
  privatePath: nullableText,
  publicPath: text,
  type: text,
  fingerprint: text,
  comment: nullableText,
  hasPassphrase: z.boolean().nullable(),
  inAgent: z.boolean(),
  publicOnly: z.boolean(),
  machines: z.array(text),
});

const listQuery = z.object({
  tag: z.string().regex(TAG_PARAM).optional().describe("Filter machines by tag."),
});

const importQuery = z.object({
  project: z.string().regex(SAFE_TOKEN).optional().describe("Ansible project name (for source ansible)."),
  environment: z.string().regex(SAFE_TOKEN).optional().describe("Ansible environment name (for source ansible)."),
  connection: z.string().regex(SAFE_TOKEN).optional().describe("Proxmox connection name (for source proxmox)."),
});

/* ------------------------------------------------------------------ Routes */

const available = (edition: EditionId) => hasMachines(edition);
const BASE = "/api/v1/machines";

// Static routes (/keys, /import/:source) MUST stay registered before /:name.
export const machinesRoutes: ApiRoute[] = ([
  {
    method: "GET",
    path: BASE,
    summary: "Managed SSH machines with address, user, port, tags, origins, links and last saved state.",
    query: listQuery,
    data: z.object({ machines: z.array(machineSchema) }),
    errors: [400],
    handler: (input) => {
      const tag = input.query.tag as string | undefined;
      return runCommand(input, ["list", ...(tag ? ["--tag", tag] : [])]);
    },
  },
  {
    method: "GET",
    path: `${BASE}/keys`,
    summary: "Local SSH key pairs in ~/.ssh with type, SHA256 fingerprint, comment, passphrase state, agent state and machines using each; never reads private key bytes.",
    data: z.object({ keys: z.array(localKeySchema) }),
    handler: (input) => runCommand(input, ["keys", "list"]),
  },
  {
    method: "GET",
    path: `${BASE}/import/:source`,
    summary: "Passive import preview from ssh-config, tailscale, swarm, ansible or proxmox; never connects over SSH and never saves.",
    query: importQuery,
    data: z.looseObject({
      source: text,
      available: z.boolean(),
      reason: text.optional(),
      warnings: z.array(text).optional(),
      candidates: z.array(z.looseObject({ name: text, status: text })).optional(),
      applied: z.boolean().optional(),
    }),
    errors: [400, 404],
    handler: (input) => {
      const source = requireSourceParam(input.params.source);
      const project = input.query.project as string | undefined;
      const environment = input.query.environment as string | undefined;
      const connection = input.query.connection as string | undefined;
      return runCommand(input, [
        "import",
        source,
        ...(project ? ["--project", project] : []),
        ...(environment ? ["--environment", environment] : []),
        ...(connection ? ["--connection", connection] : []),
      ]);
    },
  },
  {
    method: "GET",
    path: `${BASE}/:name/status`,
    summary: "Last saved status of one managed machine, without opening an SSH connection.",
    data: z.object({
      machine: text,
      lastState: z.record(z.string(), z.unknown()).nullable(),
      lastCheckedAt: nullableText,
      hostFingerprint: nullableText,
    }),
    errors: [400, 404],
    handler: async (input) => {
      const name = requireNameParam(input.params.name);
      const shown = (await runCommand(input, ["show", name])) as {
        machine: { name: string; lastState: Record<string, unknown> | null; lastCheckedAt: string | null; hostFingerprint: string | null };
      };
      return {
        machine: shown.machine.name,
        lastState: shown.machine.lastState,
        lastCheckedAt: shown.machine.lastCheckedAt,
        hostFingerprint: shown.machine.hostFingerprint,
      };
    },
  },
  {
    method: "GET",
    path: `${BASE}/:name`,
    summary: "Details of one managed machine with host fingerprint, origins, module links, last saved state and warnings.",
    data: z.object({ machine: machineSchema }),
    errors: [400, 404],
    handler: (input) => {
      const name = requireNameParam(input.params.name);
      return runCommand(input, ["show", name]);
    },
  },
] satisfies Array<Omit<ApiRoute, "tag" | "available">>).map((route) => ({ ...route, tag: "machines", available }));
