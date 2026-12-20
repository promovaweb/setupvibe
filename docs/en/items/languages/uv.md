# uv

<!-- setupvibe:catalog:start -->

**uv**: Python package and tool manager. It downloads its own Python when needed.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.13.7` | `exact` | default | `essencial`, `remoto` |
| `macos` | `0.13.7` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `0.13.7` | `exact` | default | `essencial`, `remoto` |
| `linux` | `0.13.7` | `exact` | default | `essencial`, `remoto` |
| `server` | `0.13.7` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `uv@0.13.7` | - | no |
| `debian` | `mise` | `uv@0.13.7` | - | no |
| `mint` | `mise` | `uv@0.13.7` | - | no |
| `zorin` | `mise` | `uv@0.13.7` | - | no |
| `arch` | `mise` | `uv@0.13.7` | - | no |
| `omarchy` | `mise` | `uv@0.13.7` | - | no |
| `bluefin` | `mise` | `uv@0.13.7` | - | no |
| `macos` | `mise` | `uv@0.13.7` | - | no |
| `wsl` | `mise` | `uv@0.13.7` | - | no |

- **Dependencies:** None.
- **Verify:** `uv --version` (expected output: `0.13.7`)
- **Kits:** [Python](../../kits/python.md)
- **Official links:** [Official website](https://docs.astral.sh/uv/)

<!-- setupvibe:catalog:end -->

## What it is

`uv` is a Python project, package, CLI tool and virtual environment manager written in Rust. SetupVibe pins version `0.13.7` to replace `pip`, `pipx` and `venv` with fast dependency resolution and reproducible lockfiles (`uv.lock`), while also supporting Python tools managed through `mise`.

## How SetupVibe installs it

SetupVibe installs `uv` through `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo` and with no prior dependencies:

- On `linux`, `remote`, `macos` and `server`, runs `mise use --global --yes uv@0.13.7` with `MISE_LOCKFILE=false`, downloading the official prebuilt binary.
- On `omarchy`, installs `uv@0.13.7` into SetupVibe's isolated `mise` at `~/.setupvibe/omarchy/mise` and creates `~/.local/bin/uv` and `~/.local/bin/uvx` symlinks without overwriting user-owned files.

The `verify` check runs `uv --version` and expects `0.13.7`. On a second run, SetupVibe skips installation when `uv --version` already returns `0.13.7`, unless `--force` is passed.

```bash
setupvibe linux install uv --dry-run
```

## Where the files go

- **Binaries:** `~/.local/share/mise/installs/uv/0.13.7/` (`uv` and `uvx`, or `~/.setupvibe/omarchy/mise/installs/uv/0.13.7/` on Omarchy)
- **Shims and links:** `~/.local/share/mise/shims/uv` and `~/.local/share/mise/shims/uvx` (`~/.local/bin/uv` and `~/.local/bin/uvx` on Omarchy)
- **Package cache:** `~/.cache/uv/`
- **Tools installed with `uv tool install`:** `~/.local/share/uv/tools/` with executables in `~/.local/bin/`

## Practical guide

Check the installed `uv` version:

```bash
uv --version
```

List Python versions found locally and available for download:

```bash
uv python list
```

Create a new Python project with a starter `pyproject.toml`:

```bash
uv init my-project
```

Add a dependency and run a script inside the project environment:

```bash
cd my-project
uv add httpx
uv run main.py
```

Run a Python CLI tool ephemerally without installing it globally:

```bash
uvx ruff --version
```

## Configuration

`uv` reads optional settings from `~/.config/uv/uv.toml` and `pyproject.toml`. SetupVibe does not write `uv.toml`, and no `settings.json` key affects this item.

## Remove

`remove` runs `mise unuse --global --yes uv`, removing the `mise` shims (on Omarchy, it uninstalls from `~/.setupvibe/omarchy/mise` and removes `~/.local/bin/uv` and `~/.local/bin/uvx` only when they point into SetupVibe's isolated `mise`). The cache in `~/.cache/uv/` and tools installed manually with `uv tool install` stay on disk until removed manually.

```bash
setupvibe linux remove uv --dry-run
```

## Common problems

- **Another copy in `~/.local/bin/uv` or `~/.cargo/bin/uv` precedes `mise`:** `setupvibe linux doctor` reports `other-uv`. Delete the older binary or put `~/.local/share/mise/shims` ahead in `PATH`.
- **Cache grows large across many projects:** clean unused wheels and temporary files with `uv cache prune` or `uv cache clean`.

## Links

- [uv official documentation](https://docs.astral.sh/uv/)
- Kits that include this item: [Python](../../kits/python.md)
- Related items: [Python](python.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
