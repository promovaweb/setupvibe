# What SetupVibe 2 is

SetupVibe 2 is a single executable, `setupvibe`, that installs and maintains a complete development or server environment without requiring Node.js, Bun or Python beforehand. It replaces the standalone shell scripts of SetupVibe 1 with a compiled binary carrying seven editions, one per kind of machine.

## What SetupVibe does

- **Inspects the machine** before changing any file: operating system, version, architecture, graphical session, privileges and tools already present.
- **Installs and pins versions** of languages, CLIs, terminal utilities, AI coding agents, containers and networking tools from a versioned JSON catalog.
- **Shows the plan before acting** with `--dry-run` and preserves personal files through managed shell blocks and `.local` files.
- **Verifies the result** with per-item verification commands (`check`) and machine diagnostics (`doctor`).
- **Exposes the same engine across four interfaces**:
  - **CLI**: direct commands for interactive use and automation (`--json`, `--dry-run`, `--yes`, `--non-interactive`).
  - **TUI**: terminal interface opened by `setupvibe` or `setupvibe <edition> tui`, with a module grid, item and kit selection, plan preview and live progress.
  - **Web service and HTTP API**: available on `remote`, `linux`, `omarchy` and `server` through `service run` and `service install`, bringing the same TUI operations to the browser with SQLite history.
  - **MCP server**: reachable over stdio (`setupvibe mcp`) or HTTP on the service, so AI agents can inspect and operate the machine.

## What SetupVibe does not do

- It does not overwrite your dotfiles outside the `# >>> setupvibe >>>` and `# <<< setupvibe <<<` markers.
- It does not apply destructive changes silently: removals, security hardening on a machine with a graphical session and critical actions show a plan and ask for confirmation.
- It does not replace Omarchy defaults (shell, prompt, tmux, Docker or the distribution's mise): the `omarchy` edition is additive and isolates its own mise under `~/.setupvibe/omarchy/mise`.
- It does not support Windows Server or systems below each edition's minimum version; when the system does not match, the binary exits with code 11 (`UNSUPPORTED_SYSTEM`).

## Where to go next

- [Choose an edition](choose-an-edition.md) to match your machine to the right edition.
- [Quick install](quick-install.md) to download and verify the executable.

Back to [Getting started](README.md) or to the [documentation home](../README.md).
