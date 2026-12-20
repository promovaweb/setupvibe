# Go

<!-- setupvibe:catalog:start -->

**Go**: Go toolchain.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.27.4` | `exact` | default | `essencial`, `remoto` |
| `macos` | `1.27.4` | `exact` | default | `essencial`, `remoto` |
| `omarchy` | `1.27.4` | `exact` | default | `essencial`, `remoto` |
| `linux` | `1.27.4` | `exact` | default | `essencial`, `remoto` |
| `server` | `1.27.4` | `exact` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `go@1.27.4` | - | no |
| `debian` | `mise` | `go@1.27.4` | - | no |
| `mint` | `mise` | `go@1.27.4` | - | no |
| `zorin` | `mise` | `go@1.27.4` | - | no |
| `arch` | `mise` | `go@1.27.4` | - | no |
| `omarchy` | `mise` | `go@1.27.4` | - | no |
| `bluefin` | `mise` | `go@1.27.4` | - | no |
| `macos` | `mise` | `go@1.27.4` | - | no |
| `wsl` | `mise` | `go@1.27.4` | - | no |

- **Dependencies:** None.
- **Verify:** `go version` (expected output: `go1.27.4`)
- **Kits:** [Laravel Go](../../kits/laravel-go.md), [Go](../../kits/go.md)
- **Official links:** [Official website](https://go.dev/), [Official documentation](https://go.dev/doc/)

<!-- setupvibe:catalog:end -->

## What it is

Go is a compiled language built for network services, CLIs and infrastructure tools distributed as static binaries. SetupVibe installs exact version `1.27.4` through `mise`, avoiding outdated distribution packages.

## How SetupVibe installs it

SetupVibe installs Go through `mise` on `linux`, `remote`, `macos`, `omarchy` and `server`, without `sudo` and with no prior dependencies (for `cgo` projects, the [Go](../../kits/go.md) kit also includes [Build dependencies](../system/build-deps.md)):

- On `linux`, `remote`, `macos` and `server`, runs `mise use --global --yes go@1.27.4` with `MISE_LOCKFILE=false`, downloading the official Go tarball for your operating system and architecture.
- On `omarchy`, installs `go@1.27.4` into SetupVibe's isolated `mise` at `~/.setupvibe/omarchy/mise` and creates `~/.local/bin/go` and `~/.local/bin/gofmt` symlinks without overwriting user-owned files.

The `verify` check runs `go version` and expects `go1.27.4`. On a second run, SetupVibe skips installation when `go version` already matches `go1.27.4`, unless `--force` is given.

```bash
setupvibe linux install go --dry-run
```

## Where the files go

- **Toolchain:** `~/.local/share/mise/installs/go/1.27.4/` (or `~/.setupvibe/omarchy/mise/installs/go/1.27.4/` on Omarchy)
- **Shims and links:** `~/.local/share/mise/shims/go` and `~/.local/share/mise/shims/gofmt` (`~/.local/bin/go` and `~/.local/bin/gofmt` on Omarchy)
- **Default workspace (`GOPATH`):** `~/go/` (`~/go/bin` for binaries installed with `go install` and `~/go/pkg/mod` for the module cache)

## Practical guide

Check the installed Go version:

```bash
go version
```

Initialize a Go module in the project folder:

```bash
go mod init example
```

Run all tests in the current module:

```bash
go test ./...
```

Build the current package into a local binary:

```bash
go build .
```

Format code using Go's standard formatter:

```bash
gofmt -w .
```

## Configuration

Go stores persistent environment settings in `~/.config/go/env` (managed with `go env -w`). SetupVibe does not edit `~/.config/go/env`. To switch the global Go version through `mise`, use `setupvibe <edition> languages set go <version>`.

## Remove

`remove` runs `mise unuse --global --yes go`, removing the shims and the entry in `~/.config/mise/config.toml` (on Omarchy, it uninstalls from `~/.setupvibe/omarchy/mise` and removes `~/.local/bin/go` and `~/.local/bin/gofmt` only when they point into SetupVibe's isolated `mise`). The module cache in `~/go/pkg/mod` and binaries in `~/go/bin` remain until deleted manually.

```bash
setupvibe linux remove go --dry-run
```

## Common problems

- **Legacy SetupVibe 1 install in `~/.local/go`:** `setupvibe linux doctor` reports `legacy-go`. Once you confirm `mise` Go works (`go version`), remove the old folder with `rm -rf ~/.local/go`.
- **Binaries installed with `go install` are not found on `PATH`:** `~/go/bin` is not in your shell `PATH`. Add `export PATH="$HOME/go/bin:$PATH"` to `~/.zshrc.local` (or `~/.bashrc.local` on Omarchy).
- **Build fails when compiling `cgo` packages:** a C compiler is missing. Confirm with `gcc --version` and ensure `build-deps` is installed with `setupvibe linux init`.

## Links

- [Official website](https://go.dev/)
- [Official documentation](https://go.dev/doc/)
- Kits that include this item: [Go](../../kits/go.md)
- Related items: [Build dependencies](../system/build-deps.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install), [Linux CLI (`languages`)](../../../../linux/docs/en/cli.md#bin-languages)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
