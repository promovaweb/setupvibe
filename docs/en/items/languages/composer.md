# Composer

<!-- setupvibe:catalog:start -->

**Composer**: PHP dependency manager, from the official installer.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `2.11.2` | `exact` | default | `essencial`, `remoto` |
| `macos` | `2.11.2` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `bundled` | `managed` | default | `essencial`, `remoto` |
| `linux` | `2.11.2` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | no |
| `debian` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | no |
| `mint` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | no |
| `zorin` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | no |
| `arch` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | no |
| `omarchy` | `preinstalled` | Bundled with the PHP compiled by SetupVibe through mise (vfox-php) in ~/.setupvibe/omarchy/mise/installs/php/\<version\>/bin. | - | - |
| `bluefin` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | no |
| `macos` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | no |
| `wsl` | `installer` | `https://getcomposer.org/installer` · (`php`) | `sha384:https://composer.github.io/installer.sig` | no |

- **Dependencies:** [PHP](./php.md)
- **Verify:** (`remote`, `macos`, `linux`) `composer --version` (expected output: `2.11.2`); (`omarchy`) `p="$HOME/.setupvibe/omarchy/mise/installs/php/8.6.0/bin"; PATH="$p:$PATH" "$p/composer" --version` (expected output: `Composer version`)
- **Kits:** [Laravel](../../kits/laravel.md)
- **Official links:** [Official website](https://getcomposer.org/), [Official documentation](https://getcomposer.org/doc/)

<!-- setupvibe:catalog:end -->

## What it is

Composer is the dependency manager for PHP projects. SetupVibe includes it to install packages, generate the PSR-4 autoloader and run scripts for Laravel and PHP applications at the pinned version `2.11.2`.

## How SetupVibe installs it

Composer requires [PHP](php.md) and uses two paths depending on the edition (on native Windows it is `unsupported` because PHP runs inside WSL):

- On **Linux, macOS and WSL** (`linux`, `remote`, `macos`): uses `method: installer` without `sudo`. SetupVibe downloads `https://getcomposer.org/installer` to `~/.setupvibe/tmp/composer-installer`, verifies its SHA-384 checksum against `https://composer.github.io/installer.sig` and runs it with the `mise` `php` binary passing `--version=2.11.2 --install-dir=~/.local/bin --filename=composer`.
- On **Omarchy** (`omarchy`): the method is `preinstalled` (`version: bundled`) because PHP compiled by `vfox-php` already ships `composer` at `~/.setupvibe/omarchy/mise/installs/php/8.6.0/bin/composer`. While `omarchy.exposePhp` is enabled (default `true`), the `php:link` step links it at `~/.local/bin/composer`.

The `verify` check runs `composer --version` expecting `2.11.2` (on Omarchy it checks the bundled executable expecting `Composer version`). On a second run, SetupVibe skips installation if `verify` already passes.

```bash
setupvibe linux install composer --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** binary at `~/.local/bin/composer`, cache in `~/.cache/composer/` and global configuration in `~/.config/composer/`.
- **`omarchy`:** bundled executable at `~/.setupvibe/omarchy/mise/installs/php/8.6.0/bin/composer` and symlink at `~/.local/bin/composer` (when `omarchy.exposePhp` is `true`).

## Practical guide

Check the installed Composer version:

```bash
composer --version
```

Install project dependencies from `composer.lock`:

```bash
composer install
```

Add a package to the current project:

```bash
composer require monolog/monolog
```

Rebuild an optimized autoloader for production:

```bash
composer dump-autoload -o
```

Validate `composer.json` structure and constraints:

```bash
composer validate
```

## Configuration

Composer reads global settings from `~/.config/composer/config.json` and credentials from `~/.config/composer/auth.json`. SetupVibe does not modify those files. On Omarchy, `omarchy.exposePhp` in `settings.json` controls whether `~/.local/bin/composer` is linked on `PATH`.

## Remove

Outside Omarchy, because Composer is installed by its official installer (`method: installer`), `remove` refuses automatic removal and tells you to remove the binary manually (`rm -f ~/.local/bin/composer`). On Omarchy, it is `preinstalled` (bundled with PHP in `mise`) and is removed together with `php`. If `laravel-installer` is selected, SetupVibe requires `--force`.

```bash
setupvibe linux remove composer --dry-run
```

## Common problems

- **Memory limit error during dependency resolution:** PHP's `memory_limit` may have been lowered by a manual `php.ini` overriding SetupVibe's `2G` default. Confirm with `php -i | grep memory_limit` or run once with `COMPOSER_MEMORY_LIMIT=-1 composer update`.
- **SHA-384 signature check fails during installation:** caused by a partial download or transient mismatch with the upstream installer. Retry `setupvibe linux install composer` after confirming access to `https://composer.github.io/installer.sig`.
- **On Omarchy, `composer` is missing from `PATH`:** `setupvibe omarchy doctor` reports `omarchy-path-composer`. Enable `setupvibe omarchy config set omarchy.exposePhp true` and run `setupvibe omarchy install php`.

## Links

- [Official website](https://getcomposer.org/)
- [Official documentation](https://getcomposer.org/doc/)
- Kits that include this item: [Laravel](../../kits/laravel.md)
- Related items: [PHP](php.md), [Laravel CLI](laravel-installer.md)
- Concepts: [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
