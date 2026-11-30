import { nativeHostCommands } from "../../../platforms/native/index.ts";
import { catalogCommands, ecosystemSkillCommand } from "../../commands/ecosystem.ts";
import { omarchyPackCommand } from "../../commands/omarchy-pack.ts";
/**
 * Root of the command registry.
 *
 * Imports each command from `commands/` and builds the tree. To add a new
 * command, import it and append it to `subcommands`. The order defines the
 * display order in `--help` and in the OpenCLI description.
 */
import { edition } from "../app/edition.ts";
import { manifest } from "../app/manifest.ts";
import { aboutCommand } from "./commands/about.ts";
import { configCommand } from "./commands/config.ts";
import { credentialsCommand } from "./commands/credentials.ts";
import { mcpCommand } from "./commands/mcp.ts";
import { createSkillCommand } from "./commands/skill.ts";
import { createTuiCommand } from "./commands/tui.ts";
import { doctorCommand, skillCommand, upgradeCommand, reportCommand, selfCommand, sshCommand } from "../../commands/maintenance.ts";
import { createCompletionCommand } from "./commands/completion.ts";
import { systemCommand } from "../../commands/system.ts";
import { remoteTailscaleCommand } from "../../commands/remote-tailscale.ts";
import { remoteInitCommand } from "../../commands/remote-init.ts";
import { initCommand } from "../../commands/init.ts";
import { userCommand } from "../../commands/user.ts";
import { securityCommand } from "../../commands/security.ts";
import { autoCommand } from "../../commands/auto.ts";
import { checkCommand } from "../../commands/check.ts";
import { inventoryCommands } from "../../commands/inventory.ts";
import { shellCommand } from "../../commands/shell.ts";
import { swarmCommand } from "../../commands/swarm.ts";
import { migrateCommand } from "../../commands/migrate.ts";
import { wslHostCommands } from "../../../platforms/wsl-commands.ts";
import { qemuCommand } from "../../commands/virtualization.ts";
import { editionCommand } from "../../commands/edition.ts";
import type { Command } from "./registry.ts";

export const root: Command = {
  name: manifest.bin,
  get description() { return manifest.description; },
  get subcommands() {
    const { id, capabilities } = edition();
    const curated = ["remote", "macos", "windows", "omarchy"].includes(id);
    const common = [editionCommand, createTuiCommand(id), systemCommand, aboutCommand, credentialsCommand,
      mcpCommand, createSkillCommand(() => root), createCompletionCommand(() => root), upgradeCommand, reportCommand];
    if (id === "wsl") {
      const settings = { ...configCommand, subcommands: configCommand.subcommands?.filter(cmd => !["import", "export"].includes(cmd.name)) };
      return [...common, settings, ...wslHostCommands];
    }
    const commands = [
      ...common, configCommand, id === "remote" ? remoteInitCommand : initCommand, autoCommand,
      ...(curated ? catalogCommands() : inventoryCommands), checkCommand, doctorCommand, curated ? ecosystemSkillCommand : skillCommand, selfCommand, sshCommand,
      ...(capabilities.includes("shell") ? [shellCommand] : []),
      ...(capabilities.includes("user") ? [userCommand] : []),
      ...(capabilities.includes("migrate") ? [migrateCommand] : []),
      ...(capabilities.includes("security") ? [securityCommand] : []),
      ...(capabilities.includes("qemu") ? [qemuCommand, omarchyPackCommand] : []),
      ...(capabilities.includes("tailscale-serve") ? [remoteTailscaleCommand] : []),
      ...(capabilities.includes("swarm") ? [swarmCommand] : []),
    ];
    if (id !== "macos" && id !== "windows") return commands;
    const overrides = new Map(nativeHostCommands(id).map(cmd => [cmd.name, cmd]));
    return commands.map(cmd => overrides.get(cmd.name) ?? cmd);
  },
  get examples() {
    if (manifest.edition === "wsl") return [
      `${manifest.bin} system`, `${manifest.bin} tui`, `${manifest.bin} mcp --list --json`, `${manifest.bin} --skill reference`,
    ];
    return [
      `${manifest.bin}`,
      `${manifest.bin} system`,
      `${manifest.bin} init --dry-run`,
      `${manifest.bin} auto --profile essencial --dry-run`,
      `${manifest.bin} list`,
      `${manifest.bin} install node`,
      `${manifest.bin} doctor --fix`,
      ...(manifest.edition === "omarchy" ? [] : [`${manifest.bin} migrate --dry-run`]),
      `${manifest.bin} mcp`,
      `${manifest.bin} --skill`,
    ];
  },
};
