#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | a seção Grupos (pools e etiquetas) e a seleção múltipla com a barra de ações em grupo na lista de guests |
| `/proxmox/:connection/node/:node` | as ações de nó inteiro: ligar todas, desligar todas e migrar todas |
| Aba Proxmox (TUI) | os mesmos dados e ações na tela de grupos e na seleção múltipla |

#### Fluxo de informação e navegação

`/proxmox` → Grupos → pool → detalhe com os membros → Adicionar membro ou
Ligar o pool → plano → progresso por guest → resultado. `/proxmox` →
lista de guests → marcar → barra de ações → ação → plano → confirmação →
progresso → resultado. Etiqueta → filtro da lista. Página do nó → Migrar
todas → destino → plano com o que não pode ir → nome digitado →
progresso. Na TUI: tecla → tela de grupos; marcar guests na lista →
tecla da ação em grupo → plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Grupos —
  **Destino**: a seção nova, depois da lista de guests.
- **Menu**: cabeçalho da página do nó — **Rótulo**: Máquinas do nó —
  **Destino**: o menu com Ligar todas, Desligar todas e Migrar todas.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Pool: o nome (só na criação) e o comentário. Membros: a escolha de
  guests e de armazenamentos, com o pool atual de cada guest à vista e o
  toggle de mover.
- Etiquetas: pôr e tirar, com as etiquetas em uso sugeridas e as
  registradas do datacenter; o plano mostra o antes e o depois por guest.
- Ação em grupo: a ação, o limite de simultâneos, o toggle de parar no
  primeiro erro, e para desligar o tempo de espera; o plano lista cada
  guest; tudo que não é ligar pede a quantidade digitada.
- Nó inteiro: Ligar todas com plano; Desligar todas e Migrar todas (com o
  destino e o limite de simultâneas) com o nome do nó digitado.
- Remover pool: ação independente, com o nome digitado, só num pool vazio.

#### Composição e disposição

A seção Grupos usa o `PageHeader` e os cartões do módulo: à esquerda os
pools num `DataGrid` em largura total com a coluna ID, e embaixo as
etiquetas em uso como lista de etiquetas com a contagem. O detalhe do pool
abre num painel na mesma tela, com os membros e o uso somado em medidores.
Na lista de guests, a primeira coluna ganha a caixa de seleção, com
"marcar todos os filtrados"; a barra de ações em grupo aparece fixa no pé
da lista enquanto houver marcados, com a quantidade e as ações. O plano e
o progresso por guest ficam num diálogo, com a lista rolável. Em 390 px as
tabelas viram cartões e a barra de ações ocupa a largura, com as ações num
menu.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, medidor) e os do módulo Proxmox das specs 0091 a 0107
(`Meta`, `ToggleList`, `usePlannedForm`, o campo de nome digitado, a lista
de guests). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio (sem pool, sem etiqueta), erro de leitura com tentar de
novo, permissão negada, sem seleção, plano, plano recusado, executando com
progresso por guest, falha parcial, erro do Proxmox e resultado. O estado
de cada guest no progresso tem símbolo, cor e palavra, e as mudanças são
anunciadas numa região viva sem repetir a lista inteira. As caixas de
seleção têm nome acessível com o VMID e o nome, a seleção múltipla vale
por teclado (espaço marca, Shift estende), a barra de ações é alcançável
por teclado logo depois da lista, e a linha da tabela de pools é link por
mouse e teclado.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na seção Grupos da página do Proxmox — Tarefa: T029
- **consultar**: a linha do pool é link por mouse e teclado e abre o painel de detalhe dele na mesma tela, com os membros — Tarefa: T029
- **criar**: ação de criação que abre o formulário de pool — Tarefa: T030
- **editar**: ação de edição que abre o formulário do pool com o valor atual, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação independente de apagar o pool, com a confirmação do nome digitado e a recusa quando há membros — Tarefa: T030

