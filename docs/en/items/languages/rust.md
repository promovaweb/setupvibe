# Rust

<!-- setupvibe:catalog:start -->

**Rust**: Rust toolchain through rustup, managed by mise.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `1.99.1` | `exact` | optional | - |
| `macos` | `1.99.1` | `exact` | optional | - |
| `linux` | `1.99.1` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `rust@1.99.1` | - | no |
| `debian` | `mise` | `rust@1.99.1` | - | no |
| `mint` | `mise` | `rust@1.99.1` | - | no |
| `zorin` | `mise` | `rust@1.99.1` | - | no |
| `arch` | `mise` | `rust@1.99.1` | - | no |
| `bluefin` | `mise` | `rust@1.99.1` | - | no |
| `macos` | `mise` | `rust@1.99.1` | - | no |
| `wsl` | `mise` | `rust@1.99.1` | - | no |

- **Dependencies:** None.
- **Verify:** `rustc --version` (expected output: `1.99.1`)
- **Kits:** [Laravel Rust](../../kits/laravel-rust.md), [Rust](../../kits/rust.md)
- **Official links:** [Official website](https://www.rust-lang.org/), [Official documentation](https://doc.rust-lang.org/book/)

<!-- setupvibe:catalog:end -->

## What it is

Rust is a compiled language focused on performance and memory safety, shipping with the `rustc` compiler and the `cargo` package and build manager. SetupVibe pins exact version `1.99.1` through `mise` for building Rust projects and native CLI tools.

## How SetupVibe installs it

SetupVibe installs Rust through `mise` on `linux`, `remote` and `macos`, without `sudo` and with no prior dependencies (the [Rust](../../kits/rust.md) kit also includes [Build dependencies](../system/build-deps.md) for the C linker):

- Runs `mise use --global --yes rust@1.99.1` with `MISE_LOCKFILE=false`, downloading the official toolchain (`rustc`, `cargo`, `rustfmt` and `clippy`).

The `verify` check runs `rustc --version` expecting `1.99.1`. On a second run, SetupVibe skips installation when `rustc --version` already returns `1.99.1`, unless `--force` is given.

```bash
setupvibe linux install rust --dry-run
```

## Where the files go

- **Toolchain:** `~/.local/share/mise/installs/rust/1.99.1/` (plus `~/.rustup/` and `~/.cargo/` when used).
- **Shims:** `~/.local/share/mise/shims/rustc` and `~/.local/share/mise/shims/cargo`.

## Practical guide

Check the installed `rustc` and `cargo` versions:

```bash
rustc --version
cargo --version
```

Create a new Rust binary project:

```bash
cargo new hello
```

Build and run the project:

```bash
cd hello
cargo run
```

Run unit and integration tests:

```bash
cargo test
```

Inspect active toolchains (when `rustup` is present):

```bash
rustup show
```

## Configuration

Global Cargo settings live in `~/.cargo/config.toml`. SetupVibe does not edit `~/.cargo/config.toml`. To switch the global Rust version managed by `mise`, use `setupvibe <edition> languages set rust <version>`.

## Remove

`remove` runs `mise unuse --global --yes rust`, removing the shims and the entry in `~/.config/mise/config.toml`. The crate cache in `~/.cargo/` stays on disk until removed manually.

```bash
setupvibe linux remove rust --dry-run
```

## Common problems

- **`linker 'cc' not found` when running `cargo build`:** the system C compiler and linker are missing. Confirm with `cc --version` and run `setupvibe linux init` to install `build-deps`.
- **Another install in `~/.cargo/bin/rustc` precedes `mise`:** `setupvibe linux doctor` reports `other-rust`. Put `~/.local/share/mise/shims` ahead of `~/.cargo/bin` in `PATH` or remove the duplicate copy.

## Links

- [Official website](https://www.rust-lang.org/)
- [The Rust Programming Language book](https://doc.rust-lang.org/book/)
- Kits that include this item: [Rust](../../kits/rust.md)
- Related items: [Build dependencies](../system/build-deps.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install), [Linux CLI (`languages`)](../../../../linux/docs/en/cli.md#bin-languages)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
