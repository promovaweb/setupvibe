# SetupVibe 1 on Windows

In SetupVibe 1, Windows was served by `desktop.ps1` (Windows Edition Beta). In
SetupVibe 2, the `windows` edition prepares a smaller native kit and manages
WSL through the WSL module. This guide shows what changes and how to move from
one to the other.

## What changes

| SetupVibe 1 (`desktop.ps1`) | SetupVibe 2 (`windows`) |
| --- | --- |
| Windows utilities, Python 3.14, Node.js 24 LTS, Claude Code, Codex CLI and Antigravity CLI | PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript and Tailscale, plus optional Promovaweb CLIs |
| Python and Node.js downloaded from `python.org` and `nodejs.org` | Git, Node.js and Tailscale through WinGet or, without it, Chocolatey |
| OpenSSH through the signed `PowerShell/Win32-OpenSSH` MSI | OpenSSH through the Windows `OpenSSH.Client` capability |
| WSL configured in `.wslconfig` by the script | WSL through the WSL module and the `wsl` edition |
| `-Uninstall` removes what the script installed | `remove` and `update` refuse; each item leaves through the provider it came from |
| state in `%ProgramData%\SetupVibe\` | state in `~/.setupvibe/` |

## Before migrating

Check what SetupVibe 2 finds:

```powershell
{{bin}} system
{{bin}} migrate --dry-run
{{bin}} doctor
```

`migrate` looks for the `desktop.ps1` state files in
`%ProgramData%\SetupVibe\` (`wsl-feature-state.json`,
`wsl-firewall-inbound.txt`, `openssh-firewall-state.json`,
`windows-runtime-paths.json`, `windows-ai-cli-paths.json`,
`windows-package-paths.json`) and in `~/.setupvibe/windows-utilities.json`,
and lists them in `data.v1.windowsState`.

## Migrate

```powershell
{{bin}} migrate
{{bin}} init --allow-elevation
{{bin}} check
```

`migrate` writes `migratedFromV1` to `config.json`. The `desktop.ps1` files
stay where they are: SetupVibe 2 does not convert that state. `init` probes
the kit units and adopts what already passes its check, such as Git and a
Node.js LTS installed earlier; what already existed goes into
`selection.json` with `adopted`.

## Remove SetupVibe 1

To remove what `desktop.ps1` installed, use the removal mode of the script
itself, in an elevated PowerShell:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\desktop.ps1 -Uninstall
```

It restores the previous WSL and OpenSSH firewall state and keeps the
distribution data, the AI CLI credentials and the logs. Run `{{bin}} doctor`
afterwards: a unit that depended on something removed becomes pending again
and `init` repairs it.

The `--remove-legacy` option of `migrate` handles SetupVibe 1 duplicates on
Linux (`go`, `rbenv`, `npm-global`, `nodesource`) and removes nothing from
`desktop.ps1`.

## Saved edition

An earlier SetupVibe 2 build had the `desktop` edition. It no longer exists:
an `edition.json` with `desktop` counts as no saved edition, and on Windows
commands without a prefix use the `windows` edition. To save the choice:

```powershell
setupvibe edition set windows
```

The WSL distributions stay with the `wsl` edition, used by the WSL module.

## Limits

This move is only confirmed on a real Windows 11 machine: adopting the
executables installed by `desktop.ps1`, the OpenSSH capability next to the
old MSI, WinGet, UAC and real WSL.
