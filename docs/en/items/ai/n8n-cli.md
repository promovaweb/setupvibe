# n8n CLI

<!-- setupvibe:catalog:start -->

**n8n CLI**: Official client CLI (`@n8n/cli`) to manage n8n workflows, executions and credentials from the terminal.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.6.1` | `exact` | optional | - |
| `macos` | `1.6.1` | `exact` | optional | - |
| `omarchy` | `1.6.1` | `exact` | optional | - |
| `linux` | `1.6.1` | `exact` | optional | - |
| `server` | `1.6.1` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@n8n/cli@1.6.1` | - | no |
| `debian` | `mise` | `npm:@n8n/cli@1.6.1` | - | no |
| `mint` | `mise` | `npm:@n8n/cli@1.6.1` | - | no |
| `zorin` | `mise` | `npm:@n8n/cli@1.6.1` | - | no |
| `arch` | `mise` | `npm:@n8n/cli@1.6.1` | - | no |
| `omarchy` | `mise` | `npm:@n8n/cli@1.6.1` | - | no |
| `bluefin` | `mise` | `npm:@n8n/cli@1.6.1` | - | no |
| `macos` | `mise` | `npm:@n8n/cli@1.6.1` | - | no |
| `wsl` | `mise` | `npm:@n8n/cli@1.6.1` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** `n8n-cli --version` (expected output: `1.6.1`)
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://n8n.io), [Official documentation](https://docs.n8n.io/)

<!-- setupvibe:catalog:end -->

## What it is

`n8n-cli` (npm package `@n8n/cli`) is the official command-line client for n8n to manage workflows, executions and credentials from the terminal. SetupVibe includes it so developers and coding agents can automate n8n instances without relying only on the web UI.

## How SetupVibe installs it

SetupVibe installs `npm:@n8n/cli` pinned to `1.6.1` through `mise` on every edition that includes the item (`linux`, `remote`, `macos`, `omarchy` and `server`), without `sudo`.

- **Dependencies:** `node` is installed first.
- **On Omarchy:** `mise` installs into `~/.setupvibe/omarchy/mise` and links `~/.local/bin/n8n-cli`.
- **Verification:** runs `n8n-cli --version` and expects `1.6.1`.
- **Idempotency:** a second run sees the pinned version already present and skips reinstalling.

```bash
setupvibe linux install n8n-cli --dry-run
```

## Where the files go

- **Linux, Remote, macOS and Server:** package under `~/.local/share/mise/installs/npm-n8n-cli/1.6.1/` with shim at `~/.local/share/mise/shims/n8n-cli`.
- **Omarchy:** isolated install under `~/.setupvibe/omarchy/mise/installs/npm-n8n-cli/1.6.1/` with symlink at `~/.local/bin/n8n-cli`.
- **User configuration:** profiles and API settings stay in your user config directory (`~/.config/`).

## Practical guide

Check the installed version:

```bash
n8n-cli --version
```

Inspect top-level subcommands:

```bash
n8n-cli --help
```

Inspect workflow management commands:

```bash
n8n-cli workflows --help
```

## Configuration

SetupVibe does not write n8n configuration files or store API tokens. Configure your instance URL and credentials directly through `n8n-cli` or your shell environment.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove n8n-cli --dry-run
setupvibe linux remove n8n-cli
```

Removal deletes the `mise` installation (and the `~/.local/bin/n8n-cli` symlink on Omarchy) while leaving personal config files and external installations untouched.

## Common problems

- **`n8n-cli: command not found`:** the current shell has not loaded `mise` shims or `~/.local/bin`. Open a new terminal or run `exec zsh`, then confirm with `which n8n-cli`.
- **Authentication error against the n8n server:** the instance URL or API key is missing or expired. Check `n8n-cli --help` and verify your active profile or environment variables.

## Links

- [n8n official site](https://n8n.io)
- [n8n documentation](https://docs.n8n.io/)
- [AI kit](../../kits/ai.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to AI category](README.md) and [SetupVibe documentation](../../README.md)
