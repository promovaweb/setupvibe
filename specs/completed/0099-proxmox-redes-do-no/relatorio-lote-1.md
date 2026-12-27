# Relatório do lote 1 da spec 0099: núcleo e CLI das redes do nó

Tarefas T001 a T011 e T024 a T026 feitas. Os dois arquivos de teste do lote
passam (22 e 42 casos) e o typecheck sai limpo. Na regressão, uma falha
esperada: `proxmox-mcp-parity.test.ts` cobra a tool dos sete commands, que é
do lote 2.

## Para decidir ou saber antes de aceitar

1. **`set` reenvia os endereços que ficam.** A spec pede só os campos novos.
   No fonte, o `PUT` da interface calcula o método e as famílias só com os
   endereços do pedido: sem eles, o IPv6 some e o método vira `manual`. O
   pedido leva `type`, `cidr` e `cidr6` atuais, os campos novos e `delete`.
2. **Interface com DHCP ou automática:** pelo mesmo motivo, qualquer mudança
   pela API desliga o DHCP. O `set` recusa e pede um endereço fixo.
3. **Conexão local (`pvesh`):** o `pvesh` não mostra a diferença pendente. No
   próprio nó, o transporte roda `diff -b -u` entre
   `/etc/network/interfaces` e `interfaces.new`. Em outro nó do cluster não
   há como saber: a leitura traz `pendingKnown: false`, e `apply` e `revert`
   recusam.
4. **O que "toca a gerência" no `apply`:** contam as linhas alteradas, pelo
   dono ou por citarem uma interface da cadeia. Citação em linha de contexto
   não conta, porque uma bridge nova ao lado de `vmbr0` pediria sempre a
   permissão. Trecho sem nome é atribuído pelos valores ao redor; se nada
   identificar, conta como gerência. Também conta a remoção do endereço da
   conexão ou de um gateway.
5. **Gerência não identificada:** a leitura avisa, e `set` e `apply` pedem
   `--allow-management`. O `remove` só avisa, pois não tem essa liberação.
6. **`create` que toma uma interface da gerência** (um bond sobre `eno1`, por
   exemplo) grava a pendência com aviso. A trava fica no `apply`.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/proxmox/network.ts` | novo: leitura, gerência, diferença, planos e execução |
| `shared/commands/proxmox.ts` | os sete commands, rótulos em `CHANGE_LABEL` e `preview` opcional em `Change` |
| `shared/proxmox/transport.ts` | `requestNetwork` (opcional) e o tipo `NetworkAnswer`; na API, o envio foi para `exchange`, sem mudar o comportamento de `request` |
| `shared/proxmox/provision.ts` | `offlineError` e `unknownNode` exportados |
| `shared/tests/proxmox-network.test.ts` | novo, AC-001 a AC-004 |
| `shared/tests/proxmox-network-write.test.ts` | novo, AC-005 a AC-011 |

O `transport.ts` ganhou um método, além de exportar o que existia: `changes`
vem ao lado de `data` na resposta, e `request` devolve só `data`.

`preview` mostra a diferença antes da pergunta no terminal interativo. Se ela
mudar entre a pergunta e a execução, `apply` e `revert` recusam.

Nenhum teste antigo nem snapshot foi ajustado. `catalog.ts` não foi alterado:
nenhum teste de contrato exigiu. O `specs.md` já estava modificado antes do
lote.

## RED observado

| Arquivo | Resultado antes do código |
| --- | --- |
| `proxmox-network.test.ts` | 0 pass, 22 fail (`Unknown option: --node`) |
| `proxmox-network-write.test.ts` | 0 pass, 41 fail |

Depois do código, um teste da leitura falhou por erro do próprio cenário, que
deixava o gateway IPv6 na interface; o cenário foi corrigido. O 42º caso da
escrita (a diferença que muda depois da pergunta) foi escrito depois do código
e não teve RED.

## Comandos rodados

Testes com `TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo>`, um
arquivo por comando.

| Comando ou arquivo | Resultado |
| --- | --- |
| `proxmox-network.test.ts` (última execução) | 22 pass, 0 fail |
| `proxmox-network-write.test.ts` (última execução) | 42 pass, 0 fail |
| `bun run typecheck` | sem erros |
| `cli-contracts.test.ts` | 4 pass |
| `help-examples-edition.test.ts` | 3 pass |
| `parity.test.ts` | 3 pass |
| `service-api-parity-ops.test.ts` | 12 pass |
| `tui-proxmox.test.ts` | 38 pass |
| `proxmox-mcp-parity.test.ts` | 9 pass, **1 fail** (esperada, lote 2) |
| `proxmox-actions.test.ts` | 13 pass |
| `proxmox-api.test.ts` | 15 pass |
| `proxmox-backup-jobs.test.ts` | 54 pass |
| `proxmox-backup-update.test.ts` | 14 pass |
| `proxmox-backups-api.test.ts` | 13 pass |
| `proxmox-backups-mcp.test.ts` | 15 pass |
| `proxmox-backups.test.ts` | 46 pass |
| `proxmox-cloudinit-api.test.ts` | 17 pass |
| `proxmox-cloudinit-drive.test.ts` | 24 pass |
| `proxmox-cloudinit-mcp.test.ts` | 14 pass |
| `proxmox-cloudinit.test.ts` | 39 pass |
| `proxmox-connections.test.ts` | 12 pass |
| `proxmox-console-api.test.ts` | 10 pass |
| `proxmox-console-attach.test.ts` | 23 pass |
| `proxmox-console-mcp.test.ts` | 11 pass |
| `proxmox-console.test.ts` | 12 pass |
| `proxmox-create-api.test.ts` | 14 pass |
| `proxmox-create-mcp.test.ts` | 15 pass |
| `proxmox-disk-move.test.ts` | 13 pass |
| `proxmox-guest-config.test.ts` | 22 pass |
| `proxmox-guest-create.test.ts` | 44 pass |
| `proxmox-guest-hardware.test.ts` | 45 pass |
| `proxmox-guest-media.test.ts` | 29 pass |
| `proxmox-hardware-api.test.ts` | 14 pass |
| `proxmox-hardware-mcp.test.ts` | 15 pass |
| `proxmox-images.test.ts` | 41 pass |
| `proxmox-job-run.test.ts` | 23 pass |
| `proxmox-jobs-api.test.ts` | 13 pass |
| `proxmox-jobs-mcp.test.ts` | 14 pass |
| `proxmox-lifecycle-api.test.ts` | 10 pass |
| `proxmox-lifecycle-mcp.test.ts` | 14 pass |
| `proxmox-lifecycle.test.ts` | 21 pass |
| `proxmox-media-api.test.ts` | 14 pass |
| `proxmox-media-mcp.test.ts` | 14 pass |
| `proxmox-migrate.test.ts` | 16 pass |
| `proxmox-resources.test.ts` | 14 pass |
| `proxmox-snapshots.test.ts` | 27 pass |
| `proxmox-transport.test.ts` | 14 pass |

A falha é "AC-018 every leaf command of proxmox is behind a tool", com os sete
`proxmox network ...` na lista do que falta.

## Conferido nos fontes do Proxmox

Lidos em 26/12/2026, no GitHub: `PVE/API2/Network.pm` (`master` inteiro,
`stable-8` só por busca), `PVE/HTTPServer.pm` e `PVE/CLI/pvesh.pm` do
`pve-manager`; `PVE/INotify.pm`, `PVE/Network/Interfaces.pm` e
`PVE/JSONSchema.pm` do `pve-common`. A leitura e a escrita de `interfaces`
saíram do `INotify.pm` para o `Interfaces.pm`.

- **Pendências:** campo `changes`, ao lado de `data`, com um `diff -b -N -u`.
  Sem mudança, o campo não vem. Não há marca por interface: ela sai da leitura
  da diferença. A lista já vem com as mudanças pendentes aplicadas.
- **Aplicar:** `PUT` devolve o UPID da tarefa `srvreload`. Sem `ifupdown2`
  responde `you need ifupdown2 to reload network configuration`; versão antiga
  ou de outra origem também é recusada.
- **Bond:** sete modos no Linux; os três `*-slb` e `*-tcp` são do Open vSwitch.
  A primária precisa ser membro e só é gravada em `active-backup`. Membro só
  pode ser interface física ou bond.
- **`bridge_vlan_aware`:** qualquer valor presente liga a opção. Desligar
  exige `delete`.
- **VLAN:** em `vmbr0.30` e `vlan30` o número vem do nome. Nome próprio de
  outro formato exige `ifupdown2`.
- **Faixas:** MTU de 1280 a 65520, VLAN de 1 a 4094, máscara a partir de /8.
- **Nome:** o Proxmox aceita até 20 caracteres; limitei a 15, o máximo do
  Linux.
- **Remoção:** o Proxmox recusa apagar interface com VLAN em cima ou que é
  porta de outra. O plano avisa isso.
- **SDN:** `type=include_sdn` não existe no Proxmox 8. Uso uma segunda leitura
  com `type=any_bridge`, que traz as VNets nas duas versões. Os fabrics de SDN
  do Proxmox novo não aparecem.

### Privilégios, para o lote dos manuais

| Operação | Privilégio |
| --- | --- |
| Listar interfaces e pendências | qualquer usuário autenticado; não pede `Sys.Audit` |
| Ver as bridges na lista | `SDN.Audit` ou `SDN.Use` na zona `localnetwork` (`/sdn/zones/localnetwork`) |
| Criar, alterar, remover, aplicar e descartar | `Sys.Modify` em `/nodes/<nó>` |
| `GET` de uma interface | `Sys.Audit` em `/nodes/<nó>`; o SetupVibe não usa essa rota |

Sem o privilégio de SDN, o Proxmox **esconde as bridges sem dar erro**. A
gerência então pode não ser identificada, e as travas do item 5 valem. Convém
destacar isso no manual.

## Não conferido

- Nenhum servidor Proxmox real foi usado, por API ou por `pvesh`.
- Os privilégios de `/cluster/status`, `/nodes` e da configuração das
  máquinas não foram lidos nos fontes.
- O `diff` local depende de os dois arquivos serem legíveis pelo usuário: o
  fonte grava `interfaces.new` com permissão 0644. Não testado num nó.
- A pergunta interativa e o `preview` não têm teste automático.
- `bun run validate`, `coverage` e `docs:coverage` não foram rodados.

## Para os próximos lotes

- **Lote 2:** rotas, tools e `shared/parity.ts`. O catálogo da API deriva da
  paridade. `EMPTY_OPTIONS` precisa de `--address`, `--gateway`, `--address6`,
  `--gateway6`, `--comment` e `--mtu` (AC-014), e também de `--ports` e
  `--bond-primary`, que a CLI aceita vazios.
- **Formato da leitura:** `{ interfaces, nodes, offlineNodes }`. Cada item de
  `nodes` traz `pending`, `pendingKnown` e `management`. Web e TUI precisam
  tratar `pendingKnown: false` sem dizer que não há pendências.
- **Campos a mais na interface:** `rawType`, `method` e `method6`.
- **`remove`:** aceita `--allow-management` como opção oculta, só para
  responder com o motivo da recusa.
- **Lote 5:** manuais e privilégios acima.

Os fontes baixados ficaram em `~/.cache/tmp/pve0099/`, fora do repositório, e
podem ser apagados.
