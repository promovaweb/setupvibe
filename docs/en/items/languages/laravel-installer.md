# Laravel CLI

<!-- setupvibe:catalog:start -->

**Laravel CLI**: Official Laravel CLI (`laravel new`, `dev`, `artisan`).

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.5.5` | `exact` | optional | - |
| `macos` | `0.5.5` | `exact` | optional | - |
| `omarchy` | `0.5.5` | `exact` | optional | - |
| `linux` | `0.5.5` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:laravel/cli-releases@0.5.5` | - | no |
| `debian` | `mise` | `github:laravel/cli-releases@0.5.5` | - | no |
| `mint` | `mise` | `github:laravel/cli-releases@0.5.5` | - | no |
| `zorin` | `mise` | `github:laravel/cli-releases@0.5.5` | - | no |
| `arch` | `mise` | `github:laravel/cli-releases@0.5.5` | - | no |
| `omarchy` | `mise` | `github:laravel/cli-releases@0.5.5` | - | no |
| `bluefin` | `mise` | `github:laravel/cli-releases@0.5.5` | - | no |
| `macos` | `mise` | `github:laravel/cli-releases@0.5.5` | - | no |
| `wsl` | `mise` | `github:laravel/cli-releases@0.5.5` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`) `laravel --version` (expected output: `Laravel CLI 0.5.5`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'github:laravel/cli-releases@0.5.5' -- laravel --version` (expected output: `Laravel CLI 0.5.5`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md)
- **Official links:** [Official website](https://laravel.com/), [Official documentation](https://laravel.com/docs/installation)

<!-- setupvibe:catalog:end -->

## What it is

Laravel CLI (`laravel`) is the official command-line tool for creating new Laravel applications and running the local development workflow. In SetupVibe, the `laravel-installer` item installs Laravel CLI `0.5.5` directly from official GitHub releases (`github:laravel/cli-releases`) through `mise`, replacing the legacy Composer `laravel/installer` package migrated out in spec 0081.

## How SetupVibe installs it

This item installs without `sudo` on `linux`, `remote`, `macos` and `omarchy` (on native Windows it is `unsupported`), without requiring PHP or Composer to install the binary (the CLI scaffolds PHP with `--php`, Go with `--go` and Rust with `--rust`):

- **Legacy package cleanup (before install):** the `laravel-installer:composer-cleanup` step checks whether the legacy `laravel/installer` is present in global Composer (`composer global show laravel/installer`) and, if found, runs `composer global remove --no-interaction laravel/installer` (an optional step that never fails the item). This keeps an older binary from shadowing Laravel CLI on `PATH`.
- **On `linux`, `remote` and `macos`:** runs `mise use --global --yes github:laravel/cli-releases@0.5.5` with `MISE_LOCKFILE=false`.
- **On `omarchy`:** runs `mise install --yes github:laravel/cli-releases@0.5.5` inside `MISE_DATA_DIR=~/.setupvibe/omarchy/mise`. While `omarchy.exposePhp` is enabled (default `true`), `laravel-installer:link` creates `~/.local/bin/laravel` pointing into SetupVibe's isolated `mise` and replaces any legacy symlink into Composer `vendor/bin`.

The `verify` check runs `laravel --version` (or via `mise exec` in the isolated directory on Omarchy) expecting `Laravel CLI 0.5.5`. On a second run, cleanup is skipped when the legacy package is absent and installation is skipped when `verify` already passes.

```bash
setupvibe linux install laravel-installer --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** binary in `~/.local/share/mise/installs/github-laravel-cli-releases/0.5.5/` and shim at `~/.local/share/mise/shims/laravel`.
- **`omarchy`:** binary in `~/.setupvibe/omarchy/mise/installs/github-laravel-cli-releases/0.5.5/` and symlink at `~/.local/bin/laravel` (when `omarchy.exposePhp` is `true`).

## Practical guide

Check the installed Laravel CLI version:

```bash
laravel --version
```

Create a new Laravel application with the interactive starter-kit and database prompt:

```bash
laravel new blog
```

Start the local development stack inside the project folder:

```bash
cd blog
laravel dev
```

List all available Laravel CLI subcommands:

```bash
laravel list
```

## Configuration

Laravel CLI requires no SetupVibe-managed configuration file. On `omarchy`, `omarchy.exposePhp` in `settings.json` (default `true`) controls whether `~/.local/bin/laravel` is created or unlinked by SetupVibe.

## Remove

`remove` removes `github:laravel/cli-releases` from `mise` (`mise unuse --global --yes github:laravel/cli-releases`). On Omarchy, it removes `github:laravel/cli-releases@0.5.5` from `~/.setupvibe/omarchy/mise` and removes `~/.local/bin/laravel` only if it points into SetupVibe's isolated directory or Composer `vendor/bin`. PHP and Composer remain installed.

```bash
setupvibe linux remove laravel-installer --dry-run
```

## Common problems

- **`laravel --version` prints the old `Laravel Installer` banner instead of `Laravel CLI 0.5.5`:** a legacy binary is still ahead on `PATH` (in `~/.config/composer/vendor/bin` or `~/.composer/vendor/bin`). Confirm with `which -a laravel` and run `composer global remove laravel/installer` followed by `setupvibe linux install laravel-installer --force`.
- **On Omarchy, `laravel` is not on `PATH`:** `setupvibe omarchy doctor` reports `omarchy-path-laravel-installer`. Enable `setupvibe omarchy config set omarchy.exposePhp true` and run `setupvibe omarchy install laravel-installer`.
- **GitHub API rate limit while downloading through `mise`:** on shared networks without a token, downloading `github:laravel/cli-releases` can return HTTP 403. Authenticate with `gh` or export `GITHUB_TOKEN` before rerunning `setupvibe linux install laravel-installer`.

## Links

- [Official website](https://laravel.com/)
- [Official installation documentation](https://laravel.com/docs/installation)
- Kits that include this item: [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md)
- Related items: [PHP](php.md), [Composer](composer.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
