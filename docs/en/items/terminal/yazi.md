# Yazi

<!-- setupvibe:catalog:start -->

**Yazi**: Fast asynchronous terminal file manager written in Rust (`yazi` and `ya`).

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `26.9.1` | `exact` | optional | - |
| `macos` | `26.9.1` | `exact` | optional | - |
| `omarchy` | `26.9.1` | `exact` | optional | - |
| `linux` | `26.9.1` | `exact` | optional | - |
| `server` | `26.9.1` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `yazi@26.9.1` | - | no |
| `debian` | `mise` | `yazi@26.9.1` | - | no |
| `mint` | `mise` | `yazi@26.9.1` | - | no |
| `zorin` | `mise` | `yazi@26.9.1` | - | no |
| `arch` | `mise` | `yazi@26.9.1` | - | no |
| `omarchy` | `mise` | `yazi@26.9.1` | - | no |
| `bluefin` | `mise` | `yazi@26.9.1` | - | no |
| `macos` | `mise` | `yazi@26.9.1` | - | no |
| `wsl` | `mise` | `yazi@26.9.1` | - | no |

- **Dependencies:** None.
- **Verify:** `yazi --version` (expected output: `26.9.1`)
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://yazi-rs.github.io/), [Official documentation](https://yazi-rs.github.io/docs/installation)

<!-- setupvibe:catalog:end -->

## What it is

Yazi is a fast terminal file manager written in Rust with asynchronous I/O, previews, bulk rename and a plugin manager (`ya`). It is part of the SetupVibe `base` kit for browsing local and remote directories from the keyboard.

## How SetupVibe installs it

SetupVibe installs `yazi` pinned to `26.9.1` via `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo`.

- **Dependencies:** none required.
- **On Omarchy:** binaries stay under `~/.setupvibe/omarchy/mise` and SetupVibe links `~/.local/bin/yazi` and `~/.local/bin/ya`.
- **Verification:** runs `yazi --version` and expects `26.9.1`.
- **Idempotency:** a second run keeps the pinned installation untouched.

```bash
setupvibe linux install yazi --dry-run
```

## Where the files go

- **Linux, Remote, macOS and Server:** `~/.local/share/mise/installs/yazi/26.9.1/` with `yazi` and `ya` shims in `~/.local/share/mise/shims/`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/yazi/26.9.1/` with symlinks in `~/.local/bin/yazi` and `~/.local/bin/ya`.
- **User configuration:** `~/.config/yazi/`.

## Practical guide

Launch Yazi in the current directory:

```bash
yazi
```

Check both `yazi` and `ya` versions:

```bash
yazi --version
ya --version
```

List packages managed by `ya`:

```bash
ya pkg list
```

## Configuration

SetupVibe does not touch `~/.config/yazi/`. Add `yazi.toml`, `keymap.toml` and `theme.toml` there when you want custom bindings or themes.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove yazi --dry-run
setupvibe linux remove yazi
```

Removal deletes the `mise` installation and Omarchy symlinks while preserving `~/.config/yazi/` and any external installation.

## Common problems

- **Icons render as boxes:** the terminal is not configured with a Nerd Font. Install `nerd-fonts` from the `base` kit and select it in your terminal emulator.
- **`yazi` not found after install:** reload your shell with `exec zsh` and check `which yazi`.

## Links

- [Yazi official site](https://yazi-rs.github.io/)
- [Installation docs](https://yazi-rs.github.io/docs/installation)
- [Base kit](../../kits/base.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to Terminal tools](README.md) and [SetupVibe documentation](../../README.md)
