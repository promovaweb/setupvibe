# Ruby

<!-- setupvibe:catalog:start -->

**Ruby**: Ruby built by mise.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `3.4.13` | `exact` | optional | - |
| `macos` | `3.4.13` | `exact` | optional | - |
| `omarchy` | `system` | `system` | optional | - |
| `linux` | `3.4.13` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `ruby@3.4.13` | - | no |
| `debian` | `mise` | `ruby@3.4.13` | - | no |
| `mint` | `mise` | `ruby@3.4.13` | - | no |
| `zorin` | `mise` | `ruby@3.4.13` | - | no |
| `arch` | `mise` | `ruby@3.4.13` | - | no |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `ruby@3.4.13` | - | no |
| `macos` | `mise` | `ruby@3.4.13` | - | no |
| `wsl` | `mise` | `ruby@3.4.13` | - | no |

- **Dependencies:** [Build dependencies](../system/build-deps.md)
- **Verify:** (`remote`, `macos`, `linux`) `ruby --version` (expected output: `3.4.13`); (`omarchy`) `ruby --version`
- **Kits:** [Ruby and Rails](../../kits/ruby.md)
- **Official links:** [Official website](https://www.ruby-lang.org/), [Official documentation](https://www.ruby-lang.org/en/documentation/)

<!-- setupvibe:catalog:end -->

## What it is

Ruby is a dynamic object-oriented language used in the Ruby on Rails ecosystem, automation scripts and developer tools. SetupVibe compiles version `3.4.13` through `mise`, replacing older version managers such as `rbenv`.

## How SetupVibe installs it

Ruby requires [Build dependencies](../system/build-deps.md) first on `mise`-managed editions (on native Windows it is `unsupported` because Ruby runs inside WSL):

- On **Linux, macOS and WSL** (`linux`, `remote`, `macos`): runs `mise use --global --yes ruby@3.4.13` with `MISE_LOCKFILE=false`, without `sudo`. `mise` compiles Ruby from source using the compilers and libraries (`libyaml`, `openssl`, `readline`, `zlib`) from `build-deps`.
- On **Omarchy** (`omarchy`): the method is `preinstalled` (`policy: system`), since Omarchy manages Ruby directly.

The `verify` check runs `ruby --version` expecting `3.4.13` outside Omarchy. On a second run, SetupVibe skips building Ruby when `verify` already passes.

```bash
setupvibe linux install ruby --dry-run
```

## Where the files go

- **`linux`, `remote` and `macos`:** installation in `~/.local/share/mise/installs/ruby/3.4.13/` and shims (`ruby`, `gem`, `irb`, `rake`) in `~/.local/share/mise/shims/`.
- **`omarchy`:** managed by the distribution.

## Practical guide

Check the active Ruby version:

```bash
ruby --version
```

Run a quick inline Ruby expression:

```bash
ruby -e 'puts "hello"'
```

Start the interactive Ruby console:

```bash
irb
```

Inspect RubyGems paths and environment details:

```bash
gem env
```

## Configuration

RubyGems behavior can be customized in `~/.gemrc`. SetupVibe does not write `~/.gemrc`. To change the global Ruby version managed by `mise`, use `setupvibe <edition> languages set ruby <version>`.

## Remove

Outside Omarchy, `remove` runs `mise unuse --global --yes ruby`. If `bundler` is selected, SetupVibe blocks removal unless `--force` is given. On Omarchy (`preinstalled`), `remove` refuses removal.

```bash
setupvibe linux remove ruby --dry-run
```

## Common problems

- **Legacy SetupVibe 1 `rbenv` install in `~/.rbenv`:** `setupvibe linux doctor` reports `legacy-rbenv` and `other-ruby`. Once `mise` Ruby works, remove `~/.rbenv` with `rm -rf ~/.rbenv`.
- **Ruby build fails due to missing `libyaml` or `openssl`:** occurs when `build-deps` was not completed. Confirm with `setupvibe linux doctor` and run `setupvibe linux init` before retrying `setupvibe linux install ruby`.

## Links

- [Official website](https://www.ruby-lang.org/)
- [Official documentation](https://www.ruby-lang.org/en/documentation/)
- Kits that include this item: [Ruby and Rails](../../kits/ruby.md)
- Related items: [Build dependencies](../system/build-deps.md), [Bundler](bundler.md), [Ruby on Rails](rails.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install), [Linux CLI (`languages`)](../../../../linux/docs/en/cli.md#bin-languages)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
