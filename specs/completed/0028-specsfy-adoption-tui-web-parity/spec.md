# Especificação integrada: Adoção do Specsfy v2 e regra de paridade entre TUI e web

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0028 |
| Slug | 0028-specsfy-adoption-tui-web-parity |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:42:37.493Z |
| Effort rationale | Processo e documentação com um teste de repositório; depende do fechamento paralelo das 27 retroativas e de arquivos compartilhados. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é o processo de especificação, os arquivos de contexto, as skills e um teste de repositório; as telas web ficam nas specs 0033 e 0034. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Até 06/12/2026 o SetupVibe 2 evoluía pelo formato de specs do Termfy: um
arquivo de visão macro na raiz e uma spec Markdown solta por evolução em
`specs/NNNN-slug.md`, mantidos pelas skills `termfy-spec` e
`termfy-clispec`. Esse formato não tem gates, tarefas com checklist,
rastreabilidade entre cenário e teste nem registro de tempo. No mesmo dia o
Luiz pediu a versão web do SetupVibe com paridade total com a TUI, e essa
regra não estava escrita em lugar nenhum que um agente leia antes de mudar
uma tela.

#### Resultado desejado

O SetupVibe passa a ser especificado pelo Specsfy v2: cada evolução é um
pacote `specs/<estado>/NNNN-slug/` com `spec.md` e `spec.json`, o contexto do
projeto fica em `.specsfy/` e em `PROJECT.md`, as skills `specsfy-*` estão
em `.agents/skills/` com links em `.claude/skills/` e o MCP `specsfy` está
nos arquivos de configuração dos agentes. O formato do Termfy sai do
repositório sem perder conteúdo, e a regra de paridade entre TUI e web fica
nos arquivos de contexto e nas skills, guardada por um teste.

#### Métricas de sucesso

- `bun test shared/tests/specsfy-adoption.test.ts`: 9 pass, 0 fail.
- Nenhuma spec solta em `specs/*.md`; as 28 specs ou mais em pastas de estado
  com `spec.md` e, fora de `draft`, `spec.json`.
- Nenhum arquivo do repositório fora de `specs/`, `legacy/` e dos registros
  de changelog cita o arquivo de visão macro do Termfy.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que já estava instalado no worktree → o orquestrador instalou
  o Specsfy v2 (binário local 0.42.2): `.specsfy/` com `Spec.md`, templates,
  `STACK.md`, `RULES.md`, `DATABASE.md`, `project.json` e `agents.json`,
  `PROJECT.md`, as 14 skills `specsfy-*` em `.agents/skills/`, o MCP
  `specsfy` em `.mcp.json`, `.codex/config.toml`, `opencode.json` e
  `.agents/plugins/specsfy/mcp_config.json`, e o bloco
  `specsfy:framework` no `AGENTS.md`.
- **R-002**: as skills em `.claude/skills/specsfy-*` → eram cópias, não
  links; 13 iguais à fonte e a `specsfy-06-implement` divergente, porque o
  `check_traceability.mjs` de `.agents/skills/` foi ajustado pelo
  orquestrador para escopar marcadores por `SPEC-NNNN` e a cópia do Claude
  Code ficou com o original. A regra do `AGENTS.md` pede link simbólico.
- **R-003**: onde o formato antigo ainda era citado → `git grep` fora de
  `specs/`, `legacy/` e `CHANGELOG.md` achou o próprio arquivo de visão
  macro, as duas skills antigas, `PROJECT.md` (na história) e
  `.agents/skills/setupvibe-docs/references/architecture.md`. Também citam
  o formato `specs.md` (slug da spec 0021) e `.specsfy/changelog.json`
  (texto de releases antigas), que são registros de histórico.
- **R-004**: o que o arquivo de visão macro guardava e o `PROJECT.md` ainda
  não tinha → as integrações do binário (APT, pacman, Homebrew, mise,
  GitHub com `SHA256SUMS` e Sigstore, cliente local do Tailscale), onde
  vive a referência da superfície, e duas pendências abertas: a conferência
  de finalidade, públicos e limites pelo Luiz e as descrições em português
  dos commands `tailscale` da Remote (conferidas em
  `shared/commands/remote-tailscale.ts`). As tabelas de commands, telas, tools e
  settings são cobertas pelos manuais por edição (`bun run docs:coverage`).
- **R-005**: onde a regra de paridade já estava escrita → `AGENTS.md`,
  `V2.md`, `PROJECT.md`, `CONTRIBUTING.md` (nos dois idiomas) e as skills
  `setupvibe-v2-dev` e `setupvibe-docs`, escritas pelo orquestrador antes
  desta spec.

- **R-006**: quando o `spec.json` aparece → o binário grava o `spec.json` na
  primeira transição; a 0028 em `draft` não tinha o arquivo, e a 0035, de
  outro lote, também não. O AC-001 exige o `spec.json` só fora de `draft`.

#### Fontes e contexto consultados

- Pedido original em
  `specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md`.
- `.specsfy/Spec.md`, `AGENTS.md`, `V2.md` (seção Specs), `PROJECT.md`,
  `CONTRIBUTING.md`, o arquivo de visão macro do Termfy antes da retirada e
  `specs/completed/0001-binary-core-state/spec.md` como modelo de forma.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e as skills `specsfy-03-specify`,
  `specsfy-04-validate`, `specsfy-05-tasks` e `specsfy-06-implement`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A spec usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec pede entrevista? → **A**: não; as respostas vieram no brief
  do orquestrador, com o pedido do Luiz de 06/12/2026.
- **Q**: os registros de histórico podem citar o formato antigo? → **A**:
  sim: `specs/`, `legacy/`, `CHANGELOG.md`, `specs.md` e
  `.specsfy/changelog.json` contam a história e ficam como estão.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Registro e prova do layout do Specsfy v2, do contexto, das skills e do MCP.
- Troca das cópias de `.claude/skills/specsfy-*` por links simbólicos.
- Retirada do arquivo de visão macro do Termfy, das specs soltas
  `specs/00NN-*.md` e das skills `termfy-spec` e `termfy-clispec`, depois da
  conversão das 27 specs.
- Conteúdo que faltava no `PROJECT.md` e correção de
  `.agents/skills/setupvibe-docs/references/architecture.md`.
- Teste que guarda a regra de paridade nos seis arquivos.

#### Fora de escopo

- A conversão das specs 0001 a 0027 e o fechamento do Delivery Gate delas
  (outro lote).
- O modo serviço (0029), a interface web (0033 e 0034), a autenticação e o
  primeiro acesso (0030), a API (0031), o MCP por HTTP (0032) e a
  documentação do serviço (0035).
- Publicação do Specsfy v2 e troca do binário chamado pelo MCP.

#### Atores

- **Agente de código**: lê `AGENTS.md`, as skills e as specs antes de mudar
  o SetupVibe.
- **Pessoa responsável (Luiz)**: aprova as specs e cobra a paridade.

### 4. Princípios e restrições do projeto

- **PR-001**: toda evolução do SetupVibe 2 começa por uma spec do Specsfy
  (`AGENTS.md`, regra de 06/12/2026).
- **PR-002**: o que a TUI de uma edição mostra ou faz existe na web dessa
  edição, e o inverso (`AGENTS.md`, `PROJECT.md`).
- **PR-003**: cada skill tem uma fonte em `.agents/skills/` e links em
  `.claude/skills/`; o `AGENTS.md` fica abaixo de 24.000 bytes por causa do
  `agy` (`AGENTS.md`, seção AI Context).

### 5. Histórias de usuário

#### US-001 — Especificar o SetupVibe com o Specsfy v2 (P1)

Como agente de código, quero achar cada spec num pacote de estado, o
contexto do projeto em `.specsfy/` e em `PROJECT.md`, as skills
`specsfy-*` com o mesmo texto em todos os agentes e o MCP `specsfy`
configurado, para seguir o fluxo do Specsfy sem montar nada à mão.

**Por que P1**: a regra de 06/12/2026 exige spec antes de qualquer mudança.
**Teste independente**: `bun test shared/tests/specsfy-adoption.test.ts -t "Specsfy v2 layout"` passa.
**Requisitos**: FR-001

#### US-002 — Retirar o formato de specs do Termfy sem perder conteúdo (P1)

Como agente de código, quero uma única fonte de specs e de visão do projeto,
sem o arquivo de visão macro, sem specs soltas e sem as skills antigas, para
não escrever no formato errado nem seguir uma referência quebrada.

**Por que P1**: duas fontes normativas levam a specs divergentes.
**Teste independente**: `bun test shared/tests/specsfy-adoption.test.ts -t "Termfy spec format retired"` passa.
**Requisitos**: FR-002

#### US-003 — Manter a regra de paridade entre TUI e web (P1)

Como pessoa responsável, quero a regra de paridade escrita nos arquivos de
contexto e nas skills e guardada por um teste, para que nenhuma mudança na
TUI ou na web saia sem a outra.

**Por que P1**: é a regra que guia as specs 0029 a 0035.
**Teste independente**: `bun test shared/tests/specsfy-adoption.test.ts -t "parity rule"` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Toda spec vive num pacote de estado

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Layout do Specsfy v2

  Scenario: pastas de estado
    Given a pasta specs do repositório
    When o teste lista specs e as pastas draft, defined, planned, in-progress, review e completed
    Then não há spec solta em specs, cada pacote NNNN-slug tem spec.md e, fora de draft, spec.json
```

#### AC-002 — Contexto do projeto e bloco gerenciado

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Layout do Specsfy v2

  Scenario: arquivos de contexto
    Given o repositório na branch v2
    When o teste lê .specsfy, PROJECT.md, AGENTS.md e CLAUDE.md
    Then Spec.md, STACK.md com o Bun, RULES.md, DATABASE.md e PROJECT.md existem, o AGENTS.md tem menos de 24.000 bytes com o bloco specsfy:framework e o CLAUDE.md é link para o AGENTS.md
```

#### AC-003 — Skills ligadas e MCP configurado

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Layout do Specsfy v2

  Scenario: skills e MCP
    Given as skills specsfy em .agents/skills
    When o teste confere .claude/skills e os arquivos de MCP dos agentes
    Then cada skill é link relativo para a fonte, uma cópia divergente reprova, e o MCP specsfy está em .mcp.json, .codex/config.toml, opencode.json e no plugin do agy
```

#### AC-004 — Visão macro levada ao PROJECT.md

**Cobre**: US-002, FR-002, NFR-002

```gherkin
@US-002 @FR-002 @NFR-002 @AC-004
Feature: Retirada do formato do Termfy

  Scenario: arquivo de visão macro
    Given o arquivo de visão macro do Termfy foi retirado
    When o teste lê PROJECT.md e legacy/ARCHITECTURE.md
    Then o arquivo não existe e PROJECT.md tem finalidade, pessoas, capacidades, limites, integrações, superfície e pendências herdadas
```

#### AC-005 — Skills antigas fora e sem referência

**Cobre**: US-002, FR-002, NFR-002

```gherkin
@US-002 @FR-002 @NFR-002 @AC-005
Feature: Retirada do formato do Termfy

  Scenario: skills termfy-spec e termfy-clispec
    Given as duas skills antigas foram retiradas
    When o teste procura as pastas, os links e as citações
    Then não há pasta, link nem citação fora dos registros de histórico, e o skills-lock.json não as lista
```

#### AC-006 — Nenhuma citação ao arquivo de visão macro

**Cobre**: US-002, FR-002, NFR-002

```gherkin
@US-002 @FR-002 @NFR-002 @AC-006
Feature: Retirada do formato do Termfy

  Scenario: varredura do repositório
    Given os arquivos que o Git versiona ou adicionaria
    When o teste procura o nome do arquivo de visão macro
    Then só specs, legacy, CHANGELOG.md, specs.md e .specsfy/changelog.json o citam
```

#### AC-007 — Regra de paridade no contexto principal

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Regra de paridade entre TUI e web

  Scenario: AGENTS.md, V2.md e PROJECT.md
    Given os arquivos de contexto do projeto
    When o teste procura a regra em cada um
    Then a regra está nos três e, no AGENTS.md, dentro dos primeiros 24.000 bytes
```

#### AC-008 — Regra de paridade no CONTRIBUTING.md

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Regra de paridade entre TUI e web

  Scenario: guia de contribuição
    Given o CONTRIBUTING.md com a seção Specs em português e em inglês
    When o teste procura a regra
    Then ela está nos dois idiomas
```

#### AC-009 — Regra de paridade nas skills do projeto

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Regra de paridade entre TUI e web

  Scenario: skills setupvibe-v2-dev e setupvibe-docs
    Given as duas skills que guiam código e documentação
    When o teste procura a regra
    Then ela está nas duas e a falta de uma reprova o teste
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O repositório deve guardar cada spec em
  `specs/<estado>/NNNN-slug/` com `spec.md` e, a partir de `defined`,
  `spec.json`, o contexto em
  `.specsfy/` e em `PROJECT.md`, as skills `specsfy-*` em `.agents/skills/`
  com link relativo em `.claude/skills/` e o MCP `specsfy` em `.mcp.json`,
  `.codex/config.toml`, `opencode.json` e
  `.agents/plugins/specsfy/mcp_config.json`.
- **FR-002**: O repositório não deve ter o arquivo de visão macro do Termfy,
  specs soltas em `specs/*.md` nem as skills `termfy-spec` e
  `termfy-clispec`; a visão macro fica em `PROJECT.md` e a arquitetura da v1
  em `legacy/ARCHITECTURE.md`.
- **FR-003**: `AGENTS.md`, `V2.md`, `PROJECT.md`, `CONTRIBUTING.md` e as
  skills `setupvibe-v2-dev` e `setupvibe-docs` devem trazer a regra de
  paridade entre TUI e web.

#### Não funcionais

- **NFR-001**: As regras chegam inteiras a Claude Code, Codex e Antigravity:
  `AGENTS.md` abaixo de 24.000 bytes com a regra de paridade dentro desse
  limite, `CLAUDE.md` como link e as skills com um único texto.
  **Verificação**: `bun test shared/tests/specsfy-adoption.test.ts -t "agy limit|linked for Claude|AGENTS.md, V2.md"`.
- **NFR-002**: A retirada do formato antigo não perde conteúdo nem deixa
  referência quebrada fora dos registros de histórico. **Verificação**:
  `bun test shared/tests/specsfy-adoption.test.ts -t "Termfy spec format retired"`.

#### Erros e casos-limite

- Spec convertida ainda em `specs/in-progress/` → a retirada espera o
  fechamento das 27 retroativas (`hc wait`), e para depois de três esperas
  sem mudança.
- Cópia de skill divergente da fonte em `.claude/skills/` → o AC-003 reprova.
- Arquivo de histórico que cita o formato antigo → aceito pela lista de
  exceções do AC-006; qualquer outro arquivo reprova.
- `AGENTS.md` acima de 24.000 bytes → o AC-002 reprova.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo se aplica: a entrega é processo,
documentação e um teste de repositório.

#### Contexto existente

- Bun 1.4.5 e TypeScript; testes com `bun test` (`package.json`).
- Specsfy v2 em beta: binário local `specsfy`
  (0.42.2); o `specsfy` do PATH é a v1.

#### Arquitetura e módulos

- `specs/<estado>/NNNN-slug/`: pacotes de spec mantidos pelo binário.
- `.specsfy/` e `PROJECT.md`: contexto persistente.
- `.agents/skills/` (fonte) e `.claude/skills/` (links).
- `shared/tests/specsfy-adoption.test.ts`: guarda o layout, a retirada e a
  regra de paridade.

#### Migrations

- Não aplicável: não há banco nem arquivo de estado do binário envolvido.

#### Models

- Não aplicável: a spec não cria tipo nem schema do SetupVibe.

#### Controllers e casos de uso

- Não aplicável: nenhum command, tool ou rota muda.

#### Views e experiência

- Não aplicável: nenhuma saída do binário muda.

#### Queries e repositórios

- O teste lê o repositório por `git ls-files --cached --others --exclude-standard`
  e pelo sistema de arquivos.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0028-specsfy-adoption-tui-web-parity/
  spec.md
  spec.json
shared/tests/specsfy-adoption.test.ts
PROJECT.md
.agents/skills/setupvibe-docs/references/architecture.md
.claude/skills/specsfy-*  (links)
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Pacote de spec | `specs/<estado>/NNNN-slug/` | `spec.md` normativo e `spec.json` mantido pelo binário | uma pasta de estado por vez |
| Skill | `.agents/skills/<nome>/` | `SKILL.md` e referências | link em `.claude/skills/<nome>` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Pacote de spec | pasta de estado | `specsfy specs transition` | pasta adjacente | `Status` acompanha a pasta |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é processo, contexto e um
  teste; as telas web ficam nas specs 0033 e 0034.

#### Stack e convenções de interface

- Não aplicável.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável.

#### Menus e navegação principal

- Não há menu nesta spec.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

- Não aplicável: esta spec não toca a interface web.

#### Estados e acessibilidade

- Não aplicável.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera tela.

#### APIs expostas

- Nenhuma.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- Não aplicável.

#### Eventos e outros contratos

- O bloco `specsfy:framework` do `AGENTS.md` e os marcadores
  `// SPECSFY: SPEC-NNNN <IDs>` dos testes, escopados por spec.

### 11. Estratégia TDD

- **Unidade**: não aplicável.
- **Integração/contrato**: teste de repositório que lê arquivos, links e o
  índice do Git.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável.
- **Verificação manual**: leitura do diff de `PROJECT.md` contra o arquivo
  de visão macro retirado.

O RED foi observado em 2026-12-06 com
`bun test shared/tests/specsfy-adoption.test.ts`: 4 pass, 5 fail. Os casos
de AC-002, AC-007, AC-008 e AC-009 passaram já no primeiro run porque o
contexto e a regra de paridade foram escritos pelo orquestrador antes desta
spec; para eles o RED não foi observado e não é registrado como observado.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/specsfy-adoption.test.ts` | Sim: 27 specs Markdown soltas em `specs/` | `bun test shared/tests/specsfy-adoption.test.ts -t "every spec lives"`: 1 pass, 0 fail | T013 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/specsfy-adoption.test.ts` | Não observado: contexto já instalado | `bun test shared/tests/specsfy-adoption.test.ts -t "agy limit"`: 1 pass, 0 fail | T013 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/specsfy-adoption.test.ts` | Sim: `.claude/skills/specsfy-*` eram cópias | `bun test shared/tests/specsfy-adoption.test.ts -t "linked for Claude"`: 1 pass, 0 fail | T013 |
| US-002, FR-002, NFR-002, AC-004 | AC-004 | `shared/tests/specsfy-adoption.test.ts` | Sim: o arquivo de visão macro existia | `bun test shared/tests/specsfy-adoption.test.ts -t "macro view file is gone"`: 1 pass, 0 fail | T013 |
| US-002, FR-002, NFR-002, AC-005 | AC-005 | `shared/tests/specsfy-adoption.test.ts` | Sim: `.agents/skills/termfy-spec` existia | `bun test shared/tests/specsfy-adoption.test.ts -t "termfy-clispec skills are gone"`: 1 pass, 0 fail | T013 |
| US-002, FR-002, NFR-002, AC-006 | AC-006 | `shared/tests/specsfy-adoption.test.ts` | Sim: 9 arquivos citavam o arquivo de visão macro | `bun test shared/tests/specsfy-adoption.test.ts -t "cites the retired macro"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/specsfy-adoption.test.ts` | Não observado: regra já escrita | `bun test shared/tests/specsfy-adoption.test.ts -t "AGENTS.md, V2.md and PROJECT.md"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/specsfy-adoption.test.ts` | Não observado: regra já escrita | `bun test shared/tests/specsfy-adoption.test.ts -t "CONTRIBUTING.md keeps"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/specsfy-adoption.test.ts` | Não observado: regra já escrita | `bun test shared/tests/specsfy-adoption.test.ts -t "setupvibe-docs skills keep"`: 1 pass, 0 fail | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Repositório | `shared/tests/specsfy-adoption.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Repositório | `shared/tests/specsfy-adoption.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Repositório | `shared/tests/specsfy-adoption.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-002 | AC-004 | Repositório | `shared/tests/specsfy-adoption.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-002 | AC-005 | Repositório | `shared/tests/specsfy-adoption.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-002 | AC-006 | Repositório | `shared/tests/specsfy-adoption.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Repositório | `shared/tests/specsfy-adoption.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Repositório | `shared/tests/specsfy-adoption.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Repositório | `shared/tests/specsfy-adoption.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0028` (antes com `--allow-draft`) e `specsfy gate findings 0028`
- **Achados**: nenhum erro nem aviso; US 3, FR 3, NFR 2, AC 9, DEC 7; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0028` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 17 de 17 IDs cobertos. RED observado em T001, T003, T004, T005 e T006 (`bun test shared/tests/specsfy-adoption.test.ts`: 4 pass, 5 fail); T002, T007, T008 e T009 passaram no primeiro run porque o contexto e a regra já estavam escritos.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0028`, `specsfy gate acceptance 0028` e `specsfy gate evidence 0028 --delivery`, com `SPECSFY_SKILLS_DIR=.agents/skills`
- **Achados**:
  - `gate trace`: aprovado; 17 de 17 IDs com marcador `SPECSFY: SPEC-0028` em `shared/tests/specsfy-adoption.test.ts`.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0.
  - `bun test shared/tests/specsfy-adoption.test.ts`: 9 pass, 0 fail.
  - `bun test shared linux server omarchy remote platforms`: 879 pass, 9 skip, 0 fail. A suíte completa (`bun test`) deu 880 pass, 9 skip e 28 fail, todos em `web/tests/` (dashboard, login, secrets, settings, setup e shell), da spec 0033 em andamento no mesmo worktree; nenhum arquivo desta spec é lido por eles. Com o `HOME` falso do Specsfy em `/tmp` (tmpfs com 3,2 GB livres), quatro testes de `auto` e de despacho saíram com 14 (`DISK_SPACE`); com o `HOME` real passaram.
  - `bun run typecheck`: exit 0. `bun run docs:coverage`: 100% nas sete edições. `markdownlint-cli2` nos três Markdown alterados: 0 issues.
  - `specsfy verify --spec 0028`: aprovado, com avisos de especialista disparados pelos títulos do modelo.
  - `specsfy context monitor --check --paths <arquivos desta spec>`: `current`. Sem `--paths`, o monitor pede o `specsfy-documentator` por mudança no `package.json` feita pelas specs 0029 e 0033, fora desta spec.
  - `specsfy docs build --check`: não rodado, pela DEC-002.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 o caso de pacotes de spec em shared/tests/specsfy-adoption.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e as pastas de estado do `.specsfy/Spec.md`.
  - [x] **EXECUTE**: Caso "every spec lives in a state folder with spec.md, and spec.json from defined on, none loose in specs/" com marcador `SPECSFY: SPEC-0028`.
  - [x] **VERIFY**: RED observado: 27 specs Markdown soltas em `specs/`.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste, sem tela.
  - [x] **EVIDENCE**: Command e causa do RED na seção 11.
  - [x] **IMPROVE**: O caso exige ao menos 28 pacotes, para pegar uma pasta de estado apagada por engano.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 o caso de contexto do projeto em shared/tests/specsfy-adoption.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e a regra de 24.000 bytes do `AGENTS.md`.
  - [x] **EXECUTE**: Caso "the project context is in place and AGENTS.md stays below the agy limit with the Specsfy block" com marcador `SPECSFY: SPEC-0028`.
  - [x] **VERIFY**: RED não observado: o contexto já estava instalado; o caso passou no primeiro run.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste, sem tela.
  - [x] **EVIDENCE**: Resultado do primeiro run na seção 11.
  - [x] **IMPROVE**: O caso confere também o destino do link `CLAUDE.md`.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 o caso de skills e MCP em shared/tests/specsfy-adoption.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e a regra de skills do `AGENTS.md`.
  - [x] **EXECUTE**: Caso "the specsfy skills are linked for Claude Code and the specsfy MCP is set for every agent" com marcador `SPECSFY: SPEC-0028`.
  - [x] **VERIFY**: RED observado: `.claude/skills/specsfy-update-spec` não era link.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste, sem tela.
  - [x] **EVIDENCE**: Command e causa do RED na seção 11.
  - [x] **IMPROVE**: O caso compara o caminho real do link com a fonte, o que pega cópia divergente.

- [x] T004 [TEST] [TDD] [US-002] Derivar do AC-004 o caso da visão macro em shared/tests/specsfy-adoption.test.ts — Refs: AC-004, US-002, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e o arquivo de visão macro antes da retirada.
  - [x] **EXECUTE**: Caso "the macro view file is gone and its content lives in PROJECT.md and legacy/ARCHITECTURE.md" com marcador `SPECSFY: SPEC-0028`.
  - [x] **VERIFY**: RED observado: o arquivo de visão macro existia.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste, sem tela.
  - [x] **EVIDENCE**: Command e causa do RED na seção 11.
  - [x] **IMPROVE**: O caso confere as seções e as integrações levadas ao `PROJECT.md`.

- [x] T005 [TEST] [TDD] [US-002] Derivar do AC-005 o caso das skills antigas em shared/tests/specsfy-adoption.test.ts — Refs: AC-005, US-002, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005.
  - [x] **EXECUTE**: Caso "the termfy-spec and termfy-clispec skills are gone and nothing points at them" com marcador `SPECSFY: SPEC-0028`.
  - [x] **VERIFY**: RED observado: `.agents/skills/termfy-spec` existia.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste, sem tela.
  - [x] **EVIDENCE**: Command e causa do RED na seção 11.
  - [x] **IMPROVE**: O caso usa `lstat` para pegar link quebrado em `.claude/skills/`.

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 o caso de varredura do repositório em shared/tests/specsfy-adoption.test.ts — Refs: AC-006, US-002, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e a lista de registros de histórico.
  - [x] **EXECUTE**: Caso "no repository file outside the history records cites the retired macro view" com marcador `SPECSFY: SPEC-0028`.
  - [x] **VERIFY**: RED observado: 9 arquivos citavam o arquivo de visão macro.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste, sem tela.
  - [x] **EVIDENCE**: Command e causa do RED na seção 11.
  - [x] **IMPROVE**: O nome procurado é montado em tempo de execução, para o teste não citar a si mesmo.

- [x] T007 [TEST] [TDD] [US-003] Derivar do AC-007 o caso da regra no contexto principal em shared/tests/specsfy-adoption.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e o texto da regra nos três arquivos.
  - [x] **EXECUTE**: Caso "AGENTS.md, V2.md and PROJECT.md keep the parity rule" com marcador `SPECSFY: SPEC-0028`.
  - [x] **VERIFY**: RED não observado: a regra já estava escrita; o caso passou no primeiro run.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste, sem tela.
  - [x] **EVIDENCE**: Resultado do primeiro run na seção 11.
  - [x] **IMPROVE**: O caso junta as quebras de linha antes de procurar a frase.

- [x] T008 [TEST] [TDD] [US-003] Derivar do AC-008 o caso da regra no guia de contribuição em shared/tests/specsfy-adoption.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e a seção Specs do `CONTRIBUTING.md`.
  - [x] **EXECUTE**: Caso "CONTRIBUTING.md keeps the parity rule in both languages" com marcador `SPECSFY: SPEC-0028`.
  - [x] **VERIFY**: RED não observado: a regra já estava escrita; o caso passou no primeiro run.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste, sem tela.
  - [x] **EVIDENCE**: Resultado do primeiro run na seção 11.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre os dois idiomas.

- [x] T009 [TEST] [TDD] [US-003] Derivar do AC-009 o caso da regra nas skills em shared/tests/specsfy-adoption.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e as skills `setupvibe-v2-dev` e `setupvibe-docs`.
  - [x] **EXECUTE**: Caso "the setupvibe-v2-dev and setupvibe-docs skills keep the parity rule" com marcador `SPECSFY: SPEC-0028`.
  - [x] **VERIFY**: RED não observado: a regra já estava escrita; o caso passou no primeiro run.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste, sem tela.
  - [x] **EVIDENCE**: Resultado do primeiro run na seção 11.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre as duas skills.

#### Fase 2 — US-001 Especificar o SetupVibe com o Specsfy v2 (P1)

**Objetivo**: layout, contexto, skills com um só texto e MCP.
**Teste independente**: `bun test shared/tests/specsfy-adoption.test.ts -t "Specsfy v2 layout"`.

- [x] T010 [CODE] [US-001] Implementar os links de .claude/skills/specsfy-03-specify e das demais skills specsfy para .agents/skills — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar o RED de T001 e T003 e que as cópias só divergem da fonte no `check_traceability.mjs` ajustado.
  - [x] **EXECUTE**: Trocar cada cópia de `.claude/skills/specsfy-*` por link relativo para `../../.agents/skills/<nome>`; o AC-001 fica verde quando a retirada de T011 sai.
  - [x] **VERIFY**: Command focal do grupo "Specsfy v2 layout" e `find . -xtype l` sem saída.
  - [x] **VISUAL**: Não aplicável: links de arquivo sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: O Claude Code passa a usar o mesmo `check_traceability.mjs` escopado por spec que Codex e Antigravity.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":[".claude/skills/specsfy-03-specify",".claude/skills/specsfy-06-implement",".agents/skills/specsfy-06-implement/SKILL.md"],"commands":[{"run":"bun test shared/tests/specsfy-adoption.test.ts -t \"agy limit|linked for Claude\"","exit":0},{"run":"find . -xtype l -not -path ./node_modules/*","exit":0}]} -->

**Checkpoint**: `readlink .claude/skills/specsfy-06-implement` aponta para a fonte.

#### Fase 3 — US-002 Retirar o formato de specs do Termfy sem perder conteúdo (P1)

**Objetivo**: uma única fonte de specs e de visão do projeto.
**Teste independente**: `bun test shared/tests/specsfy-adoption.test.ts -t "Termfy spec format retired"`.

- [x] T011 [CODE] [US-002] Implementar a retirada do formato do Termfy com o conteúdo levado a PROJECT.md e a referência corrigida em .agents/skills/setupvibe-docs/references/architecture.md — Refs: US-002, FR-002, NFR-002, AC-004, AC-005, AC-006 — Depends: T004, T005, T006, T010
  - [x] **PREP**: Confirmar com `ls specs/in-progress` que as 27 retroativas saíram de lá e comparar o arquivo de visão macro com o `PROJECT.md`.
  - [x] **EXECUTE**: Acrescentar ao `PROJECT.md` integrações, superfície e pendências herdadas; corrigir a regra de mudança da referência de arquitetura; apagar o arquivo de visão macro, as specs soltas e as duas skills com os links.
  - [x] **VERIFY**: Command focal do grupo "Termfy spec format retired" e `find . -xtype l` sem saída.
  - [x] **VISUAL**: Não aplicável: documentação e arquivos sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: A história do `PROJECT.md` deixa de nomear o arquivo retirado.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","NFR-002","AC-004","AC-005","AC-006"],"files":["PROJECT.md",".agents/skills/setupvibe-docs/references/architecture.md","legacy/ARCHITECTURE.md"],"commands":[{"run":"bun test shared/tests/specsfy-adoption.test.ts -t \"Termfy spec format retired\"","exit":0},{"run":"bun test shared/tests/specsfy-adoption.test.ts -t \"every spec\"","exit":0},{"run":"find . -xtype l -not -path ./node_modules/*","exit":0}]} -->

**Checkpoint**: `git grep` pelo nome do arquivo retirado só acha registros de histórico.

#### Fase 4 — US-003 Manter a regra de paridade entre TUI e web (P1)

**Objetivo**: regra escrita nos seis arquivos e guardada por teste.
**Teste independente**: `bun test shared/tests/specsfy-adoption.test.ts -t "parity rule"`.

- [x] T012 [CODE] [US-003] Implementar a guarda da regra de paridade em AGENTS.md, V2.md, PROJECT.md, CONTRIBUTING.md e nas skills setupvibe-v2-dev e setupvibe-docs — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar o texto escrito pelo orquestrador nos seis arquivos.
  - [x] **EXECUTE**: Texto conferido sem mudança; o teste de T007 a T009 passa a guardar a frase de cada arquivo.
  - [x] **VERIFY**: Command focal do grupo "parity rule".
  - [x] **VISUAL**: Não aplicável: documentação sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria: a regra já estava em todos os arquivos.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["AGENTS.md","V2.md","PROJECT.md","CONTRIBUTING.md",".agents/skills/setupvibe-v2-dev/SKILL.md",".agents/skills/setupvibe-docs/SKILL.md"],"commands":[{"run":"bun test shared/tests/specsfy-adoption.test.ts -t \"parity rule\"","exit":0}]} -->

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/specsfy-adoption.test.ts, da suíte completa e da rastreabilidade — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001, NFR-002 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar a suíte, o typecheck e os gates do Ato III.
  - [x] **EXECUTE**: `bun test`, `bun run typecheck` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes e gates aprovados, registrados na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010 → T011 (depois do fechamento das 27
  retroativas) → T012 → T013.
- Tarefas paralelas: T001 a T009 são casos do mesmo arquivo, escritos juntos;
  T012 não depende de T010 e T011.
- Estratégia de MVP: US-001 e US-002, que deixam uma única fonte de specs.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Fechamento das specs 0001 a 0027 pelo lote paralelo antes da retirada.
- Binário local do Specsfy v2 e `SPECSFY_SKILLS_DIR` apontando para
  `.agents/skills`.

#### Riscos

- Outros agentes trabalham no mesmo worktree (0029, 0033 e o fechamento das
  retroativas) → esta spec toca só os arquivos listados na seção 8.
- Um `specsfy install` ou `update` futuro regrava as skills e pode trocar
  links por cópias → o AC-003 reprova e aponta a skill.
- A suíte completa pode falhar por trabalho em andamento de outra spec → a
  falha é registrada com o arquivo e não é atribuída a esta spec sem
  conferência.

#### Retrospectiva

- O RED de cinco casos foi observado antes da mudança; os quatro casos que
  guardam texto escrito antes da spec passaram no primeiro run, e a spec diz
  isso em vez de registrar RED.
- O primeiro desenho do AC-001 exigia `spec.json` em `draft`, o que o
  binário não grava; a 0035 de outro lote mostrou o erro (R-006).
- Rodar a suíte com o `HOME` falso do Specsfy em `/tmp` dá falso
  `DISK_SPACE`; a regressão roda com o `HOME` real.

#### Suposições

- O texto da regra de paridade escrito pelo orquestrador é o texto aceito.

### 17. Decisões

- **DEC-001**: o binário do Specsfy v2 é local
  (`specsfy`) enquanto a v2 não sai; o
  `specsfy` do PATH é a v1, e é ele que o MCP `specsfy` de `.mcp.json`,
  `.codex/config.toml`, `opencode.json` e do plugin do `agy` chama hoje.
  A troca do command do MCP fica para quando a v2 for publicada.
- **DEC-002**: `specsfy docs build` não se aplica: o `docs/` do SetupVibe é
  o manual das sete edições, medido por `bun run docs:coverage`; a projeção
  do `specsfy-documentator` apagaria o manual.
- **DEC-003**: o `check_traceability.mjs` do projeto foi ajustado pelo
  orquestrador para contar só os marcadores da própria spec
  (`// SPECSFY: SPEC-NNNN <IDs>`), porque os IDs `US-001` se repetem entre
  specs; os gates rodam com `SPECSFY_SKILLS_DIR=.agents/skills` para usar
  essa cópia.
- **DEC-004**: o `specsfy time start` não distingue agentes paralelos no
  mesmo projeto e fecha a entrada aberta de outro agente; os agentes
  paralelos usam só a entrada de tempo aberta por `tasks status`.
- **DEC-005**: o `AGENTS.md` fica abaixo de 24.000 bytes porque o `agy`
  corta cada arquivo de regras nesse tamanho; o teste do AC-002 guarda o
  limite.
- **DEC-006**: os registros de histórico (`specs/`, `legacy/`,
  `CHANGELOG.md`, `specs.md` e `.specsfy/changelog.json`) continuam podendo
  nomear o formato antigo; reescrevê-los apagaria a história das releases.
- **DEC-007**: as skills em `.claude/skills/specsfy-*` viram links, como as
  demais do projeto, em vez das cópias gravadas pelo instalador; a cópia da
  `specsfy-06-implement` já divergia da fonte.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:42:37.493Z: 1 → 4. Processo e documentação com um teste de repositório; depende do fechamento paralelo das 27 retroativas e de arquivos compartilhados.
