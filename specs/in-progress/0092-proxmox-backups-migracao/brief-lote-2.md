# Brief do lote 2 da spec 0092: API do serviço e MCP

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

- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.

## O pedido

A spec 0092 acrescenta backups, restauração e migração ao Proxmox. O lote 1
fez o núcleo e a CLI. Este lote liga a API do serviço e o MCP. Leia o
`relatorio-lote-1.md` da pasta da spec antes de começar.

## Leia antes

1. `setupvibe/specs/in-progress/0092-proxmox-backups-migracao/spec.md`:
   AC-015 a AC-020, AC-027, FR-006, FR-007, NFR-001 a NFR-003 e a seção 10.
2. O que a spec 0091 fez, que é o modelo:
   `setupvibe/shared/service/api/routes/proxmox.ts`,
   `setupvibe/shared/service/api/openapi.ts`,
   `setupvibe/shared/service/api/operations/catalog.ts` (com
   `TYPED_CONFIRMATION`), `setupvibe/shared/parity.ts`,
   `setupvibe/shared/mcp/tools.ts` e os testes
   `setupvibe/shared/tests/proxmox-lifecycle-api.test.ts` e
   `proxmox-lifecycle-mcp.test.ts`.
3. `setupvibe/shared/proxmox/backups.ts`, `migrate.ts` e os commands novos
   em `setupvibe/shared/commands/proxmox.ts`, do lote 1.

## Tarefas deste lote

T015 a T020, T027, T032 e T033 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em
   `shared/tests/proxmox-backups-api.test.ts` (AC-015, AC-016, AC-017) e
   `shared/tests/proxmox-backups-mcp.test.ts` (AC-018, AC-019, AC-020,
   AC-027). Anote o RED no relatório antes do código.
2. Ajuste do núcleo, com teste em `shared/tests/proxmox-backups.test.ts`:
   a restauração num ID livre envia `unique=1` (VM e contêiner), para a
   cópia não sair com o mesmo endereço MAC da original, e o plano diz isso.
   A restauração por cima de um guest existente não envia `unique`.
3. T032, API:
   - `GET /api/v1/proxmox/:connection/backups`, com os filtros `vmid` e
     `storage` na query string: a mesma lista de
     `proxmox backup list --json`. 404 `connection_not_found`; 400
     `invalid_argument` para `vmid` que não é número; 502 com o `kind` do
     erro do Proxmox quando o servidor não responde; 401 `session_required`
     sem autenticação.
   - OpenAPI com a rota nova e o esquema do backup.
   - Catálogo de operações: aceitar `proxmox backup create`,
     `proxmox backup remove`, `proxmox backup restore` e
     `proxmox guest migrate` em `POST /api/v1/operations`, sem limite de
     tempo da requisição, como o clone. `proxmox backup remove` só executa
     com `confirm` igual ao volume; `proxmox backup restore` com a opção
     `force` só executa com `confirm` igual ao `vmid` de destino. Sem
     `force`, a restauração não pede confirmação digitada. A recusa é 400
     `invalid_argument` antes de consumir o plano, como em
     `TYPED_CONFIRMATION`; a regra da restauração depende de uma opção e
     não de um argumento, então amplie a estrutura sem mudar o
     comportamento das quatro entradas que já existem.
   - `shared/parity.ts`: a leitura `proxmox backup list` e as quatro
     operações.
4. T033, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_backups` (connection, vmid, storage): leitura.
   - `proxmox_backup_action` (connection, action `create` | `remove`,
     vmid, volume, storage, mode, compress, notes, protected, timeout,
     dry_run verdadeiro por padrão, confirm; `remove` exige `confirm_name`
     igual ao volume). Opção que não vale para a ação é recusada, não
     ignorada.
   - `proxmox_backup_restore` (connection, volume, vmid, storage, force,
     timeout, dry_run verdadeiro por padrão, confirm; com `force` exige
     `confirm_name` igual ao vmid).
   - `proxmox_guest_migrate` (connection, vmid, target, with_local_disks,
     target_storage, timeout, dry_run verdadeiro por padrão, confirm).
   As de escrita entram no modo `actions` do HTTP como as da spec 0091.
   Atualize a contagem de tools (de 62 para 66), os snapshots e os testes
   de paridade.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/proxmox-backups-api.test.ts` e
  `proxmox-backups-mcp.test.ts` (novos)
- `setupvibe/shared/proxmox/backups.ts` e
  `setupvibe/shared/tests/proxmox-backups.test.ts`, para o `unique`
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
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backups-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backups-mcp.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-backups.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, `proxmox-api`, `proxmox-mcp-parity`,
`proxmox-lifecycle-api`, `proxmox-lifecycle-mcp`, `proxmox-migrate`,
`mcp-stdio-parity`, `mcp-editions`, `mcp-tools`, `service-mcp-http`,
`service-mcp-tools`, `service-api-parity-ops`, `service-api-openapi`,
`parity` e `web/tests/modules/proxmox.test.tsx`, e registre o resultado de
cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, testes antigos ajustados, o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 2 da 0092 (Proxmox backups, restauração e migração na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-2.md'
```
