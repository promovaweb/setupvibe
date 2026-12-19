# rustscan

<!-- setupvibe:catalog:start -->

**rustscan**: Fast port scanner.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `2.4.1` | `exact` | optional | - |
| `macos` | `2.4.1` | `exact` | optional | - |
| `linux` | `2.4.1` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:bee-san/RustScan@2.4.1` | - | no |
| `debian` | `mise` | `github:bee-san/RustScan@2.4.1` | - | no |
| `mint` | `mise` | `github:bee-san/RustScan@2.4.1` | - | no |
| `zorin` | `mise` | `github:bee-san/RustScan@2.4.1` | - | no |
| `arch` | `mise` | `github:bee-san/RustScan@2.4.1` | - | no |
| `bluefin` | `mise` | `github:bee-san/RustScan@2.4.1` | - | no |
| `macos` | `mise` | `github:bee-san/RustScan@2.4.1` | - | no |
| `wsl` | `mise` | `github:bee-san/RustScan@2.4.1` | - | no |

- **Dependencies:** None.
- **Verify:** `rustscan --version` (expected output: `2.4.1`)
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://github.com/bee-san/RustScan), [Official documentation](https://github.com/bee-san/RustScan/wiki)

<!-- setupvibe:catalog:end -->

## What it is

`rustscan` is a fast TCP port scanner that discovers open ports in seconds and can optionally hand them off to `nmap` for service detection. SetupVibe includes it for auditing ports on hosts you administer.

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** installs `github:bee-san/RustScan@2.4.1` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo.
- **Post-install step (`rustscan:extract`):** RustScan release assets nest a `.tar.gz` inside a `.zip`. After `mise` unpacks the outer archive, SetupVibe detects if the payload is still gzipped, extracts the real `rustscan` executable with `tar -xzf`, marks it executable and symlinks `~/.local/bin/rustscan`.
- **Version, verify and idempotency:** pinned to `2.4.1` (`exact`). Verify runs `rustscan --version` expecting `2.4.1`. Re-running skips the item once verify succeeds.

```bash
setupvibe linux install rustscan --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/github-bee-san-rust-scan/2.4.1/rustscan`.
- **Symlink on `PATH`:** `~/.local/bin/rustscan` (plus mise shim under `~/.local/share/mise/shims/`).
- **Optional user config:** `~/.rustscan.toml`.

## Practical guide

Verify the installed version:

```bash
rustscan --version
```

Scan open ports on localhost in greppable mode (`-g`):

```bash
rustscan -a 127.0.0.1 -g
```

Check specific ports on a host you administer:

```bash
rustscan -a 127.0.0.1 -p 22,80,443,9443 -g
```

Hand open ports off to `nmap` for service detection (requires [network-tools](./network-tools.md) or `nmap`):

```bash
rustscan -a 127.0.0.1 -p 22,80,443 -- -sV
```

Only scan machines you own or have explicit permission to test.

## Configuration

SetupVibe does not write `~/.rustscan.toml`.

## Remove

```bash
setupvibe linux remove rustscan --dry-run
```

Removal runs `mise unuse --global --yes github:bee-san/RustScan`. Remove the symlink if desired with `rm -f ~/.local/bin/rustscan`.

## Common problems

- **`Exec format error` when running `rustscan`:** the inner `.tar.gz` was not extracted. Run `setupvibe linux install rustscan --force` to re-run `rustscan:extract`.
- **Error forwarding results to `nmap`:** `nmap` is not installed. Install [network-tools](./network-tools.md) or use `-g` to print open ports only.

## Links

- [RustScan official repository](https://github.com/bee-san/RustScan) and [Official wiki](https://github.com/bee-san/RustScan/wiki)
- Kit: [Network](../../kits/network.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [Network](README.md) or the [main documentation](../../README.md).
