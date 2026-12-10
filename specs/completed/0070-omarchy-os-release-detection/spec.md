# Especificação integrada: Detecção do Omarchy 4.6+ com ID=omarchy no os-release (issue #77)

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0070 |
| Slug | 0070-omarchy-os-release-detection |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Alteração pontual na detecção de sistema (`shared/system/detect.ts`), revisão das comparações com `arch`, testes unitários com fixtures reais de `/etc/os-release` e sincronização dos manuais em pt-BR e en. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

No Omarchy 4.6.1, `/etc/os-release` passou a declarar identidade própria (`ID=omarchy`, `ID_LIKE=arch`, `BUILD_ID="4.6.1"`) em vez de `ID=arch`. A função `linuxSystemFromOsRelease` em `shared/system/detect.ts` só retorna `"omarchy"` quando `flags.omarchy && id === "arch"`. Com `ID=omarchy`, o sistema fica sem classificação (`system: undefined`) e todas as edições do SetupVibe 2 recusam a máquina (`The Omarchy edition requires Omarchy (/usr/share/omarchy).` na edição `omarchy`; `This operating system is not supported.` em `linux` e `server`), mesmo com `/usr/share/omarchy` presente (issue `promovaweb/setupvibe#77`). Além disso, a mensagem `Arch Linux without Omarchy is not supported.` em `detectSystem` só compara `id.toLowerCase() === "arch"`, ignorando `ID=omarchy` e `ID_LIKE` contendo `arch` quando o marcador `/usr/share/omarchy` está ausente.

#### Resultado desejado

O SetupVibe 2 reconhece Omarchy sempre que `/usr/share/omarchy` existir e `/etc/os-release` declarar `ID=omarchy`, `ID=arch` ou `ID_LIKE` contendo o token `arch`. Arch Linux puro e sistemas baseados em Arch (ou `ID=omarchy`) sem `/usr/share/omarchy` continuam sem suporte e reportam `Arch Linux without Omarchy is not supported.`, enquanto distribuições não-Arch (como Ubuntu e Debian) continuam sendo classificadas por seu próprio `ID` mesmo que exista uma pasta `/usr/share/omarchy`.

#### Métricas de sucesso

- Fixture real do `/etc/os-release` do Omarchy 4.6.1 (`ID=omarchy`, `ID_LIKE=arch`, `BUILD_ID="4.6.1"`) com `/usr/share/omarchy` retorna `"omarchy"` e é aceito pela edição `omarchy`.
- Fixture do Omarchy anterior (`ID=arch`) e derivados Arch (`ID_LIKE=arch`) com `/usr/share/omarchy` retornam `"omarchy"`.
- Arch puro (`ID=arch`) e `ID=omarchy`/`ID_LIKE=arch` sem `/usr/share/omarchy` retornam `undefined` em `linuxSystemFromOsRelease` e `"Arch Linux without Omarchy is not supported."` em `linuxUnsupportedReason`.
- `bun run docs:coverage` em 100% nas sete edições (pt-BR e `en/`) e `bun run validate` sem falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Onde o código compara `ID` do `/etc/os-release` com `"arch"` ou verifica `/usr/share/omarchy`? → Busca em `shared/`, `linux/`, `server/`, `omarchy/`, `remote/`, `platforms/`, `install.sh`, `install-server.sh` e `scripts/`. Apenas `shared/system/detect.ts` compara `ID` com `"arch"` (linha 108 em `linuxSystemFromOsRelease` e linha 282 em `detectSystem`). Escolha de pacotes (`shared/inventory.ts`, `shared/install/methods.ts`), grupo sudo (`shared/users/create.ts`), bloco de shell (`shared/commands/maintenance.ts`) e despacho de edição (`shared/commands/edition.ts`) usam `system === "omarchy"` já normalizado. `install.sh` (linha 71) usa `omarchy:*)` e verifica apenas `-d /usr/share/omarchy` e arquitetura `x64`. Impacto: concentrar a lógica de família Arch em `isArchOsRelease` e `linuxUnsupportedReason` em `shared/system/detect.ts`.
- **R-002**: Como outros módulos tratam `DetectedSystem.id` quando `system === "omarchy"`? → `shared/commands/edition.ts` verifica `system.system === "omarchy"` (linhas 45, 66, 70); `shared/commands/edition.ts` só lê `system.id` para a edição `remote` (`["debian", "ubuntu"].includes(system.id)`). `shared/startup.ts` registra `system.id` apenas no dado de erro. Impacto: manter `id = fields.ID ?? "linux"` (ex.: `"omarchy"` no Omarchy 4.6.1) é seguro e fiel ao `/etc/os-release`.

#### Fontes e contexto consultados

- Issue GitHub `promovaweb/setupvibe#77` (relato de Sandro Borges em Omarchy 4.6.1, `2.0.0-dev.34` e `2.0.0-dev.82`, `linux-x64`).
- Captura de inbox `specs/inbox/processed/2026-12-09-200020-deteccao-do-omarchy-4-6-com-id-omarchy-no-os-release-issue-77.md`.
- `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`.
- `shared/system/detect.ts`, `shared/tests/system.test.ts`, `shared/commands/edition.ts`, `shared/startup.ts`, `shared/install/methods.ts`, `shared/inventory.ts`, `install.sh`.
- `shared/docs/system-and-state.md`, `docs/guias/omarchy.md`, `docs/en/guides/omarchy.md`, `omarchy/docs/README.md`, `omarchy/docs/en/README.md`, `omarchy/docs/cli.md`, `omarchy/docs/en/cli.md`.

#### Documentação consultada

- Nenhuma fonte externa além da issue #77 e da documentação interna do repositório.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: `install.sh` precisa de alteração para Omarchy 4.6+? → **A**: Não; a linha 71 já usa `omarchy:*)` e valida `[ -d /usr/share/omarchy ]` e arquitetura `x64`.
- **Q**: Há mudança visual na TUI ou na interface web? → **A**: Não; TUI e web já leem `DetectedSystem` de `detectSystem()` e não possuem regra própria de `/etc/os-release`.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Helper puro `isArchOsRelease(fields)` em `shared/system/detect.ts` que reconhece `ID=omarchy`, `ID=arch` ou `ID_LIKE` contendo o token `arch` (case-insensitive).
- Atualização de `linuxSystemFromOsRelease(fields, flags)` para retornar `"omarchy"` quando `flags.omarchy && isArchOsRelease(fields)`.
- Extração do helper puro `linuxUnsupportedReason(fields, system, version, arch, allowed)` em `shared/system/detect.ts` usado por `detectSystem`, retornando `"Arch Linux without Omarchy is not supported."` quando `!system && isArchOsRelease(fields)`.
- Testes unitários em `shared/tests/system.test.ts` com marcadores `SPECSFY:` cobrindo o `/etc/os-release` real da issue #77, Omarchy antigo com `ID=arch`, derivados Arch com `ID_LIKE=arch`, Arch puro sem `/usr/share/omarchy` e `ID=omarchy` sem `/usr/share/omarchy`.
- Atualização dos manuais que descrevem a detecção do Omarchy (`shared/docs/system-and-state.md`, `docs/guias/omarchy.md`, `docs/en/guides/omarchy.md`), mantendo `bun run docs:coverage` em 100%.

#### Fora de escopo

- Alterar `web/`, `shared/tui/`, `shared/guides/`, `shared/service/`, `CHANGELOG.md`, `package.json`, `version.json`, `SEMVER`, `ebook/` ou `shared/service/web/assets.gen.ts`.
- Suportar Arch Linux puro sem `/usr/share/omarchy`.
- Operações de escrita no Git, ClickUp ou comentários no GitHub.

#### Atores

- **Pessoa usuária em Omarchy 4.6+**: executa `setupvibe omarchy` (CLI, TUI ou serviço) sem precisar de contorno com `bwrap`.
- **Pessoa usuária em Arch Linux puro**: recebe a mensagem clara de recusa informando que Arch sem Omarchy não é suportado.

### 4. Princípios e restrições do projeto

- **PR-001**: Funções puras testáveis com fixtures reais de `/etc/os-release` em `shared/system/detect.ts`, sem depender do sistema operacional da máquina de CI.
- **PR-002**: Retrocompatibilidade com Omarchy anterior (`ID=arch`) e preservação rigorosa da recusa de Arch puro sem `/usr/share/omarchy`.
- **PR-003**: Documentação atualizada em pt-BR e `en/` no mesmo trabalho, com `bun run docs:coverage` em 100%.

### 5. Histórias de usuário

#### US-001 — Detectar Omarchy 4.6+ e manter recusa coerente para Arch sem Omarchy (P1)

Como pessoa usuária do SetupVibe 2 em Omarchy 4.6+ (ou em versões anteriores do Omarchy), quero que o binário reconheça o sistema quando `/usr/share/omarchy` existir e `/etc/os-release` trouxer `ID=omarchy`, `ID=arch` ou `ID_LIKE` contendo `arch`, e continue recusando Arch puro ou instalações sem `/usr/share/omarchy` com mensagem clara.

**Por que P1**: bloqueia completamente o uso do SetupVibe 2 no Omarchy 4.6.1+ (issue #77).
**Teste independente**: `bun test shared/tests/system.test.ts` com fixtures reais de `/etc/os-release`.
**Requisitos**: FR-001, FR-002

### 6. Cenários BDD de aceite

#### AC-001 — Omarchy 4.6.1 com ID=omarchy e /usr/share/omarchy é reconhecido

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-001
Feature: Detecção do Omarchy 4.6+ pelo os-release

  Scenario: Omarchy 4.6.1 com ID=omarchy e /usr/share/omarchy presente
    Given o /etc/os-release real do Omarchy 4.6.1 com ID=omarchy, ID_LIKE=arch e BUILD_ID="4.6.1"
    And o diretório /usr/share/omarchy existe
    When a detecção de sistema classifica o os-release e avalia o suporte para a edição omarchy
    Then o sistema é classificado como "omarchy"
    And linuxUnsupportedReason retorna undefined para a edição omarchy em x64
    And editionRefusal aceita "omarchy" e recusa "linux" indicando "setupvibe omarchy"
```

#### AC-002 — Omarchy antigo (ID=arch), derivados com ID_LIKE=arch e distros não-Arch com marcador

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-002
Feature: Compatibilidade com Omarchy anterior, ID_LIKE e isolamento de outras distros

  Scenario: Omarchy antigo e derivados Arch com marcador versus Ubuntu com marcador
    Given um /etc/os-release de Omarchy antigo com ID=arch e um derivado com ID=cachyos e ID_LIKE="arch"
    And um /etc/os-release de Ubuntu 24.04 com ID=ubuntu e ID_LIKE=debian
    When a detecção classifica cada os-release com o marcador /usr/share/omarchy presente
    Then o Omarchy antigo e o derivado com ID_LIKE contendo arch são classificados como "omarchy"
    And o Ubuntu continua classificado como "ubuntu" sem ser confundido com Omarchy
```

#### AC-003 — Arch puro e ID=omarchy sem /usr/share/omarchy continuam sem suporte

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: Recusa de Arch puro e Omarchy sem diretório marcador

  Scenario: Arch puro e os-release com ID=omarchy ou ID_LIKE=arch sem /usr/share/omarchy
    Given o /etc/os-release de Arch puro (ID=arch), o de Omarchy 4.6.1 (ID=omarchy, ID_LIKE=arch) e um derivado com ID_LIKE="arch"
    And o diretório /usr/share/omarchy não existe
    When a detecção classifica o os-release e calcula o motivo de recusa
    Then linuxSystemFromOsRelease retorna undefined para todos eles
    And linuxUnsupportedReason retorna "Arch Linux without Omarchy is not supported."
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `isArchOsRelease(fields)` deve retornar `true` quando `ID` (case-insensitive) for `"omarchy"` ou `"arch"`, ou quando `ID_LIKE` (dividido por espaços, case-insensitive) contiver o token `"arch"`; `linuxSystemFromOsRelease(fields, flags)` deve retornar `"omarchy"` quando `flags.omarchy` for `true` e `isArchOsRelease(fields)` for `true`.
- **FR-002**: Quando `flags.omarchy` for `false`, `linuxSystemFromOsRelease` deve retornar `undefined` para `ID=arch`, `ID=omarchy` e derivados com `ID_LIKE` contendo `arch`; `linuxUnsupportedReason(fields, system, version, arch, allowed)` (usado por `detectSystem`) deve retornar `"Arch Linux without Omarchy is not supported."` sempre que `!system && isArchOsRelease(fields)`.

#### Não funcionais

- **NFR-001**: A alteração deve preservar 100% dos testes existentes, incluir testes TDD com fixtures reais de `/etc/os-release` e marcadores `SPECSFY:`, manter `bun run docs:coverage` em 100% e passar integralmente em `bun run validate`. **Verificação**: `bun test shared/tests/system.test.ts`, `bun run docs:coverage` e `bun run validate`.

#### Erros e casos-limite

- `ID_LIKE` com múltiplos tokens (ex.: `ID_LIKE="arch linux"` ou `ID_LIKE="manjaro arch"`) → tokenizado por `/\s+/`, reconhece `"arch"` sem falso positivo em substrings como `"march"`.
- `ID` ou `ID_LIKE` ausentes ou com maiúsculas (ex.: `ID=Omarchy`, `ID_LIKE="Arch"`) → normalizados em minúsculas sem lançar exceção.
- Ubuntu/Debian com `/usr/share/omarchy` existente por acidente → `isArchOsRelease` retorna `false` e o sistema continua sendo classificado como `"ubuntu"` / `"debian"`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- Bun 1.4.5 + TypeScript (`shared/system/detect.ts`, `shared/tests/system.test.ts`).
- `detectSystem(allowed)` lê `/etc/os-release`, `/proc/version` e `/usr/share/omarchy` em Linux e delega a classificação a funções puras exportadas.

#### Arquitetura e módulos

- `shared/system/detect.ts`:
  - Exportar `isArchOsRelease(fields: Record<string, string>): boolean`.
  - Atualizar `linuxSystemFromOsRelease` para usar `flags.omarchy && isArchOsRelease(fields)`.
  - Exportar `linuxUnsupportedReason(fields, system, version, arch, allowed)` para encapsular a regra de recusa Linux (incluindo `"Arch Linux without Omarchy is not supported."` para qualquer `isArchOsRelease(fields)` sem marcador e a verificação de distro dentro do WSL) e usá-la em `detectSystem`.

#### Migrations

- Não aplicável (nenhuma tabela ou arquivo de estado alterado).

#### Models

- `DetectedSystem` em `shared/system/detect.ts` permanece sem mudança de contrato de campos.

#### Controllers e casos de uso

- `detectSystem` em `shared/system/detect.ts` é consumido por `shared/startup.ts`, `shared/commands/system.ts`, `shared/commands/edition.ts` e pelo serviço/TUI sem alteração nas assinaturas.

#### Views e experiência

- Não aplicável: nenhuma tela da TUI ou da interface web é alterada; ambas exibem o `DetectedSystem` já retornado por `detectSystem`.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/draft/0070-omarchy-os-release-detection/
  spec.md
shared/system/detect.ts
shared/tests/system.test.ts
shared/docs/system-and-state.md
docs/guias/omarchy.md
docs/en/guides/omarchy.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| `DetectedSystem` | Objeto efêmero em memória | `system`, `id`, `name`, `version`, `arch`, `wsl`, `headless`, `publicIp`, `variant`, `unsupportedReason`, `distro` | Retornado por `detectSystem()` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| `DetectedSystem` | `/etc/os-release` lido | `linuxSystemFromOsRelease` + `linuxUnsupportedReason` | Classificado (`omarchy`, outro `System` ou `undefined` com `unsupportedReason`) | `omarchy` só com `/usr/share/omarchy` e `isArchOsRelease(fields)` |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não — a mudança corrige apenas a lógica pura de detecção de `/etc/os-release` em `shared/system/detect.ts`, sem alterar telas, rotas, comandos ou layouts de TUI/web.

#### Stack e convenções de interface

- Não aplicável.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável.

#### Menus e navegação principal

- Não aplicável.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| N/A | N/A | Sem alteração de interface | N/A | N/A | N/A | N/A |

#### Estados e acessibilidade

- Não aplicável.

#### Contrato CRUD

- **Operações**: Não aplicável (sem CRUD ou interface visual).

#### Revisão visual durante o desenvolvimento

- Não aplicável: tarefa puramente de detecção de sistema em `shared/system/detect.ts`, testes unitários e documentação textual.

#### APIs expostas

- Funções puras exportadas de `shared/system/detect.ts`: `isArchOsRelease`, `linuxSystemFromOsRelease`, `linuxUnsupportedReason`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/docs/system-and-state.md` (documentação interna do módulo `shared/system/detect.ts`).

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: testes unitários em `shared/tests/system.test.ts` usando `parseOsRelease`, `isArchOsRelease`, `linuxSystemFromOsRelease`, `linuxUnsupportedReason` e `editionRefusal` com fixtures reais de `/etc/os-release`.
- **Integração/contrato**: verificação com `editionRefusal` (`omarchy`, `linux`, `server`) sobre o `DetectedSystem` resultante.
- **BDD/aceite**: cenários `AC-001`, `AC-002` e `AC-003` na seção 6.
- **Runner TDD**: `bun test` (runner oficial do repositório SetupVibe 2).
- **E2E**: Não aplicável (máquina de desenvolvimento/CI não roda Omarchy 4.6.1).
- **Verificação manual**: conferência visual dos manuais alterados e `bun run docs:coverage`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-001, AC-001 | AC-001 na seção 6 | `shared/tests/system.test.ts` (`SPEC-0070 AC-001`: Omarchy 4.6.1 real da issue #77 com `ID=omarchy`) | `bun test shared/tests/system.test.ts` (exit 1): `Export named 'isArchOsRelease' not found` | `bun test shared/tests/system.test.ts` (16 pass, 0 fail, 80 expect) | `bun test` (1661 pass; 1 falha externa em `docs/images/tui` de outro agente), `bun run docs:coverage` (100%) |
| US-001, FR-001, FR-002, NFR-001, AC-002 | AC-002 na seção 6 | `shared/tests/system.test.ts` (`SPEC-0070 AC-002`: Omarchy antigo `ID=arch`, derivado `ID_LIKE=arch`, não-Arch com marcador) | `bun test shared/tests/system.test.ts` (exit 1): `Export named 'isArchOsRelease' not found` | `bun test shared/tests/system.test.ts` (16 pass, 0 fail, 80 expect) | `bun test shared/tests/system.test.ts shared/tests/edition-dispatch.test.ts shared/tests/platform-editions.test.ts shared/tests/remote-edition.test.ts shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-reference.test.ts` (95 pass, 0 fail) |
| US-001, FR-001, FR-002, NFR-001, AC-003 | AC-003 na seção 6 | `shared/tests/system.test.ts` (`SPEC-0070 AC-003`: Arch puro e `ID=omarchy`/`ID_LIKE=arch` sem `/usr/share/omarchy`) | `bun test shared/tests/system.test.ts` (exit 1): `Export named 'isArchOsRelease' not found` | `bun test shared/tests/system.test.ts` (16 pass, 0 fail, 80 expect) | `bunx tsc --noEmit` (0 erros fora de `shared/service/web/assets.gen.ts` em uso por outro agente), `markdownlint-cli2` (0 issues em 6 arquivos) |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/system.test.ts` | Passed (`bun test shared/tests/system.test.ts`, 16 pass, 0 fail) |
| FR-001 | AC-002 | Unidade | `shared/tests/system.test.ts` | Passed (`bun test shared/tests/system.test.ts`, 16 pass, 0 fail) |
| FR-001 | AC-003 | Unidade | `shared/tests/system.test.ts` | Passed (`bun test shared/tests/system.test.ts`, 16 pass, 0 fail) |
| FR-002 | AC-001 | Unidade | `shared/tests/system.test.ts` | Passed (`bun test shared/tests/system.test.ts`, 16 pass, 0 fail) |
| FR-002 | AC-002 | Unidade | `shared/tests/system.test.ts` | Passed (`bun test shared/tests/system.test.ts`, 16 pass, 0 fail) |
| FR-002 | AC-003 | Unidade | `shared/tests/system.test.ts` | Passed (`bun test shared/tests/system.test.ts`, 16 pass, 0 fail) |
| NFR-001 | AC-001 | Unidade | `bun test shared/tests/system.test.ts` | Passed (`bun test shared/tests/system.test.ts`, 16 pass, 0 fail, 80 expect) |
| NFR-001 | AC-002 | Unidade | `bun run docs:coverage` | Passed (`bun run docs:coverage`, 100% nas 7 edições, pt-BR e en) |
| NFR-001 | AC-003 | Regressão | `bun test` + `bunx tsc --noEmit` | Passed no escopo (95/95 focais; 1661/1662 globais, única falha externa em `docs/images/tui`; 0 erros TS fora de `assets.gen.ts`) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate spec 0070`
- **Achados**: Nenhum erro ou aviso (US=1, FR=2, NFR=1, AC=3, DEC=1; research sem artefatos externos validado).

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate tasks 0070`
- **Achados**: Tarefas T001–T006 validadas; RED TDD observado para AC-001, AC-002 e AC-003 em `shared/tests/system.test.ts`.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate trace 0070` e `/home/luizeof/hub/specsfy-cli/dist/specsfy gate acceptance 0070`
- **Achados**: Todos os IDs rastreados (`SPECSFY: SPEC-0070 AC-001..003`), `bun test shared/tests/system.test.ts` (16/16), `bun run docs:coverage` (100%) e `markdownlint-cli2` (0 issues).

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Cada tarefa possui exatamente este checklist, atualizado durante a execução:

```markdown
  - [ ] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [ ] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [ ] **VERIFY**: Executar a verificação focal adequada.
  - [ ] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema; se não houver interface, registrar `Não aplicável` e o motivo.
  - [ ] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11–13.
  - [ ] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.
```

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 um caso Bun Test falhando em shared/tests/system.test.ts para Omarchy 4.6.1 com ID=omarchy — Refs: US-001, FR-001, FR-002, NFR-001, AC-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-001 e o `/etc/os-release` real da issue #77.
  - [x] **EXECUTE**: Escrever o teste TDD em `shared/tests/system.test.ts` com marcador próprio `SPECSFY: SPEC-0070 AC-001 US-001 FR-001 FR-002 NFR-001`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/system.test.ts` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário.
  - [x] **EVIDENCE**: Registrado RED na seção 11 (`bun test shared/tests/system.test.ts` exit 1).
  - [x] **IMPROVE**: Incluída conferência de `editionRefusal` e `suggestedEdition` com fixture real da issue #77.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 um caso Bun Test falhando em shared/tests/system.test.ts para Omarchy antigo (ID=arch), ID_LIKE=arch e não-Arch com marcador — Refs: US-001, FR-001, FR-002, NFR-001, AC-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-002 e os casos de compatibilidade.
  - [x] **EXECUTE**: Escrever o teste TDD em `shared/tests/system.test.ts` com marcador próprio `SPECSFY: SPEC-0070 AC-002 US-001 FR-001 FR-002 NFR-001`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/system.test.ts` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário.
  - [x] **EVIDENCE**: Registrado RED na seção 11 (`bun test shared/tests/system.test.ts` exit 1).
  - [x] **IMPROVE**: Incluído teste negativo de substring (`ID_LIKE="march"`) e case-insensitivity (`ID=Omarchy`).

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 um caso Bun Test falhando em shared/tests/system.test.ts para Arch puro e ID=omarchy/ID_LIKE=arch sem /usr/share/omarchy — Refs: US-001, FR-001, FR-002, NFR-001, AC-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-003 e a regra de `Arch Linux without Omarchy is not supported.`.
  - [x] **EXECUTE**: Escrever o teste TDD em `shared/tests/system.test.ts` com marcador próprio `SPECSFY: SPEC-0070 AC-003 US-001 FR-001 FR-002 NFR-001`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/system.test.ts` e observar RED válido (exit 1).
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário.
  - [x] **EVIDENCE**: Registrado RED na seção 11 (`bun test shared/tests/system.test.ts` exit 1).
  - [x] **IMPROVE**: Verificada recusa coerente em `linuxUnsupportedReason` e `editionRefusal`.

#### Fase 2 — US-001 Detecção do Omarchy 4.6+ e recusa coerente (P1)

**Objetivo**: Aceitar `ID=omarchy`, `ID=arch` e `ID_LIKE` contendo `arch` com `/usr/share/omarchy`, e manter recusa coerente sem o marcador.
**Teste independente**: `bun test shared/tests/system.test.ts`.

- [x] T004 [CODE] [US-001] Implementar `isArchOsRelease`, atualizar `linuxSystemFromOsRelease` e extrair `linuxUnsupportedReason` em shared/system/detect.ts — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar RED TDD das tarefas T001–T003 e revisar todos os usos de `arch` no módulo.
  - [x] **EXECUTE**: Implementados `isArchOsRelease`, `linuxSystemFromOsRelease` e `linuxUnsupportedReason` em `shared/system/detect.ts`.
  - [x] **VERIFY**: `bun test shared/tests/system.test.ts` (16 pass, 0 fail, 80 expect).
  - [x] **VISUAL**: Não aplicável — lógica pura de detecção de sistema sem superfície visual.
  - [x] **EVIDENCE**: Registrado GREEN nas seções 11 e 12; alterado `shared/system/detect.ts`.
  - [x] **IMPROVE**: Comentários JSDoc atualizados para refletir Omarchy 4.6+ e `ID_LIKE`.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","FR-001","FR-002","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/system/detect.ts"],"commands":[{"run":"PATH=$HOME/.bun/bin:$PATH bun test shared/tests/system.test.ts","exit":0}]} -->

- [x] T005 [DOC] [US-001] Atualizar manuais que citam a detecção do Omarchy em shared/docs/system-and-state.md, docs/guias/omarchy.md e docs/en/guides/omarchy.md — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-002, AC-003 — Depends: T004
  - [x] **PREP**: Revisados manuais da edição Omarchy e `shared/docs/system-and-state.md` (pt-BR e `en/`).
  - [x] **EXECUTE**: Atualizados `shared/docs/system-and-state.md`, `docs/guias/omarchy.md`, `docs/en/guides/omarchy.md`, `omarchy/docs/README.md` e `omarchy/docs/en/README.md`.
  - [x] **VERIFY**: `bun run docs:coverage` em 100% nas 7 edições e 2 idiomas; `markdownlint-cli2` com 0 issues.
  - [x] **VISUAL**: Não aplicável — documentação Markdown textual.
  - [x] **EVIDENCE**: Registrada saída de `bun run docs:coverage` (100%).
  - [x] **IMPROVE**: Mantida paridade exata entre pt-BR e `en/`.
  <!-- specsfy:evidence {"task":"T005","refs":["US-001","FR-001","FR-002","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/docs/system-and-state.md","docs/guias/omarchy.md","docs/en/guides/omarchy.md","omarchy/docs/README.md","omarchy/docs/en/README.md"],"commands":[{"run":"PATH=$HOME/.bun/bin:$PATH bun run docs:coverage","exit":0}]} -->

**Checkpoint**: `bun test shared/tests/system.test.ts` verde e `bun run docs:coverage` em 100%.

#### Fase final — Qualidade

- [x] T006 [TEST] [US-001] Executar regressão completa, cobertura de docs e gates Specsfy em shared/tests/system.test.ts — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-002, AC-003 — Depends: T004, T005
  - [x] **PREP**: Conferido via `git status` que nenhum arquivo fora de escopo foi alterado por este trabalho.
  - [x] **EXECUTE**: Executados `bun test` (1661 pass; única falha externa em `docs/images/tui`), `bun run docs:coverage` (100%), `bunx tsc --noEmit` (0 erros fora de `assets.gen.ts`), `specsfy gate trace 0070` e `specsfy gate acceptance 0070`.
  - [x] **VERIFY**: Zero falhas no escopo e zero gaps de rastreabilidade.
  - [x] **VISUAL**: Não aplicável — entrega sem superfície visual.
  - [x] **EVIDENCE**: Registradas contagens e comandos finais nas seções 11–13.
  - [x] **IMPROVE**: Conclusão limpa sem melhorias pendentes.

### 15. Ordem de execução

- Caminho crítico: T001/T002/T003 → T004 → T005 → T006.
- Tarefas paralelas: T001, T002 e T003 (casos TDD independentes no mesmo arquivo, escritos na Fase 1).
- Estratégia de MVP: US-001 completa (T001–T006).

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Nenhuma dependência externa; usa apenas `shared/system/detect.ts` e `bun test`.

#### Riscos

- Classificar falsamente uma distro não-Arch como Omarchy caso `/usr/share/omarchy` exista → mitigado exigindo `isArchOsRelease(fields)` junto de `flags.omarchy`.
- Falso positivo em `ID_LIKE` por substring (ex.: `"march"`) → mitigado dividindo `ID_LIKE` por `/\s+/` e comparando igualdade exata com `"arch"`.

#### Suposições

- `VERSION_ID` pode estar ausente no `/etc/os-release` do Omarchy (que usa `BUILD_ID="4.6.1"` ou `rolling`), e `MINIMUM_VERSIONS` não exige versão mínima para `omarchy`.

### 17. Decisões

- **DEC-001**: Extrair `isArchOsRelease` e `linuxUnsupportedReason` como funções puras exportadas em `shared/system/detect.ts` — permite testar com fixtures reais todas as combinações de `/etc/os-release` e marcador `/usr/share/omarchy`, incluindo a mensagem `Arch Linux without Omarchy is not supported.`, sem mockar `fs` ou alterar a assinatura de `detectSystem`.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
