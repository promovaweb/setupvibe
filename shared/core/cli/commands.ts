/**
 * Root of the command registry.
 *
 * Imports each command from `commands/` and builds the tree. To add a new
 * command, import it and append it to `subcommands`. The order defines the
 * display order in `--help` and in the OpenCLI description.
 *
 * Each edition gets the commands of its capabilities (EDITION_CAPABILITIES):
 * `shell`, `user`, `migrate`, `security`, `swarm` and the Remote
 * `tailscale` only appear where the capability exists. The WSL edition keeps
 * the common commands and adds `doctor`, `init`, `distro`, `list` and `check`
 * for the Windows host. Omarchy adds `qemu` with its `qemu` capability.
 *
 * Remote, macOS and Omarchy offer the Promovaweb catalog in `list` and
 * `install`. Those three and Windows manage skills by agent and scope with
 * the catalog `skill` command. Omarchy also gets `pack`.
 *
 * macOS and Windows replace the base development commands of the same name with the
 * native ones of `platforms/native/` (spec 0023, batch 5): `init`,
 * `doctor` and `ssh` on both; on Windows also `install`, `list`,
 * `auto`, `check`, `update` and `remove` (the last two refuse with 11)
 * and `skill` through the native npx.
 */
import { edition } from "../app/edition.ts";
import { catalogCommands, ecosystemSkillCommand } from "../../commands/ecosystem.ts";
import { omarchyPackCommand } from "../../commands/omarchy-pack.ts";
import { qemuCommand } from "../../commands/virtualization.ts";
import { wslHostCommands } from "../../../platforms/wsl-commands.ts";
import { nativeHostCommands } from "../../../platforms/native/index.ts";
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
import { editionCommand } from "../../commands/edition.ts";
import type { Command } from "./registry.ts";

export const root: Command = {
  name: manifest.bin,
  get description() { return manifest.description; },
  get subcommands() {
    const { id, capabilities } = edition();
    const has = (capability: (typeof capabilities)[number]) => capabilities.includes(capability);
    if (id === "wsl") {
      // The host keeps its settings, but the Linux stack import and export belong to the Remote edition in the distribution.
      const settings: Command = { ...configCommand, subcommands: configCommand.subcommands?.filter((cmd) => !["import", "export"].includes(cmd.name)) };
      return [editionCommand, createTuiCommand(id), systemCommand, upgradeCommand, reportCommand, aboutCommand, settings, credentialsCommand, mcpCommand, ...wslHostCommands, createSkillCommand(() => root), createCompletionCommand(() => root)];
    }
    const catalog = id === "remote" || id === "macos" || id === "omarchy";
    const catalogSkills = catalog || id === "windows";
    const commands: Command[] = [
      editionCommand, createTuiCommand(id), systemCommand, id === "remote" ? remoteInitCommand : initCommand, autoCommand,
      ...(has("tailscale-serve") ? [remoteTailscaleCommand] : []),
      ...(catalog ? catalogCommands(inventoryCommands()) : inventoryCommands()), checkCommand,
      ...(has("shell") ? [shellCommand] : []),
      ...(has("migrate") ? [migrateCommand] : []),
      upgradeCommand, catalogSkills ? ecosystemSkillCommand : skillCommand, reportCommand, selfCommand, sshCommand,
      ...(has("qemu") ? [qemuCommand, omarchyPackCommand] : []),
      ...(has("user") ? [userCommand] : []),
      ...(has("security") ? [securityCommand] : []),
      ...(has("swarm") ? [swarmCommand] : []),
      aboutCommand, configCommand, credentialsCommand, mcpCommand, createSkillCommand(() => root), doctorCommand, createCompletionCommand(() => root),
    ];
    if (id !== "macos" && id !== "windows") return commands;
    const overrides = new Map(nativeHostCommands(id).map((cmd) => [cmd.name, cmd]));
    return commands.map((cmd) => overrides.get(cmd.name) ?? cmd);
  },
  get examples() {
    if (manifest.edition === "wsl") {
      return [`${manifest.bin} system`, `${manifest.bin} tui`, `${manifest.bin} mcp --list --json`, `${manifest.bin} --skill reference`];
    }
    return [
      `${manifest.bin}`,
      `${manifest.bin} system`,
      `${manifest.bin} init --dry-run`,
      `${manifest.bin} auto --profile essencial --dry-run`,
      `${manifest.bin} list --category ai`,
      `${manifest.bin} install docker node`,
      `${manifest.bin} doctor --fix`,
      ...(edition().capabilities.includes("migrate") ? [`${manifest.bin} migrate --dry-run`] : []),
      `${manifest.bin} mcp`,
      `${manifest.bin} --skill`,
    ];
  },
};
