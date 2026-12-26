# Relatório do lote 2 da spec 0091

Data: 25/12/2026. Escopo: T015 a T020, T027, T032 e T033. A API e o MCP estão
prontos. Os testes pedidos no brief e o `typecheck` passam. A cobertura de
documentação segue vermelha, à espera dos manuais.

## Arquivos

Criados:

- `shared/tests/proxmox-lifecycle-api.test.ts`: 10 casos, AC-015 a AC-017.
- `shared/tests/proxmox-lifecycle-mcp.test.ts`: 14 casos, AC-018 a AC-020 e
  AC-027.

Alterados:

- `shared/service/api/routes/proxmox.ts`: rota
  `GET /api/v1/proxmox/:connection/guests/:vmid/snapshots`.
- `shared/service/api/openapi.ts`: textos da rota, da tag, do 502 e da
  confirmação em `POST /api/v1/operations`.
- `shared/service/api/operations/catalog.ts`: `TYPED_CONFIRMATION` e valor de
  opção iniciado por hífen.
- `shared/parity.ts`: a leitura e as cinco operações.
- `shared/mcp/tools.ts`: as quatro tools, de 58 para 62.

Nada mudou em `shared/proxmox/*.ts` nem em `shared/commands/proxmox.ts`.

## RED observado

| Arquivo | Antes do código | Motivo |
| --- | --- | --- |
| `proxmox-lifecycle-api.test.ts` | 0 pass, 10 fail | rota 404 e commands fora do catálogo (403) |
| `proxmox-lifecycle-mcp.test.ts` | 1 pass, 13 fail | tools e linhas de paridade ausentes |

O caso que já passava confere os seis commands nas quatro edições, entregues
no lote 1.

## Verificações finais

| Comando | Resultado |
| --- | --- |
| `bun run typecheck` | sem erros |
| `proxmox-lifecycle-api` | 10 pass, 0 fail |
| `proxmox-lifecycle-mcp` | 14 pass, 0 fail |
| `proxmox-api` | 15 pass, 0 fail |
| `proxmox-mcp-parity` | 10 pass, 0 fail |
| `proxmox-snapshots` | 27 pass, 0 fail |
| `proxmox-lifecycle` | 21 pass, 0 fail |
| `mcp-stdio-parity` | 6 pass, 0 fail, depois de atualizar o snapshot |
| `mcp-editions` | 17 pass, 0 fail |
| `mcp-tools` | 20 pass, 0 fail |
| `service-mcp-http` | 5 pass, 0 fail |
| `service-mcp-tools` | 8 pass, 0 fail |
| `service-api-parity-ops` | 12 pass, 0 fail |
| `parity` | 3 pass, 0 fail |
| `service-api-openapi` (extra) | 3 pass, 0 fail |
| `service-api-openapi-explorer` (extra) | 6 pass, 0 fail |
| `service-openapi-cli` (extra) | 4 pass, 0 fail |
| `service-api-parity` (extra) | 4 pass, 0 fail |
| `tui-proxmox` (extra) | 38 pass, 0 fail |
| `bundle-api-mcp` (extra) | 6 pass, 0 fail |
| `docs-coverage` (extra) | 12 pass, **8 fail**: 4 edições em 2 idiomas, sem os manuais |

Depois do `typecheck` e dos testes, só uma frase do `openapi.ts` mudou; o
`service-api-openapi-explorer` rodou de novo sobre ela.

## Testes antigos ajustados

- `mcp-tools.test.ts`: quatro nomes na lista e contagem de 58 para 62.
- `proxmox-mcp-parity.test.ts`: listas de tools e de leituras, as chamadas dos
  commands novos e dois títulos que diziam "nine tools".
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: só as quatro tools entraram.

## Escolhas para conferir na revisão

- **401 com outro código.** O AC-016 pede `unauthorized`, mas a guarda do
  serviço responde `session_required` em todas as rotas. Mantive a guarda e o
  teste espera `session_required`. A tabela da spec precisa desse ajuste.
- **Confirmação no catálogo.** `guest stop`, `guest remove`,
  `snapshot rollback` e `snapshot remove` com `confirm: true` e sem a opção
  `confirm` certa recebem 400 `invalid_argument`, antes de consumir o plano.
  O plano sai sem ela. Isso muda a parada forçada da 0090, que antes só
  falhava dentro do command. A web atual já envia a opção.
- **Opções iguais no plano e na execução.** Quem planeja sem `confirm` precisa
  planejar de novo com o texto digitado. A web do lote 3 deve planejar já com
  a opção, como o diálogo da parada forçada.
- **Descrição iniciada por hífen.** A API e o MCP enviam `--description=...`,
  porque o parser recusa o valor separado. Na API a mudança vale para toda
  opção cujo valor comece com hífen.
- **502 só na rota nova.** O detalhe do guest, da 0090, segue com 503.
- **Token sem permissão** responde 403 `permission`, e o vmid inválido, 400.
- **`vmstate` e `description`** são recusados pela tool em `rollback` e
  `remove`, em vez de ignorados.

## Não conferido

- Nenhum servidor Proxmox real nem `pvesh` foi usado.
- `bun run validate`, a suíte inteira e os testes da web não foram rodados.
- O clone demorado pela API e pelo MCP HTTP não tem ensaio com espera real.
  A rota de operações já desliga o limite da requisição e responde 202 sem
  esperar o clone.

## Para os próximos lotes

- Web e TUI. As seis linhas novas de `shared/parity.ts` estão sem tecla: o
  lote da TUI deve preencher `key`. O teste do AC-027 confere a tela Proxmox
  nas duas superfícies, não cada ação dentro dela.
- Pela API, a descrição do snapshot aceita uma linha: o catálogo recusa quebra
  de linha em valor de opção. O formulário da web deve usar campo simples.
- Manuais das quatro edições nos dois idiomas.

## Dúvidas

Nenhuma que impeça a revisão.

## Revisão do orquestrador

Lote aceito em 25/12/2026. Rodei `bun run typecheck` (sem erros), nove
arquivos de teste de API, MCP e paridade (95 passando, 0 falhas) e o teste
da página Proxmox da web (19 passando), por causa da mudança na parada
forçada.

A tabela do AC-016 na spec passou a dizer `session_required`, o código que a
guarda do serviço já devolve em toda rota.
