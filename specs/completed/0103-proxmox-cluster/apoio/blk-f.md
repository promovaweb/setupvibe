#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, acesso, firewall, imagens, backups, agendamentos e a seção Cluster, com o quórum, os nós, a alta disponibilidade, os grupos e as opções do datacenter |
| Aba Proxmox (TUI) | os mesmos dados e a tela do cluster |

#### Fluxo de informação e navegação

`/proxmox` → seção Cluster → aba → linha → detalhe → Editar, Migrar ou
Remover → plano → resultado → leitura nova. Servidor sozinho → Criar
cluster, ou Entrar num cluster → plano com os avisos → nome digitado →
progresso → resultado. Na TUI: tecla do cluster → lista → ação → plano →
confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Cluster —
  **Destino**: a seção Cluster de `/proxmox`.
- **Menu**: abas da seção Cluster — **Rótulo**: Nós, Alta disponibilidade,
  Grupos e Opções — **Destino**: a leitura de cada uma.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Pôr na alta disponibilidade: máquina (lista das que não estão), grupo,
  estado pedido, limite de reinícios e de realocações, comentário. Editar:
  os mesmos menos a máquina.
- Migrar e realocar: o nó de destino.
- Novo grupo: nome, nós com prioridade, restrito, não voltar ao nó
  preferido, comentário. Editar: os mesmos menos o nome.
- Opções: teclado, idioma, console, tipo e rede da migração, limite de
  banda, prefixo de MAC, e-mail de origem, política de desligamento da alta
  disponibilidade e descrição.
- Criar cluster: nome e endereço do enlace; confirma com o nome digitado.
- Entrar num cluster: endereço e impressão digital do cluster (com a dica
  de onde copiar: "dados de entrada" na conexão do cluster) e o endereço
  do enlace; a tela mostra o plano e o `pvecm add` para copiar, sem campo
  de senha e sem enviar.
- Remover nó e tirar da alta disponibilidade: ações independentes, com o
  plano que diz a consequência; remover nó pede o nome digitado.

#### Composição e disposição

A seção Cluster fica depois da de firewall. No cabeçalho, o nome do
cluster, o quórum (votos presentes de esperados, com medidor) e o botão da
aba. Quatro abas: Nós e Alta disponibilidade e Grupos com um `DataGrid` em
largura total e a coluna ID (o nome do nó, o id da máquina, o nome do
grupo); Opções com um painel e Editar. O detalhe abre num painel na mesma
tela. Em 390 px as abas viram lista de seleção e a tabela, cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, abas, medidor) e os do módulo Proxmox das specs 0091 a 0102
(`Meta`, `RadioCards`, `ToggleList`, `usePlannedForm`). Componente novo
ganha story.

#### Estados e acessibilidade

Carregando, vazio, sem cluster, sem quórum, erro de leitura com tentar de
novo, permissão negada, plano, plano recusado, enviando, conexão caída
durante a entrada, erro do Proxmox e resultado. A linha da tabela é link
por mouse e teclado, as abas seguem o padrão de teclado de abas, o motivo
de uma ação desligada fica ligado a ela, e o comando do `pvecm` tem botão
de copiar.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID nas abas Nós, Alta disponibilidade e Grupos da seção Cluster — Tarefa: T029
- **consultar**: a linha do item é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de recurso e de grupo de alta disponibilidade, e de cluster, e o guia de entrada num cluster, aberto pelo botão de criar de cada aba — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão do item, independente, que confirma a consequência antes de executar — Tarefa: T031

