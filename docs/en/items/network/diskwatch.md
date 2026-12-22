# diskwatch

<!-- setupvibe:catalog:start -->

**diskwatch**: Cross-platform terminal UI for disk usage, partitions and I/O diagnostics.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.7.3` | `exact` | optional | - |
| `macos` | `0.7.3` | `exact` | optional | - |
| `omarchy` | `0.7.3` | `exact` | optional | - |
| `linux` | `0.7.3` | `exact` | optional | - |
| `server` | `0.7.3` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | no |
| `debian` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | no |
| `mint` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | no |
| `zorin` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | no |
| `arch` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | no |
| `omarchy` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | no |
| `bluefin` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | no |
| `macos` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | no |
| `wsl` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | no |

- **Dependencies:** None.
- **Verify:** `diskwatch --version` (expected output: `0.7.3`)
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://www.netwatchlabs.com/labs/diskwatch), [Official documentation](https://github.com/matthart1983/diskwatch)

<!-- setupvibe:catalog:end -->

## What it is

`diskwatch` is a cross-platform terminal UI for inspecting disks, partitions, mount points and real-time I/O diagnostics. SetupVibe includes it in the `network` kit to investigate storage bottlenecks on workstations and servers.

## How SetupVibe installs it

SetupVibe installs release `0.7.3` from `github:matthart1983/diskwatch` via `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo`.

- **Dependencies:** none required.
- **On Omarchy:** installs under `~/.setupvibe/omarchy/mise` and links `~/.local/bin/diskwatch`.
- **Verification:** runs `diskwatch --version` and expects `0.7.3`.
- **Idempotency:** a second run keeps the pinned binary untouched.

```bash
setupvibe linux install diskwatch --dry-run
```

## Where the files go

- **Linux, Remote, macOS and Server:** `~/.local/share/mise/installs/github-matthart1983-diskwatch/0.7.3/` with shim at `~/.local/share/mise/shims/diskwatch`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-matthart1983-diskwatch/0.7.3/` with symlink at `~/.local/bin/diskwatch`.

## Practical guide

Check the installed version:

```bash
diskwatch --version
```

Print a non-interactive diagnostic snapshot:

```bash
diskwatch --diag
```

Open the interactive disk monitor:

```bash
diskwatch
```

## Configuration

SetupVibe writes no configuration files for `diskwatch`.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove diskwatch --dry-run
setupvibe linux remove diskwatch
```

Removal deletes the `mise` binary (and the Omarchy symlink).

## Common problems

- **SMART fields missing for unprivileged users:** raw block-device attributes require elevated privileges; run with `sudo` only when you need those counters.
- **`diskwatch: command not found`:** reload your shell (`exec zsh`) and check `which diskwatch`.

## Links

- [diskwatch official page](https://www.netwatchlabs.com/labs/diskwatch)
- [GitHub repository](https://github.com/matthart1983/diskwatch)
- [Network kit](../../kits/network.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to Network category](README.md) and [SetupVibe documentation](../../README.md)
