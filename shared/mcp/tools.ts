/**
 * SetupVibe MCP tools (spec section 13).
 *
 * The tools run the binary's own CLI in a subprocess with `--json`, so an
 * agent gets exactly what a person gets from the terminal. Tools that change
 * the machine default to a dry run; `remove` also needs `confirm: true`.
 *
 * | Tool | CLI |
 * | --- | --- |
 * | system | `system --no-update-check` |
 * | list | `list [--category]` |
 * | check | `check [items]` |
 * | install | `install <items> [--dry-run]` |
 * | remove | `remove <items> --yes [--dry-run]` |
 * | update | `update [--dry-run]` |
 * | doctor | `doctor`: runtime checks and SetupVibe findings |
 * | health | only the SetupVibe findings of doctor |
 * | report | `report`: Markdown report for an issue, without secrets |
 * | init | `init [--dry-run]` |
 * | migrate | `migrate --dry-run`, or the real run with confirm |
 * | migration_status | read of the Migration screen (spec 0048): available, reason, traces, files and duplicates |
 * | logs | last runs and the events of one (read from ~/.setupvibe/logs) |
 * | tailscale | local Tailscale client: this machine, tailnet, peers, serve |
 * | machine | system, CPU, memory, disks, network and top processes |
 * | languages | `languages list`: version choice of each language mise installs (spec 0077) |
 * | language_versions | `languages versions <id>`: stable lines mise knows |
 * | language_set | `languages set <id> <choice>`: stores the choice, installs nothing |
 * | proxmox_* | fifty-three tools over `proxmox` (specs 0090 to 0108), the same on stdio and HTTP |
 * | ansible_projects, ansible_action | `ansible` (spec 0109), the same on stdio and HTTP; no value of a secret nor key |
 * | tailscale_network, tailscale_network_action | the one Tailscale credential (spec 0117): reads without its value and the approval of a machine |
 * | machines, machines_action | managed SSH machines (spec 0118): reads without private key paths, live status and Tailscale install |
 *
 * A tool that runs a command follows the command tree of the edition: with
 * an edition at startup (`setupvibe <edition> mcp`), it is registered only
 * where the command exists, and its schema keeps only the fields whose
 * options the command accepts (`init` has `user`, `ssh_key` and `nopasswd`
 * only in Remote). Without one, each call checks the edition it resolves to
 * and refuses with 2 before running anything. `install` and `init` of macOS
 * and Windows add `confirm`: a real run without it returns the plan with an
 * elevation notice; with it, the CLI gets `--allow-elevation`.
 *
 * The native editions add six tools from edition-operations.ts
 * (`remote_tailscale`, `wsl_distro`, `omarchy_qemu`, `omarchy_pack`,
 * `edition_skills`, `edition_ecosystem`); none of them with Linux or Server.
 *
 * Resources: `setupvibe://inventory` (the edition inventory) and
 * `setupvibe://selection` (what this machine selected and installed, read
 * from the state of the server edition).
 */
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { z } from "zod";
import type { Registrar } from "../core/mcp/server.ts";
import { manifest } from "../core/app/manifest.ts";
import { edition, EDITIONS, withEdition, type EditionId } from "../core/app/edition.ts";
import { EDITION_REQUIRED, editionRefusal, platformEdition, savedEdition } from "../commands/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { AppError } from "../core/app/errors.ts";
import { detectSystem } from "../system/detect.ts";
import { rootRefusal } from "../startup.ts";
import { isRoot } from "../exec/runner.ts";
import type { Inventory } from "../inventory.ts";
import { selfArgv } from "../commands/auto.ts";
import { readState } from "../state/store.ts";
import { doctorFindings } from "../commands/maintenance.ts";
import { logEvents, logFiles } from "../tui/model.ts";
import { collect } from "../tailscale/status.ts";
import { machineInfo } from "../system/info.ts";
import { LiveSampler } from "../system/live.ts";
import { holdsSecret, holdsSecretInArgs, holdsSecretInTemplateVar, holdsSecretInVar } from "../ansible/guard.ts";
import { ACTOR_ENV_VARIABLE } from "../ansible/playbooks.ts";
import { looksSecret } from "../ansible/run.ts";
import { registerEditionOperations } from "./edition-operations.ts";
import { REVIOS_ID, REVIOS_URLS } from "../windows/revios.ts";

/** Why the install tool of the MCP refuses ReviOS (spec 0116). */
export const REVIOS_MCP_REFUSAL = "revios is downloaded and opened only by the CLI or the TUI, after its warning and the typed REVIOS confirmation; the MCP only reads its state with windows_revios_status.";
import { registerTailscaleManage } from "./tailscale-manage.ts";
import { registerTailscaleNetwork } from "./tailscale-network.ts";
import { registerMachinesTools } from "./machines.ts";
import { registerDockerLogHistoryTools } from "./docker-log-history.ts";
import { registerDockerSwarmTools } from "./docker-swarm.ts";
import { managedRead } from "../tailscale/manage.ts";
import { migrationStatus } from "../legacy/migration.ts";
import { commandShape } from "../core/cli/lookup.ts";
import { lastEnvelope as finalEnvelope } from "../core/cli/envelope.ts";
import { declaresElevation, elevationArgs, ELEVATION_NOTICE } from "../commands/elevation.ts";
import { MAX_MCP_LOG_TAIL } from "../docker/logs.ts";
import { asAppError } from "../commands/proxmox.ts";
import { carriesAccessSecret, listRealms } from "../proxmox/access.ts";
import { ACTION_TIMEOUT_MS, GUEST_ACTIONS } from "../proxmox/actions.ts";
import { CLEARABLE, KEEP_RULES } from "../proxmox/backup-jobs.ts";
import { BACKUP_COMPRESSIONS, BACKUP_MODES } from "../proxmox/backups.ts";
import { CLOUDINIT_DUMP_TYPES } from "../proxmox/cloudinit.ts";
import { CONSOLE_VIEWERS, HA_SHUTDOWN_POLICIES, HA_STATES, MIGRATION_TYPES } from "../proxmox/cluster.ts";
import { CONNECTION_NAME_PATTERN, openTransport, resolveConnection, type ProxmoxDeps } from "../proxmox/connections.ts";
import { DISK_FILESYSTEMS, DISK_POOL_KINDS, ZFS_COMPRESSIONS, ZFS_RAID_LEVELS } from "../proxmox/disks.ts";
import { BULK_ACTIONS, BULK_PARALLEL_DEFAULT, BULK_PARALLEL_MAX, POOL_NAME_PATTERN, TAG_PATTERN } from "../proxmox/groups.ts";
import { GUEST_FILTERS, RULE_ACTIONS, RULE_DIRECTIONS, RULE_LOG_LEVELS } from "../proxmox/firewall.ts";
import { DISK_BUSES, DISK_FORMATS, NIC_MODELS } from "../proxmox/guest-hardware.ts";
import { CHECKSUM_ALGORITHMS } from "../proxmox/images.ts";
import { GUEST_NAME_PATTERN } from "../proxmox/lifecycle.ts";
import { FORECAST_THRESHOLD, GUEST_METRICS, METRIC_CONSOLIDATIONS, METRIC_TIMEFRAMES, NODE_METRICS, STORAGE_METRICS, TOP_LIMIT, TOP_LIMIT_MAX, TOP_METRICS, type MetricHistory } from "../proxmox/metrics.ts";
import { BOND_MODES, EDITABLE_NETWORK_TYPES, NETWORK_TYPES } from "../proxmox/network.ts";
import { isEssential, LOG_LINES, LOG_LINES_MAX, REFRESH_TIMEOUT_MS, SERVICE_ACTIONS, TASK_LIMIT, TASK_LIMIT_MAX } from "../proxmox/node.ts";
import { ALL_IMAGE_KINDS, IMAGE_KINDS, OS_TYPES, VM_FIRMWARES } from "../proxmox/provision.ts";
import { GUEST_STATUSES, GUEST_TYPES, parseSshKey } from "../proxmox/resources.ts";
import { SNAPSHOT_ACTIONS, SNAPSHOT_NAME_PATTERN } from "../proxmox/snapshots.ts";
import { carriesSecret, EDITABLE_STORAGE_TYPES, SMB_VERSIONS, STORAGE_CONTENTS, STORAGE_TYPES } from "../proxmox/storage.ts";

/** Way to the Proxmox servers of the one read without a command (the realms), replaceable in tests. */
export const mcpProxmoxDeps: ProxmoxDeps = {};

/** Result of a CLI run with `--json`. */
export interface CliRun {
  exitCode: number;
  envelope: { ok: boolean; data?: unknown; error?: unknown } | undefined;
}

/** Runs the CLI with `--json` and parses the final envelope. */
export async function runCliJson(args: string[]): Promise<CliRun> {
  const proc = Bun.spawn([...selfArgv(), ...args, "--json"], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, [ACTOR_ENV_VARIABLE]: "mcp" },
  });
  const stdout = await new Response(proc.stdout).text();
  const exitCode = await proc.exited;
  return { exitCode, envelope: lastEnvelope(stdout) };
}

/** Last envelope in the output (NDJSON events come before it): the shared reader of core/cli/envelope.ts. */
export function lastEnvelope(stdout: string): CliRun["envelope"] {
  return finalEnvelope(stdout);
}

function reply(run: CliRun) {
  const data = { exitCode: run.exitCode, ...(run.envelope ?? { ok: false, error: "no JSON output" }) };
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }], structuredContent: data, isError: run.exitCode !== 0 };
}

/** The answer of a read in this process, as the one of a command. */
async function localRun(work: Promise<unknown>): Promise<CliRun> {
  try {
    return { exitCode: 0, envelope: { ok: true, data: await work } };
  } catch (e) {
    const failure = asAppError(e);
    if (!(failure instanceof AppError)) throw failure;
    return { exitCode: failure.code, envelope: { ok: false, error: failure.toJSON() } };
  }
}

/** A JSON value as an MCP tool result. */
function json(data: Record<string, unknown>, isError = false) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }], structuredContent: data, isError };
}

// Inventory ids, or with external a mise tool such as terraform@1.13.4 or aqua:sst/opencode; the CLI validates both.
const items = z.array(z.string().regex(/^[a-z0-9][a-z0-9:/._-]*(@[A-Za-z0-9._+-]+)?$/)).min(1).describe("Inventory item ids, as listed by the list tool; with external, one mise tool (tool or tool@version).");

export const editionInput = z.enum(EDITIONS).optional().describe("Edition for this request. Defaults to the edition chosen when starting MCP, then the saved edition, then the native edition of this system (windows on Windows, macos on macOS).");

export function mcpEdition(requested?: EditionId, fallback?: EditionId): EditionId {
  const id = requested ?? fallback ?? savedEdition() ?? platformEdition();
  if (!id) throw new AppError(ExitCode.EDITION_REQUIRED, EDITION_REQUIRED);
  return id;
}

function mcpFailure(error: unknown) {
  if (!(error instanceof AppError)) throw error;
  return json({ ok: false, exitCode: error.code, error: error.message }, true);
}

async function useMachine<T>(requested: EditionId | undefined, fallback: EditionId | undefined, read: (id: EditionId) => T | Promise<T>) {
  try {
    const id = mcpEdition(requested, fallback);
    const system = detectSystem((edition(id).inventory as Inventory).systems);
    const refusal = editionRefusal(id, system);
    if (refusal) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, refusal);
    const root = rootRefusal(["check"], isRoot(), process.platform, id);
    if (root) throw new AppError(ExitCode.ROOT, root);
    return await withEdition(id, () => read(id));
  } catch (error) {
    return mcpFailure(error);
  }
}

/**
 * What a field of a command tool needs from the command: an option, or the
 * positional arguments. A field without a match in the command of the
 * edition is left out of the schema and refused in a call.
 */
type FieldNeed = { option: string } | { argument: true };

/** Refusal of the fields that a strict tool does not have: their names, never a value, and what to do instead. */
const unknownFields = (hint: string) => (issue: { code?: string; keys?: unknown }) => (issue.code === "unrecognized_keys" ? `This tool does not take ${(issue.keys as string[]).join(", ")}. ${hint}` : undefined);

/** A tool that runs one CLI command of the edition. */
interface CommandTool {
  name: string;
  path: readonly string[];
  summary: string;
  title: string;
  description: string;
  input: Record<string, z.ZodType>;
  /** Refuse a call with a field that is not in the schema, which the SDK would leave out in silence; a text is added to that refusal. */
  strict?: boolean | string;
  /** Fields that map to an option or to the arguments of the command. */
  needs?: Record<string, FieldNeed>;
  annotations?: Record<string, boolean>;
  /**
   * The command may need administrator rights on macOS and Windows: a real
   * run without `confirm` returns the plan with the elevation notice, and
   * with `confirm` it passes `--allow-elevation`.
   */
  elevation?: boolean;
  args: (input: Record<string, unknown>) => string[];
  /** Optional lifecycle hook that prepares arguments (e.g. a temp file) and cleans up after the CLI exits. */
  prepare?: (input: Record<string, unknown>) => { args: string[]; cleanup?: () => void };
  /** Answer before the CLI runs (a missing confirmation). */
  guard?: (input: Record<string, unknown>) => ReturnType<typeof json> | undefined;
  /** Data read in this process, for what no command has; undefined runs the command. */
  local?: (input: Record<string, unknown>) => Promise<unknown> | undefined;
  /** What the answer keeps of the data of a successful command, when all of it is too much. */
  view?: (data: unknown, input: Record<string, unknown>) => unknown;
  /** Short text that goes in `note`, beside the data of a successful answer. */
  note?: (data: unknown) => string | undefined;
  /** Short text that goes in `note`, beside the error of the command. */
  failureNote?: (error: unknown) => string | undefined;
}

/** A field counts as sent when it holds something other than a default false, an empty list or nothing. */
const sent = (value: unknown) => value !== undefined && value !== false && !(Array.isArray(value) && !value.length);

function meets(shape: { options: string[]; arguments: string[] }, need: FieldNeed) {
  return "option" in need ? shape.options.includes(need.option) : shape.arguments.length > 0;
}

/** Registers the SetupVibe tools on the MCP server. */
/**
 * Which Docker tools to register: `all` on stdio; `actions` on the MCP over
 * HTTP, whose six read tools come from the service catalog (spec 0030);
 * `none` there while the Docker access of the service is off.
 */
export type DockerToolMode = "all" | "actions" | "none";

export function registerSetupVibeTools({ server, catalog, defaultEdition }: Registrar, runCli: (args: string[]) => Promise<CliRun> = runCliJson, options: { docker?: DockerToolMode } = {}): void {
  const run = async (requested: EditionId | undefined, args: string[]) => {
    try {
      return reply(await runCli([mcpEdition(requested, defaultEdition), ...args]));
    } catch (error) {
      return mcpFailure(error);
    }
  };
  const read = <T>(requested: EditionId | undefined, load: (id: EditionId) => T | Promise<T>) => useMachine(requested, defaultEdition, load);
  const add = (name: string, description: string) => catalog.tools.push({ name, description });

  /**
   * Registers a tool that runs one command. With an edition at startup, the
   * tool exists only when that edition has the command, and its schema keeps
   * only the fields the command accepts. Without one, each call checks the
   * edition it resolves to before running anything.
   */
  const command = (tool: CommandTool) => {
    const startShape = defaultEdition ? commandShape(defaultEdition, tool.path) : undefined;
    if (defaultEdition && !startShape) return;
    const elevated = (id: EditionId) => tool.elevation === true && declaresElevation(tool.path, id);
    const input: Record<string, z.ZodType> = { edition: editionInput };
    for (const [field, schema] of Object.entries(tool.input)) {
      const need = tool.needs?.[field];
      if (startShape && need && !meets(startShape, need)) continue;
      input[field] = schema;
    }
    if (tool.elevation && (!defaultEdition || elevated(defaultEdition))) {
      input.confirm = z.boolean().default(false).describe("The user saw the plan and allows the steps that need administrator rights (--allow-elevation). Without it, a real run returns the plan.");
    }
    add(tool.name, tool.summary);
    server.registerTool(tool.name, { title: tool.title, description: tool.description, inputSchema: tool.strict ? z.strictObject(input, typeof tool.strict === "string" ? { error: unknownFields(tool.strict) } : undefined) : input, ...(tool.annotations ? { annotations: tool.annotations } : {}) }, (async (raw: Record<string, unknown>) => {
      try {
        const id = mcpEdition(raw.edition as EditionId | undefined, defaultEdition);
        const shape = commandShape(id, tool.path);
        const label = [id, ...tool.path].join(" ");
        if (!shape) return json({ ok: false, exitCode: ExitCode.USAGE, error: `The ${id} edition has no ${tool.path.join(" ")} command.`, edition: id }, true);
        const refused = Object.entries(tool.needs ?? {}).filter(([field, need]) => sent(raw[field]) && !meets(shape, need)).map(([field]) => field);
        if (refused.length) return json({ ok: false, exitCode: ExitCode.USAGE, error: `${label} does not accept ${refused.join(", ")}.`, edition: id }, true);
        const blocked = tool.guard?.(raw);
        if (blocked) return blocked;
        const local = tool.local?.(raw);
        if (local) return reply(await localRun(local));
        const prepared = tool.prepare ? tool.prepare(raw) : { args: tool.args(raw) };
        const args = prepared.args;
        try {
          if (elevated(id) && raw.dry_run === false) {
            if (raw.confirm !== true) {
              // The plan first: the person sees what needs administrator rights before confirming.
              const plan = reply(await runCli([id, ...args, "--dry-run"]));
              const data = { ...plan.structuredContent, dryRun: true, elevation: ELEVATION_NOTICE };
              return { ...plan, structuredContent: data, content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
            }
            return reply(await runCli([id, ...args, ...elevationArgs(tool.path, true, id)]));
          }
          const ran = await runCli([id, ...args]);
          const answer = reply(tool.view && ran.exitCode === 0 && ran.envelope?.ok ? { ...ran, envelope: { ...ran.envelope, data: tool.view(ran.envelope.data, raw) } } : ran);
          const { data, error: failure } = answer.structuredContent as { data?: unknown; error?: unknown };
          const note = answer.isError ? tool.failureNote?.(failure) : tool.note?.(data);
          return note === undefined ? answer : json({ ...answer.structuredContent, note }, answer.isError);
        } finally {
          prepared.cleanup?.();
        }
      } catch (error) {
        return mcpFailure(error);
      }
    }) as never);
  };

  registerEditionOperations({ server, catalog, defaultEdition }, runCli, mcpEdition);
  registerTailscaleManage({ server, catalog, defaultEdition }, runCli, mcpEdition);
  // Spec 0117: the reads of the one Tailscale credential and the approval of a machine.
  registerTailscaleNetwork({ server, catalog, defaultEdition }, runCli, mcpEdition);
  // Spec 0118: managed SSH machines reads, live status and Tailscale install.
  registerMachinesTools({ server, catalog, defaultEdition }, runCli, mcpEdition);
  // Spec 0114: the two tools of the Swarm resources, in the modes all and actions.
  registerDockerSwarmTools({ server, catalog, defaultEdition }, runCli, mcpEdition, options.docker ?? "all");
  // Spec 0115: the three tools of the local log history, in the modes all and actions.
  registerDockerLogHistoryTools({ server, catalog, defaultEdition }, runCli, mcpEdition, options.docker ?? "all");

  command({
    name: "system", path: ["system"], title: "Detected system",
    summary: "Detected system, version, architecture, WSL, headless and public IP flags, and the machine variant.",
    description: "Returns what SetupVibe detected about this machine.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["system", "--no-update-check"],
  });

  command({
    name: "list", path: ["list"], title: "Inventory",
    summary: "Inventory items with their status on this system.",
    description: "Lists inventory items with status (installed, outdated, failed, available, gui, system, init, unavailable).",
    input: { category: z.string().optional().describe("Only one category id.") },
    needs: { category: { option: "--category" } }, annotations: { readOnlyHint: true },
    args: ({ category }) => ["list", ...(category ? ["--category", String(category)] : [])],
  });

  command({
    name: "item", path: ["show"], title: "Item sheet",
    summary: "Sheet of one inventory item: long description, usage guide, versions, install date, program, verify command, links, relations and bundles.",
    description: "Runs show for one inventory item and returns its sheet: the long description in English and Portuguese, the embedded bilingual usage guide (guide: purpose, whatItDoes, howToUse, quickStart, tips, links) when available, the verify command, the documentation link, the status, the pinned and installed versions, when SetupVibe installed it, where its program is, the items it requires, the items that require it, the install bundles that hold it and the terminal command of its main action. Read-only.",
    input: { id: z.string().describe("Inventory item id, such as composer.") },
    annotations: { readOnlyHint: true },
    args: ({ id }) => ["show", String(id)],
  });

  // Spec 0077: version choice of the languages mise installs.
  command({
    name: "languages", path: ["languages", "list"], title: "Language versions",
    summary: "Version choice of each language installed by mise: choice, recommended version, version this machine has or will get, pinned or not.",
    description: "Runs languages list. Each row has the choice (recommended, latest, line:<line> or exact:<version>), the recommended version of the inventory, the effective version and pinned (true only for recommended). Read-only.",
    input: {},
    annotations: { readOnlyHint: true },
    args: () => ["languages", "list"],
  });

  command({
    name: "language_versions", path: ["languages", "versions"], title: "Language lines",
    summary: "Stable lines mise knows for one language, newest first, each with its newest patch.",
    description: "Runs languages versions <id>: asks mise ls-remote and returns the stable lines, newest first, with the newest patch of each one, to choose a line:<line> or exact:<version>. Read-only; needs the network.",
    input: { id: z.string().describe("Language item id, such as node, python or dotnet.") },
    annotations: { readOnlyHint: true },
    args: ({ id }) => ["languages", "versions", String(id)],
  });

  command({
    name: "language_set", path: ["languages", "set"], title: "Choose a language version",
    summary: "Stores the version choice of one language; installs nothing.",
    description: "Runs languages set <id> <choice>. The choice is recommended, latest, line:<line> (line:22, line:3.12) or exact:<version>; it is checked with mise before it is stored. Only recommended keeps the pinned and tested version. Installs nothing: the result names the install or update that brings the version.",
    input: { id: z.string().describe("Language item id, such as node."), choice: z.string().describe("recommended, latest, line:<line> or exact:<version>.") },
    args: ({ id, choice }) => ["languages", "set", String(id), String(choice)],
  });

  command({
    name: "check", path: ["check"], title: "Check items",
    summary: "Verifies installed items against their pinned versions.",
    description: "Runs each item's check. Without items, checks the selection.",
    input: { items: items.optional() },
    needs: { items: { argument: true } }, annotations: { readOnlyHint: true },
    args: ({ items: ids }) => ["check", ...((ids as string[] | undefined) ?? [])],
  });

  command({
    name: "install", path: ["install"], title: "Install items", elevation: true,
    summary: "Installs inventory items; a dry run unless dry_run is false.",
    description: "Installs items and their requirements. Returns the plan when dry_run is true (default). Requires a completed init.",
    input: {
      items,
      dry_run: z.boolean().default(true).describe("Preview without changes. Set false to install."),
      force: z.boolean().default(false).describe("Reinstall items that already pass their check."),
      confirm_security: z.boolean().optional().describe("The user confirmed Server firewall, fail2ban and SSH changes on a graphical system."),
      external: z.boolean().default(false).describe("items holds one mise tool outside the inventory (tool or tool@version); the version is pinned in external.json."),
    },
    needs: { force: { option: "--force" }, confirm_security: { option: "--confirm-security" }, external: { option: "--external" } },
    // Spec 0116: the MCP never downloads nor opens ReviOS, not even as a plan; only the CLI and the TUI do, with the typed confirmation.
    guard: ({ items: ids }) => ((ids as string[] | undefined)?.includes(REVIOS_ID)
      ? json({ ok: false, exitCode: ExitCode.USAGE, error: REVIOS_MCP_REFUSAL, officialUrls: REVIOS_URLS }, true)
      : undefined),
    args: ({ items: ids, dry_run, force, external, confirm_security }) => [
      "install", ...(external ? ["--external"] : []), ...(ids as string[]), ...(dry_run !== false ? ["--dry-run"] : []),
      ...(force ? ["--force"] : []), ...(confirm_security ? ["--confirm-security"] : []),
    ],
  });

  // Spec 0116: the state of ReviOS on Windows, read only; there is no tool that downloads or opens it.
  if (!defaultEdition || defaultEdition === "windows") {
    command({
      name: "windows_revios_status", path: ["check"], title: "ReviOS state on Windows",
      summary: "State of the opt-in ReviOS item on Windows (applied, downloaded or unknown), read only.",
      description: "Runs check revios on the Windows edition. Returns state: applied only when the documented ReviOS signals are in the Windows Registry (EditionSubVersion=ReviOS and EditionSubManufacturer=MeetRevision), downloaded when the checked AME Wizard and Playbook are in ~/.setupvibe/downloads/revios, otherwise unknown; never installed. Also returns the signals found and the official addresses. Read-only: it never downloads nor opens anything; ReviOS is downloaded and opened only by the CLI or the TUI, after the typed REVIOS confirmation.",
      input: {}, annotations: { readOnlyHint: true },
      guard: ({ edition: requested }) => {
        const id = mcpEdition(requested as EditionId | undefined, defaultEdition);
        return id === "windows" ? undefined : json({ ok: false, exitCode: ExitCode.USAGE, error: `ReviOS exists only in the windows edition, not in ${id}.`, edition: id }, true);
      },
      args: () => ["check", REVIOS_ID],
      view: (data) => (data as { results?: Array<{ id: string }> }).results?.find((row) => row.id === REVIOS_ID) ?? data,
    });
  }

  // Spec 0051: install bundles, named groups of inventory items.
  command({
    name: "bundles", path: ["bundle", "list"], title: "Install bundles",
    summary: "Install bundles of this edition with installed/total and state; with id, one bundle with its full details and items.",
    description: "Lists the install bundles (base, laravel, ai and others) with the progress and state of each one: complete, partial, missing, attention or unavailable. With id, returns that bundle with its full details (purpose, what it does, audience, included tools, what SetupVibe configures and first steps) and its items in order with the status of each item.",
    input: { id: z.string().optional().describe("Bundle id, such as laravel; every bundle when left out.") },
    annotations: { readOnlyHint: true },
    args: ({ id }) => (id ? ["bundle", "show", String(id)] : ["bundle", "list"]),
  });

  command({
    name: "bundle_install", path: ["bundle", "install"], title: "Install a bundle", elevation: true,
    summary: "Installs the missing items of a bundle; a dry run unless dry_run is false.",
    description: "Hands the items of the bundle that are still missing to the inventory install, with the same plan and checks. Returns the plan when dry_run is true (default). A complete bundle installs nothing. Requires a completed init.",
    input: {
      id: z.string().describe("Bundle id, such as laravel."),
      exclude: z.array(z.string()).optional().describe("Items of the bundle to leave out."),
      dry_run: z.boolean().default(true).describe("Preview without changes. Set false to install."),
      force: z.boolean().default(false).describe("Reinstall items that already pass their check."),
      confirm_security: z.boolean().optional().describe("The user confirmed Server firewall, fail2ban and SSH changes on a graphical system."),
    },
    needs: { force: { option: "--force" }, confirm_security: { option: "--confirm-security" } },
    args: ({ id, exclude, dry_run, force, confirm_security }) => [
      "bundle", "install", String(id), ...((exclude as string[] | undefined)?.length ? ["--exclude", (exclude as string[]).join(",")] : []),
      ...(dry_run !== false ? ["--dry-run"] : []), ...(force ? ["--force"] : []), ...(confirm_security ? ["--confirm-security"] : []),
    ],
  });

  command({
    name: "remove", path: ["remove"], title: "Remove items",
    summary: "Removes inventory items; needs confirm: true unless it is a dry run.",
    description: "Removes items installed in the user's space. Returns the plan when dry_run is true (default). A real removal needs confirm: true, after showing the plan to the user.",
    input: {
      items,
      dry_run: z.boolean().default(true).describe("Preview without changes."),
      confirm: z.boolean().default(false).describe("The user confirmed the removal."),
      include_native: z.boolean().default(false).describe("Also remove system packages."),
      force: z.boolean().default(false).describe("Remove even when other selected items require it, or when init found the item on the machine before SetupVibe."),
      external: z.boolean().default(false).describe("items holds one app installed with install external."),
    },
    needs: { include_native: { option: "--include-native" }, force: { option: "--force" }, external: { option: "--external" } },
    annotations: { destructiveHint: true },
    guard: ({ dry_run, confirm }) => (dry_run === false && !confirm
      ? json({ exitCode: 2, ok: false, error: "Removal needs confirm: true. Show the dry-run plan to the user and ask first." }, true)
      : undefined),
    args: ({ items: ids, dry_run, include_native, force, external }) => [
      "remove", ...(external ? ["--external"] : []), ...(ids as string[]), "--yes", ...(dry_run !== false ? ["--dry-run"] : []),
      ...(include_native ? ["--include-native"] : []), ...(force ? ["--force"] : []),
    ],
  });

  command({
    name: "update", path: ["update"], title: "Update items",
    summary: "Updates selected items whose pinned version changed; a dry run unless dry_run is false.",
    description: "Reinstalls selected items whose pinned version changed in the inventory.",
    input: {
      dry_run: z.boolean().default(true).describe("Preview without changes."),
      confirm_security: z.boolean().optional().describe("The user confirmed Server firewall, fail2ban and SSH changes on a graphical system."),
    },
    needs: { confirm_security: { option: "--confirm-security" } },
    args: ({ dry_run, confirm_security }) => ["update", ...(dry_run !== false ? ["--dry-run"] : []), ...(confirm_security ? ["--confirm-security"] : [])],
  });

  command({
    name: "upgrade", path: ["upgrade"], title: "Upgrade SetupVibe",
    summary: "Checks the root SEMVER file on v2 and upgrades the SetupVibe binary; a dry run unless dry_run is false and confirm is true.",
    description: "Compares the running binary against the root SEMVER file on branch v2 (with version.json as fallback), previews the upgrade plan when dry_run is true (default), or downloads the v<SEMVER> release asset, verifies SHA256SUMS and replaces the binary atomically when dry_run is false and confirm is true.",
    input: {
      dry_run: z.boolean().default(true).describe("Preview the upgrade plan without downloading or replacing the binary."),
      confirm: z.boolean().default(false).describe("The user confirmed replacing the SetupVibe binary."),
      check: z.boolean().default(false).describe("Only report whether a newer version exists."),
      channel: z.enum(["stable", "beta"]).optional().describe("Fallback channel in version.json."),
    },
    needs: { check: { option: "--check" }, channel: { option: "--channel" }, dry_run: { option: "--dry-run" } },
    guard: ({ dry_run, confirm, check }) => (!check && dry_run === false && !confirm
      ? json({ exitCode: 2, ok: false, error: "Upgrade needs confirm: true. Show the dry-run plan to the user and ask first." }, true)
      : undefined),
    args: ({ dry_run, check, channel }) => [
      "upgrade",
      ...(check ? ["--check"] : dry_run !== false ? ["--dry-run"] : []),
      ...(channel ? ["--channel", String(channel)] : []),
    ],
  });

  add("health", "Only the SetupVibe findings of doctor (prerequisites, items, shell, leftovers), without the runtime checks.");
  server.registerTool("health", { title: "SetupVibe health", description: "Doctor findings for the SetupVibe installation.", inputSchema: { edition: editionInput }, annotations: { readOnlyHint: true } }, async ({ edition }) => read(edition, async (id) => {
    // The WSL host has no SetupVibe stack of its own: its health is the WSL doctor.
    if (id === "wsl") return run(id, ["doctor"]);
    // The same findings as `setupvibe doctor` and the TUI Doctor module.
    const findings = await doctorFindings();
    return json({ ok: findings.every((f) => f.level === "ok"), findings });
  }));

  command({
    name: "doctor", path: ["doctor"], title: "Doctor",
    summary: "Runtime checks and SetupVibe findings, each with the command that fixes it; the same as setupvibe doctor.",
    description: "Runs setupvibe doctor: runtime, terminal and configuration checks plus the SetupVibe findings (prerequisites, items, shell, SetupVibe 1 leftovers, exposed containers). Read-only.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["doctor"],
  });

  command({
    name: "report", path: ["report"], title: "Machine report",
    summary: "Markdown report of this machine for a GitHub issue, without secrets.",
    description: "Returns the report that setupvibe report prints: system, versions, selection and the last run, with secrets removed.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["report"],
  });

  command({
    name: "init", path: ["init"], title: "Init", elevation: true,
    summary: "Checks requirements and installs the prerequisites; a dry run unless dry_run is false.",
    description: "Prepares the base of the edition. On Remote, user names the working account and ssh_key its public key.",
    input: {
      user: z.string().optional().describe("Remote: working account to create or adopt."),
      ssh_key: z.string().optional().describe("Remote: public key of the working account, as text or a file."),
      nopasswd: z.boolean().optional().describe("Remote: create a new key-only account with sudo without a password."),
      dry_run: z.boolean().default(true).describe("Preview without changes. Set false to run."),
    },
    needs: { user: { option: "--user" }, ssh_key: { option: "--ssh-key" }, nopasswd: { option: "--nopasswd" }, dry_run: { option: "--dry-run" } },
    args: ({ user, ssh_key, nopasswd, dry_run }) => [
      "init", ...(user ? ["--user", String(user)] : []), ...(ssh_key ? ["--ssh-key", String(ssh_key)] : []),
      ...(nopasswd ? ["--nopasswd"] : []), ...(dry_run !== false ? ["--dry-run"] : []),
    ],
  });

  command({
    name: "migrate", path: ["migrate"], title: "Migrate from SetupVibe 1",
    summary: "Moves a SetupVibe 1 machine to SetupVibe 2; a dry run unless dry_run is false and confirm is true.",
    description: "Converts ~/.zshrc and ~/.tmux.conf from SetupVibe 1 and adopts what is installed. Returns the plan when dry_run is true (default). A real run needs confirm: true, after showing the plan to the user.",
    input: {
      dry_run: z.boolean().default(true).describe("Preview without changes."),
      confirm: z.boolean().default(false).describe("The user confirmed the migration."),
      remove_legacy: z.array(z.enum(["go", "rbenv", "npm-global", "nodesource", "all"])).optional().describe("SetupVibe 1 duplicates to remove in the real run."),
    },
    needs: { remove_legacy: { option: "--remove-legacy" } },
    annotations: { destructiveHint: true },
    guard: ({ dry_run, confirm }) => (dry_run === false && !confirm
      ? json({ exitCode: 2, ok: false, error: "Migration needs confirm: true. Show the dry-run plan to the user and ask first." }, true)
      : undefined),
    args: ({ dry_run, remove_legacy }) => {
      const legacy = (remove_legacy as string[] | undefined) ?? [];
      return ["migrate", ...(dry_run !== false ? ["--dry-run"] : []), ...(legacy.length ? ["--remove-legacy", legacy.join(",")] : [])];
    },
  });

  add("migration_status", "Whether the migration from SetupVibe 1 is possible here and what it would change, the read of the Migration screen.");
  server.registerTool(
    "migration_status",
    { title: "Migration status", description: "Read only: whether the migration from SetupVibe 1 is possible in the edition (available and reason), the traces found, the files the migration converts, the lines that move to the .local files with secrets masked, the duplicates migrate --remove-legacy can remove and the record of a previous migration. Show it before proposing the migrate tool.", inputSchema: { edition: editionInput }, annotations: { readOnlyHint: true } },
    async ({ edition }) => read(edition, (id) => json({ ok: true, ...migrationStatus({ edition: id }) })),
  );

  add("logs", "Recent SetupVibe runs and the events of one of them.");
  server.registerTool(
    "logs",
    { title: "Run logs", description: "Lists the run logs in ~/.setupvibe/logs, newest first, and returns the events (item, action, status, message) of the chosen run.", inputSchema: { edition: editionInput, run: z.string().optional().describe("Log file name from runs; the newest when left out.") }, annotations: { readOnlyHint: true } },
    async ({ edition, run }) => read(edition, () => {
      const runs = logFiles();
      const file = run ?? runs[0];
      if (run && !runs.includes(run)) return json({ ok: false, error: `Unknown run: ${run}`, runs }, true);
      const events = file ? logEvents(file) : [];
      return json({ ok: true, runs, run: file ?? null, events, failed: events.filter((e) => e.status === "fail").length });
    }),
  );

  add("tailscale", "Local Tailscale client: this machine, tailnet, peers with connection type, published services, Funnel and health.");
  server.registerTool("tailscale", { title: "Tailscale", description: "Reads the local Tailscale client (tailscale status and serve), without the Tailscale API: this machine, peers, the services published by Serve and whether Funnel is allowed and open. Returns installed: false when the client is missing. Changes go through tailscale_manage.", inputSchema: { edition: editionInput }, annotations: { readOnlyHint: true } }, async ({ edition }) =>
    read(edition, async () => {
      const [{ authUrl: _interactiveUrl, ...snapshot }, managed] = await Promise.all([collect(), managedRead()]);
      return json({ ok: true, ...snapshot, ...managed });
    }),
  );

  add("machine", "System, CPU, memory, swap, disks, network rates and the processes using the most CPU.");
  server.registerTool("machine", { title: "Machine", description: "One reading of this machine: host, kernel, uptime, CPU (over one second), load, memory, swap, disks, network rates and the top processes.", inputSchema: { edition: editionInput, processes: z.number().int().min(0).max(50).default(8).describe("How many processes to return.") }, annotations: { readOnlyHint: true } }, async ({ edition, processes }) => read(edition, async () => {
    const sampler = new LiveSampler();
    // CPU and rates are deltas: wait a second between the two readings.
    await Bun.sleep(1000);
    sampler.tick(processes);
    const live = sampler.tick(processes);
    const { cpuHistory: _c, memHistory: _m, ...reading } = live;
    return json({ ok: true, info: machineInfo(), live: reading } as Record<string, unknown>);
  }));

  const scheme = manifest.bin;
  // Spec 0087 + 0088: 23 Docker tools calling the registered `docker` commands.
  const dockerMode = options.docker ?? "all";
  const DOCKER_READS = new Set(["docker_info", "docker_containers", "docker_services", "docker_networks", "docker_volumes", "docker_images"]);
  const dockerCommand: typeof command = (spec) => {
    if (dockerMode === "none" || (dockerMode === "actions" && DOCKER_READS.has(spec.name))) return;
    command(spec);
  };
  const dockerConfirmGuard = (action: string) => ({ dry_run, confirm }: Record<string, unknown>) =>
    dry_run === false && !confirm
      ? json({ exitCode: 2, ok: false, error: `${action} needs confirm: true. Show the dry-run plan to the user and ask first.` }, true)
      : undefined;

  dockerCommand({
    name: "docker_info", path: ["docker", "info"], title: "Docker Engine info",
    summary: "Docker Engine version, container and image counts, Swarm state and disk use.",
    description: "Runs docker info through the local Engine socket. Read-only.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["docker", "info"],
  });
  dockerCommand({
    name: "docker_containers", path: ["docker", "containers"], title: "Docker containers",
    summary: "Docker containers with short ID, image, state, ports, CPU, memory and creation.",
    description: "Runs docker containers through the local Engine socket. Read-only.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["docker", "containers"],
  });
  dockerCommand({
    name: "docker_services", path: ["docker", "services"], title: "Docker Swarm services",
    summary: "Swarm services with mode, replicas and image (empty outside a Swarm manager).",
    description: "Runs docker services through the local Engine socket. Read-only.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["docker", "services"],
  });
  dockerCommand({
    name: "docker_networks", path: ["docker", "networks"], title: "Docker networks",
    summary: "Docker networks with driver, scope and attached container count.",
    description: "Runs docker networks through the local Engine socket. Read-only.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["docker", "networks"],
  });
  dockerCommand({
    name: "docker_volumes", path: ["docker", "volumes"], title: "Docker volumes",
    summary: "Docker volumes with driver, mount point and last measured size.",
    description: "Runs docker volumes through the local Engine socket. Read-only.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["docker", "volumes"],
  });
  dockerCommand({
    name: "docker_images", path: ["docker", "images"], title: "Docker images",
    summary: "Docker images with tags, size, creation and in-use container count.",
    description: "Runs docker images through the local Engine socket. Read-only.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["docker", "images"],
  });
  dockerCommand({
    name: "docker_logs", path: ["docker", "logs"], title: "Docker logs",
    summary: "Trailing log lines of a container or Swarm service, capped at 1000 lines and 16 KiB per line.",
    description: "Runs docker logs <kind> <ref> without streaming. Returns at most 1000 lines with stream, timestamp, and for Swarm services task and node.",
    input: {
      kind: z.enum(["container", "service"]).describe("Target kind: container or service."),
      ref: z.string().min(1).describe("Container or service id or name."),
      tail: z.number().int().min(1).default(200).describe(`Trailing lines to read (capped at ${MAX_MCP_LOG_TAIL}).`),
      since: z.string().optional().describe("Relative duration (10m, 1h), Unix timestamp or ISO 8601 date."),
      timestamps: z.boolean().default(true).describe("Include line timestamps."),
    },
    annotations: { readOnlyHint: true },
    args: ({ kind, ref, tail, since, timestamps }) => {
      const capped = Math.min(Math.max(1, Math.trunc(Number(tail ?? 200))), MAX_MCP_LOG_TAIL);
      return [
        "docker", "logs", String(kind), String(ref),
        "--tail", String(capped),
        ...(since ? ["--since", String(since)] : []),
        ...(timestamps !== false ? ["--timestamps"] : []),
      ];
    },
  });

  const dockerRef = z.string().min(1).describe("Target id or name.");
  const dockerDryRun = z.boolean().default(true).describe("Preview the plan without changing Docker.");
  const dockerConfirm = z.boolean().default(false).describe("The user reviewed the plan and confirmed execution.");

  dockerCommand({
    name: "docker_container_start", path: ["docker", "container", "start"], title: "Start Docker container",
    summary: "Starts a container; dry run by default and needs confirm: true to execute.",
    description: "Runs docker container start <ref>. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: { ref: dockerRef, dry_run: dockerDryRun, confirm: dockerConfirm },
    guard: dockerConfirmGuard("Starting a container"),
    args: ({ ref, dry_run }) => ["docker", "container", "start", String(ref), ...(dry_run !== false ? ["--dry-run"] : [])],
  });
  dockerCommand({
    name: "docker_container_stop", path: ["docker", "container", "stop"], title: "Stop Docker container",
    summary: "Stops a running container; dry run by default and needs confirm: true to execute.",
    description: "Runs docker container stop <ref>. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: { ref: dockerRef, dry_run: dockerDryRun, confirm: dockerConfirm },
    annotations: { destructiveHint: true },
    guard: dockerConfirmGuard("Stopping a container"),
    args: ({ ref, dry_run }) => ["docker", "container", "stop", String(ref), ...(dry_run !== false ? ["--dry-run"] : [])],
  });
  dockerCommand({
    name: "docker_container_restart", path: ["docker", "container", "restart"], title: "Restart Docker container",
    summary: "Restarts a container; dry run by default and needs confirm: true to execute.",
    description: "Runs docker container restart <ref>. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: { ref: dockerRef, dry_run: dockerDryRun, confirm: dockerConfirm },
    guard: dockerConfirmGuard("Restarting a container"),
    args: ({ ref, dry_run }) => ["docker", "container", "restart", String(ref), ...(dry_run !== false ? ["--dry-run"] : [])],
  });
  dockerCommand({
    name: "docker_container_remove", path: ["docker", "container", "remove"], title: "Remove Docker container",
    summary: "Removes a stopped container without force; dry run by default and needs confirm: true to execute.",
    description: "Runs docker container remove <ref> --yes. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: { ref: dockerRef, dry_run: dockerDryRun, confirm: dockerConfirm },
    annotations: { destructiveHint: true },
    guard: dockerConfirmGuard("Removing a container"),
    args: ({ ref, dry_run }) => ["docker", "container", "remove", String(ref), "--yes", ...(dry_run !== false ? ["--dry-run"] : [])],
  });
  dockerCommand({
    name: "docker_service_scale", path: ["docker", "service", "scale"], title: "Scale Swarm service",
    summary: "Scales a replicated Swarm service; dry run by default and needs confirm: true to execute.",
    description: "Runs docker service scale <ref> <replicas>. Refuses global services. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      ref: dockerRef,
      replicas: z.number().int().min(0).max(100).describe("Desired replica count (0-100)."),
      version: z.number().int().min(0).optional().describe("Expected Swarm service version index from the plan."),
      dry_run: dockerDryRun,
      confirm: dockerConfirm,
    },
    guard: dockerConfirmGuard("Scaling a service"),
    args: ({ ref, replicas, version, dry_run }) => [
      "docker", "service", "scale", String(ref), String(replicas),
      ...(version !== undefined ? ["--service-version", String(version)] : []),
      ...(dry_run !== false ? ["--dry-run"] : []),
    ],
  });
  dockerCommand({
    name: "docker_service_restart", path: ["docker", "service", "restart"], title: "Restart Swarm service",
    summary: "Restarts a Swarm service by incrementing ForceUpdate; dry run by default and needs confirm: true to execute.",
    description: "Runs docker service restart <ref>. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      ref: dockerRef,
      version: z.number().int().min(0).optional().describe("Expected Swarm service version index from the plan."),
      dry_run: dockerDryRun,
      confirm: dockerConfirm,
    },
    guard: dockerConfirmGuard("Restarting a service"),
    args: ({ ref, version, dry_run }) => [
      "docker", "service", "restart", String(ref),
      ...(version !== undefined ? ["--service-version", String(version)] : []),
      ...(dry_run !== false ? ["--dry-run"] : []),
    ],
  });
  dockerCommand({
    name: "docker_service_remove", path: ["docker", "service", "remove"], title: "Remove Swarm service",
    summary: "Removes a standalone Swarm service (refuses stack services); dry run by default and needs confirm: true to execute.",
    description: "Runs docker service remove <ref> --yes. Refuses services belonging to a stack. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: { ref: dockerRef, dry_run: dockerDryRun, confirm: dockerConfirm },
    annotations: { destructiveHint: true },
    guard: dockerConfirmGuard("Removing a service"),
    args: ({ ref, dry_run }) => ["docker", "service", "remove", String(ref), "--yes", ...(dry_run !== false ? ["--dry-run"] : [])],
  });
  dockerCommand({
    name: "docker_image_remove", path: ["docker", "image", "remove"], title: "Remove Docker image",
    summary: "Removes an unused Docker image without force; dry run by default and needs confirm: true to execute.",
    description: "Runs docker image remove <ref> --yes. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: { ref: dockerRef, dry_run: dockerDryRun, confirm: dockerConfirm },
    annotations: { destructiveHint: true },
    guard: dockerConfirmGuard("Removing an image"),
    args: ({ ref, dry_run }) => ["docker", "image", "remove", String(ref), "--yes", ...(dry_run !== false ? ["--dry-run"] : [])],
  });
  dockerCommand({
    name: "docker_volume_remove", path: ["docker", "volume", "remove"], title: "Remove Docker volume",
    summary: "Removes an unused Docker volume without force; dry run by default and needs confirm: true to execute.",
    description: "Runs docker volume remove <ref> --yes. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: { ref: dockerRef, dry_run: dockerDryRun, confirm: dockerConfirm },
    annotations: { destructiveHint: true },
    guard: dockerConfirmGuard("Removing a volume"),
    args: ({ ref, dry_run }) => ["docker", "volume", "remove", String(ref), "--yes", ...(dry_run !== false ? ["--dry-run"] : [])],
  });
  dockerCommand({
    name: "docker_network_remove", path: ["docker", "network", "remove"], title: "Remove Docker network",
    summary: "Removes an unused Docker network without force; dry run by default and needs confirm: true to execute.",
    description: "Runs docker network remove <ref> --yes. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: { ref: dockerRef, dry_run: dockerDryRun, confirm: dockerConfirm },
    annotations: { destructiveHint: true },
    guard: dockerConfirmGuard("Removing a network"),
    args: ({ ref, dry_run }) => ["docker", "network", "remove", String(ref), "--yes", ...(dry_run !== false ? ["--dry-run"] : [])],
  });

  // Spec 0088 + 0089: 9 Docker Swarm stack tools (included in both stdio and HTTP `actions` mode).
  const stackName = z.string().min(1).describe("Swarm stack name (lowercase letters, digits, hyphens and underscores).");

  dockerCommand({
    name: "docker_stacks", path: ["docker", "stacks"], title: "Docker Swarm stacks",
    summary: "Swarm stacks with service count, running/desired replicas, source file metadata and last update.",
    description: "Runs docker stacks through the local Engine socket merged with managed_stacks. Read-only.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["docker", "stacks"],
  });
  dockerCommand({
    name: "docker_stack_show", path: ["docker", "stack", "show"], title: "Show Docker Swarm stack",
    summary: "Detail of one Swarm stack: services, networks, configs, secrets and registered source file.",
    description: "Runs docker stack show <name>. Read-only.",
    input: {
      name: stackName,
      yaml: z.boolean().default(false).describe("Return only the registered source YAML text in plain output."),
    },
    annotations: { readOnlyHint: true },
    args: ({ name, yaml }) => ["docker", "stack", "show", String(name), ...(yaml === true ? ["--yaml"] : [])],
  });
  dockerCommand({
    name: "docker_stack_candidates", path: ["docker", "stack", "candidates"], title: "Discover Swarm stack source candidates",
    summary: "Scans configured search paths for Compose YAML files matching running Swarm stacks.",
    description: "Runs docker stack candidates [name]. Returns up to 5 ranked candidate source files per stack. Read-only.",
    input: {
      name: z.string().min(1).optional().describe("Optional stack name to filter."),
    },
    annotations: { readOnlyHint: true },
    args: ({ name }) => ["docker", "stack", "candidates", ...(name ? [String(name)] : [])],
  });
  dockerCommand({
    name: "docker_stack_adopt", path: ["docker", "stack", "adopt"], title: "Adopt Docker Swarm stack source file",
    summary: "Binds a Swarm stack to its Compose source file in managed_stacks; dry run by default and needs confirm: true to execute.",
    description: "Runs docker stack adopt <name> --file <path> --yes. Returns the comparison plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      name: stackName,
      file: z.string().min(1).describe("Path to the Compose source file on disk."),
      dry_run: dockerDryRun,
      confirm: dockerConfirm,
    },
    guard: dockerConfirmGuard("Adopting a stack"),
    args: ({ name, file, dry_run }) => [
      "docker", "stack", "adopt", String(name), "--file", String(file), "--yes",
      ...(dry_run !== false ? ["--dry-run"] : []),
    ],
  });
  dockerCommand({
    name: "docker_stack_release", path: ["docker", "stack", "release"], title: "Release Docker Swarm stack",
    summary: "Stops managing a stack in managed_stacks without touching the source file or Swarm; dry run by default and needs confirm: true.",
    description: "Runs docker stack release <name> --yes. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      name: stackName,
      dry_run: dockerDryRun,
      confirm: dockerConfirm,
    },
    guard: dockerConfirmGuard("Releasing a stack"),
    args: ({ name, dry_run }) => [
      "docker", "stack", "release", String(name), "--yes",
      ...(dry_run !== false ? ["--dry-run"] : []),
    ],
  });
  dockerCommand({
    name: "docker_stack_graph", path: ["docker", "stack", "graph"], title: "Docker Swarm stack graph",
    summary: "Visual topology graph (services, networks, volumes, secrets, configs, ports) and file-vs-Swarm diff.",
    description: "Runs docker stack graph <name>. Read-only.",
    input: { name: stackName },
    annotations: { readOnlyHint: true },
    args: ({ name }) => ["docker", "stack", "graph", String(name)],
  });
  dockerCommand({
    name: "docker_stack_save", path: ["docker", "stack", "save"], title: "Validate or save Docker Swarm stack YAML",
    summary: "Validates stack YAML with docker stack config; dry run by default, saves in place with base_sha256 check when dry_run is false.",
    description: "Runs docker stack save <name> --file <temp>. Managed stacks require base_sha256 matching the current file on disk.",
    input: {
      name: stackName,
      yaml: z.string().min(1).describe("Compose YAML content (at most 512 KiB)."),
      base_sha256: z.string().min(1).optional().describe("Expected SHA-256 of the current source file (required when saving a managed stack)."),
      dry_run: z.boolean().default(true).describe("Validate only without writing the source file."),
    },
    args: ({ name, base_sha256, dry_run }) => [
      "docker", "stack", "save", String(name),
      ...(base_sha256 ? ["--base-sha256", String(base_sha256)] : []),
      ...(dry_run !== false ? ["--dry-run"] : []),
    ],
    prepare: ({ name, yaml, base_sha256, dry_run }) => {
      const tmp = mkdtempSync(join(tmpdir(), "sv-mcp-stack-"));
      chmodSync(tmp, 0o700);
      const file = join(tmp, "stack.yml");
      writeFileSync(file, String(yaml), { mode: 0o600 });
      chmodSync(file, 0o600);
      return {
        args: [
          "docker", "stack", "save", String(name), "--file", file,
          ...(base_sha256 ? ["--base-sha256", String(base_sha256)] : []),
          ...(dry_run !== false ? ["--dry-run"] : []),
        ],
        cleanup: () => rmSync(tmp, { recursive: true, force: true }),
      };
    },
  });
  dockerCommand({
    name: "docker_stack_deploy", path: ["docker", "stack", "deploy"], title: "Deploy Docker Swarm stack",
    summary: "Deploys a Swarm stack from its saved YAML; dry run by default and needs confirm: true to execute.",
    description: "Runs docker stack deploy <name> --yes. Returns the deploy plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      name: stackName,
      prune: z.boolean().default(false).describe("Remove services no longer defined in the stack file (--prune)."),
      dry_run: dockerDryRun,
      confirm: dockerConfirm,
    },
    annotations: { destructiveHint: true },
    guard: dockerConfirmGuard("Deploying a stack"),
    args: ({ name, prune, dry_run }) => [
      "docker", "stack", "deploy", String(name), "--yes",
      ...(prune === true ? ["--prune"] : []),
      ...(dry_run !== false ? ["--dry-run"] : []),
    ],
  });
  dockerCommand({
    name: "docker_stack_remove", path: ["docker", "stack", "remove"], title: "Remove Docker Swarm stack",
    summary: "Removes a Swarm stack and optionally its saved files; dry run by default and needs confirm: true to execute.",
    description: "Runs docker stack remove <name> --yes. Returns the removal plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      name: stackName,
      delete_file: z.boolean().default(false).describe("Also delete the saved stack directory and version history (--delete-file)."),
      dry_run: dockerDryRun,
      confirm: dockerConfirm,
    },
    annotations: { destructiveHint: true },
    guard: dockerConfirmGuard("Removing a stack"),
    args: ({ name, delete_file, dry_run }) => [
      "docker", "stack", "remove", String(name), "--yes",
      ...(delete_file === true ? ["--delete-file"] : []),
      ...(dry_run !== false ? ["--dry-run"] : []),
    ],
  });

  // Specs 0090 to 0108: the fifty-three Proxmox tools. They have no access switch, so stdio and HTTP register the same ones.
  const pveName = z.string().regex(CONNECTION_NAME_PATTERN);
  const pveConnection = pveName.optional().describe("Connection name, as listed by proxmox_connections; optional when there is only one.");
  const pveNode = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9.-]*$/).optional().describe("Only this node.");
  const pveVmid = z.number().int().min(100).max(999_999_999).describe("Numeric id of the VM or container.");
  const pveStorage = z.string().regex(/^[A-Za-z][A-Za-z0-9._-]*$/).optional();
  const pveVolume = z.string().regex(/^[A-Za-z][\w.-]*:\S+$/).describe("Volume of the backup, storage:path, as listed by proxmox_backups.");
  const pveTimeout = (seconds: number) => z.number().int().min(1).max(99_999).optional().describe(`Seconds to wait for the Proxmox task (${seconds} by default).`);
  const pveDryRun = z.boolean().default(true).describe("Preview the plan without changing anything.");
  const pveConfirm = z.boolean().default(false).describe("The user reviewed the plan and confirmed execution.");
  const pveGuard = (action: string) => ({ dry_run, confirm }: Record<string, unknown>) =>
    dry_run === false && !confirm
      ? json({ exitCode: 2, ok: false, error: `${action} needs confirm: true. Show the dry-run plan to the user and ask first.` }, true)
      : undefined;
  /** Refuses a real run, or a wrong confirm_name, of what deletes data. */
  const pveTyped = (input: Record<string, unknown>, expected: string, what: string) =>
    (input.dry_run === false || input.confirm_name !== undefined) && input.confirm_name !== expected
      ? json({ exitCode: 2, ok: false, error: `${what}: it needs confirm_name equal to ${expected}. Show the dry-run plan to the user and ask first.` }, true)
      : undefined;
  const pveRefuse = (error: string) => json({ exitCode: 2, ok: false, error }, true);
  const pveJob = z.string().regex(/^\w[\w.:-]*$/);
  /** `--name=value` of each text that was sent: free text may start with a hyphen or be empty. */
  const pveTexts = (values: Record<string, unknown>) => Object.entries(values).flatMap(([name, value]) => (value === undefined ? [] : [`--${name}=${String(value)}`]));
  /** `--name value` of each field that was sent; a list goes with commas. */
  const pveOptions = (values: Record<string, unknown>) => Object.entries(values).flatMap(([name, value]) => (value === undefined ? [] : [`--${name}`, String(value)]));

  command({
    name: "proxmox_connections", path: ["proxmox", "connection", "list"], title: "Proxmox connections",
    summary: "Registered Proxmox servers with address, token id, TLS check, last test and version, never the secret.",
    description: "Runs proxmox connection list. Read-only; it does not call the servers.",
    input: {}, annotations: { readOnlyHint: true },
    args: () => ["proxmox", "connection", "list"],
  });
  command({
    name: "proxmox_nodes", path: ["proxmox", "nodes"], title: "Proxmox nodes",
    summary: "Nodes of a Proxmox server with state, CPU, memory, root disk and uptime.",
    description: "Runs proxmox nodes. Read-only.",
    input: { connection: pveConnection }, annotations: { readOnlyHint: true },
    args: ({ connection }) => ["proxmox", "nodes", ...pveOptions({ connection })],
  });
  command({
    name: "proxmox_guests", path: ["proxmox", "guests"], title: "Proxmox VMs and containers",
    summary: "VMs and LXC containers with vmid, node, state, CPU, memory, disk, uptime and tags; filters by node, type and status.",
    description: "Runs proxmox guests. A guest on an offline node has the status unknown. thisMachine marks the VM where SetupVibe runs, found by the MAC of its cards. Read-only.",
    input: {
      connection: pveConnection,
      node: pveNode,
      type: z.enum(GUEST_TYPES).optional().describe("Only VMs or only containers."),
      status: z.enum(GUEST_STATUSES).optional().describe("Only guests in this state."),
    },
    annotations: { readOnlyHint: true },
    args: ({ connection, node, type, status }) => ["proxmox", "guests", ...pveOptions({ connection, node, type, status })],
  });
  command({
    name: "proxmox_guest", path: ["proxmox", "guest", "show"], title: "Proxmox VM or container",
    summary: "One VM or container: state, node, cores, memory, disks, networks, system and uptime.",
    description: "Runs proxmox guest show <vmid>. Read-only.",
    input: { connection: pveConnection, vmid: pveVmid }, annotations: { readOnlyHint: true },
    args: ({ connection, vmid }) => ["proxmox", "guest", "show", String(vmid), ...pveOptions({ connection })],
  });
  command({
    name: "proxmox_storage", path: ["proxmox", "storage"], title: "Proxmox storage",
    summary: "Storage of each node with type, content, use and state.",
    description: "Runs proxmox storage. Read-only.",
    input: { connection: pveConnection, node: pveNode }, annotations: { readOnlyHint: true },
    args: ({ connection, node }) => ["proxmox", "storage", ...pveOptions({ connection, node })],
  });
  command({
    name: "proxmox_connection_add", path: ["proxmox", "connection", "add"], title: "Add Proxmox connection",
    summary: "Registers a Proxmox server; the token secret comes from an environment variable or the vault, never from the call. Dry run by default and needs confirm: true.",
    description: "Runs proxmox connection add <name>. Never ask the user for the token secret: with mode api, give in token_env the name of an environment variable of the SetupVibe process that holds it, or have the user save it first with setupvibe credentials set proxmox.<name>. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      name: pveName.describe("Name of the new connection: up to 32 lower-case letters, digits and hyphens."),
      mode: z.enum(["api", "local"]).describe("api reaches the server with a token; local runs pvesh on this machine, which must be a Proxmox node."),
      url: z.string().regex(/^https:\/\/\S+$/).optional().describe("Address of the server, https://host[:port] (port 8006 by default); only with api."),
      token_id: z.string().regex(/^[^\s-]\S*$/).optional().describe("API token identifier, user@realm!id, without the secret; only with api."),
      token_env: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).optional().describe("Name of the environment variable that holds the token secret; leave it out when the credential proxmox.<name> is already in the vault."),
      insecure: z.boolean().default(false).describe("Do not check the TLS certificate, for a self-signed one."),
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    guard: pveGuard("Adding a connection"),
    args: ({ name, mode, url, token_id, token_env, insecure, dry_run }) => [
      "proxmox", "connection", "add", String(name), ...(mode === "local" ? ["--local"] : []),
      ...pveOptions({ url, "token-id": token_id, "token-env": token_env }),
      ...(insecure ? ["--insecure"] : []), ...(dry_run !== false ? ["--dry-run"] : []),
    ],
  });
  // Spec 0120: only the token and turning the certificate check back on; a new address or the check turned off take the stored token elsewhere, which only the person does.
  command({
    name: "proxmox_connection_edit", path: ["proxmox", "connection", "edit"], title: "Edit Proxmox connection",
    strict: "A new address or turning the certificate check off is done by the user, in the web or the CLI.",
    summary: "Changes the token of a Proxmox connection or checks its certificate again, testing before it saves; dry run by default and needs confirm: true.",
    description: "Runs proxmox connection edit <name>. Takes only a new token_id, the name of the environment variable that holds the new secret (token_env, never the secret itself) and verify: true to check the TLS certificate again. Changing the address or turning the certificate check off sends the stored token to another place: ask the user to do it in the web or the CLI (setupvibe proxmox connection edit <name> --url ... or --insecure). The new data is tested first and nothing is saved when the test fails. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      name: pveName.describe("Connection name."),
      token_id: z.string().regex(/^[^\s-]\S*$/).optional().describe("New API token identifier, user@realm!id, without the secret."),
      token_env: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).optional().describe("Name of the environment variable of the SetupVibe process that holds the new token secret."),
      verify: z.literal(true).optional().describe("true checks the TLS certificate again. Turning it off is not available here."),
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    guard: pveGuard("Editing a connection"),
    args: ({ name, token_id, token_env, verify, dry_run }) => [
      "proxmox", "connection", "edit", String(name),
      ...pveOptions({ "token-id": token_id, "token-env": token_env }),
      ...(verify ? ["--verify"] : []), ...(dry_run !== false ? ["--dry-run"] : []),
    ],
  });
  command({
    name: "proxmox_connection_test", path: ["proxmox", "connection", "test"], title: "Test Proxmox connection",
    summary: "Reads the version and the nodes of a server and records the date of the test.",
    description: "Runs proxmox connection test <name>. It changes nothing in the server; the connection keeps the version and the date. state is no-permission when the token signs in but may not see the VMs, nodes or storage: then access names what is missing and the text has the command that gives the role on the Proxmox shell.",
    input: { name: pveName.describe("Connection name.") },
    args: ({ name }) => ["proxmox", "connection", "test", String(name)],
  });
  command({
    name: "proxmox_connection_remove", path: ["proxmox", "connection", "remove"], title: "Remove Proxmox connection",
    summary: "Forgets a server and its token secret, without changing the server; dry run by default and needs confirm: true.",
    description: "Runs proxmox connection remove <name> --confirm <name>. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: { name: pveName.describe("Connection name."), dry_run: pveDryRun, confirm: pveConfirm },
    annotations: { destructiveHint: true },
    guard: pveGuard("Removing a connection"),
    args: ({ name, dry_run }) => ["proxmox", "connection", "remove", String(name), ...(dry_run !== false ? ["--dry-run"] : ["--confirm", String(name)])],
  });
  command({
    name: "proxmox_guest_action", path: ["proxmox", "guest"], title: "Power action on a Proxmox guest",
    summary: "Starts, shuts down, stops, reboots, suspends or resumes a VM or container; dry run by default and needs confirm: true.",
    description: "Runs proxmox guest <action> <vmid>, follows the Proxmox task and returns its UPID and the new state. Prefer shutdown: stop cuts the power at once and also needs confirm_name with the vmid. suspend and resume are only for VMs. Shutdown, stop, reboot and suspend of the VM where SetupVibe runs are refused here: the user does it alone in the web, the CLI or the TUI, typing its name. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      vmid: pveVmid,
      action: z.enum(GUEST_ACTIONS).describe("Power action."),
      timeout: pveTimeout(120),
      dry_run: pveDryRun,
      confirm: pveConfirm,
      confirm_name: z.string().optional().describe("Only for stop: the vmid again, typed by the user."),
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const { action, vmid, dry_run, confirm_name } = input;
      if (action === "stop" && (dry_run === false || confirm_name !== undefined) && confirm_name !== String(vmid)) {
        return json({ exitCode: 2, ok: false, error: `stop cuts the power at once: it needs confirm_name equal to the vmid (${vmid}). Ask the user first, or use shutdown.` }, true);
      }
      return pveGuard("A power action")(input);
    },
    args: ({ connection, vmid, action, timeout, dry_run }) => [
      "proxmox", "guest", String(action), String(vmid), ...pveOptions({ connection, timeout }),
      ...(dry_run !== false ? ["--dry-run"] : action === "stop" ? ["--confirm", String(vmid)] : ["--yes"]),
    ],
  });
  command({
    name: "proxmox_snapshots", path: ["proxmox", "snapshot", "list"], title: "Proxmox snapshots",
    summary: "Snapshots of a VM or container with description, date, parent and whether they keep the memory, newest first.",
    description: "Runs proxmox snapshot list <vmid>. Read-only.",
    input: { connection: pveConnection, vmid: pveVmid }, annotations: { readOnlyHint: true },
    args: ({ connection, vmid }) => ["proxmox", "snapshot", "list", String(vmid), ...pveOptions({ connection })],
  });
  command({
    name: "proxmox_snapshot_action", path: ["proxmox", "snapshot"], title: "Proxmox snapshot action",
    summary: "Creates a snapshot, takes a VM or container back to one or removes one; dry run by default and needs confirm: true.",
    description: "Runs proxmox snapshot <action> <vmid> <name>, follows the Proxmox task and returns its UPID. rollback loses everything that changed after the snapshot and remove cannot be undone: both also need confirm_name with the snapshot name. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      vmid: pveVmid,
      action: z.enum(SNAPSHOT_ACTIONS).describe("Snapshot action."),
      name: z.string().regex(SNAPSHOT_NAME_PATTERN).describe("Snapshot name: starts with a letter; letters, digits, hyphens and underscores, 2 to 40."),
      description: z.string().optional().describe("Only for create: text kept with the snapshot."),
      vmstate: z.boolean().optional().describe("Only for create: also keep the memory of a running VM."),
      timeout: pveTimeout(120),
      dry_run: pveDryRun,
      confirm: pveConfirm,
      confirm_name: z.string().optional().describe("Only for rollback and remove: the snapshot name again, typed by the user."),
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const { action, name, description, vmstate } = input;
      if (action !== "create") {
        if (description !== undefined || vmstate === true) return json({ exitCode: 2, ok: false, error: `description and vmstate are only for create, not for ${action}.` }, true);
        const refused = pveTyped(input, String(name), action === "rollback" ? "rollback loses everything that changed after the snapshot" : "A removed snapshot cannot be recovered");
        if (refused) return refused;
      }
      return pveGuard("A snapshot action")(input);
    },
    args: ({ connection, vmid, action, name, description, vmstate, timeout, dry_run }) => [
      "proxmox", "snapshot", String(action), String(vmid), String(name), ...pveOptions({ connection, timeout }),
      // Free text may start with a hyphen, which only the --name=value form takes.
      ...(description === undefined ? [] : [`--description=${String(description)}`]),
      ...(vmstate === true ? ["--vmstate"] : []),
      ...(dry_run !== false ? ["--dry-run"] : action === "create" ? ["--yes"] : ["--confirm", String(name)]),
    ],
  });
  command({
    name: "proxmox_guest_clone", path: ["proxmox", "guest", "clone"], title: "Clone a Proxmox guest",
    summary: "Copies a VM, container or template to a new one; dry run by default and needs confirm: true.",
    description: "Runs proxmox guest clone <vmid> --name <name>, follows the Proxmox task and returns its UPID and the new guest. A linked clone shares the disks of its template and is the default for one; any other guest gets a full copy, which may take minutes. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      vmid: pveVmid,
      name: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9.-]*$/).describe("Name of the new guest: letters, digits, hyphens and dots."),
      newid: z.number().int().min(100).max(999_999_999).optional().describe("Id of the new guest; the next free one by default."),
      mode: z.enum(["full", "linked"]).optional().describe("full copies the disks; linked shares the disks of a template."),
      target: pveNode.describe("Node of the new guest; the node of the source by default."),
      storage: pveStorage.describe("Storage of the copied disks, only with a full clone."),
      timeout: pveTimeout(600),
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    guard: pveGuard("Cloning a guest"),
    args: ({ connection, vmid, name, newid, mode, target, storage, timeout, dry_run }) => [
      "proxmox", "guest", "clone", String(vmid), ...pveOptions({ connection, name, newid, target, storage, timeout }),
      ...(mode === undefined ? [] : [`--${String(mode)}`]), dry_run !== false ? "--dry-run" : "--yes",
    ],
  });
  command({
    name: "proxmox_guest_remove", path: ["proxmox", "guest", "remove"], title: "Remove a Proxmox guest",
    summary: "Deletes a stopped VM or container with its disks; dry run by default and needs confirm: true and confirm_name.",
    description: "Runs proxmox guest remove <vmid> --confirm <vmid>, follows the Proxmox task and returns its UPID. It cannot be undone and refuses a guest that is not stopped; the plan lists the disks that will be deleted. Returns the plan when dry_run is true (default); requires confirm: true and confirm_name with the vmid when dry_run is false.",
    input: {
      connection: pveConnection,
      vmid: pveVmid,
      purge: z.boolean().default(false).describe("Also clean backup jobs, replication and disks without a reference."),
      timeout: pveTimeout(120),
      dry_run: pveDryRun,
      confirm: pveConfirm,
      confirm_name: z.string().optional().describe("The vmid again, typed by the user."),
    },
    annotations: { destructiveHint: true },
    guard: (input) => pveTyped(input, String(input.vmid), "Removing a guest deletes its disks") ?? pveGuard("Removing a guest")(input),
    args: ({ connection, vmid, purge, timeout, dry_run }) => [
      "proxmox", "guest", "remove", String(vmid), ...pveOptions({ connection, timeout }), ...(purge === true ? ["--purge"] : []),
      ...(dry_run !== false ? ["--dry-run"] : ["--confirm", String(vmid)]),
    ],
  });
  command({
    name: "proxmox_backups", path: ["proxmox", "backup", "list"], title: "Proxmox backups",
    summary: "Backups of VMs and containers with volume, guest, date, size, storage, node, protection and notes, newest first; filters by vmid and storage.",
    description: "Runs proxmox backup list. Read-only.",
    input: { connection: pveConnection, vmid: pveVmid.optional().describe("Only the backups of this VM or container."), storage: pveStorage.describe("Only this storage.") },
    annotations: { readOnlyHint: true },
    args: ({ connection, vmid, storage }) => ["proxmox", "backup", "list", ...pveOptions({ connection, vmid, storage })],
  });
  command({
    name: "proxmox_backup_action", path: ["proxmox", "backup"], title: "Proxmox backup action",
    summary: "Backs up a VM or container or removes a backup; dry run by default and needs confirm: true.",
    description: "Runs proxmox backup create <vmid> or proxmox backup remove <volume>, follows the Proxmox task and returns its UPID. create copies the disks and may take many minutes; mode stop keeps the guest off meanwhile. remove cannot be undone, refuses a protected backup and also needs confirm_name with the volume. A field of the other action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      action: z.enum(["create", "remove"]).describe("Backup action."),
      vmid: pveVmid.optional().describe("Only for create, which needs it: numeric id of the VM or container."),
      volume: pveVolume.optional().describe("Only for remove, which needs it: volume of the backup, storage:path, as listed by proxmox_backups."),
      storage: pveStorage.describe("Only for create: storage of the backup; optional when the node has only one for backups."),
      mode: z.enum(BACKUP_MODES).optional().describe("Only for create: how the guest is copied (snapshot by default)."),
      compress: z.enum(BACKUP_COMPRESSIONS).optional().describe("Only for create: compression (zstd by default); not used by a Proxmox Backup Server."),
      notes: z.string().optional().describe("Only for create: text kept with the backup."),
      protected: z.boolean().optional().describe("Only for create: protect the backup against removal."),
      timeout: pveTimeout(1800).describe("Seconds to wait for the Proxmox task: 1800 by default for create and 120 for remove."),
      dry_run: pveDryRun,
      confirm: pveConfirm,
      confirm_name: z.string().optional().describe("Only for remove: the volume again, typed by the user."),
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const create = input.action === "create";
      const [own, foreign] = create ? ["vmid", ["volume", "confirm_name"]] as const : ["volume", ["vmid", "storage", "mode", "compress", "notes", "protected"]] as const;
      const wrong = foreign.filter((field) => input[field] !== undefined);
      if (wrong.length) return pveRefuse(`${input.action} does not take ${wrong.join(", ")}.`);
      if (input[own] === undefined) return pveRefuse(`${input.action} needs ${own}.`);
      return (create ? undefined : pveTyped(input, String(input.volume), "A removed backup cannot be recovered")) ?? pveGuard("A backup action")(input);
    },
    args: ({ connection, action, vmid, volume, storage, mode, compress, notes, protected: keep, timeout, dry_run }) => [
      "proxmox", "backup", String(action), String(action === "create" ? vmid : volume), ...pveOptions({ connection, storage, mode, compress, timeout }),
      ...pveTexts({ notes }),
      ...(keep === true ? ["--protected"] : []),
      ...(dry_run !== false ? ["--dry-run"] : action === "create" ? ["--yes"] : ["--confirm", String(volume)]),
    ],
  });
  command({
    name: "proxmox_backup_restore", path: ["proxmox", "backup", "restore"], title: "Restore a Proxmox backup",
    summary: "Restores a backup to a new VM or container, or over a stopped one with force; dry run by default and needs confirm: true.",
    description: "Runs proxmox backup restore <volume>, follows the Proxmox task and returns its UPID and the guest. Without vmid it goes to the next free id, and a new guest gets new MAC addresses. force replaces the stopped guest that has the vmid: its present disks are lost, so it also needs confirm_name with the vmid. It may take many minutes. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      volume: pveVolume,
      vmid: pveVmid.optional().describe("Id of the restored guest; the next free one by default. Needed with force."),
      storage: pveStorage.describe("Storage of the disks; by default the one in the backup for a VM and the one Proxmox chooses for a container, which may not take its disks."),
      force: z.boolean().default(false).describe("Replace the stopped guest that has the vmid; its present disks are lost."),
      timeout: pveTimeout(1800),
      dry_run: pveDryRun,
      confirm: pveConfirm,
      confirm_name: z.string().optional().describe("Only with force: the vmid again, typed by the user."),
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const { force, vmid, confirm_name } = input;
      if (force === true) {
        if (vmid === undefined) return pveRefuse("force replaces an existing guest: it needs vmid.");
        const refused = pveTyped(input, String(vmid), "force deletes the present disks of the guest");
        if (refused) return refused;
      } else if (confirm_name !== undefined) return pveRefuse("confirm_name is only for a restore with force.");
      return pveGuard("Restoring a backup")(input);
    },
    args: ({ connection, volume, vmid, storage, force, timeout, dry_run }) => [
      "proxmox", "backup", "restore", String(volume), ...pveOptions({ connection, vmid, storage, timeout }), ...(force === true ? ["--force"] : []),
      ...(dry_run !== false ? ["--dry-run"] : force === true ? ["--confirm", String(vmid)] : ["--yes"]),
    ],
  });
  command({
    name: "proxmox_backup_update", path: ["proxmox", "backup", "update"], title: "Change a Proxmox backup",
    summary: "Changes the notes or the protection of a backup; dry run by default and needs confirm: true.",
    description: "Runs proxmox backup update <volume> and returns the backup after the change. With protected false the backup can be deleted, also by the retention of a backup job, so it also needs confirm_name with the volume. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      volume: pveVolume,
      notes: z.string().optional().describe("New notes of the backup; an empty text erases them."),
      protected: z.boolean().optional().describe("true protects the backup against removal; false takes the protection off."),
      dry_run: pveDryRun,
      confirm: pveConfirm,
      confirm_name: z.string().optional().describe("Only with protected false: the volume again, typed by the user."),
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      if (input.notes === undefined && input.protected === undefined) return pveRefuse("Nothing to change: send notes or protected.");
      if (input.protected === false) {
        const refused = pveTyped(input, String(input.volume), "A backup without protection can be deleted");
        if (refused) return refused;
      } else if (input.confirm_name !== undefined) return pveRefuse("confirm_name is only for protected false.");
      return pveGuard("Changing a backup")(input);
    },
    args: ({ connection, volume, notes, protected: keep, dry_run }) => [
      "proxmox", "backup", "update", String(volume), ...pveOptions({ connection }), ...pveTexts({ notes }), ...pveOptions({ protected: keep }),
      ...(dry_run !== false ? ["--dry-run"] : keep === false ? ["--yes", "--confirm", String(volume)] : ["--yes"]),
    ],
  });
  command({
    name: "proxmox_backup_jobs", path: ["proxmox", "backup", "job", "list"], title: "Proxmox backup jobs",
    summary: "Backup jobs with schedule, state, storage, guests, retention and next run; with an id, one job and the guests it covers.",
    description: "Runs proxmox backup job list, or proxmox backup job show <id> with an id. Read-only.",
    input: { connection: pveConnection, id: pveJob.optional().describe("Only this job, with the VMs and containers it covers.") },
    annotations: { readOnlyHint: true },
    args: ({ connection, id }) => ["proxmox", "backup", "job", ...(id === undefined ? ["list"] : ["show", String(id)]), ...pveOptions({ connection })],
  });
  command({
    name: "proxmox_backup_uncovered", path: ["proxmox", "backup", "uncovered"], title: "Proxmox guests without a backup job",
    summary: "VMs and containers that are in no backup job.",
    description: "Runs proxmox backup uncovered. Read-only.",
    input: { connection: pveConnection }, annotations: { readOnlyHint: true },
    args: ({ connection }) => ["proxmox", "backup", "uncovered", ...pveOptions({ connection })],
  });
  /** Fields of the creation and of the update of a job; the removal takes none of them. */
  const pveJobFields = {
    schedule: z.string().optional().describe("When it runs, as a calendar event of Proxmox: mon..fri 02:00, sat 03:00, daily. Needed by create."),
    storage: pveStorage.describe("Storage of the backups. Needed by create."),
    vmid: z.array(pveVmid).min(1).optional().describe("Back up these guests. create needs one of vmid, all or pool; in update, it replaces the present choice."),
    all: z.boolean().optional().describe("Back up every VM and container, also the ones created later."),
    exclude: z.array(pveVmid).min(1).optional().describe("Guests left out of all."),
    pool: z.string().regex(/^[^\s-]\S*$/).optional().describe("Back up the guests of this pool."),
    node: pveNode.describe("Run only on this node; the guests of the others are left out. In run, only this time."),
    mode: z.enum(BACKUP_MODES).optional().describe("How the guests are copied (snapshot by default in create); stop keeps them off meanwhile."),
    compress: z.enum(BACKUP_COMPRESSIONS).optional().describe("Compression (zstd by default in create); not used by a Proxmox Backup Server."),
    ...(Object.fromEntries(KEEP_RULES.map((rule) => [`keep_${rule}`, z.number().int().min(0).max(999_999_999).optional().describe(rule === "last" ? "Keep this many of the newest backups of each guest." : `Keep the newest backup of each of this many ${{ hourly: "hours", daily: "days", weekly: "weeks", monthly: "months", yearly: "years" }[rule]}.`)]))),
    keep_all: z.boolean().optional().describe("Keep every backup; does not go with the other keep fields. Without any of them, the retention of the storage applies."),
    notes_template: z.string().optional().describe("Notes of each backup; Proxmox fills in {{guestname}}, {{node}} and {{vmid}}."),
    comment: z.string().optional().describe("Text kept with the job."),
    enabled: z.boolean().optional().describe("Whether the job runs; create makes it on by default."),
  };
  const pveClear = z.array(z.enum(Object.keys(CLEARABLE) as Array<keyof typeof CLEARABLE>)).min(1).optional();
  command({
    name: "proxmox_backup_job_action", path: ["proxmox", "backup", "job"], title: "Proxmox backup job action",
    summary: "Creates, changes, turns on or off, runs now or removes a backup job; dry run by default and needs confirm: true.",
    description: "Runs proxmox backup job <action> and returns the id of the job. A retention deletes the backups beyond it at each run, except the protected ones. update sends only what is different, and a keep field changes that rule and leaves the others. run backs up now the guests of the job with its options, one node after the other, follows the Proxmox tasks and returns one line per node; when a node fails the others still run and the answer is an error with all the lines. remove keeps the backups already made and also needs confirm_name with the id. A field the action does not use is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      action: z.enum(["create", "update", "run", "remove"]).describe("Backup job action."),
      id: pveJob.optional().describe("Only for update, run and remove, which need it: id of the job, as listed by proxmox_backup_jobs."),
      ...pveJobFields,
      clear: pveClear.describe("Only for update: take these options out; retention goes back to the one of the storage."),
      timeout: pveTimeout(14_400).describe("Only for run: seconds to wait for the Proxmox task of each node (14400 by default)."),
      dry_run: pveDryRun,
      confirm: pveConfirm,
      confirm_name: z.string().optional().describe("Only for remove: the id again, typed by the user."),
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const { action, id } = input;
      const foreign: Record<string, string[]> = {
        create: ["id", "clear", "timeout", "confirm_name"],
        update: ["timeout", "confirm_name"],
        run: [...Object.keys(pveJobFields).filter((field) => field !== "node"), "clear", "confirm_name"],
        remove: [...Object.keys(pveJobFields), "clear", "timeout"],
      };
      const wrong = foreign[String(action)]!.filter((field) => input[field] !== undefined);
      if (wrong.length) return pveRefuse(`${action} does not take ${wrong.join(", ")}.`);
      if (action !== "create" && id === undefined) return pveRefuse(`${action} needs id.`);
      return (action === "remove" ? pveTyped(input, String(id), "A removed backup job cannot be recovered") : undefined) ?? pveGuard("A backup job action")(input);
    },
    args: ({ connection, action, id, schedule, storage, vmid, all, exclude, pool, node, mode, compress, keep_all, notes_template, comment, enabled, clear, timeout, dry_run, ...rest }) => [
      "proxmox", "backup", "job", String(action), ...(id === undefined ? [] : [String(id)]),
      ...pveOptions({ connection }), ...pveTexts({ schedule }), ...pveOptions({ storage, vmid }), ...(all === true ? ["--all"] : []),
      ...pveOptions({ exclude, pool, node, mode, compress, ...Object.fromEntries(KEEP_RULES.map((rule) => [`keep-${rule}`, rest[`keep_${rule}`]])) }), ...(keep_all === true ? ["--keep-all"] : []),
      ...pveTexts({ "notes-template": notes_template, comment }),
      ...(action === "create" ? (enabled === false ? ["--disabled"] : []) : enabled === undefined ? [] : [enabled === true ? "--enable" : "--disable"]),
      ...pveOptions({ clear, timeout }),
      ...(dry_run !== false ? ["--dry-run"] : action === "remove" ? ["--confirm", String(id)] : ["--yes"]),
    ],
  });
  command({
    name: "proxmox_guest_migrate", path: ["proxmox", "guest", "migrate"], title: "Migrate a Proxmox guest",
    summary: "Moves a VM or container to another node of the cluster; dry run by default and needs confirm: true.",
    description: "Runs proxmox guest migrate <vmid> --target <node>, follows the Proxmox task and returns its UPID and the node of the guest. A running VM moves online; a running container is stopped, moved and started again. The plan lists the local disks of a VM, which move only with with_local_disks. It may take many minutes. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      vmid: pveVmid,
      target: pveNode.unwrap().describe("Node that receives the guest."),
      with_local_disks: z.boolean().default(false).describe("Copy the disks that only exist on the present node; only for VMs."),
      target_storage: pveStorage.describe("Storage of the disks on the target; the same as now by default."),
      timeout: pveTimeout(1800),
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    guard: pveGuard("Migrating a guest"),
    args: ({ connection, vmid, target, with_local_disks, target_storage, timeout, dry_run }) => [
      "proxmox", "guest", "migrate", String(vmid), ...pveOptions({ connection, target, "target-storage": target_storage, timeout }),
      ...(with_local_disks === true ? ["--with-local-disks"] : []), dry_run !== false ? "--dry-run" : "--yes",
    ],
  });
  command({
    name: "proxmox_images", path: ["proxmox", "image", "list"], title: "Proxmox images",
    summary: "ISOs and container templates of the storage with volume, kind, storage, node and size.",
    description: "Runs proxmox image list. The volume is what proxmox_guest_create takes in iso or template. Read-only.",
    input: {
      connection: pveConnection,
      kind: z.enum(IMAGE_KINDS).optional().describe("Only ISOs or only container templates."),
      storage: pveStorage.describe("Only this storage."),
      node: pveNode.describe("Only what this node can use."),
    },
    annotations: { readOnlyHint: true },
    args: ({ connection, kind, storage, node }) => ["proxmox", "image", "list", ...pveOptions({ connection, kind, storage, node })],
  });
  command({
    name: "proxmox_bridges", path: ["proxmox", "bridges"], title: "Proxmox bridges",
    summary: "Network bridges of the nodes with state, address and comment.",
    description: "Runs proxmox bridges. Read-only.",
    input: { connection: pveConnection, node: pveNode }, annotations: { readOnlyHint: true },
    args: ({ connection, node }) => ["proxmox", "bridges", ...pveOptions({ connection, node })],
  });
  const pveCores = z.number().int().min(1).max(999_999_999).optional();
  const pveMiB = (min: number) => z.number().int().min(min).max(999_999_999).optional();
  /** Fields of only one kind of guest; the other kind refuses them, also when false. */
  const pveVmFields = {
    iso: pveVolume.optional().describe("Only for vm: volume of the installation ISO, as listed by proxmox_images. Without it the VM has no installation media."),
    ostype: z.enum(OS_TYPES).optional().describe("Only for vm: guest system (l26, a present Linux, by default)."),
    bios: z.enum(VM_FIRMWARES).optional().describe("Only for vm: firmware (seabios by default); ovmf is UEFI."),
    agent: z.boolean().optional().describe("Only for vm: turn on the QEMU guest agent, which is installed inside the VM."),
    description: z.string().optional().describe("Only for vm: text kept with the VM."),
  };
  const pveCtFields = {
    template: pveVolume.optional().describe("Only for ct, which needs it: volume of the container template, as listed by proxmox_images."),
    swap: pveMiB(0).describe("Only for ct: swap in MiB (512 by default); 0 for none."),
    ip: z.string().optional().describe("Only for ct: dhcp (default) or a fixed IPv4 with its mask, such as 192.168.1.50/24."),
    gateway: z.string().optional().describe("Only for ct: IPv4 of the gateway, only with a fixed address."),
    ssh_public_key: z.string().optional().describe("Only for ct: public key of root, in the OpenSSH format. Never send a private key."),
    privileged: z.boolean().optional().describe("Only for ct: root of the container is root of the node; it is unprivileged by default."),
    nesting: z.boolean().optional().describe("Only for ct: allow containers inside it, as Docker needs."),
  };
  command({
    name: "proxmox_guest_create", path: ["proxmox"], title: "Create a Proxmox VM or container",
    summary: "Creates a VM, with an ISO to install from, or a container, from a template; dry run by default and needs confirm: true.",
    description: "Runs proxmox vm create or proxmox ct create, follows the Proxmox task and returns its UPID and the new guest. A field of the other kind is refused. There is no password: the way in to a container is the public key, or the console of the node, so never ask the user for one. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      kind: z.enum(["vm", "ct"]).describe("vm creates a VM; ct creates a container."),
      node: pveNode.unwrap().describe("Node of the new guest."),
      name: z.string().regex(GUEST_NAME_PATTERN).max(63).describe("Name of the VM, or hostname of the container: letters, digits, hyphens and dots."),
      vmid: pveVmid.optional().describe("Id of the new guest; the next free one by default."),
      cores: pveCores.describe("CPU cores (2 by default in a VM and 1 in a container)."),
      memory: pveMiB(16).describe("Memory in MiB (2048 by default in a VM and 512 in a container)."),
      storage: pveStorage.unwrap().describe("Storage of the disk, as listed by proxmox_storage: images in its content for a VM, rootdir for a container."),
      disk: z.number().int().min(1).max(999_999_999).describe("Size of the disk in GiB."),
      bridge: z.string().regex(/^[A-Za-z][\w.-]*$/).optional().describe("Network bridge of the node (vmbr0 by default), as listed by proxmox_bridges."),
      onboot: z.boolean().optional().describe("Start it when the node boots."),
      start: z.boolean().optional().describe("Start it as soon as it is created."),
      ...pveVmFields,
      ...pveCtFields,
      timeout: pveTimeout(600),
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    guard: (input) => {
      const wrong = Object.keys(input.kind === "vm" ? pveCtFields : pveVmFields).filter((field) => input[field] !== undefined);
      if (wrong.length) return pveRefuse(`${input.kind} does not take ${wrong.join(", ")}.`);
      if (input.kind === "ct" && input.template === undefined) return pveRefuse("ct needs template.");
      return pveGuard("Creating a guest")(input);
    },
    args: ({ connection, kind, node, name, vmid, cores, memory, storage, disk, bridge, onboot, start, iso, ostype, bios, agent, description, template, swap, ip, gateway, ssh_public_key, privileged, nesting, timeout, dry_run }) => [
      "proxmox", String(kind), "create", ...pveOptions({ connection, node, [kind === "vm" ? "name" : "hostname"]: name, vmid, cores, memory, storage, disk, bridge, iso, ostype, bios, template, swap }),
      ...pveTexts({ ip, gateway, "ssh-public-key": ssh_public_key, description }),
      ...Object.entries({ agent, privileged, nesting, onboot, start }).flatMap(([flag, on]) => (on === true ? [`--${flag}`] : [])),
      ...pveOptions({ timeout }), dry_run !== false ? "--dry-run" : "--yes",
    ],
  });
  /** Fields of each action of the configuration; the other action refuses them. */
  const pveSetFields = {
    cores: pveCores.describe("Only for set: CPU cores."),
    memory: pveMiB(16).describe("Only for set: memory in MiB."),
    swap: pveMiB(0).describe("Only for set, and only in a container: swap in MiB; 0 for none."),
    name: z.string().regex(GUEST_NAME_PATTERN).max(63).optional().describe("Only for set: name of the VM, or hostname of the container."),
    description: z.string().optional().describe("Only for set: text kept with the guest; an empty text erases it."),
    onboot: z.boolean().optional().describe("Only for set: whether it starts when the node boots."),
  };
  const pveResizeFields = {
    disk: z.string().regex(/^[a-z]+\d*$/).optional().describe("Only for resize, which needs it: disk, as listed by proxmox_guest: scsi0, rootfs."),
    size: z.string().optional().describe("Only for resize, which needs it: final size in whole GiB, such as 50G, or how much to add, such as +10G."),
    timeout: pveTimeout(120).describe("Only for resize: seconds to wait for the Proxmox task (120 by default)."),
  };
  command({
    name: "proxmox_guest_config", path: ["proxmox", "guest"], title: "Change a Proxmox guest",
    summary: "Changes cores, memory, swap, name, description or start on boot of a VM or container, or makes a disk larger; dry run by default and needs confirm: true.",
    description: "Runs proxmox guest set <vmid> or proxmox guest resize <vmid>. set sends only what is different; new cores and memory of a running guest may only take effect after a restart. resize only makes a disk larger, and it cannot be made smaller afterwards; in a VM, the partition and the file system inside it are made larger apart. A field of the other action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      action: z.enum(["set", "resize"]).describe("set changes the configuration; resize makes a disk larger."),
      vmid: pveVmid,
      ...pveSetFields,
      ...pveResizeFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const { action } = input;
      const wrong = Object.keys(action === "set" ? pveResizeFields : pveSetFields).filter((field) => input[field] !== undefined);
      if (wrong.length) return pveRefuse(`${action} does not take ${wrong.join(", ")}.`);
      if (action === "set" && Object.keys(pveSetFields).every((field) => input[field] === undefined)) return pveRefuse(`Nothing to change: send ${Object.keys(pveSetFields).join(", ")}.`);
      const missing = action === "resize" ? ["disk", "size"].filter((field) => input[field] === undefined) : [];
      if (missing.length) return pveRefuse(`resize needs ${missing.join(" and ")}.`);
      return pveGuard("Changing a guest")(input);
    },
    args: ({ connection, action, vmid, cores, memory, swap, name, description, onboot, disk, size, timeout, dry_run }) => [
      "proxmox", "guest", String(action), String(vmid), ...pveOptions({ connection, cores, memory, swap, name, onboot, disk }), ...pveTexts({ description, size }), ...pveOptions({ timeout }),
      dry_run !== false ? "--dry-run" : "--yes",
    ],
  });
  command({
    name: "proxmox_image_catalog", path: ["proxmox", "image", "catalog"], title: "Proxmox template catalog",
    summary: "Container templates that Proxmox offers to download, with version, section, system and the volume of the ones already there.",
    description: "Runs proxmox image catalog. The template is what proxmox_image_manage takes to download. A total of zero means that the node never loaded the catalog: it does with pveam update. Read-only.",
    input: {
      connection: pveConnection,
      node: pveNode.describe("Node to read the catalog from; the first one online by default."),
      section: z.string().optional().describe("Only this section, such as system or turnkeylinux."),
      search: z.string().optional().describe("Only the templates with this text in the name or headline."),
    },
    annotations: { readOnlyHint: true },
    args: ({ connection, node, section, search }) => ["proxmox", "image", "catalog", ...pveOptions({ connection, node }), ...pveTexts({ section, search })],
  });
  /** Refuses what the action does not take, also when false, and then what is missing. */
  const pveFields = (input: Record<string, unknown>, foreign: readonly string[], needed: readonly string[]) => {
    const wrong = foreign.filter((field) => input[field] !== undefined);
    if (wrong.length) return pveRefuse(`${String(input.action)} does not take ${wrong.join(", ")}.`);
    const missing = needed.filter((field) => input[field] === undefined);
    return missing.length ? pveRefuse(`${String(input.action)} needs ${missing.join(" and ")}.`) : undefined;
  };
  const pveDownloadFields = {
    storage: pveStorage.describe("Only for download, which needs it: storage of the image, one that takes ISOs or container templates."),
    url: z.string().optional().describe("Only for download: address of the file, http:// or https://, without a user or a password. Send url or template."),
    template: z.string().optional().describe("Only for download: container template, as listed by proxmox_image_catalog, instead of url."),
    filename: z.string().optional().describe("Only for download by url: name of the file on the storage; the last part of the address by default."),
    kind: z.enum(IMAGE_KINDS).optional().describe("Only for download by url: kind of image; it has to match the extension."),
    checksum: z.string().optional().describe("Only for download by url: checksum that the file must have; goes with checksum_algorithm."),
    checksum_algorithm: z.enum(CHECKSUM_ALGORITHMS).optional().describe("Only for download by url: algorithm of the checksum."),
    timeout: pveTimeout(1800).describe("Only for download: seconds to wait for the Proxmox task (1800 by default)."),
  };
  command({
    name: "proxmox_image_manage", path: ["proxmox", "image"], title: "Download or delete a Proxmox image",
    summary: "Has a node download an ISO or a container template, by address or from the catalog, or deletes one; dry run by default and needs confirm: true.",
    description: "Runs proxmox image download or proxmox image remove <volume>, follows the Proxmox task and returns its UPID and the volume. In download, the node takes the file straight from the address, which may take many minutes. remove cannot be undone, its plan lists the VMs that have the ISO in the CD drive, and it also needs confirm_name with the volume. A field of the other action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      action: z.enum(["download", "remove"]).describe("download brings an image; remove deletes one."),
      node: pveNode.describe("Node that downloads the file, which download needs, or node of the image to remove, needed when more than one node has the same volume."),
      ...pveDownloadFields,
      volume: pveVolume.optional().describe("Only for remove, which needs it: volume of the image, as listed by proxmox_images."),
      dry_run: pveDryRun,
      confirm: pveConfirm,
      confirm_name: z.string().optional().describe("Only for remove: the volume again, typed by the user."),
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const download = input.action === "download";
      const refused = download ? pveFields(input, ["volume", "confirm_name"], ["node", "storage"]) : pveFields(input, Object.keys(pveDownloadFields), ["volume"]);
      if (refused) return refused;
      if (download && (input.url === undefined) === (input.template === undefined)) return pveRefuse("download needs url or template, only one of them.");
      return (download ? undefined : pveTyped(input, String(input.volume), "A removed image cannot be recovered")) ?? pveGuard("Changing the images")(input);
    },
    args: ({ connection, action, node, storage, url, template, filename, kind, checksum, checksum_algorithm, timeout, volume, dry_run }) => [
      "proxmox", "image", String(action), ...(action === "remove" ? [String(volume)] : []),
      ...pveOptions({ connection, node, storage, kind, "checksum-algorithm": checksum_algorithm, timeout }), ...pveTexts({ url, template, filename, checksum }),
      ...(dry_run !== false ? ["--dry-run"] : action === "remove" ? ["--confirm", String(volume)] : ["--yes"]),
    ],
  });
  /** Fields that each action of the disks takes, besides connection and vmid; the others are refused. */
  const pveDiskTakes: Record<string, { fields: string[]; needed: string[] }> = {
    add: { fields: ["storage", "size", "bus", "ssd", "discard", "path", "no_backup", "timeout"], needed: ["storage", "size"] },
    move: { fields: ["disk", "storage", "delete_source", "format", "timeout"], needed: ["disk", "storage"] },
    remove: { fields: ["disk", "destroy", "confirm_name"], needed: ["disk"] },
  };
  const pveDiskFields = {
    storage: pveStorage.describe("Only for add and move, which need it: storage of the disk, or the one it moves to, as listed by proxmox_storage: images in its content for a VM, rootdir for a container."),
    size: z.number().int().min(1).max(999_999_999).optional().describe("Only for add, which needs it: size of the disk in GiB."),
    bus: z.enum(DISK_BUSES).optional().describe("Only for add, and only in a VM: bus of the disk (scsi by default)."),
    ssd: z.boolean().optional().describe("Only for add, and only in a VM, on scsi or sata: tell the system that it is a solid state disk."),
    discard: z.boolean().optional().describe("Only for add, and only in a VM: give the space that the system frees back to the storage."),
    path: z.string().optional().describe("Only for add, and only in a container, which needs it: where the disk is mounted, such as /data."),
    no_backup: z.boolean().optional().describe("Only for add, and only in a container: leave the disk out of the backups."),
    timeout: pveTimeout(600).describe("Only for add and move: seconds to wait for the Proxmox task (600 by default in add, 3600 in move)."),
    disk: z.string().regex(/^[a-z]+\d*$/).optional().describe("Only for move and remove, which need it: disk, as listed by proxmox_guest: scsi1, mp0; in move also rootfs, in remove also unused0."),
    delete_source: z.boolean().optional().describe("Only for move: delete the old volume after the copy; otherwise it is kept as an unused disk."),
    format: z.enum(DISK_FORMATS).optional().describe("Only for move, and only in a VM: format of the new volume; Proxmox chooses by default."),
    destroy: z.boolean().optional().describe("Only for remove: also delete the volume, which cannot be undone."),
    confirm_name: z.string().optional().describe("Only for a remove that deletes the volume, with destroy or of an unused disk: the vmid again, typed by the user."),
  };
  /** Whether the request deletes the volume of the disk. */
  const pveDestroys = ({ action, destroy, disk }: Record<string, unknown>) => action === "remove" && (destroy === true || String(disk).startsWith("unused"));
  command({
    name: "proxmox_guest_disk", path: ["proxmox", "guest", "disk"], title: "Add, move or remove a Proxmox disk",
    summary: "Adds a disk to a VM or a mount point to a container, moves one to another storage or removes one; dry run by default and needs confirm: true.",
    description: "Runs proxmox guest disk <action> <vmid>, follows the Proxmox task and returns its UPID and the disk. In a VM, the partition and the file system inside the new disk are made apart. move copies the disk to another storage of the same node and keeps the old volume as an unused disk, unless delete_source is true; a VM can be running, a container has to be stopped. remove detaches the disk and keeps its volume as an unused disk, such as unused0; with destroy, or on an unused disk, the volume is deleted, which cannot be undone, so it also needs confirm_name with the vmid. A field of another action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      action: z.enum(["add", "move", "remove"]).describe("add makes a disk; move changes its storage; remove detaches or deletes one."),
      vmid: pveVmid,
      ...pveDiskFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const { fields, needed } = pveDiskTakes[String(input.action)]!;
      const refused = pveFields(input, Object.keys(pveDiskFields).filter((field) => !fields.includes(field)), needed);
      if (refused) return refused;
      if (pveDestroys(input)) {
        const untyped = pveTyped(input, String(input.vmid), "The volume of the disk is deleted and cannot be recovered");
        if (untyped) return untyped;
      } else if (input.confirm_name !== undefined) return pveRefuse("confirm_name is only for a remove that deletes the volume.");
      return pveGuard("Changing the disks")(input);
    },
    args: (input) => {
      const { connection, action, vmid, storage, size, bus, ssd, discard, path, no_backup, timeout, disk, format, delete_source, destroy, dry_run } = input;
      return [
        "proxmox", "guest", "disk", String(action), String(vmid), ...pveOptions({ connection, storage, size, bus, timeout, disk, format }), ...pveTexts({ path }),
        ...Object.entries({ ssd, discard, "no-backup": no_backup, "delete-source": delete_source, destroy }).flatMap(([flag, on]) => (on === true ? [`--${flag}`] : [])),
        ...(dry_run !== false ? ["--dry-run"] : pveDestroys(input) ? ["--confirm", String(vmid)] : ["--yes"]),
      ];
    },
  });
  command({
    name: "proxmox_guest_media", path: ["proxmox", "guest", "media"], title: "Change the media of a Proxmox VM",
    summary: "Puts an ISO in the CD drive of a VM or ejects it; dry run by default and needs confirm: true.",
    description: "Runs proxmox guest media <vmid>, follows the Proxmox task and returns its UPID. It needs iso or eject: true, not both. Without drive it uses the first CD drive of the VM, and makes ide2 when there is none. Only for VMs. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      vmid: pveVmid,
      iso: pveVolume.optional().describe("Volume of the ISO, as listed by proxmox_images: local:iso/debian-13.iso."),
      eject: z.boolean().optional().describe("Leave the drive empty."),
      drive: z.string().regex(/^[a-z]+\d+$/).optional().describe("CD drive to change, as listed by proxmox_guest: ide2; on a VM without one, the free position of the new drive."),
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => ((input.iso !== undefined) === (input.eject === true) ? pveRefuse("Send iso or eject: true, one of them.") : pveGuard("Changing the media")(input)),
    args: ({ connection, vmid, iso, eject, drive, dry_run }) => [
      "proxmox", "guest", "media", String(vmid), ...pveOptions({ connection, iso, drive }), ...(eject === true ? ["--eject"] : []),
      dry_run !== false ? "--dry-run" : "--yes",
    ],
  });
  command({
    name: "proxmox_guest_boot", path: ["proxmox", "guest", "boot"], title: "Proxmox VM boot order",
    summary: "Boot order of a VM and the devices that can be in it; with order, changes it: dry run by default and needs confirm: true.",
    description: "Runs proxmox guest boot <vmid>. Without order it only reads, whatever dry_run says, and needs no confirmation. With order it changes the boot order: a device that is not in the list leaves it, and on a running VM the new order applies at its next start. Only for VMs. With order, returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      vmid: pveVmid,
      order: z.array(z.string().regex(/^[a-z]+\d+$/)).min(1).optional().describe("New order, from the first device to the last, such as scsi0, ide2, net0. Leave it out to read the present one."),
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => (input.order === undefined ? undefined : pveGuard("Changing the boot order")(input)),
    // The read goes as a dry run: over HTTP, a run of this command counts as a change and waits for the one running.
    args: ({ connection, vmid, order, dry_run }) => ["proxmox", "guest", "boot", String(vmid), ...pveOptions({ connection, order }), order === undefined || dry_run !== false ? "--dry-run" : "--yes"],
  });
  // Always with --link: a session, and its ticket, belong to a person in a terminal (spec 0098, DEC-003).
  command({
    name: "proxmox_console", path: ["proxmox", "guest", "console"], title: "Proxmox console", strict: true,
    summary: "Address of the console of a VM or container, or of the shell of a node, and the command that a person runs in a terminal to open it.",
    description: "Runs proxmox guest console <vmid> --link, or proxmox node console <node> --link. Send vmid or node, not both. The address is the one of the web interface of Proxmox, which asks for its login. text says whether a guest has a text console now, and reason why not. mode is the console mode of a container: tty and console ask for its login, shell does not. This tool never opens a session: a person does, in the CLI or in the TUI. Read-only.",
    input: {
      connection: pveConnection,
      vmid: pveVmid.optional().describe("Numeric id of the VM or container, for its console."),
      node: pveNode.describe("Name of the node, as listed by proxmox_nodes, for its shell."),
    },
    annotations: { readOnlyHint: true },
    guard: ({ vmid, node }) => {
      if (vmid !== undefined && node !== undefined) return pveRefuse("Send vmid or node, not both: the console of a guest or the shell of a node.");
      return vmid === undefined && node === undefined ? pveRefuse("Send vmid, for the console of a guest, or node, for the shell of a node.") : undefined;
    },
    args: ({ connection, vmid, node }) => ["proxmox", ...(node === undefined ? ["guest", "console", String(vmid)] : ["node", "console", String(node)]), ...pveOptions({ connection }), "--link"],
    note: (data) => {
      const command = (data as { console?: { command?: string | null } } | undefined)?.console?.command;
      return `A terminal session is opened by a person, in the CLI or in the TUI, never by this tool.${command ? ` Command: ${command}` : ""}`;
    },
  });
  // Both are strict: a password is refused by its name, and never reaches the command or the record of the operations.
  command({
    name: "proxmox_guest_cloudinit", path: ["proxmox", "guest", "cloudinit"], title: "Proxmox VM cloud-init", strict: true,
    summary: "Cloud-init of a VM: drive, user, SSH keys, addresses, DNS and what is not in the image yet; with dump, the generated configuration.",
    description: "Runs proxmox guest cloudinit <vmid>, or proxmox guest cloudinit dump <vmid> with dump. passwordSet only says whether a password is stored, and the generated configuration comes with it masked. Only for VMs. Read-only.",
    input: {
      connection: pveConnection,
      vmid: pveVmid,
      dump: z.enum(CLOUDINIT_DUMP_TYPES).optional().describe("Read this part of the configuration that Proxmox generates, instead of the fields."),
    },
    annotations: { readOnlyHint: true },
    args: ({ connection, vmid, dump }) => ["proxmox", "guest", "cloudinit", ...(dump === undefined ? [] : ["dump"]), String(vmid), ...pveOptions({ connection, type: dump })],
  });
  /** Fields of each action of the cloud-init; the other actions refuse them. */
  const pveCloudAddress = z.array(z.string().regex(/^net\d+=[^\r\n]*$/, "use <card>=<value>")).min(1).optional();
  const pveCloudSetFields = {
    user: z.string().optional().describe("Only for set: user that receives the keys; empty for the default of the image."),
    ssh_keys: z.array(z.string().refine((key) => !/[\r\n]/.test(key) && parseSshKey(key) !== null, "not an SSH public key: send the text of a .pub file")).min(1).optional().describe("Only for set: public keys, each one the text of a .pub file; together they replace the present ones. Never send a private key."),
    no_ssh_keys: z.boolean().optional().describe("Only for set: take all the keys out."),
    ip: pveCloudAddress.describe("Only for set: IPv4 by network card, such as net0=dhcp or net0=192.168.1.20/24,gw=192.168.1.1; net0= takes it out."),
    ip6: pveCloudAddress.describe("Only for set: IPv6 by network card, such as net0=auto, net0=dhcp or net0=2001:db8::5/64,gw=2001:db8::1; net0= takes it out."),
    nameserver: z.string().optional().describe("Only for set: DNS servers, addresses separated by commas or spaces; empty for the ones of the node."),
    searchdomain: z.string().optional().describe("Only for set: DNS search domain; empty for the one of the node."),
    upgrade: z.boolean().optional().describe("Only for set: whether the packages are upgraded at the first start."),
    clear_password: z.boolean().optional().describe("Only for set: take out the password that is stored in Proxmox."),
    no_regenerate: z.boolean().optional().describe("Only for set: leave the image as it is; the action regenerate makes it later."),
  };
  const pveCloudDriveFields = {
    storage: pveStorage.describe("Only for drive: storage of a new drive, as listed by proxmox_storage, with images in its content. Send storage or remove."),
    drive: z.string().regex(/^[a-z]+\d+$/).optional().describe("Only for drive, with storage: free position of the new drive; ide2, or the next free one, by default."),
    remove: z.boolean().optional().describe("Only for drive: remove the present drive and delete its volume; the fields stay."),
  };
  command({
    name: "proxmox_guest_cloudinit_action", path: ["proxmox", "guest", "cloudinit"], title: "Change the cloud-init of a Proxmox VM", strict: true,
    summary: "Changes the cloud-init fields of a VM, adds or removes its drive or makes the image again; dry run by default and needs confirm: true.",
    description: "Runs proxmox guest cloudinit <action> <vmid>. set sends only what is different and makes the image again, unless no_regenerate is true; the system of the VM reads it at the next start. drive needs storage or remove: true, not both. There is no password: the access is by public key, so never ask the user for one. A field of another action is refused. Only for VMs. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      vmid: pveVmid,
      action: z.enum(["set", "drive", "regenerate"]).describe("set changes the fields; drive adds or removes the drive that holds the image; regenerate makes the image again."),
      ...pveCloudSetFields,
      ...pveCloudDriveFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const { action } = input;
      const refused = pveFields(input, [...(action === "set" ? [] : Object.keys(pveCloudSetFields)), ...(action === "drive" ? [] : Object.keys(pveCloudDriveFields))], []);
      if (refused) return refused;
      if (action === "set") {
        const changes = Object.keys(pveCloudSetFields).filter((field) => field !== "no_regenerate");
        // A flag that is false asks for nothing; upgrade is a value.
        if (changes.every((field) => input[field] === undefined || (field !== "upgrade" && input[field] === false))) return pveRefuse(`Nothing to change: send ${changes.join(", ")}.`);
        if (input.ssh_keys !== undefined && input.no_ssh_keys === true) return pveRefuse("Send ssh_keys or no_ssh_keys: true, not both.");
      }
      if (action === "drive") {
        if ((input.storage !== undefined) === (input.remove === true)) return pveRefuse("drive needs storage or remove: true, one of them.");
        if (input.drive !== undefined && input.storage === undefined) return pveRefuse("drive only goes with storage: the removal finds the present drive.");
      }
      return pveGuard("Changing the cloud-init")(input);
    },
    // The lists go in one option, one value per line, so that the record of the operations keeps all of them.
    args: ({ connection, vmid, action, user, ssh_keys, no_ssh_keys, ip, ip6, nameserver, searchdomain, upgrade, clear_password, no_regenerate, storage, drive, remove, dry_run }) => [
      "proxmox", "guest", "cloudinit", String(action), String(vmid), ...pveOptions({ connection, storage, drive }),
      ...pveTexts({ user, "ssh-key": (ssh_keys as string[] | undefined)?.join("\n"), ip: (ip as string[] | undefined)?.join("\n"), ip6: (ip6 as string[] | undefined)?.join("\n"), nameserver, searchdomain }),
      ...pveOptions({ upgrade: upgrade === undefined ? undefined : upgrade ? "on" : "off" }),
      ...Object.entries({ "no-ssh-keys": no_ssh_keys, "clear-password": clear_password, "no-regenerate": no_regenerate, remove }).flatMap(([flag, on]) => (on === true ? [`--${flag}`] : [])),
      dry_run !== false ? "--dry-run" : "--yes",
    ],
  });
  /** Fields that add and set take; remove refuses them. */
  const pveNicFields = {
    bridge: z.string().regex(/^[A-Za-z][\w.-]*$/).optional().describe("Network bridge of the node, as listed by proxmox_bridges; add needs it."),
    vlan: z.union([z.number().int().min(1).max(4094), z.literal("none")]).optional().describe("VLAN tag, 1 to 4094; in set, none takes it out."),
    firewall: z.boolean().optional().describe("Whether the card uses the firewall of Proxmox."),
    model: z.enum(NIC_MODELS).optional().describe("Only in a VM: model of the card (virtio on a new one)."),
    ip: z.string().optional().describe("Only in a container: dhcp (as on a new card) or a fixed IPv4 with its mask, such as 192.168.1.50/24."),
    gateway: z.string().optional().describe("Only in a container: IPv4 of the gateway, only with a fixed address."),
  };
  command({
    name: "proxmox_guest_nic", path: ["proxmox", "guest", "nic"], title: "Change the Proxmox network cards",
    summary: "Adds, changes or removes a network card of a VM or container; dry run by default and needs confirm: true.",
    description: "Runs proxmox guest nic <action> <vmid> and returns the card. set sends only what is different and keeps the MAC address; in a container, ip dhcp also takes the gateway out. Changing or removing the card of a running guest may cut the access to it. A field the action does not use is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      action: z.enum(["add", "set", "remove"]).describe("add makes a card; set changes one; remove takes one out."),
      vmid: pveVmid,
      nic: z.string().regex(/^net\d+$/).optional().describe("Only for set and remove, which need it: network card, as listed by proxmox_guest: net0."),
      ...pveNicFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const { action } = input;
      const refused = action === "add" ? pveFields(input, ["nic"], ["bridge"]) : pveFields(input, action === "remove" ? Object.keys(pveNicFields) : [], ["nic"]);
      if (refused) return refused;
      if (action === "add" && input.vlan === "none") return pveRefuse("add takes a vlan from 1 to 4094; leave it out for none.");
      if (action === "set" && Object.keys(pveNicFields).every((field) => input[field] === undefined)) return pveRefuse(`Nothing to change: send ${Object.keys(pveNicFields).join(", ")}.`);
      return pveGuard("Changing the network cards")(input);
    },
    args: ({ connection, action, vmid, nic, bridge, vlan, firewall, model, ip, gateway, dry_run }) => [
      "proxmox", "guest", "nic", String(action), String(vmid), ...pveOptions({ connection, nic, bridge, vlan, firewall, model }), ...pveTexts({ ip, gateway }),
      dry_run !== false ? "--dry-run" : "--yes",
    ],
  });

  // The network of a node. Both are strict: a mistyped field of a change that may take the node off the network is refused, not left out.
  const pveIface = z.string().regex(/^[A-Za-z0-9][\w.:@-]*$/, "use the name of one interface, such as vmbr0");
  command({
    name: "proxmox_network", path: ["proxmox", "network"], title: "Network of the Proxmox nodes", strict: true,
    summary: "Network interfaces of the nodes, the changes not applied yet and the management interface; with iface, one of them and what uses it.",
    description: "Runs proxmox network list, or proxmox network show <iface> with iface. The interfaces already come with the pending changes in, and pending of each node has the difference to the network in use; with pendingKnown false, this connection cannot tell what is pending. management lists the interfaces the node is reached by. Read-only.",
    input: {
      connection: pveConnection,
      node: pveNode.describe("Only this node, as listed by proxmox_nodes; with iface, optional when the connection has only one."),
      type: z.enum(NETWORK_TYPES).optional().describe("Only interfaces of this type, without iface; other is what is only read, such as Open vSwitch."),
      iface: pveIface.optional().describe("Read this interface, with the guests, bridges and VLANs that use it."),
    },
    annotations: { readOnlyHint: true },
    guard: ({ type, iface }) => (type !== undefined && iface !== undefined ? pveRefuse("type only filters the list: leave it out with iface.") : undefined),
    args: ({ connection, node, type, iface }) => ["proxmox", "network", ...(iface === undefined ? ["list"] : ["show", String(iface)]), ...pveOptions({ connection, node, type })],
  });
  const pveLine = z.string().regex(/^[^\r\n]*$/, "use one line").optional();
  /** Values that create and set take; the other actions refuse them. */
  const pveNetworkValues = {
    ports: z.array(pveIface).optional().describe("Only in a bridge: its ports; in set they replace the present ones, and an empty list takes all out."),
    members: z.array(pveIface).min(1).optional().describe("Only in a bond: its members, two or more; in set they replace the present ones."),
    vlan_aware: z.boolean().optional().describe("Only in a bridge: whether it carries the VLANs of the guests (false on a new one)."),
    bond_mode: z.enum(BOND_MODES).optional().describe("Only in a bond: its mode (balance-rr on a new one)."),
    bond_primary: z.union([pveIface, z.literal("")]).optional().describe("Only in an active-backup bond: member it prefers; empty takes it out."),
    vlan_device: pveIface.optional().describe("Only in a VLAN with its own name, such as vlan30: interface it goes on. A name such as vmbr0.30 already tells it."),
    vlan_id: z.number().int().min(1).max(4094).optional().describe("Only in a VLAN with its own name: its number."),
    address: pveLine.describe("IPv4 with its mask, such as 10.0.1.1/24; empty takes it out."),
    gateway: pveLine.describe("IPv4 gateway; a node has only one. Empty takes it out."),
    address6: pveLine.describe("IPv6 with its size, such as fd00::1/64; empty takes it out."),
    gateway6: pveLine.describe("IPv6 gateway; a node has only one. Empty takes it out."),
    mtu: z.union([z.number().int().min(1280).max(65_520), z.literal("")]).optional().describe("MTU, 1280 to 65520; empty takes it out."),
    autostart: z.boolean().optional().describe("Whether it starts with the node (true on a new one)."),
    comment: pveLine.describe("Comment; empty takes it out."),
  };
  /** Fields of each action besides connection and node, and the ones it needs; the others are refused. */
  const pveNetworkTakes: Record<string, { fields: string[]; needed: string[] }> = {
    create: { fields: ["type", "name", ...Object.keys(pveNetworkValues)], needed: ["type", "name"] },
    set: { fields: ["iface", "allow_management", ...Object.keys(pveNetworkValues)], needed: ["iface"] },
    remove: { fields: ["iface"], needed: ["iface"] },
    apply: { fields: ["allow_management", "expect"], needed: [] },
    revert: { fields: ["expect"], needed: [] },
  };
  const pveNetworkFields = {
    type: z.enum(EDITABLE_NETWORK_TYPES).optional().describe("Only for create, which needs it: type of the new interface."),
    name: pveIface.optional().describe("Only for create, which needs it: vmbr1 for a bridge, bond0 for a bond, vmbr0.30 or vlan30 for a VLAN."),
    iface: pveIface.optional().describe("Only for set and remove, which need it: interface, as listed by proxmox_network."),
    ...pveNetworkValues,
    allow_management: z.boolean().optional().describe("Only for set and apply: allow a change of the interface the node is reached by, which may take it off the network. Send it only when the user saw that warning in the plan and accepted it."),
    expect: z.string().regex(/^[0-9a-f]{64}$/, "use the pendingDigest of the plan").optional().describe("Only for apply and revert, which need it when dry_run is false: pendingDigest of the plan the user reviewed. If the pending changes are others by then, nothing is sent."),
  };
  command({
    name: "proxmox_network_action", path: ["proxmox", "network"], title: "Change the network of a Proxmox node", strict: true,
    summary: "Creates, changes or removes a bridge, a VLAN or a bond of a node, and applies or discards the pending changes; dry run by default and needs confirm: true.",
    description: "Runs proxmox network <action>. create, set and remove only save the change, which stays pending: nothing is in use until a separate call with the action apply, which reloads the network of the node with everything that is pending on it, also what was changed elsewhere. revert discards what is pending. Both need expect with the pendingDigest of their plan when dry_run is false, so that only what the user saw is applied or discarded. A mistake may take the node off the network: show the plan to the user before each step. The management interface is never removed; changing it, or applying what touches it, needs allow_management: true. A physical interface only takes comment, mtu and autostart. A field of another action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      node: pveNode.describe("Node to change, as listed by proxmox_nodes; optional when the connection has only one."),
      action: z.enum(["create", "set", "remove", "apply", "revert"]).describe("create, set and remove save a change of one interface; apply puts what is pending in use; revert discards it."),
      ...pveNetworkFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const { fields, needed } = pveNetworkTakes[String(input.action)]!;
      const refused = pveFields(input, Object.keys(pveNetworkFields).filter((field) => !fields.includes(field)), needed);
      if (refused) return refused;
      if (input.action === "set" && Object.keys(pveNetworkValues).every((field) => input[field] === undefined)) return pveRefuse(`Nothing to change: send ${Object.keys(pveNetworkValues).join(", ")}.`);
      const unconfirmed = pveGuard("Changing the network")(input);
      if (unconfirmed) return unconfirmed;
      if (input.dry_run === false && (input.action === "apply" || input.action === "revert") && input.expect === undefined) {
        return pveRefuse(`${input.action} needs expect: run the plan first, with dry_run true, show it to the user and send its pendingDigest.`);
      }
      return undefined;
    },
    args: ({ connection, node, action, type, name, iface, ports, members, vlan_aware, bond_mode, bond_primary, vlan_device, vlan_id, address, gateway, address6, gateway6, mtu, autostart, comment, allow_management, expect, dry_run }) => [
      "proxmox", "network", String(action), ...(iface === undefined ? [] : [String(iface)]), ...pveOptions({ connection, node, type, name, "bond-mode": bond_mode, "vlan-device": vlan_device, "vlan-id": vlan_id, expect }),
      ...pveTexts({ ports, members, "bond-primary": bond_primary, address, gateway, address6, gateway6, mtu, comment }),
      // A new interface has no option for what it already is by default.
      ...Object.entries({ "vlan-aware": vlan_aware, "no-vlan-aware": action === "set" && vlan_aware === false, autostart: action === "set" && autostart, "no-autostart": autostart === false, "allow-management": allow_management }).flatMap(([flag, on]) => (on === true ? [`--${flag}`] : [])),
      dry_run !== false ? "--dry-run" : "--yes",
    ],
  });

  // The defined storages. The password of one never passes through an agent: no field takes it, and the types that need it are created by a person.
  const pveStoragePassword = "The password of a storage never goes through this tool, because an agent would see it: a person gives it in the CLI, in the TUI or in the web interface of SetupVibe.";
  command({
    name: "proxmox_storage_config", path: ["proxmox", "storage"], title: "Defined Proxmox storages", strict: pveStoragePassword,
    summary: "Storages defined in Proxmox with type, content, nodes, state and use; with storage, one of them and what uses it. Never a password.",
    description: "Runs proxmox storage list, or proxmox storage show <storage> with storage. It reads the definitions, while proxmox_storage only reads the use on each node. hasPassword and hasEncryptionKey only say whether there is one. editable false is a type that is only read. Read-only.",
    input: {
      connection: pveConnection,
      storage: pveStorage.describe("Read this storage, with the machines and the backup jobs that use it."),
      type: z.enum(STORAGE_TYPES).optional().describe("Only storages of this type, without storage; other is what is only read, such as Ceph."),
      content: z.enum(STORAGE_CONTENTS).optional().describe("Only storages that take this content, without storage."),
      node: pveNode.describe("Only the storages of this node, as listed by proxmox_nodes, without storage."),
    },
    annotations: { readOnlyHint: true },
    guard: ({ storage, type, content, node }) => {
      const filters = Object.entries({ type, content, node }).filter(([, value]) => value !== undefined).map(([name]) => name);
      return storage !== undefined && filters.length ? pveRefuse(`${filters.join(", ")} only filters the list: leave it out with storage.`) : undefined;
    },
    args: ({ connection, storage, type, content, node }) => ["proxmox", "storage", ...(storage === undefined ? ["list"] : ["show", String(storage)]), ...pveOptions({ connection, type, content, node })],
  });
  /** Fields that only create takes: Proxmox does not change them afterwards. */
  const pveStorageFixed = {
    type: z.enum(EDITABLE_STORAGE_TYPES).optional().describe("Only for create, which needs it. A dir needs path; an nfs, server and export; a cifs, server and share; an lvm, vgname; an lvmthin, vgname and thinpool; a zfspool, pool. A pbs, and a cifs with username, need a password and are refused here."),
    path: pveLine.describe("Only for create, in a dir: absolute path of the folder."),
    server: pveLine.describe("Only for create, in an nfs or cifs: address or name of the server."),
    export: pveLine.describe("Only for create, in an nfs: path that the server exports."),
    share: pveLine.describe("Only for create, in a cifs: share of the server."),
    datastore: pveLine.describe("Only for create, in a pbs, which this tool does not create."),
    vgname: pveLine.describe("Only for create, in an lvm or lvmthin: volume group, which must already exist."),
    thinpool: pveLine.describe("Only for create, in an lvmthin: thin pool, which must already exist."),
    pool: pveLine.describe("Only for create, in a zfspool: pool or dataset, which must already exist."),
  };
  /** Fields that create and set take; remove refuses them. */
  const pveStorageValues = {
    content: z.array(z.enum(STORAGE_CONTENTS)).min(1).optional().describe("What it takes; in set it replaces the present one. Each type has its default in create."),
    nodes: z.array(pveNode.unwrap()).optional().describe("Only these nodes, as listed by proxmox_nodes; an empty list is every node."),
    enabled: z.boolean().optional().describe("Whether it is on (true on a new one)."),
    mount_options: pveLine.describe("Mount options of an nfs or cifs, separated by commas, never with a password; empty takes them out."),
    username: pveLine.describe("Only for set here: user of a pbs, user@realm, or of a cifs that already has one; the saved password stays."),
    domain: pveLine.describe("Domain of the user of a cifs; empty takes it out."),
    smb_version: z.enum(SMB_VERSIONS).optional().describe("Version of the SMB protocol of a cifs."),
    namespace: pveLine.describe("Namespace of the datastore of a pbs, such as lab/web; empty takes it out."),
    fingerprint: pveLine.describe("SHA-256 fingerprint of the certificate of a pbs; empty takes it out."),
    prune_backups: pveLine.describe("Backups to keep, such as keep-last=3,keep-daily=7, or keep-all=1; empty takes it out."),
  };
  const pveStorageForce = { force: z.boolean().optional().describe("Only for set: turn it off, or take it from a node, also when machines that are on have disks in it. Send it only when the user saw that warning in the plan and accepted it.") };
  const pveStorageForeign: Record<string, string[]> = {
    create: Object.keys(pveStorageForce),
    set: Object.keys(pveStorageFixed),
    remove: Object.keys({ ...pveStorageFixed, ...pveStorageValues, ...pveStorageForce }),
  };
  command({
    name: "proxmox_storage_action", path: ["proxmox", "storage"], title: "Change the Proxmox storages", strict: pveStoragePassword,
    summary: "Creates, changes or removes the definition of a storage over what already exists; dry run by default and needs confirm: true. Takes no password.",
    description: "Runs proxmox storage <action> <storage>. Only the definition changes: nothing is formatted, and remove leaves the data where it is. local and a storage with disks of machines are never removed; turning one off, or taking it from a node, while machines that are on have disks in it needs force: true. Never ask the user for the password of a storage: a pbs, and a cifs with a user, are created by a person in the CLI, in the TUI or in the web interface, where the password is also changed. A field of another action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      action: z.enum(["create", "set", "remove"]).describe("create defines a storage; set changes it, or turns it on or off; remove takes only the definition out."),
      storage: pveStorage.unwrap().describe("Name of the storage: a new one for create, or as listed by proxmox_storage_config."),
      ...pveStorageFixed,
      ...pveStorageValues,
      ...pveStorageForce,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const refused = pveFields(input, pveStorageForeign[String(input.action)]!, input.action === "create" ? ["type"] : []);
      if (refused) return refused;
      if (input.action === "create" && (input.type === "pbs" || (input.type === "cifs" && input.username))) return pveRefuse(`A ${String(input.type)} storage${input.type === "cifs" ? " with a user" : ""} needs a password. ${pveStoragePassword}`);
      // Before the command: over HTTP, its options are recorded.
      if (typeof input.mount_options === "string" && carriesSecret(input.mount_options)) return pveRefuse(`mount_options does not take a password. ${pveStoragePassword}`);
      if (input.action === "set" && Object.keys(pveStorageValues).every((field) => input[field] === undefined)) return pveRefuse(`Nothing to change: send ${Object.keys(pveStorageValues).join(", ")}.`);
      return pveGuard("Changing a storage")(input);
    },
    args: ({ connection, action, storage, type, content, nodes, enabled, force, path, server, export: exported, mount_options, share, username, domain, smb_version, datastore, namespace, fingerprint, vgname, thinpool, pool, prune_backups, dry_run }) => [
      "proxmox", "storage", String(action), String(storage), ...pveOptions({ connection }),
      ...pveTexts({
        type, content, nodes, path, server, export: exported, "mount-options": mount_options, share, username, domain, "smb-version": smb_version, datastore, namespace, fingerprint, vgname, thinpool, pool, "prune-backups": prune_backups,
      }),
      // A new storage is on: it has no option to say so.
      ...Object.entries({ enable: action === "set" && enabled === true, disable: enabled === false, force }).flatMap(([flag, on]) => (on === true ? [`--${flag}`] : [])),
      dry_run !== false ? "--dry-run" : "--yes",
    ],
  });

  // The access control. No secret passes through an agent: no field takes a password, a token is created by a person, and so is what may take the access of SetupVibe away.
  const PVE_ACCESS_PERSON = "A person does it in the CLI, in the TUI or in the web interface of SetupVibe.";
  const pveAccessClosed = `No password or secret goes through this tool, because an agent would see it, nor the permission to lose the access of SetupVibe to the server. ${PVE_ACCESS_PERSON}`;
  const PVE_ACCESS_RESOURCES = ["users", "groups", "roles", "tokens", "acl", "permissions", "realms"] as const;
  const pveAccessReads: Record<string, { one: string; fields: string[] }> = {
    users: { one: "user", fields: ["id"] }, groups: { one: "group", fields: [] }, roles: { one: "role", fields: ["id"] }, tokens: { one: "token", fields: [] }, acl: { one: "acl", fields: ["path", "subject"] }, permissions: { one: "permissions", fields: ["path", "subject"] }, realms: { one: "realm", fields: [] },
  };
  command({
    name: "proxmox_access", path: ["proxmox", "access"], title: "Proxmox access control", strict: pveAccessClosed,
    summary: "Users, groups, roles, API tokens, permissions and realms of Proxmox, or what is in effect for someone on a path. Never a secret.",
    description: "Runs proxmox access user, group, role, token or acl list, proxmox access user show or role show with id, or proxmox access permissions; realms has no command and is read directly. acl has the permissions as they were given, and permissions what is in effect, as Proxmox adds up groups, roles and paths; without subject, of the access of the connection. self marks what is of the access of this connection. complete false says that Proxmox may have left out what the token of the connection cannot see. Read-only.",
    input: {
      connection: pveConnection,
      resource: z.enum(PVE_ACCESS_RESOURCES).describe("What to read."),
      id: z.string().regex(/^[^\s-]\S*$/).optional().describe("Only with users and roles: read this user, user@realm, or this role, with its permissions."),
      path: z.string().regex(/^\/\S*$/, "start it with /").optional().describe("Only with acl and permissions: only this path, such as /vms/100."),
      subject: z.string().regex(/^[^\s-]\S*$/).optional().describe("Only with acl and permissions: user@realm, user@realm!token or, in acl, @group."),
    },
    annotations: { readOnlyHint: true },
    guard: (input) => {
      const wrong = ["id", "path", "subject"].filter((field) => input[field] !== undefined && !pveAccessReads[String(input.resource)]!.fields.includes(field));
      return wrong.length ? pveRefuse(`${String(input.resource)} does not take ${wrong.join(", ")}.`) : undefined;
    },
    local: ({ resource, connection }) => (resource === "realms" ? (async () => {
      const from = resolveConnection(connection as string | undefined, mcpProxmoxDeps);
      return { connection: from.name, realms: await listRealms(openTransport(from, mcpProxmoxDeps)) };
    })() : undefined),
    args: ({ connection, resource, id, path, subject }) => {
      const { one } = pveAccessReads[String(resource)]!;
      return ["proxmox", "access", one, ...(resource === "permissions" ? [] : id === undefined ? ["list"] : ["show", String(id)]), ...pveOptions({ connection }), ...pveTexts({ path, subject })];
    },
  });
  const pveAccessName = z.string().regex(/^[\w.][\w.-]*$/, "use letters, digits, dots, hyphens and underscores");
  const pvePrivileges = z.array(z.string().regex(/^[A-Za-z][\w.]*$/, "use the name of a privilege, such as VM.Audit")).min(1).optional();
  const pveAccessFields = {
    user: z.string().regex(/^[^\s:/,;!-][^\s:/,;!]*@[A-Za-z][\w.-]+$/, "use user@realm").optional().describe("User, user@realm, such as ana@pve: the one of user and of token, or who has the permission in acl."),
    group: pveAccessName.optional().describe("Group: the one of group, or who has the permission in acl."),
    role: pveAccessName.optional().describe("Role: the one of role, or the one that acl gives or takes."),
    token: z.string().regex(/^(?:[^\s:/,;!-][^\s:/,;!]*@[A-Za-z][\w.-]+!)?[A-Za-z][\w.-]+$/, "use the identifier, never the secret").optional().describe("Token: in token, only its name, the part after the !; in acl, who has the permission, user@realm!token. Never its secret."),
    path: z.string().regex(/^\/\S*$/, "start it with /").optional().describe("Only for acl: path of the permission, such as /, /vms/100 or /storage/local."),
    email: pveLine.describe("Only for user: e-mail address; empty takes it out."),
    firstname: pveLine.describe("Only for user: first name; empty takes it out."),
    lastname: pveLine.describe("Only for user: last name; empty takes it out."),
    comment: pveLine.describe("For user, group and token: comment, never with a password; empty takes it out."),
    groups: z.array(pveAccessName).optional().describe("Only for user: its groups; in set they replace the present ones, and an empty list takes it out of all."),
    expire: z.string().regex(/^(?:\d{4}-\d{2}-\d{2}|never)$/, "use YYYY-MM-DD or never").optional().describe("For user and token: date it stops working, YYYY-MM-DD in UTC, or never."),
    enabled: z.boolean().optional().describe("Only for user: whether it is on (true on a new one)."),
    privs: pvePrivileges.describe("Only for role: its privileges, as listed by proxmox_access with roles; in set they replace all the present ones."),
    add_privs: pvePrivileges.describe("Only for set of role: privileges to add."),
    remove_privs: pvePrivileges.describe("Only for set of role: privileges to take out."),
    privsep: z.boolean().optional().describe("Only for token: true gives it only what is given to it; false, every privilege of its user."),
    propagate: z.boolean().optional().describe("Only for grant: whether it also goes to what is below the path (true by default)."),
  };
  const pvePerson = ["email", "firstname", "lastname", "comment", "groups", "expire", "enabled"];
  const pveWho = ["user", "group", "token"];
  /** What each action needs and what else it takes, by resource; the other fields and the other actions are refused. */
  const pveAccessTakes: Record<string, Record<string, { needed: string[]; values: string[] }>> = {
    user: { create: { needed: ["user"], values: pvePerson }, set: { needed: ["user"], values: pvePerson }, remove: { needed: ["user"], values: [] } },
    group: { create: { needed: ["group"], values: ["comment"] }, set: { needed: ["group"], values: ["comment"] }, remove: { needed: ["group"], values: [] } },
    role: { create: { needed: ["role", "privs"], values: [] }, set: { needed: ["role"], values: ["privs", "add_privs", "remove_privs"] }, remove: { needed: ["role"], values: [] } },
    token: { set: { needed: ["user", "token"], values: ["comment", "expire", "privsep"] }, remove: { needed: ["user", "token"], values: [] } },
    acl: { grant: { needed: ["path", "role"], values: [...pveWho, "propagate"] }, revoke: { needed: ["path", "role"], values: pveWho } },
  };
  const PVE_LOSES_ACCESS = `This change may take the access of SetupVibe to the server away, so this tool never runs it. ${PVE_ACCESS_PERSON}`;
  command({
    name: "proxmox_access_action", path: ["proxmox", "access"], title: "Change the Proxmox access control", strict: pveAccessClosed,
    summary: "Creates, changes or removes users, groups, roles and tokens, and gives or takes permissions; dry run by default and needs confirm: true. Takes no secret.",
    description: "Runs proxmox access <resource> <action>. user, group and role take create, set and remove; token, set and remove; acl, grant and revoke, with path, role and one of user, group or token. Never ask the user for a password or for the secret of a token: creating a token, and a user with a password, is done by a person in the CLI, in the TUI or in the web interface. A user is created here without a password. root@pam and the user and the token of the connection are never removed nor turned off, a role that comes with Proxmox or that is in use is not removed, and what may take the access of the connection away (needsAllowSelf in the plan) is never run here. A field of another action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      resource: z.enum(["user", "group", "role", "token", "acl"]).describe("What to change; acl is the permissions."),
      action: z.enum(["create", "set", "remove", "grant", "revoke"]).describe("create, set and remove are of user, group, role and, without create, token; grant and revoke are of acl."),
      ...pveAccessFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const [resource, action] = [String(input.resource), String(input.action)];
      if (resource === "token" && action === "create") return pveRefuse(`A new token has a secret, which an agent would see. ${PVE_ACCESS_PERSON}`);
      const takes = pveAccessTakes[resource]![action];
      if (!takes) return pveRefuse(`${resource} takes ${Object.keys(pveAccessTakes[resource]!).join(", ")}, not ${action}.`);
      const wrong = Object.keys(pveAccessFields).filter((field) => input[field] !== undefined && ![...takes.needed, ...takes.values].includes(field));
      if (wrong.length) return pveRefuse(`${resource} ${action} does not take ${wrong.join(", ")}.`);
      const missing = takes.needed.filter((field) => input[field] === undefined);
      if (missing.length) return pveRefuse(`${resource} ${action} needs ${missing.join(" and ")}.`);
      const who = pveWho.filter((field) => input[field] !== undefined);
      if (resource === "acl" && who.length !== 1) return pveRefuse(`${action} needs ${who.length ? "only one of " : ""}user, group or token: who has the permission.`);
      if (resource === "acl" ? who[0] === "token" && !String(input.token).includes("!") : String(input.token ?? "").includes("!")) return pveRefuse(`token is ${resource === "acl" ? "user@realm!token in acl" : "only the name, the part after the !, with the user in user"}.`);
      // Before the command: over HTTP, its options are recorded.
      const secret = ["email", "firstname", "lastname", "comment"].filter((field) => typeof input[field] === "string" && carriesAccessSecret(input[field]));
      if (secret.length) return pveRefuse(`${secret.join(", ")} has a password or the secret of a token. ${pveAccessClosed}`);
      if (action === "set" && takes.values.every((field) => input[field] === undefined)) return pveRefuse(`Nothing to change: send ${takes.values.join(", ")}.`);
      return pveGuard("Changing the access")(input);
    },
    args: (input) => {
      const { connection, resource, action, user, group, role, token, path, email, firstname, lastname, comment, groups, expire, enabled, privs, add_privs, remove_privs, privsep, propagate, dry_run } = input;
      const acl = resource === "acl";
      return [
        "proxmox", "access", String(resource), String(action), ...(acl ? [] : pveAccessTakes[String(resource)]![String(action)]!.needed.filter((field) => field !== "privs").map((field) => String(input[field]))),
        ...pveOptions({ connection }), ...pveTexts({ ...(acl ? { path, role, user, group, token } : {}), email, firstname, lastname, comment, groups, expire, privs, "add-privs": add_privs, "remove-privs": remove_privs }),
        // A new user is on: it has no option to say so.
        ...Object.entries({ enable: action === "set" && enabled === true, disable: enabled === false, privsep: privsep === true, "no-privsep": privsep === false, "no-propagate": propagate === false }).flatMap(([flag, on]) => (on ? [`--${flag}`] : [])),
        dry_run !== false ? "--dry-run" : "--yes",
      ];
    },
    note: (data) => ((data as { plan?: { needsAllowSelf?: boolean } } | undefined)?.plan?.needsAllowSelf ? PVE_LOSES_ACCESS : undefined),
    failureNote: (failure) => ((failure as { details?: { option?: unknown } } | undefined)?.details?.option === "--allow-self" ? PVE_LOSES_ACCESS : undefined),
  });

  // The firewall. What may close port 8006 is never run here: an agent that locks SetupVibe out cannot open the way back.
  const PVE_LOCKOUT = `This change may close the way of SetupVibe and of the web interface of Proxmox to the server, so this tool never runs it. ${PVE_ACCESS_PERSON}`;
  const pveFirewallClosed = `Send only the fields of the schema. There is no field to go on when SetupVibe may lose its way to the server. ${PVE_ACCESS_PERSON}`;
  const pveFirewallName = z.string().regex(/^[A-Za-z][\w-]*$/, "start with a letter and use letters, digits, hyphens and underscores").optional();
  const pveLevelFields = {
    node: pveNode.describe("The firewall of this node, instead of the one of the datacenter."),
    guest: pveVmid.optional().describe("The firewall of the VM or container with this vmid, instead of the one of the datacenter."),
  };
  /** Refuses more than one level. */
  const pveOneLevel = (input: Record<string, unknown>, levels: readonly string[]) => {
    const sent = levels.filter((field) => input[field] !== undefined);
    return sent.length > 1 ? pveRefuse(`Send only one of ${sent.slice(0, -1).join(", ")} and ${sent.at(-1)}.`) : undefined;
  };
  /** The command of each read, with the detail that `name` asks for, and the fields it takes. */
  const pveFirewallReads: Record<string, { list: string[]; show?: string[]; fields: string[] }> = {
    summary: { list: ["show"], fields: ["node", "guest"] }, rules: { list: ["rule", "list"], fields: ["node", "guest", "group"] }, groups: { list: ["group", "list"], show: ["group", "show"], fields: ["name"] },
    aliases: { list: ["alias", "list"], fields: ["guest"] }, ipsets: { list: ["ipset", "list"], show: ["ipset", "show"], fields: ["guest", "name"] }, macros: { list: ["macros"], fields: [] }, log: { list: ["log"], fields: ["node", "guest", "lines"] },
  };
  command({
    name: "proxmox_firewall", path: ["proxmox", "firewall"], title: "Proxmox firewall", strict: true,
    summary: "Firewall of Proxmox, of the datacenter, of a node or of a VM or container: state and policies, rules, security groups, aliases, IP sets, macros or log.",
    description: "Runs proxmox firewall show (summary), rule, group, alias or ipset list, group show or ipset show with name, macros or log. Without node, guest or group it is the firewall of the datacenter; a node has no aliases nor IP sets. summary tells whether a rule surely lets SetupVibe reach port 8006 (management), and effective false says that the rules are not in effect, as when the firewall of the datacenter is off. In rules, pos identifies the rule, the first one that matches decides, and digest is what proxmox_firewall_action takes in expect. Read-only.",
    input: {
      connection: pveConnection,
      resource: z.enum(["summary", "rules", "groups", "aliases", "ipsets", "macros", "log"]).describe("What to read; macros are the services that a rule can name."),
      name: pveFirewallName.describe("Only with groups and ipsets: read this security group, with its rules, or this IP set, with its entries."),
      node: pveLevelFields.node.describe("Only with summary, rules and log: the firewall of this node."),
      guest: pveLevelFields.guest.describe("Only with summary, rules, aliases, ipsets and log: the firewall of the VM or container with this vmid."),
      group: pveFirewallName.describe("Only with rules: the rules of this security group."),
      lines: z.number().int().min(1).max(999_999).optional().describe("Only with log: how many of the last lines (50 by default)."),
    },
    annotations: { readOnlyHint: true },
    guard: (input) => {
      const { fields } = pveFirewallReads[String(input.resource)]!;
      const wrong = ["name", "node", "guest", "group", "lines"].filter((field) => input[field] !== undefined && !fields.includes(field));
      if (wrong.length) return pveRefuse(`${String(input.resource)} does not take ${wrong.join(", ")}.`);
      if (input.resource === "log" && input.node === undefined && input.guest === undefined) return pveRefuse("log needs node or guest: the datacenter has no log of its own.");
      return pveOneLevel(input, ["node", "guest", "group"]);
    },
    args: ({ connection, resource, name, node, guest, group, lines }) => {
      const { list, show } = pveFirewallReads[String(resource)]!;
      return ["proxmox", "firewall", ...(name === undefined ? list : [...show!, String(name)]), ...pveOptions({ connection, node, guest, group, lines })];
    },
  });
  const pvePos = z.number().int().min(0).max(999_999).optional();
  const pvePolicy = z.enum(RULE_ACTIONS).optional();
  const pveFilterText: Record<(typeof GUEST_FILTERS)[number], string> = { dhcp: "let it get its address by DHCP", ipfilter: "only let it use its own addresses", macfilter: "only let it use its own MAC address", ndp: "let it find its neighbors by IPv6", radv: "let it announce itself as an IPv6 router" };
  const pveFirewallFields = {
    ...pveLevelFields,
    group: pveFirewallName.describe("In group, the security group; in rule, change the rules of this group instead of the ones of a level."),
    pos: pvePos.describe("Only for rule: its position, as listed by proxmox_firewall with rules. In add, where the new one enters (0, the first, by default)."),
    to: pvePos.describe("Only for move of rule: position it ends in; 0 is the first."),
    expect: z.string().regex(/^\w+$/, "use the digest of the rules").optional().describe("Only for set, move and remove of rule: digest of the rules, from the plan or from proxmox_firewall. Always send it: the change is refused when the list is no longer the same."),
    direction: z.enum(RULE_DIRECTIONS).optional().describe("Only for rule: traffic that comes in or goes out."),
    rule_action: z.enum(RULE_ACTIONS).optional().describe("Only for rule: what is done with it."),
    use_group: pveFirewallName.describe("Only for rule: use the rules of this security group, instead of direction and rule_action."),
    macro: pveLine.describe("Only for rule: service that Proxmox knows, such as SSH, as listed by proxmox_firewall with macros. In set, an empty text takes it out, as in the next fields."),
    proto: pveLine.describe("Only for rule: protocol, such as tcp or udp."),
    source: pveLine.describe("Only for rule: where it comes from: address, network, range, list, +name of an IP set or name of an alias; anywhere without it."),
    dest: pveLine.describe("Only for rule: where it goes to, with the same forms."),
    sport: pveLine.describe("Only for rule: source port, range such as 8000:8100, or list."),
    dport: pveLine.describe("Only for rule: destination port, range such as 8000:8100, or list."),
    iface: pveLine.describe("Only for rule: interface of the node, or card of the machine, such as net0. Not in the rules of a group."),
    log: z.enum(["", ...RULE_LOG_LEVELS]).optional().describe("Only for rule: log level."),
    comment: pveLine.describe("For everything but options: comment; in set, empty takes it out."),
    enabled: z.boolean().optional().describe("For rule and options: whether it is on (true in a new rule)."),
    name: pveFirewallName.describe("For alias, ipset and ipset_entry: name of the alias or of the IP set."),
    cidr: z.string().regex(/^[^\s-]\S*$/).optional().describe("In alias, its address or network; in ipset_entry, the address, network or name of an alias."),
    rename: pveFirewallName.describe("Only for set of group: its new name; the rules that use it follow."),
    nomatch: z.boolean().optional().describe("Only for add of ipset_entry: leave this address out of the set, inside a larger network that is in it."),
    force: z.boolean().optional().describe("Only for remove of ipset: remove it with its entries."),
    policy_in: pvePolicy.describe("Only for options, not of a node: what is done with what comes in and no rule decides."),
    policy_out: pvePolicy.describe("Only for options, not of a node: what is done with what goes out and no rule decides."),
    ...(Object.fromEntries(GUEST_FILTERS.map((filter) => [filter, z.boolean().optional().describe(`Only for options of a guest: ${pveFilterText[filter]}.`)])) as Record<(typeof GUEST_FILTERS)[number], z.ZodOptional<z.ZodBoolean>>),
  };
  const pveRuleTexts = ["macro", "proto", "source", "dest", "sport", "dport", "iface", "log", "comment"];
  const pveRuleValues = ["direction", "rule_action", "use_group", ...pveRuleTexts, "enabled"];
  const pveRuleLevels = ["node", "guest", "group"];
  /** Per action of a resource: the command, its arguments, what else is needed, the levels, the values that make a change and the other fields. */
  const pveFirewallTakes: Record<string, Record<string, { path: string[]; positional: string[]; needed?: string[]; levels?: string[]; values?: string[]; extra?: string[] }>> = {
    rule: {
      add: { path: ["rule", "add"], positional: [], levels: pveRuleLevels, values: pveRuleValues, extra: ["pos"] },
      set: { path: ["rule", "set"], positional: ["pos"], levels: pveRuleLevels, values: pveRuleValues, extra: ["expect"] },
      move: { path: ["rule", "move"], positional: ["pos"], needed: ["to"], levels: pveRuleLevels, extra: ["expect"] },
      remove: { path: ["rule", "remove"], positional: ["pos"], levels: pveRuleLevels, extra: ["expect"] },
    },
    group: { create: { path: ["group", "create"], positional: ["group"], values: ["comment"] }, set: { path: ["group", "set"], positional: ["group"], values: ["comment", "rename"] }, remove: { path: ["group", "remove"], positional: ["group"] } },
    alias: {
      create: { path: ["alias", "create"], positional: ["name"], needed: ["cidr"], levels: ["guest"], values: ["comment"] }, set: { path: ["alias", "set"], positional: ["name"], levels: ["guest"], values: ["cidr", "comment"] },
      remove: { path: ["alias", "remove"], positional: ["name"], levels: ["guest"] },
    },
    ipset: { create: { path: ["ipset", "create"], positional: ["name"], levels: ["guest"], values: ["comment"] }, remove: { path: ["ipset", "remove"], positional: ["name"], levels: ["guest"], extra: ["force"] } },
    ipset_entry: { add: { path: ["ipset", "add"], positional: ["name", "cidr"], levels: ["guest"], extra: ["nomatch", "comment"] }, delete: { path: ["ipset", "delete"], positional: ["name", "cidr"], levels: ["guest"] } },
    options: { set: { path: ["options", "set"], positional: [], levels: ["node", "guest"], values: ["enabled", "policy_in", "policy_out", ...GUEST_FILTERS] } },
  };
  command({
    name: "proxmox_firewall_action", path: ["proxmox", "firewall"], title: "Change the Proxmox firewall", strict: pveFirewallClosed,
    summary: "Adds, changes, moves or removes firewall rules, changes security groups, aliases and IP sets, and turns a firewall on or off; dry run by default and needs confirm: true.",
    description: "Runs proxmox firewall rule, group, alias, ipset or options. rule takes add, set, move and remove; group and alias, create, set and remove; ipset, create and remove; ipset_entry, add and delete; options, set. Without node, guest or, in rule, group, it is the firewall of the datacenter. A rule is only its position: read the plan, and send its digest in expect in the real run, so that nothing is changed when somebody changed the list in between. A new rule enters first, unless pos tells otherwise. A group, an alias or an IP set in use is not removed. What may close port 8006, which SetupVibe and the web interface of Proxmox come in by (needsAllowLockout in the plan), is never run here: add a rule that accepts it first, or have a person do it in the CLI, in the TUI or in the web interface. A field of another action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      resource: z.enum(["rule", "group", "alias", "ipset", "ipset_entry", "options"]).describe("What to change; group is a security group, and ipset_entry an address in an IP set."),
      action: z.enum(["add", "create", "set", "move", "remove", "delete"]).describe("What to do with it; what a rule does with the traffic is rule_action."),
      ...pveFirewallFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const [resource, action] = [String(input.resource), String(input.action)];
      const takes = pveFirewallTakes[resource]![action];
      if (!takes) return pveRefuse(`${resource} takes ${Object.keys(pveFirewallTakes[resource]!).join(", ")}, not ${action}.`);
      const { positional, needed = [], levels = [], values = [], extra = [] } = takes;
      const own = [...positional, ...needed, ...levels, ...values, ...extra];
      const wrong = Object.keys(pveFirewallFields).filter((field) => input[field] !== undefined && !own.includes(field));
      if (wrong.length) return pveRefuse(`${resource} ${action} does not take ${wrong.join(", ")}.`);
      const missing = [...positional, ...needed].filter((field) => input[field] === undefined);
      if (missing.length) return pveRefuse(`${resource} ${action} needs ${missing.join(" and ")}.`);
      if (resource === "rule" && action === "add" && input.use_group === undefined && (input.direction === undefined || input.rule_action === undefined)) return pveRefuse("rule add needs direction and rule_action, or use_group.");
      if (action === "set" && values.every((field) => input[field] === undefined)) return pveRefuse(`Nothing to change: send ${values.join(", ")}.`);
      return pveOneLevel(input, levels) ?? pveGuard("Changing the firewall")(input);
    },
    args: (input) => {
      const { path, positional } = pveFirewallTakes[String(input.resource)]![String(input.action)]!;
      // A field that is an argument is not an option too.
      const rest = Object.fromEntries(Object.entries(input).filter(([field]) => !positional.includes(field)));
      const { connection, node, guest, group, pos, to, expect, direction, rule_action, use_group, cidr, rename, policy_in, policy_out, enabled, nomatch, force, dry_run } = rest;
      return [
        "proxmox", "firewall", ...path, ...positional.map((field) => String(input[field])),
        ...pveOptions({ connection, node, guest, group, pos, to, expect, direction, action: rule_action, "use-group": use_group, cidr, rename, "policy-in": policy_in, "policy-out": policy_out }),
        ...pveTexts(Object.fromEntries(pveRuleTexts.map((field) => [field, rest[field]]))),
        ...Object.entries({ enable: enabled === true, disable: enabled === false, nomatch: nomatch === true, force: force === true }).flatMap(([flag, on]) => (on ? [`--${flag}`] : [])),
        ...GUEST_FILTERS.flatMap((filter) => (rest[filter] === undefined ? [] : [`--${rest[filter] ? "" : "no-"}${filter}`])),
        dry_run !== false ? "--dry-run" : "--yes",
      ];
    },
    note: (data) => ((data as { plan?: { needsAllowLockout?: boolean } } | undefined)?.plan?.needsAllowLockout ? PVE_LOCKOUT : undefined),
    failureNote: (failure) => ((failure as { details?: { option?: unknown } } | undefined)?.details?.option === "--allow-lockout" ? PVE_LOCKOUT : undefined),
  });

  // The cluster. Creating one, joining one and removing a node are never an action here: they cannot be undone, and Proxmox lets only root@pam itself do them.
  const PVE_ON_THE_NODE = {
    cluster: "This tool creates no cluster: it is done on the node, as root, with: pvecm create <name>.",
    join: "This tool joins no cluster: it is done on the node that enters, as root, with: pvecm add <address> --fingerprint <fingerprint>, both from proxmox_cluster with join_info. It asks for the password there.",
    node: "This tool removes no node: it is done on the node that stays, as root, with: pvecm delnode <node>, after the other one is off.",
  } as const;
  const pveClusterClosed = `No password goes through this tool, because an agent would see it. Send only the fields of the schema. ${PVE_ACCESS_PERSON}`;
  const pveHaGroup = /^[A-Za-z][\w-]+$/;
  /** The command of each read, and the one of its detail. */
  const pveClusterReads: Record<string, { list: string[]; show?: string[] }> = {
    status: { list: ["cluster", "status"] }, options: { list: ["cluster", "options", "show"] }, join_info: { list: ["cluster", "join-info"] }, ha_status: { list: ["ha", "status"] },
    ha_resources: { list: ["ha", "resource", "list"], show: ["ha", "resource", "show"] }, ha_groups: { list: ["ha", "group", "list"], show: ["ha", "group", "show"] },
  };
  command({
    name: "proxmox_cluster", path: ["proxmox", "cluster"], title: "Proxmox cluster", strict: pveClusterClosed,
    summary: "Cluster of Proxmox: quorum, votes and nodes, options of the datacenter, what another node needs to join, and the high availability with its machines and groups. Never a password.",
    description: "Runs proxmox cluster status, cluster options show (options), cluster join-info, ha status, ha resource list or ha group list, or, with name, ha resource show or ha group show. status tells whether the cluster has quorum: without it, Proxmox refuses changes. clustered false is a server alone. In ha_resources, state is what was asked for and status how it is now. supported false in ha_groups is a server from Proxmox VE 9 on, which changed the groups for rules. Read-only.",
    input: {
      connection: pveConnection,
      resource: z.enum(["status", "options", "join_info", "ha_status", "ha_resources", "ha_groups"]).describe("What to read."),
      name: z.union([z.number().int().min(100).max(999_999_999), z.string().regex(/^[A-Za-z0-9][\w-]*$/)]).optional().describe("Only with ha_resources and ha_groups: read this machine, by its vmid, or this group, by its name."),
    },
    annotations: { readOnlyHint: true },
    guard: ({ resource, name }) => {
      if (name === undefined) return undefined;
      if (!pveClusterReads[String(resource)]!.show) return pveRefuse(`${String(resource)} does not take name.`);
      if (resource === "ha_resources" && !/^[1-9]\d{2,8}$/.test(String(name))) return pveRefuse("In ha_resources, name is the vmid of the machine, such as 100.");
      return resource === "ha_groups" && !pveHaGroup.test(String(name)) ? pveRefuse("In ha_groups, name is the name of a group, which starts with a letter.") : undefined;
    },
    args: ({ connection, resource, name }) => {
      const { list, show } = pveClusterReads[String(resource)]!;
      return ["proxmox", ...(name === undefined ? list : [...show!, String(name)]), ...pveOptions({ connection })];
    },
  });
  const pveCount = z.number().int().min(0).max(999_999).optional();
  /** The options of the datacenter: an empty text puts one back to its default. */
  const pveDatacenterFields = {
    keyboard: pveLine.describe("Only for options, as the next ones, where an empty text goes back to the default: keyboard layout of the console of the VMs, such as pt-br."),
    language: pveLine.describe("Only for options: language of the web interface of Proxmox, such as pt_BR."),
    console: z.enum(["", ...CONSOLE_VIEWERS]).optional().describe("Only for options: console viewer."),
    migration_type: z.enum(["", ...MIGRATION_TYPES]).optional().describe("Only for options: how a machine moves between nodes; insecure is not encrypted."),
    migration_network: pveLine.describe("Only for options: network the migrations use, such as 10.10.0.0/24."),
    bwlimit: pveLine.describe("Only for options: limits in KiB/s, such as migration=102400,restore=51200; they replace the present ones."),
    mac_prefix: pveLine.describe("Only for options: start of the MAC address of new network cards, such as BC:24:11."),
    email_from: pveLine.describe("Only for options: address the notifications come from."),
    http_proxy: pveLine.describe("Only for options: proxy of the downloads, http://host:port, never with a user and a password."),
    ha_shutdown_policy: z.enum(["", ...HA_SHUTDOWN_POLICIES]).optional().describe("Only for options: what the high availability does when a node is turned off."),
    description: z.string().optional().describe("Only for options: notes of the datacenter; they replace the present ones."),
    max_workers: z.union([z.number().int().min(1).max(9999), z.literal("")]).optional().describe("Only for options: how many machines a node starts, stops or moves at the same time."),
  };
  const pveClusterFields = {
    ...pveDatacenterFields,
    vmid: pveVmid.optional().describe("Only for ha_resource: id of the VM or container."),
    group: z.string().regex(/^(?:[A-Za-z][\w-]+)?$/, "start with a letter and use letters, digits, hyphens and underscores").optional().describe("In ha_group, the group; in add and set of ha_resource, the group it runs in, where an empty text takes it out."),
    state: z.enum(HA_STATES).optional().describe("Only for add and set of ha_resource: what it should be (started by default). stopped and disabled turn the machine off."),
    max_restart: pveCount.describe("Only for add and set of ha_resource: times it is started again on the same node (1 by default)."),
    max_relocate: pveCount.describe("Only for add and set of ha_resource: times it is taken to another node when it does not start (1 by default)."),
    comment: pveLine.describe("For add and set of ha_resource, and create and set of ha_group: comment; empty takes it out."),
    target: pveNode.describe("Only for migrate and relocate: node the machine goes to."),
    nodes: z.array(z.string().regex(/^[A-Za-z\d][A-Za-z\d.-]*(?::\d{1,6})?$/, "use the name of a node, with an optional priority, such as pve1:2")).min(1).optional().describe("Only for ha_group: its nodes, each with an optional priority, such as pve1:2; the highest is preferred. In set they replace the present ones."),
    restricted: z.boolean().optional().describe("Only for ha_group: whether its machines run on no other node (false on a new one)."),
    nofailback: z.boolean().optional().describe("Only for ha_group: whether its machines stay where they are when a preferred node returns (false on a new one)."),
  };
  const pveHaValues = ["state", "group", "max_restart", "max_relocate", "comment"];
  const pveHaGroupValues = ["restricted", "nofailback", "comment"];
  /** Per action of a resource: the command, its argument, what else is needed and the values that make a change. */
  const pveClusterTakes: Record<string, Record<string, { path: string[]; positional?: string; needed?: string[]; values?: string[] }>> = {
    options: { set: { path: ["cluster", "options", "set"], values: Object.keys(pveDatacenterFields) } },
    ha_resource: {
      add: { path: ["ha", "resource", "add"], positional: "vmid", values: pveHaValues }, set: { path: ["ha", "resource", "set"], positional: "vmid", values: pveHaValues }, remove: { path: ["ha", "resource", "remove"], positional: "vmid" },
      migrate: { path: ["ha", "resource", "migrate"], positional: "vmid", needed: ["target"] }, relocate: { path: ["ha", "resource", "relocate"], positional: "vmid", needed: ["target"] },
    },
    ha_group: {
      create: { path: ["ha", "group", "create"], positional: "group", needed: ["nodes"], values: pveHaGroupValues }, set: { path: ["ha", "group", "set"], positional: "group", values: ["nodes", ...pveHaGroupValues] }, remove: { path: ["ha", "group", "remove"], positional: "group" },
    },
  };
  command({
    name: "proxmox_cluster_action", path: ["proxmox", "cluster"], title: "Change the Proxmox cluster", strict: pveClusterClosed,
    summary: "Changes the options of the datacenter, and the machines and groups of the high availability; dry run by default and needs confirm: true. Creates and joins no cluster and removes no node.",
    description: "Runs proxmox cluster options set, or proxmox ha resource or ha group. options takes set; ha_resource, add, set, remove, migrate and relocate; ha_group, create, set and remove. migrate moves a VM without turning it off; relocate turns the machine off and starts it again on the other node. Proxmox queues a move and gives no task to follow: read the machine again with proxmox_cluster. stopped and disabled turn the machine off, and remove leaves it as it is, no longer watched. A group in use is not removed, and Proxmox VE 9 has no groups. Creating a cluster, joining one and removing a node are not here: a person does them on the node, as root, with pvecm create, pvecm add and pvecm delnode. Never ask the user for the password of a node. A field of another action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      resource: z.enum(["options", "ha_resource", "ha_group"], { error: ({ input }) => (typeof input === "string" && Object.hasOwn(PVE_ON_THE_NODE, input) ? `${PVE_ON_THE_NODE[input as keyof typeof PVE_ON_THE_NODE]} ${PVE_ACCESS_PERSON}` : undefined) }).describe("What to change: the options of the datacenter, a machine in the high availability or a group of nodes of it."),
      action: z.enum(["set", "add", "create", "remove", "migrate", "relocate"]).describe("What to do with it."),
      ...pveClusterFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const [resource, action] = [String(input.resource), String(input.action)];
      const takes = pveClusterTakes[resource]![action];
      if (!takes) return pveRefuse(`${resource} takes ${Object.keys(pveClusterTakes[resource]!).join(", ")}, not ${action}.`);
      const { values = [] } = takes;
      const needed = [...(takes.positional ? [takes.positional] : []), ...(takes.needed ?? [])];
      const wrong = Object.keys(pveClusterFields).filter((field) => input[field] !== undefined && ![...needed, ...values].includes(field));
      if (wrong.length) return pveRefuse(`${resource} ${action} does not take ${wrong.join(", ")}.`);
      const missing = needed.filter((field) => input[field] === undefined || input[field] === "");
      if (missing.length) return pveRefuse(`${resource} ${action} needs ${missing.join(" and ")}.`);
      // Before the command: over HTTP, its options are recorded.
      if (String(input.http_proxy ?? "").includes("@")) return pveRefuse("http_proxy does not take a user and a password: every user who can read the options would see them. Send http://host:port.");
      if (action === "set" && values.every((field) => input[field] === undefined)) return pveRefuse(`Nothing to change: send ${values.join(", ")}.`);
      return pveGuard("Changing the cluster")(input);
    },
    args: (input) => {
      const { path, positional } = pveClusterTakes[String(input.resource)]![String(input.action)]!;
      const { connection, target, nodes, restricted, nofailback, dry_run } = input;
      const texts = [...Object.keys(pveDatacenterFields), ...pveHaValues].filter((field) => field !== positional);
      return [
        "proxmox", ...path, ...(positional ? [String(input[positional])] : []), ...pveOptions({ connection, target, nodes }),
        ...pveTexts(Object.fromEntries(texts.map((field) => [field.replaceAll("_", "-"), input[field]]))),
        // A new group is neither: it has no option to say so.
        ...Object.entries({ restricted, nofailback }).flatMap(([flag, on]) => (on === true ? [`--${flag}`] : on === false && input.action === "set" ? [`--no-${flag}`] : [])),
        dry_run !== false ? "--dry-run" : "--yes",
      ];
    },
  });

  // The files of the storages. The content of a file never goes through an agent: it comes from a path of this machine, and no snippet is read.
  const PVE_FILE_REPLACED = `Replacing a file that exists and deleting a snippet in use are never done here. ${PVE_ACCESS_PERSON}`;
  const pveFilesClosed = `No content of a file goes through this tool: send the path of the file on the machine of SetupVibe, in path. It does not replace a file, does not delete a snippet in use and does not show the content of one. ${PVE_ACCESS_PERSON}`;
  const pveFileReads: Record<string, { path: string[]; filters: string[] }> = {
    images: { path: ["image", "list"], filters: ["kind", "storage", "node"] }, targets: { path: ["image", "targets"], filters: ["node"] }, snippets: { path: ["snippet", "list"], filters: ["storage", "node"] },
  };
  command({
    name: "proxmox_files", path: ["proxmox", "image"], title: "Files of the Proxmox storages", strict: pveFilesClosed,
    summary: "Images of the storages, with the disk images that become templates, the storages that take files and the cloud-init snippets with the VMs that use each one. Never the content of a file.",
    description: "Runs proxmox image list (images), proxmox image targets (targets) or proxmox snippet list (snippets). A disk image is what proxmox_files_action makes a template from. targets has the free space, and only one with folderBased true receives a file. An API token only sees snippets with the privilege Datastore.Allocate. The content of a snippet is not read here, because it may have a password. Read-only.",
    input: {
      connection: pveConnection,
      resource: z.enum(["images", "targets", "snippets"]).describe("What to read."),
      kind: z.enum(ALL_IMAGE_KINDS).optional().describe("Only with images: only ISOs, container templates or disk images."),
      storage: pveStorage.describe("Only with images and snippets: only this storage."),
      node: pveNode,
    },
    annotations: { readOnlyHint: true },
    guard: (input) => {
      const { filters } = pveFileReads[String(input.resource)]!;
      const wrong = ["kind", "storage", "node"].filter((field) => input[field] !== undefined && !filters.includes(field));
      return wrong.length ? pveRefuse(`${String(input.resource)} does not take ${wrong.join(", ")}.`) : undefined;
    },
    args: ({ connection, resource, kind, storage, node }) => ["proxmox", ...pveFileReads[String(resource)]!.path, ...pveOptions({ connection, kind, storage, node })],
  });
  const pveSnippet = z.string().regex(/^(?:[A-Za-z][\w.-]*:snippets\/[^\s,/]+)?$/, "use storage:snippets/file").optional();
  const pveFilesFields = {
    path: z.string().regex(/^[^\r\n\0]+$/, "use one line").optional().describe("For upload and write, which need it: whole path of the file on the machine where SetupVibe runs. Its content is never sent here."),
    url: z.string().optional().describe("Only for download, which needs it: address of the file, http:// or https://, without a user or a password."),
    volume: pveVolume.optional().describe("For create (a disk image) and for remove of an image or of a snippet, which need it: the volume, as listed by proxmox_files."),
    name: z.string().regex(/^[^\s-]\S*$/, "use a name without spaces").optional().describe("For create, which needs it, name of the template; for write, which needs it, name of the snippet, ending in .yaml, .yml or .json."),
    node: pveNode.describe("Node of the storage; upload and download need it, and create and remove only when more than one node has the volume."),
    storage: pveStorage.describe("For upload, download and write, which need it, storage that receives the file, as listed by proxmox_files with targets; for create, which needs it, storage of the disk of the template."),
    filename: z.string().optional().describe("Only for upload and download: name of the file on the storage, with its extension; the one of the path or of the address by default."),
    kind: z.enum(ALL_IMAGE_KINDS).optional().describe("Only for upload and download: kind of image; the extension tells it by default. An .img is an ISO unless this is disk."),
    checksum: z.string().optional().describe("Only for upload and download: checksum that the file must have; goes with checksum_algorithm."),
    checksum_algorithm: z.enum(CHECKSUM_ALGORITHMS).optional().describe("Only for upload and download: algorithm of the checksum."),
    timeout: pveTimeout(1800).describe("Only for upload, download and create: seconds to wait for Proxmox (by default 1800 for upload and download, 600 for create)."),
    vmid: pveVmid.optional().describe("For set, which needs it, id of the VM; for create, id of the template, the next free one by default."),
    memory: pveMiB(16).describe("Only for create: memory in MiB (2048 by default)."),
    cores: pveCores.describe("Only for create: CPU cores (2 by default)."),
    bridge: z.string().regex(/^[A-Za-z][\w.-]*$/).optional().describe("Only for create: network bridge, as listed by proxmox_bridges (vmbr0 by default)."),
    disk_size: z.number().int().min(1).max(999_999_999).optional().describe("Only for create: size of the disk in GiB, which only grows; the one of the image by default."),
    no_agent: z.boolean().optional().describe("Only for create: do not turn the QEMU guest agent on."),
    no_template: z.boolean().optional().describe("Only for create: leave it as a VM, without converting it into a template."),
    custom_user: pveSnippet.describe("Only for set: snippet with the user part of the cloud-init; empty takes it out, as in the next ones."),
    custom_network: pveSnippet.describe("Only for set: snippet with the network part."),
    custom_meta: pveSnippet.describe("Only for set: snippet with the meta part."),
    custom_vendor: pveSnippet.describe("Only for set: snippet with the vendor part."),
    no_regenerate: z.boolean().optional().describe("Only for set: do not make the cloud-init image again."),
    confirm_name: z.string().optional().describe("Only for remove of an image: the volume again, typed by the user."),
  };
  const pveCustomParts = ["custom_user", "custom_network", "custom_meta", "custom_vendor"];
  const pveFileOptions = ["filename", "kind", "checksum", "checksum_algorithm", "timeout"];
  /** Per action of a resource: the command, the field of its argument, what else it needs and what it may take. */
  const pveFilesTakes: Record<string, Record<string, { path: string[]; positional: string; needed?: string[]; extra?: string[] }>> = {
    image: {
      upload: { path: ["image", "upload"], positional: "path", needed: ["node", "storage"], extra: pveFileOptions },
      download: { path: ["image", "download"], positional: "", needed: ["url", "node", "storage"], extra: pveFileOptions },
      remove: { path: ["image", "remove"], positional: "volume", extra: ["node", "confirm_name"] },
    },
    template: { create: { path: ["image", "template"], positional: "volume", needed: ["name", "storage"], extra: ["node", "vmid", "memory", "cores", "bridge", "disk_size", "no_agent", "no_template", "timeout"] } },
    snippet: { write: { path: ["snippet", "write"], positional: "name", needed: ["storage", "path"], extra: ["node"] }, remove: { path: ["snippet", "remove"], positional: "volume", extra: ["node"] } },
    cloudinit: { set: { path: ["guest", "cloudinit", "set"], positional: "vmid", extra: [...pveCustomParts, "no_regenerate"] } },
  };
  command({
    name: "proxmox_files_action", path: ["proxmox", "image"], title: "Change the files of the Proxmox storages", strict: pveFilesClosed,
    summary: "Sends an image from this machine, downloads or deletes one, makes a VM template from a disk image, saves or deletes a cloud-init snippet and chooses the ones of a VM; dry run by default and needs confirm: true.",
    description: "Runs proxmox image upload, image download, image remove, image template, snippet write, snippet remove or guest cloudinit set. image takes upload, download and remove; template, create; snippet, write and remove; cloudinit, set. upload and write read the file from path, on the machine where SetupVibe runs: there is no field for the content of a file, and never ask the user for it, because a snippet may have a password. Saving a snippet needs a local connection, on the node; by a token, the refusal tells where the file goes. create makes a VM with the disk of the image and converts it into a template, which is cloned with proxmox_guest_clone; when a step stops, failure.finish has the commands that finish it and failure.finishNode the node where the qm ones run. remove of an image cannot be undone and also needs confirm_name with the volume. A file that exists is not replaced and a snippet in use is not deleted here: a person does it. A field of another action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      resource: z.enum(["image", "template", "snippet", "cloudinit"]).describe("What to change; cloudinit has the snippets that a VM uses."),
      action: z.enum(["upload", "download", "create", "write", "remove", "set"]).describe("What to do with it."),
      ...pveFilesFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const [resource, action] = [String(input.resource), String(input.action)];
      const takes = pveFilesTakes[resource]![action];
      if (!takes) return pveRefuse(`${resource} takes ${Object.keys(pveFilesTakes[resource]!).join(", ")}, not ${action}.`);
      const needed = [...(takes.positional ? [takes.positional] : []), ...(takes.needed ?? [])];
      const wrong = Object.keys(pveFilesFields).filter((field) => input[field] !== undefined && ![...needed, ...(takes.extra ?? [])].includes(field));
      if (wrong.length) return pveRefuse(`${resource} ${action} does not take ${wrong.join(", ")}.`);
      const missing = needed.filter((field) => input[field] === undefined);
      if (missing.length) return pveRefuse(`${resource} ${action} needs ${missing.join(" and ")}.`);
      if (input.path !== undefined && !isAbsolute(String(input.path))) return pveRefuse("Send the whole path of the file on the machine of SetupVibe, from the root.");
      if (resource === "cloudinit" && pveCustomParts.every((field) => input[field] === undefined)) return pveRefuse(`Nothing to change: send ${pveCustomParts.join(", ")}.`);
      return (resource === "image" && action === "remove" ? pveTyped(input, String(input.volume), "A removed image cannot be recovered") : undefined) ?? pveGuard("Changing the files")(input);
    },
    args: (input) => {
      const { path, positional } = pveFilesTakes[String(input.resource)]![String(input.action)]!;
      const { connection, node, storage, kind, checksum_algorithm, timeout, memory, cores, bridge, disk_size, no_agent, no_template, no_regenerate, url, filename, checksum, dry_run } = input;
      const removesImage = input.resource === "image" && input.action === "remove";
      return [
        "proxmox", ...path, ...(positional ? [String(input[positional])] : []),
        ...pveOptions({ connection, node, storage, kind, "checksum-algorithm": checksum_algorithm, timeout, vmid: positional === "vmid" ? undefined : input.vmid, memory, cores, bridge, "disk-size": disk_size }),
        ...pveTexts({ url, filename, checksum, name: positional === "name" ? undefined : input.name, from: positional === "path" ? undefined : input.path, ...Object.fromEntries(pveCustomParts.map((field) => [field.replaceAll("_", "-"), input[field]])) }),
        ...Object.entries({ "no-agent": no_agent, "no-template": no_template, "no-regenerate": no_regenerate }).flatMap(([flag, on]) => (on === true ? [`--${flag}`] : [])),
        ...(dry_run !== false ? ["--dry-run"] : removesImage ? ["--confirm", String(input.volume)] : ["--yes"]),
      ];
    },
    note: (data) => {
      const { dryRun, plan } = (data ?? {}) as { dryRun?: boolean; plan?: { exists?: boolean; force?: boolean; usedBy?: unknown[] } };
      return dryRun && (plan?.exists === true || (plan?.force === false && plan.usedBy?.length)) ? PVE_FILE_REPLACED : undefined;
    },
    failureNote: (failure) => (["--overwrite", "--force"].includes(String((failure as { details?: { option?: unknown } } | undefined)?.details?.option)) ? PVE_FILE_REPLACED : undefined),
  });

  // The physical disks. What erases data is never an action here: a wipe and the removal of a pool ask a person to type the name again (spec 0105, DEC-004).
  const PVE_DISK_PERSON = `This tool erases no data: it does not wipe a disk, remove a pool or clean up its disks and storage. ${PVE_ACCESS_PERSON}`;
  const pveDisk = z.string().regex(/^\/dev\/[A-Za-z0-9]+$/, "use the path of a whole disk, such as /dev/sdb");
  /** The command of each read, its argument and its filters. */
  const pvePhysicalReads: Record<string, { path: string[]; positional?: string; filters: string[] }> = {
    disks: { path: ["disk", "list"], filters: ["node", "unused"] }, disk: { path: ["disk", "show"], positional: "disk", filters: ["node"] },
    pools: { path: ["disk", "pool", "list"], filters: ["node", "kind"] }, pool: { path: ["disk", "pool", "show"], positional: "name", filters: ["node", "kind", "volume_group"] },
  };
  const pvePhysicalFilters = {
    node: pveNode.describe("Only this node. In disk it is needed when there is more than one, because the same path is another disk on each; in pool, when more than one has the name."),
    unused: z.boolean().optional().describe("Only with disks: only the ones without any use, which a new pool takes."),
    disk: pveDisk.optional().describe("Only with disk, which needs it: path of the whole disk, such as /dev/sda."),
    kind: z.enum(DISK_POOL_KINDS).optional().describe("Only with pools and pool: kind of the pool."),
    name: z.string().regex(/^[\w+.][^\s]*$/, "use the name of a pool").optional().describe("Only with pool, which needs it: name of the pool."),
    volume_group: z.string().regex(/^[\w+.][^\s]*$/, "use the name of a volume group").optional().describe("Only with pool: volume group of an LVM-thin pool, needed when two groups have one with the name."),
  };
  command({
    name: "proxmox_disks", path: ["proxmox", "disk"], title: "Proxmox physical disks", strict: PVE_DISK_PERSON,
    summary: "Physical disks of the Proxmox nodes with model, serial, use, health and wear, one of them with its SMART, and the LVM groups, LVM-thin pools, ZFS pools and directories over them.",
    description: "Runs proxmox disk list (disks), disk show (disk), disk pool list (pools) or disk pool show (pool). unused true is a disk that proxmox_disks_action takes; system true is one of the system of the node, which nothing here writes to. A path may be of another disk after a restart: the serial number tells them apart. wearoutUsedPercent is the life already used. attention names what is wrong with a disk. healthNotRead has the nodes where SMART took too long. Read-only.",
    input: {
      connection: pveConnection,
      resource: z.enum(["disks", "disk", "pools", "pool"]).describe("What to read: the disks, one disk with its SMART, the pools over them or one pool."),
      ...pvePhysicalFilters,
    },
    annotations: { readOnlyHint: true },
    guard: (input) => {
      const { positional, filters } = pvePhysicalReads[String(input.resource)]!;
      const wrong = Object.keys(pvePhysicalFilters).filter((field) => input[field] !== undefined && field !== positional && !filters.includes(field));
      if (wrong.length) return pveRefuse(`${String(input.resource)} does not take ${wrong.join(", ")}.`);
      return positional && input[positional] === undefined ? pveRefuse(`${String(input.resource)} needs ${positional}.`) : undefined;
    },
    args: (input) => {
      const { path, positional } = pvePhysicalReads[String(input.resource)]!;
      const { connection, node, kind, unused, volume_group } = input;
      return ["proxmox", ...path, ...(positional ? [String(input[positional])] : []), ...pveOptions({ connection, node, kind, "volume-group": volume_group }), ...(unused === true ? ["--unused"] : [])];
    },
  });
  const pveSerial = z.string().regex(/^[^\r\n]*\S[^\r\n]*$/);
  const pvePhysicalFields = {
    node: pveNode.describe("Node of the disk; needed when the connection has more than one, because the same path is another disk on each."),
    disk: pveDisk.optional().describe("Only for init, which needs it: path of the whole disk, as listed by proxmox_disks."),
    name: z.string().regex(/^[A-Za-z][\w.-]*$/, "start with a letter and use letters, digits, hyphens, underscores and dots").optional().describe("Only for create, as the next ones, and needed: name of the new pool, and of its storage."),
    kind: z.enum(DISK_POOL_KINDS).optional().describe("Needed: kind of the pool."),
    device: z.array(pveDisk).min(1).optional().describe("Needed: paths of whole disks without any use. Only zfs takes more than one."),
    no_storage: z.boolean().optional().describe("Do not register a storage of Proxmox over the pool."),
    raid: z.enum(ZFS_RAID_LEVELS).optional().describe("Only with zfs: how it uses the disks. single takes one, and is the default; mirror 2 or more, raid10 4 or more in pairs, raidz 3, raidz2 4 and raidz3 5 or more."),
    ashift: z.number().int().min(9).max(16).optional().describe("Only with zfs: size of the sector as a power of 2 (12 by default)."),
    compression: z.enum(ZFS_COMPRESSIONS).optional().describe("Only with zfs: compression (on by default)."),
    filesystem: z.enum(DISK_FILESYSTEMS).optional().describe("Only with directory: file system (ext4 by default)."),
    expect_serial: z.union([pveSerial, z.array(pveSerial).min(1)], { error: "expect_serial takes the serial number of the plan, or a list with one for each disk, never empty: a disk that reports none cannot be checked." }).optional().describe("expectSerial of the plan the user reviewed, sent back on the run: the serial number of the disk or, in create, a list in the order of device. The disk is read again, and another number is refused before any write. Leave it out only when the plan answers null."),
    timeout: pveTimeout(600),
  };
  /** Per resource: its one action, the field of the argument, what else it needs and what it may take. */
  const pvePhysicalTakes: Record<string, { action: string; path: string[]; positional: string; needed: string[]; extra: string[] }> = {
    disk: { action: "init", path: ["disk", "init"], positional: "disk", needed: [], extra: ["node", "expect_serial", "timeout"] },
    pool: { action: "create", path: ["disk", "pool", "create"], positional: "name", needed: ["kind", "device"], extra: ["node", "no_storage", "raid", "ashift", "compression", "filesystem", "expect_serial", "timeout"] },
  };
  command({
    name: "proxmox_disks_action", path: ["proxmox", "disk"], title: "Prepare the Proxmox physical disks", strict: PVE_DISK_PERSON,
    summary: "Writes a GPT on an empty physical disk of a Proxmox node, or creates an LVM group, an LVM-thin pool, a ZFS pool or a directory on empty disks; dry run by default and needs confirm: true. Never wipes a disk nor removes a pool.",
    description: "Runs proxmox disk init or proxmox disk pool create, follows the Proxmox task and returns its UPID. disk takes init, and pool, create. Only a disk without any use is taken: one in use and the one of the system are refused. A new pool formats its disks and does not need init before it. Show the user the model, the serial number and the size of each disk of the plan, not only the path, which may be of another disk after a restart; send its expectSerial back in expect_serial on the run, which then refuses a disk exchanged since the plan. Wiping a disk and removing a pool are not here, because their data cannot be recovered: a person does them in the CLI, in the TUI or in the web interface. A field of the other action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      resource: z.enum(["disk", "pool"]).describe("What to prepare: a disk or a pool over disks."),
      action: z.enum(["init", "create"], { error: ({ input }) => (input === undefined ? "Send the action: init for a disk, create for a pool." : `The action is init for a disk or create for a pool. ${PVE_DISK_PERSON}`) }).describe("init writes a GPT on a disk; create makes a pool."),
      ...pvePhysicalFields,
      dry_run: pveDryRun,
      confirm: z.boolean({ error: `confirm is true or false here, not a name typed again. ${PVE_DISK_PERSON}` }).default(false).describe("The user reviewed the plan and confirmed execution."),
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const [resource, action] = [String(input.resource), String(input.action)];
      const takes = pvePhysicalTakes[resource]!;
      if (action !== takes.action) return pveRefuse(`${resource} takes ${takes.action}, not ${action}.`);
      const needed = [takes.positional, ...takes.needed];
      const wrong = Object.keys(pvePhysicalFields).filter((field) => input[field] !== undefined && ![...needed, ...takes.extra].includes(field));
      if (wrong.length) return pveRefuse(`${resource} ${action} does not take ${wrong.join(", ")}.`);
      const missing = needed.filter((field) => input[field] === undefined);
      return missing.length ? pveRefuse(`${resource} ${action} needs ${missing.join(" and ")}.`) : pveGuard(resource === "disk" ? "Writing a GPT on a disk" : "Creating a pool")(input);
    },
    args: (input) => {
      const { path, positional } = pvePhysicalTakes[String(input.resource)]!;
      const { connection, node, kind, device = [], raid, ashift, compression, filesystem, timeout, no_storage, dry_run, expect_serial = [] } = input;
      return [
        "proxmox", ...path, String(input[positional]), ...pveOptions({ connection, node, kind }), ...[expect_serial].flat().map((serial) => `--expect-serial=${String(serial)}`), ...(device as string[]).flatMap((path) => ["--device", path]), ...pveOptions({ raid, ashift, compression, filesystem, timeout }),
        ...(no_storage === true ? ["--no-storage"] : []), dry_run !== false ? "--dry-run" : "--yes",
      ];
    },
  });

  // One node. Its power and the services the connection depends on are never an action here: an agent that takes the node down cannot bring it back (spec 0106, DEC-004).
  const PVE_NODE_PERSON = `This tool does not restart or turn off a node, installs no update and does not touch a service the connection or the cluster depends on. ${PVE_ACCESS_PERSON}`;
  const pveOneNode = pveNode.describe("Name of the node, as listed by proxmox_nodes. Needed, except in task, whose upid already has it.");
  const pveService = z.string().regex(/^[A-Za-z0-9][\w@.-]*$/, "use the name of a service").optional();
  /** The command of each read, its argument and the fields it takes; the ones in `needed` it does not go without. */
  const pveNodeReads: Record<string, { path: string[]; positional: string; needed: string[]; filters: string[] }> = {
    ...Object.fromEntries(Object.entries({ status: ["show"], services: ["service", "list"], updates: ["update", "list"], plan: ["update", "plan"], dns: ["dns", "show"], time: ["time", "show"], certificates: ["certificate", "list"] }).map(([resource, path]) => [resource, { path, positional: "node", needed: ["node"], filters: [] }])),
    changelog: { path: ["update", "changelog"], positional: "package", needed: ["node", "package"], filters: [] },
    log: { path: ["log"], positional: "node", needed: ["node"], filters: ["lines", "since", "service"] },
    tasks: { path: ["task", "list"], positional: "node", needed: ["node"], filters: ["errors", "type", "user", "since", "limit", "vmid"] },
    task: { path: ["task", "show"], positional: "upid", needed: ["upid"], filters: ["node", "lines"] },
  };
  const pveNodeFilters = {
    package: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9+.-]*$/, "use the name of a package").optional().describe("Only with changelog, which needs it: name of a package with an update."),
    upid: z.string().regex(/^UPID:\S+$/, "it starts with UPID:").optional().describe("Only with task, which needs it: identifier of the task, as listed by tasks."),
    lines: z.number().int().min(1).max(LOG_LINES_MAX).optional().describe(`Only with log and task: how many of the last lines (${LOG_LINES} by default).`),
    since: z.string().regex(/^[1-9]\d{0,4}[mhd]$/, "use a number with m, h or d, such as 15m, 2h or 1d").optional().describe("Only with log and tasks: only what is newer than this, such as 15m, 2h or 1d."),
    service: pveService.describe("Only with log: only the lines of this service. Without since, only the last 5000 lines of the node are searched."),
    errors: z.boolean().optional().describe("Only with tasks: only the ones that failed or were cut."),
    type: z.string().regex(/^\w[\w-]*$/, "use the type of a task").optional().describe("Only with tasks: only this type, such as vzdump or qmstart."),
    user: z.string().regex(/^[^\s:/-][^\s:/]*$/, "use the name of a user").optional().describe("Only with tasks: only the ones of the users whose name has this text."),
    limit: z.number().int().min(1).max(TASK_LIMIT_MAX).optional().describe(`Only with tasks: how many (${TASK_LIMIT} by default).`),
    vmid: pveVmid.optional().describe("Only with tasks: only the ones of this VM or container."),
  };
  command({
    name: "proxmox_node", path: ["proxmox", "node"], title: "Proxmox node", strict: PVE_NODE_PERSON,
    summary: "One Proxmox node: state, services, pending updates with their notes and the guide to install them, DNS, time, certificates, last lines of the system log and tasks with their log. Secrets come masked.",
    description: "Runs proxmox node show (status), service list (services), update list (updates), update changelog (changelog), update plan (plan), dns show, time show, certificate list (certificates), log, task list (tasks) or task show (task). rebootPending is a kernel that waits for a restart. essential true is a service the connection or the cluster depends on, which proxmox_node_action does not touch. plan only tells how a person installs the updates, with the command to run in the shell of the node. log and task bring the last lines, never a live stream: narrow the log with since and service. A certificate in expiring has less than 30 days left. Read-only.",
    input: {
      connection: pveConnection,
      resource: z.enum(["status", "services", "updates", "changelog", "plan", "dns", "time", "certificates", "log", "tasks", "task"]).describe("What to read."),
      node: pveOneNode,
      ...pveNodeFilters,
    },
    annotations: { readOnlyHint: true },
    guard: (input) => {
      const resource = String(input.resource);
      const { needed, filters } = pveNodeReads[resource]!;
      const wrong = Object.keys(pveNodeFilters).filter((field) => input[field] !== undefined && ![...needed, ...filters].includes(field));
      if (wrong.length) return pveRefuse(`${resource} does not take ${wrong.join(", ")}.`);
      const missing = needed.filter((field) => input[field] === undefined);
      if (missing.length) return pveRefuse(missing.map((field) => `${resource} needs ${field}.`).join(" "));
      const own = resource === "task" ? String(input.upid).split(":")[1] : undefined;
      return own !== undefined && input.node !== undefined && input.node !== own ? pveRefuse(`This task is of the node ${own}, not of ${String(input.node)}.`) : undefined;
    },
    args: (input) => {
      const { path, positional } = pveNodeReads[String(input.resource)]!;
      const { connection, node, lines, since, service, type, user, limit, vmid, errors } = input;
      return ["proxmox", "node", ...path, String(input[positional]), ...pveOptions({ connection, node: positional === "package" ? node : undefined, lines, since, service, type, user, limit, vmid }), ...(errors === true ? ["--errors"] : [])];
    },
  });
  const pveServer = z.string().regex(/^[^\s-]\S*$/, "use an address");
  const pveNodeFields = {
    service: pveService.describe("Only for service, which needs it: name of the service, as listed by proxmox_node. One with essential true is refused."),
    server: z.array(pveServer).min(1).max(3).optional().describe("Only for dns: addresses of one to three DNS servers, in order; they replace the whole present list."),
    search: pveServer.optional().describe("Only for dns: search domain, such as example.lan."),
    timezone: z.string().regex(/^[A-Za-z][\w+/-]*$/, "use a name such as America/Sao_Paulo").optional().describe("Only for time, which needs it: name of the time zone, such as America/Sao_Paulo or UTC."),
    timeout: pveTimeout(120).describe(`Only for service and updates: seconds to wait for the Proxmox task (120 by default, and ${REFRESH_TIMEOUT_MS / 1000} for updates).`),
  };
  /** Per resource: the words of its command, its actions, its argument and what it takes; one of `change` makes a change. */
  const pveNodeTakes: Record<string, { path: string; actions: readonly string[]; positional: string; needed: string[]; extra: string[]; change?: string[]; what: string }> = {
    service: { path: "service", actions: SERVICE_ACTIONS, positional: "service", needed: ["node", "service"], extra: ["timeout"], what: "Changing a service of a node" },
    updates: { path: "update", actions: ["refresh"], positional: "node", needed: ["node"], extra: ["timeout"], what: "Refreshing the list of packages" },
    dns: { path: "dns", actions: ["set"], positional: "node", needed: ["node"], extra: ["server", "search"], change: ["server", "search"], what: "Changing the DNS of a node" },
    time: { path: "time", actions: ["set"], positional: "node", needed: ["node", "timezone"], extra: [], what: "Changing the time zone of a node" },
  };
  const PVE_NODE_ACTIONS = "start, stop, restart or reload for a service, refresh for the updates, set for dns and for time";
  command({
    name: "proxmox_node_action", path: ["proxmox", "node"], title: "Change a Proxmox node", strict: PVE_NODE_PERSON,
    summary: "Starts, stops, restarts or reloads a service of a Proxmox node, reads its list of packages again, or changes its DNS or time zone; dry run by default and needs confirm: true. Never restarts or turns off a node, nor touches an essential service.",
    description: "Runs proxmox node service start, stop, restart or reload, update refresh, dns set or time set. service takes start, stop, restart and reload; updates, refresh, which installs nothing; dns and time, set. The services the connection or the cluster depends on (pveproxy, pvedaemon, pve-cluster, corosync and sshd) are refused in every action. A reload restarts a service that cannot reload. In dns, server replaces the whole list, and what is not sent stays. The time zone also moves the hours of the scheduled jobs of the node, such as the backups. Restarting and turning off a node are not here, because its machines go down with it and the connection may too: a person does them in the CLI, in the TUI or in the web interface. A field of another action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.",
    input: {
      connection: pveConnection,
      resource: z.enum(["service", "updates", "dns", "time"], { error: ({ input }) => (input === undefined ? undefined : `The resource is service, updates, dns or time. ${PVE_NODE_PERSON}`) }).describe("What to change: a service, the list of packages, the DNS or the time zone."),
      action: z.enum([...SERVICE_ACTIONS, "refresh", "set"], { error: ({ input }) => (input === undefined ? `Send the action: ${PVE_NODE_ACTIONS}.` : `The action is ${PVE_NODE_ACTIONS}. ${PVE_NODE_PERSON}`) }).describe("What to do with it."),
      node: pveNode.describe("Needed: name of the node, as listed by proxmox_nodes."),
      ...pveNodeFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const [resource, action] = [String(input.resource), String(input.action)];
      const { actions, needed, extra, change, what } = pveNodeTakes[resource]!;
      if (!actions.includes(action)) return pveRefuse(`${resource} takes ${actions.join(", ")}, not ${action}.`);
      const wrong = Object.keys(pveNodeFields).filter((field) => input[field] !== undefined && ![...needed, ...extra].includes(field));
      if (wrong.length) return pveRefuse(`${resource} ${action} does not take ${wrong.join(", ")}.`);
      const missing = needed.filter((field) => input[field] === undefined);
      if (missing.length) return pveRefuse(`${resource} ${action} needs ${missing.join(" and ")}.`);
      if (change?.every((field) => input[field] === undefined)) return pveRefuse(`Nothing to change: send ${change.join(", ")}.`);
      if (resource === "service" && isEssential(String(input.service))) return pveRefuse(`The connection or the cluster depends on ${String(input.service)}. ${PVE_NODE_PERSON}`);
      return pveGuard(what)(input);
    },
    args: (input) => {
      const { path, positional } = pveNodeTakes[String(input.resource)]!;
      const { connection, node, server = [], search, timezone, timeout, dry_run } = input;
      return [
        "proxmox", "node", path, String(input.action), String(input[positional]), ...pveOptions({ connection, node: positional === "node" ? undefined : node }),
        ...(server as string[]).flatMap((address) => ["--server", address]), ...pveOptions({ search, timezone, timeout }), dry_run !== false ? "--dry-run" : "--yes",
      ];
    },
  });

  // Resource pools, tags and actions on a group (spec 0108, DEC-004). The MCP reads all of it, creates and edits pools, puts and takes members and tags, and starts a group. Nothing here takes several machines down at once, removes a pool or acts on every guest of a node: an agent cannot bring them back.
  const PVE_GROUP_PERSON = `This tool does not shut down, stop, reboot or suspend a group, does not remove a pool and does not act on every guest of a node. ${PVE_ACCESS_PERSON}`;
  const pvePool = z.string().regex(POOL_NAME_PATTERN, "use letters, digits, dots, underscores and hyphens").regex(/^[A-Za-z0-9]/, "start with a letter or a digit").optional();
  const pveTag = z.string().regex(TAG_PATTERN, "use lowercase letters, digits, -, _, . and +, starting with a letter or a digit");
  /** The criteria of a selection, which combine: a guest enters only when it meets all of them. */
  const pveSelector = {
    tags: z.array(pveTag).min(1).optional().describe("Criterion: only the guests that have all these tags."),
    node: pveNode.describe("Criterion: only the guests of this node, as listed by proxmox_nodes."),
    type: z.enum(GUEST_TYPES).optional().describe("Criterion: only VMs (vm) or only containers (lxc)."),
    vmids: z.array(pveVmid).min(1).optional().describe("Criterion: only these guests. A vmid that does not exist is refused."),
  };
  const pveSelectorFields = ["tags", "pool", "node", "type", "vmids"];
  const pveSelectorArgs = ({ tags = [], pool, node, type, vmids = [] }: Record<string, unknown>) => [
    ...(tags as string[]).flatMap((tag) => ["--tag", tag]), ...pveOptions({ pool, node, type }), ...(vmids as number[]).flatMap((vmid) => ["--vmid", String(vmid)]),
  ];
  /** The command of each read, its argument and the fields it takes; the ones in `needed` it does not go without. */
  const pveGroupReads: Record<string, { path: string[]; positional?: string; needed: string[]; filters: string[] }> = {
    pools: { path: ["pool", "list"], needed: [], filters: [] },
    pool: { path: ["pool", "show"], positional: "pool", needed: ["pool"], filters: [] },
    tags: { path: ["tag", "list"], needed: [], filters: [] },
    tag: { path: ["tag", "show"], positional: "tag", needed: ["tag"], filters: [] },
    selection: { path: ["bulk", "plan"], needed: [], filters: ["bulk_action", "parallel", ...pveSelectorFields] },
  };
  const pveGroupReadFields = {
    pool: pvePool.describe("With pool, which needs it: name of the resource pool, as listed by pools. With selection, a criterion: only the guests of this pool."),
    tag: pveTag.optional().describe("Only with tag, which needs it: the tag, as listed by tags."),
    bulk_action: z.enum(BULK_ACTIONS).optional().describe("Only with selection: the action to plan, start by default. The plan only reads, whatever the action."),
    parallel: z.number().int().min(1).max(BULK_PARALLEL_MAX).optional().describe(`Only with selection: how many at a time the run would take (${BULK_PARALLEL_DEFAULT} by default).`),
    ...pveSelector,
  };
  command({
    name: "proxmox_groups", path: ["proxmox", "bulk"], title: "Proxmox pools, tags and groups", strict: PVE_GROUP_PERSON,
    summary: "Resource pools of Proxmox with their members and use, the tags in use with the rules of the datacenter, and the guests a group of criteria reaches, with the ones left out and why.",
    description: `Runs proxmox pool list (pools), pool show (pool), tag list (tags), tag show (tag) or bulk plan (selection). selection takes the criteria tags, pool, node, type and vmids, which combine, at least one of them: each guest comes with its vmid, name, type, node and state, and excluded has the ones left out, with the reason (template, already-in-state, locked, unsupported-type, unreachable). Templates never enter a group. warning tells when the token may not see every guest. A field of another resource is refused. Read-only. ${PVE_GROUP_PERSON}`,
    input: {
      connection: pveConnection,
      resource: z.enum(["pools", "pool", "tags", "tag", "selection"]).describe("What to read."),
      ...pveGroupReadFields,
    },
    annotations: { readOnlyHint: true },
    guard: (input) => {
      const resource = String(input.resource);
      const { needed, filters } = pveGroupReads[resource]!;
      const wrong = Object.keys(pveGroupReadFields).filter((field) => input[field] !== undefined && ![...needed, ...filters].includes(field));
      if (wrong.length) return pveRefuse(`${resource} does not take ${wrong.join(", ")}.`);
      const missing = needed.filter((field) => input[field] === undefined);
      if (missing.length) return pveRefuse(missing.map((field) => `${resource} needs ${field}.`).join(" "));
      return resource === "selection" && pveSelectorFields.every((field) => input[field] === undefined) ? pveRefuse(`selection needs at least one of ${pveSelectorFields.join(", ")}.`) : undefined;
    },
    args: (input) => {
      const { path, positional } = pveGroupReads[String(input.resource)]!;
      const { connection, bulk_action, parallel } = input;
      if (input.resource === "selection") return ["proxmox", ...path, String(bulk_action ?? "start"), ...pveOptions({ connection }), ...pveSelectorArgs(input), ...pveOptions({ parallel })];
      return ["proxmox", ...path, ...(positional ? [String(input[positional])] : []), ...pveOptions({ connection })];
    },
  });
  const pveGroupFields = {
    pool: pvePool.describe("For pool, which needs it: name of the resource pool. For tag and group, a criterion: only the guests of this pool."),
    comment: z.string().max(4096).regex(/^[^\r\n\0]*$/, "use one line").optional().describe("Only for pool create and set, which needs it: the comment of the pool."),
    storages: z.array(pveStorage.unwrap()).min(1).optional().describe("Only for pool add and drop: the storages to put in the pool or to take out of it. A storage may be in several pools."),
    move: z.boolean().optional().describe("Only for pool add: take a guest out of the pool it is in. Without it, a guest in another pool is refused."),
    tag: pveTag.optional().describe("Only for tag, which needs it: the tag to put or to take."),
    ...pveSelector,
    vmids: z.array(pveVmid).min(1).optional().describe("For pool add and drop: the guests to put in the pool or to take out of it. For tag and group, a criterion: only these guests; a vmid that does not exist is refused."),
    parallel: z.number().int().min(1).max(BULK_PARALLEL_MAX).optional().describe(`Only for group start: how many at a time (${BULK_PARALLEL_DEFAULT} by default).`),
    stop_on_error: z.boolean().optional().describe("Only for group start: start no other guest after the first failure. Without it, the others go on."),
    timeout: pveTimeout(Math.round(ACTION_TIMEOUT_MS / 1000)).describe(`Only for group start: seconds to wait for the task of each guest (${Math.round(ACTION_TIMEOUT_MS / 1000)} by default).`),
  };
  /** Per resource and action: the words of its command, its argument, what it needs and takes; one of `change` makes a change. */
  const pveGroupTakes: Record<string, { path: string[]; positional?: string; needed: string[]; extra: string[]; change?: string[]; what: string }> = {
    "pool create": { path: ["pool", "create"], positional: "pool", needed: ["pool"], extra: ["comment"], what: "Creating a pool" },
    "pool set": { path: ["pool", "set"], positional: "pool", needed: ["pool", "comment"], extra: [], what: "Changing the comment of a pool" },
    "pool add": { path: ["pool", "add"], positional: "pool", needed: ["pool"], extra: ["vmids", "storages", "move"], change: ["vmids", "storages"], what: "Putting members in a pool" },
    "pool drop": { path: ["pool", "drop"], positional: "pool", needed: ["pool"], extra: ["vmids", "storages"], change: ["vmids", "storages"], what: "Taking members out of a pool" },
    "tag add": { path: ["tag", "add"], positional: "tag", needed: ["tag"], extra: pveSelectorFields, change: pveSelectorFields, what: "Putting a tag" },
    "tag remove": { path: ["tag", "remove"], positional: "tag", needed: ["tag"], extra: pveSelectorFields, change: pveSelectorFields, what: "Taking a tag out" },
    "group start": { path: ["bulk", "start"], needed: [], extra: [...pveSelectorFields, "parallel", "stop_on_error", "timeout"], change: pveSelectorFields, what: "Starting a group" },
  };
  const PVE_GROUP_ACTIONS = "create, set, add or drop for a pool, add or remove for a tag, start for a group";
  command({
    name: "proxmox_groups_action", path: ["proxmox", "bulk"], title: "Change Proxmox pools, tags and groups", strict: PVE_GROUP_PERSON,
    summary: "Creates and edits a Proxmox resource pool, puts and takes its members, puts and takes a tag on a selection of guests, or starts a group; dry run by default and needs confirm: true. Never takes several machines down, removes a pool or acts on a whole node.",
    description: `Runs proxmox pool create, pool set, pool add, pool drop, tag add, tag remove or bulk start. pool takes create, set, add and drop; tag, add and remove; group, start. The criteria tags, pool, node, type and vmids choose the guests of tag and group: they combine, and at least one is needed. The plan lists each guest with its vmid, name, type, node and state; the one of a tag has the tags of before and of after, and the one of a group the guests left out, with the reason: a guest that is already on, a template or a locked one. A group sends one request per guest, the start order first, and the result has every guest of the plan, also the ones that failed. ${PVE_GROUP_PERSON} There a person types the count of the group or the name of the pool or of the node. A field of another action is refused. Returns the plan when dry_run is true (default); requires confirm: true when dry_run is false.`,
    input: {
      connection: pveConnection,
      resource: z.enum(["pool", "tag", "group"], { error: ({ input }) => (input === undefined ? undefined : `The resource is pool, tag or group. ${PVE_GROUP_PERSON}`) }).describe("What to change: a resource pool, a tag or a group of guests."),
      action: z.enum(["create", "set", "add", "drop", "remove", "start"], { error: ({ input }) => (input === undefined ? `Send the action: ${PVE_GROUP_ACTIONS}.` : `The action is ${PVE_GROUP_ACTIONS}. ${PVE_GROUP_PERSON}`) }).describe("What to do with it."),
      ...pveGroupFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const [resource, action] = [String(input.resource), String(input.action)];
      const takes = pveGroupTakes[`${resource} ${action}`];
      if (!takes) {
        const own = Object.keys(pveGroupTakes).filter((key) => key.startsWith(`${resource} `)).map((key) => key.split(" ")[1]);
        return pveRefuse(resource === "pool" && action === "remove" ? `Removing a pool is not here. ${PVE_GROUP_PERSON}` : `${resource} takes ${own.join(", ")}, not ${action}.`);
      }
      const wrong = Object.keys(pveGroupFields).filter((field) => input[field] !== undefined && ![...takes.needed, ...takes.extra].includes(field));
      if (wrong.length) return pveRefuse(`${resource} ${action} does not take ${wrong.join(", ")}.`);
      const missing = takes.needed.filter((field) => input[field] === undefined);
      if (missing.length) return pveRefuse(`${resource} ${action} needs ${missing.join(" and ")}.`);
      if (takes.change?.every((field) => input[field] === undefined)) return pveRefuse(`${resource} ${action} needs at least one of ${takes.change.join(", ")}.`);
      return pveGuard(takes.what)(input);
    },
    args: (input) => {
      const { path, positional } = pveGroupTakes[`${String(input.resource)} ${String(input.action)}`]!;
      const { connection, comment, vmids = [], storages = [], move, parallel, stop_on_error, timeout, dry_run } = input;
      const words = ["proxmox", ...path, ...(positional ? [String(input[positional])] : []), ...pveOptions({ connection })];
      if (input.resource === "pool") {
        return [
          ...words, ...pveTexts({ comment }), ...(vmids as number[]).flatMap((vmid) => ["--vmid", String(vmid)]), ...(storages as string[]).flatMap((storage) => ["--storage", storage]),
          ...(move === true ? ["--move"] : []), dry_run !== false ? "--dry-run" : "--yes",
        ];
      }
      return [...words, ...pveSelectorArgs(input), ...pveOptions({ parallel, timeout }), ...(stop_on_error === true ? ["--stop-on-error"] : []), dry_run !== false ? "--dry-run" : "--yes"];
    },
  });

  // The history of use only reads. The series is what grows, so it comes only when asked for (spec 0107, DEC-004).
  const PVE_POINTS_MAX = 120;
  /** The command of each read has the name of its resource: its argument and the fields it takes. */
  const pveSeries = ["timeframe", "cf", "metrics", "points"];
  const pveMetricReads: Record<string, { positional?: string; filters: string[] }> = {
    node: { positional: "node", filters: pveSeries },
    guest: { positional: "vmid", filters: pveSeries },
    storage: { positional: "storage", filters: ["node", ...pveSeries] },
    top: { filters: ["metric", "by", "node", "limit", "timeframe"] },
    forecast: { filters: ["storage", "node", "threshold", "timeframe"] },
  };
  const pveMetricFields = {
    node: pveNode.describe("Name of the node, as listed by proxmox_nodes. node needs it; in storage, it is needed when each node has its own storage with the name; in top and forecast, only what is on this node."),
    vmid: pveVmid.optional().describe("Only with guest, which needs it: id of the VM or container."),
    storage: pveStorage.describe("Only with storage, which needs it, and forecast: name of the storage, as listed by proxmox_storage."),
    timeframe: z.enum(METRIC_TIMEFRAMES).optional().describe("Period: day by default, and month in forecast, which needs a week of data."),
    cf: z.enum(METRIC_CONSOLIDATIONS).optional().describe("Only with node, guest and storage: whether each point is the average (default) or the maximum of its time."),
    metrics: z.array(z.enum([...new Set([...NODE_METRICS, ...GUEST_METRICS, ...STORAGE_METRICS])])).min(1).optional().describe(`Only with node, guest and storage: only these metrics. node has ${NODE_METRICS.join(", ")}; guest, ${GUEST_METRICS.join(", ")}, with rootfs only in a container; storage, ${STORAGE_METRICS.join(", ")}.`),
    points: z.number().int().min(1).max(PVE_POINTS_MAX, `points takes ${PVE_POINTS_MAX} at most`).optional().describe(`Only with node, guest and storage: also bring the series of each metric, with at most this many points, 1 to ${PVE_POINTS_MAX}. Without it, only the summary and the trend come.`),
    metric: z.enum(TOP_METRICS).optional().describe("Only with top: what to compare (cpu by default)."),
    by: z.enum(METRIC_CONSOLIDATIONS).optional().describe("Only with top: order by the average (default) or by the highest point."),
    limit: z.number().int().min(1).max(TOP_LIMIT_MAX).optional().describe(`Only with top: how many (${TOP_LIMIT} by default).`),
    threshold: z.number().int().min(1).max(100).optional().describe(`Only with forecast: percentage of the size that counts as full (${FORECAST_THRESHOLD} by default).`),
  };
  command({
    name: "proxmox_metrics", path: ["proxmox", "metrics"], title: "Proxmox history of use", strict: true,
    summary: "History of use of a Proxmox node, guest or storage with the summary and the trend of each metric, the guests that used the most and an estimate of when each storage fills. The points come only when asked for.",
    description: "Runs proxmox metrics node, guest, storage, top or forecast. node, guest and storage bring, for each metric, the lowest, average, highest and last value, the part of the period with data and the trend; send points to also get the series. ratio is a fraction, 0 to 1, of all the cores of the target, and network and disk are bytes per second. A time without data is a gap, never zero, and reason tells why there is no summary. top may take long on a large connection; warnings tells what was left out. forecast is a straight line over the history: an estimate, which may be wrong. A field of another resource is refused. Read-only.",
    input: {
      connection: pveConnection,
      resource: z.enum(["node", "guest", "storage", "top", "forecast"]).describe("What to read: the history of a node, a guest or a storage, the guests that used the most, or when each storage fills."),
      ...pveMetricFields,
    },
    annotations: { readOnlyHint: true },
    guard: (input) => {
      const resource = String(input.resource);
      const { positional, filters } = pveMetricReads[resource]!;
      const wrong = Object.keys(pveMetricFields).filter((field) => input[field] !== undefined && field !== positional && !filters.includes(field));
      if (wrong.length) return pveRefuse(`${resource} does not take ${wrong.join(", ")}.`);
      return positional && input[positional] === undefined ? pveRefuse(`${resource} needs ${positional}.`) : undefined;
    },
    args: (input) => {
      const resource = String(input.resource);
      const { positional } = pveMetricReads[resource]!;
      const { connection, node, storage, timeframe, cf, metrics = [], points, metric, by, limit, threshold } = input;
      return [
        "proxmox", "metrics", resource, ...(positional ? [String(input[positional])] : []),
        ...pveOptions({ connection, node: positional === "node" ? undefined : node, storage: positional === "storage" ? undefined : storage, timeframe, cf, points, metric, by, limit, threshold }),
        ...(metrics as string[]).flatMap((name) => ["--metric", name]),
      ];
    },
    view: (data, { points }) => {
      const { metrics, ...rest } = data as { metrics?: MetricHistory };
      if (!metrics || points !== undefined) return data;
      const { target, timeframe, cf, series, warnings } = metrics;
      return { ...rest, metrics: { target, timeframe, cf, series: series.map(({ metric, unit, total, summary, reason, trend }) => ({ metric, unit, total, summary, reason, trend })), warnings } };
    },
  });

  // Ansible (spec 0109): an agent never receives nor sends a value or a key, and never takes away a secret or a project.
  const ANSIBLE_PERSON = "A person does it in the CLI, in the TUI or in the web interface of SetupVibe.";
  const ansibleClosed = `No value of a secret and no key goes through this tool, because an agent would see it, and a secret or a project is not removed here. ${ANSIBLE_PERSON}`;
  const ansibleWord = z.string().regex(/^[^\s-][^\s\0]{0,255}$/, "use one word that does not start with a hyphen");
  const ansiblePath = z.string().regex(/^(\/|~\/)[^\r\n\0]*$/, "use the whole path, starting with / or ~/");
  const ansibleText = z.string().regex(/^[^\r\n\0]{1,1024}$/, "use one line");
  const ansibleRunStatus = z.enum(["running", "succeeded", "failed", "cancelled", "timed_out", "interrupted"]);
  const MAX_MCP_RUN_EVENTS = 100;
  const MAX_MCP_RUN_EVENTS_BYTES = 64 * 1024;
  const parseSinceMs = (raw: string): number | undefined => {
    const rel = /^([1-9]\d{0,4})([smhd])$/.exec(raw.trim());
    if (rel) {
      const units: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
      return Date.now() - Number(rel[1]) * units[rel[2]!]!;
    }
    const ms = Date.parse(raw);
    return Number.isNaN(ms) ? undefined : ms;
  };
  const ansibleFields = {
    project: ansibleWord.optional().describe("Name of the project, as listed by the projects resource; optional when there is only one."),
    environment: ansibleWord.optional().describe("Environment of the project; optional when it has only one."),
    host: ansibleWord.optional().describe("Machine of the inventory."),
    group: ansibleWord.optional().describe("Group of the inventory."),
  };
  const ansibleReadFields = {
    ...ansibleFields,
    file: ansibleText.optional().describe("Only for playbook: playbook file path inside the project."),
    status: ansibleRunStatus.optional().describe("Only for runs: filter executions by status."),
    limit: z.number().int().min(1).max(200).optional().describe("Only for runs and modules: maximum number of executions or of modules to return (default 50)."),
    search: ansibleText.optional().describe("Only for modules: words of the name or of the summary."),
    page: z.number().int().min(1).optional().describe("Only for modules: page, from 1."),
    module: ansibleWord.optional().describe("Only for module, which needs it: full name, such as community.general.ufw."),
    template: ansibleWord.optional().describe("Only for template, which needs it: id from templates."),
    execution: ansibleWord.optional().describe("Only for run: execution identifier from runs."),
    since: ansibleText.optional().describe("Only for runs and run: relative duration (15m, 1h, 1d) or ISO-8601 timestamp."),
    max_events: z.number().int().min(1).max(200).optional().describe("Only for run: maximum number of newest events to return (default 100, max 200)."),
  };
  /** `--name value` of each field that was sent; `--name=value` when it starts with a hyphen. */
  const ansibleOptions = (input: Record<string, unknown>, fields: readonly string[], names: Record<string, string>) => fields.flatMap((field) => [input[field]].flat().filter((v) => v !== undefined).flatMap((value) => {
    const [name, text] = [`--${names[field] ?? field}`, String(value)];
    return text.startsWith("-") ? [`${name}=${text}`] : [name, text];
  }));
  /** The command of each read, its argument and the fields it takes. */
  const ansibleReads: Record<string, { path: string[]; positional?: string; fields: string[]; viewFields?: string[] }> = {
    projects: { path: ["project", "list"], fields: [] },
    project: { path: ["project", "show"], positional: "project", fields: [] },
    inventory: { path: ["inventory", "show"], fields: ["project", "environment"] },
    host: { path: ["host", "show"], positional: "host", fields: ["project", "environment"] },
    secrets: { path: ["secret", "list"], fields: ["project", "environment", "group", "host"] },
    secret_scan: { path: ["secret", "scan"], fields: ["project"] },
    keys: { path: ["key", "list"], fields: ["project"] },
    doctor: { path: ["doctor"], fields: ["project"] },
    playbooks: { path: ["playbook", "list"], fields: ["project"] },
    playbook: { path: ["playbook", "show"], positional: "file", fields: ["project", "environment"] },
    runs: { path: ["history", "list"], fields: ["project", "status", "limit"], viewFields: ["since"] },
    run: { path: ["history", "show"], positional: "execution", fields: [], viewFields: ["since", "max_events"] },
    galaxy: { path: ["galaxy", "list"], fields: ["project"] },
    modules: { path: ["module", "list"], fields: ["project", "search", "page", "limit"] },
    module: { path: ["module", "show"], positional: "module", fields: ["project"] },
    templates: { path: ["template", "list"], fields: [] },
    template: { path: ["template", "show"], positional: "template", fields: [] },
  };
  command({
    name: "ansible_projects", path: ["ansible"], title: "Ansible projects", strict: ansibleClosed,
    summary: "Ansible projects of this machine: environments, groups, machines and variables, names of the secrets and where each is used, open secrets in the files, state of the keys, playbooks, execution history, roles and collections, modules, templates and diagnosis. Never the value of a secret nor a key.",
    description: "Runs ansible project list, project show, inventory show, host show, secret list, secret scan, key list, doctor, playbook list, playbook show, history list, history show, galaxy list, module list, module show, template list or template show. inventory brings the groups and the machines; host, the variables in effect of one machine, each with the file it comes from; secrets, the names, where each is used and the environments that do not have it; secret_scan, open passwords, tokens and private keys with the file and the line; keys, whether the key of each environment opens its files; doctor, the problems with their solutions, and it ends as an error when there is one; playbooks lists playbooks without calling Ansible; playbook shows tasks, tags and reached machines without connecting; runs lists stored executions newest first; run returns one execution with its newest masked events, filtered by since and capped by count and size; galaxy lists the roles and collections, with version, folder and origin, and what requirements.yml asks and is missing; modules searches the modules that the project can use, in pages of up to 200, and the first search may take some seconds; module brings the options, defaults, accepted values and examples of one; templates and template bring the ready playbooks, with variables, names of the secrets, tasks and warnings. None of them uses the network. A secret always comes as (secret). A field of another resource is refused. Read-only.",
    input: {
      resource: z.enum(["projects", "project", "inventory", "host", "secrets", "secret_scan", "keys", "doctor", "playbooks", "playbook", "runs", "run", "galaxy", "modules", "module", "templates", "template"]).describe("What to read."),
      ...ansibleReadFields,
    },
    annotations: { readOnlyHint: true },
    guard: (input) => {
      const resource = String(input.resource);
      const { positional, fields, viewFields = [] } = ansibleReads[resource]!;
      const allowed = new Set([...fields, ...viewFields, ...(positional ? [positional] : [])]);
      const wrong = Object.keys(ansibleReadFields).filter((field) => input[field] !== undefined && !allowed.has(field));
      if (wrong.length) return pveRefuse(`${resource} does not take ${wrong.join(", ")}.`);
      if (resource === "secrets" && input.group !== undefined && input.host !== undefined) return pveRefuse("secrets takes group or host, not both.");
      if (input.since !== undefined && parseSinceMs(String(input.since)) === undefined) return pveRefuse("since takes a relative duration (15m, 1h, 1d) or an ISO-8601 timestamp.");
      return positional && input[positional] === undefined ? pveRefuse(`${resource} needs ${positional}.`) : undefined;
    },
    args: (input) => {
      const { path, positional, fields } = ansibleReads[String(input.resource)]!;
      return ["ansible", ...path, ...(positional ? [String(input[positional])] : []), ...ansibleOptions(input, fields, { environment: "env" })];
    },
    view: (data, input) => {
      const resource = String(input.resource);
      const sinceMs = input.since !== undefined ? parseSinceMs(String(input.since)) : undefined;
      if (resource === "runs" && sinceMs !== undefined && data && typeof data === "object" && Array.isArray((data as { runs?: unknown[] }).runs)) {
        const obj = data as { runs: Array<{ startedAt?: string }> };
        return { ...obj, runs: obj.runs.filter((r) => (r.startedAt ? Date.parse(r.startedAt) >= sinceMs : true)) };
      }
      if (resource === "run" && data && typeof data === "object" && (data as { run?: Record<string, unknown> }).run) {
        const obj = data as { run: { startedAt?: string; finishedAt?: string | null; events?: Array<Record<string, unknown>>; eventsTruncated?: boolean } };
        const runRecord = obj.run;
        const original = Array.isArray(runRecord.events) ? runRecord.events : [];
        const fallbackTs = Date.parse(runRecord.finishedAt ?? runRecord.startedAt ?? "");
        const filtered = sinceMs === undefined
          ? original
          : original.filter((ev) => {
            const rawTs = typeof ev.timestamp === "string" ? ev.timestamp : typeof ev.at === "string" ? ev.at : undefined;
            const ms = rawTs ? Date.parse(rawTs) : fallbackTs;
            return Number.isNaN(ms) ? true : ms >= sinceMs;
          });
        const maxCount = typeof input.max_events === "number" ? input.max_events : MAX_MCP_RUN_EVENTS;
        let kept = filtered.slice(-maxCount);
        let truncated = Boolean(runRecord.eventsTruncated) || filtered.length > kept.length;
        while (kept.length > 0 && JSON.stringify(kept).length > MAX_MCP_RUN_EVENTS_BYTES) {
          kept = kept.slice(1);
          truncated = true;
        }
        return { ...obj, run: { ...runRecord, events: kept, eventsTruncated: truncated } };
      }
      return data;
    },
  });

  const ansibleActionFields = {
    ...ansibleFields,
    name: ansibleWord.optional().describe("Name of the variable or of the secret, such as db_password. In project, the name to register it with; the one of the folder by default. In galaxy remove, the role or the collection. Galaxy install and upgrade take none."),
    path: ansiblePath.optional().describe("Only for project, which needs it: the folder, starting with / or ~/."),
    environments: z.array(ansibleWord).min(1).optional().describe("Only for project init: environments to create (one by default)."),
    address: ansibleText.optional().describe("Only for host add and set: IP address or host name."),
    user: ansibleText.optional().describe("Only for host add and set: user of the SSH connection."),
    port: z.number().int().min(1).max(65535).optional().describe("Only for host add and set: port of the SSH connection."),
    groups: z.array(ansibleWord).min(1).optional().describe("Only for host add and set: existing groups to put the machine in."),
    remove_groups: z.array(ansibleWord).min(1).optional().describe("Only for host set: groups to take the machine out of."),
    parent: ansibleWord.optional().describe("Only for group add: existing group to put it under."),
    value: ansibleText.optional().describe("Only for variable set, which needs it: an open value, never a secret."),
    as: z.enum(["become", "ssh"]).optional().describe("Only for secret generate, in the place of name: the sudo password (become) or the one of the login (ssh)."),
    length: z.number().int().min(12).max(512).optional().describe("Only for secret generate: number of letters and digits."),
    file: ansibleText.optional().describe("Only for secret protect and playbook syntax, simulate or run: file path inside the project. In template apply, the name of the playbook to create inside playbooks/."),
    line: z.number().int().min(1).optional().describe("Only for secret protect: line of the name, when the file has it more than once."),
    to: ansibleWord.optional().describe("Only for secret protect: name for the secret; the one of the variable by default."),
    limit: ansibleText.optional().describe("Only for connection ping and playbook simulate or run: only these machines or groups, such as web or web:!web-02."),
    expect: ansibleWord.optional().describe("Digest of the plan that the user reviewed: refuses to write when the files changed since. Not for project, connection, playbook, adhoc or lint run."),
    execution: ansibleWord.optional().describe("Only for playbook retry and cancel: execution identifier from ansible_projects runs."),
    tags: z.array(ansibleText).min(1).optional().describe("Only for playbook simulate and run: run only tasks with these tags."),
    skip_tags: z.array(ansibleText).min(1).optional().describe("Only for playbook simulate and run: skip tasks with these tags."),
    vars: z.union([z.array(ansibleText).min(1), z.record(z.string(), ansibleText)]).optional().describe("Only for playbook simulate and run: extra variables as name=value strings or a key-value map. Secrets are refused."),
    start_at: ansibleText.optional().describe("Only for playbook simulate and run: start at the task with this exact name."),
    timeout: z.number().int().min(1).max(86400).optional().describe("Only for playbook simulate, run, retry and adhoc run: timeout in seconds (default 3600, max 86400)."),
    diff: z.boolean().optional().describe("Only for playbook run: show file differences during execution."),
    target: ansibleText.optional().describe("Only for adhoc run: machine or group pattern, such as all, web or web-01. In template apply, the group or the machine that the playbook is for."),
    module: ansibleText.optional().describe("Only for adhoc run: Ansible module to run (command by default)."),
    args: ansibleText.optional().describe("Only for adhoc run: arguments passed to the module. Secrets are refused."),
    kind: z.enum(["role", "collection"]).optional().describe("Only for galaxy remove, which needs it: what to remove."),
    folder: ansibleText.optional().describe("Only for galaxy remove: folder that holds it, when it is in more than one."),
    rules: z.array(ansibleWord).min(1).optional().describe("Only for lint fix: rules to correct, all of them by default. The YAML is always reformatted."),
    template: ansibleWord.optional().describe("Only for template apply, which needs it: id from ansible_projects templates."),
    variables: z.record(z.string().regex(/^[A-Za-z_]\w*$/), z.union([z.string().regex(/^[^\r\n\0]{0,4096}$/, "use one line"), z.number(), z.boolean(), z.array(z.unknown())])).optional().describe("Only for template apply: variables of the template, by name, with lists as lists. Secrets are refused."),
  };
  const ansibleWhere = ["project", "environment"];
  const ansibleExtraVarEntries = (raw: unknown): string[] => {
    if (Array.isArray(raw)) return raw.map(String);
    if (raw && typeof raw === "object") return Object.entries(raw as Record<string, unknown>).map(([k, v]) => `${k}=${String(v)}`);
    return [];
  };
  /** `name=value` of each variable of a template: what is not a text goes as JSON. */
  const ansibleTemplateVars = (raw: unknown): string[] => Object.entries((raw ?? {}) as Record<string, unknown>).map(([name, value]) => `${name}=${typeof value === "string" ? value : JSON.stringify(value)}`);
  /** Per resource and action: the command, its argument, what it needs and what it takes. */
  const ansibleTakes: Record<string, Record<string, { path: string[]; positional?: string; needed: string[]; fields: string[]; what: string; noConfirm?: boolean; noDryRunFlag?: boolean }>> = {
    project: {
      add: { path: ["project", "add"], positional: "path", needed: ["path"], fields: ["name"], what: "Registering a project" },
      init: { path: ["project", "init"], positional: "path", needed: ["path"], fields: ["name", "environments"], what: "Creating a project" },
    },
    host: {
      add: { path: ["host", "add"], positional: "host", needed: ["host"], fields: [...ansibleWhere, "address", "user", "port", "groups", "expect"], what: "Adding a machine" },
      set: { path: ["host", "set"], positional: "host", needed: ["host"], fields: [...ansibleWhere, "address", "user", "port", "groups", "remove_groups", "expect"], what: "Changing a machine" },
      remove: { path: ["host", "remove"], positional: "host", needed: ["host"], fields: [...ansibleWhere, "expect"], what: "Removing a machine" },
    },
    group: {
      add: { path: ["group", "add"], positional: "group", needed: ["group"], fields: [...ansibleWhere, "parent", "expect"], what: "Adding a group" },
      remove: { path: ["group", "remove"], positional: "group", needed: ["group"], fields: [...ansibleWhere, "expect"], what: "Removing a group" },
    },
    variable: {
      set: { path: ["var", "set"], positional: "name", needed: ["name", "value"], fields: [...ansibleWhere, "group", "host", "expect"], what: "Setting a variable" },
      remove: { path: ["var", "remove"], positional: "name", needed: ["name"], fields: [...ansibleWhere, "group", "host", "expect"], what: "Removing a variable" },
    },
    secret: {
      generate: { path: ["secret", "generate"], positional: "name", needed: [], fields: [...ansibleWhere, "group", "host", "as", "length", "expect"], what: "Generating a secret" },
      protect: { path: ["secret", "protect"], positional: "name", needed: ["name", "file"], fields: [...ansibleWhere, "file", "line", "to", "group", "host", "expect"], what: "Encrypting an open secret" },
    },
    connection: {
      ping: { path: ["ping"], needed: [], fields: ["limit", ...ansibleWhere], what: "Connecting to the machines", noDryRunFlag: true },
      facts: { path: ["facts"], positional: "host", needed: ["host"], fields: ansibleWhere, what: "Connecting to the machine", noDryRunFlag: true },
    },
    playbook: {
      syntax: { path: ["playbook", "syntax"], positional: "file", needed: ["file"], fields: ansibleWhere, what: "Checking playbook syntax", noConfirm: true, noDryRunFlag: true },
      simulate: { path: ["playbook", "simulate"], positional: "file", needed: ["file"], fields: [...ansibleWhere, "limit", "tags", "skip_tags", "vars", "start_at", "timeout"], what: "Simulating a playbook" },
      run: { path: ["playbook", "run"], positional: "file", needed: ["file"], fields: [...ansibleWhere, "limit", "tags", "skip_tags", "vars", "start_at", "timeout", "diff"], what: "Running a playbook" },
      retry: { path: ["playbook", "retry"], positional: "execution", needed: ["execution"], fields: ["timeout"], what: "Retrying failed machines" },
      cancel: { path: ["playbook", "cancel"], positional: "execution", needed: ["execution"], fields: [], what: "Cancelling an execution", noDryRunFlag: true },
    },
    adhoc: {
      run: { path: ["adhoc"], positional: "target", needed: ["target"], fields: [...ansibleWhere, "module", "args", "timeout"], what: "Running an ad-hoc command" },
    },
    galaxy: {
      install: { path: ["galaxy", "install"], needed: [], fields: ["project", "expect"], what: "Installing roles and collections" },
      upgrade: { path: ["galaxy", "upgrade"], needed: [], fields: ["project", "expect"], what: "Upgrading roles and collections" },
      remove: { path: ["galaxy", "remove"], positional: "name", needed: ["name", "kind"], fields: ["project", "kind", "folder", "expect"], what: "Removing a role or a collection" },
    },
    lint: {
      run: { path: ["lint", "run"], needed: [], fields: ["project"], what: "Checking a project", noConfirm: true, noDryRunFlag: true },
      fix: { path: ["lint", "fix"], needed: [], fields: ["project", "rules", "expect"], what: "Correcting a project" },
    },
    template: {
      apply: { path: ["template", "apply"], positional: "template", needed: ["template"], fields: [...ansibleWhere, "target", "file", "variables", "expect"], what: "Writing the playbook of a template" },
    },
  };
  const ANSIBLE_ACTIONS = "add or init for a project; add, set or remove for a host; add or remove for a group; set or remove for a variable; generate or protect for a secret; ping or facts for connection; syntax, simulate, run, retry or cancel for playbook; run for adhoc; install, upgrade or remove for galaxy; run or fix for lint; apply for template";
  command({
    name: "ansible_action", path: ["ansible"], title: "Change an Ansible project", strict: ansibleClosed,
    summary: "Changes an Ansible project, tests connections, checks playbook syntax, simulates, runs, retries or cancels playbooks, runs ad-hoc commands, installs what requirements.yml asks, checks and corrects the files, or applies a template; dry run by default and needs confirm: true. Never takes or shows the value of a secret nor touches a key.",
    description: "Runs ansible project add or init, host add, set or remove, group add or remove, var set or remove, secret generate or protect, ping, facts, playbook syntax, simulate, run, retry, cancel, adhoc, galaxy install, upgrade or remove, lint run or fix, or template apply. Local file actions (project, host, group, variable, secret) never connect to machines and edit project files only. Connection and execution actions: ping and facts connect by SSH without changing machines; playbook syntax checks syntax locally and never connects or changes machines; playbook simulate connects by SSH in check mode with diffs (does not change machines unless a task disables check_mode, which the plan warns about); playbook run and playbook retry connect by SSH and change machines; playbook cancel signals a running execution on this machine without connecting by SSH (and runs even while another execution is active); adhoc run connects by SSH to the target pattern and may change machines depending on the module. galaxy install and upgrade use the network and write in the folder of roles and collections, and take only what requirements.yml of the project asks: a name or an address is refused; galaxy remove deletes a folder of this machine without the network. lint run checks the files and writes nothing, so it needs no confirm; lint fix writes the corrected files in the project, without the network. template apply writes a playbook in the project, and the collections it needs in requirements.yml, without the network and without running anything: its secrets are only named, with the command for a person to create each one. variable set, playbook vars, template variables and adhoc args refuse secrets without repeating them. Setting or showing the value of a secret, changing or removing one, removing a project and everything about a key are not here: a person does them in the CLI, in the TUI or in the web interface. A field of another action is refused. Returns the plan without connecting when dry_run is true (default); requires confirm: true when dry_run is false (except playbook syntax and lint run, which are read-only).",
    input: {
      resource: z.enum(["project", "host", "group", "variable", "secret", "connection", "playbook", "adhoc", "galaxy", "lint", "template"], { error: ({ input }) => (input === undefined ? undefined : `The resource is project, host, group, variable, secret, connection, playbook, adhoc, galaxy, lint or template. ${ansibleClosed}`) }).describe("What to change, connect to, or execute."),
      action: z.enum(["add", "init", "set", "remove", "generate", "protect", "ping", "facts", "syntax", "simulate", "run", "retry", "cancel", "install", "upgrade", "fix", "apply"], { error: ({ input }) => (input === undefined ? `Send the action: ${ANSIBLE_ACTIONS}.` : `The action is ${ANSIBLE_ACTIONS}. ${ansibleClosed}`) }).describe("What to do with it."),
      ...ansibleActionFields,
      dry_run: pveDryRun,
      confirm: pveConfirm,
    },
    annotations: { destructiveHint: true },
    guard: (input) => {
      const [resource, action] = [String(input.resource), String(input.action)];
      const label = `${resource} ${action}`;
      const takes = ansibleTakes[resource]![action];
      if (!takes) return pveRefuse(`${resource} takes ${Object.keys(ansibleTakes[resource]!).join(" or ")}, not ${action}. ${ansibleClosed}`);
      const wrong = Object.keys(ansibleActionFields).filter((field) => input[field] !== undefined && field !== takes.positional && !takes.needed.includes(field) && !takes.fields.includes(field));
      if (wrong.length) return pveRefuse(`${label} does not take ${wrong.join(", ")}.${resource === "secret" ? ` ${ansibleClosed}` : resource === "galaxy" && action !== "remove" ? " It brings only what requirements.yml of the project asks: a person adds a name or an address there first." : ""}`);
      const missing = takes.needed.filter((field) => input[field] === undefined);
      if (missing.length) return pveRefuse(`${label} needs ${missing.join(" and ")}.`);
      if (label === "secret generate" && (input.name === undefined) === (input.as === undefined)) return pveRefuse("secret generate needs name or as, and only one.");
      if (resource !== "host" && takes.positional !== "host" && takes.positional !== "group" && input.group !== undefined && input.host !== undefined) return pveRefuse(`${label} takes group or host, not both.`);
      // The calls over HTTP are recorded: what has a secret stops here, and the refusal never repeats it.
      if (label === "variable set" && looksSecret(String(input.name))) return pveRefuse(`The name of this variable looks like a secret, and this writes open text. Use secret generate for a random value; to set one, ${ANSIBLE_PERSON.toLowerCase()}`);
      const where = { project: input.project as string | undefined, environment: input.environment as string | undefined };
      if (input.vars !== undefined) {
        const entries = ansibleExtraVarEntries(input.vars);
        if (entries.some((entry) => holdsSecretInVar(entry, where))) {
          return pveRefuse(`The field vars carries a secret name or value, and this passes open text. Save it as a secret and cite its variable. ${ANSIBLE_PERSON}`);
        }
      }
      if (input.variables !== undefined && ansibleTemplateVars(input.variables).some((entry) => holdsSecretInTemplateVar(entry, where))) {
        return pveRefuse(`The field variables carries a secret name or value, and a playbook is open text. The template already reads its secrets by name. ${ANSIBLE_PERSON}`);
      }
      if (input.args !== undefined && holdsSecretInArgs(String(input.args), where)) {
        return pveRefuse(`The field args carries a secret, and this passes open text. Save it as a secret and cite its variable. ${ANSIBLE_PERSON}`);
      }
      const textFields = ["value", "address", "user", "limit", "start_at", "target", "module", "file", "tags", "skip_tags", "name", "folder", "rules", "template"] as const;
      const secret = textFields.find((field) => {
        const raw = input[field];
        if (raw === undefined) return false;
        return [raw].flat().some((item) => typeof item === "string" && holdsSecret(item, where));
      });
      if (secret) return pveRefuse(`The field ${secret} is or has a secret, and this writes open text. Save it as a secret and cite its variable. ${ANSIBLE_PERSON}`);
      if (takes.noConfirm) return undefined;
      return pveGuard(takes.what)(input);
    },
    // Connection and cancel have no --dry-run of their own: the plan is what they would run.
    local: (input) => {
      if (input.dry_run === false) return undefined;
      if (input.resource === "connection") {
        const { project = null, environment = null, host, limit } = input;
        const description = input.action === "facts" ? `Connect to ${String(host)} by SSH and read its system, hardware and addresses` : `Connect to ${limit === undefined ? "every machine of the environment" : String(limit)} by SSH and test Ansible`;
        return Promise.resolve({ dryRun: true, project, environment, steps: [{ id: `ansible-${String(input.action)}`, description }] });
      }
      if (input.resource === "playbook" && input.action === "cancel") {
        const execution = String(input.execution);
        return Promise.resolve({ dryRun: true, execution, steps: [{ id: "ansible-playbook-cancel", description: `Send SIGINT to running Ansible execution ${execution} on this machine (does not connect by SSH)` }] });
      }
      return undefined;
    },
    args: (input) => {
      const takes = ansibleTakes[String(input.resource)]![String(input.action)]!;
      const { path, positional, fields, noDryRunFlag } = takes;
      const argument = positional && input[positional] !== undefined ? [String(input[positional])] : [];
      const optionFields = fields.filter((f) => f !== "vars" && f !== "diff" && f !== "variables");
      const options = ansibleOptions(input, optionFields, { environment: "env", environments: "env", groups: "group", remove_groups: "remove-group", tags: "tag", skip_tags: "skip-tag", start_at: "start-at", rules: "rule", target: "hosts" });
      const vars = [...ansibleExtraVarEntries(input.vars), ...ansibleTemplateVars(input.variables)].flatMap((entry) => (entry.startsWith("-") ? [`--var=${entry}`] : ["--var", entry]));
      const diff = input.diff === true ? ["--diff"] : [];
      // The value goes in one word: it may start with a hyphen.
      const value = input.value === undefined ? [] : [`--value=${String(input.value)}`];
      return ["ansible", ...path, ...argument, ...options, ...vars, ...diff, ...value, ...(noDryRunFlag ? [] : [input.dry_run !== false ? "--dry-run" : "--yes"])];
    },
  });

  catalog.resources.push({ uri: `${scheme}://inventory`, name: "inventory", description: "The edition inventory (items, versions, install methods) as JSON." });
  server.registerResource("inventory", `${scheme}://inventory`, { title: "Inventory", description: "The edition inventory as JSON.", mimeType: "application/json" }, async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(edition(mcpEdition(undefined, defaultEdition)).inventory, null, 2) }],
  }));
  catalog.resources.push({ uri: `${scheme}://selection`, name: "selection", description: "Items this machine selected, with the installed version and status, as JSON." });
  server.registerResource("selection", `${scheme}://selection`, { title: "Selection", description: "selection.json of this machine.", mimeType: "application/json" }, async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(withEdition(mcpEdition(undefined, defaultEdition), () => readState("selection.json", { items: [] })), null, 2) }],
  }));
}
