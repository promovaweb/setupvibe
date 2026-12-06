# Especificação integrada: PHP compilado pelo mise

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0015 |
| Slug | 0015-php-mise |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-06T19:25:51.342Z |
| Effort rationale | Retroativo: PHP fixado pelo mise com as bibliotecas da compilação, mise.lock por plataforma e a linha do erro real; 9 cenários conferidos em testes existentes, sem compilação real. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é o item `php` do inventário e os métodos de instalação; nenhuma tela muda. |
| Spec retroativa | Sim. Converte `specs/0015-php-mise.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O PHP vinha de repositórios de terceiros (Sury no Debian, PPA do Ondřej no Ubuntu)
e quebrou no Debian 13, quando o CDN do Sury passou a responder 404 ao APT 3. Uma
compilação que falhava mostrava só as três últimas linhas do log, sem o
`configure: error` que explicava a falha.

#### Resultado desejado

O PHP passa a ser um runtime fixado como os outros, compilado pelo mise a partir
do código oficial na versão 8.6.0, com as extensões do Laravel e o FPM, depois do
item `php-build-deps`. No Windows o item é `unsupported`, porque o PHP roda no
WSL. O `mise.lock` lista só a plataforma da máquina, e o log e o resumo mantêm a
linha do erro real.

#### Métricas de sucesso

- O inventário fixa `php` em `8.6.0` com o método `mise` e `versionPolicy: exact`, e nenhum repositório `sury` ou `ondrej`.
- Os casos de PHP e mise de `shared/tests/init-security.test.ts`, `shared/tests/edition-install-methods.test.ts`, `shared/tests/remaining.test.ts` e `shared/tests/inventory.test.ts` passam com 0 falhas.
- Uma falha de compilação mostra a linha do erro real antes do rodapé genérico.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0015 entregou → item `php` pelo mise na 8.6.0, item `php-build-deps`, remoção do Sury e do PPA do Ondřej, `mise.lock` só com a plataforma da máquina, fórmulas do Homebrew para compilar no macOS e a linha do erro real no log; entregue em `v2.0.0-dev.27`, `v2.0.0-dev.28` e `v2.0.0-dev.29` (`CHANGELOG.md`). A dev.27 ficou sem GitHub Release porque o CI parou no PHP do Debian 13; as correções saíram na dev.28.
- **R-002**: o que mudou depois → a spec 0022 acrescentou ao item as opções de GD (`PHP_EXTRA_CONFIGURE_OPTIONS` com JPEG, WebP e FreeType), o `memory_limit` gerenciado e o achado do doctor; ficam fora desta spec.
- **R-003**: CI da dev.29 (PHP e Composer no macOS e nos contêineres Debian e Ubuntu) → não foi repetido nesta conversão, e nenhuma compilação real do PHP rodou; os casos conferem os planos e os métodos.

#### Fontes e contexto consultados

- `specs/0015-php-mise.md`, `CHANGELOG.md` e `V2.md`.
- Código: `linux/inventory.json` (e os inventários das demais edições), `shared/install/methods.ts`, `shared/exec/runner.ts`, `shared/auto/plan.ts`, `scripts/` do `inventory:bump`.
- Testes: os arquivos citados na seção 14.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `CLISPEC.md` e `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a conversão compila o PHP? → **A**: não; a compilação leva minutos e muda a máquina. A evidência são os planos e os métodos conferidos pelos testes.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Item `php` pelo método `mise` na versão 8.6.0 com `versionPolicy: exact`, e o item `php-build-deps` com pacotes APT, pacman ou fórmulas do Homebrew.
- Remoção dos repositórios Sury e PPA do Ondřej.
- `~/.config/mise/mise.lock` refeito só com a plataforma da máquina e instalações do mise com `MISE_LOCKFILE=false`.
- `inventory:bump` acompanhando o item `php`.
- Linha do erro real preservada no log e no resumo, e o `PATH` com `~/.local/bin` e os shims do mise primeiro para o Composer.

#### Fora de escopo

- GD com JPEG, WebP e FreeType, `memory_limit` e o achado do doctor (spec 0022).
- Checksums do mise e instalação do mise no CI (spec 0024).
- PHP isolado da Omarchy dentro do pack da edição (spec 0023), salvo a pasta isolada do mise conferida aqui.

#### Atores

- **Pessoa usuária**: instala o PHP pelo `auto` ou por `install php`.
- **Mantenedor**: atualiza a versão pelo `inventory:bump`.

### 4. Princípios e restrições do projeto

- **PR-001**: runtimes vêm fixados pelo mise, sem repositório de terceiros (`V2.md`).
- **PR-002**: cada item do inventário tem versão verificável (`shared/inventory.schema.json`).
- **PR-003**: a Omarchy é preservada: o PHP da edição fica na pasta isolada do mise (`AGENTS.md`).

### 5. Histórias de usuário

#### US-001 — Instalar o PHP fixado pelo mise (P1)

Como pessoa usuária, quero o PHP 8.6.0 compilado pelo mise com as extensões do
Laravel, depois das bibliotecas da compilação, para ter o mesmo PHP em todos os
sistemas sem repositório de terceiros.

**Por que P1**: o PHP quebrou no Debian 13 com o Sury.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts shared/tests/edition-dispatch.test.ts shared/tests/inventory.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Instalar sem conflito de mise.lock (P1)

Como pessoa usuária, quero que o `mise.lock` liste só a plataforma da minha
máquina e que as instalações não dependam de um lockfile antigo, para não ver
falha de checksum de outra plataforma.

**Por que P1**: um lockfile com outras plataformas fazia a instalação falhar.
**Teste independente**: `bun test shared/tests/remaining.test.ts shared/tests/init-security.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Ver o erro real de uma compilação (P2)

Como pessoa usuária, quero que o log e o resumo mostrem a linha do erro real e que
o Composer use o PHP recém-instalado, para entender e evitar falhas da
compilação.

**Por que P2**: diagnóstico das falhas da compilação.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — PHP pelo mise com as bibliotecas num item à parte

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: PHP pelo mise

  Scenario: item php
    Given o inventário da edição linux
    When o SetupVibe monta a instalação do php
    Then o php vem do mise na versão do inventário, depende de php-build-deps e não há repositório sury ou ondrej
```

#### AC-002 — Mesmo PHP na pasta isolada da Omarchy

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: PHP pelo mise

  Scenario: Omarchy
    Given a edição omarchy
    When o SetupVibe instala e remove o php
    Then usa o mesmo PHP na pasta isolada do mise e só pacotes que acrescentam
```

#### AC-003 — Windows com o item unsupported e o motivo

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: PHP pelo mise

  Scenario: sistema sem PHP nativo
    Given o Windows, onde o php é unsupported
    When o SetupVibe confere as entradas e monta os passos
    Then a entrada unsupported explica o motivo e não gera passo
```

#### AC-004 — mise.lock refeito uma vez depois das instalações

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: mise.lock

  Scenario: plano do auto
    Given um plano com itens do mise
    When o SetupVibe monta o plano
    Then o lock dos itens do mise é refeito uma única vez, depois das instalações, para a plataforma da máquina
```

#### AC-005 — MISE_LOCKFILE=false não pode ser tirado

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: mise.lock

  Scenario: variáveis da entrada
    Given uma entrada do mise que tenta definir MISE_LOCKFILE
    When o SetupVibe monta o comando
    Then MISE_LOCKFILE=false vence a variável da entrada
```

#### AC-006 — inventory:bump acompanha os itens exatos do mise

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: mise.lock

  Scenario: versão nova
    Given itens do mise com versionPolicy exact e linhas de série
    When o inventory:bump consulta as versões
    Then consulta os itens exatos, mantém as linhas de série e atualiza a expectativa da conferência
```

#### AC-007 — Linha do erro real antes do rodapé

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Erro real

  Scenario: comando que falha
    Given um comando que falha com o erro no meio da saída e um rodapé genérico
    When o runner resume a falha
    Then a linha que nomeia o erro real aparece antes do rodapé
```

#### AC-008 — Composer com o PHP do mise e a última linha de erro

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Erro real

  Scenario: instalador do Composer
    Given o Composer instalado na mesma execução do php
    When o SetupVibe roda o instalador
    Then confere o SHA-384, usa o php dos shims do mise e relata a última linha de erro do PHP
```

#### AC-009 — ~/.local/bin e shims do mise primeiro no PATH

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Erro real

  Scenario: interpretador da mesma execução
    Given um instalador que usa um interpretador instalado agora, sem PATH herdado
    When o SetupVibe monta o comando e a conferência
    Then o PATH começa por ~/.local/bin e pelos shims do mise
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve instalar o item `php` pelo método `mise` na versão 8.6.0 com `versionPolicy: exact`, com as extensões mbstring, intl, gd, zip, curl, bcmath, openssl, sodium, pdo_mysql, pdo_pgsql, SQLite e XML e o FPM, no Debian, Ubuntu, Mint, Zorin, WSL, Omarchy e macOS, depois do item `php-build-deps` (pacotes APT, pacman ou fórmulas do Homebrew), sem os repositórios Sury e Ondřej, e marcar o item como `unsupported` no Windows, com o motivo.
- **FR-002**: O sistema deve refazer `~/.config/mise/mise.lock` só com a plataforma da máquina uma vez depois das instalações do mise, rodar essas instalações com `MISE_LOCKFILE=false` (que a entrada do inventário não pode tirar) e acompanhar o item `php` pelo `inventory:bump`.
- **FR-003**: O sistema deve manter no log e no resumo de um comando que falha a linha que nomeia o erro real, e não só as três últimas, e montar o `PATH` dos instaladores e das conferências com `~/.local/bin` e os shims do mise primeiro, para que o Composer use o `php` instalado na mesma execução.

#### Não funcionais

- **NFR-001**: O PHP não depende de repositório de terceiros e tem versão fixada e verificável no inventário. **Verificação**: casos de inventário e de método em `bun test shared/tests/init-security.test.ts shared/tests/inventory.test.ts`.

#### Erros e casos-limite

- Windows → item `unsupported` com o motivo "PHP runs inside WSL on Windows.".
- Compilação que falha → a linha do `configure: error` aparece no resumo.
- Entrada do inventário com `MISE_LOCKFILE` → o valor `false` do SetupVibe vence.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy; a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5 e TypeScript; o mise compila o PHP a partir do código oficial.

#### Arquitetura e módulos

- Inventários das edições (`linux/inventory.json` e os demais): itens `php` e `php-build-deps`.
- `shared/install/methods.ts`: método `mise`, `MISE_LOCKFILE` e o `PATH` com os shims.
- `shared/exec/runner.ts`: resumo da falha com a linha do erro real.
- `shared/auto/plan.ts`: passo que refaz o `mise.lock`.

#### Migrations

- Não aplicável: não há banco. O `mise.lock` antigo é apagado e refeito pelo passo do `auto`.

#### Models

- Entradas do inventário validadas por `shared/inventory.schema.json`.

#### Controllers e casos de uso

- Os commands `install`, `auto` e `inventory:bump` usam os métodos e o plano.

#### Views e experiência

- Resumo da execução e log NDJSON com a linha do erro real.

#### Queries e repositórios

- Versões do mise consultadas pelo `inventory:bump`.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0015-php-mise/
  spec.md
linux/inventory.json  (e os inventários das demais edições)
shared/
  install/methods.ts  exec/runner.ts  auto/plan.ts
  tests/init-security.test.ts  (e os demais da seção 14)
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Item `php` | id `php` no inventário | versão 8.6.0, `versionPolicy: exact`, método `mise`, requer `build-deps` e `php-build-deps` | um por edição com PHP |
| Item `php-build-deps` | id `php-build-deps` | versão `distro`, pacotes por sistema | requisito do `php` |
| `mise.lock` | `~/.config/mise/mise.lock` | só a plataforma da máquina | refeito a cada execução |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| `mise.lock` | com outras plataformas | execução do `auto` | só a plataforma da máquina | apagado e refeito depois das instalações |

#### Migração e retenção

- Nenhum estado novo; o `mise.lock` é refeito a cada execução.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o item `php` do inventário e os métodos de instalação; nenhuma tela muda.

#### Stack e convenções de interface

- Não aplicável nesta spec: nenhuma tela é criada ou alterada.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe <edição> install php` ou recebe o item pelo `auto`.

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

- Item `php` e `php-build-deps` do inventário, pelo `install` e pelo `auto`.

#### APIs externas utilizadas

- mise (`mise install php@8.6.0`, `mise lock`) e o código oficial do PHP.
- APT, pacman e Homebrew para as bibliotecas da compilação.

#### Documentação das APIs consultadas

- `shared/docs/inventory.md` e `shared/docs/auto.md`.

#### Eventos e outros contratos

- Passo do `auto` que refaz o `mise.lock`.

### 11. Estratégia TDD

- **Unidade**: entradas do inventário, métodos do mise, `MISE_LOCKFILE`, `PATH`, resumo da falha e `inventory:bump`.
- **Integração/contrato**: o instalador do Composer com transporte local e runner simulado.
- **E2E**: o CI da dev.29 não foi repetido nesta conversão, e nenhuma compilação real do PHP rodou.
- **Verificação manual**: nenhuma.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "PHP comes from mise, with its build libraries as a separate item\|mise items pin the inventory version"`: 2 pass, 0 fail | T013 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/edition-install-methods.test.ts` e `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-install-methods.test.ts shared/tests/edition-dispatch.test.ts -t "Omarchy installs and removes the same PHP in the isolated mise folder\|Omarchy plans only additive packages, isolated PHP"`: 2 pass, 0 fail | T013 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/inventory.test.ts` e `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts shared/tests/init-security.test.ts -t "unsupported entries explain why, and items are installable somewhere\|preinstalled and unsupported items have no steps"`: 4 pass, 0 fail | T013 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "mise tools are locked once after their installs"`: 1 pass, 0 fail | T013 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "an entry cannot drop MISE_LOCKFILE"`: 1 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "queries exact mise items, keeping series lines\|a new version updates the check expectation"`: 2 pass, 0 fail | T013 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "a failure keeps the real error line ahead of a generic footer"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/edition-install-methods.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-install-methods.test.ts -t "Composer checks SHA-384, expands the arguments and reports the last PHP error line"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/edition-install-methods.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-install-methods.test.ts -t "a Unix installer without a digest uses bash when the interpreter lookup fails\|the Unix check keeps both managed folders even without an inherited PATH"`: 2 pass, 0 fail | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Unidade | `shared/tests/edition-install-methods.test.ts`, `shared/tests/edition-dispatch.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Unidade | `shared/tests/inventory.test.ts`, `shared/tests/init-security.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/remaining.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade | `shared/tests/remaining.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/edition-install-methods.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/edition-install-methods.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0015` (antes com `--allow-draft`) e `specsfy gate findings 0015`
- **Achados**: nenhum erro; US 3, FR 3, NFR 1, AC 9, DEC 2; cada US, FR e NFR com três AC ou mais; 0 findings.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0015` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 16 de 16 IDs cobertos. As 9 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0015`, `specsfy gate acceptance 0015`, `specsfy gate evidence 0015 --delivery` e `specsfy verify --spec 0015`
- **Achados**:
  - `gate trace`: aprovado, 16 de 16 IDs cobertos em 5 arquivos de teste, com 14 linhas de marcador `// SPECSFY: SPEC-0015 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T013): `bun test shared/tests/edition-dispatch.test.ts shared/tests/edition-install-methods.test.ts shared/tests/init-security.test.ts shared/tests/inventory.test.ts shared/tests/remaining.test.ts`. A primeira execução, com `HOME` no `/tmp` (tmpfs com 3,2 GB livres), deu 168 pass, 1 skip, 1 fail: os casos que chamam `auto` ou `security apply` pararam no preflight de disco (`DISK_SPACE`, exit 14, que pede 10 GB livres na pasta pessoal), sem relação com o código da spec. Repetida com `HOME` e `TMPDIR` no disco: 169 pass, 1 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0015`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.27`, `v2.0.0-dev.28` e `v2.0.0-dev.29`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/init-security.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "PHP comes from mise, with its build libraries as a separate item", "mise items pin the inventory version".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/edition-install-methods.test.ts e shared/tests/edition-dispatch.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "Omarchy installs and removes the same PHP in the isolated mise folder", "Omarchy plans only additive packages, isolated PHP".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/inventory.test.ts e shared/tests/init-security.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "unsupported entries explain why, and items are installable somewhere", "preinstalled and unsupported items have no steps".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T004 [TEST] [TDD] [US-002] Registrar o caso de AC-004 em shared/tests/remaining.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "mise tools are locked once after their installs".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T005 [TEST] [TDD] [US-002] Registrar o caso de AC-005 em shared/tests/init-security.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "an entry cannot drop MISE_LOCKFILE".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/remaining.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "queries exact mise items, keeping series lines", "a new version updates the check expectation".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T007 [TEST] [TDD] [US-003] Registrar o caso de AC-007 em shared/tests/init-security.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "a failure keeps the real error line ahead of a generic footer".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T008 [TEST] [TDD] [US-003] Registrar o caso de AC-008 em shared/tests/edition-install-methods.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "Composer checks SHA-384, expands the arguments and reports the last PHP error line".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/edition-install-methods.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "a Unix installer without a digest uses bash when the interpreter lookup fails", "the Unix check keeps both managed folders even without an inherited PATH".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

#### Fase 2 — US-001 Instalar o PHP fixado pelo mise (P1)

**Objetivo**: itens `php` e `php-build-deps`.
**Teste independente**: `bun test shared/tests/init-security.test.ts -t "PHP comes from mise"`.

- [x] T010 [CODE] [US-001] Implementar os itens php e php-build-deps em linux/inventory.json e shared/install/methods.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.27` e `v2.0.0-dev.28`.
  - [x] **EXECUTE**: Código existente: as entradas `php` e `php-build-deps` dos inventários e o método `mise` com a pasta isolada da Omarchy.
  - [x] **VERIFY**: Commands da linha AC-001 da seção 11: 2 pass, 0 fail; linha AC-002 da seção 11: 2 pass, 0 fail; linha AC-003 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["linux/inventory.json","shared/install/methods.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts -t \"PHP comes from mise, with its build libraries as a separate item|mise items pin the inventory version\"","exit":0},{"run":"bun test shared/tests/edition-install-methods.test.ts shared/tests/edition-dispatch.test.ts -t \"Omarchy installs and removes the same PHP in the isolated mise folder|Omarchy plans only additive packages, isolated PHP\"","exit":0},{"run":"bun test shared/tests/inventory.test.ts shared/tests/init-security.test.ts -t \"unsupported entries explain why, and items are installable somewhere|preinstalled and unsupported items have no steps\"","exit":0},{"run":"node -e 'const i=require(\"./linux/inventory.json\");const p=i.items.find(x=>x.id===\"php\");if(p.version!==\"8.6.0\"||p.versionPolicy!==\"exact\"||p.install.linux.method!==\"mise\"||p.install.windows.method!==\"unsupported\"||i.repositories.sury||i.repositories.ondrej)process.exit(1)'","exit":0}]} -->

**Checkpoint**: o item `php` fica na 8.6.0 com o método `mise`.

#### Fase 3 — US-002 Instalar sem conflito de mise.lock (P1)

**Objetivo**: `mise.lock` e `MISE_LOCKFILE`.
**Teste independente**: `bun test shared/tests/remaining.test.ts -t "mise|inventory bump"`.

- [x] T011 [CODE] [US-002] Implementar o lock do mise e o inventory:bump em shared/auto/plan.ts e shared/install/methods.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006 e o código entregue em `v2.0.0-dev.28`.
  - [x] **EXECUTE**: Código existente: o passo que refaz `~/.config/mise/mise.lock`, `MISE_LOCKFILE: "false"` nas variáveis do mise e o `inventory:bump` dos itens exatos.
  - [x] **VERIFY**: Commands da linha AC-004 da seção 11: 1 pass, 0 fail; linha AC-005 da seção 11: 1 pass, 0 fail; linha AC-006 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/auto/plan.ts","shared/install/methods.ts"],"commands":[{"run":"bun test shared/tests/remaining.test.ts -t \"mise tools are locked once after their installs\"","exit":0},{"run":"bun test shared/tests/init-security.test.ts -t \"an entry cannot drop MISE_LOCKFILE\"","exit":0},{"run":"bun test shared/tests/remaining.test.ts -t \"queries exact mise items, keeping series lines|a new version updates the check expectation\"","exit":0}]} -->

**Checkpoint**: o plano refaz o `mise.lock` uma vez.

#### Fase 4 — US-003 Ver o erro real de uma compilação (P2)

**Objetivo**: linha do erro real e `PATH` com os shims.
**Teste independente**: `bun test shared/tests/init-security.test.ts -t "real error line"`.

- [x] T012 [CODE] [US-003] Implementar o resumo da falha e o PATH dos instaladores em shared/exec/runner.ts e shared/install/methods.ts — Refs: US-003, FR-003, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009 e o código entregue em `v2.0.0-dev.28` e `v2.0.0-dev.29`.
  - [x] **EXECUTE**: Código existente: o resumo da falha no runner e o `PATH` com `~/.local/bin` e os shims do mise nos instaladores e nas conferências.
  - [x] **VERIFY**: Commands da linha AC-007 da seção 11: 1 pass, 0 fail; linha AC-008 da seção 11: 1 pass, 0 fail; linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","AC-007","AC-008","AC-009"],"files":["shared/exec/runner.ts","shared/install/methods.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts -t \"a failure keeps the real error line ahead of a generic footer\"","exit":0},{"run":"bun test shared/tests/edition-install-methods.test.ts -t \"Composer checks SHA-384, expands the arguments and reports the last PHP error line\"","exit":0},{"run":"bun test shared/tests/edition-install-methods.test.ts -t \"a Unix installer without a digest uses bash when the interpreter lookup fails|the Unix check keeps both managed folders even without an inherited PATH\"","exit":0}]} -->

**Checkpoint**: a falha mostra o `configure: error` no resumo.

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/init-security.test.ts, shared/tests/edition-install-methods.test.ts, shared/tests/edition-dispatch.test.ts, shared/tests/inventory.test.ts e shared/tests/remaining.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts shared/tests/edition-dispatch.test.ts shared/tests/inventory.test.ts shared/tests/remaining.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010–T012 → T013.
- Tarefas paralelas: T001 a T009 são independentes; T010 a T012 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, que instalam o PHP sem repositório de terceiros.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; nenhuma compilação real do PHP nesta conversão.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0015 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- Nenhuma compilação real do PHP rodou nesta conversão → a prova de que o PHP compila em cada sistema é a do CI da dev.29, registrada no `CHANGELOG.md`.
- Os casos de PHP de `shared/tests/init-security.test.ts` e `shared/tests/edition-install-methods.test.ts` também servem às specs 0022, 0023 e 0024 → os marcadores dessas linhas precisam do prefixo da spec.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do código e dos testes, sem RED inventado; a alternativa de copiar o texto antigo deixaria a spec falsa onde o código mudou.
- **DEC-002**: manter fora desta spec as opções de GD, o `memory_limit` e o achado do doctor, que a spec 0022 acrescentou ao mesmo item depois da issue #68.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:25:51.342Z: 1 → 3. Retroativo: PHP fixado pelo mise com as bibliotecas da compilação, mise.lock por plataforma e a linha do erro real; 9 cenários conferidos em testes existentes, sem compilação real.
