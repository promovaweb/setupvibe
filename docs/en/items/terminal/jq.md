# jq

<!-- setupvibe:catalog:start -->

**jq**: JSON processor.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.8.2` | `exact` | default | `essencial`, `remoto` |
| `macos` | `1.8.2` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | default | `essencial`, `remoto` |
| `linux` | `1.8.2` | `exact` | default | `essencial`, `remoto` |
| `server` | `1.8.2` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `jq@1.8.2` | - | no |
| `debian` | `mise` | `jq@1.8.2` | - | no |
| `mint` | `mise` | `jq@1.8.2` | - | no |
| `zorin` | `mise` | `jq@1.8.2` | - | no |
| `arch` | `mise` | `jq@1.8.2` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `jq@1.8.2` | - | no |
| `macos` | `mise` | `jq@1.8.2` | - | no |
| `wsl` | `mise` | `jq@1.8.2` | - | no |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `jq --version` (expected output: `1.8.2`); (`omarchy`) `jq --version`
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://jqlang.org/), [Official documentation](https://jqlang.org/manual/)

<!-- setupvibe:catalog:end -->

## What it is

`jq` reads, formats, filters and transforms JSON directly from the command line. It is part of the [Base](../../kits/base.md) kit and is used in scripts and daily work to extract fields from API responses or from `setupvibe ... --json` output.

## How SetupVibe installs it

On `linux`, `remote`, `macos` and `server`, SetupVibe installs `jq` through `mise` at the pinned version `1.8.2` (`jq@1.8.2`), running `mise use --global --yes jq@1.8.2` with `MISE_LOCKFILE=false` and without sudo. There are no extra dependencies or post-install steps.

On `omarchy`, `jq` is marked as `preinstalled` because it ships with the distribution; SetupVibe only verifies the binary.

Verification runs `jq --version` and checks for `1.8.2` on `mise`-managed editions, or exit code 0 on `omarchy`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install jq --dry-run
```

## Where the files go

- **`linux`, `remote`, `macos` and `server`:** binary under `~/.local/share/mise/installs/jq/1.8.2/`, shim at `~/.local/share/mise/shims/jq` and global entry in `~/.config/mise/config.toml`.
- **`omarchy`:** distribution binary at `/usr/bin/jq`.
- **Shell aliases:** `~/.setupvibe/shell/aliases.sh` defines the `jsonf` alias pointing to `jq .`.

## Practical guide

Check the installed version:

```bash
jq --version
```

Pretty-print and colorize a JSON file (or use the `jsonf` alias in a pipe):

```bash
jq . package.json
```

Extract a single field as raw text without quotes using `-r`:

```bash
jq -r '.version' package.json
```

Filter a list with `select`:

```bash
setupvibe linux list --json | jq '.items[] | select(.selected == true) | .id'
```

Output compact single-line JSON for downstream tools:

```bash
jq -c . data.json
```

## Configuration

`jq` has no persistent configuration file and SetupVibe defines no settings keys for it. In the managed shell aliases file `~/.setupvibe/shell/aliases.sh`, SetupVibe provides `jsonf` (`jq .`) to format JSON with colors.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove jq --dry-run
```

On `linux`, `remote`, `macos` and `server`, removal runs `mise unuse --global --yes jq`, removing `jq` from `mise`'s global configuration and deleting its shim. On `omarchy`, removal is refused because the binary belongs to the distribution. Adopted items require `--force`.

## Common problems

- **`parse error: Invalid numeric literal`:** the input is not valid JSON (often an HTML error page or empty response). Inspect the raw payload first with `curl -s <url> | head`.
- **Another `jq` binary comes first in `PATH`:** `setupvibe linux doctor` reports `other-jq`. Check with `which -a jq` and remove the older copy or put `~/.local/share/mise/shims` ahead in `PATH`.
- **`jq` command not found after installation:** reload the shell with `exec $SHELL -l` or open a new terminal.

## Links

- [Official jq website](https://jqlang.org/)
- [Official jq manual](https://jqlang.org/manual/)
- Kit: [Base](../../kits/base.md)
- Concepts: [mise](../../concepts/mise.md), [Shell and PATH](../../concepts/shell-and-path.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
