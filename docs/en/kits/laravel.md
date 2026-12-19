# Laravel

<!-- setupvibe:catalog:start -->

**Laravel**: PHP and Laravel stack with Composer, official Laravel CLI, Node.js and pnpm for Vite.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [PHP build dependencies](../items/system/php-build-deps.md) | System | `linux`, `remote`, `macos`, `omarchy` |
| 2 | [PHP](../items/languages/php.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 3 | [Composer](../items/languages/composer.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [Laravel CLI](../items/languages/laravel-installer.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 5 | [Node.js](../items/languages/node.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 6 | [pnpm](../items/languages/pnpm.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `laravel` kit delivers the complete environment to create, run and bundle PHP and Laravel applications with Vite assets without assembling each dependency by hand. It installs native PHP build libraries, builds PHP via `mise` with the extensions required by Laravel, adds Composer, installs the official Laravel CLI through `mise` and provides Node.js LTS with pnpm.

It is made for teams and developers building web apps, APIs or admin panels with PHP and Laravel on `linux`, `remote`, `macos` or `omarchy`.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos` and `omarchy`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` first so `mise` and `~/.setupvibe/` are ready.
- **Permissions, time and disk space:** `php-build-deps` installs native packages with `sudo` on Debian, Ubuntu and Arch. Building PHP through `mise` takes a few minutes and needs free disk space for headers and the build tree.
- **Omarchy differences:** on `omarchy`, PHP is built inside SetupVibe's isolated `mise` directory (`~/.setupvibe/omarchy/mise`), Composer comes bundled with that PHP build, Node.js uses the distribution runtime and SetupVibe symlinks `pnpm` (always) plus `php`, `composer` and `laravel` (while `omarchy.exposePhp` is `true`, the default) into `~/.local/bin`.

## Step by step

The commands below use `linux`. Replace `linux` with `remote`, `macos` or `omarchy` to match your machine.

### 1. Inspect the kit

```bash
setupvibe linux bundle show laravel
```

The output displays the kit summary, any edition-specific notes (on Omarchy, detailing the isolated `mise` directory and `omarchy.exposePhp`) and the six items in exact install order.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe linux bundle install laravel --dry-run
```

This prints the full step sequence without modifying the system, covering `php-build-deps`, the PHP build with extension flags, Composer, the official Laravel CLI via `mise`, `node` and `pnpm`. If `/usr/bin/php` or a legacy Composer `laravel/installer` already exists, a warning appears at the top of the plan.

### 3. Read the plan

Review which steps need `sudo` and check what each item provides:

- [PHP build dependencies](../items/system/php-build-deps.md): installs the C libraries and headers required to build PHP with Laravel's extensions.
- [PHP](../items/languages/php.md): compiles and manages PHP through `mise`, isolated from OS packages.
- [Composer](../items/languages/composer.md): installs the PHP dependency manager on the user `PATH` (on Omarchy, uses the Composer bundled with the `mise` PHP).
- [Laravel CLI](../items/languages/laravel-installer.md): installs the official `laravel` binary via `mise` and cleans up the legacy global Composer `laravel/installer` when present.
- [Node.js](../items/languages/node.md): provides the LTS JavaScript runtime for front-end tooling (on Omarchy, uses system Node.js).
- [pnpm](../items/languages/pnpm.md): manages front-end dependencies and runs Vite builds.

### 4. Install the kit

```bash
setupvibe linux bundle install laravel
```

If your project uses `npm` or `bun` instead of `pnpm`, leave `pnpm` out with `--exclude`:

```bash
setupvibe linux bundle install laravel --exclude pnpm
```

On Omarchy, if you want to keep another PHP first on `PATH`, toggle the setting:

```bash
setupvibe omarchy config set omarchy.exposePhp false
```

### 5. Open a new shell

Open a new terminal session or run `exec zsh` so `mise` shims and `~/.local/bin` load into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select the **Laravel** package in the **Packages** view and press `Enter`. Press `space` to uncheck any item you want to skip, then press `i` to review the plan and confirm.
- **In the web interface** (`linux`, `remote` and `omarchy`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Laravel** card (`/inventory/kit-laravel`), toggle the items you want and click **Install**.

## Check

Verify inventory status and host health:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm tool versions and scaffold a short test project in a temporary directory:

```bash
php -v
composer --version
laravel --version
pnpm -v
laravel new /tmp/test-laravel --no-interaction
```

Delete `/tmp/test-laravel` after verifying the scaffold finishes cleanly.

## Remove

Remove kit items individually as needed, previewing with `--dry-run` first:

```bash
setupvibe linux remove pnpm --dry-run
setupvibe linux remove laravel-installer composer php pnpm
```

To remove the native build libraries (`php-build-deps`), pass `--include-native`:

```bash
setupvibe linux remove php-build-deps --include-native --dry-run
```

**What remains on the machine:** Laravel projects you created, Composer caches under `~/.cache/composer`, custom user `php.ini` files and `node` if you keep it for other kits.

## Common problems

- **`php -v` still prints the OS PHP (`/usr/bin/php`):** the `mise` shims directory (`~/.local/share/mise/shims`) is not ahead of `/usr/bin` in `PATH`. Confirm with `which -a php`, open a new shell or run `setupvibe linux doctor --fix`.
- **`laravel` runs an older Composer global binary (`~/.config/composer/vendor/bin/laravel`):** the legacy Composer bin directory precedes the `mise` shim. Confirm with `which -a laravel` and remove the old package with `composer global remove laravel/installer`.
- **PHP build fails due to a missing library:** `php-build-deps` did not finish or the package index was stale. Confirm with `setupvibe linux check` and reinstall `setupvibe linux install php-build-deps` before running `setupvibe linux install php`.
- **On Omarchy, `php` or `laravel` is missing from `PATH`:** check whether `omarchy.exposePhp` is enabled with `setupvibe omarchy config get omarchy.exposePhp` and confirm `~/.local/bin` is on `PATH`.

See also [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
