/** Planeja operações em IDs curados e usa o Vercel Skills em um projeto temporário. */
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { AppError, classifyFsError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { commandEnv } from "../exec/runner.ts";
import { type CatalogSkill, skillCatalog } from "./catalog.ts";
import { changeSkill, inspectSkill, type FetchSkill, type SkillDestination } from "./skill-store.ts";
import { isEdition } from "../core/app/edition.ts";
import { editionRefusal } from "../commands/edition.ts";
import type { DetectedSystem } from "../system/detect.ts";

export const AGENTS = ["codex", "claude-code", "opencode"] as const;
export const SCOPES = ["project", "user"] as const;
export type Agent = typeof AGENTS[number];
export type Scope = typeof SCOPES[number];
export type SkillAction = "list" | "install" | "update" | "remove";

export interface SkillRequest {
  action: SkillAction; id?: string; agent: Agent; scope: Scope; dryRun: boolean;
}

export interface SkillEnvironment {
  edition: string; system: DetectedSystem; project: string; home: string; state: string; claudeHome?: string;
  cliVersion: string; launcher: string[]; fetch?: FetchSkill;
}

/** Aplica a matriz ao host efetivo, inclusive quando o processo roda dentro do WSL. */
export function requireCompatible(edition: string, system: DetectedSystem): void {
  const platform = system.system === "windows" ? "win32" : system.system === "macos" ? "darwin" : "linux";
  let reason: string | undefined;
  if (edition === "wsl") reason = "Execute setupvibe remote dentro da distro escolhida.";
  else if (!isEdition(edition) || edition === "server") reason = "O catálogo requer uma edição de desenvolvimento.";
  else reason = editionRefusal(edition, system, platform);
  if (!system.system || !["x64", "arm64"].includes(system.arch) || (["windows", "omarchy"].includes(system.system) && system.arch !== "x64")) {
    reason ??= "Confira o sistema e a arquitetura.";
  }
  if (reason) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, reason, { edition, system: system.id, arch: system.arch });
}

function destination(skill: CatalogSkill, req: SkillRequest, env: SkillEnvironment): SkillDestination {
  const claude = req.agent === "claude-code";
  const configured = req.scope === "user" && claude ? env.claudeHome : undefined;
  if (configured && !isAbsolute(configured)) throw error.config("CLAUDE_CONFIG_DIR precisa ser absoluto.");
  const base = resolve(configured || (req.scope === "user" ? env.home : env.project));
  const path = configured ? join(base, "skills", skill.id) : join(base, claude ? ".claude" : ".agents", "skills", skill.id);
  const key = createHash("sha256").update(path).digest("hex");
  return { base, path, agent: req.agent, store: resolve(env.state, "ecosystem", "skills", key) };
}

/** Recusa um manifesto malformado antes de usá-lo em caminhos ou argumentos. */
function validateSkill(skill: CatalogSkill): void {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(skill.id) || !/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9.-]*$/.test(skill.source)
    || !/^[0-9a-f]{40}$/.test(skill.revision) || !/^[0-9a-f]{64}$/.test(skill.manifestHash)) {
    throw error.config("A entrada do catálogo precisa ter ID, origem, commit e SHA-256 válidos.");
  }
}

/** O agente temporário é sempre Codex para obter uma única cópia canônica do pacote. */
export function vercelArgs(skill: CatalogSkill, version: string): string[] {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw error.config("O catálogo precisa fixar a versão do CLI Vercel Skills.");
  const source = `https://github.com/${skill.source}/tree/${skill.revision}/skills/${skill.id}`;
  return ["--yes", `--package=skills@${version}`, "--", "skills", "add", source, "--skill", skill.id, "--agent", "codex", "--copy", "--yes"];
}

/** Executa argv sem shell. O cwd vazio evita aplicar arquivos de configuração do projeto de destino. */
export async function fetchVercel(argv: string[], skill: CatalogSkill, payload: string, childEnv: Record<string, string> = {}): Promise<void> {
  const work = mkdtempSync(join(tmpdir(), "setupvibe-skills-"));
  try {
    const project = join(work, "project");
    mkdirSync(project);
    const env = commandEnv({ argv, env: {
      DISABLE_TELEMETRY: "1", DO_NOT_TRACK: "1", GIT_TERMINAL_PROMPT: "0",
      SKILLS_NO_TELEMETRY: "1", npm_config_registry: "https://registry.npmjs.org/", ...childEnv,
    } });
    const child = Bun.spawn(argv, { cwd: project, env, stdin: "ignore", stdout: "ignore", stderr: "pipe", timeout: 120_000 });
    const [code, stderr] = await Promise.all([child.exited, new Response(child.stderr).text()]);
    if (code) {
      if (/unable to find|not installed|not found|not recognized/i.test(stderr) && /mise|node|npx/i.test(stderr)) {
        throw error.notFound("Confira a instalação de Node e npx pelo mise da edição.");
      }
      throw error.network(`Vercel Skills falhou ao obter ${skill.id} (código ${code}).`, { timeout: child.signalCode === "SIGTERM" });
    }
    const result = join(project, ".agents", "skills", skill.id);
    cpSync(result, payload, { recursive: true, errorOnExist: true, force: false, verbatimSymlinks: true });
  } finally { rmSync(work, { recursive: true, force: true }); }
}

/** Lista também o caminho atingido e o estado verificado de cada item. Consultas e planos não escrevem. */
export async function operateSkills(req: SkillRequest, env: SkillEnvironment, catalog: readonly CatalogSkill[] = skillCatalog) {
  requireCompatible(env.edition, env.system);
  if (!AGENTS.includes(req.agent) || !SCOPES.includes(req.scope)) throw error.usage("Agente ou escopo inválido.");
  if ((req.action === "install" || req.action === "remove") && !req.id) throw error.usage("Informe o ID da skill ou do grupo.");
  const selection = req.id === undefined ? catalog : catalog.filter(s => s.id === req.id || s.group === req.id);
  if (!selection.length) throw error.notFound("ID de skill ou grupo ausente do catálogo.");
  selection.forEach(validateSkill);
  const results: Array<CatalogSkill & { target: string; status: string; changes?: boolean; owners?: string[]; effect?: string; argv?: string[]; error?: string; code?: ExitCode }> = [];
  for (const skill of selection) {
    const target = destination(skill, req, env);
    const item = { ...skill, target: target.path };
    try {
      const { status, receipt } = inspectSkill(target, skill);
      const owners = receipt?.agents ?? [];
      const claimed = owners.includes(req.agent);
      if (req.action === "list") { results.push({ ...item, status, owners }); continue; }
      if (req.action === "update" && req.id === undefined && !claimed && status !== "modificada") continue;
      if (status === "modificada" || status === "externa") throw error.config(`Cópia ${status} preservada em ${target.path}.`);
      if (req.action === "update" && !claimed && req.id === skill.id) throw error.notFound(`A skill ${skill.id} ainda não foi instalada.`);
      const fetchNeeded = (req.action === "install" && status !== "instalada") || (req.action === "update" && claimed && status === "desatualizada");
      const argv = fetchNeeded ? [...env.launcher, ...vercelArgs(skill, env.cliVersion)] : undefined;
      let effect: string | undefined;
      if (argv) effect = "publicar revisão";
      else if (req.action === "install" && !claimed) effect = "registrar agente no recibo";
      else if (req.action === "remove" && claimed) effect = owners.length > 1 ? "retirar agente do recibo" : "remover link e geração";
      const changes = effect !== undefined;
      if (!req.dryRun && changes) {
        const fetch: FetchSkill = env.fetch ?? ((s, path) => {
          if (!env.launcher[0] || !Bun.which(env.launcher[0])) throw error.notFound(`Prepare o mise com setupvibe ${env.edition} init e instale Node com setupvibe ${env.edition} install node.`);
          return fetchVercel([...env.launcher, ...vercelArgs(s, env.cliVersion)], s, path);
        });
        await changeSkill(target, skill, req.action, fetch);
      }
      const after = req.dryRun ? { status, receipt } : inspectSkill(target, skill);
      results.push({ ...item, status: after.status, owners: after.receipt?.agents ?? [], changes, effect, argv });
    } catch (cause) {
      const e = classifyFsError(cause, ExitCode.CONFIG, `Falha ao operar ${skill.id}`);
      results.push({ ...item, status: "falha", error: e.message, code: e.code });
    }
  }
  const failed = results.filter(r => r.code !== undefined);
  const code = failed.length === 0 ? ExitCode.SUCCESS : results.length === 1 ? failed[0]!.code! : ExitCode.PARTIAL;
  return { code, data: { edition: env.edition, scope: req.scope, agent: req.agent, action: req.action, dryRun: req.dryRun, results },
    text: results.map(r => `${r.id}  ${r.status}  ${r.target}${r.error ? "  " + r.error : ""}${req.dryRun && r.changes ? "  → " + (r.argv?.join(" ") ?? r.effect) : ""}`).join("\n") || "Nenhuma skill gerenciada neste escopo." };
}
