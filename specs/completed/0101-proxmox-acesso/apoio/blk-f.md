#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, imagens, backups, agendamentos e a seção Acesso, com usuários, grupos, papéis, tokens e permissões |
| Aba Proxmox (TUI) | os mesmos dados e a tela do acesso |

#### Fluxo de informação e navegação

`/proxmox` → seção Acesso → aba → linha → detalhe → Editar ou Remover →
plano → resultado → leitura nova. Novo token → plano → segredo mostrado uma
vez → Dar permissão. Na TUI: tecla do acesso → lista → ação → plano →
confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Acesso — **Destino**:
  a seção Acesso de `/proxmox`.
- **Menu**: abas da seção Acesso — **Rótulo**: Usuários, Grupos, Papéis,
  Tokens e Permissões — **Destino**: a tabela de cada recurso.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Novo usuário: nome, realm (lista dos que existem), senha quando o realm a
  guarda no Proxmox, e-mail, nome e sobrenome, grupos, validade, ligado e
  comentário. Editar: os mesmos menos nome, realm e senha, com a nota de que a senha de um
  usuário existente é trocada no nó, com `pveum passwd`.
- Novo grupo: nome e comentário. Editar: comentário.
- Novo papel: nome e privilégios, em caixas agrupadas por área. Editar: os
  privilégios.
- Novo token: usuário, nome, comentário, validade e privilégios separados.
  Depois de criado, o segredo aparece uma vez, com copiar. Editar:
  comentário, validade e a separação.
- Dar permissão: caminho (com sugestões: `/`, `/vms`, `/vms/<id>`,
  `/storage/<nome>`, `/nodes/<nó>`), papel, quem recebe (usuário, grupo ou
  token) e propagar.
- Remover e tirar permissão: ações independentes, com o plano que diz o que
  sai junto.

#### Composição e disposição

A seção Acesso fica depois do armazenamento. Cinco abas, cada uma com um
`DataGrid` em largura total e a coluna ID (o identificador do item), e o
botão de criar da aba. O detalhe abre num painel na mesma tela. Em 390 px
as abas viram uma lista de seleção e a tabela, cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, abas) e os do módulo Proxmox das specs 0091 a 0100 (`Meta`,
`RadioCards`, `usePlannedForm`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada,
plano, plano recusado, enviando, erro do Proxmox, resultado e segredo
mostrado. A linha da tabela é link por mouse e teclado, as abas seguem o
padrão de teclado de abas, o motivo de uma ação desligada fica ligado a
ela, o campo de senha não é preenchido e é limpo depois do envio, e o
segredo do token fica numa região anunciada, some ao fechar e não volta.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID em cada aba da seção Acesso — Tarefa: T029
- **consultar**: a linha do item é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de usuário, grupo, papel, token e permissão, aberto pelo botão de criar de cada aba — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão do item, independente, que confirma a consequência antes de executar — Tarefa: T031

