#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox/:connection/node/:node` | a aba Histórico: gráficos do nó e os maiores consumidores do nó |
| `/proxmox/:connection/guests/:vmid` | o histórico da máquina ou do contêiner |
| `/proxmox` | na seção de armazenamento, o uso ao longo do tempo e a previsão de cada armazenamento |
| Aba Proxmox (TUI) | os mesmos dados na tela do histórico |

#### Fluxo de informação e navegação

Página do nó → aba Histórico → período → gráficos → linha de um consumidor
→ detalhe do guest → histórico do guest. `/proxmox` → armazenamento →
uso ao longo do tempo e previsão. Na TUI: alvo selecionado (nó, guest ou
armazenamento) → tecla → tela do histórico → tecla do período → parte dos
consumidores ou da previsão.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: abas da página do nó — **Rótulo**: Histórico — **Destino**: a
  aba nova, ao lado das abas da spec 0106.
- **Menu**: detalhe do guest — **Rótulo**: Histórico — **Destino**: a
  parte nova da página do guest.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Não há formulário de escrita. Os controles são de leitura:

- o seletor de período (hora, dia, semana, mês, ano), como grupo de
  opções, com a escolha na URL;
- a escolha entre média e máximo;
- a métrica dos maiores consumidores;
- Atualizar, e tentar de novo em cada gráfico que falhou.

#### Composição e disposição

Os gráficos ficam em grade de duas colunas em telas largas e em uma coluna
em 390 px. Cada gráfico é um cartão com o título, o último valor em
destaque, a linha do tempo com o eixo de hora ou de data, as lacunas
visíveis, o mínimo, a média e o máximo em `Meta`, e a tabela equivalente
recolhida. Memória e disco mostram a linha do total. Rede e disco de guest
mostram as duas séries (entrada e saída, leitura e escrita) com legenda e
estilos que não dependem só de cor. Os maiores consumidores ficam num
`DataGrid` em largura total com a coluna ID. A previsão aparece no cartão
de cada armazenamento, com o estado em símbolo, cor e palavra.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, aviso, `RegionState`,
abas, e `Sparkline`, `SeriesPoints` e `Bars` de `viz/` como base) e os do
módulo Proxmox das specs 0091 a 0106 (`Meta`, as abas da página do nó). O
componente novo `TimeSeries` ganha story e entra em `INTERFACE.md`.

#### Estados e acessibilidade

Carregando, vazio (sem dado no período, com o motivo), lacunas, erro de
leitura por gráfico com tentar de novo, permissão negada, nó offline e
guest desligado. Cada gráfico tem nome acessível, um resumo em texto e uma
tabela equivalente dos valores alcançável por teclado. As séries se
distinguem por traço e rótulo, não só por cor. O seletor de período segue o
padrão de teclado de grupo de opções. A linha da tabela de consumidores é
link por mouse e teclado. O movimento respeita `prefers-reduced-motion`.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID na tabela dos maiores consumidores da aba Histórico da página do nó — Tarefa: T029
- **consultar**: a linha do consumidor é link por mouse e teclado e abre o detalhe do guest, com o histórico dele — Tarefa: T029

