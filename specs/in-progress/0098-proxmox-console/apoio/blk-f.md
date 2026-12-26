#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós (com Abrir shell), guests, armazenamento, imagens, backups e agendamentos |
| `/proxmox/:connection/guests/:vmid` | detalhe do guest, com Abrir console e o command de terminal |
| Aba Proxmox (TUI) | os mesmos dados e a sessão de console da máquina selecionada ou do nó em foco |

#### Fluxo de informação e navegação

`/proxmox` → linha do guest → detalhe → Abrir console → a interface do
Proxmox em outra aba. Na TUI: máquina selecionada → tecla do console →
aviso com a tecla de saída → sessão → a mesma tela.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: ações do detalhe do guest — **Rótulo**: Abrir console —
  **Destino**: console da máquina na interface do Proxmox, em outra aba.
- **Menu**: cartão do nó — **Rótulo**: Abrir shell — **Destino**: shell do
  nó na interface do Proxmox, em outra aba.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Sem formulário. Abrir console e Abrir shell são links. O command de
terminal aparece em texto, com o botão de copiar.

#### Composição e disposição

No detalhe do guest, Abrir console fica entre as ações do cabeçalho, e o
bloco Console, na visão geral, traz o tipo, o texto de apoio e o command
de terminal. No cartão do nó, Abrir shell fica junto das ações do nó. Em
390 px o command quebra dentro do bloco, sem rolagem horizontal da página.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (botão como link, bloco de
comando com copiar, aviso) e os do módulo Proxmox das specs 0091 a 0097
(`Meta`). Componente novo ganha story.

#### Estados e acessibilidade

Console disponível, só gráfico (VM sem porta serial), máquina desligada,
modelo, nó offline e conexão sem endereço. O link diz no nome acessível
que abre em outra aba, o estado desligado traz o motivo ligado ao controle
e o botão de copiar anuncia que copiou.

#### Contrato CRUD

- **Operações**: consultar
- As telas usam o mesmo `PageHeader` reutilizável.
- **consultar**: o detalhe do guest mostra o tipo de console, o link e o command de terminal, alcançáveis por mouse e teclado — Tarefa: T027

