# Especificação integrada: Correções de itens do inventário (ansible, rustscan, agentlytics, antigravity)

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0062 |
| Slug | 0062-inventory-item-fixes |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Quatro defeitos reais em itens do inventário (ansible, rustscan, agentlytics, antigravity) com passos pós-instalação, fluxo de manifesto SHA-512 e testes TDD. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega corrige apenas o instalador, o inventário e a verificação dos itens no núcleo compartilhado. |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Quatro itens do inventário da v2 falham após `setupvibe install` em Linux (relatados por `sandrolborges` na `2.0.0-dev.39` e `2.0.0-dev.77`; a issue [#68](https://github.com/promovaweb/setupvibe/issues/68) do PHP/GD já foi entregue na `v2.0.0-dev.42`, SPEC-0022):

1. **[#69](https://github.com/promovaweb/setupvibe/issues/69) (`ansible`)**: `mise` instala `pipx:ansible` pelo `uv`, mas expõe apenas `ansible-community` nos shims (`ansible`, `ansible-playbook`, `ansible-galaxy`, `ansible-vault` ficam fora do `PATH`), e faltam `docker[ssh]` e `requests` no ambiente virtual.
2. **[#70](https://github.com/promovaweb/setupvibe/issues/70) (`rustscan`)**: a release `x86_64-linux-rustscan.tar.gz.zip` é um `.zip` contendo um `.tar.gz`; o `mise` extrai só o `.zip` e deixa o `.tar.gz` como executável (`Exec format error`, `rustscan: not found`).
3. **[#71](https://github.com/promovaweb/setupvibe/issues/71) (`agentlytics`)**: o `mise` (`aube`) não executa o script nativo do `better-sqlite3` (`better_sqlite3.node` ausente) e `verify.command` roda `agentlytics --version`, que abre o programa interativo em vez de imprimir a versão.
4. **[#72](https://github.com/promovaweb/setupvibe/issues/72) (`antigravity`)**: a URL do manifesto `manifests/{os}_{arch}.json` não substitui `{os}` e `{arch}` (HTTP 404) e o método `installer` tenta executar o JSON como script em vez de baixar o payload do manifesto e conferir SHA-512.

#### Resultado desejado

Os quatro itens (`ansible`, `rustscan`, `agentlytics` e `antigravity`) têm passos de instalação e verificação corretos e determinísticos no núcleo (`shared/install/methods.ts`, `shared/install/items.ts`) e no inventário (`linux/inventory.json`, `server/inventory.json`), com testes unitários que impedem regressões (incluindo falha automática caso sobre `{` em qualquer URL de `installer`).

#### Métricas de sucesso

- `bun test shared/tests/inventory-item-fixes.test.ts shared/tests/inventory.test.ts shared/tests/init-security.test.ts` passa com 0 falhas.
- `bun run validate` passa com 0 falhas.
- Nenhuma URL resolvida de método `installer` contém `{` ou `}`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: inspeção da issue #68 → já resolvida em `d45793d` (`v2.0.0-dev.42`, SPEC-0022).
- **R-002**: inspeção do manifesto do Antigravity (`https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/linux_amd64.json`) e de `legacy/desktop.sh` (`install_antigravity`) → devolve `{ version, url, sha512 }` apontando para `cli_linux_x64.tar.gz` contendo o binário `antigravity`, que é instalado em `~/.local/bin/agy` seguido de `agy install --skip-aliases --skip-path`.
- **R-003**: inspeção da release `2.4.1` de `bee-san/RustScan` → os assets Linux x86_64 e macOS são `.tar.gz.zip` (um `.tar.gz` dentro de um `.zip`). Um passo pós-instalação que detecta cabeçalho gzip (`0x1f 0x8b`), extrai `rustscan` com `tar -xzf` e vincula em `~/.local/bin/rustscan` resolve sem depender de `cargo`.
- **R-004**: inspeção de `agentlytics` e `DEBIAN.md` → `agentlytics --version` abre o fluxo interativo; um `node -e` que localiza o `package.json` instalado pelo `mise` (sob `node_modules/` do `aube` ou `lib/node_modules/` do `npm`) lê a versão sem abrir a aplicação. Um passo pós-instalação garante o `better_sqlite3.node` via `prebuild-install` quando ausente.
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

#### AC-002 — Passo pós-instalação do ansible é idempotente e aplica-se também ao inventário server

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Correção do item ansible

  Scenario: reexecução idempotente e inclusão no inventário server
    Given links simbólicos já existentes em ~/.local/bin e o item ansible no inventário server
    When ansible:env executa novamente e itemSteps monta o plano do server
    Then os links são atualizados sem erro e o plano do server inclui ansible:env
```

#### AC-003 — Passo pós-instalação do ansible falha com erro claro se faltar venv ou falhar uv pip install

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Correção do item ansible

  Scenario: falha em venv ausente ou erro de uv pip install
    Given um diretório de venv inexistente ou uma falha de execução do uv pip install
    When o passo ansible:env executa
    Then lança erro descritivo sem reportar sucesso silencioso
```

#### AC-004 — Passo pós-instalação do rustscan extrai .tar.gz interno e vincula rustscan

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-004
Feature: Correção do item rustscan

  Scenario: artefato gzip dentro da pasta do mise
    Given uma pasta de instalação do rustscan contendo um arquivo .tar.gz nomeado x86_64 com o binário rustscan dentro
    When o passo rustscan:extract executa
    Then extrai o binário rustscan com permissão executável e cria o link em ~/.local/bin/rustscan
```

#### AC-005 — Passo pós-instalação do rustscan é idempotente quando o binário já foi extraído

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-005
Feature: Correção do item rustscan

  Scenario: binário já extraído não dispara tar novamente
    Given um arquivo rustscan executável (não gzip) já presente na pasta de instalação
    When o passo rustscan:extract executa
    Then mantém o binário sem invocar tar e garante o link em ~/.local/bin/rustscan
```

#### AC-006 — Passo pós-instalação do rustscan falha com erro claro quando pasta ou artefato não existe

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-006
Feature: Correção do item rustscan

  Scenario: pasta ausente ou vazia
    Given uma pasta de instalação ausente ou sem binário nem arquivo gzip
    When o passo rustscan:extract executa
    Then lança erro claro antes de criar qualquer link simbólico
```

#### AC-007 — Passo pós-instalação do agentlytics executa prebuild-install quando better_sqlite3.node falta

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-007
Feature: Correção do item agentlytics

  Scenario: binding nativo ausente na pasta .mise
    Given uma instalação simulada do npm:agentlytics sem better_sqlite3.node e com prebuild-install disponível
    When o passo agentlytics:native executa
    Then dispara prebuild-install no diretório do better-sqlite3 e itemSteps inclui agentlytics:native
```

#### AC-008 — Passo pós-instalação do agentlytics é idempotente e suporta fallback npm rebuild

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-008
Feature: Correção do item agentlytics

  Scenario: fallback para npm rebuild e pulo quando binding já existe
    Given uma instalação sem prebuild-install e depois com better_sqlite3.node já presente
    When agentlytics:native executa nos dois cenários
    Then usa npm rebuild quando falta prebuild-install e não executa reconstrução quando better_sqlite3.node já existe
```

#### AC-009 — Verificação do agentlytics lê package.json sem abrir o programa interativo

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-009
Feature: Correção do item agentlytics

  Scenario: verify.command não interativo no inventário
    Given o item agentlytics em linux/inventory.json
    When verify.command é inspecionado
    Then não invoca agentlytics --version nem abre o programa, lendo a versão via node -e e package.json
```

#### AC-010 — URL do installer substitui {os} e {arch} e nenhum item deixa chaves abertas

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-010
Feature: Correção do item antigravity

  Scenario: resolução de placeholders de URL
    Given todos os itens de método installer nos inventários do projeto e os sistemas suportados
    When resolveInstallerUrl monta a URL para linux/x64, linux/arm64, macos/x64 e macos/arm64
    Then {os} vira linux ou darwin, {arch} vira amd64 ou arm64 e nenhuma URL final contém "{"
```

#### AC-011 — Fluxo manifest-sha512 baixa o manifesto, confere SHA-512, extrai e instala agy

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-011
Feature: Correção do item antigravity

  Scenario: instalação por manifesto SHA-512 válido
    Given um servidor HTTP local servindo um manifesto JSON com url de tar.gz e sha512 válido
    When o passo do antigravity executa
    Then baixa o manifesto e o payload, valida SHA-512, extrai antigravity para ~/.local/bin/agy e chama agy install com os args
```

#### AC-012 — Manifesto com SHA-512 divergente ou URL não HTTPS é recusado

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-012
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
- Manifesto do Antigravity com SHA-512 inválido ou URL HTTP não local → falha antes de tocar `~/.local/bin/agy`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Arquitetura e módulos

- `shared/install/items.ts`: passos pós-instalação `ansibleEnvStep`, `rustscanExtractStep`, `agentlyticsNativeStep` e helper `installFromManifest` para `manifest-sha512`.
- `shared/install/methods.ts`: `resolveInstallerUrl`, integração dos passos pós-instalação em `case "mise"` e suporte a `manifest-sha512` em `case "installer"`.
- `linux/inventory.json`: atualizar `verify.command` do `agentlytics` para checagem não interativa via `package.json`.
- `shared/tests/inventory-item-fixes.test.ts`: testes TDD cobrindo AC-001 a AC-012.

### 9. Modelo de dados

- Nenhuma tabela SQLite ou esquema de estado em `~/.setupvibe/` foi alterado.
- Estrutura externa consumida em memória: `ManifestPayload { version?: string; url?: string; sha512?: string }` validada antes do download e extração do payload do Antigravity.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não.

### 11. Estratégia TDD

- **Runner TDD**: `bun test`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-003, NFR-001, AC-008 | AC-008 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-001, FR-003, NFR-001, AC-009 | AC-009 | `shared/tests/inventory-item-fixes.test.ts` | `Expected not to contain 'agentlytics --version'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-002, FR-004, NFR-001, AC-010 | AC-010 | `shared/tests/inventory-item-fixes.test.ts` | `resolveInstallerUrl is not exported` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-002, FR-004, NFR-001, AC-011 | AC-011 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |
| US-002, FR-004, NFR-001, AC-012 | AC-012 | `shared/tests/inventory-item-fixes.test.ts` | `Cannot find module '../install/items.ts'` | `bun test shared/tests/inventory-item-fixes.test.ts`: 12 pass, 0 fail | `bun run validate`: 0 fail |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001 | AC-001 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-001, FR-001, NFR-001 | AC-002 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-001, FR-001, NFR-001 | AC-003 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-001, FR-002, NFR-001 | AC-004 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-001, FR-002, NFR-001 | AC-005 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-001, FR-002, NFR-001 | AC-006 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-001, FR-003, NFR-001 | AC-007 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-001, FR-003, NFR-001 | AC-008 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-001, FR-003, NFR-001 | AC-009 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-002, FR-004, NFR-001 | AC-010 | Unidade | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-002, FR-004, NFR-001 | AC-011 | Integração | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |
| US-002, FR-004, NFR-001 | AC-012 | Integração | `bun test shared/tests/inventory-item-fixes.test.ts` | Passed (12 pass, 0 fail) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-09, `specsfy gate spec 0062`, 0 erros, 0 avisos, 2 US, 4 FR, 1 NFR, 12 AC, 2 DEC).

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-09, `specsfy gate tasks 0062`, 14 tarefas T001–T014, 12 TDD + 2 CODE, 84/84 itens de checklist).

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-09, `specsfy gate trace --full-chain`, `gate acceptance`, `gate evidence` e `bun run validate` verdes).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Escrever caso TDD para links e extras do ansible em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-001 e issue #69.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-001` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado (`Cannot find module '../install/items.ts'`); GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Fixtures isoladas em diretório temporário com limpeza em `afterEach`.

- [x] T002 [P] [TEST] [TDD] [US-001] Escrever caso TDD para idempotência do ansible e inventário server em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-002 e `server/inventory.json`.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-002` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Cobre também o plano do item `ansible` na edição `server`.

- [x] T003 [P] [TEST] [TDD] [US-001] Escrever caso TDD para erros de venv ausente ou falha do uv pip install em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-003.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-003` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Verifica mensagens de erro claras para ambos os cenários.

- [x] T004 [P] [TEST] [TDD] [US-001] Escrever caso TDD para extração de `.tar.gz` interno do rustscan em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-004, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-004 e issue #70.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-004` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Usa `.tar.gz` real gerado por `tar` em pasta temporária.

- [x] T005 [P] [TEST] [TDD] [US-001] Escrever caso TDD para idempotência do rustscan já extraído em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-005, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-005.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-005` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Confirma que `tar` não é invocado quando o binário não é gzip.

- [x] T006 [P] [TEST] [TDD] [US-001] Escrever caso TDD para erro quando pasta ou artefato do rustscan falta em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-006, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-006.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-006` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Cobre tanto diretório inexistente quanto diretório vazio.

- [x] T007 [P] [TEST] [TDD] [US-001] Escrever caso TDD para prebuild-install do agentlytics em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-007, US-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-007 e issue #71.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-007` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Simula exatamente o layout `node_modules/.mise/` do backend `aube`.

- [x] T008 [P] [TEST] [TDD] [US-001] Escrever caso TDD para fallback npm rebuild e idempotência do agentlytics em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-008, US-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-008.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-008` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Valida que nenhum rebuild roda quando `better_sqlite3.node` já existe.

- [x] T009 [P] [TEST] [TDD] [US-001] Escrever caso TDD para check não interativo do agentlytics em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-009, US-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-009 e `linux/inventory.json`.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-009` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Garante leitura via `node -e` e `package.json`, nunca `agentlytics --version`.

- [x] T010 [P] [TEST] [TDD] [US-002] Escrever caso TDD para resolveInstallerUrl e ausência de chaves abertas nos inventários em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-010, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-010 e issue #72.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-010` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Percorre todos os inventários (`linux`, `server`, `omarchy`) e arquiteturas (`x64`, `arm64`).

- [x] T011 [P] [TEST] [TDD] [US-002] Escrever caso TDD para fluxo manifest-sha512 válido do antigravity em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-011, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-011.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-011` com servidor HTTP local em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Encerra o servidor HTTP no bloco `finally`.

- [x] T012 [P] [TEST] [TDD] [US-002] Escrever caso TDD para recusa de SHA-512 divergente ou URL não HTTPS no antigravity em `shared/tests/inventory-item-fixes.test.ts` — Refs: AC-012, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-012.
  - [x] **EXECUTE**: Escrever teste `SPECSFY: SPEC-0062 AC-012` em `shared/tests/inventory-item-fixes.test.ts`.
  - [x] **VERIFY**: RED observado; GREEN confirmado (12 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: tarefa exclusiva de teste sem interface visual.
  - [x] **EVIDENCE**: Registrado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Confirma que `~/.local/bin/agy` não é criado quando a verificação falha.

#### Fase 2 — Implementação (GREEN)

- [x] T013 [CODE] [US-001] Implementar passos pós-instalação de ansible, rustscan e agentlytics em `shared/install/items.ts`, `shared/install/methods.ts` e `linux/inventory.json` — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009
  - [x] **PREP**: Conferir RED de T001 a T009.
  - [x] **EXECUTE**: Implementados `ansibleEnvStep`, `rustscanExtractStep`, `agentlyticsNativeStep` e atualizado `verify.command` do `agentlytics`.
  - [x] **VERIFY**: `bun test shared/tests/inventory-item-fixes.test.ts shared/tests/inventory.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: `shared/install/items.ts`, `shared/install/methods.ts`, `linux/inventory.json`.
  - [x] **IMPROVE**: Passos idempotentes e testáveis offline; `PROJECT.md` revisado sem impacto material na finalidade do projeto.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","FR-002","FR-003","NFR-001","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009"],"files":["shared/install/items.ts","shared/install/methods.ts","linux/inventory.json"],"commands":[{"run":"bun test shared/tests/inventory-item-fixes.test.ts shared/tests/inventory.test.ts","exit":0}]} -->

- [x] T014 [CODE] [US-002] Implementar `resolveInstallerUrl` e fluxo `manifest-sha512` em `shared/install/items.ts` e `shared/install/methods.ts` — Refs: US-002, FR-004, NFR-001, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Conferir RED de T010 a T012.
  - [x] **EXECUTE**: Implementados `resolveInstallerUrl` e `installFromManifest`.
  - [x] **VERIFY**: `bun test shared/tests/inventory-item-fixes.test.ts shared/tests/inventory.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: sem interface visual.
  - [x] **EVIDENCE**: `shared/install/items.ts`, `shared/install/methods.ts`.
  - [x] **IMPROVE**: Validação explícita de SHA-512 (128 hex) e esquema de URL antes de gravar `~/.local/bin/agy`.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-004","NFR-001","AC-010","AC-011","AC-012"],"files":["shared/install/items.ts","shared/install/methods.ts"],"commands":[{"run":"bun test shared/tests/inventory-item-fixes.test.ts shared/tests/inventory.test.ts","exit":0}]} -->

### 15. Ordem de execução

1. T001–T012 (Fase 1 RED TDD em paralelo)
2. T013 e T014 (Fase 2 implementação GREEN)
3. Regressão completa com `bun run validate`

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Usa `tar`, `node`, `uv` e `mise` já presentes no fluxo de instalação do SetupVibe v2.

#### Riscos

- **Risco 1**: mudança de layout de diretórios do `mise` → mitigado consultando `mise where` primeiro e suportando os caminhos de fallback.
- **Risco 2**: manifesto remoto do Antigravity adulterado → mitigado pela verificação obrigatória de URL HTTPS e SHA-512 antes de extrair e gravar `~/.local/bin/agy`.

#### Suposições

- O diretório temporário `~/.setupvibe/tmp` pertence ao usuário atual, respeitando `DEBIAN.md`.

### 17. Decisões

- **DEC-001**: Issue #68 permanece vinculada à SPEC-0022 já entregue em `v2.0.0-dev.42`.
- **DEC-002**: O check do `agentlytics` lê `package.json` instalado via `node -e` sem invocar `agentlytics --version`, evitando abrir o programa interativo.

### 18. Definition of Done

- [x] Todos os cenários `AC-001` a `AC-012` passam.
- [x] Todos os requisitos (`US-001`, `US-002`, `FR-001` a `FR-004`, `NFR-001`) possuem rastreabilidade e evidência de verificação.
- [x] Testes unitários e `bun run validate` passam com 0 falhas.
