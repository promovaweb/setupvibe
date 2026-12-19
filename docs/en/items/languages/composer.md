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
