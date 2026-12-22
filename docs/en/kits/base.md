# Base

<!-- setupvibe:catalog:start -->

**Base**: Productive terminal with zsh, Starship, tmux, Neovim, lazygit, mise and fast search.

- **Editions:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Order | Item | Category | Editions |
| --- | --- | --- | --- |
| 1 | [Build dependencies](../items/system/build-deps.md) | System | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [mise](../items/system/mise.md) | System | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 3 | [ZSH](../items/shell/zsh.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 4 | [Oh My Zsh](../items/shell/oh-my-zsh.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 5 | [zsh-autosuggestions](../items/shell/zsh-autosuggestions.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 6 | [zsh-syntax-highlighting](../items/shell/zsh-syntax-highlighting.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 7 | [Starship](../items/shell/starship.md) | Shell | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 8 | [tmux](../items/shell/tmux.md) | Shell | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 9 | [TPM and tmux plugins](../items/shell/tpm.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 10 | [bat](../items/terminal/bat.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 11 | [eza](../items/terminal/eza.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy` |
| 12 | [zoxide](../items/terminal/zoxide.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 13 | [fzf](../items/terminal/fzf.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 14 | [ripgrep](../items/terminal/ripgrep.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy` |
| 15 | [fd](../items/terminal/fd.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy` |
| 16 | [jq](../items/terminal/jq.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 17 | [neovim](../items/terminal/neovim.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy` |
| 18 | [lazygit](../items/terminal/lazygit.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy` |
| 19 | [UnZip](../items/terminal/unzip.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 20 | [Nerd Fonts](../items/shell/nerd-fonts.md) | Shell | `linux`, `macos`, `omarchy` |
| 21 | [Yazi](../items/terminal/yazi.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 22 | [revdiff](../items/terminal/revdiff.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 23 | [ShellCheck](../items/terminal/shellcheck.md) | Terminal tools | `linux`, `remote`, `macos`, `omarchy`, `server` |

<!-- setupvibe:catalog:end -->

## Who it is for

The `base` kit builds the daily terminal foundation for navigating directories, searching files, editing code, keeping persistent sessions and installing language runtimes predictably. It brings together system build dependencies, the `mise` runtime manager, Zsh with Oh My Zsh and plugins, the Starship prompt, tmux with TPM, modern CLI utilities, Neovim, lazygit, UnZip and Nerd Fonts on editions with a graphical session.

Use this kit on any Linux, macOS, Omarchy, remote host or server machine where you want a consistent shell and baseline tools before adding language stacks or services.

## Before you start

- **Supported editions:** `linux`, `remote`, `macos`, `omarchy` and `server`.
- **SetupVibe prerequisite:** complete `init` for your edition (`setupvibe linux init`, replacing `linux` with your edition). `init` prepares `~/.setupvibe/`, `build-deps` and `mise` on editions that manage tools through `mise`.
- **Permissions and network:** internet access to download binaries, Git repositories and fonts. On Debian, Ubuntu and Arch, native packages (`build-deps`, `zsh`, `tmux`, `unzip`) require `sudo`. On `server`, commands run as `root`.
- **Edition differences:** `nerd-fonts` is included only on `linux`, `macos` and `omarchy` (editions with a graphical session). On `omarchy`, the kit preserves the distribution's default shell and installs utilities without touching `~/.config/mise/config.toml`. On `server`, `eza`, `ripgrep`, `fd`, `neovim`, `lazygit` and `nerd-fonts` are omitted.

## Step by step

The commands below use the `linux` edition as an example. Replace `linux` with `remote`, `macos`, `omarchy` or `server` to match your host.

### 1. Inspect the kit before installing

```bash
setupvibe linux bundle show base
```

You will see the kit summary, how many items are already installed on the machine, what the kit configures and the ordered item list with each item's current status (`init`, installed or pending).

### 2. Preview the plan in dry-run mode

```bash
setupvibe linux bundle install base --dry-run
```

This command makes no changes. It prints warnings if another copy of a tool already exists on `PATH` (for example from Homebrew or `/usr/local/bin`) and lists each numbered step with the exact command that would run.

### 3. Read the plan

Check which steps use `sudo`, which already-installed items will be skipped and whether any `PATH` precedence warnings appear. The 20 possible items cover three layers:

- **System and manager:** [Build dependencies](../items/system/build-deps.md) provides native compilers and headers; [mise](../items/system/mise.md) manages user-space runtimes and CLIs.
- **Shell and sessions:** [ZSH](../items/shell/zsh.md), [Oh My Zsh](../items/shell/oh-my-zsh.md), [zsh-autosuggestions](../items/shell/zsh-autosuggestions.md) and [zsh-syntax-highlighting](../items/shell/zsh-syntax-highlighting.md) configure the shell with suggestions and syntax highlighting; [Starship](../items/shell/starship.md) configures the prompt; [tmux](../items/shell/tmux.md) and [TPM and tmux plugins](../items/shell/tpm.md) manage persistent terminal sessions; [Nerd Fonts](../items/shell/nerd-fonts.md) adds terminal icons on graphical editions.
- **Terminal tools:** [bat](../items/terminal/bat.md) renders files with syntax highlighting; [eza](../items/terminal/eza.md) lists directories; [zoxide](../items/terminal/zoxide.md) jumps quickly between folders; [fzf](../items/terminal/fzf.md) provides fuzzy search; [ripgrep](../items/terminal/ripgrep.md) searches file contents; [fd](../items/terminal/fd.md) finds files; [jq](../items/terminal/jq.md) processes JSON; [neovim](../items/terminal/neovim.md) edits code in the terminal; [lazygit](../items/terminal/lazygit.md) operates Git from a TUI; [UnZip](../items/terminal/unzip.md) extracts `.zip` archives.

### 4. Install the kit (with optional `--exclude`)

```bash
setupvibe linux bundle install base
```

To skip a specific item, such as Neovim or lazygit, pass `--exclude` (comma-separated or repeated):

```bash
setupvibe linux bundle install base --exclude neovim
```

Add `--yes` to skip interactive confirmation. SetupVibe applies managed shell blocks without overwriting `.local` files.

### 5. Open a new shell

```bash
exec zsh
```

On editions or terminals staying on Bash, open a new terminal window so `~/.local/bin` and `mise` shims are loaded into `PATH`.

### Using the TUI and web interface

- **In the TUI:** run `setupvibe`, open **Inventory** (key `1`), which opens in the **Packages** view, select **Base** and press `Enter`. Press `space` to uncheck items you want to skip, then press `i` to review the plan and confirm.
- **In the web interface** (`linux`, `remote`, `omarchy` and `server`): open **Inventory** (`/inventory`) on the **Kits** tab, click **Details** on the **Base** card (`/inventory/kit-base`), toggle off any item you want to omit and click **Install** to review the plan and track live progress.

## Check

Verify installed items and environment health with SetupVibe:

```bash
setupvibe linux check
setupvibe linux doctor
```

Then run a quick smoke test of the core tools in your new shell:

```bash
mise --version
tmux -V
starship --version
rg --version
fzf --version
```

Every command should print its installed version and exit with `0`.

## Remove

There is no single command to uninstall an entire kit at once. Remove items individually so you do not remove tools shared by other kits or daily workflows. Preview removal first:

```bash
setupvibe linux remove lazygit --dry-run
setupvibe linux remove lazygit neovim
```

For items installed by the OS native package manager (`zsh`, `tmux`, `unzip`), SetupVibe requires `--include-native`:

```bash
setupvibe linux remove tmux --include-native --dry-run
```

Items managed by `init` (`build-deps` and `mise`) are not uninstalled by `remove`.

**What remains on the machine:** personal `.local` files (`~/.zshrc.local`, `~/.tmux.conf.local`), shell history, manually cloned repositories and `init` items (`build-deps` and `mise`).

## Common problems

- **Command not found right after installation (`command not found`):** the current shell has not reloaded `PATH` with `~/.local/bin` and `~/.local/share/mise/shims`. Confirm with `echo "$PATH"` and run `exec zsh` or open a new terminal. If `doctor` reports a missing shell block, run `setupvibe linux doctor --fix`.
- **Another copy of a tool takes precedence over SetupVibe's binary:** the `another copy exists at ...` warning during `--dry-run` indicates an earlier binary (for example under `/home/linuxbrew/.linuxbrew/bin` or `/usr/local/bin`). Confirm with `which -a bat` (or the affected command) and adjust `PATH` order in your `.local` file so `mise` shims come first.
- **Icons render as boxes or question marks:** your terminal emulator is not set to a Nerd Font. Confirm available fonts with `fc-list | grep -i nerd` and select a Nerd Font in your terminal preferences. On sessions without icon font support, turn off TUI icons with `setupvibe linux config set tui.icons false`.
- **Error `init has not been completed` when running `bundle install`:** edition `init` has not finished yet. Confirm with `setupvibe linux doctor` and run `setupvibe linux init` before retrying the kit installation.

See also [Kits](../concepts/kits.md) and [mise](../concepts/mise.md). Back to the [kits index](README.md) or the [documentation home](../README.md).
