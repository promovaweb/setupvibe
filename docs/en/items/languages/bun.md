# Bun

<!-- setupvibe:catalog:start -->

**Bun**: JavaScript runtime and toolkit.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.4.5` | `exact` | optional | - |
| `macos` | `1.4.5` | `exact` | optional | - |
| `linux` | `1.4.5` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `bun@1.4.5` | - | no |
| `debian` | `mise` | `bun@1.4.5` | - | no |
| `mint` | `mise` | `bun@1.4.5` | - | no |
| `zorin` | `mise` | `bun@1.4.5` | - | no |
| `arch` | `mise` | `bun@1.4.5` | - | no |
| `bluefin` | `mise` | `bun@1.4.5` | - | no |
| `macos` | `mise` | `bun@1.4.5` | - | no |
| `wsl` | `mise` | `bun@1.4.5` | - | no |

- **Dependencies:** None.
- **Verify:** `bun --version` (expected output: `1.4.5`)
- **Kits:** [Node and JavaScript](../../kits/javascript.md)
- **Official links:** [Official website](https://bun.sh/), [Official documentation](https://bun.sh/docs)

<!-- setupvibe:catalog:end -->

## What it is

Bun is an all-in-one JavaScript and TypeScript runtime with a built-in package manager, bundler and test runner in a single binary. SetupVibe pins version `1.4.5` to run TypeScript projects and Promovaweb tools (including SetupVibe v2 itself).

## How SetupVibe installs it

SetupVibe installs Bun through `mise` on `linux`, `remote` and `macos`, without `sudo` and with no prior dependencies:

- Runs `mise use --global --yes bun@1.4.5` with `MISE_LOCKFILE=false`, downloading the official prebuilt binary for your platform and architecture.

The `verify` check runs `bun --version` and expects `1.4.5`. On a second run, SetupVibe skips installation if `bun --version` already matches, unless `--force` is passed.

```bash
setupvibe linux install bun --dry-run
```

## Where the files go

- **Runtime:** `~/.local/share/mise/installs/bun/1.4.5/`
- **Shims:** `~/.local/share/mise/shims/bun` and `~/.local/share/mise/shims/bunx`
- **Package cache:** `~/.bun/install/cache/`

## Practical guide

Check the installed Bun version:

```bash
bun --version
```

Initialize a new TypeScript project:

```bash
bun init -y
```

Run a TypeScript file directly without a manual build step:

```bash
bun index.ts
```

Add a dependency and run the built-in test runner:

```bash
bun add zod
bun test
```

## Configuration

Bun reads optional settings from `bunfig.toml` (in a project or `~/.bunfig.toml`). SetupVibe does not write `bunfig.toml`. To change the global version managed by `mise`, use `setupvibe <edition> languages set bun <version>`.

## Remove

`remove` runs `mise unuse --global --yes bun`, removing the shim and the entry in `~/.config/mise/config.toml`. The cache in `~/.bun/install/cache/` remains until deleted manually.

```bash
setupvibe linux remove bun --dry-run
```

## Common problems

- **An older `~/.bun/bin/bun` precedes `mise` on `PATH`:** if Bun was previously installed with its standalone script, `setupvibe linux doctor` reports `other-bun`. Remove `~/.bun/bin` from `PATH` or delete the older binary so the `mise`-pinned version is used.
- **`Illegal instruction` on older x86_64 CPUs without AVX2:** Bun's default build requires AVX2; check CPU flags with `grep -o avx2 /proc/cpuinfo | head -n 1`.

## Links

- [Official website](https://bun.sh/)
- [Official documentation](https://bun.sh/docs)
- Kits that include this item: [Node and JavaScript](../../kits/javascript.md)
- Related items: [Node.js](node.md), [pnpm](pnpm.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install), [Linux CLI (`languages`)](../../../../linux/docs/en/cli.md#bin-languages)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
