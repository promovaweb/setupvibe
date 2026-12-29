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
 * | `list` | `machines list [--tag <tag>]` (each machine with `nextStep`, spec 0122) |
 * | `show` | `machines show <name>` |
 * | `keys` | `machines keys list` (strips `privatePath`, exposing only public key metadata) |
 * | `status` | last saved status from `machines show <name>` (no SSH) |
 * | `view: runs` | `machines runs [--machine] [--since] [--limit]` (spec 0119) |
 *
 * `machines_action` accepts only three actions:
 * - `status`: runs `machines status` live (read-only, no confirmation needed).
 * - `tailscale-install`: without `confirm: true` returns the plan (`--dry-run`);
 *   with `confirm: true` runs `machines tailscale install ... --yes`.
 * - `update` (spec 0119, FR-010): without `confirm: true` returns the plan of
 *   `machines update --dry-run`; with it runs `machines update ... --yes`. A
 *   machine whose sudo asks for a password is refused with the CLI command.
 *
 * Terminal, free command, reboot, remote init and Ansible inventory are not
 * here (spec 0119, DEC-008): the parity table gives the reason of each.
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
import { ISO_TIME } from "../commands/machines-actions.ts";
import { RUN_MAX_ROWS } from "../machines/runs.ts";
import { MACHINE_NAME_PATTERN, RESERVED_MACHINE_NAMES } from "../machines/store.ts";
import { PARITY_EDITIONS } from "../parity.ts";
import type { CliRun } from "./tools.ts";

const RESOURCES = ["list", "show", "keys", "status"] as const;
const ACTIONS = ["status", "tailscale-install", "update"] as const;
const VIEWS = ["runs"] as const;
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
    "Reads managed SSH machines without changing anything: resource list (all machines, optional tag filter, each with nextStep: id, level and the CLI command that resolves it), show (one machine with origins, module links, last state, nextStep and the CLI command of its terminal), keys (local public SSH keys without private key paths) or status (last saved status of one machine, without opening SSH); or view runs, the history of the machine actions newest first, with optional machine, since (ISO date and time) and limit filters, each with a clean summary and never the full output. Live status checks, Tailscale installation and package updates go through machines_action.";
  const readInput = z.strictObject({
    edition: editionField,
    resource: z.enum(RESOURCES).optional().describe("What to read: list, show, keys or status. Leave it out with view."),
    view: z.enum(VIEWS).optional().describe("runs: the history of the machine actions. Leave resource out."),
    name: machineNameField.optional().describe("show and status: managed machine name."),
    tag: tagField.optional().describe("list: filter machines by tag."),
    machine: machineNameField.optional().describe("view runs: only the runs of this machine."),
    since: z
      .string()
      .regex(ISO_TIME, "Use an ISO date and time, such as 2026-12-29T10:00:00Z.")
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date.")
      .optional()
      .describe("view runs: only the runs started at or after this ISO date and time."),
    limit: z.number().int().min(1).max(RUN_MAX_ROWS).optional().describe(`view runs: at most this many runs, from 1 to ${RUN_MAX_ROWS} (default 200).`),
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
      const { resource, view, name, tag, machine, since, limit } = parsed.data;
      if ((resource === undefined) === (view === undefined)) return refused("Send either resource or view, and only one of them.", id);
      if (view === "runs") {
        return answer(runCli, id, ["machines", "runs", ...(machine ? ["--machine", machine] : []), ...(since ? ["--since", since] : []), ...(limit ? ["--limit", String(limit)] : [])]);
      }
      if (machine !== undefined || since !== undefined || limit !== undefined) return refused("machine, since and limit filter view runs only.", id);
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
    "Runs read-only live status checks (action: status, no confirmation needed), installs Tailscale on Debian/Ubuntu machines (action: tailscale-install) or upgrades the packages of Debian/Ubuntu machines with apt-get upgrade, never removing a package (action: update); tailscale-install and update return the plan by default and run only with confirm: true, and the result has each machine. There is no terminal, free command, reboot, remote init or Ansible inventory here: a person runs them. Never accepts SSH passwords, sudo passwords, private keys or free-form commands; machines requiring a sudo password or host identity trust are refused with the CLI command for a person to run in a terminal.";
  const actionInput = z.strictObject({
    edition: editionField,
    action: z.enum(ACTIONS).describe("status: live read-only status check; tailscale-install: plan or install Tailscale; update: plan or upgrade packages."),
    names: z.array(machineNameField).min(1).optional().describe("Machine names to target."),
    tag: tagField.optional().describe("Target machines with this tag."),
    all: z.boolean().optional().describe("Target every managed machine."),
    confirm: z.boolean().default(false).describe("tailscale-install and update: the user saw the plan and allows it to run. Without it, only the plan is answered."),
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
      if (action === "update") {
        return answer(runCli, id, ["machines", "update", ...targetArgs, confirm ? "--yes" : "--dry-run"], { dryRun: !confirm });
      }
      return answer(runCli, id, ["machines", "tailscale", "install", ...targetArgs, confirm ? "--yes" : "--dry-run"], { dryRun: !confirm });
    }) as never,
  );
}
