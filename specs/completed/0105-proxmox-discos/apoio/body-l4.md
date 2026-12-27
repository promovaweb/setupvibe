## O pedido

Os lotes 1 a 3 da spec 0105 entregaram, na CLI, na API, no MCP e na web, os
discos do nó (lista, SMART, inicializar, limpar) e os pools de
armazenamento (LVM, LVM-thin, ZFS e diretório). Este lote põe tudo isso na
aba Proxmox da TUI. Os manuais ficam para o lote 5.

## As proteções (leia duas vezes)

Limpar um disco e remover um pool apagam dados sem volta.

- **O disco é identificado em todo lugar** (NFR-002): caminho, modelo,
  número de série e tamanho na lista, no painel, na escolha de discos, em
  todo plano e em toda confirmação.
- **Conferência do disco**: `init`, `wipe` e `pool create` levam
  `--expect-serial` com o número de série que a tela mostrou (um por disco,
  na ordem dos discos). Disco sem número de série: a ação segue sem a
  conferência e o plano avisa com destaque.
- **Disco do sistema**: marcado com símbolo, cor e palavra; sem as ações de
  inicializar e de limpar, e fora da escolha de discos. Pool do sistema:
  sem a ação de remover, com o motivo.
- **Disco em uso**: as ações aparecem desligadas com o motivo (o dono).
- **Nome digitado**: limpar pede o caminho do disco digitado
  (`--confirm`), e remover pool pede o nome digitado (`--confirm-name`). A
  confirmação comum (Enter ou `y`) não basta.
- **Limpar só pela conexão local** (DEC-009): por token, a tela mostra o
  plano com o aviso e o comando do nó, e não executa.
- **Não roube tecla de outra ação**: liste TODAS as teclas que a aba
  Proxmox trata fora de uma tela aberta (`ACTION_KEYS`, `LIFECYCLE_KEYS`,
  `BACKUP_KEYS`, `JOB_KEYS`, `HARDWARE_KEYS`, `MEDIA_KEYS`,
  `PROVISION_KEYS`, `NETWORK_KEYS`, `STORAGE_KEYS`, `ACCESS_KEYS`,
  `WALL_KEYS`, `CLUSTER_KEYS`, as teclas da spec 0104, `CLOUD_KEY`,
  `CONSOLE_KEY` e as teclas soltas do `proxmox.ts`) e as de
  `shared/parity.ts`, ponha a lista no relatório, e escreva um teste que
  prova que nenhuma tecla nova tira uma antiga. Os discos ganham uma tela
  própria, numa tecla livre que chegue à tela (as maiúsculas `F`, `K` e `J`
  não chegam; veja os relatórios dos lotes 4 das specs 0102 a 0104; `'` e
  `` ` `` são candidatas, se estiverem livres e chegarem).

## Leia antes

1. `setupvibe/specs/in-progress/0105-proxmox-discos/spec.md`: AC-021,
   AC-022, AC-023, FR-008, FR-004, NFR-001 a NFR-004, a seção 10 e a seção
   17, com a DEC-009.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato das leituras, as
   funções de plano e de execução, as recusas, `expectSerial` no plano, a
   tabela de privilégios) e o do lote 3 (como a web resolveu a lista, o
   detalhe, o formulário de pool, as confirmações digitadas e os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-storage.ts` (a tela de armazenamento, com medidores),
   `proxmox-cluster.ts` e `proxmox-cluster-forms.ts` (tela aberta por
   tecla, detalhe, criar, remover com o nome digitado, plano, resultado e
   comando mostrado), `proxmox-files.ts` e `proxmox-files-forms.ts` (o
   modelo mais recente), e os testes
   `setupvibe/shared/tests/tui-proxmox-cluster.test.ts` e
   `tui-proxmox-files.test.ts`.
5. `setupvibe/shared/proxmox/disks.ts`.
6. O relatório do lote 4 da spec 0104, em
   `setupvibe/specs/completed/0104-proxmox-arquivos/`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-disks.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso cria um pool ZFS e confere
   `--expect-serial` na ordem dos discos nos argumentos. Outro prova que
   limpar não executa com a confirmação comum e executa com o caminho
   digitado. Outro prova que o disco do sistema não tem as ações. Outro
   prova que nenhuma tecla nova tira uma antiga. Os textos são conferidos
   por chave nos dois idiomas, não pelo idioma do processo. Anote o RED no
   relatório antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-disks.ts` (divida em
   `proxmox-disks-*.ts` se passar de umas 900 linhas):
   - a tela dos discos: em cima, o resumo com os pools (nome, tipo, nó,
     medidor do livre, saúde do ZFS, armazenamento ligado); a lista de
     discos com nó, modelo, tamanho, tipo, uso, saúde e desgaste, seleção
     de três sinais, grupos por nó, filtro e "só sem uso"; e o painel do
     disco selecionado com o número de série, as partições e o SMART
     (atributos em tabela para ATA, texto para NVMe, aviso quando o disco
     não informa);
   - o detalhe de um pool ZFS: estado, árvore de discos com os erros e a
     última verificação;
   - criar pool: o tipo, o nó, o nome, os discos sem uso (escolha única ou
     múltipla conforme o tipo), registrar o armazenamento, e os campos de
     ZFS (nível com a quantidade mínima, capacidade estimada, compressão,
     ashift) e de diretório (sistema de arquivos);
   - inicializar, limpar e remover pool (com as opções de tirar o
     armazenamento e de limpar os discos), com as proteções acima;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido;
   - estados: carregando, vazio, sem disco livre, erro de leitura,
     permissão negada com a dica do privilégio (`Sys.Audit` para ler,
     `Sys.Modify` para mudar, `Datastore.Allocate` para o armazenamento),
     nó offline e SMART que demorou;
   - saúde, uso e desgaste com símbolo, cor e palavra;
   - as teclas novas na barra de teclas com chips e na ajuda (`?`), `?` e
     `q` sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da lista de discos, do detalhe com
   SMART, dos pools e do formulário de pool ZFS em 80x24, 100x30, 120x40 e
   200x60, os quadros da aba que mudarem, e as teclas dos commands novos em
   `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês
(prefixo `px.dk.`). Se o teste do build da web reclamar de chaves da TUI no
pacote da web, siga o caminho das specs 0097 a 0104 (`TUI_ONLY_KEYS`).

Testes com quadros grandes (200x60) e muitos estados passam de 5 s com a
máquina carregada: dê a esses casos um limite de 20 s no próprio `test`.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
chamadas de ferramenta na mesma resposta e sem script que rode testes em
paralelo. O orquestrador não aprova pedido de permissão, e um comando assim
trava o lote.

