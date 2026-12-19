# lazydocker

<!-- setupvibe:catalog:start -->

**lazydocker**: Terminal UI for Docker.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.25.2` | `exact` | optional | - |
| `macos` | `0.25.2` | `exact` | optional | - |
| `omarchy` | `system` | `system` | optional | - |
| `linux` | `0.25.2` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `lazydocker@0.25.2` | - | no |
| `debian` | `mise` | `lazydocker@0.25.2` | - | no |
| `mint` | `mise` | `lazydocker@0.25.2` | - | no |
| `zorin` | `mise` | `lazydocker@0.25.2` | - | no |
| `arch` | `mise` | `lazydocker@0.25.2` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `lazydocker@0.25.2` | - | no |
| `macos` | `mise` | `lazydocker@0.25.2` | - | no |
| `wsl` | `mise` | `lazydocker@0.25.2` | - | no |

- **Dependencies:** [Docker](./docker.md)
- **Verify:** (`remote`, `macos`, `linux`) `lazydocker --version` (expected output: `0.25.2`); (`omarchy`) `lazydocker --version`
- **Kits:** [Docker and DevOps](../../kits/devops.md)
- **Official links:** [Official website](https://github.com/jesseduffield/lazydocker)

<!-- setupvibe:catalog:end -->

## What it is

`lazydocker` is an interactive terminal UI (TUI) for Docker and Docker Compose that displays containers, services, images, volumes, networks and logs side by side with keyboard shortcuts. SetupVibe includes it to speed up daily work with [Docker](./docker.md).

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** installs `lazydocker@0.25.2` via [mise](../../concepts/mise.md) with `mise use --global --yes lazydocker@0.25.2`, without sudo, after its [Docker](./docker.md) dependency.
- **`omarchy` edition:** marked as `preinstalled` (`system`); shipped by the distribution.
- **Version, verify and idempotency:** pinned to `0.25.2` (`exact`) outside Omarchy. Verify runs `lazydocker --version` (checking `0.25.2` outside Omarchy). Re-running skips the item once verify succeeds.

```bash
setupvibe linux install lazydocker --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/lazydocker/0.25.2/` and shim at `~/.local/share/mise/shims/lazydocker`.
- **Omarchy:** system binary at `/usr/bin/lazydocker`.
- **User config:** `~/.config/lazydocker/config.yml` (Linux) or `~/Library/Application Support/jesseduffield/lazydocker/config.yml` (macOS).

## Practical guide

Check the installed version:

```bash
lazydocker --version
```

Open the dashboard inside a project with `compose.yml` (or anywhere to view all containers):

```bash
lazydocker
```

Inspect a remote Docker host through `DOCKER_HOST`:

```bash
DOCKER_HOST=ssh://user@server lazydocker
```

Press `?` inside the UI to list keybindings for the active panel, arrow keys to switch panels, and `q` to quit.

## Configuration

SetupVibe does not create or edit `~/.config/lazydocker/config.yml`.

## Remove

```bash
setupvibe linux remove lazydocker --dry-run
```

Outside Omarchy, removal runs `mise unuse --global --yes lazydocker` and preserves `~/.config/lazydocker/`. On Omarchy, `lazydocker` is `preinstalled` and SetupVibe does not remove it.

## Common problems

- **Docker socket permission error on launch:** the current shell has not picked up the `docker` group yet. Check `docker ps`, then log out and back in (or run `newgrp docker`).
- **`lazydocker: command not found`:** `mise` shims are not yet on `PATH`. Run `exec $SHELL -l` and check `setupvibe linux doctor`.

## Links

- [lazydocker official repository](https://github.com/jesseduffield/lazydocker)
- Kit: [Docker and DevOps](../../kits/devops.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [DevOps](README.md) or the [main documentation](../../README.md).
