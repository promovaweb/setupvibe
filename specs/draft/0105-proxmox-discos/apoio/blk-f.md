#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, acesso, firewall, cluster, backups, agendamentos, imagens, arquivos de cloud-init e a seção Discos, com os discos e os pools |
| Aba Proxmox (TUI) | os mesmos dados e a tela dos discos |

#### Fluxo de informação e navegação

`/proxmox` → Discos → linha do disco → detalhe com SMART → Inicializar ou
Limpar → plano → confirmação → progresso → resultado → lista nova. Discos →
Criar pool → tipo, nome e discos → plano → progresso → resultado. Pool →
Remover → plano com as máquinas → nome digitado → resultado. Na TUI: tecla
→ lista → ação → plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Discos —
  **Destino**: a seção Discos de `/proxmox`.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Criar pool: o tipo (LVM, LVM-thin, ZFS ou diretório, em cartões com uma
  frase que diz para que serve cada um), o nó, o nome, os discos (só os sem
  uso, cada um com o modelo, o número de série e o tamanho) e o toggle de
  registrar o armazenamento. ZFS: o nível, a compressão e o ashift.
  Diretório: o sistema de arquivos.
- Inicializar: ação do disco vazio, com o plano.
- Limpar: ação independente do disco, com o plano que mostra as partições e
  o campo que pede o caminho do disco digitado.
- Remover pool: ação independente, com o plano que mostra as máquinas, os
  toggles de tirar o armazenamento e de limpar os discos, e o campo que
  pede o nome digitado.

#### Composição e disposição

A seção Discos fica depois da de armazenamento. Em cima, os pools por tipo,
em cartões com o medidor do livre. Embaixo, os discos num `DataGrid` em
largura total com a coluna ID (o caminho do disco). O detalhe abre num
painel na mesma tela, com os atributos do SMART em tabela e os números em
fonte mono. Em 390 px a tabela vira cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, medidor) e os do módulo Proxmox das specs 0091 a 0104
(`Meta`, `RadioCards`, `ToggleList`, `usePlannedForm`). Componente novo
ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, disco sem SMART, sem disco livre, disco em uso, disco do sistema,
plano, plano recusado, executando, erro do Proxmox e resultado. A saúde e o
uso têm símbolo, cor e palavra. A linha da tabela é link por mouse e
teclado, e o motivo de uma ação desligada fica ligado ao controle.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Discos — Tarefa: T029
- **consultar**: a linha do disco é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de pool, aberto pelo botão de criar da seção, e a ação de inicializar disco — Tarefa: T030
- **apagar**: ações de exclusão do pool e de limpeza do disco, independentes, que confirmam a consequência antes de executar — Tarefa: T031

