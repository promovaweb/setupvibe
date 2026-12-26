#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox/:connection/guests/:vmid` | detalhe do guest, com a seção Cloud-init da VM: unidade, usuário, chaves, rede por placa, DNS, pendências e as ações |
| Aba Proxmox (TUI) | os mesmos dados e ações, na tela do cloud-init da máquina selecionada |

#### Fluxo de informação e navegação

`/proxmox` → linha do guest → detalhe → seção Cloud-init → Editar, a
unidade ou Regenerar imagem → plano → progresso → o detalhe relido. Ver
configuração abre a leitura, sem plano.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seção Cloud-init no detalhe da VM — **Rótulo**: Editar —
  **Destino**: diálogo do cloud-init.
- **Menu**: seção Cloud-init — **Rótulo**: Adicionar unidade ou Remover
  unidade — **Destino**: diálogo da unidade.
- **Menu**: seção Cloud-init — **Rótulo**: Regenerar imagem — **Destino**:
  diálogo com o plano.
- **Menu**: seção Cloud-init — **Rótulo**: Ver configuração — **Destino**:
  diálogo com o texto gerado.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Editar: usuário; chaves públicas de SSH, uma por linha, com a contagem e o
erro por linha; para cada placa, IPv4 (Sem configuração, DHCP ou Endereço
fixo com endereço e gateway) e IPv6 (Sem configuração, Automático, DHCP ou
Endereço fixo); servidores de nomes; domínio de busca; o toggle "Atualizar
pacotes no primeiro início"; e, quando há senha gravada, o toggle "Tirar a
senha". Unidade: o armazenamento em lista. Regenerar: sem campo.

#### Composição e disposição

A seção fica no detalhe da VM, depois dos discos e das placas, como lista
de definições com as ações no cabeçalho. As ações abrem em diálogo, com o
resumo do plano antes de confirmar. No diálogo de edição, cada placa é um
grupo com o nome dela. Em 390 px os diálogos ocupam a tela.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (diálogo, diálogo de plano das
operações, toggle, seletor, área de texto, abas, estado vazio) e os do
módulo Proxmox das specs 0091 a 0096 (`RadioCards`, `Meta`,
`usePlannedForm`, `useNodeRead`). Componente novo ganha story.

#### Estados e acessibilidade

Sem unidade, com mudanças pendentes, carregando armazenamentos, sem
armazenamento, erro de leitura, nada mudou, chave inválida, plano, plano
recusado, tarefa em andamento, tarefa com falha e resultado. Ações com
nome acessível, foco visível, diálogo com foco preso, erro ligado ao campo
e texto gerado em região que rola pelo teclado.

#### Contrato CRUD

- **Operações**: editar
- As telas usam o mesmo `PageHeader` reutilizável.
- **editar**: ação de edição do cloud-init que abre o diálogo com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T033

