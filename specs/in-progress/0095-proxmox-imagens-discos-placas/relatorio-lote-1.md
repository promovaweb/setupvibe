# Relatório do lote 1 da spec 0095

Tarefas T001 a T018 e T032 a T035: testes RED, catálogo, download e remoção
de imagens, discos, placas de rede e CLI. Sem Git, sem ClickUp e sem edição
da spec.

## Arquivos

Criados:

- `shared/proxmox/images.ts`: `listCatalog`, `planImageDownload`,
  `runImageDownload`, `planImageRemoval`, `runImageRemoval`,
  `IMAGE_TIMEOUT_MS` e `sendFollowed` (envia e espera a tarefa quando a
  resposta traz UPID).
- `shared/proxmox/guest-hardware.ts`: `plan` e `run` de `DiskAdd`,
  `DiskRemove`, `NicAdd`, `NicSet` e `NicRemove`.
- `shared/tests/proxmox-images.test.ts` (AC-001 a AC-009).
- `shared/tests/proxmox-guest-hardware.test.ts` (AC-010 a AC-018).

Alterados:

- `shared/commands/proxmox.ts`: os oito commands, os rótulos das mudanças de
  placa, as descrições de `guest` e `image` e o texto de `image list` vazio,
  que agora cita `proxmox image download`.
- `shared/proxmox/resources.ts`: exporta `NIC_MODEL`, `disksOf` e
  `networksOf`.
- `shared/proxmox/provision.ts`: exporta `IMAGE_CONTENT` (com o tipo de
  `content` fechado em `iso` e `vztmpl`) e `checkBridge`.
- `shared/proxmox/backups.ts`: `requireStorage` aceita `iso` e `vztmpl`.

`actions.ts` e `guest-config.ts` não mudaram. Nenhum teste antigo nem
snapshot foi ajustado.

## RED observado

Antes do código, com os subcomandos inexistentes:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-images.test.ts` | 0 pass, 38 fail |
| `proxmox-guest-hardware.test.ts` | 0 pass, 45 fail |

## Verificações

Comandos no formato do brief (`TMPDIR=$HOME/.cache/tmp timeout 300 bun test
<arquivo>`). A primeira passada de regressão foi um arquivo por vez. A última
rodou até quatro arquivos independentes ao mesmo tempo.

| Arquivo ou comando | Resultado |
| --- | --- |
| `proxmox-images.test.ts` (última execução) | 38 pass, 0 fail |
| `proxmox-guest-hardware.test.ts` (última execução) | 45 pass, 0 fail |
| `bun run typecheck` (última execução) | saída 0 |
| `proxmox-actions` | 13 pass, 0 fail |
| `proxmox-api` | 15 pass, 0 fail |
| `proxmox-backup-jobs` | 54 pass, 0 fail |
| `proxmox-backup-update` | 14 pass, 0 fail |
| `proxmox-backups-api` | 13 pass, 0 fail |
| `proxmox-backups-mcp` | 15 pass, 0 fail |
| `proxmox-backups` | 46 pass, 0 fail |
| `proxmox-connections` | 12 pass, 0 fail |
| `proxmox-create-api` | 14 pass, 0 fail |
| `proxmox-create-mcp` | 15 pass, 0 fail |
| `proxmox-guest-config` | 22 pass, 0 fail |
| `proxmox-guest-create` | 44 pass, 0 fail |
| `proxmox-jobs-api` | 13 pass, 0 fail |
| `proxmox-jobs-mcp` | 14 pass, 0 fail |
| `proxmox-lifecycle-api` | 10 pass, 0 fail |
| `proxmox-lifecycle-mcp` | 14 pass, 0 fail |
| `proxmox-lifecycle` | 21 pass, 0 fail |
| `proxmox-migrate` | 16 pass, 0 fail |
| `proxmox-resources` | 14 pass, 0 fail |
| `proxmox-snapshots` | 27 pass, 0 fail |
| `proxmox-transport` | 14 pass, 0 fail |
| `proxmox-mcp-parity` | 9 pass, **1 fail** |
| `cli-contracts` | 4 pass, 0 fail |
| `help-examples-edition` | 3 pass, 0 fail |
| `parity` | 3 pass, 0 fail |
| `docs-cli-reference` (extra) | 20 pass, **8 fail** |
| `service-api-parity-ops` (extra) | 12 pass, 0 fail |
| `tui-proxmox` (extra) | 38 pass, 0 fail |
| `tui-proxmox-create` (extra) | 74 pass, 0 fail |
| `core/reference`, `core/completion`, `core/cli` (extras) | 1, 5 e 12 pass, 0 fail |

As duas falhas vêm dos commands sem as partes dos próximos lotes:

- `proxmox-mcp-parity`, "AC-018 every leaf command of proxmox is behind a
  tool": lista exatamente os oito commands novos. Falta a tool do MCP.
- `docs-cli-reference`, "cli.md documents every public command": as edições
  `remote`, `omarchy`, `linux` e `server`, em pt-BR e en. Faltam os manuais.

## Conferência com o código público do Proxmox

Lido no espelho do GitHub em 26/12/2026 (`Nodes.pm`, `Status.pm`,
`Content.pm`, `Config.pm` do contêiner, `Qemu.pm` e `Storage.pm`):

- Batem com a spec: os caminhos, os parâmetros de `aplinfo` e `download-url`,
  os seis algoritmos, a exigência mútua de `checksum` e
  `checksum-algorithm`, o UPID dos dois downloads e o `null` do `PUT` de
  configuração em VM e contêiner.
- `DELETE` do volume devolve um UPID ou nada, como a spec diz.
- `GET aplinfo` não declara os campos de cada item. Os nomes usados são os da
  spec e não foram conferidos no `PVE::APLInfo`.
- O Proxmox também aceita `.tar` e `.tar.bz2` como template. Ficou a lista
  do brief (`.tar.gz`, `.tar.xz` e `.tar.zst`).
- Numa VM ligada, a remoção do disco passa pela fila de mudanças pendentes.
  Nesse caso o `unusedN` pode não aparecer logo (veja abaixo).

## Escolhas feitas pelo padrão dos vizinhos

- `listCatalog` devolve `{ node, total, templates }`. O `total` separa o
  catálogo vazio do filtro sem resultado. O `--json` traz os mesmos campos.
- `--filename`, `--kind` e `--checksum*` com `--template` são recusados.
- `usedBy` lê só a configuração de cada VM, uma leitura por VM, em vez de
  `getGuest`, que faria quatro. Num armazenamento não compartilhado olha só
  as VMs do nó da imagem. As VMs que não puderam ser lidas vão em `unchecked`
  e no aviso.
- A mesma imagem em dois nós (`local` de cada um) é recusada, como em
  `backup remove`.
- `disk add` espera até 600 s por padrão, como a criação.
- `--ssd` com `--bus virtio` é recusado: pelo que conheço do Proxmox, o disco
  virtio não tem essa propriedade. Não conferi isso no código desta vez.
- `--path` é normalizado (`/dados/` vira `/dados`) e recusa vírgula, `.` e
  `..`, porque a vírgula abriria outra propriedade do disco.
- Sem `boot: order=`, o `bootdisk` antigo é respeitado antes da lista do
  brief.
- Pasta ou dispositivo do nó montado no contêiner só pode ser destacado, sem
  `--destroy`.
- Depois de destacar, o `unusedN` é achado pelo volume, não só pelo número.
  Se ele não aparecer, `--destroy` não apaga nada e o erro diz que o volume
  não foi apagado.
- O resultado de `disk remove` traz `tasks`, com as duas tarefas quando há
  `--destroy`. `upid` é o da última.
- `nic add` aceita `--firewall` sozinho ou com `true|false`. `nic set` pede
  o valor.
- `nic set --ip dhcp` também tira o gateway, e o plano mostra isso.

## O que não foi conferido

- Nada rodou num servidor Proxmox real nem com o `pvesh`.
- `bun run validate`, `bun run docs:coverage` e a suíte inteira ficaram com
  o orquestrador.
- A confirmação interativa (`y/N`) dos commands novos não tem teste próprio:
  usa o `runChange` que já existia.
- O ponto de montagem do contêiner vai por `PUT`, sem tarefa, com o prazo de
  10 s do transporte da API. Num armazenamento lento o Proxmox pode passar
  disso: o erro diz que a mudança pode ter sido feita e pede para reler. O
  `--timeout` não alcança esse caso.

## Próximos lotes

- API, `shared/parity.ts`, as quatro tools do MCP, web, TUI e manuais.
- Para o formulário Editar placa: `GuestNetwork` não tem `firewall` nem
  `gateway`, e `ProxmoxGuestDetail` não lista os discos `unusedN`. Os
  lotes 2 e 3 podem precisar desses campos na leitura do guest. Não mexi
  porque muda a resposta de `guest show`.

## Dúvidas

- Vale um `--node` em `image remove`? Num cluster em que cada nó tem a mesma
  ISO no `local`, hoje o command recusa e manda escolher no Proxmox. A spec
  não prevê a opção.
