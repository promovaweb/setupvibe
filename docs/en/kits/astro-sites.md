# Astro Sites

<!-- setupvibe:catalog:start -->

**Astro Sites**: Environment to build, test and deploy Astro sites on Cloudflare with Node.js, pnpm, Astro CLI, Cloudflare CLI and Playwright Chromium.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Node.js](../items/languages/node.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 2 | [pnpm](../items/languages/pnpm.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 3 | [Astro CLI](../items/languages/astro.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [Cloudflare CLI](../items/devops/cloudflare-cli.md) | DevOps | `linux`, `remote`, `macos`, `omarchy` |
| 5 | [Playwright Chromium](../items/terminal/playwright-chromium.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `astro-sites` kit prepares the machine to create, test and publish Astro sites on Cloudflare. It bundles Node.js LTS, pnpm, Astro CLI (`astro`), Cloudflare CLI (`cf`) and headless Playwright Chromium, without Astrofy or PageSpeedfy.

It fits developers building static sites, blogs, documentation or landing pages with Astro on the `linux`, `remote`, `macos` or `omarchy` editions.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos` and `omarchy`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` before installing the kit so `mise` and `~/.setupvibe/` are ready.
- **Cloudflare account:** publishing uses `cf login` with your Cloudflare account; installing the kit neither asks for nor stores credentials.
- **Permissions:** none of the five items requires `sudo`; all binaries stay in user space.

## Step by step

The examples below use `linux`. Replace `linux` with `remote`, `macos` or `omarchy` for your machine.

### 1. Inspect the kit and preview the install

```bash
setupvibe linux bundle show astro-sites
setupvibe linux bundle install astro-sites --dry-run
```

The plan lists the five items in install order (`node`, `pnpm`, `astro`, `cloudflare-cli` and `playwright-chromium`).

### 2. Install the kit

```bash
setupvibe linux bundle install astro-sites
```

If you do not need the headless browser for visual tests or PDF rendering, skip `playwright-chromium`:

```bash
setupvibe linux bundle install astro-sites --exclude playwright-chromium
```

### 3. Open a fresh shell

Open a new terminal window or run `exec zsh` so `mise` shims (or `~/.local/bin` links on Omarchy) are on `PATH`.

### 4. Create the Astro site and run it locally

```bash
pnpm create astro my-site
cd my-site
astro dev
```

`pnpm create astro` scaffolds the project and installs dependencies. Then `astro dev` starts the local development server with hot reload at `http://localhost:4321`.

### 5. Build for production

```bash
astro check
astro build
```

`astro check` validates types and `.astro` components, and `astro build` writes the production output to `dist/`.

### 6. Publish to Cloudflare with the CLI

Sign in to your Cloudflare account and deploy with `cf`:

```bash
cf login
cf pages deploy dist
```

Run `cf --help` to configure project names, Workers or custom domains in your account.

### Through the TUI and the web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), pick the **Astro Sites** card and press `Enter`. Press `i` to review the plan and confirm.
- **In the web interface** (`linux`, `remote` and `omarchy`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Astro Sites** card (`/inventory/kit-astro-sites`) and click **Install**.

## Check

Verify inventory status and installed tool versions:

```bash
setupvibe linux check
setupvibe linux doctor
node -v
pnpm -v
astro --version
cf --version
```

## Remove

Remove kit-specific tools starting with a dry run:

```bash
setupvibe linux remove astro cloudflare-cli playwright-chromium --dry-run
setupvibe linux remove astro cloudflare-cli playwright-chromium
```

`node` and `pnpm` stay installed by default when used by the `essencial` profile or other kits.

## Common problems

- **`astro` or `cf` not found after install:** the current shell has not loaded `mise` shims (or `~/.local/bin` on Omarchy). Open a new terminal or run `exec zsh`, then check with `which astro cf`.
- **`cf` rejects deploy because no account is authenticated:** run `cf login` (or configure a Cloudflare API token as shown by `cf --help`) before deploying.
- **Playwright Chromium fails to launch on a headless host:** run `setupvibe linux check` and `setupvibe linux doctor` to confirm the installation under `~/.setupvibe/playwright`.
