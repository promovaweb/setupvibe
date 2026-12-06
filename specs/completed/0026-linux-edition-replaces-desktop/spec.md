# Especificação integrada: Edição `linux` no lugar da `desktop`

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0026 |
| Slug | 0026-linux-edition-replaces-desktop |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:15:49.191Z |
| Effort rationale | Retroativo: troca da edição desktop pela linux, recusa de desktop em todo contrato e base comum; 6 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A edição `linux` herda as mesmas telas da `desktop` no Linux, sem mudança de tela; a entrega é o registro das edições, os instaladores e o CI. |
| Spec retroativa | Sim. Converte `specs/0026-linux-edition-replaces-desktop.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A edição `desktop` nasceu genérica (macOS, Linux e Windows) e ficou
redundante depois das edições nativas da spec 0023: no macOS e no Windows o
binário já escolhia `macos` e `windows`, e o único papel que sobrou para ela
era o Linux com interface gráfica. As edições nativas ainda eram montadas a
partir dela.

#### Resultado desejado

A edição `desktop` deixa de existir e dá lugar à `linux`, para Linux com
interface gráfica que não é Omarchy (Debian, Ubuntu, Linux Mint e Zorin), com a
mesma árvore de commands, catálogo, telas e tools. As sete edições ficam na
ordem `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server`, e
nenhuma é montada a partir de outra: a base comum vive em `platforms/base.ts`.

#### Métricas de sucesso

- `setupvibe linux about --json` informa a edição `linux`.
- `setupvibe desktop ...` e `edition set desktop` saem com erro de uso.
- `bun test linux/tests/edition.test.ts shared/tests/platform-editions.test.ts shared/tests/edition-dispatch.test.ts shared/tests/mcp-editions.test.ts` passa com 0 falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0026 entregou → `desktop/` virou `linux/`,
  as constantes de edição deixaram de citar `desktop`, a base comum saiu para
  `platforms/base.ts`, os instaladores e o CI passaram a usar `linux`,
  `macos` e `windows`, e os manuais foram para `linux/docs/`; entregue em
  `v2.0.0-dev.48` (`CHANGELOG.md`).
- **R-002**: a sugestão de sucessora da `desktop` (`desktopSuccessor`, campo
  `successor` de `setupvibe edition`), criada pela spec 0023, saiu nesta spec.
- **R-003**: os defeitos herdados nas edições nativas que os manuais da spec
  0025 levantaram ficaram para a spec 0027.

#### Fontes e contexto consultados

- `specs/0026-linux-edition-replaces-desktop.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/core/app/edition.ts`, `shared/commands/edition.ts`,
  `shared/startup.ts`, `platforms/base.ts`, `platforms/editions.ts`,
  `linux/src/edition.ts`, `install.sh`, `install.ps1`.
- Testes: `linux/tests/edition.test.ts`, `shared/tests/platform-editions.test.ts`,
  `shared/tests/edition-dispatch.test.ts`, `shared/tests/mcp-editions.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e `linux/docs/`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: por que uma edição `linux` única e não uma por distro? → **A**: o Luiz
  considerou `ubuntu`, `debian` e `mint` e ficou com a `linux`, com a distro
  resolvida por dentro (nota de 2026-12-06).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Edição `linux` com a recusa de macOS, Windows, Omarchy e WSL.
- Ordem das sete edições e a edição sugerida na primeira execução.
- `desktop` recusada como edição em todo lugar e `edition.json` com `desktop`
  tratado como sem edição salva.
- Base comum sem nome de edição em `platforms/base.ts`.
- Instaladores e workflows do CI com `linux`, `macos` e `windows`.

#### Fora de escopo

- Defeitos herdados nas edições nativas (spec 0027).
- Famílias novas de distribuição, como Fedora.
- O conteúdo dos manuais (spec 0025); aqui só a pasta e as letras mudam.

#### Atores

- **Pessoa usuária no Linux gráfico**: roda `setupvibe linux ...`.
- **Script, instalador ou agente**: passa a edição por argumento, variável ou campo `edition`.

### 4. Princípios e restrições do projeto

- **PR-001**: uma edição por tipo de máquina, com nome claro (`V2.md`).
- **PR-002**: a versão 2 ainda não foi lançada, então não há alias nem
  migração da `desktop`.
- **PR-003**: nenhuma edição é montada a partir de outra (`platforms/base.ts`).

### 5. Histórias de usuário

#### US-001 — Usar a edição linux no Linux gráfico (P1)

Como pessoa usuária num Linux com interface gráfica, quero a edição `linux`
com o mesmo catálogo, telas e tools da antiga `desktop`, e que ela me indique a
edição certa quando estou em outro sistema.

**Por que P1**: é a edição padrão do Linux gráfico.
**Teste independente**: `bun test linux/tests/edition.test.ts shared/tests/platform-editions.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Não encontrar mais a edição desktop (P1)

Como script ou agente, quero que `desktop` seja recusada como edição em todo
lugar e que um estado salvo com `desktop` valha como sem edição, para não cair
numa edição que não existe mais.

**Por que P1**: evita a edição sem dono.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts shared/tests/mcp-editions.test.ts` passa.
**Requisitos**: FR-002

### 6. Cenários BDD de aceite

#### AC-001 — O binário da edição linux se identifica

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Edição linux

  Scenario: metadados e documentação
    Given o binário montado com a edição linux
    When a pessoa chama --version, --skill e about --json
    Then recebe o nome e a versão, a documentação da linux e a edição linux com a pasta de dados compartilhada
```

#### AC-002 — Ordem das edições e sugestão na primeira execução

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Edição linux

  Scenario: registro e sugestão
    Given as sete edições registradas e sistemas detectados de Windows, macOS, Omarchy, Linux gráfico e Linux sem tela
    When o SetupVibe lista as edições e sugere uma
    Then a ordem é remote, macos, windows, wsl, omarchy, linux, server e a sugestão é a nativa, omarchy, linux, remote ou server
```

#### AC-003 — A edição linux indica a edição certa fora do Linux gráfico

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Edição linux

  Scenario: sistema de outra edição
    Given a edição linux num macOS, num Windows, numa Omarchy ou numa WSL
    When o SetupVibe confere a edição contra o sistema
    Then recusa e aponta macos, windows, omarchy ou wsl
```

#### AC-004 — edition set recusa desktop e o estado antigo vale como vazio

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-004
Feature: Fim da edição desktop

  Scenario: escolha salva
    Given um edition.json salvo com desktop
    When a pessoa roda edition set desktop e depois um command sem edição
    Then edition set sai com USAGE e a lista das sete, e o command pede a edição como se nada estivesse salvo
```

#### AC-005 — Uma edição salva não transforma desktop em command

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-005
Feature: Fim da edição desktop

  Scenario: primeiro argumento
    Given uma edição válida salva
    When a pessoa roda setupvibe desktop system
    Then desktop não é lido como edição nem como command válido
```

#### AC-006 — Schemas e tools do MCP não aceitam desktop

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Fim da edição desktop

  Scenario: contratos publicados
    Given os JSON Schemas do estado e o campo edition das tools do MCP
    When o SetupVibe valida desktop como edição
    Then o schema não contém desktop, o campo recusa o valor e a descrição não cita Desktop como padrão
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve registrar a edição `linux` para Debian, Ubuntu,
  Linux Mint e Zorin com sessão gráfica, com a árvore de commands, o catálogo,
  as telas e as tools da antiga `desktop`; recusar macOS, Windows, Omarchy e
  WSL com exit code 11 indicando a edição certa; registrar as sete edições na
  ordem `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server`; e
  sugerir a nativa no macOS e no Windows, `omarchy` na Omarchy, `linux` no
  Linux gráfico, `remote` em Debian ou Ubuntu sem interface e `server` nos
  demais Linux sem interface.
- **FR-002**: O sistema não deve aceitar `desktop` como edição no primeiro
  argumento, em `edition set`, em `SETUPVIBE_EDITION`, no `--edition` dos
  instaladores nem no campo `edition` das tools; um `edition.json` com
  `desktop` vale como sem edição salva, e o campo `successor` sai de
  `setupvibe edition`.

#### Não funcionais

- **NFR-001**: Nenhum contrato publicado (schemas, tools, mensagens de
  recusa) cita `desktop` como edição. **Verificação**: casos de AC-004, AC-005
  e AC-006.

#### Erros e casos-limite

- `edition set desktop` → exit code 2 (`USAGE`) com a lista das sete.
- Command sem edição e `edition.json` com `desktop` → exit code 15 (`EDITION_REQUIRED`).
- `setupvibe linux` no macOS ou no Windows → exit code 11 com a edição indicada.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre o registro de edições do SetupVibe.

#### Contexto existente

- Bun 1.4.5, TypeScript e zod 4 (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `shared/core/app/edition.ts`: `EDITIONS` e `EDITION_CAPABILITIES`.
- `shared/commands/edition.ts`: `platformEdition`, `suggestedEdition` e `editionRefusal`.
- `platforms/base.ts`: base de desenvolvimento sem nome de edição.
- `linux/src/edition.ts` e `linux/src/main.ts`: a edição `linux`.
- `install.sh` e `install.ps1`: valores aceitos em `--edition`.

#### Migrations

- Não aplicável: não há banco. `edition.json` não mudou de `schemaVersion`;
  o valor `desktop` passa a ser lido como ausente.

#### Models

- Enum de edição nos schemas zod de `shared/state/schemas.ts` e nos JSON
  Schemas de `shared/schemas/`.

#### Controllers e casos de uso

- Command `edition` e `edition set`, despacho por primeiro argumento em
  `shared/core/run.ts`.

#### Views e experiência

- Mensagem do exit code 15 com as sete edições.

#### Queries e repositórios

- Leitura de `~/.setupvibe/edition.json` e da detecção do sistema.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0026-linux-edition-replaces-desktop/
  spec.md
linux/  src/edition.ts  src/main.ts  docs/  inventory.json  tests/edition.test.ts
platforms/base.ts  platforms/editions.ts
shared/core/app/edition.ts  shared/commands/edition.ts  shared/startup.ts
install.sh  install.ps1
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Edição | id em `EDITIONS` | capabilities, sistemas aceitos, inventário | sete edições |
| Escolha salva | `edition.json` | `schemaVersion`, `edition` entre as sete | uma por usuário |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Escolha salva | `desktop` | leitura pelo binário | sem edição salva | arquivo não é reescrito |

#### Migração e retenção

- Sem migração: a versão 2 não foi lançada (PR-002).

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. As telas da `linux` são as que a
  `desktop` tinha no Linux, sem mudança.

#### Stack e convenções de interface

- Não aplicável.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe linux <command>`.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a linha de comando.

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

- `edition set <edition>` com os sete valores; `setupvibe edition` sem o campo `successor`.
- `SETUPVIBE_EDITION` e `--edition` dos instaladores sem `desktop`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `linux/docs/cli.md` e `CLISPEC.md`.

#### Eventos e outros contratos

- Enum de edição dos JSON Schemas em `shared/schemas/`.

### 11. Estratégia TDD

- **Unidade**: registro, ordem, sugestão e recusa por sistema.
- **Integração/contrato**: CLI por processo (`edition set`, primeiro
  argumento), schemas e tools do MCP.
- **BDD/aceite**: os cenários AC-001 a AC-006 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: o contêiner Debian 13 com a edição `linux` da época, não refeito nesta conversão.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `linux/tests/edition.test.ts` | Não observado (retroativo) | `bun test linux/tests/edition.test.ts -t "--version prints the binary name\|--skill embeds the Linux documentation\|about --json reports the Linux edition"`: 3 pass, 0 fail | T009 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/platform-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/platform-editions.test.ts -t "the seven editions are registered in order\|the suggested edition: native on Windows and macOS"`: 2 pass, 0 fail | T009 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/platform-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/platform-editions.test.ts -t "the Linux edition runs on Linux and points macOS"`: 1 pass, 0 fail | T009 |
| US-002, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "desktop is not an edition: edition set refuses it"`: 1 pass, 0 fail | T009 |
| US-002, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "a saved edition does not turn desktop into a command"`: 1 pass, 0 fail | T009 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/platform-editions.test.ts`, `shared/tests/mcp-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/platform-editions.test.ts shared/tests/mcp-editions.test.ts -t "MCP, schemas and commands share the edition\|the edition field no longer names Desktop"`: 2 pass, 0 fail | T009 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | `linux/tests/edition.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/platform-editions.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Unidade | `shared/tests/platform-editions.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-004 | Integração | `shared/tests/edition-dispatch.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-005 | Integração | `shared/tests/edition-dispatch.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade e contrato | `shared/tests/platform-editions.test.ts`, `shared/tests/mcp-editions.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0026` (antes com `--allow-draft`) e `specsfy gate findings 0026`
- **Achados**: nenhum erro; US 2, FR 2, NFR 1, AC 6, DEC 2; cada US, FR e NFR com três AC ou mais; `gate findings` sem finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0026` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 9 tarefas, 6 TDD, 2 CODE, 1 regressão; 11 de 11 IDs cobertos. As 6 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0026`, `specsfy gate acceptance 0026`, `specsfy gate evidence 0026 --delivery` e `specsfy verify --spec 0026`
- **Achados**:
  - `gate trace`: aprovado, 11 de 11 IDs cobertos em 4 arquivos de teste, com 10 linhas de marcador `// SPECSFY: SPEC-0026 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 6 de 6 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T007 a T008 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T009): `bun test linux/tests/edition.test.ts shared/tests/edition-dispatch.test.ts shared/tests/mcp-editions.test.ts shared/tests/platform-editions.test.ts`. A primeira execução, com `HOME` no `/tmp` (tmpfs com 3,2 GB livres), deu 38 pass, 1 fail: os casos que chamam `auto` ou `security apply` pararam no preflight de disco (`DISK_SPACE`, exit 14, que pede 10 GB livres na pasta pessoal), sem relação com o código da spec. Repetida com `HOME` e `TMPDIR` no disco: 39 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0026`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.48`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em linux/tests/edition.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "--version prints the binary name and the package version", "--skill embeds the Linux documentation" e "about --json reports the Linux edition and the shared data directory".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os metadados da edição.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/platform-editions.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the seven editions are registered in order, with the core capabilities" e "the suggested edition: native on Windows and macOS, Omarchy, Linux with a graphical session, Remote or Server headless".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O primeiro caso também prova a spec 0023; registrado na seção 16.

- [x] T003 [TEST] [TDD] [US-001] Registrar o caso de AC-003 em shared/tests/platform-editions.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "the Linux edition runs on Linux and points macOS, Windows, Omarchy and WSL to their editions".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre os quatro sistemas recusados.

- [x] T004 [TEST] [TDD] [US-002] Registrar o caso de AC-004 em shared/tests/edition-dispatch.test.ts — Refs: AC-004, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "desktop is not an edition: edition set refuses it and a saved desktop counts as no edition".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre o set e o estado salvo.

- [x] T005 [TEST] [TDD] [US-002] Registrar o caso de AC-005 em shared/tests/edition-dispatch.test.ts — Refs: AC-005, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "a saved edition does not turn desktop into a command".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre o primeiro argumento.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/platform-editions.test.ts e shared/tests/mcp-editions.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "MCP, schemas and commands share the edition of each concurrent request, with WSL state apart" e "the edition field no longer names Desktop as the Windows and macOS default".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O primeiro caso também prova o estado da WSL da spec 0023; registrado na seção 16.

#### Fase 2 — US-001 Usar a edição linux no Linux gráfico (P1)

**Objetivo**: edição `linux`, ordem e sugestão.
**Teste independente**: `bun test linux/tests/edition.test.ts shared/tests/platform-editions.test.ts`.

- [x] T007 [CODE] [US-001] Implementar a edição linux em linux/src/edition.ts, shared/core/app/edition.ts, shared/commands/edition.ts e platforms/base.ts — Refs: US-001, FR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.48`.
  - [x] **EXECUTE**: Código existente: `EDITIONS`, `EDITION_CAPABILITIES`, `suggestedEdition`, `editionRefusal`, a base de desenvolvimento e a edição `linux`.
  - [x] **VERIFY**: `bun test linux/tests/edition.test.ts`: 3 pass, 0 fail; `bun test shared/tests/platform-editions.test.ts`: 12 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: registro de edição sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T007","refs":["US-001","FR-001","AC-001","AC-002","AC-003"],"files":["linux/src/edition.ts","shared/core/app/edition.ts","shared/commands/edition.ts","platforms/base.ts"],"commands":[{"run":"bun test linux/tests/edition.test.ts","exit":0},{"run":"bun test shared/tests/platform-editions.test.ts","exit":0}]} -->

**Checkpoint**: `setupvibe linux about --json` informa a edição `linux`.

#### Fase 3 — US-002 Não encontrar mais a edição desktop (P1)

**Objetivo**: `desktop` recusada em todo lugar.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts shared/tests/mcp-editions.test.ts`.

- [x] T008 [CODE] [US-002] Implementar a recusa de desktop em shared/startup.ts, shared/commands/edition.ts, install.sh e install.ps1 — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006.
  - [x] **EXECUTE**: Código existente: leitura de `edition.json` sem `desktop`, recusa de edição desconhecida, enum dos schemas e instaladores sem `desktop`.
  - [x] **VERIFY**: `bun test shared/tests/edition-dispatch.test.ts`: 7 pass, 0 fail; `bun test shared/tests/mcp-editions.test.ts`: 17 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: recusa no CLI sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T008","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/startup.ts","shared/commands/edition.ts","install.sh","install.ps1"],"commands":[{"run":"bun test shared/tests/edition-dispatch.test.ts","exit":0},{"run":"bun test shared/tests/mcp-editions.test.ts","exit":0}]} -->

**Checkpoint**: `setupvibe edition set desktop` sai com exit code 2.

#### Fase final — Qualidade

- [x] T009 [TEST] Executar a regressão de linux/tests/edition.test.ts, shared/tests/platform-editions.test.ts, shared/tests/edition-dispatch.test.ts e shared/tests/mcp-editions.test.ts — Refs: US-001, US-002, FR-001, FR-002, NFR-001 — Depends: T007, T008
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test linux/tests/edition.test.ts shared/tests/platform-editions.test.ts shared/tests/edition-dispatch.test.ts shared/tests/mcp-editions.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T006 → T007–T008 → T009.
- Tarefas paralelas: T001 a T006 são independentes.
- Estratégia de MVP: US-001.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0023 (sete edições e edições nativas) e spec 0025 (manuais por edição).

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0026 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/platform-editions.test.ts` e `shared/tests/mcp-editions.test.ts`
  também provam a spec 0023, e os casos "the seven editions are registered in
  order" e "MCP, schemas and commands share the edition" recebem marcadores das
  duas specs → cada linha leva o número da spec.
- A busca por `desktop` como edição em código, instaladores, workflows e
  documentação foi feita na entrega; nesta conversão ela é provada pelos casos
  de schema, CLI e MCP, não por varredura.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado.
- **DEC-002**: uma edição `linux` única, com a distro resolvida por dentro, em
  vez de edições por distro; sem alias nem migração da `desktop`, porque a
  versão 2 não foi lançada.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:15:49.191Z: 1 → 4. Retroativo: troca da edição desktop pela linux, recusa de desktop em todo contrato e base comum; 6 cenários conferidos em testes existentes.
