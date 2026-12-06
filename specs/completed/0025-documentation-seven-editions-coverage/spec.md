# Especificação integrada: Documentação oficial das sete edições, cobertura de 100% e skill de manutenção

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0025 |
| Slug | 0025-documentation-seven-editions-coverage |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-06T19:22:10.324Z |
| Effort rationale | Retroativo: manuais das sete edições em dois idiomas, medidor de cobertura, prints com frescor e skill setupvibe-docs; 9 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é documentação, o medidor de cobertura e os prints da TUI; nenhuma tela muda. |
| Spec retroativa | Sim. Converte `specs/0025-documentation-seven-editions-coverage.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Quem usa o SetupVibe 2 precisava achar, para a edição da própria máquina, cada
command, argumento e option com explicação, saída, recusas e exemplos. Quatro
edições tinham manual e três (`macos`, `windows`, `wsl`) tinham só um parágrafo
embutido, e nada media se a documentação acompanhava o código.

#### Resultado desejado

A documentação tem quatro camadas, cada fato numa só: a referência por edição
embutida no binário (oito tópicos em pt-BR e inglês, impressos por `--skill` e
`docs`), o mapa entre edições (`docs/comandos.md` e `docs/en/commands.md`), os
guias por edição (`docs/guias/`) e o guia do usuário (`docs/user/`).
`bun run docs:coverage` mede a cobertura por edição e idioma e sai com 1 abaixo
de 100%; os prints da TUI saem de `bun run screenshots` com teste de frescor; a
skill `setupvibe-docs` descreve o padrão e o fluxo.

#### Métricas de sucesso

- `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.
- `bun test shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/documentation-images.test.ts shared/tests/screenshots-fresh.test.ts` passa com 0 falhas.
- `setupvibe macos|windows|wsl --skill cli` imprime o manual completo.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0025 entregou → medidor
  `shared/docs/coverage.ts` com `scripts/docs-coverage.ts`, manuais de
  `macos`, `windows` e `wsl` com os oito tópicos em dois idiomas, revisão dos
  manuais das outras edições, mapa, guias, guia do usuário, prints com teste
  de frescor e a skill `setupvibe-docs`; entregue em `v2.0.0-dev.47`
  (`CHANGELOG.md`).
- **R-002**: a spec antiga cita `desktop/docs/` e as letras `R, M, W, L, O, D,
  S`; a spec 0026 trocou a `desktop` pela `linux` (`linux/docs/`) e as letras
  passaram a `R, M, W, WS, O, L, S`. A spec descreve o estado atual.
- **R-003**: escrever os manuais command por command levantou defeitos
  herdados nas edições nativas; os manuais descreveram o comportamento da
  época e a correção ficou na spec 0027.
- **R-004**: `bun run validate` e `bun run ebook` da época não foram refeitos
  nesta conversão; o brief proíbe os dois. A evidência são os testes de
  documentação e `bun run docs:coverage` rodados em 2026-12-06.

#### Fontes e contexto consultados

- `specs/0025-documentation-seven-editions-coverage.md`, `CHANGELOG.md` e `V2.md`.
- Código: `shared/docs/coverage.ts`, `scripts/docs-coverage.ts`,
  `platforms/editions.ts`, `scripts/screenshots.ts`,
  `.agents/skills/setupvibe-docs/SKILL.md`.
- Documentos: `docs/README.md`, `docs/comandos.md`, `docs/en/commands.md`,
  `docs/edicoes.md`, `docs/guias/`, `docs/user/`, `platforms/*/docs/`.
- Testes: `shared/tests/docs-coverage.test.ts`, `shared/tests/docs-cli-reference.test.ts`,
  `shared/tests/docs-mcp-reference.test.ts`, `shared/tests/docs-reference.test.ts`,
  `shared/tests/documentation-images.test.ts`, `shared/tests/screenshots-fresh.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e a skill `setupvibe-docs`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o atual, conferido nos documentos e nos testes em 2026-12-06.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Referência por edição com oito tópicos em dois idiomas, embutida no binário.
- Mapa de commands, guias por edição, guia do usuário e `docs/README.md`.
- Medidor `bun run docs:coverage` e testes de documentação nas sete edições.
- Prints da TUI com manifesto e teste de frescor.
- Skill `setupvibe-docs`.

#### Fora de escopo

- Publicação em `/docs/setupvibe/` no site.
- Correção dos defeitos herdados que os manuais levantaram (spec 0027).
- Troca da `desktop` pela `linux` (spec 0026).

#### Atores

- **Pessoa usuária**: lê o manual da edição da própria máquina.
- **Agente**: lê `--skill` e mantém a documentação pela skill `setupvibe-docs`.

### 4. Princípios e restrições do projeto

- **PR-001**: toda mudança de command, option, tool, tela, setting ou exit code
  atualiza os manuais no mesmo trabalho e termina com `docs:coverage` em 100%
  (`AGENTS.md`).
- **PR-002**: o `docs/` deste repositório é o manual das sete edições, não a
  projeção do `specsfy-documentator`.

### 5. Histórias de usuário

#### US-001 — Achar a referência completa da minha edição (P1)

Como pessoa usuária, quero a referência da minha edição com cada command,
argumento, option, setting, exit code e tool, em pt-BR e em inglês, para usar o
binário sem adivinhar.

**Por que P1**: três edições não tinham manual.
**Teste independente**: `bun test shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Medir a cobertura da documentação (P1)

Como agente que mantém a documentação, quero um medidor que aponte o command,
a option, o exit code, a setting, a tool, a tecla ou a variável sem
documentação, para fechar cada mudança em 100%.

**Por que P1**: sem medida a documentação volta a se separar do código.
**Teste independente**: `bun test shared/tests/docs-coverage.test.ts -t "meter"` passa.
**Requisitos**: FR-002

#### US-003 — Ver prints atuais da TUI nos documentos (P2)

Como pessoa usuária, quero prints da TUI que batam com a tela de hoje, nos dois
idiomas, para reconhecer o que vejo.

**Por que P2**: print velho confunde, mas não muda a máquina.
**Teste independente**: `bun test shared/tests/documentation-images.test.ts shared/tests/screenshots-fresh.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Cobertura de 100% por edição e idioma

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Referência por edição

  Scenario: medida da cobertura
    Given as sete edições e os dois idiomas
    When o teste mede a documentação de cada edição
    Then a cobertura é 100% em cada uma
```

#### AC-002 — Manuais de CLI, MCP e configuração completos

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Referência por edição

  Scenario: manuais por tópico
    Given o registro de commands, as tools do MCP e o esquema de settings
    When os testes leem cli.md, mcp.md e configuration.md de cada edição e idioma
    Then cada command público, tópico de --skill, tool, resource, prompt e setting com tipo, padrão, valores e cinco exemplos aparece
```

#### AC-003 — Exit codes e links resolvidos

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Referência por edição

  Scenario: tabelas e links
    Given as tabelas de exit codes, os README das pastas e os links relativos
    When os testes conferem os manuais
    Then cada exit code aparece com o nome, cada README liga todos os manuais e nenhum link relativo quebra
```

#### AC-004 — O medidor dá 100% num manual completo

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Medidor de cobertura

  Scenario: manual completo
    Given um manual de exemplo com tudo documentado
    When o medidor roda
    Then devolve 100%
```

#### AC-005 — O medidor aponta option e command ausentes

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Medidor de cobertura

  Scenario: lacunas de CLI
    Given um manual sem uma option e outro sem um command
    When o medidor roda
    Then aponta a option com o command e o arquivo e o command no manual e no mapa
```

#### AC-006 — O medidor aponta exemplos, exit code, setting, campo, tecla, variável e pasta

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Medidor de cobertura

  Scenario: demais lacunas
    Given exemplos repetidos, um exit code, um valor de setting, um campo de tool, uma tecla e uma variável sem documentação, e uma pasta ausente
    When o medidor roda
    Then aponta cada lacuna e conta a pasta ausente como 0%
```

#### AC-007 — Cada print registra edição, tela, estado, idioma, tamanho e hash

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Prints da TUI

  Scenario: manifesto
    Given os manifestos de docs/images
    When o teste lê cada entrada
    Then lista exatamente os PNG da pasta, com edição, tela, estado, idioma, tamanho e hash, e a cópia em inglês ao lado
```

#### AC-008 — Os prints batem com a tela de hoje

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Prints da TUI

  Scenario: frescor
    Given os prints de docs/images
    When o teste desenha o quadro da TUI de hoje
    Then cada imagem bate com o quadro
```

#### AC-009 — Imagens locais existem e cabem no limite

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Prints da TUI

  Scenario: imagens citadas
    Given as imagens citadas nos Markdown, nos guias em inglês e nos manuais embutidos
    When o teste confere arquivos e formato
    Then todas existem, usam PNG indexado e docs/images cabe em 24 MiB
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Cada edição deve ter a referência com os tópicos `README`, `cli`,
  `tui`, `mcp`, `configuration`, `exit-codes`, `troubleshooting` e `migration`
  em pt-BR e em inglês, embutida no binário e impressa por `--skill [topic]` e
  `docs [topic]`, cobrindo cada command, argumento, option, exit code
  declarado, setting com tipo, padrão e valores, tool com cada campo, resource,
  prompt, tela e tecla.
- **FR-002**: `bun run docs:coverage` deve medir a cobertura por edição e
  idioma a partir do registro de commands, de `SETTINGS_SCHEMA`, das descrições
  de exit code, das tools e das telas, apontar cada lacuna com o arquivo e sair
  com 1 abaixo de 100%.
- **FR-003**: Os prints da TUI devem sair de `bun run screenshots` nos dois
  idiomas, com manifesto por pasta, e o teste de frescor deve falhar quando uma
  tela muda sem o print ser regenerado.

#### Não funcionais

- **NFR-001**: pt-BR e inglês mantêm a mesma estrutura e os mesmos exemplos.
  **Verificação**: casos de AC-001, AC-002 e AC-007, que rodam por idioma.

#### Erros e casos-limite

- Cobertura abaixo de 100% → `docs:coverage` sai com 1 e lista as lacunas.
- Pasta de manual ausente → 0% para a edição.
- Print diferente do quadro de hoje → teste de frescor falha.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre a documentação do SetupVibe; a entrega
seguiu a skill `setupvibe-docs`.

#### Contexto existente

- Bun 1.4.5 e TypeScript. Manuais em Markdown com `.markdownlint.json`.

#### Arquitetura e módulos

- `shared/docs/coverage.ts`: cálculo da cobertura.
- `scripts/docs-coverage.ts`: tabela, `--json` e `--edition <id>`.
- `platforms/editions.ts`: embute os manuais de `platforms/macos/docs/`,
  `platforms/windows/docs/` e `platforms/wsl/docs/`.
- `scripts/screenshots.ts`: prints e manifestos.
- `.agents/skills/setupvibe-docs/SKILL.md`: padrão e fluxo.

#### Migrations

- Não aplicável: não há banco.

#### Models

- Manifestos de imagens em `docs/images/<tipo>/`.

#### Controllers e casos de uso

- `--skill [topic]` e `docs [topic]` existentes, com os manuais novos.

#### Views e experiência

- Markdown em `docs/` e nos `docs/` de cada edição.

#### Queries e repositórios

- Leitura dos manuais e do registro de commands pelo medidor.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0025-documentation-seven-editions-coverage/
  spec.md
shared/docs/coverage.ts  scripts/docs-coverage.ts  scripts/screenshots.ts
platforms/editions.ts  platforms/{macos,windows,wsl}/docs/
docs/README.md  docs/comandos.md  docs/en/commands.md  docs/guias/  docs/user/
.agents/skills/setupvibe-docs/SKILL.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Manual | edição, tópico e idioma | seções por command na ordem do padrão | oito por edição e idioma |
| Print | arquivo PNG | edição, tela, estado, idioma, tamanho e hash | cópia em inglês ao lado |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Print | atual | tela muda | velho | teste de frescor falha até regenerar |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é documentação; os prints
  mostram telas que outras specs desenharam.

#### Stack e convenções de interface

- Não aplicável.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: `docs/README.md` leva o leitor à camada certa.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a leitura dos documentos e `--skill`.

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

- Script `docs:coverage` do `package.json`; conteúdo de `--skill` e `docs` nas
  edições `macos`, `windows` e `wsl`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `.agents/skills/setupvibe-docs/SKILL.md`.

#### Eventos e outros contratos

- Ordem das seções de cada command: finalidade, Sintaxe, Argumentos e options,
  Saída, Efeitos persistentes, Permissões, Recusas e exit codes, Limites e
  cinco exemplos.

### 11. Estratégia TDD

- **Unidade**: medidor sobre manuais de exemplo.
- **Integração/contrato**: testes que leem os manuais reais contra o registro de commands, tools e settings.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/docs-coverage.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-coverage.test.ts -t "documentation coverage is 100%"`: 14 pass, 0 fail | T013 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/docs-cli-reference.test.ts`, `shared/tests/docs-mcp-reference.test.ts`, `shared/tests/docs-reference.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts -t "cli\.md documents every public command\|cli\.md lists every --skill topic\|mcp\.md documents every tool, resource and prompt\|every folder publishes the six reference manuals\|every settings type, default and accepted value\|configuration manuals keep five distinct examples"`: 45 pass, 0 fail | T013 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/docs-reference.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-reference.test.ts -t "every exit code appears with its name\|each README links to every manual\|relative links of the reference manuals resolve"`: 3 pass, 0 fail | T013 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/docs-coverage.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-coverage.test.ts -t "the meter measures 100% on a complete manual"`: 1 pass, 0 fail | T013 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/docs-coverage.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-coverage.test.ts -t "the meter reports a missing option\|the meter reports a missing command"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/docs-coverage.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-coverage.test.ts -t "the meter reports repeated examples\|the meter reports a missing MCP field\|the meter counts a missing folder as 0%"`: 3 pass, 0 fail | T013 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/documentation-images.test.ts` | Não observado (retroativo) | `bun test shared/tests/documentation-images.test.ts -t "each TUI screenshot records edition, screen, state, language\|manifest lists exactly the PNGs"`: 3 pass, 0 fail | T013 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/screenshots-fresh.test.ts` | Não observado (retroativo) | `bun test shared/tests/screenshots-fresh.test.ts -t "every image matches the frame the TUI draws today"`: 2 pass, 0 fail | T013 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/documentation-images.test.ts` | Não observado (retroativo) | `bun test shared/tests/documentation-images.test.ts -t "local images of the Markdown files exist\|screenshots use indexed PNG"`: 2 pass, 0 fail | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Integração | `shared/tests/docs-coverage.test.ts` | Passed: 14 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Integração | `shared/tests/docs-cli-reference.test.ts`, `shared/tests/docs-mcp-reference.test.ts`, `shared/tests/docs-reference.test.ts` | Passed: 45 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Integração | `shared/tests/docs-reference.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/docs-coverage.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/docs-coverage.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Unidade | `shared/tests/docs-coverage.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Integração | `shared/tests/documentation-images.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Integração | `shared/tests/screenshots-fresh.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Integração | `shared/tests/documentation-images.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0025` (antes com `--allow-draft`) e `specsfy gate findings 0025`
- **Achados**: nenhum erro; US 3, FR 3, NFR 1, AC 9, DEC 2; cada US, FR e NFR com três AC ou mais; `gate findings` sem finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0025` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 16 de 16 IDs cobertos. As 9 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0025`, `specsfy gate acceptance 0025`, `specsfy gate evidence 0025 --delivery` e `specsfy verify --spec 0025`
- **Achados**:
  - `gate trace`: aprovado, 16 de 16 IDs cobertos em 6 arquivos de teste, com 21 linhas de marcador `// SPECSFY: SPEC-0025 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T013): `bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-coverage.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/documentation-images.test.ts shared/tests/screenshots-fresh.test.ts`: 76 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0025`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o que foi
entregue em `v2.0.0-dev.47`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar o caso de AC-001 em shared/tests/docs-coverage.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "${id} documentation coverage is 100% (${language})", que gera um teste por edição e idioma.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 14 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: as 14 combinações passam.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/docs-cli-reference.test.ts, shared/tests/docs-mcp-reference.test.ts e shared/tests/docs-reference.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes de `cli.md`, tópicos de `--skill`, `mcp.md`, pastas com os manuais, settings e exemplos de configuração.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 45 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os três tópicos por edição e idioma.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/docs-reference.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "every exit code appears with its name in the exit-code tables", "each README links to every manual of its folder" e "relative links of the reference manuals resolve".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem tabelas e links.

- [x] T004 [TEST] [TDD] [US-002] Registrar o caso de AC-004 em shared/tests/docs-coverage.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "the meter measures 100% on a complete manual".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre o manual completo.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/docs-coverage.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the meter reports a missing option with its command and file" e "the meter reports a missing command in the manual and in the map".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as lacunas de CLI.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/docs-coverage.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes de exemplos repetidos, exit code e valor de setting, campo de tool, tecla e variável, e pasta ausente.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as demais lacunas.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/documentation-images.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes do manifesto por pasta e do registro de cada print com a cópia em inglês.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste; as imagens são conferidas pelo próprio caso.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os manifestos.

- [x] T008 [TEST] [TDD] [US-003] Registrar o caso de AC-008 em shared/tests/screenshots-fresh.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "docs/images/${kind}: every image matches the frame the TUI draws today", um teste por pasta.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste; o caso compara a imagem com o quadro.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: as duas pastas batem.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/documentation-images.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "local images of the Markdown files exist, including the English guides and the embedded manuals" e "screenshots use indexed PNG and docs/images fits in 24 MiB".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem existência, formato e tamanho.

#### Fase 2 — US-001 Achar a referência completa da minha edição (P1)

**Objetivo**: manuais das sete edições embutidos no binário.
**Teste independente**: `bun test shared/tests/docs-cli-reference.test.ts`: 28 pass, 0 fail.

- [x] T010 [CODE] [US-001] Implementar os manuais em platforms/macos/docs/cli.md, platforms/windows/docs/cli.md e platforms/wsl/docs/cli.md, o mapa em docs/comandos.md e o embutimento em platforms/editions.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o que foi entregue em `v2.0.0-dev.47`.
  - [x] **EXECUTE**: Documentos existentes: oito tópicos por edição e idioma, mapa, guias, guia do usuário e `docs/README.md`.
  - [x] **VERIFY**: `bun test shared/tests/docs-cli-reference.test.ts`: 28 pass, 0 fail; `bun test shared/tests/docs-mcp-reference.test.ts`: 14 pass, 0 fail; `bun test shared/tests/docs-reference.test.ts`: 7 pass, 0 fail; `bun run main.ts wsl --skill cli`: exit 0.
  - [x] **VISUAL**: Não aplicável: documentação sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["platforms/macos/docs/cli.md","platforms/windows/docs/cli.md","platforms/wsl/docs/cli.md","docs/comandos.md","docs/en/commands.md","docs/README.md","platforms/editions.ts"],"commands":[{"run":"bun test shared/tests/docs-cli-reference.test.ts","exit":0},{"run":"bun test shared/tests/docs-mcp-reference.test.ts","exit":0},{"run":"bun test shared/tests/docs-reference.test.ts","exit":0},{"run":"bun run main.ts wsl --skill cli","exit":0}]} -->

#### Fase 3 — US-002 Medir a cobertura da documentação (P1)

**Objetivo**: medidor e skill de manutenção.
**Teste independente**: `bun test shared/tests/docs-coverage.test.ts`: 20 pass, 0 fail.

- [x] T011 [CODE] [US-002] Implementar o medidor em shared/docs/coverage.ts e scripts/docs-coverage.ts e a skill em .agents/skills/setupvibe-docs/SKILL.md — Refs: US-002, FR-002, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006.
  - [x] **EXECUTE**: Código existente do medidor e texto da skill `setupvibe-docs`.
  - [x] **VERIFY**: `bun test shared/tests/docs-coverage.test.ts`: 20 pass, 0 fail; `bun run docs:coverage`: exit 0, 100% em todas as edições e idiomas.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","AC-004","AC-005","AC-006"],"files":["shared/docs/coverage.ts","scripts/docs-coverage.ts",".agents/skills/setupvibe-docs/SKILL.md"],"commands":[{"run":"bun test shared/tests/docs-coverage.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase 4 — US-003 Ver prints atuais da TUI nos documentos (P2)

**Objetivo**: prints e manifestos.
**Teste independente**: `bun test shared/tests/documentation-images.test.ts shared/tests/screenshots-fresh.test.ts`.

- [x] T012 [CODE] [US-003] Implementar os prints em scripts/screenshots.ts com os manifestos de docs/images — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009.
  - [x] **EXECUTE**: Código existente: captura nos dois idiomas, manifesto por pasta e PNG indexado.
  - [x] **VERIFY**: `bun test shared/tests/documentation-images.test.ts`: 5 pass, 0 fail; `bun test shared/tests/screenshots-fresh.test.ts`: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: os prints são conferidos contra o quadro de hoje pelo teste de frescor.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["scripts/screenshots.ts"],"commands":[{"run":"bun test shared/tests/documentation-images.test.ts","exit":0},{"run":"bun test shared/tests/screenshots-fresh.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/docs-coverage.test.ts, shared/tests/docs-cli-reference.test.ts, shared/tests/docs-mcp-reference.test.ts, shared/tests/docs-reference.test.ts, shared/tests/documentation-images.test.ts e shared/tests/screenshots-fresh.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: Os seis arquivos de teste de documentação, `bun run docs:coverage` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010–T012 → T013.
- Tarefas paralelas: T001 a T009 são independentes; T010 a T012 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Registro de commands, tools, settings e telas das sete edições.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0025 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- Os casos de AC-001, AC-002 e AC-008 são gerados por laço; um marcador acima
  da linha `test(` cobre todas as edições, idiomas ou pastas do laço.
- `bun run validate` e `bun run ebook` da entrega não foram refeitos (R-004).

#### Suposições

- O estado atual dos documentos é o estado aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o estado atual dos
  documentos e dos testes, sem RED inventado — a spec antiga cita
  `desktop/docs/`, que a spec 0026 trocou por `linux/docs/`.
- **DEC-002**: os manuais descrevem o comportamento do binário, mesmo com
  defeito; a correção dos defeitos herdados ficou na spec 0027.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:22:10.324Z: 1 → 5. Retroativo: manuais das sete edições em dois idiomas, medidor de cobertura, prints com frescor e skill setupvibe-docs; 9 cenários conferidos em testes existentes.
