# ReviOS

<!-- setupvibe:catalog:start -->

**ReviOS**: Downloads and checks the ReviOS Playbook and opens the AME Wizard.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `windows` | `latest` | `repository` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `windows` | `config` | `revios` | - | - |

- **Dependencies:** None.
- **Verify:** `reg query "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion" /v EditionSubVersion` (expected output: `ReviOS`)
- **Kits:** None.
- **Official links:** [Official website](https://revi.cc/), [Official documentation](https://revi.cc/revios/download)

<!-- setupvibe:catalog:end -->

## What it is

ReviOS is a lean version of Windows, kept by the project team at [revi.cc](https://revi.cc/). It is applied by a Playbook (`.apbx`) in the AME Wizard, which removes system components. ReviOS changes the whole Windows and has no automatic way back.

## How SetupVibe installs it

`revios` is an optional item of the `windows` edition. It never goes into the kits or into `auto`, and it does not go to `selection.json`. SetupVibe does not apply the Playbook. With the typed confirmation `REVIOS`, it reads the official releases of the AME Wizard and of the Playbook on GitHub, downloads the files, checks the SHA-256 published in the release and only then opens the AME Wizard, with no argument. You review and apply the Playbook there.

When the Playbook release does not carry the `.apbx` file directly, download the file on the official ReviOS page and pass its path in `--playbook-file`. SetupVibe does not reach other hosts.

## Where the files go

The checked files stay in `~/.setupvibe/downloads/revios/`, with the `revios.json` manifest. A file with a mismatched hash is deleted and nothing is opened.

## Practical guide

Read the warning and the plan without downloading anything:

```powershell
setupvibe windows install revios --dry-run
```

Make a full backup of the computer. Then download, check and open the AME Wizard:

```powershell
setupvibe windows install revios --confirm-revios REVIOS
```

With the `.apbx` downloaded from the official site:

```powershell
setupvibe windows install revios --confirm-revios REVIOS --playbook-file ReviOS.apbx
```

Check the state: `applied` only shows with the two documented Registry signals, `downloaded` with the checked files in the folder and `unknown` without them.

```powershell
setupvibe windows check revios --json
```

## Configuration

The item has no configuration of its own. It does not go into the `--config` file: a file that includes `revios` exits with `USAGE` (2). Through the MCP, the `windows_revios_status` tool only reads the state; `install` refuses `revios`.

## Remove

SetupVibe does not remove ReviOS. `remove revios` exits with `UNSUPPORTED_SYSTEM` (11), because ReviOS changes the operating system. To go back to the original Windows, reinstall Windows from the backup or from the official media. The downloaded files may be deleted from the `~/.setupvibe/downloads/revios/` folder.

## Common problems

- **`USAGE` (2):** the confirmation is not `REVIOS`, `revios` was asked together with other items, or `--playbook-file` is not `.apbx` or is over 400 MB.
- **`NOT_FOUND` (6):** the release carries no SHA-256, the Playbook release carries no direct file and `--playbook-file` is missing, or the given file does not exist.
- **`NETWORK_OR_API` (5):** network failure or GitHub API limit. Try again later.
- **`GENERIC_ERROR` (1):** mismatched SHA-256 (the file is deleted) or failure to open the AME Wizard (the checked files stay in the folder).

## Links

- [ReviOS](https://revi.cc/revios/download)
- [Playbook releases](https://github.com/meetrevision/playbook/releases/latest)
- [AME Wizard](https://ameliorated.io/)
- [AME Wizard releases](https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/latest)
- Manual: [Windows edition CLI](../../../../platforms/windows/docs/en/cli.md)
