/** Operações MCP das edições. Cada chamada passa pela mesma CLI não interativa usada pelo produto. */
import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { EditionId } from "../core/app/edition.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode, exitCodeName } from "../core/app/exit-codes.ts";
import type { Registrar } from "../core/mcp/server.ts";
import { packOmarchy } from "../../omarchy/packs/manifest.ts";
import { skillCatalog, toolCatalog } from "../ecosystem/catalog.ts";
import { AGENTS, SCOPES } from "../ecosystem/skills.ts";
import { isoPattern } from "../virtualization/iso.ts";
import { USER_NAME } from "../users/create.ts";
import type { CliRun } from "./tools.ts";

const obj = z.strictObject;
const action = z.literal;
const mode = {
  dry_run: z.boolean().default(true).describe("Consultar a prévia antes de aplicar."),
  confirm: z.boolean().default(false).describe("A pessoa confirmou a operação e o alvo da prévia."),
};
const nameWSL = z.string().regex(/^[\p{L}\p{N}][\p{L}\p{N}_. -]{0,127}$/u).refine(s => s.trim() === s);
const nameVM = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$/);
const port = z.number().int().min(1).max(65535);
const winPath = z.string().regex(/^[A-Za-z]:[\\/][^\x00-\x1f\x7f"*?<>|:]+$/);
const unixPath = z.string().regex(/^\/[^\x00-\x1f\x7f]+$/);
const user = z.string().regex(USER_NAME);
const route = z.string().regex(/^\/(?:[A-Za-z0-9_~-]+(?:\/[A-Za-z0-9_~-]+)*\/?)?$/);
const devEditions = ["remote", "macos", "windows", "omarchy"] as const;
const listedSkill = z.enum([...new Set(skillCatalog.flatMap(s => [s.id, s.group]))]);
const skillTarget = { agent: z.enum(AGENTS).default("codex"), scope: z.enum(SCOPES).default("project") };

const remoteOp = z.discriminatedUnion("action", [
  obj({ action: z.enum(["status", "netcheck", "serve_list"]) }),
  obj({ action: action("serve_add"), path: route.default("/"), port, http: z.boolean().optional(), ...mode }),
  obj({ action: action("serve_remove"), path: route, http: z.boolean().optional(), ...mode }),
]);
const wslOp = z.discriminatedUnion("action", [
  obj({ action: action("doctor") }),
  obj({ action: action("list"), available: z.boolean().optional() }),
  obj({ action: action("status"), name: nameWSL }),
  obj({ action: action("init"), name: nameWSL.default("Debian"), ...mode }),
  obj({ action: z.enum(["install", "start", "stop"]), name: nameWSL, ...mode }),
  obj({ action: action("export"), name: nameWSL, file: winPath, ...mode }),
  obj({ action: action("import"), name: nameWSL, file: winPath, dir: winPath, ...mode }),
  obj({ action: action("provision"), name: nameWSL, user, public_key_file: winPath.endsWith(".pub").optional(), nopasswd: z.boolean().optional(), ...mode }),
  obj({ action: action("remove"), name: nameWSL, confirm_name: nameWSL.optional(), ...mode }),
]);
const qemuOp = z.discriminatedUnion("action", [
  obj({ action: z.enum(["doctor", "iso_list", "vm_list"]) }),
  obj({ action: z.enum(["init", "iso_fetch"]), ...mode }),
  obj({ action: action("status"), name: nameVM }),
  obj({ action: action("create"), name: nameVM, iso: z.union([action("debian"), z.string().regex(isoPattern)]).optional(),
    cpus: z.number().int().min(1).max(256).optional(), memory_mib: z.number().int().min(512).max(1048576).optional(),
    disk_gib: z.number().int().min(2).max(65536).optional(), ssh_port: port.min(1024).optional(), ...mode }),
  obj({ action: z.enum(["start", "stop", "eject"]), name: nameVM, ...mode }),
  obj({ action: action("provision"), name: nameVM, user, host_key_file: unixPath.endsWith(".pub").optional(), identity_file: unixPath.optional(), ...mode }),
  obj({ action: action("remove"), name: nameVM, confirm_name: nameVM.optional(), delete_disk: z.boolean().default(false), ...mode }),
]);
const componentIds = packOmarchy.componentes.map(c => c.id);
const parts = z.array(z.enum(componentIds)).min(1).max(componentIds.length).optional();
const packOp = z.discriminatedUnion("action", [
  obj({ action: z.enum(["list", "show"]) }),
  obj({ action: action("install"), components: parts, backup_existing: z.boolean().optional(), ...mode }),
  obj({ action: z.enum(["update", "remove"]), components: parts, ...mode }),
]);
const skillOp = z.discriminatedUnion("action", [
  obj({ action: action("list"), id: listedSkill.optional(), ...skillTarget }),
  obj({ action: z.enum(["install", "remove"]), id: listedSkill, ...skillTarget, ...mode }),
  obj({ action: action("update"), id: listedSkill.optional(), ...skillTarget, ...mode }),
]);
const ecosystemOp = z.discriminatedUnion("action", [
  obj({ action: action("list") }),
  obj({ action: action("install"), id: z.enum(toolCatalog.map(t => t.id)), ...mode }),
]);

interface CommandPlan {
  args: string[];
  /** Consulta usada na prévia quando o adaptador ainda não oferece dry-run nativo. */
  inspect?: string[];
}

function remotePlan(op: z.output<typeof remoteOp>): CommandPlan {
  if (!("path" in op)) return { args: ["tailscale", ...(op.action === "serve_list" ? ["serve", "list"] : [op.action])] };
  const add = op.action === "serve_add";
  return { args: ["tailscale", "serve", add ? "add" : "remove", "--path=" + op.path,
    ...(add ? ["--port=" + op.port] : []), ...(op.http ? ["--http"] : [])] };
}

function wslPlan(op: z.output<typeof wslOp>): CommandPlan {
  if (op.action === "doctor") return { args: ["doctor"] };
  if (op.action === "init") return { args: ["init", op.name] };
  if (op.action === "list") return { args: ["distro", "list", ...(op.available ? ["--available"] : [])] };
  const args = ["distro", op.action, op.name];
  if ("file" in op) args.push(op.file);
  if ("dir" in op) args.push("--dir=" + op.dir);
  if (op.action === "provision") {
    args.push("--user=" + op.user);
    if (op.public_key_file) args.push("--ssh-key=" + op.public_key_file);
    if (op.nopasswd) args.push("--nopasswd");
  }
  if (op.action === "remove") args.push("--confirm=" + op.name);
  return { args, inspect: ["install", "import"].includes(op.action) ? ["distro", "list"] : ["distro", "status", op.name] };
}

function qemuPlan(op: z.output<typeof qemuOp>): CommandPlan {
  if (!("name" in op)) {
    switch (op.action) {
      case "doctor": case "init": return { args: ["qemu", op.action], inspect: ["qemu", "doctor"] };
      case "iso_fetch": return { args: ["qemu", "iso", "fetch", "debian"], inspect: ["qemu", "iso", "list"] };
      case "iso_list": return { args: ["qemu", "iso", "list"] };
      case "vm_list": return { args: ["qemu", "vm", "list"] };
    }
  }
  const args = ["qemu", "vm", op.action, op.name];
  if (op.action === "create") {
    if (op.iso) args.push("--iso=" + op.iso);
    if (op.cpus) args.push("--cpus=" + op.cpus);
    if (op.memory_mib) args.push("--memory=" + op.memory_mib + "M");
    if (op.disk_gib) args.push("--disk=" + op.disk_gib + "G");
    if (op.ssh_port) args.push("--ssh-port=" + op.ssh_port);
    return { args, inspect: ["qemu", "vm", "list"] };
  }
  if (op.action === "provision") {
    args.push("--user=" + op.user);
    if (op.host_key_file) args.push("--host-key=" + op.host_key_file);
    if (op.identity_file) args.push("--identity=" + op.identity_file);
  }
  if (op.action === "remove") {
    args.push("--confirm=" + op.name);
    if (op.delete_disk) args.push("--delete-disk");
  }
  return { args, inspect: ["qemu", "vm", "status", op.name] };
}

function packPlan(op: z.output<typeof packOp>): CommandPlan {
  const args = ["pack", op.action];
  if (op.action !== "list") args.push(packOmarchy.id);
  if ("components" in op && op.components) args.push("--component=" + op.components.join(","));
  if (op.action === "install" && op.backup_existing) args.push("--backup-existing");
  return { args };
}

function response(data: Record<string, unknown>): CallToolResult {
  return { structuredContent: data, content: [{ type: "text", text: JSON.stringify(data, null, 2) }], isError: !data.ok };
}

// Serve pode conter texto livre ou um proxy com credenciais. Só o endereço publicado sai pelo MCP.
function publicRoutes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(line => {
    if (typeof line !== "string") return [];
    const address = line.split(" → ")[0]!;
    if (/^service [a-zA-Z0-9-]+$/.test(address)) return [address];
    try {
      const url = new URL(address);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return [];
      return [url.origin + url.pathname + (line.endsWith(" (Funnel)") ? " (Funnel)" : "")];
    } catch { return []; }
  });
}

function remoteData(op: string, data: unknown) {
  if (!data || typeof data !== "object") return data;
  if (op === "serve_list" && "routes" in data) return { routes: publicRoutes(data.routes) };
  if (op === "status" && "state" in data) {
    return { state: data.state, installed: "installed" in data && data.installed,
      healthCount: "health" in data && Array.isArray(data.health) ? data.health.length : 0,
      serve: publicRoutes("serve" in data ? data.serve : []) };
  }
  return data;
}

type Operation = { action: string; dry_run?: boolean; confirm?: boolean; name?: string; confirm_name?: string };
type ResolveEdition = (requested?: EditionId, fallback?: EditionId) => EditionId;

/** Registra no catálogo e no servidor. Reutiliza runCliJson e mcpEdition do registro principal. */
export function registerEditionOperations(
  { server, catalog, defaultEdition }: Registrar,
  runCli: (args: string[]) => Promise<CliRun>,
  resolveEdition: ResolveEdition,
): void {
  // As edições legadas têm outro contrato para o comando skill.
  if (defaultEdition === "desktop" || defaultEdition === "server") return;
  function register<T extends z.ZodType<Operation>>(
    name: string, description: string, editions: readonly [EditionId, ...EditionId[]],
    operations: T, build: (op: z.output<T>) => CommandPlan,
  ) {
    if (defaultEdition && !editions.includes(defaultEdition) && !(name === "wsl_distro" && defaultEdition === "windows")) return;
    const schema = obj({ edition: z.enum(editions).optional(), operation: operations });
    catalog.tools.push({ name, description });
    server.registerTool(name, { description, inputSchema: schema }, async input => {
      // O SDK validou o objeto estrito. O TypeScript não resolve a chave genérica de ZodObject.
      const { edition, operation } = input as { edition?: EditionId; operation: z.output<T> };
      try {
        const id = editions.length === 1 ? editions[0] : resolveEdition(edition, defaultEdition);
        if (!editions.includes(id)) throw error.usage("Selecione uma edição compatível: " + editions.join(", ") + ".");
        if (operation.dry_run === false) {
          if (!operation.confirm) throw error.usage("Apresente a prévia à pessoa e informe confirm=true para aplicar.");
          if ((name === "wsl_distro" || name === "omarchy_qemu") && operation.action === "remove" && operation.confirm_name !== operation.name) {
            throw error.usage("Para remover, repita o nome exato da instância em confirm_name.");
          }
        }
        const { args, inspect } = build(operation);
        const preview = operation.dry_run === true;
        const selected = preview && inspect ? inspect : args;
        const result = await runCli([id, ...selected, ...(preview && !inspect ? ["--dry-run"] : [])]);
        const { envelope, exitCode } = result;
        // Diagnósticos de SSH e dos processos convidados podem incluir conteúdo privado.
        if (!envelope || !envelope.ok || exitCode !== 0) {
          return response({ ok: false, edition: id, exitCode: exitCode || ExitCode.GENERIC_ERROR,
            error: exitCode ? exitCodeName(exitCode) : "O comando não retornou o resultado esperado.",
            ...(name === "omarchy_pack" || name === "edition_skills" ? { data: envelope?.data } : {}) });
        }
        let data = name === "remote_tailscale" ? remoteData(operation.action, envelope.data) : envelope.data;
        if (preview && inspect) {
          const { confirm, confirm_name, ...parameters } = operation;
          data = { plan: parameters, current: data };
        }
        return response({ ok: true, edition: id, exitCode, data });
      } catch (cause) {
        if (cause instanceof AppError) return response({ ok: false, exitCode: cause.code, error: cause.message });
        return response({ ok: false, exitCode: ExitCode.GENERIC_ERROR, error: "Falha ao executar o comando da edição." });
      }
    });
  }
  register("remote_tailscale", "Consulta Tailscale e gerencia rotas privadas no host Remote.", ["remote"], remoteOp, remotePlan);
  register("wsl_distro", "Administra distribuições WSL 2 no host Windows. A remoção exige confirm_name.", ["wsl"], wslOp, wslPlan);
  register("omarchy_qemu", "Administra mídias Debian e VMs QEMU no Omarchy. A remoção exige confirm_name.", ["omarchy"], qemuOp, qemuPlan);
  register("omarchy_pack", "Consulta e aplica componentes do pack promovaweb no Omarchy.", ["omarchy"], packOp, packPlan);
  register("edition_skills", "Gerencia skills e grupos do catálogo no projeto ou na conta do agente.", devEditions, skillOp, op => ({
    args: ["skill", op.action, ...(op.id ? [op.id] : []), "--agent=" + op.agent, "--scope=" + op.scope],
  }));
  register("edition_ecosystem", "Consulta o catálogo Promovaweb e instala um CLI da edição.", devEditions, ecosystemOp, op => ({
    args: op.action === "list" ? ["list", "--category=promovaweb"] : ["install", op.id],
  }));
}
