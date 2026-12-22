# swaptop

<!-- setupvibe:catalog:start -->

**swaptop**: Terminal UI to monitor per-process swap usage in real time.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.0.6` | `exact` | optional | - |
| `omarchy` | `1.0.6` | `exact` | optional | - |
| `linux` | `1.0.6` | `exact` | optional | - |
| `server` | `1.0.6` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | no |
| `debian` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | no |
| `mint` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | no |
| `zorin` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | no |
| `arch` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | no |
| `omarchy` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | no |
| `bluefin` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | no |
| `wsl` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | no |

- **Dependencies:** None.
- **Verify:** `command -v swaptop`
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://github.com/luis-ota/swaptop)

<!-- setupvibe:catalog:end -->

## What it is

`swaptop` is a terminal UI that ranks running processes by swap memory usage in real time. SetupVibe includes it in the `network` kit to diagnose memory pressure on Linux workstations and servers.

## How SetupVibe installs it

SetupVibe installs release `1.0.6` from `github:luis-ota/swaptop` via `mise` on `linux`, `remote`, `omarchy` and `server` (and Windows via `mise`), without `sudo`. macOS is marked `unsupported` because `swaptop` targets Linux and Windows only.

- **Dependencies:** none required.
- **On Omarchy:** installs under `~/.setupvibe/omarchy/mise` and links `~/.local/bin/swaptop`.
- **Verification:** runs `command -v swaptop` because the binary launches the TUI directly and does not implement a `--version` flag.
- **Idempotency:** a second run keeps the pinned binary untouched.

```bash
setupvibe linux install swaptop --dry-run
```

## Where the files go

- **Linux, Remote and Server:** `~/.local/share/mise/installs/github-luis-ota-swaptop/1.0.6/` with shim at `~/.local/share/mise/shims/swaptop`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-luis-ota-swaptop/1.0.6/` with symlink at `~/.local/bin/swaptop`.

## Practical guide

Confirm the executable path:

```bash
command -v swaptop
```

Launch the interactive swap monitor (press `q` to quit):

```bash
swaptop
```

Inspect swap usage of processes owned by other users on Linux:

```bash
sudo "$(command -v swaptop)"
```

## Configuration

SetupVibe writes no configuration files for `swaptop`.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove swaptop --dry-run
setupvibe linux remove swaptop
```

Removal deletes the `mise` binary (and the Omarchy symlink).

## Common problems

- **Other users' processes show zero swap:** Linux restricts reading `/proc/<pid>/smaps` to the owning user. Run `sudo "$(command -v swaptop)"` to inspect all processes.
- **Unsupported on macOS:** upstream builds only target Linux and Windows.

## Links

- [swaptop GitHub repository](https://github.com/luis-ota/swaptop)
- [Network kit](../../kits/network.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to Network category](README.md) and [SetupVibe documentation](../../README.md)
