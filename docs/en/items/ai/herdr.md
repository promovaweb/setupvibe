# Herdr

<!-- setupvibe:catalog:start -->

**Herdr**: Terminal multiplexer for coding agents.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.9.5` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.9.5` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `0.9.5` | `exact` | default | `essencial`, `remoto` |
| `server` | `0.9.5` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `herdr@0.9.5` | - | no |
| `debian` | `mise` | `herdr@0.9.5` | - | no |
| `mint` | `mise` | `herdr@0.9.5` | - | no |
| `zorin` | `mise` | `herdr@0.9.5` | - | no |
| `arch` | `mise` | `herdr@0.9.5` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `herdr@0.9.5` | - | no |
| `macos` | `mise` | `herdr@0.9.5` | - | no |
| `wsl` | `mise` | `herdr@0.9.5` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `herdr --version` (expected output: `0.9.5`); (`omarchy`) `herdr --version`
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://herdr.dev/)

<!-- setupvibe:catalog:end -->

## What it is

Herdr is a terminal multiplexer built for organizing coding agent sessions, workspaces, tabs and panes, with a CLI and local API for orchestration. It is selected by default in the `essencial` and `remoto` profiles across Linux, macOS, Omarchy, Remote and Server editions.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server`:** installs `herdr@0.9.5` via [mise](../../concepts/mise.md) with `mise use --global --yes herdr@0.9.5`, without sudo and with no extra dependencies.
- **`omarchy`:** marked as `preinstalled` (`system`).
- **Version, verify and idempotency:** pinned to `0.9.5` (`exact`) outside Omarchy. Verify checks `herdr --version` (expecting `0.9.5` outside Omarchy). Re-running skips the item once verify passes.

```bash
setupvibe linux install herdr --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/herdr/0.9.5/` and shim at `~/.local/share/mise/shims/herdr`.
- **Omarchy:** binary managed by the distribution.
- **User configuration:** `~/.config/herdr/config.toml`.

## Practical guide

Verify the installed version:

```bash
herdr --version
```

Start an interactive session (or a named session for a specific project):

```bash
herdr
herdr --session my-project
```

Check workspace status and the local API:

```bash
herdr status
herdr api
```

Reload configuration without closing active sessions:

```bash
herdr server reload-config
```

## Configuration

Herdr reads `~/.config/herdr/config.toml`. SetupVibe does not overwrite it. On remote Linux machines, pairing Herdr with [User lingering](../remote/linger.md) keeps sessions alive after SSH disconnects.

## Remove

```bash
setupvibe linux remove herdr --dry-run
```

Outside Omarchy, removal runs `mise unuse --global --yes herdr` and keeps `~/.config/herdr/`. On Omarchy, `herdr` is `preinstalled` and SetupVibe does not remove it.

## Common problems

- **Herdr sessions stop when SSH disconnects:** user lingering is disabled in `systemd`. Check `loginctl show-user "$USER" --property=Linger` and enable [linger](../remote/linger.md).
- **`herdr: command not found`:** `mise` shims are not loaded in `PATH`. Run `exec $SHELL -l` and check `setupvibe linux doctor`.

## Links

- [Herdr official website](https://herdr.dev/)
- Kit: [AI](../../kits/ai.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
