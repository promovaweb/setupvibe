# Swap file

<!-- setupvibe:catalog:start -->

**Swap file**: Creates a swap file on machines with little memory.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `system` | `system` | optional | `remoto` |
| `linux` | `system` | `system` | optional | `remoto` |
| `server` | `system` | `system` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `config` | `swapfile` | - | - |
| `debian` | `config` | `swapfile` | - | - |
| `mint` | `config` | `swapfile` | - | - |
| `zorin` | `config` | `swapfile` | - | - |
| `arch` | `config` | `swapfile` | - | - |
| `bluefin` | `config` | `swapfile` | - | - |

- **Dependencies:** None.
- **Verify:** `swapon --show`
- **Kits:** None.
- **Official links:** [Official website](https://github.com/promovaweb/setupvibe)

<!-- setupvibe:catalog:end -->

## What it is

The `swap` item automatically creates and enables a swap file (`/swapfile`) on low-memory Linux machines so heavy builds (such as PHP or Rust) and coding agents are less likely to be terminated by the OOM killer. It is part of the `remoto` profile on `remote` and `linux` and optional on `server`.

## How SetupVibe installs it

- **Ubuntu, Debian, Mint, Zorin, Arch and Bluefin (`remote`, `linux`, `server`):** uses the `config` method (`swapfile`) with sudo.
- **Sizing rule during `auto`:** SetupVibe chooses the size based on total RAM:
  - less than 2 GB RAM: creates a **2 GB** `/swapfile`;
  - 2 GB to under 4 GB RAM: creates a **4 GB** `/swapfile`;
  - 4 GB RAM or more: creates nothing (zero steps).
- **What SetupVibe writes to the system:** when swap is needed, it runs `sudo fallocate -l <size>G /swapfile`, `sudo chmod 0600 /swapfile`, `sudo mkswap /swapfile`, `sudo swapon /swapfile`, and appends `/swapfile none swap sw 0 0` to `/etc/fstab` (only if no `/swapfile` entry already exists).
- **Idempotency and verify:** the step uses `skipIf` on `swapon --show=NAME --noheadings`: if any swap (partition, zram or file) is already active, nothing is changed. Verify runs `swapon --show`.

```bash
setupvibe remote install swap --dry-run
```

## Where the files go

- **Swap file:** `/swapfile` (mode `0600`, owned by `root:root`).
- **Persistent boot entry:** `/swapfile none swap sw 0 0` in `/etc/fstab`.

## Practical guide

List active swap devices and files:

```bash
swapon --show
```

Check combined RAM and swap usage:

```bash
free -h
```

Confirm the persistent `/etc/fstab` entry:

```bash
grep swapfile /etc/fstab
```

Inspect `vm.swappiness` (lower values make the kernel prefer RAM before swapping):

```bash
sysctl vm.swappiness
```

## Configuration

SetupVibe writes only `/swapfile` and the `/swapfile none swap sw 0 0` line in `/etc/fstab`; it does not modify `vm.swappiness` or other `sysctl` keys.

## Remove

```bash
setupvibe remote remove swap --dry-run
```

Because this item uses the `config` method, `remove` does not delete `/swapfile` or edit `/etc/fstab` automatically. To remove it manually:

```bash
sudo swapoff /swapfile
sudo rm -f /swapfile
```

Then delete the `/swapfile none swap sw 0 0` line from `/etc/fstab`.

## Common problems

- **No `/swapfile` was created during `auto`:** the machine has 4 GB or more of RAM, or swap/zram is already active. Check `free -h` and `swapon --show`.
- **`fallocate` or `swapon` fails on Btrfs or inside a container:** Btrfs requires disabling copy-on-write (`chattr +C`) on swap files, and containers cannot enable host swap. Check the filesystem type with `df -T /`.

## Links

- [SetupVibe repository](https://github.com/promovaweb/setupvibe)
- Concepts: [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Linux](../../../../linux/docs/en/cli.md), [Server](../../../../server/docs/en/cli.md)

Back to [Remote access](README.md) or the [main documentation](../../README.md).
