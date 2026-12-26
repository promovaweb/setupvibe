#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, armazenamento, imagens, backups e agendamentos (com Rodar agora) |
| `/proxmox/:connection/guests/:vmid` | detalhe do guest, com a mídia do leitor (Trocar mídia), a Ordem de boot e Mover em cada disco |
| Aba Proxmox (TUI) | os mesmos dados e ações |

#### Fluxo de informação e navegação

`/proxmox` → linha do guest → detalhe → Trocar mídia, Ordem de boot ou
Mover → plano → progresso → o detalhe relido. `/proxmox` → agendamentos →
Rodar agora → plano por nó → resultado por nó.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: linha do leitor de CD no detalhe da VM — **Rótulo**: Trocar
  mídia — **Destino**: diálogo de mídia.
- **Menu**: cabeçalho dos discos no detalhe da VM — **Rótulo**: Ordem de
  boot — **Destino**: diálogo da ordem.
- **Menu**: linha do disco — **Rótulo**: Mover — **Destino**: diálogo de
  disco no modo Mover.
- **Menu**: linha do agendamento — **Rótulo**: Rodar agora — **Destino**:
  diálogo com o plano por nó.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Trocar mídia: a ISO, em lista com as do nó, ou Sem mídia. Ordem de boot:
os dispositivos da VM em lista, com subir, descer e o toggle de entrar na
ordem. Mover: o armazenamento de destino, o toggle "Apagar o volume
antigo" e, em VM, o formato. Rodar agora: sem campo; o diálogo mostra as
máquinas por nó e pede a confirmação.

#### Composição e disposição

Todas as ações abrem em diálogo, com o resumo do plano antes de confirmar.
A ordem de boot é uma lista vertical com os botões de subir e descer em
cada linha, alcançáveis por teclado. Em 390 px os diálogos ocupam a tela.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (diálogo, diálogo de plano das
operações, toggle, seletor, estado vazio) e os do módulo Proxmox das specs
0091 a 0095 (`RadioCards`, `Meta`, `GuestDiskDialog`, `useNodeRead`).
Componente novo ganha story.

#### Estados e acessibilidade

Carregando ISOs e armazenamentos, sem ISO, sem outro armazenamento, erro
de leitura, nada mudou, plano, tarefa em andamento, tarefa com falha e
resultado. Ações com nome acessível, foco visível, diálogo com foco preso
e ordem de boot operável só pelo teclado.

#### Contrato CRUD

- **Operações**: editar
- As telas usam o mesmo `PageHeader` reutilizável.
- **editar**: ação de edição da mídia e da ordem de boot que abre o diálogo com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T032

