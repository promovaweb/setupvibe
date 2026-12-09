# Especificação integrada: Correções de itens do inventário (ansible, rustscan, agentlytics, antigravity)

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0062 |
| Slug | 0062-inventory-item-fixes |
| Status | Draft |
| Effort | 5 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Quatro defeitos reais em itens do inventário (ansible, rustscan, agentlytics, antigravity) com passos pós-instalação, fluxo de manifesto SHA-512 e testes TDD. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega corrige apenas o instalador, o inventário e a verificação dos itens no núcleo compartilhado. |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Quatro itens do inventário da v2 falham após `setupvibe install` em Linux (relatados por `sandrolborges` na `2.0.0-dev.39` e `2.0.0-dev.77`; a issue [#68](https://github.com/promovaweb/setupvibe/issues/68) do PHP/GD já foi entregue na `v2.0.0-dev.42`, SPEC-0022):

1. **[#69](https://github.com/promovaweb/setupvibe/issues/69) (`ansible`)**: `mise` instala `pipx:ansible` pelo `uv`, mas expõe apenas `ansible-community` nos shims (`ansible`, `ansible-playbook`, `ansible-galaxy`, `ansible-vault` ficam fora do `PATH`), e faltam `docker[ssh]` e `requests` no ambiente virtual. Além disso, `install --force` não força a reinstalação no `mise`.
2. **[#70](https://github.com/promovaweb/setupvibe/issues/70) (`rustscan`)**: a release `x86_64-linux-rustscan.tar.gz.zip` é um `.zip` contendo um `.tar.gz`; o `mise` extrai só o `.zip` e deixa o `.tar.gz` como executável (`Exec format error`, `rustscan: not found`).
3. **[#71](https://github.com/promovaweb/setupvibe/issues/71) (`agentlytics`)**: o `mise` (`aube`) não executa o script nativo do `better-sqlite3` (`better_sqlite3.node` ausente) e `verify.command` roda `agentlytics --version`, que abre o programa interativo em vez de imprimir a versão.
4. **[#72](https://github.com/promovaweb/setupvibe/issues/72) (`antigravity`)**: a URL do manifesto `manifests/{os}_{arch}.json` não substitui `{os}` e `{arch}` (HTTP 404) e o método `installer` tenta executar o JSON como script em vez de baixar o payload do manifesto e conferir SHA-512.

#### Resultado desejado

Os quatro itens (`ansible`, `rustscan`, `agentlytics` e `antigravity`) têm passos de instalação e verificação corretos e determinísticos no núcleo (`shared/install/methods.ts`, `shared/install/items.ts`) e no inventário (`linux/inventory.json`, `server/inventory.json`), com testes unitários que impedem regressões (incluindo falha automática caso sobre `{` em qualquer URL de `installer`).

#### Métricas de sucesso

- `bun test shared/tests/inventory-item-fixes.test.ts shared/tests/inventory.test.ts shared/tests/init-security.test.ts` passa com 0 falhas.
- `bunx tsc --noEmit` sem erros fora de `shared/service/web/assets.gen.ts`.
- Nenhuma URL resolvida de método `installer` contém `{` ou `}`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: inspeção da issue #68 → já resolvida em `d45793d` (`v2.0.0-dev.42`, SPEC-0022).
- **R-002**: inspeção do manifesto do Antigravity (`https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/linux_amd64.json`) e de `legacy/desktop.sh` (`install_antigravity`) → devolve `{ version, url, sha512 }` apontando para `cli_linux_x64.tar.gz` contendo o binário `antigravity`, que é instalado em `~/.local/bin/agy` seguido de `agy install --skip-aliases --skip-path`.
- **R-003**: inspeção da release `2.4.1` de `bee-san/RustScan` → os assets Linux x86_64 e macOS são `.tar.gz.zip` (um `.tar.gz` dentro de um `.zip`). Um passo pós-instalação que detecta cabeçalho gzip (`0x1f 0x8b`), extrai `rustscan` com `tar -xzf` e vincula em `~/.local/bin/rustscan` resolve sem depender de `cargo`.
- **R-004**: inspeção de `agentlytics` e `DEBIAN.md` → `agentlytics --version` abre o fluxo interativo; um `node -e` que localiza o `package.json` instalado pelo `mise` (tanto sob `node_modules/` do `aube` quanto `lib/node_modules/` do `npm`) e carrega `better-sqlite3` valida versão e binding sem abrir a aplicação. Um passo pós-instalação garante o `better_sqlite3.node` via `prebuild-install` quando ausente.
- **R-005**: inspeção de `ansible` em `linux/inventory.json` e `server/inventory.json` → um passo pós-instalação localiza o ambiente do `pipx:ansible` via `mise where`, injeta `docker[ssh]` e `requests` via `uv pip install --python <venv>/bin/python` e cria links simbólicos dos executáveis `ansible*` em `~/.local/bin/`.

#### Fontes e contexto consultados

- Issues [#69](https://github.com/promovaweb/setupvibe/issues/69), [#70](https://github.com/promovaweb/setupvibe/issues/70), [#71](https://github.com/promovaweb/setupvibe/issues/71), [#72](https://github.com/promovaweb/setupvibe/issues/72) e [#68](https://github.com/promovaweb/setupvibe/issues/68) (`sandrolborges`).
- `shared/install/methods.ts`, `shared/inventory.ts`, `linux/inventory.json`, `server/inventory.json`, `legacy/desktop.sh`, `DEBIAN.md`.

#### Documentação consultada

- `V2.md` e `DEBIAN.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: A issue #68 entra nesta spec? → **A**: Não; já está resolvida na SPEC-0022 (`v2.0.0-dev.42`).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Passo pós-instalação do `ansible` (links de `ansible*` em `~/.local/bin` e injeção de `docker[ssh]` e `requests`).
- Passo pós-instalação do `rustscan` (extração de `.tar.gz` interno quando o artefato baixado pelo `mise` for gzip e link em `~/.local/bin/rustscan`).
- Passo pós-instalação do `agentlytics` (execução de `prebuild-install` para `better-sqlite3` quando `better_sqlite3.node` faltar) e troca de `verify.command` em `linux/inventory.json` para verificação não interativa.
- Substituição de `{os}` e `{arch}` em `installer`, fluxo `manifest-sha512` para `antigravity` e teste de inventário impedindo `{` em URLs resolvidas.

#### Fora de escopo

- Alterações em `web/`, `docs/`, manuais `*.md` das edições, `shared/bundles.json` e `shared/tui/`.
- Recompilação ou publicação de releases.

#### Atores

- **Pessoa usuária do SetupVibe v2**: instala e valida `ansible`, `rustscan`, `agentlytics` e `antigravity` via CLI, TUI ou painel web.

### 4. Princípios e restrições do projeto

- **PR-001**: Preservar os contratos de `shared/inventory.schema.json` e `shared/tests/inventory.test.ts`.
- **PR-002**: Manter `shared/install/` testável sem rede real, usando fixtures e diretórios temporários.

### 5. Histórias de usuário

#### US-001 — Instalar ansible, rustscan e agentlytics funcionais pelo mise (P1)

Como pessoa usuária do SetupVibe v2, quero que `ansible`, `rustscan` e `agentlytics` fiquem utilizáveis logo após `setupvibe install` e passem em `setupvibe check`, sem ajustes manuais.

**Por que P1**: corrige diretamente as issues #69, #70 e #71.
**Teste independente**: `bun test shared/tests/inventory-item-fixes.test.ts -t "ansible|rustscan|agentlytics"` passa.
**Requisitos**: FR-001, FR-002, FR-003

#### US-002 — Instalar antigravity pelo manifesto oficial com URL resolvida e SHA-512 (P1)

Como pessoa usuária do SetupVibe v2, quero que `setupvibe install antigravity` substitua `{os}` e `{arch}` na URL do manifesto, confira o SHA-512 do payload e instale `agy` em `~/.local/bin/agy`.

**Por que P1**: corrige diretamente a issue #72 (HTTP 404).
**Teste independente**: `bun test shared/tests/inventory-item-fixes.test.ts -t "antigravity|installer URL"` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Passo pós-instalação do ansible expõe executáveis e injeta docker[ssh] e requests

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Correção do item ansible

  Scenario: ambiente pipx do ansible com executáveis e extras
    Given uma instalação simulada do pipx:ansible com binários ansible, ansible-playbook e ansible-galaxy
    When o passo ansible:env executa
    Then injeta "docker[ssh]" e "requests" com uv pip install no python do venv e cria links em ~/.local/bin
```

#### AC-002 — Passo pós-instalação do rustscan extrai .tar.gz interno e vincula rustscan

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-002
Feature: Correção do item rustscan

  Scenario: artefato gzip dentro da pasta do mise
    Given uma pasta de instalação do rustscan contendo um arquivo .tar.gz nomeado x86_64 com o binário rustscan dentro
    When o passo rustscan:extract executa
    Then extrai o binário rustscan com permissão executável e cria o link em ~/.local/bin/rustscan
```

#### AC-003 — Passo pós-instalação do agentlytics resolve better-sqlite3 e verify não abre o programa

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-003
Feature: Correção do item agentlytics

  Scenario: binding nativo e verificação não interativa
    Given uma instalação simulada do npm:agentlytics sem better_sqlite3.node e o item agentlytics no inventário
    When o passo agentlytics:native executa e o verify do item é inspecionado
    Then dispara prebuild-install no diretório do better-sqlite3 e verify.command não invoca agentlytics --version
```

#### AC-004 — URL do installer substitui {os} e {arch} e nenhum item deixa chaves abertas

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-004
Feature: Correção do item antigravity

  Scenario: resolução de placeholders de URL
    Given todos os itens de método installer nos inventários do projeto e os sistemas suportados
    When resolveInstallerUrl monta a URL para linux/x64, linux/arm64, macos/x64 e macos/arm64
    Then {os} vira linux ou darwin, {arch} vira amd64 ou arm64 e nenhuma URL final contém "{"
```

#### AC-005 — Fluxo manifest-sha512 baixa o manifesto, confere SHA-512, extrai e instala agy

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-005
Feature: Correção do item antigravity

  Scenario: instalação por manifesto SHA-512 válido
    Given um servidor HTTP local servindo um manifesto JSON com url de tar.gz e sha512 válido
    When o passo do antigravity executa
    Then baixa o manifesto e o payload, valida SHA-512, extrai antigravity para ~/.local/bin/agy e chama agy install com os args
```

#### AC-006 — Manifesto com SHA-512 divergente ou URL não HTTPS é recusado

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-006
Feature: Correção do item antigravity

  Scenario: recusa de integridade ou esquema inválido
    Given um manifesto com sha512 incorreto ou URL sem https://
    When o passo do antigravity executa
    Then lança erro antes de instalar ~/.local/bin/agy
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `itemSteps` para `ansible` (Unix) deve incluir o passo `ansible:env` após `mise`, que injeta `docker[ssh]` e `requests` no Python do venv de `pipx:ansible` e cria links em `~/.local/bin` para os executáveis `ansible*` do `ansible-core`.
- **FR-002**: `itemSteps` para `rustscan` (Unix) deve incluir o passo `rustscan:extract` após `mise`, que detecta arquivo gzip (`0x1f 0x8b`), extrai `rustscan` via `tar -xzf`, instala com modo `0755` e vincula em `~/.local/bin/rustscan`.
- **FR-003**: `itemSteps` para `agentlytics` deve incluir o passo `agentlytics:native` após `mise`, que executa `prebuild-install` quando `better_sqlite3.node` estiver ausente; `linux/inventory.json` deve verificar `agentlytics` sem executar `agentlytics --version`.
- **FR-004**: `resolveInstallerUrl` deve substituir `{version}`, `{os}` (`linux`/`darwin`/`windows`) e `{arch}` (`amd64`/`arm64`), e o método `installer` com `checksum: "manifest-sha512"` deve baixar o manifesto JSON, validar `url` HTTPS e `sha512`, extrair/instalar `~/.local/bin/agy` e executar `agy install ...args`.

#### Não funcionais

- **NFR-001**: Todos os passos pós-instalação devem ser idempotentes e testáveis offline com diretórios temporários e servidores HTTP locais. **Verificação**: `shared/tests/inventory-item-fixes.test.ts` e `shared/tests/inventory.test.ts`.

#### Erros e casos-limite

- `rustscan` já extraído (binário não gzip) → mantém o binário e garante o link simbólico sem falhar.
- `better_sqlite3.node` já presente → passo `agentlytics:native` termina sem reinstalar.
- Manifesto do Antigravity com SHA-512 inválido → falha antes de tocar `~/.local/bin/agy`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Arquitetura e módulos

- `shared/install/items.ts`: passos pós-instalação `ansibleEnvStep`, `rustscanExtractStep`, `agentlyticsNativeStep` e helper `installFromManifest` para `manifest-sha512`.
- `shared/install/methods.ts`: `resolveInstallerUrl`, integração dos passos pós-instalação em `case "mise"` e suporte a `manifest-sha512` em `case "installer"`.
- `linux/inventory.json`: atualizar `verify.command` do `agentlytics` para checagem não interativa.
- `shared/tests/inventory-item-fixes.test.ts` e `shared/tests/inventory.test.ts`: testes TDD cobrindo AC-001 a AC-006.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não.

### 11. Estratégia TDD

- **Runner TDD**: `bun test`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 6 pass, 0 fail | 216 pass, 0 fail |
| US-001, FR-002, NFR-001, AC-002 | AC-002 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 6 pass, 0 fail | 216 pass, 0 fail |
| US-001, FR-003, NFR-001, AC-003 | AC-003 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 6 pass, 0 fail | 216 pass, 0 fail |
| US-002, FR-004, NFR-001, AC-004 | AC-004 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 6 pass, 0 fail | 216 pass, 0 fail |
| US-002, FR-004, NFR-001, AC-005 | AC-005 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 6 pass, 0 fail | 216 pass, 0 fail |
| US-002, FR-004, NFR-001, AC-006 | AC-006 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 6 pass, 0 fail | 216 pass, 0 fail |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade | `shared/tests/inventory-item-fixes.test.ts` | Pendente |
| FR-002, NFR-001 | AC-002 | Unidade | `shared/tests/inventory-item-fixes.test.ts` | Pendente |
| FR-003, NFR-001 | AC-003 | Unidade | `shared/tests/inventory-item-fixes.test.ts` | Pendente |
| FR-004, NFR-001 | AC-004 | Unidade | `shared/tests/inventory-item-fixes.test.ts`, `shared/tests/inventory.test.ts` | Pendente |
| FR-004, NFR-001 | AC-005 | Integração | `shared/tests/inventory-item-fixes.test.ts` | Pendente |
| FR-004, NFR-001 | AC-006 | Integração | `shared/tests/inventory-item-fixes.test.ts` | Pendente |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Pending

#### Gate do Ato II — Plano

- **Resultado**: Pending

#### Gate do Ato III — Entrega

- **Resultado**: Pending

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-001] Criar testes TDD de ansible, rustscan e agentlytics em shared/tests/inventory-item-fixes.test.ts — Refs: AC-001, AC-002, AC-003, US-001, FR-001, FR-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-001 a AC-003.
  - [x] **EXECUTE**: Escrever casos TDD em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado (`Cannot find module '../install/items.ts'`); GREEN confirmado (6 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11.
  - [x] **IMPROVE**: Fixtures isoladas em diretórios temporários.

- [x] T002 [TEST] [TDD] [US-002] Criar testes TDD de antigravity e URLs de installer em shared/tests/inventory-item-fixes.test.ts e shared/tests/inventory.test.ts — Refs: AC-004, AC-005, AC-006, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-004 a AC-006.
  - [x] **EXECUTE**: Escrever casos TDD com servidor HTTP local e validação de inventário.
  - [x] **VERIFY**: RED observado; GREEN confirmado (6 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11.
  - [x] **IMPROVE**: Limpeza automática de portas e pastas temporárias no `finally`/`afterEach`.

- [x] T003 [CODE] [US-001] Implementar passos pós-instalação de ansible, rustscan e agentlytics em shared/install/items.ts, shared/install/methods.ts e linux/inventory.json — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003 — Depends: T001
  - [x] **PREP**: Conferir RED de T001.
  - [x] **EXECUTE**: Implementados `ansibleEnvStep`, `rustscanExtractStep`, `agentlyticsNativeStep` e atualizado `verify.command` do `agentlytics`.
  - [x] **VERIFY**: `bun test shared/tests/inventory-item-fixes.test.ts` verde (6 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: `shared/install/items.ts`, `shared/install/methods.ts`, `linux/inventory.json`.
  - [x] **IMPROVE**: Passos idempotentes e sem uso de `cwd` fora do contrato `Cmd`.

- [x] T004 [CODE] [US-002] Implementar resolveInstallerUrl e fluxo manifest-sha512 em shared/install/items.ts e shared/install/methods.ts — Refs: US-002, FR-004, NFR-001, AC-004, AC-005, AC-006 — Depends: T002
  - [x] **PREP**: Conferir RED de T002.
  - [x] **EXECUTE**: Implementados `resolveInstallerUrl` e `installFromManifest`.
  - [x] **VERIFY**: `bun test shared/tests/inventory-item-fixes.test.ts shared/tests/inventory.test.ts` verde; `bunx tsc --noEmit` limpo fora de `assets.gen.ts`.
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: `shared/install/items.ts`, `shared/install/methods.ts`.
  - [x] **IMPROVE**: Validação explícita de SHA-512 (128 hex) e esquema de URL antes de gravar `~/.local/bin/agy`.

### 15. Ordem de execução

- T001 e T002 (RED) → T003 e T004 (GREEN) → regressão.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

- Sem dependências externas adicionais; usa `tar`, `node`, `uv` e `mise` já presentes no fluxo.

### 17. Decisões

- **DEC-001**: Issue #68 permanece vinculada à SPEC-0022 já entregue em `v2.0.0-dev.42`.

### 18. Definition of Done

- [ ] Todos os cenários `AC` passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Testes e `bunx tsc --noEmit` passam.
