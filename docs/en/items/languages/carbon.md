# Carbon CLI

<!-- setupvibe:catalog:start -->

**Carbon CLI**: Global Composer installation of `nesbot/carbon` with the `carbon` CLI helper for PHP.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `3.16.0` | `exact` | optional | - |
| `macos` | `3.16.0` | `exact` | optional | - |
| `omarchy` | `3.16.0` | `exact` | optional | - |
| `linux` | `3.16.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `composer` | `nesbot/carbon` | - | no |
| `debian` | `composer` | `nesbot/carbon` | - | no |
| `mint` | `composer` | `nesbot/carbon` | - | no |
| `zorin` | `composer` | `nesbot/carbon` | - | no |
| `arch` | `composer` | `nesbot/carbon` | - | no |
| `omarchy` | `composer` | `nesbot/carbon` | - | no |
| `bluefin` | `composer` | `nesbot/carbon` | - | no |
| `macos` | `composer` | `nesbot/carbon` | - | no |
| `wsl` | `composer` | `nesbot/carbon` | - | no |

- **Dependencies:** [Composer](./composer.md)
- **Verify:** (`remote`, `macos`, `linux`) `composer global show nesbot/carbon` (expected output: `3.16.0`); (`omarchy`) `p="$HOME/.setupvibe/omarchy/mise/installs/php/8.6.0/bin"; PATH="$p:$PATH" "$p/composer" global show nesbot/carbon` (expected output: `3.16.0`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md)
- **Official links:** [Official website](https://carbon.nesbot.com/), [Official documentation](https://carbon.nesbot.com/docs/)

<!-- setupvibe:catalog:end -->

## What it is

Carbon CLI installs `nesbot/carbon` globally through Composer, providing the PHP and Laravel date-time library along with the `carbon` binary in Composer's global bin folder. It belongs exclusively to the `laravel-php` kit.

## How SetupVibe installs it

SetupVibe runs `composer global require --no-interaction nesbot/carbon:3.16.0` on `linux`, `remote`, `macos` and `omarchy`, without `sudo`. Native Windows is marked `unsupported` because PHP runs inside WSL.

- **Dependencies:** `composer` (which requires `php`).
- **On Omarchy:** runs the `composer` bundled with SetupVibe's isolated PHP under `~/.setupvibe/omarchy/mise/installs/php/8.6.0/bin/composer`.
- **Verification:** runs `composer global show nesbot/carbon` and expects `3.16.0`.
- **Idempotency:** a second run keeps `3.16.0` installed globally.

```bash
setupvibe linux install carbon --dry-run
```

## Where the files go

- **Global package and binary:** `~/.config/composer/vendor/nesbot/carbon/` and `~/.config/composer/vendor/bin/carbon` (or inside `COMPOSER_HOME`).

## Practical guide

Verify the globally installed version:

```bash
composer global show nesbot/carbon
```

Confirm the global binary exists:

```bash
ls -la "${COMPOSER_HOME:-$HOME/.config/composer}/vendor/bin/carbon"
```

Print the current ISO-8601 timestamp using the global autoloader:

```bash
php -r 'require getenv("HOME")."/.config/composer/vendor/autoload.php"; echo Carbon\Carbon::now()->toIso8601String().PHP_EOL;'
```

## Configuration

SetupVibe writes no configuration files for Carbon. Add `~/.config/composer/vendor/bin` to `PATH` if you want to invoke `carbon` without the full path.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove carbon --dry-run
setupvibe linux remove carbon
```

Removal runs `composer global remove nesbot/carbon`, leaving PHP, Composer and other global packages intact.

## Common problems

- **`composer` not found:** install the `laravel-php` kit or run `setupvibe linux install composer` first.
- **`carbon` not on `PATH`:** add `$HOME/.config/composer/vendor/bin` to `.zshrc.local` or invoke it by full path.

## Links

- [Carbon official site](https://carbon.nesbot.com/)
- [Carbon documentation](https://carbon.nesbot.com/docs/)
- [Laravel PHP kit](../../kits/laravel-php.md)
- [Composer item](composer.md) and [PHP item](php.md)
- [Back to Languages category](README.md) and [SetupVibe documentation](../../README.md)
