# Brief do lote 1 da spec 0104 (Proxmox: enviar arquivos, modelo de imagem de nuvem e arquivos de cloud-init, núcleo e CLI)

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0103 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0103 entregaram o Proxmox com máquinas, discos, imagens por
URL, backups, console, rede, armazenamentos, acesso, firewall e cluster. A
spec 0104 acrescenta três coisas: enviar um arquivo do computador (ISO,
modelo de contêiner ou imagem de disco), criar um modelo de máquina a
partir de uma imagem de nuvem num command só, e os arquivos próprios de
cloud-init (snippets e `cicustom`). Este lote faz o núcleo e a CLI. API do
serviço, MCP, web, TUI e manuais ficam para os lotes seguintes.

## As regras do arquivo e do conteúdo (leia duas vezes)

- **Envio em fluxo**: `image upload` não carrega o arquivo na memória nem o
  copia para um temporário. Ele é lido em fluxo (`Bun.file(...).stream()`
  ou equivalente) e vai no corpo multipart da requisição. O transporte
  ainda não envia corpo em fluxo: acrescente isso a
  `shared/proxmox/transport.ts` sem mudar o que existe, com um retorno de
  progresso (bytes enviados e total). Um teste confere, com um arquivo
  temporário pequeno e um transporte falso que conta os pedaços, que o
  corpo chega em pedaços e que nada do tipo `arrayBuffer()` do arquivo
  inteiro é chamado.
- **Conexão local**: o `pvesh` não faz multipart. Pela DEC-008, quando o
  armazenamento é de pasta, o envio copia o arquivo para a pasta do
  conteúdo (`<path>/template/iso`, `<path>/template/cache`,
  `<path>/import`; confira os nomes nos fontes), também em fluxo; quando
  não é de pasta, recusa com o motivo. Veja como as specs 0098 e 0099
  rodam comandos e escrevem arquivos pela conexão local, e use o mesmo
  caminho injetável, para os testes não tocarem o disco real.
- **Conteúdo de snippet é segredo possível** (DEC-004): entra só por
  `--from <arquivo>` (nunca como valor de opção nem pela entrada padrão em
  texto na ajuda), não aparece em plano, resultado, saída JSON, mensagem de
  erro, registro nem histórico. `snippet show` mascara os valores das
  chaves de senha (`password`, `passwd`, `hashed_passwd`, `chpasswd` e o
  que o módulo de cloud-init da spec 0097 já mascara: reaproveite) e só
  mostra tudo com `--reveal` num terminal interativo.
- **Snippets só pela conexão local** (DEC-003): confira nos fontes
  (`pve-storage`: `src/PVE/API2/Storage/Status.pm` e `Content.pm`) se
  alguma rota grava, lê o conteúdo ou apaga um snippet por token. O que
  houver, use e registre. O que não houver: `snippet show`, `write` e
  `remove` por token recusam antes de qualquer requisição, com o motivo e o
  caminho do arquivo no nó (`<path>/snippets/<nome>`); `snippet list`
  funciona nas duas conexões.
- **Não sobrescrever nem apagar o que está em uso**: arquivo que já existe
  pede `--overwrite`; snippet usado no `cicustom` de alguma máquina pede
  `--force` para remover, e o plano de sobrescrever lista as máquinas.
- **Modelo pela metade**: `image template` roda os passos na ordem e para
  no que falhar. O resultado diz cada passo feito, o que falhou e o command
  que termina o trabalho (ou o que apaga a máquina criada). Nada de apagar
  sozinho.
- Toda recusa de validação acontece antes de qualquer requisição de
  escrita.

## Leia antes

1. `setupvibe/specs/in-progress/0104-proxmox-arquivos/spec.md` inteira, com
   atenção a AC-001 a AC-011, aos requisitos FR-001 a FR-004, NFR-001 a
   NFR-003 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts`,
   `connections.ts`, `images.ts` (lista, download por URL, remoção e o
   acompanhamento de tarefa), `storage.ts` (conteúdos, pastas e espaço),
   `provision.ts` (criação de máquina), `cloudinit.ts` (máscara e
   `cicustom` lido), `resources.ts` e `cluster.ts` (o modelo mais recente
   de plano e de recusa por tipo de conexão).
4. `setupvibe/shared/commands/proxmox.ts`: os commands `proxmox image *`,
   `proxmox guest cloudinit *` e `proxmox cluster *`.
5. Os testes `setupvibe/shared/tests/proxmox-cluster-write.test.ts` e os de
   imagens e de cloud-init que já existem (o servidor falso, o `refused` e
   a busca do segredo).

## Tarefas deste lote

T001 a T011 e T024 a T026 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-files.test.ts` (AC-001 a AC-004) e
   `shared/tests/proxmox-files-write.test.ts` (AC-005 a AC-011). Rode e
   anote o RED no relatório antes do código. Os arquivos de teste são
   pequenos e ficam numa pasta temporária criada pelo teste.
2. T024, leitura, em `shared/proxmox/files.ts` (reaproveite `images.ts`,
   não duplique):
   - as imagens de disco (conteúdo `import`) na lista de imagens, com o
     tipo `disk` e o formato; `--kind disk` em `image list`;
   - `listUploadTargets`: por nó, os armazenamentos que aceitam `iso`,
     `vztmpl`, `import` e `snippets`, com o espaço livre e se são de pasta;
   - `listSnippets` (com `usedBy`: as máquinas cujo `cicustom` cita o
     volume) e `readSnippet` (conteúdo mascarado, só pela conexão local);
   - `custom` na leitura do cloud-init da máquina: por parte, o volume e se
     o arquivo existe.
3. T025, escrita, no mesmo módulo, cada uma com `plan...` e `run...`:
   `image upload`, `image download --kind disk` (amplie o download que
   existe), `image remove` para imagens de disco (amplie a remoção que
   existe; o plano cita os modelos criados por `image template`, que você
   reconhece por uma marca na descrição do modelo), `image template`,
   `snippet write`, `snippet remove` e as quatro partes do `cicustom` em
   `guest cloudinit set`, com a validação do AC-011.
4. T026: commands em `shared/commands/proxmox.ts`: `proxmox image targets`,
   `image upload <arquivo>`, `image template <volume>`, `proxmox snippet
   list|show|write|remove`, `--kind disk` em `image list` e `download`, e
   `--custom-user`, `--custom-network`, `--custom-meta` e `--custom-vendor`
   em `guest cloudinit set`. Todos com `--connection`; escritas com
   `--dry-run`, `--yes` e `--json`. Opções de `image upload`: `--node`,
   `--storage`, `--filename`, `--kind`, `--checksum`,
   `--checksum-algorithm`, `--overwrite`. De `image template`: `--vmid`,
   `--name`, `--node` (o do volume por padrão), `--storage`, `--memory`
   (2048), `--cores` (2), `--bridge` (`vmbr0`), `--disk-size` (em GiB, só
   aumenta), `--no-agent`, `--no-template` (deixa como máquina comum).
   De `snippet write <nome>`: `--storage`, `--node`, `--from`,
   `--overwrite`. De `snippet remove <volume>`: `--force`.

Decisões já tomadas, para você não parar:

- O tipo vem da extensão: `.iso` → `iso`; `.tar.gz`, `.tar.xz`, `.tar.zst`
  → `vztmpl`; `.qcow2`, `.raw`, `.vmdk`, `.img` com `--kind disk` →
  `import` (o `.img` sozinho segue como ISO, como hoje; confira nos fontes
  as extensões que o conteúdo `import` aceita, inclusive `.ova`, que fica
  fora).
- Snippets aceitam `.yaml`, `.yml` e `.json`, até 1 MiB, nome sem barra nem
  `..`.
- O progresso do envio na CLI usa o mesmo desenho de progresso dos
  downloads; em `--json` não há progresso, só o resultado.
- Os códigos de saída seguem os dos commands das specs 0091 a 0103.
- Erro do Proxmox chega inteiro ao operador, com segredos mascarados.
- Confira nos fontes públicos do Proxmox, pela rede (`pve-storage`:
  `src/PVE/API2/Storage/Status.pm` para `upload` e `download-url`,
  `src/PVE/Storage/Plugin.pm` e `DirPlugin.pm` para as pastas de cada
  conteúdo; `qemu-server`: `src/PVE/API2/Qemu.pm` e
  `src/PVE/QemuServer/Drive.pm` para `import-from`, `resize` e `template`,
  e `src/PVE/QemuServer/Cloudinit.pm` para o `cicustom`): os campos de cada
  rota, se o `upload` aceita token de API e o que ele devolve, as extensões
  aceitas por conteúdo, o formato do `import-from`, as partes do
  `cicustom`, o que cada rota devolve (tarefa ou valor) e os privilégios de
  cada operação. Se divergirem do que a spec descreve, siga a fonte e
  registre a diferença no relatório, com o privilégio de cada operação para
  o lote dos manuais. Os testes não usam rede.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&` e sem várias
chamadas de ferramenta na mesma resposta. O orquestrador não aprova pedido
de permissão, e um comando assim trava o lote. Não crie arquivos de teste
temporários fora da lista do brief.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/files.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`, `connections.ts`, `storage.ts`, `images.ts`, `provision.ts`, `cloudinit.ts` e `transport.ts`,
  para exportar, reaproveitar e ampliar o que já existe (o envio em fluxo no transporte, o tipo `disk` nas imagens, o `cicustom` no cloud-init); liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-files.test.ts` e
  `proxmox-files-write.test.ts` (novos)
- o roteador de commands, só se for preciso para o grupo `proxmox snippet`, com teste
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
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-files.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-files-write.test.ts < /dev/null)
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
`setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0104 (Proxmox arquivos na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-1.md'
```
