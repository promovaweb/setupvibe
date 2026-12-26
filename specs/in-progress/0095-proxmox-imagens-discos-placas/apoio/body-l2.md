## O pedido

O lote 1 entregou o núcleo e a CLI da spec 0095: `proxmox image catalog`,
`proxmox image download`, `proxmox image remove`,
`proxmox guest disk add|remove` e `proxmox guest nic add|set|remove`. Este
lote liga a API do serviço e o MCP. Web, TUI e manuais ficam para os lotes
seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/spec.md`:
   AC-019 a AC-024, FR-007, FR-008, NFR-001 a NFR-003 e a seção 10.
2. `setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/relatorio-lote-1.md`.
3. O que a spec 0094 fez, que é o modelo:
   `setupvibe/shared/service/api/routes/proxmox.ts` (rotas `images` e
   `bridges`), `setupvibe/shared/service/api/openapi.ts`,
   `setupvibe/shared/service/api/operations/catalog.ts`,
   `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
   (`proxmox_images`, `proxmox_guest_create`, `proxmox_guest_config`) e os
   testes `setupvibe/shared/tests/proxmox-create-api.test.ts` e
   `proxmox-create-mcp.test.ts`.
4. `setupvibe/shared/proxmox/images.ts`, `guest-hardware.ts` e os oito
   commands novos em `setupvibe/shared/commands/proxmox.ts`, do lote 1.

## Tarefas deste lote

T019 a T024, T036 e T037 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-hardware-api.test.ts`
   (AC-019, AC-020, AC-021) e `shared/tests/proxmox-hardware-mcp.test.ts`
   (AC-022, AC-023, AC-024). Anote o RED no relatório antes do código.
2. T036, API:
   - `GET /api/v1/proxmox/:connection/image-catalog`: a mesma lista de
     `proxmox image catalog --json`, com `node`, `section` e `search` pela
     query. Nó que não existe é 404.
   - Erros no padrão das rotas vizinhas: 401 `session_required`, 404 para
     conexão que não existe, 502 com o `kind` do erro do Proxmox quando o
     servidor não responde. Use os códigos que as rotas vizinhas já
     devolvem; se o nome divergir da tabela de AC-021, siga o das rotas
     vizinhas e anote no relatório.
   - OpenAPI com a rota e o esquema do item do catálogo.
   - Catálogo de operações: aceitar `proxmox image download`,
     `proxmox image remove`, `proxmox guest disk add`,
     `proxmox guest disk remove`, `proxmox guest nic add`,
     `proxmox guest nic set` e `proxmox guest nic remove` em
     `POST /api/v1/operations`, com as opções de cada command, incluindo
     `--confirm` nos que pedem texto digitado e `--timeout`. Opção que o
     command não tem é recusada.
   - `shared/parity.ts`: a leitura e as sete operações.
3. T037, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_image_catalog` (connection, node, section, search): leitura.
   - `proxmox_image_manage` (connection, action `download` | `remove`;
     `download`: node, storage, url, filename, kind, checksum,
     checksum_algorithm, template, timeout; `remove`: volume, confirm;
     dry_run verdadeiro por padrão).
   - `proxmox_guest_disk` (connection, action `add` | `remove`, vmid;
     `add`: storage, size, bus, ssd, discard, path, no_backup, timeout;
     `remove`: disk, destroy, confirm; dry_run verdadeiro por padrão).
   - `proxmox_guest_nic` (connection, action `add` | `set` | `remove`,
     vmid, nic, bridge, vlan, firewall, model, ip, gateway; dry_run
     verdadeiro por padrão).
   Opção que não vale para a ação é recusada, não ignorada. As de escrita
   entram no modo `actions` do HTTP como as da spec 0094. Atualize a
   contagem de tools (de 74 para 78), os snapshots e os testes de paridade.
   Falha deixada pelo lote 1 em `proxmox-mcp-parity.test.ts` ou em
   `parity.test.ts` precisa sair.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/proxmox-hardware-api.test.ts` e
  `proxmox-hardware-mcp.test.ts` (novos)
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` e
  `setupvibe/shared/commands/proxmox.ts` quando a rota ou a tool precisar de
  uma função exportada; liste cada um no relatório
- testes e snapshots existentes que quebrarem (contagem de tools, OpenAPI,
  paridade): ajuste e liste cada um no relatório

Não toque em TUI, web, mockup, docs nem na spec. Se um teste de paridade da
TUI ou da web, ou a cobertura de documentação, reclamar das rotas e tools
novas, anote no relatório: os lotes 3 a 5 ligam essas partes. Se precisar
de outro arquivo, explique no relatório.

A máquina está com pouca memória livre: rode um teste por vez e não deixe
processo em segundo plano.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-hardware-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-hardware-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, `proxmox-images`, `proxmox-guest-hardware`,
`proxmox-api`, `proxmox-mcp-parity`, `proxmox-create-api`,
`proxmox-create-mcp`, `proxmox-jobs-api`, `proxmox-jobs-mcp`,
`mcp-stdio-parity`, `mcp-editions`, `mcp-tools`, `service-mcp-http`,
`service-mcp-tools`, `service-api-parity-ops`, `service-api-openapi`,
`parity` e `web/tests/modules/proxmox.test.tsx`, e registre o resultado de
cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, testes antigos ajustados, o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0095 (Proxmox imagens, discos e placas na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/relatorio-lote-2.md'
```
