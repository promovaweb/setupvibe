# mise

[mise](https://mise.jdx.dev/) is a user-space runtime and CLI tool manager. SetupVibe uses it to install most of the catalog (55 items across languages, terminal utilities, AI coding agents, DevOps tools, networking utilities and Promovaweb CLIs) without sudo, without depending on stale distro packages and without mixing runtimes into the operating system.

## Where files live in each edition

| Edition | mise binary | Installs and shims | Global configuration |
| --- | --- | --- | --- |
| `linux`, `remote`, `server`, `macos` | `~/.local/bin/mise` | `~/.local/share/mise/installs` and `~/.local/share/mise/shims` | `~/.config/mise/config.toml` and `~/.config/mise/mise.lock` |
| `omarchy` | Distribution `mise` (`preinstalled`) | Isolated under `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` | Leaves Omarchy's `~/.config/mise/config.toml` untouched |
| `windows` | `%USERPROFILE%\.local\bin\mise.exe` (when used) | `%LOCALAPPDATA%\mise\shims` | The default Windows kit uses `winget` and native installers instead of `mise` |
| `wsl` | Not installed on the host | Managed by `remote` inside the Debian guest | Managed inside the distribution |

On the `omarchy` edition, SetupVibe sets `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` on every `mise` invocation and installs with `mise install --yes <spec>`, leaving the distribution's `~/.config/mise/config.toml` untouched. To expose binaries on `PATH`, it creates symlinks in `~/.local/bin`:

- `pnpm` and items in the `promovaweb` category are always linked into `~/.local/bin`.
- `php`, `composer` and `laravel` are linked into `~/.local/bin` while `omarchy.exposePhp` is enabled (`true` by default). To keep another PHP on `PATH`, run `setupvibe omarchy config set omarchy.exposePhp false` and re-run `setupvibe omarchy install php`.

## Pinned versions and checksums

1. **The `mise` binary itself:** during `init`, SetupVibe downloads the exact release declared in the inventory (`mise-v<version>-<os>-<arch>`) and verifies its SHA-256 digest against `shared/install/mise-sha256.json` or the release `SHASUMS256.txt` before writing `~/.local/bin/mise`.
2. **Items installed through `mise`:** each item declares `tool` (such as `node`, `php`, `github:laravel/cli-releases`, `npm:@promovaweb/specsfy`, `pipx:ansible-core`) and `version`. SetupVibe builds the exact spec (`<tool>@<version>`, including bracketed backend options when declared in `miseOptions`) and runs `mise use --global --yes <spec>` (or `mise install --yes <spec>` on Omarchy).
3. **Build variables:** when an item declares `env` in the inventory (such as `PHP_EXTRA_CONFIGURE_OPTIONS` for PHP extensions), SetupVibe passes those variables only to that step.

## `mise.lock`

During `install`, `update` and `verify`, SetupVibe sets `MISE_LOCKFILE=false`. An older `mise.lock` that lists multiple platforms makes `mise` resolve every tool for all of them, and source-built tools like PHP have no Windows build.

At the end of `auto`, the `mise-lock` step writes `~/.config/mise/mise.lock` scoped only to the current machine platform (such as `linux-x64` or `macos-arm64`), recording the exact hashes of what was installed.

## Daily commands

```bash
mise ls                      # list installed tools and versions
mise ls --current            # show active versions in the current folder
mise use node@24             # pin a version for the current project only (mise.toml)
mise exec -- php -v          # run a command inside the mise environment
mise doctor                  # diagnose PATH, shims and mise settings
```

To switch the global version of a language installed by SetupVibe without editing the inventory by hand, you can also use `setupvibe <edition> languages list`, `languages versions <language>` and `languages set <language> <version>`.

## When SetupVibe needs `mise` and when it does not

- **Needs `mise`:** on `linux`, `remote`, `macos` and `server` to install, update or verify any item using the `mise` or `gem` method (gems run via `mise exec -- gem`). `init` installs `mise` automatically before those steps. On `omarchy`, `mise` ships with the distribution.
- **Does not need `mise`:** for items using `native` (APT, pacman, Homebrew), `brew`, `winget`, `installer`, `archive`, `git`, `compose`, `config` or `preinstalled`, as well as the `wsl` edition and the native `windows` kit.

## Items installed through mise

The table below lists every item that uses the `mise` method in at least one edition, grouped by category.

| Category | Items |
| --- | --- |
| Languages | [Bun](../items/languages/bun.md), [.NET SDK](../items/languages/dotnet.md), [Go](../items/languages/go.md), [Laravel CLI](../items/languages/laravel-installer.md), [Node.js](../items/languages/node.md), [PHP](../items/languages/php.md), [pnpm](../items/languages/pnpm.md), [Python](../items/languages/python.md), [Ruby](../items/languages/ruby.md), [Rust](../items/languages/rust.md), [uv](../items/languages/uv.md) |
| Shell | [Starship](../items/shell/starship.md) |
| Terminal | [bat](../items/terminal/bat.md), [cronboard](../items/terminal/cronboard.md), [duf](../items/terminal/duf.md), [eza](../items/terminal/eza.md), [fastfetch](../items/terminal/fastfetch.md), [fd](../items/terminal/fd.md), [fzf](../items/terminal/fzf.md), [glow](../items/terminal/glow.md), [ImageMagick](../items/terminal/imagemagick.md), [jq](../items/terminal/jq.md), [lazygit](../items/terminal/lazygit.md), [neovim](../items/terminal/neovim.md), [qrcode](../items/terminal/qrcode.md), [ripgrep](../items/terminal/ripgrep.md), [tlrc](../items/terminal/tlrc.md), [zoxide](../items/terminal/zoxide.md) |
| AI | [Agentlytics](../items/ai/agentlytics.md), [Codex](../items/ai/codex.md), [GitHub Copilot CLI](../items/ai/copilot.md), [Herdr](../items/ai/herdr.md), [Kimi Code](../items/ai/kimi.md), [OpenCode](../items/ai/opencode.md), [Skills CLI](../items/ai/skills.md), [Spec Kit](../items/ai/spec-kit.md) |
| DevOps | [Ansible](../items/devops/ansible.md), [ctop](../items/devops/ctop.md), [GitHub CLI](../items/devops/gh.md), [lazydocker](../items/devops/lazydocker.md), [PM2](../items/devops/pm2.md) |
| Network | [bandwhich](../items/network/bandwhich.md), [gping](../items/network/gping.md), [rustscan](../items/network/rustscan.md), [trippy](../items/network/trippy.md) |
| Promovaweb | [astrofy](../items/promovaweb/astrofy.md), [clickupfy](../items/promovaweb/clickupfy.md), [designfy](../items/promovaweb/designfy.md), [discordfy](../items/promovaweb/discordfy.md), [ebookfy](../items/promovaweb/ebookfy.md), [inboundfy](../items/promovaweb/inboundfy.md), [mvpfy](../items/promovaweb/mvpfy.md), [pagespeedfy](../items/promovaweb/pagespeedfy.md), [specsfy](../items/promovaweb/specsfy.md), [stacksfy](../items/promovaweb/stacksfy.md) |

See also the [mise](../items/system/mise.md) item page and [Install methods](install-methods.md).

Back to [Concepts](README.md) or to the [documentation home](../README.md).
