# ShellCheck

<!-- setupvibe:catalog:start -->

**ShellCheck**: Static analysis and lint tool for sh and bash scripts.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | optional | - |
| `macos` | `distro` | `distro` | optional | - |
| `omarchy` | `distro` | `distro` | optional | - |
| `linux` | `distro` | `distro` | optional | - |
| `server` | `distro` | `distro` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `shellcheck` | - | yes |
| `debian` | `native` | `shellcheck` | - | yes |
| `mint` | `native` | `shellcheck` | - | yes |
| `zorin` | `native` | `shellcheck` | - | yes |
| `arch` | `native` | `shellcheck` | - | yes |
| `omarchy` | `native` | `shellcheck` | - | no |
| `bluefin` | `brew` | `shellcheck` | - | no |
| `macos` | `brew` | `shellcheck` | - | no |
| `wsl` | `native` | `shellcheck` | - | yes |

- **Dependencies:** None.
- **Verify:** `shellcheck --version` (expected output: `ShellCheck`)
- **Kits:** [Base](../../kits/base.md)
- **Official links:** [Official website](https://www.shellcheck.net/), [Official documentation](https://github.com/koalaman/shellcheck)

<!-- setupvibe:catalog:end -->

## What it is

ShellCheck is the static analysis and lint tool for `sh` and `bash` scripts. It catches quoting bugs, unsafe expansions and portability issues before execution and is part of the SetupVibe `base` kit.

## How SetupVibe installs it

SetupVibe uses each system's official package manager:

- **Debian, Ubuntu, Mint, Zorin, WSL and Server:** `shellcheck` via `apt-get` (uses `sudo`).
- **Arch Linux:** `shellcheck` via `pacman` (uses `sudo`).
- **Omarchy:** `shellcheck` via `omarchy pkg add`.
- **macOS and Bluefin:** `shellcheck` formula via Homebrew.
- **Windows:** `koalaman.shellcheck` via WinGet.
- **Verification:** runs `shellcheck --version` and expects `ShellCheck`.
- **Idempotency:** a second run confirms the package is already present.

```bash
setupvibe linux install shellcheck --dry-run
```

## Where the files go

- **Debian, Ubuntu, Arch and Omarchy:** `/usr/bin/shellcheck`.
- **macOS and Bluefin:** Homebrew `bin/` directory (`/opt/homebrew/bin/shellcheck` or `/home/linuxbrew/.linuxbrew/bin/shellcheck`).
- **Optional user config:** `~/.shellcheckrc`.

## Practical guide

Lint a shell script:

```bash
shellcheck deploy.sh
```

Report only errors across a folder of scripts:

```bash
shellcheck --severity=error scripts/*.sh
```

Check the installed version:

```bash
shellcheck --version
```

## Configuration

SetupVibe does not create or modify `~/.shellcheckrc`. Configure rules globally there or inline with `# shellcheck disable=SCXXXX`.

## Remove

Preview and remove the item:

```bash
setupvibe linux remove shellcheck --dry-run
setupvibe linux remove shellcheck
```

Removal delegates to the system package manager only when SetupVibe installed the package, preserving `~/.shellcheckrc`.

## Common problems

- **Warning on dynamic `source` paths:** add `# shellcheck source=./path.sh` above the `source` line or run with `-x`.
- **Different versions across machines:** because the policy is `distro`, each OS provides the version from its official repository.

## Links

- [ShellCheck official site](https://www.shellcheck.net/)
- [Repository and rule wiki](https://github.com/koalaman/shellcheck)
- [Base kit](../../kits/base.md)
- [Concept: install methods](../../concepts/install-methods.md)
- [Back to Terminal tools](README.md) and [SetupVibe documentation](../../README.md)
