# Relatório do lote 2 da spec 0098: console do Proxmox na API e no MCP

Data: 2026-12-26. Tarefas T010 a T015, T025 e T026. Sem Git, sem ClickUp e
sem edição da spec.

## Resultado

A API descreve `console` no guest e nos nós e recusa os dois commands como
operação. O MCP tem a tool `proxmox_console`, em stdio e HTTP, e o total foi
de 82 para 83. Nenhuma das duas superfícies abre sessão. Os testes do lote e
o typecheck passam. As falhas restantes são dos manuais (lote 5).

Três pontos do brief ou da spec não batem com o código e pedem a sua
atenção: veja "Divergências".

## Arquivos

Criados:

- `shared/tests/proxmox-console-api.test.ts` (10 casos, AC-010 a AC-012)
- `shared/tests/proxmox-console-mcp.test.ts` (11 casos, AC-013 a AC-015)

Alterados:

- `shared/service/api/operations/catalog.ts`: os dois commands em
  `TERMINAL_ONLY`, e `validateOperation` passou a consultar essa lista.
- `shared/service/api/routes/proxmox.ts`: descrições completas e exemplos
  de `url` e `command` nos esquemas do guest e do nó.
- `shared/service/api/openapi.ts`: textos da leitura geral, do detalhe do
  guest e de `POST /api/v1/operations`.
- `shared/mcp/tools.ts`: a tool `proxmox_console` e o campo opcional `note`
  em `CommandTool`, que acrescenta um texto à resposta com sucesso.
- `shared/parity.ts`: os dois commands com `terminalOnly`, `route` e sem
  `key`.

`console.ts` e `resources.ts` não mudaram.

## RED observado

| Arquivo | Resultado antes do código |
| --- | --- |
| `proxmox-console-api.test.ts` | 6 pass, 4 fail |
| `proxmox-console-mcp.test.ts` | 0 pass, 11 fail |

Na API, falharam os exemplos do OpenAPI, a recusa das operações (403
`command_not_allowed` no lugar de 400), a recusa de `qemu vm console` e a
paridade. Os 6 que já passavam cobrem o campo `console` e os estados que o
lote 1 entregou: AC-012 não teve RED neste lote. No MCP, a causa foi
`Tool proxmox_console not found`.

Depois do código, corrigi três erros nos próprios testes novos: um `plan_id`
malformado, a ordem das chamadas em relação à fixture HTTP, que troca a pasta
do cofre, e a comparação entre stdio e HTTP, que hoje é da resposta inteira.

## Testes rodados

Última execução de cada um:

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/proxmox-console-api.test.ts` | 10 pass, 0 fail, 183 expect |
| `bun test shared/tests/proxmox-console-mcp.test.ts` | 11 pass, 0 fail, 150 expect |
| `bun run typecheck` | sem erros |

Pedidos no brief:

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `proxmox-console` | 9 | 0 |
| `proxmox-console-attach` | 20 | 0 |
| `mcp-tools` | 20 | 0 |
| `mcp-stdio-parity` | 6 | 0 |
| `proxmox-mcp-parity` | 10 | 0 |
| `parity` | 3 | 0 |
| `service-api-openapi` | 3 | 0 |
| `service-api-parity-ops` | 12 | 0 |
| `proxmox-create-mcp` | 15 | 0 |
| `proxmox-hardware-mcp` | 15 | 0 |
| `proxmox-media-mcp` | 14 | 0 |
| `proxmox-cloudinit-mcp` | 14 | 0 |
| `proxmox-cloudinit-api` | 17 | 0 |

Rodados por conta própria:

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `service-api-parity` | 4 | 0 |
| `service-api-operations` | 6 | 0 |
| `service-api-openapi-explorer` | 6 | 0 |
| `proxmox-api` | 15 | 0 |
| `proxmox-lifecycle-mcp` | 14 | 0 |
| `proxmox-backups-mcp` | 15 | 0 |
| `proxmox-jobs-mcp` | 14 | 0 |
| `mcp-editions` | 17 | 0 |
| `tui-proxmox` | 38 | 0 |
| `tui-proxmox-cloudinit` | 67 | 0 |
| `docs-mcp-reference` | 6 | 8 |
| `docs-cli-reference` | 20 | 8 |
| `docs-coverage` | 12 | 8 |

As falhas de `docs-*` são os manuais das quatro edições, nos dois idiomas. A
de `docs-mcp-reference` é nova neste lote, por causa da tool; as outras duas
já existiam no lote 1, com a mesma contagem.

Desvio do brief: enviei parte das execuções em chamadas agrupadas na mesma
rodada, em vez de uma por vez, e não confirmei se correram em sequência.
Quando percebi, passei a rodar uma por vez. Nenhuma falhou por memória ou
tempo.

## Testes antigos ajustados

- `mcp-tools.test.ts`: a tool na lista e o total 83.
- `proxmox-mcp-parity.test.ts`: a tool em `TOOLS` e `READS`, e as duas
  chamadas que cobrem os commands. A falha deixada pelo lote 1 saiu.
- `proxmox-create-mcp`, `proxmox-hardware-mcp` e `proxmox-media-mcp`: a tool
  em `AFTER`.
- `proxmox-cloudinit-mcp.test.ts`: ganhou o próprio `AFTER`; as contagens da
  spec 0097 (33 e 82) seguem sem a tool nova. Um título perdeu o número.
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: a entrada da tool, inserida
  à mão.

## Divergências

1. **`qemu vm console` não respondia 400.** O brief o cita como modelo, mas
   `TERMINAL_ONLY` só era lido por testes, e o command recebia 403
   `command_not_allowed`. Agora os três commands recebem 400
   `not_in_catalog`, com a mensagem de que precisam de um terminal. **Isso
   muda a resposta de `qemu vm console` na Omarchy.** Numa edição sem o
   command, a resposta segue 403.
2. **`GET /api/v1/proxmox/:connection` não existe.** O AC-010 e o brief citam
   essa rota. Os nós só aparecem em `GET /api/v1/proxmox`, que é o que o teste
   e a tabela de paridade usam. Não criei a rota.
3. **Código do 404.** O AC-012 pede `connection_not_found` no detalhe do guest
   de uma conexão inexistente. A rota responde 404 `not_found` desde a spec
   0090, com teste próprio em `proxmox-api.test.ts`. Mantive o contrato
   publicado, e o teste novo confere `not_found`.

## Escolhas feitas

- Usei `not_in_catalog` porque já é um código 400 da API, e `errors.ts` está
  fora da lista de arquivos do lote.
- O texto curto do MCP vai em `note`, ao lado de `data`, para `data` ficar
  igual a `--link --json`. Ele cita o command quando existe e não aparece em
  erro.
- A tool sempre passa `--link`. O esquema recusa qualquer campo além de
  `connection`, `vmid`, `node` e `edition`.
- Pelo HTTP, a consulta não entra no histórico de operações.

## Não conferido

- Nenhum servidor Proxmox real.
- `bun run validate` e a suíte inteira, que ficam com o orquestrador.
- Os demais testes da TUI do Proxmox e os testes da web.

## Para os próximos lotes

- Lote 3: `console` nos tipos da web e a tela.
- Lote 4: `key` nas duas linhas de `shared/parity.ts`. A `note` do MCP já cita
  a TUI, que só abre a sessão depois desse lote.
- Lote 5: a tool e os commands nos manuais, e a recusa 400 em
  `docs/user/12-servico-web-api-e-mcp.md`, que hoje só cita o 403.

## Dúvidas

1. O AC-010 e o AC-012 devem ser corrigidos na spec (itens 2 e 3), ou você
   quer a rota nova e o código `connection_not_found`?
