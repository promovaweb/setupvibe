# bandwhich

<!-- setupvibe:catalog:start -->

**bandwhich**: Bandwidth per process.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.23.1` | `exact` | optional | - |
| `macos` | `0.23.1` | `exact` | optional | - |
| `linux` | `0.23.1` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | no |
| `debian` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | no |
| `mint` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | no |
| `zorin` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | no |
| `arch` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | no |
| `bluefin` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | no |
| `macos` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | no |
| `wsl` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | no |

- **Dependencies:** None.
- **Verify:** `bandwhich --version` (expected output: `0.23.1`)
- **Kits:** [Network](../../kits/network.md)
- **Official links:** [Official website](https://github.com/imsnif/bandwhich)

<!-- setupvibe:catalog:end -->

## What it is

`bandwhich` displays live network bandwidth utilization broken down by process, connection and remote host. SetupVibe includes it to investigate traffic spikes directly from the terminal.

## How SetupVibe installs it

- **`linux`, `remote` and `macos` editions:** installs `github:imsnif/bandwhich@0.23.1` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo and with no extra dependencies.
- **Version, verify and idempotency:** pinned to `0.23.1` (`exact`). Verify checks `bandwhich --version` for `0.23.1`. Re-running skips the item once verify passes.

```bash
setupvibe linux install bandwhich --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/github-imsnif-bandwhich/0.23.1/` and shim at `~/.local/share/mise/shims/bandwhich`.

## Practical guide

Start live bandwidth monitoring by process (requires elevated privileges):

```bash
sudo "$(which bandwhich)"
```

Monitor a specific network interface:

```bash
sudo "$(which bandwhich)" -i eth0
```

Print raw output suitable for scripts or logs:

```bash
sudo "$(which bandwhich)" -r
```

Press `q` to exit the interactive view; nothing stays running in the background.

## Configuration

`bandwhich` uses no configuration file and SetupVibe writes no settings for it.

## Remove

```bash
setupvibe linux remove bandwhich --dry-run
```

Removal runs `mise unuse --global --yes github:imsnif/bandwhich`. Adopted items require `--force`.

## Common problems

- **`sudo: bandwhich: command not found`:** `sudo` resets `PATH` and drops `~/.local/share/mise/shims`. Run it with the resolved path: `sudo "$(which bandwhich)"`.
- **Permission error without `sudo`:** capturing interface packets requires root privileges (or Linux capabilities `cap_sys_ptrace,cap_dac_read_search,cap_net_raw,cap_net_admin` on the binary).

## Links

- [bandwhich official repository](https://github.com/imsnif/bandwhich)
- Kit: [Network](../../kits/network.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [Network](README.md) or the [main documentation](../../README.md).
