# Troubleshooting

Each section gives the symptom, the cause, the command that fixes it and the exit code. Before opening an issue, run `{{bin}} doctor --json` and `{{bin}} report` and attach both outputs.

## Edition refused on this system

**Symptom.** `The wsl edition requires a Windows x64 host.` or `requires a Windows client, not Windows Server`, with exit code 11.

**Cause.** The WSL edition runs only on a Windows x64 client. Windows Server, Windows on ARM, 32-bit Windows, Linux and macOS are refused.

**What to do.** Inside a distribution, use the Remote edition. On Windows Server, the edition is not supported.

```powershell
{{bin}} system --no-update-check   # shows the refusal reason
```

## Distribution commands do not show up

**Symptom.** `setupvibe distro list` answers as the Windows edition, or `distro` is unknown, with exit code 2.

**Cause.** On Windows, without a saved edition, the binary uses the `windows` edition.

**What to do.** Use the `wsl` prefix or save the edition.

```powershell
setupvibe edition set wsl   # commands without a prefix now use the WSL edition
```

## Linux command on the host

**Symptom.** `install`, `update`, `remove`, `auto`, `shell`, `skill` or `user` exit with code 2 and the message `The WSL edition manages distributions from the Windows host.`

**Cause.** These commands install and configure Linux. In the WSL edition, they belong to Remote, inside the distribution.

**What to do.** Prepare Remote and run the command inside the distribution.

```powershell
{{bin}} distro provision Debian --user ana   # installs Remote in the distribution
{{bin}} distro shell Debian   # enter and run setupvibe remote install
```

## Pending restart

**Symptom.** `init` exits with code 20 before any step, even with `--dry-run`, or after enabling the Windows features.

**Cause.** Windows has a pending CBS or Windows Update restart, or `dism.exe` or `wsl.exe` asked for a restart (code 3010).

**What to do.** Restart, sign in as the same user and run `init` again. Steps already done are skipped.

```powershell
{{bin}} doctor   # reboot: true confirms the pending restart
{{bin}} init   # after the restart
```

## Virtualization disabled

**Symptom.** `init` exits with code 3 and `Enable virtualization in the firmware.`

**Cause.** `doctor` reads `firmware: false` and `hypervisor: false`: virtualization is disabled in the machine firmware.

**What to do.** Enable virtualization (Intel VT-x or AMD-V) in the firmware settings and run `init` again.

```powershell
{{bin}} doctor --json   # check firmware and hypervisor
```

## PowerShell without elevation

**Symptom.** `init` exits with code 7 and `Open an elevated PowerShell as the same user and run init again.`

**Cause.** Enabling `VirtualMachinePlatform` and `Microsoft-Windows-Subsystem-Linux` through `dism.exe` needs elevation (codes 740 or 5).

**What to do.** Open PowerShell as administrator with the same account and run `init` again. The distribution is registered for the user running the command.

```powershell
{{bin}} init --dry-run   # check the steps first
```

## WSL not found

**Symptom.** `distro list`, `distro status` and the other actions exit with code 6 and ask for `setupvibe wsl init`.

**Cause.** `wsl.exe` is not on the PATH: the Windows feature has not been enabled yet.

**What to do.** Run `init`. If `wsl.exe` does not show up after the features, `init` exits with 10; restart and run it again.

```powershell
{{bin}} init   # enables WSL 2
```

## Distribution not registered after the install

**Symptom.** `init` or `distro install` exit with code 10 and `Finish the first start of the distribution in Windows and run init again.`

**Cause.** `wsl.exe --install --no-launch` finished, but the distribution registration does not exist yet.

**What to do.** Open Debian from the Start menu once, finish the first start and run the command again, which adopts the distribution.

```powershell
{{bin}} distro install Debian   # adopts the distribution after the first start
```

## Distribution that is not Debian

**Symptom.** `init`, `distro install` or `distro provision` exit with code 11.

**Cause.** The distribution with that name is not Debian 12 or 13, or the guest CPU is neither x64 nor arm64.

**What to do.** Use another name to create a Debian, or manage the other distribution outside SetupVibe.

```powershell
{{bin}} distro install Debian-dev   # new Debian under another name
```

## Distribution on WSL 1

**Symptom.** `init`, `distro install` or `distro provision` exit with code 3.

**Cause.** The distribution is registered on WSL 1.

**What to do.** Convert the distribution to WSL 2 with `wsl.exe` itself and run the command again.

```powershell
wsl.exe --set-version Debian 2   # converts to WSL 2
```

## Another operation in progress

**Symptom.** Exit code 30.

**Cause.** Another WSL operation holds `~/.setupvibe/virtualization/wsl/lock.sqlite`, from another window, the TUI or MCP.

**What to do.** Wait for the other operation to finish and run it again. `distro list`, `distro status` and `distro shell` take no lock.

```powershell
{{bin}} distro list   # works while the lock is busy
```

## State that does not match

**Symptom.** `distro start` or `distro stop` exit with code 3 and `The observed state does not match the operation.`

**Cause.** The distribution did not reach `running` within 30 seconds, or `stopped` within 6 seconds.

**What to do.** Read the state and try again; if it persists, shut WSL down entirely.

```powershell
{{bin}} distro status Debian   # current state
wsl.exe --shutdown   # shuts every distribution down
```

## Shell without a terminal

**Symptom.** `distro shell` exits with code 8.

**Cause.** The shell needs an interactive terminal. `--json`, MCP and redirected output do not work.

**What to do.** Run it in Windows Terminal, without `--json`.

```powershell
{{bin}} distro shell Debian   # on an interactive terminal
```

## Remote preparation with a network failure

**Symptom.** `distro provision` exits with code 5.

**Cause.** The host did not download the version's `SHA256SUMS`, the signature did not match, or Remote in the guest had no network.

**What to do.** Check the host and distribution network and run it again. Without cosign on the host, only the SHA-256 is checked.

```powershell
{{bin}} distro provision Debian --user ana --dry-run   # the plan shows the signature
```

## Login refused

**Symptom.** `distro provision` exits with code 2.

**Cause.** `--user` does not follow `[a-z_][a-z0-9_-]{0,31}`, starts with `_` or `systemd-`, or is a service account such as `root`, `daemon` or `docker`; or the public key could not be read.

**What to do.** Use a personal login and check the key file.

```powershell
{{bin}} distro provision Debian --user ana --ssh-key $env:USERPROFILE\.ssh\id_ed25519.pub   # valid login and key
```

## Export refused

**Symptom.** `distro export` exits with code 3 or 2.

**Cause.** The target already exists (3), or the path is not absolute on a Windows drive, has a forbidden character or uses a reserved name such as `CON` (2).

**What to do.** Pick a new file with a full path.

```powershell
{{bin}} distro export Debian D:\backup\debian-2026-12-06.tar   # new file
```

## Import refused

**Symptom.** `distro import` exits with code 3 or 6.

**Cause.** The name is already registered or the `--dir` folder has content (3), or the file does not exist (6).

**What to do.** Use a free name and an empty or new folder.

```powershell
{{bin}} distro import Debian-copy D:\backup\debian.tar --dir D:\WSL\Debian-copy --dry-run   # checks first
```

## Removal refused

**Symptom.** `distro remove` exits with code 2 and `Unregister erases the data. Export the distribution and confirm with --confirm NAME.`

**Cause.** `--confirm` is not equal to the registered name, with the same case.

**What to do.** Check the exact name and export first, if you want a copy.

```powershell
{{bin}} distro list   # exact registry name
{{bin}} distro remove Debian --confirm Debian --dry-run   # removal plan
```

## MCP tool returns isError

**Symptom.** A tool answers with `isError: true`.

**Cause.** The response `exitCode` gives the reason: 2 when the tool asks for a command WSL does not have (`install`, `remove`, `update`, `migrate`) or when `wsl_distro` applies without `confirm`; 11 outside a Windows x64 client.

**What to do.** Read `exitCode` before `isError` and use `wsl_distro` for distributions.

```powershell
{{bin}} mcp --list   # available tools
```

## Ansible that is not installed

**Symptom.** `Ansible is not installed: the program ... was not found`.

**Cause.** Ansible was not installed, or the terminal does not have `~/.local/bin` in the `PATH` yet.

**What to do.** Ansible does not run on Windows. Install and use it inside the distribution, with the Remote edition. On this host, `project`, `key` and reading secrets work without it.

```bash
setupvibe remote install ansible
setupvibe remote ansible doctor
```

**Exit code.** `6`.

## Ansible key missing or wrong

**Symptom.** `has no key in the vault` or `does not open`, when you save a secret or a key. In `ansible ping`, `Attempting to decrypt but no vault secrets found`.

**Cause.** The key of the environment is not on this machine, or it is of another environment or from before a change. Nothing is changed.

**What to do.** See the state, import the current copy or save the key that the team uses. Without any copy, the secrets do not open anymore.

```bash
{{bin}} ansible key list
{{bin}} ansible key import ~/production.svkey
```

**Exit code.** `4`; in `ping`, `5`.
