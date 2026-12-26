# Relatório do lote 1 da spec 0092

Núcleo e CLI de backups, restauração e migração: T001 a T014 e T028 a T031.
Os 61 testes novos passam e o typecheck sai com 0. Dois testes antigos falham
só porque os commands novos ainda não têm tool do MCP nem manual (lotes 2 e 5).

## Para decidir na revisão

1. **`remove=0` na criação do backup, que o brief não pedia.** O `vzdump` tem
   `remove` ligado por padrão e apaga backups antigos pela retenção do
   armazenamento. Sem `remove=0`, um `backup create --yes` apagaria outro
   backup sem confirmação, contra a NFR-001. O plano mostra "older backups are
   kept". Efeito: com a retenção do armazenamento já cheia, o Proxmox recusa o
   backup novo e a mensagem dele chega inteira. Para voltar ao padrão do
   Proxmox, tire a linha `remove: 0` de `planBackup` e ajuste a linha
   "Retention" do plano, a `longDescription` do `create` e os testes que citam
   `remove`.
2. **Nó fora de `allowed_nodes` é sempre recusado**, como o brief manda.
   Uma VM ligada com disco num armazenamento que o destino não tem poderia
   migrar com `--with-local-disks --target-storage`, mas hoje é recusada
   quando o Proxmox tira o nó da lista.
3. **A trava por conexão dura a tarefa inteira.** No serviço, um backup de 30
   minutos segura as outras escritas da mesma conexão. É o desenho das specs
   0090 e 0091, agora com esperas de até 1800 s.

## Arquivos

Criados:

- `shared/proxmox/backups.ts`
- `shared/proxmox/migrate.ts`
- `shared/tests/proxmox-backups.test.ts` (AC-001 a AC-011, 45 casos)
- `shared/tests/proxmox-migrate.test.ts` (AC-012 a AC-014, 16 casos)

Alterados:

- `shared/commands/proxmox.ts`: `backup list|create|remove|restore` e
  `guest migrate`; textos de `proxmox` e `proxmox guest`; `newIdOf`, extraída
  do `clone` e usada também pelo `restore`; em `runChange`, a etapa opcional
  `check` e o `vmid` que pode ser nulo.
- `shared/proxmox/resources.ts`: só `export` em `read`.
- `shared/proxmox/lifecycle.ts`: só `export` em `nextId` e `checkTarget`.

`snapshots.ts` não mudou. Nenhum teste antigo foi ajustado.

## RED observado

Antes do código, com os commands ainda inexistentes:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-backups.test.ts` | 0 pass, 45 fail |
| `proxmox-migrate.test.ts` | 0 pass, 16 fail |

Todos falharam pelo mesmo motivo, a falta do command, e não por uma regra de
cada cenário. Na primeira rodada com o código, um caso do AC-006 falhou por
erro do teste: ele esperava `2.0 GiB` e o `formatBytes` escreve `2.0 GB`.
Corrigi a expectativa.

## Comandos e resultados

Última execução de cada um:

| Comando | Resultado |
| --- | --- |
| `bun run typecheck` | sai com 0 |
| `proxmox-backups.test.ts` | 45 pass, 0 fail |
| `proxmox-migrate.test.ts` | 16 pass, 0 fail |
| `proxmox-snapshots.test.ts` | 27 pass, 0 fail |
| `proxmox-lifecycle.test.ts` | 21 pass, 0 fail |
| `cli-contracts.test.ts` | 4 pass, 0 fail |
| `help-examples-edition.test.ts` | 3 pass, 0 fail |
| `parity.test.ts` | 3 pass, 0 fail |
| `proxmox-mcp-parity.test.ts` | 9 pass, **1 fail** |
| `docs-reference.test.ts` | 7 pass, 0 fail |
| `core/cli.test.ts` | 12 pass, 0 fail |
| `proxmox-resources.test.ts` | 14 pass, 0 fail |
| `docs-cli-reference.test.ts` | 20 pass, **8 fail** |
| `service-openapi-cli.test.ts` | 4 pass, 0 fail |
| `service-api-parity-ops.test.ts` | 12 pass, 0 fail |
| `proxmox-lifecycle-mcp.test.ts` | 14 pass, 0 fail |
| `proxmox-lifecycle-api.test.ts` | 10 pass, 0 fail |
| `core/reference.test.ts` | 1 pass, 0 fail |

Os seis últimos rodaram antes de um ajuste no texto da compressão do plano com
PBS; os demais rodaram depois dele.

As falhas:

- `proxmox-mcp-parity.test.ts`, "every leaf command of proxmox is behind a
  tool": lista os cinco commands novos. Passava antes do lote. Fica para o
  lote 2.
- `docs-cli-reference.test.ts`: os manuais de remote, omarchy, linux e server,
  em português e inglês, não citam os commands novos. O teste para no
  primeiro, `proxmox guest migrate`. Não rodei este arquivo antes do lote.
  Fica para o lote 5.

## Comportamentos além do texto do brief

Li o código público do Proxmox (`pve-manager`, `pve-storage`, `pve-container`,
`qemu-server` e `pve-guest-common`, branch `master`) para conferir a API.
Nenhum teste usa rede.

- **Volume no endereço:** os dois-pontos vão codificados e a barra vai como
  está, pelo transporte que já existe.
- **Mesmo volume em dois nós** (o `local` tem o mesmo nome em todos): apagar e
  restaurar são recusados, com os nós na mensagem. Não há `--node` para
  escolher.
- **Restaurar por cima:** roda no nó do guest. Se o backup está num
  armazenamento não compartilhado de outro nó, é recusado.
- **`--force` sem `--vmid`** é recusado. `--force` com um ID livre pede
  `--confirm`, mas não envia `force`.
- **Restaurar contêiner sem `--storage`:** o Proxmox usa `local`, que muitas
  vezes não aceita discos de contêiner. O plano diz "chosen by Proxmox".
  A web e a TUI deveriam pedir o armazenamento nesse caso.
- **`allowed_nodes` ausente** não impede a migração: tratei o campo como
  opcional, e a decisão fica com o Proxmox.
- **ISO local no CD:** a migração é recusada com o pedido de ejetar a mídia,
  porque `--with-local-disks` não resolve.
- **Disco local sem a opção:** `--dry-run` mostra o plano com
  `needsLocalDisks: true` e o aviso; a execução é recusada.
- **Alta disponibilidade:** a tarefa só pede a migração e pode terminar antes
  de o guest mudar. O resultado traz o nó lido depois, e o texto diz quando
  ele ainda está na origem.
- **`--notes`:** barra invertida e quebra de linha são escapadas, e o Proxmox
  troca `{{guestname}}`, `{{node}}` e `{{vmid}}`.
- **`type` e `vmid` do backup** podem ser nulos quando o nome do arquivo não
  diz o guest. Sem o tipo, a restauração é recusada.

## Não conferido

- Nenhum servidor Proxmox real nem `pvesh` real.
- `bun run validate`, `coverage`, `docs:coverage` e os testes da TUI e da web
  não foram rodados.
- A confirmação interativa (resposta no terminal) dos commands novos não tem
  teste; os casos usam `--yes`, `--confirm` ou o modo não interativo.
- Um backup restaurado num ID novo mantém a configuração guardada, inclusive o
  endereço MAC. Ligar a cópia junto da original pode dar conflito de rede. O
  Proxmox tem a opção `unique`, que esta spec não prevê.

## Próximos lotes

- Lote 2: rota de backups, OpenAPI, catálogo de operações, quatro tools e
  `shared/parity.ts`.
- Lotes 3 e 4: web e TUI.
- Lote 5: manuais.

## Revisão do orquestrador

Lote aceito em 25/12/2026. Rodei `bun run typecheck` (sem erros) e nove
arquivos de teste do núcleo, da CLI e das specs 0090 e 0091 juntos: 152
passando, 0 falhas.

Sobre os pontos para decidir:

1. `remove=0` fica. Criar um backup não pode apagar outro sem confirmação.
2. Nó fora de `allowed_nodes` segue recusado.
3. A trava por conexão durante a tarefa inteira segue como está.

O lote 2 acrescenta `unique=1` à restauração num ID novo, para a cópia não
sair com o mesmo endereço MAC da máquina original.
