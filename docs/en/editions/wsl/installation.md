# Installing the WSL edition

This step-by-step guide enables WSL 2 on Windows 11, creates or adopts Debian, provisions the Remote edition inside the distro and verifies the environment. Each step includes the command, what to check and the link to the [WSL reference](../../../../platforms/wsl/docs/en/README.md).

## 1. Check requirements

Confirm the Windows host meets the prerequisites:

- Windows 11 x64 client, build 22621 or later, with virtualization enabled in firmware (BIOS/UEFI).
- An elevated PowerShell (Run as Administrator) under the same account to enable WSL 2.
- HTTPS access to GitHub to download the binary on Windows and inside Debian.

See the full requirements in the [WSL overview](../../../../platforms/wsl/docs/en/README.md).

## 2. Install the binary and verify the signature

The executable is the same as the Windows edition. Download [install.ps1](../../../../install.ps1), preview with dry-run and run it. The installer checks `SHA256SUMS` and the Sigstore signature (when `cosign` is present), writes `setupvibe.exe` to `%LOCALAPPDATA%\Programs\SetupVibe` and adds the folder to the user `PATH`.

```powershell
$source = 'https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1'
$file = Join-Path $PWD 'install-setupvibe.ps1'
Invoke-WebRequest -Uri $source -OutFile $file
$env:SETUPVIBE_INSTALL_DRY_RUN = '1'; & $file; Remove-Item Env:SETUPVIBE_INSTALL_DRY_RUN
& $file
setupvibe --version
```

You should see `setupvibe <version>` in a new PowerShell window. See also [Quick install](../../getting-started/quick-install.md).

## 3. Choose and save the edition

On Windows, commands without a prefix default to `windows` when no edition is saved. Pass the `wsl` prefix or save `wsl` as your default edition.

```powershell
setupvibe edition set wsl
setupvibe edition
```

You should see `wsl` saved in `%USERPROFILE%\.setupvibe\edition.json`. Reference: [`edition set`](../../../../platforms/wsl/docs/en/cli.md#setupvibe-edition-set).

## 4. Run `init` to enable WSL 2 and create Debian

Inspect the host with `system`, review the `init` plan and apply in an elevated PowerShell under the same account. `init` enables WSL 2 and creates or adopts the `Debian` distro. If Windows requires a reboot, the command exits with 20: restart and run it again under the same account.

```powershell
setupvibe wsl system
setupvibe wsl init --dry-run
setupvibe wsl init
setupvibe wsl distro status Debian
```

You should see WSL 2 enabled and `Debian` listed in `distro status`. To create a second distro with a custom name, use `setupvibe wsl distro install DebianDev --dry-run`. Reference: [`system`](../../../../platforms/wsl/docs/en/cli.md#bin-system), [`init`](../../../../platforms/wsl/docs/en/cli.md#bin-init), [`distro install`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-install), [`distro status`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-status).

## 5. Pick the distro and provision Remote inside it

The `wsl` edition does not install profiles or kits on the Windows host. Instead, inspect available distros and provision the Remote edition inside Debian. `distro provision` installs `/usr/local/bin/setupvibe` matching the host version (verified by SHA-256) and runs `setupvibe remote init` for the `--user` account.

```powershell
setupvibe wsl list --available
setupvibe wsl distro list
setupvibe wsl distro provision Debian --user ana --dry-run
setupvibe wsl distro provision Debian --user ana --ssh-key $HOME\.ssh\id_ed25519.pub
```

In `--dry-run`, you should see the Debian 12/13 check, binary installation and `ana` account setup steps. Reference: [`list`](../../../../platforms/wsl/docs/en/cli.md#bin-list), [`distro list`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-list), [`distro provision`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-provision).

## 6. Install the stack inside Debian with `--dry-run` first

Open a shell inside Debian from PowerShell and install your profile or kits with `setupvibe remote`:

```powershell
setupvibe wsl distro shell Debian
```

Inside Debian:

```bash
setupvibe edition set remote
setupvibe remote auto --profile essencial --dry-run
setupvibe remote auto --profile essencial
```

You should see the plan in `--dry-run` and, on apply, the full Linux stack installed inside Debian. For details on the inner steps, follow the [Remote installation guide](../remote/installation.md). Reference: [`distro shell`](../../../../platforms/wsl/docs/en/cli.md#bin-distro-shell), [`remote auto`](../../../../remote/docs/en/cli.md#auto).

## 7. Open the TUI

In PowerShell on the Windows host, open the TUI on the WSL screen to inspect and manage your distros (the `wsl` TUI has six modules: Logs, Tailscale, System, About, WSL and Ansible).

```powershell
setupvibe wsl tui
setupvibe wsl tui --tab wsl
```

You should see the distro list on the left and details of the selected instance on the right (`?` opens help and `q` quits). Reference: [`tui`](../../../../platforms/wsl/docs/en/cli.md#bin-tui), [screens and keys](../../../../platforms/wsl/docs/en/tui.md).

## 8. Run `doctor`

On the Windows host, verify virtualization, the WSL backend and pending reboots. Inside Debian, run `setupvibe remote doctor`.

```powershell
setupvibe wsl doctor
setupvibe wsl check
```

You should see `doctor` pass without errors and `check` exit with 0 (exit code 10 means the host still needs fixes). Reference: [`doctor`](../../../../platforms/wsl/docs/en/cli.md#bin-doctor), [`check`](../../../../platforms/wsl/docs/en/cli.md#bin-check).

## 9. Open a new shell and check `PATH`

In a new Windows PowerShell, confirm `setupvibe`. Inside a new Debian shell (`setupvibe wsl distro shell Debian`), confirm `/usr/local/bin`, `~/.local/bin` and the `mise` shims are in `PATH`.

```powershell
Get-Command setupvibe
setupvibe wsl distro shell Debian
```

```bash
echo "$PATH"
which setupvibe mise
```

You should see the binary available both on the Windows host and inside the Debian distro.

Back to [WSL edition](README.md) or the [main documentation](../../README.md).
