# PHP

<!-- setupvibe:catalog:start -->

**PHP**: PHP built by mise from the official source, with the extensions Laravel needs. Composer is a separate item.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `8.6.0` | `exact` | default | `essencial`, `remoto` |
| `macos` | `8.6.0` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `8.6.0` | `exact` | default | `essencial`, `remoto` |
| `linux` | `8.6.0` | `exact` | default | `essencial`, `remoto` |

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
- **Kits:** [Laravel](../../kits/laravel.md)
- **Official links:** [Official website](https://www.php.net/), [Official documentation](https://www.php.net/manual/en/)

<!-- setupvibe:catalog:end -->

## What it is

<!-- escrever -->

## How SetupVibe installs it

<!-- escrever -->

## Where the files go

<!-- escrever -->

## Practical guide

<!-- escrever -->

## Configuration

<!-- escrever -->

## Remove

<!-- escrever -->

## Common problems

<!-- escrever -->

## Links

<!-- escrever -->
