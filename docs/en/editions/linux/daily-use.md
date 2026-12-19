# Daily use of the Linux edition

This guide covers ongoing maintenance on a Linux workstation: updating the binary and tools, checking the environment, removing items, exporting preferences, migrating from SetupVibe 1 and troubleshooting common issues.

## Update the binary and tools

```bash
setupvibe linux upgrade --check
setupvibe linux upgrade
setupvibe linux update --dry-run
setupvibe linux update
```

`upgrade` replaces the binary after verifying SHA-256 and the Sigstore signature; `update` aligns installed items with the pinned versions of the new release. Reference: [`upgrade`](../../../../linux/docs/en/cli.md#bin-upgrade), [`update`](../../../../linux/docs/en/cli.md#bin-update).

## Verify the environment

```bash
setupvibe linux doctor
setupvibe linux check
setupvibe linux show node
setupvibe linux report --output setupvibe-report.md
```

Reference: [`doctor`](../../../../linux/docs/en/cli.md#bin-doctor), [`check`](../../../../linux/docs/en/cli.md#bin-check), [`show`](../../../../linux/docs/en/cli.md#bin-show), [`report`](../../../../linux/docs/en/cli.md#bin-report).

## Remove items, security, shell blocks or SetupVibe itself

Always run `--dry-run` before removing:

```bash
setupvibe linux remove node --dry-run
setupvibe linux security remove --dry-run
setupvibe linux shell remove --dry-run
setupvibe linux self uninstall --dry-run
```

`security remove` reverts rules using the snapshot saved before `security apply`. Reference: [`remove`](../../../../linux/docs/en/cli.md#bin-remove), [`security remove`](../../../../linux/docs/en/cli.md#bin-security-remove), [`shell remove`](../../../../linux/docs/en/cli.md#bin-shell-remove), [`self uninstall`](../../../../linux/docs/en/cli.md#bin-self-uninstall).

## Backup and migration

### Export and import settings

```bash
setupvibe linux config export > setupvibe-linux-backup.json
setupvibe linux config import setupvibe-linux-backup.json --dry-run
```

Original shell files before the first edit are kept in `~/.setupvibe/backups/`. Reference: [`config export`](../../../../linux/docs/en/cli.md#bin-config-export), [`config import`](../../../../linux/docs/en/cli.md#bin-config-import).

### Migrate from SetupVibe 1

If your workstation used `desktop.sh` from SetupVibe 1, review the plan with `migrate --dry-run` before applying:

```bash
setupvibe linux migrate --dry-run
setupvibe linux migrate
```

Reference: [`migrate`](../../../../linux/docs/en/cli.md#bin-migrate), [migration guide](../../../../linux/docs/en/migration.md).

## Common issues

| Symptom | Command that confirms | Fix |
| --- | --- | --- |
| Exit code 11 on macOS, Windows, WSL or Omarchy | `setupvibe linux system` | Use the matching edition: `setupvibe macos`, `setupvibe windows`, `setupvibe remote` (inside WSL) or `setupvibe omarchy`. |
| Exit code 11 on a headless Linux server | `setupvibe linux system` | Use `setupvibe remote` (SSH development) or `setupvibe server` (apps and Docker Swarm). |
| Exit code 12 (`ROOT`) | `id -u` | You ran as root. Use your regular account. |
| Exit code 15 (`EDITION_REQUIRED`) | `setupvibe edition` | Save the edition with `setupvibe edition set linux` or pass the `linux` prefix. |
| `install` or `update` exits with code 3 | `setupvibe linux doctor` | `init` has not set up `mise` yet. Run `setupvibe linux init`. |

More symptoms in [troubleshooting](../../../../linux/docs/en/troubleshooting.md) and all codes in [exit codes](../../../../linux/docs/en/exit-codes.md).

Back to [Linux edition](README.md) or the [main documentation](../../README.md).
