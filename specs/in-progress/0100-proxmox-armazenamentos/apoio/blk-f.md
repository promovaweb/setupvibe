#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, imagens, backups, agendamentos e a seção Armazenamento, com os armazenamentos definidos, o uso por nó e as ações |
| Aba Proxmox (TUI) | os mesmos dados e a tela dos armazenamentos |

#### Fluxo de informação e navegação

`/proxmox` → seção Armazenamento → linha do armazenamento → detalhe →
Editar ou Remover → plano → resultado → leitura nova. Novo armazenamento →
tipo → campos do tipo → plano → resultado. Na TUI: tecla dos armazenamentos
→ lista → ação → plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Armazenamento —
  **Destino**: a seção Armazenamento de `/proxmox`.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Novo armazenamento: tipo (Pasta, NFS, CIFS, Proxmox Backup Server, LVM,
  LVM thin ou ZFS), nome, e os campos do tipo: caminho na pasta; servidor,
  exportação e opções de montagem no NFS; servidor, compartilhamento,
  usuário, senha, domínio e versão no CIFS; servidor, datastore, usuário,
  senha, namespace e impressão digital no Proxmox Backup Server; grupo de
  volumes no LVM, com o thin pool no LVM thin; pool no ZFS. Em todos:
  conteúdos aceitos, nós em que vale e ligado ou desligado.
- Editar: os campos que o tipo permite mudar, com os valores atuais; a
  senha fica vazia e só é trocada quando preenchida; o botão de enviar
  libera quando algo mudou.
- Remover: ação independente, com o plano que diz que só a definição sai,
  o que deixa de aparecer e quem usa.

#### Composição e disposição

A seção Armazenamento já existe com o uso por nó; ela ganha a tabela das
definições em largura total, com a coluna ID (o nome do armazenamento), e o
botão Novo armazenamento. O detalhe abre num painel na mesma tela, com o
uso por nó em medidores. Em 390 px a tabela vira lista de cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`) e os do módulo Proxmox das specs 0091 a 0099 (`Meta`,
`RadioCards`, `usePlannedForm`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, armazenamento desligado, inativo num nó, plano, plano recusado e
resultado. A linha da tabela é link por mouse e teclado, o motivo de uma
ação desligada fica ligado a ela, e o campo de senha tem rótulo, não é
preenchido com o valor atual e é limpo depois do envio.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Armazenamento — Tarefa: T029
- **consultar**: a linha do armazenamento é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação por tipo, aberto pelo botão Novo armazenamento — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão da definição, independente, que confirma a consequência antes de executar — Tarefa: T031

