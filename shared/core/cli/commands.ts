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
 *
 * Remote, Server, Linux and Omarchy add `service` and the root option
 * `--service` (spec 0029, `SERVICE_EDITIONS`), and `docker` (spec 0034,
 * `DOCKER_EDITIONS`). The same four have the `proxmox` capability and command
 * (spec 0090). Every edition but Windows has `ansible` (spec 0109).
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
import { bundleCommand } from "../../commands/bundle.ts";
import { languagesCommand } from "../../commands/languages.ts";
import { shellCommand } from "../../commands/shell.ts";
import { swarmCommand } from "../../commands/swarm.ts";
import { migrateCommand } from "../../commands/migrate.ts";
import { editionCommand } from "../../commands/edition.ts";
import { hasService, SERVICE_OPTION, serviceCommand } from "../../commands/service.ts";
import { dockerCommand, hasDocker } from "../../commands/docker.ts";
import { proxmoxCommand } from "../../commands/proxmox.ts";
import { ansibleCommand } from "../../commands/ansible.ts";
import { hasMachines, machinesCommand } from "../../commands/machines.ts";
import type { Command } from "./registry.ts";
import { startupCodes } from "../../startup.ts";
import type { EditionId } from "../app/edition.ts";

/**
 * Adds to each command the codes of the startup check (11 and 12, see
 * `startupCodes`), so the help and `--opencli` declare every code a command
 * can return.
 */
function withStartupCodes(id: EditionId, commands: readonly Command[], prefix: readonly string[] = []): Command[] {
  return commands.map((command) => {
    const path = [...prefix, command.name];
    const codes = startupCodes(id, path);
    const children = command.subcommands;
    const missing = codes.filter((code) => !command.exitCodes?.includes(code));
    if (!missing.length && !children?.length) return command;
    return {
      ...command,
      ...(missing.length ? { exitCodes: [...(command.exitCodes ?? []), ...missing].sort((a, b) => a - b) } : {}),
      ...(children?.length ? { subcommands: withStartupCodes(id, children, path) } : {}),
    };
  });
}

/** Commands of the active edition, before the startup codes are added. */
function editionCommands(): Command[] {
  const { id, capabilities } = edition();
  const has = (capability: (typeof capabilities)[number]) => capabilities.includes(capability);
  if (id === "wsl") {
    // The host keeps its settings, but the Linux stack import and export belong to the Remote edition in the distribution.
    const settings: Command = { ...configCommand, subcommands: configCommand.subcommands?.filter((cmd) => !["import", "export"].includes(cmd.name)) };
    return [editionCommand, createTuiCommand(id), systemCommand, upgradeCommand, reportCommand, aboutCommand, settings, credentialsCommand, mcpCommand, ...wslHostCommands, ...(has("ansible") ? [ansibleCommand] : []), createSkillCommand(() => root), createCompletionCommand(() => root)];
  }
  const catalog = id === "remote" || id === "macos" || id === "omarchy";
  const catalogSkills = catalog || id === "windows";
  const commands: Command[] = [
    editionCommand, createTuiCommand(id), systemCommand, id === "remote" ? remoteInitCommand : initCommand, autoCommand,
    ...(has("tailscale-serve") ? [remoteTailscaleCommand] : []),
    ...(catalog ? catalogCommands(inventoryCommands()) : inventoryCommands()), checkCommand,
    // Spec 0051: install bundles where the inventory installs (not Windows nor WSL).
    ...[bundleCommand(id)].filter((cmd): cmd is Command => Boolean(cmd)),
    // Spec 0077: version choice of the languages mise installs (not Windows, which installs no language through mise).
    ...(id === "windows" ? [] : [languagesCommand]),
    ...(has("shell") ? [shellCommand] : []),
    ...(has("migrate") ? [migrateCommand] : []),
    upgradeCommand, catalogSkills ? ecosystemSkillCommand : skillCommand, reportCommand, selfCommand, sshCommand,
    ...(has("qemu") ? [qemuCommand, omarchyPackCommand] : []),
    ...(has("user") ? [userCommand] : []),
    ...(has("security") ? [securityCommand] : []),
    ...(has("swarm") ? [swarmCommand] : []),
    ...(hasService(id) ? [serviceCommand] : []),
    ...(hasDocker(id) ? [dockerCommand] : []),
    ...(has("proxmox") ? [proxmoxCommand] : []),
    ...(has("ansible") ? [ansibleCommand] : []),
    ...(hasMachines(id) ? [machinesCommand] : []),
    aboutCommand, configCommand, credentialsCommand, mcpCommand, createSkillCommand(() => root), doctorCommand, createCompletionCommand(() => root),
  ];
  if (id !== "macos" && id !== "windows") return commands;
  const overrides = new Map(nativeHostCommands(id).map((cmd) => [cmd.name, cmd]));
  return commands.map((cmd) => overrides.get(cmd.name) ?? cmd);
}

export const root: Command = {
  name: manifest.bin,
  get description() { return manifest.description; },
  /** `--service` (spec 0029) exists only on the editions with the service; run.ts turns it into `service run`. */
  get options() {
    return hasService(edition().id) ? [SERVICE_OPTION] : undefined;
  },
  get subcommands() {
    return withStartupCodes(edition().id, editionCommands());
  },
  get examples() {
    if (manifest.edition === "wsl") {
      return [`${manifest.bin} system`, `${manifest.bin} tui`, `${manifest.bin} mcp --list --json`, `${manifest.bin} --skill reference`];
    }
    if (manifest.edition === "windows") {
      // The Windows catalog is the native kit plus the Promovaweb CLIs.
      return [
        `${manifest.bin}`,
        `${manifest.bin} system`,
        `${manifest.bin} init --dry-run`,
        `${manifest.bin} auto --profile essencial --dry-run`,
        `${manifest.bin} list --category promovaweb`,
        `${manifest.bin} install node typescript --dry-run`,
        `${manifest.bin} doctor --fix --allow-elevation`,
        `${manifest.bin} migrate --dry-run`,
        `${manifest.bin} mcp`,
        `${manifest.bin} --skill`,
      ];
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
