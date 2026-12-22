# Astro CLI

<!-- setupvibe:catalog:start -->

**Astro CLI**: Global Astro CLI (`astro dev`, `astro build`, `astro check`) for building content-focused websites.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `7.5.2` | `exact` | optional | - |
| `macos` | `7.5.2` | `exact` | optional | - |
| `omarchy` | `7.5.2` | `exact` | optional | - |
| `linux` | `7.5.2` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:astro@7.5.2` | - | no |
| `debian` | `mise` | `npm:astro@7.5.2` | - | no |
| `mint` | `mise` | `npm:astro@7.5.2` | - | no |
| `zorin` | `mise` | `npm:astro@7.5.2` | - | no |
| `arch` | `mise` | `npm:astro@7.5.2` | - | no |
| `omarchy` | `mise` | `npm:astro@7.5.2` | - | no |
| `bluefin` | `mise` | `npm:astro@7.5.2` | - | no |
| `macos` | `mise` | `npm:astro@7.5.2` | - | no |
| `wsl` | `mise` | `npm:astro@7.5.2` | - | no |

- **Dependencies:** [Node.js](./node.md)
- **Verify:** `astro --version` (expected output: `7.5.2`)
- **Kits:** [Node and JavaScript](../../kits/javascript.md), [Astro Sites](../../kits/astro-sites.md)
- **Official links:** [Official website](https://astro.build/), [Official documentation](https://docs.astro.build/en/reference/cli-reference/)

<!-- setupvibe:catalog:end -->

## What it is

Astro CLI (`astro`) is the official command-line tool for the Astro web framework, used to run the dev server, check types and build production sites. It belongs to the `astro-sites` and `javascript` kits in SetupVibe.

## How SetupVibe installs it

SetupVibe installs `npm:astro` pinned to `7.5.2` via `mise` on `linux`, `remote`, `macos` and `omarchy`, without `sudo`.

- **Dependencies:** `node` is installed first.
- **On Omarchy:** installs under `~/.setupvibe/omarchy/mise` and links `~/.local/bin/astro`.
- **Verification:** runs `astro --version` and expects `7.5.2`.
- **Idempotency:** a second run keeps the pinned version untouched.

```bash
setupvibe linux install astro --dry-run
```

## Where the files go

- **Linux, Remote and macOS:** `~/.local/share/mise/installs/npm-astro/7.5.2/` with shim at `~/.local/share/mise/shims/astro`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/npm-astro/7.5.2/` with symlink at `~/.local/bin/astro`.

## Practical guide

Start the local development server in an Astro project:

```bash
astro dev
```

Type-check `.astro` components and TypeScript files:

```bash
astro check
```

Build the production output in `dist/`:

```bash
astro build
```

## Configuration

SetupVibe writes no global Astro configuration. Each project configures Astro in `astro.config.mjs` or `astro.config.ts`.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove astro --dry-run
setupvibe linux remove astro
```

Removal deletes the global `mise` package (and the Omarchy symlink) without touching project `node_modules`.

## Common problems

- **Version mismatch with a specific project:** inside a repository with its own `package.json`, run `pnpm astro build` to use the project-pinned Astro version.
- **`astro: command not found`:** reload your shell (`exec zsh`) and check `which astro`.

## Links

- [Astro official site](https://astro.build/)
- [Astro CLI reference](https://docs.astro.build/en/reference/cli-reference/)
- [Astro Sites kit](../../kits/astro-sites.md) and [Node and JavaScript kit](../../kits/javascript.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to Languages category](README.md) and [SetupVibe documentation](../../README.md)
