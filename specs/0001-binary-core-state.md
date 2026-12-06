# 0001 Binário único sobre o Termfy, estado e detecção do sistema

Status: done

## Goal

O SetupVibe 1 era um conjunto de scripts de shell e PowerShell, sem testes e sem saída estruturada. O SetupVibe 2 recomeça como um executável em Bun sobre o núcleo do Termfy, com TUI, CLI e MCP no mesmo arquivo, estado em `~/.setupvibe/` e detecção do sistema antes de qualquer mudança na máquina.

## Behavior

`setupvibe <edição> system` mostra sistema, versão, arquitetura, WSL, headless, IP público, variante da máquina e o estado da atualização; `--json` devolve os mesmos campos no envelope `{ ok, command, data }`. `about`, `config`, `credentials`, `docs` e `completion` vêm do núcleo do Termfy.

Antes de cada command, o binário confere quatro coisas: recusa rodar como root fora de `user`, `auto --user`, `security` e dos commands de leitura (exit code 12); sai com 11 em sistema fora da lista; valida `config.json`, `selection.json` e `external.json` contra os schemas; e avisa em stderr quando o canal tem release mais nova. Commands que usam sudo conferem a elevação uma vez antes do plano e, sem terminal, param com 13.

## Design

O núcleo do Termfy fica em `shared/core/` (parser, registry, config, cofre, doctor, MCP, completion e componentes de TUI). `shared/system/` detecta o sistema pelo `os-release`, pelo WSL e pela sessão gráfica. `shared/state/` guarda os arquivos de estado, o log de execução, os checksums e a checagem de atualização; os schemas saem de `shared/state/schemas.ts` para `shared/schemas/` com `bun run state:schemas`. `shared/startup.ts` reúne as checagens de partida. Os exit codes ficam em `shared/core/app/exit-codes.ts`, com as famílias do SetupVibe de 10 a 20, 30 e 130. `shared/repo.ts` concentra as URLs, todas da branch `v2`.

## Surface

- Adiciona o command `system`: `--no-update-check`; `data` com sistema, variante e `update`; exit codes 2 e 11.
- Adiciona os commands do núcleo `about`, `config list`, `config get`, `config set`, `config unset`, `config path`, `config schema`, `credentials set`, `credentials get`, `credentials list`, `credentials remove`, `credentials status`, `credentials clear`, `credentials rotate-key`, `docs` e `completion`.
- Adiciona as settings `output.format`, `output.colors` e `telemetry.enabled`.
- Adiciona os exit codes 10 (`PARTIAL`), 11 (`UNSUPPORTED_SYSTEM`), 12 (`ROOT`), 13 (`SUDO_PASSWORD`), 14 (`DISK_SPACE`), 20 (`REBOOT_PENDING`), 30 (`LOCKED`) e 130 (`INTERRUPTED`).

## Tasks

- [x] Estrutura da branch `v2` com o núcleo do Termfy em `shared/core/` `#termfy-init`
- [x] Detecção do sistema e command `system` `#termfy-cli`
- [x] Arquivos de estado, schemas publicados e log de execução `#termfy-config`
- [x] Checagens de partida: root, sistema fora da lista, estado e aviso de atualização `#termfy-cli`
- [x] Exit codes do SetupVibe na tabela do núcleo `#termfy-cli`
- [x] Commands do núcleo `about`, `config`, `credentials`, `docs` e `completion`, com as settings `output.format`, `output.colors` e `telemetry.enabled` `#termfy-cli`

## Tests

- [x] `bun test shared/tests/system.test.ts`: os-release, WSL, headless, IP público, variante e versões mínimas
- [x] `bun test shared/tests/state.test.ts`: arquivos de estado, migração de schema, log, checksums e checagem de atualização
- [x] `bun test shared/tests/core`: parser, config, cofre, doctor, completion e exit codes únicos
- [x] `bun test shared/tests/repo.test.ts`: nenhuma URL aponta para `main` ou para tag do SetupVibe 1

## Notes

- 2026-11-12: entregue em v2.0.0-dev.2 e v2.0.0-dev.14.
- 2026-12-05: ClickUp: [02 · Estrutura da branch v2](https://app.clickup.com/t/17tr6jh9cmz) e [03 · Módulo shared](https://app.clickup.com/t/17tr6jh9cn0).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
