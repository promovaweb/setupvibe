# syswatch

<!-- setupvibe:catalog:start -->

**syswatch**: Terminal UI for real-time CPU, memory, processes and system diagnostics.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.14.7` | `exact` | optional | - |
| `macos` | `0.14.7` | `exact` | optional | - |
| `omarchy` | `0.14.7` | `exact` | optional | - |
| `linux` | `0.14.7` | `exact` | optional | - |
| `server` | `0.14.7` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | no |
| `debian` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | no |
| `mint` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | no |
| `zorin` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | no |
| `arch` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | no |
| `omarchy` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | no |
| `bluefin` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | no |
| `macos` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | no |
| `wsl` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | no |

- **Dependencies:** None.
- **Verify:** `syswatch --version` (expected output: `0.14.7`)
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://www.netwatchlabs.com/labs/syswatch), [Official documentation](https://github.com/matthart1983/syswatch)

<!-- setupvibe:catalog:end -->

## What it is

`syswatch` is a terminal UI for real-time CPU, memory, process and operating system diagnostics. SetupVibe includes it in the `network` kit to monitor workstation and server load.

## How SetupVibe installs it

SetupVibe installs release `0.14.7` from `github:matthart1983/syswatch` via `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo`. Native Windows is marked `unsupported` because upstream publishes official archives only for Linux and macOS.

- **Dependencies:** none required.
- **On Omarchy:** installs under `~/.setupvibe/omarchy/mise` and links `~/.local/bin/syswatch`.
- **Verification:** runs `syswatch --version` and expects `0.14.7`.
- **Idempotency:** a second run keeps the pinned binary untouched.

```bash
setupvibe linux install syswatch --dry-run
```

## Where the files go

- **Linux, Remote, macOS and Server:** `~/.local/share/mise/installs/github-matthart1983-syswatch/0.14.7/` with shim at `~/.local/share/mise/shims/syswatch`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-matthart1983-syswatch/0.14.7/` with symlink at `~/.local/bin/syswatch`.

## Practical guide

Check the installed version:

```bash
syswatch --version
```

Inspect CLI options:

```bash
syswatch --help
```

Open the interactive system monitor:

```bash
syswatch
```

## Configuration

SetupVibe writes no configuration files for `syswatch`.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove syswatch --dry-run
setupvibe linux remove syswatch
```

Removal deletes the `mise` binary (and the Omarchy symlink).

## Common problems

- **`syswatch: command not found`:** reload your shell (`exec zsh`) and check `which syswatch`.
- **Panels clipped on small terminals:** widen the terminal to at least 100 columns for the full layout.

## Links

- [syswatch official page](https://www.netwatchlabs.com/labs/syswatch)
- [GitHub repository](https://github.com/matthart1983/syswatch)
- [Network kit](../../kits/network.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to Network category](README.md) and [SetupVibe documentation](../../README.md)
