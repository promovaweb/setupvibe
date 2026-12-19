# discordfy

<!-- setupvibe:catalog:start -->

**discordfy**: Official discordfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.1.5` | `exact` | optional | - |
| `macos` | `0.1.5` | `exact` | optional | - |
| `windows` | `0.1.5` | `exact` | optional | - |
| `omarchy` | `0.1.5` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | no |
| `debian` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | no |
| `macos` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | no |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `discordfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.1\.5(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5' -- discordfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.1\.5(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/discordfy/0.1.5)

<!-- setupvibe:catalog:end -->

## What it is

Discordfy is Promovaweb's CLI, TUI and MCP stdio server for sending rich Discord notifications and embeds through named, encrypted channel webhooks. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/discordfy` automatically (`discordfy:link`).
- **`windows`:** uses the `config` (`npm-global`) method, installing the global package `@promovaweb/discordfy@0.1.5` via npm on Windows.
- **Version, verify and idempotency:** pinned to `0.1.5` (`exact`). Verify checks `discordfy --version` against `0.1.5`. Re-running skips the item once verify passes.

```bash
setupvibe remote install discordfy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-discordfy/0.1.5/` and shim at `~/.local/share/mise/shims/discordfy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/discordfy`.

## Practical guide

Check runtime, settings and vault readability:

```bash
discordfy doctor
```

List channel webhooks saved in the encrypted vault:

```bash
discordfy webhooks list
```

Send a message to a named channel:

```bash
discordfy send --channel announcements --title "Deploy complete" --message "Release published successfully."
```

Open the TUI or start the MCP stdio server:

```bash
discordfy
discordfy mcp
```

## Configuration

Webhooks and preferences are stored encrypted under `~/.discordfy/` (`credentials.json` and `settings.json`). SetupVibe does not write secrets there.

## Remove

```bash
setupvibe remote remove discordfy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/discordfy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/discordfy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-discordfy`. Check `which -a discordfy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`discordfy: command not found` on Omarchy:** the symlink in `~/.local/bin/discordfy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install discordfy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [Discordfy official repository](https://github.com/promovaweb/discordfy) and [npm package](https://registry.npmjs.org/@promovaweb/discordfy/0.1.5)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
