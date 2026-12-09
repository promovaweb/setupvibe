# Especificação integrada: PATH do serviço systemd, aviso do Doctor no serviço e sincronização do selection.json

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0064 |
| Slug | 0064-service-path-selection-sync |
| Status | Draft |
| Effort | 4 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Ajuste da unidade systemd, mensagem do Doctor no serviço e reconciliação do selection.json em check, install e doctor. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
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

1. `renderUnit()` e `planInstall()` gravam `Environment=PATH=...` deduplicado contendo `~/.local/bin`, os shims do `mise` do usuário do serviço e os caminhos padrão do sistema.
2. Quando o Doctor roda dentro do processo do serviço (`inService: true`, detectado por `INVOCATION_ID`), o aviso de `PATH` aponta para a unidade do serviço (`setupvibe service install --yes`), não para reabrir o shell.
3. `check`, `install` (para itens pulados porque já passam no check) e `doctor` (rechecagem ao vivo apenas dos itens atualmente marcados como `fail`) atualizam `selection.json` para `"ok"` quando o item volta a passar, evitando sugestões indevidas de `--force`.

#### Métricas de sucesso

- `bun test shared/tests/service-path-selection-sync.test.ts shared/tests/maintenance.test.ts shared/tests/inventory-ops.test.ts shared/tests/service.test.ts` passa com 0 falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: leitura de `shared/service/systemd.ts` e `shared/commands/service.ts` → `renderUnit()` não define `Environment=PATH=`; `DEBIAN.md` exige deduplicação de entradas do `PATH` preservando a primeira ocorrência.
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

- **PR-001**: Preservar o comportamento existente de `service install` para a edição `server` (`User=root`, home `/root`) e demais edições.
- **PR-002**: Deduplicar o `PATH` preservando a primeira ocorrência (`DEBIAN.md`).

### 5. Histórias de usuário

#### US-001 — Unidade systemd com PATH completo e aviso correto do Doctor no serviço (P1)

Como pessoa usuária do serviço SetupVibe, quero que `setupvibe.service` inclua `~/.local/bin` e os shims do `mise` no `PATH`, e que o Doctor aponte para a unidade do serviço quando faltar no processo do serviço.

**Por que P1**: elimina falso positivo permanente no Doctor do painel web (#74).
**Teste independente**: `bun test shared/tests/service-path-selection-sync.test.ts -t "systemd|service PATH"` passa.
**Requisitos**: FR-001, FR-002

#### US-002 — Sincronizar status de selection.json quando um item volta a passar no check (P1)

Como pessoa usuária, quero que `check`, `install` (ao pular item já instalado) e `doctor` atualizem `"status": "fail"` para `"ok"` no `selection.json`, para eliminar contradições entre `check`, `list` e `doctor`.

**Por que P1**: evita sugerir `--force` sobre itens que já funcionam (#75).
**Teste independente**: `bun test shared/tests/service-path-selection-sync.test.ts -t "selection.json|reconcile"` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — renderUnit inclui Environment=PATH deduplicado com ~/.local/bin e shims do mise

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: PATH na unidade systemd

  Scenario: unidade gerada para usuário comum e root
    Given um usuário com home /home/sandro e a edição server com root (/root)
    When renderUnit gera o texto de setupvibe.service
    Then inclui Environment=PATH= com ~/.local/bin e ~/.local/share/mise/shims antes dos diretórios do sistema, sem duplicatas
```

#### AC-002 — Doctor diferencia aviso de PATH entre shell interativo e serviço systemd

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-002
Feature: Aviso do Doctor no serviço

  Scenario: ~/.local/bin ausente do PATH dentro do serviço
    Given rcHasBlock verdadeiro, ~/.local/bin ausente do PATH e inService verdadeiro
    When setupvibeFindings gera os achados
    Then o achado path menciona a unidade do serviço e sugere setupvibe service install --yes em vez de reabrir o shell
```

#### AC-003 — check, install (pulo) e doctor reconciliam status fail para ok no selection.json

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-003
Feature: Sincronização do selection.json

  Scenario: item previamente fail passa no check
    Given selection.json com rustscan marcado como status "fail"
    When reconcileSelectionStatus recebe resultado "ok" para rustscan (vindo de check, install ou doctor)
    Then atualiza o status de rustscan para "ok" preservando versão e data, e sinaliza changed true
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `shared/service/systemd.ts` deve exportar `servicePath(home)` (deduplicado) e emitir `Environment=PATH=...` em `renderUnit()`. `shared/commands/service.ts` deve passar o `home` do usuário do serviço para `planInstall()`.
- **FR-002**: `setupvibeFindings()` deve aceitar `inService?: boolean` e, quando verdadeiro e `~/.local/bin` faltar no `PATH`, emitir aviso e `fix` voltados à unidade do serviço (`setupvibe service install --yes`).
- **FR-003**: `shared/ops/inventory-ops.ts` deve exportar `reconcileSelectionStatus()`, usado por `shared/commands/check.ts`, `shared/commands/inventory.ts` (itens pulados no `install`) e `shared/commands/maintenance.ts` (rechecagem dos itens em `fail` no `doctorFindings`).

#### Não funcionais

- **NFR-001**: Nenhuma regressão nos testes existentes de `service`, `maintenance` e `inventory-ops`.

## Ato II — Projetar e provar

### 8. Plano técnico

- `shared/service/systemd.ts`, `shared/commands/service.ts`
- `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`
- `shared/ops/inventory-ops.ts`, `shared/commands/check.ts`, `shared/commands/inventory.ts`

### 10. Interfaces e contratos

- **Há interface para pessoas**: Não.

### 11. Estratégia TDD

- **Runner TDD**: `bun test`.

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-001] Criar testes TDD em shared/tests/service-path-selection-sync.test.ts para AC-001, AC-002 e AC-003 — Refs: AC-001, AC-002, AC-003, US-001, US-002, FR-001, FR-002, FR-003, NFR-001 — Depends: none
- [x] T002 [CODE] [US-001] Implementar Environment=PATH em shared/service/systemd.ts e shared/commands/service.ts e aviso de serviço em shared/ops/maintenance.ts e shared/commands/maintenance.ts — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-002 — Depends: T001
- [x] T003 [CODE] [US-002] Implementar reconcileSelectionStatus em shared/ops/inventory-ops.ts e integrar em check.ts, inventory.ts e maintenance.ts — Refs: US-002, FR-003, NFR-001, AC-003 — Depends: T001
