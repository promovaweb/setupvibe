# Especificação integrada: Redesenho completo da web autenticada com Hallmark

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0044 |
| Slug | 0044-web-redesign-hallmark |
| Status | Complete |
| Effort | 1 |
| Effort updated at | 2026-12-08 |
| Effort rationale | Estimativa inicial; revisar durante a descoberta. |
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

O Luiz abriu a web da versão `2.0.0-dev.65` e escreveu, em 07/12/2026:
"interface horrivel, quero um redfesenho completo com /hallmark usando
Fable", "layout fluido ja pedi isso", "pedi toggle no lugar dos checkboxes"
e "tenho que pedir 2x pq vc nao entende ne". A direção que ele deu para as
telas de entrada (spec 0041) vale para o produto inteiro: "dar mais vida,
mais detalhes para a tela, redesenhar para ser sério e ter uma tela bonita
com movimento, graficos, icones, detalhes, movimento, motion, modernidade. é
uma tela de um sistema tech, que gerencia servidores, é sério e ao mesmo
tempo muito limpo e bonito, hje ele etá muito sem graça".

O diagnóstico sobre as capturas do serviço real (R-001) confirma cada ponto:

- **Metade da tela vazia.** O `AppShell` prende o conteúdo num container
  centralizado de 90rem, o `UpdateBanner` repete o container, as
  Configurações param em `max-w-3xl` e o Doctor em `max-w-4xl`. Em 1920 px
  o Painel perde 144 px de cada lado, as Configurações usam 45% da área e o
  Doctor 53%; em 2560 px sobra mais da metade.
- **Checkbox onde ele pediu toggle.** O `DataGrid` marca linhas com
  `input type="checkbox"`, com estado parcial no "selecionar todas".
- **Tudo com o mesmo peso.** Fundo único, painéis só com linha de 1 px,
  títulos de seção no peso do texto, nenhum ícone em cabeçalho de seção,
  nenhum degrau de superfície. A barra lateral não tem marca e a barra
  superior parece um formulário (select nativo de tema).
- **Nada se move.** Fora da cor no hover e da barra do medidor não há
  entrada de seção, transição entre módulos nem progresso vivo.
- **Texto onde cabe gráfico.** Rede do Painel em duas linhas de texto,
  núcleos da Máquina em barras soltas sem escala, CPU e memória do Docker em
  números cortados; Doctor, Tailscale e Logs sem nenhuma contagem visual.
- **Vazios pobres.** Uma caixa tracejada com uma frase, sem motivo nem ação.
- **Densidade irregular e acabamento fraco.** Tabelas iguais em toda parte,
  colunas espremidas, cartões de alturas soltas, diálogo de operação como
  lista numerada.

#### Resultado desejado

- A web autenticada vira um **console de operações**: sério, limpo, moderno
  e vivo, com a marca real do SetupVibe.
- O conteúdo ocupa a janela inteira de 1366 a 2560 px, com mais colunas e
  painéis lado a lado nas telas largas.
- Todo liga e desliga é um toggle, inclusive a seleção de linhas.
- Cada tela entra em sequência, os medidores e gráficos respondem aos dados,
  os controles respondem ao toque e as operações mostram o progresso vivo.
- Gráficos e medidores de dados reais no Painel, na Máquina, no Docker e
  onde houver contagem ou número ao longo do tempo.
- Ícones em módulos, ações, estados e cabeçalhos; vazios que explicam.
- Um só sistema de superfícies, bordas, raios, sombras e espaçamento, nos
  dois temas, com teclado inteiro e telefone utilizável.

#### Métricas de sucesso

- 28 cenários AC verdes em `web/tests/redesign.test.tsx` e as suítes das specs
  0033, 0034, 0036 a 0043 sem regressão.
- Nenhuma captura final de 1366, 1920 e 2560 px com tela pela metade, texto
  cortado, coluna espremida ou alinhamento torto.
- Sloplint da Hallmark com 0 FAIL do Floor nas telas autenticadas e finish
  review em contexto novo.
- Pacote da web em até 240 KB com gzip (hoje 208,6 KB), sem URL externa nem
  elemento `<style>`.
- `/login` e `/setup` dentro das metas de altura das specs 0040 e 0041.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Estado atual → serviço real de ensaio (edição linux, porta 7643,
  `HOME` temporário, conta criada, API e Docker ligados), 39 capturas de
  página inteira em 1366 × 768 e 1920 × 1080, tema claro, em
  `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/antes/`, com o diagnóstico em `DIAGNOSTICO.md` na mesma pasta.
- **R-002**: Onde a largura é limitada → `web/src/components/shell/AppShell.tsx`
  (linha 83) e `web/src/components/update/UpdateBanner.tsx` (linha 43) com
  `mx-auto max-w-(--container)`; `web/src/features/settings/SettingsPage.tsx`
  (`max-w-3xl`); `web/src/modules/doctor/DoctorPage.tsx` (`max-w-4xl`);
  token `--container: 90rem` em `web/src/styles/app.css`.
- **R-003**: Onde há checkbox → só `web/src/components/data/DataGrid.tsx`
  (linhas 123 e 196) e a regra de toque de `app.css` (linha 203). Os testes
  `web/tests/modules/inventory.test.tsx`, `operation.test.tsx` e a jornada
  `web/e2e/modules.e2e.ts` pedem `role="checkbox"` e mudam junto.
- **R-004**: Dados para gráficos → `LiveStats` e `MachineLive` de
  `web/src/lib/types.ts` trazem CPU, `per_core`, memória, swap, carga, rede
  por interface, discos, temperaturas e processos a cada leitura; o histórico
  vem de `GET /api/v1/stats/history`; as demais telas listam linhas com
  estado, que somam nas barras de distribuição. Nada novo precisa da API.
- **R-005**: A TUI já desenha linhas vivas e medidores (`shared/tui/home.ts`
  e `shared/tui/machine.ts`) e painéis de resumo com totais (`TUI.md`), então
  os gráficos da web são outra forma do mesmo dado.
- **R-006**: Pacote atual pelo `bun run build:web`: 208,6 KB com gzip.

#### Fontes e contexto consultados

- Captura `specs/inbox/2026-12-07-193740-redesenho-web-autenticada-hallmark.md`
  e o brief do orquestrador (lote G), com as nove exigências.
- `web/src/` inteiro (casca, Painel, Configurações, módulos, operação,
  primitives e estilos), `web/tests/`, `web/e2e/` e `web/dev/preview.ts`.
- Specs 0033, 0034, 0040, 0041 e 0042; viewspecs `viewspec/0003` a `0018`.
- `DESIGNSYSTEM.MD` 1.3.0, `INTERFACE.md`, `VIEWSPEC.md`, `TUI.md`,
  `brand/` e `.hallmark/brand-spec.md`.

#### Documentação consultada

- Skill Hallmark 2.0.0: `SKILL.md`, `references/redesign.md`,
  `references/flow.md` (§ App screens), `references/gates.md`,
  `references/craft.md`, `references/data-viz.md` e
  `references/dark-mode.md`.
- Biblioteca `motion` (`motion/react-mini`), já usada pela spec 0041.

#### Artefatos de pesquisa armazenados

- `research/resumo.md`: resumo consolidado dos achados, fontes e referências registrados na seção 2 desta spec.
- Nenhum artefato no repositório: capturas e diagnóstico ficam em
  `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/` (`antes/` e `depois/`) e o registro da Hallmark em `.hallmark/`
  (ignorado pelo Git).

#### Dúvidas respondidas

- Material, público, uso e tom: brief do orquestrador (material: marca de
  `brand/` e os dados reais do serviço; público: quem administra servidores e
  máquinas de desenvolvimento; uso: ler o estado e operar a máquina; tom:
  produto técnico de operação de servidores, sério, limpo, moderno e vivo).
- O Switch não tem estado parcial: o "selecionar todas" fica ligado só com
  tudo marcado e o contador ao lado mostra o parcial (DEC-002).
- Regras de app screen da Hallmark contra o pedido do Luiz: o pedido vence e
  o carimbo registra (DEC-003 e DEC-004).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- A casca: barra lateral, barra superior, trilha, estado da conexão,
  preferências, menu da conta, atalhos e o aviso de atualização.
- Painel, Inventário e tela do item, Usuários, Doctor, Logs, Tailscale,
  Máquina, Sobre, QEMU, Docker e Configurações.
- O diálogo de operação (plano, confirmação, progresso e resultado), o campo
  da senha do sudo e a ação de remover.
- Estados de carregamento, vazio, erro, sem permissão, módulo e item
  desconhecidos.
- Tokens e utilitários de `web/src/styles/app.css`, primitives de
  `web/src/components/ui/`, peças novas em `web/src/components/viz/` e
  `web/src/components/state/`, textos em `web/src/i18n/web-messages.ts`.
- `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, os viewspecs das telas,
  `docs/images/web/`, `docs/user/12-servico-web-api-e-mcp.md`, os testes de
  `web/tests/` e as jornadas de `web/e2e/`.

#### Fora de escopo

- API, serviço, comandos, MCP e TUI: nenhum comportamento do servidor muda.
- O desenho de `/login` e `/setup` (spec 0041): só recebem os tokens
  compartilhados, sem quebrar as metas de altura.
- `CHANGELOG.md`, a versão em `package.json`, `version.json` e `ebook/`.
- Dado ou ação que a TUI não tem.

#### Atores

- **Administrador da máquina**: lê o estado e opera o servidor pela web, em
  monitor largo, notebook ou telefone.
- **Pessoa que opera pelo teclado**: usa as teclas dos módulos e a grade.
- **Pessoa sensível a movimento**: usa `prefers-reduced-motion`.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade com a TUI: o redesenho é visual. Nenhum dado nem ação
  novos; toda contagem é soma de linhas que a tela e a TUI já listam.
- **PR-002**: A web usa só a API e os comandos registrados (plano,
  confirmação, progresso e resultado); nenhum caminho paralelo.
- **PR-003**: A CSP fica como está (`style-src 'self'`): nenhum `<style>`
  injetado, nenhuma URL externa em tempo de execução.
- **PR-004**: Marca real: cores e faces dos tokens de `app.css`; Floor da
  Hallmark (tokens, só `transform` e `opacity` nas animações, sem eyebrow,
  sem rótulo em caixa alta espaçada, sem cartão dentro de cartão, sem emoji,
  sem número inventado).
- **PR-005**: Tudo para em `prefers-reduced-motion`; nenhum loop distrai da
  leitura; foco visível; AA nos dois temas; textos em pt-BR e inglês.
- **PR-006**: Componente reutilizável antes da página: o sistema muda
  primeiro, depois a casca, depois cada módulo.

### 5. Histórias de usuário

#### US-001 — Operar numa tela que usa a janela inteira (P1)

Como administrador da máquina num monitor largo, quero que a web ocupe a janela inteira com mais colunas e painéis lado a lado, para ver mais do servidor sem rolar nem olhar para metade da tela vazia.

**Por que P1**: o Luiz pediu layout fluido duas vezes.
**Teste independente**: `bun test web/tests/redesign.test.tsx`.
**Requisitos**: FR-001, FR-007, NFR-002, NFR-004

#### US-002 — Ler o estado da máquina de relance (P1)

Como administrador da máquina, quero gráficos, medidores, ícones e movimento que mostram o que mudou, para entender o estado do servidor sem ler tabelas de texto.

**Por que P1**: é o pedido de vida, gráficos, ícones e movimento.
**Teste independente**: `bun test web/tests/redesign.test.tsx`.
**Requisitos**: FR-003, FR-004, FR-005, NFR-003

#### US-003 — Ligar, desligar e selecionar com toggle (P1)

Como administrador da máquina, quero toggles em todo liga e desliga, inclusive ao marcar linhas de uma grade, para ter um só controle em toda a web.

**Por que P1**: o Luiz pediu toggle no lugar dos checkboxes duas vezes.
**Teste independente**: `bun test web/tests/redesign.test.tsx`.
**Requisitos**: FR-002

#### US-004 — Saber o que fazer em qualquer estado e aparelho (P1)

Como pessoa que opera pelo telefone, pelo teclado ou com movimento reduzido, quero vazios que explicam o próximo passo, alvos grandes, foco visível e nada se mexendo quando eu pedi, para usar a web inteira sem desconforto.

**Por que P1**: a tela vazia e o telefone são onde a web atual mais falha.
**Teste independente**: `bun test web/tests/redesign.test.tsx`.
**Requisitos**: FR-006, NFR-001

### 6. Cenários BDD de aceite

#### AC-001 — A casca não prende o conteúdo num container centralizado

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: A casca não prende o conteúdo num container centralizado

  Scenario: Abrir o Painel numa janela larga
    Given a pessoa autenticada numa janela de 1920 px
    When o Painel abre
    Then a área de conteúdo da casca ocupa toda a largura entre a barra lateral e a borda da janela
    And nenhum elemento da casca nem do aviso de atualização usa mx-auto ou max-w-(--container)
    And o token --container não existe mais em app.css
```

#### AC-002 — Nenhuma página limita a própria largura

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Nenhuma página limita a própria largura

  Scenario: Abrir Configurações e Doctor numa janela larga
    Given a pessoa autenticada numa janela de 2560 px
    When abre Configurações e depois Doctor
    Then a coluna da página não tem max-w-3xl nem max-w-4xl
    And as seções ficam numa grade marcada com data-layout="fluid"
    And texto corrido e campos mantêm a medida de leitura dentro do próprio cartão
```

#### AC-003 — As grades ganham colunas em janela larga

**Cobre**: US-001, FR-001, FR-007

```gherkin
@US-001 @FR-001 @FR-007 @AC-003
Feature: As grades ganham colunas em janela larga

  Scenario: Alargar a janela de 1366 para 2560 px
    Given o Painel, a Máquina, o Sobre e as Configurações
    When a janela passa de 80rem, 96rem e 120rem
    Then app.css declara os pontos de quebra 2xl (96rem) e 3xl (120rem)
    And cada uma dessas páginas tem uma grade data-layout="fluid" que usa colunas automáticas ou colunas por ponto de quebra
    And nenhuma coluna fica vazia e nenhuma tela fica pela metade
```

#### AC-004 — Não existe checkbox no código da web

**Cobre**: US-003, FR-002

```gherkin
@US-003 @FR-002 @AC-004
Feature: Não existe checkbox no código da web

  Scenario: Procurar checkbox no código-fonte
    Given os arquivos de web/src
    When o teste lê cada arquivo .tsx, .ts e .css
    Then nenhum arquivo contém type="checkbox", type=checkbox nem role="checkbox"
    And a regra de alvo de toque de app.css não cita mais checkbox
    And todo liga e desliga usa o primitive Switch
```

#### AC-005 — A seleção de linha do DataGrid é um Switch

**Cobre**: US-003, FR-002

```gherkin
@US-003 @FR-002 @AC-005
Feature: A seleção de linha do DataGrid é um Switch

  Scenario: Marcar itens no Inventário
    Given a grade de itens do Inventário
    When a pessoa liga o toggle "Marcar jq"
    Then cada linha tem um controle role="switch" com o nome "Marcar <id>"
    And ligar o toggle marca a linha e a barra de seleção aparece
    And nenhum controle role="checkbox" existe na grade
```

#### AC-006 — "Selecionar todas" liga só com tudo marcado e mostra o contador

**Cobre**: US-003, FR-002

```gherkin
@US-003 @FR-002 @AC-006
Feature: "Selecionar todas" liga só com tudo marcado e mostra o contador

  Scenario: Marcar todas as linhas
    Given a grade de itens com seleção
    When a pessoa marca uma linha e depois liga "Marcar todos"
    Then o toggle do cabeçalho fica desligado enquanto falta alguma linha e o contador mostra "1 de N"
    And ligar o toggle marca todas as linhas visíveis e o contador mostra "N de N"
    And desligar o toggle desmarca todas
```

#### AC-007 — As seções de cada tela entram numa sequência orquestrada

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-007
Feature: As seções de cada tela entram numa sequência orquestrada

  Scenario: Abrir um módulo
    Given a pessoa autenticada
    When abre o Painel, a Máquina e as Configurações
    Then cada seção da página leva a classe enter-rise com --enter crescente a partir de zero
    And o cabeçalho da página entra primeiro
    And o conteúdo já existe no DOM e a entrada só anima opacity e transform
```

#### AC-008 — A troca de módulo tem transição

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-008
Feature: A troca de módulo tem transição

  Scenario: Ir do Painel para o Inventário
    Given a casca com o Painel aberto
    When a pessoa navega para outro módulo
    Then o conteúdo fica num elemento data-page com o id do módulo, recriado a cada rota
    And esse elemento usa a animação page-enter, só com opacity e transform
    And o foco e o título da página seguem o módulo novo
```

#### AC-009 — Com movimento reduzido tudo para no estado final

**Cobre**: US-004, FR-003, NFR-001, NFR-004

```gherkin
@US-004 @FR-003 @NFR-001 @NFR-004 @AC-009
Feature: Com movimento reduzido tudo para no estado final

  Scenario: Usar a web com prefers-reduced-motion
    Given o bloco prefers-reduced-motion de app.css
    When o teste lê as regras
    Then page-enter, enter-rise, num-tick, bar-grow, spark-in, dialog-in e row-in ficam sem animação e no estado final
    And todo keyframe novo anima só transform e opacity
    And nenhuma regra usa transition: all nem anima width, height, top ou left
```

#### AC-010 — O Painel desenha medidores e a linha viva das leituras reais

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-010
Feature: O Painel desenha medidores e a linha viva das leituras reais

  Scenario: Receber leituras do tópico stats
    Given o Painel aberto com o WebSocket ligado
    When chegam três leituras de CPU
    Then cada indicador (CPU, memória, disco e rede) mostra o valor, o medidor e um ícone
    And a linha viva [data-spark] da CPU tem um ponto por leitura recebida, na ordem
    And antes da primeira leitura não há linha nem número inventado
```

#### AC-011 — O histórico tem área, grade e eixo, e um vazio que explica

**Cobre**: US-002, FR-004, FR-006

```gherkin
@US-002 @FR-004 @FR-006 @AC-011
Feature: O histórico tem área, grade e eixo, e um vazio que explica

  Scenario: Abrir o histórico com e sem pontos
    Given a região Histórico do Painel
    When a API devolve pontos e depois nenhuma leitura
    Then com pontos o gráfico tem a série, a área [data-area] e de três a cinco linhas de grade [data-grid-line]
    And o eixo mostra o mínimo e o máximo vindos dos pontos
    And sem pontos aparece um vazio rico com título, motivo e o tempo até a primeira leitura
```

#### AC-012 — A Máquina mostra núcleos em barras e armazenamento em medidores

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-012
Feature: A Máquina mostra núcleos em barras e armazenamento em medidores

  Scenario: Abrir a Máquina com leituras vivas
    Given a tela Máquina com per_core e discos da API
    When chega uma leitura viva
    Then o gráfico [data-chart="cores"] tem uma barra por núcleo de per_core, com o valor no nome acessível
    And cada volume de armazenamento tem um medidor com usado e total
    And rede e carga usam os valores da leitura, sem série inventada
```

#### AC-013 — Barras de distribuição somam os próprios dados da tela

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-013
Feature: Barras de distribuição somam os próprios dados da tela

  Scenario: Ler o resumo de Docker, Doctor, Tailscale e Inventário
    Given cada tela com os dados do serviço
    When a tela termina de carregar
    Then cada resumo tem uma barra [data-chart="distribution"] com um segmento por estado
    And a soma dos segmentos é igual ao número de linhas que a própria tela lista
    And cada segmento tem rótulo em texto com a contagem, sem depender só da cor
```

#### AC-014 — Módulos, seções e estados têm ícone com texto

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-014
Feature: Módulos, seções e estados têm ícone com texto

  Scenario: Percorrer a casca e os painéis
    Given o Painel e a Máquina abertos
    Then cada item do menu tem ícone e rótulo
    And cada cabeçalho de painel [data-panel-icon] tem um ícone aria-hidden ao lado do título em texto
    And cada estado mostra símbolo, cor e palavra
```

#### AC-015 — Toda ação tem ícone e nome

**Cobre**: US-002, FR-005, NFR-001

```gherkin
@US-002 @FR-005 @NFR-001 @AC-015
Feature: Toda ação tem ícone e nome

  Scenario: Ler os botões da tela
    Given o Inventário, o Doctor e os Usuários
    Then os botões de ação do cabeçalho da página levam ícone e texto
    And todo botão só com ícone tem aria-label
    And nenhum ícone é emoji nem carrega texto sozinho
```

#### AC-016 — O vazio diz o que é, por que está vazio e o que fazer

**Cobre**: US-004, FR-006

```gherkin
@US-004 @FR-006 @AC-016
Feature: O vazio diz o que é, por que está vazio e o que fazer

  Scenario: Abrir uma tela sem dados
    Given os Logs sem eventos e o Inventário com um filtro sem resultado
    Then o vazio [data-empty] tem ícone, título, motivo e uma próxima ação
    And no filtro sem resultado a ação limpa os filtros
    And nos Logs o vazio diz que a execução não registrou eventos e aponta outra execução ou a leitura de novo
```

#### AC-017 — Módulo e item desconhecidos usam o vazio rico com a volta

**Cobre**: US-004, FR-006

```gherkin
@US-004 @FR-006 @AC-017
Feature: Módulo e item desconhecidos usam o vazio rico com a volta

  Scenario: Abrir um endereço que não existe
    Given a pessoa autenticada
    When abre /nada e /inventory/nao-existe
    Then cada tela mostra o vazio rico com ícone, título e motivo
    And a ação leva de volta ao Painel ou ao Inventário
    And a página continua com um só h1
```

#### AC-018 — Um sistema só de superfícies, bordas, raios e sombras

**Cobre**: US-001, FR-007

```gherkin
@US-001 @FR-007 @AC-018
Feature: Um sistema só de superfícies, bordas, raios e sombras

  Scenario: Ler os tokens do tema
    Given app.css nos temas claro e escuro
    Then existem os tokens --color-raised, --color-accent-soft, --shadow-overlay e --radius-lg, com valor nos dois temas onde a cor muda
    And o Panel usa a superfície raised com borda de 1 px e não usa sombra
    And só menus, diálogos e barras fixas usam --shadow-overlay
```

#### AC-019 — Barra lateral e barra superior redesenhadas, com as teclas de sempre

**Cobre**: US-001, FR-005, FR-007, NFR-001

```gherkin
@US-001 @FR-005 @FR-007 @NFR-001 @AC-019
Feature: Barra lateral e barra superior redesenhadas, com as teclas de sempre

  Scenario: Usar a casca
    Given a casca com o Painel aberto
    When a pessoa troca o tema e navega pelas teclas
    Then a barra lateral abre com a marca (símbolo e nome) e o item atual tem aria-current e o indicador [data-active-mark]
    And o tema é um grupo de três opções com ícone (radiogroup "Tema"), sem select nativo
    And as teclas 1 a 9, 0, Esc e ? continuam levando aos mesmos módulos
```

#### AC-020 — O diálogo de operação mostra as fases e o progresso vivo

**Cobre**: US-002, FR-003, FR-007

```gherkin
@US-002 @FR-003 @FR-007 @AC-020
Feature: O diálogo de operação mostra as fases e o progresso vivo

  Scenario: Instalar um item
    Given a tela de um item do Inventário
    When a pessoa pede a instalação, confirma e a execução avança
    Then o diálogo mostra o trilho [data-op-rail] com as fases plano, confirmação, execução e resultado, e a fase atual marcada
    And cada passo da execução tem ícone de estado e o passo atual gira
    And o resultado mostra ícone, palavra e o resumo do comando
```

#### AC-021 — Contraste AA nos dois temas e foco visível

**Cobre**: US-004, NFR-001

```gherkin
@US-004 @NFR-001 @AC-021
Feature: Contraste AA nos dois temas e foco visível

  Scenario: Conferir os pares de cor novos
    Given os tokens de app.css
    Then texto sobre raised e sobre accent-soft tem pelo menos 4,5:1 nos dois temas
    And borda de campo e ícone de estado têm pelo menos 3:1
    And todo controle novo tem contorno de foco visível imediato
```

#### AC-022 — No telefone todo alvo tem 44 px

**Cobre**: US-004, NFR-001

```gherkin
@US-004 @NFR-001 @AC-022
Feature: No telefone todo alvo tem 44 px

  Scenario: Usar a web em 390 px
    Given um aparelho de ponteiro grosso
    Then a regra pointer: coarse de app.css dá 2.75rem de altura mínima a button, select, input, a[data-hit] e [role="switch"]
    And o Switch de linha da grade tem área de toque de 44 px por um pseudo-elemento, sem crescer a linha no desktop
    And a barra lateral vira menu e a grade mantém a coluna do nome e a da ação
```

#### AC-023 — CSP sem violação e nenhum endereço externo

**Cobre**: US-001, NFR-002

```gherkin
@US-001 @NFR-002 @AC-023
Feature: CSP sem violação e nenhum endereço externo

  Scenario: Ler o código da web
    Given os arquivos de web/src
    Then nenhum arquivo cria elemento style nem usa dangerouslySetInnerHTML
    And nenhum arquivo novo cita URL http(s) externa em tempo de execução
    And o pacote da web fica em até 240 KB com gzip (208,6 KB mais 15%) ou a spec registra a justificativa
```

#### AC-024 — A web chama as mesmas rotas e comandos de antes

**Cobre**: US-001, NFR-002, NFR-003

```gherkin
@US-001 @NFR-002 @NFR-003 @AC-024
Feature: A web chama as mesmas rotas e comandos de antes

  Scenario: Comparar as rotas usadas
    Given web/src/lib/api.ts e web/src/lib/operations.ts
    Then o conjunto de rotas de web/src/lib/api.ts é o mesmo da versão 2.0.0-dev.65, gravado em web/tests/redesign-routes.json
    And web/src/lib/operations.ts fica idêntico: nenhum comando novo é registrado nem chamado
    And nenhuma chamada fetch existe fora de web/src/lib/api.ts
```

#### AC-025 — Nenhum dado nem ação que a TUI não tem

**Cobre**: US-002, NFR-002, NFR-003

```gherkin
@US-002 @NFR-002 @NFR-003 @AC-025
Feature: Nenhum dado nem ação que a TUI não tem

  Scenario: Conferir a paridade
    Given as telas redesenhadas
    Then web/src/lib/types.ts e web/src/lib/api.ts ficam idênticos aos da versão 2.0.0-dev.65: a web não lê forma nova da API
    And nenhuma peça de web/src/components/viz/ chama a API nem assina tópico vivo: os gráficos recebem os dados da página que já os lista
    And toda contagem nova é soma de linhas que a tela já lista
```

#### AC-026 — As telas de entrada continuam nas metas das specs 0040 e 0041

**Cobre**: US-001, FR-007, NFR-004

```gherkin
@US-001 @FR-007 @NFR-004 @AC-026
Feature: As telas de entrada continuam nas metas das specs 0040 e 0041

  Scenario: Abrir /login e /setup
    Given o navegador sem sessão
    Then a coluna do formulário continua com até 25rem e a grade 2fr/3fr
    And os tokens --color-grid, --color-glow, --color-veil-grid e --color-veil-signal continuam nos dois temas
    And o carimbo e os utilitários da spec 0041 continuam em app.css
```

#### AC-027 — O CSS leva o carimbo Hallmark deste redesenho

**Cobre**: US-001, NFR-004

```gherkin
@US-001 @NFR-004 @AC-027
Feature: O CSS leva o carimbo Hallmark deste redesenho

  Scenario: Fechar o sweep
    Given o sweep do Hallmark rodou
    Then a primeira linha de app.css é o carimbo "redesign: full · scope: app · screens: authenticated web (spec 0044)"
    And o carimbo registra layout fluido e a entrada orquestrada como pedidos do dono do produto
    And o carimbo registra o resultado do sweep
```

#### AC-028 — Teclado inteiro: módulos, grade e diálogos

**Cobre**: US-004, NFR-001

```gherkin
@US-004 @NFR-001 @AC-028
Feature: Teclado inteiro: módulos, grade e diálogos

  Scenario: Operar sem mouse
    Given a casca com o Inventário aberto
    When a pessoa usa setas, espaço, Enter e Esc
    Then as setas andam pelas linhas da grade e o espaço liga o toggle da linha
    And Enter abre o item e Esc fecha o detalhe ou o diálogo do topo
    And o link "Pular para o conteúdo" continua sendo o primeiro foco
```

### 7. Requisitos

#### Funcionais

- **FR-001**: A casca e toda página devem ocupar a largura inteira entre a barra lateral e a borda da janela, de 1366 a 2560 px: sem container centralizado (`mx-auto max-w-(--container)`, `max-w-3xl`, `max-w-4xl`), com grades `data-layout="fluid"` que ganham colunas nos pontos de quebra `xl` (80rem), `2xl` (96rem) e `3xl` (120rem); texto corrido e campos mantêm medida de leitura dentro do próprio cartão.
- **FR-002**: Todo liga e desliga deve usar o primitive `Switch`, inclusive a seleção de linha e o "selecionar todas" do `DataGrid`. O toggle do cabeçalho fica ligado só quando todas as linhas visíveis estão marcadas, e um contador "n de m" ao lado mostra a seleção parcial. Nenhum `type="checkbox"` nem `role="checkbox"` fica em `web/src`.
- **FR-003**: Toda tela deve ter movimento: entrada orquestrada das seções (`enter-rise` com `--enter`), transição na troca de módulo (`[data-page]`, `page-enter`), medidores e gráficos que animam ao receber dados, microinterações de hover, foco e clique, e progresso vivo no diálogo de operação. Nenhum loop ambiente fora de carregadores.
- **FR-004**: Painel, Máquina, Docker, Doctor, Tailscale, Inventário e Usuários devem mostrar gráficos e medidores desenhados em SVG e CSS próprios (linha viva, área do histórico, barras por núcleo, medidores de uso e barra de distribuição), só com dados que a API já entrega.
- **FR-005**: Módulos, ações, estados e cabeçalhos de seção devem levar ícone `lucide-react` ao lado do texto; botão só com ícone leva `aria-label`.
- **FR-006**: Todo estado vazio deve usar o `EmptyState`: ícone, título (o que é), motivo (por que está vazio) e a próxima ação.
- **FR-007**: A casca (barra lateral com a marca, barra superior, trilha, estado da conexão, aviso de atualização), o cabeçalho de página, os painéis, as tabelas, os detalhes e o diálogo de operação devem seguir um só sistema de superfícies, bordas, raios, sombras e espaçamento, com hierarquia tipográfica clara e densidade de ferramenta de operação, nos temas claro e escuro.

#### Não funcionais

- **NFR-001**: Acessibilidade e responsivo: contraste AA nos dois temas, foco visível imediato, teclado inteiro com as teclas dos módulos, tudo parado em `prefers-reduced-motion`, e telefone em 390 px utilizável com alvos de 44 px. **Verificação**: `web/tests/redesign.test.tsx` (AC-009, AC-015, AC-019, AC-021, AC-022, AC-028) e a jornada `modules` no telefone.
- **NFR-002**: Stack e limites: React, Tailwind, shadcn/ui, ReUI e `motion` já instalados; CSP sem violação (`style-src 'self'`, nenhum `<style>` injetado); nenhuma URL externa em tempo de execução; pacote da web em até 240 KB com gzip (208,6 KB mais 15%) ou justificativa registrada; a web usa só a API e os comandos registrados. **Verificação**: `web/tests/redesign.test.tsx` (AC-023, AC-024, AC-025), `shared/tests/web-build.test.ts` e a saída de `bun run build:web`.
- **NFR-003**: Paridade com a TUI: o redesenho é visual e não cria dado nem ação; toda contagem nova é soma de linhas que a tela e a TUI já listam. **Verificação**: `web/tests/redesign.test.tsx` (AC-010, AC-013, AC-024, AC-025).
- **NFR-004**: Hallmark: verbo `redesign`, profundidade `full`, escopo `app`; Floor sem falha, carimbo na primeira linha de `app.css`, finish review em contexto novo, e as telas de entrada dentro das metas de altura das specs 0040 e 0041. **Verificação**: `web/tests/redesign.test.tsx` (AC-009, AC-026, AC-027), `web/tests/auth-alive.test.tsx`, a jornada `first-run` e `sloplint --scope app --render`.

#### Erros e casos-limite

- Janela entre 60rem e 80rem → a barra lateral fica e as grades caem para uma ou duas colunas; nada rola de lado.
- Janela acima de 2560 px → as grades continuam a ganhar colunas até o limite de cada uma; o texto corrido não passa da medida de leitura.
- Edição sem um módulo (QEMU fora do Omarchy) → o item fica desligado no menu, com a palavra, e a rota mostra o vazio rico.
- Sem leitura viva ainda → os indicadores mostram esqueleto; a linha viva só aparece com duas leituras ou mais.
- Histórico sem pontos, Logs sem eventos, filtro sem resultado, Docker desligado ou sem socket, Tailscale ausente → vazio rico com motivo e ação.
- Conexão perdida → o estado da conexão muda com símbolo, cor e palavra e os valores ficam marcados como antigos; nada some.
- Operação recusada, ocupada ou com erro → o trilho para na fase e o resultado diz o que houve.
- Navegador sem `matchMedia` → movimento normal.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, ux, accessibility | toda a web autenticada | specify, implement |
| ui-components | components | primitives shadcn/ui, motion e lucide | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (verbo `redesign`, profundidade `full`, escopo
`app`, gênero modern-minimal, marca do projeto como tema).

#### Contexto existente

- Web React 19 com Tailwind 4 servida pelo binário (spec 0033), módulos da
  spec 0034, telas de entrada das specs 0040 e 0041, inventário da spec
  0042; primitives shadcn/ui em `web/src/components/ui/`; ícones
  `lucide-react`; `motion`; testes com happy-dom em `web/tests/harness.tsx`;
  jornadas Playwright em `web/e2e/`; servidor de prévia em
  `web/dev/preview.ts`.

#### Arquitetura e módulos

- **Referência do dono (07/12/2026)**: "veja como as tela do specsfy são bonitas na web". O painel web do Specsfy (`specsfy-cli/web`) é a referência de qualidade e de estrutura deste redesenho. Dele vêm, adaptados à marca, às cores, aos tokens e aos módulos do SetupVibe: barra lateral escura com a marca no topo, navegação em grupos com rótulo, ícone por item e contadores; rodapé da barra com estado e versão; fundo claro azulado com cartões brancos de borda fina e raio; cabeçalho de página com título, descrição e ações à direita; faixa de indicadores com anel de progresso, ícone e número grande; gráficos de barras e barras de progresso com rótulo e percentual; pílulas de estado coloridas; indicador "Ao vivo"; botões com ícone; estado vazio em caixa tracejada com ícone, explicação e botão de ação; linhas de recurso com estado, endereço em mono e ações à direita. O painel do Specsfy tem margem lateral larga; no SetupVibe o conteúdo segue fluido até a borda, com o padding normal (FR-001).
- **Direção (Hallmark)**: console de operações. Ajustada ao padrão do painel do Specsfy (linha acima). Tela de trabalho em duas
  superfícies: o fundo `paper` e os painéis `raised`, mais claros no tema
  claro e um degrau acima no escuro, com borda de 1 px. O acento da marca
  (#075985) é sinal: item atual do menu, foco, ação primária e a série que o
  gráfico defende. Títulos em Manrope, texto em Inter, números tabulares.
  Assinatura: a faixa de indicadores vivos do Painel, com a linha de cada
  leitura real.
- **Sistema** (`web/src/styles/app.css`): tokens novos `--color-raised`,
  `--color-accent-soft`, `--shadow-overlay`, `--radius-lg`, pontos de
  quebra `2xl` e `3xl`, `--dur-long`; utilitários `page-enter`,
  `num-tick`, `bar-grow`, `spark-in`, `dialog-in` e `row-in`; `--container`
  sai.
- **Primitives** (`web/src/components/ui/`): `Panel` com ícone no
  cabeçalho e superfície `raised`; `Switch` com tamanho `sm` para linhas de
  grade; `Segmented` com ícones; `Meter` com tom; `Button` com ícone;
  `Dialog` com a animação de abertura.
- **Visualização** (`web/src/components/viz/`, novo): `Sparkline` (linha
  viva em SVG), `Bars` (barras verticais por item), `Distribution` (barra
  horizontal empilhada com legenda em texto) e `useSeries` (guarda as
  últimas leituras recebidas do tópico vivo).
- **Estados** (`web/src/components/state/`): `EmptyState` (ícone, título,
  motivo e ação), usado por `RegionState` e pelas telas.
- **Dados** (`web/src/components/data/DataGrid.tsx`): seleção por `Switch`
  com contador; tabela sem borda externa repetida dentro de painel.
- **Casca** (`web/src/components/shell/`): conteúdo fluido, `[data-page]`
  por rota, barra lateral com a marca e indicador do item atual, barra
  superior com tema em grupo de opções.
- **Páginas**: cada página monta uma grade `data-layout="fluid"` com as
  seções em `enter-rise`.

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
web/src/components/ui/{misc,switch,button,dialog,card}.tsx
web/src/components/viz/{Sparkline,Bars,Distribution}.tsx, useSeries.ts
web/src/components/state/{EmptyState,RegionState,StatusBadge,FilterBar}.tsx
web/src/components/data/{DataGrid,DetailPanel}.tsx
web/src/components/shell/*.tsx, web/src/components/update/UpdateBanner.tsx
web/src/components/operation/*.tsx
web/src/features/{dashboard,settings,modules}/*.tsx
web/src/modules/{inventory,users,doctor,logs,tailscale,machine,about,qemu,docker}/*.tsx
web/src/i18n/web-messages.ts
web/tests/redesign.test.tsx, web/tests/redesign-routes.json, web/tests/**, web/e2e/**
DESIGNSYSTEM.MD, INTERFACE.md, VIEWSPEC.md, viewspec/**, docs/images/web/**, docs/user/12-servico-web-api-e-mcp.md
```

### 9. Modelo de dados

#### Entidades

- Não aplicável: nenhuma entidade persistida muda nesta spec.

#### Estados e transições

- Seleção da grade: nenhuma → parcial (contador "n de m", toggle do
  cabeçalho desligado) → todas (toggle ligado); desligar o toggle limpa.
- Página: entrando (`page-enter`) → pronta; com movimento reduzido nasce
  pronta.
- Operação: plano → confirmação → execução → resultado (concluída, recusada,
  ocupada ou erro), igual às specs 0034 e 0036; só o desenho muda.
- Linha viva: sem leitura → uma leitura (valor, sem linha) → duas ou mais
  (linha), até 60 leituras guardadas na memória da página.

#### Migração e retenção

- Não aplicável. As leituras da linha viva ficam só na memória da página.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim, toda a web autenticada. ViewSpecs em
  [`viewspec/0003-web-shell/VIEWSPEC.md`](../../../viewspec/0003-web-shell/VIEWSPEC.md)
  a `viewspec/0016-web-update-notice/` e `viewspec/0018-web-inventory-item/`,
  com o guia [`VIEWSPEC.md`](../../../VIEWSPEC.md).

#### Stack e convenções de interface

- React 19, Tailwind 4 com tokens em `web/src/styles/app.css`, primitives
  shadcn/ui sobre `radix-ui`, composições gratuitas do ReUI, ícones
  `lucide-react`, tabela `@tanstack/react-table` e a biblioteca `motion`
  (`motion/react-mini`). Gráficos em SVG próprio, sem biblioteca. Não é
  Laravel; Octane não se aplica.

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

- A casca carrega sessão, sistema e módulos; cada página lê a sua rota da
  API e os tópicos vivos; a URL guarda filtros, abas, período e seleção de
  detalhe, como nas specs 0033 e 0034. A trilha mostra máquina e módulo. A
  troca de módulo recria `[data-page]` e move o foco para o conteúdo.

#### Menus e navegação principal

- **Menu**: AppSidebar, com a marca no alto (leva ao Painel) e os itens na
  ordem da TUI, cada um com ícone, rótulo e tecla: **Rótulo**: Painel,
  **Destino**: `/`; **Rótulo**: Inventário, **Destino**: `/inventory`;
  **Rótulo**: Usuários, **Destino**: `/user`; **Rótulo**: Doctor,
  **Destino**: `/doctor`; **Rótulo**: Logs, **Destino**: `/logs`;
  **Rótulo**: Tailscale, **Destino**: `/tailscale`; **Rótulo**: Máquina,
  **Destino**: `/machine`; **Rótulo**: Sobre, **Destino**: `/about`;
  **Rótulo**: QEMU (só `omarchy`), **Destino**: `/qemu`; **Rótulo**:
  Docker, **Destino**: `/docker`; **Rótulo**: Configurações, **Destino**:
  `/settings`. O item atual leva `aria-current` e o indicador; módulo de
  outra edição fica desligado, com a palavra.
- **Menu** da conta (DropdownMenu) na barra superior, com os itens
  **Rótulo**: Configurações, **Destino**: `/settings`; **Rótulo**: Sair,
  **Destino**: `/login`.
- **Menu** secundário do Docker: abas com os itens **Rótulo**: Contêineres,
  **Destino**: `/docker?tab=containers`; **Rótulo**: Serviços, **Destino**:
  `/docker?tab=services`; **Rótulo**: Redes, **Destino**:
  `/docker?tab=networks`; **Rótulo**: Volumes, **Destino**:
  `/docker?tab=volumes`; **Rótulo**: Imagens, **Destino**:
  `/docker?tab=images`.
- Barra superior: trilha, edição, estado da conexão, idioma (PT e EN) e tema
  (claro, escuro e sistema, em grupo de opções com ícone).
- Responsivo: abaixo de 60rem a AppSidebar vira o menu `#sv-menu` e o
  painel de detalhe vira folha lateral; as abas rolam na horizontal.

#### Formulários e ações

- Seleção de linhas por toggle e ações em lote na barra de seleção; filtros
  e busca na `FilterBar`; abas por `Segmented`; ações de linha com ícone e
  nome; toda operação abre o diálogo de operação (padrão: diálogo).
- Configurações: PIN em três campos, acessos por `SwitchRow` com
  confirmação, segredos com revelar, copiar e trocar, edição por seleção.
- Ações de página (ler de novo, criar usuário, refazer checagem, aplicar
  correções, testar rede) no `PageHeader`, com ícone e texto.

#### Composição e disposição

- Casca: barra lateral de 15rem (4rem recolhida), barra superior de 3.5rem
  fixa, conteúdo fluido com padding de 1rem, 1.5rem a partir de 60rem e 2rem
  a partir de 96rem.
- Painel: faixa de quatro indicadores; abaixo, histórico (dois terços) ao
  lado do próximo passo e do resumo; depois a grade de cartões de módulo com
  colunas automáticas de 17rem.
- Inventário: resumo com a barra de distribuição; trilho de categorias,
  grade na largura inteira e o detalhe ao lado.
- Usuários: lista de conferência em grade de colunas automáticas com o
  medidor; contas na largura inteira com o detalhe ao lado.
- Doctor: resumo com a barra de distribuição; problemas, avisos e em ordem
  em colunas a partir de 80rem.
- Logs: execuções à esquerda e eventos na largura restante.
- Tailscale: esta máquina, serviços e avisos em colunas; máquinas da
  tailnet na largura inteira com a barra de distribuição.
- Máquina: indicadores, núcleos em barras, memória, armazenamento, rede,
  temperaturas e processos em grade de colunas automáticas.
- Sobre: quatro cartões em grade de colunas automáticas.
- Docker e QEMU: resumo com a barra de distribuição e a tabela na largura
  inteira.
- Configurações: PIN, acessos, segredos e edição em grade de colunas
  automáticas de 24rem, cada cartão com medida de leitura própria.
- Telefone (390 px): uma coluna, menu no lugar da barra lateral, tabelas
  com a coluna do nome e a da ação.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Todas | AppShell | Casca fluida, `[data-page]` e teclas | `web/src/components/shell/AppShell.tsx` | AppShell | próprio | Existente, refeito |
| Todas | AppSidebar | Marca, módulos com ícone e indicador | `web/src/components/shell/AppSidebar.tsx` | AppSidebar | próprio, lucide | Existente, refeito |
| Todas | TopBar | Trilha, conexão, idioma, tema e conta | `web/src/components/shell/TopBar.tsx` | Segmented, DropdownMenu | shadcn/ui e próprio | Existente, refeito |
| Todas | PageHeader | Título, descrição, meta e ações | `web/src/components/shell/PageHeader.tsx` | PageHeader | próprio | Existente, estendido |
| Todas | Panel | Painel com ícone, título e ações | `web/src/components/ui/misc.tsx` | Card | shadcn/ui | Existente, estendido |
| Todas | EmptyState | Vazio com ícone, título, motivo e ação | `web/src/components/state/EmptyState.tsx` | Empty | ReUI `c-empty`, próprio | Novo |
| Todas | DataGrid | Tabela com seleção por Switch e contador | `web/src/components/data/DataGrid.tsx` | Table, Switch | shadcn/ui, TanStack Table | Existente, estendido |
| Painel, Máquina | Sparkline | Linha viva das leituras | `web/src/components/viz/Sparkline.tsx` | Sparkline | próprio, SVG | Novo |
| Máquina | Bars | Barras por núcleo | `web/src/components/viz/Bars.tsx` | Bars | próprio, CSS | Novo |
| Docker, Doctor, Tailscale, Inventário | Distribution | Barra empilhada com legenda | `web/src/components/viz/Distribution.tsx` | Distribution | próprio, CSS | Novo |
| Painel | LiveGauges | Indicadores com medidor e linha viva | `web/src/features/dashboard/LiveGauges.tsx` | Panel, Meter, Sparkline | próprio | Existente, refeito |
| Painel | HistoryChart | Série, área, grade e eixo | `web/src/features/dashboard/HistoryChart.tsx` | HistoryChart | próprio, SVG | Existente, estendido |
| Operação | OperationDialog | Trilho de fases e progresso vivo | `web/src/components/operation/OperationDialog.tsx` | Dialog, Meter | shadcn/ui e próprio | Existente, refeito |

#### Estados e acessibilidade

- Cada região tem carregando (esqueleto), vazio (`EmptyState`), erro
  (`ErrorNote` com tentar de novo), sucesso e sem permissão; conexão
  perdida marca os valores como antigos.
- Gráficos: `role="img"` com nome que diz o valor; a barra de distribuição
  tem legenda em texto com a contagem; cor nunca é o único sinal.
- Toggle: `role="switch"` com nome por linha; o contador da seleção é texto
  lido por leitor de tela.
- Teclado: teclas dos módulos, `?`, `Esc`, setas, espaço e Enter na grade,
  `/` na busca; link de pular para o conteúdo; foco visível imediato.
- Movimento reduzido: tudo no estado final, sem transição de página.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **listar**: `DataGrid` na largura inteira com a coluna `ID`, seleção por toggle e contador — Tarefa: T029
- **consultar**: a linha inteira abre o detalhe ao lado ou a tela do item, por mouse e teclado — Tarefa: T032

Criar, editar e apagar não mudam nesta spec: as operações de instalar,
atualizar e remover continuam no diálogo de operação das specs 0034 e 0042,
que só é redesenhado (T038).

#### Revisão visual durante o desenvolvimento

- Capturas de 1366 × 768, 1920 × 1080, 2560 × 1440 e 390 × 844, claro e
  escuro nas telas principais, pelo serviço real de ensaio (porta 7643) e
  pelo servidor de prévia (`web/dev/preview.ts`) para o QEMU e os estados
  vazios, antes e depois de cada bloco de telas, conferindo bordas,
  espaçamentos, margens, padding e tipografia; sloplint `--scope app --render`
  e o finish review da Hallmark em contexto novo.

#### APIs expostas

- Nenhuma nova. A web consome as rotas `/api/v1` das specs 0030 a 0032 sem
  mudança.

#### APIs externas utilizadas

- Nenhuma em tempo de execução.

#### Documentação das APIs consultadas

- `web/src/lib/api.ts` e `web/src/lib/types.ts` (contratos já usados) e a
  skill Hallmark.

#### Eventos e outros contratos

- Tópicos vivos `stats`, `overview`, `operations` e os dos módulos, sem
  mudança; a linha viva guarda na página as leituras recebidas.

### 11. Estratégia TDD

- **Unidade**: regras de `app.css` (tokens, keyframes só com `transform` e
  `opacity`, bloco de movimento reduzido), varredura do código-fonte
  (checkbox, container centralizado, `<style>`, rotas) e contraste dos
  tokens.
- **Integração/contrato**: telas React contra o serviço falso de
  `web/tests/harness.tsx`.
- **BDD/aceite**: os cenários AC-001 a AC-028 orientam os casos; o Gherkin
  não é executado.
- **Runner TDD**: `bun test`, o runner do projeto.
- **E2E**: jornadas Playwright `modules`, `first-run`, `dashboard` e
  `settings` (`bun run web/e2e/run.ts`), serviço numa porta acima de 7600.
- **Verificação manual**: cada captura final olhada, e o finish review da
  Hallmark, porque o julgamento visual não é automático.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-001` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque `AppShell` ainda tem `mx-auto max-w-(--container)` e `app.css` declara `--container` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-001, FR-001, AC-002 | AC-002 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-002` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque `SettingsPage` usa `max-w-3xl`, `DoctorPage` usa `max-w-4xl` e nenhuma página tem `data-layout` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-001, FR-001, FR-007, AC-003 | AC-003 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-003` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque `app.css` não declara `--breakpoint-2xl` nem `--breakpoint-3xl` e as páginas não têm `data-layout` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-003, FR-002, AC-004 | AC-004 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-004` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque `DataGrid.tsx` tem dois `input type="checkbox"` e `app.css` cita `[type="checkbox"]` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-003, FR-002, AC-005 | AC-005 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-005` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque a grade responde `checkbox` e não há `switch` com o nome "Marcar jq" (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-003, FR-002, AC-006 | AC-006 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-006` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque o cabeçalho é um checkbox com estado parcial e não há contador `[data-selection-count]` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, FR-003, AC-007 | AC-007 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-007` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque nenhuma seção fora das telas de entrada tem `enter-rise` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, FR-003, AC-008 | AC-008 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-008` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque não existe `[data-page]` nem a animação `page-enter` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-004, FR-003, NFR-001, NFR-004, AC-009 | AC-009 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-009` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque `app.css` não declara `sv-page`, `sv-tick`, `sv-grow` nem os utilitários novos (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, FR-004, NFR-003, AC-010 | AC-010 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-010` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque não existe `[data-spark]` nem `[data-stat]` no Painel (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, FR-004, FR-006, AC-011 | AC-011 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-011` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque o gráfico não tem `[data-area]` nem `[data-grid-line]` e o vazio é uma frase solta (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, FR-004, AC-012 | AC-012 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-012` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque não existe `[data-chart="cores"]` na Máquina (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, FR-004, NFR-003, AC-013 | AC-013 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-013` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque não existe `[data-chart="distribution"]` em nenhuma tela (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, FR-005, AC-014 | AC-014 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-014` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque os cabeçalhos de painel não têm `[data-panel-icon]` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, FR-005, NFR-001, AC-015 | AC-015 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-015` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque os botões "Ler de novo", "Refazer checagem" e "Criar usuário" não têm ícone (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-004, FR-006, AC-016 | AC-016 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-016` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque os vazios são `EmptyNote` de uma frase, sem `[data-empty]` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-004, FR-006, AC-017 | AC-017 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-017` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque as duas telas mostram texto simples, sem `[data-empty]` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-001, FR-007, AC-018 | AC-018 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-018` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque `app.css` não declara `--color-raised`, `--color-accent-soft` nem `--shadow-overlay` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-001, FR-005, FR-007, NFR-001, AC-019 | AC-019 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-019` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque o tema é um `select` nativo e a barra lateral não tem `[data-brand-mark]` nem `[data-active-mark]` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, FR-003, FR-007, AC-020 | AC-020 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-020` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque o diálogo não tem `[data-op-rail]` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-004, NFR-001, AC-021 | AC-021 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-021` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque os tokens `--color-raised` e `--color-accent-soft` não existem para medir (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-004, NFR-001, AC-022 | AC-022 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-022` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque a regra de toque não cobre `[role="switch"]` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-001, NFR-002, AC-023 | AC-023 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-023` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque falha junto com os demais: o arquivo de teste nasce sem as peças novas (`web/src/components/viz/`) para ler (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-001, NFR-002, NFR-003, AC-024 | AC-024 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-024` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque o registro das rotas `web/tests/redesign-routes.json` ainda não existe (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-002, NFR-002, NFR-003, AC-025 | AC-025 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-025` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque o registro dos tipos e das rotas em `web/tests/redesign-routes.json` ainda não existe (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-001, FR-007, NFR-004, AC-026 | AC-026 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-026` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque o carimbo da spec 0044 ainda não divide o topo do arquivo com o da 0041 (a checagem das duas juntas falha) (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-001, NFR-004, AC-027 | AC-027 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-027` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque a primeira linha de `app.css` é o carimbo da spec 0041 (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |
| US-004, NFR-001, AC-028 | AC-028 na seção 6 | caso em `web/tests/redesign.test.tsx` com marcador `SPECSFY: SPEC-0044 AC-028` | 2026-12-07, `bun test web/tests/redesign.test.tsx`: falhou porque o espaço na linha alterna um checkbox, não um `switch` (RED total: 28 fail, 0 pass) | 2026-12-07, `bun test web/tests/redesign.test.tsx`: passou (28 pass, 0 fail, 580 expect); `bun test web` 192 pass, 0 fail | `bun run validate` 1293 pass, 9 skip, 0 fail; e2e da web 99 pass, 0 fail |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-018, AC-019, AC-023, AC-024, AC-026, AC-027 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| US-002 | AC-007, AC-008, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-020, AC-025 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| US-003 | AC-004, AC-005, AC-006 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| US-004 | AC-009, AC-016, AC-017, AC-021, AC-022, AC-028 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| FR-001 | AC-001, AC-002, AC-003 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| FR-002 | AC-004, AC-005, AC-006 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| FR-003 | AC-007, AC-008, AC-009, AC-020 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| FR-004 | AC-010, AC-011, AC-012, AC-013 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| FR-005 | AC-014, AC-015, AC-019 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| FR-006 | AC-011, AC-016, AC-017 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| FR-007 | AC-003, AC-018, AC-019, AC-020, AC-026 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| NFR-001 | AC-009, AC-015, AC-019, AC-021, AC-022, AC-028 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| NFR-002 | AC-023, AC-024, AC-025 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| NFR-003 | AC-010, AC-013, AC-024, AC-025 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |
| NFR-004 | AC-009, AC-026, AC-027 | Integração | `bun test web/tests/redesign.test.tsx` | Passou, 2026-12-07: `bun test web/tests/redesign.test.tsx` 28 pass, 0 fail |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-07: `gate spec` sem erros nem avisos; `gate findings` sem pendência.
- **Comando**: `$SPECSFY gate spec 44 --project . --allow-draft` e `$SPECSFY gate findings 44 --project .`
- **Contagens**: US 4, FR 7, NFR 4, AC 28, DEC 9.
- **Achados**: o gate pediu o mapa de menus com rótulo e destino e que a tarefa de consultar nomeasse o acesso ao detalhe; os dois foram escritos. Nenhum aberto.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-07: 41 tarefas, 28 TDD com RED válido (28 fail pela ausência do comportamento, 0 pass), 246 itens de checklist; `gate tasks`, `gate evidence` e `gate trace` (43 de 43 IDs) sem erros.
- **Comando**: `$SPECSFY gate tasks 44 --project .`, `$SPECSFY gate evidence 44 --project .` e `$SPECSFY gate trace 44 --project .`
- **Achados**: nenhum aberto. Cada tarefa de código depende de pelo menos três casos TDD. O registro `web/tests/redesign-routes.json` (rotas e arquivos do cliente da versão 2.0.0-dev.65) foi gravado logo depois do RED, antes de qualquer mudança no código.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-07, aprovado pelo orquestrador depois de olhar as capturas, revisar o diff e rodar `bun run validate` e `bun run docs:coverage`. Antes: Pending
- **Comando**: `$SPECSFY gate spec|tasks|trace|acceptance|findings 44 --project .` e `gate evidence 44 --delivery`
- **Achados**: Pending.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-003, US-001, FR-001, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-001, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-001","FR-007"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-003] Derivar do AC-004 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-004, US-003, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-003, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-003","FR-002"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-003] Derivar do AC-005 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-005, US-003, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-003, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-003","FR-002"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-003] Derivar do AC-006 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-006, US-003, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-003, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-003","FR-002"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-002] Derivar do AC-007 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-007, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-002, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-002","FR-003"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-002] Derivar do AC-008 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-008, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-002, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-002","FR-003"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-004] Derivar do AC-009 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-009, US-004, FR-003, NFR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-004, FR-003, NFR-001, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-004","FR-003","NFR-001","NFR-004"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-002] Derivar do AC-010 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-010, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-002, FR-004, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-002","FR-004","NFR-003"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-002] Derivar do AC-011 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-011, US-002, FR-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-002, FR-004, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-002","FR-004","FR-006"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-002] Derivar do AC-012 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-012, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-002, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-002","FR-004"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-002] Derivar do AC-013 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-013, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-002, FR-004, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-002","FR-004","NFR-003"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-002] Derivar do AC-014 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-014, US-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-002, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-002","FR-005"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-002] Derivar do AC-015 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-015, US-002, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-002, FR-005, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-002","FR-005","NFR-001"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-004] Derivar do AC-016 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-016, US-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-004, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-004","FR-006"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-004] Derivar do AC-017 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-017, US-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-004, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-004","FR-006"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-001] Derivar do AC-018 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-018, US-001, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-001, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-001","FR-007"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-001] Derivar do AC-019 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-019, US-001, FR-005, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-001, FR-005, FR-007, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-001","FR-005","FR-007","NFR-001"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-002] Derivar do AC-020 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-020, US-002, FR-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-002, FR-003, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-020 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-002","FR-003","FR-007"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T021 [P] [TEST] [TDD] [US-004] Derivar do AC-021 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-021, US-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-021 na seção 6 e confirmar IDs (AC-021, US-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-021`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-021 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-021","US-004","NFR-001"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T022 [P] [TEST] [TDD] [US-004] Derivar do AC-022 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-022, US-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-022 na seção 6 e confirmar IDs (AC-022, US-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-022`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-022 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-022","US-004","NFR-001"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T023 [P] [TEST] [TDD] [US-001] Derivar do AC-023 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-023, US-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-023 na seção 6 e confirmar IDs (AC-023, US-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-023`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-023 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-023","US-001","NFR-002"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T024 [P] [TEST] [TDD] [US-001] Derivar do AC-024 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-024, US-001, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-024 na seção 6 e confirmar IDs (AC-024, US-001, NFR-002, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-024`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-024 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-024","US-001","NFR-002","NFR-003"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T025 [P] [TEST] [TDD] [US-002] Derivar do AC-025 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-025, US-002, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-025 na seção 6 e confirmar IDs (AC-025, US-002, NFR-002, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-025`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-025 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-025","US-002","NFR-002","NFR-003"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T026 [P] [TEST] [TDD] [US-001] Derivar do AC-026 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-026, US-001, FR-007, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-026 na seção 6 e confirmar IDs (AC-026, US-001, FR-007, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-026`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-026 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-026","US-001","FR-007","NFR-004"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T027 [P] [TEST] [TDD] [US-001] Derivar do AC-027 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-027, US-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-027 na seção 6 e confirmar IDs (AC-027, US-001, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-027`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-027 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-027","US-001","NFR-004"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

- [x] T028 [P] [TEST] [TDD] [US-004] Derivar do AC-028 um caso `bun test` falhando em web/tests/redesign.test.tsx — Refs: AC-028, US-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-028 na seção 6 e confirmar IDs (AC-028, US-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/redesign.test.tsx` o caso com o marcador `SPECSFY: SPEC-0044 AC-028`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Resultado em 2026-12-07: `bun test web/tests/redesign.test.tsx` com 28 fail, 0 pass, cada caso pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-028 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-028","US-004","NFR-001"],"files":["web/tests/redesign.test.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx","exit":1}]} -->

#### Fase 2 — Sistema e casca

- [x] T029 [CODE] [US-003] Refazer o sistema e listar no DataGrid com a coluna ID e seleção por Switch: tokens em web/src/styles/app.css, primitives e composições em web/src/components/ui/, web/src/components/viz/, web/src/components/state/ e web/src/components/data/DataGrid.tsx — Refs: AC-003, AC-004, AC-005, AC-006, AC-009, AC-014, AC-016, AC-018, AC-021, AC-022, AC-023, AC-024, AC-025, AC-028, US-001, FR-001, FR-007, US-003, FR-002, US-004, FR-003, NFR-001, NFR-004, US-002, FR-005, FR-006, NFR-002, NFR-003 — Depends: T003, T004, T005, T006, T009, T014, T016, T018, T021, T022, T023, T024, T025, T028
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T003, T004, T005, T006, T009, T014, T016, T018, T021, T022, T023, T024, T025, T028, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos DESIGNSYSTEM.MD, INTERFACE.md, app.css, os primitives de `components/ui`, `DataGrid`, `RegionState` e a referência do painel do Specsfy (capturas, `index.css`, `app-shell.tsx`).
  - [x] **EXECUTE**: Refazer o sistema e listar no DataGrid com a coluna ID e seleção por Switch: tokens em web/src/styles/app.css, primitives e composições em web/src/components/ui/, web/src/components/viz/, web/src/components/state/ e web/src/components/data/DataGrid.tsx. Tokens novos (`raised` branco, `well`, `accent-soft`, `ok-soft`, `warn-soft`, `error-soft`, `side-*`, `shadow-overlay`, `radius-lg`, `2xl`, `3xl`, `dur-long`), utilitários de movimento (`page-enter`, `num-tick`, `bar-grow`, `spark-in`, `dialog-in`, `row-in`, `ring-arc`, `live-dot`, `hit-44`, `measure`), `Switch` tamanho `sm`, `Panel` em `raised`, `PanelHeader` com ícone, pílula de estado, `Meter` com tom, `Segmented` com ícone, menu e diálogo com sombra de sobreposição, peças `Sparkline`, `Ring`, `Bars`, `Distribution`, `MeterRow`, `useSeries`, `EmptyState` e `DataGrid` com seleção por `Switch` e contador `n de m`.
  - [x] **VERIFY**: `bun test web/tests/redesign.test.tsx` com saída 0. `bun test web/tests/redesign.test.tsx`: AC-004, 005, 006, 009, 018, 021, 022, 023, 024, 025 passam; suíte de auth e casca sem regressão. Na primeira rodada o comando saiu com 1, porque os casos das tarefas seguintes ainda estavam em RED; repetido no fechamento (T041), saiu com 0: 53 pass, 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de os primitives numa página de módulo nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Captura do Painel a 1920 px no servidor de prévia: cartões brancos de borda fina e raio 12 px sobre o fundo azulado, pílulas de estado com preenchimento suave, anel e linha na faixa de indicadores; nenhuma sombra em cartão.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Saída dos testes acima e `/tmp/claude-1001/s/431453861371/scratchpad/w1/painel-1920-light.png`.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. O auxiliar do AC-009 lia só o primeiro bloco de movimento reduzido; passou a ler todos.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-003","AC-004","AC-005","AC-006","AC-009","AC-014","AC-016","AC-018","AC-021","AC-022","AC-023","AC-024","AC-025","AC-028","US-001","FR-001","FR-007","US-003","FR-002","US-004","FR-003","NFR-001","NFR-004","US-002","FR-005","FR-006","NFR-002","NFR-003"],"files":["web/src/styles/app.css","web/src/components/ui/switch.tsx","web/src/components/ui/misc.tsx","web/src/components/ui/button.tsx","web/src/components/ui/dialog.tsx","web/src/components/data/DataGrid.tsx","web/src/components/data/DetailPanel.tsx","web/src/components/state/EmptyState.tsx","web/src/components/state/RegionState.tsx","web/src/components/viz/Sparkline.tsx","web/src/components/viz/Ring.tsx","web/src/components/viz/Bars.tsx","web/src/components/viz/Distribution.tsx","web/src/components/viz/MeterRow.tsx","web/src/components/viz/useSeries.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/redesign.test.tsx web/tests/auth-alive.test.tsx web/tests/shell.test.tsx","exit":0}]} -->

- [x] T030 [CODE] [US-001] Redesenhar a casca fluida em web/src/components/shell/ (AppShell, AppSidebar, TopBar, PageHeader, ConnectionBadge, ShortcutsDialog) e o aviso em web/src/components/update/UpdateBanner.tsx — Refs: AC-001, AC-008, AC-019, US-001, FR-001, US-002, FR-003, FR-005, FR-007, NFR-001 — Depends: T001, T008, T019, T029
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T008, T019, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos `AppShell`, `AppSidebar`, `TopBar`, `PageHeader`, `ConnectionBadge`, `UpdateBanner`, `ShortcutsDialog`, `app/modules.ts` e a casca do painel do Specsfy (DEC-010).
  - [x] **EXECUTE**: Redesenhar a casca fluida em web/src/components/shell/ (AppShell, AppSidebar, TopBar, PageHeader, ConnectionBadge, ShortcutsDialog) e o aviso em web/src/components/update/UpdateBanner.tsx. Casca refeita: barra lateral escura de altura inteira com a marca, grupos com rótulo na ordem da TUI (DEC-013), contadores de pendência vindos do `/overview` (DEC-012), marca do item atual e rodapé com versão e estado da atualização; barra superior branca à direita com trilha, edição, indicador ao vivo com ponto, idioma e tema em três rádios com ícone (DEC-007); conteúdo fluido em `[data-page]` com chave por módulo; `PageHeader` com fio e entrada `--enter: 0`; aviso de atualização fluido com preenchimento suave; menu de telas pequenas no mesmo componente.
  - [x] **VERIFY**: `bun test web/tests/redesign.test.tsx` com saída 0. AC-001, AC-008, AC-019 e AC-028 passam; `web/tests/shell.test.tsx` 100% depois de trocar o select de tema por rádio.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de a casca, o menu do telefone e o aviso de atualização nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Captura a 1920 px: barra lateral escura com grupos e contadores (Usuários 3 em aviso, Doctor 5 em erro), rodapé com a versão, barra superior com ponto ao vivo; conteúdo vai até a borda com o padding da página.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. `bun test web/tests/shell.test.tsx web/tests/redesign.test.tsx -t 'AC-0(01|08|19|28)'` e a captura do Painel.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. O estado conectado passou a se chamar `Ao vivo`, como no painel de referência; os testes que esperavam `Conectado` foram atualizados.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-001","AC-008","AC-019","US-001","FR-001","US-002","FR-003","FR-005","FR-007","NFR-001"],"files":["web/src/components/shell/AppShell.tsx","web/src/components/shell/AppSidebar.tsx","web/src/components/shell/TopBar.tsx","web/src/components/shell/PageHeader.tsx","web/src/components/shell/ConnectionBadge.tsx","web/src/components/shell/ShortcutsDialog.tsx","web/src/components/update/UpdateBanner.tsx","web/src/app/modules.ts","web/tests/shell.test.tsx","web/tests/update-notice.test.tsx","web/e2e/dashboard.e2e.ts"],"commands":[{"run":"bun test web/tests/shell.test.tsx","exit":0}]} -->

#### Fase 3 — Módulos

- [x] T031 [CODE] [US-002] Redesenhar o Painel em web/src/features/dashboard/ com indicadores, linha viva, histórico com área e cartões de módulo — Refs: AC-007, AC-010, AC-011, US-002, FR-003, FR-004, NFR-003, FR-006 — Depends: T007, T010, T011, T029, T030
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T007, T010, T011, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos `DashboardPage`, `LiveGauges`, `HistoryChart`, `ModuleCards`, `NextStepBanner`, os testes do Painel e a faixa de indicadores do painel do Specsfy (DEC-010, DEC-011).
  - [x] **EXECUTE**: Redesenhar o Painel em web/src/features/dashboard/ com indicadores, linha viva, histórico com área e cartões de módulo. Painel em grade fluida de 12 colunas: faixa Agora com anel de progresso, ícone, número grande e linha das leituras da página (a do disco raiz soma as últimas 6 h de `/history`); histórico com área, eixos, última leitura, mínimo e máximo; coluna com próximo passo e Estado dos módulos (distribuição dos cartões e lista do que pede atenção); cartões de módulo com ícone, tecla, pílula e fatos. Cartão sem fatos no `/overview` diz o motivo e leva ao módulo (ajuste pedido na revisão das capturas parciais).
  - [x] **VERIFY**: `bun test web/tests/redesign.test.tsx` com saída 0. AC-007, AC-010 e AC-011 passam; `web/tests/dashboard.test.tsx` segue verde.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o Painel nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Prévia em 7644, capturas em 1366, 1920 e 2560 px, claro e escuro: faixa em quatro colunas sem quebra, anéis e linhas alinhados na base, histórico ocupa a largura e o cartão sem resumo tem fio tracejado, motivo e seta. Fontes Manrope nos títulos e números, Inter no texto; bordas de 1 px `rule`, raio 12 px, padding 16 px.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. `bun test web/tests/redesign.test.tsx web/tests/dashboard.test.tsx`; capturas `painel-*` em `shots-0044/depois/`.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. A série do disco só existe quando o serviço guardou histórico; sem ele a linha começa nas leituras da página.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-007","AC-010","AC-011","US-002","FR-003","FR-004","NFR-003","FR-006"],"files":["web/src/features/dashboard/DashboardPage.tsx","web/src/features/dashboard/LiveGauges.tsx","web/src/modules/machine/ForecastChart.tsx","web/src/features/dashboard/ModuleBento.tsx","web/src/features/dashboard/NextStepBanner.tsx","web/src/components/viz/Ring.tsx","web/src/components/viz/Sparkline.tsx","web/src/components/viz/useSeries.ts","web/src/components/viz/Distribution.tsx"],"commands":[{"run":"bun test web/tests/redesign.test.tsx web/tests/dashboard.test.tsx","exit":0}]} -->

- [x] T032 [CODE] [US-002] Consultar um item com acesso ao detalhe pela linha inteira e pela tela do item, no redesenho do Inventário em web/src/modules/inventory/ e dos Usuários em web/src/modules/users/ — Refs: AC-015, US-002, FR-005, NFR-001 — Depends: T015, T029, T030
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T015, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos `InventoryPage`, `CategoryList`, `SelectionBar`, `StatusLegend`, `RowActions`, `ItemPage`, `ItemPlan`, `ItemDetail`, `UsersPage`, `UserChecklist`, `AccountsGrid`, `AccountDetail`, `CreateUserForm` e `GrantSudoDialog`.
  - [x] **EXECUTE**: Consultar um item com acesso ao detalhe pela linha inteira e pela tela do item, no redesenho do Inventário em web/src/modules/inventory/ e dos Usuários em web/src/modules/users/. Inventário fluido: painel Estado dos itens com a distribuição do escopo, legenda dos status ao lado, categorias em cartão fixo na rolagem com a parte instalada de cada uma, grade larga com Switch por linha e no cabeçalho, ações com ícone e barra de lote flutuante. Tela do item em três painéis com ícone e o plano numerado; item desconhecido no estado vazio com o caminho de volta. Usuários em duas regiões: conferência do usuário com barra de quantos pontos estão certos e a grade de contas com filtro; vazios com motivo e ação; botões com ícone.
  - [x] **VERIFY**: `bun test web/tests/redesign.test.tsx` com saída 0. AC-004, AC-005, AC-006, AC-013 (inventário), AC-015, AC-016 e AC-017 passam; `inventory.test.tsx`, `inventory-item.test.tsx` e `users.test.tsx` verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o Inventário, o item e os Usuários nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Capturas em 1366, 1920 e 2560 px: a coluna de categorias virou cartão do tamanho do conteúdo e fica presa ao topo na rolagem (ajuste pedido para 1920 e 2560); a grade ocupa o resto; Switch de 28 px com alvo de 44 px; pílulas de estado com fundo suave; sem rolagem lateral em 390 px.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. `bun test web/tests/modules/inventory.test.tsx web/tests/modules/inventory-item.test.tsx web/tests/modules/users.test.tsx web/tests/redesign.test.tsx`; capturas `inventario-*`, `inventario-item-*` e `usuarios-*`.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. O contador de pendências do menu vem do `/overview` e o da tela vem de `/users`; na prévia simulada os dois números diferem, no serviço real são a mesma leitura.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-015","US-002","FR-005","NFR-001"],"files":["web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/CategoryList.tsx","web/src/modules/inventory/SelectionBar.tsx","web/src/modules/inventory/StatusLegend.tsx","web/src/modules/inventory/RowActions.tsx","web/src/modules/inventory/InventoryIntro.tsx","web/src/modules/inventory/ItemPage.tsx","web/src/modules/inventory/ItemPlan.tsx","web/src/modules/inventory/ToolPage.tsx","web/src/modules/users/UsersPage.tsx","web/src/modules/users/UserChecklist.tsx","web/src/modules/users/AccountDetail.tsx","web/src/modules/users/CreateUserForm.tsx","web/src/modules/users/GrantSudoDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory.test.tsx web/tests/modules/inventory-item.test.tsx web/tests/modules/users.test.tsx","exit":0}]} -->

- [x] T033 [CODE] [US-002] Redesenhar Doctor, Logs e Tailscale em web/src/modules/doctor/, web/src/modules/logs/ e web/src/modules/tailscale/, com as barras de distribuição — Refs: AC-013, US-002, FR-004, NFR-003 — Depends: T013, T029, T030
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T013, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos `DoctorPage`, `LogsPage`, `TailscalePage`, `NetcheckPanel` e os testes dos três módulos.
  - [x] **EXECUTE**: Redesenhar Doctor, Logs e Tailscale em web/src/modules/doctor/, web/src/modules/logs/ e web/src/modules/tailscale/, com as barras de distribuição. Doctor: painel Resultado da checagem com a distribuição dos achados e três painéis lado a lado (problemas, avisos, em ordem), botões com ícone. Logs: faixa das últimas execuções em cartão, lista de execuções em painel e resumo da execução com a distribuição dos eventos; vazios com motivo e ação. Tailscale: Esta máquina, Serviços e Avisos em painéis com ícone, distribuição das máquinas por tipo de conexão acima da grade, teste de rede com as latências em barras.
  - [x] **VERIFY**: `bun test web/tests/redesign.test.tsx` com saída 0. AC-002, AC-013, AC-015 e AC-016 passam; `doctor.test.tsx` (a ordem dos títulos ganhou o resumo), `logs.test.tsx` e `tailscale.test.tsx` verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de Doctor, Logs e Tailscale nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Capturas em 1366, 1920 e 2560 px: Doctor em duas colunas a partir de 1280 px e três em 1920 px, sem largura máxima; Logs com a lista fixa de 18 a 22 rem e a grade no resto; Tailscale com o painel da máquina e a coluna de serviços lado a lado. Textos sem ponto do meio; avisos com ícone e texto no tamanho do corpo.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. `bun test web/tests/modules/doctor.test.tsx web/tests/modules/logs.test.tsx web/tests/modules/tailscale.test.tsx`; capturas `doctor-*`, `logs-*` e `tailscale-*`.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. Nada pendente.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-013","US-002","FR-004","NFR-003"],"files":["web/src/modules/doctor/DoctorPage.tsx","web/src/modules/logs/LogsPage.tsx","web/src/modules/tailscale/TailscalePage.tsx","web/src/modules/tailscale/NetcheckPanel.tsx","web/tests/modules/doctor.test.tsx"],"commands":[{"run":"bun test web/tests/modules/doctor.test.tsx web/tests/modules/logs.test.tsx web/tests/modules/tailscale.test.tsx","exit":0}]} -->

- [x] T034 [TEST] Atualizar os testes de componente de web/tests/ e as jornadas web/e2e/modules.e2e.ts e web/e2e/first-run.e2e.ts para o Switch, o tema em grupo de opções e os vazios novos — Refs: AC-005, AC-006, AC-019, AC-028, US-003, US-004, FR-002, FR-007, NFR-001 — Depends: T029, T030
  - [x] **PREP**: Confirmar as tarefas T029, T030 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos os testes de `web/tests/` que tocavam checkbox, tema e vazios e as jornadas `web/e2e/*.e2e.ts`.
  - [x] **EXECUTE**: Atualizar os testes de componente de web/tests/ e as jornadas web/e2e/modules.e2e.ts e web/e2e/first-run.e2e.ts para o Switch, o tema em grupo de opções e os vazios novos. Testes de componente passaram a procurar `switch` com `aria-checked`, o tema como grupo de rádios e os vazios com motivo e ação; `web/e2e/modules.e2e.ts` marca a linha pelo `switch`. A regra de imagem da jornada `a11y` pediu texto no símbolo da marca: o `<img>` da barra lateral e o da faixa superior ganharam `alt` com o nome do produto.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. `bun test web`: 192 passam, 0 falham. `bun run web/e2e/run.ts` com casa e porta próprias: 99 passam, 0 pendentes, 0 falham (first-run, dashboard, settings, modules, a11y, a11y-modules, visual, visual-modules).
  - [x] **VISUAL**: Não aplicável: a tarefa só ajusta testes ao contrato novo e não muda superfície visual. As jornadas `visual` e `visual-modules` capturaram todas as telas em desktop e celular, claro e escuro, sem rolagem lateral.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Saída de `bun test web` e de `web/e2e/run.ts` (99 pass). O manifesto vazio de `shared/service/web/assets.gen.ts` foi reposto pelo runner.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. A primeira rodada do e2e falhou em 20 checagens pela mesma causa (imagem da marca sem texto); corrigido na fonte, sem afrouxar a regra.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-005","AC-006","AC-019","AC-028","US-003","US-004","FR-002","FR-007","NFR-001"],"files":["web/tests/redesign.test.tsx","web/tests/modules/doctor.test.tsx","web/tests/modules/inventory.test.tsx","web/tests/modules/machine.test.tsx","web/tests/modules/operation.test.tsx","web/tests/shell.test.tsx","web/tests/update-notice.test.tsx","web/e2e/modules.e2e.ts","web/e2e/dashboard.e2e.ts","web/src/components/shell/AppSidebar.tsx","web/src/components/shell/TopBar.tsx"],"commands":[{"run":"bun test web","exit":0},{"run":"SV_E2E_HOME=<pasta vazia> SV_E2E_PORT=7645 bun run web/e2e/run.ts","exit":0}]} -->

- [x] T035 [CODE] [US-002] Redesenhar Máquina, Sobre, QEMU e Docker em web/src/modules/machine/, web/src/modules/about/, web/src/modules/qemu/ e web/src/modules/docker/ — Refs: AC-012, US-002, FR-004 — Depends: T012, T029, T030
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T012, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos `MachinePage`, `AboutPage`, `QemuPage`, `VmForm`, `DockerPage`, `collections.tsx` e os testes dos quatro módulos.
  - [x] **EXECUTE**: Redesenhar Máquina, Sobre, QEMU e Docker em web/src/modules/machine/, web/src/modules/about/, web/src/modules/qemu/ e web/src/modules/docker/. Máquina: grade de 12 colunas com Sistema, Agora (anéis de CPU, memória e swap, carga e temperatura com disco de ícone, linhas das leituras da página) e Núcleos em barras verticais (`data-chart=cores`, um medidor por núcleo); armazenamento com medidor de uso por montagem; títulos das grades com ícone. Sobre: três colunas em 1920 px, pílula do estado da versão. QEMU: Host e Máquinas e reserva lado a lado, com a distribuição por estado e o que as VMs reservam sobre o host; menus e botões com ícone. Docker: coleções em barra com ícone, resumo da lista aberta (distribuição e somas das linhas), medidor de CPU por contêiner, vazios com motivo e ação.
  - [x] **VERIFY**: `bun test web/tests/redesign.test.tsx` com saída 0. AC-003, AC-007, AC-012, AC-013 e AC-014 passam; `machine.test.tsx` (versão procurada na região Binário), `about.test.tsx`, `qemu.test.tsx` e `docker.test.tsx` verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de Máquina, Sobre, QEMU e Docker nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Capturas em 1366, 1920 e 2560 px, claro e escuro na Máquina: leituras alinhadas pelo topo com a linha na base, barras dos núcleos com o número acima e o núcleo abaixo, medidor de armazenamento vermelho acima de 90%. Docker ligado na prévia para as capturas com dados.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. `bun test web/tests/modules/machine.test.tsx web/tests/modules/about.test.tsx web/tests/modules/qemu.test.tsx web/tests/modules/docker.test.tsx`; capturas `maquina-*`, `sobre-*`, `qemu-*` e `docker-*`.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. As somas do Docker e a reserva do QEMU são contas das linhas já lidas; nenhuma rota nova.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-012","US-002","FR-004"],"files":["web/src/modules/machine/MachinePage.tsx","web/src/modules/about/AboutPage.tsx","web/src/modules/qemu/QemuPage.tsx","web/src/modules/qemu/VmForm.tsx","web/src/modules/docker/DockerPage.tsx","web/src/modules/docker/collections.tsx","web/src/components/viz/Bars.tsx","web/src/components/viz/MeterRow.tsx","web/tests/modules/machine.test.tsx"],"commands":[{"run":"bun test web/tests/modules/machine.test.tsx web/tests/modules/about.test.tsx web/tests/modules/qemu.test.tsx web/tests/modules/docker.test.tsx","exit":0}]} -->

- [x] T037 [CODE] [US-004] Redesenhar as Configurações em web/src/features/settings/, o módulo desconhecido em web/src/features/modules/ e os estados de região — Refs: AC-002, AC-017, US-001, FR-001, US-004, FR-006 — Depends: T002, T017, T029, T030
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T002, T017, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos `SettingsPage`, `AccessToggles`, `SecretCard`, `EditionCard`, `PinForm`, `SecretRevealDialog`, `MissingModule`, `ModulePage`, `RegionState` e `EmptyState`.
  - [x] **EXECUTE**: Redesenhar as Configurações em web/src/features/settings/, o módulo desconhecido em web/src/features/modules/ e os estados de região. Configurações em grade fluida: duas colunas em 1280 px e três em 1920 px (PIN, Acessos, Edição) e Segredos na linha inteira com a chave e a URL lado a lado; cada seção com ícone, pílula do estado de cada segredo e botões com ícone. O campo Edição padrão segue como seleção. Módulo desconhecido, módulo ausente, módulo sem permissão e Docker desligado usam o estado vazio com ícone, motivo e o caminho de volta; a ação fica ao lado do texto.
  - [x] **VERIFY**: `bun test web/tests/redesign.test.tsx` com saída 0. AC-002, AC-003, AC-007, AC-016 e AC-017 passam; `settings.test.tsx`, `secrets.test.tsx` e `pin-wording.test.tsx` verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as Configurações e o módulo desconhecido nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Capturas em 390, 1366, 1920 e 2560 px: seções sem largura máxima, formulários com medida própria de 26 rem, toggles com a palavra do estado ao lado, alvo de 44 px no telefone.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. `bun test web/tests/settings.test.tsx web/tests/secrets.test.tsx web/tests/redesign.test.tsx`; capturas `configuracoes-*` e `modulo-desconhecido-*`.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. A seção Edição passou para antes de Segredos para a ordem de leitura seguir a grade; as âncoras (`#pin`, `#acessos`, `#segredos`, `#edicao`) não mudaram.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-002","AC-017","US-001","FR-001","US-004","FR-006"],"files":["web/src/features/settings/SettingsPage.tsx","web/src/features/settings/SecretCard.tsx","web/src/features/settings/EditionCard.tsx","web/src/features/settings/PinForm.tsx","web/src/features/settings/SecretRevealDialog.tsx","web/src/features/modules/MissingModule.tsx","web/src/features/modules/ModulePage.tsx","web/src/components/state/EmptyState.tsx","web/src/components/state/RegionState.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx web/tests/secrets.test.tsx web/tests/redesign.test.tsx","exit":0}]} -->

- [x] T038 [CODE] [US-002] Redesenhar o diálogo de operação em web/src/components/operation/ com o trilho de fases e o progresso vivo — Refs: AC-020, US-002, FR-003, FR-007 — Depends: T020, T029, T008, T009
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T020, T008, T009, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos `OperationDialog`, `RemoveAction`, `SudoPasswordField`, `useOperation` e os testes `operation.test.tsx` e `sudo.test.tsx`.
  - [x] **EXECUTE**: Redesenhar o diálogo de operação em web/src/components/operation/ com o trilho de fases e o progresso vivo. Trilho de quatro fases no topo do diálogo (`data-op-rail`: plano, confirmação, execução, resultado), com ícone por fase, a fase atual em `aria-current=step` e as concluídas marcadas. Plano com passos numerados; execução com ponto ao vivo, contagem de passos, segundos e medidor; cada evento entra com seu ícone e o que está rodando gira só com movimento permitido; resultado em caixa suave verde ou vermelha com ícone. Botões de confirmar, remover e revisar com ícone. O texto do evento usa dois pontos entre item e ação.
  - [x] **VERIFY**: `bun test web/tests/redesign.test.tsx` com saída 0. AC-020 passa; `operation.test.tsx` (texto do evento e Switch) e `sudo.test.tsx` verdes; nenhum comando novo: o diálogo segue chamando `POST /api/v1/operations` com o mesmo corpo.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o diálogo de operação nas fases plano, execução e resultado nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Capturas `operacao-plano-*` e `operacao-execucao-*` em 1366 e 1920 px, claro e escuro: trilho em quatro colunas iguais, fase atual em cartão branco, diálogo com sombra de sobreposição e raio 12 px.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. `bun test web/tests/modules/operation.test.tsx web/tests/modules/sudo.test.tsx web/tests/redesign.test.tsx`.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. Nada pendente.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-020","US-002","FR-003","FR-007"],"files":["web/src/components/operation/OperationDialog.tsx","web/src/components/operation/RemoveAction.tsx","web/tests/modules/operation.test.tsx"],"commands":[{"run":"bun test web/tests/modules/operation.test.tsx web/tests/modules/sudo.test.tsx","exit":0}]} -->

#### Fase de interface

- [x] T036 [DOC] Atualizar DESIGNSYSTEM.MD (versão nova com layout fluido e toggle como padrão), INTERFACE.md, VIEWSPEC.md, os viewspecs de viewspec/0003 a 0016 e 0018 e os textos de web/src/i18n/web-messages.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007 — Depends: T029, T030, T031, T032, T033, T035, T037, T038
  - [x] **PREP**: Confirmar as tarefas T029, T030, T031, T032, T033, T035, T037, T038 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e os viewspecs 0003 a 0016 e 0018.
  - [x] **EXECUTE**: Atualizar DESIGNSYSTEM.MD (versão nova com layout fluido e toggle como padrão), INTERFACE.md, VIEWSPEC.md, os viewspecs de viewspec/0003 a 0016 e 0018 e os textos de web/src/i18n/web-messages.ts. `DESIGNSYSTEM.MD` 2.0.0: seção "Web autenticada" com layout fluido e toggle como padrão, superfícies, casca, dados visíveis, estado vazio, movimento e paridade, mais duas linhas na tabela de exceções. `INTERFACE.md`: `Ring`, `Sparkline`, `useSeries`, `Bars`, `Distribution`, `MeterRow`, `EmptyState`, `HeaderIcon`, barra lateral com contadores e a composição de cada tela. `VIEWSPEC.md`: regras v004 a v006, l001, l002, f001, s001, s002, m001 a m003, k004 a k006 e d004. Viewspecs: estrutura, desktop em 1366, 1920 e 2560, entrada orquestrada, componentes e a nota do redesenho.
  - [x] **VERIFY**: `npx markdownlint-cli2 DESIGNSYSTEM.MD INTERFACE.md VIEWSPEC.md "viewspec/**/*.md"` com saída 0. `npx markdownlint-cli2` nos 18 arquivos: 0 problemas. `bun test web/tests/i18n.test.ts` verde, com os textos novos em pt-BR e en.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve especificação e documentação, sem mudar tela renderizada. Não aplicável: a tarefa escreve documentos de interface, sem tela própria.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Saída do markdownlint e do teste de i18n.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. O binário `designfy` não roda nesta sessão (sem `bun` no PATH do script), então a validação dos viewspecs ficou no markdownlint e na leitura.
  <!-- specsfy:evidence {"task":"T036","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007"],"files":["DESIGNSYSTEM.MD","INTERFACE.md","VIEWSPEC.md","viewspec/0003-web-shell/VIEWSPEC.md","viewspec/0004-web-dashboard/VIEWSPEC.md","viewspec/0005-web-settings/VIEWSPEC.md","viewspec/0006-web-inventory/VIEWSPEC.md","viewspec/0007-web-users/VIEWSPEC.md","viewspec/0008-web-doctor/VIEWSPEC.md","viewspec/0009-web-logs/VIEWSPEC.md","viewspec/0010-web-tailscale/VIEWSPEC.md","viewspec/0011-web-machine/VIEWSPEC.md","viewspec/0012-web-about/VIEWSPEC.md","viewspec/0013-web-qemu/VIEWSPEC.md","viewspec/0014-web-docker/VIEWSPEC.md","viewspec/0015-web-operation/VIEWSPEC.md","viewspec/0016-web-update-notice/VIEWSPEC.md","viewspec/0018-web-inventory-item/VIEWSPEC.md","web/src/i18n/web-messages.ts"],"commands":[{"run":"npx markdownlint-cli2 DESIGNSYSTEM.MD INTERFACE.md VIEWSPEC.md \"viewspec/**/VIEWSPEC.md\"","exit":0},{"run":"bun test web/tests/i18n.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T039 [TEST] Rodar o sweep do Hallmark (sloplint `--scope app --render`, gates julgados, finish review em contexto novo) e gravar o carimbo em web/src/styles/app.css e a entrada em .hallmark/log.json — Refs: AC-026, AC-027, US-001, FR-007, NFR-004 — Depends: T026, T027, T029, T030, T031, T032, T033, T035, T037, T038
  - [x] **PREP**: Confirmar as tarefas T026, T027, T029, T030, T031, T032, T033, T035, T037, T038 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Lidos `references/gates.md` (seções 2, 5 e 6) e o registro `.hallmark/before.json`; pré-visualização na porta 7644 com conta simulada e leituras reais.
  - [x] **EXECUTE**: Rodar o sweep do Hallmark (sloplint `--scope app --render`, gates julgados, finish review em contexto novo) e gravar o carimbo em web/src/styles/app.css e a entrada em .hallmark/log.json. Varredura estática e renderizada (`sloplint --scope app --render --kept`) nas onze rotas. Corrigidos: gate 56 (duas faixas `sticky` no topo; a barra lateral virou `fixed`), F19 em Máquina (três pesos de fonte) e 49b em Sobre (endereço do repositório em linha própria no celular). Registro `kept` fechado no carimbo: links e botões que ganharam ícone, handlers trocados pelo Switch e pelos rádios, ids gerados. Gate 72 dispensado no carimbo para a lista de execuções, que rola dentro do cartão. Revisão de acabamento em contexto novo: `fix` com 8 achados, os 8 resolvidos e pontuados nas recapturas.
  - [x] **VERIFY**: `bun test web/tests/redesign.test.tsx` com saída 0. Última varredura: Floor 0 FAIL em todas as rotas; Reflex 1, dispensado (72); avisos restantes são as leituras ao vivo do Painel, que mudam a cada captura, e rotas fora do registro de antes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de todas as telas, com as capturas do sweep nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Recapturas em 1440 e 390 px de Painel, Máquina, Sobre, Doctor, Logs, QEMU, Docker e do diálogo de operação, olhadas uma a uma: rótulos inteiros nos medidores, sem buraco nas grades, tabelas cabendo no celular, trilho legível.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Carimbo nas dez primeiras linhas de `web/src/styles/app.css` (`sweep: Floor 0 FAIL`, `finish-review: subagent (fix) · 8 findings · 8 resolved`), entrada `redesign`, `full`, `app` no topo de `.hallmark/log.json` e `.hallmark/compare.html`.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. A revisão apontou que a linha das leituras, a assinatura, mal aparecia: ela agora abre com as seis horas que o serviço guarda (`usePast`) e termina na leitura de agora.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-026","AC-027","US-001","FR-007","NFR-004"],"files":["web/src/styles/app.css",".hallmark/log.json","web/src/components/shell/AppShell.tsx","web/src/features/dashboard/usePast.ts","web/src/features/dashboard/LiveGauges.tsx","web/src/modules/machine/ForecastChart.tsx","web/src/features/dashboard/DashboardPage.tsx","web/src/modules/machine/MachinePage.tsx","web/src/modules/about/AboutPage.tsx","web/src/modules/doctor/DoctorPage.tsx","web/src/modules/logs/LogsPage.tsx","web/src/modules/docker/DockerPage.tsx","web/src/modules/docker/collections.tsx","web/src/modules/qemu/QemuPage.tsx","web/src/components/viz/MeterRow.tsx","web/src/components/viz/Bars.tsx","web/src/components/operation/OperationDialog.tsx","web/src/components/ui/copy.tsx","web/src/components/data/DetailPanel.tsx"],"commands":[{"run":"node ~/.claude/skills/hallmark/scripts/sloplint.mjs web/src --genre modern-minimal --scope app --render --kept --url http://localhost:7644/<rota>","exit":0},{"run":"bun test web","exit":0}]} -->

- [x] T040 [DOC] Refazer as capturas de docs/images/web/ e atualizar docs/user/12-servico-web-api-e-mcp.md e os manuais que descrevem a web — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-007 — Depends: T039
  - [x] **PREP**: Confirmar as tarefas T039 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Skill setupvibe-docs lida. Seis capturas em docs/images/web/, citadas pelo capítulo 12 do guia e pelo README.md; o teste service-docs-chapter cobra os seis nomes, o texto alternativo e o PNG de 1366 x 768. Nenhum command, option, tool MCP, tecla, chave, exit code ou variável mudou.
  - [x] **EXECUTE**: Refazer as capturas de docs/images/web/ e atualizar docs/user/12-servico-web-api-e-mcp.md e os manuais que descrevem a web. Capturas refeitas com o serviço real em casa de ensaio (portas 7643 e 7646, encerradas depois), tema claro, 1366 x 768, com o nome da máquina trocado por maquina-exemplo e o do usuário por ana no DOM antes do registro, convertidas para PNG indexado com magick e optipng. Capítulo 12: barra lateral com grupos, contadores e rodapé de versão, largura fluida, anéis e linhas do Painel, chave por linha no Inventário e textos alternativos. A captura do Inventário mostrou a tabela 15 px mais larga que a coluna em 1366 px: o contador da seleção passou a aparecer ao lado da chave só com a tabela em 64rem ou mais, as células ganharam respiro de 8 px e as ações compactas valem até 56rem do contêiner.
  - [x] **VERIFY**: `bun run docs:coverage` com saída 0. bun run docs:coverage: 100% nas sete edições e nos dois idiomas. bun test dos seis arquivos de documentação: 98 pass, 0 fail. markdownlint-cli2 no capítulo 12: 0 issues. bun test web: 192 pass, 0 fail, depois de nomear o gráfico no teste AC-011 do Painel (a marca da casca passou a ter nome acessível).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1366 × 768 do tema claro gravadas em `docs/images/web/`, com `maquina-exemplo` e `ana` no lugar do hostname e do usuário. As seis capturas foram olhadas uma a uma: sem rolagem lateral, tabela do Inventário inteira em 824 de 824 px, nenhuma máquina, usuário, PIN ou chave real à vista. Tabela conferida também em 1920 px (1314 de 1314 px).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. docs/images/web/*.png (PNG 1366 x 768, 8-bit colormap), docs/user/12-servico-web-api-e-mcp.md, saída de docs:coverage e dos testes.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. bun run ebook ficou de fora: o brief do lote proíbe tocar em ebook/. O orquestrador regenera o ebook na release. Os manuais por edição não descrevem o desenho da web, então não mudaram.
  <!-- specsfy:evidence {"task":"T040","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-007"],"files":["docs/images/web/dashboard.png","docs/images/web/inventario.png","docs/images/web/inventario-drawer.png","docs/images/web/configuracoes.png","docs/images/web/entrada.png","docs/images/web/primeira-execucao.png","docs/user/12-servico-web-api-e-mcp.md","web/src/components/data/DataGrid.tsx","web/src/modules/inventory/RowActions.tsx","web/tests/dashboard.test.tsx"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun test shared/tests/service-docs-chapter.test.ts shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/remote-docs.test.ts","exit":0},{"run":"npx markdownlint-cli2 docs/user/12-servico-web-api-e-mcp.md","exit":0},{"run":"bun test web","exit":0}]} -->

- [x] T041 [TEST] Executar a regressão (bun run validate, docs:coverage, screenshots, markdownlint), as jornadas web/e2e/ e as capturas finais de todas as telas — Refs: AC-001, AC-023, AC-024, US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T034, T036, T039, T040
  - [x] **PREP**: Confirmar as tarefas T034, T036, T039, T040 e as fontes citadas na seção 2. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Tarefas T001 a T040 fechadas; serviços de ensaio e pré-visualização reiniciados com o build final.
  - [x] **EXECUTE**: Executar a regressão (bun run validate, docs:coverage, screenshots, markdownlint), as jornadas web/e2e/ e as capturas finais de todas as telas. Capturas finais em /tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/: 80 no tema claro (vinte telas em 390, 1366, 1920 e 2560 px), 45 no escuro (telas principais em 390, 1366 e 1920 px), 14 de /setup e /login e 26 dos estados vazios em vazio/. Validação completa, capturas da TUI, e2e da web, lint de Markdown e gates da spec.
  - [x] **VERIFY**: `bun run validate` com saída 0. bun run validate: 1293 pass, 9 skip, 0 fail, binário compilado. bun run docs:coverage: 100%. bun run screenshots: 360 capturas, 0 refeitas. e2e da web: 99 pass, 0 pending, 0 fail. markdownlint-cli2 em 28 arquivos: 0 issues. Bundle da web: 227,2 KB com gzip, 8,9% acima dos 208,6 KB da versão 2.0.0-dev.65, dentro do limite de 15%.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de todas as telas, olhando cada captura final nas capturas de 1366, 1920 e 2560 px e de 390 px, claro e escuro, pelo serviço de ensaio da porta 7643 e pelo servidor de prévia; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0044/depois/`. Pranchas olhadas em 2560 px (doze telas), 390 px (doze telas no claro e seis no escuro), 1920 px no escuro (seis telas) e estados vazios em 1366 px: conteúdo até a borda da janela, sem rolagem lateral em nenhuma largura, chaves no lugar de todo checkbox, bordas, raios e tipografia no mesmo sistema nos dois temas. /setup e /login cabem na altura da janela em 390, 1366, 1920 e 2560 px (scrollHeight igual a clientHeight).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Saídas de validate, e2e, docs:coverage e screenshots; capturas em shots-0044/depois/; relatório em briefs/relatorio-g.md.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação. Delivery Gate fica Pending e a spec em in-progress até a revisão do orquestrador e do Luiz. Sem commit, release nem ClickUp neste lote.
  <!-- specsfy:evidence {"task":"T041","refs":["AC-001","AC-023","AC-024","US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["specs/completed/0044-web-redesign-hallmark/spec.md","web/src/components/data/DataGrid.tsx","web/src/modules/inventory/RowActions.tsx","INTERFACE.md","viewspec/0006-web-inventory/VIEWSPEC.md"],"commands":[{"run":"bun run validate","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run screenshots","exit":0},{"run":"bun run web/e2e/run.ts","exit":0},{"run":"npx markdownlint-cli2 <28 arquivos Markdown alterados>","exit":0},{"run":"bun test web","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T028 (RED) → T029 (sistema) → T030 (casca) → T031
  (Painel) → T032, T033, T035, T037 e T038 (módulos) → T034 (testes
  existentes) → T036 (documentos de interface) → T039 (sweep) → T040
  (capturas e manuais) → T041 (regressão).
- Tarefas paralelas: T001 a T028 (casos de teste). As tarefas de código são
  sequenciais: um só agente escreve, do sistema para as páginas.
- Estratégia de MVP: T029 e T030 já entregam layout fluido, toggle e a
  casca nova em todas as telas; os módulos completam gráficos e vazios.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Nenhuma nova: `motion`, `lucide-react`, `radix-ui` e
  `@tanstack/react-table` já estão instalados.

#### Riscos

- Telas largas com painéis esticados e vazios → grades de colunas
  automáticas com largura mínima por cartão e medida de leitura por dentro;
  cada captura de 2560 px é olhada.
- Movimento demais cansar na operação → entrada uma vez por página, 500 ms
  no total, nenhuma animação em loop fora de carregador, tudo parado em
  movimento reduzido.
- Quebrar as metas de altura das telas de entrada ao mexer nos tokens
  compartilhados → os tokens da spec 0041 não mudam de valor e a jornada
  `first-run` mede as janelas.
- Troca de checkbox por Switch quebrar testes e a jornada `modules` → T034
  atualiza os seletores no mesmo trabalho.
- Pacote crescer acima de 15% → gráficos em SVG e CSS próprios, sem
  biblioteca; a saída do build é conferida em T041.
- Gráfico parecer medição inventada → só valores da API; a linha viva nasce
  vazia e cresce com as leituras recebidas.

#### Suposições

- A linha viva guarda as leituras só enquanto a página está aberta; o
  histórico longo continua vindo de `GET /api/v1/stats/history`.
- As contagens das barras de distribuição são somas das linhas listadas.

### 17. Decisões

- **DEC-001**: A marca do projeto é o tema — os tokens de `app.css` ficam e ganham `raised`, `accent-soft`, `shadow-overlay` e `radius-lg`; o carimbo registra `theme: brand`. Um tema sorteado da Hallmark trocaria a identidade do produto.
- **DEC-002**: O "selecionar todas" é um Switch ligado só quando todas as linhas visíveis estão marcadas, com o contador "n de m" ao lado — o Switch não tem estado parcial e o Luiz pediu toggle; a alternativa (botão "marcar todas") tiraria o controle do padrão único.
- **DEC-003**: Layout fluido é pedido explícito do Luiz e vence a regra 14 do Floor da Hallmark (container limitado e centralizado), que é de página de marketing; em tela de trabalho o conteúdo ocupa a janela e a medida de leitura fica dentro de cada cartão. O carimbo registra a razão.
- **DEC-004**: A entrada orquestrada das seções e a transição de página são pedido explícito do Luiz e vencem a regra de app screen da Hallmark (sem revelação na carga); a entrada roda uma vez, em até 500 ms, e para em movimento reduzido.
- **DEC-005**: Gráficos em SVG e CSS próprios, sem biblioteca — mantém o pacote dentro do limite e a CSP sem estilo injetado; as formas seguem `data-viz.md` (linha para série, barras para comparação, barra empilhada para partes de um todo; sem pizza, rosca nem ponteiro).
- **DEC-006**: Cartão com borda e sem sombra; sombra só em menu, diálogo e barra fixa (`--shadow-overlay`), desligada no tema escuro — um só sistema de elevação, como pede a exigência 7.
- **DEC-007**: O tema passa de select nativo para um grupo de três opções com ícone — a escolha entre poucas opções fica visível e a barra superior deixa de parecer formulário; o nome acessível "Tema" fica.
- **DEC-008**: Paridade com a TUI: barras de distribuição, linha viva e medidores são outra forma dos dados que a TUI já mostra (linhas vivas em `shared/tui/home.ts` e `shared/tui/machine.ts`, totais nos painéis de resumo); nenhum dado nem ação novos, então a TUI não muda.
- **DEC-009**: Os casos TDD nascem falhando e ficam vermelhos até a tarefa que os entrega, sem `test.todo` — o lote é de um só agente e `bun run validate` roda no fim, com tudo verde.
- **DEC-010**: O painel web do Specsfy é a referência de estrutura e acabamento, por pedido do dono em 07/12/2026 ("veja como as tela do specsfy são bonitas na web") — a casca passa a ter barra lateral escura de altura inteira com a marca no topo, grupos com rótulo, contadores e rodapé com versão e estado; a barra superior fica à direita dela, sobre o conteúdo. Adaptado, não copiado: marca, cores, tokens e módulos são os do SetupVibe e o conteúdo é fluido.
- **DEC-011**: A faixa de indicadores do Painel usa anel de progresso com o número dentro, por pedido do dono (referência do Specsfy) — prevalece sobre a regra do Hallmark que veta rosca e ponteiro e ajusta a DEC-005 neste ponto. Cada anel é um `meter` com nome e valor, o número fica em texto e a linha das leituras continua ao lado.
- **DEC-012**: Os contadores da barra lateral somam as pendências que o cartão de cada módulo já informa em `GET /api/v1/overview` (desatualizados e com falha no Inventário, pendências em Usuários, problemas e avisos no Doctor, execuções com falha em Logs) — é o mesmo resumo dos cartões da Home da TUI (`shared/overview.ts`), sem dado novo nem rota nova; módulo sem pendência fica sem contador.
- **DEC-013**: Os grupos da barra lateral (Ambiente, Diagnóstico, Esta máquina, Virtualização, Serviço) só rotulam trechos seguidos da ordem da TUI — a ordem dos módulos e as teclas `1` a `9` e `0` não mudam; a TUI segue com a grade numerada da Home, que não tem grupos.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornadas `modules` e `first-run`).
- [ ] Sloplint da Hallmark com 0 FAIL do Floor e finish review feito.
- [ ] `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, os viewspecs e os manuais atualizados.
