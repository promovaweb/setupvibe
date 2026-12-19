# Daily use of the macOS edition

This guide covers ongoing maintenance on a Mac: updating the binary and tools, checking the environment, removing items, exporting preferences, migrating from SetupVibe 1 and troubleshooting common issues.

## Update the binary and tools

```bash
setupvibe macos upgrade --check
setupvibe macos upgrade
setupvibe macos update --dry-run
setupvibe macos update
```

`upgrade` verifies and replaces the `setupvibe` binary. Then `update` aligns installed tools with the pinned versions of the new release. Reference: [`upgrade`](../../../../platforms/macos/docs/en/cli.md#bin-upgrade), [`update`](../../../../platforms/macos/docs/en/cli.md#bin-update).

## Verify the environment

```bash
setupvibe macos doctor
setupvibe macos doctor --fix --allow-elevation
setupvibe macos check
setupvibe macos show go
setupvibe macos report --output setupvibe-report.md
```

Reference: [`doctor`](../../../../platforms/macos/docs/en/cli.md#bin-doctor), [`check`](../../../../platforms/macos/docs/en/cli.md#bin-check), [`show`](../../../../platforms/macos/docs/en/cli.md#bin-show), [`report`](../../../../platforms/macos/docs/en/cli.md#bin-report).

## Remove items, shell blocks or SetupVibe itself

Always run `--dry-run` before removing:

```bash
setupvibe macos remove go --dry-run
setupvibe macos remove go
setupvibe macos shell remove --dry-run
setupvibe macos self uninstall --dry-run
```

`shell remove` strips only SetupVibe-managed blocks in `.zshenv` and `.zshrc`. Reference: [`remove`](../../../../platforms/macos/docs/en/cli.md#bin-remove), [`shell remove`](../../../../platforms/macos/docs/en/cli.md#bin-shell-remove), [`self uninstall`](../../../../platforms/macos/docs/en/cli.md#bin-self-uninstall).

## Backup and migration

### Export and import settings

```bash
setupvibe macos config export > setupvibe-macos-backup.json
setupvibe macos config import setupvibe-macos-backup.json --dry-run
```

Original shell files before the first edit are kept in `~/.setupvibe/backups/`. Reference: [`config export`](../../../../platforms/macos/docs/en/cli.md#bin-config-export), [`config import`](../../../../platforms/macos/docs/en/cli.md#bin-config-import).

### Migrate from SetupVibe 1

If your Mac used SetupVibe 1 (`desktop.sh`), review the plan with `migrate --dry-run` before applying:

```bash
setupvibe macos migrate --dry-run
setupvibe macos migrate
```

Reference: [`migrate`](../../../../platforms/macos/docs/en/cli.md#bin-migrate), [migration guide](../../../../platforms/macos/docs/en/migration.md).

## Common issues

| Symptom | Command that confirms | Fix |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) | `setupvibe macos system` | The host is not macOS 12+. Use the edition matching your operating system. |
| Exit code 12 (`ROOT`) | `id -u` | You ran as root. Use your regular macOS account. |
| Exit code 13 | `setupvibe macos doctor` | A step requires `sudo`. Repeat with `--allow-elevation` in an interactive terminal. |
| Command Line Tools dialog opened during `init` | `xcode-select -p` | Complete the installation in the dialog and run `setupvibe macos init --allow-elevation` again. |
| `setupvibe` not found in Terminal | `echo "$PATH"` | Add `~/.local/bin` to `PATH` or run `setupvibe macos shell apply` and open a new Terminal. |

More symptoms in [troubleshooting](../../../../platforms/macos/docs/en/troubleshooting.md) and all codes in [exit codes](../../../../platforms/macos/docs/en/exit-codes.md).

Back to [macOS edition](README.md) or the [main documentation](../../README.md).
