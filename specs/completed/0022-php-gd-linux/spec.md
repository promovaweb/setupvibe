# Especificação integrada: PHP no Linux com GD completo e memory_limit de desenvolvimento

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0022 |
| Slug | 0022-php-gd-linux |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-06T19:10:47.522Z |
| Effort rationale | Retroativo: campo env do inventário, passo php:ini, teste do GD e reparo no doctor; 9 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é o inventário, o método `mise`, o `check` e o `doctor`; a tradução do achado na TUI reaproveita a tela Doctor da spec 0007. |
| Spec retroativa | Sim. Converte `specs/0022-php-gd-linux.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

No Linux, o item `php` instalava um PHP cujo GD só tinha PNG: `imagejpeg()` e
`imagewebp()` não existiam e o item aparecia como instalado (issue #68). O
`conf.d/php.ini` vinha só com um comentário, então o `memory_limit` ficava em
128M e uma suíte média do Pest morria por falta de memória.

#### Resultado desejado

O PHP do Linux e da WSL sai do mise com JPEG, WebP e FreeType no GD, pela
variável `PHP_EXTRA_CONFIGURE_OPTIONS` do campo `env` do inventário, e com
`memory_limit = 2G` numa linha gerenciada do `conf.d/php.ini`. O `check` do item
acusa o GD incompleto, o `doctor` mostra o achado `php-gd` e `doctor --fix`
recompila a versão instalada. O macOS não muda.

#### Métricas de sucesso

- `bun test shared/tests/init-security.test.ts shared/tests/inventory.test.ts shared/tests/maintenance.test.ts` passa com 0 falhas.
- O passo do mise do item `php` no Linux leva `PHP_EXTRA_CONFIGURE_OPTIONS=--with-jpeg --with-webp --with-freetype`.
- Um `php.ini` com linha de `memory_limit` escrita pela pessoa sai intacto.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0022 entregou → campo `env` na entrada
  `install` do inventário e no schema, item `php` com as opções de GD no Linux,
  `verify` com o teste de `gd_info()`, passo `php:ini` com `memory_limit = 2G`,
  achado `php-gd` no `doctor` e `php:rebuild` em `doctor --fix`; entregue em
  `v2.0.0-dev.42` (`CHANGELOG.md`).
- **R-002**: onde o item mora hoje → a spec antiga cita `desktop/inventory.json`;
  a spec 0026 trocou a edição `desktop` pela `linux`, e o item está em
  `linux/inventory.json` e `omarchy/inventory.json`. A spec descreve o caminho
  atual.
- **R-003**: o teste em contêiner Debian 13 da época (passos `php GD has JPEG,
  WebP and FreeType` e `php memory_limit is 2G`) não foi refeito nesta
  conversão; o brief proíbe a compilação do binário. A evidência desta spec são
  os testes de unidade rodados em 2026-12-06.

#### Fontes e contexto consultados

- `specs/0022-php-gd-linux.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/install/php.ts`, `shared/install/methods.ts`,
  `shared/inventory.ts`, `shared/inventory.schema.json`,
  `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`,
  `linux/inventory.json`, `omarchy/inventory.json`.
- Testes: `shared/tests/init-security.test.ts`, `shared/tests/inventory.test.ts`,
  `shared/tests/maintenance.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e o comentário de `shared/install/php.ts`
  sobre o plugin `jdx/vfox-php`, que lê `PHP_EXTRA_CONFIGURE_OPTIONS`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o atual, conferido no código e nos testes em 2026-12-06.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Campo `env` na entrada `install` do inventário, no schema e no método `mise`.
- Item `php` com `PHP_EXTRA_CONFIGURE_OPTIONS` no Linux, na WSL e na Omarchy.
- `verify` do item `php` com o teste de JPEG, WebP e FreeType no GD.
- Passo `php:ini` que grava `memory_limit = 2G` no `conf.d/php.ini`.
- Achado `php-gd` no `doctor` e `php:rebuild` mais `php:ini` em `doctor --fix`.

#### Fora de escopo

- Contribuição ao plugin `jdx/vfox-php` para detectar as bibliotecas.
- Instalação do PHP pelo mise em si (spec 0015) e a tela Doctor (spec 0007).
- Recompilação automática pelo `update`.

#### Atores

- **Pessoa desenvolvedora**: instala o PHP e roda testes que geram imagens.
- **Script ou agente**: lê o `check` e o `doctor` em JSON.

### 4. Princípios e restrições do projeto

- **PR-001**: arquivo editado pela pessoa não é sobrescrito; o SetupVibe só
  mexe na linha que marcou como sua (`CLISPEC.md`).
- **PR-002**: `doctor --dry-run` mostra o plano sem gravar (spec 0019).
- **PR-003**: o inventário é validado pelo schema em `shared/inventory.schema.json`.

### 5. Histórias de usuário

#### US-001 — Instalar o PHP com GD completo no Linux (P1)

Como pessoa desenvolvedora no Linux, quero que `install php` compile o PHP com
JPEG, WebP e FreeType no GD, para que os testes de upload com miniaturas
passem.

**Por que P1**: é o defeito da issue #68.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/inventory.test.ts -t "GD options|variable names|well-formed env|upper-case names|MISE_LOCKFILE"` passa.
**Requisitos**: FR-001

#### US-002 — Ter memory_limit de desenvolvimento (P1)

Como pessoa desenvolvedora, quero `memory_limit = 2G` no `php.ini` da
instalação sem perder o que eu mesma configurei, para rodar a suíte do Pest.

**Por que P1**: sem isso a suíte morre por falta de memória.
**Teste independente**: `bun test shared/tests/init-security.test.ts -t "memory_limit|phpInstallDir|php.ini step"` passa.
**Requisitos**: FR-002

#### US-003 — Descobrir e corrigir um PHP com GD incompleto (P2)

Como pessoa com um PHP já instalado sem as opções, quero que o `check` e o
`doctor` acusem o GD incompleto e que `doctor --fix` recompile, para corrigir
a máquina sem reinstalar tudo.

**Por que P2**: protege quem instalou antes da correção.
**Teste independente**: `bun test shared/tests/maintenance.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Linux e WSL passam as opções de GD ao mise

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: PHP com GD completo

  Scenario: plano do item php por sistema
    Given o item php do inventário de desenvolvimento e da Omarchy
    When o SetupVibe monta os passos para Debian, Ubuntu, Mint, Zorin, WSL, Omarchy e macOS
    Then os sistemas Linux recebem PHP_EXTRA_CONFIGURE_OPTIONS com JPEG, WebP e FreeType e o macOS fica só com MISE_LOCKFILE
```

#### AC-002 — O campo env do inventário segue o schema

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: PHP com GD completo

  Scenario: schema e inventários
    Given o schema do inventário e todos os inventários das edições
    When o SetupVibe confere o campo env de cada entrada install
    Then o padrão dos nomes no schema é o mesmo do código e toda entrada é bem formada
```

#### AC-003 — Variável fora da forma é recusada

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: PHP com GD completo

  Scenario: env inválido
    Given uma entrada com nome minúsculo, iniciado por dígito, com espaço, valor numérico ou lista
    When o SetupVibe valida a entrada e monta o ambiente do mise
    Then aponta o problema de cada variável e nenhuma entrada consegue desligar MISE_LOCKFILE
```

#### AC-004 — memory_limit gravado uma vez numa linha gerenciada

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-004
Feature: memory_limit de desenvolvimento

  Scenario: texto do php.ini
    Given um php.ini vazio, com comentário, com a linha gerenciada ou com memory_limit escrito à mão
    When o SetupVibe aplica o memory_limit
    Then acrescenta a linha gerenciada uma vez, reescreve só a sua linha e mantém a linha da pessoa
```

#### AC-005 — A pasta da instalação segue o mise

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: memory_limit de desenvolvimento

  Scenario: caminho do php.ini
    Given MISE_DATA_DIR definido ou ausente, no Debian e na Omarchy
    When o SetupVibe resolve a pasta da instalação do PHP
    Then usa MISE_DATA_DIR fora da Omarchy e a pasta isolada da Omarchy nela
```

#### AC-006 — O passo php:ini só toca a linha gerenciada

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: memory_limit de desenvolvimento

  Scenario: arquivo editado pela pessoa
    Given uma instalação ausente e depois um conf.d/php.ini editado pela pessoa
    When o passo php:ini roda duas vezes
    Then falha com "not installed" sem a instalação e, com ela, preserva as linhas da pessoa e grava a linha gerenciada uma só vez
```

#### AC-007 — O check do php confere o GD

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: GD incompleto

  Scenario: verify do item php
    Given o verify do item php e a saída do teste de gd_info
    When o SetupVibe confere o item
    Then roda o teste do GD depois da versão e lista as funções que faltam
```

#### AC-008 — O doctor mostra o achado php-gd

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: GD incompleto

  Scenario: achado no doctor
    Given um PHP simulado em HOME temporário que responde GD sem JPEG e WebP
    When o doctor lê o estado do PHP instalado pelo mise
    Then mostra php-gd com o que falta, aponta doctor --fix, tira o php da lista de reinstalação e traduz o texto na TUI
```

#### AC-009 — doctor --fix recompila a versão instalada

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: GD incompleto

  Scenario: recompilação
    Given o item php no Debian, na Omarchy e no Windows
    When o SetupVibe monta o reparo do GD
    Then planeja php:rebuild com mise install --force e as opções de GD, seguido de php:ini, e não planeja nada no Windows
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O inventário deve aceitar um campo opcional `env` na entrada
  `install`, com nomes em maiúsculas e valores texto, validado pelo schema e
  repassado ao passo do mise; o item `php` deve passar
  `PHP_EXTRA_CONFIGURE_OPTIONS=--with-jpeg --with-webp --with-freetype` no
  Linux, na WSL e na Omarchy, e `MISE_LOCKFILE=false` não pode ser desligado.
- **FR-002**: Depois do `mise use`, o passo `php:ini` deve gravar
  `memory_limit = 2G ; managed by SetupVibe` no `conf.d/php.ini` da instalação,
  reescrevendo só a linha marcada e mantendo uma linha `memory_limit` escrita
  pela pessoa.
- **FR-003**: O `verify` do item `php` deve rodar o teste de JPEG, WebP e
  FreeType no GD depois da versão; o `doctor` deve mostrar o achado `php-gd`
  com o que falta e `doctor --fix` deve planejar `php:rebuild` e `php:ini`.

#### Não funcionais

- **NFR-001**: Nenhum passo sobrescreve configuração da pessoa, e o macOS
  continua com as opções padrão do plugin. **Verificação**: casos de AC-001,
  AC-004 e AC-006 em `shared/tests/init-security.test.ts`.

#### Erros e casos-limite

- Instalação do PHP ausente → o passo `php:ini` falha com "not installed".
- Linha `memory_limit` escrita pela pessoa → mantida, sem linha gerenciada.
- PHP que não roda (exit 255) → o teste do GD devolve indefinido, sem achado.
- Windows → nenhum reparo de GD é planejado.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre o inventário do SetupVibe; a conversão
seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript e zod 4 (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `shared/install/php.ts`: `withMemoryLimit`, `phpInstallDir`, `phpIniStep`,
  `PHP_GD_PROBE` e `parseGdProbe`.
- `shared/install/methods.ts`: `miseEnv` e `phpRebuildSteps`.
- `shared/inventory.ts` e `shared/inventory.schema.json`: `ENV_NAME` e
  `envProblems`.
- `shared/ops/maintenance.ts` e `shared/commands/maintenance.ts`:
  `phpGdFinding` e `phpGdState`.

#### Migrations

- Não aplicável: não há banco e nenhum arquivo de estado mudou de schema.

#### Models

- Tipo `InstallEntry` com o campo `env` em `shared/inventory.ts` e a definição
  `install.properties.env` em `shared/inventory.schema.json`.

#### Controllers e casos de uso

- Commands `install`, `check` e `doctor` existentes; o passo `php:ini` e o
  reparo `php:rebuild` entram nos planos que eles já montam.

#### Views e experiência

- Achado `php-gd` em texto, no envelope JSON e traduzido na tela Doctor
  (`finding.php-gd.warn` em `shared/tui/i18n`).

#### Queries e repositórios

- Leitura do `conf.d/php.ini` da instalação e execução do PHP instalado pelo
  mise para o teste do GD.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0022-php-gd-linux/
  spec.md
shared/
  install/php.ts  install/methods.ts  inventory.ts  inventory.schema.json
  ops/maintenance.ts  commands/maintenance.ts
  tests/init-security.test.ts  tests/inventory.test.ts  tests/maintenance.test.ts
linux/inventory.json  omarchy/inventory.json
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Entrada install | item e sistema | `method`, `env` com nomes `ENV_NAME` e valores texto | uma por sistema do item |
| Linha gerenciada | `; managed by SetupVibe` | `memory_limit = 2G` | uma por `php.ini` |
| Achado php-gd | `id` do achado | versão e lista do que falta | um por PHP instalado |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| PHP instalado | GD sem JPEG ou WebP | `doctor --fix` | recompilado com GD completo | `php:ini` roda de novo depois |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é inventário, CLI e o texto do
  achado; a tela Doctor da spec 0007 só traduz o texto novo.

#### Stack e convenções de interface

- Não aplicável nesta spec.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe <edição> install php`, `check php` e
  `doctor --fix`.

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

- Campo `env` da entrada `install` em `shared/inventory.schema.json`.
- Passos `php:ini` e `php:rebuild` nos planos de `install` e `doctor --fix`.

#### APIs externas utilizadas

- Plugin `jdx/vfox-php` do mise, que lê `PHP_EXTRA_CONFIGURE_OPTIONS`.

#### Documentação das APIs consultadas

- `shared/install/php.ts`.

#### Eventos e outros contratos

- Achado `php-gd` com `fix: setupvibe doctor --fix` e `safe: true`.

### 11. Estratégia TDD

- **Unidade**: schema do `env`, passos do mise, `memory_limit`, teste do GD,
  achado e reparo.
- **Integração/contrato**: `phpGdState` com um PHP simulado em `HOME`
  temporário.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: o contêiner Debian 13 da época (R-003), não refeito nesta conversão.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "Linux and WSL pass the GD options"`: 1 pass, 0 fail | T013 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/inventory.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts -t "the schema and the code accept the same variable names\|every inventory entry has a well-formed env"`: 2 pass, 0 fail | T013 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/inventory.test.ts`, `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts shared/tests/init-security.test.ts -t "accepts upper-case names with string values\|an entry cannot drop MISE_LOCKFILE"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "memory_limit: appended once"`: 1 pass, 0 fail | T013 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "phpInstallDir follows MISE_DATA_DIR"`: 1 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "the php\.ini step edits only the managed line"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "the php check runs the GD probe\|the GD probe result lists the missing features"`: 2 pass, 0 fail | T013 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "the finding names what is missing\|setupvibeFindings shows php-gd\|phpGdState runs the probe\|the finding text is translated"`: 4 pass, 0 fail | T013 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "the rebuild forces mise to compile"`: 1 pass, 0 fail | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/inventory.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Unidade | `shared/tests/inventory.test.ts`, `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-004 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0022` (antes com `--allow-draft`) e `specsfy gate findings 0022`
- **Achados**: nenhum erro; US 3, FR 3, NFR 1, AC 9, DEC 2; cada US, FR e NFR com três AC ou mais; `gate findings` sem finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0022` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 16 de 16 IDs cobertos. As 9 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0022`, `specsfy gate acceptance 0022`, `specsfy gate evidence 0022 --delivery` e `specsfy verify --spec 0022`
- **Achados**:
  - `gate trace`: aprovado, 16 de 16 IDs cobertos em 3 arquivos de teste, com 15 linhas de marcador `// SPECSFY: SPEC-0022 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T013): `bun test shared/tests/init-security.test.ts shared/tests/inventory.test.ts shared/tests/maintenance.test.ts`: 150 pass, 1 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0022`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.42`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar o caso de AC-001 em shared/tests/init-security.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "Linux and WSL pass the GD options to mise; macOS keeps the plugin defaults".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre os cinco sistemas Linux, a Omarchy e o macOS.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/inventory.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the schema and the code accept the same variable names" e "every inventory entry has a well-formed env".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem schema e inventários.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/inventory.test.ts e shared/tests/init-security.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "accepts upper-case names with string values and refuses the rest" e "other mise items get no php.ini step, and an entry cannot drop MISE_LOCKFILE".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as cinco formas inválidas.

- [x] T004 [TEST] [TDD] [US-002] Registrar o caso de AC-004 em shared/tests/init-security.test.ts — Refs: AC-004, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "memory_limit: appended once, managed line rewritten, a line set by hand kept".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre os sete textos de entrada.

- [x] T005 [TEST] [TDD] [US-002] Registrar o caso de AC-005 em shared/tests/init-security.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "phpInstallDir follows MISE_DATA_DIR outside Omarchy".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre Debian e Omarchy com e sem a variável.

- [x] T006 [TEST] [TDD] [US-002] Registrar o caso de AC-006 em shared/tests/init-security.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "the php.ini step edits only the managed line in the installation".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre a falha e a idempotência.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/init-security.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the php check runs the GD probe after the version" e "the GD probe result lists the missing features".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o verify e a leitura da saída.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/maintenance.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes do achado `php-gd`, da lista de reinstalação, de `phpGdState` com PHP simulado e da tradução na TUI.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste; a tradução é texto.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o achado de ponta a ponta.

- [x] T009 [TEST] [TDD] [US-003] Registrar o caso de AC-009 em shared/tests/init-security.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "the rebuild forces mise to compile the installed version again, then writes php.ini".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre Debian, Omarchy e Windows.

#### Fase 2 — US-001 Instalar o PHP com GD completo no Linux (P1)

**Objetivo**: campo `env` e opções de GD no item `php`.
**Teste independente**: `bun test shared/tests/inventory.test.ts`: 53 pass, 0 fail.

- [x] T010 [CODE] [US-001] Implementar o campo env em shared/inventory.ts, shared/inventory.schema.json e shared/install/methods.ts e o item php em linux/inventory.json e omarchy/inventory.json — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.42`.
  - [x] **EXECUTE**: Código existente: `ENV_NAME`, `envProblems`, `miseEnv` e a entrada `env` do item `php`.
  - [x] **VERIFY**: `bun test shared/tests/inventory.test.ts`: 53 pass, 0 fail; `bun test shared/tests/init-security.test.ts`: 62 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: inventário e passos sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/inventory.ts","shared/inventory.schema.json","shared/install/methods.ts","linux/inventory.json","omarchy/inventory.json"],"commands":[{"run":"bun test shared/tests/inventory.test.ts","exit":0},{"run":"bun test shared/tests/init-security.test.ts","exit":0}]} -->

**Checkpoint**: o passo do mise do `php` no Debian leva `PHP_EXTRA_CONFIGURE_OPTIONS`.

#### Fase 3 — US-002 Ter memory_limit de desenvolvimento (P1)

**Objetivo**: passo `php:ini`.
**Teste independente**: `bun test shared/tests/init-security.test.ts`: 62 pass, 1 skip, 0 fail.

- [x] T011 [CODE] [US-002] Implementar o passo php:ini em shared/install/php.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006.
  - [x] **EXECUTE**: Código existente: `withMemoryLimit`, `phpInstallDir`, `phpIniPath`, `applyMemoryLimit` e `phpIniStep`.
  - [x] **VERIFY**: `bun test shared/tests/init-security.test.ts`: 62 pass, 1 skip (caso que só roda como root ou no Windows), 0 fail.
  - [x] **VISUAL**: Não aplicável: arquivo de configuração sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/install/php.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts","exit":0}]} -->

**Checkpoint**: um `php.ini` com `memory_limit = 512M` escrito à mão sai intacto.

#### Fase 4 — US-003 Descobrir e corrigir um PHP com GD incompleto (P2)

**Objetivo**: teste do GD, achado e reparo.
**Teste independente**: `bun test shared/tests/maintenance.test.ts`: 35 pass, 0 fail.

- [x] T012 [CODE] [US-003] Implementar o teste do GD em shared/install/php.ts, o reparo em shared/install/methods.ts e o achado em shared/ops/maintenance.ts e shared/commands/maintenance.ts — Refs: US-003, FR-003, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009.
  - [x] **EXECUTE**: Código existente: `PHP_GD_PROBE`, `parseGdProbe`, `phpRebuildSteps`, `phpGdFinding` e `phpGdState`.
  - [x] **VERIFY**: `bun test shared/tests/maintenance.test.ts`: 35 pass, 0 fail; `bun test shared/tests/init-security.test.ts`: 62 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: o achado é texto; a tela Doctor não mudou de layout.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","AC-007","AC-008","AC-009"],"files":["shared/install/php.ts","shared/install/methods.ts","shared/ops/maintenance.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/maintenance.test.ts","exit":0},{"run":"bun test shared/tests/init-security.test.ts","exit":0}]} -->

**Checkpoint**: `doctor --fix --dry-run` planeja `php:rebuild` e `php:ini` quando o GD está incompleto.

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/init-security.test.ts, shared/tests/inventory.test.ts e shared/tests/maintenance.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/init-security.test.ts shared/tests/inventory.test.ts shared/tests/maintenance.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010–T012 → T013.
- Tarefas paralelas: T001 a T009 são independentes; T011 e T012 tocam
  `shared/install/php.ts` em funções diferentes.
- Estratégia de MVP: US-001, que corrige a issue #68.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- mise com o plugin `jdx/vfox-php` e o item `php-build-deps` com `libjpeg-dev`,
  `libwebp-dev`, `libfreetype-dev` e `libpng-dev`.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0022 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/init-security.test.ts` também prova a spec 0024 → os IDs
  `AC-001` a `AC-003` se repetem entre as duas; o marcador leva o número da
  spec.
- A compilação real do PHP só foi conferida no contêiner Debian 13 de
  2026-12-05; Ubuntu, arm64, Omarchy e macOS ficaram para o CI e para máquina.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto
  antigo citaria `desktop/inventory.json`, que a spec 0026 trocou por
  `linux/inventory.json`.
- **DEC-002**: `memory_limit = 2G` vale para a linha de comando e para o FPM, e
  o `update` não recompila sozinho — respostas do Luiz em 2026-12-05.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:10:47.522Z: 1 → 3. Retroativo: campo env do inventário, passo php:ini, teste do GD e reparo no doctor; 9 cenários conferidos em testes existentes.
