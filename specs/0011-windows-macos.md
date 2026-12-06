# 0011 Windows nativo e macOS

Status: done

## Goal

O SetupVibe 1 tratava o Windows num script à parte. Na v2 o mesmo binário roda no Windows 11 e no macOS, com os instaladores e as conferências de cada sistema.

## Behavior

No Windows, o mise vem do `.exe` da release em `~/.local/bin`, as conferências rodam pelo `cmd` e leem o `PATH` do usuário e da máquina no registro, e a base do WSL 2 é instalada. Os instaladores oficiais (Claude Code, Codex, Antigravity) rodam de um `.ps1` baixado, com `-File`. Item de WinGet de um pacote só é pulado quando a própria conferência passa. Reinício pendente é lido do registro, e `--reboot` retoma por uma tarefa de logon que se apaga.

`doctor` e `init` rodam o `DISM /CheckHealth` e dizem se o repositório de componentes está íntegro, reparável ou quebrado; `doctor --repair-windows` roda `DISM /RestoreHealth` e `sfc /scannow` num PowerShell elevado. No Windows e no macOS, um command sem edição usa a Desktop.

## Design

Os métodos por sistema ficam em `shared/install/methods.ts`; o `cmd` recebe o comando de conferência literal, sem os escapes de aspas do Bun. A saúde do Windows entra como achado em `shared/ops/maintenance.ts`. O instalador `install.ps1` lê `version.json` da branch `v2` e confere o binário com `SHA256SUMS`. A completion de PowerShell sai do registry.

## Surface

- Altera o command `doctor`: acrescenta `--repair-windows`.
- Altera o command `completion`: acrescenta o shell `powershell`.

## Tasks

- [x] mise, conferências pelo `cmd` e base do WSL 2 no Windows `#termfy-cli`
- [x] Instaladores oficiais por `.ps1` com `-File` e WinGet pulado quando a conferência passa `#termfy-cli`
- [x] Reinício pendente e retomada com `--reboot` `#termfy-cli`
- [x] Saúde do Windows no `doctor` e no `init`, com `doctor --repair-windows` `#termfy-cli`
- [x] Completion de PowerShell no command `completion` `#termfy-cli`
- [x] Edição Desktop como padrão no Windows e no macOS `#termfy-cli`

## Tests

- [x] `bun test shared/tests/windows-health.test.ts`: saúde do repositório de componentes no doctor e no init
- [x] `bun test shared/tests/core/completion.test.ts`: scripts de Bash, Zsh, Fish e PowerShell
- [x] CI no Windows Server 2025: `system`, `auto --dry-run`, `auto --profile essencial`, `check` e a completion de PowerShell
- [x] CI no macOS Intel e no Apple Silicon: `auto --profile essencial` e `check`

## Notes

- 2026-11-23: entregue em v2.0.0-dev.6 a dev.11, dev.14, dev.16 e dev.34.
- 2026-12-05: ClickUp: [12 · auto real no Windows e macOS Apple Silicon no CI](https://app.clickup.com/t/17tr6jh9fk2).
- 2026-11-12: as correções da dev.7 à dev.11 vieram das falhas do primeiro `auto` real no Windows (Codex pelo mise, Neovim pelo binário da release, token do GitHub no CI).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
