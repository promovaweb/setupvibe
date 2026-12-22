# pipx

<!-- setupvibe:catalog:start -->

**pipx**: Install and run Python CLI applications in isolated environments.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.22.0` | `exact` | optional | - |
| `macos` | `1.22.0` | `exact` | optional | - |
| `omarchy` | `1.22.0` | `exact` | optional | - |
| `linux` | `1.22.0` | `exact` | optional | - |
| `server` | `1.22.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx@1.22.0` | - | no |
| `debian` | `mise` | `pipx@1.22.0` | - | no |
| `mint` | `mise` | `pipx@1.22.0` | - | no |
| `zorin` | `mise` | `pipx@1.22.0` | - | no |
| `arch` | `mise` | `pipx@1.22.0` | - | no |
| `omarchy` | `mise` | `pipx@1.22.0` | - | no |
| `bluefin` | `mise` | `pipx@1.22.0` | - | no |
| `macos` | `mise` | `pipx@1.22.0` | - | no |
| `wsl` | `mise` | `pipx@1.22.0` | - | no |

- **Dependencies:** [Python](./python.md)
- **Verify:** `pipx --version` (expected output: `1.22.0`)
- **Kits:** [Python](../../kits/python.md)
- **Official links:** [Official website](https://pipx.pypa.io/), [Official documentation](https://pipx.pypa.io/stable/)

<!-- setupvibe:catalog:end -->

## What it is

`pipx` installs and runs Python CLI applications in isolated virtual environments, exposing only their executables on `PATH`. It is part of the SetupVibe `python` kit alongside `python` and `uv`.

## How SetupVibe installs it

SetupVibe installs `pipx` pinned to `1.22.0` via `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo`.

- **Dependencies:** `python` is installed first.
- **On Omarchy:** installs under `~/.setupvibe/omarchy/mise` and links `~/.local/bin/pipx`.
- **Verification:** runs `pipx --version` and expects `1.22.0`.
- **Idempotency:** a second run keeps the pinned version untouched.

```bash
setupvibe linux install pipx --dry-run
```

## Where the files go

- **Linux, Remote, macOS and Server:** `~/.local/share/mise/installs/pipx/1.22.0/` with shim at `~/.local/share/mise/shims/pipx`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/pipx/1.22.0/` with symlink at `~/.local/bin/pipx`.
- **Installed apps:** virtualenvs under `~/.local/share/pipx/` (or `~/.local/pipx/`) and entry points in `~/.local/bin/`.

## Practical guide

Install an isolated Python CLI tool:

```bash
pipx install httpie
```

List tools installed with `pipx`:

```bash
pipx list
```

Run a tool once without installing it permanently:

```bash
pipx run pycowsay "SetupVibe"
```

## Configuration

SetupVibe does not modify `pipx` settings. Keep `~/.local/bin` on `PATH` (configured by SetupVibe's shell block).

## Remove

Preview and remove the item:

```bash
setupvibe linux remove pipx --dry-run
setupvibe linux remove pipx
```

Removal deletes the `mise` installation (and the Omarchy symlink) while keeping existing environments under `~/.local/share/pipx/`.

## Common problems

- **Installed CLI not found on `PATH`:** verify `~/.local/bin` is in `$PATH` or run `pipx ensurepath`.
- **Wrong Python interpreter picked:** confirm `which python` points to the `mise` Python before installing packages.

## Links

- [pipx official site](https://pipx.pypa.io/)
- [Stable documentation](https://pipx.pypa.io/stable/)
- [Python kit](../../kits/python.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to Languages category](README.md) and [SetupVibe documentation](../../README.md)
