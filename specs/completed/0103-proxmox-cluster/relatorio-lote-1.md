# Relatório do lote 1 da spec 0103 (Proxmox: cluster e alta disponibilidade, núcleo e CLI)

## Resultado

- T001 a T011 e T024 a T026 feitas. Os dois arquivos de teste do lote passam:
  14 e 35 testes.
- **`cluster join` não é enviado por nenhuma conexão.** O Proxmox recusa token
  de API nessa rota, e o `pvesh` só recebe a senha como argumento. O command
  mostra o plano, os avisos e o `pvecm add` pronto.
- **`cluster create` e `cluster node remove` só funcionam pela conexão
  local.** Por token de API, recusam antes de qualquer requisição e indicam
  `pvecm create` ou `pvecm delnode`.
- **Um teste existente falha, por causa dos lotes seguintes:**
  `proxmox-mcp-parity.test.ts` (9 passam, 1 falha) cobra uma tool do MCP para
  cada command, e os 20 commands novos ainda não têm. É a T028, do lote 2.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/proxmox/cluster.ts` | novo: leituras, planos e execuções |
| `shared/commands/proxmox.ts` | cabeçalho, import, `clusterCommand` e `haCommand` |
| `shared/tests/proxmox-cluster.test.ts` | novo: AC-001 a AC-004, 14 testes |
| `shared/tests/proxmox-cluster-write.test.ts` | novo: AC-005 a AC-011, 35 testes |

`resources.ts`, `connections.ts`, `storage.ts`, `access.ts`, `transport.ts`, o
roteador e o `catalog.ts` não mudaram: o que faltava já era exportado. Nenhum
teste ou snapshot antigo foi ajustado. O `specs.md` já estava alterado antes
do lote e não foi tocado.

## RED observado

Rodado antes de existir `cluster.ts` e os commands:

| Arquivo | Passam | Falham |
| --- | --- | --- |
| `proxmox-cluster.test.ts` | 0 | 14 |
| `proxmox-cluster-write.test.ts` | 0 | 35 |

Depois do RED, corrigi dois pontos do arquivo de escrita, antes da primeira
execução com o código: os nomes de cluster inválidos (um deles era lido como
opção pelo parser) e a expectativa sobre `params` do plano de entrada, que tem
`hostname` e `fingerprint`, sem a senha. A primeira execução com o código deu
34 passam e 1 falha (tirar tipo e rede da migração juntos), corrigida no
código.

## Verificações

Cada arquivo rodou num comando próprio, com
`TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo>`.

| Verificação | Resultado |
| --- | --- |
| `proxmox-cluster.test.ts` (última execução) | 14 passam, 0 falham |
| `proxmox-cluster-write.test.ts` (última execução) | 35 passam, 0 falham |
| `bun run typecheck` | saída 0 |
| `cli-contracts.test.ts` | 4 passam |
| `help-examples-edition.test.ts` | 3 passam |
| `parity.test.ts` | 3 passam |
| `service-api-parity-ops.test.ts` | 12 passam |
| `tui-proxmox.test.ts` | 38 passam |
| `proxmox-mcp-parity.test.ts` | 9 passam, **1 falha** (lote 2) |

Os outros `proxmox-*.test.ts`, todos com 0 falhas:

| Arquivo | Passam | Arquivo | Passam |
| --- | --- | --- | --- |
| `access-api` | 20 | `guest-create` | 44 |
| `access-mcp` | 15 | `guest-hardware` | 45 |
| `access` | 18 | `guest-media` | 29 |
| `access-write` | 47 | `hardware-api` | 14 |
| `actions` | 13 | `hardware-mcp` | 15 |
| `api` | 15 | `images` | 41 |
| `backup-jobs` | 54 | `job-run` | 23 |
| `backups-api` | 13 | `jobs-api` | 13 |
| `backups-mcp` | 15 | `jobs-mcp` | 14 |
| `backups` | 46 | `lifecycle-api` | 10 |
| `backup-update` | 14 | `lifecycle-mcp` | 14 |
| `cloudinit-api` | 17 | `lifecycle` | 21 |
| `cloudinit-drive` | 24 | `media-api` | 14 |
| `cloudinit-mcp` | 14 | `media-mcp` | 14 |
| `cloudinit` | 39 | `migrate` | 16 |
| `connections` | 12 | `network-api` | 19 |
| `console-api` | 10 | `network-mcp` | 17 |
| `console-attach` | 23 | `network` | 22 |
| `console-mcp` | 11 | `network-write` | 46 |
| `console` | 12 | `resources` | 14 |
| `create-api` | 14 | `snapshots` | 27 |
| `create-mcp` | 15 | `storage-api` | 22 |
| `disk-move` | 13 | `storage-mcp` | 13 |
| `firewall-api` | 15 | `storage` | 14 |
| `firewall-mcp` | 13 | `storage-write` | 35 |
| `firewall` | 23 | `transport` | 14 |
| `firewall-write` | 45 | `guest-config` | 22 |

Não rodei `bun run validate`, `coverage` nem `docs:coverage`. A cobertura dos
manuais deve reclamar dos commands novos até o lote 5.

## O que os fontes do Proxmox mostram

Fontes lidos na branch `master` dos repositórios públicos; `ClusterConfig.pm`
também na `stable-bookworm` (Proxmox VE 8).

### Criar, entrar e remover nó

As três rotas são registradas sem `permissions`, nas duas versões, com
`protected => 1`:

```perl
name => 'create',  path => '',             method => 'POST',
name => 'delnode', path => 'nodes/{node}', method => 'DELETE',
name => 'join',    path => 'join',         method => 'POST',
```

Sem `permissions`, só `root@pam` passa (`PVE/RPCEnvironment.pm`,
`check_api2_permissions`):

```perl
return 1 if $username eq 'root@pam';
raise_perm_exc('user != root@pam') if !$perm;
```

E num token o usuário é o identificador inteiro, que nunca é igual a
`root@pam` (`PVE/HTTPServer.pm`, `auth_handler`):

```perl
# the token-ID `<user>@<realm>!<tokenname>` is the user for token based authentication
$username = eval { PVE::AccessControl::verify_token($api_token); };
```

### Privilégios de cada operação

| Operação | Privilégio |
| --- | --- |
| `GET /cluster/status`, `/cluster/config/nodes`, `/cluster/config/join` | `Sys.Audit` em `/` |
| `GET /cluster/options` | qualquer usuário; sem `Sys.Audit` em `/` vem cortado, sem erro |
| `PUT /cluster/options` | `Sys.Modify` em `/` |
| Leituras de `/cluster/ha/` | `Sys.Audit` em `/` |
| Escritas de recurso, de grupo, `migrate` e `relocate` | **`Sys.Console` em `/`** |
| Criar cluster, entrar e remover nó | `root@pam` em pessoa |

### Diferenças para a spec

1. As escritas da alta disponibilidade pedem `Sys.Console`, não `Sys.Modify`.
   A suposição da seção 16 e o manual do lote 5 precisam disso.
2. `migrate` e `relocate` não devolvem tarefa. O Proxmox enfileira o pedido e
   responde com um objeto, que pode ter `comigrated-resources` e
   `blocking-resources`. O command diz que pediu e como acompanhar; com
   bloqueio, termina com código 5.
3. Os grupos saíram no `pve-ha-manager` 5.0.2, do Proxmox VE 9. A API responde
   `ha groups have been migrated to rules`, também num servidor novo sem grupo
   nenhum. A leitura devolve `supported: false`; as escritas recusam.
4. A impressão digital é um SHA-256 de 32 pares. O `AA:BB` da AC-010 é
   recusado.

## Decisões tomadas

- **Execução e plano separados.** Sem `--dry-run`, a recusa por falta de
  `root@pam` vem antes até das leituras. Com `--dry-run`, o plano lê o
  servidor e traz `refusal` e `command`.
- **A senha em `join`** só é lida no `--dry-run`, para conferir. Na execução
  nem é lida, porque nada a enviaria. O plano diz `set` ou nulo.
- **`--yes` e o nome digitado são os dois exigidos** em `create` e
  `node remove`, fora de um terminal interativo.
- **Quórum em `node remove`:** recusa também quando o cluster já está sem
  quórum, que é o caso de dois nós com um desligado. O Proxmox recusaria.
- **Opções sem `Sys.Audit`:** a leitura avisa que pode estar incompleta e
  `options set` recusa, porque mudar só metade da migração apagaria a outra.
- **Acréscimos:** `--link1` em `create` e `join`, e `--no-restricted` e
  `--no-nofailback` em `ha group set`, para desligar o que está ligado.

## Não conferido

- Nada rodou contra um Proxmox real, nem com o `pvesh` real.
- Que o `pvesh` executa como `root@pam`: li a chamada a
  `setup_default_cli_env`, não o código dela.
- A criação reinicia serviços do nó; se a leitura da tarefa falhar no meio, a
  mensagem diz que a ação começou. Isso não foi visto num servidor real.
- Os avisos de que um contêiner ligado é desligado para migrar e de que a
  configuração das máquinas de um nó removido se perde vêm do brief e do
  comportamento conhecido, não de um trecho lido.
- Na `master`, `migrate` tem um parâmetro `resource-type`. Envio só `node`,
  como a spec pede, e deduzi que o servidor o preenche pelo `sid`.
- As listas de teclado e idioma são as da `master`; uma versão antiga pode ter
  valores diferentes.

## Desvios das regras de trabalho

- Enviei várias chamadas de ferramenta na mesma resposta, embora o brief peça
  um comando por vez. Os testes foram um arquivo por comando, mas não medi se
  a ferramenta os executou estritamente em série.
- Alguns comandos de leitura e de edição foram encadeados com `;` ou `&&`.
- Baixei os fontes públicos do Proxmox para a pasta temporária da sessão.
  Nenhum arquivo temporário ficou no repositório.

## Para os próximos lotes e para o orquestrador

- **Spec:** ajustar AC-009, AC-010 e AC-011, a DEC-003 e as suposições ao que
  está acima. A rota própria de entrada (AC-012, AC-013), o formulário da web
  (AC-019) e o da TUI (AC-022) só podem mostrar o plano e o `pvecm add`.
- **Dúvida:** com a entrada sempre recusada, vale manter o campo de senha
  nessas superfícies? O `pvecm add` pergunta a senha no próprio nó. Sugiro
  tirar o campo.
- **Lote 2:** `requireClusterCreate`, `requireClusterJoin`,
  `requireNodeRemoval` e `requireTypedName` já estão exportadas; as execuções
  do módulo também as aplicam. Faltam `parity.ts`, tools e catálogo.
- **Lote 5:** manuais dos 20 commands, com `Sys.Console` na lista do token.

## Complemento (DEC-008)

Esta seção vale sobre o que está acima a respeito da senha, da `--confirm-node`
e do nó com máquinas em `cluster join`, e encerra a dúvida sobre o campo de
senha.

### O que mudou

- **`cluster join` não recebe mais senha.** Saíram `--password-stdin`,
  `--password-env`, a leitura e a conferência dela, e o campo `password` do
  plano. Uma opção de senha é recusada como desconhecida, sem repetir o valor.
- **`--confirm-node` saiu do `join`.** Em `node remove` ela continua.
- **Sem `--dry-run`, o `join` recusa** antes de qualquer requisição, com o
  motivo e o `pvecm add` pronto, nas duas conexões. `--yes` continua aceita,
  escondida da ajuda, para a resposta ser essa recusa.
- **Nó com máquinas:** o plano agora sai, com `guests` e o aviso para fazer
  backup e removê-las antes. Um nó que já está em cluster continua recusado.
- **`create` e `node remove`** ficaram como estavam.

### `migrate` e `relocate`

Ficaram como estavam, só com `node`. O `resource-type` da `master` não é
obrigatório (`PVE/API2/HA/Resources.pm`):

```perl
description => 'The resource type. Automatically determined from the service ID.',
```

O `resolve_type` da mesma rota o tira do `sid`. O `relocate` só declara `sid` e
`node`. Isso resolve o item correspondente de "Não conferido".

### Arquivos do complemento

`shared/proxmox/cluster.ts`, `shared/commands/proxmox.ts` e
`shared/tests/proxmox-cluster-write.test.ts`. A AC-010 segue com cinco testes:
quatro foram reescritos e o de `join-info` não mudou. Os testes foram ajustados
junto com o código, sem um RED separado.

### Verificações do complemento

Um comando por vez, sem encadear:

| Verificação | Resultado |
| --- | --- |
| `proxmox-cluster-write.test.ts` | 35 passam, 0 falham |
| `proxmox-cluster.test.ts` | 14 passam, 0 falham |
| `cli-contracts.test.ts` | 4 passam, 0 falham |
| `help-examples-edition.test.ts` | 3 passam, 0 falham |
| `bun run typecheck` | sem erros |

Os demais `proxmox-*.test.ts` não foram repetidos. O
`proxmox-mcp-parity.test.ts` deve seguir com a falha dos commands sem tool, até
o lote 2.
