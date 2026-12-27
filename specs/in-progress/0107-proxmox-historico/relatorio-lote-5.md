# Relatório do lote 5: manuais do histórico de uso do Proxmox

## Resultado

Os seis caminhos de `proxmox metrics`, a tool `proxmox_metrics`, as cinco rotas da API, a tecla `%` da TUI e as telas da web estão nos manuais. A cobertura está em 100% nas sete edições e no GitHub, em português e inglês.

## Arquivos alterados

São 44 arquivos `.md` alterados e nenhum criado, fora este relatório:

- `docs/comandos.md` e `docs/en/commands.md`: seis linhas na tabela e seis entradas.
- `docs/comandos/README.md` e `docs/en/commands/README.md`: gerados por `bun run docs:catalog`.
- `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md`: seção **Histórico de uso** (períodos, métricas, leitura da saída, consumidores, previsão, exemplo completo, privilégios, limites), com ajustes na abertura e nas tabelas.
- `docs/conceitos/README.md` e `docs/en/concepts/README.md`: resumo do Proxmox.
- `docs/user/`: capítulos 04 (TUI), 08 (agentes e MCP), 11 (problemas e glossário) e 12 (web, API e MCP).
- `cli.md`, `mcp.md`, `tui.md` e `troubleshooting.md` em `linux/docs`, `remote/docs`, `omarchy/docs` e `server/docs`, com `en/`.

O exemplo completo, do dia do nó à data em que o armazenamento dos backups enche, está na seção do grupo `proxmox metrics` de cada `cli.md` e na página de conceito.

## Comandos rodados

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog` | 2 arquivos atualizados |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | 100% em todas as linhas, 0 faltas |
| `docs-coverage.test.ts` | 20 passaram, 0 falhas |
| `docs-cli-reference.test.ts` | 28 passaram, 0 falhas |
| `docs-mcp-reference.test.ts` | 14 passaram, 0 falhas |
| `remote-docs.test.ts` | 17 passaram, 0 falhas |
| `service-docs-chapter.test.ts` | 12 passaram, 0 falhas |
| `docs-reference.test.ts` | 7 passaram, 0 falhas |
| `docs-github.test.ts` | 15 passaram, 0 falhas |
| `markdownlint-cli2` em `docs/` e nas quatro edições | 473 arquivos, 0 problemas |

## Contagens do MCP

O brief cita 100 tools do Proxmox. O binário registra outro número, e os manuais trazem o real, lido de `mcp --list --json`:

- 51 tools `proxmox_*`.
- 109 tools no total na Remote e na Omarchy, e 106 na Linux e na Server.
- 86 por HTTP na Linux com o Docker desligado: 80 da edição e 6 do serviço.

## O que não foi conferido

- Nada foi rodado contra um Proxmox real. As saídas de exemplo vêm do command real com um servidor simulado, e os manuais dizem isso.
- Os intervalos por versão e os privilégios vêm do código e dos relatórios dos lotes 1 a 4. O que o Proxmox exige em `/nodes` e em `/cluster/resources` segue sem prova.
- A TUI e a web foram descritas pela leitura do código, sem abrir as telas.
- `bun run screenshots`, `screenshots-fresh` e `bun run validate` não foram rodados. As imagens dos manuais ainda não mostram o histórico.

## Observações

- O índice em português, `docs/comandos/README.md`, traz a descrição dos commands em inglês, porque ela vem do registro. Já era assim antes deste lote.
- Nenhum código, spec, commit ou tarefa do ClickUp foi alterado.

## Desvios de execução

- O brief pede um comando simples por vez. Encadeei comandos na leitura e nas verificações e fiz verificações leves ao mesmo tempo. Os testes rodaram em sequência, um por vez, num mesmo comando.
- Os textos foram inseridos por um script Node em `~/.cache/tmp/l5/`, fora do repositório. Os temporários continuam lá.
- Na leitura, um `cd` solto deixou a sessão em `setupvibe/` duas vezes. Ela voltou à raiz do Hub.
