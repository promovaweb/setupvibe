# Daily use of the WSL edition

This guide covers ongoing work on the Windows host with Debian distros on WSL 2: updating the executable, verifying the host, starting, stopping, exporting, importing and removing distros, plus common issues.

## Update the binary and inner stack

On the Windows host, use `upgrade` to update `setupvibe.exe`:

```powershell
setupvibe wsl upgrade --check
setupvibe wsl upgrade
```

Inside Debian, Linux tools are updated through the Remote edition (`setupvibe remote upgrade` and `setupvibe remote update`), as described in [Remote daily use](../remote/daily-use.md). Reference: [`upgrade`](../../../../platforms/wsl/docs/en/cli.md#bin-upgrade).

## Verify the host and distros

```powershell
setupvibe wsl doctor
setupvibe wsl check
setupvibe wsl distro list
setupvibe wsl distro status Debian
setupvibe wsl report --output setupvibe-report.md
```

Reference: [`doctor`](../../../../platforms/wsl/docs/en/cli.md#bin-doctor), [`check`](../../../../platforms/wsl/docs/en/cli.md#bin-check), [`distro list`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-list), [`distro status`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-status), [`report`](../../../../platforms/wsl/docs/en/cli.md#bin-report).

## Start, stop and remove distros

Removing a distro deletes all of its files. Always preview with `--dry-run` and repeat the exact name in `--confirm`:

```powershell
setupvibe wsl distro start Debian
setupvibe wsl distro stop Debian
setupvibe wsl distro remove DebianCopy --confirm DebianCopy --dry-run
setupvibe wsl distro remove DebianCopy --confirm DebianCopy
```

Reference: [`distro start`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-start), [`distro stop`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-stop), [`distro remove`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-remove).

## Backup and distro migration

Use `distro export` to create a `.tar` backup archive and `distro import` to clone or restore the distro to another folder or drive:

```powershell
setupvibe wsl distro export Debian D:\backup\debian.tar
setupvibe wsl distro import DebianCopy D:\backup\debian.tar --dir D:\wsl\DebianCopy --dry-run
setupvibe wsl distro import DebianCopy D:\backup\debian.tar --dir D:\wsl\DebianCopy
```

The `wsl` edition has no host migration path from SetupVibe 1; see [migration](../../../../platforms/wsl/docs/en/migration.md). Reference: [`distro export`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-export), [`distro import`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-import).

## Common issues

| Symptom | Command that confirms | Fix |
| --- | --- | --- |
| Exit code 10 on `check` | `setupvibe wsl doctor` | Windows is not ready for WSL 2 yet. Address the items listed by `doctor` and run `setupvibe wsl init` in an elevated PowerShell. |
| Exit code 7 on `init` | `setupvibe wsl doctor` | Missing administrator permissions. Open an elevated PowerShell under the same account and run `init` again. |
| Exit code 20 | `setupvibe wsl doctor` | Windows requires a reboot after enabling WSL 2. Restart and run the same command under the same account. |
| Exit code 2 (`USAGE`) on `auto`, `install` or `shell` | `setupvibe wsl --help` | Those commands belong to the Linux stack. Enter Debian with `setupvibe wsl distro shell Debian` and use `setupvibe remote`. |
| Exit code 11 on `distro provision` | `setupvibe wsl distro status Debian` | The guest is not Debian 12 or 13 on x64 or arm64. Create a Debian distro with `setupvibe wsl distro install`. |

More symptoms in [troubleshooting](../../../../platforms/wsl/docs/en/troubleshooting.md) and all codes in [exit codes](../../../../platforms/wsl/docs/en/exit-codes.md).

Back to [WSL edition](README.md) or the [main documentation](../../README.md).
