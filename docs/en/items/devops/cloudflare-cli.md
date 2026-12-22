# Cloudflare CLI

<!-- setupvibe:catalog:start -->

**Cloudflare CLI**: Official Cloudflare CLI (`cf`, npm package `cf`) for Workers, Pages, DNS and account operations.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.2.0` | `exact` | optional | - |
| `macos` | `1.2.0` | `exact` | optional | - |
| `omarchy` | `1.2.0` | `exact` | optional | - |
| `linux` | `1.2.0` | `exact` | optional | - |
| `server` | `1.2.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:cf@1.2.0` | - | no |
| `debian` | `mise` | `npm:cf@1.2.0` | - | no |
| `mint` | `mise` | `npm:cf@1.2.0` | - | no |
| `zorin` | `mise` | `npm:cf@1.2.0` | - | no |
| `arch` | `mise` | `npm:cf@1.2.0` | - | no |
| `omarchy` | `mise` | `npm:cf@1.2.0` | - | no |
| `bluefin` | `mise` | `npm:cf@1.2.0` | - | no |
| `macos` | `mise` | `npm:cf@1.2.0` | - | no |
| `wsl` | `mise` | `npm:cf@1.2.0` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** `cf --version` (expected output: `1.2.0`)
- **Kits:** [Astro Sites](../../kits/astro-sites.md), [Docker and DevOps](../../kits/devops.md)
- **Official links:** [Official website](https://github.com/cloudflare/cf), [Official documentation](https://developers.cloudflare.com/)

<!-- setupvibe:catalog:end -->

## What it is

Cloudflare CLI (`cf`, official npm package `cf`) is Cloudflare's command-line tool for managing accounts, DNS, Workers and site deployments. It is included in the `astro-sites` and `devops` kits in SetupVibe.

## How SetupVibe installs it

SetupVibe installs `npm:cf` pinned to `1.2.0` via `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo`.

- **Dependencies:** `node` is installed first.
- **On Omarchy:** installs under `~/.setupvibe/omarchy/mise` and links `~/.local/bin/cf` and `~/.local/bin/cloudflare`.
- **Verification:** runs `cf --version` and expects `1.2.0`.
- **Idempotency:** a second run keeps the pinned version untouched.

```bash
setupvibe linux install cloudflare-cli --dry-run
```

## Where the files go

- **Linux, Remote, macOS and Server:** `~/.local/share/mise/installs/npm-cf/1.2.0/` with `cf` and `cloudflare` shims in `~/.local/share/mise/shims/`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/npm-cf/1.2.0/` with symlinks at `~/.local/bin/cf` and `~/.local/bin/cloudflare`.

## Practical guide

Check the installed version:

```bash
cf --version
```

Sign in to your Cloudflare account:

```bash
cf login
```

Explore available subcommands:

```bash
cf --help
```

## Configuration

SetupVibe stores no Cloudflare tokens or credentials. Authenticate on demand with `cf login` or standard Cloudflare environment variables.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove cloudflare-cli --dry-run
setupvibe linux remove cloudflare-cli
```

Removal deletes the `mise` package (and Omarchy symlinks) while preserving local auth files.

## Common problems

- **`cf: command not found`:** reload your shell (`exec zsh`) and check `which cf`.
- **Authentication failure during deploy:** run `cf login` or verify `CLOUDFLARE_API_TOKEN` is set and valid.

## Links

- [Cloudflare CLI GitHub repository](https://github.com/cloudflare/cf)
- [Cloudflare documentation](https://developers.cloudflare.com/)
- [Astro Sites kit](../../kits/astro-sites.md) and [Docker and DevOps kit](../../kits/devops.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to DevOps category](README.md) and [SetupVibe documentation](../../README.md)
