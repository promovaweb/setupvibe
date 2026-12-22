# Python

<!-- setupvibe:catalog:start -->

**Python**: Modern Python environment with mise and uv for fast packages and virtualenvs.

- **Editions:** `linux`, `remote`, `macos`, `server`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Python](../items/languages/python.md) | Languages | `linux`, `remote`, `macos`, `server` |
| 2 | [uv](../items/languages/uv.md) | Languages | `linux`, `remote`, `macos`, `server` |
| 3 | [pipx](../items/languages/pipx.md) | Languages | `linux`, `remote`, `macos`, `server` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `python` kit provides a Python environment isolated from the operating system interpreter, with fast package resolution and reproducible virtual environments. It pairs prebuilt Python binaries managed by `mise` with `uv`, which creates virtualenvs, installs dependencies and downloads additional Python versions on demand.

It is suited for automation scripts, APIs, data workflows and Python CLI tools without touching `/usr/bin/python3`.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos` and `server`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` first so `mise` and `~/.setupvibe/` are ready.
- **Permissions and network:** internet access to download prebuilt binaries via `mise`. Neither item requires `sudo`.
- **Edition differences:** on `server`, the kit installs `uv` only (which can also fetch and manage per-project Python versions). On `linux`, `remote` and `macos`, both `python` and `uv` are included.

## Step by step

The commands below use `linux`. Replace `linux` with `remote`, `macos` or `server` to match your machine.

### 1. Inspect the kit

```bash
setupvibe linux bundle show python
```

You will see the kit description, the items active on your edition, pinned versions and current status for each item.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe linux bundle install python --dry-run
```

This prints the `mise` steps without modifying the machine and warns if another copy of `python` or `uv` is already on `PATH`.

### 3. Read the plan

Review the step order and what each item does:

- [Python](../items/languages/python.md): installs a prebuilt Python interpreter through `mise` in user space, separate from `/usr/bin/python3`.
- [uv](../items/languages/uv.md): installs the fast Python package, project and virtual environment manager.

### 4. Install the kit

```bash
setupvibe linux bundle install python
```

If you want only `uv` to manage per-project interpreters and prefer to skip global `mise` Python, use `--exclude`:

```bash
setupvibe linux bundle install python --exclude python
```

### 5. Open a new shell

Open a new terminal window or run `exec zsh` to load the `mise` shims into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Python** in the **Packages** view and press `Enter`. Use `space` to toggle items and press `i` to confirm the plan.
- **In the web interface** (`linux`, `remote` and `server`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Python** card (`/inventory/kit-python`), toggle items and click **Install**.

## Check

Verify inventory items and host health:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm tool versions and scaffold a short test project in `/tmp`:

```bash
python --version
uv --version
uv init /tmp/test-python
uv --directory /tmp/test-python run python --version
```

Remove `/tmp/test-python` once the test passes.

## Remove

Remove items one by one, previewing with `--dry-run` first:

```bash
setupvibe linux remove uv --dry-run
setupvibe linux remove uv python
```

**What remains on the machine:** `.venv` virtual environments inside your projects, package caches in `~/.cache/uv` and the OS `/usr/bin/python3` (never modified by SetupVibe).

## Common problems

- **`python --version` still resolves to `/usr/bin/python3`:** the active shell has not loaded `mise` shims ahead of `/usr/bin`. Confirm with `which -a python python3`, open a new shell or run `setupvibe linux doctor --fix`.
- **`externally-managed-environment` error when running `pip install`:** you are invoking the OS `pip` outside a virtualenv. Confirm with `which pip` and use an isolated environment with `uv venv` or `uv add <package>`.
- **You need a different Python version for one repository:** keep the global SetupVibe version and pin the project directory with `uv python pin 3.13` or `mise use python@3.13`.

See also [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
