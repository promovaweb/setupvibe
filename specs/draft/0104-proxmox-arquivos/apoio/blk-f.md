#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, acesso, firewall, cluster, backups, agendamentos, as imagens (com as de disco, o envio e o modelo) e a seção Arquivos de cloud-init |
| `/proxmox/:connection/:vmid` | o detalhe da máquina, com os arquivos próprios no cloud-init |
| Aba Proxmox (TUI) | os mesmos dados e a tela dos arquivos de cloud-init |

#### Fluxo de informação e navegação

`/proxmox` → imagens → Enviar → arquivo e destino → plano → progresso →
resultado → lista nova. Imagem de disco → Criar modelo → plano com os
passos → progresso → resultado. Arquivos de cloud-init → linha → detalhe →
Editar ou Remover → plano → resultado. Máquina → cloud-init → arquivos
próprios → plano. Na TUI: tecla → lista → ação → plano → confirmação →
progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Arquivos de
  cloud-init — **Destino**: a seção Arquivos de cloud-init de `/proxmox`.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Enviar: o arquivo (escolha ou arrastar), o nó, o armazenamento (só os que
  aceitam o tipo, com o espaço livre), o nome no destino e, opcional, a
  soma de verificação.
- Criar modelo: a imagem de disco, o id, o nome, o armazenamento dos
  discos, a memória, os núcleos, a ponte e o tamanho do disco.
- Novo arquivo de cloud-init: o nome, o armazenamento, o nó e o conteúdo
  (campo de texto em fonte mono, ou um arquivo do computador). Editar: o
  conteúdo.
- Arquivos próprios da máquina: uma lista por parte (user, network, meta,
  vendor), com "nenhum".
- Remover imagem e remover arquivo: ações independentes, com o plano que
  diz a consequência.

#### Composição e disposição

As imagens de disco entram na lista de imagens que já existe, com o tipo; a
barra da seção ganha Enviar, e a linha de uma imagem de disco, Criar
modelo. A seção Arquivos de cloud-init fica depois da de imagens, com um
`DataGrid` em largura total e a coluna ID (o nome do arquivo). O detalhe
abre num painel na mesma tela, com o conteúdo em fonte mono. Em 390 px a
tabela vira cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, barra de progresso) e os do módulo Proxmox das specs 0091 a
0103 (`Meta`, `RadioCards`, `ToggleList`, `usePlannedForm`). Componente
novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada,
nenhum armazenamento que aceite o tipo, sem espaço, extensão recusada,
arquivo que já existe, arquivo em uso, conteúdo só pela conexão local,
plano, plano recusado, enviando com progresso, cancelado, erro do Proxmox e
resultado. A linha da tabela é link por mouse e teclado, a barra de
progresso tem nome e valor acessíveis, e o campo de arquivo funciona por
teclado.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Arquivos de cloud-init — Tarefa: T029
- **consultar**: a linha do arquivo é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de arquivo de cloud-init, de envio de arquivo e de modelo, aberto pelo botão de criar de cada seção — Tarefa: T030
- **editar**: ação de edição que abre o formulário com o conteúdo atual, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão do arquivo, independente, que confirma a consequência antes de executar — Tarefa: T031

