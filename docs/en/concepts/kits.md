# Kits

A kit (`bundle`) is a named group of catalog items tailored to a stack or workflow, such as Laravel, Python, Docker and DevOps or AI coding agents. The 13 kits live in `shared/bundles.json` and are available on `linux`, `remote`, `macos`, `omarchy` and `server` (each kit declares which editions support it).

## Difference between kit, profile and category

| Concept | Purpose | Where you use it |
| --- | --- | --- |
| **Category** | Groups inventory items by topic (`system`, `languages`, `shell`, `terminal`, `ai`, `devops`, `network`, `security`, `remote`, `promovaweb`). | Filtering in `list`, the TUI and the `docs/en/items/` folder. |
| **Profile** | Defines a baseline set to provision a machine in one pass (`essencial`, `remoto`). | `auto --profile <name>`. |
| **Kit (`bundle`)** | Collects the items of a specific stack, in dependency order, to install at any time. | `bundle list`, `bundle show`, `bundle install`, TUI and web UI. |

## Install order

Items inside a kit are installed in the order declared in `shared/bundles.json`, also honoring inventory dependencies (`requires`) for the active edition. For instance, the `laravel` kit installs `php-build-deps` first, then `php`, `composer`, `laravel-installer` (Laravel CLI), `node` and `pnpm`. Items already installed and valid on the machine are skipped automatically, and items absent from the active edition's catalog are omitted from that edition's plan.

## `bundle` commands

```bash
setupvibe linux bundle list
setupvibe linux bundle show laravel
setupvibe linux bundle install laravel --dry-run
setupvibe linux bundle install laravel --exclude pnpm
setupvibe linux bundle install laravel --yes
```

- `bundle list`: lists kits available in the active edition with item counts.
- `bundle show <kit>`: prints the description, what the kit does, included items in order and first steps.
- `bundle install <kit>`: builds the plan and installs the kit's items. Use `--dry-run` to review without changes, `--exclude <item>` (repeatable or comma-separated) to omit items and `--yes` to apply without interactive confirmation.

Full options and exit codes for the `bundle` group are in the [commands index](../commands/README.md#bundle).

## Kits in the TUI and web UI

In the TUI, open the **Inventory** module and switch to the kits view to browse the 15 kits supported by the edition, inspect details, uncheck individual items and apply with plan, confirmation and live progress.

In the web interface (on `remote`, `linux`, `omarchy` and `server`), the **Inventory** section provides the same kit list, detail drawer and execution through the same command engine as the TUI.

## The 15 kits

| Kit | Editions | Items | What it delivers |
| --- | --- | --- | --- |
| [Base](../kits/base.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 20 | Productive terminal with Zsh, Starship, tmux, Neovim, lazygit, mise and fast search utilities. |
| [Laravel PHP](../kits/laravel-php.md) | `linux`, `remote`, `macos`, `omarchy` | 6 | PHP and Laravel stack with Composer, official Laravel CLI via mise, Node.js and pnpm. The legacy `laravel` name resolves to this kit. |
| [Laravel Go](../kits/laravel-go.md) | `linux`, `remote`, `macos` | 5 | Laravel for Go stack with Go 1.27, `build-deps`, official Laravel CLI (`laravel new --go`), Node.js and pnpm. |
| [Laravel Rust](../kits/laravel-rust.md) | `linux`, `remote`, `macos` | 5 | Laravel for Rust stack with Rust, `build-deps`, official Laravel CLI (`laravel new --rust`), Node.js and pnpm. |
| [Node and JavaScript](../kits/javascript.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 4 | Node.js LTS, Bun, pnpm and PM2. |
| [Python](../kits/python.md) | `linux`, `remote`, `macos`, `server` | 2 | Python via mise and uv for fast packages and virtual environments. |
| [Go](../kits/go.md) | `linux`, `remote`, `macos` | 2 | Go toolchain via mise and build dependencies for cgo. |
| [Rust](../kits/rust.md) | `linux`, `remote`, `macos` | 2 | Rust toolchain via mise (`rustc` and `cargo`) and native linker build tools. |
| [Ruby and Rails](../kits/ruby.md) | `linux`, `remote`, `macos`, `omarchy` | 3 | Ruby compiled via mise, Bundler and Ruby on Rails. |
| [AI](../kits/ai.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 11 | Terminal coding agents (Claude Code, Codex, OpenCode, Copilot, Kimi, Antigravity, Hermes), Skills CLI, Herdr, Agentlytics and Spec Kit. |
| [Docker and DevOps](../kits/devops.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 6 | Docker, lazydocker, ctop, Portainer, Ansible and GitHub CLI. |
| [Network](../kits/network.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 8 | Tailscale, OpenSSH Server, mosh, `network-tools`, gping, bandwhich, trippy and rustscan. |
| [Security](../kits/security.md) | `linux`, `server` | 4 | UFW firewall, fail2ban, unattended upgrades and clock sync (`time-sync`). |
| [Documents](../kits/documents.md) | `linux`, `remote`, `macos`, `omarchy`, `server` | 8 | Pandoc, WeasyPrint, Poppler, `xmllint`, Fontconfig, Calibre, ImageMagick and Playwright Chromium. |
| [Promovaweb ecosystem](../kits/promovaweb.md) | `remote`, `macos`, `omarchy` | 10 | Promovaweb CLIs (`specsfy`, `clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy`, `astrofy`, `ebookfy`, `mvpfy`, `stacksfy`). |

Back to [Concepts](README.md) or to the [documentation home](../README.md).
