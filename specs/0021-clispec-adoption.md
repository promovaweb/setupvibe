# 0021 Adoção do CLISPEC.md e das specs do Termfy

Status: done

## Goal

O SetupVibe 2 chegou à `v2.0.0-dev.40` sem `CLISPEC.md` e sem specs: a especificação vivia no documento "SetupVibe 2" do ClickUp e nas tarefas numeradas da lista. Esta spec traz para o repositório a visão geral do binário, a superfície entregue e uma spec por capacidade, escritas de forma retroativa, para que sirvam de documentação e de registro do progresso.

## Behavior

O binário continua igual. Quem abre o repositório encontra no `CLISPEC.md` os públicos, os limites e as tabelas de commands, screens, MCP e settings, iguais ao que `setupvibe <edição> --opencli`, `mcp --list` e `config schema` imprimem, e em `specs/` o que cada entrega fez, com as versões, os testes e a tarefa do ClickUp. O que está em andamento aparece no índice como `draft` ou `in_progress`.

## Design

Sem mudança de código. As skills `termfy-clispec` e `termfy-spec` (Termfy v0.15.3) entram em `.agents/skills/`, com os links dos agentes. A tabela de Commands sai do OpenCLI das quatro edições; a coluna `data` vem da seção Output de `--skill cli` e, onde ela não lista os campos, do `return` do command em `shared/commands/`. As tools saem de `mcp --list`, com o efeito lido de `readOnlyHint`; as settings, de `config schema --json`; as screens, de `--skill tui`. As specs 0001 a 0020 saem do `CHANGELOG.md`, do código e das tarefas do ClickUp. A seção Specs do `V2.md` traz as regras e o mapa dos caminhos do starter kit.

## Surface

Nenhuma mudança de superfície.

## Tasks

- [x] Skills `termfy-clispec` e `termfy-spec` em `.agents/skills/`, com os links dos agentes `#termfy-docs`
- [x] `CLISPEC.md` com Purpose, Audiences, Out of scope e a Surface lida do código `#termfy-docs`
- [x] Specs retroativas 0001 a 0020, uma por capacidade entregue `#termfy-docs`
- [x] Specs abertas para a issue #68 e para os pull requests #65 e #67 `#termfy-docs`
- [x] Regra de spec antes do código em `AGENTS.md`, `V2.md`, `CONTRIBUTING.md` e na skill `setupvibe-v2-dev` `#termfy-docs`

## Tests

- [x] Cada command de `setupvibe <edição> --opencli`, nas quatro edições, tem uma linha na tabela, e a tabela não tem linha a mais (53 commands)
- [x] `setupvibe desktop mcp --list` mostra as mesmas 20 tools, 6 resources e 1 prompt da tabela
- [x] `setupvibe desktop config schema --json` mostra as mesmas 9 keys, com tipo e padrão iguais
- [x] Cada command, screen, tool, resource e setting da Surface do `CLISPEC.md` aparece na Surface de uma spec
- [x] O índice `## Specs` tem uma linha por arquivo de `specs/`, com título e status iguais
- [x] `bun run validate` passa sem mudança de código

## Notes

- 2026-12-05: entregue em a publicar na v2.0.0-dev.41.
- 2026-12-05: Purpose, Audiences e Out of scope do `CLISPEC.md` saíram dos documentos existentes, sem entrevista. A conferência do Luiz fica registrada nas Notes do `CLISPEC.md`.
- 2026-12-05: ClickUp: [Mecanismo de CLISPEC e specs do Termfy no SetupVibe 2](https://app.clickup.com/t/17tr6jhf0bc).
