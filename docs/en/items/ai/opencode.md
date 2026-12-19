# OpenCode

<!-- setupvibe:catalog:start -->

**OpenCode**: Open source coding agent.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.19.5` | `exact` | default | `essencial`, `remoto` |
| `macos` | `1.19.5` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `1.19.5` | `exact` | default | `essencial`, `remoto` |
| `server` | `1.19.5` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `aqua:sst/opencode@1.19.5` | - | no |
| `debian` | `mise` | `aqua:sst/opencode@1.19.5` | - | no |
| `mint` | `mise` | `aqua:sst/opencode@1.19.5` | - | no |
| `zorin` | `mise` | `aqua:sst/opencode@1.19.5` | - | no |
| `arch` | `mise` | `aqua:sst/opencode@1.19.5` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `aqua:sst/opencode@1.19.5` | - | no |
| `macos` | `mise` | `aqua:sst/opencode@1.19.5` | - | no |
| `wsl` | `mise` | `aqua:sst/opencode@1.19.5` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `linux`, `server`) `opencode --version` (expected output: `1.19.5`); (`omarchy`) `opencode --version`
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://opencode.ai/), [Official documentation](https://opencode.ai/docs)

<!-- setupvibe:catalog:end -->

## What it is

OpenCode is an open-source terminal coding agent supporting multiple AI providers and models, an interactive TUI, and non-interactive runs via `opencode run`. It is selected by default in the `essencial` and `remoto` profiles.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server`:** installs `aqua:sst/opencode@1.19.5` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency.
- **`omarchy`:** marked as `preinstalled` (`system`).
- **Version, verify and idempotency:** pinned to `1.19.5` (`exact`) outside Omarchy. Verify checks `opencode --version` (expecting `1.19.5` outside Omarchy). Re-running skips the item once verify passes.

```bash
setupvibe linux install opencode --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/aqua-sst-opencode/1.19.5/` and shim at `~/.local/share/mise/shims/opencode`.
- **Omarchy:** binary managed by the distribution.
- **User config and credentials:** `~/.config/opencode/opencode.json`, credentials in `~/.local/share/opencode/auth.json`, and optional per-project `opencode.json`.

## Practical guide

Authenticate an AI provider (Anthropic, OpenAI, Google, OpenRouter, etc.):

```bash
opencode auth login
```

Open the interactive TUI in your repository:

```bash
opencode
```

Run a single non-interactive prompt:

```bash
opencode run "explain the startup flow of this project"
```

Verify the installed version:

```bash
opencode --version
```

## Configuration

Run `opencode auth login` to save API keys or OAuth tokens in `~/.local/share/opencode/auth.json`. Global model, provider and MCP settings live in `~/.config/opencode/opencode.json` (or `opencode.json` at the project root). SetupVibe does not overwrite these files; its shell block optionally defines `oc` and `oco` aliases when agent aliases are enabled.

## Remove

```bash
setupvibe linux remove opencode --dry-run
```

Outside Omarchy, removal runs `mise unuse --global --yes aqua:sst/opencode` and preserves `~/.config/opencode/` and `~/.local/share/opencode/`. On Omarchy, `opencode` is `preinstalled` and SetupVibe does not remove it.

## Common problems

- **No models available on launch:** no provider has been authenticated yet. Run `opencode auth login` and configure at least one provider.
- **Version mismatch in `check`:** run `which -a opencode` and `setupvibe linux doctor` to spot copies outside `mise`.

## Links

- [OpenCode official website](https://opencode.ai/) and [Official documentation](https://opencode.ai/docs)
- Kit: [AI](../../kits/ai.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
