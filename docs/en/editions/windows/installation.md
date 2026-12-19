# Installing the Windows edition

This step-by-step guide takes a clean Windows 11 x64 client to a ready native kit in PowerShell. Each step includes the command, what to check and the link to the [Windows reference](../../../../platforms/windows/docs/en/README.md).

## 1. Check requirements

Confirm the machine meets the prerequisites:

- Windows 11 x64 client, build 22621 or later (Windows Server, 32-bit and ARM are refused).
- PowerShell opened under your regular user account.
- An elevated PowerShell (Run as Administrator) under the same account for steps using `--allow-elevation`. WinGet may also prompt UAC in an interactive session.

See the full requirements in the [Windows overview](../../../../platforms/windows/docs/en/README.md).

## 2. Install the binary and verify the signature

In PowerShell, download [install.ps1](../../../../install.ps1), preview with `SETUPVIBE_INSTALL_DRY_RUN=1` and run it. The installer downloads `setupvibe-windows-x64.exe`, verifies `SHA256SUMS` and the Sigstore signature when `cosign` is available, writes the binary to `%LOCALAPPDATA%\Programs\SetupVibe` and adds that folder to the user `PATH`.

```powershell
$source = 'https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1'
$file = Join-Path $PWD 'install-setupvibe.ps1'
Invoke-WebRequest -Uri $source -OutFile $file
$env:SETUPVIBE_INSTALL_DRY_RUN = '1'; & $file; Remove-Item Env:SETUPVIBE_INSTALL_DRY_RUN
& $file
setupvibe --version
```

You should see `setupvibe <version>` in a new PowerShell window or when invoking the full path. See also [Quick install](../../getting-started/quick-install.md).

## 3. Choose and save the edition

On Windows, commands without an edition prefix default to `windows` when no edition is saved. Save the choice so the TUI opens directly in this edition.

```powershell
setupvibe edition set windows
setupvibe edition
```

You should see `windows` saved in `%USERPROFILE%\.setupvibe\edition.json`. Reference: [`edition set`](../../../../platforms/windows/docs/en/cli.md#setupvibe-edition-set).

## 4. Run `init`

Check the detected system and review the `init` plan. Then apply with `--allow-elevation` in an elevated PowerShell under the same account.

```powershell
setupvibe windows system
setupvibe windows init --dry-run
setupvibe windows init --allow-elevation
```

You should see Windows 11 x64 client detected in `system` and the base components checked in `init`. If Windows requires a reboot, the command exits with 20: reboot and run the same command again under the same account. Reference: [`system`](../../../../platforms/windows/docs/en/cli.md#bin-system), [`init`](../../../../platforms/windows/docs/en/cli.md#bin-init).

## 5. Choose a profile or native kit items

The Windows edition does not use `bundle`; the `essencial` profile installs the full native kit (PowerShell, OpenSSH Client, Git, Node.js, TypeScript, Tailscale and WSL) via WinGet (or Chocolatey when WinGet is missing) and npm. Promovaweb CLIs live in the `promovaweb` category and install via `--only` or `install`.

```powershell
setupvibe windows list
setupvibe windows list --category promovaweb
setupvibe windows show git
```

You should see the 17 items and the current status of each one. Reference: [`list`](../../../../platforms/windows/docs/en/cli.md#bin-list), [`show`](../../../../platforms/windows/docs/en/cli.md#bin-show).

## 6. Run `auto` or `install` with `--dry-run` first

Review the plan before applying. You can write the plan to a file (`--plan`) or install individual items with `install`.

```powershell
setupvibe windows auto --dry-run
setupvibe windows auto --allow-elevation
setupvibe windows install node typescript --dry-run
setupvibe windows install node typescript
setupvibe windows auto --only clickupfy --plan plan.json
```

In `--dry-run`, nothing is installed. On a real Windows 11 client, WinGet packages and global npm packages are installed and verified. Reference: [`auto`](../../../../platforms/windows/docs/en/cli.md#bin-auto), [`install`](../../../../platforms/windows/docs/en/cli.md#bin-install).

### Create an SSH key for Linux servers (optional)

```powershell
setupvibe windows ssh key create --name vps-dev
setupvibe windows ssh copy-id dev@vps --key $HOME\.ssh\vps-dev.pub
setupvibe windows ssh test dev@vps --key $HOME\.ssh\vps-dev.pub
```

Reference: [`ssh key create`](../../../../platforms/windows/docs/en/cli.md#bin-ssh-key-create), [`ssh copy-id`](../../../../platforms/windows/docs/en/cli.md#bin-ssh-copy-id), [`ssh test`](../../../../platforms/windows/docs/en/cli.md#bin-ssh-test).

## 7. Open the TUI

Open the TUI in Windows Terminal or PowerShell. The `windows` edition TUI includes the native inventory, Doctor, logs, Tailscale, machine resources and the WSL distros screen.

```powershell
setupvibe windows tui
setupvibe windows tui --tab wsl
```

You should see the Home screen with module cards and the key bar (`?` for help, `q` to quit). Reference: [`tui`](../../../../platforms/windows/docs/en/cli.md#bin-tui), [screens and keys](../../../../platforms/windows/docs/en/tui.md).

## 8. Run `doctor`

Verify binaries, WinGet, environment, Windows component store health and Tailscale.

```powershell
setupvibe windows doctor
setupvibe windows check
```

You should see each check passing or the suggested fix command. Reference: [`doctor`](../../../../platforms/windows/docs/en/cli.md#bin-doctor), [`check`](../../../../platforms/windows/docs/en/cli.md#bin-check).

## 9. Open a new PowerShell and check `PATH`

Open a new PowerShell window and confirm `%LOCALAPPDATA%\Programs\SetupVibe`, `git` and `node` are available in `PATH`.

```powershell
$env:PATH -split ';' | Select-String 'SetupVibe'
Get-Command setupvibe, git, node
```

You should see the path of each executable without errors. To also set up a full Linux environment in WSL 2, follow the [WSL edition installation guide](../wsl/installation.md).

Back to [Windows edition](README.md) or the [main documentation](../../README.md).
