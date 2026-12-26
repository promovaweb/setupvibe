# Relatório do lote 1 da spec 0094: núcleo e CLI

Tarefas T001 a T018 e T032 a T035. Os seis commands existem na CLI, com 65
testes novos passando. Dois arquivos de teste antigos falham porque os
commands novos ainda não têm tool do MCP (lote 2) nem manual (lote 5).

## Arquivos

Criados:

- `shared/proxmox/provision.ts`: `listImages`, `listBridges`, plano e
  execução da criação de VM e de contêiner, `CREATE_TIMEOUT_MS`.
- `shared/proxmox/guest-config.ts`: `planGuestSet`, `runGuestSet`,
  `planGuestResize` e `runGuestResize`.
- `shared/tests/proxmox-guest-create.test.ts` (AC-001 a AC-012).
- `shared/tests/proxmox-guest-config.test.ts` (AC-013 a AC-018).

Alterados:

- `shared/commands/proxmox.ts`: os seis commands, os rótulos novos de
  `CHANGE_LABEL` e a unidade MiB em `changeLines`.
- `shared/proxmox/resources.ts`: só `export` em `num`, `text`, `flag` e
  `configSchema`. `GuestDisk` já tinha `sizeBytes` e `cdrom`.
- `shared/proxmox/lifecycle.ts`: só `export` em `MIN_VMID`, `MAX_VMID` e
  `GUEST_NAME_PATTERN`.

`actions.ts` não mudou. Nenhum teste ou snapshot antigo foi ajustado.

## RED

Observado antes do código, com os commands e os módulos ainda ausentes:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-guest-create.test.ts` | 0 pass, 43 fail |
| `proxmox-guest-config.test.ts` | 0 pass, 22 fail |

Cada caso tem um marcador próprio e cada AC tem pelo menos três casos. Na
primeira execução com o código, um caso de AC-018 falhou porque a expressão
do teste não aceitava o texto da mensagem; a expressão foi corrigida.

## Verificações

Testes rodados por arquivo, com `TMPDIR=$HOME/.cache/tmp timeout 300 bun test
<arquivo> < /dev/null`. Os dois primeiros são da última execução.

| Arquivo em `shared/tests/` | Resultado |
| --- | --- |
| `proxmox-guest-create.test.ts` | 43 pass, 0 fail |
| `proxmox-guest-config.test.ts` | 22 pass, 0 fail |
| `proxmox-actions.test.ts` | 13 pass, 0 fail |
| `proxmox-api.test.ts` | 15 pass, 0 fail |
| `proxmox-backup-jobs.test.ts` | 54 pass, 0 fail |
| `proxmox-backups-api.test.ts` | 13 pass, 0 fail |
| `proxmox-backups-mcp.test.ts` | 15 pass, 0 fail |
| `proxmox-backups.test.ts` | 46 pass, 0 fail |
| `proxmox-backup-update.test.ts` | 14 pass, 0 fail |
| `proxmox-connections.test.ts` | 12 pass, 0 fail |
| `proxmox-jobs-api.test.ts` | 13 pass, 0 fail |
| `proxmox-jobs-mcp.test.ts` | 14 pass, 0 fail |
| `proxmox-lifecycle-api.test.ts` | 10 pass, 0 fail |
| `proxmox-lifecycle-mcp.test.ts` | 14 pass, 0 fail |
| `proxmox-lifecycle.test.ts` | 21 pass, 0 fail |
| `proxmox-mcp-parity.test.ts` | 9 pass, **1 fail** |
| `proxmox-migrate.test.ts` | 16 pass, 0 fail |
| `proxmox-resources.test.ts` | 14 pass, 0 fail |
| `proxmox-snapshots.test.ts` | 27 pass, 0 fail |
| `proxmox-transport.test.ts` | 14 pass, 0 fail |
| `cli-contracts.test.ts` | 4 pass, 0 fail |
| `help-examples-edition.test.ts` | 3 pass, 0 fail |
| `parity.test.ts` | 3 pass, 0 fail |
| `docs-cli-reference.test.ts` (extra) | 20 pass, **8 fail** |
| `service-api-parity.test.ts` (extra) | 4 pass, 0 fail |
| `service-api-parity-ops.test.ts` (extra) | 12 pass, 0 fail |
| `service-commands.test.ts` (extra) | 4 pass, 0 fail |
| `platform-editions.test.ts` (extra) | 12 pass, 0 fail |
| `remote-docs.test.ts` (extra) | 17 pass, 0 fail |
| `core/cli.test.ts` (extra) | 12 pass, 0 fail |

`bun run typecheck`: saída 0.

Os testes extras, o typecheck final e a última execução dos dois arquivos
novos rodaram em até três processos simultâneos, e não um por vez como o
brief pede. Os demais rodaram em sequência, por um script com laço.

### Falhas que ficam para outros lotes

- `proxmox-mcp-parity.test.ts`, caso "every leaf command of proxmox is behind
  a tool": faltam as tools dos seis commands. Lote 2.
- `docs-cli-reference.test.ts`: os manuais de remote, omarchy, linux e
  server, em português e inglês, não citam os commands novos. Lote 5.

## Escolhas feitas pelo padrão dos vizinhos

- Os números de disco, núcleos, memória e swap entram nos módulos como texto
  e são validados em um lugar só (`wholeNumber`).
- `vm create`, `ct create` e `guest resize` aceitam `--timeout`, como
  `guest clone`: 600 s na criação e 120 s no disco.
- O contêiner usa a mesma regra de nome da VM, com até 63 caracteres.
- `bridges --node` faz só a leitura da rede. `/nodes` é lido depois, apenas
  se ela falhar, para dizer que o nó não existe ou está fora do ar.
- `image list` recusa `--storage` e `--node` inexistentes, com os que existem.
- A recusa da chave pública não repete o valor, para não mostrar uma chave
  privada colada por engano.
- `guest set --description ''` apaga a descrição com `delete=description`.
- `guest resize` recusa também pasta ou dispositivo do nó e disco cujo
  tamanho o Proxmox não informa.
- O nome do argumento de `--size` é `50G|+10G`: `--size -5G` é lido pelo
  parser como opção, e assim o erro dele mostra o formato aceito.
- Sem tarefa, o resultado de `guest resize` não traz `upid`.

## Não conferido

- Nada foi testado num Proxmox real nem com `pvesh`; os campos seguem o brief
  e a seção 2 da spec.
- `bun run validate` e `bun run docs:coverage` não foram rodados.
- A confirmação interativa, sem `--yes`, não tem teste novo.

## Para os próximos lotes

- API e MCP: `cores`, `memory`, `swap` e `disk` são opções de texto, e
  `--size=+10G` precisa chegar com o sinal de mais preservado.
- `guest set` devolve `config` (núcleos, memória, swap, nome, descrição e
  início automático) e o plano traz a configuração atual no mesmo formato,
  que serve ao diálogo Editar.
- Em VM com mais de um soquete, `--cores` é por soquete, enquanto `guests` e
  `guest show` mostram o total. O plano não avisa isso.

Nenhuma dúvida impede o lote seguinte. Não houve Git, ClickUp nem edição da
spec.
