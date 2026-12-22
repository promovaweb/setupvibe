# Node and JavaScript

<!-- setupvibe:catalog:start -->

**Node and JavaScript**: JavaScript and TypeScript runtimes and managers: Node.js LTS, Bun, pnpm and PM2.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Node.js](../items/languages/node.md) | Languages | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [Bun](../items/languages/bun.md) | Languages | `linux`, `remote`, `macos` |
| 3 | [pnpm](../items/languages/pnpm.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [PM2](../items/devops/pm2.md) | DevOps | `linux`, `remote`, `macos` |
| 5 | [Astro CLI](../items/languages/astro.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `javascript` kit brings together modern JavaScript and TypeScript runtimes and managers: Node.js LTS, Bun, pnpm and PM2. It prepares the machine to build front-ends (React, Astro, Next.js), Node.js or Bun APIs and persistent background services without conflicting with OS-level packages.

It is suited for web development, automation scripts and servers running Node.js or Bun workloads.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos`, `omarchy` and `server`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` so `mise` and `~/.setupvibe/` are configured.
- **Permissions and network:** internet access. All four items install in user space via `mise` and do not require `sudo`.
- **Edition differences:** on `omarchy`, the kit uses the distribution's Node.js and installs `pnpm` via the isolated `mise` with a symlink in `~/.local/bin` (`bun` and `pm2` are not included on that edition). On `server`, the kit installs `node` only.

## Step by step

The commands below use `linux`. Replace `linux` with `remote`, `macos`, `omarchy` or `server` to match your machine.

### 1. Inspect the kit

```bash
setupvibe linux bundle show javascript
```

The output displays the kit purpose, the items available in the active edition, pinned versions and current status for each item.

### 2. Preview the plan with `--dry-run`

```bash
setupvibe linux bundle install javascript --dry-run
```

This lists the `mise` installation steps without modifying the system and warns if another copy of `node`, `bun`, `pnpm` or `pm2` already exists on `PATH` (for example in `~/.bun/bin` or `~/.npm-global/bin`).

### 3. Read the plan

Review the install order and what each item provides:

- [Node.js](../items/languages/node.md): installs the LTS JavaScript runtime with `npm` and `npx` managed by `mise`.
- [Bun](../items/languages/bun.md): adds the fast JavaScript and TypeScript runtime, bundler and test runner.
- [pnpm](../items/languages/pnpm.md): installs the content-addressable package manager for monorepos and front-end builds.
- [PM2](../items/devops/pm2.md): provides the process manager for long-running Node.js services (boot startup hooks remain optional).

### 4. Install the kit (with optional `--exclude`)

```bash
setupvibe linux bundle install javascript
```

On a workstation where you do not need background process management, skip PM2 with `--exclude`:

```bash
setupvibe linux bundle install javascript --exclude pm2
```

### 5. Open a new shell

Open a new terminal window or run `exec zsh` to load the `mise` shims into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Node and JavaScript** in the **Packages** view and press `Enter`. Press `space` to uncheck items you do not need, then press `i` to confirm the plan.
- **In the web interface** (`linux`, `remote`, `omarchy` and `server`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Node and JavaScript** card (`/inventory/kit-javascript`), toggle items and click **Install**.

## Check

Run SetupVibe's checks:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm versions and scaffold a short test project with `bun` or `pnpm`:

```bash
node -v
bun --version
pnpm -v
pm2 --version
mkdir -p /tmp/test-js && cd /tmp/test-js && bun init -y
```

To test a Vite front-end instead, run `pnpm create vite /tmp/test-vite --template vanilla-ts`. Remove the temporary folder when done.

## Remove

Remove kit items individually, previewing with `--dry-run` first:

```bash
setupvibe linux remove pm2 --dry-run
setupvibe linux remove pm2 bun pnpm
```

If another installed kit depends on `node` (such as `laravel` or `promovaweb`), SetupVibe warns before removing it.

**What remains on the machine:** project `node_modules` folders, global `pnpm` caches (`~/.local/share/pnpm/store`), packages installed manually outside `mise` and saved PM2 state under `~/.pm2` unless you ran `pm2 kill` first.

## Common problems

- **`bun` or `pnpm` resolves to an older copy (`~/.bun/bin` or `~/.npm-global/bin`):** another installer placed its binary ahead of `mise` shims in `PATH`. Confirm with `which -a bun pnpm` and adjust `PATH` order in your `.local` file or remove the older copy.
- **You need a different global Node.js version:** check available lines with `setupvibe linux languages versions node`, select one with `setupvibe linux languages set node <version>` and apply it with `setupvibe linux update node`.
- **PM2 processes do not restart after a reboot:** the kit installs `pm2` without enabling boot startup automatically. Confirm with `pm2 list` and, when needed, run `pm2 startup` and `pm2 save`.

See also [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
