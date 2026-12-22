# AI

<!-- setupvibe:catalog:start -->

**AI**: Terminal coding agents (Claude Code, Codex, OpenCode, Antigravity), skills and Herdr.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Claude Code](../items/ai/claude-code.md) | AI agents | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [Codex](../items/ai/codex.md) | AI agents | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 3 | [OpenCode](../items/ai/opencode.md) | AI agents | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 4 | [GitHub Copilot CLI](../items/ai/copilot.md) | AI agents | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 5 | [Kimi Code](../items/ai/kimi.md) | AI agents | `linux`, `remote`, `macos` |
| 6 | [Antigravity CLI](../items/ai/antigravity.md) | AI agents | `linux`, `remote`, `macos` |
| 7 | [Skills CLI](../items/ai/skills.md) | AI agents | `linux`, `remote`, `macos`, `server` |
| 8 | [Herdr](../items/ai/herdr.md) | AI agents | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 9 | [Agentlytics](../items/ai/agentlytics.md) | AI agents | `linux`, `remote`, `macos` |
| 10 | [Hermes Agent](../items/ai/hermes.md) | AI agents | `linux`, `remote`, `macos` |
| 11 | [Spec Kit](../items/ai/spec-kit.md) | AI agents | `linux`, `remote`, `macos` |
| 12 | [n8n CLI](../items/ai/n8n-cli.md) | AI agents | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 13 | [Muse Code](../items/ai/muse.md) | AI agents | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `ai` kit centralizes major terminal coding agents, the Herdr multiplexer for agent sessions, the Skills CLI used by `setupvibe skill`, the Agentlytics dashboard, Hermes Agent and GitHub Spec Kit (`specify`).

It is ideal for developers working with multiple terminal AI agents who want CLIs, skills, orchestration and usage tracking ready on the same machine.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos`, `omarchy` and `server`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` first so `mise` and `~/.setupvibe/` are ready. Some items depend on `node`, `uv` or `pm2` (SetupVibe adds missing dependencies to the plan automatically).
- **Permissions and network:** internet access to download CLIs from their official channels. Items install in user space without `sudo`. Antigravity CLI verifies SHA-512 manifest integrity before installing.
- **Provider accounts:** the kit installs binaries only; authenticate each agent (OAuth login or API key) only for the providers you actually use.
- **Edition differences:** `linux`, `remote` and `macos` include all 11 items. `omarchy` includes `claude-code`, `codex`, `opencode`, `copilot` and `herdr`. `server` includes `claude-code`, `codex`, `opencode`, `copilot`, `skills` and `herdr`.

## Step by step

The commands below use `linux`. Replace `linux` with `remote`, `macos`, `omarchy` or `server` to match your host.

### 1. Inspect the kit

```bash
setupvibe linux bundle show ai
```

You will see the items available in the active edition, pinned versions and whether each item is installed or pending.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe linux bundle install ai --dry-run
```

This prints every official installer and `mise` step without changing the system, and warns if any CLI already exists outside `mise` (for example in `~/.npm-global/bin` or `~/.opencode/bin`).

### 3. Read the plan

Review the 11 possible items and decide which ones you want to keep:

- **Coding agents:** [Claude Code](../items/ai/claude-code.md), [Codex](../items/ai/codex.md), [OpenCode](../items/ai/opencode.md), [GitHub Copilot CLI](../items/ai/copilot.md), [Kimi Code](../items/ai/kimi.md), [Antigravity CLI](../items/ai/antigravity.md) (`agy`) and [Hermes Agent](../items/ai/hermes.md).
- **Orchestration and ecosystem:** [Skills CLI](../items/ai/skills.md) installs and manages agent skills; [Herdr](../items/ai/herdr.md) organizes agent tabs and sessions in the terminal; [Agentlytics](../items/ai/agentlytics.md) tracks agent usage (run via PM2); [Spec Kit](../items/ai/spec-kit.md) (`specify`) scaffolds GitHub specifications.

### 4. Install the kit (use `--exclude` to skip agents you do not use)

```bash
setupvibe linux bundle install ai
```

It is common to install only the agents you have active accounts for. Pass comma-separated ids to `--exclude`:

```bash
setupvibe linux bundle install ai --exclude kimi,antigravity
```

### 5. Open a new shell

Open a new terminal window or run `exec zsh` to load `~/.local/bin` and `mise` shims into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **AI** in the **Packages** view and press `Enter`. Press `space` to uncheck agents you want to skip, then press `i` to confirm the plan.
- **In the web interface** (`linux`, `remote`, `omarchy` and `server`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **AI** card (`/inventory/kit-ai`), toggle off unused agents and click **Install**.

## Check

Verify installed binaries through SetupVibe:

```bash
setupvibe linux check
setupvibe linux doctor
```

Then confirm the commands in your shell and sign in only to the agents you use:

```bash
claude --version
codex --version
opencode --version
herdr --version
setupvibe linux skill list
```

To authenticate the chosen agents, run each tool's interactive login (for example `claude`, `codex login` or `agy --version` to verify the Antigravity binary).

## Remove

Remove each agent or tool individually, previewing with `--dry-run` first:

```bash
setupvibe linux remove herdr --dry-run
setupvibe linux remove kimi antigravity herdr
```

**What remains on the machine:** credentials and tokens stored by the agents themselves (such as `~/.claude`, `~/.codex`, `~/.config/opencode`, `~/.gemini`), session histories, skills installed in your repositories and shared runtimes (`node`, `uv`, `pm2`).

## Common problems

- **Another copy of an agent takes precedence over SetupVibe's version:** an earlier `npm install -g` or standalone installer appears before `mise` shims in `PATH`. Confirm with `which -a codex claude opencode` and adjust `PATH` order in your `.local` file or remove the older copy.
- **An installed agent fails on startup due to missing login:** SetupVibe does not store or prompt for provider API keys during `bundle install`. Confirm by launching the agent directly (for example `claude` or `codex`) and completing browser login or exporting the expected API key.
- **`agentlytics` is not running in the background:** the dashboard relies on PM2. Check status with `pm2 list` and verify `pm2` with `setupvibe linux check`.

See also [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
