# Relatório do lote 5 da spec 0090: manuais e guias do Proxmox

A documentação do Proxmox está escrita em pt-BR e inglês, com `docs:coverage`
em 100% nas sete edições e no `github`. Ficam com o orquestrador as capturas e
os achados de código listados abaixo. Nenhum arquivo de código, CSS, spec,
migration ou imagem foi alterado. Nada foi feito em Git nem no ClickUp.

## Arquivos criados

- `docs/conceitos/proxmox.md`
- `docs/en/concepts/proxmox.md`
- este relatório

## Arquivos alterados

São 76 arquivos Markdown.

| Grupo | O que mudou |
| --- | --- |
| `cli.md` das quatro edições, pt e en | 17 seções do grupo `proxmox` e os valores de `tui --tab` |
| `mcp.md` das quatro edições, pt e en | nove tools, linhas da tabela e as contagens de tools |
| `tui.md` das quatro edições, pt e en | cartão, teclas e seção do Proxmox; Docker passa a `9` e Serviço a `0`; na Omarchy o Proxmox fica sem número |
| `configuration.md` das sete edições, pt e en | `proxmox` em `tui.initialTab` |
| `exit-codes.md` e `troubleshooting.md` das quatro edições, pt e en | códigos 4, 5, 6 e 7 e a seção "Servidor Proxmox recusado" |
| `docs/comandos.md` e `docs/en/commands.md` | tabela, 17 entradas, `--tab` e o parágrafo de capacidades |
| `docs/comandos/README.md` e `docs/en/commands/README.md` | gerados por `docs:catalog` |
| `docs/user/` 04, 08, 11 e 12 | telas da TUI e da web, três rotas da API, MCP, sintomas e glossário |
| `docs/edicoes/` e `docs/en/editions/` das quatro edições | Proxmox na lista do que a edição administra |
| índices de `docs/`, `docs/conceitos/` e espelhos em inglês | link para a página de conceito |

Na Remote, um teste limita cada manual a 260 linhas. Para o Proxmox caber em
`tui.md`, juntei linhas de teclas afins do Docker e do Serviço, sem tirar
nenhuma tecla.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog` | 2 arquivos atualizados |
| `bun run docs:catalog --check` | OK |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `docs-coverage.test.ts` | 20 passaram |
| `docs-cli-reference.test.ts` | 28 passaram |
| `docs-mcp-reference.test.ts` | 14 passaram |
| `service-docs-chapter.test.ts` | 12 passaram |
| `docs-reference.test.ts` | 7 passaram |
| `docs-github.test.ts` | 15 passaram |
| `remote-docs.test.ts` | 17 passaram |
| `docs-web-pages`, `tailscale-panel-docs`, `color-themes-docs`, `bento-stats-docs`, `docs-bundles` e `docs-item-info` | todos passaram |
| `markdownlint-cli2` em `docs/` e nos manuais das sete edições | 521 arquivos, 0 problemas |
| `bun run screenshots` | não rodado, com o orquestrador |
| `screenshots-fresh.test.ts` | não rodado, com o orquestrador |

A primeira rodada dos testes, em três grupos paralelos, teve 19 falhas. Duas
eram reais, em `remote-docs` (limite de linhas e exemplo sem `<name>`), e foram
corrigidas. As outras 17 esgotaram o tempo com a máquina sobrecarregada (carga
acima de 200 e memória cheia) e passaram depois, um arquivo por vez. O
`docs-mcp-reference` ainda falhou por tempo numa segunda rodada antes de passar.

## Capturas pendentes

- Regerar as capturas: o Início da TUI ganhou a terceira linha, e a numeração
  da barra lateral da web mudou.
- Não há captura do Proxmox nos manuais. Se o gerador passar a produzi-las,
  faltam as referências em `tui.md`, no capítulo 04 e no 12. As fixtures em
  `scripts/screenshot-capture.ts` podem precisar de dados do Proxmox.

## Achados no código

1. **Exemplo errado na ajuda.** `proxmox connection add --help` mostra
   `--token-id root@pam!setupvibe linux`: a troca do nome do binário pega o
   `setupvibe` de dentro do token.
2. **Token sem aspas na ajuda.** Num bash interativo, o `!` é interpretado. A
   documentação usa `'root@pam!setupvibe'`.
3. **Página de conceito fora da cobertura.** `CONCEPT_PAGES`, em
   `shared/docs/catalog-pages.ts`, precisa receber `proxmox.md` nos dois
   idiomas para a página ser cobrada.
4. **Papéis mais amplos que o mínimo.** As telas sugerem `PVEAuditor` e
   `PVEVMUser`. A documentação cria um papel com os quatro privilégios do brief
   e avisa que `PVEVMUser` libera mais do que a energia.

## Não conferido

- Nada foi testado num Proxmox real. Os três comandos `pveum` da página de
  conceito e a suficiência dos quatro privilégios precisam de uma conferência
  num servidor.
- O exemplo `curl` de `POST /api/v1/operations` com o Proxmox segue o pedido
  que a web monta, mas não foi executado.
