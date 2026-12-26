# Brief do lote 1 da spec 0099: núcleo e CLI das redes do nó do Proxmox

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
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
- Nunca use `rm` com variável ou curinga (`rm $X/*`, `rm -rf "$DIR"`): a
  guarda da máquina barra e abre um diálogo que ninguém vai responder.
  Apague por caminho literal, um arquivo por comando. Se algum comando for
  barrado, não insista: siga por outro caminho e anote no relatório.
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o programa `pvesh`, o
  `service.db` real, o cofre real nem a pasta `~/.setupvibe` real. Use o
  transporte falso e os bancos temporários que os testes
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0098 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0098 entregaram o Proxmox com leitura, energia, snapshots,
clone, backups, migração, criação, recursos, imagens, discos, placas, mídia,
ordem de boot, cloud-init e console. A spec 0099 acrescenta a rede do nó:
ler as interfaces, criar, alterar e remover bridge, VLAN e bond, e aplicar
ou descartar as mudanças pendentes. Este lote faz o núcleo e a CLI. API do
serviço, MCP, web, TUI e manuais ficam para os lotes seguintes.

## A regra da segurança (leia duas vezes)

Uma mudança de rede errada tira o nó da rede (NFR-002, DEC-003, DEC-004):

- Criar, alterar e remover **só gravam a mudança pendente** no Proxmox.
  Nenhum command aplica por conta própria. Aplicar e descartar são commands
  separados.
- O plano de aplicar mostra a diferença inteira que o Proxmox informa, não
  só o que o SetupVibe gravou.
- A **interface de gerência** (a que tem o endereço pelo qual a conexão
  alcança o nó; quando o endereço não bate, a que tem o gateway padrão; e as
  portas, os membros e a interface de base dela, em cadeia) nunca é
  removida. Alterá-la, tirar ou trocar uma porta dela, ou aplicar mudanças
  pendentes que a tocam pede `--allow-management`, e o plano avisa que o nó
  pode ficar inalcançável.
- Toda recusa acontece antes de qualquer requisição de escrita.

## Leia antes

1. `setupvibe/specs/in-progress/0099-proxmox-redes-do-no/spec.md` inteira,
   com atenção a AC-001 a AC-011, aos requisitos FR-001 a FR-003, NFR-001 e
   NFR-002 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (nós, guests, o endereço de cada nó lido
   de `/cluster/status`), `provision.ts` (`bridgesOf`, `listBridges`),
   `tasks.ts` (acompanhar uma tarefa) e `hardware.ts` ou `media.ts` (o
   modelo de plano com valor atual e novo, `--dry-run` e `--yes`).
4. `setupvibe/shared/commands/proxmox.ts`: como commands de leitura e de
   escrita com plano são registrados, as opções repetíveis (`repeatable`) e
   o valor vazio que tira um campo (`--opcao=`).
5. Os testes `setupvibe/shared/tests/proxmox-guest-hardware.test.ts` e
   `proxmox-cloudinit.test.ts`, para reaproveitar o transporte falso.

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-network.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-network-write.test.ts` (AC-005 a AC-011). Rode e
   anote o RED no relatório antes do código.
2. T024, leitura, em `shared/proxmox/network.ts`:
   - `listNetwork(transport, { node?, type? })`: as interfaces de um nó ou
     de todos os nós online (com `offlineNodes`), cada uma com
     `{ node, name, type, active, autostart, cidr, gateway, cidr6, gateway6,
     ports, vlanAware, members, bondMode, bondPrimary, vlanDevice, vlanId,
     mtu, comment, management, pending, editable }`. `type` é `eth`,
     `bridge`, `bond`, `vlan` ou `other` (Open vSwitch e o que mais vier),
     com o tipo original num campo à parte. `editable` é falso em `other`.
     Por nó: `pending` com a diferença em texto, ou `null`.
   - `getNetworkInterface(transport, node, name)`: o detalhe, com `usedBy`:
     numa bridge, as máquinas do nó com placa nela (vmid, nome, tipo e a
     placa); numa interface física ou bond, a bridge ou o bond que a contém;
     numa interface, as VLANs montadas sobre ela.
   - A interface de gerência, pela regra acima. Teste com conexão por
     endereço, por nome (o endereço não bate: vale o gateway padrão) e local.
3. T025, escrita, no mesmo módulo, cada uma com `plan...` e `run...`:
   - criar (`bridge`, `vlan`, `bond`), alterar, remover, aplicar e descartar,
     com os campos e as requisições dos cenários AC-005 a AC-010;
   - validação antes do envio (AC-011): nome por tipo (`vmbr<n>`; `bond<n>`;
     VLAN `<interface>.<id>` ou nome próprio com interface e número), nome
     que já existe, porta ou membro que não existe ou já está em outra
     bridge ou bond, endereço e gateway inválidos, gateway sem endereço,
     segundo gateway padrão da mesma família, VLAN fora de 1 a 4094, bond
     com menos de dois membros, modo de bond fora da lista do Proxmox, MTU
     fora da faixa;
   - alterar monta a requisição com o `type` da interface, os campos novos e
     `delete` para os campos tirados; sem mudança, diz que nada mudou e não
     envia;
   - remover: recusa interface física e `other`; avisa as máquinas com placa
     na bridge e as VLANs montadas sobre a interface;
   - aplicar: lê as pendências; sem nenhuma, diz que não há o que fazer; com
     pendências, o plano traz a diferença, a requisição é
     `PUT /nodes/<nó>/network`, a tarefa devolvida é acompanhada e a rede é
     lida de novo. Quando o Proxmox recusa por falta de `ifupdown2`, a
     mensagem dele chega inteira, com a frase de que a mudança vale no
     próximo reinício do nó;
   - descartar: `DELETE /nodes/<nó>/network`, com a mesma regra do nada
     pendente;
   - a proteção da interface de gerência em alterar, remover e aplicar.
     Para aplicar, uma mudança "toca a gerência" quando a diferença cita a
     interface de gerência ou uma interface da cadeia dela.
4. T026: commands em `shared/commands/proxmox.ts`:
   `proxmox network list` (`--connection`, `--node`, `--type`),
   `proxmox network show <interface>` (`--node`),
   `proxmox network create` (`--node`, `--type`, `--name`, `--ports`,
   `--vlan-aware`, `--members`, `--bond-mode`, `--bond-primary`,
   `--vlan-device`, `--vlan-id`, `--address`, `--gateway`, `--address6`,
   `--gateway6`, `--mtu`, `--no-autostart`, `--comment`),
   `proxmox network set <interface>` (os mesmos campos menos tipo e nome,
   com `--autostart` e `--no-autostart`, `--no-vlan-aware`, e
   `--allow-management`), `proxmox network remove <interface>`
   (`--allow-management` não libera a remoção da gerência: ela é sempre
   recusada), `proxmox network apply` e `proxmox network revert`
   (`--node`, e `--allow-management` no `apply`). Escritas com `--dry-run`,
   `--yes` e `--json`. `--ports` e `--members` aceitam lista separada por
   vírgula. Quando a conexão tem um só nó, `--node` é opcional.

Decisões já tomadas, para você não parar:

- Os códigos de saída seguem os dos commands das specs 0091 a 0098.
- O resultado de criar, alterar e remover diz que a mudança está pendente e
  mostra o command de aplicar.
- Interface física (`eth`): `set` aceita só `--comment`, `--mtu`,
  `--autostart` e `--no-autostart`; o resto é recusado.
- Erro do Proxmox chega inteiro ao operador.
- Confira na documentação e nos fontes públicos do Proxmox, pela rede
  (`pve-manager`: `PVE/API2/Network.pm`; `pve-common`: `PVE/INotify.pm`, a
  leitura e a escrita de `interfaces`): os campos de cada tipo, os modos de
  bond aceitos, como a leitura informa as mudanças pendentes (o campo com a
  diferença e a marca por interface), o que `PUT /nodes/<nó>/network`
  devolve, a exigência do `ifupdown2`, a regra de nome de cada tipo e os
  privilégios (`Sys.Audit`, `Sys.Modify`). Se divergirem do que a spec
  descreve, siga a fonte e registre a diferença no relatório, com o
  privilégio de cada operação para o lote dos manuais. Os testes não usam
  rede.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/network.ts` (novo)
- `setupvibe/shared/proxmox/provision.ts`, `resources.ts` e `transport.ts`,
  só para exportar ou reaproveitar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-network.test.ts` e
  `proxmox-network-write.test.ts` (novos)
- `setupvibe/shared/service/api/operations/catalog.ts`, só se um teste de
  contrato existente exigir que todo command esteja no catálogo: nesse caso
  registre os cinco de escrita com as opções e anote no relatório
- testes e snapshots existentes que quebrarem (ajuda da CLI, contratos):
  ajuste o mínimo e liste cada um no relatório

Não toque no resto da API do serviço, em `shared/parity.ts`, MCP, TUI, web,
docs nem na spec. Se um teste de paridade ou de cobertura de documentação
reclamar que os commands novos ainda não têm tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-network.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-network-write.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, os outros arquivos
`shared/tests/proxmox-*.test.ts`, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts`,
`service-api-parity-ops.test.ts` e `tui-proxmox.test.ts`, e registre o
resultado de cada um. A máquina está com pouca memória e carregada: um
comando por vez, sem laços nem grupos simultâneos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0099 (Proxmox redes do nó na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-1.md'
```
