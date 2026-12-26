# SetupVibe 2 documentation

SetupVibe 2 is a single executable, `setupvibe`, with seven editions, one per kind of machine. It installs and maintains development tools, shell configuration, security hardening and services through a CLI, a TUI, a web interface and an MCP server. This page shows how to read the command line, which edition to use and where each documentation folder lives.

## How to read a command

```text
setupvibe [edition] <command> [subcommand] [arguments] [options]
```

| Part | What it is | Example |
| --- | --- | --- |
| `edition` | First argument: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server` | `setupvibe remote ...` |
| `command` | The action or group of actions | `install`, `doctor`, `qemu` |
| `subcommand` | The action inside a group, at one or more levels | `config set`, `qemu vm create`, `ssh key create` |
| `arguments` | Positional values, such as item or distribution names | `install node php` |
| `options` | Parameters with `--`, in any position after the command | `--dry-run`, `--json` |

```bash
setupvibe remote install node php --dry-run
setupvibe omarchy qemu vm create dev --memory 4G --dry-run
setupvibe wsl distro provision Debian --user ana --dry-run
```

The edition comes first because it defines the command tree, the item catalog, the TUI screens and the MCP tools. Global options work in every edition and in any position: `--help`, `--version`, `--json`, `--skill [topic]`, `--opencli`, `--no-color` and, on editions with the service, `--service`. See the [commands index](commands/README.md) and the [command map](commands.md) for the full list.

## How the edition is chosen

When you write the edition on the line, it applies to that run only. When you leave it out, the binary resolves the edition in this order:

1. The edition written as the first argument.
2. The executable name: invoked as `setupvibe-server`, the link created by the installer for the Server edition, it uses `server`.
3. The edition saved with `setupvibe edition set <edition>`, stored in `~/.setupvibe/edition.json` for your account. The CLI prints on stderr: `Using saved edition: <edition>.`
4. With no saved edition, the binary uses `macos` on macOS and `windows` on Windows. This rule applies to commands; the TUI opens the edition picker.
5. On other systems, with no saved edition, the TUI opens the edition picker and commands exit with code 15 (`EDITION_REQUIRED`).

In the TUI edition picker, the first run suggests `macos` on macOS, `windows` on Windows, `omarchy` on Omarchy, `linux` on Linux with a graphical session, `remote` on Debian or Ubuntu without a graphical session and `server` on any other Linux without a graphical session.

Some commands work without an edition: `edition`, `edition set`, `mcp` (the server, not `mcp install`), `completion`, `--help` and `--version`. Running `setupvibe` with no arguments opens the TUI in an interactive terminal; outside a terminal, it prints the help and exits with 2.

```bash
setupvibe edition                 # show the saved edition
setupvibe edition set remote      # save remote for your account
setupvibe doctor                  # use the saved edition
setupvibe omarchy doctor          # use omarchy for this run only
```

Each edition checks the system before acting. Outside its system, commands exit with 11 (`UNSUPPORTED_SYSTEM`). `--help`, `--opencli` and `--skill` work on any system. As root, outside Windows, every edition other than Server exits with 12 (`ROOT`), except `remote init`.

## Which edition to use

| Edition | System | Who it is for | Guide | Reference |
| --- | --- | --- | --- | --- |
| `remote` | Headless Debian 12+ and Ubuntu 24.04+, x64 and arm64, including WSL 2 and QEMU | developers working over SSH on a VPS or VM | [Remote](editions/remote/README.md) | [remote/docs](../../remote/docs/en/README.md) |
| `macos` | macOS 12+, Intel and Apple Silicon | developers working on their own Mac | [macOS](editions/macos/README.md) | [platforms/macos/docs](../../platforms/macos/docs/en/README.md) |
| `windows` | Windows 11 client x64, build 22621+ | people who use Windows and need a small native kit | [Windows](editions/windows/README.md) | [platforms/windows/docs](../../platforms/windows/docs/en/README.md) |
| `wsl` | the same Windows host as the `windows` edition | people who want a Debian in WSL 2 with Remote inside | [WSL](editions/wsl/README.md) | [platforms/wsl/docs](../../platforms/wsl/docs/en/README.md) |
| `omarchy` | Omarchy on Arch Linux x64 | Omarchy users who want the Promovaweb pack and QEMU VMs | [Omarchy](editions/omarchy/README.md) | [omarchy/docs](../../omarchy/docs/en/README.md) |
| `linux` | Ubuntu 24.04+, Debian 12+, LMDE 6+, Mint 22+, Zorin 18+, Arch family (pacman) and Universal Blue (Bluefin, Aurora, Bazzite) with a desktop | developers working on their own Linux PC | [Linux](editions/linux/README.md) | [linux/docs](../../linux/docs/en/README.md) |
| `server` | Ubuntu 24.04+ and Debian 12+, x64 and arm64 | people preparing an application server or a Docker Swarm node | [Server](editions/server/README.md) | [server/docs](../../server/docs/en/README.md) |

To compare what each edition installs and refuses, read [Choose an edition](getting-started/choose-an-edition.md).

## Documentation map

| Folder | What you will find there |
| --- | --- |
| [getting-started/](getting-started/README.md) | What SetupVibe is, choosing an edition, quick install and first run. |
| [concepts/](concepts/README.md) | How mise, kits, profiles, the inventory, channels, install methods, shell, configuration, the web service, MCP and Proxmox work. |
| [editions/](editions/README.md) | Installation, configuration and daily use guides per edition. |
| [items/](items/README.md) | One page per catalog item, grouped by category, with versions, install methods and a practical guide. |
| [kits/](kits/README.md) | Step-by-step installation tutorials for the 13 ready-made kits. |
| [commands/](commands/README.md) | Index of every command by group, linking straight to each edition's reference, plus the [command map](commands.md). |
| [tutorials/](tutorials/README.md) | Step-by-step walkthroughs with the expected output of each command. |
| [user/](../user/README.md) (Portuguese) | Chapter-based user guide, from installation to maintenance and the web service. |
| Reference per edition | The eight topics embedded in the binary (`README.md`, `cli.md`, `tui.md`, `mcp.md`, `configuration.md`, `exit-codes.md`, `troubleshooting.md`, `migration.md`) in each edition folder from the table above. |

The binary embeds all eight reference topics for every edition and prints them without access to the repository:

```bash
setupvibe remote --skill               # the whole Remote reference
setupvibe windows --skill cli          # only the CLI topic
setupvibe wsl docs mcp --lang en       # the MCP topic in English
setupvibe omarchy --skill reference    # the reference generated from the command registry
setupvibe macos --opencli              # the full contract as JSON
```

## Language

Commands, options, keys, `--json` fields and binary messages are in English. The documentation exists in Brazilian Portuguese and in English, with the same structure. `SETUPVIBE_LANG` (`pt-BR` or `en`) selects the language of the embedded documentation; without it, the binary uses Portuguese when `LANG` starts with `pt`. The Portuguese version of this page is [../README.md](../README.md).
