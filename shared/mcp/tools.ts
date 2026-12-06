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
 * | logs | last runs and the events of one (read from ~/.setupvibe/logs) |
 * | tailscale | local Tailscale client: this machine, tailnet, peers, serve |
 * | machine | system, CPU, memory, disks, network and top processes |
 *
 * The native editions add six tools from edition-operations.ts
 * (`remote_tailscale`, `wsl_distro`, `omarchy_qemu`, `omarchy_pack`,
 * `edition_skills`, `edition_ecosystem`); none of them with Desktop or Server.
 *
 * Resources: `setupvibe://inventory` (the edition inventory) and
 * `setupvibe://selection` (what this machine selected and installed, read
 * from the state of the server edition).
 */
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
import { registerEditionOperations } from "./edition-operations.ts";

/** Result of a CLI run with `--json`. */
export interface CliRun {
  exitCode: number;
  envelope: { ok: boolean; data?: unknown; error?: unknown } | undefined;
}

/** Runs the CLI with `--json` and parses the final envelope. */
export async function runCliJson(args: string[]): Promise<CliRun> {
  const proc = Bun.spawn([...selfArgv(), ...args, "--json"], { stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const stdout = await new Response(proc.stdout).text();
  const exitCode = await proc.exited;
  return { exitCode, envelope: lastEnvelope(stdout) };
}

/** Last JSON object with `ok` in the output (NDJSON events come before it). */
export function lastEnvelope(stdout: string): CliRun["envelope"] {
  const text = stdout.trim();
  try {
    const whole = JSON.parse(text);
    if (whole && typeof whole === "object" && "ok" in whole) return whole;
  } catch {
    // Not a single JSON document: look for the last envelope line.
  }
  for (const line of text.split("\n").reverse()) {
    try {
      const value = JSON.parse(line);
      if (value && typeof value === "object" && "ok" in value) return value;
    } catch {
      // Skip non-JSON lines.
    }
  }
  return undefined;
}

function reply(run: CliRun) {
  const data = { exitCode: run.exitCode, ...(run.envelope ?? { ok: false, error: "no JSON output" }) };
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }], structuredContent: data, isError: run.exitCode !== 0 };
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

/** Registers the SetupVibe tools on the MCP server. */
export function registerSetupVibeTools({ server, catalog, defaultEdition }: Registrar, runCli: (args: string[]) => Promise<CliRun> = runCliJson): void {
  const run = async (requested: EditionId | undefined, args: string[]) => {
    try {
      return reply(await runCli([mcpEdition(requested, defaultEdition), ...args]));
    } catch (error) {
      return mcpFailure(error);
    }
  };
  const read = <T>(requested: EditionId | undefined, load: (id: EditionId) => T | Promise<T>) => useMachine(requested, defaultEdition, load);
  const add = (name: string, description: string) => catalog.tools.push({ name, description });

  registerEditionOperations({ server, catalog, defaultEdition }, runCli, mcpEdition);

  add("system", "Detected system, version, architecture, WSL, headless and public IP flags, and the machine variant.");
  server.registerTool("system", { title: "Detected system", description: "Returns what SetupVibe detected about this machine.", inputSchema: { edition: editionInput }, annotations: { readOnlyHint: true } }, async ({ edition }) =>
    run(edition, ["system", "--no-update-check"]),
  );

  add("list", "Inventory items with their status on this system.");
  server.registerTool(
    "list",
    { title: "Inventory", description: "Lists inventory items with status (installed, outdated, failed, available, gui, system, init, unavailable).", inputSchema: { edition: editionInput, category: z.string().optional().describe("Only one category id.") }, annotations: { readOnlyHint: true } },
    async ({ edition, category }) => run(edition, ["list", ...(category ? ["--category", category] : [])]),
  );

  add("check", "Verifies installed items against their pinned versions.");
  server.registerTool(
    "check",
    { title: "Check items", description: "Runs each item's check. Without items, checks the selection.", inputSchema: { edition: editionInput, items: items.optional() }, annotations: { readOnlyHint: true } },
    async ({ edition, items: ids }) => run(edition, ["check", ...(ids ?? [])]),
  );

  add("install", "Installs inventory items; a dry run unless dry_run is false.");
  server.registerTool(
    "install",
    {
      title: "Install items",
      description: "Installs items and their requirements. Returns the plan when dry_run is true (default). Requires a completed init.",
      inputSchema: {
        edition: editionInput,
        items,
        dry_run: z.boolean().default(true).describe("Preview without changes. Set false to install."),
        force: z.boolean().default(false).describe("Reinstall items that already pass their check."),
        confirm_security: z.boolean().optional().describe("The user confirmed Server firewall, fail2ban and SSH changes on a graphical system."),
        external: z.boolean().default(false).describe("items holds one mise tool outside the inventory (tool or tool@version); the version is pinned in external.json."),
      },
    },
    async ({ edition, items: ids, dry_run, force, external, confirm_security }) => run(edition, [
      "install", ...(external ? ["--external"] : []), ...ids, ...(dry_run ? ["--dry-run"] : []),
      ...(force ? ["--force"] : []), ...(confirm_security ? ["--confirm-security"] : []),
    ]),
  );

  add("remove", "Removes inventory items; needs confirm: true unless it is a dry run.");
  server.registerTool(
    "remove",
    {
      title: "Remove items",
      description: "Removes items installed in the user's space. Returns the plan when dry_run is true (default). A real removal needs confirm: true, after showing the plan to the user.",
      inputSchema: {
        edition: editionInput,
        items,
        dry_run: z.boolean().default(true).describe("Preview without changes."),
        confirm: z.boolean().default(false).describe("The user confirmed the removal."),
        include_native: z.boolean().default(false).describe("Also remove system packages."),
        force: z.boolean().default(false).describe("Remove even when other selected items require it, or when init found the item on the machine before SetupVibe."),
        external: z.boolean().default(false).describe("items holds one app installed with install external."),
      },
      annotations: { destructiveHint: true },
    },
    async ({ edition, items: ids, dry_run, confirm, include_native, force, external }) => {
      if (!dry_run && !confirm) {
        const data = { exitCode: 2, ok: false, error: "Removal needs confirm: true. Show the dry-run plan to the user and ask first." };
        return { content: [{ type: "text" as const, text: JSON.stringify(data) }], structuredContent: data, isError: true };
      }
      return run(edition, ["remove", ...(external ? ["--external"] : []), ...ids, "--yes", ...(dry_run ? ["--dry-run"] : []), ...(include_native ? ["--include-native"] : []), ...(force ? ["--force"] : [])]);
    },
  );

  add("update", "Updates selected items whose pinned version changed; a dry run unless dry_run is false.");
  server.registerTool(
    "update",
    { title: "Update items", description: "Reinstalls selected items whose pinned version changed in the inventory.", inputSchema: {
      edition: editionInput,
      dry_run: z.boolean().default(true).describe("Preview without changes."),
      confirm_security: z.boolean().optional().describe("The user confirmed Server firewall, fail2ban and SSH changes on a graphical system."),
    } },
    async ({ edition, dry_run, confirm_security }) => run(edition, ["update", ...(dry_run ? ["--dry-run"] : []), ...(confirm_security ? ["--confirm-security"] : [])]),
  );

  add("health", "Only the SetupVibe findings of doctor (prerequisites, items, shell, leftovers), without the runtime checks.");
  server.registerTool("health", { title: "SetupVibe health", description: "Doctor findings for the SetupVibe installation.", inputSchema: { edition: editionInput }, annotations: { readOnlyHint: true } }, async ({ edition }) => read(edition, async (id) => {
    // The WSL host has no SetupVibe stack of its own: its health is the WSL doctor.
    if (id === "wsl") return run(id, ["doctor"]);
    // The same findings as `setupvibe doctor` and the TUI Doctor module.
    const findings = await doctorFindings();
    return json({ ok: findings.every((f) => f.level === "ok"), findings });
  }));

  add("doctor", "Runtime checks and SetupVibe findings, each with the command that fixes it; the same as setupvibe doctor.");
  server.registerTool("doctor", { title: "Doctor", description: "Runs setupvibe doctor: runtime, terminal and configuration checks plus the SetupVibe findings (prerequisites, items, shell, SetupVibe 1 leftovers, exposed containers). Read-only.", inputSchema: { edition: editionInput }, annotations: { readOnlyHint: true } }, async ({ edition }) =>
    run(edition, ["doctor"]),
  );

  add("report", "Markdown report of this machine for a GitHub issue, without secrets.");
  server.registerTool("report", { title: "Machine report", description: "Returns the report that setupvibe report prints: system, versions, selection and the last run, with secrets removed.", inputSchema: { edition: editionInput }, annotations: { readOnlyHint: true } }, async ({ edition }) =>
    run(edition, ["report"]),
  );

  add("init", "Checks requirements and installs the prerequisites; a dry run unless dry_run is false.");
  server.registerTool(
    "init",
    { title: "Init", description: "Prepara a base da edição. Em Remote, user indica a conta de trabalho e ssh_key a chave pública.", inputSchema: { edition: editionInput, user: z.string().optional(), ssh_key: z.string().optional(), nopasswd: z.boolean().optional().describe("Remote: criar uma nova conta por chave com sudo sem senha."), dry_run: z.boolean().default(true).describe("Preview without changes. Set false to run.") } },
    async ({ edition, user, ssh_key, nopasswd, dry_run }) => run(edition, ["init", ...(user ? ["--user", user] : []), ...(ssh_key ? ["--ssh-key", ssh_key] : []), ...(nopasswd ? ["--nopasswd"] : []), ...(dry_run ? ["--dry-run"] : [])]),
  );

  add("migrate", "Moves a SetupVibe 1 machine to SetupVibe 2; a dry run unless dry_run is false and confirm is true.");
  server.registerTool(
    "migrate",
    {
      title: "Migrate from SetupVibe 1",
      description: "Converts ~/.zshrc and ~/.tmux.conf from SetupVibe 1 and adopts what is installed. Returns the plan when dry_run is true (default). A real run needs confirm: true, after showing the plan to the user.",
      inputSchema: {
        edition: editionInput,
        dry_run: z.boolean().default(true).describe("Preview without changes."),
        confirm: z.boolean().default(false).describe("The user confirmed the migration."),
        remove_legacy: z.array(z.enum(["go", "rbenv", "npm-global", "nodesource", "all"])).optional().describe("SetupVibe 1 duplicates to remove in the real run."),
      },
      annotations: { destructiveHint: true },
    },
    async ({ edition, dry_run, confirm, remove_legacy }) => {
      if (!dry_run && !confirm) return json({ exitCode: 2, ok: false, error: "Migration needs confirm: true. Show the dry-run plan to the user and ask first." }, true);
      return run(edition, ["migrate", ...(dry_run ? ["--dry-run"] : []), ...(remove_legacy?.length ? ["--remove-legacy", remove_legacy.join(",")] : [])]);
    },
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

  add("tailscale", "Local Tailscale client: this machine, tailnet, peers with connection type, serve and health.");
  server.registerTool("tailscale", { title: "Tailscale", description: "Reads the local Tailscale client (tailscale status and serve), without the Tailscale API. Returns installed: false when the client is missing.", inputSchema: { edition: editionInput }, annotations: { readOnlyHint: true } }, async ({ edition }) =>
    read(edition, async () => {
      const { authUrl: _interactiveUrl, ...snapshot } = await collect();
      return json({ ok: true, ...snapshot });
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
  catalog.resources.push({ uri: `${scheme}://inventory`, name: "inventory", description: "The edition inventory (items, versions, install methods) as JSON." });
  server.registerResource("inventory", `${scheme}://inventory`, { title: "Inventory", description: "The edition inventory as JSON.", mimeType: "application/json" }, async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(edition(mcpEdition(undefined, defaultEdition)).inventory, null, 2) }],
  }));
  catalog.resources.push({ uri: `${scheme}://selection`, name: "selection", description: "Items this machine selected, with the installed version and status, as JSON." });
  server.registerResource("selection", `${scheme}://selection`, { title: "Selection", description: "selection.json of this machine.", mimeType: "application/json" }, async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(withEdition(mcpEdition(undefined, defaultEdition), () => readState("selection.json", { items: [] })), null, 2) }],
  }));
}
