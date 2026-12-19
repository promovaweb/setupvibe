# Bundler

<!-- setupvibe:catalog:start -->

**Bundler**: Ruby dependency manager.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `4.0.24` | `exact` | optional | - |
| `macos` | `4.0.24` | `exact` | optional | - |
| `linux` | `4.0.24` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `gem` | `bundler` | - | no |
| `debian` | `gem` | `bundler` | - | no |
| `mint` | `gem` | `bundler` | - | no |
| `zorin` | `gem` | `bundler` | - | no |
| `arch` | `gem` | `bundler` | - | no |
| `bluefin` | `gem` | `bundler` | - | no |
| `macos` | `gem` | `bundler` | - | no |
| `wsl` | `gem` | `bundler` | - | no |

- **Dependencies:** [Ruby](./ruby.md)
- **Verify:** `bundle --version` (expected output: `4.0.24`)
- **Kits:** [Ruby and Rails](../../kits/ruby.md)
- **Official links:** [Official website](https://bundler.io/), [Official documentation](https://bundler.io/docs.html)

<!-- setupvibe:catalog:end -->

## What it is

Bundler manages Ruby project dependencies so every machine installs the exact gems and versions recorded in `Gemfile.lock`. SetupVibe pins version `4.0.24` as the foundation for [Ruby on Rails](rails.md) and Ruby applications.

## How SetupVibe installs it

Bundler requires [Ruby](ruby.md) and installs on `linux`, `remote` and `macos` using `method: gem`, without `sudo` (on native Windows it is `unsupported` because Ruby runs inside WSL):

- Runs `mise exec -- gem install bundler -v 4.0.24 --no-document`, installing the gem into the active `mise`-managed Ruby version.

The `verify` check runs `bundle --version` expecting `4.0.24`. On a second run, SetupVibe skips installation when `bundle --version` already matches, unless `--force` is passed.

```bash
setupvibe linux install bundler --dry-run
```

## Where the files go

- **Installed gem:** inside the active Ruby gems directory at `~/.local/share/mise/installs/ruby/3.4.13/lib/ruby/gems/`.
- **Shims:** `~/.local/share/mise/shims/bundle` and `~/.local/share/mise/shims/bundler`.

## Practical guide

Check the active Bundler version:

```bash
bundle --version
```

Create a starter `Gemfile` in the project directory:

```bash
bundle init
```

Add a gem to `Gemfile` and install it:

```bash
bundle add rake
```

Check whether all gems in `Gemfile.lock` are satisfied:

```bash
bundle check
```

Run a command using the versions locked in `Gemfile.lock`:

```bash
bundle exec rake --version
```

## Configuration

Bundler stores global preferences in `~/.bundle/config` (or per project in `.bundle/config`). SetupVibe does not write Bundler config files, and no `settings.json` key affects this item.

## Remove

`remove` runs `mise exec -- gem uninstall bundler --all --executables --ignore-dependencies`. If `rails` is selected, SetupVibe blocks removal unless `--force` is given.

```bash
setupvibe linux remove bundler --dry-run
```

## Common problems

- **`bundle --version` prints another version instead of `4.0.24`:** a `Gemfile.lock` in the current directory can select a different Bundler version, or shims need refreshing. Run `mise reshim` and test outside a project directory.
- **Native extension gem fails during `bundle install`:** a C library required by the gem (such as `libpq-dev` for `pg`) is missing. Install the required system library or run `setupvibe linux init` to ensure `build-deps` is present.

## Links

- [Official website](https://bundler.io/)
- [Official documentation](https://bundler.io/docs.html)
- Kits that include this item: [Ruby and Rails](../../kits/ruby.md)
- Related items: [Ruby](ruby.md), [Ruby on Rails](rails.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
