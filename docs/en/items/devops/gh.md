# GitHub CLI

<!-- setupvibe:catalog:start -->

**GitHub CLI**: GitHub from the terminal.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `2.103.3` | `exact` | default | `essencial`, `remoto` |
| `macos` | `2.103.3` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `2.103.3` | `exact` | default | `essencial`, `remoto` |
| `server` | `2.103.3` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `gh@2.103.3` | - | no |
| `debian` | `mise` | `gh@2.103.3` | - | no |
| `mint` | `mise` | `gh@2.103.3` | - | no |
| `zorin` | `mise` | `gh@2.103.3` | - | no |
| `arch` | `mise` | `gh@2.103.3` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `gh@2.103.3` | - | no |
| `macos` | `mise` | `gh@2.103.3` | - | no |
| `wsl` | `mise` | `gh@2.103.3` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `gh --version` (expected output: `2.103.3`); (`omarchy`) `gh --version`
- **Kits:** [Docker and DevOps](../../kits/devops.md)
- **Official links:** [Official website](https://cli.github.com/), [Official documentation](https://cli.github.com/manual/)

<!-- setupvibe:catalog:end -->

## What it is

GitHub CLI (`gh`) brings pull requests, issues, releases, Actions workflows and authenticated GitHub API calls to the terminal. It is selected by default in the `essencial` and `remoto` profiles across Linux, macOS, Omarchy, Remote and Server editions.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server`:** installs `gh@2.103.3` through [mise](../../concepts/mise.md) with `mise use --global --yes gh@2.103.3`, without sudo and with no extra dependencies.
- **`omarchy`:** marked as `preinstalled` (`system`); SetupVibe only verifies the binary shipped by the distribution.
- **Version, verify and idempotency:** pinned to `2.103.3` (`exact`) outside Omarchy. Verify runs `gh --version` and checks for `2.103.3` (on Omarchy, `gh --version` only). Re-running skips the item once verify passes.

```bash
setupvibe linux install gh --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/gh/2.103.3/` and shim at `~/.local/share/mise/shims/gh`.
- **Omarchy:** system binary at `/usr/bin/gh`.
- **User config and credentials:** `~/.config/gh/config.yml` and `~/.config/gh/hosts.yml`.

## Practical guide

Authenticate your GitHub account from the terminal:

```bash
gh auth login
```

Check session status and token scopes:

```bash
gh auth status
```

Inspect the current repository and list open pull requests:

```bash
gh repo view
gh pr list
```

Create a pull request from the current branch:

```bash
gh pr create --fill
```

View your open issues, pull requests and mentions:

```bash
gh status
```

## Configuration

SetupVibe does not write files under `~/.config/gh/`. Login credentials (`gh auth login`) and preferences such as the Git protocol (`ssh` or `https`) stay under your control.

## Remove

```bash
setupvibe linux remove gh --dry-run
```

Outside Omarchy, removal runs `mise unuse --global --yes gh` and preserves `~/.config/gh/`. On Omarchy, `gh` is `preinstalled` and SetupVibe refuses to remove it.

## Common problems

- **Another `gh` binary shadows mise:** `setupvibe linux doctor` warns with `other-gh`. Check `which -a gh` and keep `~/.local/share/mise/shims` ahead of `/usr/bin` in `PATH`.
- **`To get started with GitHub CLI, please run: gh auth login`:** `gh` is installed but not authenticated yet. Run `gh auth login` and complete browser or token authentication.
- **Repository not detected:** `gh pr list` and `gh repo view` require a GitHub remote in the current directory; check with `git remote -v`.

## Links

- [GitHub CLI official website](https://cli.github.com/) and [Official manual](https://cli.github.com/manual/)
- Kit: [Docker and DevOps](../../kits/devops.md)
- Concepts: [mise](../../concepts/mise.md), [Profiles and inventory](../../concepts/profiles-and-inventory.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [DevOps](README.md) or the [main documentation](../../README.md).
