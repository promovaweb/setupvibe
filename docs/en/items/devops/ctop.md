# ctop

<!-- setupvibe:catalog:start -->

**ctop**: Top-like view of containers.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.7.7` | `exact` | optional | - |
| `macos` | `0.7.7` | `exact` | optional | - |
| `linux` | `0.7.7` | `exact` | optional | - |
| `server` | `0.7.7` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `ctop@0.7.7` | - | no |
| `debian` | `mise` | `ctop@0.7.7` | - | no |
| `mint` | `mise` | `ctop@0.7.7` | - | no |
| `zorin` | `mise` | `ctop@0.7.7` | - | no |
| `arch` | `mise` | `ctop@0.7.7` | - | no |
| `bluefin` | `mise` | `ctop@0.7.7` | - | no |
| `macos` | `mise` | `ctop@0.7.7` | - | no |
| `wsl` | `mise` | `ctop@0.7.7` | - | no |

- **Dependencies:** [Docker](./docker.md)
- **Verify:** `ctop -v` (expected output: `0.7.7`)
- **Kits:** [Docker and DevOps](../../kits/devops.md)
- **Official links:** [Official website](https://ctop.sh/)

<!-- setupvibe:catalog:end -->

## What it is

`ctop` shows live metrics for Docker containers in the terminal in a `top`-like view, covering CPU, memory, network, I/O and quick access to logs and shells. SetupVibe includes it as a lightweight companion to [Docker](./docker.md) on workstations and servers.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server` editions:** installs `ctop@0.7.7` through [mise](../../concepts/mise.md) with `mise use --global --yes ctop@0.7.7`, without sudo, after ensuring [Docker](./docker.md) is installed.
- **Version, verify and idempotency:** pinned to `0.7.7` (`exact`). Verify runs `ctop -v` expecting `0.7.7`. Re-running skips the item once verify passes.

```bash
setupvibe linux install ctop --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/ctop/0.7.7/` and shim at `~/.local/share/mise/shims/ctop`.
- **Configuration:** `ctop` needs no config file; it honors `DOCKER_HOST` when set.

## Practical guide

Verify the installed version:

```bash
ctop -v
```

Open the full container view:

```bash
ctop
```

Show only active containers:

```bash
ctop -a
```

Sort by memory usage on startup:

```bash
ctop -s mem
```

Inside the TUI, press `Enter` on a container to open logs, inspect or attach a shell, and `q` to quit without stopping containers.

## Configuration

SetupVibe does not write any configuration file for `ctop`.

## Remove

```bash
setupvibe linux remove ctop --dry-run
```

Removal runs `mise unuse --global --yes ctop`. If `ctop` was adopted by `init`, pass `--force`.

## Common problems

- **Empty list or Docker connection error:** missing permission on `/var/run/docker.sock` or stopped daemon. Check with `docker ps`; on `permission denied`, log in again so the `docker` group takes effect.
- **`ctop: command not found`:** `mise` shims are not loaded in the current shell's `PATH`. Run `exec $SHELL -l` or check with `setupvibe linux doctor`.

## Links

- [ctop official website](https://ctop.sh/)
- Kit: [Docker and DevOps](../../kits/devops.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md)

Back to [DevOps](README.md) or the [main documentation](../../README.md).
