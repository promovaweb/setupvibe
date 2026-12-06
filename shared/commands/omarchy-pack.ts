import { join, resolve } from "node:path";
import { omarchyPack } from "../../omarchy/packs/manifest.ts";
import { operateOmarchyPack, type PackAction } from "../../omarchy/packs/operation.ts";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command, Context } from "../core/cli/registry.ts";
import { homedir } from "../system/home.ts";

export { operateOmarchyPack, omarchyPack };
const target = [{ name: "pack", required: true, description: "Pack identifier." }];

function checkPack(ctx: Context) {
  if (ctx.args[0] !== omarchyPack.id) throw error.notFound("The available pack is promovaweb.");
}

const descriptions = {
  install: "Install the selected components.",
  update: "Update managed files that retain their installed contents.",
  remove: "Remove the selected components and restore backups.",
};

function actionCommand(action: PackAction): Command {
  return {
    exitCodes: [ExitCode.USAGE, ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PERMISSION, ExitCode.DISK_SPACE, ExitCode.LOCKED],
    name: action, arguments: target, description: descriptions[action],
    options: [
      { name: "--component", argument: { name: "ids" }, description: "Comma-separated component IDs." },
      { name: "--dry-run", description: "Show the plan and conflicts before writing." },
      ...(action === "install" ? [{ name: "--backup-existing", description: "Back up and replace existing destination files." }] : []),
    ],
    run(ctx) {
      checkPack(ctx);
      const home = homedir();
      const selection = ctx.options.component;
      const ids = typeof selection === "string" ? selection.split(",").map(id => id.trim()) : undefined;
      const selected = omarchyPack.components.filter(c => !ids || ids.includes(c.id));
      const usesData = selected.some(c => c.destination.startsWith(".local/share/"));
      const usesConfig = selected.some(c => c.destination.startsWith(".config/"));
      const dataHome = process.env.XDG_DATA_HOME;
      const configHome = process.env.XDG_CONFIG_HOME;
      if (action !== "remove" && usesConfig && configHome && resolve(configHome) !== join(home, ".config")) {
        throw error.config("The pack uses Omarchy's default ~/.config location. Check XDG_CONFIG_HOME.");
      }
      if (action !== "remove" && usesData && dataHome && resolve(dataHome) !== join(home, ".local/share")) {
        throw error.config("The pack uses Omarchy's default ~/.local/share directory. Check XDG_DATA_HOME.");
      }
      const data = operateOmarchyPack(action, {
        home, components: ids,
        dryRun: ctx.options["dry-run"] === true, backupExisting: ctx.options["backup-existing"] === true,
      });
      const lines = data.steps.map(p => `${p.id} · ${p.stage} · ~/${p.destination} · ${p.dependency}`);
      for (const c of selected) {
        if (data.steps.some(p => p.id === c.id && p.stage === "in use")) lines.push(c.usage);
      }
      if (data.blocked) lines.push("Selection blocked. Check destinations and dependencies before retrying.");
      return { data, text: lines.join("\n"), code: data.blocked ? ExitCode.CONFIG : ExitCode.SUCCESS };
    },
  };
}

export const omarchyPackCommand: Command = {
  name: "pack", exitCodes: [ExitCode.USAGE], description: "Inspect and manage the Promovaweb pack for Omarchy.",
  subcommands: [
    { name: "list", exitCodes: [], description: "List packs and their components.", run: () => ({
      data: [omarchyPack], text: `promovaweb ${omarchyPack.version} · ${omarchyPack.components.map(c => c.id).join(", ")}`,
    }) },
    { name: "show", exitCodes: [ExitCode.NOT_FOUND], arguments: target, description: "Inspect files, dependencies, authorship and license.", run(ctx) {
      checkPack(ctx);
      const { author, license, version, components } = omarchyPack;
      const details = components.map(c => `${c.id} · ${c.title} · ${c.type} · ${c.author} · ${c.license} · requires ${c.dependency}\n  ${c.files.map(f => f.source + " → ~/" + f.destination).join("\n  ")}\n  ${c.usage}`);
      return { data: omarchyPack, text: [`promovaweb ${version} · ${author} · ${license}`, ...details,
        "Activate the theme, wallpaper and plugin manually."].join("\n") };
    } },
    actionCommand("install"), actionCommand("update"), actionCommand("remove"),
  ],
};
