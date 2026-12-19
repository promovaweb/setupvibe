# PowerShell

<!-- setupvibe:catalog:start -->

**PowerShell**: PowerShell

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `windows` | `system` | `system` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `config` | `powershell` | - | - |

- **Dependencies:** None.
- **Verify:** `powershell -NoProfile -Command $PSVersionTable.PSVersion`
- **Kits:** None.
- **Official links:** [Official website](https://learn.microsoft.com/powershell/)

<!-- setupvibe:catalog:end -->

## What it is

PowerShell is the shell and automation language on Windows. It is included in the `windows` edition as an `initOnly` item because SetupVibe relies on `powershell.exe` or `pwsh.exe` to check administrator privileges, add Windows capabilities (such as `OpenSSH.Client`) and inspect installed host tools.

## How SetupVibe installs it

On the `windows` edition, PowerShell is already provided by the operating system (`method: config`, `policy: system`). SetupVibe does not install a separate package for it:

- Locates `powershell.exe` or `pwsh.exe` on `PATH` and queries `$PSVersionTable.PSVersion.ToString()` with `-NoProfile -NonInteractive`.
- Does not require elevation for inspection.
- Has no prior dependencies.

The `verify` check runs `powershell -NoProfile -Command $PSVersionTable.PSVersion`. On subsequent runs, the check simply confirms that the executable responds.

```powershell
setupvibe windows show powershell
setupvibe windows check
```

## Where the files go

- **Windows PowerShell 5.1 (built into Windows):** `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`.
- **PowerShell 7 (when installed separately):** `C:\Program Files\PowerShell\7\pwsh.exe`.
- **User profile:** path returned by the `$PROFILE` variable.

## Practical guide

Show the active PowerShell version and edition:

```powershell
$PSVersionTable.PSVersion
```

Print the profile file path for the current session:

```powershell
$PROFILE
```

Check which executable resolves first on `PATH`:

```powershell
Get-Command git | Select-Object Source
```

List installed modules on the machine:

```powershell
Get-Module -ListAvailable | Select-Object -First 10 Name, Version
```

## Configuration

SetupVibe does not modify your `$PROFILE` file or change the machine-wide `ExecutionPolicy`. No `settings.json` key affects this item.

## Remove

Windows PowerShell is part of the operating system and `powershell` is `initOnly`; SetupVibe's `remove` does not remove it (exiting with code 11 on the `windows` edition). If you installed PowerShell 7 separately, uninstall it via WinGet (`winget uninstall Microsoft.PowerShell`).

## Common problems

- **`NOT_FOUND` error (exit code 6) reporting PowerShell is missing:** neither `powershell.exe` nor `pwsh.exe` is on the session `PATH`. Verify that `C:\Windows\System32\WindowsPowerShell\v1.0\` is in the system `Path` environment variable or install PowerShell 7 and open a new terminal.
- **Local script blocked by execution policy:** Windows may block `.ps1` scripts run outside SetupVibe. Check with `Get-ExecutionPolicy -List` and adjust only for the current user with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` if needed.

## Links

- [PowerShell official documentation](https://learn.microsoft.com/powershell/)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [Windows CLI](../../../../platforms/windows/docs/en/cli.md)

Back to [System](README.md) or to the [main documentation](../../README.md).
