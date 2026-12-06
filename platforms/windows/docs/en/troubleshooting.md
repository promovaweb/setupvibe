# Troubleshooting

`{{bin}} doctor` is the first command for any failure: it probes each native
kit unit and shows the action that fixes each finding, without changing
anything. What follows are the situations the code handles, with the symptom,
the cause, the command and the exit code.

| Symptom | Go to |
| --- | --- |
| everything exits with 11 | [Host outside support](#host-outside-support) |
| pending unit with 13 | [Administrator and UAC](#administrator-and-uac) |
| `init` exits with 20 | [Restart requested by OpenSSH](#restart-requested-by-openssh) |
| `init` or `doctor` exits with 10 only because of Tailscale | [Tailscale session](#tailscale-session) |
| Git, Node.js or Tailscale do not install | [WinGet and Chocolatey](#winget-and-chocolatey) |
| executable found, but the probe fails | [Executable that exists and fails](#executable-that-exists-and-fails) |
| `remove` and `update` exit with 11 | [Remove and update](#remove-and-update) |
| `skill` exits with 6 | [Skills without Node.js](#skills-without-nodejs) |
| `ssh copy-id` or `ssh test` exits with 10 | [SSH to a server](#ssh-to-a-server) |
| another run holds the lock | [Another run in progress](#another-run-in-progress) |
| corrupted Windows image | [Windows repair](#windows-repair) |
| icons turn into squares in the TUI | [Icons without a Nerd Font](#icons-without-a-nerd-font) |
| a piped command prints the help and exits with 2 | [No terminal](#no-terminal) |
| an MCP tool returns 2 | [MCP tool refuses options](#mcp-tool-refuses-options) |

## Host outside support

**Symptom.** Any command, except `edition`, `completion`, `docs` and `mcp`,
exits with 11 before reading the options.

**Cause.** The edition needs a Windows x64 client, build 22621 (Windows 11
22H2) or later. Windows Server, Windows on ARM, 32-bit Windows and older
builds are refused.

```powershell
{{bin}} system --no-update-check
```

`unsupportedReason` gives the reason. For a Linux server, use Remote on
Debian.

## Administrator and UAC

**Symptom.** A unit stays `·` pending with 13 and the message asks for
`--allow-elevation`.

**Cause.** WinGet, Chocolatey and the `OpenSSH.Client` capability need
administrator rights. Without `--allow-elevation`, SetupVibe does not try. In
an interactive session, WinGet raises its own UAC; without dialogs, or with
Chocolatey and OpenSSH, PowerShell must be elevated and belong to the same
user.

```powershell
{{bin}} init --allow-elevation
{{bin}} init --allow-elevation --non-interactive
```

An elevation with the credentials of another account writes to the wrong
profile; open the elevated PowerShell from your own account. UAC is only
confirmed on a real Windows 11 machine.

## Restart requested by OpenSSH

**Symptom.** `init`, `install openssh-client` or `doctor --fix` exits with 20.

**Cause.** The `OpenSSH.Client` capability finished and Windows asked for a
restart.

```powershell
Restart-Computer
{{bin}} init --allow-elevation
```

Run again as the same user after the restart. This path is only confirmed on
a real Windows 11 machine.

## Tailscale session

**Symptom.** Every unit is ready, but `tailscale-session` stays pending and
the command exits with 10.

**Cause.** Tailscale is installed, but its state is not `Running`.

Open Tailscale from the Start menu, approve the permissions and sign in to the
tailnet. Then:

```powershell
{{bin}} doctor
```

To prepare the kit without Tailscale, use
`{{bin}} auto --exclude tailscale --allow-elevation`.

## WinGet and Chocolatey

**Symptom.** Git, Node.js LTS or Tailscale stay pending with the provider
output in the finding.

**Cause.** SetupVibe uses WinGet; without it, Chocolatey. A package that
Chocolatey already registers is not installed again, and the finding asks you
to resolve it in Chocolatey. A provider network failure also becomes a pending
finding, with 10.

```powershell
winget --version
{{bin}} install git --allow-elevation
{{bin}} doctor --json
```

WinGet and Chocolatey behavior is only confirmed on a real Windows 11 machine.

## Executable that exists and fails

**Symptom.** The finding holds a path and says the executable failed its
probe.

**Cause.** SetupVibe found `git.exe`, `node.exe` or another executable on
`PATH` or in the installer folders, but `--version` failed. It does not
replace what exists.

Fix or remove the copy through the provider it came from and run
`{{bin}} doctor` again. Node.js must be an LTS release, with `npm` and `npx`
responding.

## Remove and update

**Symptom.** `remove` and `update` exit with 11 and
`reason: "unsupported-operation"`.

**Cause.** The Windows adapter neither removes nor updates. Use the provider
the item came from:

```powershell
winget upgrade Git.Git
npm install --global typescript@7.0.2
{{bin}} check
```

## Skills without Node.js

**Symptom.** `skill install` or `skill update` exits with 6.

**Cause.** Skills download through the npx of the native Node.js.

```powershell
{{bin}} install node --allow-elevation
{{bin}} skill install herdrfy --dry-run
```

The download through the native npx is only confirmed on a real Windows 11
machine.

## SSH to a server

**Symptom.** `ssh copy-id` or `ssh test` exits with 10.

**Cause.** The host key is not in `known_hosts`
(`StrictHostKeyChecking=yes`), the remote password was not accepted, the
server lacks `flock` and `awk`, or the server did not accept the chosen key.

```powershell
ssh dev@vps
{{bin}} ssh copy-id dev@vps --key ~/.ssh/trabalho.pub
{{bin}} ssh test dev@vps --key ~/.ssh/trabalho.pub
```

The first manual connection saves the host key after you check the
fingerprint. The exchange with a real server is only confirmed against one.

## Another run in progress

**Symptom.** The command exits with 30.

**Cause.** Another run holds `~/.setupvibe/run.lock`.

Wait for the other run to finish. The lock keeps the PID: check it with
`Get-Process -Id <pid>` before doing anything.

## Windows repair

**Symptom.** Installers fail with system errors or `sfc` points to corrupted
files.

```powershell
{{bin}} doctor --repair-windows --dry-run
{{bin}} doctor --repair-windows
```

It runs `DISM /Online /Cleanup-Image /RestoreHealth` and `sfc /scannow`, each
with a two-hour limit, in an elevated PowerShell. A failed step exits with 10.
The result is only confirmed on a real Windows 11 machine.

## Icons without a Nerd Font

**Symptom.** The TUI shows squares instead of icons.

```powershell
{{bin}} config set tui.icons false
```

`SETUPVIBE_ICONS=0` has the same effect for the session only.

## No terminal

**Symptom.** `{{bin}}` without arguments, in a pipe or in an agent, prints the
help and exits with 2; `{{bin}} tui` exits with 8.

Use the CLI with `--json`:

```powershell
{{bin}} doctor --json
```

## MCP tool refuses options

**Symptom.** The `install` tool with `force` or `external`, or the `init` tool
with `user`, `ssh_key` or `nopasswd`, returns 2.

**Cause.** The tool passes options the Windows CLI does not have. Send only
the fields this edition uses, or run the CLI in PowerShell. The tool does not
pass `--allow-elevation` either.
