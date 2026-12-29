# Especificação integrada: Adoção completa do Specsfy v2: verify verde, Storybook e mockup das telas

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0082 |
| Slug | 0082-specsfy-v2-full-adoption |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-18 |
| Effort rationale | Toca 22 specs antigas, a configuração do Storybook com histórias para os componentes da web e um mockup Inertia que embrulha uma SPA que não é Inertia. |
| ClickUp Task | 17tr6jhkent |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: ferramentas de desenvolvimento (Storybook e mockup das telas da web), sem tela nova no produto |
| Atualizada em | 2026-12-18 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Pedido do Luiz em 18/12/2026: "voce debe migrar tudo desse projeto para o specsfy v2", "inclusive deve criar as telas, storybook etc. quero que tenha suporte a todos os recursos do specsfy v2" (captura `specs/inbox/processed/2026-12-18-030751-migrar-o-setupvibe-para-todos-os-recursos-do-specsfy-v2.md`).

O SetupVibe já tem `project.json`, `agents.json`, `changelog.json` e um `spec.json` por spec, mas:

- `specsfy verify` reprova 60 verificações em 22 specs concluídas (0033 a 0081): evidência que cita arquivo renomeado, research não indexado, AC sem marcador `SPECSFY:` nos testes, contagens de tarefas e duas specs com cabeçalho fora do contrato;
- faltavam as skills novas do framework (`specsfy-bug-report`, `specsfy-bug-fix`, `mvpfy*` e outras);
- `agents.json` deixava todo papel com o agente que estivesse rodando;
- `changelog.json` parava na `2.0.0-dev.49` e o `CHANGELOG.md` não tinha os marcadores;
- não há Storybook nem mockup: `specsfy storybook scan` e `specsfy mockup check` não têm o que ler, e o painel do Specsfy não mostra as telas.

#### Resultado desejado

Todo recurso do Specsfy v2 funciona no SetupVibe: `verify` sem falhas, skills e agentes por papel, changelog e linha do tempo completos, tempo registrado pelas tarefas, o Storybook dos componentes da web com aprovação e o mockup de cada tela da web servido pelo `specsfy serve`, com variantes `default`, `empty` e `error` e aprovação gravada.

#### Métricas de sucesso

- `specsfy verify --project setupvibe` termina com `PASSED`.
- `specsfy storybook scan` lista todos os componentes de `web/src/components/` com história e estado `approved`.
- `specsfy mockup check` sem erro, uma rota por tela da web, e `specsfy gate mockup 0082` aprovado.
- `specsfy changelog check` e `specsfy migrate v2 --check` sem divergência.

### 2. Research e esclarecimentos

#### Researchs executados

- `specsfy --help`, `--skill reference` e o código de `specsfy-cli/src/domain/v2/mockup.ts` (0.42.2): as páginas do mockup ficam fixas em `resources/js/pages/`; `componentsDir` e `storybookDir` vêm de `.specsfy/storybook.json`.
- `specsfy migrate v2 --check`: 88 itens atuais, nada a criar.
- `specsfy update`: grava as skills novas e também copia pastas reais em `.claude/skills/`, contra a regra de links do `AGENTS.md`; os 65 casos voltaram a ser links relativos.
- `specsfy changelog import --force`: transforma os separadores `---` da v1 em itens `- ---`; a importação sem as linhas `---` sai limpa (129 versões, 900 itens, markdownlint sem erro).
- O passo da release em `.github/workflows/v2.yml` lia as notas por `## [v2.0.0-dev.N]` e parava em `---`; o formato do Specsfy é `## [2.0.0-dev.N]`.

#### Fontes e contexto consultados

`web/dev/preview.ts` (spec 0033 do SetupVibe: servidor de prévia com API simulada) e `web/tests/modules/fixtures.ts` (dados de exemplo dos módulos), que servem de fonte dos dados do mockup.

#### Documentação consultada

`V2.md` (seção Specs), `AGENTS.md`, `.specsfy/Spec.md`.

#### Artefatos de pesquisa armazenados

- `research/specsfy-v2-recursos.md`: comandos do Specsfy v2 conferidos e o estado encontrado em 18/12/2026.

#### Dúvidas respondidas

- Fluxo: continua `classic`. A fase `backend` do `mockup-first` constrói um servidor Laravel pelo contrato do mockup, e o servidor do SetupVibe é o binário Bun; o mockup e o Storybook funcionam nos dois fluxos.
- Ordem: depois da `v2.0.0-dev.95` (escolha do Luiz em 18/12/2026).
- Tempo: as specs antigas mantêm o que já está em `time.json`; o tempo real delas está no ClickUp. Da 0082 em diante o tempo entra pelas tarefas (`time.autoTrack`).

#### Dúvidas abertas

Nenhuma.

### 3. Escopo e atores

#### Incluído

- Skills do framework atualizadas, com `.claude/skills/<nome>` sempre link relativo.
- `agents.json`: orquestrador, especificação e revisão no Claude Code `claude-opus-5-5` medium; código, interface, documentação e testes no Antigravity `gemini-4-neon-medium` medium.
- `changelog.json` importado de todo o `CHANGELOG.md`, com os marcadores; o passo da release lê os dois formatos de título.
- `verify` verde: correção dos registros das 22 specs, sem mudar comportamento do produto.
- Storybook (React, Vite e Tailwind) com `componentsDir` `web/src/components`, histórias mínimas por componente e aprovação.
- Mockup: kit do `specsfy mockup init`, uma página Inertia em `resources/js/pages/` por tela da web que renderiza o componente real da tela com os dados de `mockup/data/` (vindos dos fixtures), variantes `default`, `empty` e `error`, aprovação gravada.
- `specsfy serve` sobe painel, mockup e Storybook pelo `.specsfy/servers.json`.
- Documentação de desenvolvimento (`V2.md`, `CONTRIBUTING.md`) com os comandos.

#### Fora de escopo

- Trocar a web do SetupVibe para Inertia ou Laravel.
- Fase `backend` e `compare` (exigem servidor Inertia).
- Importar o histórico de tempo do ClickUp para `time.json`.

#### Atores

Mantenedor do SetupVibe e agentes (Claude Code, Codex, agy, OpenCode) que trabalham no repositório.

### 4. Princípios e restrições do projeto

Nenhum JSON de `.specsfy/` é editado à mão; tudo passa pelo CLI. O binário do SetupVibe não muda de tamanho nem de comportamento: Storybook, mockup e as páginas de `resources/js/` ficam fora do build da web e do binário. `bun run validate` continua verde.

### 5. Histórias de usuário

#### US-001 — Projeto conferido pelo Specsfy (P1)

Como mantenedor, quero `specsfy verify` verde, para que o painel e os gates mostrem o estado real.

#### US-002 — Componentes no Storybook (P1)

Como quem muda a interface, quero ver e aprovar cada componente da web em seus estados, sem subir o serviço.

#### US-003 — Telas no mockup (P1)

Como quem revisa a web, quero abrir cada tela com dados de exemplo e alternar entre normal, vazio e erro, e deixar sugestões pela barra do mockup.

### 6. Cenários BDD de aceite

#### AC-001 — Verify verde

**Cobre**: US-001, FR-001, FR-006

```gherkin
@US-001 @FR-001 @FR-006 @AC-001
Feature: Verify verde

  Scenario: Verify verde
    Given o repositório na branch v2 com as correções da spec 0082
    When rodo specsfy verify --project .
    Then o resultado é PASSED
    And nenhuma linha FAILED aparece
```

#### AC-002 — Histórias de todos os componentes

**Cobre**: US-002, FR-002, FR-003, NFR-003

```gherkin
@US-002 @FR-002 @FR-003 @NFR-003 @AC-002
Feature: Histórias de todos os componentes

  Scenario: Histórias de todos os componentes
    Given o Storybook configurado com componentsDir web/src/components
    When rodo specsfy storybook scan --json
    Then todo componente tem história
    And nenhum componente aparece como no-story
    And as histórias usam só os fixtures, sem rede
```

#### AC-003 — Build do Storybook

**Cobre**: US-002, FR-002, FR-003, FR-005, NFR-001

```gherkin
@US-002 @FR-002 @FR-003 @FR-005 @NFR-001 @AC-003
Feature: Build do Storybook

  Scenario: Build do Storybook
    Given as histórias escritas
    When rodo o script storybook:build
    Then o build termina sem erro
    And a saída fica fora de dist/ da web e do binário
```

#### AC-004 — Rotas do mockup

**Cobre**: US-003, FR-004, FR-005, NFR-002, NFR-003

```gherkin
@US-003 @FR-004 @FR-005 @NFR-002 @NFR-003 @AC-004
Feature: Rotas do mockup

  Scenario: Rotas do mockup
    Given o kit do mockup instalado
    When rodo specsfy mockup check
    Then não há erro
    And specsfy mockup routes lista uma rota por tela da web
    And cada página compõe o componente real da tela com os dados dos fixtures
```

#### AC-005 — Variantes do mockup

**Cobre**: US-003, FR-004, NFR-002, NFR-003

```gherkin
@US-003 @FR-004 @NFR-002 @NFR-003 @AC-005
Feature: Variantes do mockup

  Scenario: Variantes do mockup
    Given as rotas do mockup ligadas à spec 0082
    When rodo specsfy gate mockup 0082
    Then toda rota declara as variantes default, empty e error
    And o gate aprova
```

#### AC-006 — Produto intacto

**Cobre**: US-001, FR-001, FR-006, NFR-001

```gherkin
@US-001 @FR-001 @FR-006 @NFR-001 @AC-006
Feature: Produto intacto

  Scenario: Produto intacto
    Given as mudanças da spec 0082
    When rodo bun run validate e bun run docs:coverage
    Then os dois passam
    And o binário não inclui .storybook/, mockup/ nem resources/js/
```

#### AC-007 — Changelog

**Cobre**: US-001, FR-001, FR-006

```gherkin
@US-001 @FR-001 @FR-006 @AC-007
Feature: Changelog

  Scenario: Changelog
    Given o changelog.json importado
    When rodo specsfy changelog check e o markdownlint em CHANGELOG.md
    Then os dois passam
    And o passo da release extrai as notas de "## [2.0.0-dev.N]" e de "## [v2.0.0-dev.N]"
```

#### AC-008 — Aprovação do Storybook

**Cobre**: US-002, FR-002, FR-003

```gherkin
@US-002 @FR-002 @FR-003 @AC-008
Feature: Aprovação do Storybook

  Scenario: Aprovação do Storybook
    Given as histórias revisadas
    When aprovo os componentes com specsfy storybook approve
    Then storybook scan mostra todos como approved
    And specsfy gate storybook 0082 aprova
```

#### AC-009 — Servidores do projeto

**Cobre**: US-003, FR-004, FR-005, NFR-002

```gherkin
@US-003 @FR-004 @FR-005 @NFR-002 @AC-009
Feature: Servidores do projeto

  Scenario: Servidores do projeto
    Given .specsfy/servers.json com os comandos do mockup e do Storybook
    When rodo specsfy serve
    Then o painel, o mockup e o Storybook respondem
    And a barra do mockup aceita sugestões gravadas em feedback
```

#### AC-010 — Aprovação do mockup e documentação

**Cobre**: US-003, FR-005, FR-006, NFR-001

```gherkin
@US-003 @FR-005 @FR-006 @NFR-001 @AC-010
Feature: Aprovação do mockup e documentação

  Scenario: Aprovação do mockup e documentação
    Given o mockup revisado
    When rodo specsfy mockup approve
    Then project.json registra mockup.approvedAt
    And V2.md e CONTRIBUTING.md descrevem os comandos do Storybook e do mockup
```

### 7. Requisitos

#### Funcionais

- **FR-001**: correção dos registros de evidência, research, rastreabilidade e cabeçalho das specs 0033 a 0081 apontadas pelo `verify`.
- **FR-002**: Storybook configurado por `specsfy storybook init`, com `.specsfy/storybook.json` apontando `web/src/components`.
- **FR-003**: histórias com os nomes mínimos (`Default`, `Empty`, `Loading`, `Error`, quando o componente tem esses estados).
- **FR-004**: mockup com páginas em `resources/js/pages/`, dados em `mockup/data/` e rotas em `mockup/routes.json`.
- **FR-005**: `.specsfy/servers.json` com os comandos do mockup e do Storybook.
- **FR-006**: documentação de desenvolvimento dos comandos.

#### Não funcionais

- **NFR-001**: nada do Storybook e do mockup entra no binário nem no `dist/` da web. **Verificação**: teste de adoção (T001) e `bun run validate`.
- **NFR-002**: as páginas do mockup reusam os componentes reais, sem cópia de tela. **Verificação**: teste do mockup (T003) confere os imports.
- **NFR-003**: as histórias e os dados do mockup usam os fixtures existentes, sem rede. **Verificação**: testes T002 e T003 procuram fetch e URLs nos arquivos.

#### Erros e casos-limite

- Componente que depende de contexto (tema, i18n, sessão) recebe o provedor no `preview.tsx` ou no decorator da história.
- Tela que lê a API pelo hook do módulo recebe os dados por props na página do mockup; quando o componente só lê pelo hook, a página injeta o cliente simulado já usado em `web/tests`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Nenhum instalado; o lote de interface segue `designfy-components` e o lote de mockup segue a documentação do `specsfy mockup`.

#### Contexto existente

Web em React 19, Vite e Tailwind em `web/` (componentes em `web/src/components/`, telas em `web/src/features/` e `web/src/modules/`), testes em `web/tests/` com fixtures, prévia em `web/dev/preview.ts`.

#### Arquitetura e módulos

- Lote L2 (agy): `verify` verde.
- Lote L3 (agy): Storybook.
- Lote L4 (agy): mockup.
- Lote L5 (orquestrador): aprovações, documentação, validação, release.

#### Migrations

Não se aplica.

#### Models

Não se aplica.

#### Controllers e casos de uso

Não se aplica.

#### Views e experiência

Páginas do mockup em `resources/js/pages/<tela>.tsx`, cada uma compondo o componente real da tela.

#### Queries e repositórios

Não se aplica.

#### Jobs e processamento assíncrono

Não se aplica.

#### Estrutura de arquivos

`.storybook/`, `web/src/components/**/*.stories.tsx`, `resources/js/`, `mockup/`, `.specsfy/storybook.json`, `.specsfy/servers.json`.

### 9. Modelo de dados

#### Entidades

Não se aplica.

#### Estados e transições

Não se aplica.

#### Migração e retenção

Não se aplica.

### 10. Interfaces e contratos

#### Interface para pessoas

Ferramentas de desenvolvimento: Storybook e mockup. Nenhuma tela do produto muda.

#### Stack e convenções de interface

React, Tailwind e shadcn/ui já usados em `web/`; tema e idioma pelos provedores atuais.

#### Telas e responsabilidades

Uma rota do mockup por tela: primeira execução, login, painel, configurações, API e um módulo por pasta de `web/src/modules/` (about, docker, doctor, inventory, logs, machine, migrate, qemu, tailscale, users).

#### Fluxo de informação e navegação

No mockup, a pessoa abre o índice de rotas do `specsfy serve`, escolhe a tela e alterna a variante pela barra flutuante. No Storybook, navega pela árvore de componentes.

#### Menus e navegação principal

Não há menu novo no produto. A pessoa chega às telas pelo índice do mockup e pelos menus próprios do Storybook:

- **Menu**: índice de rotas do mockup — **Rótulo**: nome da tela (por exemplo Inventário) — **Destino**: a rota da tela em `mockup/routes.json`.
- **Menu**: árvore do Storybook — **Rótulo**: pasta e componente — **Destino**: a história do componente.
- **Menu**: barra flutuante do mockup — **Rótulo**: Variante — **Destino**: `default`, `empty` ou `error` da mesma rota.

#### Formulários e ações

Os formulários das telas aparecem com os dados de exemplo; as ações de escrita do mockup respondem pelo contrato de `mockup/routes.json`, sem rodar nada na máquina.

#### Composição e disposição

A mesma das telas reais, porque a página do mockup compõe o componente real.

#### Blocos React e componentes selecionados

Os componentes de `web/src/components/` (shadcn/ui e composições próprias), sem componente novo.

#### Estados e acessibilidade

Variantes `default`, `empty` e `error` por tela; histórias `Default`, `Empty`, `Loading` e `Error` quando o componente tem o estado.

#### Revisão visual durante o desenvolvimento

- Cada lote confere as histórias e as rotas renderizadas nos temas `night`, `day` e `terminal`, em 1440 px e 390 px, comparando bordas, espaçamentos, margens, padding e tipografia (família, peso, tamanho, altura de linha e quebra) com a web real servida por `web/dev/preview.ts`.
- O relatório do lote registra método, viewport, estados, achados e ajustes.

#### Contratos

`mockup/routes.json` validado por `specsfy mockup check`; `.specsfy/storybook.json` lido por `specsfy storybook scan`.

### 11. Estratégia TDD

Os gates do Specsfy são os testes desta spec: `verify`, `storybook scan`, `mockup check` e `gate mockup`. Um teste em `shared/tests/specsfy-adoption.test.ts` confere que o binário e o build da web não incluem `resources/js/`, `mockup/` e `.storybook/`.

### 12. Plano de testes e rastreabilidade

- T-01 (AC-001): `specsfy verify` `PASSED`.
- T-02 (AC-002): `storybook scan --json` sem `no-story`.
- T-03 (AC-003): `storybook:build` sem erro.
- T-04 (AC-004): `mockup check` sem erro.
- T-05 (AC-005): `gate mockup 0082`.
- T-06 (AC-006): `bun run validate` e `docs:coverage`.
- T-07 (AC-007): `changelog check`, markdownlint e o `awk` da release.
- T-08 (AC-008): `gate storybook 0082`.
- T-09 (AC-009): `specsfy servers list` com os três servidores no ar.
- T-10 (AC-010): `project show` com `mockup.approvedAt` e a leitura dos manuais.

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001, FR-001, FR-006, NFR-001 | AC-001 | Contrato | `shared/tests/specsfy-adoption.test.ts`; `specsfy verify --project .` | Passed: verify PASSED (2026-12-18) |
| US-002, FR-002, FR-003 | AC-002 | Integração | `web/tests/storybook-coverage.test.ts`, `web/tests/storybook-render.test.tsx` | Passed: 51 pass, 0 fail; 45 componentes com história (2026-12-18) |
| US-002, FR-002, FR-005, NFR-001 | AC-003 | Integração | `bun run storybook:build` | Passed: build sem erro em storybook-static/ (2026-12-18) |
| US-003, FR-004, NFR-002 | AC-004 | Integração | `web/tests/mockup-coverage.test.ts`; `specsfy mockup check` | Passed: 15 rotas válidas (2026-12-18) |
| US-003, FR-004, NFR-003 | AC-005 | Integração | `web/tests/mockup-render.test.tsx`; `specsfy gate mockup 0082` | Passed: 15 rotas com default, empty e error (2026-12-18) |
| US-001, FR-001, NFR-001 | AC-006 | Regressão | `bun run validate`; `bun run docs:coverage` | Passed: 1941 pass, 0 fail; binário 148310192 bytes inalterado; cobertura 100% (2026-12-18) |
| US-001, FR-001, FR-006 | AC-007 | Contrato | `shared/tests/specsfy-adoption.test.ts`; `specsfy changelog check` | Passed: changelog confere com o changelog.json (2026-12-18) |
| US-002, FR-002, FR-003 | AC-008 | Contrato | `web/tests/storybook-coverage.test.ts`; `specsfy gate storybook 0082` | Passed: 45 componentes aprovados (2026-12-18) |
| US-003, FR-005, FR-006 | AC-009 | Manual e contrato | `web/tests/mockup-coverage.test.ts`; `specsfy serve` e `servers list` | Passed: painel, mockup e Storybook responderam 200; barra de sugestões gravou e descartou R001 (2026-12-18) |
| US-003, FR-005, FR-006, NFR-001 | AC-010 | Contrato | `web/tests/mockup-coverage.test.ts`; `specsfy mockup approve` | Passed: mockup aprovado em 2026-12-18T21:36:57Z e manuais com os comandos (2026-12-18) |

### 13. Validações

#### Gate do Ato I — Definição

Passed em 2026-12-18: pedido do Luiz registrado na seção 1, estado conferido pelos comandos da seção 2, AC-001 a AC-010 cobrindo cada US, FR e NFR.

#### Gate do Ato II — Plano

Passed em 2026-12-18 (lote 6): `specsfy-adoption.test.ts` com os casos de T001 verdes (T004 e T005 vieram antes do teste, então o RED não se aplica); `storybook-coverage.test.ts` e `mockup-coverage.test.ts` com 10 casos em RED válido (`SPECSFY_RED=1 bun test ...`: 0 pass, 10 fail, por falta de `.storybook/`, `storybook.json`, `mockup/` e `servers.json`); `gate trace 0082` aprovado; `specsfy verify` PASSED depois da correção dos registros das 22 specs (T006); `bun run validate` com 1838 testes passando e nenhuma falha.

#### Comandos

`bun run validate`, `bun run docs:coverage`, `specsfy verify`, `specsfy storybook scan`, `specsfy mockup check`, `specsfy gate mockup 0082`, `specsfy changelog check`.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-18)
- **Comando**: `specsfy gate spec|tasks|interface|trace|acceptance|findings|mockup|storybook 0082`, `specsfy gate evidence 0082 --delivery`, `specsfy verify --spec 0082`, `bun run validate` e `bun run docs:coverage`
- **Achados**:
  - todos os gates aprovados; acceptance com AC-001 a AC-010 em Passed;
  - `bun run validate`: 1941 pass, 0 fail; binário `dist/setupvibe` com 148310192 bytes, igual ao de antes do Storybook e do mockup;
  - Storybook: 45 componentes com história e aprovação, `storybook:build` sem erro;
  - mockup: 15 rotas com default, empty e error, `specsfy serve` com painel, mockup e Storybook no ar, capturas de `/`, `/inventory` (default e error) e `/users` (empty) conferidas pelo orquestrador, mockup aprovado;
  - commits na branch v2: 0bb8944 (L1), d18c96a (L2), 63384e7 (L3), 81d68e7 (teste intermitente do doctor), 8e4c7c7 (L4 e docs).

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-001] Testes de adoção em shared/tests/specsfy-adoption.test.ts — Refs: US-001, FR-001, FR-006, NFR-001, AC-001, AC-006, AC-007 — Depends: none
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Casos verdes; RED não se aplica porque T004 e T005 vieram antes (lote 6).
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T001","refs":["US-001","FR-001","FR-006","NFR-001","AC-001","AC-006","AC-007"],"files":["shared/tests/specsfy-adoption.test.ts"],"commands":[{"run":"bun test shared/tests/specsfy-adoption.test.ts","exit":0}]} -->

- [x] T002 [TEST] [TDD] [US-002] Testes de cobertura do Storybook em web/tests/storybook-coverage.test.ts — Refs: US-002, FR-002, FR-003, FR-005, NFR-001, NFR-003, AC-002, AC-003, AC-008 — Depends: none
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: RED observado no lote 6 (SPECSFY_RED=1) e GREEN no lote 7.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T002","refs":["US-002","FR-002","FR-003","FR-005","NFR-001","NFR-003","AC-002","AC-003","AC-008"],"files":["web/tests/storybook-coverage.test.ts"],"commands":[{"run":"bun test web/tests/storybook-coverage.test.ts","exit":0}]} -->

- [x] T003 [TEST] [TDD] [US-003] Testes de cobertura do mockup em web/tests/mockup-coverage.test.ts — Refs: US-003, FR-004, FR-005, NFR-002, NFR-003, AC-004, AC-005, AC-009, AC-010 — Depends: none
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: RED observado no lote 6 (SPECSFY_RED=1) e GREEN no lote 8.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T003","refs":["US-003","FR-004","FR-005","NFR-002","NFR-003","AC-004","AC-005","AC-009","AC-010"],"files":["web/tests/mockup-coverage.test.ts"],"commands":[{"run":"bun test web/tests/mockup-coverage.test.ts","exit":0}]} -->

- [x] T010 [TEST] [TDD] [US-002] Renderização de todas as histórias em web/tests/storybook-render.test.tsx — Refs: US-002, FR-002, FR-003, NFR-003, AC-002, AC-008 — Depends: T002
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Escrito no lote 7 antes das histórias e verde com as 45 histórias.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T010","refs":["US-002","FR-002","FR-003","NFR-003","AC-002","AC-008"],"files":["web/tests/storybook-render.test.tsx"],"commands":[{"run":"bun test web/tests/storybook-render.test.tsx","exit":0}]} -->

- [x] T011 [TEST] [TDD] [US-003] Renderização de cada rota e variante do mockup em web/tests/mockup-render.test.tsx — Refs: US-003, FR-004, NFR-002, NFR-003, AC-004, AC-005, AC-010 — Depends: T003
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Escrito no lote 8 e verde nas 15 rotas com 3 variantes.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T011","refs":["US-003","FR-004","NFR-002","NFR-003","AC-004","AC-005","AC-010"],"files":["web/tests/mockup-render.test.tsx"],"commands":[{"run":"bun test web/tests/mockup-render.test.tsx","exit":0}]} -->

- [x] T012 [TEST] [TDD] [US-002] Aprovação registrada de cada componente em web/tests/storybook-coverage.test.ts — Refs: US-002, FR-002, FR-003, AC-008 — Depends: T002
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Caso escrito depois da aprovação dos 45 componentes; verde.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T012","refs":["US-002","FR-002","FR-003","AC-008"],"files":["web/tests/storybook-coverage.test.ts"],"commands":[{"run":"bun test web/tests/storybook-coverage.test.ts","exit":0}]} -->

- [x] T013 [TEST] [TDD] [US-003] Aprovação do mockup e comandos documentados em web/tests/mockup-coverage.test.ts — Refs: US-003, FR-005, FR-006, NFR-001, AC-010 — Depends: T003
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: RED observado: V2.md e CONTRIBUTING.md ainda não citam os comandos.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T013","refs":["US-003","FR-005","FR-006","NFR-001","AC-010"],"files":["web/tests/mockup-coverage.test.ts"],"commands":[{"run":"bun test web/tests/mockup-coverage.test.ts","exit":0}]} -->

- [x] T004 [OPS] [US-001] Skills do framework, links em .claude/skills/, papéis em .specsfy/agents.json e changelog importado em .specsfy/changelog.json — Refs: US-001, FR-001, AC-001, AC-007 — Depends: none
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Commit 0bb8944.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T004","refs":["US-001","FR-001","AC-001","AC-007"],"files":[".specsfy/agents.json",".specsfy/changelog.json"],"commands":[{"run":"/home/luizeof/hub/specsfy-cli/dist/specsfy changelog check","exit":0}]} -->

- [x] T005 [CODE] [US-001] Extração das notas nos dois formatos de título em .github/workflows/v2.yml — Refs: US-001, FR-001, FR-006, AC-007 — Depends: T001
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Commit 0bb8944; o awk extraiu as notas da 2.0.0-dev.95.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T005","refs":["US-001","FR-001","FR-006","AC-007"],"files":[".github/workflows/v2.yml"],"commands":[{"run":"bun test shared/tests/specsfy-adoption.test.ts","exit":0}]} -->

- [x] T006 [DOC] [US-001] Registros de evidência, research, rastreabilidade e cabeçalho das specs apontadas pelo verify em specs/completed/ — Refs: US-001, FR-001, FR-006, AC-001, AC-006 — Depends: T001
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Commit d18c96a; verify PASSED nas 22 specs.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T006","refs":["US-001","FR-001","FR-006","AC-001","AC-006"],"files":["specs.md"],"commands":[{"run":"/home/luizeof/hub/specsfy-cli/dist/specsfy verify --project .","exit":0}]} -->

#### Fase de interface

As tarefas T007 e T008 entregam as superfícies de interface desta spec: as histórias dos 45 componentes da web e as 15 telas do mockup com dados falsos. `INTERFACE.md` não muda: os componentes e as telas são os existentes, só ganharam história e rota.

- [x] T007 [CODE] [US-002] Storybook em .storybook/main.ts, .storybook/preview.tsx, .specsfy/storybook.json e histórias em web/src/components/ — Refs: US-002, FR-002, FR-003, NFR-001, NFR-003, AC-002, AC-003, AC-008 — Depends: T001, T002, T010
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia das histórias e rotas nos temas night, day e terminal, em 1440 px e 390 px.
  - [x] **EVIDENCE**: Commit 63384e7; 45 componentes aprovados e gate storybook aprovado; 32 capturas revisadas.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.
  - Especialista: specsfy-specialist-ui-components (components)

  <!-- specsfy:evidence {"task":"T007","refs":["US-002","FR-002","FR-003","NFR-001","NFR-003","AC-002","AC-003","AC-008"],"files":[".storybook/main.ts",".storybook/preview.tsx",".specsfy/storybook.json"],"commands":[{"run":"bun run storybook:build","exit":0}]} -->

- [x] T008 [CODE] [US-003] Mockup em mockup/routes.json, mockup/data/, resources/js/pages/ e .specsfy/servers.json — Refs: US-003, FR-004, FR-005, NFR-002, NFR-003, AC-004, AC-005, AC-009, AC-010 — Depends: T001, T003, T011
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia das histórias e rotas nos temas night, day e terminal, em 1440 px e 390 px.
  - [x] **EVIDENCE**: mockup check com 15 rotas, gate mockup aprovado, serve com os três servidores, capturas conferidas e mockup aprovado.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.
  - Especialista: specsfy-specialist-ui-components (components)

  <!-- specsfy:evidence {"task":"T008","refs":["US-003","FR-004","FR-005","NFR-002","NFR-003","AC-004","AC-005","AC-009","AC-010"],"files":["mockup/routes.json",".specsfy/servers.json","resources/js/app.tsx"],"commands":[{"run":"/home/luizeof/hub/specsfy-cli/dist/specsfy gate mockup 0082","exit":0}]} -->

- [x] T009 [DOC] [US-001] Comandos do Storybook e do mockup em V2.md e CONTRIBUTING.md — Refs: US-001, FR-006, AC-010 — Depends: T007, T008, T013
  - [x] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [x] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [x] **VERIFY**: Executar a verificação focal adequada.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11–13.
  - [x] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.

  <!-- specsfy:evidence {"task":"T009","refs":["US-001","FR-006","AC-010"],"files":["V2.md","CONTRIBUTING.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

T004 e T005 (orquestrador). L2: T001, T002, T003 e T006. L3: T010 e T007. L4: T011 e T008. L5: T009 e aprovações. Um lote por vez.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

- O kit do mockup acrescenta dependências (`@inertiajs/react`, `vite`, `@faker-js/faker`) ao `package.json` como `devDependencies`; elas não entram no binário.
- Suposição: os componentes de tela aceitam dados por props ou por um cliente injetável; se algum só funcionar pelo `fetch`, a página usa o cliente simulado dos testes.

### 17. Decisões

- Fluxo `classic` mantido.
- Páginas Inertia finas que embrulham as telas reais, no lugar de reescrever a web.
- `changelog.json` passa a ser a fonte do `CHANGELOG.md`; as entradas novas saem por `specsfy changelog add` e `release cut`.

### 18. Definition of Done

- T001 a T008 marcadas, as validações da seção 13 verdes, aprovações do Storybook e do mockup gravadas, Delivery Gate com a evidência.

### 19. Comentários e revisão

- [x] R001 [sugestão f-20261218-212833-aa] Sugestao de teste automatizado do Lote 8 (mockup) — rota /inventory, notebook 1440x900 (descartado: Sugestao de teste da barra flutuante no lote 8 descartada apos validacao)
