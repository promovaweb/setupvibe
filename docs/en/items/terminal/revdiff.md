# revdiff

<!-- setupvibe:catalog:start -->

**revdiff**: Terminal UI for reviewing Git diffs, files and documents with inline annotations.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.15.0` | `exact` | optional | - |
| `macos` | `1.15.0` | `exact` | optional | - |
| `omarchy` | `1.15.0` | `exact` | optional | - |
| `linux` | `1.15.0` | `exact` | optional | - |
| `server` | `1.15.0` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:umputun/revdiff@1.15.0` | - | no |
| `debian` | `mise` | `github:umputun/revdiff@1.15.0` | - | no |
| `mint` | `mise` | `github:umputun/revdiff@1.15.0` | - | no |
| `zorin` | `mise` | `github:umputun/revdiff@1.15.0` | - | no |
| `arch` | `mise` | `github:umputun/revdiff@1.15.0` | - | no |
| `omarchy` | `mise` | `github:umputun/revdiff@1.15.0` | - | no |
| `bluefin` | `mise` | `github:umputun/revdiff@1.15.0` | - | no |
| `macos` | `mise` | `github:umputun/revdiff@1.15.0` | - | no |
| `wsl` | `mise` | `github:umputun/revdiff@1.15.0` | - | no |

- **Dependencies:** None.
- **Verify:** `revdiff --version` (expected output: `1.15.0`)
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://github.com/umputun/revdiff)

<!-- setupvibe:catalog:end -->

## What it is

`revdiff` is a terminal UI for reviewing Git diffs, files and documents with inline annotations. SetupVibe includes it in the `base` kit to review code changes from teammates or coding agents before committing.

## How SetupVibe installs it

SetupVibe installs release `1.15.0` from `github:umputun/revdiff` via `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo`. Native Windows is marked `unsupported` because upstream publishes official archives only for Linux and macOS.

- **Dependencies:** none required.
- **On Omarchy:** installs under `~/.setupvibe/omarchy/mise` and links `~/.local/bin/revdiff`.
- **Verification:** runs `revdiff --version` and expects `1.15.0`.
- **Idempotency:** a second run keeps the pinned binary untouched.

```bash
setupvibe linux install revdiff --dry-run
```

## Where the files go

- **Linux, Remote, macOS and Server:** `~/.local/share/mise/installs/github-umputun-revdiff/1.15.0/` with shim at `~/.local/share/mise/shims/revdiff`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-umputun-revdiff/1.15.0/` with symlink at `~/.local/bin/revdiff`.

## Practical guide

Check the installed version:

```bash
revdiff --version
```

Review the working tree diff of the current Git repository:

```bash
revdiff
```

Inspect all CLI flags:

```bash
revdiff --help
```

## Configuration

SetupVibe writes no configuration files for `revdiff`.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove revdiff --dry-run
setupvibe linux remove revdiff
```

Removal deletes the `mise` binary (and the Omarchy symlink) without affecting external installations.

## Common problems

- **`revdiff: command not found`:** reload your shell (`exec zsh`) and check `which revdiff`.
- **Empty diff view:** run `revdiff` inside a Git repository with uncommitted changes, or pass target files as described in `revdiff --help`.

## Links

- [revdiff GitHub repository](https://github.com/umputun/revdiff)
- [Base kit](../../kits/base.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to Terminal tools](README.md) and [SetupVibe documentation](../../README.md)
