# Relatório do lote 2 da spec 0092

API do serviço e MCP de backups, restauração e migração, mais o `unique=1` da
restauração num ID livre: T015 a T020, T027, T032 e T033. Os testes do lote
passam (13 na API, 15 no MCP e 46 no núcleo) e o typecheck sai com 0. Dos
outros testes que rodei, três arquivos falham só por falta de manual, que é do
lote 5.

## Para decidir na revisão

1. **Teclas da TUI.** As cinco linhas novas de `shared/parity.ts` estão sem
   `key`, porque o painel ainda não existe. O lote 4 preenche.
2. **Até os lotes 3 e 4, a tabela de paridade cita ações sem tela.** O teste
   do AC-027 confere que a rota web `/proxmox` está na tabela e que a tela
   `proxmox` existe na TUI, não que elas já mostram backups.
3. **`confirm_name` fora de lugar é recusado** em `proxmox_backup_action` com
   `create` e em `proxmox_backup_restore` sem `force`. Segui "opção que não
   vale para a ação é recusada". As tools da spec 0091 ignoram esse campo no
   `create` do snapshot.

## Arquivos

Criados:

- `shared/tests/proxmox-backups-api.test.ts` (AC-015 a AC-017, 13 casos)
- `shared/tests/proxmox-backups-mcp.test.ts` (AC-018 a AC-020 e AC-027, 15
  casos)

Alterados:

- `shared/proxmox/backups.ts`: `unique=1` na restauração num ID livre e o
  campo `unique` no plano.
- `shared/commands/proxmox.ts`: uma linha, "Network", no plano da restauração.
  Diz se a cópia recebe endereços MAC novos.
- `shared/service/api/routes/proxmox.ts`: a rota de backups e o esquema.
  `snapshotError` virou `readError` e a busca da conexão virou `requireNamed`,
  usadas pelas rotas de snapshots e de backups.
- `shared/service/api/openapi.ts`: resumo e descrição da rota, a tag `proxmox`
  e a regra do `confirm` em `POST /api/v1/operations`.
- `shared/service/api/operations/catalog.ts`: `TYPED_CONFIRMATION` aceita a
  posição do argumento, como antes, ou `{ option, when }`. As quatro entradas
  antigas não mudaram.
- `shared/parity.ts`: a leitura `proxmox backup list` e as quatro operações.
- `shared/mcp/tools.ts`: as quatro tools. O padrão do nome do armazenamento,
  que estava dentro do clone, virou uma constante comum.

O `brief-lote-2.md` aparece alterado no Git, mas a mudança não é minha.

## RED observado

Antes do código:

| Arquivo | Resultado | Motivo |
| --- | --- | --- |
| `proxmox-backups-api.test.ts` | 0 pass, 13 fail | rota inexistente (404) e commands fora do catálogo (403) |
| `proxmox-backups-mcp.test.ts` | 1 pass, 14 fail | tools e linhas da paridade ausentes |
| `proxmox-backups.test.ts` | 42 pass, 4 fail | sem `unique` no plano e na requisição |

O caso que já passava é "the four editions have the same five commands", do
AC-027: ele confere os commands do lote 1.

## Comandos e resultados

Última execução de cada um, um por vez:

| Comando | Resultado |
| --- | --- |
| `bun run typecheck` | sai com 0 |
| `proxmox-backups-api.test.ts` | 13 pass, 0 fail |
| `proxmox-backups-mcp.test.ts` | 15 pass, 0 fail |
| `proxmox-backups.test.ts` | 46 pass, 0 fail |
| `proxmox-api.test.ts` | 15 pass, 0 fail |
| `proxmox-mcp-parity.test.ts` | 10 pass, 0 fail |
| `proxmox-lifecycle-api.test.ts` | 10 pass, 0 fail |
| `proxmox-lifecycle-mcp.test.ts` | 14 pass, 0 fail |
| `proxmox-migrate.test.ts` | 16 pass, 0 fail |
| `mcp-stdio-parity.test.ts` | 6 pass, 0 fail |
| `mcp-editions.test.ts` | 17 pass, 0 fail |
| `mcp-tools.test.ts` | 20 pass, 0 fail |
| `service-mcp-http.test.ts` | 5 pass, 0 fail |
| `service-mcp-tools.test.ts` | 8 pass, 0 fail |
| `service-api-parity-ops.test.ts` | 12 pass, 0 fail |
| `service-api-openapi.test.ts` | 3 pass, 0 fail |
| `parity.test.ts` | 3 pass, 0 fail |
| `web/tests/modules/proxmox.test.tsx` | 19 pass, 0 fail |

Além da lista do brief:

| Comando | Resultado |
| --- | --- |
| `service-api-openapi-explorer.test.ts` | 6 pass, 0 fail |
| `service-api-parity.test.ts` | 4 pass, 0 fail |
| `service-openapi-cli.test.ts` | 4 pass, 0 fail |
| `docker-mcp-parity.test.ts` | 5 pass, 0 fail |
| `tailscale-service.test.ts` | 5 pass, 0 fail |
| `bundle-api-mcp.test.ts` | 6 pass, 0 fail |
| `docs-reference.test.ts` | 7 pass, 0 fail |
| `tui-proxmox-lifecycle.test.ts` | 38 pass, 0 fail |
| `web/tests/modules/proxmox-lifecycle.test.tsx` | 17 pass, 0 fail |
| `web/tests/api-explorer.test.tsx` | 7 pass, 0 fail |
| `docs-mcp-reference.test.ts` | 6 pass, **8 fail** |
| `docs-cli-reference.test.ts` | 20 pass, **8 fail** |
| `service-docs-chapter.test.ts` | 10 pass, **2 fail** |

As falhas, todas para o lote 5:

- `docs-mcp-reference.test.ts`: os `mcp.md` das quatro edições, em português e
  inglês, não citam as quatro tools novas.
- `docs-cli-reference.test.ts`: os mesmos manuais que já falhavam no lote 1.
- `service-docs-chapter.test.ts`: falham "toda rota /api/v1 registrada aparece
  no capítulo" e o caso do detector. A rota nova não está no capítulo 12. Não
  rodei este arquivo antes do lote nem abri o detalhe da falha.

## Testes antigos ajustados

- `mcp-tools.test.ts`: lista de tools e contagem, de 62 para 66.
- `proxmox-mcp-parity.test.ts`: lista de tools e de leituras, e as chamadas
  dos cinco commands novos. A falha deixada pelo lote 1 sumiu.
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: quatro entradas novas, sem
  mudança nas antigas.
- `proxmox-backups.test.ts`: quatro casos do lote 1 (três do AC-008 e um do
  AC-011) esperavam a requisição sem `unique`. Há um caso novo no AC-008.

## Comportamentos para os próximos lotes

- **Rota de backups.** Também responde 404 `not_found` para armazenamento
  desconhecido, 400 `usage` para o que não aceita backup, 403 `permission` sem
  privilégio e 502 `unreachable` para armazenamento parado. Um `vmid` vazio ou
  menor que 100 é 400 `invalid_argument`.
- **`force` sem `vmid`** na API é recusado na execução com 400
  `invalid_argument`. O plano é aceito pela rota, e quem o recusa é o command.
- **`--force` num ID livre** não substitui nada: envia `unique=1`, não envia
  `force`, e ainda pede a confirmação digitada.
- **Notas pela API** não aceitam quebra de linha, pela regra geral dos valores
  de opção. O campo da web deve ter uma linha só. A CLI e o MCP aceitam.
- **ID do plano e da execução.** Sem `vmid`, a API e o MCP calculam o próximo
  ID livre de novo na execução, e ele pode ser outro. A web e a TUI podem
  enviar o ID mostrado no plano.
- **`timeout` do `proxmox_backup_action`:** 1800 s em `create` e 120 s em
  `remove`, os padrões da CLI.

## Não conferido

- Nenhum servidor Proxmox real nem `pvesh` real. O efeito do `unique=1` no
  Proxmox não foi testado.
- `bun run validate`, `coverage`, `docs:coverage` e a suíte inteira.
- "Sem limite de tempo da requisição" não tem teste próprio: os commands novos
  passam pela mesma rota de operações do clone, que já desliga o limite, e a
  rota de backups usa a mesma função das outras leituras do Proxmox.

## Próximos lotes

- Lote 3 (web): seção Backups e diálogos, com a rota e as operações deste lote.
- Lote 4 (TUI): painel, ações e as teclas em `shared/parity.ts`.
- Lote 5 (docs): commands, tools, a rota no capítulo 12 e o `unique`.

## Revisão do orquestrador

Lote aceito em 25/12/2026. Rodei `bun run typecheck` (sem erros) e quinze
arquivos de teste de API, MCP, paridade, núcleo e das páginas Proxmox da web
juntos: 221 passando, 0 falhas. A mudança no `brief-lote-2.md` é minha: tirei
um título repetido.

O `confirm_name` recusado fora de lugar nas tools novas fica como está.
