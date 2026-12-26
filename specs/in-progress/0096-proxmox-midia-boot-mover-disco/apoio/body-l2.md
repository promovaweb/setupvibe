## O pedido

O lote 1 entregou o núcleo e a CLI da spec 0096: `proxmox guest media`,
`proxmox guest boot`, `proxmox guest disk move` e
`proxmox backup job run`. Este lote liga a API do serviço e o MCP. Web, TUI
e manuais ficam para os lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/spec.md`:
   AC-013 a AC-018, FR-005, FR-006, NFR-001 a NFR-003 e a seção 10.
2. `setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-1.md`.
3. O que a spec 0095 fez, que é o modelo:
   `setupvibe/shared/service/api/routes/proxmox.ts`,
   `setupvibe/shared/service/api/openapi.ts`,
   `setupvibe/shared/service/api/operations/catalog.ts`,
   `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
   (`proxmox_guest_disk`, `proxmox_guest_nic`, `proxmox_backup_job_action`)
   e os testes `setupvibe/shared/tests/proxmox-hardware-api.test.ts` e
   `proxmox-hardware-mcp.test.ts`.
4. `setupvibe/shared/proxmox/guest-media.ts`, `guest-hardware.ts`,
   `backup-jobs.ts` e os quatro commands novos em
   `setupvibe/shared/commands/proxmox.ts`, do lote 1.

## Tarefas deste lote

T013 a T018, T030 e T031 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-media-api.test.ts`
   (AC-013, AC-014, AC-015) e `shared/tests/proxmox-media-mcp.test.ts`
   (AC-016, AC-017, AC-018). Anote o RED no relatório antes do código.
2. T030, API:
   - Catálogo de operações: aceitar `proxmox guest media`,
     `proxmox guest boot` (só com `--order`; a leitura não é operação),
     `proxmox guest disk move` e `proxmox backup job run` em
     `POST /api/v1/operations`, com as opções de cada command, incluindo
     `--timeout`. Opção que o command não tem é recusada.
   - `bootOrder` no esquema do guest e no OpenAPI (o lote 1 pode já ter
     posto a linha; confira).
   - A leitura da ordem com os dispositivos (`proxmox guest boot` sem
     `--order`) precisa chegar à web: acrescente `bootDevices` ao detalhe
     do guest (`id`, `kind` e `label`, lista vazia em contêiner), pela
     mesma função do lote 1, e descreva no OpenAPI. Ajuste os testes que
     conferem o formato do guest.
   - Erros no padrão das rotas vizinhas: 400 `invalid_argument`, 401
     `session_required`, 404 `connection_not_found`.
   - `shared/parity.ts`: as quatro operações (a leitura da ordem de boot
     aponta para o detalhe do guest), sem `key`.
3. T031, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_guest_media` (connection, vmid, iso, eject, drive; dry_run
     verdadeiro por padrão).
   - `proxmox_guest_boot` (connection, vmid, order): sem `order` é leitura
     e não pede confirmação; com `order` é escrita, com dry_run verdadeiro
     por padrão.
   - `proxmox_guest_disk` ganha a ação `move` (disk, storage,
     delete_source, format, timeout).
   - `proxmox_backup_job_action` ganha a ação `run` (id, node, timeout).
   Execução com `dry_run` falso pede `confirm: true`, como nas outras
   tools. Opção que não vale para a ação é recusada, não ignorada. As de
   escrita entram no modo `actions` do HTTP como as da spec 0095. Atualize
   a contagem de tools (de 78 para 80), os snapshots e os testes de
   paridade. Falha deixada pelo lote 1 em `proxmox-mcp-parity.test.ts` ou
   em `parity.test.ts` precisa sair.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/proxmox-media-api.test.ts` e
  `proxmox-media-mcp.test.ts` (novos)
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` e
  `setupvibe/shared/commands/proxmox.ts` quando a rota ou a tool precisar de
  uma função exportada ou de um campo; liste cada um no relatório
- `setupvibe/web/src/lib/types.ts` e `web/tests/redesign-routes.json`, só
  se um teste de tipos do guest exigir o campo novo; liste no relatório
- testes e snapshots existentes que quebrarem (contagem de tools, OpenAPI,
  paridade, formato do guest): ajuste e liste cada um no relatório

Não toque em TUI, no resto da web, mockup, docs nem na spec. Se um teste de
paridade da TUI ou da web, ou a cobertura de documentação, reclamar das
operações e tools novas, anote no relatório: os lotes 3 a 5 ligam essas
partes.

A máquina está com pouca memória livre: rode um teste por vez e não deixe
processo em segundo plano.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-media-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-media-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, `proxmox-guest-media`, `proxmox-disk-move`,
`proxmox-job-run`, `proxmox-resources`, `proxmox-api`,
`proxmox-mcp-parity`, `proxmox-hardware-api`, `proxmox-hardware-mcp`,
`proxmox-jobs-api`, `proxmox-jobs-mcp`, `mcp-stdio-parity`, `mcp-editions`,
`mcp-tools`, `service-mcp-http`, `service-mcp-tools`,
`service-api-parity-ops`, `service-api-openapi`, `parity` e
`web/tests/modules/proxmox.test.tsx`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, testes antigos ajustados, o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0096 (Proxmox mídia, boot, mover disco e rodar agendamento na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-2.md'
```
