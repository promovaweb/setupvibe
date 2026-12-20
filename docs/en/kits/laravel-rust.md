# Laravel Rust

<!-- setupvibe:catalog:start -->

**Laravel Rust**: Laravel for Rust stack with Rust, build dependencies, official Laravel CLI, Node.js and pnpm.

- **Editions:** `linux`, `remote`, `macos`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Rust](../items/languages/rust.md) | Languages | `linux`, `remote`, `macos` |
| 2 | [Build dependencies](../items/system/build-deps.md) | System | `linux`, `remote`, `macos` |
| 3 | [Laravel CLI](../items/languages/laravel-installer.md) | Languages | `linux`, `remote`, `macos` |
| 4 | [Node.js](../items/languages/node.md) | Languages | `linux`, `remote`, `macos` |
| 5 | [pnpm](../items/languages/pnpm.md) | Languages | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `laravel-rust` kit prepares the environment to create, compile and run Laravel for Rust (`laravel-rust`) applications with an Inertia and Vite front-end, without installing PHP or Composer. It installs the Rust toolchain (`rustc` and `cargo`) via `mise`, native build dependencies (`build-deps`) for linking crates, the official Laravel CLI (`laravel new --rust`), Node.js LTS and pnpm.

It is made for developers building web apps, APIs and services with Laravel for Rust on `linux`, `remote` or `macos`.

## Before you start

- **Supported editions:** `linux`, `remote` and `macos`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` before installing the kit so `mise` and `~/.setupvibe/` are ready.
- **Rust version:** the `laravel/rust` skeleton requires the `rust-version` declared in `Cargo.toml`; the SetupVibe inventory pins `1.99.1` via `mise`.
- **Permissions:** `build-deps` installs native compilers and linkers with `sudo` on Debian, Ubuntu and Arch.

## Step by step

The examples below use `linux`. Replace `linux` with `remote` or `macos` to match your machine.

### 1. Inspect the kit and preview the install

```bash
setupvibe linux bundle show laravel-rust
setupvibe linux bundle install laravel-rust --dry-run
```

The plan lists the five items in install order (`rust`, `build-deps`, `laravel-installer`, `node` and `pnpm`) without PHP or Composer.

### 2. Install the kit

```bash
setupvibe linux bundle install laravel-rust
```

If you prefer `npm` or `bun` for the front-end, exclude `pnpm`:

```bash
setupvibe linux bundle install laravel-rust --exclude pnpm
```

### 3. Open a new shell

Open a new terminal window or run `exec zsh` so `mise` shims are loaded on `PATH`.

### 4. Create your first Laravel Rust project and run it

Laravel CLI `0.5.5` provides `--rust` to scaffold the application without prompting:

```bash
laravel new --rust my-app
cd my-app
pnpm install
cargo run
```

To run the test suite:

```bash
cargo test
```

### From the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), pick the **Laravel Rust** card and press `Enter`. Press `i` to review the plan and confirm.
- **In the web interface** (`linux` and `remote`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Laravel Rust** card (`/inventory/kit-laravel-rust`) and click **Install**.

## Check

Verify inventory state and tool versions:

```bash
setupvibe linux check
setupvibe linux doctor
rustc --version
cargo --version
laravel --version
pnpm -v
```

## Remove

Remove items you no longer need, previewing with `--dry-run` first:

```bash
setupvibe linux remove laravel-installer rust pnpm --dry-run
setupvibe linux remove laravel-installer rust pnpm
```

`build-deps` and `node` stay installed by default when shared with other kits or the `essencial` profile.

## Common problems

- **Linker error (`cc` not found) when running `cargo run`:** native system compilers are missing. Run `setupvibe linux install build-deps` and retry.
- **`laravel new --rust` does not recognize `--rust`:** a legacy Composer `laravel/installer` binary precedes the `mise` shim. Check `which -a laravel`, remove the old package with `composer global remove laravel/installer` and confirm `laravel --version` prints `Laravel CLI 0.5.5`.
- **Build fails with a minimum Rust version error:** check `rustc --version` and `which -a rustc` to make sure the `mise` shim precedes any system `rustc`.

See also [Laravel PHP](laravel-php.md), [Laravel Go](laravel-go.md), [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [main documentation](../README.md).
