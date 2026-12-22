# Laravel PHP

<!-- setupvibe:catalog:start -->

**Laravel PHP**: PHP and Laravel stack with Composer, official Laravel CLI, Node.js and pnpm for Vite.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [PHP build dependencies](../items/system/php-build-deps.md) | System | `linux`, `remote`, `macos`, `omarchy` |
| 2 | [PHP](../items/languages/php.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 3 | [Composer](../items/languages/composer.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [Laravel CLI](../items/languages/laravel-installer.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 5 | [Node.js](../items/languages/node.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 6 | [pnpm](../items/languages/pnpm.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 7 | [Carbon CLI](../items/languages/carbon.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `laravel-php` kit delivers the complete environment to create, run and bundle PHP and Laravel applications with Vite assets without assembling each dependency by hand. It installs native PHP build libraries, compiles PHP through `mise` with the extensions required by Laravel, adds Composer, installs the official Laravel CLI via `mise` and provides Node.js LTS with pnpm.

It is made for teams and developers building web apps, APIs or admin panels with PHP and Laravel on `linux`, `remote`, `macos` or `omarchy`. The legacy name `laravel` remains accepted in `bundle show`, `bundle install`, the API, the web UI and MCP as an alias for `laravel-php`.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos` and `omarchy`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` before installing the kit so `mise` and `~/.setupvibe/` are ready.
- **Permissions, time and disk:** `php-build-deps` installs native packages with `sudo` on Debian, Ubuntu and Arch. Compiling PHP via `mise` takes a few minutes and requires free disk space for headers and the build tree.
- **Omarchy note:** on `omarchy`, PHP is built inside SetupVibe's isolated `mise` directory (`~/.setupvibe/omarchy/mise`), Composer comes bundled with that PHP, Node.js uses the distribution runtime, and SetupVibe creates links in `~/.local/bin` for `pnpm` and (while `omarchy.exposePhp` is `true`, the default) for `php`, `composer` and `laravel`.

## Step by step

The examples below use `linux`. Replace `linux` with `remote`, `macos` or `omarchy` to match your machine.

### 1. Inspect the kit and preview the install

```bash
setupvibe linux bundle show laravel-php
setupvibe linux bundle install laravel-php --dry-run
```

You will see the full ordered plan without changing the machine: `php-build-deps`, PHP compilation with Laravel extensions, Composer, Laravel CLI via `mise`, Node.js LTS and pnpm.

### 2. Install the kit

```bash
setupvibe linux bundle install laravel-php
```

If your project uses `npm` or `bun` instead of `pnpm`, leave `pnpm` out with `--exclude`:

```bash
setupvibe linux bundle install laravel-php --exclude pnpm
```

On Omarchy, if you want to keep another PHP on `PATH` without overwriting the link:

```bash
setupvibe omarchy config set omarchy.exposePhp false
```

### 3. Open a new shell

Open a new terminal window or run `exec zsh` so `mise` shims and `~/.local/bin` are loaded on `PATH`.

### 4. Create and run your first Laravel PHP app

```bash
laravel new --php my-app
cd my-app
composer run dev
```

`laravel new --php` scaffolds a PHP Laravel application without prompting for the flavor, and `composer run dev` starts the PHP server, queue worker, logs and Vite together.

### From the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), pick the **Laravel PHP** card and press `Enter`. Toggle off any item you do not want with `space` and press `i` to review the plan and confirm.
- **In the web interface** (`linux`, `remote` and `omarchy`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Laravel PHP** card (`/inventory/kit-laravel-php`), adjust items and click **Install**.

## Check

Verify inventory and host health:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm tool versions:

```bash
php -v
composer --version
laravel --version
pnpm -v
```

## Remove

Remove kit items individually as needed, previewing with `--dry-run` first:

```bash
setupvibe linux remove pnpm --dry-run
setupvibe linux remove laravel-installer composer php pnpm
```

To remove native build libraries (`php-build-deps`), pass `--include-native`:

```bash
setupvibe linux remove php-build-deps --include-native --dry-run
```

**What stays on the machine:** your Laravel projects, Composer caches in `~/.cache/composer`, custom `php.ini` files and `node` if you keep it for other kits.

## Common problems

- **`php -v` still points to the distro PHP (`/usr/bin/php`):** the `mise` shims directory (`~/.local/share/mise/shims`) is not ahead of `/usr/bin` on `PATH`. Check with `which -a php`, open a new shell or run `setupvibe linux doctor --fix`.
- **`laravel` runs an old Composer binary (`~/.config/composer/vendor/bin/laravel`):** the legacy Composer global bin directory precedes `mise` shims. Check with `which -a laravel` and remove the old package with `composer global remove laravel/installer`.
- **PHP build fails with a missing library:** `php-build-deps` was not finished or the package index was stale. Check with `setupvibe linux check` and reinstall `setupvibe linux install php-build-deps` before `setupvibe linux install php`.
- **On Omarchy, `php` or `laravel` are not on `PATH`:** check `setupvibe omarchy config get omarchy.exposePhp` and verify `~/.local/bin` is on `PATH`.

See also [Laravel Go](laravel-go.md), [Laravel Rust](laravel-rust.md), [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [main documentation](../README.md).
