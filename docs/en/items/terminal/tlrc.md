# tlrc

<!-- setupvibe:catalog:start -->

**tlrc**: tldr pages client.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.13.1` | `exact` | default | `essencial`, `remoto` |
| `macos` | `1.13.1` | `exact` | default | `essencial`, `remoto` |
| `linux` | `1.13.1` | `exact` | default | `essencial`, `remoto` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `tlrc@1.13.1` | - | no |
| `debian` | `mise` | `tlrc@1.13.1` | - | no |
| `mint` | `mise` | `tlrc@1.13.1` | - | no |
| `zorin` | `mise` | `tlrc@1.13.1` | - | no |
| `arch` | `mise` | `tlrc@1.13.1` | - | no |
| `bluefin` | `mise` | `tlrc@1.13.1` | - | no |
| `macos` | `mise` | `tlrc@1.13.1` | - | no |
| `wsl` | `mise` | `tlrc@1.13.1` | - | no |

- **Dependencies:** None.
- **Verify:** `tldr --version` (expected output: `1.13.1`)
- **Kits:** None.
- **Official links:** [Official website](https://github.com/tldr-pages/tlrc)

<!-- setupvibe:catalog:end -->

## What it is

`tlrc` is the official Rust client for `tldr` pages, invoked through the `tldr` command. It displays short, practical examples for everyday terminal commands (such as `tar`, `rsync`, `ffmpeg` or `find`) as a quick-reference companion to `man` pages.

## How SetupVibe installs it

On `linux`, `remote` and `macos`, SetupVibe installs `tlrc` through `mise` at the pinned version `1.13.1` (`tlrc@1.13.1`), running `mise use --global --yes tlrc@1.13.1` with `MISE_LOCKFILE=false` and without sudo. There are no extra dependencies or post-install steps.

Verification runs `tldr --version` and checks for `1.13.1`. On a second run, if the check already passes, the step is skipped automatically unless `--force` is passed.

```bash
setupvibe linux install tlrc --dry-run
```

## Where the files go

- **Install and shim (`linux`, `remote` and `macos`):** binary under `~/.local/share/mise/installs/tlrc/1.13.1/`, shim at `~/.local/share/mise/shims/tldr` and global entry in `~/.config/mise/config.toml`.
- **Page cache:** `~/.cache/tlrc/` on Linux and `~/Library/Caches/tlrc/` on macOS (populated on first lookup or with `tldr --update`).
- **Optional user configuration:** path printed by `tldr --config-path` (typically `~/.config/tlrc/config.toml`).

## Practical guide

Check the installed version:

```bash
tldr --version
```

Look up practical examples for a common command:

```bash
tldr tar
```

Download or refresh the local page cache for offline use:

```bash
tldr --update
```

View a page for a specific platform (`-p`):

```bash
tldr -p windows diskpart
```

List cached pages and print the configuration file path:

```bash
tldr --list
tldr --config-path
```

## Configuration

SetupVibe does not write a configuration file for `tlrc` and defines no settings keys for it. To configure preferred languages or automatic cache updates, run `tldr --gen-config` and edit the TOML file at the path shown by `tldr --config-path`.

## Remove

Preview removal before applying it:

```bash
setupvibe linux remove tlrc --dry-run
```

Removal runs `mise unuse --global --yes tlrc`, removing `tlrc` from `mise`'s global configuration and deleting the `tldr` shim. The cache in `~/.cache/tlrc/` and your `config.toml` are kept. Adopted items require `--force`.

## Common problems

- **First lookup fails offline (`cache is empty`):** `tlrc` needs to download the page archive at least once. While online, run `tldr --update`.
- **Another `tldr` client answers first in `PATH`:** `setupvibe linux doctor` reports `other-tlrc`. Check with `which -a tldr` and remove the older client or put `~/.local/share/mise/shims` ahead in `PATH`.

## Links

- [Official tlrc repository](https://github.com/tldr-pages/tlrc)
- [tlrc manual](https://tldr.sh/tlrc)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [`install` (Linux)](../../../../linux/docs/en/cli.md#bin-install), [`remove` (Linux)](../../../../linux/docs/en/cli.md#bin-remove)

Back to [Terminal tools](README.md) or to the [documentation home](../../README.md).
