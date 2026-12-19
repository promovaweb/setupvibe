# Daily use of the Windows edition

This guide covers ongoing maintenance on Windows 11: updating the executable, verifying and repairing the system, understanding `update` and `remove` limits, exporting preferences and troubleshooting common issues.

## Update the binary and tools

Use `upgrade` to update `setupvibe.exe`:

```powershell
setupvibe windows upgrade --check
setupvibe windows upgrade
```

`update` is not yet implemented for the Windows catalog: it exits with 11 and names the provider for each item (WinGet, Chocolatey, Windows capability or npm). Update packages directly through that provider and confirm with `setupvibe windows check`. Reference: [`upgrade`](../../../../platforms/windows/docs/en/cli.md#bin-upgrade), [`update`](../../../../platforms/windows/docs/en/cli.md#bin-update).

## Verify the environment and repair Windows

`doctor` inspects executables, WinGet, environment and Tailscale. With `--fix`, it applies kit fixes; with `--repair-windows`, it runs DISM and SFC in an elevated session to repair the Windows component store.

```powershell
setupvibe windows doctor
setupvibe windows doctor --fix --allow-elevation
setupvibe windows doctor --repair-windows --dry-run
setupvibe windows check
setupvibe windows report --output setupvibe-report.md
```

Reference: [`doctor`](../../../../platforms/windows/docs/en/cli.md#bin-doctor), [`check`](../../../../platforms/windows/docs/en/cli.md#bin-check), [`report`](../../../../platforms/windows/docs/en/cli.md#bin-report).

## Remove items or SetupVibe itself

Like `update`, `remove` is not yet implemented for the Windows catalog and exits with 11 naming the provider (WinGet, Chocolatey or npm). To remove the SetupVibe binary and state files, preview `self uninstall` first:

```powershell
setupvibe windows self uninstall --dry-run
```

Reference: [`remove`](../../../../platforms/windows/docs/en/cli.md#bin-remove), [`self uninstall`](../../../../platforms/windows/docs/en/cli.md#bin-self-uninstall).

## Backup and migration

### Export and import settings

```powershell
setupvibe windows config export > setupvibe-windows-backup.json
setupvibe windows config import setupvibe-windows-backup.json --dry-run
```

Reference: [`config export`](../../../../platforms/windows/docs/en/cli.md#bin-config-export), [`config import`](../../../../platforms/windows/docs/en/cli.md#bin-config-import).

### Migrate from SetupVibe 1

If the machine used `desktop.ps1` from SetupVibe 1, review the plan with `migrate --dry-run` and read the migration guide:

```powershell
setupvibe windows migrate --dry-run
```

Reference: [`migrate`](../../../../platforms/windows/docs/en/cli.md#bin-migrate), [migration guide](../../../../platforms/windows/docs/en/migration.md).

## Common issues

| Symptom | Command that confirms | Fix |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) | `setupvibe windows system` | The host is Windows Server, 32-bit, ARM or older than build 22621. The edition requires Windows 11 x64 client 22621+. |
| Exit code 11 on `update` or `remove` | `setupvibe windows show <item>` | The operation is not yet implemented for the Windows catalog. Use the provider named in the message (WinGet, Chocolatey or npm) and confirm with `setupvibe windows check`. |
| Exit code 13 | `setupvibe windows doctor` | The step needs administrator privileges. Open an elevated PowerShell under the same account and repeat with `--allow-elevation`. |
| Exit code 20 | `setupvibe windows doctor` | Windows has a pending reboot. Restart the machine and run the command again under the same account. |
| `setupvibe` not found after `install.ps1` | `$env:PATH -split ';'` | Open a new PowerShell window to reload the user `PATH` or call `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe`. |

More symptoms in [troubleshooting](../../../../platforms/windows/docs/en/troubleshooting.md) and all codes in [exit codes](../../../../platforms/windows/docs/en/exit-codes.md).

Back to [Windows edition](README.md) or the [main documentation](../../README.md).
