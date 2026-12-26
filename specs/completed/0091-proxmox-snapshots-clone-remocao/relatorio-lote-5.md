# Relatório do lote 5: manuais de snapshots, clone e remoção

Resultado: os manuais e guias cobrem os snapshots, o clone e a remoção do Proxmox em Português e em inglês. A cobertura está em 100% em todas as edições e idiomas. Nenhum código foi alterado.

## Arquivos alterados

São 42 arquivos de documentação alterados, e este relatório é o único criado.

| Arquivos | O que mudou |
| --- | --- |
| `{linux,server,omarchy,remote}/docs/{,en/}cli.md` | sete seções novas: `guest clone`, `guest remove`, o grupo `snapshot` e `snapshot list`, `create`, `rollback` e `remove`; textos dos grupos `proxmox` e `proxmox guest` e limite do `connection test` |
| `{linux,server,omarchy,remote}/docs/{,en/}mcp.md` | quatro tools novas na tabela e em seções próprias; `proxmox_*` de nove para treze; total de 64 para 68 no Linux e no Server, os únicos que citam o número |
| `{linux,server,omarchy,remote}/docs/{,en/}tui.md` | painel Snapshots, teclas `p`, `n`, `b`, `d` e `l`, `Tab` no plano de remoção, clone e remoção |
| `{linux,server,omarchy,remote}/docs/{,en/}troubleshooting.md` | snapshot recusado pelo armazenamento, clone que passa do tempo e remoção com a máquina ligada; privilégios extras do token |
| `docs/comandos.md` e `docs/en/commands.md` | sete linhas na tabela de disponibilidade e sete entradas |
| `docs/comandos/README.md` e `docs/en/commands/README.md` | blocos gerados pelo `docs:catalog` |
| `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md` | seções Snapshots, Clone e Remoção, privilégios novos, papéis prontos e o que fica para depois |
| `docs/user/04`, `08`, `11` e `12` | TUI, MCP, problemas, glossário, web, rota nova, operações com `confirm` e contagem do MCP por HTTP (48 e 42) |

Na Remote, o parágrafo "Acesso SSH" do `troubleshooting.md` passou a ocupar uma linha só, com o mesmo texto, para a seção nova caber no limite de linhas. As três falhas ficaram juntas em "Ação do Proxmox recusada".

## Verificações

| Command | Resultado |
| --- | --- |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `bun test shared/tests/docs-coverage.test.ts` | 20 passaram, 0 falharam |
| `bun test shared/tests/docs-cli-reference.test.ts` | 28 passaram, 0 falharam |
| `bun test shared/tests/docs-mcp-reference.test.ts` | 14 passaram, 0 falharam |
| `bun test shared/tests/remote-docs.test.ts` | 17 passaram, 0 falharam |
| `bun test shared/tests/docs-reference.test.ts` | 7 passaram, 0 falharam |
| `bun test shared/tests/docs-github.test.ts` | 15 passaram, 0 falharam |
| `markdownlint-cli2` em `docs/` e nos manuais das quatro edições | 473 arquivos, 0 problemas |

## O que não foi conferido

- Nenhum command rodou contra um Proxmox real. Os textos vêm do código, do `--help` e da spec.
- As capturas da TUI e da web não foram refeitas: ficam com o orquestrador.
- O `bun run validate` completo não rodou neste lote.
- O guia `docs/user/` só existe em Português, então não há espelho em inglês para ele.

## Dúvidas e achados

1. **`SDN.Use` no clone.** O brief lista cinco privilégios extras. A partir do Proxmox VE 8, clonar uma máquina com placa de rede pede também `SDN.Use` na rede. A fonte é um tópico do fórum do Proxmox que cita a documentação da API, mais o que eu já conhecia; não testei num servidor. Incluí o privilégio nos manuais, com a nota de tirá-lo no Proxmox VE 7.
2. **Dica da TUI incompleta para o clone.** `px.err.forbidden-write.fix`, em `shared/tui/i18n.ts:1215` e `:2490`, sugere `PVEVMAdmin` e `PVEDatastoreUser`. Pelo item 1, falta `PVESDNUser` no Proxmox VE 8 ou mais novo. O conceito já cita os três papéis. Não mexi no código.
3. **Regra dos comandos.** Usei um laço `for` do shell uma vez, só para ler e comparar os manuais, com saída no scratchpad. Também encadeei `node`, `docs:catalog` e `docs:coverage` numa chamada. Nada fora do escopo foi alterado.

## Revisão do orquestrador

Lote aceito em 25/12/2026. Rodei `docs:coverage` (100%), `docs:catalog
--check` (OK) e os testes `docs-coverage`, `docs-cli-reference`,
`docs-mcp-reference` e `remote-docs` junto dos dois da aba Proxmox da TUI:
155 passando, 0 falhas.

A dica `px.err.forbidden-write.fix` da TUI passou a citar o papel
`PVESDNUser` para clonar no Proxmox VE 8 ou mais novo. A exigência de
`SDN.Use` não foi conferida num servidor real.
