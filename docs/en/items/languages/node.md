# Node.js

<!-- setupvibe:catalog:start -->

**Node.js**: JavaScript runtime, LTS line.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `24.22.3` | `exact` | default | `essencial`, `remoto` |
| `macos` | `24.22.3` | `exact` | default | `essencial`, `remoto` |
| `windows` | `LTS` | `repository` | default | `essencial` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `24.22.3` | `exact` | default | `essencial`, `remoto` |
| `server` | `24.22.3` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `node@24.22.3` | - | no |
| `debian` | `mise` | `node@24.22.3` | - | no |
| `mint` | `mise` | `node@24.22.3` | - | no |
| `zorin` | `mise` | `node@24.22.3` | - | no |
| `arch` | `mise` | `node@24.22.3` | - | no |
| `omarchy` | `preinstalled` | Omarchy manages Node through mise. | - | - |
| `bluefin` | `mise` | `node@24.22.3` | - | no |
| `macos` | `mise` | `node@24.22.3` | - | no |
| `windows` | `winget` | `OpenJS.NodeJS.LTS` | - | no |
| `wsl` | `mise` | `node@24.22.3` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `node --version` (expected output: `v24.22.3`); (`windows`, `omarchy`) `node --version`
- **Kits:** [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Node and JavaScript](../../kits/javascript.md), [Astro Sites](../../kits/astro-sites.md)
- **Official links:** [Official website](https://nodejs.org/), [Official documentation](https://nodejs.org/docs/latest/api/)

<!-- setupvibe:catalog:end -->

## What it is

Node.js is the server-side JavaScript runtime shipping with `npm` and `npx`. SetupVibe includes it as the foundation for JavaScript stacks, frontend build pipelines (such as Vite in Laravel projects), AI agents and npm-distributed CLIs.

## How SetupVibe installs it

Node.js installation adapts to each edition, with no prior dependencies:

- On **Linux, macOS, WSL and Server** (`linux`, `remote`, `macos`, `server`): runs `mise use --global --yes node@24.22.3` with `MISE_LOCKFILE=false`, without `sudo`, pinning the exact version `24.22.3`.
- On **Omarchy** (`omarchy`): the method is `preinstalled` (`policy: system`) because Omarchy manages Node.js through its own `mise`.
- On **Windows** (`windows`): installs `OpenJS.NodeJS.LTS` through WinGet (or `nodejs-lts` through Chocolatey if WinGet is missing), requiring `--allow-elevation`. The native kit check verifies that the installed Node.js is an LTS release (`process.release.lts`) and that both `npm` and `npx` work.

The `verify` check runs `node --version` (expecting `v24.22.3` on `mise`-managed editions). On a second run, SetupVibe skips installation if `verify` already passes.

```bash
setupvibe linux install node --dry-run
```

## Where the files go

- **`linux`, `remote`, `macos` and `server`:** runtime in `~/.local/share/mise/installs/node/24.22.3/` and shims (`node`, `npm`, `npx`) in `~/.local/share/mise/shims/`.
- **`omarchy`:** managed by the distribution's `mise`.
- **`windows`:** `C:\Program Files\nodejs\` and user global packages in `%AppData%\npm\`.

## Practical guide

Check the active `node` and `npm` versions:

```bash
node --version
npm --version
```

Run a quick JavaScript expression from the terminal:

```bash
node -e "console.log(process.version, process.platform)"
```

Install project dependencies cleanly from `package-lock.json`:

```bash
npm ci
```

Run a script declared in `package.json`:

```bash
npm run build
```

## Configuration

`npm` reads user settings from `~/.npmrc`. SetupVibe does not write `~/.npmrc`. To switch the global Node.js version managed by `mise`, use `setupvibe <edition> languages set node <version>`.

## Remove

On `linux`, `remote`, `macos` and `server`, `remove` runs `mise unuse --global --yes node`. If another selected item requires `node` (such as `pnpm`), SetupVibe requires `--force`. On Omarchy (`preinstalled`), SetupVibe refuses removal; on Windows, `remove` exits with code 11 pointing to the origin provider (`winget uninstall --exact --id OpenJS.NodeJS.LTS`).

```bash
setupvibe linux remove node --dry-run
```

## Common problems

- **Another Node (`nvm`, `/usr/bin/node` or SetupVibe 1 NodeSource) wins on `PATH`:** `setupvibe linux doctor` reports `other-node` or `legacy-nodesource`. Remove the older manager or put `~/.local/share/mise/shims` ahead in `PATH`.
- **Legacy SetupVibe 1 global packages in `~/.npm-global`:** `doctor` warns with `legacy-npm-global`. In SetupVibe 2, AI CLIs are installed through `mise`; remove `~/.npm-global` after migrating.
- **On Windows, `doctor` asks for Node.js LTS:** happens when a non-LTS (odd-numbered) release is installed. Switch to the LTS line via WinGet (`winget install --exact --id OpenJS.NodeJS.LTS`).

## Links

- [Official website](https://nodejs.org/)
- [Official documentation](https://nodejs.org/docs/latest/api/)
- Kits that include this item: [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Node and JavaScript](../../kits/javascript.md)
- Related items: [pnpm](pnpm.md), [Bun](bun.md), [TypeScript](typescript.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install), [Linux CLI (`languages`)](../../../../linux/docs/en/cli.md#bin-languages)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
