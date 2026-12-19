# Ruby on Rails

<!-- setupvibe:catalog:start -->

**Ruby on Rails**: Rails framework and the `rails` command.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `8.1.4.1` | `exact` | optional | - |
| `macos` | `8.1.4.1` | `exact` | optional | - |
| `linux` | `8.1.4.1` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `gem` | `rails` | - | no |
| `debian` | `gem` | `rails` | - | no |
| `mint` | `gem` | `rails` | - | no |
| `zorin` | `gem` | `rails` | - | no |
| `arch` | `gem` | `rails` | - | no |
| `bluefin` | `gem` | `rails` | - | no |
| `macos` | `gem` | `rails` | - | no |
| `wsl` | `gem` | `rails` | - | no |

- **Dependencies:** [Bundler](./bundler.md)
- **Verify:** `rails --version` (expected output: `8.1.4.1`)
- **Kits:** [Ruby and Rails](../../kits/ruby.md)
- **Official links:** [Official website](https://rubyonrails.org/), [Official documentation](https://guides.rubyonrails.org/)

<!-- setupvibe:catalog:end -->

## What it is

Ruby on Rails is the full-stack Ruby web framework for building database-backed applications with routing, migrations and integrated testing. SetupVibe pins version `8.1.4.1` so you can scaffold new applications with `rails new`.

## How SetupVibe installs it

Rails requires [Bundler](bundler.md) (and therefore [Ruby](ruby.md)) and installs on `linux`, `remote` and `macos` through `method: gem`, without `sudo` (on native Windows it is `unsupported` because Ruby runs inside WSL):

- Runs `mise exec -- gem install rails -v 8.1.4.1 --no-document`, installing the gem and `rails` executable inside the active `mise`-managed Ruby version.

The `verify` check runs `rails --version` expecting `8.1.4.1`. On a second run, SetupVibe skips installation when `rails --version` already matches, unless `--force` is given.

```bash
setupvibe linux install rails --dry-run
```

## Where the files go

- **Installed gem:** `~/.local/share/mise/installs/ruby/3.4.13/lib/ruby/gems/`.
- **Shim:** `~/.local/share/mise/shims/rails`.

## Practical guide

Check the installed Rails version:

```bash
rails --version
```

Create a new Rails application:

```bash
rails new blog
```

Start the development server inside the project directory:

```bash
cd blog
bin/rails server
```

Run pending database migrations:

```bash
bin/rails db:migrate
```

Open the interactive application console:

```bash
bin/rails console
```

## Configuration

Rails settings live inside each application (`config/application.rb`, `config/database.yml`, `config/environments/`). SetupVibe writes no Rails config files, and no `settings.json` key affects this item.

## Remove

`remove` runs `mise exec -- gem uninstall rails --all --executables --ignore-dependencies`. Ruby and Bundler remain installed.

```bash
setupvibe linux remove rails --dry-run
```

## Common problems

- **`rails` command not found right after installation:** `mise` shims need refreshing or the shell block is not loaded. Run `mise reshim` and confirm with `which rails`.
- **Error scaffolding a PostgreSQL app (`rails new app -d postgresql`):** the `pg` gem needs PostgreSQL headers (`libpq-dev` on Debian/Ubuntu or `libpq` on macOS). Install that library and rerun `bundle install`.

## Links

- [Official website](https://rubyonrails.org/)
- [Official guides](https://guides.rubyonrails.org/)
- Kits that include this item: [Ruby and Rails](../../kits/ruby.md)
- Related items: [Ruby](ruby.md), [Bundler](bundler.md)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
