# Daily use of the Server edition

This guide covers ongoing maintenance on servers provisioned with the Server edition: updating the binary and tools, checking the server and Swarm, removing components, exporting settings, migrating from SetupVibe 1 and troubleshooting common issues.

## Update the binary and tools

```bash
setupvibe server upgrade --check
setupvibe server upgrade
setupvibe server update --dry-run
setupvibe server update
```

`upgrade` verifies SHA-256 and the Sigstore signature before replacing the binary; `update` applies the pinned versions of the new release. Reference: [`upgrade`](../../../../server/docs/en/cli.md#bin-upgrade), [`update`](../../../../server/docs/en/cli.md#bin-update).

## Verify the server

```bash
setupvibe server doctor
setupvibe server check
setupvibe server show docker
setupvibe server service status
setupvibe server report --output setupvibe-report.md
```

Reference: [`doctor`](../../../../server/docs/en/cli.md#bin-doctor), [`check`](../../../../server/docs/en/cli.md#bin-check), [`show`](../../../../server/docs/en/cli.md#bin-show), [`service status`](../../../../server/docs/en/cli.md#bin-service-status), [`report`](../../../../server/docs/en/cli.md#bin-report).

## Remove items, security, shell blocks or SetupVibe itself

Always run `--dry-run` before removing:

```bash
setupvibe server remove node --dry-run
setupvibe server security remove --dry-run
setupvibe server shell remove --dry-run
setupvibe server self uninstall --dry-run
```

`security remove` reverts rules using the snapshot saved before `security apply` while keeping packages installed. Reference: [`remove`](../../../../server/docs/en/cli.md#bin-remove), [`security remove`](../../../../server/docs/en/cli.md#bin-security-remove), [`shell remove`](../../../../server/docs/en/cli.md#bin-shell-remove), [`self uninstall`](../../../../server/docs/en/cli.md#bin-self-uninstall).

## Backup and migration

### Export and import settings

```bash
setupvibe server config export > setupvibe-server-backup.json
setupvibe server config import setupvibe-server-backup.json --dry-run
```

Original shell files before the first edit are preserved in `~/.setupvibe/backups/`. Reference: [`config export`](../../../../server/docs/en/cli.md#bin-config-export), [`config import`](../../../../server/docs/en/cli.md#bin-config-import).

### Migrate from SetupVibe 1

If the server used `server.sh` from SetupVibe 1, review the conversion plan with `migrate --dry-run` before applying:

```bash
setupvibe server migrate --dry-run
setupvibe server migrate
```

Reference: [`migrate`](../../../../server/docs/en/cli.md#bin-migrate), [migration guide](../../../../server/docs/en/migration.md).

## Common issues

| Symptom | Command that confirms | Fix |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) | `setupvibe server system` | The server is not Ubuntu 24.04+ or Debian 12+ on x64 or arm64. |
| `security apply` refuses on a machine with a graphical session | `setupvibe server security apply --dry-run` | Review the plan and repeat with `--confirm-security`. |
| Worker fails to join Docker Swarm | `setupvibe server swarm token worker` (on the manager) | Check the token on the manager, `--advertise-addr` and whether ports were opened with `setupvibe server security apply --swarm`. |
| Exit code 20 | `setupvibe server doctor` | A reboot is pending (for example after a kernel upgrade). Reboot and repeat the command, or use `auto --reboot`. |
| `install` or `update` exits with code 3 | `setupvibe server doctor` | `init` has not set up `mise` yet. Run `setupvibe server init`. |

More symptoms in [troubleshooting](../../../../server/docs/en/troubleshooting.md) and all codes in [exit codes](../../../../server/docs/en/exit-codes.md).

Back to [Server edition](README.md) or the [main documentation](../../README.md).
