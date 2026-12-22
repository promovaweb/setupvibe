# markdownlint-cli

<!-- setupvibe:catalog:start -->

**markdownlint-cli**: Command-line linter for Markdown files (`markdownlint`).

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `0.50.1` | `exact` | optional | - |
| `macos` | `0.50.1` | `exact` | optional | - |
| `omarchy` | `0.50.1` | `exact` | optional | - |
| `linux` | `0.50.1` | `exact` | optional | - |
| `server` | `0.50.1` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:markdownlint-cli@0.50.1` | - | no |
| `debian` | `mise` | `npm:markdownlint-cli@0.50.1` | - | no |
| `mint` | `mise` | `npm:markdownlint-cli@0.50.1` | - | no |
| `zorin` | `mise` | `npm:markdownlint-cli@0.50.1` | - | no |
| `arch` | `mise` | `npm:markdownlint-cli@0.50.1` | - | no |
| `omarchy` | `mise` | `npm:markdownlint-cli@0.50.1` | - | no |
| `bluefin` | `mise` | `npm:markdownlint-cli@0.50.1` | - | no |
| `macos` | `mise` | `npm:markdownlint-cli@0.50.1` | - | no |
| `wsl` | `mise` | `npm:markdownlint-cli@0.50.1` | - | no |

- **Dependencies:** [Node.js](../languages/node.md)
- **Verify:** `markdownlint --version` (expected output: `0.50.1`)
- **Kits:** [Documents](../../kits/documents.md)
- **Official links:** [Official website](https://github.com/igorshubovych/markdownlint-cli)

<!-- setupvibe:catalog:end -->

## What it is

`markdownlint-cli` provides the `markdownlint` command to validate headings, lists, code blocks and formatting rules across Markdown files from the terminal or CI. It is part of the SetupVibe `documents` kit.

## How SetupVibe installs it

SetupVibe installs `npm:markdownlint-cli` pinned to `0.50.1` via `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo`.

- **Dependencies:** `node` is installed first.
- **On Omarchy:** installs under `~/.setupvibe/omarchy/mise` and links `~/.local/bin/markdownlint`.
- **Verification:** runs `markdownlint --version` and expects `0.50.1`.
- **Idempotency:** a second run keeps the pinned version untouched.

```bash
setupvibe linux install markdownlint-cli --dry-run
```

## Where the files go

- **Linux, Remote, macOS and Server:** `~/.local/share/mise/installs/npm-markdownlint-cli/0.50.1/` with shim at `~/.local/share/mise/shims/markdownlint`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/npm-markdownlint-cli/0.50.1/` with symlink at `~/.local/bin/markdownlint`.

## Practical guide

Lint all Markdown files under a directory:

```bash
markdownlint "docs/**/*.md"
```

Apply safe automatic fixes:

```bash
markdownlint --fix README.md
```

Run with an explicit config file:

```bash
markdownlint --config .markdownlint.json "docs/**/*.md"
```

## Configuration

SetupVibe does not write a global `markdownlint` configuration. Each project can provide `.markdownlint.json` or `.markdownlint.yaml` at its root.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove markdownlint-cli --dry-run
setupvibe linux remove markdownlint-cli
```

Removal deletes the `mise` package (and the Omarchy symlink) without touching project config files.

## Common problems

- **`markdownlint: command not found`:** reload your shell (`exec zsh`) and check `which markdownlint`.
- **Rules flagging vendored files:** add excluded patterns to `.markdownlintignore` at the repository root.

## Links

- [markdownlint-cli GitHub repository](https://github.com/igorshubovych/markdownlint-cli)
- [Documents kit](../../kits/documents.md)
- [Concept: mise](../../concepts/mise.md)
- [Back to Terminal tools](README.md) and [SetupVibe documentation](../../README.md)
