# mise

<!-- setupvibe:catalog:start -->

**mise**: Runtime and tool manager that installs and pins most inventory items.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `2026.11.6` | `exact` | default | `essencial`, `remoto` |
| `macos` | `2026.11.6` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `2026.11.6` | `exact` | default | `essencial`, `remoto` |
| `server` | `2026.11.6` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | no |
| `debian` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | no |
| `mint` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | no |
| `zorin` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | no |
| `arch` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | no |
| `macos` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | no |
| `wsl` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `mise --version` (expected output: `2026.11.6`); (`omarchy`) `mise --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://mise.jdx.dev/), [Official documentation](https://mise.jdx.dev/getting-started.html)

<!-- setupvibe:catalog:end -->

## What it is

`mise` is a user-space runtime and CLI tool manager. SetupVibe uses it as the core engine to install and pin exact versions of more than fifty catalog items (languages, terminal utilities, AI agents, DevOps tools, network tools and Promovaweb CLIs) without `sudo` and without relying on outdated distribution packages.

## How SetupVibe installs it

`mise` is an `initOnly` item installed during `setupvibe <edition> init` on `linux`, `remote`, `macos` and `server`, and is preinstalled on `omarchy`:

- On **Ubuntu, Debian, Mint, Zorin, Arch, Bluefin, macOS and WSL** (`linux`, `remote`, `macos`, `server`): SetupVibe downloads the exact binary `mise-v2026.11.6-{os}-{arch}` from the official GitHub release, verifies its SHA-256 against `shared/install/mise-sha256.json` or the release `SHASUMS256.txt` and writes `~/.local/bin/mise` with mode `0755`, without `sudo`.
- On **Omarchy** (`omarchy`): the method is `preinstalled`. SetupVibe uses the distribution's `mise` binary, but isolates the tools it installs under `MISE_DATA_DIR=~/.setupvibe/omarchy/mise`, running `mise install --yes <spec>` without editing Omarchy's `~/.config/mise/config.toml`.

There are no prior dependencies. The `verify` check runs `mise --version` (expecting `2026.11.6` outside Omarchy). On a second `init` run, `skipIf` skips the download when `~/.local/bin/mise --version` already starts with the pinned version.

```bash
setupvibe linux show mise
setupvibe linux init --dry-run
```

## Where the files go

- **`linux`, `remote`, `macos` and `server`:** binary at `~/.local/bin/mise`, installed tools in `~/.local/share/mise/installs/`, shims in `~/.local/share/mise/shims/`, global configuration in `~/.config/mise/config.toml` and lockfile at `~/.config/mise/mise.lock`.
- **`omarchy`:** system binary (`/usr/bin/mise`), isolated SetupVibe data directory in `~/.setupvibe/omarchy/mise/` and symlinks for exposed binaries (such as `pnpm`, Promovaweb CLIs and, when `omarchy.exposePhp` is enabled, `php`, `composer` and `laravel`) in `~/.local/bin/`.

## Practical guide

List tools and versions installed by `mise`:

```bash
mise ls
```

Show the active versions in the current directory:

```bash
mise ls --current
```

Pin a runtime version for the current project only (writes `mise.toml` in the folder):

```bash
mise use node@24
```

Run a command inside the environment and `PATH` resolved by `mise`:

```bash
mise exec -- node -v
```

Run the built-in `mise` diagnostic to check shims, activation and `PATH`:

```bash
mise doctor
```

On Omarchy, list tools managed inside SetupVibe's isolated directory:

```bash
MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise ls
```

## Configuration

Outside Omarchy, SetupVibe activates `mise` inside the managed `~/.zshrc` block (`eval "$("$HOME/.local/bin/mise" activate zsh)"`) during `shell apply` and updates `~/.config/mise/config.toml` when installing items with `mise use --global --yes`. During `install`, `update` and `verify`, SetupVibe sets `MISE_LOCKFILE=false`, and at the end of `auto` it writes `~/.config/mise/mise.lock` scoped to the current platform.

On Omarchy, SetupVibe leaves `~/.config/mise/config.toml` untouched; the `omarchy.exposePhp` key in `settings.json` (default `true`) controls whether `php`, `composer` and `laravel` from the isolated directory receive symlinks in `~/.local/bin`.

## Remove

Because `mise` is `initOnly` outside Omarchy and `preinstalled` on Omarchy, `remove` refuses to uninstall it so managed tools do not break:

```bash
setupvibe linux remove mise --dry-run
```

To remove SetupVibe and its shell block, use `setupvibe <edition> self uninstall`. Files in `~/.local/share/mise` and `~/.config/mise` remain until deleted manually.

## Common problems

- **A `mise`-installed tool is not found on `PATH`:** the shell block has not been loaded in the current session. Confirm with `setupvibe linux doctor` (`shell` and `path` findings) and open a new terminal or run `exec $SHELL -l`.
- **Another version manager (`rbenv`, `nvm`, `/usr/bin`) overrides `mise`:** `setupvibe linux doctor` reports `other-<id>` showing which path won on `PATH`. Remove the older copy or place `~/.local/share/mise/shims` ahead in `PATH`.
- **Cross-platform lockfile error when running `mise` manually:** an older `mise.lock` listing another platform can make `mise` resolve unsupported builds (such as PHP on Windows). Run `MISE_LOCKFILE=false mise ls` or regenerate the lockfile for the current platform.
- **On Omarchy, `php`, `composer` or `laravel` are missing from `PATH`:** `setupvibe omarchy doctor` reports `omarchy-path-<id>`. Enable `setupvibe omarchy config set omarchy.exposePhp true` and run `setupvibe omarchy install php` (or run via `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec -- <command>`).

## Links

- [Official website](https://mise.jdx.dev/)
- [Official documentation](https://mise.jdx.dev/getting-started.html)
- Kits that include this item: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md), [Shell and PATH](../../concepts/shell-and-path.md)
- Command reference: [Linux CLI (`init`)](../../../../linux/docs/en/cli.md#bin-init)

Back to [System](README.md) or to the [main documentation](../../README.md).
