# AGENTS.md

This file provides instructions and context for AI coding agents (Claude Code, Codex, Antigravity and OpenCode) when working with the **SetupVibe** repository. `CLAUDE.md` is a relative symlink to this file, so both always carry the same rules.

## Branch v2

Start with [V2.md](V2.md) for the seven editions, the unified binary and
`bun run validate`. Every change to a command, option, MCP tool, TUI screen, setting,
exit code or environment variable updates the manuals in the same work, following the
`setupvibe-docs` skill, and ends with `bun run docs:coverage` at 100%. The following shell-script instructions describe the
[v1 sources](legacy/README.md).

Every evolution of SetupVibe 2 starts from a spec. Read [CLISPEC.md](CLISPEC.md)
and the open files in `specs/` before changing a command, a screen, an MCP
tool, a setting, the inventory behavior or an installer. When no open spec
covers the request, write one with the `termfy-spec` skill before editing
code; use `termfy-clispec` when the purpose, the audiences or the limits of
the binary change. Mark each task and test as you finish it and close the spec
in the same commit that delivers the last item. The rules and the path map are
in the Specs section of [V2.md](V2.md).

### Subagents: Opus, Codex and Antigravity through Herdrfy

By Luiz's instruction on 2026-12-05, SetupVibe is always developed with
subagents orchestrated with the `herdrfy` skill. On 2026-12-06 he widened
the choice: the orchestrator may call Claude Opus 5.5, Codex and Antigravity
(`agy`) subagents, and all of them are asynchronous. Load `herdrfy` before
opening, following or closing a subagent, run its locator and open one new
tab per subagent in the current space, never a split pane. Start each one
with the full command:

| Subagent | Command |
| --- | --- |
| Claude Opus 5.5 | `claude --permission-mode=auto --dangerously-skip-permissions --model claude-opus-5-5 --effort medium "<request>"` |
| Codex | `codex --yolo --no-daemon -m gpt-6-astra -c model_reasoning_effort=medium "<request>"` |
| Antigravity | `agy --dangerously-skip-permissions --model gemini-4-neon-high -i "<request>"` |

Asynchronous means each subagent works in the background in its own tab,
the orchestrator goes on with its own work and with other batches, and the
end of a batch arrives by `hc send`. The orchestrator does not sit waiting
for one subagent before opening the next batch whose files are disjoint.

The agent that receives the request is the orchestrator: it writes the spec,
splits the work into batches with disjoint files, gives each batch a brief
file (sources to read, the closed list of files, checks to run and the final
notice with `hc send`), reviews every diff, runs `bun run validate` and
keeps Git, releases and ClickUp for itself. Subagents do not commit, push,
tag or change ClickUp.

## SetupVibe 1 (legacy)

**SetupVibe** is a cross-platform automated development environment setup script (v0.41.20). It installs and configures a complete developer toolkit in one command, supporting Windows 11 22H2+, macOS 12+, Linux (Ubuntu 24.04+, Debian 12+, Zorin OS 18+) and Omarchy 4 on Arch Linux x86_64.

There are four editions:

- `desktop.sh` — macOS, Linux desktops, and WSL; full stack including language ecosystems, GUI tools, and AI CLIs
- `desktop.ps1` — native x64 Windows 11 22H2+ (Beta); Windows utilities, Python 3.14, Node.js 24 LTS, Claude Code, Codex CLI, Antigravity CLI, and the WSL 2 base without a Linux distribution, frameworks, or runtime managers
- `server.sh` — Linux-only; lean install focused on DevOps tools, Docker, shell, and monitoring
- `omarchy.sh` — Omarchy 4 on Arch Linux x86_64; additive SetupVibe layer that preserves Omarchy defaults and configuration

## How to Run

There are no build tools, package managers, or test suites. Scripts are executed directly:

```bash
# Run locally
bash desktop.sh
bash server.sh
bash omarchy.sh

# Or via curl (canonical usage)
curl --proto '=https' --tlsv1.2 -fsSL https://desktop.setupvibe.dev | bash
```

```powershell
# Run from the canonical Windows setup URL; it requests standard UAC elevation without changing the UAC policy
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; irm https://windows.setupvibe.dev | iex

# Or run a local copy
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\desktop.ps1

# Remove every utility and configuration managed by the Windows Edition
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\desktop.ps1 -Uninstall
```

To test changes to a script, run it directly on a target machine or VM.

### Required Debian Context

Before changing, investigating, or testing `desktop.sh`, `server.sh`, Linux
configuration files, or Linux documentation, read [`DEBIAN.md`](DEBIAN.md)
completely. It is the required supplemental context for Linux implementation,
privilege handling, container integration tests, and known Debian constraints.
Update it whenever a real Linux test reveals a new requirement or limitation.

## Architecture

### Script Structure

Both `desktop.sh` and `server.sh` follow a numbered-step pattern (functions prefixed with `step_NN_`). Each step installs a logical group of tools. The scripts:

1. Detect OS, distro, and CPU architecture (`x86_64` vs `arm64/aarch64`)
2. Detect how the script was invoked (as root, via `sudo`, or as normal user) to correctly identify `$REAL_USER` and `$REAL_HOME`
3. Use `sudo` only where elevated privileges are required; everything else installs into `$HOME/.local/bin`
4. Clean up legacy APT repository entries before adding new ones (avoids GPG signature errors)

### Windows Script Structure

`desktop.ps1` contains native Windows utility, Python, Node.js, selected AI CLI, and WSL base logic. It supports local and remote execution, requests standard UAC elevation without changing the UAC policy, requires x64 Windows 11 22H2 build 22621 or later, rejects Windows Server, 32-bit Windows, Windows on ARM, and elevation with credentials for a different administrator account, detects installed components for idempotent reruns, and logs to `C:\ProgramData\SetupVibe\Logs`. Before installation or removal, it lists competing installer processes and asks before stopping them; when accepted, it tries `Stop-Process` normally, forces processes that remain, and always runs `sfc.exe /scannow` afterward. When declined, it waits for ENTER and exits. It also rejects pending CBS or Windows Update restarts, starts required services, checks WSUS policy, validates the component store, and writes dedicated logs. OpenSSH must bypass Windows Features on Demand and the GitHub releases API: resolve the latest release through the official `PowerShell/Win32-OpenSSH` `releases/latest` page, inspect its expanded assets, download only `OpenSSH-Win64-*.msi`, validate its Authenticode signature, install `ADDLOCAL=Client,Server`, force-repair all installed OpenSSH files, prepend its directory to the machine `PATH`, verify `ssh.exe -V`, set `sshd` to automatic startup, start it, and enable the inbound TCP/22 firewall rule while preserving its prior state for removal. Windows helper scripts listed in the installer are copied to `%USERPROFILE%\.setupvibe\bin`, registered in the user `PATH`, and tracked for safe removal. The `ssh_copy_id` helper uses a PowerShell core with a minimal CMD launcher and requires the signed OpenSSH MSI installed by SetupVibe instead of using Windows Features on Demand. Python 3.14 is downloaded directly from `python.org` and installed for all users; Node.js 24 LTS is resolved directly from the official `latest-v24.x` channel on `nodejs.org`, using `curl.exe` with HTTPS-only redirects and retries instead of the release-index API. Neither runtime may use WinGet or Chocolatey. Both installers require valid Authenticode signatures, the Node.js MSI must match the official `SHASUMS256.txt`, their executable directories are prepended to the machine `PATH`, and `python`, `pip`, `node`, `npm`, and `npx` are verified for Claude and Codex. Claude Code must use Anthropic's official native Windows installer, Codex CLI must use OpenAI's official standalone Windows installer, and Antigravity CLI must use Google's official native installer with `--skip-aliases` and `--skip-path`; all three commands are validated after installation. Persistent `PATH` changes must be normalized, deduplicated, broadcast to Windows, and validated against the intended executable. The Windows shell must remain original: do not install Starship or ZSH, do not write PowerShell profile initialization, do not persist execution-policy changes, preserve user PowerShell profile bytes around third-party installers, remove only recognized SetupVibe profile blocks left by earlier Beta versions without re-encoding unrelated content, preserve the user's Starship configuration, and keep zoxide as an uninitialized CLI utility only. Windows Terminal is installed through `Microsoft.WindowsTerminal`, `wt.exe` availability is validated, and its default profile is never changed. It installs WSL without a Linux distribution, makes WSL 2 the default, and configures mirrored VPN/LAN networking, Hyper-V firewall inbound access, DNS tunneling, Windows proxy integration, automatic memory reclaim, and sparse VHDs. Existing `.wslconfig`, optional-feature, and firewall states are backed up before changes; legacy numeric optional-feature state files must also restore safely. The `-Uninstall` mode removes all managed utilities and configurations, restores the previous WSL and OpenSSH firewall states, cleans language ecosystems left by earlier Windows Beta versions, and removes only stale legacy toolchain `PATH` entries whose directories no longer exist while preserving Linux distribution data, active user-managed paths, AI CLI user configuration and credentials, WinGet, Chocolatey, and logs. Python and Node.js are the only installed programming runtimes; it must not install frameworks, runtime managers, other programming languages, other AI CLIs, or a Linux distribution. Installed WSL distributions are configured separately by `desktop.sh`.

Windows-specific scripts download SetupVibe files from the release tag of the running version (`https://raw.githubusercontent.com/promovaweb/setupvibe/v<version>/...`), never from a branch, so the elevated session and the Windows utilities always match the installer the user started. The public alias `windows.setupvibe.dev` serves `desktop.ps1` from `main`; release a version by pushing `main` and its tag together (`git push --atomic origin main v<version>`), so the tag exists when the new script is served. The legacy `windows` branch is no longer a download source.

### `desktop.sh` Steps (14)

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

### `server.sh` Steps (9)

Subset of desktop steps — no Homebrew, no language ecosystems (PHP, Ruby, Python, Go, Rust) or desktop-specific tools. Node.js is installed via NodeSource APT repo. Focus on base tools, Docker, Ansible, shell, tmux, monitoring, and AI CLIs.

### `omarchy.sh`

Omarchy 4 is an existing Arch-based desktop environment and owns its shell,
prompt, aliases, Tmux, Docker, mise, runtimes, fonts, modern Unix tools,
Neovim, Herdr and the main AI CLI set. `omarchy.sh` must only add missing
SetupVibe components through `omarchy pkg add`, user files under
`~/.config/setupvibe` and `~/.setupvibe`, and additive shell integration. It
must not use APT or Homebrew, install ZSH or Oh My Zsh, replace Omarchy's
`.bashrc`, `starship.toml` or Tmux configuration, or execute package-removal
commands.

### `docs/` Directory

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

### `brand/` Directory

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

### `conf/` Directory

Configuration files deployed by the scripts to the user's home directory:

| File | Deployed to | Purpose |
| --- | --- | --- |
| `tmux-desktop.conf` | `~/.tmux.conf` (desktop) | Tmux with TPM; 20+ plugins, onedark theme, mouse support, session persistence |
| `tmux-server.conf` | `~/.tmux.conf` (server) | Lean tmux config for server environments |
| `zshrc-macos.zsh` | `~/.zshrc` (macOS) | Homebrew, Cargo, Composer, Go, Bun, rbenv paths |
| `zshrc-linux.zsh` | `~/.zshrc` (Linux desktop) | Linuxbrew paths, NPM, system aliases |
| `zshrc-server.zsh` | `~/.zshrc` (server) | Server-specific shell config |
| `ecosystem.config.js` | Used with PM2 | PM2 config for two app processes |

### `bin/` Directory

Executable helper scripts deployed by the installers to `~/.setupvibe/bin`:

| File | Deployed to | Purpose |
| --- | --- | --- |
| `ssh_copy_id` | `~/.setupvibe/bin/ssh_copy_id` | Copies the local public SSH key to a remote server using `--host`, `--user`, and optional `--pass` or hidden password prompt |

## Key Scripting Patterns

**User detection** — scripts handle being run as root, `sudo bash`, or plain user:

```bash
REAL_USER="${SUDO_USER:-$(whoami)}"
REAL_HOME=$(getent passwd "$REAL_USER" | cut -d: -f6)
```

**APT keyring management** — keyrings go in `/etc/apt/keyrings/`; legacy entries in `/etc/apt/sources.list.d/` are removed before re-adding to avoid signature errors.

**Release-pinned downloads** — `desktop.sh`, `server.sh` and `omarchy.sh` download their `conf/` and `bin/` files from the release tag of the running version (`v${VERSION}`), not from `main`. The tag must exist before the version is served, so publish `main` and the tag in one `git push --atomic`. APT repository keys are checked against the primary fingerprints declared at the top of `desktop.sh` and `server.sh`.

**APT lock waiting** — server script polls for APT lock release before running apt commands (needed for cloud VMs with unattended-upgrades running at boot).

**Architecture detection**:

```bash
ARCH_RAW=$(dpkg --print-architecture)  # amd64 or arm64
```

## Development Conventions

- **Helper Functions**: Use `user_do` to run commands as the real user and `sys_do` for commands requiring elevated privileges.
- **Keyring Management**: APT keys go in `/etc/apt/keyrings/`. Always remove legacy sources before adding new ones to prevent signature conflicts.
- **Lock Management**: In `server.sh`, check for APT locks before package operations to avoid failures on boot.

## Versioning

The version number is defined at the top of `desktop.sh`, `desktop.ps1`, `server.sh`, and `omarchy.sh`. **Whenever a version is changed, it must be updated in ALL related files to maintain consistency**, including:

- `desktop.sh` (version variable)
- `desktop.ps1` (version variable)
- `server.sh` (version variable)
- `omarchy.sh` (version variable)
- `CHANGELOG.md` (new entry)
- `README.md` (root project overview)
- `AGENTS.md` (project overview; `CLAUDE.md` follows through the symlink)
- All `README.md` files in the `docs/` directory and its subfolders.
- Any other documentation referring to the current version.

## Markdown Standards

All `.md` files in this project must conform to the rules defined in [`MARKDOWN.md`](MARKDOWN.md). That file is the single source of truth for formatting rules, markdownlint rule IDs, configuration, and examples.

The linting configuration is in [`.markdownlint.json`](.markdownlint.json) at the project root.

Use the `markdown-format` skill to verify and apply these rules across all Markdown files.

## AI Context and Skill Synchronization

**`AGENTS.md` is the single AI context file for this project.** `CLAUDE.md` is a relative symlink to it. Keep `AGENTS.md` below 24,000 bytes, because Antigravity (`agy`) truncates each rules file at that size.

### Context Rule

Edit only `AGENTS.md`. Never replace the `CLAUDE.md` symlink with a regular file. Claude Code, Codex and Antigravity all read the same rules.

### Skill Rule

Skills have one source and one text for every agent:

- `.agents/skills/<name>/` — canonical source, read by Codex and Antigravity.
- `.claude/skills/<name>` — relative symlink to `../../.agents/skills/<name>` for Claude Code.
- `.codex/skills/<name>` — relative symlink kept for paths cited in older docs and scripts.

Write skill text that works in every agent: no tool exclusive to one agent (`apply_patch`, `exec_command`, `AskUserQuestion`, `TodoWrite`) without the alternative for the others, and call another skill as "use the `<name>` skill" instead of `/name` or `@name`. After adding, renaming or removing a skill, create or update both symlinks and confirm that `find . -xtype l` prints nothing.

### MCP and Hooks

`.mcp.json` is the source of the project MCP servers. Mirror every change in `.codex/config.toml`, `opencode.json` and the Antigravity plugin `.agents/plugins/setupvibe/mcp_config.json` (manifest in `plugin.json`, absolute command path because `agy` does not load the interactive shell `PATH`). Project hooks, when added, carry the same behavior in `.claude/settings.json`, `.codex/hooks.json` and `.agents/hooks.json`.

### Scope

The single context covers the project overview and version references, architecture and step counts, scripting conventions, the versioning file list, Markdown standards, the skill inventory and every global rule. Agent-specific notes, when unavoidable, go inside `AGENTS.md` under a heading that names the agent. Do not add other agent context files or skill folders beyond the three listed above.

---

## SetupVibe 2 (`v2` branch)

On the `v2` branch, read [V2.md](V2.md) before changing anything in
`shared/`, `linux/`, `server/`, `omarchy/`, `remote/`, `platforms/` or `scripts/`.
SetupVibe 2 uses Termfy and compiles to one Bun executable, `setupvibe`, with
seven editions, one per kind of machine: `remote`, `macos`, `windows`, `wsl`,
`omarchy`, `linux` and `server`. `desktop` is not a v2 edition (spec 0026).
Use Bun 1.4.5 or later and the OpenTUI version in `bun.lock` (0.9.9). Run `bun run validate` to check, test and
build it. Commands use `setupvibe <edition> <command>`, and the user saves
a default with `setupvibe edition set`. Every SetupVibe file URL in the v2
code points at the `v2` branch through `shared/repo.ts`. On this branch,
SetupVibe 1 and its `conf/`, `bin/`, `utils/` and `docs/` live in `legacy/`.
The SetupVibe 1 paths above refer to `main`.

## Status das tarefas no ClickUp

Ao criar cada tarefa ou subtarefa, informe início e vencimento. Registre o
tempo efetivamente trabalhado no controle de horas da própria tarefa, por
cronômetro ou lançamento retroativo com data e duração reais. Na entrega,
confira as duas datas, o identificador da entrada e os intervalos de trabalho.
Horas pendentes de confirmação ficam vinculadas ao executor até o lançamento.

Todo trabalho no SetupVibe v2 deve ser registrado pelo ClickUpfy na lista
`SetupVibe v2` (ID `1400510000002240`) do espaço Promovaweb. Antes de começar,
use o MCP `setupvibe` no Claude Code, Codex, Antigravity ou OpenCode para localizar a
tarefa correspondente ou criar uma para o pedido. Registre o plano,
os avanços, os resultados, as validações e as pendências na tarefa. A regra
também cobre consultas técnicas, comparações entre versões e mudanças de
contexto. Confira o registro no ClickUp e informe o link na entrega.

Após cada commit bem-sucedido, marque como `pronto` a tarefa ou subtarefa vinculada à entrega. Após o push bem-sucedido desse commit, marque-a como `publicado`. Registre repositório, SHA e destino do push na tarefa e confirme o status pelo ClickUpfy.

| Status | Quando usar |
| --- | --- |
| `nao iniciado` | Demanda registrada que ainda não foi priorizada. |
| `triagem` | Esclareça o pedido, confira duplicidades e identifique o responsável. |
| `proxima etapa` | Trabalho priorizado que já tem próxima ação e condição de aceite. |
| `em andamento` | Há alguém executando a tarefa, com plano e cronômetro. |
| `refazer` | A revisão pediu ajustes. Registre o que corrigir e retome em `em andamento` ao começar. |
| `revisar` | A entrega está disponível e validada para revisão. Registre como conferi-la. |
| `pronto` | O commit da entrega foi criado. Registre o repositório e o SHA. |
| `publicado` | O push do commit foi confirmado. Registre remoto, branch e versão ou release quando aplicável. |
| `concluido` | Encerramento por orientação do usuário após conferir a entrega em produção ou o aceite da entrega interna. |
