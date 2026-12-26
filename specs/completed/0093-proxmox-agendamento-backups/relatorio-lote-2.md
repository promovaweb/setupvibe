# Relatório do lote 2 da spec 0093

T017 a T022, T034 e T035 estão implementadas: três rotas de leitura, quatro
operações e quatro tools (de 66 para 70). Todos os testes pedidos no brief
passam e o typecheck sai limpo. `docs-mcp-reference.test.ts` e
`docs:coverage` falham até o lote dos manuais. Nenhum Git, ClickUp ou edição
da spec foi feito.

## Arquivos

Criados:

- `shared/tests/proxmox-jobs-api.test.ts`: AC-017 (4 casos), AC-018 (5) e
  AC-019 (4).
- `shared/tests/proxmox-jobs-mcp.test.ts`: AC-020 (3), AC-021 (8) e
  AC-022 (3).

Os dois vieram da sessão interrompida. Conferi os casos contra os ACs e não
faltou nenhum. Mudei uma asserção (abaixo).

Alterados:

- `shared/service/api/routes/proxmox.ts`: as rotas `backup-jobs`,
  `backup-jobs/uncovered` (registrada antes) e `backup-jobs/:id`, com os
  esquemas.
- `shared/service/api/openapi.ts`: nomes e descrições das três rotas, e a
  confirmação digitada nova em `POST /api/v1/operations`.
- `shared/service/api/operations/catalog.ts`: confirmação de `job remove` e
  de `backup update` com `protected` falso.
- `shared/parity.ts`: três leituras e quatro operações, ainda sem tecla da
  TUI.
- `shared/mcp/tools.ts`: as quatro tools.
- `shared/proxmox/backup-jobs.ts`: só o `export` de `CLEARABLE`, usado pelo
  campo `clear` da tool.

## RED observado

Antes do código:

| Arquivo | Passam | Falham |
| --- | --- | --- |
| `proxmox-jobs-api.test.ts` | 0 | 13 |
| `proxmox-jobs-mcp.test.ts` | 0 | 14 |

## Comandos rodados

Última execução, depois da última mudança, um arquivo por vez:

| Comando | Passam | Falham |
| --- | --- | --- |
| `proxmox-jobs-api` | 13 | 0 |
| `proxmox-jobs-mcp` | 14 | 0 |
| `proxmox-backup-jobs` | 54 | 0 |
| `proxmox-backup-update` | 14 | 0 |
| `proxmox-mcp-parity` | 10 | 0 |
| `proxmox-api` | 15 | 0 |
| `proxmox-backups-api` | 13 | 0 |
| `proxmox-backups-mcp` | 15 | 0 |
| `proxmox-lifecycle-api` | 10 | 0 |
| `proxmox-lifecycle-mcp` | 14 | 0 |
| `mcp-stdio-parity` | 6 | 0 |
| `mcp-editions` | 17 | 0 |
| `mcp-tools` | 20 | 0 |
| `service-mcp-http` | 5 | 0 |
| `service-mcp-tools` | 8 | 0 |
| `service-api-parity-ops` | 12 | 0 |
| `service-api-openapi` | 3 | 0 |
| `parity` | 3 | 0 |
| `web/tests/modules/proxmox.test.tsx` | 19 | 0 |

`bun run typecheck`: sem erros.

Fora da lista do brief, também nessa última passada: `service-api-parity` 4,
`service-api-openapi-explorer` 6, `service-openapi-cli` 4 e
`docker-mcp-parity` 5, sem falha.

Rodados uma vez, antes do último ajuste (que só mexeu em
`proxmox-mcp-parity.test.ts`): `tui-proxmox` 38, `tui-proxmox-backups` 44,
`tui-proxmox-lifecycle` 38, `item-api-mcp` 2, `bundle-api-mcp` 6,
`qemu-rekey` 13, `migration` 8 e `cli-contracts` 4, sem falha.

Falhas que ficam para o lote dos manuais:

- `docs-mcp-reference.test.ts`: 6 passam, **8 falham**. O `mcp.md` das quatro
  edições, em pt-BR e em inglês, não tem as quatro tools.
- `bun run docs:coverage`: abaixo de 100%. Faltam os commands do lote 1; só li
  o fim da saída, com o bloco do GitHub.

## Testes ajustados

- `mcp-tools.test.ts`: contagem de 66 para 70 e os quatro nomes.
- `proxmox-mcp-parity.test.ts`: os quatro nomes, as duas leituras, as sete
  chamadas novas, e o parser simulado passou a aceitar `--opção=valor`. A
  falha de AC-018 deixada pelo lote 1 saiu.
- `mcp-stdio-parity.test.ts.snap`: só as quatro tools a mais.
- `proxmox-jobs-mcp.test.ts`: o id da criação agora é conferido com `toMatch`
  à parte. O `toMatchObject` do Bun trocava o id recebido pelo matcher e
  quebrava a comparação seguinte.

## Para o orquestrador conferir

- **Código do 404 de conexão**: é `connection_not_found`, como nas rotas de
  backups, e não o `not_found` da tabela de AC-019. O agendamento que não
  existe é `not_found`.
- **Código do 502**: é o `kind` do erro (`unreachable`), como nas rotas
  vizinhas, e não `proxmox_unreachable`.
- **Id impossível** (`a/b`, por exemplo) responde 400 `usage`, sem chamar o
  Proxmox.
- **`protected` falso na API**: o catálogo descartava toda opção `false`, o que
  apagaria o pedido de desproteger. Só em `proxmox backup update`,
  `protected` vai ao command como `true` ou `false`.
- **Notas vazias na API**: `notes` igual a `""` é aceito só em
  `proxmox backup update`, para apagar as notas. Nas demais opções o texto
  vazio continua recusado.
- **Mensagem da confirmação digitada**: agora diz "deletes data, cuts the
  power or takes a protection off", também nos commands das specs 0091 e
  0092.
- **`proxmox_backup_update` com `protected` falso** exige `confirm_name` mesmo
  quando o backup já está sem proteção, porque a tool decide pelo campo.
- **`all: false` e `keep_all: false`** em `create` e `update` valem como não
  enviados. Em `remove`, são recusados.

## Não conferido

- Servidor Proxmox real, `pvesh` e um cliente MCP externo.
- `bun run validate` e a suíte inteira.

## Para os próximos lotes

- Lote 3 (web): a API recusa quebra de linha e mais de 1.024 caracteres em
  qualquer opção, o que inclui `notes` e `notes-template`. É o limite que já
  existia. Um campo de notas com várias linhas exige mudar o catálogo.
- Lote 4 (TUI): as teclas das sete ações novas em `shared/parity.ts`, hoje
  `undefined`.
- Lote 5 (manuais): `mcp.md` das quatro edições e os commands em
  `docs:coverage`.

Nenhuma dúvida impede a revisão.
