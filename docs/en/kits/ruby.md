# Ruby and Rails

<!-- setupvibe:catalog:start -->

**Ruby and Rails**: Ruby environment via mise ready for web apps with Bundler and Ruby on Rails.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Ruby](../items/languages/ruby.md) | Languages | `linux`, `remote`, `macos`, `omarchy` |
| 2 | [Bundler](../items/languages/bundler.md) | Languages | `linux`, `remote`, `macos` |
| 3 | [Ruby on Rails](../items/languages/rails.md) | Languages | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `ruby` kit prepares a `mise`-compiled Ruby interpreter in user space alongside Bundler for dependency management and the Ruby on Rails framework (`rails`). It isolates Ruby and its gems from the operating system so you never need `sudo` to install project gems.

It is made for developers creating or maintaining Ruby and Ruby on Rails web applications and APIs.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos` and `omarchy`.
- **SetupVibe prerequisite:** run `setupvibe <edition> init` first so `build-deps` and `mise` are ready.
- **Permissions, time and disk space:** compiling Ruby via `mise` takes a few minutes and requires system build libraries (`build-deps`). Once Ruby is built, `bundler` and `rails` install as user-space gems without `sudo`.
- **Edition differences:** on `omarchy`, the kit includes `ruby` only; `bundler` and `rails` are included on `linux`, `remote` and `macos`.

## Step by step

The commands below use `linux`. Replace `linux` with `remote`, `macos` or `omarchy` to match your host.

### 1. Inspect the kit

```bash
setupvibe linux bundle show ruby
```

You will see the kit description, the items active on your edition and the pinned versions of Ruby, Bundler and Rails.

### 2. Preview the installation with `--dry-run`

```bash
setupvibe linux bundle install ruby --dry-run
```

This prints the `mise` Ruby build step followed by `mise exec -- gem install` for `bundler` and `rails` without modifying the machine.

### 3. Read the plan

Review the order and role of each item:

- [Ruby](../items/languages/ruby.md): compiles and installs the Ruby interpreter via `mise` in user space.
- [Bundler](../items/languages/bundler.md): installs the `bundler` gem to resolve `Gemfile` dependencies.
- [Ruby on Rails](../items/languages/rails.md): installs the framework and `rails` CLI (`rails new`, `rails server`).

### 4. Install the kit (with optional `--exclude`)

```bash
setupvibe linux bundle install ruby
```

If you only need Ruby and Bundler without Rails, omit `rails` with `--exclude`:

```bash
setupvibe linux bundle install ruby --exclude rails
```

### 5. Open a new shell

Open a new terminal window or run `exec zsh` to load the `mise` shims into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (`1`), select **Ruby and Rails** in the **Packages** view and press `Enter`. Press `space` to uncheck items you want to skip, then press `i` to confirm.
- **In the web interface** (`linux`, `remote` and `omarchy`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Ruby and Rails** card (`/inventory/kit-ruby`), toggle items and click **Install**.

## Check

Verify inventory items and host health:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirm versions and scaffold a short test Rails app in `/tmp`:

```bash
ruby -v
bundle -v
rails -v
rails new /tmp/test-rails --minimal --skip-bundle
```

Delete `/tmp/test-rails` after confirming the scaffold finishes without errors.

## Remove

Remove items individually, starting with `--dry-run`. Remove gems (`rails`, `bundler`) before removing `ruby`:

```bash
setupvibe linux remove rails --dry-run
setupvibe linux remove rails bundler ruby
```

**What remains on the machine:** Rails apps you created, downloaded gem caches in `~/.gem` or project `vendor/bundle` folders and any OS-provided Ruby.

## Common problems

- **Ruby compilation fails due to missing `libyaml`, `openssl` or `zlib`:** system build headers are missing. Confirm with `setupvibe linux check` and reinstall `setupvibe linux install build-deps` before retrying `setupvibe linux install ruby`.
- **`ruby -v` still returns `/usr/bin/ruby`:** `mise` shims are not ahead of `/usr/bin` in `PATH`. Confirm with `which -a ruby`, open a new shell or run `setupvibe linux doctor --fix`.
- **`Gem::FilePermissionError` when running `gem install`:** you are invoking the system `gem` instead of the `mise` Ruby. Confirm with `which gem` and run through `mise` shims or `mise exec -- gem install <gem>`.

See also [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
