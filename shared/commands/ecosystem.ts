/** Adaptadores do catálogo para o registry da CLI e os consumidores que usam o mesmo contexto. */
import { edition } from "../core/app/edition.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command, Context } from "../core/cli/registry.ts";
import { type Inventory, resolveInstall } from "../inventory.ts";
import { isRoot } from "../exec/runner.ts";
import { miseCmd } from "../install/methods.ts";
import { statePath } from "../state/store.ts";
import { detectSystem } from "../system/detect.ts";
import { homedir } from "../system/home.ts";
import { otherProjects, privateDistributionNotice, toolCatalog } from "../ecosystem/catalog.ts";
import { AGENTS, SCOPES, operateSkills, requireCompatible, type Agent, type Scope, type SkillAction } from "../ecosystem/skills.ts";
import { DRY_RUN_OPTION } from "./execute.ts";
import { inventoryCommands } from "./inventory.ts";
import { skillCommand as passthrough } from "./maintenance.ts";
import desktopInventory from "../../desktop/inventory.json" with { type: "json" };

export { withEcosystemInventory } from "../ecosystem/catalog.ts";

const descriptions = {
  list: "Lista skills, revisões e destinos do catálogo.",
  install: "Instala uma skill ou grupo do catálogo.",
  update: "Atualiza as skills gerenciadas no escopo escolhido.",
  remove: "Remove a cópia gerenciada da skill ou do grupo.",
};

function skillAction(action: SkillAction): Command {
  return {
    name: action, description: descriptions[action],
    arguments: [{ name: "id", required: action === "install" || action === "remove", description: "Skill ou grupo promovaweb/recomendadas." }],
    options: [
      { name: "--agent", argument: { name: "agente", values: AGENTS }, default: "codex", description: "Agente que lerá a skill." },
      { name: "--scope", argument: { name: "escopo", values: SCOPES }, default: "project", description: "Projeto atual ou usuário da sessão." },
      ...(action === "list" ? [] : [DRY_RUN_OPTION]),
    ],
    run: ctx => {
      const current = edition();
      const inventory = current.inventory as Inventory;
      const system = detectSystem(inventory.systems);
      requireCompatible(current.id, system);
      if (isRoot() && action !== "list" && !ctx.options["dry-run"]) throw new AppError(ExitCode.ROOT, "Execute a operação na sessão do usuário de trabalho.");
      const node = inventory.items.find(i => i.id === "node");
      const cli = inventory.items.find(i => i.id === "skills") ?? desktopInventory.items.find(i => i.id === "skills");
      if (!node || !cli) throw error.config("Confira os itens node e skills no inventário da edição.");
      const home = homedir();
      // O Omarchy já fornece Node por mise. Nas demais edições, o mise resolve o pin do inventário.
      const tools = node.version === "system" ? [] : [`node@${node.version}`];
      const launcher = [miseCmd(home, system.system!), "exec", ...tools, "--", "npx"];
      return operateSkills({
        action, id: ctx.args[0], agent: (ctx.options.agent ?? "codex") as Agent,
        scope: (ctx.options.scope ?? "project") as Scope, dryRun: !!ctx.options["dry-run"],
      }, {
        edition: current.id, system, project: process.cwd(), home, state: statePath(),
        claudeHome: process.env.CLAUDE_CONFIG_DIR, cliVersion: cli.version, launcher,
      });
    },
  };
}

export const ecosystemSkillCommand: Command = {
  name: "skill", description: "Gerencia skills por agente e escopo. Use -- para repassar argumentos ao Vercel Skills.",
  subcommands: [
    ...(["list", "install", "update", "remove"] as const).map(skillAction),
    { ...passthrough, name: "vercel", hidden: true, run: ctx => {
      const current = edition();
      requireCompatible(current.id, detectSystem((current.inventory as Inventory).systems));
      return passthrough.run!(ctx);
    } },
  ],
};

/** Aplicar antes de parse(root, argv). O parser também procura subcomandos depois de --. */
export function ecosystemArgv(argv: readonly string[]): readonly string[] {
  const end = argv.indexOf("--");
  if (end < 0) return argv;
  const words = argv.slice(0, end).filter(arg => !arg.startsWith("-"));
  return words.length === 1 && words[0] === "skill"
    ? [...argv.slice(0, end), "vercel", ...argv.slice(end)]
    : argv;
}

/** Conserva o pipeline nativo de dependências, seleção persistente, checks e atualização. */
export function catalogCommands(commands: readonly Command[] = inventoryCommands, detect = detectSystem): Command[] {
  return commands.map(command => {
    if (command.name !== "list" && command.name !== "install") return command;
    return { ...command, run: async (ctx: Context) => {
      const current = edition();
      const inventory = current.inventory as Inventory;
      if (command.name === "list" && ctx.options.category === "promovaweb") {
        requireCompatible(current.id, detect(inventory.systems));
      }
      if (command.name === "install" && !ctx.options.external) {
        for (const id of ctx.args) {
          const excluded = otherProjects.find(row => row.ids.includes(id));
          if (excluded) throw error.notFound(excluded.reason, { id });
          if (!toolCatalog.some(t => t.id === id)) continue;
          const system = detect(inventory.systems);
          requireCompatible(current.id, system);
          const item = inventory.items.find(i => i.id === id);
          if (!item) throw error.config(`Falta registrar o item ${id} no inventário da edição.`);
          const entry = resolveInstall(item, system.system!);
          if (!entry || entry.method === "unsupported") throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, entry?.reason ?? "Item incompatível.", { id, system: system.id, arch: system.arch });
        }
      }
      const result = await command.run!(ctx);
      if (command.name !== "list" || ctx.options.category !== "promovaweb" || result.code) return result;
      const classified = otherProjects.map(p => `${p.ids.join(", ")}  ${p.kind}  ${p.reason}`).join("\n");
      const text = typeof result.text === "string" ? result.text : result.text();
      return { ...result, data: { ...result.data as object, projects: otherProjects, distributions: toolCatalog, notice: privateDistributionNotice }, text: [text, classified, privateDistributionNotice].filter(Boolean).join("\n") };
    } };
  });
}
