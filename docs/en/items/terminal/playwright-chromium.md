# Playwright Chromium

<!-- setupvibe:catalog:start -->

**Playwright Chromium**: Headless browser for ebook covers and PDF rendering.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.63.0` | `exact` | default | `essencial`, `remoto` |
| `macos` | `1.63.0` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `1.63.0` | `exact` | default | `essencial`, `remoto` |
| `linux` | `1.63.0` | `exact` | default | `essencial`, `remoto` |
| `server` | `1.63.0` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `config` | `playwright-chromium` | - | - |
| `debian` | `config` | `playwright-chromium` | - | - |
| `mint` | `config` | `playwright-chromium` | - | - |
| `zorin` | `config` | `playwright-chromium` | - | - |
| `arch` | `config` | `playwright-chromium` | - | - |
| `omarchy` | `config` | `playwright-chromium` | - | - |
| `bluefin` | `config` | `playwright-chromium` | - | - |
| `macos` | `config` | `playwright-chromium` | - | - |
| `wsl` | `config` | `playwright-chromium` | - | - |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** `node -e "const p=require('path').join(require('os').homedir(),'.setupvibe','playwright','node_modules','playwright');require(p).chromium.launch().then(async b=>{try{await (await b.newPage()).pdf()}finally{await b.close()}}).then(()=>console.log(require(p+'/package.json').version)).catch(e=>{console.error(e);process.exit(1)})"` (expected output: `1.63.0`)
- **Kits:** [Astro Sites](../../kits/astro-sites.md), [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://playwright.dev/), [Official documentation](https://playwright.dev/docs/intro)

<!-- setupvibe:catalog:end -->

## What it is

The `playwright-chromium` item installs the `playwright` package into a private prefix (`~/.setupvibe/playwright`) along with the matching headless Chromium browser. It is part of the [Documents](../../kits/documents.md) kit for rendering covers, mockups, screenshots and PDF pages with full browser fidelity.

## How SetupVibe installs it

This item uses the `config` method (`playwright-chromium` action in `shared/auto/plan.ts`) at the pinned version `1.63.0` across all supported editions (`linux`, `remote`, `macos`, `omarchy` and `server`) and declares `node` in `requires` (installed first):

1. **System graphics libraries:**
   - **Debian, Ubuntu, Mint, Zorin and WSL:** Playwright runs with `--with-deps` to install required shared libraries via APT (requires sudo).
   - **Arch Linux and Omarchy:** before running Playwright, SetupVibe installs the native `chromium` package (`pacman -S --needed --noconfirm chromium` with sudo on Arch, or `omarchy pkg add chromium` without sudo on Omarchy), because Playwright's `--with-deps` only supports APT.
   - **macOS and Bluefin:** runs Playwright's installer without `--with-deps` and without sudo.
2. **Private Playwright prefix:** runs `mise exec -- npm install --prefix ~/.setupvibe/playwright --no-audit --no-fund --no-save playwright@1.63.0`.
3. **Chromium download:** runs `mise exec -- node ~/.setupvibe/playwright/node_modules/playwright/cli.js install [--with-deps] chromium`, fetching the matching Chromium build into the user cache.

Verification runs a Node script that loads `~/.setupvibe/playwright/node_modules/playwright`, launches Chromium with `chromium.launch()`, generates an in-memory PDF via `page.pdf()` and prints `1.63.0`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install playwright-chromium --dry-run
```

## Where the files go

- **Private Playwright prefix (all editions):** `~/.setupvibe/playwright/node_modules/playwright/`.
- **Chromium browser cache:** `~/.cache/ms-playwright/` on Linux/WSL and `~/Library/Caches/ms-playwright/` on macOS.
- **Supporting system package (Arch and Omarchy):** system `chromium` libraries and binary under `/usr/lib/chromium/`.

## Practical guide

Verify that the private prefix exists:

```bash
ls ~/.setupvibe/playwright
```

Test that headless Chromium launches and closes cleanly:

```bash
node -e "require(require('os').homedir()+'/.setupvibe/playwright/node_modules/playwright').chromium.launch().then(async b=>{console.log('ok');await b.close()})"
```

Render a PDF from inline HTML using SetupVibe's Playwright installation:

```bash
node -e "const {chromium}=require(require('os').homedir()+'/.setupvibe/playwright/node_modules/playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.setContent('<h1>Test</h1>');await p.pdf({path:'output.pdf'});await b.close()})()"
```

Re-verify the browser status through SetupVibe after system updates:

```bash
setupvibe linux check
```

## Configuration

SetupVibe pins the `playwright` version inside `~/.setupvibe/playwright`, writes no extra configuration files and defines no settings keys for this item. You can override the browser cache location with `PLAYWRIGHT_BROWSERS_PATH` if needed.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove playwright-chromium --dry-run
```

Because this item uses the `config` method (handled by a dedicated module rather than a standard package manager), `setupvibe <edition> remove playwright-chromium` refuses automatic removal and directs you to remove it manually. To delete the files installed by this item, remove `~/.setupvibe/playwright` and `~/.cache/ms-playwright` (or `~/Library/Caches/ms-playwright` on macOS).

## Common problems

- **Chromium fails to launch due to missing shared libraries (`libnss3.so`, `libgbm.so`, `libasound.so`):** system dependencies are missing. On Debian/Ubuntu, run `setupvibe linux install playwright-chromium --force` (which passes `--with-deps` with sudo). On Arch/Omarchy, confirm that the `chromium` package is installed.
- **`Executable doesn't exist` when calling `chromium.launch()`:** `~/.cache/ms-playwright` was cleared or holds a different Playwright revision. Confirm with `setupvibe linux check` and reinstall with `setupvibe linux install playwright-chromium --force`.
- **Install fails because `node` is missing:** this item requires `node`. Check with `node --version` or install it first with `setupvibe linux install node`.

## Links

- [Official Playwright website](https://playwright.dev/)
- [Playwright documentation](https://playwright.dev/docs/intro)
- [Official Playwright repository](https://github.com/microsoft/playwright)
- Kit: [Documents](../../kits/documents.md)
- Concepts: [Install methods](../../concepts/install-methods.md), [mise](../../concepts/mise.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`check` (Linux)](../../../../linux/docs/en/cli.md#bin-check)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
