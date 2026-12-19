# Daily use of the Omarchy edition

This guide covers ongoing maintenance on Omarchy: updating the binary, items and Promovaweb pack, verifying isolated `mise` symlinks, managing Debian QEMU VMs, removing components and troubleshooting common issues.

## Update the binary, items and pack

```bash
setupvibe omarchy upgrade --check
setupvibe omarchy upgrade
setupvibe omarchy update --dry-run
setupvibe omarchy update
setupvibe omarchy pack update promovaweb --dry-run
```

`upgrade` updates the `setupvibe` binary, `update` aligns items with pinned versions and `pack update` updates the Promovaweb pack components. Reference: [`upgrade`](../../../../omarchy/docs/en/cli.md#bin-upgrade), [`update`](../../../../omarchy/docs/en/cli.md#bin-update), [`pack update`](../../../../omarchy/docs/en/cli.md#bin-pack-update).

## Verify the environment

```bash
setupvibe omarchy doctor
setupvibe omarchy check
setupvibe omarchy show php
setupvibe omarchy qemu vm list
setupvibe omarchy report --output setupvibe-report.md
```

Reference: [`doctor`](../../../../omarchy/docs/en/cli.md#bin-doctor), [`check`](../../../../omarchy/docs/en/cli.md#bin-check), [`show`](../../../../omarchy/docs/en/cli.md#bin-show), [`qemu vm list`](../../../../omarchy/docs/en/cli.md#bin-qemu-vm-list), [`report`](../../../../omarchy/docs/en/cli.md#bin-report).

## Remove items, pack, VMs or SetupVibe itself

Always run `--dry-run` before removing:

```bash
setupvibe omarchy remove php --dry-run
setupvibe omarchy pack remove promovaweb --dry-run
setupvibe omarchy qemu vm stop dev
setupvibe omarchy qemu vm remove dev --confirm dev --dry-run
setupvibe omarchy shell remove --dry-run
setupvibe omarchy self uninstall --dry-run
```

`pack remove` restores original files backed up with `--backup-existing`. `qemu vm remove` preserves the VM disk unless you pass `--delete-disk`. Reference: [`remove`](../../../../omarchy/docs/en/cli.md#bin-remove), [`pack remove`](../../../../omarchy/docs/en/cli.md#bin-pack-remove), [`qemu vm remove`](../../../../omarchy/docs/en/cli.md#bin-qemu-vm-remove), [`shell remove`](../../../../omarchy/docs/en/cli.md#bin-shell-remove), [`self uninstall`](../../../../omarchy/docs/en/cli.md#bin-self-uninstall).

## Backup and migration

### Export and import settings

```bash
setupvibe omarchy config export > setupvibe-omarchy-backup.json
setupvibe omarchy config import setupvibe-omarchy-backup.json --dry-run
```

When installing the pack over existing files, pass `--backup-existing` to `pack install` so originals are saved before replacement. The Omarchy edition has no `migrate` command; see [migration](../../../../omarchy/docs/en/migration.md). Reference: [`config export`](../../../../omarchy/docs/en/cli.md#bin-config-export), [`config import`](../../../../omarchy/docs/en/cli.md#bin-config-import).

## Common issues

| Symptom | Command that confirms | Fix |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) | `setupvibe omarchy system` | The host lacks `/usr/share/omarchy` or is not x64. On plain Arch, use `setupvibe linux`. |
| Exit code 12 (`ROOT`) | `id -u` | You ran as root. Use your regular account. |
| `qemu doctor` reports missing KVM or no access | `setupvibe omarchy qemu doctor` | Enable firmware virtualization and verify your account's permission on `/dev/kvm`. |
| File conflict during `pack install` | `setupvibe omarchy pack install promovaweb --dry-run` | Review the conflicting files and run with `--backup-existing` to save originals. |
| System PHP responds instead of SetupVibe's PHP | `which php` | Check `omarchy.exposePhp` via `config get omarchy.exposePhp` and run `setupvibe omarchy install php`. To keep system PHP on `PATH`, run `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php -- php`. |
| `doctor` reports `omarchy-path-<id>` or binary not found | `setupvibe omarchy doctor` | Run `setupvibe omarchy install <id>` to recreate the symlink in `~/.local/bin` and verify `shell apply` was run. |

More symptoms in [troubleshooting](../../../../omarchy/docs/en/troubleshooting.md) and all codes in [exit codes](../../../../omarchy/docs/en/exit-codes.md).

Back to [Omarchy edition](README.md) or the [main documentation](../../README.md).
