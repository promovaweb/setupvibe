/**
 * MCP tools of the native editions (spec 0023, batch 6).
 *
 * Every call runs the same non-interactive CLI as the terminal, with `--json`.
 * Writes start from `dry_run: true`, which runs the action's own `--dry-run`
 * and returns its plan. Applying needs `dry_run: false` and `confirm: true`;
 * removing a WSL distribution or a QEMU VM also needs `confirm_name` equal to
 * the name. None of these tools is registered when the server starts with
 * `linux` or `server`.
 *
 * | Tool | Editions | CLI |
 * | --- | --- | --- |
 * | `remote_tailscale` | remote | `tailscale status`, `netcheck`, `serve list`, `serve add`, `serve remove` |
 * | `wsl_distro` | windows, wsl | `doctor`, `init`, `distro <action>` of the WSL edition |
 * | `omarchy_qemu` | omarchy | `qemu doctor`, `init`, `iso list`, `iso fetch`, `vm <action>` |
 * | `omarchy_pack` | omarchy | `pack list`, `show`, `install`, `update`, `remove` |
 * | `edition_skills` | remote, macos, windows, omarchy | `skill list`, `install`, `update`, `remove` |
 * | `edition_ecosystem` | remote, macos, windows, omarchy | `list --category=promovaweb`, `install <id>` |
 *
 * WSL and QEMU actions whose entry in `VIRTUAL_ACTIONS` has no `--dry-run`
 * (`distro start`, `stop`, `export`) return a plan built here, in the same
 * format, without running anything.
 */
import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { edition as editionDefinition, type EditionId } from "../core/app/edition.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode, exitCodeName } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import type { Registrar } from "../core/mcp/server.ts";
import { editionRefusal } from "../commands/edition.ts";
import { VIRTUAL_ACTIONS, type VirtualProvider } from "../commands/virtualization.ts";
import { omarchyPack } from "../../omarchy/packs/manifest.ts";
import { skillCatalog, toolCatalog } from "../ecosystem/catalog.ts";
import { AGENTS, SCOPES } from "../ecosystem/skills.ts";
import { isoPattern } from "../virtualization/iso.ts";
import { USER_NAME } from "../users/create.ts";
import { detectSystem } from "../system/detect.ts";
import type { Inventory } from "../inventory.ts";
import type { CliRun } from "./tools.ts";

const obj = z.strictObject;
const action = z.literal;
const mode = {
  dry_run: z.boolean().default(true).describe("Return the plan without changes (default). Set false to apply."),
  confirm: z.boolean().default(false).describe("The user saw the dry-run plan and confirmed this operation and target."),
};
const nameWsl = z.string().regex(/^[\p{L}\p{N}][\p{L}\p{N}_. -]{0,127}$/u).refine(s => s.trim() === s, "No leading or trailing spaces.").describe("WSL distribution name.");
const nameVm = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/).describe("VM name.");
const port = z.number().int().min(1).max(65535);
const winPath = z.string().regex(/^[A-Za-z]:[\\/][^\x00-\x1f\x7f"*?<>|:]+$/).describe("Absolute path on a Windows drive.");
const unixPath = z.string().regex(/^\/[^\x00-\x1f\x7f]+$/).describe("Absolute path on this machine.");
const user = z.string().regex(USER_NAME).describe("Personal Linux login in the guest.");
const route = z.string().regex(/^\/(?:[A-Za-z0-9_~-]+(?:\/[A-Za-z0-9_~-]+)*\/?)?$/).describe("Private route, such as / or /app.");
const DEV_EDITIONS = ["remote", "macos", "windows", "omarchy"] as const;
const listedSkill = z.enum([...new Set(skillCatalog.flatMap(s => [s.id, s.group]))] as [string, ...string[]]).describe("Catalog skill ID or group (promovaweb, recommended).");
const skillTarget = {
  agent: z.enum(AGENTS).default("codex").describe("Agent that reads the skill."),
  scope: z.enum(SCOPES).default("project").describe("Current project or the session user."),
};
const componentIds = omarchyPack.components.map(c => c.id) as [string, ...string[]];
const components = z.array(z.enum(componentIds)).min(1).max(componentIds.length).optional().describe("Pack component IDs; all of them when left out.");

export const remoteOperation = z.discriminatedUnion("action", [
  obj({ action: z.enum(["status", "netcheck", "serve_list"]) }),
  obj({ action: action("serve_add"), path: route.default("/"), port: port.describe("HTTP port on the loopback."), http: z.boolean().optional().describe("HTTP on port 80 instead of HTTPS on 443."), ...mode }),
  obj({ action: action("serve_remove"), path: route, http: z.boolean().optional().describe("The route listens on HTTP port 80."), ...mode }),
]);
export const wslOperation = z.discriminatedUnion("action", [
  obj({ action: action("doctor") }),
  obj({ action: action("list"), available: z.boolean().optional().describe("Query the online catalog.") }),
  obj({ action: action("status"), name: nameWsl }),
  obj({ action: action("init"), name: nameWsl.optional(), ...mode }),
  obj({ action: z.enum(["install", "start", "stop"]), name: nameWsl, ...mode }),
  obj({ action: action("export"), name: nameWsl, file: winPath, ...mode }),
  obj({ action: action("import"), name: nameWsl, file: winPath, dir: winPath, ...mode }),
  obj({ action: action("provision"), name: nameWsl, user, ssh_key: winPath.optional().describe("Public key file on a Windows drive."), nopasswd: z.boolean().optional(), ...mode }),
  obj({ action: action("remove"), name: nameWsl, confirm_name: nameWsl.optional().describe("Repeat the exact name to remove it."), ...mode }),
]);
export const qemuOperation = z.discriminatedUnion("action", [
  obj({ action: z.enum(["doctor", "iso_list", "vm_list"]) }),
  obj({ action: z.enum(["init", "iso_fetch"]), ...mode }),
  obj({ action: action("status"), name: nameVm }),
  obj({ action: action("create"), name: nameVm, iso: z.union([action("debian"), z.string().regex(isoPattern)]).optional(),
    cpus: z.number().int().min(1).max(256).optional(), memory_mib: z.number().int().min(512).max(1048576).optional(),
    disk_gib: z.number().int().min(2).max(65536).optional(), ssh_port: port.min(1024).optional(), ...mode }),
  obj({ action: z.enum(["start", "stop", "eject"]), name: nameVm, ...mode }),
  obj({ action: action("provision"), name: nameVm, user, host_key_file: unixPath.optional().describe("SSH host public key file read on the VM console."),
    identity_file: unixPath.optional(), ...mode }),
  obj({ action: action("rekey"), name: nameVm, host_key_file: unixPath.describe("New SSH host public key file read on the VM console."),
    confirm_name: nameVm.optional().describe("Repeat the exact name to replace the pinned key."), ...mode }),
  obj({ action: action("remove"), name: nameVm, confirm_name: nameVm.optional().describe("Repeat the exact name to remove it."),
    delete_disk: z.boolean().default(false), ...mode }),
]);
export const packOperation = z.discriminatedUnion("action", [
  obj({ action: z.enum(["list", "show"]) }),
  obj({ action: action("install"), components, backup_existing: z.boolean().optional().describe("Back up and replace existing destination files."), ...mode }),
  obj({ action: z.enum(["update", "remove"]), components, ...mode }),
]);
export const skillOperation = z.discriminatedUnion("action", [
  obj({ action: action("list"), id: listedSkill.optional(), ...skillTarget }),
  obj({ action: z.enum(["install", "remove"]), id: listedSkill, ...skillTarget, ...mode }),
  obj({ action: action("update"), id: listedSkill.optional(), ...skillTarget, ...mode }),
]);
export const ecosystemOperation = z.discriminatedUnion("action", [
  obj({ action: action("list") }),
  obj({ action: action("install"), id: z.enum(toolCatalog.map(t => t.id) as [string, ...string[]]), ...mode }),
]);

/** CLI arguments of one operation. `virtual` names the VIRTUAL_ACTIONS entry for WSL and QEMU. */
export interface OperationPlan {
  args: string[];
  /** The action accepts `--dry-run`. */
  dryRun: boolean;
  virtual?: { provider: VirtualProvider; path: string; target: string | null };
}

type Op<T extends z.ZodType> = z.output<T>;
const withMode = (op: object): op is { dry_run: boolean; confirm: boolean } => "dry_run" in op;

function virtualPlan(provider: VirtualProvider, path: string, args: string[], target: string | null): OperationPlan {
  const entry = VIRTUAL_ACTIONS[provider][path];
  if (!entry) throw new AppError(ExitCode.USAGE, "Unknown virtualization action: " + path + ".");
  return { args, dryRun: entry.dryRun === true, virtual: { provider, path, target } };
}

export function remotePlan(op: Op<typeof remoteOperation>): OperationPlan {
  if (op.action === "status" || op.action === "netcheck") return { args: ["tailscale", op.action], dryRun: false };
  if (op.action === "serve_list") return { args: ["tailscale", "serve", "list"], dryRun: false };
  // Only serve_add and serve_remove are left; TypeScript does not narrow a member whose action is an enum.
  const serve = op as Extract<typeof op, { path: string }> & { port?: number };
  const add = serve.action === "serve_add";
  return { dryRun: true, args: ["tailscale", "serve", add ? "add" : "remove", "--path=" + serve.path,
    ...(add ? ["--port=" + serve.port] : []), ...(serve.http ? ["--http"] : [])] };
}

export function wslPlan(op: Op<typeof wslOperation>, confirmed = false): OperationPlan {
  switch (op.action) {
    case "doctor": return virtualPlan("wsl", "doctor", ["doctor"], null);
    case "init": return virtualPlan("wsl", "init", ["init", ...(op.name ? [op.name] : [])], op.name ?? "Debian");
    case "list": return virtualPlan("wsl", "distro list", ["distro", "list", ...(op.available ? ["--available"] : [])], null);
    case "export": return virtualPlan("wsl", "distro export", ["distro", "export", op.name, op.file], op.name);
    case "import": return virtualPlan("wsl", "distro import", ["distro", "import", op.name, op.file, "--dir=" + op.dir], op.name);
    case "provision": return virtualPlan("wsl", "distro provision", ["distro", "provision", op.name, "--user=" + op.user,
      ...(op.ssh_key ? ["--ssh-key=" + op.ssh_key] : []), ...(op.nopasswd ? ["--nopasswd"] : [])], op.name);
    // The dry run checks the name; the real removal passes the confirmed name.
    case "remove": return virtualPlan("wsl", "distro remove", ["distro", "remove", op.name, "--confirm=" + (confirmed ? op.confirm_name! : op.name)], op.name);
    default: return virtualPlan("wsl", "distro " + op.action, ["distro", op.action, op.name], op.name);
  }
}

export function qemuPlan(op: Op<typeof qemuOperation>, confirmed = false): OperationPlan {
  switch (op.action) {
    case "doctor": case "init": return virtualPlan("qemu", op.action, ["qemu", op.action], null);
    case "iso_list": return virtualPlan("qemu", "iso list", ["qemu", "iso", "list"], null);
    case "iso_fetch": return virtualPlan("qemu", "iso fetch", ["qemu", "iso", "fetch", "debian"], "debian");
    case "vm_list": return virtualPlan("qemu", "vm list", ["qemu", "vm", "list"], null);
    case "create": return virtualPlan("qemu", "vm create", ["qemu", "vm", "create", op.name,
      ...(op.iso ? ["--iso=" + op.iso] : []), ...(op.cpus ? ["--cpus=" + op.cpus] : []),
      ...(op.memory_mib ? ["--memory=" + op.memory_mib + "M"] : []), ...(op.disk_gib ? ["--disk=" + op.disk_gib + "G"] : []),
      ...(op.ssh_port ? ["--ssh-port=" + op.ssh_port] : [])], op.name);
    case "provision": return virtualPlan("qemu", "vm provision", ["qemu", "vm", "provision", op.name, "--user=" + op.user,
      ...(op.host_key_file ? ["--host-key=" + op.host_key_file] : []), ...(op.identity_file ? ["--identity=" + op.identity_file] : [])], op.name);
    // The dry run shows the old and the new fingerprint; the real call passes the confirmed name.
    case "rekey": return virtualPlan("qemu", "vm rekey", ["qemu", "vm", "rekey", op.name, "--host-key=" + op.host_key_file,
      "--confirm=" + (confirmed ? op.confirm_name! : op.name)], op.name);
    case "remove": return virtualPlan("qemu", "vm remove", ["qemu", "vm", "remove", op.name,
      "--confirm=" + (confirmed ? op.confirm_name! : op.name), ...(op.delete_disk ? ["--delete-disk"] : [])], op.name);
    default: return virtualPlan("qemu", "vm " + op.action, ["qemu", "vm", op.action, op.name], op.name);
  }
}

export function packPlan(op: Op<typeof packOperation>): OperationPlan {
  if (op.action === "list") return { args: ["pack", "list"], dryRun: false };
  if (op.action === "show") return { args: ["pack", "show", omarchyPack.id], dryRun: false };
  // install, update or remove; an optional key is absent after parsing, so the action decides, not the keys.
  const write = op as { action: string; components?: string[]; backup_existing?: boolean };
  return { dryRun: true, args: ["pack", write.action, omarchyPack.id, ...(write.components ? ["--component=" + write.components.join(",")] : []),
    ...(write.action === "install" && write.backup_existing ? ["--backup-existing"] : [])] };
}

export function skillPlan(op: Op<typeof skillOperation>): OperationPlan {
  return { dryRun: op.action !== "list", args: ["skill", op.action, ...(op.id ? [op.id] : []), "--agent=" + op.agent, "--scope=" + op.scope] };
}

export function ecosystemPlan(op: Op<typeof ecosystemOperation>): OperationPlan {
  return op.action === "list" ? { args: ["list", "--category=promovaweb"], dryRun: false } : { args: ["install", op.id], dryRun: true };
}

function response(data: Record<string, unknown>): CallToolResult {
  return { structuredContent: data, content: [{ type: "text", text: JSON.stringify(data, null, 2) }], isError: data.ok !== true };
}

function failure(code: number, message: string, extra: Record<string, unknown> = {}) {
  return response({ ok: false, exitCode: code, error: { code, name: exitCodeName(code), message }, ...extra });
}

/** Serve can hold free text or a proxy with credentials. Only the published address leaves through MCP. */
export function publicRoutes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(line => {
    if (typeof line !== "string") return [];
    const address = line.split(" → ")[0]!;
    if (/^service [a-zA-Z0-9:-]+$/.test(address)) return [address];
    try {
      const url = new URL(address);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return [];
      return [url.origin + url.pathname + (line.endsWith(" (Funnel)") ? " (Funnel)" : "")];
    } catch { return []; }
  });
}

function remoteData(operation: string, data: unknown) {
  if (!data || typeof data !== "object") return data;
  const record = data as Record<string, unknown>;
  if (operation === "serve_list") return { routes: publicRoutes(record.routes) };
  if (operation === "status") {
    return { installed: record.installed === true, state: record.state ?? null,
      healthCount: Array.isArray(record.health) ? record.health.length : 0, serve: publicRoutes(record.serve) };
  }
  return data;
}

/** Error message of a CLI envelope, without `details`, which may carry guest or SSH diagnostics. */
function envelopeMessage(envelope: CliRun["envelope"]) {
  const error = envelope?.error as { message?: unknown } | undefined;
  return typeof error?.message === "string" ? error.message : "The command did not return the expected result.";
}

type ResolveEdition = (requested?: EditionId, fallback?: EditionId) => EditionId;
/** Refusal of an edition on this host (Windows Server, wrong system), or undefined. */
export type EditionCheck = (id: EditionId) => string | undefined;

/** The same refusal as the CLI startup, checked before any plan is built. */
export function hostRefusal(id: EditionId): string | undefined {
  return editionRefusal(id, detectSystem((editionDefinition(id).inventory as Inventory).systems));
}

interface ToolSpec<T extends z.ZodType> {
  name: string;
  title: string;
  description: string;
  editions: readonly [EditionId, ...EditionId[]];
  /** Edition whose CLI tree runs the operation; the Windows host manages WSL through the `wsl` edition. */
  cli?: EditionId;
  operation: T;
  plan: (op: z.output<T>, confirmed: boolean) => OperationPlan;
  /** Removal of a named instance: needs `confirm_name`. */
  named?: boolean;
  /** Keep `data` of a failed envelope (the blocked plan of the pack, the skills report). */
  keepFailedData?: boolean;
}

/**
 * Registers the six tools. `runCli` and `resolveEdition` come from the main
 * registry in tools.ts; `check` is the host refusal, replaced in tests.
 */
export function registerEditionOperations(
  { server, catalog, defaultEdition }: Registrar,
  runCli: (args: string[]) => Promise<CliRun>,
  resolveEdition: ResolveEdition,
  check: EditionCheck = hostRefusal,
): void {
  // Linux and Server keep their own skill command and have neither WSL, QEMU nor the pack.
  if (defaultEdition === "linux" || defaultEdition === "server") return;

  function register<T extends z.ZodType>(spec: ToolSpec<T>) {
    if (defaultEdition && !spec.editions.includes(defaultEdition)) return;
    const input = obj({
      edition: z.enum(spec.editions).optional().describe("Edition for this request: " + spec.editions.join(", ") + ". Defaults to the edition chosen when starting MCP, then the saved one."),
      operation: spec.operation,
    });
    catalog.tools.push({ name: spec.name, description: spec.description });
    server.registerTool(spec.name, { title: spec.title, description: spec.description, inputSchema: input.shape, annotations: { destructiveHint: true } }, (async (raw: unknown) => {
      try {
        // The SDK already validated; parsing again applies the defaults when a caller hands raw arguments.
        const parsed = input.safeParse(raw);
        if (!parsed.success) return failure(ExitCode.USAGE, "Invalid input: " + parsed.error.issues.map(i => (i.path.join(".") || "input") + " " + i.message).join("; "));
        const { edition: requested, operation } = parsed.data as { edition?: EditionId; operation: z.output<T> & { action: string } };
        const id = requested ?? resolveEdition(undefined, defaultEdition);
        if (!spec.editions.includes(id)) return failure(ExitCode.USAGE, spec.name + " runs only in the " + spec.editions.join(", ") + " editions; the current one is " + id + ".", { edition: id });
        const cli = spec.cli ?? id;
        const refusal = check(cli);
        if (refusal) return failure(ExitCode.UNSUPPORTED_SYSTEM, refusal, { edition: id });
        const write = withMode(operation);
        const apply = write && operation.dry_run === false;
        if (apply) {
          if (!operation.confirm) return failure(ExitCode.USAGE, "Show the dry-run plan to the user and send confirm: true to apply.", { edition: id });
          const named = operation as { name?: string; confirm_name?: string };
          if (spec.named && (operation.action === "remove" || operation.action === "rekey") && named.confirm_name !== named.name) {
            return failure(ExitCode.USAGE, "To " + (operation.action === "rekey" ? "replace the pinned key" : "remove") + ", repeat the exact name in confirm_name.", { edition: id });
          }
        }
        const plan = spec.plan(operation, apply);
        const preview = write && !apply;
        if (preview && !plan.dryRun) {
          // No --dry-run for this action: describe what the real call runs, without running it.
          const description = plan.virtual ? VIRTUAL_ACTIONS[plan.virtual.provider][plan.virtual.path]!.description : spec.description;
          return response({ ok: true, edition: id, exitCode: 0, data: {
            dryRun: true, provider: plan.virtual?.provider ?? spec.name, action: plan.virtual?.path ?? operation.action, target: plan.virtual?.target ?? null,
            steps: [{ id: "run", description: description + " This action has no dry run; nothing ran.", argv: [manifest.bin, cli, ...plan.args] }],
          } });
        }
        const { exitCode, envelope } = await runCli([cli, ...plan.args, ...(preview ? ["--dry-run"] : [])]);
        if (!envelope?.ok || exitCode !== 0) {
          const code = exitCode || ExitCode.GENERIC_ERROR;
          return failure(code, envelopeMessage(envelope), { edition: id, ...(spec.keepFailedData && envelope?.data !== undefined ? { data: envelope.data } : {}) });
        }
        const data = spec.name === "remote_tailscale" ? remoteData(operation.action, envelope.data) : envelope.data;
        return response({ ok: true, edition: id, exitCode, ...(write ? { dryRun: preview } : {}), data });
      } catch (cause) {
        if (cause instanceof AppError) return failure(cause.code, cause.message);
        return failure(ExitCode.GENERIC_ERROR, "The edition command failed.");
      }
    }) as never);
  }

  register({ name: "remote_tailscale", title: "Remote Tailscale", editions: ["remote"], operation: remoteOperation, plan: remotePlan,
    description: "Tailscale on the Remote host: status, netcheck and private Serve routes. serve_add and serve_remove start from a dry run." });
  register({ name: "wsl_distro", title: "WSL distributions", editions: ["windows", "wsl"], cli: "wsl", operation: wslOperation, plan: wslPlan, named: true,
    description: "WSL 2 on the Windows host: doctor, init and the distro actions. Writes start from a dry run; remove also needs confirm_name." });
  register({ name: "omarchy_qemu", title: "QEMU on Omarchy", editions: ["omarchy"], operation: qemuOperation, plan: qemuPlan, named: true,
    description: "QEMU on Omarchy: doctor, init, Debian media and VMs. Writes start from a dry run; remove and rekey also need confirm_name." });
  register({ name: "omarchy_pack", title: "Omarchy pack", editions: ["omarchy"], operation: packOperation, plan: packPlan, keepFailedData: true,
    description: "Promovaweb pack on Omarchy: list, show, install, update and remove components. Writes start from a dry run." });
  register({ name: "edition_skills", title: "Catalog skills", editions: DEV_EDITIONS, operation: skillOperation, plan: skillPlan, keepFailedData: true,
    description: "Catalog skills and groups by agent and scope (project or user). Writes start from a dry run." });
  register({ name: "edition_ecosystem", title: "Promovaweb catalog", editions: DEV_EDITIONS, operation: ecosystemOperation, plan: ecosystemPlan,
    description: "Promovaweb CLI catalog of the edition and the install of one CLI. The install starts from a dry run." });
}
