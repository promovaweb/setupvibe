# Relatório do lote 1 da spec 0097: núcleo e CLI do cloud-init do Proxmox

Entregues T001 a T015 e T028 a T030. Os testes do lote e o `typecheck`
passam. Dois arquivos de fora do lote falham, porque os commands novos ainda
não têm tool nem manual (lotes 2 e 5). Nenhum servidor Proxmox real foi usado.

## Arquivos

Criados:

- `shared/proxmox/cloudinit.ts`: leitura, `set`, unidade, regeneração, `dump`
  e `maskSecrets`.
- `shared/tests/proxmox-cloudinit.test.ts` (AC-001 a AC-009) e
  `shared/tests/proxmox-cloudinit-drive.test.ts` (AC-010 a AC-015).

Alterados:

- `shared/proxmox/resources.ts`: tipos, leitura a partir da configuração,
  pendentes e `cloudInit` no detalhe do guest.
- `shared/proxmox/guest-media.ts`: `isCloudInit` mudou para `resources.ts`,
  para não criar import circular; o módulo continua exportando o nome.
- `shared/proxmox/guest-hardware.ts`: `readConfig` passou a ser exportada.
- `shared/commands/proxmox.ts`: os cinco commands e a linha `Cloud-init` em
  `guest show`.
- `shared/service/api/routes/proxmox.ts`: só `cloudInit` no esquema do guest.
- `shared/core/cli/registry.ts` e `shared/core/cli/parser.ts`: `repeatable`,
  autorizado por você durante o lote. Os valores chegam unidos por quebra de
  linha; só `--ssh-key`, `--ip` e `--ip6` usam.
- `shared/tests/core/parser.test.ts`: dois casos novos.

`transport.ts` já aceitava `PUT` (`pvesh set`) e ficou como estava. Nenhum
teste antigo precisou de ajuste. `specs.md` já estava alterado antes do lote.

## RED observado

| Arquivo | RED antes do código |
| --- | --- |
| `proxmox-cloudinit.test.ts` | 38 falhas e 1 caso passando: o da opção `--password`, que o parser já recusava |
| `proxmox-cloudinit-drive.test.ts` | o arquivo não carregou, por falta de `../proxmox/cloudinit`; não houve RED caso a caso |
| `core/parser.test.ts` | sem RED: os casos entraram junto com o código |

Três expectativas mudaram depois do RED:

- a chave gravada que não dá para ler sai como `unknown`, sem repetir o texto;
- o aviso de pendentes no detalhe traz o tipo da falha, não a mensagem;
- uma linha com `{ name: a, passwd: X }` mantém o que vem antes da senha.

O caso `ssh-ed25519` sozinho saiu da conferência de eco, porque a mensagem de
ajuda cita esse tipo.

## Verificações

Última execução de cada arquivo:

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/proxmox-cloudinit.test.ts` | 39 passam, 0 falham |
| `bun test shared/tests/proxmox-cloudinit-drive.test.ts` | 24 passam, 0 falham |
| `bun test shared/tests/core/parser.test.ts` | 9 passam, 0 falham |
| `bun run typecheck` | sem erros |
| `cli-contracts.test.ts` | 4 passam, 0 falham |
| `help-examples-edition.test.ts` | 3 passam, 0 falham |
| `parity.test.ts` | 3 passam, 0 falham |
| `service-api-openapi.test.ts` | 3 passam, 0 falham |
| `service-api-parity-ops.test.ts` | 12 passam, 0 falham |
| `core/reference.test.ts` | 1 passa, 0 falham |
| `tui-proxmox.test.ts` | 38 passam, 0 falham |
| `tui-proxmox-media.test.ts` | 55 passam, 0 falham |
| `web/tests/modules/proxmox.test.tsx` | 19 passam, 0 falham |
| `proxmox-mcp-parity.test.ts` | 9 passam, **1 falha**: os cinco commands não têm tool (lote 2) |
| `docs-cli-reference.test.ts` | 20 passam, **8 falham**: os commands não estão nos manuais (lote 5) |

Os outros arquivos `shared/tests/proxmox-*.test.ts`, todos com 0 falhas:

| Arquivo | Passam | Arquivo | Passam |
| --- | --- | --- | --- |
| `actions` | 13 | `hardware-mcp` | 15 |
| `api` | 15 | `images` | 41 |
| `backup-jobs` | 54 | `job-run` | 23 |
| `backups-api` | 13 | `jobs-api` | 13 |
| `backups-mcp` | 15 | `jobs-mcp` | 14 |
| `backups` | 46 | `lifecycle-api` | 10 |
| `backup-update` | 14 | `lifecycle-mcp` | 14 |
| `connections` | 12 | `lifecycle` | 21 |
| `create-api` | 14 | `media-api` | 14 |
| `create-mcp` | 15 | `media-mcp` | 14 |
| `disk-move` | 13 | `migrate` | 16 |
| `guest-config` | 22 | `resources` | 14 |
| `guest-create` | 44 | `snapshots` | 27 |
| `guest-hardware` | 45 | `transport` | 14 |
| `guest-media` | 29 | `hardware-api` | 14 |

Desvio da regra: usei um laço do shell nas primeiras rodadas dos testes do
lote e um script Node nas regressões. Os arquivos rodaram um por vez, nunca
juntos.

## Conferido nos fontes do Proxmox

Lidos na branch `master` de `qemu-server` (`Qemu.pm`, `QemuServer.pm`,
`Cloudinit.pm`, `Network.pm`, `Drive.pm`) e de `pve-common`
(`JSONSchema.pm`, `Tools.pm`). A `master` pode estar à frente do Proxmox VE 8.

| Operação | Privilégio em `/vms/{vmid}` |
| --- | --- |
| Ler os pendentes | `VM.Audit` |
| `ciuser`, `cipassword`, `sshkeys`, `ciupgrade`, `ipconfigN` | `VM.Config.Cloudinit` |
| `nameserver`, `searchdomain` | `VM.Config.Cloudinit` ou `VM.Config.Network` |
| Criar ou remover a unidade | `VM.Config.Cloudinit` e `VM.Config.CDROM` |
| Regenerar | `VM.Config.Cloudinit` |
| `dump` | `VM.Audit`; `meta` pede também `VM.Config.Cloudinit` se houver senha gravada |
| Apagar um `unusedN` | `VM.Config.Disk`, e `Datastore.AllocateSpace` no armazenamento |

`check_vm_perm`, em `RPCEnvironment.pm` do `pve-access-control`, confirma a
tabela: a unidade pede os dois privilégios juntos, e o DNS aceita qualquer um
dos dois.

Diferenças em relação à spec e ao brief:

1. **Volume da unidade.** O Proxmox apaga o volume sozinho e não deixa
   `unusedN`. O command procura o `unusedN` mesmo assim e só o apaga se
   existir. O cenário "remover" de AC-011 descreve o caso raro.
2. **VM ligada.** Em `ide` e `sata` a mudança da unidade fica pendente até a VM
   parar. O plano avisa, e `destroyed` sai `false` nesse caso.
3. **Privilégios da unidade.** São `VM.Config.Cloudinit` e `VM.Config.CDROM`. A
   spec cita `VM.Config.Disk` e `Datastore.AllocateSpace`, que o fonte não
   confere na criação da unidade.
4. **Tamanho da rede.** O Proxmox só aceita de `/8` para cima, em IPv4 e IPv6.
   Segui o fonte no lugar de `/0`.
5. **Pendentes incompletos.** A rota não informa a troca de um `ipconfigN` que
   já existia, só a entrada e a saída. `pending` pode vir vazio com uma rede
   por aplicar.
6. **`dump` e `cicustom`.** O `dump` mostra a configuração gerada e ignora os
   arquivos de `cicustom`, que são os que a VM recebe.

## Escolhas feitas

- `guest cloudinit <vmid>` funciona como leitura e grupo ao mesmo tempo. A linha
  de uso da ajuda mostra `<subcommand> <vmid>`; a descrição explica.
- `params.sshkeys` do plano traz `(2 public keys)` no lugar do texto das chaves.
- `--ssh-key` vazio é recusado e indica `--no-ssh-keys`, para um arquivo vazio
  não apagar as chaves. A regra "valor vazio tira o campo" vale para os demais.
- `--drive` com `--remove` é recusado.
- `pending` também pode trazer `type`, `custom` e `name`, que o Proxmox informa.
- O plano usa `warning` (texto ou `null`), como os outros módulos.
- Uma chave privada passada como `--ssh-key '-----BEGIN...'` cai em "requires a
  value", porque o valor começa com hífen. Com `--ssh-key=` sai a recusa
  própria. Nenhum dos dois repete o texto.
- Se a configuração for gravada e a regeneração falhar, o erro diz as duas coisas.

## Não conferido

- Nada foi testado num servidor Proxmox nem com `pvesh` real.
- `bun run validate` e `docs:coverage` não foram rodados.
- A resposta exata de um Proxmox sem a rota de pendentes: trato 404, 501 e o
  texto de `pvesh` sem handler.

## Para os próximos lotes

- **Lote 2:** conferir como o catálogo de operações passa opções repetidas
  (texto com quebras de linha funciona no parser) e incluir em `EMPTY_OPTIONS`
  as que aceitam vazio (`--user`, `--nameserver`, `--searchdomain`). Ligar as
  duas tools, que resolvem `proxmox-mcp-parity`.
- **Lote 3:** `cloudInit` ainda não está em `web/src/lib/types.ts`; nenhum teste
  exigiu.
- **Lote 5:** manuais e a tabela de privilégios acima, que resolvem
  `docs-cli-reference`.

## Dúvida

O texto de AC-011 e a lista de privilégios da spec devem ser ajustados ao que o
fonte mostra (itens 1 e 3)? Não editei a spec.
