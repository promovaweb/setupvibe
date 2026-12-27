# Relatório do lote 1 — spec 0107 (Proxmox: histórico de uso, núcleo e CLI)

Tarefas T001 a T011 e T024 a T026 feitas. Os testes do lote e o typecheck
passam. Um teste antigo falha: `proxmox-mcp-parity.test.ts` cobra a tool dos
cinco commands novos, que é do lote 2.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/proxmox/metrics.ts` | novo: leitura, resumo, tendência, redução, consumidores e previsão |
| `shared/commands/proxmox.ts` | grupo `proxmox metrics` (`node`, `guest`, `storage`, `top`, `forecast`), ligado depois de `disk` |
| `shared/tests/proxmox-metrics.test.ts` | novo: AC-001 a AC-004 |
| `shared/tests/proxmox-metrics-analysis.test.ts` | novo: AC-005 a AC-011 |

`resources.ts`, `connections.ts`, `storage.ts`, `transport.ts`, o roteador e o
catálogo de operações não mudaram. Nenhum teste antigo foi ajustado.

## RED observado

| Arquivo | Antes do código |
| --- | --- |
| `proxmox-metrics.test.ts` | 0 pass, 31 fail: o command `metrics` não existia (saída 2) |
| `proxmox-metrics-analysis.test.ts` | 0 pass, 1 fail, 1 error: `Cannot find module '../proxmox/metrics'` |

No segundo arquivo o RED é do arquivo inteiro, não caso a caso.

## Verificações

Última execução de cada arquivo, um comando por arquivo:

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/proxmox-metrics.test.ts` | 31 pass, 0 fail, 153 expects |
| `bun test shared/tests/proxmox-metrics-analysis.test.ts` | 41 pass, 0 fail, 197 expects |
| `bun run typecheck` | sem erros |
| `cli-contracts.test.ts` | 4 pass, 0 fail |
| `help-examples-edition.test.ts` | 3 pass, 0 fail |
| `parity.test.ts` | 3 pass, 0 fail |
| `service-api-parity-ops.test.ts` | 12 pass, 0 fail |
| `tui-proxmox.test.ts` | 38 pass, 0 fail |
| `proxmox-mcp-parity.test.ts` | **9 pass, 1 fail** |

A falha é `AC-018 every leaf command of proxmox is behind a tool`: faltam
`proxmox metrics forecast`, `guest`, `node`, `storage` e `top`.

Os outros `proxmox-*.test.ts`, todos com 0 fail (número de pass):

| Arquivos | Pass |
| --- | --- |
| `access-api`, `access-mcp`, `access`, `access-write` | 20, 15, 18, 47 |
| `actions`, `api`, `connections`, `resources`, `transport` | 13, 15, 12, 14, 14 |
| `backup-jobs`, `backups-api`, `backups-mcp`, `backups`, `backup-update` | 54, 13, 15, 46, 14 |
| `cloudinit-api`, `cloudinit-drive`, `cloudinit-mcp`, `cloudinit` | 17, 24, 14, 39 |
| `cluster-api`, `cluster-mcp`, `cluster`, `cluster-write` | 17, 14, 14, 35 |
| `console-api`, `console-attach`, `console-mcp`, `console` | 10, 23, 11, 12 |
| `create-api`, `create-mcp`, `disk-move` | 14, 15, 13 |
| `disks-api`, `disks-mcp`, `disks`, `disks-write` | 19, 16, 25, 61 |
| `files-api`, `files-mcp`, `files`, `files-write` | 21, 14, 15, 32 |
| `firewall-api`, `firewall-mcp`, `firewall`, `firewall-write` | 15, 13, 23, 45 |
| `guest-config`, `guest-create`, `guest-hardware`, `guest-media` | 22, 44, 45, 29 |
| `hardware-api`, `hardware-mcp`, `images`, `job-run` | 14, 15, 41, 23 |
| `jobs-api`, `jobs-mcp`, `lifecycle-api`, `lifecycle-mcp`, `lifecycle` | 13, 14, 10, 14, 21 |
| `media-api`, `media-mcp`, `migrate`, `snapshots` | 14, 14, 16, 27 |
| `network-api`, `network-mcp`, `network`, `network-write` | 19, 17, 22, 46 |
| `node-api`, `node-mcp`, `node`, `node-write` | 16, 13, 19, 28 |
| `storage-api`, `storage-mcp`, `storage`, `storage-write` | 22, 13, 14, 35 |

Também li a saída para pessoas de `node`, `guest`, `top` e `forecast` com
dados falsos, por `bun -e`, sem criar arquivo.

## Conferido nos fontes do Proxmox

Lidos pela rede: `pve-cluster` (`PVE/RRD.pm` na `master` e na
`stable-bookworm`, e `pmxcfs/status.c`), `pve-manager` (`PVE/API2/Nodes.pm` e
`PVE/Service/pvestatd.pm`), `qemu-server` (`Qemu.pm`), `pve-container`
(`LXC.pm`) e `pve-storage` (`Storage/Status.pm`).

| Leitura | Rota | Privilégio e caminho |
| --- | --- | --- |
| nó | `/nodes/{node}/rrddata` | `Sys.Audit` em `/nodes/{node}` |
| VM | `/nodes/{node}/qemu/{vmid}/rrddata` | `VM.Audit` em `/vms/{vmid}` |
| contêiner | `/nodes/{node}/lxc/{vmid}/rrddata` | `VM.Audit` em `/vms/{vmid}` |
| armazenamento | `/nodes/{node}/storage/{storage}/rrddata` | `Datastore.Audit` ou `Datastore.AllocateSpace` em `/storage/{storage}` |

`/nodes` e `/cluster/resources`, já usados pelo módulo, vêm antes de cada
leitura. Os privilégios dessas duas rotas não foram conferidos neste lote.

- **Campos usados**: os mesmos nomes nas versões 8 e 9. Nó: `cpu`, `iowait`,
  `loadavg`, `memused`/`memtotal`, `swapused`/`swaptotal`,
  `rootused`/`roottotal`, `netin`, `netout`. Guest: `cpu`, `mem`/`maxmem`,
  `disk`/`maxdisk`, `netin`, `netout`, `diskread`, `diskwrite`.
  Armazenamento: `used`/`total`. O nó não tem leitura e escrita de disco.
- **Só na versão 9**: pressão (`pressurecpusome`, `pressureiosome`,
  `pressureiofull`, `pressurememorysome`, `pressurememoryfull` e, no guest,
  `pressurecpufull`), `memhost`, `memavailable` e `arcsize`. Ficaram fora,
  porque não estão na lista de nomes estáveis do brief.
- **Unidades**: rede e disco são `DERIVE`, taxa por segundo. O processador é
  gravado sem conversão, e o gráfico do Proxmox o multiplica por 100.
- **Sem dado**: o ponto vem só com `time`. Guest desligado não grava
  processador, memória, rede nem disco, mas grava os totais.

| Período | Proxmox 8 | Proxmox 9 |
| --- | --- | --- |
| `hour` | 1 min, 70 pontos | 1 min, 60 pontos |
| `day` | 30 min, 70 pontos | 1 min, 1440 pontos |
| `week` | 3 h, 70 pontos | 30 min, 336 pontos |
| `month` | 12 h, 70 pontos | 30 min, 1440 pontos |
| `year` | 7 dias, 70 pontos | 6 h, 1440 pontos |

### Diferenças em relação à spec

1. **Passos misturados.** Depois da atualização para a versão 9, a mesma
   resposta pode juntar o histórico antigo, mais espaçado, com o novo. Por
   isso média, cobertura, total transferido e tendência têm peso por tempo.
2. **Nó offline.** As rotas do nó e do guest não têm `proxyto`: outro nó
   poderia responder pelo que está fora. Segui a spec e recuso com a causa.
3. **Histórico ainda sem arquivo.** O Proxmox responde 500 com `RRD error:
   opening ... No such file`. Tratei como série sem dado, não como erro.

## Escolhas para revisar

- **Quando a previsão chama de `stable`.** Usar os 5% da tendência esconderia
  um disco com 900 GB de 1 TB que cresce 40 GB por mês. Na previsão, há
  crescimento quando a mudança no período passa de 0,5% do tamanho ou quando
  faltam 90 dias ou menos. Abaixo disso é `stable`.
- **Uma semana de dados** tem tolerância de uma hora, porque a semana da
  versão 9 pode vir sem o ponto ainda aberto. Conta o tempo com dado, não a
  distância entre o primeiro e o último ponto.
- **`top --by max`** ordena pelo maior ponto da série de médias. Ler com `MAX`
  daria picos mais altos, mas a soma de dois máximos não é o máximo da soma,
  em rede e disco.
- **`cpu` do guest** é fração dos núcleos dele. O `top` traz `cores` para dar
  contexto, sem mudar a ordem.
- **`rootfs` no contêiner** foi acrescentado, porque o Proxmox mede. O valor 0
  dele, de contêiner desligado, vira lacuna. Em VM a métrica é recusada.
- **Total transferido** fica nulo com `--cf max`.
- **`totals`** só vem quando o total mudou no período; senão, basta `total`.
- **Na saída em texto**, os pontos são limitados à largura do terminal. O
  `--json` respeita `--points` até 500.
- **`forecast`** aceita `hour` e `day`, que sempre dão `insufficient`; a ajuda
  diz isso. Traz também `reached`, `overTenYears` e `historyDays`.
- **Falha em muitas leituras**: um nó que não responde não é consultado de
  novo. Se nenhuma leitura der certo, o command falha com a primeira causa.

## Formato para os próximos lotes

- `metrics node|guest|storage`: `{ connection, metrics }`, com `target`,
  `timeframe`, `cf`, `stepSeconds`, `times` (ISO), `epochs` (segundos),
  `series` e `warnings`.
- `metrics top`: `{ connection, top }`. `metrics forecast`:
  `{ connection, forecast }`.
- As funções do núcleo recebem texto cru e validam, então API e MCP podem
  repassar os parâmetros. O teto de 120 pontos do MCP fica com o lote 2.

## Não conferido

- Nenhum servidor Proxmox real, nem `pvesh` real.
- As notas de versão do Proxmox 8 e 9: usei só os fontes.
- A conta do processador do guest dentro de `qemu-server` e `pve-container`.
- `bun run validate`, `coverage` e `docs:coverage`, que ficam com o
  orquestrador. A cobertura dos manuais deve reclamar dos commands novos até
  o lote 5.

## Desvio da regra de execução

O brief pede uma chamada de ferramenta por resposta. Em alguns momentos mandei
várias juntas: leituras do código, consultas aos fontes do Proxmox e os testes
`access-api`, `access-mcp` e `access`. Alguns comandos de leitura também foram
encadeados com `;`, e uma edição do `proxmox.ts` saiu por script Node na pasta
temporária da sessão, fora do repositório. Nada travou nem foi barrado. Não
usei Git para escrever nem ClickUp.

## Para os próximos lotes

- Lote 2: rotas da API, tool `proxmox_metrics` e `shared/parity.ts`; resolve a
  falha de `proxmox-mcp-parity.test.ts`.
- Lotes 3 e 4: web e TUI. Lote 5: manuais, com os privilégios acima.

Sem dúvidas que impeçam o lote 2.
