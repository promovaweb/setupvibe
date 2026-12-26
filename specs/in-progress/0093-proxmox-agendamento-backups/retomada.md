# Retomada da spec 0093

Parada em 26/12/2026 para reiniciar o computador, a pedido do Luiz.

## Onde parou

- Lote 1 (núcleo e CLI): aceito e commitado em `b57516eb`. Tarefas T001 a
  T016 e T030 a T033 fechadas.
- Lote 2 (API e MCP): interrompido no começo. O subagente só escreveu os
  testes RED `shared/tests/proxmox-jobs-api.test.ts` e
  `shared/tests/proxmox-jobs-mcp.test.ts`, que ficaram no disco sem commit e
  ainda não foram revisados. Nenhuma rota, tool ou entrada de catálogo foi
  escrita.
- Lotes 3 (web), 4 (TUI) e 5 (manuais): não começaram.

## Como retomar

1. Abrir de novo o subagente do lote 2 com `brief-lote-2.md`, avisando que
   os dois arquivos de teste RED já existem e devem ser conferidos e
   completados.
2. Seguir com os lotes 3, 4 e 5, um por vez, escrevendo o brief de cada um
   a partir dos briefs da spec 0092 em
   `specs/completed/0092-proxmox-backups-migracao/`.
3. Fechar com `bun run validate`, `bun run coverage`, `bun run docs:coverage`,
   gates, release `v2.0.0-dev.107` e a versão seguinte do Hub.

## Estado conhecido

- `proxmox-mcp-parity.test.ts` falha em um caso até o lote 2 registrar as
  quatro tools.
- Os commits `ead3e6b5` e `b57516eb` estão só na máquina, sem push.
- Scripts de apoio do orquestrador em `apoio/` (cópia de `~/.cache/tmp/`): `spec93.mjs`,
  `mark93.mjs` e `evid93.mjs`.
- ClickUp: tarefa `17tr6jhmp02`.
