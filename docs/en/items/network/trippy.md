# trippy

<!-- setupvibe:catalog:start -->

**trippy**: Network diagnostics (`trip`).

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.13.0` | `exact` | optional | - |
| `macos` | `0.13.0` | `exact` | optional | - |
| `linux` | `0.13.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | no |
| `debian` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | no |
| `mint` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | no |
| `zorin` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | no |
| `arch` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | no |
| `bluefin` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | no |
| `macos` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | no |
| `wsl` | `mise` | `github:fujiapple852/trippy@0.13.0` | - | no |

- **Dependencies:** None.
- **Verify:** `trip --version` (expected output: `0.13.0`)
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://trippy.rs/)

<!-- setupvibe:catalog:end -->

## What it is

`trippy` (command `trip`) combines `traceroute` and `ping` in an interactive TUI with per-hop statistics, ICMP/UDP/TCP probing and text or JSON reports. SetupVibe includes it for detailed route and packet-loss diagnostics.

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** installs `github:fujiapple852/trippy@0.13.0` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo and with no extra dependencies.
- **Version, verify and idempotency:** pinned to `0.13.0` (`exact`). Verify checks `trip --version` for `0.13.0`. Re-running skips the item once verify passes.

```bash
setupvibe linux install trippy --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/github-fujiapple852-trippy/0.13.0/` and shim at `~/.local/share/mise/shims/trip`.
- **Optional user config:** `~/.trippy.toml` or `~/.config/trippy/trippy.toml`.

## Practical guide

Verify the `trip` binary version:

```bash
trip --version
```

Trace a host interactively without root privileges:

```bash
trip -u example.com
```

Probe a path over TCP port 443:

```bash
sudo "$(which trip)" --tcp -P 443 example.com
```

Generate a summary or JSON report for comparison:

```bash
trip -u -m pretty -C 10 example.com
trip -u -m json -C 10 example.com
```

## Configuration

SetupVibe does not write a `trippy.toml` file. To save defaults such as unprivileged mode or DNS settings, create `~/.config/trippy/trippy.toml`.

## Remove

```bash
setupvibe linux remove trippy --dry-run
```

Removal runs `mise unuse --global --yes github:fujiapple852/trippy` and preserves any custom `trippy.toml`.

## Common problems

- **Raw socket permission error:** without `sudo`, pass `-u` (`trip -u <host>`) to use unprivileged mode.
- **`sudo: trip: command not found`:** `sudo` drops `~/.local/share/mise/shims` from `PATH`. Use `sudo "$(which trip)"`.

## Links

- [Trippy official website](https://trippy.rs/)
- Kit: [Network](../../kits/network.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [Network](README.md) or the [main documentation](../../README.md).
