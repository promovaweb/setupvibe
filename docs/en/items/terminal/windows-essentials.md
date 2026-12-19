# Windows essentials

<!-- setupvibe:catalog:start -->

**Windows essentials**: 7-Zip, PowerShell 7 and Windows Terminal.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `linux` | `latest` | `managed` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `unsupported` | Windows only. | - | - |
| `debian` | `unsupported` | Windows only. | - | - |
| `mint` | `unsupported` | Windows only. | - | - |
| `zorin` | `unsupported` | Windows only. | - | - |
| `arch` | `unsupported` | Windows only. | - | - |
| `bluefin` | `unsupported` | Windows only. | - | - |

- **Dependencies:** None.
- **Verify:** `pwsh --version`
- **Kits:** None.
- **Official links:** [Official website](https://learn.microsoft.com/windows/terminal/)

<!-- setupvibe:catalog:end -->

## What it is

The `windows-essentials` item is a Windows-only group that installs three core utilities expected on a Windows host:

- **7-Zip (`7zip.7zip`):** archive tool for ZIP, 7z, tar and gz files.
- **PowerShell 7 (`Microsoft.PowerShell`):** modern cross-platform shell (`pwsh`) replacing Windows PowerShell 5.1.
- **Windows Terminal (`Microsoft.WindowsTerminal`):** tabbed terminal emulator with profiles for PowerShell, CMD and WSL plus Nerd Font support.

## How SetupVibe installs it

This item is defined in the `linux` edition catalog strictly for the `windows` system; on Linux and macOS it is marked as `unsupported` (`Windows only.`). It tracks WinGet's `latest` version and requires no prior dependencies.

On Windows, SetupVibe runs three sequential `winget` steps, one per package:

1. `winget install --exact --id 7zip.7zip --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`
2. `winget install --exact --id Microsoft.PowerShell --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`
3. `winget install --exact --id Microsoft.WindowsTerminal --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`

Installers writing to `Program Files` may trigger a UAC elevation prompt. Because the item lists multiple `winget` IDs, each step checks `winget list --exact --id <id>` in `skipIf` so packages already installed are skipped on a second run (idempotency). Final verification runs `pwsh --version` (reading the Windows registry `PATH` as well).

```powershell
setupvibe linux install windows-essentials --dry-run
```

## Where the files go

- **7-Zip:** `C:\Program Files\7-Zip\` (`7z.exe`).
- **PowerShell 7:** `C:\Program Files\PowerShell\7\` (`pwsh.exe`, registered on system `PATH`).
- **Windows Terminal:** MSIX package from Microsoft Store/WinGet, launched via `wt.exe` with settings at `%LOCALAPPDATA%\Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json`.

## Practical guide

Verify that PowerShell 7 responds:

```powershell
pwsh --version
```

Check all three packages registered in WinGet:

```powershell
winget list --exact --id 7zip.7zip
winget list --exact --id Microsoft.PowerShell
winget list --exact --id Microsoft.WindowsTerminal
```

Open a new Windows Terminal tab running PowerShell 7 in the current directory:

```powershell
wt -w 0 new-tab -d . pwsh
```

List the contents of a ZIP archive using 7-Zip:

```powershell
& "C:\Program Files\7-Zip\7z.exe" l archive.zip
```

## Configuration

SetupVibe does not edit Windows Terminal's `settings.json` or PowerShell 7's `$PROFILE` and defines no settings keys for this item. To configure fonts, themes or the default profile in Windows Terminal, press `Ctrl+,` inside the app.

## Remove

Preview removal before applying it:

```powershell
setupvibe linux remove windows-essentials --dry-run
```

Because these packages are managed by WinGet, SetupVibe protects them by default and requires `--include-native` (`setupvibe linux remove windows-essentials --include-native`), which runs `winget uninstall --exact --id <id> --silent --disable-interactivity` for all three IDs (`7zip.7zip`, `Microsoft.PowerShell` and `Microsoft.WindowsTerminal`). User profiles and `settings.json` remain intact. On non-Windows systems, removal is refused as unavailable.

## Common problems

- **`pwsh` not found right after installation:** the installer updated the Windows registry `PATH`, but the existing shell window has not reloaded it. Open a new terminal or Windows Terminal window and run `pwsh --version`.
- **WinGet fails due to stale sources:** run `winget source update` in PowerShell and retry `setupvibe linux install windows-essentials`.
- **`Windows only.` reported on Linux or macOS:** expected behavior, since this group applies only to Windows hosts.

## Links

- [Windows Terminal documentation](https://learn.microsoft.com/windows/terminal/)
- [PowerShell](https://microsoft.com/powershell)
- [Official 7-Zip website](https://www.7-zip.org/)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
