# Especificação integrada: PATH do serviço systemd, aviso do Doctor no serviço e sincronização do selection.json

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0064 |
| Slug | 0064-service-path-selection-sync |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Ajuste da unidade systemd, mensagem do Doctor no serviço e reconciliação do selection.json em check, install e doctor. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega altera a unidade systemd, o texto de diagnóstico do Doctor e o estado em `selection.json`. |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Dois problemas relacionados ao serviço e ao Doctor foram relatados por `sandrolborges` na `2.0.0-dev.77` (edição `remote`, Debian 13, x86_64):

1. **[#74](https://github.com/promovaweb/setupvibe/issues/74)**: `setupvibe service install` grava `/etc/systemd/system/setupvibe.service` sem `Environment=PATH=...`. O systemd sobe o serviço sem `~/.local/bin` nem `~/.local/share/mise/shims`, e o Doctor do painel exibe `~/.local/bin is not in this shell's PATH yet` sugerindo `open a new terminal, or run: exec $SHELL -l`, que nunca resolve o ambiente do serviço.
2. **[#75](https://github.com/promovaweb/setupvibe/issues/75)**: quando um item fica com `"status": "fail"` em `~/.setupvibe/selection.json` e depois passa no `check`, nem `setupvibe check`, nem `setupvibe install` (ao pular o item por já estar instalado), nem `setupvibe doctor` atualizam o status para `"ok"`. O Doctor e `setupvibe list` continuam acusando falha e sugerindo `--force`.

#### Resultado desejado

1. `renderUnit()` e `planInstall()` gravam `Environment=PATH=...` deduplicado contendo `~/.local/bin`, os shims do `mise` do usuário do serviço e os caminhos padrão do sistema, sem gravar nenhum segredo.
2. Quando o Doctor roda dentro do processo do serviço (`inService: true`, detectado por `INVOCATION_ID`), o aviso de `PATH` aponta para a unidade do serviço (`setupvibe service install --yes`), não para reabrir o shell.
3. `check`, `install` (para itens pulados porque já passam no check) e `doctor` (rechecagem ao vivo apenas dos itens atualmente marcados como `fail`) atualizam `selection.json` para `"ok"` quando o item volta a passar, evitando sugestões indevidas de `--force`.

#### Métricas de sucesso

- `bun test shared/tests/service-path-selection-sync.test.ts shared/tests/service-systemd.test.ts shared/tests/maintenance.test.ts shared/tests/inventory-ops.test.ts` passa com 0 falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: leitura de `shared/service/systemd.ts` e `shared/commands/service.ts` → `renderUnit()` não define `Environment=PATH=`; `DEBIAN.md` exige deduplicação de entradas do `PATH` preservando a primeira ocorrência e a unit systemd nunca pode gravar segredos.
- **R-002**: leitura de `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`, `shared/commands/check.ts`, `shared/commands/inventory.ts` e `shared/ops/inventory-ops.ts` → nenhum deles atualiza `selection.json` quando um item previamente `fail` passa no check.

#### Fontes e contexto consultados

- Issues [#74](https://github.com/promovaweb/setupvibe/issues/74) e [#75](https://github.com/promovaweb/setupvibe/issues/75) (`sandrolborges`).
- `shared/service/systemd.ts`, `shared/commands/service.ts`, `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`, `shared/ops/inventory-ops.ts`, `shared/commands/check.ts`, `shared/commands/inventory.ts`.

#### Documentação consultada

- `DEBIAN.md` e `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: `doctor` deve rodar check de todos os itens toda vez? → **A**: Não; recheca ao vivo apenas os itens hoje marcados com `status === "fail"` em `selection.json`, mantendo custo zero quando tudo está `ok`.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- `servicePath(home)` deduplicado e `Environment=PATH=...` em `shared/service/systemd.ts`, alimentado por `shared/commands/service.ts`.
- Texto e `fix` específicos para serviço no achado `path` de `setupvibeFindings()` (`shared/ops/maintenance.ts`) e detecção de serviço em `shared/commands/maintenance.ts`.
- `reconcileSelectionStatus()` em `shared/ops/inventory-ops.ts` e sincronização em `shared/commands/check.ts`, `shared/commands/inventory.ts` e `shared/commands/maintenance.ts`.

#### Fora de escopo

- Alterações em `web/`, `shared/tui/` ou `shared/service/api/`.

#### Atores

- **Pessoa usuária do painel web / CLI**: instala o serviço systemd e acompanha o estado dos itens no Doctor e no inventário.

### 4. Princípios e restrições do projeto

- **PR-001**: Preservar o comportamento existente de `service install` para a edição `server` (`User=root`, home `/root`) e demais edições, sem gravar segredos na unit.
- **PR-002**: Deduplicar o `PATH` preservando a primeira ocorrência (`DEBIAN.md`).

### 5. Histórias de usuário

#### US-001 — Unidade systemd com PATH completo e aviso correto do Doctor no serviço (P1)

Como pessoa usuária do serviço SetupVibe, quero que `setupvibe.service` inclua `~/.local/bin` e os shims do `mise` no `PATH`, e que o Doctor aponte para a unidade do serviço quando faltar no processo do serviço.

**Por que P1**: elimina falso positivo permanente no Doctor do painel web (#74).
**Teste independente**: `bun test shared/tests/service-path-selection-sync.test.ts -t "servicePath|renderUnit|Doctor"` passa.
**Requisitos**: FR-001, FR-002

#### US-002 — Sincronizar status de selection.json quando um item volta a passar no check (P1)

Como pessoa usuária, quero que `check`, `install` (ao pular item já instalado) e `doctor` atualizem `"status": "fail"` para `"ok"` no `selection.json`, para eliminar contradições entre `check`, `list` e `doctor`.

**Por que P1**: evita sugerir `--force` sobre itens que já funcionam (#75).
**Teste independente**: `bun test shared/tests/service-path-selection-sync.test.ts -t "reconcileSelectionStatus|reconciled"` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — servicePath retorna PATH deduplicado com ~/.local/bin e shims do mise antes do sistema

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: PATH na unidade systemd

  Scenario: montagem e deduplicação do PATH
    Given um diretório home /home/sandro
    When servicePath calcula o PATH da unidade
    Then inicia com /home/sandro/.local/bin e /home/sandro/.local/share/mise/shims seguidos dos diretórios padrão sem duplicatas
```

#### AC-002 — renderUnit e planInstall gravam Environment=PATH para usuário comum e root

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: PATH na unidade systemd

  Scenario: unidade gerada para usuário comum e edição server (root)
    Given um usuário com home /home/sandro e a edição server com root (/root)
    When renderUnit e planInstall geram o conteúdo de setupvibe.service
    Then ambos incluem Environment=PATH= com o diretório ~/.local/bin e shims do respectivo usuário
```

#### AC-003 — renderUnit grava apenas Environment=PATH sem vazar variáveis de ambiente nem segredos

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: PATH na unidade systemd

  Scenario: unidade systemd sem segredos
    Given opções válidas de renderUnit
    When o texto da unidade é gerado
    Then existe exatamente uma linha Environment= (Environment=PATH=) e nenhum token, senha ou segredo é gravado
```

#### AC-004 — Doctor emite aviso específico de serviço quando inService é verdadeiro

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-004
Feature: Aviso do Doctor no serviço

  Scenario: ~/.local/bin ausente do PATH dentro do serviço
    Given rcHasBlock verdadeiro, ~/.local/bin ausente do PATH e inService verdadeiro
    When setupvibeFindings gera os achados
    Then o achado path menciona a unidade do serviço e sugere setupvibe service install --yes em vez de reabrir o shell
```

#### AC-005 — Doctor preserva aviso de shell interativo quando inService é falso

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-005
Feature: Aviso do Doctor no serviço

  Scenario: ~/.local/bin ausente do PATH em shell interativo
    Given rcHasBlock verdadeiro, ~/.local/bin ausente do PATH e inService falso
    When setupvibeFindings gera os achados
    Then o achado path menciona o shell atual e sugere exec $SHELL -l
```

#### AC-006 — Doctor omite aviso de PATH quando ~/.local/bin está presente no PATH do serviço

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-006
Feature: Aviso do Doctor no serviço

  Scenario: PATH do serviço já contém ~/.local/bin
    Given rcHasBlock verdadeiro, PATH igual a servicePath(home) e inService verdadeiro
    When setupvibeFindings gera os achados
    Then nenhum achado com id path é emitido
```

#### AC-007 — reconcileSelectionStatus atualiza fail para ok preservando versão, adopted e data

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-007
Feature: Sincronização do selection.json

  Scenario: item previamente fail passa no check
    Given selection.json com rustscan marcado como status "fail" e adopted true
    When reconcileSelectionStatus recebe resultado "ok" para rustscan
    Then atualiza o status de rustscan para "ok" preservando version, adopted e at, com changed true
```

#### AC-008 — reconcileSelectionStatus também registra ok para fail e é idempotente sem mudanças

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-008
Feature: Sincronização do selection.json

  Scenario: idempotência e regressão de status
    Given selection.json com rustscan marcado como status "ok"
    When reconcileSelectionStatus recebe "ok" novamente e depois "fail"
    Then retorna changed false quando o status já coincide e changed true ao marcar "fail"
```

#### AC-009 — Doctor deixa de listar itens reconciliados como falha ou sugerir --force

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-009
Feature: Sincronização do selection.json

  Scenario: Doctor após reconciliação de fail para ok
    Given um item previamente em fail reconciliado para ok via reconcileSelectionStatus
    When setupvibeFindings avalia a seleção atualizada
    Then o achado items retorna level ok e sem fix com --force
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `shared/service/systemd.ts` deve exportar `servicePath(home)` (deduplicado) e emitir `Environment=PATH=...` em `renderUnit()`, sem gravar segredos. `shared/commands/service.ts` deve passar o `home` do usuário do serviço para `planInstall()`.
- **FR-002**: `setupvibeFindings()` deve aceitar `inService?: boolean` e, quando verdadeiro e `~/.local/bin` faltar no `PATH`, emitir aviso e `fix` voltados à unidade do serviço (`setupvibe service install --yes`).
- **FR-003**: `shared/ops/inventory-ops.ts` deve exportar `reconcileSelectionStatus()`, usado por `shared/commands/check.ts`, `shared/commands/inventory.ts` (itens pulados no `install`) e `shared/commands/maintenance.ts` (rechecagem dos itens em `fail` no `doctorFindings`).

#### Não funcionais

- **NFR-001**: Nenhuma regressão nos testes existentes de `service`, `maintenance` e `inventory-ops`, e zero vazamento de segredos na unidade systemd.

#### Erros e casos-limite

- Seleção sem nenhum item em `fail` → `doctorFindings` não executa `checkItems`, mantendo custo zero.
- Campos extras em `selection.json` (como `profile`) → preservados ao regravar `selection.json` em `check`, `install` e `doctor`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Arquitetura e módulos

- `shared/service/systemd.ts`, `shared/commands/service.ts`: `servicePath(home)` e `Environment=PATH=...` em `renderUnit` / `planInstall`.
- `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`: `inService` em `setupvibeFindings` e rechecagem ao vivo de itens em `fail` em `doctorFindings`.
- `shared/ops/inventory-ops.ts`, `shared/commands/check.ts`, `shared/commands/inventory.ts`: `reconcileSelectionStatus` e persistência em `selection.json`.
- `shared/tests/service-path-selection-sync.test.ts`: testes TDD cobrindo AC-001 a AC-009.

### 9. Modelo de dados

- Mantém o contrato de `selection.json` (`shared/state/schemas.ts`), atualizando apenas `items[].status` entre `"ok"` e `"fail"` preservando `version`, `adopted`, `at` e campos de topo existentes.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não.

### 11. Estratégia TDD

- **Runner TDD**: `bun test`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/service-path-selection-sync.test.ts` | `servicePath is not exported` | `bun test shared/tests/service-path-selection-sync.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/service-path-selection-sync.test.ts` | `Expected unit to contain Environment=PATH=` | `bun test shared/tests/service-path-selection-sync.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/service-path-selection-sync.test.ts` | `Expected Environment= lines length 1, got 0` | `bun test shared/tests/service-path-selection-sync.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/service-path-selection-sync.test.ts` | `Expected fix to be setupvibe service install --yes` | `bun test shared/tests/service-path-selection-sync.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/service-path-selection-sync.test.ts` | `inService option not accepted` | `bun test shared/tests/service-path-selection-sync.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/service-path-selection-sync.test.ts` | `servicePath is not exported` | `bun test shared/tests/service-path-selection-sync.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-002, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/service-path-selection-sync.test.ts` | `reconcileSelectionStatus is not exported` | `bun test shared/tests/service-path-selection-sync.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-002, FR-003, NFR-001, AC-008 | AC-008 | `shared/tests/service-path-selection-sync.test.ts` | `reconcileSelectionStatus is not exported` | `bun test shared/tests/service-path-selection-sync.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |
| US-002, FR-003, NFR-001, AC-009 | AC-009 | `shared/tests/service-path-selection-sync.test.ts` | `reconcileSelectionStatus is not exported` | `bun test shared/tests/service-path-selection-sync.test.ts`: 9 pass, 0 fail | `bun run validate`: 0 fail |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001 | AC-001 | Unidade | `bun test shared/tests/service-path-selection-sync.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-001, NFR-001 | AC-002 | Unidade | `bun test shared/tests/service-path-selection-sync.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-001, NFR-001 | AC-003 | Unidade | `bun test shared/tests/service-path-selection-sync.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-002, NFR-001 | AC-004 | Unidade | `bun test shared/tests/service-path-selection-sync.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-002, NFR-001 | AC-005 | Unidade | `bun test shared/tests/service-path-selection-sync.test.ts` | Passed (9 pass, 0 fail) |
| US-001, FR-002, NFR-001 | AC-006 | Unidade | `bun test shared/tests/service-path-selection-sync.test.ts` | Passed (9 pass, 0 fail) |
| US-002, FR-003, NFR-001 | AC-007 | Unidade | `bun test shared/tests/service-path-selection-sync.test.ts` | Passed (9 pass, 0 fail) |
| US-002, FR-003, NFR-001 | AC-008 | Unidade | `bun test shared/tests/service-path-selection-sync.test.ts` | Passed (9 pass, 0 fail) |
| US-002, FR-003, NFR-001 | AC-009 | Unidade | `bun test shared/tests/service-path-selection-sync.test.ts` | Passed (9 pass, 0 fail) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-09, `specsfy gate spec 0064`, 0 erros, 0 avisos, 2 US, 3 FR, 1 NFR, 9 AC, 2 DEC).

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-09, `specsfy gate tasks 0064`, 11 tarefas T001–T011, 9 TDD + 2 CODE, 66/66 itens de checklist).

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-09, `specsfy gate trace --full-chain`, `gate acceptance`, `gate evidence` e `bun run validate` verdes).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Escrever caso TDD para `servicePath` deduplicado em `shared/tests/service-path-selection-sync.test.ts` — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-001 e issue #74.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0064 AC-001` em `shared/tests/service-path-selection-sync.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Confirma ordem e unicidade das entradas do `PATH`.

- [x] T002 [P] [TEST] [TDD] [US-001] Escrever caso TDD para `renderUnit` e `planInstall` com `Environment=PATH` em `shared/tests/service-path-selection-sync.test.ts` — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-002.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0064 AC-002` em `shared/tests/service-path-selection-sync.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Cobre usuário comum e `root` da edição `server`.

- [x] T003 [P] [TEST] [TDD] [US-001] Escrever caso TDD garantindo ausência de segredos na unidade systemd em `shared/tests/service-path-selection-sync.test.ts` — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-003.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0064 AC-003` em `shared/tests/service-path-selection-sync.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Valida que existe exatamente uma linha `Environment=` (`PATH`).

- [x] T004 [P] [TEST] [TDD] [US-001] Escrever caso TDD para aviso do Doctor dentro do serviço em `shared/tests/service-path-selection-sync.test.ts` — Refs: AC-004, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-004.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0064 AC-004` em `shared/tests/service-path-selection-sync.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Garante `fix: "setupvibe service install --yes"`.

- [x] T005 [P] [TEST] [TDD] [US-001] Escrever caso TDD para aviso do Doctor no shell interativo em `shared/tests/service-path-selection-sync.test.ts` — Refs: AC-005, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-005.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0064 AC-005` em `shared/tests/service-path-selection-sync.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Garante compatibilidade com o fluxo interativo existente.

- [x] T006 [P] [TEST] [TDD] [US-001] Escrever caso TDD para ausência de aviso quando `PATH` do serviço está completo em `shared/tests/service-path-selection-sync.test.ts` — Refs: AC-006, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-006.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0064 AC-006` em `shared/tests/service-path-selection-sync.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Testa diretamente com `servicePath("/home/sandro")`.

- [x] T007 [P] [TEST] [TDD] [US-002] Escrever caso TDD para `reconcileSelectionStatus` de `fail` para `ok` em `shared/tests/service-path-selection-sync.test.ts` — Refs: AC-007, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-007 e issue #75.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0064 AC-007` em `shared/tests/service-path-selection-sync.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Confirma preservação de `version`, `adopted` e `at`.

- [x] T008 [P] [TEST] [TDD] [US-002] Escrever caso TDD para idempotência e transição `ok` para `fail` em `shared/tests/service-path-selection-sync.test.ts` — Refs: AC-008, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-008.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0064 AC-008` em `shared/tests/service-path-selection-sync.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Confirma `changed: false` quando o estado já coincide.

- [x] T009 [P] [TEST] [TDD] [US-002] Escrever caso TDD confirmando ausência de `--force` no Doctor após reconciliação em `shared/tests/service-path-selection-sync.test.ts` — Refs: AC-009, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-009.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0064 AC-009` em `shared/tests/service-path-selection-sync.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (9 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Verifica `level: "ok"` e `fix: undefined`.

#### Fase 2 — Implementação (GREEN)

- [x] T010 [CODE] [US-001] Implementar `Environment=PATH` em `shared/service/systemd.ts` e `shared/commands/service.ts` e aviso de serviço em `shared/ops/maintenance.ts` e `shared/commands/maintenance.ts` — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: T001, T002, T003, T004, T005, T006
  - [x] **PREP**: Conferir RED de T001 a T006.
  - [x] **EXECUTE**: Implementados `servicePath`, `Environment=PATH=` em `renderUnit`/`planInstall`, passagem de `home` em `service.ts` e `inService` em `maintenance.ts`.
  - [x] **VERIFY**: `bun test shared/tests/service-path-selection-sync.test.ts shared/tests/service-systemd.test.ts shared/tests/maintenance.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: `shared/service/systemd.ts`, `shared/commands/service.ts`, `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`.
  - [x] **IMPROVE**: `servicePath` deduplica e nunca lê segredos do ambiente; `PROJECT.md` revisado sem impacto material.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","FR-002","NFR-001","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006"],"files":["shared/service/systemd.ts","shared/commands/service.ts","shared/ops/maintenance.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/service-path-selection-sync.test.ts shared/tests/service-systemd.test.ts shared/tests/maintenance.test.ts","exit":0}]} -->

- [x] T011 [CODE] [US-002] Implementar `reconcileSelectionStatus` em `shared/ops/inventory-ops.ts` e integrar em `shared/commands/check.ts`, `shared/commands/inventory.ts` e `shared/commands/maintenance.ts` — Refs: US-002, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Conferir RED de T007 a T009.
  - [x] **EXECUTE**: Implementado `reconcileSelectionStatus` e integrado em `check.ts`, `inventory.ts` (itens pulados no `install`) e `maintenance.ts` (rechecagem ao vivo dos itens em `fail` no Doctor).
  - [x] **VERIFY**: `bun test shared/tests/service-path-selection-sync.test.ts shared/tests/inventory-ops.test.ts shared/tests/maintenance.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: `shared/ops/inventory-ops.ts`, `shared/commands/check.ts`, `shared/commands/inventory.ts`, `shared/commands/maintenance.ts`.
  - [x] **IMPROVE**: Preserva campos extras de `selection.json` (como `profile`) ao gravar o estado reconciliado.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/ops/inventory-ops.ts","shared/commands/check.ts","shared/commands/inventory.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/service-path-selection-sync.test.ts shared/tests/inventory-ops.test.ts shared/tests/maintenance.test.ts","exit":0}]} -->

### 15. Ordem de execução

1. T001–T009 (Fase 1 RED TDD em paralelo)
2. T010 (systemd `PATH` + Doctor no serviço) e T011 (`reconcileSelectionStatus` em `check`, `install` e `doctor`)
3. Regressão completa com `bun run validate`

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Usa `INVOCATION_ID` (padrão do systemd) para identificar execução dentro do serviço e `checkItems` para rechecagem ao vivo no Doctor.

#### Riscos

- **Risco 1**: vazar variável sensível na unidade systemd → mitigado montando `Environment=PATH=` a partir de lista fixa e deduplicada em `servicePath(home)`.
- **Risco 2**: lentidão no `setupvibe doctor` → mitigado rechecando ao vivo apenas os itens atualmente com `status === "fail"`.

#### Suposições

- O serviço systemd define `INVOCATION_ID` quando gerenciado pelo systemd.

### 17. Decisões

- **DEC-001**: O Doctor recheca ao vivo apenas os itens atualmente marcados como `fail` em `selection.json`, evitando custo desnecessário quando todos os itens estão `ok`.
- **DEC-002**: `servicePath(home)` usa uma lista explícita e deduplicada de diretórios sem ler `process.env`, garantindo que nenhum segredo entre na unidade `setupvibe.service`.

### 18. Definition of Done

- [x] Todos os cenários `AC-001` a `AC-009` passam.
- [x] Todos os requisitos (`US-001`, `US-002`, `FR-001` a `FR-003`, `NFR-001`) possuem rastreabilidade e evidência de verificação.
- [x] A unidade systemd inclui `Environment=PATH=` deduplicado e sem segredos.
- [x] Testes unitários e `bun run validate` passam com 0 falhas.
