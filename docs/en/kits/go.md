# Go

<!-- setupvibe:catalog:start -->

**Go**: Go toolchain managed by mise with build dependencies for cgo.

- **Editions:** `linux`, `remote`, `macos`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Go](../items/languages/go.md) | Languages | `linux`, `remote`, `macos` |
| 2 | [Build dependencies](../items/system/build-deps.md) | System | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `go` kit prepares the machine to build, test and ship Go services, CLIs and libraries, including projects that rely on `cgo`. It installs the official Go toolchain through `mise` alongside the native compilers and libraries from `build-deps` needed for C interop.

It is aimed at back-end developers, infrastructure engineers and authors of CLI tools written in Go.

## Before you start

- **Supported editions:** `linux`, `remote` and `macos`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` first so `~/.setupvibe/`, `build-deps` and `mise` are ready.
- **Permissions and network:** internet access to download the Go toolchain. On Debian, Ubuntu and Arch, `build-deps` uses `sudo` when not already installed (normally handled by `init`).

## Step by step

The commands below use `linux`. Replace `linux` with `remote` or `macos` to match your host.

### 1. Inspect the kit

```bash
setupvibe linux bundle show go
```

The output displays the kit summary, the pinned Go version and the status of `go` and `build-deps`.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe linux bundle install go --dry-run
```

This lists the planned steps without modifying the machine. If `build-deps` was already installed by `init`, the plan shows only the `mise` Go installation.

### 3. Read the plan

Review what each item provides:

- [Go](../items/languages/go.md): installs the official toolchain (`go build`, `go test`, `go mod`) via `mise` without manual `/usr/local/go` extraction.
- [Build dependencies](../items/system/build-deps.md): ensures system C compilers and headers are present for `cgo` builds.

### 4. Install the kit

```bash
setupvibe linux bundle install go
```

SetupVibe skips `build-deps` automatically if it is already installed; to omit it explicitly, pass `--exclude build-deps`.

### 5. Open a new shell

Open a new terminal window or run `exec zsh` to load the `mise` shims into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Go** in the **Packages** view and press `Enter`. Press `i` to review the plan and confirm.
- **In the web interface** (`linux` and `remote`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Go** card (`/inventory/kit-go`) and click **Install**.

## Check

Verify inventory status and host health:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm the toolchain and initialize a short test module in `/tmp`:

```bash
go version
go env GOVERSION CGO_ENABLED
mkdir -p /tmp/test-go && cd /tmp/test-go && go mod init example.com/test
```

Delete `/tmp/test-go` after confirming `go.mod` was created cleanly.

## Remove

Remove `go`, starting with `--dry-run`:

```bash
setupvibe linux remove go --dry-run
setupvibe linux remove go
```

`build-deps` belongs to `init` and SetupVibe does not uninstall it through `remove` (attempting to remove it exits with code `10` noting that SetupVibe needs it).

**What remains on the machine:** the module cache and binaries installed with `go install` under `~/go` (`GOPATH`), the `build-deps` package from `init` and your existing Go repositories.

## Common problems

- **`go version` still points to an older copy in `/usr/local/go/bin`:** a manual installation precedes `mise` shims in `PATH`. Confirm with `which -a go` and remove `/usr/local/go/bin` from your `.zshrc.local` or `.bashrc.local`.
- **Binaries installed with `go install` are not found:** `$(go env GOPATH)/bin` is not in `PATH`. Confirm with `go env GOPATH` and add `export PATH="$(go env GOPATH)/bin:$PATH"` to your shell `.local` file.
- **Compilation fails on a library requiring `cgo`:** the C compiler is missing or `CGO_ENABLED` is `0`. Confirm with `gcc --version` and `go env CGO_ENABLED`; if the compiler is missing, run `setupvibe linux install build-deps`.

See also [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
