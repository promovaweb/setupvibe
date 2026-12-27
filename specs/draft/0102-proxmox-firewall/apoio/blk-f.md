#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, acesso, imagens, backups, agendamentos e a seção Firewall, com regras, grupos, aliases, conjuntos de IP e opções de cada nível |
| Aba Proxmox (TUI) | os mesmos dados e a tela do firewall |

#### Fluxo de informação e navegação

`/proxmox` → seção Firewall → nível → aba → linha → detalhe → Editar, Mover
ou Remover → plano → resultado → leitura nova. Ligar o firewall → plano com
a regra que cobre a gerência, ou a recusa com Criar a regra. Na TUI: tecla
do firewall → nível → lista → ação → plano → confirmação → progresso →
resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Firewall —
  **Destino**: a seção Firewall de `/proxmox`.
- **Menu**: seletor de nível da seção — **Rótulo**: Datacenter, o nome de
  cada nó e Máquina — **Destino**: o firewall do nível escolhido.
- **Menu**: abas da seção Firewall — **Rótulo**: Regras, Grupos, Aliases,
  Conjuntos de IP e Opções — **Destino**: a tabela de cada recurso.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Nova regra: sentido (entrada ou saída) ou "usar um grupo"; ação (aceitar,
  descartar, rejeitar); macro (lista com busca) ou protocolo com portas de
  origem e de destino; origem e destino (endereço, faixa, alias ou
  conjunto, com sugestões); interface; registrar no log; comentário;
  ligada; posição (no fim, no começo ou numa posição). Editar: os mesmos,
  com os valores atuais.
- Mover: subir e descer na linha, ou "mover para a posição".
- Novo grupo: nome e comentário. Novo alias: nome, endereço e comentário.
  Novo conjunto: nome e comentário; entradas com endereço, "não casar" e
  comentário.
- Opções: ligado, política de entrada e de saída; na máquina, DHCP, filtro
  de IP, filtro de MAC, NDP e anúncio de roteador.
- Remover: ação independente, com o plano que diz o que sai junto e onde o
  item é usado.

#### Composição e disposição

A seção Firewall fica depois da de acesso. No cabeçalho, o seletor de
nível, o estado (ligado ou desligado, políticas, gerência coberta) e o
botão de criar da aba. Cinco abas, cada uma com um `DataGrid` em largura
total e a coluna ID (a posição da regra ou o nome do item). O detalhe abre
num painel na mesma tela. Em 390 px o seletor e as abas viram listas de
seleção e a tabela, cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, abas) e os do módulo Proxmox das specs 0091 a 0101 (`Meta`,
`RadioCards`, `ToggleList`, `usePlannedForm`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, firewall desligado, plano, plano recusado, enviando, erro do
Proxmox e resultado. A linha da tabela é link por mouse e teclado, as abas
seguem o padrão de teclado de abas, mover tem botões com nome acessível
(não depende de arrastar), o interruptor de ligar a regra tem rótulo, e o
motivo de uma ação recusada fica ligado a ela.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID em cada aba da seção Firewall — Tarefa: T029
- **consultar**: a linha do item é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de regra, grupo, alias, conjunto de IP e entrada, aberto pelo botão de criar de cada aba — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão do item, independente, que confirma a consequência antes de executar — Tarefa: T031

