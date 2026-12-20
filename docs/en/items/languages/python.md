# Python

<!-- setupvibe:catalog:start -->

**Python**: Python with prebuilt binaries, independent from the system Python.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `3.14.10` | `exact` | default | `essencial`, `remoto` |
| `macos` | `3.14.10` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `3.14.10` | `exact` | default | `essencial`, `remoto` |
| `linux` | `3.14.10` | `exact` | default | `essencial`, `remoto` |
| `server` | `3.14.10` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `python@3.14.10` | - | no |
| `debian` | `mise` | `python@3.14.10` | - | no |
| `mint` | `mise` | `python@3.14.10` | - | no |
| `zorin` | `mise` | `python@3.14.10` | - | no |
| `arch` | `mise` | `python@3.14.10` | - | no |
| `omarchy` | `mise` | `python@3.14.10` | - | no |
| `bluefin` | `mise` | `python@3.14.10` | - | no |
| `macos` | `mise` | `python@3.14.10` | - | no |
| `wsl` | `mise` | `python@3.14.10` | - | no |

- **Dependencies:** None.
- **Verify:** `python --version` (expected output: `3.14.10`)
- **Kits:** [Python](../../kits/python.md)
- **Official links:** [Official website](https://www.python.org/), [Official documentation](https://docs.python.org/3/)

<!-- setupvibe:catalog:end -->

## What it is

Python is the general-purpose language used for automation, data work, infrastructure scripts and CLI tools. SetupVibe installs version `3.14.10` through `mise`, isolated from the operating system Python so project packages never interfere with distribution utilities.

## How SetupVibe installs it

SetupVibe installs Python through `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo` and with no prior dependencies:

- On `linux`, `remote`, `macos` and `server`, runs `mise use --global --yes python@3.14.10` with `MISE_LOCKFILE=false`, using prebuilt binaries when available or building against `build-deps`.
- On `omarchy`, installs `python@3.14.10` into SetupVibe's isolated `mise` at `~/.setupvibe/omarchy/mise` and creates `~/.local/bin/python`, `~/.local/bin/python3`, `~/.local/bin/pip` and `~/.local/bin/pip3` symlinks without overwriting user-owned files.

The `verify` check runs `python --version` and expects `3.14.10`. On a second run, SetupVibe skips installation when `python --version` already returns `3.14.10`, unless `--force` is passed.

```bash
setupvibe linux install python --dry-run
```

## Where the files go

- **Runtime:** `~/.local/share/mise/installs/python/3.14.10/` (or `~/.setupvibe/omarchy/mise/installs/python/3.14.10/` on Omarchy)
- **Shims and links:** `~/.local/share/mise/shims/python`, `~/.local/share/mise/shims/python3` and `~/.local/share/mise/shims/pip` (`~/.local/bin/python`, `~/.local/bin/python3`, `~/.local/bin/pip` and `~/.local/bin/pip3` on Omarchy)

## Practical guide

Check the active Python version:

```bash
python --version
```

Create an isolated virtual environment for a project:

```bash
python -m venv .venv
```

Activate the virtual environment in the current shell session:

```bash
source .venv/bin/activate
```

Install dependencies inside the active virtual environment:

```bash
python -m pip install -r requirements.txt
```

## Configuration

SetupVibe does not write a configuration file for Python. To switch the global version managed by `mise`, use `setupvibe <edition> languages set python <version>`. For faster project and virtual environment workflows, pair Python with [uv](uv.md).

## Remove

`remove` runs `mise unuse --global --yes python`, removing the `mise` shims without touching the system `/usr/bin/python3` (on Omarchy, it uninstalls from `~/.setupvibe/omarchy/mise` and removes `~/.local/bin/python`, `python3`, `pip` and `pip3` only when they point into SetupVibe's isolated `mise`). Existing `.venv` directories inside your projects remain on disk.

```bash
setupvibe linux remove python --dry-run
```

## Common problems

- **`/usr/bin/python3` responds instead of `mise` Python `3.14.10`:** `setupvibe linux doctor` reports `other-python`. Ensure the shell block is loaded (`exec $SHELL -l`) and `~/.local/share/mise/shims` comes before `/usr/bin` in `PATH`.
- **`externally-managed-environment` error when running `pip install`:** you are invoking the system `pip` outside a virtual environment. Create a virtual environment with `python -m venv .venv` or use `uv`.

## Links

- [Official website](https://www.python.org/)
- [Official documentation](https://docs.python.org/3/)
- Kits that include this item: [Python](../../kits/python.md)
- Related items: [uv](uv.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install), [Linux CLI (`languages`)](../../../../linux/docs/en/cli.md#bin-languages)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
