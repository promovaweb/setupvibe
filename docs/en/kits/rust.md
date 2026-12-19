# Rust

<!-- setupvibe:catalog:start -->

**Rust**: Rust toolchain via mise (rustc and cargo) with native linker build tools.

- **Editions:** `linux`, `remote`, `macos`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Rust](../items/languages/rust.md) | Languages | `linux`, `remote`, `macos` |
| 2 | [Build dependencies](../items/system/build-deps.md) | System | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `rust` kit sets up the Rust compilation environment with `rustc` and `cargo` managed by `mise` alongside the native compilers and system libraries (`build-deps`) required by the native linker. It prepares the machine to build native binaries, WebAssembly targets and crates with C dependencies.

It is suited for developers building high-performance systems, CLIs and services in Rust on `linux`, `remote` and `macos`.

## Before you start

- **Supported editions:** `linux`, `remote` and `macos`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` first so `~/.setupvibe/`, `build-deps` and `mise` are ready.
- **Permissions and network:** internet access to download the toolchain through `rustup`/`mise`. On Debian, Ubuntu and Arch, `build-deps` requires `sudo` if not already installed by `init`.

## Step by step

The commands below use `linux`. Replace `linux` with `remote` or `macos` to match your machine.

### 1. Inspect the kit

```bash
setupvibe linux bundle show rust
```

You will see the kit description, the pinned Rust version and the status of `rust` and `build-deps`.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe linux bundle install rust --dry-run
```

This prints the installation plan without changing the system and warns if another copy of `rustc` or `cargo` already exists on `PATH` (for example in `~/.cargo/bin`).

### 3. Read the plan

Review what each item delivers:

- [Rust](../items/languages/rust.md): installs the Rust toolchain (`rustc` and `cargo`) via `rustup` managed by `mise`.
- [Build dependencies](../items/system/build-deps.md): provides native compilers and headers required by the linker when compiling crates.

### 4. Install the kit

```bash
setupvibe linux bundle install rust
```

Already valid items are skipped automatically; to omit `build-deps` explicitly, pass `--exclude build-deps`.

### 5. Open a new shell

Open a new terminal window or run `exec zsh` to load the `mise` shims into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Rust** in the **Packages** view and press `Enter`. Press `i` to review the plan and confirm.
- **In the web interface** (`linux` and `remote`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Rust** card (`/inventory/kit-rust`) and click **Install**.

## Check

Verify inventory items and host health:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm versions and create a short test crate in `/tmp`:

```bash
rustc --version
cargo --version
cargo new /tmp/test-rust
cargo check --manifest-path /tmp/test-rust/Cargo.toml
```

Delete `/tmp/test-rust` after confirming `cargo check` exits with `0`.

## Remove

Remove `rust`, starting with `--dry-run`:

```bash
setupvibe linux remove rust --dry-run
setupvibe linux remove rust
```

`build-deps` belongs to `init` and SetupVibe does not uninstall it through `remove` (attempting to remove it exits with code `10` noting that SetupVibe needs it).

**What remains on the machine:** the crate cache and binaries installed with `cargo install` in `~/.cargo`, toolchains stored in `~/.rustup`, the `build-deps` package from `init` and your Rust repositories.

## Common problems

- **`linker 'cc' not found` when running `cargo build` or `cargo check`:** native compilers from `build-deps` are missing. Confirm with `which cc` and install them with `setupvibe linux install build-deps`.
- **`rustc --version` resolves to an older copy in `~/.cargo/bin`:** `~/.cargo/bin` appears ahead of `mise` shims in `PATH`. Confirm with `which -a rustc cargo` and adjust `PATH` order in your `.local` file.
- **Binaries installed with `cargo install` are not found:** `~/.cargo/bin` is not in `PATH`. Confirm with `echo "$PATH"` and add `export PATH="$HOME/.cargo/bin:$PATH"` to your shell `.local` file.

See also [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
