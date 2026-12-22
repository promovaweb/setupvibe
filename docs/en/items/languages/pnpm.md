# pnpm

<!-- setupvibe:catalog:start -->

**pnpm**: Fast Node.js package manager.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `12.18.0` | `exact` | default | `essencial`, `remoto` |
| `macos` | `12.18.0` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `12.18.0` | `exact` | default | `essencial`, `remoto` |
| `linux` | `12.18.0` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pnpm@12.18.0` | - | no |
| `debian` | `mise` | `pnpm@12.18.0` | - | no |
| `mint` | `mise` | `pnpm@12.18.0` | - | no |
| `zorin` | `mise` | `pnpm@12.18.0` | - | no |
| `arch` | `mise` | `pnpm@12.18.0` | - | no |
| `omarchy` | `mise` | `pnpm@12.18.0` | - | no |
| `bluefin` | `mise` | `pnpm@12.18.0` | - | no |
| `macos` | `mise` | `pnpm@12.18.0` | - | no |
| `wsl` | `mise` | `pnpm@12.18.0` | - | no |

- **Dependencies:** [Node.js](./node.md)
- **Verify:** (`remote`, `macos`, `linux`) `pnpm --version` (expected output: `12.18.0`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'pnpm@12.18.0' -- pnpm --version` (expected output: `12.18.0`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Node and JavaScript](../../kits/javascript.md), [Astro Sites](../../kits/astro-sites.md)
- **Official links:** [Official website](https://pnpm.io/), [Official documentation](https://pnpm.io/motivation)

<!-- setupvibe:catalog:end -->

## What it is

`pnpm` is a JavaScript package manager that stores dependencies in a single content-addressable store on disk and hard-links them into each project, saving space and speeding up installs. SetupVibe includes it for Node.js projects, monorepos and Laravel frontends.

## How SetupVibe installs it

`pnpm` requires [Node.js](node.md) and is installed through `mise` at the exact version `12.18.0`, without `sudo`:

- On **Linux, macOS and WSL** (`linux`, `remote`, `macos`): runs `mise use --global --yes pnpm@12.18.0` with `MISE_LOCKFILE=false`.
- On **Omarchy** (`omarchy`): runs `mise install --yes pnpm@12.18.0` inside `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` and always creates the symlink `~/.local/bin/pnpm` (`pnpm:link`).

The `verify` check runs `pnpm --version` (or via `mise exec` in the isolated directory on Omarchy) expecting `12.18.0`. On a second run, SetupVibe skips installation if `verify` already passes.

```bash
setupvibe linux install pnpm --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** binary in `~/.local/share/mise/installs/pnpm/12.18.0/`, shim at `~/.local/share/mise/shims/pnpm` and global store in `~/.local/share/pnpm/store/`.
- **`omarchy`:** binary in `~/.setupvibe/omarchy/mise/installs/pnpm/12.18.0/` and symlink at `~/.local/bin/pnpm`.

## Practical guide

Check the installed `pnpm` version:

```bash
pnpm --version
```

Install project dependencies matching `pnpm-lock.yaml`:

```bash
pnpm install
```

Add a package to the current project:

```bash
pnpm add zod
```

Run a script declared in `package.json`:

```bash
pnpm run dev
```

Remove unreferenced packages from the global store:

```bash
pnpm store prune
```

## Configuration

`pnpm` reads global settings from `~/.config/pnpm/rc` (or `~/.npmrc`). SetupVibe does not write a configuration file for `pnpm`, and no `settings.json` key affects it. Because `pnpm` ships `pn` and `pnx`, SetupVibe quietly skips those alias names in its shell alias file.

## Remove

`remove` runs `mise unuse --global --yes pnpm` outside Omarchy. On Omarchy, it removes `pnpm@12.18.0` from `~/.setupvibe/omarchy/mise` and deletes `~/.local/bin/pnpm` when it points into that directory. The global store in `~/.local/share/pnpm/store/` remains until removed manually.

```bash
setupvibe linux remove pnpm --dry-run
```

## Common problems

- **On Omarchy, `pnpm` is missing from `PATH`:** `setupvibe omarchy doctor` reports `omarchy-path-pnpm`. Run `setupvibe omarchy install pnpm` to recreate `~/.local/bin/pnpm` and ensure `~/.local/bin` is on `PATH`.
- **Conflict with Corepack or a global `npm -g` install:** `doctor` may report `other-pnpm`. Uninstall the global npm copy (`npm uninstall -g pnpm`) or disable the Corepack shim so the `mise`-pinned version takes precedence.

## Links

- [Official website](https://pnpm.io/)
- [Official documentation](https://pnpm.io/motivation)
- Kits that include this item: [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Node and JavaScript](../../kits/javascript.md)
- Related items: [Node.js](node.md), [Bun](bun.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
