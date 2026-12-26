# Relatório do lote 2 da spec 0090: API do serviço e MCP do Proxmox

Data: 25/12/2026. Tarefas T017, T018, T036 a T039, T029 e T030 feitas. Sem
Git, sem ClickUp e sem edição da spec.

## Arquivos

Criados:

- `shared/service/api/routes/proxmox.ts`: as três rotas.
- `shared/tests/proxmox-api.test.ts` e `shared/tests/proxmox-mcp-parity.test.ts`.

Alterados:

- `shared/service/api/routes.ts`: registro das rotas.
- `shared/service/api/openapi.ts`: tag `proxmox`, resumos, descrições e o
  texto do 422, que citava só YAML de stack.
- `shared/parity.ts`: linha `proxmox`, com as leituras e as oito operações.
- `shared/mcp/tools.ts`: as nove tools.
- `shared/state/log.ts`: `maskSecrets` troca o valor de `PVEAPIToken=` por
  `***`. É a redação usada pelo log do serviço, pelos logs de execução e pelo
  `report`.
- `shared/commands/proxmox.ts`: `asAppError`, `logged` e `parseVmid` agora são
  exportadas para a rota. O comportamento dos commands não mudou.
- `shared/proxmox/connections.ts`: a recusa de nome repetido leva
  `reason: "exists"` nos detalhes, para a API responder 409.

Testes antigos ajustados:

- `shared/tests/mcp-tools.test.ts`: lista de tools e contagem, de 49 para 58.
- `shared/tests/__snapshots__/mcp-stdio-parity.test.ts.snap`: só entraram as
  nove tools novas; conferi o diff.

## RED observado

Com um arquivo de rota vazio (`proxmoxRoutes = []`), para que cada caso
falhasse por si e não por módulo ausente:

| Arquivo | RED | GREEN |
| --- | --- | --- |
| `proxmox-api.test.ts` (AC-017, AC-022, AC-023) | 0 pass, 14 fail | 14 pass, 0 fail |
| `proxmox-mcp-parity.test.ts` (AC-018, AC-024, AC-025) | 0 pass, 10 fail | 10 pass, 0 fail |

Depois do RED, o segundo arquivo recebeu só um `await` que faltava.

## Verificações

`bun run typecheck` sai com 0. O `bun run validate` não foi rodado.

| Testes | Resultado |
| --- | --- |
| `proxmox-actions`, `-connections`, `-resources`, `-transport` | 13, 12, 14 e 12 pass, 0 fail |
| `mcp-stdio-parity`, `mcp-editions`, `mcp-tools` | 6, 17 e 20 pass, 0 fail |
| `service-mcp-http`, `service-mcp-token`, `service-mcp-tools` | 5, 3 e 8 pass, 0 fail |
| `service-api-parity`, `service-api-parity-ops`, `parity` | 4, 12 e 3 pass, 0 fail |
| `service-api-openapi`, `service-api-openapi-explorer`, `service-openapi-cli` | 3, 6 e 4 pass, 0 fail |
| os outros 13 arquivos `service-api-*` | todos passam |
| `docker-mcp-parity`, `docker-stacks-api`, `bundle-api-mcp`, `item-api-mcp` | 5, 2, 6 e 2 pass, 0 fail |
| `service-server`, `service-collector`, `service-settings-parity`, `service-web-swagger` | 4, 4, 9 e 3 pass, 0 fail |
| `state`, `maintenance`, `edition-dispatch`, `cli-contracts`, `semver-updater` | 14, 35, 8, 4 e 11 pass, 0 fail |
| `tailscale-service`, `qemu-rekey`, `migration`, `languages`, `palettes`, `docs-web-pages` | 5, 13, 8, 18, 6 e 2 pass, 0 fail |
| `web/tests/inventory-status-legend.test.tsx` | 4 pass, 0 fail |

Falham por falta de documentação, até o lote 5 (T033):

| Arquivo | Resultado | Motivo |
| --- | --- | --- |
| `service-docs-chapter` | 10 pass, 2 fail | as três rotas fora do capítulo 12 |
| `docs-mcp-reference` | 6 pass, 8 fail | as nove tools fora do `mcp.md` das quatro edições |
| `docs-coverage` | 12 pass, 8 fail | cobertura abaixo de 100%; já falhava no lote 1 pelos commands |
| `docs-cli-reference` | 20 pass, 8 fail | já falhava no lote 1, pelos commands |

`screenshots-fresh` não foi rodado de novo; falhava desde o lote 1.

## Escolhas para a revisão

- **Adição pela API.** Roda no processo do serviço, com a mesma validação e o
  mesmo log de execução do command. Não passa por `POST /operations`, que
  grava o pedido no banco.
- **Erro numa conexão.** `nodes`, `guests` e `storage` vêm como listas vazias
  e `error` traz o motivo. Conexão sem erro tem `error: null`. Sem o segredo
  no cofre, `kind` é `credentials`.
- **Detalhe do guest.** 400 para vmid inválido, 404 para o que não existe, 403
  para falta de permissão e 503 para falha do servidor, com `details.kind`.
- **Campo inválido na adição.** 422 `invalid_field`, com `details.field` igual
  ao nome no corpo (`tokenId`, `tokenSecret`). Algumas mensagens ainda citam
  opções do CLI, como `--token-env`; a web pode traduzir pelo campo.
- **`--confirm` nas operações.** Em `connection remove` e `guest stop`, a web
  precisa enviar `confirm` nas opções do plano e da execução. Se enviar só na
  execução, a API responde `plan_mismatch`.
- **`proxmox_connection_add`.** O brief não lista `dry_run` e `confirm`, mas a
  FR-013 pede os dois em toda escrita. Segui a spec.
- **`proxmox_connection_test`.** Roda direto, sem `dry_run`: só grava a data e
  a versão na conexão. Na API ele segue plano e confirmação.
- **`stop` pelo MCP.** O plano sai sem `confirm_name`; a execução exige o vmid.
  Um `confirm_name` errado é recusado até no plano.
- **Sem chave de acesso.** As tools do Proxmox aparecem no HTTP mesmo com o
  acesso ao Docker desligado.

## Pendências e dúvidas

1. **Plano contra servidor fora do ar.** O Bun corta uma requisição parada por
   volta de 10 s; medi 12 s com o limite padrão. As rotas novas desligam esse
   limite, mas `POST /api/v1/operations` não. O plano de uma ação espera até
   10 s pelo Proxmox, então a web pode perder a conexão em vez de receber o
   erro. A correção é chamar `ctx.server?.timeout(ctx.request, 0)` em
   `operations/index.ts`, fora da lista deste lote. Não reproduzi o caso na
   própria rota.
2. **`proxmox_connection_add` pelo HTTP** roda sem registro de operação e sem
   esperar outra em andamento, porque não está em `MACHINE_COMMANDS`
   (`operations/catalog.ts`, também fora da lista). Uma linha resolve.
3. **Trava por conexão.** API e MCP HTTP rodam uma operação por vez, o que
   cobre a trava em memória do lote 1. O terminal e o MCP stdio usam outros
   processos e não esperam.
4. **Chave da API.** Ela também pode adicionar conexões, enquanto
   `stdin_secret` só aceita sessão. A spec fala em cliente autenticado; se a
   regra for só sessão, falta incluir a recusa.
5. **Lote 4.** Tirar `owner: "SPEC-0090"` da linha `proxmox` em
   `shared/parity.ts` quando a tela da TUI existir; até lá, o teste de
   paridade não cobra a tela.
6. **Sem Proxmox real.** Tudo usou respostas simuladas.

## Revisão do orquestrador (25/12/2026)

- Pendência 1: `POST /api/v1/operations` passou a desligar o limite de
  inatividade da requisição (`shared/service/api/operations/index.ts`).
- Pendência 2: `proxmox connection add` entrou em `MACHINE_COMMANDS`
  (`shared/service/api/operations/catalog.ts`).
- Pendência 4: `tokenSecret` no corpo só com sessão; com a chave da API a
  rota responde 403 `session_required` e aceita a credencial já gravada no
  cofre. Teste novo em `proxmox-api.test.ts` (15 pass).
- Conferido: `proxmox-api` 15 pass, `proxmox-mcp-parity` 10 pass,
  `service-api-parity-ops` 12, `service-mcp-http` 5, `service-mcp-tools` 8,
  `mcp-tools` 20 e `bun run typecheck` com 0.
