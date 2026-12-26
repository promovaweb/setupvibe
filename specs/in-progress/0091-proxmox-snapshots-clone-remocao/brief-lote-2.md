# Brief do lote 2 da spec 0091: API do serviço e MCP

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Rode um comando simples por vez, sem laços nem arrays do shell.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos
  comandos de teste.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Código, nomes e comentários em inglês, no padrão dos arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o `pvesh`, o `service.db`
  real, o cofre real nem a pasta `~/.setupvibe` real.

## O pedido

A spec 0091 acrescenta snapshots, clone e remoção ao Proxmox. O lote 1 fez
o núcleo e a CLI. Este lote liga a API do serviço e o MCP. Leia o
`relatorio-lote-1.md` da pasta da spec antes de começar.

## Leia antes

1. `setupvibe/specs/in-progress/0091-proxmox-snapshots-clone-remocao/spec.md`:
   AC-015 a AC-020, AC-027, FR-007, FR-008, NFR-001 a NFR-003 e a seção 10.
2. O que a spec 0090 fez, que é o modelo:
   `setupvibe/shared/service/api/routes/proxmox.ts`,
   `setupvibe/shared/service/api/openapi.ts`,
   `setupvibe/shared/service/api/operations/catalog.ts` (lista
   `MACHINE_COMMANDS` e as regras do que cada operação exige),
   `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts` e os testes
   `setupvibe/shared/tests/proxmox-api.test.ts` e
   `proxmox-mcp-parity.test.ts`.
3. `setupvibe/shared/proxmox/snapshots.ts`, `lifecycle.ts` e os commands
   novos em `setupvibe/shared/commands/proxmox.ts`, do lote 1.

## Tarefas deste lote

T015 a T020, T027, T032 e T033 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em
   `shared/tests/proxmox-lifecycle-api.test.ts` (AC-015, AC-016, AC-017) e
   `shared/tests/proxmox-lifecycle-mcp.test.ts` (AC-018, AC-019, AC-020,
   AC-027). Anote o RED no relatório antes do código.
2. T032, API:
   - `GET /api/v1/proxmox/:connection/guests/:vmid/snapshots`: a mesma
     lista de `proxmox snapshot list <vmid> --json`. 404 com
     `connection_not_found` ou `guest_not_found`; 502 com o `kind` do
     erro do Proxmox quando o servidor não responde; 401 sem autenticação.
   - OpenAPI com a rota nova e o esquema do snapshot.
   - Catálogo de operações: aceitar `proxmox snapshot create`,
     `proxmox snapshot rollback`, `proxmox snapshot remove`,
     `proxmox guest clone` e `proxmox guest remove` em
     `POST /api/v1/operations`. O rollback e as duas remoções só executam
     com a confirmação (o nome do snapshot ou o vmid), como a parada
     forçada da spec 0090. O clone roda com o tempo da requisição sem
     limite, como as ações de energia.
   - `shared/parity.ts`: a leitura `proxmox snapshot list` e as cinco
     operações.
3. T033, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_snapshots` (connection, vmid): leitura.
   - `proxmox_snapshot_action` (connection, vmid, action `create` |
     `rollback` | `remove`, name, description, vmstate, timeout, dry_run
     verdadeiro por padrão, confirm; `rollback` e `remove` exigem
     `confirm_name` igual ao nome do snapshot).
   - `proxmox_guest_clone` (connection, vmid, name, newid, mode `full` |
     `linked`, target, storage, timeout, dry_run verdadeiro por padrão,
     confirm).
   - `proxmox_guest_remove` (connection, vmid, purge, timeout, dry_run
     verdadeiro por padrão, confirm, `confirm_name` igual ao vmid).
   As de escrita entram no modo `actions` do HTTP como as da spec 0090.
   Atualize a contagem de tools (de 58 para 62), os snapshots e os testes
   de paridade.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/proxmox-lifecycle-api.test.ts` e
  `proxmox-lifecycle-mcp.test.ts` (novos)
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` e
  `setupvibe/shared/commands/proxmox.ts` quando a rota ou a tool precisar de
  uma função exportada; liste cada um no relatório
- testes e snapshots existentes que quebrarem (contagem de tools, OpenAPI,
  paridade): ajuste e liste cada um no relatório

Não toque em TUI, web, mockup, docs nem na spec. Se um teste de paridade da
TUI ou da web, ou a cobertura de documentação, reclamar das rotas e tools
novas, anote no relatório: os lotes 3 a 5 ligam essas partes. Se precisar
de outro arquivo, pare e explique.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-lifecycle-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-lifecycle-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, `proxmox-api`, `proxmox-mcp-parity`,
`proxmox-snapshots`, `proxmox-lifecycle`, `mcp-stdio-parity`, `mcp-editions`,
`mcp-tools`, `service-mcp-http`, `service-mcp-tools`,
`service-api-parity-ops` e `parity`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0091-proxmox-snapshots-clone-remocao/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, testes antigos ajustados, o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 2 da 0091 (Proxmox snapshots, clone e remoção na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0091-proxmox-snapshots-clone-remocao/relatorio-lote-2.md'
```
