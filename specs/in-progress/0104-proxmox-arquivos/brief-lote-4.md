# Brief do lote 4 da spec 0104 (Proxmox: enviar arquivos, modelo de imagem de nuvem e arquivos de cloud-init, TUI)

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

Os lotes 1 a 3 da spec 0104 entregaram, na CLI, na API, no MCP e na web, o
envio de arquivos em fluxo, as imagens de disco, o modelo de máquina a
partir de uma imagem de nuvem e os arquivos próprios de cloud-init. Este
lote põe tudo isso na aba Proxmox da TUI. Os manuais ficam para o lote 5.

## As proteções (leia duas vezes)

- **O envio é em fluxo**: a TUI chama `runImageUpload` do núcleo com o
  caminho do arquivo e mostra o progresso pelo `onProgress` (bytes enviados
  de total, em medidor). Ela não lê o arquivo. Uma tecla cancela o envio em
  curso, com confirmação.
- **Conteúdo de arquivo de cloud-init é segredo possível**: a TUI mostra o
  conteúdo mascarado que o núcleo devolve e diz que está mascarado; não há
  "mostrar tudo" na TUI. Gravar pede o nome e o caminho de um arquivo de
  origem (`--from`); o plano não mostra o conteúdo. Por token de API, o
  painel mostra o caminho do arquivo no nó e as ações de ler e gravar
  aparecem desligadas com o motivo; remover vale.
- **Não sobrescrever nem apagar o que está em uso**: arquivo que já existe
  e snippet em uso vêm como plano recusado com as máquinas; a pessoa
  confirma digitando o nome do arquivo, o que liga `--overwrite` ou
  `--force`.
- **Modelo que para no meio**: o resultado mostra cada passo com símbolo,
  cor e palavra, o que falhou e o command que termina.
- **Não roube tecla de outra ação**: liste TODAS as teclas que a aba
  Proxmox trata fora de uma tela aberta (`ACTION_KEYS`, `LIFECYCLE_KEYS`,
  `BACKUP_KEYS`, `JOB_KEYS`, `HARDWARE_KEYS`, `MEDIA_KEYS`,
  `PROVISION_KEYS`, `NETWORK_KEYS`, `STORAGE_KEYS`, `ACCESS_KEYS`,
  `WALL_KEYS`, `CLUSTER_KEYS`, `CLOUD_KEY`, `CONSOLE_KEY` e as teclas
  soltas do `proxmox.ts`) e as de `shared/parity.ts`, ponha a lista no
  relatório, e escreva um teste que prova que nenhuma tecla nova tira uma
  antiga. As imagens já têm tela (`HARDWARE_KEYS.images`): Enviar e Criar
  modelo são ações dentro dela. Os arquivos de cloud-init ganham uma tela
  própria, numa tecla livre que chegue à tela (as maiúsculas `F`, `K` e `J`
  não chegam; veja os relatórios dos lotes 4 das specs 0102 e 0103).

## Leia antes

1. `setupvibe/specs/in-progress/0104-proxmox-arquivos/spec.md`: AC-021,
   AC-022, AC-023, FR-008, NFR-001 a NFR-004, a seção 10 e a seção 17, com
   a DEC-009.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato das leituras,
   as funções de plano e de execução, as recusas, o `onProgress`, a tabela
   de privilégios) e o do lote 3 (como a web resolveu o envio, o modelo, os
   arquivos e os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-hardware.ts` (a tela das imagens e o formulário de download),
   `proxmox-cloudinit.ts` (o cloud-init da máquina), `proxmox-cluster.ts` e
   `proxmox-cluster-forms.ts` (o modelo mais recente: tela aberta por
   tecla, detalhe, criar, alterar, remover, plano, resultado, a
   confirmação digitada e o comando mostrado), e os testes
   `setupvibe/shared/tests/tui-proxmox-cluster.test.ts` e
   `tui-proxmox-hardware.test.ts`.
5. `setupvibe/shared/proxmox/files.ts`.
6. O relatório do lote 4 da spec 0103, em
   `setupvibe/specs/completed/0103-proxmox-cluster/`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-files.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso envia um arquivo e confere o caminho
   nos argumentos, o medidor de progresso e o cancelamento. Outro grava um
   arquivo de cloud-init e confere que o plano e os quadros não trazem o
   conteúdo. Outro prova que nenhuma tecla nova tira uma antiga. Os textos
   são conferidos por chave nos dois idiomas, não pelo idioma do processo.
   Anote o RED no relatório antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-files.ts` (divida em
   `proxmox-files-*.ts` se passar de umas 900 linhas):
   - na tela das imagens: as imagens de disco na lista, com o tipo e o
     formato, o filtro por tipo, e as ações Enviar (caminho do arquivo, nó,
     armazenamento só entre os que aceitam o tipo, nome no destino, soma de
     verificação) e Criar modelo (na imagem de disco selecionada: id, nome,
     armazenamento, memória, núcleos, ponte, tamanho do disco);
   - a tela dos arquivos de cloud-init: a lista com armazenamento, nó,
     tamanho e uso, seleção de três sinais e filtro, e o painel com o
     conteúdo mascarado (ou o caminho no nó, por token) e as máquinas que
     usam; gravar, sobrescrever e remover;
   - no cloud-init da máquina, as quatro partes dos arquivos próprios, cada
     uma com escolha entre "nenhum" e os arquivos que existem; o plano
     mostra o atual e o novo e avisa que a parte `user` substitui o
     usuário, a senha e as chaves gerados;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido;
   - estados: carregando, vazio, nenhum armazenamento que aceite o tipo,
     sem espaço, erro de leitura, permissão negada com a dica do privilégio
     e o caminho (tabela do relatório do lote 1), e conteúdo só pela
     conexão local;
   - as teclas novas na barra de teclas com chips e na ajuda (`?`), `?` e
     `q` sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da lista de imagens com as de disco,
   da tela dos arquivos de cloud-init, do formulário de modelo e do
   progresso do envio em 80x24, 100x30, 120x40 e 200x60, os quadros da aba
   que mudarem, e as teclas dos commands novos em `shared/parity.ts`.

4. Dois acertos do núcleo, pedidos pelo lote 3, com teste em
   `shared/tests/proxmox-files-write.test.ts`:
   - `snippet write` recusa, no núcleo, um conteúdo que ainda traz o texto
     da máscara (o que a leitura mascarada devolve), com erro de uso que diz
     para escrever o valor verdadeiro. Vale para a CLI, a API e o MCP.
   - no modelo que parou, `finish` hoje traz `qm template 9001 (on node
     pve1)`, que não roda se for copiado. Cada item de `finish` passa a
     ser só o comando, e o nó vai num campo próprio (`finishNode`), que a
     CLI, a TUI, a API e o MCP mostram ao lado. Na web, ajuste só o ponto
     que mostra `finish` (em `web/src/modules/proxmox/`), o tipo em
     `web/src/lib/types.ts`, o hash em `web/tests/redesign-routes.json` e
     o teste que o confere.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês
(prefixo `px.fl.`). Se o teste do build da web reclamar de chaves da TUI no
pacote da web, siga o caminho das specs 0097 a 0103 (`TUI_ONLY_KEYS`).

Testes com quadros grandes (200x60) e muitos estados passam de 5 s com a
máquina carregada: dê a esses casos um limite de 20 s no próprio `test`.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
chamadas de ferramenta na mesma resposta e sem script que rode testes em
paralelo. O orquestrador não aprova pedido de permissão, e um comando assim
trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts`, `proxmox-create.ts`,
  `proxmox-hardware.ts`, `proxmox-jobs.ts`, `proxmox-media.ts`,
  `proxmox-cloudinit.ts`, `proxmox-console.ts`, `proxmox-network.ts`, `proxmox-storage.ts`, `proxmox-access*.ts`, `proxmox-firewall*.ts`, `proxmox-cluster*.ts` e os novos
  `setupvibe/shared/tui/proxmox-files*.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-files.test.ts` (novo)
- `setupvibe/shared/proxmox/files.ts`, `shared/commands/proxmox.ts`, `shared/service/api/openapi.ts`, `shared/mcp/tools.ts`, `shared/tests/proxmox-files-write.test.ts`, e na web só o que o item 4 das tarefas cita, para os dois acertos do núcleo e os quadros
  de referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-files.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-cluster.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-firewall.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-access.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-storage.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-network.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-console.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-cloudinit.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-media.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-hardware.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-create.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-jobs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 1500 bun test shared/tests/tui-proxmox-files.test.ts shared/tests/tui-proxmox-cluster.test.ts shared/tests/tui-proxmox-firewall.test.ts shared/tests/tui-proxmox-access.test.ts shared/tests/tui-proxmox-storage.test.ts shared/tests/tui-proxmox-network.test.ts shared/tests/tui-proxmox-console.test.ts shared/tests/tui-proxmox-cloudinit.test.ts shared/tests/tui-proxmox-media.test.ts shared/tests/tui-proxmox-hardware.test.ts shared/tests/tui-proxmox-create.test.ts shared/tests/tui-proxmox-jobs.test.ts shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O último comando de teste roda os dezesseis arquivos juntos de propósito: é ele que
mostra se o foco da Home vazou para a suíte seguinte. Rode um comando por
vez, sem grupos simultâneos: a máquina está com pouca memória. Rode também,
um por vez, `tui-virtual`, `tui-service`, `tui`, `proxmox-files-mcp`, `pin-wording` (em `web/tests`), `web-build` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 120x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0104 (Proxmox arquivos na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-4.md'
```
