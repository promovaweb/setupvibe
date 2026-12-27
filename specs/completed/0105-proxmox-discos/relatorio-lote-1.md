# Relatório do lote 1: discos e pools do Proxmox na CLI

Data: 27/12/2026. Tarefas T001 a T011 e T024 a T026.

**Resultado:** módulo e commands prontos. Os 82 casos do lote passam e o
typecheck sai limpo. Na regressão, um teste falha: a paridade MCP, que cobra as
tools dos 8 commands novos e fica para o lote do MCP.

## Pontos que pedem leitura do orquestrador

1. **O `wipe` só executa por conexão local.** A rota `wipedisk` não declara
   permissão no Proxmox, e a API recusa todo token, inclusive os de `root@pam`.
   Pela API, o `--dry-run` mostra o plano com a linha `Not from here` e a
   execução é recusada. A spec (AC-006) não distingue as conexões: vale
   registrar isso nela.
2. **`mirror1`, `raidz-a`, `spare1`, `draid1` e `log` são recusados como nome
   de pool ZFS**, porque o ZFS reserva esses nomes. A spec não citava.
3. **Nome repetido em outro node também é recusado** quando já existe storage
   com ele. O Proxmox aceitaria somar o node a um storage restrito, uso comum
   para migração. Segui a regra do brief.
4. **`--raid single` com dois ou mais discos é recusado.** O Proxmox aceita só
   um disco nesse nível. Com vários discos e sem `--raid`, o command pede o nível.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/proxmox/disks.ts` | novo: leituras, proteções, planos e execuções |
| `shared/commands/proxmox.ts` | grupo `disk` e subgrupo `disk pool`; `Change` ganhou `typedOption`, para a confirmação vir de `--confirm-name` |
| `shared/proxmox/storage.ts` | a consulta de `guestsHidden` virou `lacksPrivilege(transport, path, privilege)`; as duas e `HIDDEN_GUESTS` passaram a ser exportadas, sem mudança de comportamento |
| `shared/tests/proxmox-disks.test.ts` | novo: AC-001 a AC-004, 25 casos |
| `shared/tests/proxmox-disks-write.test.ts` | novo: AC-005 a AC-011, 57 casos |

`resources.ts`, `connections.ts`, `transport.ts`, o roteador e o `catalog.ts`
não mudaram. Nenhum teste antigo foi ajustado.

## RED observado

Antes de existir o módulo e os commands:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-disks.test.ts` | 0 pass, 25 fail |
| `proxmox-disks-write.test.ts` | 0 pass, 57 fail |

As falhas vieram do parser, que não conhecia o command nem as opções. Depois do
RED, corrigi dois erros no teste de leitura: a maiúscula de `No disk` numa
regex e um tipo (`number` por `ExitCode`).

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/proxmox-disks.test.ts` (última execução) | 25 pass, 0 fail, 107 expects |
| `bun test shared/tests/proxmox-disks-write.test.ts` (última execução) | 57 pass, 0 fail, 251 expects |
| `bun run typecheck` (última execução) | saída 0 |
| `bun test shared/tests/cli-contracts.test.ts` | 4 pass, 0 fail |
| `bun test shared/tests/help-examples-edition.test.ts` | 3 pass, 0 fail |
| `bun test shared/tests/parity.test.ts` | 3 pass, 0 fail |
| `bun test shared/tests/service-api-parity-ops.test.ts` | 12 pass, 0 fail |
| `bun test shared/tests/tui-proxmox.test.ts` | 38 pass, 0 fail |
| `bun test shared/tests/proxmox-` (65 arquivos, com os dois do lote) | 1415 pass, 1 fail |

A falha é em `proxmox-mcp-parity.test.ts` (10 casos, 1 falha), "AC-018 every
leaf command of proxmox is behind a tool": faltam `disk list`, `show`, `init`,
`wipe` e `disk pool list`, `show`, `create`, `remove`.

Casos por arquivo na regressão, todos sem falha, salvo o citado:

| Arquivo (`proxmox-…`) | Casos | Arquivo (`proxmox-…`) | Casos |
| --- | --- | --- | --- |
| `access-api` | 20 | `firewall-write` | 45 |
| `access-mcp` | 15 | `guest-config` | 22 |
| `access` | 18 | `guest-create` | 44 |
| `access-write` | 47 | `guest-hardware` | 45 |
| `actions` | 13 | `guest-media` | 29 |
| `api` | 15 | `hardware-api` | 14 |
| `backup-jobs` | 54 | `hardware-mcp` | 15 |
| `backups-api` | 13 | `images` | 41 |
| `backups-mcp` | 15 | `job-run` | 23 |
| `backups` | 46 | `jobs-api` | 13 |
| `backup-update` | 14 | `jobs-mcp` | 14 |
| `cloudinit-api` | 17 | `lifecycle-api` | 10 |
| `cloudinit-drive` | 24 | `lifecycle-mcp` | 14 |
| `cloudinit-mcp` | 14 | `lifecycle` | 21 |
| `cloudinit` | 39 | `mcp-parity` | 10 (1 falha) |
| `cluster-api` | 17 | `media-api` | 14 |
| `cluster-mcp` | 14 | `media-mcp` | 14 |
| `cluster` | 14 | `migrate` | 16 |
| `cluster-write` | 35 | `network-api` | 19 |
| `connections` | 12 | `network-mcp` | 17 |
| `console-api` | 10 | `network` | 22 |
| `console-attach` | 23 | `network-write` | 46 |
| `console-mcp` | 11 | `resources` | 14 |
| `console` | 12 | `snapshots` | 27 |
| `create-api` | 14 | `storage-api` | 22 |
| `create-mcp` | 15 | `storage-mcp` | 13 |
| `disk-move` | 13 | `storage` | 14 |
| `files-api` | 21 | `storage-write` | 35 |
| `files-mcp` | 14 | `transport` | 14 |
| `files` | 15 | `disks` | 25 |
| `files-write` | 32 | `disks-write` | 57 |
| `firewall-api` | 15 | `firewall-mcp` | 13 |
| `firewall` | 23 | | |

## Desvios do brief na execução

- Em várias rodadas de leitura mandei mais de uma chamada de ferramenta na
  mesma resposta, e uma vez encadeei comandos. Nada travou.
- A regressão `proxmox-*` rodou num comando só, com contagem por arquivo no
  JUnit, em vez de um comando por arquivo.
- A última execução dos dois testes e do typecheck rodou em paralelo, em
  segundo plano dentro de um comando, por instrução do sistema da sessão.
- Os arquivos temporários ficaram no scratchpad da sessão, fora do repositório.

## Fontes do Proxmox consultadas

Repositório público `proxmox/pve-storage`, branch `master`: `Diskmanage.pm`,
`API2/Disks.pm`, `API2/Disks/{LVM,LVMThin,ZFS,Directory}.pm`,
`API2/Storage/Config.pm` e `LVMPlugin.pm`. O `API2/Disks.pm` e o
`Diskmanage.pm` da `stable-8` foram vistos só por busca de trechos. Também
`RPCEnvironment.pm` (`pve-access-control`, `master`) e `DiskList.js`
(`proxmox-widget-toolkit`, `master`).

| Operação | Rota | Privilégio |
| --- | --- | --- |
| Listar discos | `GET disks/list` | `Sys.Audit` em `/` ou no node |
| SMART | `GET disks/smart` | `Sys.Audit` em `/` |
| Ler pools | `GET disks/{lvm,lvmthin,zfs,directory}` | `Sys.Audit` em `/` |
| GPT | `POST disks/initgpt` | `Sys.Modify` em `/` |
| Limpar | `PUT disks/wipedisk` | só `root@pam`, sem token |
| Criar pool | `POST disks/<tipo>` | `Sys.Modify` em `/`; com storage, também `Datastore.Allocate` em `/storage` |
| Remover pool | `DELETE disks/<tipo>/<nome>` | `Sys.Modify` em `/`; com `cleanup-config`, também `Datastore.Allocate` |

O que a fonte mostrou e o código segue:

- `wearout` é o que **resta** de vida. O campo aqui é `wearoutUsedPercent`, o
  que já foi gasto, a mesma conta da interface web do Proxmox.
- O `PUT wipedisk` devolve uma tarefa, e o módulo a acompanha.
- O SMART da lista pode demorar. Se passar do limite, a lista é lida de novo
  sem ele, com aviso.
- O Proxmox não informa o disco de um diretório nem o ponto de montagem dos
  discos. O disco do diretório só aparece quando um único serve, com
  `disksInferred: true`.
- `cleanup-config` não tira storage sobre um dataset (`tank/vm`). O plano avisa.

## Proteções além do pedido

- Disco entregue inteiro a uma máquina (`scsi1: /dev/disk/by-id/...`) é
  recusado em `init`, `wipe` e `pool create`. O Proxmox não mostra esse uso.
- `pool remove` também recusa por disco de snapshot, por caminho direto no pool,
  por configuração ilegível e por token sem `VM.Audit` ou `Datastore.Audit`.
- O pool do sistema (`pve`, `rpool` ou que divide disco com ele) nunca é
  removido, inclusive o `local-lvm` padrão.
- Swap, LUKS, Btrfs e RAID contam como em uso no `wipe`. LVM e ZFS antigos só
  são restos quando todos os pools do node foram lidos e identificados.
- Disco reaproveitado que ainda tem partição EFI ou `BIOS boot` conta como do
  sistema e não pode ser limpo por aqui, como pede o brief.

## O que não foi conferido

- Nada rodou contra um servidor Proxmox real nem com `pvesh` real.
- `bun run validate` e `docs:coverage` não foram rodados.
- Os textos de tela não foram vistos num terminal, só pelos testes.
- Entre a releitura do disco e a escrita há um intervalo que a API não permite
  fechar.

## Para os próximos lotes

- API, MCP (a falha acima), TUI, web e manuais dos 8 commands.
- As funções `run*` recebem o plano aceito em `shown`: quem chamar pela API ou
  pelo MCP precisa passá-lo, porque sem ele não há comparação de serial. `wipe`
  e `pool remove` já exigem `confirm` dentro do módulo.

## Dúvidas

1. O nome igual em outro node deve ser liberado para ZFS e LVM-thin?
2. A recusa de remover o `local-lvm` padrão é desejada?
