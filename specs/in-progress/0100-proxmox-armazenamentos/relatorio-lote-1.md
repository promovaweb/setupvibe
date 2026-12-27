# Relatório do lote 1: armazenamentos do Proxmox no núcleo e na CLI

Entrega T001 a T011 e T024 a T026. Os 44 casos novos passam e o `typecheck`
sai com 0. Um teste antigo falha: `proxmox-mcp-parity.test.ts` cobra uma tool
MCP para cada command, e os cinco commands novos ainda não têm. Fica para o
lote do MCP, que este brief proíbe tocar.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/proxmox/storage.ts` | Novo. Leituras, plano e execução de create, set e remove, regras por tipo e máscara de segredos. |
| `shared/proxmox/backup-jobs.ts` | Só o `export` de `retentionOf`, com comentário. |
| `shared/commands/proxmox.ts` | `storage list`, `show`, `create`, `set` e `remove`. `secretFrom` passou a servir também a `--password-*`. A descrição do `storage` cita os subcommands. |
| `shared/tests/proxmox-storage.test.ts` | Novo, 14 casos (AC-001 a AC-004). |
| `shared/tests/proxmox-storage-write.test.ts` | Novo, 30 casos (AC-005 a AC-011). |

O roteador, o `catalog.ts`, os testes antigos e os snapshots ficaram como
estavam: o parser já aceita `run` com `subcommands`. `specs.md` já estava
alterado antes do lote e não é meu.

## RED

| Arquivo | Antes do código |
| --- | --- |
| `proxmox-storage.test.ts` | 1 passou, 13 falharam |
| `proxmox-storage-write.test.ts` | 0 passou, 30 falharam |

O caso que já passava é o que protege o `proxmox storage` sem subcommand.
Depois do RED, acrescentei afirmações a casos existentes (`--type` no `set`,
armazenamento desligado e nó offline), ajustei o texto esperado de um aviso
("Could not be read") e corrigi um tipo no auxiliar dos testes.

## Verificações

Cada arquivo rodou no próprio processo `bun test`, com `TMPDIR` em
`~/.cache/tmp`. A lista completa foi rodada por um script Node, um arquivo por
vez. A última rodada dos dois testes novos, do `typecheck` e do
`proxmox-mcp-parity` foi feita com os quatro ao mesmo tempo.

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/proxmox-storage.test.ts` | 14 passaram, 0 falharam |
| `bun test shared/tests/proxmox-storage-write.test.ts` | 30 passaram, 0 falharam |
| `bun run typecheck` | saída 0 |
| `proxmox-mcp-parity.test.ts` | 9 passaram, **1 falhou**: AC-018, faltam tools para `storage create`, `list`, `remove`, `set` e `show` |
| `cli-contracts.test.ts` | 4 passaram |
| `help-examples-edition.test.ts` | 3 passaram |
| `parity.test.ts` | 3 passaram |
| `service-api-parity-ops.test.ts` | 12 passaram |
| `tui-proxmox.test.ts` | 38 passaram |

Os demais `proxmox-*.test.ts` passaram sem falha: actions 13, api 15,
backup-jobs 54, backup-update 14, backups 46, backups-api 13, backups-mcp 15,
cloudinit 39, cloudinit-api 17, cloudinit-drive 24, cloudinit-mcp 14,
connections 12, console 12, console-api 10, console-attach 23, console-mcp 11,
create-api 14, create-mcp 15, disk-move 13, guest-config 22, guest-create 44,
guest-hardware 45, guest-media 29, hardware-api 14, hardware-mcp 15, images 41,
job-run 23, jobs-api 13, jobs-mcp 14, lifecycle 21, lifecycle-api 10,
lifecycle-mcp 14, media-api 14, media-mcp 14, migrate 16, network 22,
network-api 19, network-mcp 17, network-write 46, resources 14, snapshots 27 e
transport 14.

Essa lista rodou antes do último ajuste em `storage.ts` (desligado e nó
offline). Depois dele repeti os dois testes novos, o `proxmox-mcp-parity` e o
`typecheck`. `bun run validate` e `docs:coverage` não foram rodados.

## Conferido nos fontes do Proxmox

Li os fontes públicos da `master` de `pve-storage`, `pve-common` e
`pve-manager`.

- **Conteúdos, padrão e campos fixos por tipo**: vêm dos plugins de cada tipo.
- **Privilégios**: listar pede `Datastore.Audit` ou `Datastore.AllocateSpace`
  em `/storage/<id>`. Ler um só (`GET /storage/<id>`), criar, alterar e remover
  pedem `Datastore.Allocate`. Os jobs de backup pedem `Sys.Audit`.
- O `show` lê da lista, que traz os mesmos campos e o `digest`, para funcionar
  com `Datastore.Audit`.
- A lista omite sem erro o que o token não pode ver. Como `local` sempre existe,
  lista vazia vira "permissão negada" com o privilégio que falta.
- A senha nunca volta na leitura. `encryption-key` volta, e só sai como
  `hasEncryptionKey`.

## Escolhas que pedem conferência

1. **`hasPassword` é inferido.** O Proxmox não informa se há senha gravada.
   Vale `true` para todo PBS e para CIFS com usuário.
2. **Conexão local não aceita senha.** O `pvesh` só a recebe como argumento,
   visível no `ps` e no registro do `sudo`. A recusa vem antes da escrita e
   indica uma conexão pela API. O `pvesm` lê a senha do stdin e serviria, com
   mudança em `transport.ts`.
3. **`system` vale só para `local`.** A API não diz com segurança qual
   armazenamento guarda o disco raiz do nó, então `local-lvm` não é marcado.
   Os discos de máquinas o protegem da remoção. `local` também não pode ser
   limitado a alguns nós.
4. **`--force` também é pedido** quando `--nodes` tira o armazenamento do nó de
   uma máquina ligada, e quando a configuração de alguma máquina não pôde ser
   lida.
5. **Remoção recusada** também com disco desanexado (`unused`) ou configuração
   de máquina ilegível.
6. **Senha dentro de `--mount-options`** é recusada, sem repetir o valor.
7. **Tipo `other`** só é lido: `set` e `remove` recusam.

## Diferenças em relação à spec

- `--fingerprint AA:BB`, do exemplo do AC-006, é inválido no Proxmox, que exige
  32 pares. Os testes usam o valor completo.
- O nome precisa de dois caracteres ou mais e termina em letra ou número. O `x`
  dos exemplos seria recusado, e os testes usam `xx`.

## Não conferido

- Nenhum servidor Proxmox real, `pvesh` real nem PBS foi usado. A ativação do
  armazenamento, as mensagens reais de erro e o comportamento por versão
  instalada ficam para o ensaio.
- A `master` pode diferir da versão instalada. O conteúdo `import` só existe em
  versões mais novas, e o erro do Proxmox aparece inteiro nas antigas.

## Para os próximos lotes

- API do serviço, tools MCP (resolve o teste que falha), web, TUI e manuais.
- No catálogo de operações: opções que aceitam texto vazio (`--nodes`,
  `--mount-options`, `--namespace`, `--prune-backups`, `--domain`,
  `--fingerprint`), listas com vírgula (`--content`, `--nodes`) e a senha, que
  hoje só tem caminho pela CLI.

## Dúvidas

1. `--password-stdin valor` (com espaço) é recusado, mas o parser responde
   `Too many arguments ... : valor` e **repete o texto digitado**. Vi isso
   rodando o command. O `--token-stdin` usa o mesmo parser. A correção é em
   `shared/core/cli/parser.ts`, fora dos arquivos permitidos.
   `--password valor`, `--password=valor` e `--password-stdin=valor` não
   repetem.
2. A ajuda mostra `proxmox storage <subcommand>` como obrigatório, embora o
   command funcione sozinho. Vem de `help.ts`, também fora do lote.
