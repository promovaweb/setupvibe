/**
 * Shared contract of WSL on Windows and QEMU on Omarchy for the CLI, the TUI
 * and the MCP server.
 *
 * One table describes every action: arguments, options, required options,
 * exit codes and whether it accepts `--dry-run`. The commands are built from
 * it, and `executeVirtual` checks the same table before calling a provider,
 * so the TUI and the MCP tools get the same validation as the CLI.
 */
import type { ArgumentDefinition, Command, Options, OptionDefinition, Result } from "../core/cli/registry.ts";
import { AppError, classifyFsError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { ZodError } from "zod";
import { qemuAction } from "../virtualization/qemu.ts";
import { wslAction } from "../virtualization/wsl.ts";
import { virtualHost, type VirtualHost } from "../virtualization/host.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

export type VirtualProvider = "wsl" | "qemu";

/** One action of a provider. `required` lists options the parser and `executeVirtual` demand. */
interface Entry {
  description: string;
  args?: readonly ArgumentDefinition[];
  opts?: readonly string[];
  required?: readonly string[];
  /** Accepts `--dry-run`, which returns the plan without writing. */
  dryRun?: boolean;
  tty?: boolean;
  exitCodes: readonly ExitCode[];
  examples?: readonly string[];
}

const { CONFIG, CREDENTIALS, NOT_FOUND, PERMISSION, NO_TTY, PARTIAL, UNSUPPORTED_SYSTEM, DISK_SPACE, REBOOT_PENDING, LOCKED } = ExitCode;
/** Codes the Remote edition may return inside the guest; `provision` passes them through. */
const GUEST_CODES = [ExitCode.ROOT, ExitCode.SUDO_PASSWORD, ExitCode.NETWORK_OR_API, ExitCode.INTERRUPTED] as const;
const read = [CONFIG, NOT_FOUND, UNSUPPORTED_SYSTEM] as const;
const write = [...read, LOCKED] as const;

const distroArg: ArgumentDefinition = { name: "name", description: "WSL distribution name.", required: true };
const fileArg: ArgumentDefinition = { name: "file", description: "Absolute path of the export file on a Windows drive.", required: true };
const vmArg: ArgumentDefinition = { name: "name", description: "VM name: up to 40 letters, digits, hyphens or underscores.", required: true };
const bin = manifest.bin;

/** Action table. Keys are the command path below the provider root. */
export const VIRTUAL_ACTIONS: Record<VirtualProvider, Record<string, Entry>> = {
  wsl: {
    doctor: { description: "Check Windows, virtualization, the WSL backend and pending restarts.", exitCodes: read },
    init: { description: "Enable WSL 2 and create or adopt the Debian distribution.", dryRun: true,
      args: [{ name: "name", description: "Distribution name. Default: Debian." }],
      exitCodes: [...write, PERMISSION, PARTIAL, REBOOT_PENDING],
      examples: [`${bin} init --dry-run`, `${bin} init`] },
    "distro list": { description: "List registered distributions or the images offered online.", opts: ["available"], exitCodes: read },
    "distro install": { description: "Install Debian or adopt the Debian distribution with this name.", args: [distroArg], dryRun: true,
      exitCodes: [...write, PARTIAL, REBOOT_PENDING] },
    "distro status": { description: "Show the registration and the guest state.", args: [distroArg], exitCodes: read },
    "distro start": { description: "Start the distribution.", args: [distroArg], exitCodes: write },
    "distro stop": { description: "Shut the distribution down.", args: [distroArg], exitCodes: write },
    "distro shell": { description: "Open a terminal in the distribution.", args: [distroArg], tty: true, exitCodes: [...read, NO_TTY] },
    "distro provision": { description: "Prepare the Remote edition inside the Debian distribution.", args: [distroArg], dryRun: true,
      opts: ["user", "ssh-key", "nopasswd"], required: ["user"], exitCodes: [...write, PERMISSION, PARTIAL, ...GUEST_CODES],
      examples: [`${bin} distro provision Debian --user ana --dry-run`] },
    "distro export": { description: "Export the distribution to a new file.", args: [distroArg, fileArg], exitCodes: [...write, PERMISSION] },
    "distro import": { description: "Import an export file as a new WSL 2 distribution.", args: [distroArg, fileArg], dryRun: true,
      opts: ["dir"], required: ["dir"], exitCodes: [...write, PERMISSION] },
    "distro remove": { description: "Unregister the distribution and erase its data after confirmation.", args: [distroArg], dryRun: true,
      opts: ["confirm"], required: ["confirm"], exitCodes: write,
      examples: [`${bin} distro remove Debian --confirm Debian --dry-run`] },
  },
  qemu: {
    doctor: { description: "Check KVM, the required programs, memory and disk.", exitCodes: [CONFIG, UNSUPPORTED_SYSTEM] },
    init: { description: "Install the virtualization programs and check KVM.", dryRun: true, exitCodes: [...write, PARTIAL] },
    "iso list": { description: "List the cached Debian media.", exitCodes: [CONFIG, UNSUPPORTED_SYSTEM] },
    "iso fetch": { description: "Download the Debian netinst image and verify its signature and SHA-256.", dryRun: true,
      args: [{ name: "medium", description: "Medium from the catalog.", required: true, values: ["debian"] }],
      exitCodes: [...write, DISK_SPACE], examples: [`${bin} qemu iso fetch debian --dry-run`] },
    "vm list": { description: "List the active definitions and the state of each VM.", exitCodes: read },
    "vm status": { description: "Show the process, the medium, the SSH port and the disk.", args: [vmArg], exitCodes: read },
    "vm create": { description: "Create a definition with a persistent disk.", args: [vmArg], dryRun: true,
      opts: ["iso", "cpus", "memory", "disk", "ssh-port"], exitCodes: [...write, DISK_SPACE],
      examples: [`${bin} qemu vm create dev --memory 4G --disk 30G --dry-run`] },
    "vm start": { description: "Start QEMU with KVM and a private network.", args: [vmArg], dryRun: true, exitCodes: [...write, PERMISSION] },
    "vm stop": { description: "Request an ACPI shutdown and check that the process exits.", args: [vmArg], dryRun: true, exitCodes: [...write, PARTIAL] },
    "vm eject": { description: "Remove the medium from the definition for the next boot.", args: [vmArg], dryRun: true, exitCodes: write },
    "vm console": { description: "Open the graphical console through the private socket.", args: [vmArg], tty: true, exitCodes: [...read, NO_TTY] },
    "vm provision": { description: "Check the pinned SSH host identity and prepare the Remote edition in the guest.", args: [vmArg], dryRun: true,
      opts: ["user", "host-key", "identity"], required: ["user"], exitCodes: [...write, CREDENTIALS, PERMISSION, PARTIAL, ...GUEST_CODES],
      examples: [`${bin} qemu vm provision dev --user ana --host-key /path/ssh_host_ed25519_key.pub --dry-run`] },
    "vm rekey": { description: "Replace the SSH host key pinned for the VM after showing the old and the new fingerprint.", args: [vmArg], dryRun: true,
      opts: ["host-key", "confirm"], required: ["host-key", "confirm"], exitCodes: write,
      examples: [`${bin} qemu vm rekey dev --host-key /path/ssh_host_ed25519_key.pub --confirm dev --dry-run`] },
    "vm remove": { description: "Remove the definition; the disk is kept unless --delete-disk is given.", args: [vmArg], dryRun: true,
      opts: ["confirm", "delete-disk"], required: ["confirm"], exitCodes: write,
      examples: [`${bin} qemu vm remove dev --confirm dev --dry-run`] },
  },
};

const flags = new Set(["available", "nopasswd", "delete-disk", "dry-run"]);
const labels: Record<string, { description: string; value?: string }> = {
  available: { description: "Query the online catalog." },
  user: { description: "Personal Linux login in the guest.", value: "login" },
  "ssh-key": { description: "User public key, or the path of its file.", value: "key-or-file" },
  nopasswd: { description: "Grant passwordless sudo while preparing the Remote edition." },
  confirm: { description: "Exact name of the target to remove.", value: "name" },
  dir: { description: "Empty Windows folder for the imported disk.", value: "folder" },
  iso: { description: "Cached ISO id. Default: the newest Debian medium.", value: "iso" },
  cpus: { description: "Number of virtual CPUs. Default: 2.", value: "count" },
  memory: { description: "Memory, for example 4G or 2048M. Default: 4G.", value: "size" },
  disk: { description: "Disk size, for example 30G. Default: 30G.", value: "size" },
  "ssh-port": { description: "Loopback port forwarded to the guest SSH. Default: the first free port from 2222.", value: "port" },
  "delete-disk": { description: "Delete the VM disk too." },
  "host-key": { description: "SSH host public key read on the VM console, or the path of the public key file.", value: "key-or-file" },
  identity: { description: "Local SSH identity file.", value: "file" },
};

/** Options accepted by one action, `dry-run` included when the action supports it. */
function accepted(spec: Entry) {
  return [...(spec.opts ?? []), ...(spec.dryRun ? ["dry-run"] : [])];
}

/**
 * Runs one action. `path` is relative to the provider and `args` are literal
 * values. MCP and `--json` pass `interactive=false`. Unknown actions,
 * arguments and options throw USAGE (2) before the host is touched.
 */
export async function executeVirtual(provider: VirtualProvider, path: string[], args: string[] = [], options: Options = {},
  context: { interactive?: boolean; host?: VirtualHost } = {}): Promise<Result> {
  if (!Object.hasOwn(VIRTUAL_ACTIONS, provider) || !Array.isArray(path) || !path.every(p => typeof p === "string" && /^[a-z]+$/.test(p))) throw error.usage("Invalid virtualization path.");
  const action = path.join(" "), routes = VIRTUAL_ACTIONS[provider];
  if (!Object.hasOwn(routes, action)) throw error.usage("Unknown virtualization action.");
  const spec = routes[action]!, defs = spec.args ?? [];
  const minimum = defs.filter(a => a.required).length;
  if (!Array.isArray(args) || args.length > defs.length || args.length < minimum ||
      !args.every(a => typeof a === "string" && a.length && !/[\x00-\x1f\x7f]/.test(a))) throw error.usage("Check the arguments of " + action + ".");
  defs.forEach((def, i) => { if (def.values && args[i] !== undefined && !def.values.includes(args[i]!)) throw error.usage("Invalid value for <" + def.name + ">."); });
  const allowed = accepted(spec);
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined) continue;
    if (!allowed.includes(key)) throw error.usage("Invalid option for " + action + ": --" + key);
    if (flags.has(key) ? typeof value !== "boolean" : typeof value !== "string" || !value.trim() || /[\x00-\x1f\x7f]/.test(value)) throw error.usage("Invalid value for --" + key);
  }
  for (const key of spec.required ?? []) if (options[key] === undefined) throw error.usage("Missing required option: --" + key + ".", { option: "--" + key });
  if (spec.tty && !context.interactive) throw error.noTty("This operation requires an interactive session.");
  try {
    const host = context.host ?? virtualHost();
    const run = provider === "wsl" ? wslAction : qemuAction;
    const data = await run(host, action, args, options, context.interactive === true);
    return { data, text: render(data) };
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err instanceof ZodError || err instanceof SyntaxError) throw error.config("The host data or the VM definition is invalid.");
    throw classifyFsError(err, ExitCode.CONFIG, "Virtualization operation failed");
  }
}

/** Text output: the plan as a numbered list for a dry run, JSON otherwise. */
function render(data: unknown) {
  const plan = data as { dryRun?: boolean; action?: string; target?: string | null; steps?: { description: string; argv?: string[] }[] };
  if (plan?.dryRun !== true || !Array.isArray(plan.steps)) return JSON.stringify(data, null, 2);
  const head = "Plan for " + plan.action + (plan.target ? " " + plan.target : "") + " (dry run, nothing changed):";
  if (!plan.steps.length) return head + "\n  nothing to do";
  return [head, ...plan.steps.map((s, i) => "  " + (i + 1) + ". " + s.description + (s.argv ? "\n     " + s.argv.join(" ") : ""))].join("\n");
}

function optionDefinition(key: string, spec: Entry): OptionDefinition {
  if (key === "dry-run") return DRY_RUN_OPTION;
  const label = labels[key]!;
  return { name: "--" + key, description: label.description, ...(spec.required?.includes(key) ? { required: true } : {}),
    ...(!flags.has(key) ? { argument: { name: label.value ?? key } } : {}) };
}

function commands(provider: VirtualProvider): Command[] {
  const roots: Command[] = [];
  for (const [action, spec] of Object.entries(VIRTUAL_ACTIONS[provider])) {
    const path = action.split(" ");
    const keys = accepted(spec);
    const leaf: Command = {
      name: path.at(-1)!, description: spec.description,
      ...(spec.args ? { arguments: spec.args } : {}),
      ...(keys.length ? { options: keys.map(k => optionDefinition(k, spec)) } : {}),
      exitCodes: spec.exitCodes,
      ...(spec.examples ? { examples: spec.examples } : {}),
      ...(spec.tty ? { interactive: true } : {}),
      run: ctx => executeVirtual(provider, path, ctx.args,
        Object.fromEntries(keys.map(k => [k, ctx.options[k]])),
        { interactive: ctx.interactive && !ctx.json && !ctx.mcpEdition }),
    };
    if (path.length === 1) { roots.push(leaf); continue; }
    const group = roots.find(cmd => cmd.name === path[0]);
    if (group) group.subcommands = [...group.subcommands!, leaf];
    else roots.push({ name: path[0]!, description: groupDescriptions[path[0]!] ?? spec.description, subcommands: [leaf] });
  }
  return roots;
}
const groupDescriptions: Record<string, string> = {
  distro: "Manage the WSL 2 distributions of this Windows user.",
  iso: "Debian installation media for QEMU.",
  vm: "Debian virtual machines with KVM.",
};

/** Roots `doctor`, `init` and `distro` of the WSL edition. */
export const wslCommands: Command[] = commands("wsl");
/** Root `qemu`, registered only in the Omarchy edition. */
export const qemuCommand: Command = { name: "qemu", description: "Debian virtual machines on Omarchy.", subcommands: commands("qemu") };
