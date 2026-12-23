# Know the system

This tutorial shows what SetupVibe 2 does, which edition matches your machine
and how the pieces fit together. At the end, you know where the state and the
configuration live, what the item list controls and which tutorial to open to
install, update or use the machine.

## What you will get

- explain in one sentence what the binary does;
- pick the edition for your machine;
- tell the TUI, the CLI, the MCP and the web service apart;
- locate `~/.setupvibe/`;
- understand the pinned versions;
- follow the map of the tutorials and the guide.

## Before you start

You need a terminal and the binary installed to run the queries in this
tutorial. If it is not on the machine yet, do the
[01-install](01-install.md) tutorial first and come back. No command on this
page installs, removes or changes the machine.

## 1. See what SetupVibe does

SetupVibe 2 prepares a development machine with a single binary, `setupvibe`.
It reads the item list of the chosen edition, installs the versions pinned in
that list, records what it did in `~/.setupvibe/` and later checks whether the
machine still holds what was agreed.

The lists travel inside the binary. The machine that runs does not need access
to the repository to know what to install, and the binary and the lists carry
the same version. A `2.0.0-dev.102` binary installs exactly what that version
knows.

Check the installed version:

```bash
setupvibe --version
```

```text
setupvibe 2.0.0-dev.102
```

The version follows the release you installed. The number in the example is
the one on this machine.

## 2. Pick the edition

The edition is the first argument of the command line. It defines the commands,
the item list, the TUI screens and the MCP tools of that run.

| Edition | Where it runs | Use it when |
| --- | --- | --- |
| `remote` | Headless Debian 12+ and Ubuntu 24.04+, including WSL 2 and QEMU | you reach a VPS or a machine without a screen over SSH |
| `macos` | macOS 12+, Intel and Apple Silicon | you develop on your own Mac |
| `windows` | Windows 11 client x64, build 22621+ | you want the native kit on Windows |
| `wsl` | the same Windows host, managing WSL 2 | you want a Debian in WSL 2 with the Remote environment |
| `omarchy` | Omarchy on Arch Linux x64 | you use Omarchy and want the SetupVibe layer |
| `linux` | Linux with a graphical session: Ubuntu, Debian, Mint, LMDE, Zorin, Arch Linux and its derivatives, and Bluefin, Aurora and Bazzite | you develop on your own Linux PC |
| `server` | Ubuntu 24.04+ and Debian 12+ | you prepare an application server or a Docker Swarm node |

The edition written in the command holds for that run only. Without it, the
binary uses the saved preference. On Linux, with no edition in the command and
no preference, the CLI exits with 15, `EDITION_REQUIRED`, and the TUI opens the
picker.

```bash
setupvibe edition                # shows the saved edition
setupvibe edition set linux      # saves the edition for this account
```

On an account with no preference, `setupvibe edition` answers:

```text
No edition saved. Choose an edition: setupvibe <remote|macos|windows|wsl|omarchy|linux|server> <command>, or run setupvibe edition set <edition>.
```

## 3. Meet the three modes and the service

The same executable serves four uses, without a second implementation:

| Mode | How to open it | What for |
| --- | --- | --- |
| TUI | `setupvibe` in an interactive terminal | check the state, mark items and follow the progress from the keyboard |
| CLI | `setupvibe <edition> <command> [options]` | run a command directly, in a script or with `--json` |
| MCP | `setupvibe <edition> mcp` | an AI agent operate the machine over the protocol, through stdio |
| Service | `setupvibe <edition> service run` | open the web interface, the HTTP API and the MCP over HTTP |

The service exists in the Remote, Linux, Omarchy and Server editions. It keeps
an HTTP server, measures the system every minute and stores seven days of
history in `~/.setupvibe/service.db`. In the macOS, Windows and WSL editions,
the TUI, the CLI and the MCP over stdio remain available.

The four uses read the same identity, the same configuration and the same
credential vault. A new command enters the same registry and reaches `--help`,
`--json`, the OpenCLI description and the generated reference.

## 4. Locate the state and the configuration

The `~/.setupvibe/` folder holds the account state and the preferences. These
files explain almost every behavior that surprises you in a first session:

| File or folder | What it holds |
| --- | --- |
| `edition.json` | the edition chosen by the current account |
| `config.json` | the edition, the detected system, the `init` record and the Git identity |
| `selection.json` | the chosen items, the installed version and the status of the last `check` |
| `settings.json` | the preferences changed by the configuration commands |
| `credentials.json` and `master.key` | the encrypted vault and the key that opens it |
| `logs/` | one log per run, with one event per line |
| `service.db` | the service history and account, when it runs |
| `backups/` | the copy of the shell file from before the first change |

The command below shows the paths of your account:

```bash
setupvibe linux config path
```

```text
  Directory         ~/.setupvibe
  settings.json     ~/.setupvibe/settings.json
  credentials.json  ~/.setupvibe/credentials.json
  master.key        ~/.setupvibe/master.key
```

The binary prints the absolute path of your home folder. Here it shows as `~`.
The folder is created with permission `0700` and the files the binary writes
stay at `0600`, because the folder holds the vault.

## 5. Understand the item list with pinned versions

Each item in the list carries a version, or a version policy. A language
installed by mise stays at the exact version, such as `node@24.22.3`. A CLI
that updates itself stays at a minimum version. A system package follows the
distribution.

Look at one category of the list:

```bash
setupvibe linux list --category languages
```

```text
Languages

  ● node                   24.22.3       installed
  ◐ python                 3.14.10       other (/usr/bin/python)
  ○ uv                     0.13.7        available
  …
```

The middle column is the version this binary installs, not the version on the
machine. The symbol on the left sums up the state:

| Symbol | State | Meaning |
| --- | --- | --- |
| `●` | `installed` | selected and checked against the pinned version |
| `◐` | `other` | exists outside the SetupVibe folders, and the line shows the path |
| `○` | `available` | installs on this system and is not installed yet |

`check` compares the machine with the pinned version. `update` swaps only the
item whose pinned version changed between the binary you have and the new one.
`install` records the item and the version in `selection.json`.

## 6. See how the pieces fit together

```mermaid
flowchart LR
  Lists["Item lists per edition"] --> Binary["setupvibe binary"]
  Binary --> TUI["TUI"]
  Binary --> CLI["CLI"]
  Binary --> MCP["MCP stdio"]
  Binary --> Service["HTTP service"]
  TUI --> State["~/.setupvibe/"]
  CLI --> State
  MCP --> State
  Service --> State
```

The lists enter the binary at build time. The TUI, the CLI, the MCP and the
service call the same commands and write the result to the same state folder.
The service adds the web interface, the API and the MCP over HTTP, without a
parallel path: every action that changes the machine goes through the
registered command.

## 7. Use the map of the tutorials and the guide

The tutorials are walkthroughs to follow with the terminal open. Each one
brings the expected result, the steps with the exact command, the check and the
common problems.

| Tutorial | What you do |
| --- | --- |
| [00-know-the-system](00-know-the-system.md) | this reading |
| [01-install](01-install.md) | download and check the binary, prepare the machine and install the first items |
| [02-update](02-update.md) | update the binary and the items, check and roll back |
| [03-start](03-start.md) | open the TUI, run the CLI, wire the MCP and bring up the web service |

To learn chapter by chapter, the [user guide](../../user/README.md) (Portuguese)
starts at the [overview](../../user/00-visao-geral.md) and goes to maintenance.
[Choose an edition](../getting-started/choose-an-edition.md) compares what each one accepts, and the
[command map](../commands.md) shows which editions carry each command. The
guides per edition live in [editions/](../editions/README.md).

## How to check it worked

Run the three queries:

```bash
setupvibe --version
setupvibe linux system
setupvibe linux config path
```

You should see the binary version, the system with `Supported yes` and the four
paths of `~/.setupvibe/`. The output of `system` changes with the machine. On a
headless Debian machine, it begins like this:

```text
System

  Edition       linux (inventory, shell, user, migrate, security, tailscale-serve)
  System        debian
  …
  Supported     yes
```

## Common problems

| Output | Cause | What to do |
| --- | --- | --- |
| `setupvibe: command not found` | `~/.local/bin` is not on `PATH` | open a new terminal or add the folder to `PATH` |
| `No edition saved. Choose an edition: …` | no preference saved | pass the edition in the command or run `setupvibe edition set <edition>` |
| exit code 15, `EDITION_REQUIRED` | command without an edition on Linux | repeat it with the edition prefix |
| exit code 11, `UNSUPPORTED_SYSTEM` | the edition does not run on this system | check the edition table and use the edition of the machine |
| exit code 2 outside a terminal | the binary with no arguments needs a TTY | open an interactive terminal or use a CLI command |

## Where to go next

The next practical step is [01-install](01-install.md), which downloads the
binary, checks the signature, prepares the machine and installs the first
items. If you already have SetupVibe installed, go to [03-start](03-start.md)
and see the daily use of the TUI, the CLI, the MCP and the service.

To read before installing, see the chapter
[Installation and first use](../../user/01-instalacao-e-primeiro-uso.md) or the
[guide for your edition](../editions/remote/README.md).
