#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós (cada nó vira link para a página dele), guests e as outras seções |
| `/proxmox/:connection/node/:node` | o nó: resumo, serviços, atualizações, rede e hora, certificados, registros, tarefas e energia |
| Aba Proxmox (TUI) | os mesmos dados na tela do nó |

#### Fluxo de informação e navegação

`/proxmox` → nó → página do nó → aba Serviços → ação → plano → progresso →
resultado. Aba Tarefas → linha → detalhe com o registro. Aba Rede e hora →
Editar → plano → resultado. Cabeçalho → Reiniciar ou Desligar → plano com
as máquinas → nome digitado → resultado → estado de conexão perdida até o
nó voltar. Na TUI: nó selecionado → tecla → tela do nó → parte → ação →
plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: lista de nós da página do Proxmox — **Rótulo**: o nome do nó —
  **Destino**: `/proxmox/:connection/node/:node`.
- **Menu**: abas da página do nó — **Rótulo**: Resumo, Serviços,
  Atualizações, Rede e hora, Certificados, Registros e Tarefas —
  **Destino**: a parte correspondente da mesma página.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Serviço: as ações Iniciar, Parar, Reiniciar e Recarregar na linha, com o
  plano; num serviço essencial, Parar fica desligado com o motivo e as
  outras pedem o toggle de confirmação a mais.
- Atualizações: o botão de atualizar a lista e o guia de instalação, com o
  comando em fonte mono e copiar.
- DNS: até três servidores e o domínio de busca. Fuso: uma lista com busca.
  O botão de atualizar liga quando algo mudou.
- Registros: o número de linhas, o período e o serviço, e Atualizar.
- Energia: Reiniciar e Desligar, ações independentes no cabeçalho, com o
  plano que mostra as máquinas ligadas e o campo que pede o nome do nó
  digitado.

#### Composição e disposição

A página do nó usa o `PageHeader` do módulo, com o nome, o estado e as
ações de energia. O resumo traz os medidores de processador, memória, troca
e disco e os avisos (atualização pendente, reinício pendente, certificado
perto de vencer, serviço com falha). As abas trazem cada parte; serviços e
tarefas em `DataGrid` em largura total com a coluna ID; o detalhe de uma
tarefa abre num painel na mesma tela, com o registro em fonte mono. Em 390
px as tabelas viram cartões e as abas rolam na horizontal dentro da própria
faixa.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, medidor, abas) e os do módulo Proxmox das specs 0091 a 0105
(`Meta`, `ToggleList`, `usePlannedForm`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, nó em dia, serviço essencial, plano, plano recusado, executando,
conexão perdida depois de reiniciar, erro do Proxmox e resultado. O estado
de um serviço e a validade de um certificado têm símbolo, cor e palavra. A
linha da tabela de tarefas é link por mouse e teclado, as abas seguem o
padrão de teclado de abas, e a caixa de registros tem nome acessível e não
rouba a rolagem.

#### Contrato CRUD

- **Operações**: listar, consultar, editar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID nas abas Serviços e Tarefas da página do nó — Tarefa: T029
- **consultar**: a linha da tarefa é link por mouse e teclado e abre o painel de detalhe dela na mesma tela, com o registro — Tarefa: T029
- **editar**: ação de edição que abre o formulário do DNS e do fuso com o valor atual, com o botão de atualizar liberado quando algo mudou — Tarefa: T030

