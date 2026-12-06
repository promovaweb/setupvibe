# Especificação integrada: Paridade entre Claude Code, Codex, Antigravity e OpenCode

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0020 |
| Slug | 0020-agents-parity |
| Status | Complete |
| Effort | 2 |
| Effort updated at | 2026-12-06T19:30:07.768Z |
| Effort rationale | Retroativo: organização de regras, skills e MCP entre agentes; 3 cenários em testes existentes e commands de conferência da estrutura. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é a organização do repositório para agentes: regras, skills, MCP e as skills que o binário instala. |
| Spec retroativa | Sim. Converte `specs/0020-agents-parity.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O repositório tinha cópias diferentes das skills para o Claude e para o Codex
e regras que só um agente lia. Um agente que abrisse o SetupVibe podia achar
regras, skills e MCP diferentes dos de outro agente.

#### Resultado desejado

Qualquer agente que abra o SetupVibe encontra as mesmas regras, as mesmas
skills e o mesmo MCP de registro de trabalho, e as skills `setupvibe` e
`setupvibe-server` ensinam um agente a operar o binário.

#### Métricas de sucesso

- `find . -xtype l` fora de `node_modules/` não imprime nada.
- `AGENTS.md` fica abaixo de 24.000 bytes e `CLAUDE.md` é um link para ele.
- Os testes de `shared/tests/maintenance.test.ts`, `linux/tests/edition.test.ts`,
  `server/tests/edition.test.ts`, `shared/tests/docs-cli-reference.test.ts` e
  `shared/tests/docs-coverage.test.ts` passam com 0 falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0020 entregou → skills `setupvibe`,
  `setupvibe-server` e `setupvibe-v2-dev`, formulário de bug que pede o
  `setupvibe report`, MCP do ClickUpfy para a lista SetupVibe v2, fonte única
  das skills em `.agents/skills/` com links para Claude e Codex, `CLAUDE.md`
  como link para `AGENTS.md` e plugin do Antigravity; entregue em
  `v2.0.0-dev.14`, `dev.31`, `dev.32` e `dev.40` (`CHANGELOG.md`).
- **R-002**: o estado de hoje, conferido em 2026-12-06 → `find . -xtype l
  -not -path './node_modules/*'` sem saída; `AGENTS.md` com 13.378 bytes;
  `readlink CLAUDE.md` devolve `AGENTS.md`; as 13 skills versionadas em
  `.agents/skills/` têm `.claude/skills/<nome>` e `.codex/skills/<nome>`
  apontando para `../../.agents/skills/<nome>`; a lista `1400510000002240`
  aparece em `.mcp.json`, `.codex/config.toml`, `opencode.json` e
  `.agents/plugins/setupvibe/mcp_config.json`.
- **R-003**: as skills `designfy*` e `specsfy-*` ainda não versionadas em
  `.agents/skills/` → pertencem ao trabalho de adoção do Specsfy (spec 0028),
  em andamento no worktree, e ficam fora desta conferência.
- **R-004**: as skills que o binário instala → `linux/skills/setupvibe/SKILL.md`
  e `server/skills/setupvibe-server/SKILL.md`; o exemplo
  `skill -- add promovaweb/herdrfy -g -a claude-code -a codex -a antigravity-cli -a opencode`
  fica em `shared/commands/maintenance.ts`.

#### Fontes e contexto consultados

- `specs/0020-agents-parity.md`, `CHANGELOG.md`, `AGENTS.md`, `V2.md`.
- Repositório: `.agents/skills/`, `.claude/skills/`, `.codex/skills/`,
  `.mcp.json`, `.codex/config.toml`, `opencode.json`,
  `.agents/plugins/setupvibe/`.
- Código: `shared/commands/maintenance.ts`, `linux/skills/`, `server/skills/`.
- Testes: `shared/tests/maintenance.test.ts`, `linux/tests/edition.test.ts`,
  `server/tests/edition.test.ts`, `shared/tests/docs-cli-reference.test.ts`,
  `shared/tests/docs-coverage.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e a receita de conversão retroativa do
  piloto da spec 0001.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a estrutura do repositório tem teste automatizado? → **A**: não. A
  evidência estrutural são os commands de conferência de R-002, rodados em
  2026-12-06; os testes cobrem as skills embutidas e a referência.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Fonte única das skills em `.agents/skills/` com links relativos.
- `CLAUDE.md` como link para `AGENTS.md`, abaixo de 24.000 bytes.
- MCP `setupvibe` do ClickUpfy espelhado nos quatro agentes.
- Skills `setupvibe` e `setupvibe-server` embutidas e instaláveis, e o command
  `skill` que repassa os argumentos ao CLI `skills`.

#### Fora de escopo

- O conteúdo das skills de desenvolvimento e o fluxo de registro no ClickUp.
- As skills do Specsfy e do Designfy (spec 0028).
- O formulário de bug do GitHub: não há teste nem conferência nesta conversão.

#### Atores

- **Agente de código**: Claude Code, Codex, Antigravity ou OpenCode abrindo o
  repositório.
- **Pessoa usuária**: instala as skills do SetupVibe nos seus agentes.

### 4. Princípios e restrições do projeto

- **PR-001**: `AGENTS.md` é o único arquivo de contexto e `CLAUDE.md` é um link
  relativo para ele (`AGENTS.md`).
- **PR-002**: o Antigravity corta cada arquivo de regras em 24.000 bytes
  (`AGENTS.md`).
- **PR-003**: o texto de cada skill não cita ferramenta exclusiva de um agente
  (`AGENTS.md`).

### 5. Histórias de usuário

#### US-001 — Encontrar as mesmas regras, skills e MCP em qualquer agente (P1)

Como agente de código ou pessoa usuária, quero que o repositório e o binário
ofereçam as mesmas regras, skills e MCP a todos os agentes, e que o binário
instale suas skills em qualquer um deles, para não depender de qual agente
abriu o projeto.

**Por que P1**: o desenvolvimento do SetupVibe é feito por vários agentes.
**Teste independente**: `bun test shared/tests/maintenance.test.ts linux/tests/edition.test.ts server/tests/edition.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-coverage.test.ts` passa e os commands de conferência de R-002 saem com 0.
**Requisitos**: FR-001

### 6. Cenários BDD de aceite

#### AC-001 — skill repassa os argumentos ao CLI skills

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Skills do SetupVibe nos agentes

  Scenario: setupvibe skill
    Given um CLI skills instalado em ~/.local/bin
    When a pessoa roda setupvibe skill -- <argumentos>
    Then o SetupVibe chama esse CLI com os mesmos argumentos e devolve a saída
```

#### AC-002 — As edições embutem a documentação lida pelos agentes

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Skills do SetupVibe nos agentes

  Scenario: --skill
    Given as edições linux e server
    When um agente pede --skill
    Then recebe a documentação embutida, com as mesmas seções em português e inglês
```

#### AC-003 — A referência documenta todo command, inclusive o exemplo de skill

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Skills do SetupVibe nos agentes

  Scenario: manuais
    Given os commands públicos de cada edição, com seus exemplos
    When o medidor lê os manuais
    Then cada command, inclusive skill e o exemplo que instala nos quatro agentes, aparece documentado com cobertura de 100%
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve manter as skills do projeto numa fonte em
  `.agents/skills/` com links relativos em `.claude/skills/` e
  `.codex/skills/`, `CLAUDE.md` como link para `AGENTS.md`, o MCP `setupvibe`
  espelhado em `.mcp.json`, `.codex/config.toml`, `opencode.json` e no plugin
  do Antigravity, e as skills `setupvibe` e `setupvibe-server` embutidas no
  binário e instaláveis pelo command `skill`.

#### Não funcionais

- **NFR-001**: Nenhum agente recebe regra, skill ou MCP diferente dos outros:
  nenhum link quebrado, `AGENTS.md` abaixo de 24.000 bytes e o mesmo texto de
  skill para todos.
  **Verificação**: `test -z "$(find . -xtype l -not -path './node_modules/*')"`,
  `test $(wc -c < AGENTS.md) -lt 24000` e os testes da seção 12.

#### Erros e casos-limite

- Link de skill quebrado → `find . -xtype l` o imprime.
- `AGENTS.md` acima de 24.000 bytes → o Antigravity corta as regras.
- CLI `skills` ausente → o command `skill` usa o `npx`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre a organização de regras e skills entre
agentes; a conversão seguiu as regras do `AGENTS.md`.

#### Contexto existente

- Bun 1.4.5 e TypeScript (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `.agents/skills/<nome>/`: fonte canônica; `.claude/skills/<nome>` e
  `.codex/skills/<nome>`: links relativos.
- `.mcp.json` e espelhos: `.codex/config.toml`, `opencode.json`,
  `.agents/plugins/setupvibe/mcp_config.json`.
- `linux/skills/setupvibe/`, `server/skills/setupvibe-server/` e o command
  `skill` de `shared/commands/maintenance.ts`.

#### Migrations

- Não aplicável: não há banco nem arquivo de estado novo nesta spec.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- O command `skill`, que repassa os argumentos ao CLI `skills`.

#### Views e experiência

- Não aplicável.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0020-agents-parity/
  spec.md
AGENTS.md  CLAUDE.md -> AGENTS.md
.agents/skills/<nome>/  .claude/skills/<nome>  .codex/skills/<nome>
.mcp.json  .codex/config.toml  opencode.json  .agents/plugins/setupvibe/
linux/skills/setupvibe/SKILL.md  server/skills/setupvibe-server/SKILL.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Skill do projeto | nome da pasta | fonte em `.agents/skills/` | dois links relativos |
| Servidor MCP | nome em `.mcp.json` | mesma lista `1400510000002240` | três espelhos |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Skill do projeto | criada | link nos dois agentes | ligada | `find . -xtype l` vazio |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é a organização do
  repositório e o command `skill`.

#### Stack e convenções de interface

- Não aplicável nesta spec.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: o agente lê os arquivos do repositório diretamente.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a leitura direta dos arquivos.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

- Não aplicável: o projeto não usa React.

#### Estados e acessibilidade

- Não aplicável.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera tela.

#### APIs expostas

- CLI: `skill -- <argumentos>` e `--skill`.

#### APIs externas utilizadas

- CLI `skills` (pacote `skills` do npm), por `~/.local/bin/skills` ou `npx`.

#### Documentação das APIs consultadas

- `shared/commands/maintenance.ts`.

#### Eventos e outros contratos

- Formato aberto `SKILL.md`.

### 11. Estratégia TDD

- **Unidade**: documentação embutida das edições.
- **Integração/contrato**: command `skill` por processo, com um CLI `skills`
  falso; medidor dos manuais.
- **BDD/aceite**: os cenários AC-001 a AC-003 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável nesta spec.
- **Verificação manual**: os commands de conferência de R-002, rodados em
  2026-12-06; não há teste automatizado da estrutura do repositório.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "skill passes its arguments"`: 1 pass | T005 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `linux/tests/edition.test.ts`, `server/tests/edition.test.ts` e `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test linux/tests/edition.test.ts server/tests/edition.test.ts shared/tests/maintenance.test.ts -t "skill embeds\|both editions embed Portuguese"`: 3 pass | T005 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/docs-cli-reference.test.ts` e `shared/tests/docs-coverage.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-coverage.test.ts -t "documents every public command\|documentation coverage is 100%"`: 28 pass | T005 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Integração | `shared/tests/maintenance.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Unidade | `linux/tests/edition.test.ts`, `server/tests/edition.test.ts`, `shared/tests/maintenance.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Documentação | `shared/tests/docs-cli-reference.test.ts`, `shared/tests/docs-coverage.test.ts` | Passed: 28 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0020` (antes com `--allow-draft`) e `specsfy gate findings 0020`
- **Achados**: nenhum erro; US 1, FR 1, NFR 1, AC 3, DEC 2; cada US, FR e NFR com três AC; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0020` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 5 tarefas, 3 TDD, 1 CODE, 1 regressão; 6 de 6 IDs cobertos. As 3 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0020`, `specsfy gate acceptance 0020`, `specsfy gate evidence 0020 --delivery` e `specsfy verify --spec 0020`
- **Achados**:
  - `gate trace`: aprovado, 6 de 6 IDs cobertos em 5 arquivos de teste, com 6 linhas de marcador `// SPECSFY: SPEC-0020 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 3 de 3 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T004 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T005): `bun test linux/tests/edition.test.ts server/tests/edition.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-coverage.test.ts shared/tests/maintenance.test.ts`: 89 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0020`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. A tarefa `[CODE]` registra a organização
entregue entre `v2.0.0-dev.14` e `dev.40`, conferida em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar o caso de AC-001 em shared/tests/maintenance.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "skill passes its arguments to the installed skills CLI".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em linux/tests/edition.test.ts, server/tests/edition.test.ts e shared/tests/maintenance.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "--skill embeds the Linux documentation", "--skill embeds the server documentation" e "both editions embed Portuguese and English with the same sections".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as duas edições com skill.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/docs-cli-reference.test.ts e shared/tests/docs-coverage.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "${id} cli.md documents every public command (${doc.language})" e "${id} documentation coverage is 100% (${language})", gerados para as sete edições nos dois idiomas.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 28 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os dois arquivos também são declarados pelas specs 0019, 0021 e 0025; ver a seção 16.

#### Fase 2 — US-001 Encontrar as mesmas regras, skills e MCP em qualquer agente (P1)

**Objetivo**: fonte única das skills, regras e MCP espelhados, skills do binário.
**Teste independente**: os testes de T001 a T003 e os commands de conferência de R-002.

- [x] T004 [CODE] [US-001] Organizar as skills em .agents/skills/, o link CLAUDE.md e o MCP em .mcp.json e espelhos — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001 a T003 e a organização entregue entre `v2.0.0-dev.14` e `dev.40`.
  - [x] **EXECUTE**: Organização existente: fonte única em `.agents/skills/`, links em `.claude/skills/` e `.codex/skills/`, `CLAUDE.md` como link, MCP espelhado e skills `setupvibe` e `setupvibe-server`.
  - [x] **VERIFY**: Commands de conferência no comentário abaixo, todos com exit 0: nenhum link quebrado, `AGENTS.md` com 13.378 bytes, 13 de 13 skills ligadas nos dois agentes, a lista `1400510000002240` nos quatro arquivos de MCP e `bun run docs:coverage` em 100%.
  - [x] **VISUAL**: Não aplicável: organização de arquivos sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: A estrutura não tem teste automatizado; ver a seção 16.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["AGENTS.md","CLAUDE.md",".mcp.json",".codex/config.toml","opencode.json",".agents/plugins/setupvibe/mcp_config.json","linux/skills/setupvibe/SKILL.md","server/skills/setupvibe-server/SKILL.md","shared/commands/maintenance.ts"],"commands":[{"run":"test -z \"$(find . -xtype l -not -path './node_modules/*')\"","exit":0},{"run":"test $(wc -c < AGENTS.md) -lt 24000","exit":0},{"run":"test \"$(readlink CLAUDE.md)\" = AGENTS.md","exit":0},{"run":"for n in $(git ls-files .agents/skills | cut -d/ -f3 | sort -u); do test \"$(readlink .claude/skills/$n)\" = \"../../.agents/skills/$n\" && test \"$(readlink .codex/skills/$n)\" = \"../../.agents/skills/$n\" || exit 1; done","exit":0},{"run":"grep -q 1400510000002240 .mcp.json && grep -q 1400510000002240 .codex/config.toml && grep -q 1400510000002240 opencode.json && grep -q 1400510000002240 .agents/plugins/setupvibe/mcp_config.json","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun test shared/tests/maintenance.test.ts linux/tests/edition.test.ts server/tests/edition.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-coverage.test.ts -t \"skill passes its arguments|skill embeds|both editions embed Portuguese|documents every public command|documentation coverage is 100%\"","exit":0}]} -->

#### Fase final — Qualidade

- [x] T005 [TEST] Executar a regressão de shared/tests/maintenance.test.ts, linux/tests/edition.test.ts, server/tests/edition.test.ts, shared/tests/docs-cli-reference.test.ts e shared/tests/docs-coverage.test.ts — Refs: US-001, FR-001, NFR-001 — Depends: T004
  - [x] **PREP**: Identificar as suítes da spec, os commands de conferência e os gates do Ato III.
  - [x] **EXECUTE**: Rodar as cinco suítes, os commands de conferência e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T003 → T004 → T005.
- Tarefas paralelas: T001 a T003 são independentes.
- Estratégia de MVP: a fonte única das skills, que elimina as cópias divergentes.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Sistema de arquivos com links simbólicos; Git para listar as skills versionadas.

#### Riscos

- A estrutura do repositório (links, tamanho do `AGENTS.md`, espelhos do MCP)
  não tem teste automatizado → a evidência são os commands de conferência de
  T004, que precisam ser repetidos a cada mudança.
- Os marcadores `// SPECSFY: SPEC-0020 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/docs-cli-reference.test.ts` e `shared/tests/docs-coverage.test.ts`
  também são declarados pelas specs 0019, 0021 e 0025, e
  `shared/tests/maintenance.test.ts` pelas specs 0010 e 0019 → como o
  `gate trace` conta IDs sem o número da spec, marcadores de outra spec nesses
  arquivos contam para esta.
- O formulário de bug que pede o `setupvibe report` não tem conferência nesta
  conversão.

#### Suposições

- O estado atual do repositório é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o estado atual do
  repositório e dos testes, sem RED inventado — a alternativa de copiar o
  texto antigo deixaria a spec falsa.
- **DEC-002**: usar os commands de conferência como evidência da estrutura —
  não há teste automatizado dela, e a regra de processo do lote aceita
  commands de conferência para specs de processo.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:30:07.768Z: 1 → 2. Retroativo: organização de regras, skills e MCP entre agentes; 3 cenários em testes existentes e commands de conferência da estrutura.
