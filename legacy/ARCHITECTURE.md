# SetupVibe 1 architecture

Script structure, steps, folders and files of SetupVibe 1. On the `v2` branch these sources live in `legacy/`; the paths below refer to `main`.

## Script Structure

Both `desktop.sh` and `server.sh` follow a numbered-step pattern (functions prefixed with `step_NN_`). Each step installs a logical group of tools. The scripts:

1. Detect OS, distro, and CPU architecture (`x86_64` vs `arm64/aarch64`)
2. Detect how the script was invoked (as root, via `sudo`, or as normal user) to correctly identify `$REAL_USER` and `$REAL_HOME`
3. Use `sudo` only where elevated privileges are required; everything else installs into `$HOME/.local/bin`
4. Clean up legacy APT repository entries before adding new ones (avoids GPG signature errors)

## Windows Script Structure

`desktop.ps1` contains native Windows utility, Python, Node.js, selected AI CLI, and WSL base logic. It supports local and remote execution, requests standard UAC elevation without changing the UAC policy, requires x64 Windows 11 22H2 build 22621 or later, rejects Windows Server, 32-bit Windows, Windows on ARM, and elevation with credentials for a different administrator account, detects installed components for idempotent reruns, and logs to `C:\ProgramData\SetupVibe\Logs`. Before installation or removal, it lists competing installer processes and asks before stopping them; when accepted, it tries `Stop-Process` normally, forces processes that remain, and always runs `sfc.exe /scannow` afterward. When declined, it waits for ENTER and exits. It also rejects pending CBS or Windows Update restarts, starts required services, checks WSUS policy, validates the component store, and writes dedicated logs. OpenSSH must bypass Windows Features on Demand and the GitHub releases API: resolve the latest release through the official `PowerShell/Win32-OpenSSH` `releases/latest` page, inspect its expanded assets, download only `OpenSSH-Win64-*.msi`, validate its Authenticode signature, install `ADDLOCAL=Client,Server`, force-repair all installed OpenSSH files, prepend its directory to the machine `PATH`, verify `ssh.exe -V`, set `sshd` to automatic startup, start it, and enable the inbound TCP/22 firewall rule while preserving its prior state for removal. Windows helper scripts listed in the installer are copied to `%USERPROFILE%\.setupvibe\bin`, registered in the user `PATH`, and tracked for safe removal. The `ssh_copy_id` helper uses a PowerShell core with a minimal CMD launcher and requires the signed OpenSSH MSI installed by SetupVibe instead of using Windows Features on Demand. Python 3.14 is downloaded directly from `python.org` and installed for all users; Node.js 24 LTS is resolved directly from the official `latest-v24.x` channel on `nodejs.org`, using `curl.exe` with HTTPS-only redirects and retries instead of the release-index API. Neither runtime may use WinGet or Chocolatey. Both installers require valid Authenticode signatures, the Node.js MSI must match the official `SHASUMS256.txt`, their executable directories are prepended to the machine `PATH`, and `python`, `pip`, `node`, `npm`, and `npx` are verified for Claude and Codex. Claude Code must use Anthropic's official native Windows installer, Codex CLI must use OpenAI's official standalone Windows installer, and Antigravity CLI must use Google's official native installer with `--skip-aliases` and `--skip-path`; all three commands are validated after installation. Persistent `PATH` changes must be normalized, deduplicated, broadcast to Windows, and validated against the intended executable. The Windows shell must remain original: do not install Starship or ZSH, do not write PowerShell profile initialization, do not persist execution-policy changes, preserve user PowerShell profile bytes around third-party installers, remove only recognized SetupVibe profile blocks left by earlier Beta versions without re-encoding unrelated content, preserve the user's Starship configuration, and keep zoxide as an uninitialized CLI utility only. Windows Terminal is installed through `Microsoft.WindowsTerminal`, `wt.exe` availability is validated, and its default profile is never changed. It installs WSL without a Linux distribution, makes WSL 2 the default, and configures mirrored VPN/LAN networking, Hyper-V firewall inbound access, DNS tunneling, Windows proxy integration, automatic memory reclaim, and sparse VHDs. Existing `.wslconfig`, optional-feature, and firewall states are backed up before changes; legacy numeric optional-feature state files must also restore safely. The `-Uninstall` mode removes all managed utilities and configurations, restores the previous WSL and OpenSSH firewall states, cleans language ecosystems left by earlier Windows Beta versions, and removes only stale legacy toolchain `PATH` entries whose directories no longer exist while preserving Linux distribution data, active user-managed paths, AI CLI user configuration and credentials, WinGet, Chocolatey, and logs. Python and Node.js are the only installed programming runtimes; it must not install frameworks, runtime managers, other programming languages, other AI CLIs, or a Linux distribution. Installed WSL distributions are configured separately by `desktop.sh`.

Windows-specific scripts download SetupVibe files from the release tag of the running version (`https://raw.githubusercontent.com/promovaweb/setupvibe/v<version>/...`), never from a branch, so the elevated session and the Windows utilities always match the installer the user started. The public alias `windows.setupvibe.dev` serves `desktop.ps1` from `main`; release a version by pushing `main` and its tag together (`git push --atomic origin main v<version>`), so the tag exists when the new script is served. The legacy `windows` branch is no longer a download source.

## `desktop.sh` Steps (14)

1. Base system & build tools
2. Homebrew
3. PHP 8.5 (Composer, Laravel)
4. Ruby 3.4.12 (rbenv, Rails)
5. Go 1.26.11, Rust, Python (uv, user-global `qrcode` via pip; Python 3.14 on macOS)
6. JavaScript (Node, Bun, PNPM)
7. DevOps (Docker, Ansible, GitHub CLI)
8. Modern Unix tools via Homebrew
9. Network, monitoring & Tailscale
10. SSH server (Linux only)
11. ZSH, Oh-My-Zsh, Starship
12. Tmux & TPM plugins
13. AI CLI tools
14. Finalization & cleanup

## `server.sh` Steps (9)

Subset of desktop steps — no Homebrew, no language ecosystems (PHP, Ruby, Python, Go, Rust) or desktop-specific tools. Node.js is installed via NodeSource APT repo. Focus on base tools, Docker, Ansible, shell, tmux, monitoring, and AI CLIs.

## `omarchy.sh`

Omarchy 4 is an existing Arch-based desktop environment and owns its shell,
prompt, aliases, Tmux, Docker, mise, runtimes, fonts, modern Unix tools,
Neovim, Herdr and the main AI CLI set. `omarchy.sh` must only add missing
SetupVibe components through `omarchy pkg add`, user files under
`~/.config/setupvibe` and `~/.setupvibe`, and additive shell integration. It
must not use APT or Homebrew, install ZSH or Oh My Zsh, replace Omarchy's
`.bashrc`, `starship.toml` or Tmux configuration, or execute package-removal
commands.

## `docs/` Directory

| Path                        | Content                                                           |
| --------------------------- | ----------------------------------------------------------------- |
| `docs/README.md`            | Overview and comparison table of all editions                     |
| `docs/desktop/en/README.md` | Full desktop edition documentation (14 steps)                     |
| `docs/server/en/README.md`  | Server edition documentation (9 steps)                            |
| `docs/windows/en/README.md` | Windows edition (Beta) documentation                              |
| `docs/omarchy/README.md`    | Omarchy 4 additive edition documentation                          |
| `docs/en/EXECUTABLES.md`    | Executable helper script documentation (shared by Unix editions) |
| `docs/desktop/en/tmux.md`   | Tmux plugin and keybinding reference (shared by Unix editions)   |
| `docs/desktop/en/pm2.md`    | PM2 command and configuration reference (shared by Unix editions)|

## `brand/` Directory

`brand/` is the normative source for the SetupVibe visual and verbal
identity. It contains light and dark logo variants, PNG fallback, design
tokens, local webfonts, brand description, voice guide, usage rules, and the
publication checklist.

| Path | Content |
| --- | --- |
| `brand/README.md` | Brand overview and governance |
| `brand/description.md` | Positioning, promise, tagline, and institutional descriptions |
| `brand/logo/icon.svg` | Canonical vector symbol |
| `brand/logo/icon.png` | Raster fallback |
| `brand/logo/logo-light.svg` | Horizontal signature for light surfaces |
| `brand/logo/logo-dark.svg` | Horizontal signature for dark surfaces |
| `brand/logo/logotype.svg` | Compatibility alias for the light signature |
| `brand/logo/LOGO.md` | Construction and usage contract |
| `brand/colors/palette.json` | Editable color source |
| `brand/global.css` | Webfonts and semantic CSS tokens |
| `brand/tailwind-theme.js` | Tailwind CSS theme extension |
| `brand/typography/README.md` | Web typography guide |
| `brand/voice/voice.md` | Operational voice and terminology |
| `brand/checklist.md` | Brand Gate for publication |

Update the relevant normative file whenever a public asset, tagline,
description, or voice rule changes. Do not create divergent logo copies inside
this repository.

## `conf/` Directory

Configuration files deployed by the scripts to the user's home directory:

| File | Deployed to | Purpose |
| --- | --- | --- |
| `tmux-desktop.conf` | `~/.tmux.conf` (desktop) | Tmux with TPM; 20+ plugins, onedark theme, mouse support, session persistence |
| `tmux-server.conf` | `~/.tmux.conf` (server) | Lean tmux config for server environments |
| `zshrc-macos.zsh` | `~/.zshrc` (macOS) | Homebrew, Cargo, Composer, Go, Bun, rbenv paths |
| `zshrc-linux.zsh` | `~/.zshrc` (Linux desktop) | Linuxbrew paths, NPM, system aliases |
| `zshrc-server.zsh` | `~/.zshrc` (server) | Server-specific shell config |
| `ecosystem.config.js` | Used with PM2 | PM2 config for two app processes |

## `bin/` Directory

Executable helper scripts deployed by the installers to `~/.setupvibe/bin`:

| File | Deployed to | Purpose |
| --- | --- | --- |
| `ssh_copy_id` | `~/.setupvibe/bin/ssh_copy_id` | Copies the local public SSH key to a remote server using `--host`, `--user`, and optional `--pass` or hidden password prompt |
