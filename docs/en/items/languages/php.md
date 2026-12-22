# PHP

<!-- setupvibe:catalog:start -->

**PHP**: PHP built by mise from the official source, with GD, pgsql and PECL extensions (xdebug, redis, mongodb, imagick, yaml). Composer is a separate item.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `8.6.0` | `exact` | optional | - |
| `macos` | `8.6.0` | `exact` | optional | - |
| `omarchy` | `8.6.0` | `exact` | optional | - |
| `linux` | `8.6.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `php@8.6.0` | - | no |
| `debian` | `mise` | `php@8.6.0` | - | no |
| `mint` | `mise` | `php@8.6.0` | - | no |
| `zorin` | `mise` | `php@8.6.0` | - | no |
| `arch` | `mise` | `php@8.6.0` | - | no |
| `omarchy` | `mise` | `php@8.6.0` | - | no |
| `bluefin` | `mise` | `php@8.6.0` | - | no |
| `macos` | `mise` | `php@8.6.0` | - | no |
| `wsl` | `mise` | `php@8.6.0` | - | no |

- **Dependencies:** [Build dependencies](../system/build-deps.md), [PHP build dependencies](../system/php-build-deps.md)
- **Verify:** (`remote`, `macos`, `linux`) `php --version && php -r '$g = function_exists("gd_info") ? gd_info() : []; $m = array_keys(array_filter(["JPEG" => "JPEG Support", "WebP" => "WebP Support", "FreeType" => "FreeType Support"], fn ($k) => empty($g[$k]))); if ($m) { fwrite(STDERR, "GD without " . implode(", ", $m) . "\n"); exit(1); } echo "GD with JPEG, WebP and FreeType\n";'` (expected output: `8.6.0`); (`omarchy`) `p="$HOME/.setupvibe/omarchy/mise/installs/php/{version}/bin/php"; "$p" --version && "$p" -r '$g = function_exists("gd_info") ? gd_info() : []; $m = array_keys(array_filter(["JPEG" => "JPEG Support", "WebP" => "WebP Support", "FreeType" => "FreeType Support"], fn ($k) => empty($g[$k]))); if ($m) { fwrite(STDERR, "GD without " . implode(", ", $m) . "\n"); exit(1); } echo "GD with JPEG, WebP and FreeType\n";'` (expected output: `8.6.0`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md)
- **Official links:** [Official website](https://www.php.net/), [Official documentation](https://www.php.net/manual/en/)

<!-- setupvibe:catalog:end -->

## What it is

PHP is the server-side runtime used by Laravel, WordPress and PHP web applications. SetupVibe compiles PHP `8.6.0` through `mise` with common production extensions and complete GD image support (JPEG, WebP and FreeType), without third-party PPAs or outdated distribution packages.

## How SetupVibe installs it

SetupVibe installs PHP through `mise` (`vfox-php`) on `linux`, `remote`, `macos` and `omarchy` (on native Windows it is `unsupported` because PHP runs inside WSL), requiring [Build dependencies](../system/build-deps.md) and [PHP build dependencies](../system/php-build-deps.md) first:

- On **Linux and WSL** (`linux`, `remote`): runs `mise use --global --yes php@8.6.0` with `MISE_LOCKFILE=false` and `PHP_EXTRA_CONFIGURE_OPTIONS="--with-jpeg --with-webp --with-freetype --with-pgsql"`, without `sudo` (`sudo` is only requested for the native build dependencies). Next, `php:ini` writes `memory_limit = 2G ; managed by SetupVibe` into `conf.d/php.ini` and `php:extensions` installs and enables `xdebug`, `redis`, `mongodb`, `imagick` and `yaml` via PECL.
- On **macOS** (`macos`): runs `mise use --global --yes php@8.6.0` with `PHP_EXTRA_CONFIGURE_OPTIONS="--with-pgsql"` without `sudo` against the Homebrew libraries installed by `php-build-deps`, then runs `php:ini` and `php:extensions`.
- On **Omarchy** (`omarchy`): runs `mise install --yes php@8.6.0` inside the isolated `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` with `PHP_EXTRA_CONFIGURE_OPTIONS="--with-jpeg --with-webp --with-freetype --with-pgsql"`, applies `php:ini` and `php:extensions` and, while `omarchy.exposePhp` is enabled (default `true`), creates `~/.local/bin/php` and `~/.local/bin/composer` symlinks.

The `verify` check runs `php --version` (expecting `8.6.0`) and executes a PHP probe confirming that `gd_info()` reports `JPEG Support`, `WebP Support` and `FreeType Support`. On a second run, SetupVibe skips the build if `verify` already passes.

```bash
setupvibe linux install php --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** installation in `~/.local/share/mise/installs/php/8.6.0/`, shims in `~/.local/share/mise/shims/php` and managed `php.ini` at `~/.local/share/mise/installs/php/8.6.0/conf.d/php.ini`.
- **`omarchy`:** isolated installation in `~/.setupvibe/omarchy/mise/installs/php/8.6.0/`, `php.ini` at `~/.setupvibe/omarchy/mise/installs/php/8.6.0/conf.d/php.ini` and `php` and `composer` symlinks in `~/.local/bin/` (when `omarchy.exposePhp` is `true`).

## Practical guide

Check the installed version and confirm JPEG, WebP and FreeType support in GD:

```bash
php --version
php -r 'var_dump(gd_info());'
```

List all compiled and loaded extensions:

```bash
php -m
```

Check which `php.ini` files are loaded and the active memory limit:

```bash
php --ini
php -i | grep memory_limit
```

Start the built-in development server on port 8000:

```bash
php -S 127.0.0.1:8000
```

Run a quick inline script from the terminal:

```bash
php -r 'echo PHP_VERSION . PHP_EOL;'
```

## Configuration

SetupVibe writes a single managed line into `<install>/conf.d/php.ini`:

```ini
memory_limit = 2G ; managed by SetupVibe
```

If you already set an active `memory_limit = ...` line manually in that file, SetupVibe keeps your value untouched. All other directives in the file are preserved.

On `omarchy`, `omarchy.exposePhp` in `settings.json` (default `true`) controls whether `php` and `composer` are linked into `~/.local/bin`. To keep another PHP on `PATH`, run `setupvibe omarchy config set omarchy.exposePhp false` and reapply with `setupvibe omarchy install php`.

## Remove

`remove` removes PHP from `mise` (`mise unuse --global --yes php`, or `mise uninstall php@8.6.0` on Omarchy along with `~/.local/bin/php` and `~/.local/bin/composer` symlinks pointing into `~/.setupvibe/omarchy/mise`). If `composer` is selected, SetupVibe blocks removal unless `--force` is given. `php-build-deps` packages remain on the system.

```bash
setupvibe linux remove php --dry-run
```

## Common problems

- **PHP built without JPEG, WebP or FreeType in GD:** `setupvibe linux doctor` reports the `php-gd` finding. Confirm `php-build-deps` is installed and run `setupvibe linux doctor --fix`, which rebuilds PHP with `mise install --force --yes` and rewrites `conf.d/php.ini`.
- **On Omarchy, `php` is not on `PATH`:** `setupvibe omarchy doctor` reports `omarchy-path-php`. Enable `setupvibe omarchy config set omarchy.exposePhp true` and run `setupvibe omarchy install php`, or invoke the isolated mise with `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec -- php -v`.
- **Another system PHP (`/usr/bin/php`) precedes `mise`:** `doctor` reports `other-php`. Remove the distro package or put `~/.local/share/mise/shims` ahead in `PATH`.

## Links

- [Official website](https://www.php.net/)
- [Official documentation](https://www.php.net/manual/en/)
- Kits that include this item: [Laravel PHP](../../kits/laravel-php.md)
- Related items: [PHP build dependencies](../system/php-build-deps.md), [Composer](composer.md), [Laravel CLI](laravel-installer.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install), [Linux CLI (`languages`)](../../../../linux/docs/en/cli.md#bin-languages)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
