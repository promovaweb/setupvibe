/**
 * MCP tools of managed SSH machines (spec 0118, FR-017, DEC-008, DEC-009,
 * AC-029, AC-034, AC-035 and AC-042), registered only in the four editions
 * with the `machines` module (remote, server, linux and omarchy), over stdio
 * and over HTTP.
 *
 * `machines` reads through the registered commands:
 *
 * | resource | command |
 * | --- | --- |
 * | `list` | `machines list [--tag <tag>]` |
 * | `show` | `machines show <name>` |
 * | `keys` | `machines keys list` (strips `privatePath`, exposing only public key metadata) |
 * | `status` | last saved status from `machines show <name>` (no SSH) |
 *
 * `machines_action` accepts only two actions:
 * - `status`: runs `machines status` live (read-only, no confirmation needed).
 * - `tailscale-install`: without `confirm: true` returns the plan (`--dry-run`);
 *   with `confirm: true` runs `machines tailscale install ... --yes`.
 *
 * No tool accepts an SSH password, sudo password, private key, passphrase or
 * free-form command, and no tool adds, edits, removes, imports, trusts host
 * identities, manages SSH keys or switches machine addresses (DEC-008/DEC-009).
 */
import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { EditionId } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Registrar } from "../core/mcp/server.ts";
import { MACHINE_NAME_PATTERN, RESERVED_MACHINE_NAMES } from "../machines/store.ts";
import { PARITY_EDITIONS } from "../parity.ts";
import type { CliRun } from "./tools.ts";

const RESOURCES = ["list", "show", "keys", "status"] as const;
const ACTIONS = ["status", "tailscale-install"] as const;
const TAG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

const editionField = z
  .enum(PARITY_EDITIONS as [EditionId, ...EditionId[]])
  .optional()
  .describe("Edition for this request: remote, server, linux or omarchy.");

const machineNameField = z
  .string()
  .regex(MACHINE_NAME_PATTERN, "Use lower-case letters, digits and hyphens, never starting with -.")
  .refine((v) => !RESERVED_MACHINE_NAMES.has(v), "This name is reserved.")
  .describe("Managed machine name.");

const tagField = z.string().regex(TAG_PATTERN, "Invalid tag.").describe("Machine tag filter.");

function reply(body: Record<string, unknown>, isError = false): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }], structuredContent: body, ...(isError ? { isError: true } : {}) };
}

const refused = (error: string, edition?: EditionId) => reply({ ok: false, exitCode: ExitCode.USAGE, error, ...(edition ? { edition } : {}) }, true);

/** Runs one `machines` command and answers its data, preserving partial per-machine results on ExitCode.PARTIAL. */
async function answer(
  runCli: (args: string[]) => Promise<CliRun>,
  edition: EditionId,
  args: string[],
  extra: Record<string, unknown> = {},
  transform?: (data: unknown) => unknown,
): Promise<CallToolResult> {
  try {
    const { exitCode, envelope } = await runCli([edition, ...args]);
    if (!envelope?.ok || exitCode !== 0) {
      const message = (envelope as { error?: { message?: string } } | undefined)?.error?.message ?? "The machines command failed.";
      const data = envelope?.data !== undefined ? (transform ? transform(envelope.data) : envelope.data) : undefined;
      return reply({ ok: false, exitCode: exitCode || ExitCode.GENERIC_ERROR, error: message, edition, ...extra, ...(data !== undefined ? { data } : {}) }, true);
    }
    const data = transform ? transform(envelope.data) : envelope.data;
    return reply({ ok: true, edition, exitCode, ...extra, data });
  } catch (error) {
    return reply({ ok: false, exitCode: ExitCode.GENERIC_ERROR, error: error instanceof Error ? error.message : String(error) }, true);
  }
}

/** Strips private key paths from `machines keys list` output (AC-034). */
function stripPrivateKeyPaths(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  const obj = data as { keys?: Array<Record<string, unknown>> };
  if (!Array.isArray(obj.keys)) return data;
  return {
    ...obj,
    keys: obj.keys.map(({ privatePath: _drop, ...pub }) => pub),
  };
}

/** Extracts the last saved status from `machines show` output. */
function savedStatusOf(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  const m = (data as { machine?: { name?: string; lastState?: unknown; lastCheckedAt?: unknown; hostFingerprint?: unknown } }).machine;
  if (!m) return data;
  return {
    machine: m.name,
    lastState: m.lastState ?? null,
    lastCheckedAt: m.lastCheckedAt ?? null,
    hostFingerprint: m.hostFingerprint ?? null,
  };
}

/** Registers `machines` and `machines_action` in the four editions with the service. */
export function registerMachinesTools(
  { server, catalog, defaultEdition }: Registrar,
  runCli: (args: string[]) => Promise<CliRun>,
  resolveEdition: (requested: EditionId | undefined, fallback: EditionId | undefined) => EditionId,
): void {
  if (defaultEdition && !PARITY_EDITIONS.includes(defaultEdition)) return;

  const edition = (requested: EditionId | undefined): EditionId | CallToolResult => {
    const id = resolveEdition(requested, defaultEdition);
    return PARITY_EDITIONS.includes(id)
      ? id
      : refused(`The machines tools run only in the remote, server, linux and omarchy editions; the current one is ${id}.`, id);
  };

  const readDescription =
    "Reads managed SSH machines without changing anything: resource list (all machines, optional tag filter), show (one machine with origins, module links and last state), keys (local public SSH keys without private key paths) or status (last saved status of one machine, without opening SSH). Live status checks and Tailscale installation go through machines_action.";
  const readInput = z.strictObject({
    edition: editionField,
    resource: z.enum(RESOURCES).describe("What to read: list, show, keys or status."),
    name: machineNameField.optional().describe("show and status: managed machine name."),
    tag: tagField.optional().describe("list: filter machines by tag."),
  });
  catalog.tools.push({ name: "machines", description: readDescription });
  server.registerTool(
    "machines",
    { title: "Managed SSH machines", description: readDescription, inputSchema: readInput, annotations: { readOnlyHint: true } },
    (async (raw: unknown) => {
      const parsed = readInput.safeParse(raw);
      if (!parsed.success) return refused("Invalid input: " + parsed.error.issues.map((i) => (i.path.join(".") || "input") + " " + i.message).join("; "));
      const id = edition(parsed.data.edition);
      if (typeof id !== "string") return id;
      const { resource, name, tag } = parsed.data;
      if ((resource === "show" || resource === "status") && !name) {
        return refused(`resource ${resource} needs the field name.`, id);
      }
      if (resource === "list") return answer(runCli, id, ["machines", "list", ...(tag ? ["--tag", tag] : [])]);
      if (resource === "show") return answer(runCli, id, ["machines", "show", name!]);
      if (resource === "keys") return answer(runCli, id, ["machines", "keys", "list"], {}, stripPrivateKeyPaths);
      return answer(runCli, id, ["machines", "show", name!], {}, savedStatusOf);
    }) as never,
  );

  const actionDescription =
    "Runs read-only live status checks (action: status, no confirmation needed) or installs Tailscale on Debian/Ubuntu machines (action: tailscale-install, returns the plan by default and installs only with confirm: true). Never accepts SSH passwords, sudo passwords, private keys or free-form commands; machines requiring a sudo password or host identity trust are refused with the CLI command for a person to run in a terminal.";
  const actionInput = z.strictObject({
    edition: editionField,
    action: z.enum(ACTIONS).describe("status: live read-only status check; tailscale-install: plan or install Tailscale."),
    names: z.array(machineNameField).min(1).optional().describe("Machine names to target."),
    tag: tagField.optional().describe("Target machines with this tag."),
    all: z.boolean().optional().describe("Target every managed machine."),
    confirm: z.boolean().default(false).describe("tailscale-install: the user saw the plan and allows installation. Without it, only the plan is answered."),
  });
  catalog.tools.push({ name: "machines_action", description: actionDescription });
  server.registerTool(
    "machines_action",
    { title: "Managed SSH machines action", description: actionDescription, inputSchema: actionInput, annotations: { destructiveHint: false } },
    (async (raw: unknown) => {
      const parsed = actionInput.safeParse(raw);
      if (!parsed.success) return refused("Invalid input: " + parsed.error.issues.map((i) => (i.path.join(".") || "input") + " " + i.message).join("; "));
      const id = edition(parsed.data.edition);
      if (typeof id !== "string") return id;
      const { action, names, tag, all, confirm } = parsed.data;
      const targetArgs = names?.length ? names : tag ? ["--tag", tag] : all === true ? ["--all"] : [];
      if (!targetArgs.length) return refused("Choose target machines with names, tag or all: true.", id);
      if (action === "status") {
        return answer(runCli, id, ["machines", "status", ...targetArgs]);
      }
      return answer(runCli, id, ["machines", "tailscale", "install", ...targetArgs, confirm ? "--yes" : "--dry-run"], { dryRun: !confirm });
    }) as never,
  );
}
