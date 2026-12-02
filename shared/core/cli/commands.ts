/**
 * Root of the command registry.
 *
 * Imports each command from `commands/` and builds the tree. To add a new
 * command, import it and append it to `subcommands`. The order defines the
 * display order in `--help` and in the OpenCLI description.
 */
import { manifest } from "../app/manifest.ts";
import { aboutCommand } from "./commands/about.ts";
import { configCommand } from "./commands/config.ts";
import { credentialsCommand } from "./commands/credentials.ts";
import { mcpCommand } from "./commands/mcp.ts";
import { createSkillCommand } from "./commands/skill.ts";
import { tuiCommand } from "./commands/tui.ts";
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
  get subcommands() { return [editionCommand, tuiCommand, systemCommand, manifest.edition === "remote" ? remoteInitCommand : initCommand, autoCommand, ...(manifest.edition === "remote" ? [remoteTailscaleCommand] : []), ...inventoryCommands(), checkCommand, shellCommand, ...(manifest.edition === "omarchy" ? [] : [migrateCommand]), upgradeCommand, skillCommand, reportCommand, selfCommand, sshCommand, userCommand, ...(["desktop", "server"].includes(manifest.edition) ? [securityCommand] : []), ...(manifest.edition === "server" ? [swarmCommand] : []), aboutCommand, configCommand, credentialsCommand, mcpCommand, createSkillCommand(() => root), doctorCommand, createCompletionCommand(() => root)]; },
  examples: [
    `${manifest.bin}`,
    `${manifest.bin} system`,
    `${manifest.bin} init --dry-run`,
    `${manifest.bin} auto --profile essencial --dry-run`,
    `${manifest.bin} list --category ai`,
    `${manifest.bin} install docker node`,
    `${manifest.bin} doctor --fix`,
    `${manifest.bin} migrate --dry-run`,
    `${manifest.bin} mcp`,
    `${manifest.bin} --skill`,
  ],
};
