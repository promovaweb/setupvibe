# Laravel Go

<!-- setupvibe:catalog:start -->

**Laravel Go**: Laravel for Go stack with Go 1.27, build dependencies, official Laravel CLI, Node.js and pnpm.

- **Editions:** `linux`, `remote`, `macos`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Go](../items/languages/go.md) | Languages | `linux`, `remote`, `macos` |
| 2 | [Build dependencies](../items/system/build-deps.md) | System | `linux`, `remote`, `macos` |
| 3 | [Laravel CLI](../items/languages/laravel-installer.md) | Languages | `linux`, `remote`, `macos` |
| 4 | [Node.js](../items/languages/node.md) | Languages | `linux`, `remote`, `macos` |
| 5 | [pnpm](../items/languages/pnpm.md) | Languages | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `laravel-go` kit sets up the environment to create, compile and run Laravel for Go (`go.laravel.com`) applications with an Inertia and Vite front-end, without installing PHP or Composer. It installs the Go 1.27 toolchain managed by `mise`, native build dependencies (`build-deps`) for cgo, the official Laravel CLI (`laravel new --go`), Node.js LTS and pnpm.

It is made for developers building web apps, APIs and services with Laravel for Go on `linux`, `remote` or `macos`.

## Before you start

- **Supported editions:** `linux`, `remote` and `macos`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` before installing the kit so `mise` and `~/.setupvibe/` are ready.
- **Go version:** Laravel for Go requires Go 1.27; the SetupVibe inventory pins `1.27.4` via `mise`.
- **Permissions:** `build-deps` installs native compilers and headers with `sudo` on Debian, Ubuntu and Arch.

## Step by step

The examples below use `linux`. Replace `linux` with `remote` or `macos` to match your machine.

### 1. Inspect the kit and preview the install

```bash
setupvibe linux bundle show laravel-go
setupvibe linux bundle install laravel-go --dry-run
```

The plan lists the five items in install order (`go`, `build-deps`, `laravel-installer`, `node` and `pnpm`) without PHP or Composer.

### 2. Install the kit

```bash
setupvibe linux bundle install laravel-go
```

If you prefer `npm` or `bun` for the front-end, exclude `pnpm`:

```bash
setupvibe linux bundle install laravel-go --exclude pnpm
```

### 3. Open a new shell

Open a new terminal window or run `exec zsh` so `mise` shims are loaded on `PATH`.

### 4. Create the project and check `go.mod`

```bash
laravel new --go my-app
cd my-app
```

Before the first `go` command, open `go.mod` and ensure the `toolchain go1.27.0` line (or the installed `mise` version such as `go1.27.4`) is present, because `laravel new --go` may write only `go 1.27` and cause an older local toolchain to fail while trying to download `go1.27`:

```text
go 1.27
toolchain go1.27.0
```

### 5. Install front-end dependencies and run the app

```bash
pnpm install
go run .
```

To run the project feature test suite:

```bash
go test ./...
```

### From the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), pick the **Laravel Go** card and press `Enter`. Press `i` to review the plan and confirm.
- **In the web interface** (`linux` and `remote`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Laravel Go** card (`/inventory/kit-laravel-go`) and click **Install**.

## Check

Verify inventory state and tool versions:

```bash
setupvibe linux check
setupvibe linux doctor
go version
laravel --version
pnpm -v
```

## Remove

Remove items you no longer need, previewing with `--dry-run` first:

```bash
setupvibe linux remove laravel-installer go pnpm --dry-run
setupvibe linux remove laravel-installer go pnpm
```

`build-deps` and `node` stay installed by default when shared with other kits or the `essencial` profile.

## Common problems

- **Go version error when running `go run .` or `go test ./...`:** `go.mod` lists only `go 1.27` without a `toolchain` line, or a system `go` precedes `mise` on `PATH`. Check with `which -a go` and `go version`, add `toolchain go1.27.0` to `go.mod` and ensure `~/.local/share/mise/shims` comes first on `PATH`.
- **cgo compilation failure:** native compilers or headers are missing. Run `setupvibe linux install build-deps` and retry.
- **`laravel new --go` does not recognize `--go`:** a legacy Composer `laravel/installer` binary precedes the `mise` shim. Check `which -a laravel` and remove it with `composer global remove laravel/installer`.

See also [Laravel PHP](laravel-php.md), [Laravel Rust](laravel-rust.md), [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [main documentation](../README.md).
