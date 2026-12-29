# Design system do produto

<!-- markdownlint-disable MD013 -->

Este documento é a fonte normativa das escolhas macro de interface do projeto.
Ele orienta a composição de todas as telas antes do registro de componentes em
`INTERFACE.md`. Uma tela nova deve consultar este arquivo, as regras do domínio,
as permissões e as telas relacionadas.

## Classificação

| Campo | Valor |
| --- | --- |
| Escopo | Produto inteiro |
| Status | Ativo |
| Versão | 3.2.0 |
| Atualizado em | 2026-12-09 |
| Responsável | Luiz / Equipe SetupVibe |

## Política de direção

- Quando a pessoa não informa direção visual, os defaults deste documento ficam
  ativos para a entrega.
- Uma direção explícita pode substituir um default. Registre a alteração em
  `Exceções da entrega`, informe o alcance e não transforme uma exceção local em
  regra do produto sem confirmação.
- Regras de negócio, permissões, estados e linguagem do produto orientam a
  interface junto dos tokens. A aparência nunca deve esconder a ação principal,
  o estado do dado ou o caminho de recuperação.
- `INTERFACE.md` registra componentes, blocos, telas e composição local. Ele não
  duplica as escolhas macro deste arquivo.

## Revisão visual obrigatória

A revisão visual acontece durante o desenvolvimento de toda interface, mesmo
sem pedido da pessoa. Em cada tarefa, compare a tela renderizada ou
inspecionada com este sistema e com `INTERFACE.md`.

- Conferir bordas, espaçamentos, margens e padding entre shell, regiões,
  componentes, campos, ações e estados.
- Conferir tipografia: família, peso, tamanho, altura de linha, espaçamento de
  letras, hierarquia e quebra de texto.
- Conferir alinhamento, largura, overflow, foco, zoom, conteúdo curto e
  conteúdo longo nos viewports suportados.
- Registrar método, viewport, estados, ajustes e resultado no item `VISUAL` da
  tarefa. Para uma tarefa sem superfície visual, registrar `Não aplicável` e o
  motivo concreto.

Essa conferência é parte da entrega e não depende de a pessoa solicitar uma
revisão visual.

## Linguagem visual SaaS

A interface deve ser informativa, reconhecível e operacional. A personalidade
vem da combinação de tipografia, contraste, ritmo, linguagem, hierarquia dos
dados e tratamento dos estados. Não dependa de decoração para criar identidade.

- Mostre primeiro a pergunta que a tela responde, depois os dados e as ações.
- Use densidade suficiente para trabalho recorrente, com respiro entre grupos e
  leitura clara em telas pequenas.
- Prefira nomes do domínio a rótulos genéricos como “Item”, “Dados” ou “Ação”.
- Exiba unidade, período, origem, atualização e consequência quando o dado
  precisar desse contexto.
- Preserve a posição, filtros e valores preenchidos depois de erro ou retorno.
- Diferencie ação primária, ação secundária e ação destrutiva por posição,
  hierarquia e cor semântica.

## Dashboard canônico

Um dashboard responde a uma pergunta operacional do produto. Ele não é uma
coleção de cartões sem contexto.

- Comece com `PageHeader`, período ou escopo visível e filtros próximos da
  região que eles alteram.
- Use uma faixa curta de indicadores `KPI` para mostrar valor, unidade,
  período, comparação, fonte e ação possível.
- Depois dos indicadores, mostre a tendência ou distribuição principal e uma
  `DataGrid` ou lista para investigação detalhada.
- Cada visualização informa loading, vazio, erro e atualização. Gráficos têm
  alternativa textual ou tabular e não dependem apenas de cor.
- Preserve filtros, período e posição ao atualizar ou retornar de um detalhe.
- Em telas pequenas, empilhe as informações na ordem da tarefa e evite
  overflow horizontal sem necessidade. A responsividade preserva leitura,
  controles e ações nos breakpoints suportados.

## Primitives e blocos comuns

Use a base disponível no projeto antes de criar uma composição nova. Primitives
do `shadcn/ui` atendem controles e superfícies fundamentais, como `Button`,
`Input`, `Label`, `Select`, `Dialog`, `Drawer`, `Tabs`, `Table`, `Card`,
`Badge`, `Alert`, `Skeleton`, `Tooltip`, `Pagination` e `Breadcrumbs`.

Blocos gratuitos do ReUI podem acelerar `PageHeader`, navegação, filtros,
`DataGrid`, cartões de indicadores, painéis e estados de feedback. Adapte o
bloco aos tokens, dados, permissões e linguagem do produto. Não adicione uma
dependência somente pela aparência de um exemplo.

Ao reutilizar um primitive ou bloco, registre em `INTERFACE.md` sua origem,
arquivo, API, estados, comportamento de teclado e telas consumidoras. Uma
composição de catálogo serve como base; ela não substitui as regras deste
documento nem a arquitetura da aplicação.

## Boas práticas de interface

- Dê a cada tela um título orientado à tarefa, uma ação principal e um caminho
  claro de retorno.
- Use hierarquia visual consistente, alinhamento previsível, contraste
  suficiente, áreas de toque confortáveis e texto legível em zoom.
- Garanta navegação por teclado, foco visível, ordem de foco coerente,
  mensagens associadas aos campos e nomes acessíveis para controles.
- Não use cor, ícone ou posição como único meio de comunicar estado; combine
  texto, semântica e indicação visual.
- Mantenha feedback próximo da ação, evite bloquear o fluxo sem necessidade e
  respeite `prefers-reduced-motion`.
- Teste conteúdo curto e longo, telas pequenas e grandes, loading, vazio, erro,
  sucesso, disabled e ausência de permissão.

## Shell global

Todas as páginas autenticadas seguem o shell do produto, salvo exceção
registrada abaixo.

- O shell possui navegação persistente, área de trabalho, retorno de foco e
  caminho de navegação coerente.
- Cada tela começa com `PageHeader`, contendo contexto, título orientado à
  tarefa, descrição útil e ação primária quando houver.
- Ações secundárias ficam próximas do título ou da região que afetam. A ação
  destrutiva exige distinção visual e confirmação com consequência explícita.
- A página deve declarar loading, vazio, erro, sucesso, ausência de permissão,
  conteúdo parcial e alterações não salvas quando esses estados fizerem parte
  do fluxo.

### Breadcrumb obrigatório

- Toda tela da aplicação exibe um `Breadcrumb` dentro do shell global. A trilha
  usa nomes reais do produto e termina no título da tela atual.
- A hierarquia sempre inclui a equipe ativa antes do módulo e da tela, com o
  nome da equipe visível e um link para o contexto inicial dela. Nenhuma tela
  autenticada pode ocultar a equipe por reduzir a trilha.
- Em Laravel, procure primeiro o `Breadcrumb` ou `Breadcrumbs` existente, o
  layout que já o renderiza e o tipo de seus itens. Reaproveite essa estrutura,
  suas rotas e seus tokens; não crie uma segunda implementação paralela.
- Preserve a equipe e a tela atual em viewport estreito. Se os itens do meio
  precisarem ser recolhidos, use elipse acessível, sem remover os dois extremos
  nem o nome da equipe.
- O item atual usa estado sem link, `aria-current="page"` e nome acessível. Os
  itens anteriores são links reais, respeitam permissão e não dependem apenas
  de ícones ou cor.

## CRUD canônico

| Superfície | Composição obrigatória | Regras de uso |
| --- | --- | --- |
| Lista | `PageHeader` + resumo útil + `DataGrid` | Usar para comparação densa, busca, filtros, ordenação e paginação. Seleção e ações por registro seguem as operações declaradas. |
| Detalhe | `PageHeader` + `DetailLists` | Organizar atributos por assunto, destacar status e próxima ação. Adicionar atividade, relações ou histórico quando o domínio exigir. |
| Criar | `PageHeader` + seções de formulário em duas colunas responsivas | Cada seção tem coluna de contexto, painel de campos, labels visíveis, ajuda junto do campo e submit com estado de envio. |
| Editar | `PageHeader` + seções de formulário em duas colunas responsivas | Reaproveitar a estrutura de criar, exibir valores atuais, preservar alterações após falha e informar o resultado da gravação. |

### Reuso e ações por operação do CRUD

- Todas as telas de um CRUD usam o mesmo componente `PageHeader` reutilizável.
  Lista, detalhe, criação e edição variam título, descrição, breadcrumbs e
  ações por props ou configuração, sem duplicar markup.
- Componentes recorrentes de tabela, linha, ações, formulário, estados e
  feedback são criados uma vez, registrados em `INTERFACE.md` e reaproveitados
  por todas as telas compatíveis.
- O `DataGrid` da listagem ocupa toda a largura disponível. A coluna `ID` fica
  visível sempre, inclusive com outras colunas de negócio.
- A coluna de ações da linha segue a largura da coluna da tabela por container
  query, não a da janela: com a coluna estreita (celular ou detalhe lateral
  aberto), o link de detalhes vira ícone com nome acessível. Os botões da
  linha têm uma largura comum e 44 px com ponteiro grosso. No celular, filtros
  com mais de três opções viram select, e a tabela cabe sem rolar de lado
  (spec 0042).
- Siga `Operações:` no Contrato CRUD. Se incluir `consultar`, a linha inteira
  é um link para o detalhe por mouse e teclado. Exiba ação de edição se incluir
  `editar` e ação de exclusão se incluir `apagar`, ambas independentes do
  link da linha. Em `listar, criar`, mantenha linhas informativas e a ação
  de criação no cabeçalho.
- Apagar respeita permissão, mostra o registro alvo e confirma a consequência
  antes da execução.

### Navegação da lista

- Quando `Operações:` inclui `consultar`, a linha inteira é uma ação de
  navegação para o detalhe. O clique em qualquer célula e a ativação por
  teclado têm o mesmo resultado.
- Use um link acessível sobre a área da linha, como `data-row-link`, sem colocar
  um link dentro de outro ou transformar o `tr` em um elemento inválido.
- Checkboxes, menus, botões e outros controles da própria linha ficam dentro de
  `TableRowAction` ou equivalente, acima do link da linha, e não navegam para o
  detalhe ao serem usados.
- A linha só é clicável quando existe um destino claro. O estado hover, foco e
  seleção devem permanecer perceptíveis sem depender apenas de cor.

### Estrutura dos formulários

Criar e editar usam seções separadas para reduzir a carga de leitura e tornar a
revisão do registro previsível.

- Cada seção usa uma coluna de contexto à esquerda, com título e descrição, e
  um painel de formulário à direita.
- O painel organiza campos relacionados em duas colunas nos breakpoints largos,
  usando `grid-cols-2` ou a composição equivalente, e em uma coluna no mobile.
- Campos longos, ajuda extensa, upload, tabelas internas e mensagens de erro
  ocupam a largura total quando a tarefa exigir.
- Campos dependentes permanecem próximos e seguem a ordem natural de leitura;
  a grade nunca deve separar label, ajuda e erro do campo.
- O rodapé da seção ou do formulário mantém cancelar, salvar, loading, sucesso e
  erro próximos da ação. Em edição, alterações não salvas ficam protegidas.

### Formulários

- Labels são visíveis e não dependem de placeholder.
- Campos obrigatórios, formato aceito e origem do valor ficam claros antes do
  envio.
- A validação aponta o campo com borda, fundo ou ícone semântico vermelho e
  mostra a mensagem de erro abaixo do campo. O texto também deve ser anunciado
  por tecnologia assistiva.
- Quando houver vários erros, um resumo no início oferece links para cada campo.
- O foco vai para o primeiro erro após o envio. O valor digitado permanece salvo
  sempre que o servidor permitir nova tentativa.
- O botão de envio informa carregamento, sucesso ou falha sem duplicar pedidos.

## Estados e mensagens

| Estado | Conteúdo mínimo |
| --- | --- |
| Loading | Estrutura próxima do conteúdo final e indicação do que está sendo carregado. |
| Vazio | Motivo, orientação e ação para começar, quando existir. |
| Erro | O que falhou, ação de recuperação e suporte para contato quando necessário. |
| Sem permissão | Explicação curta sem expor dados protegidos e caminho para solicitar acesso. |
| Sucesso | Resultado concreto, próximo passo e retorno ao contexto anterior. |
| Parcial | Dados disponíveis, parte ausente e forma de atualizar. |
| Não salvo | Alterações pendentes, saída protegida e opção clara de continuar ou descartar. |

## Regras de negócio expostas na interface

- Ações visíveis respeitam papel, permissão e estado do registro.
- Transições de status exibem estado atual, próximo estado possível e efeito da
  operação.
- Exclusão, cancelamento e ações irreversíveis mostram consequência, alvo e
  confirmação antes de executar.
- Duplicidade, conflito de versão e falha de validação retornam à tela com os
  dados preservados.
- Histórico, autoria e data aparecem quando a atividade altera a leitura do
  registro.

## Cenários canônicos

### Lista com registros

```gherkin
Dado que a pessoa tem permissão para consultar registros
Quando abre a rota de lista
Então vê um PageHeader com contexto e ação principal
E vê um Breadcrumb com o nome da equipe e o título da tela
E vê os registros em um DataGrid com busca, filtros e ordenação adequados
E consegue identificar status, atualização e ação disponível por linha
```

### Lista vazia

```gherkin
Dado que não há registros para o escopo atual
Quando a pessoa abre a lista
Então vê uma mensagem que explica o motivo do vazio
E vê a ação para criar o primeiro registro quando a operação criar está no escopo e a pessoa tem permissão
```

### Visualização de detalhe

```gherkin
Dado que a pessoa tem acesso a um registro
Quando abre seu detalhe
Então vê o PageHeader com identificação, status e ações possíveis
E vê os atributos organizados em DetailLists
E encontra relações ou atividade quando o domínio exigir
```

### Criação válida

```gherkin
Dado que a pessoa tem permissão para criar
Quando preenche as seções do formulário em duas colunas e envia
Então vê o resultado da gravação
E é levada ao detalhe ou à lista conforme o fluxo definido
```

### Criação ou edição com erro de campo

```gherkin
Dado que a pessoa enviou um campo inválido
Quando o servidor retorna a falha
Então o campo fica com estado visual vermelho
E a mensagem aparece abaixo do campo
E o foco chega ao primeiro erro
E os demais valores permanecem preenchidos
```

### Sem permissão

```gherkin
Dado que a pessoa não possui a permissão necessária
Quando tenta abrir ou executar a ação
Então vê uma mensagem sem dados protegidos
E não recebe controles que não pode usar
```

### Erro de carregamento

```gherkin
Dado que a fonte de dados falhou
Quando a pessoa abre a tela
Então vê o estado de erro com causa compreensível
E encontra uma ação para tentar novamente
```

## Web autenticada

Estas regras valem para toda tela depois do login (spec 0044). O Luiz pediu
o redesenho em 07/12/2026 e apontou o painel web do Specsfy como referência
de estrutura e acabamento. A marca, as cores, os tokens e os módulos são os
do SetupVibe.

### Layout fluido (padrão)

- O conteúdo ocupa toda a largura entre a barra lateral e a borda da janela,
  de 1366 a 2560 px. Nenhuma página, casca ou faixa usa container centrado
  com largura máxima.
- Cada tela marca a sua grade com `data-layout="fluid"`. A grade ganha
  colunas nas quebras `xl` (1280 px), `2xl` (1536 px) e `3xl` (1920 px):
  painéis lado a lado, mais cartões por linha e tabelas largas.
- A medida de leitura mora dentro do cartão: texto corrido usa a classe
  `measure` e formulário curto tem a própria largura (26 rem).
- No celular (390 px) a grade vira uma coluna, sem rolagem lateral, com
  alvos de 44 px.

### Toggle no lugar de checkbox (padrão)

- Toda escolha de ligado ou desligado usa o `Switch` de
  `web/src/components/ui/switch.tsx`. Não existe `type="checkbox"` nem
  `role="checkbox"` na web.
- A seleção de linhas da `DataGrid` usa um `Switch` pequeno por linha. O
  "selecionar todos" do cabeçalho só fica ligado com todas as linhas
  marcadas e mostra o contador ao lado (`2 de 6`).
- Escolha entre poucas opções usa o `Segmented` (grupo de rádios), como o
  tema e os filtros de status.

### Superfícies e casca

- Três degraus: `paper` no fundo da página, `raised` nos cartões (borda de
  1 px `rule`, raio `lg` de 12 px, sem sombra) e `well` em cabeçalho de
  tabela, trilho de medidor e hover. Duas bordas (spec 0047): `rule` separa e
  fica quieta; `rule-strong` desenha o contorno de campo, select, toggle,
  grupo de rádios e botão de contorno, a 3:1 do fundo. `shadow-overlay` só em sobreposição:
  diálogo, menu e barra de lote.
- Barra lateral escura de altura inteira (`side-*`), fixa à esquerda: marca
  no topo, módulos em grupos com rótulo na ordem da TUI, ícone e tecla por
  item, contador de pendências vindo do `/overview` e rodapé com versão e
  estado da atualização. No celular ela abre como folha. Cada grupo abre e
  fecha pelo título, e o navegador guarda o estado de cada um. Na primeira
  visita só o primeiro fica aberto; abrir uma página abre o grupo dela. O
  grupo fechado mostra a soma das pendências e um losango quando tem a página
  atual. Cada grupo tem ícone, borda discreta e nome na própria cor
  (`--color-group-*`), misturada com a tinta da barra em cada paleta. Verde,
  âmbar e vermelho ficam para os estados, e o Monocromo segue em cinza. Os
  itens ficam recuados, ligados ao ícone do grupo por um fio. Painel e
  Migração no topo e Sobre no fim ficam em caixas iguais, em cinza, sem abrir nem
  fechar. Sistema (orquídea), Tailscale (cinza) e Docker (azul) são grupos próprios: o nome do grupo é o módulo e os
  itens são as telas dele.
- Barra superior com a trilha, o indicador de conexão (ponto com a
  palavra "Ao vivo"), idioma, tema em três rádios e a conta.
- `PageHeader` numa faixa de ponta a ponta, sem margem nem cantos, com o fundo pontilhado das capas dos kits (`hue-wash`)
  na cor do grupo da página, com ícone grande, título e descrição. As ações,
  quando existem, ficam numa linha própria logo abaixo da faixa, à direita. Todo
  botão de ação leva ícone `lucide-react` e texto.

### Dados visíveis

- Todo número desenhado vem da API. Nenhum valor é inventado ou estimado.
- Indicador ao vivo: anel de progresso (`Ring`, um `meter` com nome e
  valor), ícone no centro, número grande em texto e a linha das leituras
  (`Sparkline`).
- Parte de um todo: `Distribution`, com segmentos e legenda de número e
  palavra. Ela soma as mesmas linhas que a tela lista.
- Comparação de poucos valores: `Bars` (um `meter` por barra). Uso de um
  recurso: `MeterRow` ou `Meter`, calmo até 75%, aviso até 90% e erro acima.
- Estado em pílula (`StateBadge`): símbolo, cor e palavra, com fundo suave.
- Cabeçalho de painel com ícone em `PanelHeader`.

### Estado vazio

Região sem conteúdo usa `EmptyState`: caixa tracejada com ícone, o que
falta, o motivo e a ação que resolve, ao lado do texto. Vale para lista
vazia, filtro sem resultado, módulo desligado, módulo desconhecido e item
desconhecido.

### Grade e ritmo (spec 0045)

- Um só espaço entre cartões: `gap-gutter` (`--spacing-gutter`, 20 px) em
  toda linha marcada com `data-layout="fluid"`. Entre blocos da página,
  `--spacing-section` (24 px). Nenhuma tela usa outro valor entre cartões.
- A página é uma grade de 12 colunas a partir de `xl`
  (`grid gap-gutter xl:grid-cols-12`, cada cartão com `xl:col-span-N`).
  Cartões empilhados ao lado de um cartão alto ficam num
  `grid gap-gutter` aninhado, para a pilha terminar na mesma linha.
- Cartões da mesma linha têm a mesma altura: `Panel` leva `h-full` e a
  jornada `layout` de `web/e2e/` mede isso em 390, 1366, 1920 e 2560 px.
- Os breakpoints são `sm`, `lg`, `xl`, `2xl` e `3xl`. Não existe `md`:
  uma classe `md:` não faz nada.
- Grade de cartões iguais usa contagem de colunas por breakpoint
  (`CARD_GRID`: 1, 2, 3 e 5), nunca `auto-fill`, para não sobrar uma linha
  com dois cartões.
- Tabela mora dentro do cartão (`<DataGrid flush>`), com o filtro no
  cabeçalho do cartão. Uma coluna por tabela leva `grow` e absorve a sobra
  de largura; data e número levam `nowrap` e nunca quebram em duas linhas.
  Tabela não rola de lado: a coluna que só cabe em tela larga leva `roomy`
  (entra a partir de 96rem ou de 120rem) e o texto longo é cortado com
  reticências, com o valor inteiro no `title`.
- Fatos de um registro: `Facts` em lista (rótulo à esquerda) ou
  `Facts columns` (rótulo sobre o valor, em 2 a 4 colunas).
- Ajuste de configuração: uma linha por ajuste, com o título e a explicação
  à esquerda e o controle à direita (`data-setting`).

### Tela limpa (spec 0045)

- Cabeçalho de cartão sem régua e sem selo colorido: ícone discreto e
  título. O espaço separa antes da linha.
- Um destaque de cor por região. Estado em ordem mostra só o visto; a
  pílula fica para o que pede atenção.
- Nada repetido: um dado aparece uma vez por tela. Explicação longa fica a
  um clique, em `details` ou num painel que abre (a legenda do Inventário).
- Um botão com texto por linha de tabela; a segunda ação é um ícone com
  nome acessível. No cabeçalho da página, a ação secundária usa
  `ActionText`, que no celular deixa só o ícone.
- Nenhuma função some: o que saiu da vista fica a um clique ou a uma tecla.

### Arquitetura de informação (spec 0046)

- Um foco por visão: no máximo uma faixa de resumo compacta (`SummaryStrip`)
  e um conteúdo principal, que cabem em 1366×768. Abaixo de 1920 px, no
  máximo dois blocos lado a lado.
- Módulo com mais de um assunto vira submenu na barra lateral: cada visão é
  filha do módulo, com endereço próprio (`/machine/cpu`, `/docker/images`,
  `/tailscale/peers`, `/settings/secrets`). O grupo abre no módulo ativo, o
  pai guarda o contador e a tecla da TUI, e `[` e `]` andam entre as visões.
  Com a barra recolhida e no celular, as visões aparecem como abas no topo
  da tela (`ViewTabs`).
- Em celular e tablet a faixa de números (`SummaryStrip`) usa duas colunas, e um
  valor longo quebra dentro da coluna dele.
- Aba com contagem zero não aparece, salvo a que está aberta.
- Pílulas de abas e seletores (`Tabs`, `Segmented`) quebram linha e ficam
  centralizadas quando não cabem na largura, sem rolagem lateral.
- Assunto que divide uma tela vira abas na página (`Tabs`), com caminho próprio
  na URL (sem query string, spec 0111), setas, Home e End e um traço que desliza
  até a aba escolhida. Cada aba é um link: Ctrl, Cmd e o botão do meio abrem em
  outra aba do navegador.
- Tabela com até seis colunas de dado, mais a de ações. O resto fica no
  detalhe da linha (página inteira do item em `/docker/:view/:id` e demais
  módulos da spec 0111, ou `RowDetail` com a coluna `detail` do `DataGrid`);
  toda coluna que a largura esconde aparece no detalhe.
- O Painel mostra os módulos num bento assimétrico (`ModuleBento`): uma
  célula por módulo com ícone, tecla, estado e todos os fatos. A célula de
  2 × 2 é só do módulo com algo a resolver e uma lista que diga o quê
  (problemas do Doctor, conferência pendente de Usuários, itens com problema
  do Inventário, containers parados do Docker), com até quatro linhas e
  "mais N"; sem lista, o módulo fica em 2 × 1. Ícone ao lado do nome no
  topo, números na linha do cabeçalho, linhas da grade na altura do conteúdo.
  Não é a grade uniforme de cartões iguais: sem cabeçalho de cartão e com
  `grid-flow-dense`, em 2, 4, 6, 7 e 8 colunas pela largura da região.
- O Inventário abre na aba Pacotes (`BundleBento`, spec 0051, redesenhado
  na spec 0053): um cartão por pacote com capa (`KitCover`: o símbolo da
  tecnologia sobre a cor do kit), nome inteiro, selo, descrição e as ações
  Instalar ou Atualizar e Detalhes em duas colunas, sem a lista de ferramentas; sem medidor, contagem nem lista do que falta. Toda célula tem
  uma linha de altura e a largura pela quantidade de ferramentas: 2 colunas
  até três, 3 até oito (2 numa grade de 4) e 4 acima, em 1, 4, 6 e 8 colunas
  pelo container. O modelo reproduz a colocação densa e alarga a última célula
  de cada linha aberta, então não fica buraco em largura nenhuma; a célula
  2 × 2 foi descartada porque deixava buraco a partir de 1920 px.
- A faixa de resumo distribui os números em colunas iguais (auto-fit com
  mínimo de 8,5rem); com distribuição ou medidores ao lado, cada parte fica
  com metade da linha a partir de 80rem. O Inventário usa só números (spec
  0053): seis figuras com link para a aba e, à direita, apenas o chip do
  sistema; a explicação dos status ("O que cada status quer dizer") fica nas
  ações do `PageHeader` em popover ancorado no desktop e painel lateral no
  celular, sem deslocar a faixa nem as abas (spec 0074).
- A lista da barra lateral rola dentro da coluna, leva o item ativo à vista
  e mostra esmaecimento com seta enquanto há mais itens acima ou abaixo.
- Link antigo redireciona com `replace` para o endereço novo
  (`/docker?tab=images`, `/settings#segredos`, `/settings#edicao` e
  `/settings#aparencia` para `/settings/appearance`).

### Movimento

- Durações e curvas vêm dos tokens de `app.css`: `--dur-micro` (120 ms),
  `--dur-short` (220 ms), `--dur-long` (360 ms), `--dur-draw` (400 ms),
  `--dur-step` (45 ms entre itens de uma sequência) e `--ease-out`,
  `--ease-in` e `--ease-in-out`. Nada passa de 400 ms numa interação.
- Troca de módulo por `document.startViewTransition`
  (`transition()` de `web/src/lib/motion.ts`): a barra lateral
  (`vt-side`) e a faixa superior (`vt-top`) ficam paradas, o conteúdo
  (`vt-page`) troca e o marcador do item ativo (`vt-mark`) desliza. Sem
  suporte do navegador, a troca é direta.
- Entrada orquestrada das seções, uma vez por tela: `enter-rise` com o
  passo em `--enter` (use `enter(n)` de `PageHeader.tsx`). As linhas de
  uma tabela entram em sequência na primeira carga (`rows-enter`).
- Dado vivo: número interpola com `Count`, anel, barra e linha seguem a
  leitura por `transform` e `stroke-dashoffset`, gráfico desenha uma vez
  (`draw-in`).
- Espera: esqueleto na forma do conteúdo, que só aparece depois de
  `--dur-wait` (`skeleton-wait`), para a carga rápida não piscar.
- Diálogo entra com `dialog-in` e sai com uma cópia que esmaece
  (`dialog-out`, `leaveGhost()`); o diálogo de um segredo mostrado uma
  vez (`secret`) fecha sem cópia. O painel lateral de detalhe usa
  `vt-detail`. O drawer de um item (`Dialog` com `variant="side"`, spec
  0052) entra deslizando da borda direita com `drawer-in`, parado em
  `prefers-reduced-motion`, fica com cabeçalho e rodapé fixos e ocupa a
  tela inteira no celular, com o botão de fechar no cabeçalho.
- Operação: a barra do trilho (`data-rail-progress`) acompanha as fases e
  o avanço dos passos; o resultado responde com `result-pop` (concluído) ou
  `result-shake` (falhou).
- Vazio com detalhe discreto: `empty-in`. Seleção do `Segmented`:
  `seg-in`.
- Laços: só o ponto "Ao vivo" e o indicador de progresso (`spinner`).
- Tudo tem versão parada em `prefers-reduced-motion`: `motionOk()` no
  código e o bloco final de `app.css` para cada classe.

### Execução longa em página própria (spec 0110)

Uma execução que passa por várias máquinas não fica dentro do diálogo. O diálogo vai até a
confirmação e leva à página da execução, com o mesmo endereço durante e depois do fim.

- Em cima, a tarefa atual em destaque e o total de máquinas por estado. Abaixo, uma linha
  por máquina, com as que falharam primeiro e a causa ao lado.
- O anúncio para leitor de tela fala uma vez por tarefa, nunca por máquina.
- A página mostra `Cancelando` até o fim de verdade, e o texto diz que o que já mudou não
  volta atrás.
- A ação principal muda com o estado: cancelar, repetir nas que falharam ou executar de novo.
- Formulário de execução mostra só o que toda pessoa precisa escolher; o resto fica em
  **Mais opções**, fechado.

### Paridade com a TUI

O redesenho é visual. Cada dado e cada ação da web existe na TUI da mesma
edição, com os mesmos commands registrados. Resumos, distribuições e somas
são contas das linhas que a tela já lê.

## Telas de entrada

As telas `/login` e `/setup` ficam fora da casca e seguem o modelo Terminal
da spec 0112, aprovado pelo Luiz em 28/12/2026:

- Uma moldura só para as duas telas, opaca, centrada e de até 39rem, com três
  faixas: cabeçalho com a marca e um rótulo curto, corpo com avisos e
  formulário, e rodapé com o comando de ajuda e o botão Copiar.
- Fundo: uma foto de servidores ou de terminais, sorteada no carregamento, sob
  uma camada preta de 75%, igual na foto inteira e nos dois temas. O
  fundo é preto enquanto a foto não chega. O crédito fica em texto, no canto de
  baixo ou depois da moldura em janela estreita, em `veil-ink-2`.
- Antes da entrada só a marca e textos fixos: nenhum hostname, código real,
  edição, versão ou endereço. O rótulo do cabeçalho nunca imita um comando.
- O PIN é uma linha de prompt com seis células sublinhadas sobre um campo real.
  Recusa, espera e trava aparecem na linha de resposta, com símbolo e palavra.
- No registro, o passo válido ganha visto, a palavra "Pronto" e o trilho
  preenchido. As permissões começam desligadas, com o estado em texto.
- Movimento: a moldura sobe uma vez no carregamento e o formulário responde ao
  toque. A foto não se move. Com `prefers-reduced-motion`, tudo fica parado.
- Altura: sem rolagem em 1280 × 720, 1366 × 657 e 1440 × 900, também com o
  aviso de conexão sem cifra; em 390 × 844, `/login` sem rolagem e `/setup`
  com até 1097 px. Alvo de toque de pelo menos 44 px no celular.
- CSP intacta: nenhum `<style>` injetado, nenhuma URL externa e pacote inicial
  abaixo de 400 KB com gzip.

## Tokens e componentes

### Vinte e um temas de cor e Marinho padrão (spec 0055)

A partir da spec 0055, o SetupVibe 2 oferece **vinte e um temas de cor oficiais**
selecionáveis para a máquina, compartilhados entre a web e a TUI pela chave
`tui.palette` em `settings.json` (`GET`/`PATCH /api/v1/settings` e
`GET /api/v1/system`): `marinho` (padrão), `petroleo` (preservado da spec 0047),
`marca` (exibido como **SetupVibe**), `monocromo`, `ambar`, `fosforo`, `floresta`,
`oceano`, `ameixa`, `vinho`, `cobre`, `promovaweb`, `tokyonight`, `indigo`,
`ametista`, `carmim`, `brasa`, `farol`, `fucsia`, `jade` e `linho`. O modo escuro
continua sendo o padrão na primeira abertura, e
o modo (`dark`, `light` ou `system` via `data-theme`) é estritamente
independente do tema de cores (`data-palette`). A escolha na web vive em
**Configurações › Aparência** (`/settings/appearance`) com o componente
`PalettePicker`, desenhado apenas por tokens sob `data-palette="<id>"` (zero
cores literais fora dos blocos de token).

O novo padrão é **Marinho**: marinho profundo pouco saturado, chumbo nos
detalhes, limão `#C5F23A` contido a cinco pontos (botão principal, foco, item
ativo da barra lateral, indicador ao vivo em `ConnectionBadge` e primeira série
dos gráficos) e estado de sucesso separado em verde-água (`#3DD6A3` no escuro,
`#0B7A57` calibrado para AA no claro). Para manter o botão principal limão com
texto marinho no modo claro enquanto textos e links usam oliva (`#4D7C0F`), o
token `--color-accent-fill` (`bg-accent-fill` com `text-accent-ink`) é separado
de `--color-accent` (textos, links, foco e `chart-1`).

| Papel | Marinho escuro (padrão) | Marinho claro | Petróleo escuro (preservado) | Uso |
| --- | --- | --- | --- | --- |
| `paper` | `#0B1424` | `#F4F6FA` | `#081313` | Fundo da página |
| `raised` | `#111C2F` | `#FFFFFF` | `#0E1A19` | Cartão |
| `well` | `#162136` | `#E7ECF4` | `#141F1F` | Cabeçalho de tabela, trilho, hover |
| `rule` | `#243149` | `#D7DDE6` | `#222E2E` | Separação quieta |
| `rule-strong` | `#5F6976` | `#5B6573` | `#5F6C6C` | Contorno de controle, ≥ 3:1 |
| `ink` | `#EAF0F7` | `#0B1424` | `#ECF1F1` | Texto principal |
| `ink-2` | `#BDC5D0` | `#364050` | `#B5C0C0` | Texto secundário |
| `muted` | `#8D97A6` | `#5A6474` | `#8E9C9B` | Rótulo, legenda, eixo |
| `accent` | `#C5F23A` | `#4D7C0F` | `#5AE5CE` | Texto de destaque, links, foco, indicador ao vivo, `chart-1` |
| `accent-fill` | `#C5F23A` | `#C5F23A` | `#5AE5CE` | Preenchimento do botão principal (limão no claro do Marinho) |
| `accent-ink` | `#0B1424` | `#0B1424` | `#00201D` | Texto sobre `accent-fill` |
| `ok` | `#3DD6A3` | `#0B7A57` | `#87D576` | Estado em ordem (separado do limão) |
| `warn` | `#F5B84A` | `#A2620B` | `#F8C153` | Estado de atenção |
| `error` | `#FF7A7A` | `#C2312F` | `#FC7A79` | Estado de erro |
| `side` | `#070E1A` | `#0B1424` | `#030B0B` | Barra lateral (escura nos dois modos) |
| `chart-1` a `chart-3` | `#C5F23A`, `#8FB32A`, `#5F6976` | `#4D7C0F`, `#759700`, `#848D9A` | `#5AE5CE`, `#24B6A1`, `#018E7D` | Séries de gráfico (≥ 3:1 sobre `raised`) |

Cada estado mantém fundo suave (`*-soft`) e linha (`*-line`) na mesma matiz, e
o anel de foco acompanha o acento (`focus: var(--color-accent)`). O contraste
WCAG 2.2 AA é verificado por teste automatizado em todos os **42 conjuntos**
(21 temas × escuro e claro), na web (`web/tests/color-themes.test.tsx`) e na
TUI (`shared/tests/tui-palettes.test.ts`): texto normal ≥ 4,5:1 (`ink`,
`ink-2`, `muted`, `accent`, `ok`, `warn`, `error` sobre `paper`, `raised` e
`well`; `accent-ink` sobre `accent-fill`; estados sobre `*-soft`; `side-ink` e
`side-muted` sobre `side`) e controles/gráficos ≥ 3:1 (`focus`, `rule-strong`,
`chart-1` a `chart-3`, `chart-ref` sobre `raised`). **Petróleo** (`#5AE5CE` no
escuro, `#00796B` em texto e `#5AE5CE` em `accent-fill` no claro, spec 0047)
segue disponível em `:root[data-palette="petroleo"]` sem alteração de identidade.

### Tipografia, raio e ritmo

Space Grotesk nos títulos (`h1`, `h2`), na marca e no item ativo da barra lateral;
Inter no texto corrido e controles; JetBrains Mono em números, IDs, versões, chaves
e comandos (`kbd`, `code`, `samp`, `[data-figure]` e a classe `num`), com
algarismos tabulares em tabela e figura. As três vêm do Google Fonts (licença
SIL Open Font License 1.1, texto em `brand/fonts/OFL-*.txt`) e são servidas
pelo próprio binário em woff2 latin e latin-ext, sem CDN e com a CSP intacta.
Escala do painel do Agentfy, pedida pelo Luiz em 28/12/2026 no lugar da escala
de corpo 17 px da spec 0056: leitura de 15 px (`--text-base: 0.9375rem`),
controles e tabelas de 14 px (`--text-sm: 0.875rem`), apoio de 13 px
(`--text-xs: 0.8125rem`), título de página de 22 px (`--text-2xl: 1.375rem`) e
figura de 19 px (`--text-figure: 1.1875rem`). Com ponteiro grosso, os campos
ficam em 16 px, para o navegador do celular não ampliar a página. Três pesos: 400 no texto, 600 em figura e rótulo forte, 700 em título.
Raio por nível: `sm` 6 px (pílula, chave), `md` 8 px (controle), `lg` 12 px
(cartão). Espaço entre cartões de 20 px (`--spacing-gutter`). Largura da barra
lateral expandida em `--sidebar: 20.5rem` (328 px).

### Tokens

Na web do serviço os tokens ficam em `web/src/styles/app.css`: `@theme` guarda
o tema **Marinho** escuro (padrão), `:root[data-theme="light"]` guarda o
Marinho claro, `:root` registra as variáveis base `--pal-<id>-<mode>-<role>`
dos vinte e um temas e os seletores `[data-palette="<id>"]` /
`:root[data-palette="<id>"][data-theme="light"]` aplicam cada tema sem nenhum
hex fora dos blocos de token (Hallmark Floor 1). `web/src/lib/theme.ts` resolve
o modo (`data-theme`, `sv.theme`) e a paleta (`data-palette`, sincronizada com
`tui.palette` via `GET /api/v1/system`) de forma independente. Cores `paper`,
`paper-2`, `paper-3`, `raised`, `well`, `rule`, `rule-strong`, `ink`, `ink-2`,
`muted`, `accent`, `accent-fill`, `accent-ink`, `accent-soft`, `focus`, `ok`,
`warn`, `error`, os fundos `*-soft`, as linhas `*-line`, `chart-1` a `chart-3`,
`chart-ref`, `chart-grid`, `scrim`, a família `side-*` da barra lateral; nas
telas de entrada também `grid` e `glow` e a família `veil-*` do painel (specs
0037, 0041, 0047 e 0055); escala de razão 1.125 com `--text-figure` e
`--text-code`; durações `--dur-micro` (120 ms), `--dur-short` (220 ms) e
`--dur-long` (360 ms); raios `sm`, `md` e `lg`; `--shadow-overlay`; quebras
`2xl` (96 rem) e `3xl` (120 rem); largura da barra lateral em `--sidebar`.

Tokens de cor, tipografia, espaçamento, raio, foco e movimento devem ser
reaproveitados antes de criar valores locais. Componentes acessíveis e
composições de catálogo devem ser registrados em `INTERFACE.md` com origem,
props, eventos, estados e consumidores reais. A revisão visual precisa
confirmar bordas, espaçamentos, margens, padding e tipografia contra esses
tokens antes do item `EVIDENCE` da tarefa.

## Exceções da entrega

| Data | Tela ou fluxo | Default substituído | Nova regra | Alcance | Motivo | Autor |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-06 | Toda a web do serviço | Direção visual genérica de SaaS deste arquivo | A skill Hallmark, no escopo de telas de aplicação, prevalece em assunto visual: superfícies planas separadas por linha, acento só na ação principal, na seleção e na série do gráfico, estado com símbolo, cor e palavra, sem toast e sem cartão dentro de cartão. As regras estão no `VIEWSPEC.md` da raiz | Produto | Ordem do Luiz: design pela Hallmark (spec 0033, DEC-009) | Luiz |
| 2026-12-06 | Toda a web do serviço | Primitives do shadcn/ui com Radix e composições ReUI | Primitives no formato do shadcn/ui sobre elementos nativos (`<dialog>`, `<select>`, checkbox com `role="switch"`), gráfico em SVG próprio | Produto | A política `style-src 'self'` do serviço recusa estilo injetado (spec 0033, DEC-010) | Agente de interface |
| 2026-12-07 | Telas de entrada (`/login` e `/setup`) | Regra de tela de aplicação da Hallmark: sem revelação na carga, movimento só de estado | Entrada orquestrada uma vez no carregamento e laços ilustrativos no painel da marca, todos pausáveis e parados em movimento reduzido | Tela | Pedido do Luiz por uma tela viva (spec 0041, DEC-006) | Luiz |
| 2026-12-07 | Toda a web autenticada | Regras da Hallmark para tela de aplicação: container centrado com largura máxima, sem gráfico em anel, sem revelação na carga | Layout fluido até a borda, anel de progresso nos indicadores ao vivo com o número em texto, entrada orquestrada das seções uma vez por tela e ponto "Ao vivo" na conexão. A seção "Web autenticada" guarda as regras | Produto | Pedido do Luiz no redesenho e referência do painel do Specsfy (spec 0044, DEC-003, DEC-004, DEC-010 e DEC-011) | Luiz |
| 2026-12-07 | Toda a web autenticada | Superfícies planas separadas por linha e checkbox com `role="switch"` (linhas de 2026-12-06) | Cartões `raised` com borda fina e raio sobre o fundo `paper`, sem cartão dentro de cartão; `Switch` em toda escolha de ligado ou desligado, inclusive na seleção de linhas | Produto | Pedido do Luiz: tela com mais vida e toggle no lugar dos checkboxes (spec 0044) | Luiz |
| 2026-12-08 | Toda a web do serviço | Tema claro como padrão, paleta azul da marca e uma face própria nos títulos | Paleta Petróleo com o escuro como padrão e principal, Inter e JetBrains Mono embutidas, raio 6/8/12 e espaço de 20 px entre cartões | Produto | Escolha do Luiz pela direção C, Petróleo, "um design tech, terminal moderno, limpo, escuro" (spec 0047, DEC-001 e DEC-002) | Luiz |
| 2026-12-09 | Toda a web e TUI | Paleta única Petróleo fixa em `@theme` | Vinte e um temas de cor selecionáveis por `data-palette` e `tui.palette` (independentes de `data-theme` / `tui.theme`), com Marinho (`#0B1424` / `#C5F23A`) como novo padrão, Petróleo (`#5AE5CE`) preservado, `marca` exibido como SetupVibe, `--color-accent-fill` separado para manter o botão principal limão com texto marinho no modo claro e `live-dot` em `accent` | Produto | Decisão do Luiz por vinte e um temas com Marinho padrão e paridade truecolor na TUI (spec 0055, DEC-001 a DEC-007) | Luiz |
| 2026-12-06 | Painel | Filtros e tabela de investigação do dashboard canônico | Painel com pulso (agora e histórico), próximo passo e um cartão por módulo, igual ao Início da TUI; o período e a métrica do gráfico ficam na URL | Tela | Paridade entre TUI e web | Agente de interface |

## Histórico

| Versão | Data | Alteração | Alcance |
| --- | --- | --- | --- |
| 1.0.0 | A preencher | Criação dos defaults de SaaS e dos cenários CRUD | Produto |
| 1.1.0 | 2026-12-06 | Exceções da web do serviço: Hallmark, primitives nativas e painel igual ao Início da TUI (spec 0033) | Produto |
| 1.2.0 | 2026-12-07 | Seção das telas de entrada vivas e a exceção da entrada orquestrada (spec 0041) | Tela |
| 1.3.0 | 2026-12-07 | Ações da linha por container query, alvos de 44 px com ponteiro grosso e filtros em select no celular (spec 0042) | Produto |
| 2.0.0 | 2026-12-07 | Redesenho da web autenticada: layout fluido e toggle como padrão, superfícies em cartão, barra lateral escura, gráficos, ícones, estado vazio e movimento (spec 0044) | Produto |
| 2.1.0 | 2026-12-07 | Refino da web autenticada: grade de 12 colunas com um só espaço, tela limpa e movimento por tokens com transição de visão (spec 0045) | Produto |
| 2.2.0 | 2026-12-08 | Arquitetura de informação: submenu na barra lateral, abas na página, faixa de resumo, até seis colunas com o detalhe da linha e o Painel em linhas (spec 0046) | Produto |
| 3.0.0 | 2026-12-08 | Paleta Petróleo com escuro padrão, Inter e JetBrains Mono do Google Fonts embutidas, raio 6/8/12, papéis `rule-strong`, `*-line` e `chart-*` e bento sem buraco (spec 0047) | Produto |
| 3.1.0 | 2026-12-09 | Vinte e um temas de cor selecionáveis (`data-palette` / `tui.palette`) com Marinho padrão (`#0B1424` / `#C5F23A`), Petróleo (`#5AE5CE`) preservado, `marca` exibido como SetupVibe, `--color-accent-fill` no botão principal, `live-dot` em `accent` e `PalettePicker` em `/settings/appearance` (spec 0055) | Produto |
| 3.2.0 | 2026-12-09 | Redesenho Hallmark da sidebar (novo marcador padrão `icon-badge` no lugar da barra esquerda fina, com alternativas `cutout-tab` e `typo-prompt`), Space Grotesk OFL em `--font-display` e escala tipográfica elevada para corpo 17 px (spec 0056) | Produto |
| 3.3.0 | 2026-12-28 | Telas de entrada no modelo Terminal, com foto sorteada sob camada preta de 75%; saem o painel dividido, o mapa e os laços (spec 0112) | Tela |
| 3.3.1 | 2026-12-28 | Execução longa em página própria, com o Ansible como primeiro uso (spec 0110) | Tela |
| 3.3.2 | 2026-12-29 | Abas em dois níveis no Ansible: as quatro ferramentas numa aba só, cada uma com o próprio endereço, e abas sem ícone abaixo de 96rem (spec 0113) | Tela |

<!-- markdownlint-enable MD013 -->
