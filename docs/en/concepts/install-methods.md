# Install methods

Every item in the inventory declares an install method per system in `shared/inventory.schema.json`. The implementation lives in `shared/install/methods.ts`. This page explains what each method runs, where files are written, whether it needs sudo, how `verify` checks the outcome and how idempotency, dry-run and removal work.

## The 13 schema methods

| Method | What happens | Where files go | Needs sudo | Example item |
| --- | --- | --- | --- | --- |
| `native` | Installs with the system package manager: `apt-get install -y` (Debian, Ubuntu, Mint, Zorin, WSL, verifying APT key fingerprints into `/etc/apt/keyrings/setupvibe-<repo>.gpg` when `repository` is set), `pacman -S --needed --noconfirm` (Arch family), `omarchy pkg add` (Omarchy) or `brew install` (macOS and Bluefin/Aurora/Bazzite). Can enable systemd units listed in `services`. | System paths (`/usr/bin`, `/opt` or Homebrew prefix) | Yes on Debian/Ubuntu/Arch (no on Omarchy/Homebrew) | [Docker](../items/devops/docker.md) |
| `mise` | Installs the runtime or CLI at the exact pinned version with `mise use --global --yes <tool>@<version>` (or `mise install --yes` with `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` on Omarchy). Sets `MISE_LOCKFILE=false` for the step. | `~/.local/share/mise/installs` and shims in `~/.local/share/mise/shims` (or `~/.setupvibe/omarchy/mise` + links in `~/.local/bin` on Omarchy) | No (unless the item declares `systemPackages`) | [PHP](../items/languages/php.md) |
| `brew` | Installs Homebrew formulas (`brew install`) or casks (`brew install --cask`) with `HOMEBREW_NO_AUTO_UPDATE=1` and `NONINTERACTIVE=1`. | Homebrew prefix (`/opt/homebrew`, `/usr/local` or `/home/linuxbrew/.linuxbrew`) | No | [Pandoc](../items/terminal/pandoc.md) |
| `winget` | Installs Windows packages with `winget install --exact --id <id> --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`. | Default Windows installer folder and registry `PATH` | UAC when required by the installer | [Git](../items/system/git.md) |
| `installer` | Downloads the official binary or script to `~/.setupvibe/tmp/`, verifies SHA-256 (or manifest SHA-512, such as Antigravity) when declared and runs it with the configured interpreter (`bash`, `php` or PowerShell on Windows). | `~/.local/bin` or the official installer's target | No | [mise](../items/system/mise.md) |
| `archive` | Downloads each entry in `files`, checks its pinned SHA-256 and extracts it with `unzip -o -q` into `path`. | Directory declared in `path` (for example `~/.local/share/fonts`) | No | [Nerd Fonts](../items/shell/nerd-fonts.md) |
| `git` | Clones `repo` and runs `git fetch` and `git checkout --detach <commit>` at the exact 40-character commit, plus any commit-pinned `plugins`. | Directory declared in `path` (for example `~/.oh-my-zsh` or `~/.tmux/plugins/tpm`) | No | [Oh My Zsh](../items/shell/oh-my-zsh.md) |
| `composer` | Schema method for global packages via `composer global require --no-interaction <package>:<version>` (no current catalog item uses this method; [Laravel CLI](../items/languages/laravel-installer.md) uses `mise`). | Global Composer directory (`$COMPOSER_HOME/vendor/bin` or `~/.config/composer/vendor/bin`) | No | [Composer](../items/languages/composer.md) |
| `gem` | Installs the gem at the exact version inside mise's Ruby with `mise exec -- gem install <gem> -v <version> --no-document`. | Active mise Ruby gems folder | No | [Ruby on Rails](../items/languages/rails.md) |
| `stack` | Handled by a dedicated Docker Swarm module: writes `~/.setupvibe/<item>/stack.yml` and deploys it with `docker stack deploy` on `network_swarm_public`. | `~/.setupvibe/<item>/stack.yml`, external volume and Swarm services | Yes (`docker stack deploy`) | [Portainer](../items/devops/portainer.md) |
| `config` | Handled by a dedicated configuration or system action module (no package step in `methods.ts`), such as enabling linger, setting up swap or preparing Playwright Chromium. | System or user files touched by that action | Depends on the action | [Swap](../items/remote/swap.md) |
| `preinstalled` | Marks that the tool ships with the distribution or image on that system; SetupVibe does not reinstall it and only runs `verify`. | Maintained by the operating system | No | [mise](../items/system/mise.md) (on Omarchy) |
| `unsupported` | Explicitly states that the item is not supported on that system, with the explanation in `reason`. | No files written | No | [Calibre](../items/terminal/calibre.md) (on systems without a package) |

In addition to its primary method, an item may declare `systemPackages` (native packages installed before the primary method, with sudo on Debian/Ubuntu/Arch) and `services` (units enabled with `systemctl enable --now`).

## How `verify` checks items

After installation or when you run `setupvibe <edition> check`, SetupVibe runs `verify.command` in a shell with `~/.local/bin`, the `mise` shims and `MISE_LOCKFILE=false` in the environment (on Windows, it also reads the Windows registry `PATH`). Verification passes when the command exits with 0 and stdout satisfies `verify.expect`:

- Plain text: output must contain the expected string.
- Regular expression starting with `^`: output must match the regex.
- Floor starting with `>=`: the version parsed from output must be greater than or equal to the minimum.

## Idempotency, dry-run and removal

- **Idempotency:** re-running `init`, `install`, `bundle install` or `auto` does not duplicate APT repositories, never overwrites `.local` files, reuses an existing APT source for the same URL/suite and skips steps whose `skipIf` or `verify` check already passes.
- **Preview with `--dry-run`:** builds and prints every step, command, environment variable and planned effect without writing files or running mutating commands.
- **Removal with `remove`:** reverses the install according to its method (`mise unuse`/`uninstall`, system package manager, removing Omarchy links in `~/.local/bin`, removing cloned folders) and warns when another installed item depends on the target. On the `windows` edition, `update` and `remove` exit with code 11 and name the upstream provider.

```bash
setupvibe linux install php --dry-run
setupvibe linux check
setupvibe linux remove php --dry-run
```

## Where to go next

- Check `install`, `remove`, `update` and `check` in the [commands index](../commands/README.md).
- Open any page in [Catalog items](../items/README.md) to inspect its exact per-system method table.

Back to [Concepts](README.md) or to the [documentation home](../README.md).
