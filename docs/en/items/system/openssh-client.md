# OpenSSH Client

<!-- setupvibe:catalog:start -->

**OpenSSH Client**: OpenSSH Client

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `windows` | `system` | `system` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `config` | `openssh-client` | - | - |

- **Dependencies:** None.
- **Verify:** `ssh -V`
- **Kits:** None.
- **Official links:** [Official website](https://www.openssh.com/)

<!-- setupvibe:catalog:end -->

## What it is

OpenSSH Client is the native Windows SSH client (`ssh`, `scp`, `sftp`, `ssh-keygen`). It is part of the `windows` edition native kit (`initOnly`) so you can generate keys, authenticate with GitHub and connect to Linux servers or remote hosts straight from PowerShell.

## How SetupVibe installs it

On the `windows` edition, SetupVibe manages OpenSSH Client as a system capability (`method: config`, `policy: system`) after confirming that [PowerShell](powershell.md) is available:

- Runs `Add-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0` in an elevated PowerShell of the same user, requiring `--allow-elevation`.
- If Windows reports `RestartNeeded`, the command exits with code `20` (`REBOOT_PENDING`).

The `verify` check runs `ssh -V` and the native kit probe also confirms `ssh-keygen` is present. On a second run, SetupVibe skips the step when both `ssh` and `ssh-keygen` are already on `PATH`.

```powershell
setupvibe windows show openssh-client
setupvibe windows auto --dry-run
```

## Where the files go

- **Windows binaries:** `C:\Windows\System32\OpenSSH\` (`ssh.exe`, `ssh-keygen.exe`, `scp.exe`, `sftp.exe`).
- **User keys and configuration:** `%UserProfile%\.ssh\` (`config`, `known_hosts`, `id_ed25519` and `id_ed25519.pub`).

## Practical guide

Check the installed OpenSSH client version:

```powershell
ssh -V
```

Generate an Ed25519 key pair for servers and Git:

```powershell
ssh-keygen -t ed25519 -C "you@example.com"
```

Connect to a remote Linux server:

```powershell
ssh user@server
```

Copy a file to a remote server with `scp`:

```powershell
scp .\file.txt user@server:~/file.txt
```

## Configuration

Your personal SSH client configuration lives in `%UserProfile%\.ssh\config`. SetupVibe never overwrites your keys or `config` file. No `settings.json` key affects this item.

## Remove

On the `windows` edition, `openssh-client` is `initOnly` and SetupVibe's `remove` does not uninstall Windows capabilities (exiting with code 11 pointing to the origin provider). To remove the capability manually on Windows, run in an elevated PowerShell:

```powershell
Remove-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0
```

## Common problems

- **Exit code 20 (`REBOOT_PENDING`) after adding the capability:** Windows requires a restart to finish activating `OpenSSH.Client`. Restart the machine and rerun `setupvibe windows auto` as the same user.
- **Error requesting `--allow-elevation`:** `Add-WindowsCapability` requires administrator privileges. Open an elevated PowerShell and pass `--allow-elevation`.
- **`ssh-keygen` missing even though `ssh` is on `PATH`:** another tool placed a partial `ssh.exe` ahead of `C:\Windows\System32\OpenSSH`. Check the resolution order with `where.exe ssh` and ensure the Windows OpenSSH folder is on `PATH`.

## Links

- [OpenSSH official website](https://www.openssh.com/)
- [OpenSSH in Windows documentation](https://learn.microsoft.com/windows-server/administration/openssh/openssh_overview)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [Windows CLI](../../../../platforms/windows/docs/en/cli.md)

Back to [System](README.md) or to the [main documentation](../../README.md).
