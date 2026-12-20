# Profiles and inventory

The inventory is the versioned JSON catalog that describes everything each edition installs, verifies and removes. The source files are `linux/inventory.json` (the development base shared by `linux`, `remote`, `macos`, `windows` and `wsl`), `server/inventory.json` and `omarchy/inventory.json`, validated against `shared/inventory.schema.json`. Across all seven editions, the catalog holds 99 distinct items in 10 categories.

## What each item declares

Every inventory entry defines:

- **Identity and category:** `id`, `name`, `category`, `description`, `details`, `homepage` and `docs`.
- **Version and policy (`versionPolicy`):** `exact` (pinned version), `series` (pinned major.minor native series), `minimum` (floor for a self-updating tool), `commit` (pinned Git commit), `repository` (latest from a key-pinned repository), `distro` (version shipped by the system), `managed` (vendor installer decides) or `system` (configuration without a version number).
- **Selection and flags:** `default` (checked by default in the TUI), `initOnly` (installed only by `init`), `securityModule` (part of the security module), `flags` (`gui`, `service`, `port`) and `requires` (dependencies installed first).
- **Per-system install (`install`):** resolved from most specific to most general (`ubuntu`, `debian`, `mint`, `zorin`, `arch`, `omarchy`, `bluefin`, `macos`, `windows`, `wsl`, then `debian-family`, `arch-family`, `linux`, `unix` and `all`).
- **Verification (`verify`):** command that proves the item is present and optional expected output (`expect`, supporting substring match, regex starting with `^` or `>=version` floor).

## Profiles per edition

Profiles define ready-made selections for `setupvibe <edition> auto --profile <profile>`.

| Edition | Available profiles | Total catalog items |
| --- | --- | --- |
| `remote` | `essencial`, `remoto` | 88 |
| `macos` | `essencial`, `remoto` | 86 |
| `windows` | `essencial` | 17 |
| `wsl` | `essencial`, `remoto` | 1 |
| `omarchy` | `essencial`, `remoto` | 56 |
| `linux` | `essencial`, `remoto` | 85 |
| `server` | `essencial` | 45 |

A profile can extend another through `extends`. The `essencial` profile is the default selection and includes `node`, `go`, `python`, `uv`, `tailscale` and `docker` (with Docker Swarm and `network_swarm_public`) in every edition whose inventory provides each item. On Windows, Docker runs inside WSL and is skipped without error. Alongside named profiles, `auto` accepts `--profile none` with `--only <items>` or `--exclude <items>` for custom selections.

PHP and Composer are installed through the [Laravel PHP](../kits/laravel-php.md) kit when a project uses that stack.

## Machine state and selection

SetupVibe stores the machine's chosen items in `~/.setupvibe/selection.json` and runs each item's verification to report its state in `list` and `check`:

- **`installed`:** the `verify` command succeeds and matches the expectation.
- **`other`:** the tool is found on the system outside SetupVibe's and `mise`'s folders.
- **`missing`:** the item is not present or does not meet the expected version.

```bash
setupvibe linux list
setupvibe linux show php
setupvibe linux check --json
setupvibe linux --skill inventory
```

## Where to go next

- Browse every item by category in [Catalog items](../items/README.md).
- Read [Kits](kits.md) to see how kits group items and [Install methods](install-methods.md) for how each method executes.
- Check the `list`, `show`, `install`, `check` and `auto` commands in the [commands index](../commands/README.md).

Back to [Concepts](README.md) or to the [documentation home](../README.md).
