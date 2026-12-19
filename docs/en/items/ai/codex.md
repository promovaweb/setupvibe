# Codex

<!-- setupvibe:catalog:start -->

**Codex**: OpenAI coding agent.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.167.1` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.167.1` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `0.167.1` | `exact` | default | `essencial`, `remoto` |
| `server` | `0.167.1` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` (`remote`, `linux`) | `mise` | `npm:@openai/codex@0.167.1` | - | no |
| `ubuntu` (`server`) | `mise` | `npm:@openai/codex@0.167.1` | - | no |
| `debian` (`remote`, `linux`) | `mise` | `npm:@openai/codex@0.167.1` | - | no |
| `debian` (`server`) | `mise` | `npm:@openai/codex@0.167.1` | - | no |
| `mint` | `mise` | `npm:@openai/codex@0.167.1` | - | no |
| `zorin` | `mise` | `npm:@openai/codex@0.167.1` | - | no |
| `arch` | `mise` | `npm:@openai/codex@0.167.1` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `npm:@openai/codex@0.167.1` | - | no |
| `macos` | `mise` | `npm:@openai/codex@0.167.1` | - | no |
| `wsl` | `mise` | `npm:@openai/codex@0.167.1` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `linux`, `server`) `codex --version` (expected output: `0.167.1`); (`omarchy`) `codex --version`
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://developers.openai.com/codex)

<!-- setupvibe:catalog:end -->

## What it is

Codex CLI is OpenAI's terminal coding agent. It reads `AGENTS.md`, runs interactive sessions or one-shot automation (`codex exec`), and supports configurable sandbox and approval policies. It is selected by default in the `essencial` and `remoto` profiles.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server`:** installs `npm:@openai/codex@0.167.1` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency.
- **`omarchy`:** marked as `preinstalled` (`system`).
- **Version, verify and idempotency:** pinned to `0.167.1` (`exact`) outside Omarchy. Verify checks `codex --version` (expecting `0.167.1` outside Omarchy). Re-running skips the item once verify passes.

```bash
setupvibe linux install codex --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/npm-openai-codex/0.167.1/` and shim at `~/.local/share/mise/shims/codex`.
- **Omarchy:** binary managed by the distribution.
- **User config and auth:** `~/.codex/config.toml`, `~/.codex/auth.json` and per-project `AGENTS.md`.

## Practical guide

Sign in with your OpenAI account or API key:

```bash
codex login
```

Start an interactive session in the current repository:

```bash
codex
```

Run a non-interactive one-shot prompt (for scripts or CI):

```bash
codex exec "list the files responsible for authentication"
```

Review sandbox and approval options:

```bash
codex --help
```

## Configuration

`codex login` (ChatGPT OAuth or `OPENAI_API_KEY`) stores credentials in `~/.codex/auth.json`, while model, reasoning effort and MCP settings live in `~/.codex/config.toml`. SetupVibe does not overwrite your Codex config; its shell block optionally defines `cx` and `cxo` aliases when agent aliases are enabled.

## Remove

```bash
setupvibe linux remove codex --dry-run
```

Outside Omarchy, removal runs `mise unuse --global --yes npm:@openai/codex` and preserves `~/.codex/`. On Omarchy, `codex` is `preinstalled` and SetupVibe does not remove it.

## Common problems

- **Another `codex` copy in `~/.npm-global` or `/usr/local/bin`:** `setupvibe linux doctor` warns with `other-codex` or `legacy-npm-global`. Check `which -a codex` and keep `~/.local/share/mise/shims` first in `PATH`.
- **Login on a headless host:** run `codex login --device-auth` (or export `OPENAI_API_KEY`) when no local browser is available.

## Links

- [Codex official website](https://developers.openai.com/codex)
- Kit: [AI](../../kits/ai.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
