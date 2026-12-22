# AGENTS.md

This file provides instructions and context for AI coding agents (Claude Code, Codex, Antigravity and OpenCode) when working with the **SetupVibe** repository. `CLAUDE.md` is a relative symlink to this file, so both always carry the same rules.

## Branch v2

Start with [V2.md](V2.md) for the seven editions, the unified binary and
`bun run validate`. Every change to a command, option, MCP tool, TUI screen, setting,
exit code or environment variable updates the manuals in the same work, following the
`setupvibe-docs` skill, and ends with `bun run docs:coverage` at 100%. The following shell-script instructions describe the
[v1 sources](legacy/README.md).

Every evolution of SetupVibe 2 starts from a Specsfy spec (owner rule of
2026-12-06). Read `.specsfy/Spec.md` and the specs in `specs/<state>/`
before changing a command, a screen, an MCP tool, an API route, a web module,
a setting, the inventory behavior or an installer. When no open spec covers
the request, capture it in `specs/inbox/` and write the spec with the
`specsfy-*` skills before editing code; work the tasks of the spec and close
it with its gates. Everything built before that date has a retroactive spec
in `specs/completed/`. Specsfy v2 is in beta: until it is published, use the
binary and the notes in the Specs section of [V2.md](V2.md).

TUI and web parity (owner rule of 2026-12-06): everything the TUI of an
edition shows or does exists in the web interface of that edition, and the
other way around. A spec that adds or changes a TUI screen, action or datum
carries the web module in the same spec, and a web change carries the TUI.
Both read the same modules and run the same registered commands (plan,
confirmation, progress, result); the web never runs a parallel shell path.

MCP parity (owner rule of 2026-12-22, "tudo tem que ter paridade com o
mcp"): every datum and action of the TUI and the web also exists as an MCP
tool, over stdio and over HTTP, calling the same registered command. A spec
that adds a screen, an action or an API route carries the MCP tool in the
same spec. Live streams (logs, progress) appear in the MCP as the last lines
or events with a time filter.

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

The script structure, the steps of each script and the `docs/`, `brand/`, `conf/` and `bin/` folders of SetupVibe 1 are described in [legacy/ARCHITECTURE.md](legacy/ARCHITECTURE.md).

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

<!-- specsfy:framework:start -->
@.specsfy/Spec.md
<!-- specsfy:framework:end -->
