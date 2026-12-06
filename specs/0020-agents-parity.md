# 0020 Paridade entre Claude Code, Codex, Antigravity e OpenCode

Status: done

## Goal

O repositório tinha cópias diferentes das skills para o Claude e para o Codex, e regras que só um agente lia. Qualquer agente que abra o SetupVibe precisa encontrar as mesmas regras, as mesmas skills e o mesmo MCP de registro de trabalho.

## Behavior

As skills do projeto têm uma fonte em `.agents/skills/`, lida pelo Codex e pelo Antigravity, com links relativos em `.claude/skills/` e `.codex/skills/`. `CLAUDE.md` é um link para `AGENTS.md`. O MCP `setupvibe` do ClickUpfy aponta para a lista SetupVibe v2 no Claude Code, no Codex, no OpenCode e no plugin do Antigravity em `.agents/plugins/setupvibe/`.

As skills `setupvibe` e `setupvibe-server` ensinam um agente a operar o binário e saem por `npx skills add`; `setupvibe-v2-dev` guia o desenvolvimento. O exemplo de `skill -- add` na ajuda e nos manuais instala nos quatro agentes.

## Design

`.mcp.json` é a fonte dos servidores MCP, espelhada em `.codex/config.toml`, em `opencode.json` e em `.agents/plugins/setupvibe/mcp_config.json`. O `AGENTS.md` fica abaixo de 24.000 bytes, limite em que o Antigravity corta cada arquivo de regras. O texto de cada skill não cita ferramenta exclusiva de um agente.

## Surface

Nenhuma mudança de superfície.

## Tasks

- [x] Skills `setupvibe`, `setupvibe-server` e `setupvibe-v2-dev`, e o formulário de bug que pede o `setupvibe report` `#termfy-docs`
- [x] MCP do ClickUpfy para a lista SetupVibe v2 e a regra de registro de trabalho `#termfy-docs`
- [x] Fonte única das skills em `.agents/skills/` com links para Claude e Codex `#termfy-docs`
- [x] `CLAUDE.md` como link para `AGENTS.md` e plugin do Antigravity `#termfy-docs`

## Tests

- [x] `find . -xtype l` não imprime nada: nenhum link de skill quebrado
- [x] `wc -c AGENTS.md` abaixo de 24.000 bytes

## Notes

- 2026-12-05: entregue em v2.0.0-dev.14, dev.31, dev.32 e dev.40.
- 2026-12-05: entrega da dev.40, sem tarefa localizada na lista SetupVibe v2 do ClickUp entre as abertas.
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
