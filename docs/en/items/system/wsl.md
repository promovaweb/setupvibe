# WSL 2

<!-- setupvibe:catalog:start -->

**WSL 2**: WSL 2 base with mirrored networking, without a Linux distribution.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `wsl` | `latest` | `managed` | default | `essencial`, `remoto` |
| `linux` | `latest` | `managed` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `unsupported` | Windows only. | - | - |
| `debian` | `unsupported` | Windows only. | - | - |
| `mint` | `unsupported` | Windows only. | - | - |
| `zorin` | `unsupported` | Windows only. | - | - |
| `arch` | `unsupported` | Windows only. | - | - |
| `bluefin` | `unsupported` | Windows only. | - | - |
| `windows` | `config` | `wsl-base` | - | - |

- **Dependencies:** None.
- **Verify:** `wsl --status`
- **Kits:** None.
- **Official links:** [Official website](https://learn.microsoft.com/windows/wsl/)

<!-- setupvibe:catalog:end -->

## What it is

WSL 2 (Windows Subsystem for Linux) runs a real Linux kernel inside Windows in a lightweight virtual machine. SetupVibe installs only the WSL 2 base with mirrored networking (`networkingMode=mirrored`), without choosing or installing a Linux distribution for you, so Windows and Linux share `localhost` and ports.

## How SetupVibe installs it

The `wsl` item is supported only on a Windows host (on Linux distributions in the `linux` edition, its method is `unsupported` with reason `Windows only.`). On Windows (`wsl` edition, action `wsl-base`, `policy: managed`):

- Requires an elevated PowerShell (`auto` on Windows checks elevation; a restart may be required after enabling virtualization features).
- Runs `wsl.exe --install --no-distribution --web-download` followed by `wsl.exe --set-default-version 2` (skipped when `wsl.exe --status` already passes).
- Backs up `%UserProfile%\.wslconfig` once into `~/.setupvibe/backups/` and writes the managed block between `# >>> setupvibe >>>` and `# <<< setupvibe <<<` with mirrored networking, DNS tunneling, auto proxy, memory reclaim and sparse disks.

There are no prior dependencies. The `verify` check runs `wsl --status`. On a second run, installation is skipped by `skipIf` and the `.wslconfig` block is updated idempotently.

```powershell
setupvibe wsl show wsl
setupvibe wsl doctor
```

## Where the files go

- **Executable:** `C:\Windows\System32\wsl.exe`.
- **SetupVibe-managed configuration:** block between markers in `%UserProfile%\.wslconfig`.
- **Initial backup:** `%UserProfile%\.setupvibe\backups\`.

## Practical guide

Check the default version, kernel and network state of WSL:

```powershell
wsl --status
```

Update WSL and the Linux kernel to the latest version:

```powershell
wsl --update
```

List distributions available to install:

```powershell
wsl --list --online
```

Install a Linux distribution (for example Debian or Ubuntu):

```powershell
wsl --install -d Debian
```

List installed distributions and their current state:

```powershell
wsl --list --verbose
```

Shut down the WSL virtual machine to apply `.wslconfig` changes:

```powershell
wsl --shutdown
```

## Configuration

SetupVibe writes its managed block to `%UserProfile%\.wslconfig` enabling mirrored networking, DNS tunneling, auto proxy, gradual memory reclaim and sparse disks. You can adjust memory and processor limits outside the `# >>> setupvibe >>>` and `# <<< setupvibe <<<` markers, then run `wsl --shutdown`.

In the `wsl` edition, the Hyper-V firewall blocks inbound connections by default, and SetupVibe preserves that default. No `settings.json` key changes `wsl` installation.

## Remove

SetupVibe's `remove` does not uninstall the Windows WSL feature (`method: config`). To remove SetupVibe's `.wslconfig` block, run `setupvibe wsl self uninstall` or delete only the lines between the markers. Installed Linux distributions can be removed individually with `wsl --unregister <distro>`.

## Common problems

- **Inbound connections to services inside WSL are blocked:** `setupvibe wsl doctor` reports the `wsl-firewall` finding because the Hyper-V firewall blocks inbound traffic by default. Open only the port you need with `New-NetFirewallHyperVRule` in an elevated PowerShell.
- **Restart pending after enabling the WSL 2 base:** `doctor` reports `reboot`. Restart Windows and rerun the setup command.
- **Changes in `.wslconfig` do not take effect:** WSL reloads `.wslconfig` only after the VM stops completely. Run `wsl --shutdown` and reopen your distribution.

## Links

- [WSL official documentation](https://learn.microsoft.com/windows/wsl/)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [WSL CLI](../../../../platforms/wsl/docs/en/cli.md)

Back to [System](README.md) or to the [main documentation](../../README.md).
