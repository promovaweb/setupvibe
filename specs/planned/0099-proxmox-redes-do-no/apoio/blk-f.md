#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, armazenamento, imagens, backups, agendamentos e a seção Rede, com as interfaces de cada nó e as mudanças pendentes |
| Aba Proxmox (TUI) | os mesmos dados e a tela da rede do nó em foco |

#### Fluxo de informação e navegação

`/proxmox` → seção Rede → linha da interface → detalhe → Editar ou
Remover → plano → resultado → a faixa de mudanças pendentes → Aplicar →
plano com a diferença → tarefa → leitura nova. Na TUI: nó em foco → tecla
da rede → lista → ação → plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Rede — **Destino**:
  a seção Rede de `/proxmox`.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Nova interface: tipo (Bridge, VLAN ou Bond), nó, nome, e os campos do
  tipo: portas e aceitar VLAN na bridge; interface e número na VLAN;
  membros, modo e primária no bond. Em todos: endereço e gateway em IPv4 e
  IPv6, MTU, subir no boot e comentário. O nome sugerido é o próximo livre.
- Editar: os mesmos campos com os valores atuais, sem o tipo e o nome; o
  botão de enviar libera quando algo mudou.
- Remover: ação independente, com o plano que diz o que a interface tem e
  quem a usa.
- Aplicar e Descartar: na faixa de mudanças pendentes, cada um com plano.

#### Composição e disposição

A seção Rede fica depois do armazenamento. Uma tabela por nó, em largura
total, com a coluna ID (o nome da interface). A faixa de mudanças pendentes
fica acima da tabela do nó, com a diferença numa região que rola. O detalhe
abre num painel na mesma tela. Em 390 px a tabela vira lista de cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`) e os do módulo Proxmox das specs 0091 a 0098 (`Meta`,
`RadioCards`, `usePlannedForm`, `useNodeRead`). Componente novo ganha
story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, com pendências, sem pendências, plano, plano recusado, tarefa em
andamento, tarefa com falha e resultado. A linha da tabela é link por mouse
e teclado, o motivo de uma ação desligada fica ligado a ela, e a diferença
pendente é uma região com foco pelo teclado.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Rede — Tarefa: T029
- **consultar**: a linha da interface é link por mouse e teclado e abre o painel de detalhe dela na mesma tela — Tarefa: T029
- **criar**: formulário de criação de bridge, VLAN e bond, aberto pelo botão Nova interface — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão da interface, independente, que confirma a consequência antes de executar — Tarefa: T031

