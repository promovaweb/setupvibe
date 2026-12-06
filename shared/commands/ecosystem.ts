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
import { skillCommand as passthrough } from "./maintenance.ts";
import { DEVELOPMENT_INVENTORY } from "../../platforms/base.ts";

export { withEcosystemInventory } from "../ecosystem/catalog.ts";

const descriptions = {
  list: "List catalog skills, revisions and destinations.",
  install: "Install a catalog skill or group.",
  update: "Update managed skills in the selected scope.",
  remove: "Remove the managed skill or group.",
};

function skillAction(action: SkillAction): Command {
  return {
    name: action, description: descriptions[action],
    exitCodes: action === "list"
      ? [ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PERMISSION, ExitCode.PARTIAL, ExitCode.UNSUPPORTED_SYSTEM]
      : [ExitCode.CONFIG, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION, ExitCode.PARTIAL, ExitCode.UNSUPPORTED_SYSTEM, ExitCode.ROOT, ExitCode.DISK_SPACE, ExitCode.LOCKED],
    arguments: [{ name: "id", required: action === "install" || action === "remove", description: "Skill ID or promovaweb/recommended group." }],
    options: [
      { name: "--agent", argument: { name: "agent", values: AGENTS }, default: "codex", description: "Agent that reads the skill." },
      { name: "--scope", argument: { name: "scope", values: SCOPES }, default: "project", description: "Current project or session user." },
      ...(action === "list" ? [] : [DRY_RUN_OPTION]),
    ],
    run: ctx => {
      const current = edition();
      const inventory = current.inventory as Inventory;
      const system = detectSystem(inventory.systems);
      requireCompatible(current.id, system);
      if (isRoot() && action !== "list" && !ctx.options["dry-run"]) throw new AppError(ExitCode.ROOT, "Run this operation in the working user's session.");
      const node = inventory.items.find(i => i.id === "node");
      const cli = inventory.items.find(i => i.id === "skills") ?? DEVELOPMENT_INVENTORY.items.find(i => i.id === "skills");
      if (!node || !cli) throw error.config("Check the node and skills items in the edition inventory.");
      const home = homedir();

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
  name: "skill", exitCodes: [ExitCode.USAGE], description: "Manage skills by agent and scope. Use -- to forward arguments to Vercel Skills.",
  subcommands: [
    ...(["list", "install", "update", "remove"] as const).map(skillAction),
    { ...passthrough, name: "vercel", hidden: true, exitCodes: [...(passthrough.exitCodes ?? []), ExitCode.UNSUPPORTED_SYSTEM], run: ctx => {
      const current = edition();
      requireCompatible(current.id, detectSystem((current.inventory as Inventory).systems));
      return passthrough.run!(ctx);
    } },
  ],
};

/** Apply before parsing: preserve raw Vercel arguments after skill --. */
export function ecosystemArgv(argv: readonly string[]): readonly string[] {
  const end = argv.indexOf("--");
  if (end < 0) return argv;
  const words = argv.slice(0, end).filter(arg => !arg.startsWith("-"));
  return words.length === 1 && words[0] === "skill"
    ? [...argv.slice(0, end), "vercel", ...argv.slice(end)]
    : argv;
}

/** Decorate the caller's edition-specific inventory command list. */
export function catalogCommands(commands: readonly Command[], detect = detectSystem): Command[] {
  return commands.map(command => {
    if (command.name !== "list" && command.name !== "install") return command;
    // install refuses an item outside the edition inventory (3) or outside the catalog (6); list returns neither.
    const extra = command.name === "install" ? [ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.UNSUPPORTED_SYSTEM] : [ExitCode.UNSUPPORTED_SYSTEM];
    return { ...command, exitCodes: [...new Set([...(command.exitCodes ?? []), ...extra])], run: async (ctx: Context) => {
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
          if (!item) throw error.config(`Item ${id} is missing from the edition inventory.`);
          const entry = resolveInstall(item, system.system!);
          if (!entry || entry.method === "unsupported") throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, entry?.reason ?? "Incompatible item.", { id, system: system.id, arch: system.arch });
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
