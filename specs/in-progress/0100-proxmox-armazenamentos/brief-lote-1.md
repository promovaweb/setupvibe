# Brief do lote 1 da spec 0100: núcleo e CLI dos armazenamentos do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0099 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0099 entregaram o Proxmox com leitura, energia, snapshots,
clone, backups, migração, criação, recursos, imagens, discos, placas, mídia,
ordem de boot, cloud-init, console e a rede do nó. A spec 0100 acrescenta a
definição dos armazenamentos: ler, criar, alterar e remover armazenamento de
pasta, NFS, CIFS, Proxmox Backup Server, LVM, LVM thin e ZFS. Este lote faz
o núcleo e a CLI. API do serviço, MCP, web, TUI e manuais ficam para os
lotes seguintes.

## A regra do segredo e das proteções (leia duas vezes)

- A senha de um armazenamento CIFS ou Proxmox Backup Server **só entra por
  `--password-stdin` ou `--password-env <VARIÁVEL>`**, como o token da
  conexão (`secretFrom` em `shared/commands/proxmox.ts`). Não existe opção
  que receba a senha como valor. Ela vai ao Proxmox no corpo da requisição e
  não aparece em plano, resultado, saída JSON, mensagem de erro, registro
  nem histórico. O plano diz só "senha definida" ou "senha trocada".
- A leitura nunca devolve valor de segredo: só `hasPassword` e
  `hasEncryptionKey`. Todo texto que vem do Proxmox passa por máscara antes
  de sair (veja `maskSecrets` em `shared/proxmox/cloudinit.ts` e
  `maskSession` em `console.ts`); o valor da senha enviada também é
  mascarado se o Proxmox o repetir num erro.
- A chave de criptografia do Proxmox Backup Server fica fora: não há opção
  para ela.
- Remover tira só a definição; o plano diz que os dados ficam onde estão.
  O armazenamento do sistema do nó (`local`) não é removido nem desligado.
  Um armazenamento com discos de máquinas não é removido. Desligar um com
  discos de máquinas ligadas pede `--force`.
- Toda recusa acontece antes de qualquer requisição de escrita.

## Leia antes

1. `setupvibe/specs/in-progress/0100-proxmox-armazenamentos/spec.md`
   inteira, com atenção a AC-001 a AC-011, aos requisitos FR-001, FR-002,
   NFR-001 a NFR-003 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `resources.ts` (nós, guests e a leitura de uso que o
   command `proxmox storage` já faz), `backups.ts`, `images.ts` e
   `provision.ts` (leitura do conteúdo de um armazenamento),
   `backup-jobs.ts` (agendamentos e o destino de cada um) e `network.ts` (o
   modelo mais recente de leitura, plano com valor atual e novo, `--dry-run`
   e `--yes`, e o valor vazio que tira um campo).
4. `setupvibe/shared/commands/proxmox.ts`: o command `storage` que já
   existe, `secretFrom` e `runAdd` da conexão, e os commands
   `proxmox network *`.
5. Os testes `setupvibe/shared/tests/proxmox-network.test.ts` e
   `proxmox-network-write.test.ts`, para reaproveitar o transporte falso, e
   o teste da conexão que cobre `--token-stdin` e `--token-env`.

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-storage.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-storage-write.test.ts` (AC-005 a AC-011). Rode e
   anote o RED no relatório antes do código.
2. T024, leitura, em `shared/proxmox/storage.ts`:
   - `listStorages(transport, { type?, content?, node? })`: as definições
     de `GET /storage`, cada uma com `{ name, type, rawType, content[],
     nodes[] | null (todos), shared, enabled, editable, system, hasPassword,
     hasEncryptionKey, fields (os campos do tipo: path, server, export,
     mountOptions, share, username, domain, smbVersion, datastore,
     namespace, fingerprint, vgname, thinpool, pool, pruneBackups),
     usage[] }`. `type` é `dir`, `nfs`, `cifs`, `pbs`, `lvm`, `lvmthin`,
     `zfspool` ou `other`; `editable` é falso em `other`. `usage` vem de
     `GET /nodes/<nó>/storage` de cada nó online: `{ node, active, total,
     used, available }`; com `offlineNodes` na resposta.
   - `getStorage(transport, name)`: o detalhe, com `usedBy`: por nó, a
     contagem de discos de máquinas, imagens (ISO e modelos), backups e
     snippets, as máquinas com disco nele (vmid, nome, tipo e se está
     ligada) e os agendamentos de backup que gravam nele.
   - `system`: verdadeiro para `local` e para o armazenamento que guarda o
     disco raiz do nó quando a fonte permitir saber; registre no relatório
     a regra que ficou.
3. T025, escrita, no mesmo módulo, cada uma com `plan...` e `run...`:
   - criar, alterar e remover com os campos e as requisições dos cenários
     AC-005 a AC-010;
   - validação antes do envio (AC-011): nome (começa por letra, só letras,
     números, `-`, `_` e `.`, como o Proxmox exige), nome que já existe,
     tipo fora da lista, campo obrigatório do tipo ausente, opção que não
     vale para o tipo, caminho relativo, conteúdo desconhecido ou que o tipo
     não aceita, nó que não existe, impressão digital mal formada, senha
     ausente quando o tipo a exige (Proxmox Backup Server sempre; CIFS
     quando há usuário);
   - o conteúdo padrão de cada tipo, dito no plano;
   - alterar monta a requisição só com os campos que mudaram, `delete` para
     os tirados e o `digest` lido; campo que o Proxmox não deixa mudar
     depois de criado é recusado com a orientação de remover e criar; sem
     mudança, diz que nada mudou e não envia;
   - `--disable` e `--enable`; tirar um conteúdo em uso avisa no plano;
   - remover: as proteções acima e os avisos de imagens, backups e
     agendamentos;
   - trocar a senha por `set` com `--password-stdin` ou `--password-env`.
4. T026: commands em `shared/commands/proxmox.ts`, sob `proxmox storage`:
   `list` (`--connection`, `--type`, `--content`, `--node`),
   `show <armazenamento>`,
   `create <armazenamento>` (`--type`, `--content`, `--nodes`, `--disable`,
   `--path`, `--server`, `--export`, `--mount-options`, `--share`,
   `--username`, `--domain`, `--smb-version`, `--datastore`, `--namespace`,
   `--fingerprint`, `--vgname`, `--thinpool`, `--pool`, `--prune-backups`,
   `--password-stdin`, `--password-env`),
   `set <armazenamento>` (os campos que podem mudar, `--enable`,
   `--disable`, `--force`, e as duas opções de senha) e
   `remove <armazenamento>`. Escritas com `--dry-run`, `--yes` e `--json`.
   `--content` e `--nodes` aceitam lista separada por vírgula; `--nodes=`,
   `--mount-options=`, `--namespace=` e `--prune-backups=` tiram o campo.

Decisões já tomadas, para você não parar:

- `proxmox storage` sem subcommand segue exatamente como hoje (o uso por
  nó), com a mesma saída e a mesma tool. Se o registro de commands não
  aceitar um command com `run` e `subcommands` ao mesmo tempo, estenda o
  roteador para aceitar (o `run` vale quando o primeiro argumento não é um
  subcommand), com teste, e liste a mudança no relatório.
- Os códigos de saída seguem os dos commands das specs 0091 a 0099.
- Com `--password-stdin`, a entrada padrão é lida uma vez e a quebra de
  linha final é tirada; senha vazia é recusada.
- Erro do Proxmox chega inteiro ao operador, com segredos mascarados.
- Confira na documentação e nos fontes públicos do Proxmox, pela rede
  (`pve-storage`: `PVE/API2/Storage/Config.pm`, `PVE/Storage/Plugin.pm` e
  os plugins `DirPlugin`, `NFSPlugin`, `CIFSPlugin`, `PBSPlugin`,
  `LVMPlugin`, `LvmThinPlugin`, `ZFSPoolPlugin`): os campos de cada tipo, os
  obrigatórios, os fixos depois de criado, os conteúdos aceitos e o padrão
  de cada tipo, a regra do nome, o que `GET /storage` devolve sobre senha e
  chave (e como saber se há uma), e os privilégios (`Datastore.Audit`,
  `Datastore.Allocate`). Se divergirem do que a spec descreve, siga a fonte
  e registre a diferença no relatório, com o privilégio de cada operação
  para o lote dos manuais. Os testes não usam rede.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/storage.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`, `backups.ts`, `backup-jobs.ts`, `cloudinit.ts` e `transport.ts`,
  só para exportar ou reaproveitar o que já existe; liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-storage.test.ts` e
  `proxmox-storage-write.test.ts` (novos)
- o roteador de commands, só se for preciso para `proxmox storage` ter `run` e `subcommands`, com teste
- `setupvibe/shared/service/api/operations/catalog.ts`, só se um teste de
  contrato existente exigir que todo command esteja no catálogo: nesse caso
  registre os três de escrita com as opções e anote no relatório
- testes e snapshots existentes que quebrarem (ajuda da CLI, contratos):
  ajuste o mínimo e liste cada um no relatório

Não toque no resto da API do serviço, em `shared/parity.ts`, MCP, TUI, web,
docs nem na spec. Se um teste de paridade ou de cobertura de documentação
reclamar que os commands novos ainda não têm tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-storage.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-storage-write.test.ts < /dev/null)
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
`setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0100 (Proxmox armazenamentos na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-1.md'
```
