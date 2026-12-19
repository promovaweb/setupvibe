# gping

<!-- setupvibe:catalog:start -->

**gping**: Ping with a graph.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.21.0` | `exact` | optional | - |
| `macos` | `1.21.0` | `exact` | optional | - |
| `linux` | `1.21.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `gping@1.21.0` | - | no |
| `debian` | `mise` | `gping@1.21.0` | - | no |
| `mint` | `mise` | `gping@1.21.0` | - | no |
| `zorin` | `mise` | `gping@1.21.0` | - | no |
| `arch` | `mise` | `gping@1.21.0` | - | no |
| `bluefin` | `mise` | `gping@1.21.0` | - | no |
| `macos` | `mise` | `gping@1.21.0` | - | no |
| `wsl` | `mise` | `gping@1.21.0` | - | no |

- **Dependencies:** None.
- **Verify:** `gping --version` (expected output: `1.21.0`)
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://github.com/orf/gping)

<!-- setupvibe:catalog:end -->

## What it is

`gping` runs `ping` with a live latency graph in the terminal and can also graph execution times of arbitrary commands. SetupVibe includes it to spot network jitter visually without leaving the shell.

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** installs `gping@1.21.0` via [mise](../../concepts/mise.md) with `mise use --global --yes gping@1.21.0`, without sudo and with no extra dependencies.
- **Version, verify and idempotency:** pinned to `1.21.0` (`exact`). Verify checks `gping --version` for `1.21.0`. Re-running skips the item once verify passes.

```bash
setupvibe linux install gping --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/gping/1.21.0/` and shim at `~/.local/share/mise/shims/gping`.

## Practical guide

Graph latency to a single host:

```bash
gping 1.1.1.1
```

Compare two hosts side by side:

```bash
gping 1.1.1.1 8.8.8.8
```

Use a 120-second buffer with a half-second polling interval:

```bash
gping -b 120 -n 0.5 1.1.1.1
```

Graph the execution time of a command instead of ICMP:

```bash
gping --cmd "curl -fsS -o /dev/null https://example.com"
```

## Configuration

`gping` has no configuration file, and SetupVibe writes no settings for it.

## Remove

```bash
setupvibe linux remove gping --dry-run
```

Removal runs `mise unuse --global --yes gping`. If the item was adopted by `init`, pass `--force`.

## Common problems

- **Permission error sending ICMP in containers or restricted hosts:** some kernels restrict unprivileged ICMP sockets. Test `ping -c 1 1.1.1.1` to confirm, or use `gping --cmd`.
- **`gping: command not found`:** `mise` shims are not loaded in `PATH`. Run `exec $SHELL -l` and check `setupvibe linux doctor`.

## Links

- [gping official repository](https://github.com/orf/gping)
- Kit: [Network](../../kits/network.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [Network](README.md) or the [main documentation](../../README.md).
