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
- **Kits:** [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://playwright.dev/), [Official documentation](https://playwright.dev/docs/intro)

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
