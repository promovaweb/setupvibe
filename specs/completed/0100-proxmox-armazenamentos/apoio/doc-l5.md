## O que documentar (spec 0100, já implementado)

Leia `setupvibe/specs/in-progress/0100-proxmox-armazenamentos/spec.md` e os
relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- commands `proxmox storage list`, `show`, `create`, `set` e `remove`, nas
  edições `remote`, `omarchy`, `linux` e `server`, com todas as opções e os
  padrões de cada uma (`--content` e `--nodes` com vírgulas, o valor vazio
  que tira um campo, `--enable`, `--disable`, `--force`,
  `--password-stdin`, `--password-env`); `proxmox storage` sem subcommand
  segue mostrando o uso por nó;
- os sete tipos (pasta, NFS, CIFS, Proxmox Backup Server, LVM, LVM thin e
  ZFS) em uma frase cada, os campos obrigatórios, os que não mudam depois
  de criado, os conteúdos que cada tipo aceita e o padrão, e o que aparece
  só para leitura (Ceph, iSCSI e os demais);
- a senha: só pela entrada padrão ou por variável de ambiente na CLI, por
  campo escondido na TUI e na web, por rota própria na API
  (`POST /storages` e `PUT /storages/:storage/secret`); nunca como valor de
  opção, na rota de operações nem pelo MCP; a leitura diz só se há senha; a
  chave de criptografia do Proxmox Backup Server fica fora; a conexão local
  não aceita senha (relatório do lote 1);
- o que o SetupVibe não faz: formatar disco, criar grupo de volumes, thin
  pool, pool ZFS ou pasta; apagar o conteúdo de um armazenamento removido;
- as proteções: o armazenamento do sistema não é removido nem desligado;
  um com discos de máquinas não é removido; desligar um com máquinas
  ligadas pede `--force`; remover tira só a definição; os avisos de
  imagens, backups e agendamentos;
- as quatro rotas e as três operações novas na API, as duas tools novas do
  MCP (de 85 para 87: `proxmox_storage_config` e `proxmox_storage_action`,
  sem campo de senha, com a recusa de criar Proxmox Backup Server e CIFS
  com usuário), a tabela na seção Armazenamento da web e a tela dos
  armazenamentos na TUI, com as teclas definidas pelo lote 4 (leia no
  relatório do lote 4 e em `shared/parity.ts`).

## Lista de pendências

Rode `(cd setupvibe && timeout 300 bun run docs:coverage --json < /dev/null)`
e zere todas as faltas. Elas ficam nos manuais `cli.md`, `mcp.md` e `tui.md`
de cada edição (`remote`, `omarchy`, `linux`, `server`, pt-BR e `en/`), no
mapa de comandos (`docs/comandos.md`, `docs/en/commands.md`,
`docs/comandos/README.md` e `docs/en/commands/README.md`) e onde mais o
relatório apontar. Se o `docs:catalog` gerar algum desses blocos, rode o
gerador do repositório em vez de editar o bloco à mão. Os testes
`shared/tests/docs-cli-reference.test.ts` e
`shared/tests/docs-mcp-reference.test.ts` precisam passar.

Atualize também, em pt-BR e en:

- a página de conceito `docs/conceitos/proxmox.md` e
  `docs/en/concepts/proxmox.md`: os armazenamentos, a regra da senha, as
  proteções, os privilégios do token (pela tabela do relatório do lote 1:
  `Datastore.Audit` para ler, `Datastore.Allocate` para criar, alterar e
  remover, com o caminho de cada um), com os papéis prontos que os contêm,
  e o que continua para as próximas versões, tirando dessa lista "criar
  armazenamentos". Confira cada privilégio e os papéis nos fontes públicos
  do Proxmox e registre no relatório o que divergir;
- um passo a passo curto: ligar um NAS por NFS como destino de backup,
  conferir que ficou ativo e apontar um agendamento para ele (com
  `proxmox backup job`, que já existe); e ligar um Proxmox Backup Server
  com a senha pela entrada padrão;
- o guia do usuário em `docs/user/`, onde ele trata das telas da web e da
  TUI, da API e do MCP, com as contagens de tools atualizadas;
- a seção de problemas: armazenamento que aparece inativo (servidor fora do
  ar, grupo de volumes ou pool que não existe no nó), senha recusada como
  valor de opção, criação com senha recusada na conexão local, criação de
  Proxmox Backup Server recusada pelo MCP, impressão digital mal formada,
  campo que não muda depois de criado, remoção recusada por discos de
  máquinas, conteúdo que o tipo não aceita e a permissão que falta em cada
  operação.

Antes de escrever uma dica de permissão, confira no código
(`shared/tui/i18n.ts`, `web/src/modules/proxmox/storage-messages.ts` e as
mensagens dos commands) o que as telas dizem. Se uma dica das telas estiver
errada ou incompleta, descreva no relatório com arquivo e linha: o
orquestrador corrige.

Nos exemplos, use endereços de documentação ou de rede privada (como
`10.0.0.5`) e nomes como `nas` e `pbs`; nenhum exemplo traz senha: use
`--password-stdin` com um `printf` que lê de uma variável, ou
`--password-env`. Na edição Remote um teste limita cada manual a um número
de linhas: junte linhas afins sem tirar informação, como o lote 5 das specs
0091 a 0099 fez. Uma opção de valor vazio vai como `--opcao=`, porque o
leitor de exemplos do teste descarta aspas vazias.

Regra de execução: um comando por vez, sem grupos em segundo plano nem
comandos encadeados com `sed` no meio: o orquestrador não aprova pedido de
permissão, e um comando assim trava o lote.

