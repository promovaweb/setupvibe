# Build dependencies

<!-- setupvibe:catalog:start -->

**Build dependencies**: Compilers and libraries that mise needs to build runtimes such as Ruby.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | default | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | default | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | default | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | default | `essencial`, `remoto` |
| `server` | `distro` | `distro` | default | `essencial` |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | yes |
| `debian` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | yes |
| `mint` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | yes |
| `zorin` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | yes |
| `arch` | `native` | `base-devel`, `git`, `curl`, `wget`, `unzip`, `xz`, `file`, `procps-ng`, `ca-certificates`, `gnupg`, `openssl`, `zlib`, `bzip2`, `readline`, `sqlite`, `ncurses`, `libffi`, `libyaml`, `libxml2`, `xmlsec`, `tk`, `autoconf`, `bison`, `llvm` | - | yes |
| `omarchy` | `native` | `base-devel`, `git`, `curl`, `wget`, `unzip`, `openssl`, `zlib`, `readline`, `sqlite`, `libyaml`, `libffi`, `tk` | - | no |
| `bluefin` | `brew` | `gcc`, `make`, `pkgconf`, `autoconf`, `bison`, `openssl@3`, `zlib`, `bzip2`, `readline`, `sqlite`, `ncurses`, `libffi`, `libyaml`, `libxml2`, `xz` | - | no |
| `macos` | `native` | `xcode-command-line-tools` | - | no |
| `wsl` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | yes |

- **Dependencies:** None.
- **Verify:** `git --version`
- **Kits:** [Base](../../kits/base.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md)
- **Official links:** [Official website](https://mise.jdx.dev/)

<!-- setupvibe:catalog:end -->

## What it is

`build-deps` groups compilers, extraction utilities, certificates and development libraries (C toolchain, OpenSSL, zlib, readline, SQLite, libffi, libyaml, libxml2 and build tools). It is in SetupVibe because runtimes compiled from source by `mise`, such as Ruby and PHP, as well as native packages using `cgo` or C extensions, depend on these headers and tools. It is an `initOnly` item prepared during `init` before any language runtime.

## How SetupVibe installs it

SetupVibe installs this package set through each operating system's native package manager during `setupvibe <edition> init`, without pinning individual package versions (`policy: distro`):

- On **Ubuntu, Debian, Linux Mint, Zorin OS and WSL** (`linux`, `remote`, `server`): refreshes the APT index (`apt-get update`) and installs the packages with `apt-get install -y` using `sudo`.
- On **Arch Linux** (`linux`, `server`): runs `pacman -Syu --noconfirm` and installs `base-devel` and the matching libraries with `pacman -S --needed --noconfirm` using `sudo`.
- On **Omarchy** (`omarchy`): runs `omarchy pkg add` with the distribution's package subset, without asking SetupVibe for `sudo`.
- On **Bluefin / Universal Blue** (`linux`): installs the formulas with Homebrew (`brew install`) without `sudo`, avoiding `rpm-ostree` layers.
- On **macOS** (`macos`): installs Xcode Command Line Tools non-interactively through `softwareupdate -i` (with `sudo`), skipping the step when `xcode-select -p` already succeeds.

There are no prior dependencies. The `verify` check confirms that `git --version` exits 0. On a second run, native package managers keep already installed packages intact and `init` recognizes the prerequisite as complete.

```bash
setupvibe linux show build-deps
setupvibe linux init --dry-run
```

## Where the files go

Binaries and libraries live in each system's standard locations:

- **Debian, Ubuntu, Mint, Zorin, WSL and Arch/Omarchy:** binaries in `/usr/bin`, headers in `/usr/include` and libraries in `/usr/lib`.
- **Bluefin:** Homebrew prefix (`/home/linuxbrew/.linuxbrew/bin`, `include` and `lib`).
- **macOS:** `/Library/Developer/CommandLineTools/`.

## Practical guide

These packages are used under the hood by [mise](mise.md), [Ruby](../../items/languages/ruby.md), [PHP](../../items/languages/php.md) (alongside [PHP build dependencies](php-build-deps.md)), [Go](../../items/languages/go.md) (when using `cgo`) and [Rust](../../items/languages/rust.md).

Check the C compiler and `make` on Linux:

```bash
gcc --version
make --version
```

Check Xcode Command Line Tools on macOS:

```bash
xcode-select -p
clang --version
```

Check the core utilities required by SetupVibe installers and verified downloads:

```bash
git --version
curl --version
unzip -v | head -n 1
```

Check that `pkg-config` finds the development libraries on Linux:

```bash
pkg-config --modversion openssl zlib libffi
```

## Configuration

SetupVibe does not write a configuration file for `build-deps`, and no `settings.json` key changes its behavior.

## Remove

Because `build-deps` is marked `initOnly`, SetupVibe refuses to remove it through `remove`: the environment itself and other system software rely on these packages. You can preview the refusal with:

```bash
setupvibe linux remove build-deps --dry-run
```

If you need to remove a specific package manually, use your system's native package manager (`apt`, `pacman` or `brew`), keeping in mind that future `mise` builds may fail.

## Common problems

- **APT lock error during `init` on fresh cloud VMs:** `dpkg` or `apt` reports a lock held by another process. SetupVibe passes `DPkg::Lock::Timeout=600` and retries up to three times; if `unattended-upgrades` is still running, check with `ps aux | grep -E 'apt|dpkg'` and wait before rerunning `setupvibe linux init`.
- **Ruby or native extension build fails with missing headers:** usually happens when `init` was skipped or a library was removed manually. Confirm with `setupvibe linux doctor` (`init` finding) and run `setupvibe linux init` to reinstall missing packages.
- **macOS reports missing Command Line Tools:** commands like `git` or `clang` trigger a missing developer tools prompt. Confirm with `xcode-select -p` and run `sudo xcode-select --install` or `setupvibe macos init`.

## Links

- [mise official website](https://mise.jdx.dev/)
- Kits that include this item: [Base](../../kits/base.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`init`)](../../../../linux/docs/en/cli.md#bin-init)

Back to [System](README.md) or to the [main documentation](../../README.md).
