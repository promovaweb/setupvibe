# Brief do lote 1 da spec 0101: núcleo e CLI do acesso do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0100 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0100 entregaram o Proxmox com máquinas, discos, imagens,
backups, console, a rede do nó e os armazenamentos. A spec 0101 acrescenta
o controle de acesso: ler, criar, alterar e remover usuários, grupos,
papéis e tokens de API, e dar e tirar permissões. Este lote faz o núcleo e
a CLI. API do serviço, MCP, web, TUI e manuais ficam para os lotes
seguintes.

## A regra dos segredos e do próprio acesso (leia duas vezes)

- A senha de um usuário **só entra por `--password-stdin` ou
  `--password-env <VARIÁVEL>`**, com o mesmo código da senha de
  armazenamento da spec 0100 (`shared/commands/proxmox.ts` e
  `shared/proxmox/storage.ts`). Não existe opção que receba a senha como
  valor. Ela vai ao Proxmox no corpo da requisição e não aparece em plano,
  resultado, saída JSON, mensagem de erro, registro nem histórico.
- O **segredo de um token novo** vem do Proxmox uma vez (`value` na
  resposta da criação). O command o entrega no resultado para a pessoa
  (texto e `--json`), com o aviso de que não será mostrado de novo, e ele
  não entra no registro de execução nem em nenhum arquivo. Com
  `--save-connection <nome>`, o segredo vai direto ao cofre como o de uma
  conexão nova (mesma URL e mesma opção de certificado da conexão em uso,
  pelo código de `addConnection`) e não é mostrado. Confira como o registro
  de execução grava resultados e garanta que este fica de fora; teste
  procurando o valor em todos os arquivos da pasta de dados.
- Toda leitura sai sem segredo. Todo texto do Proxmox passa por máscara, e
  o valor de uma senha enviada é mascarado se o Proxmox o repetir.
- **Próprio acesso** (NFR-003, DEC-004): a conexão em uso tem um token
  (`usuário@realm!nome`). O usuário e o token dela não são removidos nem
  desligados, e a validade deles não é posta no passado. `root@pam` não é
  removido nem desligado. Tirar (`acl revoke`) uma permissão dada ao token
  da conexão, ao usuário dele ou a um grupo dele pede `--allow-self`, com o
  aviso de que o SetupVibe pode perder o acesso. Na conexão local (roda
  `pvesh` como root) valem as proteções de `root@pam`.
- Papel que vem com o Proxmox (`special`) não é alterado nem removido.
  Papel citado em permissões não é removido.
- Toda recusa acontece antes de qualquer requisição de escrita.

## Leia antes

1. `setupvibe/specs/in-progress/0101-proxmox-acesso/spec.md` inteira, com
   atenção a AC-001 a AC-011, aos requisitos FR-001 a FR-004, NFR-001 a
   NFR-003 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts` (o identificador do token de cada conexão,
   `addConnection`, o cofre), `resources.ts`, `storage.ts` (o modelo mais
   recente de leitura, plano com valor atual e novo, senha, máscara e
   `guestsHidden`, que já lê `/access/permissions`) e `console.ts`
   (`maskSession`).
4. `setupvibe/shared/commands/proxmox.ts`: os commands
   `proxmox storage *` (senha por entrada ou variável, valor vazio que tira
   um campo, `run` junto de `subcommands`) e `proxmox connection add`.
5. Os testes `setupvibe/shared/tests/proxmox-storage.test.ts` e
   `proxmox-storage-write.test.ts`, para reaproveitar o servidor falso, o
   `expectHidden` e o `refused`.

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-access.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-access-write.test.ts` (AC-005 a AC-011). Rode e
   anote o RED no relatório antes do código.
2. T024, leitura, em `shared/proxmox/access.ts`:
   - `listUsers`: `{ userid, user, realm, email, firstname, lastname,
     comment, groups[], enabled, expire (data ou null), tokens (contagem),
     self (é o usuário da conexão), protected (root@pam ou self) }`;
   - `getUser`: o detalhe, com os tokens e as permissões dadas a ele e aos
     grupos dele;
   - `listGroups`: `{ groupid, comment, users[] }`;
   - `listRoles`: `{ roleid, privs[], builtin }`; `getRole`: com os
     caminhos e os sujeitos onde o papel é usado;
   - `listTokens`: `{ tokenid (usuário@realm!nome), userid, name, comment,
     expire, privsep, self (é o token da conexão) }`, de todos os usuários;
   - `listAcl({ path?, subject? })`: `{ path, type (user, group ou token),
     subject, roleid, propagate, self (alcança o acesso da conexão) }`;
   - `effectivePermissions({ subject, path? })`: os privilégios que valem,
     por caminho, de `GET /access/permissions` com `userid` e `path`;
   - `listRealms`: os realms e se cada um guarda senha no Proxmox (`pve`);
   - a lista dos privilégios conhecidos, lida dos papéis que vêm com o
     Proxmox (o papel `Administrator` tem todos).
3. T025, escrita, no mesmo módulo, cada uma com `plan...` e `run...`:
   - usuário: criar (com ou sem senha), alterar (e-mail, nome, sobrenome,
     comentário, grupos, validade, ligar e desligar; a senha por
     `PUT /access/password`), remover (o plano lista tokens e permissões
     que saem junto);
   - grupo: criar, alterar o comentário, remover (o plano lista os
     membros);
   - papel: criar com privilégios, alterar (`--privs` troca tudo,
     `--add-privs` e `--remove-privs` somam e tiram; o plano mostra atual e
     novo), remover;
   - token: criar (`--comment`, `--expire`, `--no-privsep`,
     `--save-connection`), alterar, remover; depois de criar um token com
     privilégios separados e sem permissão própria, o resultado avisa que
     ele ainda não pode nada e mostra o command de `acl grant`;
   - permissão: dar e tirar, com `--path`, `--role`, e um entre `--user`,
     `--group` e `--token`, `--no-propagate`; o plano de dar mostra os
     privilégios do papel;
   - validação antes do envio (AC-011) e as proteções de cima (AC-009 e
     AC-010); alterar sem mudança diz que nada mudou e não envia.
4. T026: commands em `shared/commands/proxmox.ts`, sob `proxmox access`:
   `user list|show|create|set|remove`, `group list|create|set|remove`,
   `role list|show|create|set|remove`, `token list|create|set|remove`,
   `acl list|grant|revoke` e `permissions` (`--subject`, `--path`). Todos
   com `--connection`; escritas com `--dry-run`, `--yes` e `--json`.
   `--groups` e os de privilégios aceitam lista separada por vírgula;
   `--groups=`, `--email=`, `--comment=` e `--expire=` tiram o campo.
   `--expire` aceita data `AAAA-MM-DD` ou `never`.

Decisões já tomadas, para você não parar:

- `token create` recebe o usuário e o nome como dois argumentos
  (`ana@pve setupvibe`); `token set` e `token remove` também. A leitura
  mostra o identificador inteiro (`ana@pve!setupvibe`).
- `acl list --subject` aceita usuário, `@grupo` ou token
  (`usuário@realm!nome`).
- Os códigos de saída seguem os dos commands das specs 0091 a 0100.
- Erro do Proxmox chega inteiro ao operador, com segredos mascarados.
- Na conexão local, criar usuário com senha e trocar senha são recusados
  antes da escrita, como a spec 0100 fez com a senha de armazenamento (o
  `pvesh` só a receberia como argumento). Criar token funciona: o segredo
  vem na resposta.
- Confira na documentação e nos fontes públicos do Proxmox, pela rede
  (`pve-access-control`: `PVE/API2/User.pm`, `Group.pm`, `Role.pm`,
  `ACL.pm`, `AccessControl.pm`, `PVE/AccessControl.pm`): os campos de cada
  recurso, a regra de nome de usuário, grupo, papel e token, como a lista
  de usuários traz os tokens (`full`), o que a criação de token devolve, o
  formato de `GET /access/acl` e de `/access/permissions`, como saber que
  um papel vem com o Proxmox (`special`), e os privilégios de cada operação
  (`Sys.Audit`, `User.Modify`, `Permissions.Modify`, `Sys.Modify`,
  `Realm.AllocateUser`, e o que um token pode fazer com os próprios
  tokens). Se divergirem do que a spec descreve, siga a fonte e registre a
  diferença no relatório, com o privilégio de cada operação para o lote dos
  manuais. Os testes não usam rede.

Regra de execução: um comando por vez, sem grupos em segundo plano nem
comandos encadeados com `sed` no meio: o orquestrador não aprova pedido de
permissão, e um comando assim trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/access.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`, `connections.ts`, `storage.ts` e `transport.ts`,
  só para exportar ou reaproveitar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-access.test.ts` e
  `proxmox-access-write.test.ts` (novos)
- o roteador de commands, só se for preciso para os grupos de `proxmox access`, com teste
- `setupvibe/shared/service/api/operations/catalog.ts`, só se um teste de
  contrato existente exigir que todo command esteja no catálogo: nesse caso
  registre os de escrita sem segredo com as opções e anote no relatório
- testes e snapshots existentes que quebrarem (ajuda da CLI, contratos):
  ajuste o mínimo e liste cada um no relatório

Não toque no resto da API do serviço, em `shared/parity.ts`, MCP, TUI, web,
docs nem na spec. Se um teste de paridade ou de cobertura de documentação
reclamar que os commands novos ainda não têm tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-access.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-access-write.test.ts < /dev/null)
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
`setupvibe/specs/in-progress/0101-proxmox-acesso/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0101 (Proxmox acesso na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0101-proxmox-acesso/relatorio-lote-1.md'
```
