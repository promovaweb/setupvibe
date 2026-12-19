# Claude Code

<!-- setupvibe:catalog:start -->

**Claude Code**: Anthropic coding agent, official native installer with self-update.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `2.1.322` | `minimum` | default | `essencial`, `remoto` |
| `macos` | `2.1.322` | `minimum` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `2.1.322` | `minimum` | default | `essencial`, `remoto` |
| `server` | `2.1.322` | `minimum` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://claude.ai/install.sh` | `none-official` | no |
| `debian` | `installer` | `https://claude.ai/install.sh` | `none-official` | no |
| `mint` | `installer` | `https://claude.ai/install.sh` | `none-official` | no |
| `zorin` | `installer` | `https://claude.ai/install.sh` | `none-official` | no |
| `arch` | `installer` | `https://claude.ai/install.sh` | `none-official` | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `installer` | `https://claude.ai/install.sh` | `none-official` | no |
| `macos` | `installer` | `https://claude.ai/install.sh` | `none-official` | no |
| `wsl` | `installer` | `https://claude.ai/install.sh` | `none-official` | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `claude --version` (expected output: `>=2.1.322`); (`omarchy`) `claude --version`
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://claude.com/claude-code), [Official documentation](https://docs.claude.com/en/docs/claude-code/overview)

<!-- setupvibe:catalog:end -->

## What it is

Claude Code is Anthropic's terminal coding agent. It reads repositories, proposes and applies edits, runs commands with your approval, and supports MCP servers and skills. It is selected by default in the `essencial` and `remoto` profiles across Linux, macOS, Omarchy, Remote and Server editions.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server`:** downloads the official native installer `https://claude.ai/install.sh` to `~/.setupvibe/tmp/claude-code-installer` and runs it with `bash`, without sudo (`minimum` policy, since the binary self-updates).
- **`omarchy`:** marked as `preinstalled` (`system`).
- **Version, verify and idempotency:** the `minimum` policy checks `claude --version` for `>=2.1.322` (on Omarchy, `claude --version` only). Re-running skips the item when the installed version already meets the floor.

```bash
setupvibe linux install claude-code --dry-run
```

## Where the files go

- **Native binary:** `~/.local/bin/claude` (managed by Anthropic's official installer).
- **User configuration and state:** `~/.claude/settings.json`, `~/.claude/` (skills, hooks and history) and `~/.claude.json`.
- **Per-project rules:** `CLAUDE.md` at the repository root.

## Practical guide

Verify the installed version:

```bash
claude --version
```

Start an interactive session at the project root (the first run walks you through Anthropic account login or uses `ANTHROPIC_API_KEY`):

```bash
claude
```

Run a single prompt non-interactively:

```bash
claude -p "summarize the architecture of this repository"
```

Update the native binary with its built-in updater:

```bash
claude update
```

## Configuration

Sign-in happens on the first run of `claude` (via browser OAuth or `ANTHROPIC_API_KEY`), storing session state in `~/.claude.json` and preferences in `~/.claude/settings.json`. SetupVibe does not touch your Claude Code credentials; its shell block optionally defines the `cco` alias when agent aliases are enabled.

## Remove

```bash
setupvibe linux remove claude-code --dry-run
```

Because it uses the vendor's official `installer`, `remove` points to the vendor uninstall steps (removing `~/.local/bin/claude` and optionally `~/.claude/` and `~/.claude.json`). On Omarchy, `claude-code` is `preinstalled` and SetupVibe does not remove it.

## Common problems

- **`claude: command not found` right after install:** `~/.local/bin` is not yet on the current shell's `PATH`. Run `exec $SHELL -l` or check `setupvibe linux doctor`.
- **Login on a headless remote host:** open the displayed OAuth URL in a local browser to finish sign-in, or export `ANTHROPIC_API_KEY`.
- **Version below the catalog floor:** run `claude update` or `setupvibe linux install claude-code --force`.

## Links

- [Claude Code official website](https://claude.com/claude-code) and [Official documentation](https://docs.claude.com/en/docs/claude-code/overview)
- Kit: [AI](../../kits/ai.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [Shell and PATH](../../concepts/shell-and-path.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
