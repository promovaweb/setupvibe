# pagespeedfy

<!-- setupvibe:catalog:start -->

**pagespeedfy**: Official pagespeedfy CLI

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.0.3` | `exact` | optional | - |
| `macos` | `1.0.3` | `exact` | optional | - |
| `windows` | `1.0.3` | `exact` | optional | - |
| `omarchy` | `1.0.3` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | no |
| `debian` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | no |
| `omarchy` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | no |
| `macos` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | no |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** (`remote`, `macos`, `windows`) `pagespeedfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.0\.3(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3' -- pagespeedfy --version` (expected output: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.0\.3(?:\s\|$)`)
- **Kits:** [Promovaweb ecosystem](../../kits/promovaweb.md)
- **Official links:** [Official website](https://registry.npmjs.org/@promovaweb/pagespeedfy/1.0.3)

<!-- setupvibe:catalog:end -->

## What it is

Pagespeedfy queries the PageSpeed Insights API one page at a time, saves structured reports and compares before-and-after optimization runs. It is part of the Promovaweb Ecosystem kit.

## How SetupVibe installs it

- **`remote` and `macos`:** installs `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` via [mise](../../concepts/mise.md) with `mise use --global --yes`, without sudo, after its [Node.js](../languages/node.md) dependency. The `miseOptions` allow the scoped `@promovaweb` package through mise's npm trust policy.
- **`omarchy`:** installs the same spec into SetupVibe's isolated directory `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `mise install --yes` (leaving Omarchy's `~/.config/mise/config.toml` untouched) and links `~/.local/bin/pagespeedfy` automatically (`pagespeedfy:link`).
- **`windows`:** uses the `config` (`npm-global`) method, installing the global package `@promovaweb/pagespeedfy@1.0.3` via npm on Windows.
- **Version, verify and idempotency:** pinned to `1.0.3` (`exact`). Verify checks `pagespeedfy --version` against `1.0.3`. Re-running skips the item once verify passes.

```bash
setupvibe remote install pagespeedfy --dry-run
```

## Where the files go

- **`remote` and `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-pagespeedfy/1.0.3/` and shim at `~/.local/share/mise/shims/pagespeedfy`.
- **`omarchy` (isolated mise):** `~/.setupvibe/omarchy/mise/installs/` with a symlink at `~/.local/bin/pagespeedfy`.

## Practical guide

Configure your Google PageSpeed Insights API key:

```bash
pagespeedfy auth --help
```

Run a PageSpeed measurement for a published URL:

```bash
pagespeedfy run https://example.com/
```

Reprint a previously saved report:

```bash
pagespeedfy report <run-path>
```

Compare two runs of the same page (before and after):

```bash
pagespeedfy compare <before> <after>
```

## Configuration

Your API key is stored in `~/.pagespeedfy/credentials`. SetupVibe does not write credentials there.

## Remove

```bash
setupvibe remote remove pagespeedfy --dry-run
```

On `remote` and `macos`, removal runs `mise unuse --global --yes` for `npm:@promovaweb/pagespeedfy`. On `omarchy`, it runs `mise uninstall` in the isolated directory and removes only the managed symlink at `~/.local/bin/pagespeedfy`. Personal configs and project files are kept.

## Common problems

- **Another copy installed in `~/.npm-global` or global npm:** SetupVibe warns during install and `setupvibe remote doctor` reports `other-pagespeedfy`. Check `which -a pagespeedfy` and keep `~/.local/share/mise/shims` (or `~/.local/bin` on Omarchy) first in `PATH`.
- **`pagespeedfy: command not found` on Omarchy:** the symlink in `~/.local/bin/pagespeedfy` is missing or `~/.local/bin` is not on `PATH`. Run `setupvibe omarchy install pagespeedfy` and open a new shell (or run `exec $SHELL -l`).

## Links

- [Pagespeedfy official repository](https://github.com/promovaweb/pagespeedfy) and [npm package](https://registry.npmjs.org/@promovaweb/pagespeedfy/1.0.3)
- Kit: [Promovaweb Ecosystem](../../kits/promovaweb.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- CLI reference: [Remote](../../../../remote/docs/en/cli.md), [Omarchy](../../../../omarchy/docs/en/cli.md)

Back to [Promovaweb](README.md) or the [main documentation](../../README.md).
