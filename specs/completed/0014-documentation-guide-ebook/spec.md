# Especificação integrada: Documentação embutida, guia do usuário, ebook e prints

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0014 |
| Slug | 0014-documentation-guide-ebook |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-06T19:23:52.117Z |
| Effort rationale | Retroativo: documentação embutida em dois idiomas, manuais conferidos por testes, guia e prints; 9 cenários conferidos em testes de documentação, ebook sem conferência por falta do xmllint. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é documentação embutida, manuais e imagens; nenhuma tela é criada ou alterada. |
| Spec retroativa | Sim. Converte `specs/0014-documentation-guide-ebook.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Um agente precisava da referência exata de cada command dentro do binário, e uma
pessoa precisava de um guia da primeira instalação ao servidor. Sem conferência
automática, os dois textos se afastavam do código a cada command ou option nova.

#### Resultado desejado

`--skill [topic]` e `docs [topic]` imprimem a documentação embutida em português ou
inglês, com os tópicos `cli`, `tui`, `mcp`, `config`, `exit-codes`,
`troubleshooting`, `migration`, `inventory` e `reference`. O guia do usuário em
`docs/user/`, o mapa de commands, os guias por edição e os prints de `docs/images/`
ficam no repositório, e testes de documentação falham quando um command, option,
tool, setting, exit code, link ou imagem fica sem documentação.

#### Métricas de sucesso

- `bun run docs:coverage` mede 100% em todas as edições e idiomas.
- Os testes `shared/tests/docs-cli-reference.test.ts`, `shared/tests/docs-mcp-reference.test.ts`, `shared/tests/docs-reference.test.ts` e `shared/tests/documentation-images.test.ts` passam com 0 falhas.
- `setupvibe linux docs cli` imprime o manual do CLI com exit 0.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0014 entregou → documentação embutida em português e inglês com `docs --lang`, manual do CLI com cinco exemplos por command, tópicos `troubleshooting`, `migration` e `inventory`, guia em `docs/user/` com ebook em PDF e EPUB, mapa de commands, guias por edição e prints determinísticos; entregue de `v2.0.0-dev.13` a `v2.0.0-dev.38` (`CHANGELOG.md`).
- **R-002**: número de edições → a spec antiga falava de quatro edições (`desktop`, `server`, `omarchy`, `remote`). A spec 0025 levou a documentação às sete edições com cobertura medida, e a spec 0026 trocou a `desktop` pela `linux`. Os testes de hoje percorrem as sete; a spec descreve o comportamento atual.
- **R-003**: `bun run ebook:verify` → rodado em 2026-12-06 e reprovado nesta máquina: `xmllint não pôde ser executado: Executable not found in $PATH`. A conferência do ebook fica sem evidência nesta conversão; o build do ebook (`bun run ebook`) e os prints (`bun run screenshots`) não foram rodados, por regra do trabalho.

#### Fontes e contexto consultados

- `specs/0014-documentation-guide-ebook.md`, `CHANGELOG.md`, `V2.md` e a skill `setupvibe-docs`.
- Código: `shared/core/cli/registry.ts` (`SKILL_TOPICS`), `shared/docs/`, `scripts/screenshots.ts`, `scripts/docs-coverage.ts`, `.ebook/build-ebook.mjs`.
- Testes: os arquivos citados na seção 14.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `CLISPEC.md` e `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a evidência de uma spec de documentação é o quê? → **A**: os testes de documentação e os commands de conferência (`bun run docs:coverage`), rodados em 2026-12-06.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Documentação embutida em português e inglês (`SETUPVIBE_LANG`, depois `LANG`, ou `docs --lang`), pelo command `docs` e pela option global `--skill`.
- Manual do CLI com propósito, sintaxe, argumentos e options, saída, efeitos, permissões, recusas com exit codes, limites e cinco exemplos por command.
- Tópicos `troubleshooting`, `migration` e `inventory`.
- Guia do usuário em `docs/user/` e ebook em PDF e EPUB por `bun run ebook`.
- Mapa `docs/comandos.md`, guias por edição em `docs/guias/` e prints determinísticos em `docs/images/` por `bun run screenshots`.

#### Fora de escopo

- Documentação das sete edições com cobertura de 100% (spec 0025).
- Telas da TUI que os prints mostram (specs 0007, 0013 e 0023).

#### Atores

- **Agente**: lê a referência pelo `--skill` ou pelo `docs`.
- **Pessoa usuária**: lê o guia, os guias por edição e o ebook.

### 4. Princípios e restrições do projeto

- **PR-001**: toda mudança de command, option, tool, tela, setting, exit code ou variável atualiza os manuais no mesmo trabalho (`AGENTS.md`, skill `setupvibe-docs`).
- **PR-002**: a documentação é embutida no binário e sai em português e inglês (`V2.md`).
- **PR-003**: Markdown segue `MARKDOWN.md` e `.markdownlint.json` (`AGENTS.md`).

### 5. Histórias de usuário

#### US-001 — Ler a documentação embutida no idioma certo (P1)

Como agente ou pessoa usuária, quero `--skill` e `docs` com os tópicos do binário
em português ou inglês, para ler a referência sem sair do terminal.

**Por que P1**: é a referência que os agentes usam.
**Teste independente**: `bun test shared/tests/maintenance.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Confiar que os manuais acompanham o código (P1)

Como agente, quero que os manuais de CLI, MCP, configuração e exit codes falhem
nos testes quando o código muda sem eles, para nunca ler uma referência velha.

**Por que P1**: uma referência errada leva o agente a chamar o binário errado.
**Teste independente**: `bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Ler o guia com prints que existem (P2)

Como pessoa usuária, quero um guia com o mapa de commands, um guia por edição e
prints das telas que existem e batem com o manifesto, para aprender o SetupVibe
sem imagens quebradas.

**Por que P2**: completa a documentação para pessoas.
**Teste independente**: `bun test shared/tests/documentation-images.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Idioma escolhido por SETUPVIBE_LANG e LANG

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Documentação embutida

  Scenario: idioma da documentação
    Given SETUPVIBE_LANG, um LANG pt e outro LANG
    When o binário escolhe o idioma
    Then SETUPVIBE_LANG vence, um LANG pt dá português e o resto dá inglês
```

#### AC-002 — Português e inglês com as mesmas seções

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Documentação embutida

  Scenario: dois idiomas
    Given as edições com a documentação embutida
    When o teste compara os dois idiomas
    Then cada edição embute português e inglês com as mesmas seções
```

#### AC-003 — docs imprime um tópico e substitui o antigo skill

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Documentação embutida

  Scenario: command docs
    Given um tópico da lista
    When a pessoa roda docs com o tópico
    Then o tópico é impresso e o command de documentação é docs, não mais skill
```

#### AC-004 — Manual do CLI cobre commands e tópicos

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-004
Feature: Manuais de referência

  Scenario: cli.md por edição e idioma
    Given o registry de cada edição
    When o teste percorre o cli.md em cada idioma
    Then todo command público e todo tópico de --skill estão documentados
```

#### AC-005 — Manual do MCP cobre tools, resources e prompts

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-005
Feature: Manuais de referência

  Scenario: mcp.md por edição e idioma
    Given o registro do MCP de cada edição
    When o teste percorre o mcp.md
    Then toda tool, resource e prompt estão documentados
```

#### AC-006 — Configuração, exit codes e links conferidos

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Manuais de referência

  Scenario: manuais de referência
    Given as settings, os exit codes e os links dos manuais
    When o teste percorre as pastas
    Then cada pasta publica os seis manuais, cada setting e exit code aparece com tipo, padrão e nome, há cinco exemplos distintos e cada link relativo resolve
```

#### AC-007 — Imagens citadas existem

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Guia e prints

  Scenario: imagens do Markdown
    Given o Markdown do guia, dos guias em inglês e dos manuais embutidos
    When o teste confere as imagens locais
    Then cada imagem citada existe
```

#### AC-008 — Manifesto lista exatamente os PNGs

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Guia e prints

  Scenario: manifesto dos prints
    Given as pastas docs/images/cli e docs/images/tui
    When o teste confere os manifestos
    Then cada manifesto lista exatamente os PNGs da pasta e cada print da TUI registra edição, tela, estado, idioma, tamanho e hash
```

#### AC-009 — PNG de paleta indexada dentro do limite

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Guia e prints

  Scenario: tamanho dos prints
    Given os PNGs de docs/images
    When o teste confere formato e tamanho
    Then os prints usam PNG de paleta indexada e a pasta cabe em 24 MiB
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve imprimir a documentação embutida por `setupvibe <edição> --skill [topic]` e por `docs [topic]` (com `--lang`), em português ou inglês (`SETUPVIBE_LANG`, depois `LANG`), com os tópicos `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` e `reference`.
- **FR-002**: O sistema deve manter, por edição e idioma, o manual do CLI (propósito, sintaxe, argumentos e options, saída, efeitos, permissões, recusas com exit codes, limites e cinco exemplos por command), o do MCP, o de configuração e o de exit codes, conferidos por testes que falham quando um item registrado fica sem documentação ou um link relativo não resolve.
- **FR-003**: O sistema deve manter o guia do usuário em `docs/user/` (com ebook em PDF e EPUB por `bun run ebook`), o mapa `docs/comandos.md`, os guias por edição em `docs/guias/` e os prints em `docs/images/`, gerados por `bun run screenshots` com dados fixos em PNG de paleta indexada e listados num manifesto.

#### Não funcionais

- **NFR-001**: A documentação de referência não se afasta do código: todo command, option, tópico, tool, resource, prompt, setting e exit code registrado aparece no manual da edição e do idioma. **Verificação**: `bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts` e `bun run docs:coverage`.

#### Erros e casos-limite

- Command, option ou tópico sem documentação → o teste da edição e do idioma falha com o nome.
- Link relativo quebrado ou imagem ausente → o teste falha com o arquivo.
- PNG fora do manifesto ou manifesto com PNG ausente → o teste falha.
- `xmllint` ausente → `bun run ebook:verify` para com erro antes de conferir o ebook.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy; a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5 e TypeScript; o ebook usa `.ebook/build-ebook.mjs` e o `xmllint`; os prints usam o renderizador de teste do OpenTUI.

#### Arquitetura e módulos

- Manuais por edição em `<edição>/docs/` e `en/`, embutidos no binário.
- `shared/core/cli/registry.ts`: `SKILL_TOPICS` e o command `docs`.
- `docs/user/`, `docs/comandos.md`, `docs/guias/` e `docs/images/`.
- `scripts/screenshots.ts`, `scripts/docs-coverage.ts` e `.ebook/build-ebook.mjs`.

#### Migrations

- Não aplicável: não há banco.

#### Models

- Manifestos JSON dos prints em `docs/images/cli/` e `docs/images/tui/`.

#### Controllers e casos de uso

- Command `docs` e a option global `--skill` do núcleo.

#### Views e experiência

- Markdown impresso no terminal; PDF e EPUB do ebook; PNG e SVG dos prints.

#### Queries e repositórios

- Leitura dos manuais embutidos e do registry de cada edição.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0014-documentation-guide-ebook/
  spec.md
<edição>/docs/  <edição>/docs/en/
docs/user/  docs/comandos.md  docs/guias/  docs/images/
scripts/screenshots.ts  scripts/docs-coverage.ts  .ebook/build-ebook.mjs
shared/tests/docs-*.test.ts  shared/tests/documentation-images.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Manual | `<edição>/docs/<tópico>.md` e a cópia em `en/` | seções fixas por tópico | um por edição, tópico e idioma |
| Print | PNG em `docs/images/cli/` ou `docs/images/tui/` | paleta indexada, registrado no manifesto com edição, tela, estado, idioma, tamanho e hash | citado pelo guia |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Manual | conferido | command novo sem documentação | teste reprovado | corrigido no mesmo trabalho |

#### Migração e retenção

- Os prints antigos saem do manifesto e da pasta juntos, e a pasta cabe em 24 MiB.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é a documentação embutida, os manuais e as imagens; nenhuma tela é criada ou alterada.

#### Stack e convenções de interface

- Não aplicável nesta spec: nenhuma tela é criada ou alterada.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe <edição> docs [topic]` ou `--skill [topic]` diretamente, ou lê os arquivos do repositório.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a linha de comando.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

- Não aplicável: o projeto não usa React.

#### Estados e acessibilidade

- Não aplicável. `output.colors` e `NO_COLOR` desligam as cores da saída.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera tela.

#### APIs expostas

- CLI: `docs [topic] [--lang <lang>]` e a option global `--skill [topic]`.

#### APIs externas utilizadas

- `xmllint` e as ferramentas do ebook em `.ebook/`.

#### Documentação das APIs consultadas

- Skill `setupvibe-docs`, `shared/docs/` e `.ebook/build-ebook.mjs`.

#### Eventos e outros contratos

- Manifestos dos prints em `docs/images/`.

### 11. Estratégia TDD

- **Unidade**: idioma, seções, tópicos e manifestos.
- **Integração/contrato**: os testes de documentação percorrem a árvore pública de cada edição e idioma; `bun run docs:coverage` mede a cobertura.
- **E2E**: o ebook (`bun run ebook:verify`) reprovou nesta máquina por falta do `xmllint`.
- **Verificação manual**: nenhuma.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "SETUPVIBE_LANG wins, then a pt\* LANG means Portuguese"`: 1 pass, 0 fail | T013 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "both editions embed Portuguese and English with the same sections"`: 1 pass, 0 fail | T013 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/commands.test.ts` e `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/commands.test.ts shared/tests/maintenance.test.ts -t "docs prints a topic\|docs replaces the old skill command for the embedded documentation"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/docs-cli-reference.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-cli-reference.test.ts -t "cli\.md documents every public command\|cli\.md lists every --skill topic"`: 28 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/docs-mcp-reference.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-mcp-reference.test.ts -t "mcp\.md documents every tool, resource and prompt"`: 14 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/docs-reference.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-reference.test.ts -t "every folder publishes the six reference manuals\|every settings key appears in the configuration manuals\|every settings type, default and accepted value is documented\|configuration manuals keep five distinct examples\|every exit code appears with its name\|each README links to every manual of its folder\|relative links of the reference manuals resolve"`: 7 pass, 0 fail | T013 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/documentation-images.test.ts` | Não observado (retroativo) | `bun test shared/tests/documentation-images.test.ts -t "local images of the Markdown files exist"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/documentation-images.test.ts` | Não observado (retroativo) | `bun test shared/tests/documentation-images.test.ts -t "manifest lists exactly the PNGs\|each TUI screenshot records edition, screen, state, language, size and hash"`: 3 pass, 0 fail | T013 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/documentation-images.test.ts` | Não observado (retroativo) | `bun test shared/tests/documentation-images.test.ts -t "screenshots use indexed PNG and docs/images fits in 24 MiB"`: 1 pass, 0 fail | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Integração | `shared/tests/commands.test.ts`, `shared/tests/maintenance.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-004 | Unidade | `shared/tests/docs-cli-reference.test.ts` | Passed: 28 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-005 | Unidade | `shared/tests/docs-mcp-reference.test.ts` | Passed: 14 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade | `shared/tests/docs-reference.test.ts` | Passed: 7 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade | `shared/tests/documentation-images.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/documentation-images.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/documentation-images.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0014` (antes com `--allow-draft`) e `specsfy gate findings 0014`
- **Achados**: nenhum erro; US 3, FR 3, NFR 1, AC 9, DEC 2; cada US, FR e NFR com três AC ou mais; 0 findings.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0014` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 16 de 16 IDs cobertos. As 9 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0014`, `specsfy gate acceptance 0014`, `specsfy gate evidence 0014 --delivery` e `specsfy verify --spec 0014`
- **Achados**:
  - `gate trace`: aprovado, 16 de 16 IDs cobertos em 6 arquivos de teste, com 18 linhas de marcador `// SPECSFY: SPEC-0014 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T013): `bun test shared/tests/commands.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/documentation-images.test.ts shared/tests/maintenance.test.ts`: 120 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0014`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.13`, `v2.0.0-dev.25`, `v2.0.0-dev.26`, `v2.0.0-dev.37` e `v2.0.0-dev.38`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar o caso de AC-001 em shared/tests/maintenance.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "SETUPVIBE_LANG wins, then a pt* LANG means Portuguese".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar o caso de AC-002 em shared/tests/maintenance.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "both editions embed Portuguese and English with the same sections".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/commands.test.ts e shared/tests/maintenance.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "docs prints a topic", "docs replaces the old skill command for the embedded documentation".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/docs-cli-reference.test.ts — Refs: AC-004, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "cli.md documents every public command", "cli.md lists every --skill topic".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 28 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T005 [TEST] [TDD] [US-002] Registrar o caso de AC-005 em shared/tests/docs-mcp-reference.test.ts — Refs: AC-005, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "mcp.md documents every tool, resource and prompt".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 14 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/docs-reference.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "every folder publishes the six reference manuals", "every settings key appears in the configuration manuals", "every settings type, default and accepted value is documented", "configuration manuals keep five distinct examples", "every exit code appears with its name", "each README links to every manual of its folder", "relative links of the reference manuals resolve".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 7 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T007 [TEST] [TDD] [US-003] Registrar o caso de AC-007 em shared/tests/documentation-images.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "local images of the Markdown files exist".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/documentation-images.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "manifest lists exactly the PNGs", "each TUI screenshot records edition, screen, state, language, size and hash".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T009 [TEST] [TDD] [US-003] Registrar o caso de AC-009 em shared/tests/documentation-images.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "screenshots use indexed PNG and docs/images fits in 24 MiB".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

#### Fase 2 — US-001 Ler a documentação embutida (P1)

**Objetivo**: documentação embutida em dois idiomas.
**Teste independente**: `bun test shared/tests/maintenance.test.ts -t "documentation languages"`.

- [x] T010 [CODE] [US-001] Implementar a documentação embutida em shared/core/cli/registry.ts, linux/docs/cli.md e linux/docs/en/cli.md — Refs: US-001, FR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.13` e `v2.0.0-dev.25`.
  - [x] **EXECUTE**: Código existente: `SKILL_TOPICS`, o command `docs` com `--lang` e os manuais embutidos de cada edição.
  - [x] **VERIFY**: Commands da linha AC-001 da seção 11: 1 pass, 0 fail; linha AC-002 da seção 11: 1 pass, 0 fail; linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","AC-001","AC-002","AC-003"],"files":["shared/core/cli/registry.ts","linux/docs/cli.md","linux/docs/en/cli.md"],"commands":[{"run":"bun test shared/tests/maintenance.test.ts -t \"SETUPVIBE_LANG wins, then a pt\\* LANG means Portuguese\"","exit":0},{"run":"bun test shared/tests/maintenance.test.ts -t \"both editions embed Portuguese and English with the same sections\"","exit":0},{"run":"bun test shared/tests/commands.test.ts shared/tests/maintenance.test.ts -t \"docs prints a topic|docs replaces the old skill command for the embedded documentation\"","exit":0},{"run":"HOME=/tmp/claude-1001/s/411161753136/scratchpad/svhome bun run linux/src/main.ts linux docs cli > /dev/null","exit":0}]} -->

**Checkpoint**: `setupvibe linux docs cli` imprime o manual.

#### Fase 3 — US-002 Manuais que acompanham o código (P1)

**Objetivo**: manuais de referência conferidos.
**Teste independente**: `bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts`.

- [x] T011 [CODE] [US-002] Implementar os manuais de referência em linux/docs/cli.md, linux/docs/mcp.md e scripts/docs-coverage.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006 e o código entregue em `v2.0.0-dev.26` e `v2.0.0-dev.37`.
  - [x] **EXECUTE**: Código existente: os manuais de CLI, MCP, configuração e exit codes de cada edição e idioma e o medidor de cobertura.
  - [x] **VERIFY**: Commands da linha AC-004 da seção 11: 28 pass, 0 fail; linha AC-005 da seção 11: 14 pass, 0 fail; linha AC-006 da seção 11: 7 pass, 0 fail; `bun run docs:coverage`: 100% em todas as edições e idiomas.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["linux/docs/cli.md","linux/docs/mcp.md","scripts/docs-coverage.ts"],"commands":[{"run":"bun test shared/tests/docs-cli-reference.test.ts -t \"cli\\.md documents every public command|cli\\.md lists every --skill topic\"","exit":0},{"run":"bun test shared/tests/docs-mcp-reference.test.ts -t \"mcp\\.md documents every tool, resource and prompt\"","exit":0},{"run":"bun test shared/tests/docs-reference.test.ts -t \"every folder publishes the six reference manuals|every settings key appears in the configuration manuals|every settings type, default and accepted value is documented|configuration manuals keep five distinct examples|every exit code appears with its name|each README links to every manual of its folder|relative links of the reference manuals resolve\"","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

**Checkpoint**: `bun run docs:coverage` mede 100%.

#### Fase 4 — US-003 Guia com prints que existem (P2)

**Objetivo**: guia, mapa, guias por edição e prints.
**Teste independente**: `bun test shared/tests/documentation-images.test.ts`.

- [x] T012 [CODE] [US-003] Implementar o guia e os prints em docs/comandos.md, docs/user/00-visao-geral.md, docs/guias/linux.md e scripts/screenshots.ts — Refs: US-003, FR-003, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009 e o código entregue em `v2.0.0-dev.37` e `v2.0.0-dev.38`.
  - [x] **EXECUTE**: Código existente: `docs/user/`, `docs/comandos.md`, `docs/guias/`, `docs/images/` e `scripts/screenshots.ts`.
  - [x] **VERIFY**: Commands da linha AC-007 da seção 11: 1 pass, 0 fail; linha AC-008 da seção 11: 3 pass, 0 fail; linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","AC-007","AC-008","AC-009"],"files":["docs/comandos.md","docs/user/00-visao-geral.md","docs/guias/linux.md","scripts/screenshots.ts"],"commands":[{"run":"bun test shared/tests/documentation-images.test.ts -t \"local images of the Markdown files exist\"","exit":0},{"run":"bun test shared/tests/documentation-images.test.ts -t \"manifest lists exactly the PNGs|each TUI screenshot records edition, screen, state, language, size and hash\"","exit":0},{"run":"bun test shared/tests/documentation-images.test.ts -t \"screenshots use indexed PNG and docs/images fits in 24 MiB\"","exit":0}]} -->

**Checkpoint**: cada imagem citada existe e está no manifesto.

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/maintenance.test.ts, shared/tests/commands.test.ts, shared/tests/docs-cli-reference.test.ts, shared/tests/docs-mcp-reference.test.ts, shared/tests/docs-reference.test.ts e shared/tests/documentation-images.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/maintenance.test.ts shared/tests/commands.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/documentation-images.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010–T012 → T013.
- Tarefas paralelas: T001 a T009 são independentes; T010 a T012 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, a referência que os agentes leem.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; `xmllint` para `bun run ebook:verify`.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0014 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `bun run ebook:verify` não roda sem o `xmllint` → a conferência do ebook (manifesto, hashes, links e fontes) ficou sem evidência nesta conversão.
- Os testes de documentação também servem às specs 0025 e 0026 → os marcadores dessas linhas precisam do prefixo da spec.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do código e dos testes, sem RED inventado; a alternativa de copiar o texto antigo deixaria a spec falsa onde o código mudou.
- **DEC-002**: descrever as sete edições atuais no lugar das quatro da época, porque os testes de hoje percorrem as sete; a spec 0025 levou a documentação às sete edições e a spec 0026 trocou a `desktop` pela `linux`.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:23:52.117Z: 1 → 3. Retroativo: documentação embutida em dois idiomas, manuais conferidos por testes, guia e prints; 9 cenários conferidos em testes de documentação, ebook sem conferência por falta do xmllint.
