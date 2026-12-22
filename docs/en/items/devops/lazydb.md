# LazyDB

<!-- setupvibe:catalog:start -->

**LazyDB**: Terminal UI client for browsing and querying databases (`lazydb`).

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.3.8` | `exact` | optional | - |
| `macos` | `0.3.8` | `exact` | optional | - |
| `omarchy` | `0.3.8` | `exact` | optional | - |
| `linux` | `0.3.8` | `exact` | optional | - |
| `server` | `0.3.8` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:yelog/lazydb@0.3.8` | - | no |
| `debian` | `mise` | `github:yelog/lazydb@0.3.8` | - | no |
| `mint` | `mise` | `github:yelog/lazydb@0.3.8` | - | no |
| `zorin` | `mise` | `github:yelog/lazydb@0.3.8` | - | no |
| `arch` | `mise` | `github:yelog/lazydb@0.3.8` | - | no |
| `omarchy` | `mise` | `github:yelog/lazydb@0.3.8` | - | no |
| `bluefin` | `mise` | `github:yelog/lazydb@0.3.8` | - | no |
| `macos` | `mise` | `github:yelog/lazydb@0.3.8` | - | no |
| `wsl` | `mise` | `github:yelog/lazydb@0.3.8` | - | no |

- **Dependencies:** None.
- **Verify:** `lazydb --version` (expected output: `0.3.8`)
- **Kits:** [Docker and DevOps](../../kits/devops.md)
- **Official links:** [Official website](https://github.com/yelog/lazydb)

<!-- setupvibe:catalog:end -->

## What it is

LazyDB is a keyboard-driven terminal UI client for SQL databases with table browsing, query execution and local query history. SetupVibe includes it in the `devops` kit so you can inspect databases on workstations and servers without a GUI client.

## How SetupVibe installs it

SetupVibe installs release `0.3.8` from `github:yelog/lazydb` via `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo`.

- **Dependencies:** none required.
- **On Omarchy:** installs under `~/.setupvibe/omarchy/mise` and links `~/.local/bin/lazydb`.
- **Verification:** runs `lazydb --version` and expects `0.3.8`.
- **Idempotency:** a second run keeps the pinned binary untouched.

```bash
setupvibe linux install lazydb --dry-run
```

## Where the files go

- **Linux, Remote, macOS and Server:** `~/.local/share/mise/installs/github-yelog-lazydb/0.3.8/` with shim at `~/.local/share/mise/shims/lazydb`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-yelog-lazydb/0.3.8/` with symlink at `~/.local/bin/lazydb`.
- **User data:** query history and workspaces stay in your home directory.

## Practical guide

Check the installed version:

```bash
lazydb --version
```

Inspect CLI flags:

```bash
lazydb --help
```

Open the interactive TUI:

```bash
lazydb
```

## Configuration

SetupVibe does not write database connections or alter LazyDB workspace files.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove lazydb --dry-run
setupvibe linux remove lazydb
```

Removal deletes the `mise` binary (and the Omarchy symlink) while preserving saved history and connections.

## Common problems

- **`lazydb: command not found`:** reload your shell (`exec zsh`) and confirm with `which lazydb`.
- **Database connection refused:** verify the database port is reachable locally or over SSH/Tailscale before connecting.

## Links

- [LazyDB GitHub repository](https://github.com/yelog/lazydb)
- [Docker and DevOps kit](../../kits/devops.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to DevOps category](README.md) and [SetupVibe documentation](../../README.md)
