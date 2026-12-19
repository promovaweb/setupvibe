# Git

<!-- setupvibe:catalog:start -->

**Git**: Git

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `windows` | `system` | `system` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `winget` | `Git.Git` | - | no |

- **Dependencies:** None.
- **Verify:** `git --version`
- **Kits:** None.
- **Official links:** [Official website](https://git-scm.com/)

<!-- setupvibe:catalog:end -->

## What it is

Git is the distributed version control system used across source repositories and by SetupVibe's own tooling. It is part of the `windows` edition native kit (`initOnly`) so the Windows host always has `git` available on `PATH` from the initial setup.

## How SetupVibe installs it

On the `windows` edition, SetupVibe installs Git (`Git.Git`) without pinning a version (`policy: system`), using the package provider available on the machine:

- **WinGet (default):** runs `winget install --exact --id Git.Git --source winget --silent --disable-interactivity --accept-package-agreements --accept-source-agreements`. Requires `--allow-elevation` (may show a UAC prompt in an interactive session).
- **Chocolatey (fallback when WinGet is missing):** runs `choco install git --yes --no-progress` in an elevated PowerShell of the same user. If Chocolatey already registers `git`, SetupVibe avoids reinstalling it through WinGet.

There are no prior dependencies. The `verify` check runs `git --version` and expects exit code 0. On a second run, SetupVibe skips installation when `git --version` already succeeds on `PATH`.

```powershell
setupvibe windows show git
setupvibe windows auto --dry-run
```

## Where the files go

- **Binaries:** `C:\Program Files\Git\cmd\git.exe` (and `C:\Program Files\Git\bin\`).
- **Global user configuration:** `%UserProfile%\.gitconfig`.

## Practical guide

Check the installed Git version:

```powershell
git --version
```

Set your global name and email before making commits:

```powershell
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

Clone a remote repository:

```powershell
git clone https://github.com/promovaweb/setupvibe.git
```

Inspect the current repository state and recent commits:

```powershell
git status
git log --oneline -n 5
```

## Configuration

SetupVibe does not overwrite `%UserProfile%\.gitconfig` when installing `git`. No `settings.json` key changes this item.

## Remove

On the `windows` edition, `git` is `initOnly` and `remove` does not uninstall native kit packages (exiting with code 11 pointing to the origin provider). To uninstall Git manually on Windows, use the provider that installed it:

```powershell
winget uninstall --exact --id Git.Git
```

## Common problems

- **Error requesting `--allow-elevation`:** installing through WinGet or Chocolatey requires administrator rights. Rerun the command in an elevated PowerShell with `--allow-elevation`.
- **`git` is not recognized right after installation:** the current terminal still holds the old Windows registry `PATH`. Open a new PowerShell window and confirm with `git --version`.
- **Conflict between WinGet and Chocolatey:** if Chocolatey already registers `git` while the binary is missing from `PATH`, SetupVibe stops and asks you to repair the package through Chocolatey (`choco upgrade git --force`).

## Links

- [Official website](https://git-scm.com/)
- [Git documentation](https://git-scm.com/doc)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [Windows CLI](../../../../platforms/windows/docs/en/cli.md)

Back to [System](README.md) or to the [main documentation](../../README.md).
