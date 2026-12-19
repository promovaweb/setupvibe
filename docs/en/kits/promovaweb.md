# Promovaweb ecosystem

<!-- setupvibe:catalog:start -->

**Promovaweb ecosystem**: Promovaweb internal CLIs: Specsfy, ClickUpfy, Designfy, Inboundfy, Astrofy and more.

- **Editions:** `remote`, `macos`, `omarchy`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [specsfy](../items/promovaweb/specsfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 2 | [clickupfy](../items/promovaweb/clickupfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 3 | [designfy](../items/promovaweb/designfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 4 | [discordfy](../items/promovaweb/discordfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 5 | [inboundfy](../items/promovaweb/inboundfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 6 | [pagespeedfy](../items/promovaweb/pagespeedfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 7 | [astrofy](../items/promovaweb/astrofy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 8 | [ebookfy](../items/promovaweb/ebookfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 9 | [mvpfy](../items/promovaweb/mvpfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |
| 10 | [stacksfy](../items/promovaweb/stacksfy.md) | Promovaweb | `remote`, `macos`, `omarchy` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `promovaweb` kit installs in one step the ten official Promovaweb CLIs published on npm (`@promovaweb/*`) at the exact versions pinned in `shared/ecosystem/catalog.ts`, making every CLI and its MCP server available in the terminal.

It is intended for the Promovaweb team and anyone using Specsfy, ClickUpfy, Designfy, Discordfy, Inboundfy, Pagespeedfy, Astrofy, Ebookfy, MVPFy and Stacksfy on `remote`, `macos` or `omarchy`.

## Before you start

- **Supported editions:** `remote`, `macos` and `omarchy`.
- **SetupVibe prerequisite:** complete `setupvibe <edition> init` before installing the kit. All packages run on top of `node` through `mise`; if `node` is not installed yet, SetupVibe automatically adds it to the plan before the CLIs.
- **Permissions and network:** access to the public npm registry. All items install in user space via `mise` and do not require `sudo`.
- **Omarchy differences:** on `omarchy`, SetupVibe installs the packages in the isolated `mise` directory (`~/.setupvibe/omarchy/mise`) and automatically symlinks every CLI into `~/.local/bin`.

## Step by step

The commands below use `remote`. Replace `remote` with `macos` or `omarchy` to match your host.

### 1. Inspect the kit

```bash
setupvibe remote bundle show promovaweb
```

The output displays the ten Promovaweb CLIs, the exact pinned catalog versions and the current status of each one.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe remote bundle install promovaweb --dry-run
```

This lists the `node` step (when missing) and every `npm:@promovaweb/<cli>@<version>` `mise` step without changing the system. If an older global copy exists from `npm` (for example in `~/.npm-global/bin`), the plan prints a `PATH` precedence warning.

### 3. Read the plan

Review the ten CLIs grouped by role:

- **Specification and management:** [specsfy](../items/promovaweb/specsfy.md) drives software specifications; [clickupfy](../items/promovaweb/clickupfy.md) manages ClickUp tasks and time tracking; [mvpfy](../items/promovaweb/mvpfy.md) structures MVP projects; [stacksfy](../items/promovaweb/stacksfy.md) manages infrastructure stacks.
- **Interface, websites and performance:** [designfy](../items/promovaweb/designfy.md) organizes design systems and viewspecs; [astrofy](../items/promovaweb/astrofy.md) builds Astro sites and sitespecs; [pagespeedfy](../items/promovaweb/pagespeedfy.md) measures and audits PageSpeed Insights performance.
- **Content and messaging:** [inboundfy](../items/promovaweb/inboundfy.md) supports copy, marketing and SEO workflows; [ebookfy](../items/promovaweb/ebookfy.md) compiles ebooks; [discordfy](../items/promovaweb/discordfy.md) sends announcements and messages to Discord channels.

### 4. Install the kit (with optional `--exclude`)

```bash
setupvibe remote bundle install promovaweb
```

If you do not need every CLI on this host, exclude any of them with `--exclude`:

```bash
setupvibe remote bundle install promovaweb --exclude ebookfy
```

### 5. Open a new shell

Open a new terminal window or run `exec zsh` to load `mise` shims (and `~/.local/bin` on Omarchy) into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Promovaweb ecosystem** in the **Packages** view and press `Enter`. Press `space` to uncheck CLIs you do not need, then press `i` to confirm the plan.
- **In the web interface** (`remote` and `omarchy`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Promovaweb ecosystem** card (`/inventory/kit-promovaweb`), toggle items and click **Install**.

## Check

Verify inventory items and host health:

```bash
setupvibe remote check
setupvibe remote doctor
```

Confirm versions and run the built-in checks on the core CLIs:

```bash
specsfy --version
clickupfy --version
designfy --version
specsfy doctor
clickupfy doctor
```

Every `--version` command should return the exact version pinned in the catalog.

## Remove

Remove each CLI individually, starting with `--dry-run`:

```bash
setupvibe remote remove specsfy --dry-run
setupvibe remote remove ebookfy mvpfy
```

**What remains on the machine:** encrypted vaults and credentials stored by each tool in your home directory (such as `~/.clickupfy/`, `~/.discordfy/`, `~/.pagespeedfy/`), specification folders inside your repositories (`specs/`, `.sitespec/`, `viewspec/`) and the shared `node` runtime.

## Common problems

- **A CLI runs an older copy from `~/.npm-global/bin` instead of the `mise` version:** an earlier `npm install -g` sits ahead of `mise` shims in `PATH`. Confirm with `which -a specsfy clickupfy` and uninstall the old global package with `npm uninstall -g @promovaweb/<cli>` or adjust `PATH`.
- **`bundle not available` when trying to install on `linux` or `server`:** the `promovaweb` kit is available only on `remote`, `macos` and `omarchy`. Check available kits for your edition with `setupvibe <edition> bundle list`.
- **`clickupfy doctor` or `discordfy` reports missing credentials:** the kit installs the pinned binary only; API tokens and webhooks are configured per user in each tool's local vault. Run `<cli> --help` and complete the tool's authentication setup.

See also [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
