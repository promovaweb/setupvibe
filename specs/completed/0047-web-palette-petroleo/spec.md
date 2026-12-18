# Especificação integrada: Paleta Petróleo, tipografia e design system da web

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0047 |
| Slug | 0047-web-palette-petroleo |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-08T10:29:03.999Z |
| Effort rationale | Implementação completa com revisão de acabamento; resta o Delivery Gate e o aceite do orquestrador. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, toda a web: telas de entrada, casca, Painel, módulos e Configurações |
| Atualizada em | 2026-12-08 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 08/12/2026 o Luiz pediu, nas palavras dele: "ajustar paleta de cores,
ajudar design system e tipografia com /hallmark", "usar google fontes" e
"quero um design tech, terminal moderno, limpo, escuro ...". As três
capturas estão em `specs/inbox/2026-12-08-044608-*`.

A auditoria do lote J (pasta de evidência `shots-0047/AUDITORIA.md`, fora do
repositório) mediu a web da versão 2.0.0-dev.68:

| Achado | Medida |
| --- | --- |
| O tema padrão é o claro: sem escolha e com o sistema claro, a web abre clara | `@theme` declara o claro; o escuro é sobrescrito |
| O preto do escuro é azul saturado (`#001117`), bordas fortes | borda 1,82:1 sobre o cartão |
| `muted` do claro reprova AA | 4,38:1 no cartão e 4,08:1 no fundo |
| A mono não é embutida | `ui-monospace`: cada sistema mostra uma letra |
| O bloco de tokens do escuro aparece duas vezes | `data-theme` e `prefers-color-scheme` |
| Foco com matiz próprio e sem papéis de gráfico, borda de controle ou borda de estado | `border-ok/25`, `/30` à mão |
| Duas sans parecidas (Manrope e Inter), cinco pesos | Manrope custa 24,8 KB |
| No bento do Painel em 1366 px os rótulos das células pequenas cortam | "Siste…", "Li…", "V…" |
| No bento em 1920 px sobra um buraco ao lado da célula 2 × 2 do Doctor | 14 unidades numa grade de 8 colunas |

O lote J preparou três direções com tokens completos e contraste medido. O
Luiz escolheu a **C · Petróleo** (DEC-001).

#### Resultado desejado

A web abre escura para quem nunca escolheu tema, com um preto esverdeado de
terminal moderno, o acento menta e estados que não se confundem com ele. A
letra é a mesma em qualquer sistema: Inter no texto e JetBrains Mono em
números, IDs, versões, teclas e comandos, do Google Fonts, servidas pelo
próprio serviço. O claro continua como opção, derivado e com AA. O sistema de
tokens ganha os papéis que faltavam e perde os valores escritos à mão.

#### Métricas de sucesso

- Contraste medido por teste nos dois temas: texto 4,5:1 ou mais, foco,
  estado e borda de controle 3:1 ou mais.
- Primeira pintura escura sem JavaScript e sem preferência salva.
- Nenhuma requisição a outra origem; CSP sem mudança.
- Nenhum valor de cor fora dos blocos de token.
- Pacote da web (HTML, JS e CSS com gzip) em até 245 KB (hoje 233,4 KB);
  fontes embutidas em até 180 KB.
- Bento do Painel sem rótulo cortado em 1366 px e sem buraco em 1920 px.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Estado atual de cor, letra e sistema → `shots-0047/AUDITORIA.md` do lote J: 26 tokens, 23 pares medidos, uso de cada token contado em `web/src/`.
- **R-002**: Três direções com tokens em OKLCH e contraste medido nos dois temas → `shots-0047/DIRECOES.md`; a C · Petróleo passa todos os pares (mínimo 5,99:1 no escuro e 4,94:1 no claro).
- **R-003**: Melhorias do design system por prioridade → `shots-0047/SISTEMA.md`.
- **R-004**: Fontes do Google Fonts → Inter (variável 400 a 700) e JetBrains Mono (variável 400 a 600), subconjuntos latin e latin-ext, baixados de `fonts.googleapis.com/css2` com os woff2 de `fonts.gstatic.com`, SIL Open Font License 1.1.
- **R-005**: Código do tema → `web/src/lib/theme.ts` (`initialTheme`, `applyTheme`), `web/src/app/state.tsx`, `web/src/styles/app.css`, `scripts/build-web.ts` (cópia das fontes) e `shared/service/web/headers.ts` (CSP `font-src 'self'`).

#### Fontes e contexto consultados

- Brief do orquestrador (lote K), relatório do lote J (`RESUMO.md`, `DIRECOES.md`, `SISTEMA.md`, `AUDITORIA.md`, `petroleo/tokens.css` e prévias), specs 0033, 0037, 0040, 0041, 0044, 0045 e 0046, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `AGENTS.md`.

#### Documentação consultada

- WCAG 2.2, critérios 1.4.3 (contraste de texto) e 1.4.11 (contraste de elemento gráfico e borda de controle), fórmula de luminância relativa.
- Google Fonts, `css2` API: `unicode-range` dos subconjuntos latin e latin-ext.

#### Artefatos de pesquisa armazenados

- `research/resumo.md`: resumo consolidado dos achados, fontes e referências registrados na seção 2 desta spec.
- Nenhum artefato externo em `research/`: as fontes baixadas entram no repositório em `brand/fonts/`, com a licença OFL ao lado; as medidas e as prévias ficam na pasta de evidência do lote, fora do repositório.

#### Dúvidas respondidas

- **Q**: Qual direção aplicar? → **A**: a C · Petróleo, escolhida pelo Luiz (DEC-001).
- **Q**: Embutir as fontes ou carregar do CDN do Google? → **A**: embutir, sem abrir a CSP; o serviço roda em máquinas sem saída e não deve mandar o IP de quem acessa para fora (DEC-003).
- **Q**: O claro continua? → **A**: sim, secundário, derivado e com AA; o seletor escuro, claro e sistema continua (DEC-002).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Tokens de cor dos dois temas em `web/src/styles/app.css`, com o escuro como tema padrão e um bloco por tema.
- Inter e JetBrains Mono embutidas (latin e latin-ext) em `brand/fonts/`, `web/src/styles/fonts.css` e `scripts/build-web.ts`; Manrope sai.
- Papéis novos: `rule-strong`, bordas de estado `ok-line`, `warn-line`, `error-line`, gráfico `chart-1` a `chart-3`, `chart-ref` e `chart-grid`; foco igual ao acento; família `side-*` declarada uma vez.
- Raio 6/8/12 px, densidade confortável (espaço de 20 px entre cartões), números tabulares por padrão em célula e figura, três pesos.
- Telas de entrada (`/login`, `/setup`) com a paleta e as fontes novas, sem mudar layout.
- Retoques do bento do Painel (rótulo inteiro em 1366 px, sem buraco em 1920 px).
- Licença e origem das fontes na tela Sobre, em `brand/fonts/` e nos manuais.
- `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, viewspecs, capturas de `docs/images/web/` no tema escuro e o texto dos manuais que descreve cor ou tema.

#### Fora de escopo

- A TUI: a regra de cor dela (slots ANSI) é outra e não muda (PR-004).
- Aposentar `paper-2` e `paper-3` (27 usos): os valores passam a seguir os degraus da Petróleo; trocar cada uso pelo degrau certo mexe na hierarquia de cada tela e fica para uma spec própria (DEC-006).
- Escala tipográfica nova de 14 px com passos 12 a 24 (SISTEMA.md, prioridade 3.1): muda a altura de todas as telas e as metas das specs 0040, 0041 e 0046; fica de fora (DEC-006).
- Tokens de densidade `--row-h` e `--control-h` e o degrau `overlay` (prioridade 4): sem uso que peça a troca nesta entrega (DEC-006).
- Papel `info` de estado: nenhuma tela mostra estado informativo hoje (DEC-006).
- API, serviço, comandos, MCP, rotas e dados: nada muda.
- `CHANGELOG.md`, a versão em `package.json`, `version.json` e `ebook/`.

#### Atores

- **Administrador da máquina**: lê o estado e opera o servidor pela web, em monitor largo, notebook ou telefone.
- **Pessoa com baixa visão ou em tela ruim**: depende do contraste e do foco visível.
- **Pessoa que prefere o claro**: escolhe o tema e a escolha fica salva.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade com a TUI: nenhum dado, ação, rota ou comando novo; a estrutura de navegação da spec 0046 fica intacta.
- **PR-002**: Regras das specs 0044 a 0046: layout fluido sem container centralizado, `Switch` no lugar de checkbox, movimento por token com versão parada.
- **PR-003**: CSP sem mudança: `font-src 'self'` e `style-src 'self'`; nada carrega de outra origem.
- **PR-004**: A TUI não muda.
- **PR-005**: Toda cor e toda família de letra passam por token (Floor 1 da Hallmark).

### 5. Histórias de usuário

#### US-001 — Abrir a web num escuro de terminal moderno, legível nos dois temas (P1)

Como administrador da máquina, quero que a web abra escura, com preto esverdeado, acento menta e estados distintos do acento, e que o claro continue com AA, para ler o estado da máquina com conforto e sem confundir sinal com destaque.

**Por que P1**: é a direção que o Luiz deu e a escolha dele entre as três.
**Teste independente**: `bun test web/tests/palette.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003, FR-008

#### US-002 — Ver a mesma letra em qualquer sistema, sem rede externa (P1)

Como administrador da máquina, quero Inter no texto e JetBrains Mono em números, IDs, versões, teclas e comandos, servidas pelo próprio serviço, para a parte de terminal da web ter a mesma cara em Linux, macOS e Windows e abrir em máquina sem saída para a internet.

**Por que P1**: o pedido "usar google fontes" e a mono sem arquivo da auditoria.
**Teste independente**: `bun test web/tests/palette.test.tsx shared/tests/web-fonts.test.ts`.
**Requisitos**: FR-004, FR-005

#### US-003 — Usar um sistema de tokens coerente e um Painel sem corte nem buraco (P2)

Como administrador da máquina, quero que estados, gráficos, bordas e raios sigam papéis nomeados e que o bento do Painel mostre os rótulos inteiros e preencha a grade, para a tela ficar limpa e cada sinal ter um só significado.

**Por que P2**: completa a direção; a web funciona sem ela, mas com valores à mão e o bento com corte.
**Teste independente**: `bun test web/tests/palette.test.tsx`.
**Requisitos**: FR-006, FR-007, FR-009

### 6. Cenários BDD de aceite

#### AC-001 — Os tokens do escuro são os da Petróleo

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Os tokens do escuro são os da Petróleo

  Scenario: Ler o bloco padrão de tokens
    Given web/src/styles/app.css
    When o teste lê o bloco @theme
    Then paper é #081313, raised #0E1A19, well #141F1F e rule #222E2E
    And accent e focus são #5AE5CE e accent-ink é #00201D
    And ok é #87D576, warn #F8C153 e error #FC7A79
```

#### AC-002 — Quem nunca escolheu tema abre no escuro

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-002
Feature: Quem nunca escolheu tema abre no escuro

  Scenario: Primeira visita
    Given um navegador sem sv.theme e uma máquina sem tema da TUI
    When a web abre
    Then o documento tem data-theme="dark"
    And o bloco @theme, que vale sem atributo e sem JavaScript, declara o escuro
    And app.css não tem prefers-color-scheme nem bloco :root[data-theme="dark"]
```

#### AC-003 — A escolha salva e o modo sistema são respeitados

**Cobre**: US-001, FR-002, FR-003

```gherkin
@US-001 @FR-002 @FR-003 @AC-003
Feature: A escolha salva e o modo sistema são respeitados

  Scenario: Pessoa que escolheu claro ou sistema
    Given sv.theme="light"
    When a web abre
    Then o documento tem data-theme="light"
    And com sv.theme="system" e o navegador claro o documento tem data-theme="light"
    And com sv.theme="system" e o navegador escuro o documento tem data-theme="dark"
```

#### AC-004 — O contraste do escuro é medido por teste

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-004
Feature: O contraste do escuro é medido por teste

  Scenario: Pares do tema escuro
    Given os tokens do bloco @theme
    When o teste calcula o contraste WCAG de cada par
    Then ink, ink-2, muted, accent e os três estados passam 4,5:1 sobre paper, raised e well
    And accent-ink passa 4,5:1 sobre accent e cada estado passa 4,5:1 sobre o seu fundo suave
    And focus, rule-strong e as séries de gráfico passam 3:1 sobre raised
```

#### AC-005 — O contraste do claro é medido e o muted passa AA

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-005
Feature: O contraste do claro é medido e o muted passa AA

  Scenario: Pares do tema claro
    Given os tokens de :root[data-theme="light"]
    When o teste calcula o contraste de cada par
    Then muted passa 4,5:1 sobre paper e sobre raised
    And ink, ink-2, accent e os três estados passam 4,5:1 sobre paper, raised e well
    And focus e rule-strong passam 3:1 sobre raised
```

#### AC-006 — Os estados não se confundem com o acento

**Cobre**: US-001, FR-001, FR-003, FR-006

```gherkin
@US-001 @FR-001 @FR-003 @FR-006 @AC-006
Feature: Os estados não se confundem com o acento

  Scenario: Matiz do ok e do acento
    Given os tokens dos dois temas
    When o teste converte accent e ok para matiz
    Then a distância de matiz entre ok e accent passa de 35 graus nos dois temas
    And ok, warn e error têm matizes distintos entre si
```

#### AC-007 — Inter e JetBrains Mono são servidas pelo próprio serviço

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-007
Feature: Inter e JetBrains Mono são servidas pelo próprio serviço

  Scenario: Build da web
    Given o build da web
    When o teste lê os arquivos e a folha de estilo
    Then há quatro woff2 com hash: Inter latin, Inter latin-ext, JetBrains Mono latin e JetBrains Mono latin-ext
    And cada @font-face aponta para /assets/ com unicode-range
    And nenhum arquivo nem regra cita Manrope
```

#### AC-008 — Nenhuma requisição externa e CSP sem mudança

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-008
Feature: Nenhuma requisição externa e CSP sem mudança

  Scenario: Folha de estilo e cabeçalhos
    Given o build da web e os cabeçalhos do serviço
    When o teste procura fonts.googleapis.com e fonts.gstatic.com
    Then nenhum arquivo do build cita essas origens
    And a CSP mantém font-src 'self' e style-src 'self'
    And fonts.css só usa URLs /assets/
```

#### AC-009 — Licença e origem das fontes ficam registradas

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-009
Feature: Licença e origem das fontes ficam registradas

  Scenario: Créditos e licenças
    Given brand/fonts e os créditos do projeto
    When o teste lê os arquivos
    Then OFL-Inter.txt e OFL-JetBrainsMono.txt existem e citam a SIL Open Font License
    And os créditos da tela Sobre listam Inter e JetBrains Mono com o link do Google Fonts
    And OFL-Manrope.txt e manrope-latin.woff2 saíram
```

#### AC-010 — A mono marca números, IDs, versões, teclas e comandos

**Cobre**: US-002, FR-005, NFR-003

```gherkin
@US-002 @FR-005 @NFR-003 @AC-010
Feature: A mono marca números, IDs, versões, teclas e comandos

  Scenario: Regras de base
    Given web/src/styles/app.css
    When o teste lê a camada base
    Then --font-mono é "JetBrains Mono" e --font-body e --font-display são "Inter"
    And kbd, code, [data-figure] e .num usam a mono
    And td, [data-figure] e .num têm números tabulares
```

#### AC-011 — Os papéis que faltavam existem e são usados

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-011
Feature: Os papéis que faltavam existem e são usados

  Scenario: Tokens e componentes
    Given app.css e os componentes de web/src
    When o teste procura os papéis
    Then rule-strong, ok-line, warn-line, error-line, chart-1, chart-2, chart-3, chart-ref e chart-grid existem nos dois temas
    And --color-focus é igual a --color-accent nos dois temas
    And nenhum componente usa border-ok/, border-warn/ ou border-error/ com opacidade
```

#### AC-012 — Nenhuma cor nem valor à mão fora dos tokens

**Cobre**: US-003, FR-006, FR-007, NFR-002

```gherkin
@US-003 @FR-006 @FR-007 @NFR-002 @AC-012
Feature: Nenhuma cor nem valor à mão fora dos tokens

  Scenario: Varredura do código
    Given app.css sem comentários e sem os blocos de token, e os .tsx e .ts de web/src
    When o teste procura hex, rgb(, hsl( e oklch(
    Then não encontra nenhum
    And nenhum componente usa rounded-[, text-[0.9375em] nem tracking-[
    And a família side-* aparece num bloco só
```

#### AC-013 — Raio 6/8/12 e densidade confortável

**Cobre**: US-003, FR-007, FR-005

```gherkin
@US-003 @FR-007 @FR-005 @AC-013
Feature: Raio 6/8/12 e densidade confortável

  Scenario: Tokens de forma
    Given o bloco @theme
    When o teste lê os raios e o espaço
    Then --radius-sm é 6px, --radius-md 8px e --radius-lg 12px
    And --spacing-gutter é 1.25rem
    And nenhum componente usa rounded sem sufixo de token
```

#### AC-014 — As telas de entrada recebem a paleta e as fontes

**Cobre**: US-001, FR-008, FR-002, NFR-002

```gherkin
@US-001 @FR-008 @FR-002 @NFR-002 @AC-014
Feature: As telas de entrada recebem a paleta e as fontes

  Scenario: Abrir /login sem tema escolhido
    Given um navegador sem sv.theme
    When /login abre
    Then o documento tem data-theme="dark"
    And os tokens veil-* seguem o preto e o acento da Petróleo
    And o painel usa a família do texto, sem Manrope
```

#### AC-015 — No bento as células pequenas mostram o rótulo inteiro

**Cobre**: US-003, FR-009, NFR-003

```gherkin
@US-003 @FR-009 @NFR-003 @AC-015
Feature: No bento as células pequenas mostram o rótulo inteiro

  Scenario: Painel com células 1 × 1
    Given o Painel com Máquina e Sobre em células pequenas
    When o teste lê os fatos da célula
    Then nenhum rótulo de fato tem truncate
    And cada valor fica sob o seu rótulo, sem corte nem reticências
```

#### AC-016 — O bento preenche a grade sem buraco

**Cobre**: US-003, FR-009, FR-007

```gherkin
@US-003 @FR-009 @FR-007 @AC-016
Feature: O bento preenche a grade sem buraco

  Scenario: Oito colunas e catorze unidades
    Given uma grade de 8 colunas, o Doctor em 2 × 2 e células que somam 14 unidades
    When o bento distribui as células
    Then células pequenas com fatos ganham 2 × 1 até a soma fechar as linhas
    And a soma das unidades é múltipla do número de colunas
    And com 7 colunas e 14 unidades nenhuma célula muda
```

#### AC-017 — Documentos, capturas e carimbo registram o sistema novo

**Cobre**: US-003, NFR-003, FR-008

```gherkin
@US-003 @NFR-003 @FR-008 @AC-017
Feature: Documentos, capturas e carimbo registram o sistema novo

  Scenario: Documentos de interface
    Given DESIGNSYSTEM.MD, INTERFACE.md, VIEWSPEC.md e o carimbo de app.css
    When o teste lê os arquivos
    Then os documentos citam Inter, JetBrains Mono, #5AE5CE e o escuro como padrão
    And nenhum deles cita Manrope como letra atual
    And o carimbo da Hallmark nas 40 primeiras linhas cita a spec 0047
```

#### AC-018 — Uma família de texto e três pesos

**Cobre**: US-002, FR-005, FR-004

```gherkin
@US-002 @FR-005 @FR-004 @AC-018
Feature: Uma família de texto e três pesos

  Scenario: Pesos em uso
    Given os componentes de web/src
    When o teste procura as classes de peso
    Then nenhum usa font-extrabold
    And --font-display aponta para Inter
```

#### AC-019 — As telas de entrada mantêm o layout das specs 0040 e 0041

**Cobre**: US-001, FR-008, NFR-003

```gherkin
@US-001 @FR-008 @NFR-003 @AC-019
Feature: As telas de entrada mantêm o layout das specs 0040 e 0041

  Scenario: Grade e controles
    Given AuthLayout e os formulários de entrada
    When o teste lê as classes
    Then a grade 2fr/3fr a partir de 60rem e a coluna de 25rem continuam
    And os controles de 40 px e as casas do PIN de 44 px continuam
```

#### AC-020 — O bento mantém todos os fatos e a ordem dos módulos

**Cobre**: US-003, FR-009, NFR-002

```gherkin
@US-003 @FR-009 @NFR-002 @AC-020
Feature: O bento mantém todos os fatos e a ordem dos módulos

  Scenario: Painel com a grade preenchida
    Given o Painel com os dados de exemplo
    When a pessoa lê o bento
    Then cada módulo do resumo tem uma célula, na ordem das teclas
    And todos os fatos do resumo aparecem, com rótulo e valor
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Os tokens do escuro são os da direção C · Petróleo de `DIRECOES.md`: preto esverdeado (h 195), acento e foco menta `#5AE5CE`, `ok` em h 140, `warn` e `error` da direção, fundos suaves e família `side-*` derivados do mesmo preto.
- **FR-002**: O escuro é o tema padrão: o bloco `@theme` declara o escuro e o claro fica em `:root[data-theme="light"]`; sem escolha salva a web abre escura; a escolha salva (escuro, claro, sistema) é respeitada, e o modo sistema resolve o tema pelo navegador e acompanha a troca.
- **FR-003**: O claro é derivado da Petróleo e passa AA, com `muted` em 4,5:1 ou mais sobre o fundo e o cartão.
- **FR-004**: Inter (400 a 700) e JetBrains Mono (400 a 600) do Google Fonts, subconjuntos latin e latin-ext em woff2, ficam em `brand/fonts/` com a licença OFL, são copiadas pelo build com hash e servidas pelo serviço; a Manrope sai; os créditos da tela Sobre e os manuais registram licença e origem.
- **FR-005**: A família do texto é Inter também nos títulos (600 e 700); a mono marca números, IDs, versões, teclas e comandos; células de tabela, figuras e `.num` têm números tabulares; nenhum `font-extrabold`.
- **FR-006**: O sistema tem os papéis `rule-strong` (borda de controle), `ok-line`, `warn-line`, `error-line`, `chart-1` a `chart-3`, `chart-ref` e `chart-grid`; o foco é o acento; a família `side-*` é declarada uma vez; os componentes usam os papéis no lugar de opacidades e cores à mão.
- **FR-007**: Raio 6/8/12 px, espaço de 20 px entre cartões e nenhum valor arbitrário de raio, tamanho ou espaçamento de letra nos componentes.
- **FR-008**: `/login` e `/setup` recebem a paleta e as fontes novas pelos tokens `veil-*`, `grid` e `glow`, sem mudar grade, colunas, controles nem as metas de altura das specs 0040 e 0041.
- **FR-009**: No bento do Painel as células pequenas mostram o rótulo inteiro e a grade fecha as linhas: quando sobram vagas, células pequenas com fatos ganham 2 × 1, sem tirar fato nem mudar a ordem.

#### Não funcionais

- **NFR-001**: Contraste WCAG medido por teste nos dois temas: texto 4,5:1, foco, estado como sinal, borda de controle e série de gráfico 3:1. **Verificação**: `bun test web/tests/palette.test.tsx`.
- **NFR-002**: Nenhuma requisição a outra origem, CSP sem mudança e nenhum valor de cor fora dos blocos de token. **Verificação**: `bun test web/tests/palette.test.tsx shared/tests/web-fonts.test.ts`.
- **NFR-003**: Pacote da web (HTML, JS e CSS com gzip) em até 245 KB, fontes embutidas em até 180 KB, documentos de interface, manuais e capturas de `docs/images/web/` no tema escuro, carimbo da Hallmark com a spec 0047. **Verificação**: build, `bun run ebook:verify`, testes de capturas do guia e leitura das capturas.

#### Erros e casos-limite

- `localStorage` bloqueado → a escolha vale só na visita; sem escolha, escuro.
- Navegador sem `matchMedia` → o modo sistema cai no escuro.
- Troca do tema do sistema com o modo sistema escolhido → o documento troca de tema sem recarregar.
- Página com caractere fora do latin → o navegador baixa só o woff2 latin-ext da família, pelo `unicode-range`.
- Fonte ainda não carregada → `font-display: swap` mostra a reserva do sistema e troca sem mudar o layout de forma visível.
- Bento com unidades que já fecham as linhas → nenhuma célula cresce.
- Bento em telefone (2 colunas) → a mesma regra de preencher, sem célula maior que a grade.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | tokens, contraste e foco de toda a web | specify, implement |
| ui-components | components | primitives shadcn/ui que leem os papéis novos | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (refino dentro do sistema do projeto, escopo `app`),
com a skill `designfy-design-system` como apoio.

#### Contexto existente

- React 19, Tailwind 4 com tokens em `web/src/styles/app.css`, primitives shadcn/ui sobre `radix-ui`, ícones `lucide-react`. O build (`scripts/build-web.ts`) copia as fontes de `brand/fonts/` com hash e põe `fonts.css` no topo da folha. A CSP do serviço (`shared/service/web/headers.ts`) tem `font-src 'self'`.
- O tema vive em `web/src/lib/theme.ts`: escolha em `sv.theme`, padrão pela TUI (`night` → escuro, `day` → claro, `terminal` → sistema).

#### Arquitetura e módulos

- `app.css`: o `@theme` declara o escuro (padrão, vale sem atributo); `:root[data-theme="light"]` declara o claro; a família `side-*` e `veil-*` fica só no `@theme`, porque é escura nos dois temas. Sai o bloco `prefers-color-scheme` e o `:root[data-theme="dark"]`.
- `theme.ts`: `applyTheme("system")` resolve o tema pelo `matchMedia("(prefers-color-scheme: light)")` e grava `data-theme` com o valor resolvido, acompanhando a troca; sem `matchMedia`, escuro.
- `fonts.css` e `build-web.ts`: quatro `@font-face` (duas famílias × latin e latin-ext) com o `unicode-range` do Google Fonts.
- `manifest.ts`: créditos ganham Inter e JetBrains Mono.
- `ModuleBento.tsx`: fatos de célula pequena com quebra no lugar de corte e preenchimento da grade (`fillCells`) lido do número de colunas desenhado.

#### Migrations

- Não aplicável: nenhum dado persistido muda.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Não aplicável: nenhuma rota do serviço muda.

#### Views e experiência

- Todas as telas da web mudam só por token. Estados de carregamento, vazio, erro e sucesso continuam os mesmos, com as cores novas.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
brand/fonts/                      inter-*.woff2, jetbrains-mono-*.woff2, OFL-Inter.txt, OFL-JetBrainsMono.txt, fonts.css
web/src/styles/app.css            tokens, base e carimbo
web/src/styles/fonts.css          @font-face
web/src/lib/theme.ts              tema padrão e modo sistema
web/src/features/dashboard/ModuleBento.tsx
web/src/components/**             papéis no lugar de valores à mão
scripts/build-web.ts              lista das fontes
shared/core/app/manifest.ts       créditos
web/tests/palette.test.tsx        casos SPEC-0047
shared/tests/web-fonts.test.ts    casos SPEC-0047 de fontes e origem
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Preferência de tema | `sv.theme` no navegador | `dark`, `light` ou `system`; ausente vale escuro (ou o tema da TUI) | nenhuma |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Preferência de tema | ausente | a pessoa escolhe no seletor | `dark`, `light` ou `system` | `data-theme` sempre tem `dark` ou `light` depois do JavaScript |

#### Migração e retenção

- Não aplicável: a chave `sv.theme` e seus valores não mudam.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim, toda a web. Guia [`VIEWSPEC.md`](../../../VIEWSPEC.md); viewspecs da casca [`viewspec/0003-web-shell/VIEWSPEC.md`](../../../viewspec/0003-web-shell/VIEWSPEC.md), do Painel [`viewspec/0004-web-dashboard/VIEWSPEC.md`](../../../viewspec/0004-web-dashboard/VIEWSPEC.md) e das telas de entrada [`viewspec/0017-web-auth-screens/VIEWSPEC.md`](../../../viewspec/0017-web-auth-screens/VIEWSPEC.md).

#### Stack e convenções de interface

- React 19, Tailwind 4 com tokens, primitives shadcn/ui sobre `radix-ui`, composições ReUI já em uso, `lucide-react`. Nenhuma biblioteca nova. Não é Laravel; Octane não se aplica.

#### Telas e responsabilidades

| Tela | Rota | O que muda |
| --- | --- | --- |
| Entrada e primeira execução | `/login`, `/setup` | Paleta e letra; layout igual |
| Casca | todas | Barra lateral no preto da Petróleo, sinal menta, letra Inter |
| Painel | `/`, `/?tab=history` | Gráficos com `chart-*`; bento sem corte e sem buraco |
| Módulos e Configurações | `/inventory` a `/settings/edition` | Só tokens: estados, bordas, raio e mono nos dados |

#### Fluxo de informação e navegação

- Sem mudança. O `Breadcrumb` da barra superior continua com a máquina e a tela atual.

#### Menus e navegação principal

- Sem mudança: **Menu**: AppSidebar — **Rótulo**: os módulos da spec 0046 — **Destino**: as mesmas rotas. O seletor de tema da barra superior continua com Escuro, Claro e Sistema.

#### Formulários e ações

- Sem mudança de campo ou ação; as bordas de campo passam a `rule-strong` (3:1).

#### Composição e disposição

- Sem mudança de regiões. Raio 6/8/12 px (pílula e tecla, controle, cartão), espaço de 20 px entre cartões.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Painel | ModuleBento | Células dos módulos | web/src/features/dashboard/ModuleBento.tsx | bento próprio | próprio | extensão: quebra de rótulo e preenchimento |
| Todas | Input, Select | Campos | web/src/components/ui/ | input, select | shadcn/ui | extensão: borda `rule-strong` |
| Todas | StateBadge, Alert | Estado | web/src/components/ui/misc.tsx | pílula e aviso | próprio | extensão: borda `*-line` |
| Painel e Máquina | Sparkline, Bars | Gráficos | web/src/components/data/ | gráficos próprios | próprio | extensão: `chart-*` |

#### Estados e acessibilidade

- Foco: anel de 2 px no acento com 2 px de afastamento, visível sobre `paper`, `raised`, `well` e `side`.
- Estado com símbolo, cor e palavra, como antes; o `ok` em h 140 não se confunde com o acento.
- Movimento reduzido: nada muda; o tema não anima.

#### Contrato CRUD

- **Operações**: listar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **listar**: `DataGrid` com a coluna `ID` em JetBrains Mono, números tabulares nas células e as cores da Petróleo — Tarefa: T023

Consultar, criar, editar e apagar não mudam nesta spec.

#### Revisão visual durante o desenvolvimento

- Cada tarefa de código confere bordas, espaçamentos, margens, padding e tipografia nas capturas de 390, 1366, 1920 e 2560 px, escuro e claro, pelo preview da porta 7646; tarefa sem superfície registra `Não aplicável` e o motivo.

#### APIs expostas

- Nenhuma nova nem alterada.

#### APIs externas utilizadas

- Nenhuma em tempo de execução. Os arquivos de fonte foram baixados uma vez do Google Fonts e entram no repositório.

#### Documentação das APIs consultadas

- Google Fonts `css2` API (dezembro de 2026): `unicode-range` de latin e latin-ext copiados para `fonts.css`.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: tokens lidos de `app.css` (contraste, matiz, papéis, raio), regras do bento (`fillCells`), créditos e licenças.
- **Integração/contrato**: tema padrão e modo sistema pela web montada (`web/tests/harness.tsx`), build da web com as quatro fontes e sem outra origem (`shared/tests/web-fonts.test.ts`).
- **BDD/aceite**: o Gherkin da seção 6 orienta cada caso; nenhum `.feature` é criado.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: as jornadas de `web/e2e/` (`bun run web/e2e/run.ts`) no fechamento.
- **Verificação manual**: leitura das capturas de `shots-0047/final/`, porque contraste percebido, legibilidade dos gráficos e foco visível pedem olho.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 na seção 6 | caso `AC-001` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-001` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o @theme ainda tem os tokens claros da dev.68 | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-002, NFR-002, AC-002 | AC-002 na seção 6 | caso `AC-002` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-002` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o @theme declara o claro e existem prefers-color-scheme e :root[data-theme="dark"] | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-002, FR-003, AC-003 | AC-003 na seção 6 | caso `AC-003` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-003` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque applyTheme("system") remove o atributo em vez de resolver o tema | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-001, NFR-001, AC-004 | AC-004 na seção 6 | caso `AC-004` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-004` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque não há rule-strong nem chart-* no escuro | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-003, NFR-001, AC-005 | AC-005 na seção 6 | caso `AC-005` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-005` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque muted claro em 4,08:1 e sem rule-strong | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-001, FR-003, FR-006, AC-006 | AC-006 na seção 6 | caso `AC-006` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-006` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o bloco do claro não existe com esse seletor | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-004, NFR-002, AC-007 | AC-007 na seção 6 | caso `AC-007` em shared/tests/web-fonts.test.ts com marcador próprio `SPECSFY: SPEC-0047 AC-007` | `bun test shared/tests/web-build.test.ts` saída 1, 0 pass e 2 fail em 2026-12-08; falha porque o build copia só Inter latin e Manrope | `bun test shared/tests/web-fonts.test.ts` saída 0, 2 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-004, NFR-002, AC-008 | AC-008 na seção 6 | caso `AC-008` em shared/tests/web-fonts.test.ts com marcador próprio `SPECSFY: SPEC-0047 AC-008` | `bun test shared/tests/web-build.test.ts` saída 1, 0 pass e 2 fail em 2026-12-08; falha porque fonts.css tem duas URLs | `bun test shared/tests/web-fonts.test.ts` saída 0, 2 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-004, NFR-003, AC-009 | AC-009 na seção 6 | caso `AC-009` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-009` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque faltam as licenças OFL de Inter e JetBrains Mono e os créditos | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-005, NFR-003, AC-010 | AC-010 na seção 6 | caso `AC-010` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-010` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque --font-mono é ui-monospace | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-006, NFR-001, AC-011 | AC-011 na seção 6 | caso `AC-011` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-011` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque os papéis rule-strong, *-line e chart-* não existem | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-006, FR-007, NFR-002, AC-012 | AC-012 na seção 6 | caso `AC-012` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-012` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque há hex fora dos blocos de token e side-* em três blocos | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-007, FR-005, AC-013 | AC-013 na seção 6 | caso `AC-013` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-013` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque --radius-sm é 4px | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-008, FR-002, NFR-002, AC-014 | AC-014 na seção 6 | caso `AC-014` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-014` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque veil-mark é #00B4FC | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-009, NFR-003, AC-015 | AC-015 na seção 6 | caso `AC-015` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-015` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o rótulo das células pequenas tem truncate | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-009, FR-007, AC-016 | AC-016 na seção 6 | caso `AC-016` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-016` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque fillCells não existe | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-003, NFR-003, FR-008, AC-017 | AC-017 na seção 6 | caso `AC-017` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-017` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque os documentos citam Manrope e não citam JetBrains Mono | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-005, FR-004, AC-018 | AC-018 na seção 6 | caso `AC-018` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-018` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque três font-extrabold em AppSidebar, PageHeader e BrandPanel | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-008, NFR-003, AC-019 | AC-019 na seção 6 | caso `AC-019` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-019` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque BrandPanel usa font-extrabold | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-009, NFR-002, AC-020 | AC-020 na seção 6 | caso `AC-020` em web/tests/palette.test.tsx com marcador próprio `SPECSFY: SPEC-0047 AC-020` | `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o bento ignora as colunas e deixa 14 unidades em 8 colunas | `bun test web/tests/palette.test.tsx` saída 0, 18 pass, em 2026-12-08 | Regressão em `bun run validate` |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-014, AC-019 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| US-002 | AC-007, AC-008, AC-009, AC-010, AC-018 | Integração | `bun test shared/tests/web-fonts.test.ts` e `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| US-003 | AC-011, AC-012, AC-013, AC-015, AC-016, AC-017, AC-020 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| FR-001 | AC-001, AC-004, AC-006 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| FR-002 | AC-002, AC-003, AC-014 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| FR-003 | AC-003, AC-005, AC-006 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| FR-004 | AC-007, AC-008, AC-009, AC-018 | Integração | `bun test shared/tests/web-fonts.test.ts` e `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| FR-005 | AC-010, AC-013, AC-018 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| FR-006 | AC-006, AC-011, AC-012 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| FR-007 | AC-012, AC-013, AC-016 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| FR-008 | AC-014, AC-017, AC-019 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| FR-009 | AC-015, AC-016, AC-020 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| NFR-001 | AC-001, AC-004, AC-005, AC-011 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| NFR-002 | AC-002, AC-007, AC-008, AC-012, AC-014, AC-020 | Integração | `bun test web/tests/palette.test.tsx` e `bun test shared/tests/web-fonts.test.ts` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |
| NFR-003 | AC-009, AC-010, AC-015, AC-017, AC-019 | Integração | `bun test web/tests/palette.test.tsx` | Passou em 2026-12-08: `bun test web/tests` 272 pass e `bun run validate` 1387 pass, 0 fail |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed, 2026-12-08: `gate spec` sem erros nem avisos, 20 AC; `gate findings` sem pendência.
- **Comando**: `specsfy gate spec 47 --project . --allow-draft` e `specsfy gate findings 47 --project .`
- **Contagens**: US 3, FR 9, NFR 3, AC 20.
- **Achados**: nenhum achado.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-08: `gate tasks`, `gate evidence` e `gate trace` passaram (35 IDs cobertos, sem marcador órfão); RED de 20 casos: 0 pass e 18 fail em `web/tests/palette.test.tsx`, 0 pass e 2 fail em `shared/tests/web-fonts.test.ts`.
- **Comando**: `specsfy gate tasks 47 --project .`, `specsfy gate evidence 47 --project .` e `specsfy gate trace 47 --project .`
- **Achados**: nenhum achado.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-08, aprovado pelo orquestrador depois de olhar as capturas finais, revisar o diff e rodar `bun run validate`, `bun run docs:coverage` e `bun run ebook:verify`. Antes: Pending
- **Comando**: `specsfy gate spec|tasks|trace|acceptance|findings 47 --project .` e `specsfy gate evidence 47 --delivery --project .`
- **Achados**: Pending. O Delivery Gate fica `Pending` por ordem do brief do lote, até a revisão do orquestrador.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o @theme ainda tem os tokens claros da dev.68.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001","NFR-001"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-002, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o @theme declara o claro e existem prefers-color-scheme e :root[data-theme="dark"].
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-002","NFR-002"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-003, US-001, FR-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-002, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque applyTheme("system") remove o atributo em vez de resolver o tema.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-002","FR-003"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-004, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, FR-001, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque não há rule-strong nem chart-* no escuro.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-001","NFR-001"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-001] Derivar do AC-005 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-005, US-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-001, FR-003, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque muted claro em 4,08:1 e sem rule-strong.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-001","FR-003","NFR-001"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-001] Derivar do AC-006 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-006, US-001, FR-001, FR-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-001, FR-001, FR-003, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o bloco do claro não existe com esse seletor.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-001","FR-001","FR-003","FR-006"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-002] Derivar do AC-007 um caso `bun test` falhando em shared/tests/web-fonts.test.ts — Refs: AC-007, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-002, FR-004, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/web-fonts.test.ts` o caso com o marcador `SPECSFY: SPEC-0047 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/web-build.test.ts` saída 1, 0 pass e 2 fail em 2026-12-08; falha porque o build copia só Inter latin e Manrope.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-002","FR-004","NFR-002"],"files":["shared/tests/web-fonts.test.ts"],"commands":[{"run":"bun test shared/tests/web-fonts.test.ts","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-002] Derivar do AC-008 um caso `bun test` falhando em shared/tests/web-fonts.test.ts — Refs: AC-008, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-002, FR-004, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/web-fonts.test.ts` o caso com o marcador `SPECSFY: SPEC-0047 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/web-build.test.ts` saída 1, 0 pass e 2 fail em 2026-12-08; falha porque fonts.css tem duas URLs.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-002","FR-004","NFR-002"],"files":["shared/tests/web-fonts.test.ts"],"commands":[{"run":"bun test shared/tests/web-fonts.test.ts","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-002] Derivar do AC-009 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-009, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-002, FR-004, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque faltam as licenças OFL de Inter e JetBrains Mono e os créditos.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-002","FR-004","NFR-003"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-002] Derivar do AC-010 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-010, US-002, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-002, FR-005, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque --font-mono é ui-monospace.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-002","FR-005","NFR-003"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-003] Derivar do AC-011 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-011, US-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-003, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque os papéis rule-strong, *-line e chart-* não existem.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-003","FR-006","NFR-001"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-003] Derivar do AC-012 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-012, US-003, FR-006, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-003, FR-006, FR-007, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque há hex fora dos blocos de token e side-* em três blocos.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-003","FR-006","FR-007","NFR-002"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-003] Derivar do AC-013 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-013, US-003, FR-007, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-003, FR-007, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque --radius-sm é 4px.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-003","FR-007","FR-005"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-001] Derivar do AC-014 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-014, US-001, FR-008, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-001, FR-008, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque veil-mark é #00B4FC.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-001","FR-008","FR-002","NFR-002"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-003] Derivar do AC-015 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-015, US-003, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-003, FR-009, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o rótulo das células pequenas tem truncate.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-003","FR-009","NFR-003"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-003] Derivar do AC-016 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-016, US-003, FR-009, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-003, FR-009, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque fillCells não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-003","FR-009","FR-007"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-003] Derivar do AC-017 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-017, US-003, NFR-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-003, NFR-003, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque os documentos citam Manrope e não citam JetBrains Mono.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-003","NFR-003","FR-008"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-002] Derivar do AC-018 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-018, US-002, FR-005, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-002, FR-005, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque três font-extrabold em AppSidebar, PageHeader e BrandPanel.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-002","FR-005","FR-004"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-001] Derivar do AC-019 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-019, US-001, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-001, FR-008, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque BrandPanel usa font-extrabold.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-001","FR-008","NFR-003"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-003] Derivar do AC-020 um caso `bun test` falhando em web/tests/palette.test.tsx — Refs: AC-020, US-003, FR-009, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-003, FR-009, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/palette.test.tsx` o caso com o marcador `SPECSFY: SPEC-0047 AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/palette.test.tsx` saída 1, 0 pass e 18 fail em 2026-12-08; falha porque o bento ignora as colunas e deixa 14 unidades em 8 colunas.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-020 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-003","FR-009","NFR-002"],"files":["web/tests/palette.test.tsx"],"commands":[{"run":"bun test web/tests/palette.test.tsx","exit":1}]} -->

#### Fase 2 — Sistema

- [x] T021 [CODE] [US-001] Aplicar a paleta Petróleo e o escuro como padrão em web/src/styles/app.css (um bloco por tema, papéis novos, raio) e o modo sistema em web/src/lib/theme.ts — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-011, AC-013, FR-001, FR-002, FR-003, FR-006, FR-007, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T011, T013
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Aplicar a paleta Petróleo e o escuro como padrão em web/src/styles/app.css (um bloco por tema, papéis novos, raio) e o modo sistema em web/src/lib/theme.ts.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: dois blocos de token (`@theme` escuro, `:root[data-theme="light"]` claro), sem `prefers-color-scheme` nem bloco escuro duplicado; `applyTheme("system")` grava o modo do navegador e acompanha a troca; contraste medido em DESIGNSYSTEM.MD (muted claro 5,83:1 sobre paper, rule-strong 3,26:1 e 3,88:1).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o Painel, uma tabela e um formulário nos dois temas pelo preview da porta 7646, escuro e claro. Conferido nas capturas de `shots-0047/final/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-011","AC-013","FR-001","FR-002","FR-003","FR-006","FR-007","NFR-001"],"files":["web/src/styles/app.css","web/src/lib/theme.ts"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

- [x] T022 [CODE] [US-002] Embutir Inter e JetBrains Mono (latin e latin-ext) em brand/fonts/ com as licenças OFL, declarar em web/src/styles/fonts.css, copiar em scripts/build-web.ts, tirar a Manrope e registrar os créditos em shared/core/app/manifest.ts — Refs: AC-007, AC-008, AC-009, AC-010, AC-018, FR-004, FR-005, NFR-002 — Depends: T007, T008, T009, T010, T018
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Embutir Inter e JetBrains Mono (latin e latin-ext) em brand/fonts/ com as licenças OFL, declarar em web/src/styles/fonts.css, copiar em scripts/build-web.ts, tirar a Manrope e registrar os créditos em shared/core/app/manifest.ts.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: quatro woff2 (Inter 48.256 + 85.068 bytes, JetBrains Mono 31.432 + 11.624 bytes) com unicode-range do Google Fonts; OFL-JetBrainsMono.txt criada; créditos Inter e JetBrains Mono no manifest e no `about.gen.json`; Manrope fora do build (DEC-008); `shared/tests/web-fonts.test.ts` 2 pass.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de títulos, números e comandos no Painel e no Inventário pelo preview da porta 7646, escuro e claro. Conferido nas capturas de `shots-0047/final/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-007","AC-008","AC-009","AC-010","AC-018","FR-004","FR-005","NFR-002"],"files":["brand/fonts/fonts.css","web/src/styles/fonts.css","scripts/build-web.ts","shared/core/app/manifest.ts"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

- [x] T023 [CODE] [US-003] Trocar nos componentes de web/src os valores à mão pelos papéis (bordas de estado, borda de controle, séries de gráfico, raio, pesos, mono nos dados e no `DataGrid` com a coluna ID) — Refs: AC-010, AC-011, AC-012, AC-013, AC-018, FR-005, FR-006, FR-007, NFR-002 — Depends: T010, T011, T012, T013, T018, T021
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Trocar nos componentes de web/src os valores à mão pelos papéis (bordas de estado, borda de controle, séries de gráfico, raio, pesos, mono nos dados e no `DataGrid` com a coluna ID).
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: bordas `*-line` nos estados, `rule-strong` em campo, select, Switch, Segmented e botão de contorno; `chart-1` e `chart-grid` nos gráficos; `text-code` e `tracking-pin` no lugar de valores à mão; `font-extrabold` fora; figuras em `num` com JetBrains Mono; `cn` com `extendTailwindMerge` para `text-figure` e `text-code`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de estados, campos e gráficos em todas as visões pelo preview da porta 7646, escuro e claro. Conferido nas capturas de `shots-0047/final/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-010","AC-011","AC-012","AC-013","AC-018","FR-005","FR-006","FR-007","NFR-002"],"files":["web/src/components","web/src/features","web/src/modules"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

#### Fase 3 — Telas

- [x] T024 [CODE] [US-001] Levar a paleta e as fontes a /login e /setup pelos tokens veil-*, grid e glow em web/src/styles/app.css e o peso do nome em web/src/components/auth/BrandPanel.tsx, sem mudar a grade nem os controles — Refs: AC-014, AC-019, FR-008, FR-002, NFR-002 — Depends: T014, T019, T021
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Levar a paleta e as fontes a /login e /setup pelos tokens veil-*, grid e glow em web/src/styles/app.css e o peso do nome em web/src/components/auth/BrandPanel.tsx, sem mudar a grade nem os controles.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: `veil-*` no preto da barra lateral e no menta do acento, borda dos campos em `rule-strong`, terminal do painel com `tracking-tight` para caber em uma linha; grade 2fr/3fr, coluna de 25rem e controles de 40 px sem mudança.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as duas telas de entrada em 390, 1366 e 1920 px pelo preview da porta 7646, escuro e claro. Conferido nas capturas de `shots-0047/final/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-014","AC-019","FR-008","FR-002","NFR-002"],"files":["web/src/styles/app.css","web/src/components/auth/BrandPanel.tsx"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

- [x] T025 [CODE] [US-003] Retocar o bento em web/src/features/dashboard/ModuleBento.tsx: rótulo inteiro nas células pequenas e preenchimento da grade — Refs: AC-015, AC-016, AC-020, FR-009, FR-007, NFR-003 — Depends: T015, T016, T020
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Retocar o bento em web/src/features/dashboard/ModuleBento.tsx: rótulo inteiro nas células pequenas e preenchimento da grade.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: `fillCells` alarga as últimas células pequenas com fatos até fechar a linha (14 → 16 unidades em 8 colunas); colunas lidas da grade por ResizeObserver; rótulo sobre o valor, estado em símbolo e cor e frase inteira nas células 1 × 1; espaço `gap-gutter`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o bento em 1366, 1920 e 2560 px pelo preview da porta 7646, escuro e claro. Conferido nas capturas de `shots-0047/final/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-015","AC-016","AC-020","FR-009","FR-007","NFR-003"],"files":["web/src/features/dashboard/ModuleBento.tsx"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

#### Fase final — Qualidade

- [x] T026 [CODE] [US-001] Ajustar ao contrato novo os testes das specs 0033, 0037, 0041 e 0044 em web/tests/shell.test.tsx, web/tests/redesign.test.tsx, web/tests/auth-alive.test.tsx e shared/tests/web-build.test.ts — Refs: AC-002, AC-007, FR-002, FR-004 — Depends: T021, T022
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Ajustar ao contrato novo os testes das specs 0033, 0037, 0041 e 0044 em web/tests/shell.test.tsx, web/tests/redesign.test.tsx, web/tests/auth-alive.test.tsx e shared/tests/web-build.test.ts.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: shell, redesign, refine, auth-alive, inline-code, views e web-build ajustados ao escuro no `@theme` e às quatro fontes (DEC-004); `bun test web/tests` 272 pass.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (testes, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-002","AC-007","FR-002","FR-004"],"files":["web/tests/shell.test.tsx","web/tests/redesign.test.tsx","web/tests/auth-alive.test.tsx","shared/tests/web-fonts.test.ts"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

- [x] T027 [CODE] [US-003] Atualizar DESIGNSYSTEM.MD, INTERFACE.md, VIEWSPEC.md, os viewspecs e o carimbo da Hallmark em web/src/styles/app.css — Refs: AC-017, NFR-003, FR-008 — Depends: T017, T021, T022, T023
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar DESIGNSYSTEM.MD, INTERFACE.md, VIEWSPEC.md, os viewspecs e o carimbo da Hallmark em web/src/styles/app.css.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: DESIGNSYSTEM.MD 3.0.0 com a paleta, o contraste medido e a exceção de 2026-12-08; INTERFACE.md, VIEWSPEC.md, viewspecs 0003, 0004 e 0017, brand/typography/README.md e o carimbo da spec 0047 nas primeiras linhas de app.css.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (testes, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-017","NFR-003","FR-008"],"files":["DESIGNSYSTEM.MD","INTERFACE.md","VIEWSPEC.md","web/src/styles/app.css"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

- [x] T028 [CODE] [US-003] Sweep da Hallmark (sloplint --scope app --render) sobre web/src/styles/app.css e os componentes, revisão de acabamento independente e correções — Refs: AC-012, AC-017, NFR-001, NFR-003 — Depends: T021, T022, T023, T024, T025
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Sweep da Hallmark (sloplint --scope app --render) sobre web/src/styles/app.css e os componentes, revisão de acabamento independente e correções.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: sloplint `--scope app` 0 FAIL, 0 REFLEX, 0 WARN em CSS e componentes, renderizado em /, /inventory, /settings, /login e /setup; revisão de acabamento por subagente (fix): 7 achados, 6 corrigidos e 1 respondido; 168 capturas e 24 pranchas em shots-0047/final.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de todas as visões nos dois temas pelo preview da porta 7646, escuro e claro. Conferido nas capturas de `shots-0047/final/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-012","AC-017","NFR-001","NFR-003"],"files":["web/src/styles/app.css"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

- [x] T029 [CODE] [US-002] Refazer as capturas de docs/images/web/ no tema escuro e atualizar os manuais que descrevem cor, tema ou fontes — Refs: AC-009, AC-017, NFR-003 — Depends: T027
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Refazer as capturas de docs/images/web/ no tema escuro e atualizar os manuais que descrevem cor, tema ou fontes.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: seis PNG indexados 1366 × 768 no escuro com dados de exemplo; capítulo 12 do guia com o tema escuro padrão, o modo sistema e as fontes; `service-docs-chapter.test.ts` 12 pass. `bun run ebook:verify` reprova porque `ebook/build.json` guarda o hash das fontes antigas: regenerar exige gravar em `ebook/`, fora do lote.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as seis capturas do guia em 1366 × 768 pelo preview da porta 7646, escuro e claro. Conferido nas capturas de `shots-0047/final/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-009","AC-017","NFR-003"],"files":["docs/images/web","docs/user/12-servico-web-api-e-mcp.md"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

- [x] T030 [CODE] [US-001] Regressão e evidência em specs/in-progress/0047-web-palette-petroleo/spec.md: bun run validate, docs:coverage, screenshots, markdownlint, e2e da web, bundle e gates — Refs: AC-001, AC-007, AC-017, NFR-001, NFR-002, NFR-003 — Depends: T021, T022, T023, T024, T025, T026, T027, T028, T029
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Regressão e evidência em specs/in-progress/0047-web-palette-petroleo/spec.md: bun run validate, docs:coverage, screenshots, markdownlint, e2e da web, bundle e gates.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: `bun run validate` 1387 pass e 0 fail; `docs:coverage` 100%; `screenshots` 360 inalteradas; markdownlint limpo; e2e da web 246 pass; bundle 237,0 KB com gzip (antes 233,4); binário 143.394.992 bytes (antes 143.288.496).
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (testes, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-001","AC-007","AC-017","NFR-001","NFR-002","NFR-003"],"files":["specs/completed/0047-web-palette-petroleo/spec.md"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T020 (RED) → T021 (tokens e tema) → T022 (fontes) → T023 (componentes) → T024 (entrada) → T025 (bento) → T026 (testes antigos) → T027 (documentos de interface) → T028 (sweep) → T029 (manuais e capturas) → T030 (regressão).
- Tarefas paralelas: T001 a T020. As tarefas de código são sequenciais: um só agente escreve.
- Estratégia de MVP: T021 e T022 já entregam a paleta, o escuro padrão e as fontes; as demais completam o sistema.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Nenhuma biblioteca nova. Arquivos de fonte do Google Fonts (OFL 1.1) no repositório.

#### Riscos

- Binário maior → só woff2 variáveis, latin e latin-ext; peso conferido na regressão (até 180 KB de fontes).
- Menta perto do ok → ok em h 140, com teste de distância de matiz (AC-006).
- Testes antigos presos ao claro no `@theme` → atualizados ao contrato novo na mesma spec (T026, DEC-004).
- Claro com contraste baixo depois da derivação → todos os pares medidos por teste (AC-005).

#### Suposições

- O português cabe no latin; o latin-ext só baixa quando a página pede um caractere dele.

### 17. Decisões

- **DEC-001**: Direção C · Petróleo, escolhida pelo Luiz entre as três do lote J (A · Console, B · Grafite mono, C · Petróleo), registrada pelo orquestrador no brief do lote K em 08/12/2026. Os tokens são os de `DIRECOES.md`, seção "C · Petróleo", com o hex equivalente no CSS.
- **DEC-002**: O escuro é o tema padrão. O `@theme` declara o escuro, que vale sem atributo e sem JavaScript (primeira pintura escura); o claro fica em `:root[data-theme="light"]`. O modo sistema é resolvido no JavaScript, que grava `data-theme` com o tema do navegador e acompanha a troca, para não manter dois blocos iguais por `prefers-color-scheme`.
- **DEC-003**: Fontes embutidas, não do CDN do Google: a CSP fica `'self'`, a web abre em máquina sem saída e não manda o IP de quem acessa para fora. Custo: o binário cresce o peso dos woff2.
- **DEC-004**: Testes das specs 0033 (AC-009, AC-016), 0037 (AC-015), 0041 (AC-001) e 0044 (AC-021) liam o claro no `@theme`, o escuro em `:root[data-theme="dark"]` e duas fontes no build. Eles passam a ler o escuro no `@theme`, o claro em `:root[data-theme="light"]` e quatro fontes, sem afrouxar o que verificam.
- **DEC-005**: Bento: as células pequenas deixam de cortar o rótulo (cada rótulo fica sobre o seu valor, o estado vira símbolo e cor com a palavra para o leitor de tela, e a frase do módulo sem fatos aparece inteira); quando a soma das unidades não fecha as linhas da grade, células pequenas com fatos, do fim para o começo, ganham 2 × 1. Nenhum fato sai e a ordem das teclas fica.
- **DEC-006**: Ficam de fora, com motivo: aposentar `paper-2` e `paper-3` (27 usos, muda a hierarquia de cada tela), a escala de 14 px (muda as alturas e as metas das specs 0040, 0041 e 0046), `--row-h`, `--control-h` e `overlay` (sem uso que peça a troca agora) e o estado `info` (nenhuma tela mostra estado informativo). Os valores de `paper-2` e `paper-3` seguem os degraus da Petróleo.
- **DEC-007**: A TUI não muda: a cor dela vem dos slots ANSI do terminal.
- **DEC-008**: A Manrope sai do binário e da web, mas os arquivos e a licença ficam em `brand/fonts/` porque o logotipo editável da marca (`brand/logo/*.svg`) e o ebook ainda a usam; a web não carrega nenhum desses arquivos.
- **DEC-009**: O `warn` do claro foi do matiz 62 para o 68 (`#955900`, 5,29:1 sobre `paper`) para manter 35° de distância do `error`; os números medidos estão na seção do design system.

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
