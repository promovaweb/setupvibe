# Especificação integrada: Refino da interface web com Hallmark

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0045 |
| Slug | 0045-web-refine-hallmark |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-08T02:48:27.915Z |
| Effort rationale | Refino de 12 telas e da casca, sistema de movimento com transição de vista e versão parada, 35 AC e evidência em vídeo. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, ux, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, toda a web autenticada (casca, Painel, módulos, Configurações e diálogo de operação) |
| Atualizada em | 2026-12-07 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Depois de aprovar a direção da spec 0044, o Luiz escreveu, em 07/12/2026:
"ainda podemos refinar mais toda a interface, mehoras a diagramação, telas
limpas, movimento, motion com /hallmark". É uma segunda passada: a mesma
direção, melhor acabada, em três frentes. Tema, marca e estrutura de
navegação não mudam, e as regras da 0044 ficam (layout fluido, `Switch` no
lugar de checkbox, paridade com a TUI, mesma stack e CSP).

A crítica tela a tela, feita com as capturas da versão `2.0.0-dev.66`
abertas (R-001), aponta o que falta:

Feita sobre as capturas da versão `2.0.0-dev.66` (spec 0044), em
`/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`, nas
larguras de 390, 1366, 1920 e 2560 px, e sobre o serviço de ensaio da porta
7644. A direção da 0044 fica: o que segue é acabamento.

##### Sistema

- **Dois padrões de região.** Parte das regiões é um cartão com o título
  dentro (`Panel`), parte é um título solto sobre uma tabela com borda
  (`Titled`). Na Máquina e no Tailscale os dois aparecem lado a lado.
- **Linhas demais.** Todo cabeçalho de cartão tem régua embaixo e um azulejo
  colorido com o ícone; somados à borda do cartão, à borda da tabela e às
  réguas das linhas, cada região tem quatro traços disputando o olhar.
- **Mais de um destaque de cor por região.** O azulejo de ícone usa o acento
  em toda região, então o acento deixa de apontar o que importa.
- **Ritmo solto.** As páginas misturam `gap-3`, `gap-4`, `gap-5` e `gap-6`
  entre seções e entre cartões; grades com `items-start` deixam cartões da
  mesma linha com alturas diferentes.
- **Movimento sem sistema.** Durações escritas à mão (280, 320, 420, 560 e
  620 ms), três delas acima de 400 ms; a troca de módulo recria a página
  sem continuidade da casca; o indicador do item atual da barra lateral
  some e reaparece; números trocam de valor num salto; o esqueleto pisca em
  resposta rápida; painel, diálogo e detalhe abrem com animação e fecham
  num corte.

##### Por tela

| Tela | O que a captura mostra | O que muda |
| --- | --- | --- |
| Painel | Estado do módulo numa linha própria embaixo do título; cartões com alturas e bases diferentes; cartão sem resumo repete uma frase com régua tracejada; resumo com até seis linhas; a coluna ao lado do histórico sobra em branco; "Próximo passo" em faixa cheia disputa com a faixa "Agora". | Estado na linha do título, sem cortar o nome; resumo de até três linhas; cartões da mesma altura; coluna lateral estica até a base do histórico; próximo passo sem fundo cheio. |
| Inventário | "Estado dos itens" e "O que cada status quer dizer" repetem as mesmas contagens em dois cartões grandes antes da tabela; "Marcar visíveis" repete o toggle do cabeçalho da grade; cada linha tem botão de contorno e o texto "Ver detalhes". | Um resumo só, em faixa, com as contagens uma vez; a explicação dos status fica a um clique; a tabela sobe; "Marcar visíveis" fica só no toggle; detalhe vira botão de ícone. |
| Item do Inventário | Fatos e plano em colunas de alturas soltas. | Colunas na grade de 12, mesma altura. |
| Usuários | Lista de conferência num cartão largo e a tabela pequena embaixo; metade da tela vazia em 1920 e 2560 px. | Conferência e contas lado a lado na grade de 12, mesma altura. |
| Doctor | Três colunas desiguais; dez linhas "em ordem" idênticas, cada uma com a mesma pílula; área vazia embaixo. | Resumo e achados à esquerda; "em ordem" numa lista compacta em colunas, sem pílula repetida. |
| Logs | A faixa de dezesseis datas repete a lista de execuções ao lado; "install" em todas as linhas. | A faixa sai; a lista de execuções fica com data, estado e contagem; os eventos ganham a largura. |
| Tailscale | Cartão de chave e valor com um vão largo entre rótulo e valor; cartões pequenos de Serviços e Avisos; distribuição num cartão e a tabela em outro padrão. | "Esta máquina" em fatos de duas colunas com medida; serviços e avisos na mesma linha, mesma altura; distribuição no cabeçalho do cartão da tabela. |
| Máquina | Faixa "Agora" de cinco células desiguais (Carga com linha vazia, Temperatura "—"); tabelas com título fora do cartão ao lado de cartões com título dentro. | Células iguais, sem linha vazia; toda tabela dentro de cartão. |
| Sobre | Três colunas de alturas soltas e metade da tela vazia. | Grade de 12 com a versão em destaque e os demais cartões na mesma altura. |
| QEMU | Dois cartões de alturas diferentes. | Mesma altura, grade de 12. |
| Docker | Em 1366 px a coluna "Criação" quebra a data em duas linhas; colunas demais com o mesmo peso. | Data curta numa linha; colunas secundárias cedem largura. |
| Configurações | Cartão do PIN alto com campos estreitos, cartões curtos de Acessos e Edição, área vazia grande em 1920 e 2560 px. | Linhas de configuração: título e explicação à esquerda, controle à direita com medida; nada esticado. |
| Diálogo de operação | Trilho sem progresso; passo atual sem destaque; resultado aparece num corte; "3 min" pisca no limite do sudo. | Trilho com barra de progresso, passo atual marcado, resposta visual na conclusão e na falha; relógio do limite corrigido. |
| Telefone (390 px) | Painel com 3482 px de altura; quinta célula solta na faixa da Máquina; filtros empilhados no Inventário; ações do cabeçalho quebrando linha. | Cartões de módulo compactos, faixa em duas colunas, filtros numa linha, ações do cabeçalho numa linha. |
| Entrada | `/login` e `/setup` usam durações próprias e a ida para o Painel é um corte. | Durações pelos tokens; transição da entrada para o Painel. |

#### Resultado desejado

- **Diagramação**: uma só grade e um só ritmo em todas as telas, cartões da
  mesma linha com a mesma altura, páginas de pouco conteúdo desenhadas para
  1920 e 2560 px, hierarquia clara e telefone de 390 px revisto.
- **Telas limpas**: menos linhas, rótulos e repetições; ações secundárias
  agrupadas; um destaque de cor por região; texto de apoio curto. Nada some:
  o que sai da vista fica a um clique.
- **Movimento**: transição entre módulos com a casca em continuidade,
  entrada orquestrada, dado vivo sem pulo, esqueleto que não pisca,
  microinterações, diálogo de operação com progresso vivo e versão parada de
  tudo, na sobriedade de uma ferramenta de operação.

#### Métricas de sucesso

- 35 cenários AC verdes em `web/tests/refine.test.tsx` e as suítes das specs 0033 a 0044
  sem regressão.
- Nenhuma captura final de 390, 1366, 1920 e 2560 px com cartão desalinhado,
  coluna vazia, texto cortado ou linha quebrada em tabela.
- Nenhuma duração acima de 400 ms nas telas autenticadas e nenhum laço além
  do "Ao vivo" e de progresso.
- Cinco vídeos de 1920 × 1080 com a evidência de movimento, um deles com
  movimento reduzido.
- Pacote da web em até 250 KB com gzip (hoje 227,2 KB).

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Estado atual → capturas da spec 0044 em
  `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/` (390, 1366,
  1920 e 2560 px, claro e escuro) e o serviço de ensaio da porta 7644
  (edição linux, `HOME` temporário, conta criada, API e Docker ligados); a
  crítica completa está em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/CRITICA.md`.
- **R-002**: Referência de acabamento → capturas do painel do Specsfy em
  `/tmp/claude-1001/s/309843408393/scratchpad/ref-specsfy/` e o código em
  `specsfy-cli/web/src`, só para leitura.
- **R-003**: Movimento existente → `web/src/styles/app.css` tem `--dur-micro`
  (120 ms), `--dur-short` (220 ms) e `--dur-long` (420 ms), e durações
  escritas à mão em `page-enter` (280 ms), `num-tick` (320 ms), `bar-grow`
  (620 ms) e na entrada das telas de `/login` (560 ms); a troca de módulo
  recria `[data-page]`; o indicador `[data-active-mark]` é recriado; o
  `RegionState` mostra o esqueleto no mesmo quadro; o `Dialog` desmonta
  num corte.
- **R-004**: Dois padrões de região → `Panel` com `PanelHeader` e `Titled`
  (título solto sobre `DataGrid`), este usado em
  `web/src/modules/machine/MachinePage.tsx` e
  `web/src/modules/tailscale/TailscalePage.tsx`.
- **R-005**: Defeito do limite do sudo → o CI da tag `v2.0.0-dev.66` falhou
  em `web/tests/modules/sudo.test.tsx` (AC-008 da spec 0036): "Tente de novo
  em 3 min." no lugar de "2 min.". Em
  `web/src/components/operation/OperationDialog.tsx` o estado `now` nasce na
  montagem; no primeiro quadro depois do limite (`until` = agora + 120 s) a
  conta usa o relógio velho, dá 121 s e arredonda para 3 min, até o efeito
  atualizar `now`. A pessoa vê "3 min" piscar.
- **R-006**: Pacote atual pelo `bun run build:web`: 227,2 KB com gzip.

#### Fontes e contexto consultados

- Captura `specs/inbox/2026-12-07-213134-refino-web-hallmark.md` e o brief do
  orquestrador (lote H), com as três frentes.
- Spec 0044 e o relatório do lote G; `web/src/` inteiro, `web/tests/`,
  `web/e2e/` e `web/dev/preview.ts`.
- `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `TUI.md` e `.hallmark/`.

#### Documentação consultada

- Skill Hallmark 2.0.0: `SKILL.md`, `references/flow.md` (§ App screens),
  `references/gates.md`, `references/craft.md`,
  `references/microinteractions.md` e `references/interaction-and-states.md`.
- Skills `designfy-motion` e `designfy-review`, como apoio.
- View Transitions API (`document.startViewTransition`,
  `view-transition-name` e as pseudo-classes `::view-transition-*`).

#### Artefatos de pesquisa armazenados

- `research/resumo.md`: resumo consolidado dos achados, fontes e referências registrados na seção 2 desta spec.
- Nenhum artefato no repositório: crítica, capturas, pranchas e vídeos ficam
  em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/` e o registro da Hallmark em `.hallmark/` (ignorado pelo
  Git).

#### Dúvidas respondidas

- Material, público, uso e tom: os mesmos da spec 0044 (marca do projeto,
  quem administra servidores, ler o estado e operar a máquina, sério, limpo
  e vivo).
- O brief dispensa perguntas e fixa os limites: nenhum dado, ação, rota ou
  comando novo.
- A correção do relógio do limite do sudo entra nesta spec por ordem do
  orquestrador, porque o arquivo é o mesmo do refino do diálogo (DEC-008).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- A casca, o Painel, o Inventário e a tela do item, Usuários, Doctor, Logs,
  Tailscale, Máquina, Sobre, QEMU, Docker, Configurações e o diálogo de
  operação.
- Tokens e utilitários de `web/src/styles/app.css`, o movimento por script
  em `web/src/lib/motion.ts`, os primitives e as composições.
- As telas de `/login` e `/setup` só por coerência: tokens, curvas e a
  transição para o Painel depois de entrar.
- A correção do relógio do limite do sudo no diálogo de operação.
- `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, os viewspecs,
  `docs/images/web/`, os manuais que descrevem a web, os testes de
  `web/tests/` e as jornadas de `web/e2e/`.

#### Fora de escopo

- Tema, marca e estrutura de navegação.
- API, serviço, comandos, MCP e TUI: nenhum comportamento do servidor muda.
- O desenho de `/login` e `/setup` e as metas de altura das specs 0040 e
  0041.
- `CHANGELOG.md`, a versão em `package.json`, `version.json` e `ebook/`.

#### Atores

- **Administrador da máquina**: lê o estado e opera o servidor pela web, em
  monitor largo, notebook ou telefone.
- **Pessoa sensível a movimento**: usa `prefers-reduced-motion`.
- **Pessoa que opera pelo teclado**: usa as teclas dos módulos e a grade.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade com a TUI: o refino é de apresentação. Nenhum dado,
  ação, rota ou comando novo, e nenhum deixa de existir.
- **PR-002**: As regras da spec 0044 ficam: layout fluido sem container
  centralizado, `Switch` em todo liga e desliga, mesma stack e CSP
  (`style-src 'self'`).
- **PR-003**: Sobriedade de ferramenta de operação: nada acima de 400 ms,
  nenhum laço além do "Ao vivo" e de progresso, tudo com versão parada.
- **PR-004**: Floor da Hallmark: cor e fonte por token, animação só de
  `transform`, `opacity` e traço de SVG, nunca `transition: all` nem
  largura, altura, `top` ou `left`.
- **PR-005**: Sistema antes de tela: tokens e primitives mudam primeiro,
  depois a casca, depois cada módulo.

### 5. Histórias de usuário

#### US-001 — Ler cada tela num só ritmo (P1)

Como administrador da máquina, quero que todas as telas sigam a mesma grade, com cartões alinhados e colunas pensadas, para achar o dado no mesmo lugar em qualquer módulo e em qualquer largura.

**Por que P1**: é a primeira frente do pedido: melhorar a diagramação.
**Teste independente**: `bun test web/tests/refine.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003, FR-004

#### US-002 — Trabalhar numa tela limpa (P1)

Como administrador da máquina, quero menos linhas, rótulos e repetições disputando a atenção, para ver primeiro o que importa sem perder nenhum dado nem ação.

**Por que P1**: é a segunda frente do pedido: telas limpas.
**Teste independente**: `bun test web/tests/refine.test.tsx`.
**Requisitos**: FR-005, FR-006

#### US-003 — Entender o que mudou pelo movimento (P1)

Como administrador da máquina, quero transições, entradas e respostas sóbrias que mostram de onde vim, o que mudou e o que terminou, para operar sem perder o fio.

**Por que P1**: é a terceira frente do pedido: movimento.
**Teste independente**: `bun test web/tests/refine.test.tsx`.
**Requisitos**: FR-007, FR-008, FR-009, FR-010, FR-011, NFR-001

#### US-004 — Usar tudo parado, no telefone e sem surpresa (P1)

Como pessoa sensível a movimento ou que opera pelo telefone, quero a versão parada de cada movimento e as telas revistas em 390 px, sem dado nem ação novos, para usar a web inteira com conforto.

**Por que P1**: o brief exige versão parada testada, telefone revisto e nenhum dado novo.
**Teste independente**: `bun test web/tests/refine.test.tsx`.
**Requisitos**: NFR-002, NFR-003, NFR-004, NFR-005

### 6. Cenários BDD de aceite

#### AC-001 — Uma só grade e um só ritmo em todas as telas

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Uma só grade e um só ritmo em todas as telas

  Scenario: Ler o espaçamento das páginas
    Given os arquivos de web/src e app.css
    When o teste lê os tokens e as grades
    Then app.css declara os tokens --spacing-gutter e --spacing-section
    And a coluna da página na casca separa as seções com gap-section
    And toda grade data-layout="fluid" usa gap-gutter entre os cartões
```

#### AC-002 — Cartões da mesma linha têm a mesma altura

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-002
Feature: Cartões da mesma linha têm a mesma altura

  Scenario: Abrir Usuários, Sobre e QEMU numa janela larga
    Given as páginas com cartões lado a lado
    When a tela termina de carregar
    Then nenhuma grade data-layout="fluid" usa items-start nem colunas de CSS (columns-*)
    And todo cartão [data-panel] leva h-full para preencher a célula da grade
    And as bases dos cartões de uma linha ficam alinhadas
```

#### AC-003 — O título de uma região fica dentro do cartão dela

**Cobre**: US-002, FR-005, FR-001

```gherkin
@US-002 @FR-005 @FR-001 @AC-003
Feature: O título de uma região fica dentro do cartão dela

  Scenario: Abrir a Máquina e o Tailscale
    Given as telas Máquina e Tailscale com dados
    When a tela termina de carregar
    Then todo h2 da área de conteúdo está dentro de um [data-panel]
    And toda tabela com título fica dentro do cartão do título, sem borda própria (data-flush)
    And o componente Titled, de título solto sobre a tabela, não existe mais
```

#### AC-004 — As Configurações são linhas com explicação e controle

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-004
Feature: As Configurações são linhas com explicação e controle

  Scenario: Abrir as Configurações numa janela de 1920 px
    Given a pessoa autenticada em /settings
    When a tela termina de carregar
    Then cada assunto é uma linha [data-setting] com o título e a explicação em [data-setting-aside] e o controle em [data-setting-body]
    And há pelo menos quatro linhas: PIN, acessos, edição e segredos
    And o formulário do PIN mantém largura de leitura (max-w) e não estica com a janela
```

#### AC-005 — Doctor, Usuários e Tailscale desenhados para a largura

**Cobre**: US-001, FR-002, FR-003

```gherkin
@US-001 @FR-002 @FR-003 @AC-005
Feature: Doctor, Usuários e Tailscale desenhados para a largura

  Scenario: Abrir Doctor, Usuários e Tailscale
    Given as três telas com dados
    When a tela termina de carregar
    Then no Doctor as checagens em ordem ficam numa lista compacta [data-ok-list], um item por checagem, sem pílula repetida
    And em Usuários a conferência e as contas dividem uma grade de 12 colunas
    And no Tailscale os fatos desta máquina ficam em [data-facts="columns"], em duas colunas a partir de 80rem
```

#### AC-006 — Hierarquia: um foco, títulos de seção iguais e números tabulares

**Cobre**: US-001, FR-003

```gherkin
@US-001 @FR-003 @AC-006
Feature: Hierarquia: um foco, títulos de seção iguais e números tabulares

  Scenario: Percorrer Painel, Máquina e Docker
    Given as três telas com dados
    Then cada tela tem um só h1 e todo título de cartão [data-panel-title] usa a mesma classe tipográfica
    And o número de cada indicador [data-figure] leva a classe num
    And rótulo e valor dos fatos ficam em colunas alinhadas (dl em grade)
```

#### AC-007 — Colunas de tabela com largura pensada em 1366 px

**Cobre**: US-001, FR-003, NFR-003

```gherkin
@US-001 @FR-003 @NFR-003 @AC-007
Feature: Colunas de tabela com largura pensada em 1366 px

  Scenario: Abrir as imagens e os contêineres do Docker
    Given o Docker com imagens e contêineres
    When a aba Imagens abre
    Then a célula da data de criação não quebra linha (whitespace-nowrap)
    And a data aparece em forma curta, com até 16 caracteres
    And a coluna do nome é a que cede largura (data-grow) e as demais ficam na largura do conteúdo
```

#### AC-008 — Cartão de módulo: estado na linha do título e resumo de até três linhas

**Cobre**: US-001, FR-004, FR-001

```gherkin
@US-001 @FR-004 @FR-001 @AC-008
Feature: Cartão de módulo: estado na linha do título e resumo de até três linhas

  Scenario: Abrir o Painel
    Given o Painel com os módulos da edição
    When os cartões aparecem
    Then em cada [data-module-card] a pílula de estado fica em [data-card-head], na mesma linha do título
    And o título não é cortado (sem truncate) e cada cartão mostra no máximo três [data-card-fact]
    And a grade dos cartões usa auto-rows-fr: todos com a mesma altura
```

#### AC-009 — O Inventário mostra as contagens uma vez e a tabela sobe

**Cobre**: US-002, FR-004, FR-006

```gherkin
@US-002 @FR-004 @FR-006 @AC-009
Feature: O Inventário mostra as contagens uma vez e a tabela sobe

  Scenario: Abrir o Inventário
    Given o Inventário com itens
    When a tela termina de carregar
    Then existe um só resumo [data-inv-summary] antes da tabela, com a barra de distribuição e as contagens
    And a explicação dos status [data-legend] começa fechada e não repete contagem
    And o texto de como usar a lista fica dentro da explicação, a um clique
```

#### AC-010 — Menos linhas e um destaque de cor por região

**Cobre**: US-002, FR-005, FR-003

```gherkin
@US-002 @FR-005 @FR-003 @AC-010
Feature: Menos linhas e um destaque de cor por região

  Scenario: Ler o cabeçalho de um cartão
    Given um cartão com título e ícone
    Then o cabeçalho [data-panel-header] não tem régua embaixo (sem border-b)
    And o ícone [data-panel-icon] não tem azulejo colorido (sem bg-accent-soft nem text-accent)
    And o cartão sem resumo do Painel mostra uma linha só, sem régua tracejada
```

#### AC-011 — Nenhuma ação repetida na mesma região

**Cobre**: US-002, FR-006, FR-004

```gherkin
@US-002 @FR-006 @FR-004 @AC-011
Feature: Nenhuma ação repetida na mesma região

  Scenario: Marcar itens no Inventário
    Given a grade de itens do Inventário
    Then não existe botão "Marcar visíveis" ao lado dos filtros: o toggle do cabeçalho da grade faz isso
    And cada linha tem um só botão com texto (a ação principal) e o detalhe é um link de ícone com nome acessível "Ver detalhes: <nome>"
    And a faixa de datas dos Logs sai: a lista de execuções é o único seletor
```

#### AC-012 — Nada some: o que sai da vista fica a um clique

**Cobre**: US-002, FR-006, NFR-004

```gherkin
@US-002 @FR-006 @NFR-004 @AC-012
Feature: Nada some: o que sai da vista fica a um clique

  Scenario: Procurar o que saiu da vista
    Given o Inventário e os Logs
    When a pessoa abre a explicação dos status e usa as teclas
    Then um clique em "O que cada status quer dizer" mostra a explicação de cada status
    And a tecla a continua marcando os itens visíveis e o toggle "Marcar visíveis" continua na grade
    And toda execução da faixa antiga dos Logs continua na lista de execuções, com data e comando
```

#### AC-013 — Texto de apoio curto

**Cobre**: US-002, FR-005, FR-006

```gherkin
@US-002 @FR-005 @FR-006 @AC-013
Feature: Texto de apoio curto

  Scenario: Ler as descrições das telas
    Given os textos de web/src/i18n e de shared/tui/i18n.ts
    Then a descrição de cada página tem até 96 caracteres nos dois idiomas
    And o cartão sem resumo do Painel usa uma frase de até 60 caracteres
    And nenhum cartão de resumo carrega um parágrafo de instrução fora de uma explicação que abre e fecha
```

#### AC-014 — Durações e curvas vêm de tokens e ficam em até 400 ms

**Cobre**: US-003, NFR-001, FR-010

```gherkin
@US-003 @NFR-001 @FR-010 @AC-014
Feature: Durações e curvas vêm de tokens e ficam em até 400 ms

  Scenario: Ler as regras de movimento
    Given app.css
    When o teste lê os tokens e as regras
    Then os tokens --dur-micro, --dur-short, --dur-long e --dur-draw existem e nenhum passa de 400 ms
    And toda animation e toda transition das telas autenticadas usa var(--dur-*) e var(--ease-*), sem milissegundo escrito à mão
    And o único token acima de 400 ms é --dur-stage, da entrada das telas /login e /setup (spec 0041)
```

#### AC-015 — O código não escreve duração à mão nem anima a caixa

**Cobre**: US-003, NFR-001, FR-010, NFR-005

```gherkin
@US-003 @NFR-001 @FR-010 @NFR-005 @AC-015
Feature: O código não escreve duração à mão nem anima a caixa

  Scenario: Procurar classes de movimento no código
    Given os arquivos .tsx de web/src
    Then nenhuma classe duration-<número> nem delay-<número>: só duration-(--dur-*)
    And nenhuma classe animate-pulse, animate-bounce ou animate-ping
    And nenhuma transition-all nem transição de width, height, top ou left
```

#### AC-016 — Loop só no "Ao vivo" e em progresso

**Cobre**: US-004, NFR-001, NFR-002

```gherkin
@US-004 @NFR-001 @NFR-002 @AC-016
Feature: Loop só no "Ao vivo" e em progresso

  Scenario: Procurar animações infinitas
    Given app.css
    Then nas telas autenticadas só live-dot, skeleton e spinner usam infinite
    And as demais animações infinitas são as das telas de entrada da spec 0041, listadas uma a uma
    And todas param em prefers-reduced-motion
```

#### AC-017 — A troca de módulo é uma transição de vista

**Cobre**: US-003, FR-007, NFR-002

```gherkin
@US-003 @FR-007 @NFR-002 @AC-017
Feature: A troca de módulo é uma transição de vista

  Scenario: Ir do Painel para o Inventário
    Given o navegador com View Transitions e sem pedido de movimento reduzido
    When a pessoa navega para outro módulo
    Then navigate() chama document.startViewTransition quando o caminho muda
    And mudar só a query (um filtro) não abre transição
    And sem a API ou com movimento reduzido a rota troca na hora, sem erro
```

#### AC-018 — A casca fica parada e o indicador do menu desliza

**Cobre**: US-003, FR-007, FR-010

```gherkin
@US-003 @FR-007 @FR-010 @AC-018
Feature: A casca fica parada e o indicador do menu desliza

  Scenario: Ler os nomes de transição
    Given a casca e app.css
    Then a barra lateral, a barra superior e o conteúdo têm view-transition-name próprios (vt-side, vt-top e vt-page)
    And o indicador [data-active-mark] do item atual leva vt-mark e desliza entre os itens
    And as durações dos grupos de transição usam os tokens
```

#### AC-019 — Cada tela entra em sequência: cartões, linhas e gráfico

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-019
Feature: Cada tela entra em sequência: cartões, linhas e gráfico

  Scenario: Abrir o Painel e o Inventário
    Given as duas telas com dados
    When a tela termina de carregar
    Then os cartões de módulo levam --enter crescente
    And o corpo da tabela nasce com rows-enter, que escalona as primeiras linhas
    And o gráfico do histórico tem [data-draw], que revela a série da esquerda para a direita
```

#### AC-020 — Os números contam até o valor

**Cobre**: US-003, FR-008, FR-009

```gherkin
@US-003 @FR-008 @FR-009 @AC-020
Feature: Os números contam até o valor

  Scenario: Receber uma leitura
    Given um indicador com o componente Count
    When o valor muda de 0 para 42 com movimento permitido
    Then o texto passa por valores intermediários e termina em 42
    And a contagem dura até --dur-draw (400 ms)
    And com movimento reduzido, ou sem matchMedia afirmando no-preference, o valor final aparece na hora
```

#### AC-021 — Dado vivo muda sem pulo de layout

**Cobre**: US-003, FR-009

```gherkin
@US-003 @FR-009 @AC-021
Feature: Dado vivo muda sem pulo de layout

  Scenario: Receber leituras no Painel
    Given o Painel com o WebSocket ligado
    When chegam duas leituras de CPU diferentes
    Then o número do indicador fica em [data-figure] com a classe num e largura mínima em ch
    And o valor novo marca [data-changed] para o realce leve
    And o indicador não é recriado: o nó de [data-figure] é o mesmo antes e depois
```

#### AC-022 — O esqueleto tem o formato do conteúdo e não pisca

**Cobre**: US-003, FR-009, NFR-001

```gherkin
@US-003 @FR-009 @NFR-001 @AC-022
Feature: O esqueleto tem o formato do conteúdo e não pisca

  Scenario: Abrir uma tela com resposta rápida
    Given o RegionState carregando
    Then o esqueleto nasce com skeleton-wait: só aparece depois de --dur-wait (150 ms)
    And o esqueleto do Painel tem as quatro células da faixa e o da Máquina tem a faixa e os cartões
    And nenhum esqueleto de página é uma tabela genérica onde a tela não é tabela
```

#### AC-023 — Microinterações: botão, toggle, pílula, linha e cópia

**Cobre**: US-003, FR-010

```gherkin
@US-003 @FR-010 @AC-023
Feature: Microinterações: botão, toggle, pílula, linha e cópia

  Scenario: Usar os controles
    Given o Inventário com um item marcado e um comando para copiar
    When a pessoa marca uma linha e copia o comando
    Then a linha marcada leva data-marked e o realce entra por transição
    And o botão de copiar mostra "Copiado" com o ícone de confirmação e data-copied
    And a opção ativa do Segmented tem o fundo [data-seg-thumb] que entra por animação
```

#### AC-024 — Diálogo e detalhe fecham com movimento

**Cobre**: US-003, FR-010, NFR-002

```gherkin
@US-003 @FR-010 @NFR-002 @AC-024
Feature: Diálogo e detalhe fecham com movimento

  Scenario: Fechar um diálogo
    Given um diálogo aberto com movimento permitido
    When a pessoa fecha o diálogo
    Then o diálogo deixa uma cópia [data-dialog-ghost] com a animação dialog-out, removida ao fim
    And com movimento reduzido nenhuma cópia é criada
    And o detalhe lateral leva vt-detail e abre e fecha pela transição de vista
```

#### AC-025 — O trilho da operação mostra o progresso e o passo atual

**Cobre**: US-003, FR-011, FR-008

```gherkin
@US-003 @FR-011 @FR-008 @AC-025
Feature: O trilho da operação mostra o progresso e o passo atual

  Scenario: Executar uma instalação
    Given o diálogo de operação em execução
    When os eventos chegam
    Then o trilho [data-op-rail] tem a barra [data-rail-progress], que avança a cada fase
    And o passo em execução leva data-step-current
    And a contagem de passos e os segundos usam números tabulares
```

#### AC-026 — Conclusão e falha têm resposta visual

**Cobre**: US-003, FR-011

```gherkin
@US-003 @FR-011 @AC-026
Feature: Conclusão e falha têm resposta visual

  Scenario: Terminar uma operação
    Given o diálogo de operação
    When a execução termina com sucesso e depois com falha
    Then o resultado de sucesso leva result-pop e a fase final do trilho fica data-phase-state="done"
    And o resultado de falha leva result-shake e a fase final fica data-phase-state="failed"
    And as duas animações rodam uma vez e param em movimento reduzido
```

#### AC-027 — O limite do sudo mostra o tempo certo desde o primeiro quadro

**Cobre**: US-003, FR-011, NFR-004

```gherkin
@US-003 @FR-011 @NFR-004 @AC-027
Feature: O limite do sudo mostra o tempo certo desde o primeiro quadro

  Scenario: Errar a senha do sudo até o limite
    Given o diálogo de operação aberto há dez minutos, com o relógio controlado
    When o serviço responde o limite com espera de 120 s
    Then a primeira renderização depois do limite já diz "2 min"
    And o texto nunca mostra "3 min"
    And a confirmação fica desligada durante a espera
```

#### AC-028 — O vazio tem um detalhe animado discreto

**Cobre**: US-004, FR-008, NFR-001

```gherkin
@US-004 @FR-008 @NFR-001 @AC-028
Feature: O vazio tem um detalhe animado discreto

  Scenario: Abrir uma tela vazia
    Given o EmptyState
    Then o ícone do vazio [data-empty-icon] entra com empty-in
    And a animação roda uma vez (sem infinite) e usa os tokens
    And com movimento reduzido o ícone nasce no estado final
```

#### AC-029 — Com movimento reduzido tudo fica parado

**Cobre**: US-004, NFR-002, FR-007

```gherkin
@US-004 @NFR-002 @FR-007 @AC-029
Feature: Com movimento reduzido tudo fica parado

  Scenario: Usar a web com prefers-reduced-motion
    Given o bloco prefers-reduced-motion de app.css e lib/motion.ts
    Then rows-enter, empty-in, draw-in, dialog-out, result-pop, result-shake, seg-in e skeleton-wait ficam sem animação
    And as pseudo-classes ::view-transition-* ficam sem animação
    And motionOk() responde falso: sem transição de vista, sem contagem e sem cópia de diálogo
```

#### AC-030 — Telefone: Painel e Máquina compactos

**Cobre**: US-004, NFR-003, FR-004

```gherkin
@US-004 @NFR-003 @FR-004 @AC-030
Feature: Telefone: Painel e Máquina compactos

  Scenario: Abrir o Painel em 390 px
    Given o Painel e a Máquina num telefone
    Then no cartão de módulo só o primeiro fato fica visível (os demais levam max-sm:hidden)
    And a faixa "Agora" da Máquina tem número par de células em duas colunas, sem célula solta
    And nenhuma tela rola de lado
```

#### AC-031 — As telas de entrada seguem os tokens e levam ao Painel com transição

**Cobre**: US-004, NFR-005, FR-007

```gherkin
@US-004 @NFR-005 @FR-007 @AC-031
Feature: As telas de entrada seguem os tokens e levam ao Painel com transição

  Scenario: Entrar com o PIN
    Given /login com o PIN certo
    When o serviço aceita o PIN
    Then a troca da tela de entrada pela casca passa por transition(), a mesma função da troca de módulo
    And as durações das telas de entrada usam --dur-stage e os tokens, sem milissegundo escrito à mão
    And a coluna do formulário e as metas de altura das specs 0040 e 0041 não mudam
```

#### AC-032 — Nenhum dado, ação, rota ou comando novo

**Cobre**: US-004, NFR-004

```gherkin
@US-004 @NFR-004 @AC-032
Feature: Nenhum dado, ação, rota ou comando novo

  Scenario: Comparar as rotas e os tipos
    Given web/src/lib/api.ts, types.ts e operations.ts
    Then os três arquivos ficam idênticos aos registrados em web/tests/redesign-routes.json
    And nenhuma chamada fetch fora de web/src/lib/api.ts
    And o package.json não ganha dependência: os nomes ficam iguais aos de web/tests/refine-deps.json
```

#### AC-033 — CSP e pacote dentro do limite

**Cobre**: US-004, NFR-004, NFR-005

```gherkin
@US-004 @NFR-004 @NFR-005 @AC-033
Feature: CSP e pacote dentro do limite

  Scenario: Ler o código e o tamanho do pacote
    Given web/src e shared/service/web/assets.gen.ts
    Then nenhum arquivo cria elemento style nem usa dangerouslySetInnerHTML
    And nenhuma URL externa nova em tempo de execução
    And o pacote da web fica em até 250 KB com gzip (227,2 KB mais 10%) ou a spec registra a justificativa
```

#### AC-034 — O CSS leva o carimbo Hallmark do refino

**Cobre**: US-004, NFR-005

```gherkin
@US-004 @NFR-005 @AC-034
Feature: O CSS leva o carimbo Hallmark do refino

  Scenario: Fechar o sweep
    Given o sweep do Hallmark rodou
    Then as primeiras 40 linhas de app.css têm o carimbo "refine: critique, polish, motion · scope: app (spec 0045)"
    And a primeira linha continua sendo o carimbo do redesenho da spec 0044
    And o carimbo registra o resultado do sweep
```

#### AC-035 — Telefone: filtros e ações numa linha

**Cobre**: US-004, NFR-003

```gherkin
@US-004 @NFR-003 @AC-035
Feature: Telefone: filtros e ações numa linha

  Scenario: Abrir o Inventário e os Usuários em 390 px
    Given as duas telas num telefone
    Then as ações do cabeçalho da página ficam numa linha [data-page-actions] sem quebra, com o texto da ação secundária escondido (só ícone, com nome acessível)
    And no Inventário a categoria e o status ficam lado a lado numa grade de duas colunas
    And todo alvo continua com 44 px
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Todas as telas autenticadas seguem um só sistema de grade e ritmo: 12 colunas a partir de 80rem, calha `--spacing-gutter` entre cartões, `--spacing-section` entre seções, cartões da mesma linha com a mesma altura e bases alinhadas, e o título de cada região dentro do cartão dela.
- **FR-002**: As páginas de pouco conteúdo (Configurações, Sobre, Doctor, Tailscale, Usuários e QEMU) são recompostas para 1920 e 2560 px: nada de formulário esticado, coluna vazia nem dado inventado; as Configurações viram linhas com explicação e controle.
- **FR-003**: Cada tela tem um ponto focal, pesos distintos para título de seção, dado e ação, números tabulares, rótulos alinhados e colunas de tabela com largura pensada (a data do Docker cabe numa linha em 1366 px).
- **FR-004**: No Painel, o estado do módulo fica na linha do título, sem cortar o nome, e o resumo tem no máximo três linhas; no Inventário, distribuição e legenda viram um resumo só e a tabela sobe.
- **FR-005**: Telas limpas: cabeçalho de cartão sem régua, ícone sem azulejo colorido, um destaque de cor por região, espaço em branco antes de linha e texto de apoio curto.
- **FR-006**: Nenhuma ação nem contagem repetida na mesma região; o que sai da vista (explicação dos status, faixa de datas, detalhe) fica a um clique, no lugar esperado. Nenhuma informação nem ação desaparece.
- **FR-007**: A troca de módulo é uma transição de vista com a casca parada, o cabeçalho em continuidade e o indicador do menu deslizando; a entrada pelo PIN leva ao Painel pela mesma transição.
- **FR-008**: Cada tela entra orquestrada: cartões em sequência curta, tabela por linhas, gráfico que se desenha, anel que enche, número que conta e vazio com um detalhe animado discreto.
- **FR-009**: Dado vivo muda com transição suave do valor e realce leve, sem pulo de layout; o carregamento usa esqueleto no formato do conteúdo e não pisca em resposta rápida.
- **FR-010**: Microinterações em botão, toggle, pílula, linha de tabela, item da barra lateral, painel que abre e fecha, diálogo, detalhe lateral, cópia confirmada e linha marcada.
- **FR-011**: O diálogo de operação mostra o trilho de fases com progresso vivo, o passo atual em destaque e resposta visual na conclusão e na falha; o aviso do limite do sudo mostra o tempo certo desde o primeiro quadro.

#### Não funcionais

- **NFR-001**: Movimento por tokens: durações `--dur-*` e curvas `--ease-*`, nada acima de 400 ms nas telas autenticadas e nenhum laço além do "Ao vivo" e de progresso. **Verificação**: `web/tests/refine.test.tsx` (AC-014, AC-015, AC-016, AC-022, AC-028).
- **NFR-002**: Tudo tem versão parada em `prefers-reduced-motion`, testada: utilitários de CSS, transição de vista e movimento por script. **Verificação**: `web/tests/refine.test.tsx` (AC-016, AC-017, AC-024, AC-029) e o vídeo da sequência com movimento reduzido.
- **NFR-003**: Responsivo: telefone de 390 px revisto em todas as telas, sem rolagem lateral e com alvos de 44 px, e tabelas legíveis em 1366 px. **Verificação**: `web/tests/refine.test.tsx` (AC-007, AC-030, AC-035) e a jornada `layout` de `web/e2e/`.
- **NFR-004**: Nenhum dado, ação, rota ou comando novo; a CSP fica como está; o pacote da web cresce no máximo 10% sobre 227,2 KB ou a spec justifica. **Verificação**: `web/tests/refine.test.tsx` (AC-012, AC-027, AC-032, AC-033) e a saída de `bun run build:web`.
- **NFR-005**: Hallmark: refino dentro do sistema do projeto (crítica, polimento e movimento), sem tema, marca nem navegação novos; Floor sem falha, carimbo em `app.css`, finish review em contexto novo e metas de altura das specs 0040 e 0041 intactas. **Verificação**: `web/tests/refine.test.tsx` (AC-015, AC-031, AC-033, AC-034), `web/tests/redesign.test.tsx` e `sloplint --scope app --render`.

#### Erros e casos-limite

- Navegador sem View Transitions → a rota troca na hora e a página entra com `page-enter`.
- `prefers-reduced-motion` → sem transição de vista, sem contagem, sem cópia de diálogo; tudo nasce no estado final.
- Navegações em sequência rápida (teclas 1, 2, 3) → a transição anterior é abandonada e a última rota vence.
- Menu do telefone aberto durante a troca de módulo → nenhum nome de transição duplicado: a barra lateral fixa está escondida.
- Resposta em menos de 150 ms → o esqueleto não chega a aparecer.
- Edição com onze módulos (QEMU no Omarchy) → a última linha de cartões fica incompleta, sem cartão inventado.
- Módulo sem resumo → o cartão mostra uma linha com o motivo, na mesma altura dos demais.
- Limite do sudo com o diálogo aberto há muito tempo → a espera usa o relógio do momento em que o limite chegou.
- Janela entre 60rem e 80rem → as linhas das Configurações empilham explicação e controle.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, ux, accessibility | toda a web autenticada | specify, implement |
| ui-components | components | primitives shadcn/ui, motion e lucide | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (refino dentro do sistema do projeto, escopo
`app`, gênero modern-minimal, marca do projeto como tema), com as skills
`designfy-motion` e `designfy-review` como apoio.

#### Contexto existente

- Web React 19 com Tailwind 4 redesenhada pela spec 0044: casca fluida,
  `Panel`, `DataGrid`, `EmptyState`, peças de `web/src/components/viz/`,
  utilitários `page-enter`, `enter-rise`, `num-tick`, `bar-grow`, `spark-in`,
  `dialog-in`, `row-in`, `ring-arc`, `live-dot` e `skeleton`; testes com
  happy-dom em `web/tests/harness.tsx`; jornadas Playwright em `web/e2e/`;
  servidor de prévia em `web/dev/preview.ts`.

#### Arquitetura e módulos

- **Ritmo** (`web/src/styles/app.css`): `--spacing-gutter` (1.25rem) entre
  cartões e `--spacing-section` (1.5rem) entre seções, usados como
  `gap-gutter` e `gap-section`. Grade de 12 colunas a partir de 80rem;
  cartões esticam na linha (`h-full`).
- **Região**: toda região é um `Panel` com `[data-panel]`; o título fica
  dentro, em `[data-panel-header]` sem régua, com `[data-panel-title]` e o
  ícone sem azulejo. A tabela com título entra no cartão sem borda própria
  (`DataGrid` com `flush`). O `Titled` sai.
- **Movimento por tokens**: `--dur-micro` 120 ms, `--dur-short` 220 ms,
  `--dur-long` 360 ms, `--dur-draw` 400 ms e `--dur-wait` 150 ms (atraso do
  esqueleto); `--dur-stage` 560 ms só nas telas de entrada da spec 0041;
  curvas `--ease-out`, `--ease-in-out` e `--ease-in`.
- **Movimento por script** (`web/src/lib/motion.ts`, novo): `motionOk()`
  (verdadeiro só quando o navegador afirma `prefers-reduced-motion:
  no-preference`), `transition(update, kind)` (View Transitions com
  `flushSync`, ou a troca direta) e `useCount(value)` (conta até o valor em
  até 400 ms).
- **Transição de vista**: `navigate()` de `web/src/lib/location.ts` abre a
  transição quando o caminho muda; a casca leva `vt-side`, `vt-top` e
  `vt-page`; o indicador do menu leva `vt-mark` e desliza; o detalhe lateral
  leva `vt-detail`.
- **Entrada**: `enter-rise` nos cartões, `rows-enter` no corpo da tabela,
  `draw-in` no histórico, `ring-arc` no anel, `Count` nos números e
  `empty-in` no vazio.
- **Fechamento**: o `Dialog` deixa uma cópia `[data-dialog-ghost]` com
  `dialog-out` ao desmontar; o detalhe lateral fecha pela transição de
  vista.
- **Carregamento**: o `RegionState` embrulha o esqueleto em `skeleton-wait`,
  que só aparece depois de `--dur-wait`; cada página passa um esqueleto no
  formato do próprio conteúdo.
- **Operação**: trilho com `[data-rail-progress]`, passo atual com
  `data-step-current`, resultado com `result-pop` ou `result-shake`, e o
  relógio do limite do sudo lido no quadro em que o limite chega.

#### Migrations

- Não aplicável: a spec não muda banco.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Não aplicável: nenhuma rota muda.

#### Views e experiência

- Ver seção 10 e os viewspecs `viewspec/0003` a `0016` e `0018`.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
web/src/styles/app.css
web/src/lib/{motion,location}.ts
web/src/components/ui/{misc,button,dialog,copy}.tsx
web/src/components/viz/{Count,Ring}.tsx
web/src/components/state/{EmptyState,RegionState}.tsx
web/src/components/data/{DataGrid,DetailPanel}.tsx
web/src/components/shell/*.tsx
web/src/components/operation/OperationDialog.tsx
web/src/features/{dashboard,settings}/*.tsx
web/src/modules/{inventory,users,doctor,logs,tailscale,machine,about,qemu,docker}/*.tsx
web/tests/refine.test.tsx, web/tests/refine-deps.json, web/tests/**, web/e2e/layout.e2e.ts
DESIGNSYSTEM.MD, INTERFACE.md, VIEWSPEC.md, viewspec/**, docs/images/web/**, docs/user/12-servico-web-api-e-mcp.md
```

### 9. Modelo de dados

#### Entidades

- Não aplicável: nenhuma entidade persistida muda nesta spec.

#### Estados e transições

- Rota: atual → em transição (`data-vt` na raiz, só com movimento
  permitido) → nova.
- Número: valor anterior → contando → valor novo; com movimento reduzido o
  valor novo aparece direto.
- Esqueleto: invisível até `--dur-wait` → visível → conteúdo.
- Diálogo: aberto → fechando (cópia com `dialog-out`) → removido.
- Operação: plano → confirmação → execução → resultado; a fase final do
  trilho termina `done` ou `failed`.
- Explicação dos status do Inventário: fechada (padrão) ↔ aberta, guardada
  no navegador como antes.

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim, toda a web autenticada. ViewSpecs em
  [`viewspec/0003-web-shell/VIEWSPEC.md`](../../../viewspec/0003-web-shell/VIEWSPEC.md)
  a `viewspec/0016-web-update-notice/` e `viewspec/0018-web-inventory-item/`,
  com o guia [`VIEWSPEC.md`](../../../VIEWSPEC.md).

#### Stack e convenções de interface

- React 19, Tailwind 4 com tokens em `web/src/styles/app.css`, primitives
  shadcn/ui sobre `radix-ui`, composições gratuitas do ReUI, ícones
  `lucide-react`, tabela `@tanstack/react-table` e a biblioteca `motion`.
  Gráficos em SVG próprio. View Transitions nativas do navegador, sem
  biblioteca. Não é Laravel; Octane não se aplica.

#### Telas e responsabilidades

| Tela | Rota | Tarefa principal |
| --- | --- | --- |
| Painel | `/` | Ler o estado da máquina e ir ao módulo que pede atenção |
| Inventário | `/inventory` | Achar, marcar e instalar, atualizar ou remover itens |
| Item | `/inventory/<id>` | Ler um item e operar sobre ele |
| Usuários | `/user` | Conferir o usuário de trabalho e as contas |
| Doctor | `/doctor` | Ler problemas e avisos e aplicar as correções seguras |
| Logs | `/logs` | Ler as execuções e os eventos |
| Tailscale | `/tailscale` | Ler a tailnet, os serviços e testar a rede |
| Máquina | `/machine` | Ler hardware, uso e processos |
| Sobre | `/about` | Ler versão, projeto, créditos e padrões |
| QEMU | `/qemu` | Ler e operar as máquinas virtuais (Omarchy) |
| Docker | `/docker` | Ler contêineres, serviços, redes, volumes e imagens |
| Configurações | `/settings` | Trocar o PIN, os acessos, os segredos e a edição |

#### Fluxo de informação e navegação

- Igual à spec 0044: a casca carrega sessão, sistema e módulos; cada página
  lê a sua rota da API e os tópicos vivos; a URL guarda filtros, abas,
  período e seleção de detalhe. A troca de módulo passa a ser uma transição
  de vista, com o foco e o título seguindo o módulo novo.

#### Menus e navegação principal

- **Menu**: AppSidebar, sem mudança de estrutura, com os itens na ordem da
  TUI: **Rótulo**: Painel, **Destino**: `/`; **Rótulo**: Inventário,
  **Destino**: `/inventory`; **Rótulo**: Usuários, **Destino**: `/user`;
  **Rótulo**: Doctor, **Destino**: `/doctor`; **Rótulo**: Logs, **Destino**:
  `/logs`; **Rótulo**: Tailscale, **Destino**: `/tailscale`; **Rótulo**:
  Máquina, **Destino**: `/machine`; **Rótulo**: Sobre, **Destino**:
  `/about`; **Rótulo**: QEMU (só `omarchy`), **Destino**: `/qemu`;
  **Rótulo**: Docker, **Destino**: `/docker`; **Rótulo**: Configurações,
  **Destino**: `/settings`. O indicador do item atual desliza entre os
  itens.
- **Menu** da conta (DropdownMenu) na barra superior: **Rótulo**:
  Configurações, **Destino**: `/settings`; **Rótulo**: Sair, **Destino**:
  `/login`.
- **Menu** secundário do Docker: abas com os itens **Rótulo**: Contêineres,
  **Destino**: `/docker?tab=containers`; **Rótulo**: Serviços, **Destino**:
  `/docker?tab=services`; **Rótulo**: Redes, **Destino**:
  `/docker?tab=networks`; **Rótulo**: Volumes, **Destino**:
  `/docker?tab=volumes`; **Rótulo**: Imagens, **Destino**:
  `/docker?tab=images`.
- Responsivo: abaixo de 60rem a AppSidebar vira o menu `#sv-menu` e o
  detalhe vira folha lateral, como na spec 0044.

#### Formulários e ações

- Nenhum formulário nem ação novos. Saem as repetições: o botão "Marcar
  visíveis" (o toggle do cabeçalho da grade faz isso, e a tecla `a`
  continua), a faixa de datas dos Logs (a lista de execuções é o seletor) e
  o texto do link de detalhe na linha (vira ícone com nome acessível).
- Configurações: os mesmos formulários, cada um na linha do seu assunto,
  com medida de leitura.
- Ações do cabeçalho de página numa linha; no telefone a ação secundária
  mostra só o ícone, com o nome acessível.

#### Composição e disposição

- Casca: sem mudança de medidas; seções separadas por `gap-section`.
- Painel: faixa "Agora" (12 colunas); histórico (8 ou 9) ao lado da coluna
  de próximo passo e estado dos módulos, que estica até a base do
  histórico; grade de cartões de módulo com a mesma altura.
- Inventário: resumo em faixa (distribuição com as contagens e a
  explicação que abre); trilho de categorias, grade e detalhe.
- Usuários: conferência (5 colunas) e contas (7 colunas) na mesma linha.
- Doctor: resumo e achados (problemas e avisos) à esquerda; "em ordem" em
  lista compacta à direita.
- Logs: execuções à esquerda, resumo e eventos na largura restante.
- Tailscale: esta máquina (fatos em duas colunas) ao lado de serviços e
  avisos; máquinas da tailnet num cartão com a distribuição no alto.
- Máquina: faixa "Agora" de células iguais; sistema ao lado de núcleos e
  armazenamento; rede, discos e processos em cartões.
- Sobre, QEMU e Docker: grade de 12 colunas, cartões da mesma altura.
- Configurações: linhas `[data-setting]`, com a explicação em 4 colunas e o
  controle em 8, empilhadas abaixo de 80rem.
- Telefone (390 px): uma coluna; cartões de módulo compactos; faixas em
  duas colunas sem célula solta; filtros lado a lado; ações do cabeçalho
  numa linha.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Todas | Panel | Cartão de região com título dentro | `web/src/components/ui/misc.tsx` | Card | shadcn/ui | Existente, refinado |
| Todas | DataGrid | Tabela com entrada por linhas, linha marcada e modo `flush` | `web/src/components/data/DataGrid.tsx` | Table, Switch | shadcn/ui, TanStack Table | Existente, estendido |
| Todas | RegionState | Esqueleto que espera `--dur-wait` | `web/src/components/state/RegionState.tsx` | Skeleton | shadcn/ui | Existente, estendido |
| Todas | EmptyState | Vazio com detalhe animado | `web/src/components/state/EmptyState.tsx` | Empty | ReUI `c-empty`, próprio | Existente, estendido |
| Todas | Dialog | Diálogo com saída animada | `web/src/components/ui/dialog.tsx` | Dialog | shadcn/ui | Existente, estendido |
| Todas | AppSidebar | Indicador do item atual que desliza | `web/src/components/shell/AppSidebar.tsx` | AppSidebar | próprio | Existente, estendido |
| Painel, Máquina | Count | Número que conta até o valor | `web/src/components/viz/Count.tsx` | Count | próprio | Novo |
| Painel | ModuleCards | Cartão com estado na linha do título | `web/src/features/dashboard/ModuleCards.tsx` | Panel, StateBadge | próprio | Existente, refinado |
| Inventário | StatusLegend | Explicação dos status que abre e fecha | `web/src/modules/inventory/StatusLegend.tsx` | Collapsible | shadcn/ui | Existente, refinado |
| Configurações | SettingRow | Linha com explicação e controle | `web/src/features/settings/SettingsPage.tsx` | SettingRow | próprio | Novo |
| Operação | OperationDialog | Trilho com progresso e resultado com resposta | `web/src/components/operation/OperationDialog.tsx` | Dialog, Meter | shadcn/ui e próprio | Existente, refinado |

#### Estados e acessibilidade

- Carregando (esqueleto no formato do conteúdo, depois de 150 ms), vazio
  (`EmptyState` com o detalhe animado), erro, sucesso e sem permissão, como
  na spec 0044.
- O link de detalhe da linha e a ação secundária do cabeçalho no telefone
  mostram só o ícone e levam `aria-label` com o nome inteiro.
- A explicação dos status é um botão com `aria-expanded` e `aria-controls`.
- O número que conta mantém o valor final em `data-value`; os anéis e
  gráficos continuam com `role="img"` e o valor no nome.
- Movimento reduzido: sem transição de vista, sem contagem, sem cópia de
  diálogo e sem animação de entrada; foco visível imediato; teclas iguais.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **listar**: `DataGrid` na largura inteira com a coluna `ID`, seleção por toggle, entrada por linhas e linha marcada — Tarefa: T036
- **consultar**: a linha inteira abre o detalhe ao lado e o link de ícone leva à tela do item, por mouse e teclado — Tarefa: T039

Criar, editar e apagar não mudam nesta spec: instalar, atualizar e remover
continuam no diálogo de operação, que só é refinado (T043).

#### Revisão visual durante o desenvolvimento

- Capturas de 390 × 844, 1366 × 768, 1920 × 1080 e 2560 × 1440, claro e
  escuro, pelo serviço de ensaio (porta 7644) e pelo servidor de prévia
  (porta 7647) para o QEMU e os estados difíceis, antes e depois de cada
  bloco de telas, conferindo bordas, espaçamentos, margens, padding e
  tipografia; pranchas de antes e depois; vídeos de movimento; sloplint
  `--scope app --render` e o finish review da Hallmark em contexto novo.

#### APIs expostas

- Nenhuma nova.

#### APIs externas utilizadas

- Nenhuma em tempo de execução.

#### Documentação das APIs consultadas

- `web/src/lib/api.ts` e `web/src/lib/types.ts` (contratos já usados, sem
  mudança) e a View Transitions API do navegador.

#### Eventos e outros contratos

- Tópicos vivos sem mudança.

### 11. Estratégia TDD

- **Unidade**: regras de `app.css` (tokens de ritmo e de duração, laços,
  bloco de movimento reduzido, nomes de transição), varredura do código
  (classes de duração, `Titled`, grades) e `lib/motion.ts` com relógio e
  `matchMedia` controlados.
- **Integração/contrato**: telas React contra o serviço falso de
  `web/tests/harness.tsx`.
- **BDD/aceite**: os cenários AC-001 a AC-035 orientam os casos; o Gherkin
  não é executado.
- **Runner TDD**: `bun test`, o runner do projeto.
- **E2E**: jornadas Playwright de `web/e2e/` e a jornada nova `layout`, que
  mede no navegador a altura dos cartões de uma linha, a rolagem lateral em
  390 px e a quebra de linha nas tabelas em 1366 px.
- **Verificação manual**: cada captura final e os quadros dos vídeos
  olhados, e o finish review da Hallmark, porque o julgamento visual não é
  automático.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-001` | RED observado em 2026-12-07: falhou porque `app.css` não declara `--spacing-gutter` nem `--spacing-section` e as grades usam `gap-5` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-001, FR-001, FR-002, AC-002 | AC-002 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-002` | RED observado em 2026-12-07: falhou porque as grades usam `xl:items-start` e `xl:columns-2`, e o `Panel` não tem `[data-panel]` nem `h-full` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-002, FR-005, FR-001, AC-003 | AC-003 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-003` | RED observado em 2026-12-07: falhou porque `Titled` desenha o h2 fora do cartão e a tabela tem borda própria (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-001, FR-002, AC-004 | AC-004 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-004` | RED observado em 2026-12-07: falhou porque as Configurações são cartões soltos numa grade, sem `[data-setting]` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-001, FR-002, FR-003, AC-005 | AC-005 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-005` | RED observado em 2026-12-07: falhou porque o Doctor lista cada checagem em ordem com a pílula `Em ordem`, e não há `[data-ok-list]` nem `[data-facts]` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-001, FR-003, AC-006 | AC-006 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-006` | RED observado em 2026-12-07: falhou porque os títulos de cartão não têm `[data-panel-title]` e os indicadores não têm `[data-figure]` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-001, FR-003, NFR-003, AC-007 | AC-007 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-007` | RED observado em 2026-12-07: falhou porque a coluna de criação mostra data e hora longas, sem `whitespace-nowrap`, e nenhuma coluna tem `data-grow` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-001, FR-004, FR-001, AC-008 | AC-008 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-008` | RED observado em 2026-12-07: falhou porque a pílula de estado fica numa linha própria fora de `[data-card-head]` e os cartões mostram até seis fatos (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-002, FR-004, FR-006, AC-009 | AC-009 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-009` | RED observado em 2026-12-07: falhou porque há dois cartões antes da tabela (`Estado dos itens` e a legenda aberta com as mesmas contagens) e não existe `[data-inv-summary]` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-002, FR-005, FR-003, AC-010 | AC-010 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-010` | RED observado em 2026-12-07: falhou porque o `PanelHeader` tem `border-b` e o ícone usa `bg-accent-soft text-accent` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-002, FR-006, FR-004, AC-011 | AC-011 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-011` | RED observado em 2026-12-07: falhou porque existe o botão `Marcar visíveis`, o link `Ver detalhes` tem texto visível e os Logs têm a faixa `Últimas execuções` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-002, FR-006, NFR-004, AC-012 | AC-012 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-012` | RED observado em 2026-12-07: falhou porque a explicação começa aberta (não há clique a dar) e a lista de execuções divide o papel com a faixa (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-002, FR-005, FR-006, AC-013 | AC-013 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-013` | RED observado em 2026-12-07: falhou porque o resumo do Inventário carrega o parágrafo `guide.howTo` e o do Doctor o `doctor.safeNote`, sempre visíveis (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, NFR-001, FR-010, AC-014 | AC-014 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-014` | RED observado em 2026-12-07: falhou porque `app.css` tem `--dur-long: 420ms` e durações escritas à mão (280, 320 e 620 ms) (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, NFR-001, FR-010, NFR-005, AC-015 | AC-015 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-015` | RED observado em 2026-12-07: falhou porque falha junto com as demais: o arquivo de teste nasce sem as peças novas (`lib/motion.ts`) para ler (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-004, NFR-001, NFR-002, AC-016 | AC-016 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-016` | RED observado em 2026-12-07: falhou porque falha junto com as demais: a lista fechada de laços ainda não existe em `web/tests/refine.test.tsx` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-007, NFR-002, AC-017 | AC-017 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-017` | RED observado em 2026-12-07: falhou porque `navigate()` nunca chama `document.startViewTransition` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-007, FR-010, AC-018 | AC-018 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-018` | RED observado em 2026-12-07: falhou porque `app.css` não declara `view-transition-name` nem os utilitários `vt-*` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-008, AC-019 | AC-019 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-019` | RED observado em 2026-12-07: falhou porque o `tbody` não tem `rows-enter`, o gráfico não tem `[data-draw]` e os cartões de módulo entram juntos (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-008, FR-009, AC-020 | AC-020 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-020` | RED observado em 2026-12-07: falhou porque o componente `Count` e `lib/motion.ts` não existem (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-009, AC-021 | AC-021 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-021` | RED observado em 2026-12-07: falhou porque o indicador é recriado a cada leitura (`key` no valor) e não tem `[data-figure]` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-009, NFR-001, AC-022 | AC-022 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-022` | RED observado em 2026-12-07: falhou porque o `RegionState` não tem `skeleton-wait` e a Máquina carrega com `GridSkeleton` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-010, AC-023 | AC-023 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-023` | RED observado em 2026-12-07: falhou porque a linha marcada não tem `data-marked`, o botão de copiar não muda de texto e o `Segmented` não tem `[data-seg-thumb]` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-010, NFR-002, AC-024 | AC-024 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-024` | RED observado em 2026-12-07: falhou porque o `Dialog` some num corte: não existe `[data-dialog-ghost]` nem `dialog-out` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-011, FR-008, AC-025 | AC-025 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-025` | RED observado em 2026-12-07: falhou porque o trilho não tem `[data-rail-progress]` e o passo em execução não tem `data-step-current` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-011, AC-026 | AC-026 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-026` | RED observado em 2026-12-07: falhou porque o resultado não tem `result-pop` nem `result-shake` e a fase final fica `current` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-003, FR-011, NFR-004, AC-027 | AC-027 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-027` | RED observado em 2026-12-07: falhou porque o estado `now` nasce na montagem do diálogo: o primeiro quadro depois do limite calcula a espera com o relógio velho e mostra minutos a mais (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-004, FR-008, NFR-001, AC-028 | AC-028 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-028` | RED observado em 2026-12-07: falhou porque o `EmptyState` não tem `[data-empty-icon]` nem a animação `empty-in` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-004, NFR-002, FR-007, AC-029 | AC-029 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-029` | RED observado em 2026-12-07: falhou porque os utilitários novos e `lib/motion.ts` não existem (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-004, NFR-003, FR-004, AC-030 | AC-030 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-030` | RED observado em 2026-12-07: falhou porque todos os fatos do cartão aparecem no telefone e a faixa da Máquina tem cinco células com a última em `col-span-2` (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-004, NFR-005, FR-007, AC-031 | AC-031 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-031` | RED observado em 2026-12-07: falhou porque a entrada troca de tela num corte e `app.css` escreve `560ms` à mão (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-004, NFR-004, AC-032 | AC-032 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-032` | RED observado em 2026-12-07: falhou porque falha junto com as demais: o registro de dependências `web/tests/refine-deps.json` ainda não existe (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-004, NFR-004, NFR-005, AC-033 | AC-033 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-033` | RED observado em 2026-12-07: falhou porque falha junto com as demais: o caso lê `lib/motion.ts`, que ainda não existe (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-004, NFR-005, AC-034 | AC-034 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-034` | RED observado em 2026-12-07: falhou porque `app.css` não cita a spec 0045 (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |
| US-004, NFR-003, AC-035 | AC-035 na seção 6 | caso em `web/tests/refine.test.tsx` com marcador `SPECSFY: SPEC-0045 AC-035` | RED observado em 2026-12-07: falhou porque as ações quebram linha (`flex-wrap`) e os dois selects do Inventário ficam empilhados (`bun test web/tests/refine.test.tsx`: 0 pass, 35 fail, saída 1) | GREEN observado em 2026-12-07: `bun test web/tests/refine.test.tsx` com 36 pass, 0 fail, saída 0 | Regressão em 2026-12-07: `bun test web/tests` com 216 pass, 0 fail; `bun run web/e2e/run.ts` com 150 pass, 0 fail |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-004, AC-005, AC-006, AC-007, AC-008 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| US-002 | AC-003, AC-009, AC-010, AC-011, AC-012, AC-013 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| US-003 | AC-014, AC-015, AC-017, AC-018, AC-019, AC-020, AC-021, AC-022, AC-023, AC-024, AC-025, AC-026, AC-027 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| US-004 | AC-016, AC-028, AC-029, AC-030, AC-031, AC-032, AC-033, AC-034, AC-035 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-001 | AC-001, AC-002, AC-003, AC-008 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-002 | AC-002, AC-004, AC-005 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-003 | AC-005, AC-006, AC-007, AC-010 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-004 | AC-008, AC-009, AC-011, AC-030 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-005 | AC-003, AC-010, AC-013 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-006 | AC-009, AC-011, AC-012, AC-013 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-007 | AC-017, AC-018, AC-029, AC-031 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-008 | AC-019, AC-020, AC-025, AC-028 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-009 | AC-020, AC-021, AC-022 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-010 | AC-014, AC-015, AC-018, AC-023, AC-024 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| FR-011 | AC-025, AC-026, AC-027 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| NFR-001 | AC-014, AC-015, AC-016, AC-022, AC-028 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| NFR-002 | AC-016, AC-017, AC-024, AC-029 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| NFR-003 | AC-007, AC-030, AC-035 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| NFR-004 | AC-012, AC-027, AC-032, AC-033 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |
| NFR-005 | AC-015, AC-031, AC-033, AC-034 | Integração | `bun test web/tests/refine.test.tsx` | Passed em 2026-12-07 (36 pass, 0 fail) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-07: `gate spec` sem erros nem avisos; `gate findings` sem pendência.
- **Comando**: `$SPECSFY gate spec 45 --project . --allow-draft` e `$SPECSFY gate findings 45 --project .`
- **Contagens**: US 4, FR 11, NFR 5, AC 35, DEC 11.
- **Achados**: nenhum achado; o gate conferiu 4 US, 11 FR, 5 NFR, 35 AC e 8 DEC.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed (READY), 2026-12-07: `gate tasks` com 49 tarefas e 55/55 IDs cobertos; `gate trace` com os 35 marcadores; RED observado (0 pass, 35 fail).
- **Comando**: `$SPECSFY gate tasks 45 --project .`, `$SPECSFY gate evidence 45 --project .` e `$SPECSFY gate trace 45 --project .`
- **Achados**: nenhum achado.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-07, aprovado pelo orquestrador depois de olhar as pranchas e os quadros, revisar o diff e rodar `bun run validate` e `bun run docs:coverage`. Antes: Pending
- **Comando**: `$SPECSFY gate spec|tasks|trace|acceptance|findings 45 --project .` e `gate evidence 45 --delivery`
- **Achados**: Pending. A entrega fica com o orquestrador: implementação, testes, sweep do Hallmark, capturas e documentos estão registrados nas seções 11 a 14; o Delivery Gate permanece `Pending` por ordem do brief do lote, até a revisão do diff e o commit.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-002, US-001, FR-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-001, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001","FR-002"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-002] Derivar do AC-003 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-003, US-002, FR-005, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-002, FR-005, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-002","FR-005","FR-001"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-004, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-002"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-001] Derivar do AC-005 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-005, US-001, FR-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-001, FR-002, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-001","FR-002","FR-003"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-001] Derivar do AC-006 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-006, US-001, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-001, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-001","FR-003"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-001] Derivar do AC-007 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-007, US-001, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-001, FR-003, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-001","FR-003","NFR-003"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-001] Derivar do AC-008 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-008, US-001, FR-004, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-001, FR-004, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-001","FR-004","FR-001"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-002] Derivar do AC-009 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-009, US-002, FR-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-002, FR-004, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-002","FR-004","FR-006"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-002] Derivar do AC-010 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-010, US-002, FR-005, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-002, FR-005, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-002","FR-005","FR-003"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-002] Derivar do AC-011 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-011, US-002, FR-006, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-002, FR-006, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-002","FR-006","FR-004"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-002] Derivar do AC-012 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-012, US-002, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-002, FR-006, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-002","FR-006","NFR-004"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-002] Derivar do AC-013 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-013, US-002, FR-005, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-002, FR-005, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-002","FR-005","FR-006"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-003] Derivar do AC-014 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-014, US-003, NFR-001, FR-010 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-003, NFR-001, FR-010) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-003","NFR-001","FR-010"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-003] Derivar do AC-015 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-015, US-003, NFR-001, FR-010, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-003, NFR-001, FR-010, NFR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-003","NFR-001","FR-010","NFR-005"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-004] Derivar do AC-016 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-016, US-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-004, NFR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-004","NFR-001","NFR-002"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-003] Derivar do AC-017 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-017, US-003, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-003, FR-007, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-003","FR-007","NFR-002"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-003] Derivar do AC-018 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-018, US-003, FR-007, FR-010 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-003, FR-007, FR-010) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-003","FR-007","FR-010"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-003] Derivar do AC-019 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-019, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-003, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-003","FR-008"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-003] Derivar do AC-020 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-020, US-003, FR-008, FR-009 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-003, FR-008, FR-009) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-020 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-003","FR-008","FR-009"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T021 [P] [TEST] [TDD] [US-003] Derivar do AC-021 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-021, US-003, FR-009 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-021 na seção 6 e confirmar IDs (AC-021, US-003, FR-009) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-021`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-021 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-021","US-003","FR-009"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T022 [P] [TEST] [TDD] [US-003] Derivar do AC-022 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-022, US-003, FR-009, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-022 na seção 6 e confirmar IDs (AC-022, US-003, FR-009, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-022`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-022 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-022","US-003","FR-009","NFR-001"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T023 [P] [TEST] [TDD] [US-003] Derivar do AC-023 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-023, US-003, FR-010 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-023 na seção 6 e confirmar IDs (AC-023, US-003, FR-010) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-023`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-023 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-023","US-003","FR-010"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T024 [P] [TEST] [TDD] [US-003] Derivar do AC-024 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-024, US-003, FR-010, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-024 na seção 6 e confirmar IDs (AC-024, US-003, FR-010, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-024`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-024 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-024","US-003","FR-010","NFR-002"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T025 [P] [TEST] [TDD] [US-003] Derivar do AC-025 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-025, US-003, FR-011, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-025 na seção 6 e confirmar IDs (AC-025, US-003, FR-011, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-025`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-025 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-025","US-003","FR-011","FR-008"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T026 [P] [TEST] [TDD] [US-003] Derivar do AC-026 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-026, US-003, FR-011 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-026 na seção 6 e confirmar IDs (AC-026, US-003, FR-011) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-026`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-026 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-026","US-003","FR-011"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T027 [P] [TEST] [TDD] [US-003] Derivar do AC-027 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-027, US-003, FR-011, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-027 na seção 6 e confirmar IDs (AC-027, US-003, FR-011, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-027`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-027 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-027","US-003","FR-011","NFR-004"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T028 [P] [TEST] [TDD] [US-004] Derivar do AC-028 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-028, US-004, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-028 na seção 6 e confirmar IDs (AC-028, US-004, FR-008, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-028`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-028 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-028","US-004","FR-008","NFR-001"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T029 [P] [TEST] [TDD] [US-004] Derivar do AC-029 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-029, US-004, NFR-002, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-029 na seção 6 e confirmar IDs (AC-029, US-004, NFR-002, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-029`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-029 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-029","US-004","NFR-002","FR-007"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T030 [P] [TEST] [TDD] [US-004] Derivar do AC-030 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-030, US-004, NFR-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-030 na seção 6 e confirmar IDs (AC-030, US-004, NFR-003, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-030`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-030 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-030","US-004","NFR-003","FR-004"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T031 [P] [TEST] [TDD] [US-004] Derivar do AC-031 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-031, US-004, NFR-005, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-031 na seção 6 e confirmar IDs (AC-031, US-004, NFR-005, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-031`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-031 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-031","US-004","NFR-005","FR-007"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T032 [P] [TEST] [TDD] [US-004] Derivar do AC-032 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-032, US-004, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-032 na seção 6 e confirmar IDs (AC-032, US-004, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-032`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-032 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-032","US-004","NFR-004"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T033 [P] [TEST] [TDD] [US-004] Derivar do AC-033 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-033, US-004, NFR-004, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-033 na seção 6 e confirmar IDs (AC-033, US-004, NFR-004, NFR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-033`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-033 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-033","US-004","NFR-004","NFR-005"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T034 [P] [TEST] [TDD] [US-004] Derivar do AC-034 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-034, US-004, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-034 na seção 6 e confirmar IDs (AC-034, US-004, NFR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-034`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-034 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-034","US-004","NFR-005"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

- [x] T035 [P] [TEST] [TDD] [US-004] Derivar do AC-035 um caso `bun test` falhando em web/tests/refine.test.tsx — Refs: AC-035, US-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-035 na seção 6 e confirmar IDs (AC-035, US-004, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/refine.test.tsx` o caso com o marcador `SPECSFY: SPEC-0045 AC-035`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-07: `bun test web/tests/refine.test.tsx` terminou com saída 1, 0 pass e 35 fail; este caso falhou numa asserção `expect`, não em import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-035 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-035","US-004","NFR-003"],"files":["web/tests/refine.test.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":1}]} -->

#### Fase 2 — Sistema e casca

- [x] T036 [CODE] [US-003] Refinar o sistema: tokens de ritmo e de movimento e utilitários em web/src/styles/app.css, movimento por script em web/src/lib/motion.ts, primitives em web/src/components/ui/, contagem em web/src/components/viz/Count.tsx, estados em web/src/components/state/ e listar no DataGrid com a coluna ID em web/src/components/data/DataGrid.tsx — Refs: AC-010, AC-014, AC-015, AC-016, AC-020, AC-022, AC-023, AC-024, AC-028, AC-029, US-002, FR-005, FR-003, US-003, NFR-001, FR-010, NFR-005, US-004, NFR-002, FR-008, FR-009, FR-007 — Depends: T010, T014, T015, T016, T020, T022, T023, T024, T028, T029
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T010, T014, T015, T016, T020, T022, T023, T024, T028, T029, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Refinar o sistema: tokens de ritmo e de movimento e utilitários em web/src/styles/app.css, movimento por script em web/src/lib/motion.ts, primitives em web/src/components/ui/, contagem em web/src/components/viz/Count.tsx, estados em web/src/components/state/ e listar no DataGrid com a coluna ID em web/src/components/data/DataGrid.tsx.
  - [x] **VERIFY**: `bun test web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-07: 36 pass, 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de os primitives numa página de módulo nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-010","AC-014","AC-015","AC-016","AC-020","AC-022","AC-023","AC-024","AC-028","AC-029","US-002","FR-005","FR-003","US-003","NFR-001","FR-010","NFR-005","US-004","NFR-002","FR-008","FR-009","FR-007"],"files":["web/src/styles/app.css","web/src/lib/motion.ts","web/src/components/viz/Count.tsx","web/src/components/ui/misc.tsx","web/src/components/ui/dialog.tsx","web/src/components/ui/button.tsx","web/src/components/ui/copy.tsx","web/src/components/state/RegionState.tsx","web/src/components/state/EmptyState.tsx","web/src/components/data/DataGrid.tsx","web/src/components/data/DetailPanel.tsx","web/src/lib/format.ts"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":0}]} -->

- [x] T037 [CODE] [US-003] Dar continuidade à casca em web/src/components/shell/ (AppShell, AppSidebar, TopBar, PageHeader), a transição de vista em web/src/lib/location.ts e a ida da entrada ao Painel em web/src/app/ — Refs: AC-017, AC-018, AC-031, US-003, FR-007, NFR-002, FR-010, US-004, NFR-005 — Depends: T017, T018, T031, T036
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T017, T018, T031, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Dar continuidade à casca em web/src/components/shell/ (AppShell, AppSidebar, TopBar, PageHeader), a transição de vista em web/src/lib/location.ts e a ida da entrada ao Painel em web/src/app/.
  - [x] **VERIFY**: `bun test web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-07: 36 pass, 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de a casca e a troca de módulo nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-017","AC-018","AC-031","US-003","FR-007","NFR-002","FR-010","US-004","NFR-005"],"files":["web/src/components/shell/AppShell.tsx","web/src/components/shell/AppSidebar.tsx","web/src/components/shell/TopBar.tsx","web/src/components/shell/PageHeader.tsx","web/src/lib/location.ts","web/src/app/state.tsx","web/src/features/modules/MissingModule.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":0}]} -->

#### Fase 3 — Telas

- [x] T038 [CODE] [US-001] Refinar o Painel em web/src/features/dashboard/: cartões de módulo, faixa viva, histórico que se desenha e coluna lateral — Refs: AC-008, AC-019, AC-021, AC-030, US-001, FR-004, FR-001, US-003, FR-008, FR-009, US-004, NFR-003 — Depends: T008, T019, T021, T030, T036, T037
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T008, T019, T021, T030, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Refinar o Painel em web/src/features/dashboard/: cartões de módulo, faixa viva, histórico que se desenha e coluna lateral.
  - [x] **VERIFY**: `bun test web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-07: 36 pass, 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o Painel nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-008","AC-019","AC-021","AC-030","US-001","FR-004","FR-001","US-003","FR-008","FR-009","US-004","NFR-003"],"files":["web/src/features/dashboard/DashboardPage.tsx","web/src/features/dashboard/ModuleBento.tsx","web/src/features/dashboard/LiveGauges.tsx","web/src/modules/machine/ForecastChart.tsx","web/src/features/dashboard/NextStepBanner.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":0}]} -->

- [x] T039 [CODE] [US-002] Consultar um item com acesso ao detalhe pela linha inteira e pelo link de ícone, no refino do Inventário em web/src/modules/inventory/, dos Usuários em web/src/modules/users/ e dos Logs em web/src/modules/logs/ — Refs: AC-009, AC-011, AC-012, AC-035, US-002, FR-004, FR-006, NFR-004, US-004, NFR-003 — Depends: T009, T011, T012, T035, T036, T037
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T009, T011, T012, T035, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Consultar um item com acesso ao detalhe pela linha inteira e pelo link de ícone, no refino do Inventário em web/src/modules/inventory/, dos Usuários em web/src/modules/users/ e dos Logs em web/src/modules/logs/.
  - [x] **VERIFY**: `bun test web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-07: 36 pass, 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o Inventário, o item, os Usuários e os Logs nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-009","AC-011","AC-012","AC-035","US-002","FR-004","FR-006","NFR-004","US-004","NFR-003"],"files":["web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/InventoryGrid.tsx","web/src/modules/inventory/RowActions.tsx","web/src/modules/inventory/StatusLegend.tsx","web/src/modules/inventory/CategoryList.tsx","web/src/modules/inventory/ItemPage.tsx","web/src/modules/users/UsersPage.tsx","web/src/modules/users/UserChecklist.tsx","web/src/modules/users/AccountsGrid.tsx","web/src/modules/logs/LogsPage.tsx","web/src/modules/logs/model.ts"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":0}]} -->

- [x] T040 [CODE] [US-001] Recompor Doctor e Tailscale em web/src/modules/doctor/ e web/src/modules/tailscale/ — Refs: AC-005, US-001, FR-002, FR-003 — Depends: T005, T002, T003, T013, T036, T037
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T005, T002, T003, T013, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Recompor Doctor e Tailscale em web/src/modules/doctor/ e web/src/modules/tailscale/.
  - [x] **VERIFY**: `bun test web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-07: 36 pass, 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de Doctor e Tailscale nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T040","refs":["AC-005","US-001","FR-002","FR-003"],"files":["web/src/modules/doctor/DoctorPage.tsx","web/src/modules/tailscale/TailscalePage.tsx","web/src/modules/tailscale/NetcheckPanel.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":0}]} -->

- [x] T041 [CODE] [US-001] Refinar Máquina, Sobre, QEMU e Docker em web/src/modules/machine/, web/src/modules/about/, web/src/modules/qemu/ e web/src/modules/docker/ — Refs: AC-002, AC-003, AC-007, US-001, FR-001, FR-002, US-002, FR-005, FR-003, NFR-003 — Depends: T002, T003, T007, T036, T037
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T002, T003, T007, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Refinar Máquina, Sobre, QEMU e Docker em web/src/modules/machine/, web/src/modules/about/, web/src/modules/qemu/ e web/src/modules/docker/.
  - [x] **VERIFY**: `bun test web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-07: 36 pass, 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de Máquina, Sobre, QEMU e Docker nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T041","refs":["AC-002","AC-003","AC-007","US-001","FR-001","FR-002","US-002","FR-005","FR-003","NFR-003"],"files":["web/src/modules/machine/MachinePage.tsx","web/src/modules/about/AboutPage.tsx","web/src/modules/qemu/QemuPage.tsx","web/src/modules/docker/DockerPage.tsx","web/src/modules/docker/collections.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":0}]} -->

- [x] T042 [CODE] [US-001] Recompor as Configurações em web/src/features/settings/ em linhas e fechar o ritmo de todas as páginas — Refs: AC-001, AC-004, AC-006, AC-013, US-001, FR-001, FR-002, FR-003, US-002, FR-005, FR-006 — Depends: T001, T004, T006, T013, T036, T037, T038, T039, T040, T041
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T004, T006, T013, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Recompor as Configurações em web/src/features/settings/ em linhas e fechar o ritmo de todas as páginas.
  - [x] **VERIFY**: `bun test web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-07: 36 pass, 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as Configurações nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T042","refs":["AC-001","AC-004","AC-006","AC-013","US-001","FR-001","FR-002","FR-003","US-002","FR-005","FR-006"],"files":["web/src/features/settings/SettingsPage.tsx","web/src/features/settings/SecretRevealDialog.tsx","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":0}]} -->

- [x] T043 [CODE] [US-003] Refinar o diálogo de operação em web/src/components/operation/: trilho com progresso, passo atual, resposta na conclusão e na falha, e o relógio do limite do sudo (defeito do CI da tag v2.0.0-dev.66) — Refs: AC-025, AC-026, AC-027, US-003, FR-011, FR-008, NFR-004 — Depends: T025, T026, T027, T036
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T025, T026, T027, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Refinar o diálogo de operação em web/src/components/operation/: trilho com progresso, passo atual, resposta na conclusão e na falha, e o relógio do limite do sudo (defeito do CI da tag v2.0.0-dev.66).
  - [x] **VERIFY**: `bun test web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-07: 36 pass, 0 fail; `bun test web/tests/modules/sudo.test.tsx` também verde, com o relógio do limite determinístico.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o diálogo de operação nas fases plano, execução e resultado nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T043","refs":["AC-025","AC-026","AC-027","US-003","FR-011","FR-008","NFR-004"],"files":["web/src/components/operation/OperationDialog.tsx"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":0},{"run":"bun test web/tests/modules/sudo.test.tsx","exit":0}]} -->

- [x] T044 [TEST] Atualizar os testes de componente de web/tests/ ao contrato do refino e criar a jornada web/e2e/layout.e2e.ts, que mede a geometria nas quatro larguras — Refs: AC-002, AC-007, AC-030, AC-035, US-001, US-004, FR-001, FR-003, NFR-003 — Depends: T036, T037, T038, T039, T040, T041, T042, T043
  - [x] **PREP**: Confirmar as tarefas T036, T037, T038, T039, T040, T041, T042, T043 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar os testes de componente de web/tests/ ao contrato do refino e criar a jornada web/e2e/layout.e2e.ts, que mede a geometria nas quatro larguras.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-07: 216 pass, 0 fail em 27 arquivos; `SV_E2E_PORT=7651 bun run web/e2e/run.ts` com 150 pass, 0 pending, 0 fail (63 da jornada layout).
  - [x] **VISUAL**: Não aplicável: a tarefa só ajusta testes ao contrato novo e não muda superfície visual. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T044","refs":["AC-002","AC-007","AC-030","AC-035","US-001","US-004","FR-001","FR-003","NFR-003"],"files":["web/tests/refine.test.tsx","web/tests/modules/inventory.test.tsx","web/tests/modules/logs.test.tsx","web/tests/modules/tailscale.test.tsx","web/e2e/layout.e2e.ts","web/e2e/run.ts"],"commands":[{"run":"bun test web/tests","exit":0},{"run":"bun run web/e2e/run.ts","exit":0}]} -->

#### Fase de interface

- [x] T045 [DOC] Atualizar DESIGNSYSTEM.MD (grade, ritmo, tokens e regras de movimento), INTERFACE.md, VIEWSPEC.md e os viewspecs das telas — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011 — Depends: T036, T037, T038, T039, T040, T041, T042, T043
  - [x] **PREP**: Confirmar as tarefas T036, T037, T038, T039, T040, T041, T042, T043 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar DESIGNSYSTEM.MD (grade, ritmo, tokens e regras de movimento), INTERFACE.md, VIEWSPEC.md e os viewspecs das telas.
  - [x] **VERIFY**: `npx markdownlint-cli2 DESIGNSYSTEM.MD INTERFACE.md VIEWSPEC.md "viewspec/**/*.md"` com saída 0. Feito em 2026-12-07: 0 erros do markdownlint nos arquivos alterados.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve especificação e documentação, sem mudar tela renderizada. Não aplicável: a tarefa escreve documentação, sem superfície visual própria.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T045","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","FR-010","FR-011"],"files":["DESIGNSYSTEM.MD","INTERFACE.md","VIEWSPEC.md","viewspec/0003-web-shell/VIEWSPEC.md","viewspec/0004-web-dashboard/VIEWSPEC.md","viewspec/0005-web-settings/VIEWSPEC.md","viewspec/0006-web-inventory/VIEWSPEC.md","viewspec/0007-web-users/VIEWSPEC.md","viewspec/0008-web-doctor/VIEWSPEC.md","viewspec/0009-web-logs/VIEWSPEC.md","viewspec/0010-web-tailscale/VIEWSPEC.md","viewspec/0011-web-machine/VIEWSPEC.md","viewspec/0012-web-about/VIEWSPEC.md","viewspec/0013-web-qemu/VIEWSPEC.md","viewspec/0014-web-docker/VIEWSPEC.md","viewspec/0015-web-operation/VIEWSPEC.md","viewspec/0016-web-update-notice/VIEWSPEC.md","viewspec/0018-web-inventory-item/VIEWSPEC.md"],"commands":[{"run":"npx markdownlint-cli2 DESIGNSYSTEM.MD INTERFACE.md VIEWSPEC.md \"viewspec/**/VIEWSPEC.md\"","exit":0}]} -->

#### Fase final — Qualidade

- [x] T046 [TEST] Rodar o sweep do Hallmark (sloplint `--scope app --render`, gates julgados, finish review em contexto novo) e gravar o carimbo em web/src/styles/app.css e a entrada em .hallmark/log.json — Refs: AC-032, AC-033, AC-034, US-004, NFR-004, NFR-005 — Depends: T032, T033, T034, T036, T037, T038, T039, T040, T041, T042, T043
  - [x] **PREP**: Confirmar as tarefas T032, T033, T034, T036, T037, T038, T039, T040, T041, T042, T043 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Rodar o sweep do Hallmark (sloplint `--scope app --render`, gates julgados, finish review em contexto novo) e gravar o carimbo em web/src/styles/app.css e a entrada em .hallmark/log.json.
  - [x] **VERIFY**: `bun test web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-07: sloplint `--scope app --render` nas doze rotas com Floor 0 FAIL e Reflex 0 (1 dispensado: 70; 1 respondido: F18); finish review em contexto novo respondeu `fix` com 12 achados: 9 resolvidos, 1 parcial e 2 respondidos; carimbo nas linhas 11 a 13 de `app.css` e entrada no topo de `.hallmark/log.json`; AC-034 verde.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de todas as telas, com as capturas do sweep nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T046","refs":["AC-032","AC-033","AC-034","US-004","NFR-004","NFR-005"],"files":["web/src/styles/app.css","web/tests/refine-deps.json",".hallmark/log.json"],"commands":[{"run":"bun test web/tests/refine.test.tsx","exit":0}]} -->

- [x] T047 [TEST] Gravar com web/dev/motion-video.ts a evidência de movimento: cinco vídeos Playwright de 1920 × 1080 (entrar e ver o Painel, trocar entre quatro módulos, marcar linhas e abrir o detalhe, executar uma operação e a mesma sequência com movimento reduzido), com três quadros PNG de cada um — Refs: AC-017, AC-019, AC-025, AC-029, US-003, US-004, FR-007, FR-008, FR-011, NFR-002 — Depends: T046
  - [x] **PREP**: Confirmar as tarefas T046 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Gravar com web/dev/motion-video.ts a evidência de movimento: cinco vídeos Playwright de 1920 × 1080 (entrar e ver o Painel, trocar entre quatro módulos, marcar linhas e abrir o detalhe, executar uma operação e a mesma sequência com movimento reduzido), com três quadros PNG de cada um.
  - [x] **VERIFY**: `ls /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/video` com saída 0. Feito em 2026-12-07: cinco `.webm` de 1920 × 1080 e quinze quadros PNG em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/video/.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos três quadros de cada vídeo: a casca parada, a entrada em sequência, o trilho da operação e a versão com movimento reduzido sem nada se mexendo. Conferido nos três quadros de cada vídeo: a casca fica parada na troca de módulo, os cartões entram em sequência e o quadro com movimento reduzido chega ao mesmo estado final.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T047","refs":["AC-017","AC-019","AC-025","AC-029","US-003","US-004","FR-007","FR-008","FR-011","NFR-002"],"files":["web/dev/motion-video.ts"],"commands":[{"run":"ls /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/video","exit":0}]} -->

- [x] T048 [DOC] Refazer as capturas de docs/images/web/ e atualizar docs/user/12-servico-web-api-e-mcp.md e os manuais que descrevem a web — Refs: US-001, US-002, FR-001, FR-004, FR-006 — Depends: T046
  - [x] **PREP**: Confirmar as tarefas T046 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Refazer as capturas de docs/images/web/ e atualizar docs/user/12-servico-web-api-e-mcp.md e os manuais que descrevem a web.
  - [x] **VERIFY**: `bun run docs:coverage` com saída 0. Feito em 2026-12-07: 100% em todas as edições e idiomas.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1366 × 768 do tema claro gravadas em `docs/images/web/`, com `maquina-exemplo` e `ana` no lugar do hostname e do usuário. Conferido: quatro imagens de 1366 × 768, tema claro, PNG indexado, com `maquina-exemplo` e `ana`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T048","refs":["US-001","US-002","FR-001","FR-004","FR-006"],"files":["docs/images/web/dashboard.png","docs/images/web/inventario.png","docs/images/web/inventario-drawer.png","docs/images/web/configuracoes.png","docs/user/12-servico-web-api-e-mcp.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T049 [TEST] Executar a regressão (bun run validate, docs:coverage, screenshots, markdownlint), as jornadas de web/e2e/, as capturas finais de todas as telas e as pranchas de antes e depois — Refs: AC-001, AC-032, AC-033, US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, NFR-001, NFR-002, NFR-003, NFR-004, NFR-005 — Depends: T044, T045, T046, T047, T048
  - [x] **PREP**: Confirmar as tarefas T044, T045, T046, T047, T048 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Executar a regressão (bun run validate, docs:coverage, screenshots, markdownlint), as jornadas de web/e2e/, as capturas finais de todas as telas e as pranchas de antes e depois.
  - [x] **VERIFY**: `bun run validate` com saída 0. Feito em 2026-12-07: `bun run validate` com saída 0 (1329 pass, 9 skip, 0 fail em 143 arquivos; web com 231,8 KB em gzip, 2,0% acima dos 227,2 KB da 0044); `bun run docs:coverage` em 100%; `bun run screenshots` com 360 quadros sem mudança; jornadas de `web/e2e/` com 150 pass, 0 pending, 0 fail; capturas finais das telas em 390, 1366, 1920 e 2560 px, claro e escuro, e 121 pranchas de antes e depois.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de todas as telas, olhando cada captura final nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo serviço de ensaio da porta 7644 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/`. Conferido nas capturas de 390, 1366, 1920 e 2560 px, tema claro e escuro, em /tmp/claude-1001/s/309843408393/scratchpad/shots-0045/depois/ e nas pranchas de antes e depois: bordas, espaços, margens, padding, tipografia, alinhamento, overflow e foco.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T049","refs":["AC-001","AC-032","AC-033","US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","FR-010","FR-011","NFR-001","NFR-002","NFR-003","NFR-004","NFR-005"],"files":["web/e2e/layout.e2e.ts","web/e2e/run.ts"],"commands":[{"run":"bun run validate","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run screenshots","exit":0},{"run":"bun run web/e2e/run.ts","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T035 (RED) → T036 (sistema) → T037 (casca) → T038
  (Painel) → T039, T040, T041 e T042 (telas) → T043 (operação) → T044
  (testes existentes e jornada `layout`) → T045 (documentos de interface) →
  T046 (sweep) → T047 (vídeos) → T048 (capturas e manuais) → T049
  (regressão).
- Tarefas paralelas: T001 a T035 (casos de teste). As tarefas de código são
  sequenciais: um só agente escreve, do sistema para as telas.
- Estratégia de MVP: T036 e T037 já entregam o ritmo, a região única e o
  movimento em todas as telas; as demais recompõem cada tela.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Nenhuma nova: as View Transitions são nativas do navegador.

#### Riscos

- Transição de vista prender o clique por alguns quadros ou falhar por nome
  duplicado → duração curta (220 ms), promessas com `catch`, nome único por
  elemento e a troca direta como reserva.
- Contagem e cópia de diálogo quebrarem os testes existentes → o movimento
  por script só liga quando o navegador afirma `no-preference`; no
  happy-dom tudo nasce no estado final.
- Tirar régua e azulejo deixar as regiões sem separação → o espaço e o peso
  do título fazem a separação, conferidos em cada captura.
- Recompor páginas largas criar coluna vazia → cada captura de 1920 e
  2560 px é olhada e a jornada `layout` mede as alturas.
- Mexer no CSS compartilhado quebrar as telas de entrada → os testes das
  specs 0040, 0041 e 0044 rodam a cada passo.
- Pacote crescer acima de 10% → nenhuma biblioteca nova; a saída do build é
  conferida em T049.

#### Suposições

- O navegador de quem opera tem View Transitions (Chromium 111, Safari 18,
  Firefox 144 ou mais novos); nos demais a troca é direta.
- A contagem de um número é apresentação do mesmo valor da API.

### 17. Decisões

- **DEC-001**: Refino dentro do sistema — o tema, a marca, a navegação e as regras da spec 0044 ficam; o carimbo da Hallmark registra `refine` e a primeira linha de `app.css` continua sendo o carimbo do redesenho. Um verbo `redesign` novo abriria de novo a direção que o Luiz aprovou.
- **DEC-002**: Um só padrão de região: cartão com o título dentro, sem régua no cabeçalho e ícone sem azulejo — tira dois traços e um destaque de cor de cada região; a alternativa (título solto sobre a tabela em todas as telas) deixaria os cartões de texto sem título.
- **DEC-003**: Troca de módulo por View Transitions nativas, com `flushSync` no `navigate()` — dá continuidade real da casca e o indicador do menu desliza sem medir posição; a biblioteca `motion` com `AnimatePresence` manteria duas páginas montadas e mexeria no foco.
- **DEC-004**: Movimento por script só com `prefers-reduced-motion: no-preference` afirmado (`motionOk()`) — a versão parada vira o padrão seguro em qualquer ambiente sem resposta, inclusive nos testes; o CSS continua com o bloco `reduce`.
- **DEC-005**: Laço permitido: "Ao vivo", esqueleto e carregador (são progresso). As animações ambientes das telas de entrada (spec 0041, pedidas pelo Luiz) ficam como exceção listada no teste, fora das telas autenticadas.
- **DEC-006**: O esqueleto espera 150 ms por CSS (`skeleton-wait`) em vez de um temporizador em React — o DOM fica igual, os testes não mudam e a resposta rápida nunca pisca.
- **DEC-007**: Configurações em linhas (explicação à esquerda, controle à direita) — é a composição que usa a largura sem esticar formulário nem inventar conteúdo; a grade de cartões deixava alturas soltas e metade da tela vazia.
- **DEC-008**: A correção do relógio do limite do sudo (defeito da spec 0036 visto no CI da tag `v2.0.0-dev.66`) entra nesta spec, por ordem do orquestrador: o arquivo é o mesmo do refino do diálogo. O relógio passa a ser o maior entre o estado `now` e o instante em que `until` chegou, e o caso novo usa relógio falso com o diálogo montado dez minutos antes.
- **DEC-009** (revisão de acabamento do Hallmark, 2026-12-07): o finish review em contexto novo respondeu `fix` com 12 achados. Resolvidos: o trilho de um plano recusado para no Plano (antes marcava Plano, Confirmação e Execução como feitos); no telefone o botão da linha do Inventário é só o ícone e o status mais longo quebra dentro do selo; as tabelas do Docker cabem de 390 a 2560 px com a opção `roomy` do `DataGrid` (ID a partir de 96rem, Situação e Criação a partir de 120rem); com o detalhe aberto a coluna Instalada só entra a partir de 120rem; Último contato do Tailscale numa linha; ao lado de uma lista longa de contas a conferência de Usuários vai até a altura da janela e acompanha a leitura; a tela de módulo ausente diz a frase uma vez e a trilha não deixa barra pendurada; o cartão de módulo sem fatos mostra a frase da própria tela do módulo; endereços quebram depois de ponto. Parcial: no telefone o select de status tem a largura do seu texto e lê-se inteiro, mas um nome longo de categoria ainda é cortado pelo select nativo ao lado. Respondidos sem mudança: a linha de erro reservada do `Field` (spec 0033) no formulário do PIN, e os nomes em inglês de categorias e créditos, que são conteúdo do catálogo entregue pelo serviço.
- **DEC-010** (ajustes de teste, 2026-12-07): os casos antigos de `web/tests/modules/inventory.test.tsx`, `logs.test.tsx` e `tailscale.test.tsx` foram atualizados ao contrato do refino (legenda atrás de um botão, lista de execuções sem a faixa de datas, tabela dentro do cartão); `web/tests/refine.test.tsx` ganhou o caso do diálogo de segredo sem cópia ao fechar (AC-024, prop `secret` do `Dialog`) e o do trilho na recusa (dentro de AC-026). A chave `top.edition` fica no topo só para leitor de tela, porque `shell.test.tsx` (spec 0034, AC-007) a exige. O vazio de eventos dos Logs mantém a ação, exigida pelo AC-016 da spec 0044.
- **DEC-011** (registro fora da lista fechada, 2026-12-07): `web/e2e/run.ts` recebeu `"layout"` na lista `ORDER`, uma linha, para a jornada nova rodar com as demais. A grade de cartões do Painel usa contagens por breakpoint (1, 2, 3 e 5 colunas) em vez de `auto-fill`, para nove cartões lerem 3 × 3 no notebook e 5 + 4 na tela larga. O preview de `web/dev` guarda uma só sessão para todos os clientes: os roteiros de captura e de vídeo saem pela API antes das jornadas sem sessão.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornadas de `web/e2e/`).
- [x] Sloplint da Hallmark com 0 FAIL do Floor e finish review feito.
- [x] `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, os viewspecs e os manuais atualizados.
