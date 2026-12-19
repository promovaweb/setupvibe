# GitHub Copilot CLI

<!-- setupvibe:catalog:start -->

**GitHub Copilot CLI**: GitHub Copilot in the terminal.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.0.109` | `exact` | optional | - |
| `macos` | `1.0.109` | `exact` | optional | - |
| `omarchy` | `system` | `system` | optional | - |
| `linux` | `1.0.109` | `exact` | optional | - |
| `server` | `1.0.109` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@github/copilot@1.0.109` | - | no |
| `debian` | `mise` | `npm:@github/copilot@1.0.109` | - | no |
| `mint` | `mise` | `npm:@github/copilot@1.0.109` | - | no |
| `zorin` | `mise` | `npm:@github/copilot@1.0.109` | - | no |
| `arch` | `mise` | `npm:@github/copilot@1.0.109` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `npm:@github/copilot@1.0.109` | - | no |
| `macos` | `mise` | `npm:@github/copilot@1.0.109` | - | no |
| `wsl` | `mise` | `npm:@github/copilot@1.0.109` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `linux`, `server`) `copilot --version` (expected output: `1.0.109`); (`omarchy`) `copilot --version`
- **Kits:** [AI](../../kits/ai.md)
- **Official links:** [Official website](https://github.com/features/copilot/cli)

<!-- setupvibe:catalog:end -->

## What it is

GitHub Copilot CLI (`copilot`) brings the GitHub Copilot coding agent to the terminal with repository, issue and pull request context. It is included in SetupVibe's AI kit for GitHub Copilot subscribers.

## How SetupVibe installs it

- **`linux`, `remote`, `macos` and `server`:** installs `npm:@github/copilot@1.0.109` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency.
- **`omarchy`:** marked as `preinstalled` (`system`).
- **Version, verify and idempotency:** pinned to `1.0.109` (`exact`) outside Omarchy. Verify checks `copilot --version` (expecting `1.0.109` outside Omarchy). Re-running skips the item once verify succeeds.

```bash
setupvibe linux install copilot --dry-run
```

## Where the files go

- **mise installation:** `~/.local/share/mise/installs/npm-github-copilot/1.0.109/` and shim at `~/.local/share/mise/shims/copilot`.
- **Omarchy:** binary managed by the distribution.
- **User configuration and state:** `~/.copilot/`.

## Practical guide

Verify the installed version:

```bash
copilot --version
```

Launch an interactive session inside a repository (use `/login` inside the session to sign in to GitHub):

```bash
copilot
```

List command-line options:

```bash
copilot --help
```

Enable experimental features for a session:

```bash
copilot --experimental
```

## Configuration

Sign in with `/login` inside the agent (GitHub OAuth) or set a personal access token with the *Copilot Requests* permission in `GH_TOKEN` (or `GITHUB_TOKEN`). Settings live under `~/.copilot/`, and SetupVibe does not modify them.

## Remove

```bash
setupvibe linux remove copilot --dry-run
```

Outside Omarchy, removal runs `mise unuse --global --yes npm:@github/copilot` and preserves `~/.copilot/`. On Omarchy, `copilot` is `preinstalled` and SetupVibe does not remove it.

## Common problems

- **Request refused due to missing subscription:** an active GitHub Copilot plan is required on the authenticated account. Re-run `/login` or verify `GH_TOKEN` scopes.
- **Repository issues or PRs not detected:** launch `copilot` inside a Git clone with a GitHub remote (`git remote -v`).

## Links

- [GitHub Copilot CLI official website](https://github.com/features/copilot/cli)
- Kit: [AI](../../kits/ai.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Linux](../../../../linux/docs/en/cli.md), [Remote](../../../../remote/docs/en/cli.md)

Back to [AI](README.md) or the [main documentation](../../README.md).
