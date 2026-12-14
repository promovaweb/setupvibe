# SetupVibe 2 documentation

SetupVibe 2 is a single executable, `setupvibe`, with seven editions, one per
kind of machine. This page shows how the
command line works, which edition to use and where each part of the
documentation lives.

## How to read a command

```text
setupvibe [edition] <command> [subcommand] [arguments] [options]
```

| Part | What it is | Example |
| --- | --- | --- |
| `edition` | First argument: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` or `server` | `setupvibe remote ...` |
| `command` | The action or the group of actions | `install`, `doctor`, `qemu` |
| `subcommand` | The action inside a group, at one or more levels | `config set`, `qemu vm create`, `ssh key create` |
| `arguments` | Positional values, such as item or distribution names | `install node php` |
| `options` | Parameters with `--`, in any position after the command | `--dry-run`, `--json` |

```bash
setupvibe remote install node php --dry-run
setupvibe omarchy qemu vm create dev --memory 4G --dry-run
setupvibe wsl distro provision Debian --user ana --dry-run
```

The edition comes first because it defines the rest of the line: the command
tree, the item catalog, the TUI screens and the MCP tools. The same command
can exist in several editions with different effects. `install` uses APT and
mise on Remote, adopts the native kit on Windows and uses `omarchy pkg add` on
Omarchy. That is why the reference is written per edition.

Global options work in every edition and in any position: `--help`,
`--version`, `--json`, `--skill [topic]`, `--opencli` and `--no-color`. Each
one is described in the [command map](commands.md).

## How the edition is chosen

When you write the edition on the line, it applies to that run only. When you
leave it out, the binary resolves the edition in this order:

1. The edition written as the first argument.
2. The executable name: invoked as `setupvibe-server`, the link the installer
   creates for the Server edition, it uses `server`.
3. The edition saved with `setupvibe edition set <edition>`, stored in
   `~/.setupvibe/edition.json` for your account. The CLI says so on stderr:
   `Using saved edition: <edition>.`
4. With no saved edition, the binary uses `macos` on macOS and `windows` on
   Windows. This rule applies to commands; the TUI opens the edition picker.
5. On other systems, with no saved edition, the TUI opens the edition picker
   and commands exit with code 15 (`EDITION_REQUIRED`).

In the TUI edition picker, the first run suggests `macos` on macOS,
`windows` on Windows, `omarchy` on Omarchy, `linux` on Linux with a
graphical session, `remote` on Debian or Ubuntu without a graphical session
and `server` on any other Linux without a graphical session. The suggestion
only marks the option; the edition applies once you confirm it.

Some commands work without an edition: `edition`, `edition set`, `mcp` (the
server, not `mcp install`), `completion`, `--help` and `--version`. Running
`setupvibe` with no arguments opens the TUI in an interactive terminal;
outside a terminal, it prints the help and exits with 2.

```bash
setupvibe edition                 # show the saved edition
setupvibe edition set remote      # save remote for your account
setupvibe doctor                  # use the saved edition
setupvibe omarchy doctor          # use omarchy for this run only
```

Each edition checks the system before acting. Outside its system, commands
exit with code 11 (`UNSUPPORTED_SYSTEM`) and the message says what was found.
`--help`, `--opencli` and `--skill` work on any system, so you can read about
an edition before installing it. `edition set` refuses an incompatible
edition with 11. As root, outside Windows, it refuses every edition other than
Server, with 12 (`ROOT`).

## The seven editions

| Edition | System | Who it is for | First command | Guide | Reference |
| --- | --- | --- | --- | --- | --- |
| `remote` | Headless Debian 12+ and Ubuntu 24.04+, x64 and arm64, including WSL 2 and QEMU guests | developers working over SSH on a VPS or a machine without a screen | `setupvibe remote init --user dev --dry-run` | [Remote](guides/remote.md) | [remote/docs](../../remote/docs/en/README.md) |
| `macos` | macOS 12+, Intel and Apple Silicon | developers working on their own Mac | `setupvibe macos init --dry-run` | [macOS](guides/macos.md) | [platforms/macos/docs](../../platforms/macos/docs/en/README.md) |
| `windows` | Windows 11 client x64, build 22621+ | people who use Windows to reach servers and need a small native kit | `setupvibe windows init --dry-run` | [Windows](guides/windows.md) | [platforms/windows/docs](../../platforms/windows/docs/en/README.md) |
| `wsl` | the same Windows host as the `windows` edition | people who want a Debian in WSL 2 with the Remote environment | `setupvibe wsl init --dry-run` | [WSL](guides/wsl.md) | [platforms/wsl/docs](../../platforms/wsl/docs/en/README.md) |
| `omarchy` | Omarchy on Arch Linux x64 | Omarchy users who want the SetupVibe tools, the Promovaweb pack and Debian VMs in QEMU | `setupvibe omarchy init --dry-run` | [Omarchy](guides/omarchy.md) | [omarchy/docs](../../omarchy/docs/en/README.md) |
| `linux` | Linux with a graphical session: Ubuntu 24.04+ and Debian 12+, x64 and arm64; LMDE 6+, Mint 22+, Zorin 18+ and the Arch family (pacman), x64 | people who develop on their own Linux PC with a desktop environment | `setupvibe linux init --dry-run` | [Linux](guides/linux.md) | [linux/docs](../../linux/docs/en/README.md) |
| `server` | Ubuntu 24.04+ and Debian 12+, x64 and arm64 | people preparing an application server or a Docker Swarm node | `setupvibe server init --dry-run` | [Server](guides/server.md) | [server/docs](../../server/docs/en/README.md) |

To compare the editions and see what each one refuses, read
[Editions](editions.md).

## Where each piece of information lives

The documentation has four layers. Each fact lives in one of them, and the
others point to it.

| Layer | Where | Answers | When to read it |
| --- | --- | --- | --- |
| Reference per edition | `<edition folder>/README.md` and the topics next to it, in pt-BR and `en/` | what each command, option, MCP tool, TUI screen, configuration key and exit code does in that edition | when you need the detail of a parameter, an output or a refusal |
| Map across editions | [commands.md](commands.md) | the grammar, the global options and the editions where each command exists | when you compare editions or look for a command |
| Guides per edition | [guides/](guides/remote.md) | how to reach a ready machine, task by task | when you are installing |
| User guide | [user/](../user/README.md) (Portuguese) | the full path, from installation to maintenance, in chapters | when you are learning SetupVibe |

The reference folders:

| Edition | Folder |
| --- | --- |
| Remote | [remote/docs/en/](../../remote/docs/en/README.md) |
| macOS | [platforms/macos/docs/en/](../../platforms/macos/docs/en/README.md) |
| Windows | [platforms/windows/docs/en/](../../platforms/windows/docs/en/README.md) |
| WSL | [platforms/wsl/docs/en/](../../platforms/wsl/docs/en/README.md) |
| Omarchy | [omarchy/docs/en/](../../omarchy/docs/en/README.md) |
| Linux | [linux/docs/en/](../../linux/docs/en/README.md) |
| Server | [server/docs/en/](../../server/docs/en/README.md) |

Each folder has eight topics: `README.md` (overview), `cli.md`, `tui.md`,
`mcp.md`, `configuration.md`, `exit-codes.md`, `troubleshooting.md` and
`migration.md`. The binary embeds all eight and prints them without access to
the repository:

```bash
setupvibe remote --skill               # the whole Remote reference
setupvibe windows --skill cli          # only the CLI topic
setupvibe wsl docs mcp --lang en       # the MCP topic in English
setupvibe omarchy --skill reference    # the reference generated from the command registry
setupvibe macos --opencli              # the full contract as JSON
```

## Language

Commands, options, keys, `--json` fields and binary messages are in English.
The documentation exists in Brazilian Portuguese and in English, with the same
structure. `SETUPVIBE_LANG` (`pt-BR` or `en`) selects the language of the
embedded documentation; without it, the binary uses Portuguese when `LANG`
starts with `pt`. The Portuguese version of this page is
[../README.md](../README.md).
