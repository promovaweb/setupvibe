# Relatório do lote 1 da spec 0101: módulo e CLI de acesso do Proxmox

O lote está pronto: os commands `proxmox access` leem e alteram usuários,
grupos, papéis, tokens e permissões. Os 58 testes novos passam e o typecheck
está limpo. Entre os testes vizinhos, um falha: a paridade com o MCP, porque os
22 commands novos ainda não têm tool.

As duas dúvidas do fim foram respondidas pelo orquestrador e aplicadas. A seção
"Complemento" traz o comportamento atual e prevalece sobre o texto anterior,
que registra a primeira entrega.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/proxmox/access.ts` | Novo: leituras, planos e escritas |
| `shared/tests/proxmox-access.test.ts` | Novo: AC-001 a AC-004, 18 casos |
| `shared/tests/proxmox-access-write.test.ts` | Novo: AC-005 a AC-011, 40 casos |
| `shared/commands/proxmox.ts` | Grupo `access` com 22 commands, cabeçalho e import |
| `shared/proxmox/storage.ts` | `clean` e `checkPassword` passam a ser exportados |
| `shared/proxmox/transport.ts` | `ConnectionOrigin` ganha `tokenId` opcional |
| `shared/proxmox/connections.ts` | `openTransport` preenche `origin.tokenId` |

`shared/proxmox/resources.ts`, o roteador, o catálogo da API e os testes antigos
não precisaram de mudança.

## RED observado

| Arquivo | Antes do código |
| --- | --- |
| `proxmox-access.test.ts` | Não carregava, por falta de `access.ts`; com um `listRealms` vazio só para carregar, 0 passaram e 18 falharam |
| `proxmox-access-write.test.ts` | 1 passou e 39 falharam |

O caso que já passava é o da senha como valor de opção: o parser recusava o
command inexistente e não repetia o valor. Ele só prova algo depois que os
commands existem.

Depois do código, dois casos de escrita ainda falharam por expectativa errada
do teste, e corrigi o teste:

- a requisição da senha fica em `plan.runs`, porque pode ir junto com outra;
- a permissão dada a um token sem privilégios separados não tem efeito, então o
  aviso de perda de acesso é testado com o usuário da conexão.

## Verificações

Cada arquivo rodou sozinho, com `TMPDIR=$HOME/.cache/tmp timeout 300 bun test
<arquivo>`. As contagens dos dois arquivos do lote são da última execução.

| Comando ou arquivo | Resultado |
| --- | --- |
| `proxmox-access.test.ts` | 18 passaram, 0 falharam, 122 verificações |
| `proxmox-access-write.test.ts` | 40 passaram, 0 falharam, 381 verificações |
| `bun run typecheck` | Sem erros, saída 0 |
| `cli-contracts.test.ts` | 4 passaram |
| `help-examples-edition.test.ts` | 3 passaram |
| `parity.test.ts` | 3 passaram |
| `service-api-parity-ops.test.ts` | 12 passaram |
| `service-api-parity.test.ts` | 4 passaram |
| `tui-proxmox.test.ts` | 38 passaram |
| `proxmox-mcp-parity.test.ts` | 9 passaram, **1 falhou** |

O caso que falha é `AC-018 every leaf command of proxmox is behind a tool`, que
lista exatamente os 22 commands de `proxmox access`. O lote do MCP o resolve.

Os outros `proxmox-*.test.ts` passaram sem falha:

| Arquivo | Casos | Arquivo | Casos |
| --- | --- | --- | --- |
| `proxmox-actions` | 13 | `proxmox-hardware-api` | 14 |
| `proxmox-api` | 15 | `proxmox-hardware-mcp` | 15 |
| `proxmox-backup-jobs` | 54 | `proxmox-images` | 41 |
| `proxmox-backup-update` | 14 | `proxmox-job-run` | 23 |
| `proxmox-backups` | 46 | `proxmox-jobs-api` | 13 |
| `proxmox-backups-api` | 13 | `proxmox-jobs-mcp` | 14 |
| `proxmox-backups-mcp` | 15 | `proxmox-lifecycle` | 21 |
| `proxmox-cloudinit` | 39 | `proxmox-lifecycle-api` | 10 |
| `proxmox-cloudinit-api` | 17 | `proxmox-lifecycle-mcp` | 14 |
| `proxmox-cloudinit-drive` | 24 | `proxmox-media-api` | 14 |
| `proxmox-cloudinit-mcp` | 14 | `proxmox-media-mcp` | 14 |
| `proxmox-connections` | 12 | `proxmox-migrate` | 16 |
| `proxmox-console` | 12 | `proxmox-network` | 22 |
| `proxmox-console-api` | 10 | `proxmox-network-api` | 19 |
| `proxmox-console-attach` | 23 | `proxmox-network-mcp` | 17 |
| `proxmox-console-mcp` | 11 | `proxmox-network-write` | 46 |
| `proxmox-create-api` | 14 | `proxmox-resources` | 14 |
| `proxmox-create-mcp` | 15 | `proxmox-snapshots` | 27 |
| `proxmox-disk-move` | 13 | `proxmox-storage` | 14 |
| `proxmox-guest-config` | 22 | `proxmox-storage-api` | 22 |
| `proxmox-guest-create` | 44 | `proxmox-storage-mcp` | 13 |
| `proxmox-guest-hardware` | 45 | `proxmox-storage-write` | 35 |
| `proxmox-guest-media` | 29 | `proxmox-transport` | 14 |

## Divergências da spec, pelas fontes do Proxmox

Li `pve-access-control` (branches `master` e `stable-bookworm`), o
`HTTPServer.pm` do `pve-manager` e o `pve-common`.

1. **A troca de senha não aceita token.** `PUT /access/password` tem
   `allowtoken => 0` nas duas branches, e o servidor responde 403. A conexão
   local é recusada por definição do brief. Implementei o AC-005 como está
   escrito: a requisição sai, o plano avisa e o erro 403 indica
   `pveum passwd <usuário>` no nó. Criar usuário já com senha funciona por
   token no realm `pve`.
2. **`1ops` é um nome de grupo válido.** A regra do Proxmox é
   `[A-Za-z0-9._-]+`. Segui a fonte, e o teste de nome inválido usa `ops team`.
3. **`root@pam` só é alterado por ele mesmo na `master`.** Um token de
   `root@pam` não conta como o próprio usuário, nem para criar ou remover os
   tokens dele. Não encontrei essa regra na `stable-bookworm`. O erro 403
   nesses alvos explica isso.
4. **Remover um papel não limpa as permissões que o citam.** A recusa de papel
   em uso, que a spec já pede, evita permissões órfãs.

### Privilégio de cada operação, para os manuais

| Operação | Privilégio |
| --- | --- |
| Ler usuários e tokens | `Sys.Audit` ou `User.Modify` em `/access/groups` |
| Ler grupos | `Sys.Audit`, `User.Modify` ou `Group.Allocate` em `/access/groups` |
| Ler papéis e realms | Nenhum além do acesso |
| Ler todas as permissões e as efetivas de outra pessoa | `Sys.Audit` em `/access` |
| Criar ou remover usuário | `Realm.AllocateUser` em `/access/realm/<realm>` e `User.Modify` em `/access/groups` |
| Alterar usuário | `User.Modify` em `/access/groups` |
| Criar, alterar ou remover grupo | `Group.Allocate` em `/access/groups` |
| Criar, alterar ou remover papel | `Sys.Modify` em `/access` |
| Criar, alterar ou remover token | `User.Modify` em `/access/groups` |
| Token sem privilégios separados, de outro usuário (`master`) | Também `Realm.AllocateUser` no realm e `Permissions.Modify` em `/` |
| Dar ou tirar permissão | `Permissions.Modify` no caminho |

## Escolhas que o brief não definia

- **Listas parciais.** O Proxmox corta as listas sem erro quando falta
  privilégio. As leituras trazem `complete`, e o texto avisa quando é `false`.
  Sem ver todas as permissões, a remoção de papel é recusada.
- **Datas** valem à meia-noite UTC. Uma data já exibida igual não gera mudança.
- **Senha junto com outros campos:** a senha vai primeiro. Se os outros campos
  falharem depois, o erro diz que a senha já mudou.
- **Senha de 8 a 64 caracteres**, e só em realm do tipo `pve`.
- **`--save-connection`** confere o nome antes de criar o token e é recusado na
  conexão local, que não tem endereço. Se o cofre falhar, o token criado é
  removido.
- **`--allow-self` também é pedido** ao tirar permissão de um grupo quando não
  dá para saber se o usuário da conexão está nele.
- **Papel precisa de ao menos um privilégio.** Nome iniciado por `PVE` é
  recusado, porque o Proxmox o reserva.
- **`permissions` sem `--subject`** mostra o acesso da própria conexão. Para
  `@group`, o command indica `acl list`, porque o Proxmox não calcula grupos.

## O que não foi conferido

- Nenhum servidor Proxmox real nem `pvesh` foi usado. As respostas falsas
  seguem as fontes lidas.
- A confirmação interativa dos commands novos não tem teste próprio; ela usa o
  `runChange` que os outros commands já usam.
- Não rodei `bun run validate`, `docs:coverage` nem os outros `tui-proxmox-*.test.ts`.
- O Proxmox não confere se a VM ou o storage do caminho existe, e o SetupVibe
  também não. A ajuda de `acl grant` diz isso.

## Próximos lotes

- API, MCP, web e TUI, com o caso de paridade que falha hoje.
- Manuais: os commands novos ainda não estão neles, e a cobertura deve acusar.
- API e MCP recebem o segredo do token em `secret`; eles precisam entregá-lo sem
  gravar em histórico de execução.

## Dúvidas

1. A troca de senha continua oferecida em `user set`, com o aviso, ou sai até
   existir uma conexão que a aceite?
2. Estas mudanças podem tirar o acesso do SetupVibe e hoje só geram aviso no
   plano: tirar o usuário da conexão de um grupo, remover o grupo dele, reduzir
   o papel dele e separar os privilégios do token. Devem pedir `--allow-self`
   também?

## Complemento

O orquestrador respondeu às duas dúvidas, e as mudanças estão no código.

### Troca de senha fora do escopo

`user set` com `--password-stdin` ou `--password-env` é recusado antes de
qualquer requisição, em toda conexão. O command nem lê a senha. A mensagem diz
que o Proxmox não aceita a troca por token de API e indica a interface dele ou
`pveum passwd <usuário>` no nó.

- O código de `PUT /access/password` saiu.
- As duas opções continuam aceitas em `user set`, ocultas na ajuda, só para dar
  essa resposta.
- O plano de `user set` voltou a ter uma requisição só, com `method`, `path` e
  `params`, sem `runs` nem `password`.
- Criar usuário já com senha não mudou.
- A API e o MCP podem usar `passwordChangeRefused(userid)`, de `access.ts`, para
  dar a mesma mensagem.

### Onde `--allow-self` passou a ser pedido

O plano traz `needsAllowSelf` e o aviso de que o SetupVibe pode perder o acesso.
Sem a opção, a recusa vem antes da escrita.

| Command | Quando pede | Quando não dá para saber |
| --- | --- | --- |
| `user set` | O usuário da conexão sai de um grupo com permissões | Pede, se o token não vê todas as permissões |
| `group remove` | O usuário da conexão está no grupo, com ou sem permissões | Pede, se os grupos dele não aparecem |
| `role set` | Sai privilégio de um papel dado ao token, ao usuário ou a um grupo dele | Pede, se faltam permissões ou grupos na leitura |
| `token set` | `--privsep` no token da conexão, hoje sem separação | Não se aplica |
| `acl revoke` | Como antes | Como antes |

- **`role remove` não tem `--allow-self`.** Papel em uso, ou cujo uso não dá para
  ver, já é sempre recusado, o que é mais forte.
- **A conexão local não pede a opção**, porque roda como root no nó e nenhum
  papel ou grupo a alcança.
- **`acl grant` só avisa** quando a permissão nova alcança a conexão e pode tomar
  o lugar das que vêm de cima. Não estava no pedido, e mantive assim.

### Testes do complemento

Escrevi testes e código juntos nesta parte, então não há RED observado. No
AC-005, os casos de troca de senha viraram recusa antes do envio. O AC-010
ganhou oito casos no lugar de um.

| Comando ou arquivo | Resultado |
| --- | --- |
| `proxmox-access.test.ts` | 18 passaram, 0 falharam, 122 verificações |
| `proxmox-access-write.test.ts` | 47 passaram, 0 falharam, 462 verificações |
| `bun run typecheck` | Sem erros, saída 0 |
| `cli-contracts.test.ts` | 4 passaram |
| `help-examples-edition.test.ts` | 3 passaram |
| `parity.test.ts` | 3 passaram |

Não repeti os outros testes vizinhos: o complemento só tocou `access.ts`, o
grupo `access` de `commands/proxmox.ts` e o teste de escrita.
`proxmox-mcp-parity.test.ts` deve continuar falhando até o lote do MCP.
