# Kimi Code

<!-- setupvibe:catalog:start -->

**Kimi Code**: Moonshot AI coding agent.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `2.5.3` | `exact` | optional | - |
| `macos` | `2.5.3` | `exact` | optional | - |
| `linux` | `2.5.3` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | no |
| `debian` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | no |
| `mint` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | no |
| `zorin` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | no |
| `arch` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | no |
| `bluefin` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | no |
| `macos` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | no |
| `wsl` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** `kimi --version` (expected output: `2.5.3`)
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://github.com/MoonshotAI/kimi-code)

<!-- setupvibe:catalog:end -->

## What it is

Kimi Code (`kimi`) is Moonshot AI's terminal coding agent for reading repositories, generating code and refactoring from the shell. It is part of SetupVibe's AI kit on `linux`, `remote` and `macos`.

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** installs `npm:@moonshot-ai/kimi-code@2.5.3` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency.
- **Version, verify and idempotency:** pinned to `2.5.3` (`exact`). Verify checks `kimi --version` for `2.5.3`. Re-running skips the item once verify succeeds.

```bash
setupvibe linux install kimi --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/npm-moonshot-ai-kimi-code/2.5.3/` and shim at `~/.local/share/mise/shims/kimi`.
- **User configuration:** `~/.kimi/` (credentials, history and preferences saved on first login).

## Practical guide

Verify the installed version:

```bash
kimi --version
```

Launch the agent at the project root (the first run guides you through Moonshot AI login or API key setup):

```bash
kimi
```

Inspect available subcommands and flags:

```bash
kimi --help
```

## Configuration

Moonshot AI login and API credentials are configured on the first interactive run of `kimi` (or via environment variables documented in the official repository) and stored under `~/.kimi/`. SetupVibe does not write credentials or settings there.

## Remove

```bash
setupvibe linux remove kimi --dry-run
```

Removal runs `mise unuse --global --yes npm:@moonshot-ai/kimi-code` and preserves `~/.kimi/`.

## Common problems

- **`kimi: command not found`:** `mise` shims are not loaded in `PATH`. Run `exec $SHELL -l` and check `setupvibe linux doctor`.
- **Authentication error on first prompt:** verify your API key or rerun the interactive login in `kimi`.

## Links

- [Kimi Code official repository](https://github.com/MoonshotAI/kimi-code)
- Kit: [AI](../../kits/ai.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
