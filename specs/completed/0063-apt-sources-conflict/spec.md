# Especificação integrada: Fontes APT sem duplicidade e reparo de conflitos Signed-By no Doctor

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0063 |
| Slug | 0063-apt-sources-conflict |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Parser de fontes APT (.list e .sources DEB822), proteção em aptRepositorySteps e achado + reparo seguro no Doctor. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega atua no instalador APT e no diagnóstico do Doctor. |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em máquinas Debian/Ubuntu que já tinham Docker ou Tailscale instalados pelos scripts oficiais (`/etc/apt/sources.list.d/docker.sources` ou `tailscale.list`), `aptRepositorySteps()` grava `/etc/apt/sources.list.d/setupvibe-docker.list` e `setupvibe-tailscale.list` com outro caminho de `Signed-By` (`/etc/apt/keyrings/setupvibe-*.gpg`). A partir daí todo `apt-get` falha com `Conflicting values set for option Signed-By`, travando a instalação de qualquer pacote do sistema.

Origem: [Issue #73](https://github.com/promovaweb/setupvibe/issues/73) de `sandrolborges` (Sandro Borges), observada na `2.0.0-dev.77` (edição `remote`, Debian 13, x86_64).

#### Resultado desejado

1. Antes de gravar `setupvibe-<nome>.list`, o SetupVibe inspeciona `/etc/apt/sources.list` e `/etc/apt/sources.list.d/*.{list,sources}` (ignorando comentários, linhas desabilitadas `Enabled: no` e arquivos `.save`); se já houver fonte ativa para a mesma URL e suíte em outro arquivo, reaproveita-a e não cria cópia duplicada (e remove apenas `setupvibe-<nome>.list` se já estiver em conflito).
2. O Doctor detecta conflitos ativos envolvendo `setupvibe-*.list`, reporta achado `apt-conflicts` (`safe: true`, `fix: "setupvibe doctor --fix"`) e `doctor --fix` remove apenas o arquivo gerenciado pelo SetupVibe preservando a fonte do usuário (conforme `DEBIAN.md`).

#### Métricas de sucesso

- `bun test shared/tests/apt-sources.test.ts shared/tests/edition-install-methods.test.ts shared/tests/maintenance.test.ts` passa com 0 falhas.
- Nenhum arquivo de repositório externo ao SetupVibe é removido ou editado.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: leitura de `DEBIAN.md` ("Repositórios APT já configurados") → regra explícita: nunca remover repositórios de terceiros; quando já existe fonte ativa em `.list` ou `.sources` DEB822 para a mesma URL/suíte, pular a criação e, havendo conflito, remover somente o arquivo gerenciado pelo SetupVibe (`setupvibe-*.list`).
- **R-002**: leitura de `shared/install/methods.ts` (`aptRepositorySteps`), `shared/ops/maintenance.ts` (`setupvibeFindings`) e `shared/commands/maintenance.ts` (`doctorRepairPlan`).

#### Fontes e contexto consultados

- [Issue #73](https://github.com/promovaweb/setupvibe/issues/73) (`sandrolborges`).
- `DEBIAN.md`, `shared/install/methods.ts`, `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`.

#### Documentação consultada

- `DEBIAN.md` e `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: O reparo remove o arquivo do usuário ou o do SetupVibe? → **A**: Remove somente `/etc/apt/sources.list.d/setupvibe-<nome>.list`, preservando o arquivo do usuário ou do instalador oficial (`docker.sources`, `tailscale.list`).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Módulo puro `shared/install/apt.ts` para ler `.list` e `.sources` (DEB822), detectar fonte ativa existente e detectar conflitos `Signed-By`.
- Integração em `aptRepositorySteps()` (`shared/install/methods.ts`).
- Achado `apt-conflicts` em `setupvibeFindings()` (`shared/ops/maintenance.ts`) e reparo automático seguro em `doctorRepairPlan()` (`shared/commands/maintenance.ts`).

#### Fora de escopo

- Alterar ou remover fontes APT que não sejam `setupvibe-*.list`.

#### Atores

- **Pessoa administradora/desenvolvedora em Debian/Ubuntu**: roda `setupvibe install`, `auto` ou `doctor --fix` em máquina que já possui Docker ou Tailscale.

### 4. Princípios e restrições do projeto

- **PR-001**: Preservar sempre arquivos de repositório externos ao SetupVibe (`DEBIAN.md`).

### 5. Histórias de usuário

#### US-001 — Reaproveitar fonte APT já ativa sem gerar conflito Signed-By (P1)

Como pessoa usuária com Docker ou Tailscale já configurados, quero que `aptRepositorySteps` reconheça fontes ativas em `.list` e `.sources` e não crie `setupvibe-*.list` duplicado, para que `apt-get` continue funcionando.

**Por que P1**: trava completamente o gerenciador de pacotes do sistema (#73).
**Teste independente**: `bun test shared/tests/apt-sources.test.ts` passa.
**Requisitos**: FR-001, FR-002

#### US-002 — Detectar e reparar conflito de fontes APT pelo Doctor (P1)

Como pessoa usuária cujo sistema já sofreu o conflito, quero que `setupvibe doctor` acuse o conflito e `setupvibe doctor --fix` remova apenas `setupvibe-*.list` e rode `apt-get update`, para recuperar a máquina sem editar `/etc/apt` à mão.

**Por que P1**: recupera máquinas já afetadas pela `v2.0.0-dev.77` (#73).
**Teste independente**: `bun test shared/tests/apt-sources.test.ts shared/tests/maintenance.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Parser lê fontes ativas em .list e .sources DEB822 com URL normalizada e Signed-By

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Leitura de fontes APT

  Scenario: formatos .list e .sources ativos
    Given arquivos docker.sources (DEB822) e tailscale.list com barra final nas URLs e Signed-By
    When readAptSources lê o diretório
    Then retorna entradas ativas com URL normalizada sem barra final, suíte e caminho Signed-By
```

#### AC-002 — Parser ignora comentários, stanzas Enabled: no e arquivos de backup .save

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Leitura de fontes APT

  Scenario: entradas comentadas, desabilitadas e arquivos .save
    Given sources.list com linhas comentadas, um arquivo .sources com Enabled: no e um arquivo .list.save
    When readAptSources lê o diretório
    Then ignora comentários, stanzas desabilitadas e arquivos fora de .list e .sources
```

#### AC-003 — findExistingAptSource localiza fonte externa para mesma URL e suíte ignorando ignorePath

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Leitura de fontes APT

  Scenario: busca por URL normalizada e suíte excluindo o próprio arquivo gerenciado
    Given entradas de setupvibe-docker.list e docker.sources para a mesma URL e suíte
    When findExistingAptSource busca ignorando setupvibe-docker.list
    Then retorna docker.sources e retorna undefined para suíte inexistente
```

#### AC-004 — aptRepositorySteps pula escrita quando já existe fonte ativa externa para URL e suíte

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-004
Feature: Proteção contra fontes APT duplicadas

  Scenario: Docker já configurado via docker.sources
    Given /etc/apt/sources.list.d/docker.sources ativo para download.docker.com/linux/debian trixie
    When aptRepositorySteps executa para o repositório docker
    Then não grava setupvibe-docker.list nem setupvibe-docker.gpg e preserva docker.sources intacto
```

#### AC-005 — aptRepositorySteps remove apenas setupvibe-*.list quando já havia conflito com fonte externa

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-005
Feature: Proteção contra fontes APT duplicadas

  Scenario: conflito preexistente entre docker.sources e setupvibe-docker.list
    Given docker.sources e setupvibe-docker.list presentes no mesmo diretório
    When aptRepositorySteps executa para o repositório docker
    Then remove somente setupvibe-docker.list, roda apt-get update e nunca toca em docker.sources
```

#### AC-006 — aptRepositorySteps grava keyring e setupvibe-*.list normalmente sem fonte externa

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-006
Feature: Proteção contra fontes APT duplicadas

  Scenario: máquina limpa sem fonte APT prévia
    Given um diretório /etc/apt/sources.list.d vazio e chave GPG com fingerprint esperada
    When aptRepositorySteps executa para o repositório docker
    Then valida o fingerprint, grava setupvibe-docker.list e roda apt-get update
```

#### AC-007 — findAptConflicts detecta conflitos Signed-By com setupvibe-*.list e ignora chaves iguais

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-007
Feature: Diagnóstico e reparo de conflito APT no Doctor

  Scenario: conflitos em docker e tailscale com chaves diferentes e par sem conflito
    Given docker.sources vs setupvibe-docker.list e tailscale.list vs setupvibe-tailscale.list com chaves distintas, além de um par com a mesma chave
    When findAptConflicts analisa as entradas
    Then retorna apenas os dois conflitos reais apontando managedPath para os arquivos setupvibe-*.list
```

#### AC-008 — Doctor reporta achado apt-conflicts seguro apontando para doctor --fix

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-008
Feature: Diagnóstico e reparo de conflito APT no Doctor

  Scenario: achado no setupvibeFindings
    Given conflitos APT detectados por findAptConflicts
    When setupvibeFindings gera os achados do Doctor
    Then emite o achado apt-conflicts com level fail, safe true e fix "setupvibe doctor --fix"
```

#### AC-009 — isManagedAptSource restringe remoção exclusivamente a arquivos setupvibe-*.list

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-009
Feature: Diagnóstico e reparo de conflito APT no Doctor

  Scenario: guarda contra remoção de arquivos externos
    Given caminhos setupvibe-docker.list, docker.sources, tailscale.list, sources.list e setupvibe-docker.list.save
    When isManagedAptSource avalia cada caminho
    Then retorna true apenas para setupvibe-*.list e false para todos os arquivos externos ou backups
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `shared/install/apt.ts` deve parsear `.list` e `.sources` (DEB822), normalizando URLs (barra final) e ignorando comentários, `Enabled: no` e extensões fora de `.list`/`.sources`.
- **FR-002**: `aptRepositorySteps()` deve consultar as fontes APT existentes antes de gravar `setupvibe-<nome>.list`; havendo fonte ativa externa para mesma URL e suíte, pula a gravação (e remove eventual `setupvibe-<nome>.list` duplicado).
- **FR-003**: `setupvibeFindings()` deve emitir o achado `apt-conflicts` quando houver conflito envolvendo `setupvibe-*.list`, e `doctorRepairPlan()` deve remover apenas os arquivos `setupvibe-*.list` conflitantes e rodar `apt-get update`.

#### Não funcionais

- **NFR-001**: Toda a lógica de leitura e detecção deve aceitar diretório de fontes injetável para testes determinísticos sem `sudo` e nunca alterar arquivos externos.

#### Erros e casos-limite

- Diretório `/etc/apt/sources.list.d` ausente ou ilegível → `readAptSources` retorna lista vazia sem falhar.
- Dois arquivos externos com a mesma URL sem nenhum `setupvibe-*.list` → `findAptConflicts` não reporta nem tenta remover arquivos de terceiros.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Arquitetura e módulos

- `shared/install/apt.ts`: `normalizeAptUrl`, `parseAptSources`, `readAptSources`, `findExistingAptSource`, `isManagedAptSource`, `findAptConflicts`.
- `shared/install/methods.ts`: usar `readAptSources` e `findExistingAptSource` em `aptRepositorySteps` com parâmetro opcional `aptRoot`.
- `shared/ops/maintenance.ts` e `shared/commands/maintenance.ts`: achado `apt-conflicts` e passo de reparo em `doctorRepairPlan`.
- `shared/tests/apt-sources.test.ts` e `shared/tests/edition-install-methods.test.ts`: testes TDD cobrindo AC-001 a AC-009.

### 9. Modelo de dados

- Nenhuma tabela SQLite ou arquivo de estado em `~/.setupvibe/` foi alterado.
- Estruturas em memória: `AptSourceEntry { path, url, suite, signedBy? }` e `AptConflict { managedPath, externalPath, url, suite, managedSignedBy?, externalSignedBy? }`.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não.

### 11. Estratégia TDD

- **Runner TDD**: `bun test`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/apt-sources.test.ts` | `Cannot find module '../install/apt.ts'` | `bun test shared/tests/apt-sources.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/apt-sources.test.ts` | `Cannot find module '../install/apt.ts'` | `bun test shared/tests/apt-sources.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/apt-sources.test.ts` | `Cannot find module '../install/apt.ts'` | `bun test shared/tests/apt-sources.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/apt-sources.test.ts` | `aptRepositorySteps wrote duplicate list` | `bun test shared/tests/apt-sources.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/apt-sources.test.ts` | `aptRepositorySteps did not remove conflicting setupvibe list` | `bun test shared/tests/apt-sources.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/apt-sources.test.ts` | `aptRoot parameter not supported` | `bun test shared/tests/apt-sources.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-002, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/apt-sources.test.ts` | `Cannot find module '../install/apt.ts'` | `bun test shared/tests/apt-sources.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-002, FR-003, NFR-001, AC-008 | AC-008 | `shared/tests/apt-sources.test.ts` | `apt-conflicts finding missing` | `bun test shared/tests/apt-sources.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-002, FR-003, NFR-001, AC-009 | AC-009 | `shared/tests/apt-sources.test.ts` | `Cannot find module '../install/apt.ts'` | `bun test shared/tests/apt-sources.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001 | AC-001 | Unidade | `bun test shared/tests/apt-sources.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-001, NFR-001 | AC-002 | Unidade | `bun test shared/tests/apt-sources.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-001, NFR-001 | AC-003 | Unidade | `bun test shared/tests/apt-sources.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-002, NFR-001 | AC-004 | Unidade | `bun test shared/tests/apt-sources.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-002, NFR-001 | AC-005 | Unidade | `bun test shared/tests/apt-sources.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-002, NFR-001 | AC-006 | Unidade | `bun test shared/tests/apt-sources.test.ts` | Passed (9 pass, 0 fail) |
| US-002, FR-003, NFR-001 | AC-007 | Unidade | `bun test shared/tests/apt-sources.test.ts` | Passed (9 pass, 0 fail) |
| US-002, FR-003, NFR-001 | AC-008 | Unidade | `bun test shared/tests/apt-sources.test.ts` | Passed (9 pass, 0 fail) |
| US-002, FR-003, NFR-001 | AC-009 | Unidade | `bun test shared/tests/apt-sources.test.ts` | Passed (9 pass, 0 fail) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-09, `specsfy gate spec 0063`, 0 erros, 0 avisos, 2 US, 3 FR, 1 NFR, 9 AC, 1 DEC).

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-09, `specsfy gate tasks 0063`, 11 tarefas T001–T011, 9 TDD + 2 CODE, 66/66 itens de checklist).

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-09, `specsfy gate trace --full-chain`, `gate acceptance`, `gate evidence` e `bun run validate` verdes).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Escrever caso TDD para leitura de `.list` e `.sources` ativos em `shared/tests/apt-sources.test.ts` — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-001 e `DEBIAN.md`.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0063 AC-001` em `shared/tests/apt-sources.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Testa URLs com barra final nos dois formatos.

- [x] T002 [P] [TEST] [TDD] [US-001] Escrever caso TDD para filtro de comentários, `Enabled: no` e `.save` em `shared/tests/apt-sources.test.ts` — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-002.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0063 AC-002` em `shared/tests/apt-sources.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Isolado em diretório temporário.

- [x] T003 [P] [TEST] [TDD] [US-001] Escrever caso TDD para `findExistingAptSource` em `shared/tests/apt-sources.test.ts` — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-003.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0063 AC-003` em `shared/tests/apt-sources.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Cobre `ignorePath` e suíte ausente.

- [x] T004 [P] [TEST] [TDD] [US-001] Escrever caso TDD para pulo de gravação em `aptRepositorySteps` em `shared/tests/apt-sources.test.ts` — Refs: AC-004, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-004 e issue #73.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0063 AC-004` em `shared/tests/apt-sources.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Garante zero chamadas a `tee`, `gpg` ou `rm`.

- [x] T005 [P] [TEST] [TDD] [US-001] Escrever caso TDD para remoção exclusiva de `setupvibe-*.list` em conflito em `shared/tests/apt-sources.test.ts` — Refs: AC-005, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-005.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0063 AC-005` em `shared/tests/apt-sources.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Confirma que `docker.sources` nunca aparece nos argumentos de `rm`.

- [x] T006 [P] [TEST] [TDD] [US-001] Escrever caso TDD para fluxo normal de `aptRepositorySteps` sem fonte prévia em `shared/tests/apt-sources.test.ts` — Refs: AC-006, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-006.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0063 AC-006` em `shared/tests/apt-sources.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Mantém compatibilidade com `shared/tests/edition-install-methods.test.ts`.

- [x] T007 [P] [TEST] [TDD] [US-002] Escrever caso TDD para `findAptConflicts` em `shared/tests/apt-sources.test.ts` — Refs: AC-007, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-007.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0063 AC-007` em `shared/tests/apt-sources.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Inclui caso negativo com mesmo `Signed-By`.

- [x] T008 [P] [TEST] [TDD] [US-002] Escrever caso TDD para achado `apt-conflicts` no Doctor em `shared/tests/apt-sources.test.ts` — Refs: AC-008, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-008.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0063 AC-008` em `shared/tests/apt-sources.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Verifica `level: "fail"`, `safe: true` e `fix: "setupvibe doctor --fix"`.

- [x] T009 [P] [TEST] [TDD] [US-002] Escrever caso TDD para guarda `isManagedAptSource` em `shared/tests/apt-sources.test.ts` — Refs: AC-009, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-009 e `DEBIAN.md`.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0063 AC-009` em `shared/tests/apt-sources.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Cobre arquivos externos e backups `.save`.

#### Fase 2 — Implementação (GREEN)

- [x] T010 [CODE] [US-001] Implementar `shared/install/apt.ts` e integrar em `shared/install/methods.ts` — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: T001, T002, T003, T004, T005, T006
  - [x] **PREP**: Conferir RED de T001 a T006.
  - [x] **EXECUTE**: Implementado `shared/install/apt.ts` e integrado `readAptSources` + `findExistingAptSource` em `aptRepositorySteps`.
  - [x] **VERIFY**: `bun test shared/tests/apt-sources.test.ts shared/tests/edition-install-methods.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: `shared/install/apt.ts`, `shared/install/methods.ts`, `shared/tests/edition-install-methods.test.ts`.
  - [x] **IMPROVE**: `aptRoot` injetável evita acoplamento com `/etc/apt` nos testes; `PROJECT.md` revisado sem impacto material.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","FR-002","NFR-001","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006"],"files":["shared/install/apt.ts","shared/install/methods.ts","shared/tests/edition-install-methods.test.ts"],"commands":[{"run":"bun test shared/tests/apt-sources.test.ts shared/tests/edition-install-methods.test.ts","exit":0}]} -->

- [x] T011 [CODE] [US-002] Integrar achado `apt-conflicts` e reparo seguro em `shared/ops/maintenance.ts` e `shared/commands/maintenance.ts` — Refs: US-002, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009, T010
  - [x] **PREP**: Conferir RED de T007 a T009 e conclusão de T010.
  - [x] **EXECUTE**: Adicionado achado `apt-conflicts` em `setupvibeFindings`, detecção em `machineFindings` e reparo exclusivo para `setupvibe-*.list` em `doctorRepairPlan`.
  - [x] **VERIFY**: `bun test shared/tests/apt-sources.test.ts shared/tests/maintenance.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`.
  - [x] **IMPROVE**: Remoção restrita a `managedPath` (`setupvibe-*.list`) seguida de `apt-get update` com timeout de lock.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/ops/maintenance.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/apt-sources.test.ts shared/tests/maintenance.test.ts","exit":0}]} -->

### 15. Ordem de execução

1. T001–T009 (Fase 1 RED TDD em paralelo)
2. T010 (`shared/install/apt.ts` + `methods.ts`) → T011 (Doctor e reparo seguro)
3. Regressão completa com `bun run validate`

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Depende apenas da API padrão `node:fs` e `node:path` e dos comandos `rm` e `apt-get` já usados em `shared/install/methods.ts`.

#### Riscos

- **Risco 1**: apagar acidentalmente fonte APT de terceiros → mitigado por `isManagedAptSource` (`/setupvibe-[a-z0-9-]+\.list$/`) e revisão explícita em `findAptConflicts` e `doctorRepairPlan`.

#### Suposições

- Arquivos de repositório em Debian/Ubuntu ficam em `/etc/apt/sources.list` e `/etc/apt/sources.list.d/*.{list,sources}`.

### 17. Decisões

- **DEC-001**: Em caso de conflito `Signed-By`, o SetupVibe remove apenas `/etc/apt/sources.list.d/setupvibe-<nome>.list` e preserva intacto o arquivo do usuário ou do instalador oficial (`DEBIAN.md`).

### 18. Definition of Done

- [x] Todos os cenários `AC-001` a `AC-009` passam.
- [x] Todos os requisitos (`US-001`, `US-002`, `FR-001` a `FR-003`, `NFR-001`) possuem rastreabilidade e evidência de verificação.
- [x] Nenhum arquivo APT externo ao padrão `setupvibe-*.list` é tocado ou removido.
- [x] Testes unitários e `bun run validate` passam com 0 falhas.
