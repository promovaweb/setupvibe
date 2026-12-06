# 0025 Documentação oficial das sete edições, cobertura de 100% e skill de manutenção

Status: done

## Goal

Quem usa o SetupVibe 2 precisa achar, para a edição da própria máquina, cada command, cada argumento e cada option com explicação, saída, recusas e exemplos. Hoje quatro edições têm manual e três (`macos`, `windows`, `wsl`) têm só um parágrafo embutido. Pedido do Luiz em 06/12/2026: documentação completa, command por command e parâmetro por parâmetro, com cobertura de 100%, arquitetura pensada a partir da edição como primeiro argumento, e uma skill que mantém o padrão e o conteúdo a cada correção.

## Behavior

A documentação tem quatro camadas, e cada fato mora em uma só:

1. **Referência por edição, embutida no binário.** Oito tópicos em pt-BR e em inglês: `README` (visão geral), `cli`, `tui`, `mcp`, `configuration`, `exit-codes`, `troubleshooting` e `migration`. `setupvibe <edição> --skill [topic]` e `docs [topic]` imprimem esses arquivos. É a fonte de verdade do que cada command faz.
2. **Mapa entre edições.** `docs/comandos.md` e `docs/en/commands.md`: a gramática da linha de comando, as options globais e a tabela de disponibilidade de cada command nas sete edições.
3. **Guias por edição.** `docs/guias/<edição>.md`: do zero à máquina pronta, por tarefas, apontando para a referência.
4. **Guia do usuário.** `docs/user/`, que vira o ebook por `bun run ebook`.

`docs/README.md` é a porta de entrada: explica a gramática `setupvibe [edição] <command> [subcommand] [argumentos] [options]`, como a edição é resolvida quando omitida, e leva o leitor à camada certa.

Os prints da TUI saem de `bun run screenshots`, nos dois idiomas, e `screenshots-fresh.test.ts` falha quando uma tela muda sem o print ser regenerado.

`bun run docs:coverage` mede a cobertura por edição e por idioma e sai com 1 abaixo de 100%. Entram na conta: commands, argumentos posicionais, options, exit codes declarados por command, chaves de configuração com tipo, padrão e valores, tools do MCP com cada campo de entrada, resources e prompts, telas e teclas da TUI, variáveis de ambiente `SETUPVIBE_*` lidas pelo binário e pelos instaladores, e a paridade de títulos e exemplos entre pt-BR e inglês.

A skill `setupvibe-docs` descreve o padrão e o fluxo: toda mudança de command, option, tool, tela, chave ou exit code atualiza a referência das edições afetadas, o mapa e, quando muda o caminho do usuário, o guia, no mesmo trabalho, e termina com a cobertura em 100%.

## Design

- Pastas da referência: `remote/docs/`, `omarchy/docs/`, `desktop/docs/`, `server/docs/` (existentes) e `platforms/macos/docs/`, `platforms/windows/docs/`, `platforms/wsl/docs/` (novas), cada uma com a cópia em `en/`.
- `platforms/editions.ts` passa a embutir os arquivos das três pastas novas no lugar de `platformDocs()`.
- `shared/docs/coverage.ts` calcula a cobertura a partir do registro de commands, de `SETTINGS_SCHEMA`, de `exitCodeDescriptions`, do registro de tools do MCP e de `availableScreens()`; `scripts/docs-coverage.ts` imprime a tabela (`--json`, `--edition <id>`).
- Os testes `docs-cli-reference`, `docs-reference` e `docs-mcp-reference` deixam de pular `macos`, `windows` e `wsl`, e `docs-coverage.test.ts` exige 100%.
- Letras das edições nas tabelas, na ordem de `EDITIONS`: R (Remote), M (macOS), W (Windows), L (WSL), O (Omarchy), D (Desktop), S (Server).
- Cada seção de command mantém a ordem já usada: finalidade, Sintaxe, Argumentos e options, Saída, Efeitos persistentes, Permissões, Recusas e exit codes, Limites e cinco exemplos distintos que passam no parser da edição.
- Lotes com arquivos disjuntos, por subagentes abertos pelo `herdrfy`: Claude Opus 5.5 na redação e Claude Haiku 5.5 no mapa de commands.

## Surface

- Não altera commands, options, tools, telas nem exit codes.
- Acrescenta o script `docs:coverage` ao `package.json`.
- Altera o conteúdo de `--skill` e de `docs` nas edições `macos`, `windows` e `wsl`, que passam a imprimir os oito tópicos completos.

## Tasks

- [x] Spec e skill `setupvibe-docs` com o padrão da documentação `#termfy-docs`
- [x] Medidor `bun run docs:coverage` e testes estendidos às sete edições `#termfy-docs`
- [x] Manuais de `macos`, com os oito tópicos em dois idiomas `#termfy-docs`
- [x] Manuais de `windows`, com os oito tópicos em dois idiomas `#termfy-docs`
- [x] Manuais de `wsl`, com os oito tópicos em dois idiomas `#termfy-docs`
- [x] Revisão dos manuais de `remote` e `omarchy` pelo padrão `#termfy-docs`
- [x] Revisão dos manuais de `desktop` e `server` pelo padrão `#termfy-docs`
- [x] Mapa `docs/comandos.md` e `docs/en/commands.md` com as sete edições `#termfy-docs`
- [x] `docs/README.md`, `docs/edicoes.md` e um guia por edição em `docs/guias/` `#termfy-docs`
- [x] Guia do usuário em `docs/user/` com as sete edições `#termfy-docs`
- [x] Manuais novos embutidos em `platforms/editions.ts` `#termfy-docs`
- [x] Prints da TUI das sete edições, com teste de frescor, inseridos nos documentos `#termfy-docs`
- [x] Release e bump do Hub

## Tests

- [x] `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas
- [x] `bun test shared/tests/docs-coverage.test.ts`: falha quando um command, argumento, option, exit code, chave, tool, tela, tecla ou variável fica sem documentação
- [x] `bun test shared/tests/docs-cli-reference.test.ts`, `docs-reference.test.ts` e `docs-mcp-reference.test.ts` nas sete edições
- [x] `setupvibe macos|windows|wsl --skill cli` imprime o manual completo
- [x] `bun run validate` e `bun run ebook`

## Notes

- 2026-12-06: a publicação em `/docs/setupvibe/` do site fica para depois da validação do conteúdo no repositório, com sitespec e registro na lista Website. A referência do repositório é a fonte que o site vai consumir.
- A skill `documentation` antiga segue para READMEs e changelog; os manuais passam a seguir a `setupvibe-docs`.
- 2026-12-06: escrever os manuais de `macos`, `windows` e `wsl` command por command levantou defeitos herdados da Desktop (telas Inventário, Usuários e Máquina no host Windows, tools genéricas do MCP que chamam commands inexistentes, `auto` com options de Swarm no Mac, exit codes 11 e 12 não declarados). Os manuais descrevem o comportamento atual; a correção fica na spec 0026, que troca a edição `desktop` pela `linux` e tira a herança das edições nativas.
- 2026-12-06: `remote-docs.test.ts` deixa de limitar o `mcp.md` a 260 linhas, porque ele passou a ter uma seção por tool.
