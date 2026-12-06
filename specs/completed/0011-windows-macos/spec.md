# Especificação integrada: Windows nativo e macOS

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0011 |
| Slug | 0011-windows-macos |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-06T19:14:53.760Z |
| Effort rationale | Retroativo: métodos do Windows, reinício, saúde do Windows, completion de PowerShell, edição sugerida e macOS; 13 cenários conferidos em testes existentes, CI não repetido. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é CLI, instaladores e conferências por sistema; as telas da TUI pertencem à spec 0007. |
| Spec retroativa | Sim. Converte `specs/0011-windows-macos.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe 1 tratava o Windows num script PowerShell à parte, sem os mesmos
testes e sem o mesmo estado. No macOS, o script de shell não instalava as
ferramentas da linha de comando sem o diálogo do sistema.

#### Resultado desejado

O mesmo binário roda no Windows 11 e no macOS. No Windows, o mise vem do `.exe`
da release, as conferências rodam pelo `cmd` com o `PATH` do registro, a base do
WSL 2 é instalada, os instaladores oficiais rodam de um `.ps1` com `-File`, o
reinício pendente é lido do registro e retomado por uma tarefa de logon, e o
`doctor` confere a saúde do repositório de componentes. A completion de
PowerShell sai do registry.

#### Métricas de sucesso

- `setupvibe linux completion powershell` imprime o script de completion com exit 0.
- Os casos de Windows de `shared/tests/init-security.test.ts`, `shared/tests/remaining.test.ts`, `shared/tests/windows-health.test.ts` e `shared/tests/edition-install-methods.test.ts` passam com 0 falhas no Linux, com o Windows simulado.
- Uma máquina Windows ou macOS recebe a edição nativa sugerida sem escolha manual.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0011 entregou → mise pelo `.exe`, conferências pelo `cmd`, base do WSL 2, instaladores `.ps1` com `-File`, WinGet pulado quando a conferência passa, reinício pendente com `--reboot`, saúde do Windows no `doctor` e no `init`, completion de PowerShell e Desktop como edição padrão no Windows e no macOS; entregue de `v2.0.0-dev.6` a `v2.0.0-dev.34` (`CHANGELOG.md`).
- **R-002**: edição padrão no Windows e no macOS → mudou depois da spec antiga: a spec 0023 criou as edições nativas `windows` e `macos`, e a spec 0026 tirou a edição `desktop`. Hoje um command sem edição recebe a edição nativa sugerida (`platformEdition`, `suggestedEdition`). A spec descreve o comportamento atual.
- **R-003**: CI no Windows Server 2025 e no macOS Intel e Apple Silicon → não foi repetido nesta conversão; os casos de Windows rodam no Linux com o sistema simulado, e os que exigem `pwsh` real pulam nesta máquina.

#### Fontes e contexto consultados

- `specs/0011-windows-macos.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/install/methods.ts`, `shared/commands/init.ts`, `shared/commands/auto.ts`, `shared/ops/windows-health.ts`, `shared/core/cli/completion.ts`, `install.ps1`.
- Testes: os arquivos citados na seção 14.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `CLISPEC.md` e `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: os casos de Windows rodam fora do Windows? → **A**: sim, com a plataforma passada como argumento ou o runner simulado; o `pwsh` real só nos casos de `install.ps1`, que pulam sem ele.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- mise pelo `.exe` da release em `~/.local/bin`, conferências pelo `cmd` com o `PATH` do usuário e da máquina e a base do WSL 2.
- Instaladores oficiais por `.ps1` com `-File` e itens de WinGet de um pacote pulados quando a conferência passa.
- Reinício pendente lido do registro e retomada por tarefa de logon que se apaga (`--reboot`).
- Saúde do Windows no `doctor` e no `init`, com `doctor --repair-windows`.
- Completion de PowerShell, edição sugerida no Windows e no macOS, `install.ps1` e as ferramentas da linha de comando do macOS sem diálogo.

#### Fora de escopo

- Edições nativas `windows` e `macos`, hosts nativos e WinGet ou Chocolatey por edição (spec 0023).
- Rede espelhada do WSL e firewall do Hyper-V (spec 0023).
- Assinatura Sigstore dos instaladores (spec 0006).

#### Atores

- **Pessoa usuária no Windows ou no macOS**: roda o binário e o `auto` na própria máquina.
- **CI**: roda `auto --dry-run`, `auto --profile essencial` e `check` nos runners de Windows e macOS.

### 4. Princípios e restrições do projeto

- **PR-001**: um único executável para todos os sistemas, com os métodos por sistema no inventário (`V2.md`).
- **PR-002**: nenhuma checagem de outro sistema roda fora dele (`CLISPEC.md`).
- **PR-003**: toda URL do SetupVibe na v2 aponta para a branch `v2` (`V2.md`).

### 5. Histórias de usuário

#### US-001 — Instalar no Windows com mise, cmd, WSL e WinGet (P1)

Como pessoa usuária no Windows, quero que o SetupVibe instale o mise, a base do
WSL 2 e os instaladores oficiais e confira cada item pelo `cmd` com o meu `PATH`,
para ter as ferramentas sem script à parte.

**Por que P1**: sem isso o binário não instala nada no Windows.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Retomar depois do reinício pendente (P1)

Como pessoa usuária no Windows, quero que o SetupVibe veja o reinício pendente e
retome sozinho depois do logon com `--reboot`, para não repetir a instalação.

**Por que P1**: o WSL e vários instaladores pedem reinício.
**Teste independente**: `bun test shared/tests/remaining.test.ts shared/tests/maintenance.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Conferir e reparar a saúde do Windows (P2)

Como pessoa usuária no Windows, quero saber se o repositório de componentes está
íntegro, reparável ou quebrado e repará-lo com um command, para resolver falhas
de instalação que vêm do sistema.

**Por que P2**: explica falhas que não são do SetupVibe.
**Teste independente**: `bun test shared/tests/windows-health.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Completion, edição sugerida e instalador no Windows e no macOS (P2)

Como pessoa usuária no Windows ou no macOS, quero a completion de PowerShell, a
edição certa sem escolher e um instalador de uma linha conferido, para começar
sem passos manuais.

**Por que P2**: acabamento da plataforma; a instalação funciona sem isso.
**Teste independente**: `bun test shared/tests/core/completion.test.ts shared/tests/platform-editions.test.ts shared/tests/native-editions-defects.test.ts shared/tests/init-security.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — mise pelo .exe e conferências pelo cmd

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Windows nativo

  Scenario: mise e conferências
    Given o Windows simulado
    When o SetupVibe instala o mise e confere um item
    Then o mise vem do .exe da release em ~/.local/bin, a conferência roda pelo cmd com o PATH do usuário e da máquina separado por ; e o comando com aspas internas segue literal
```

#### AC-002 — Base do WSL 2, Git e mise pelo WinGet

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Windows nativo

  Scenario: pré-requisitos
    Given o init no Windows
    When o SetupVibe planeja os pré-requisitos e o item wsl
    Then Git e mise vêm do WinGet e o item wsl instala a base do WSL
```

#### AC-003 — Instaladores .ps1 com -File e WinGet pulado

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Windows nativo

  Scenario: itens já instalados e instaladores oficiais
    Given um instalador oficial e itens de WinGet já instalados
    When o SetupVibe monta os passos
    Then o instalador roda de um .ps1 baixado com -File e o item de WinGet de um pacote é pulado quando a conferência passa
```

#### AC-004 — Reinício pendente lido do registro

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-004
Feature: Reinício pendente

  Scenario: chave RebootPending
    Given o registro com ou sem a chave de reinício pendente
    When o auto confere o reinício
    Then o reinício é pendente só quando a chave existe
```

#### AC-005 — Retomada por tarefa de logon que se apaga

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Reinício pendente

  Scenario: --reboot
    Given um auto com --reboot e reinício pendente
    When o SetupVibe monta os passos do reinício
    Then cria uma tarefa ONLOGON que roda o mesmo auto e se apaga, e depois reinicia
```

#### AC-006 — Doctor mostra o reinício pendente

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Reinício pendente

  Scenario: doctor no Windows
    Given um reinício pendente
    When a pessoa roda doctor
    Then o achado de reinício pendente aparece com a orientação
```

#### AC-007 — Saída do DISM lida só no Windows

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Saúde do Windows

  Scenario: DISM CheckHealth
    Given saídas do DISM íntegro, reparável, quebrado, sem permissão e desconhecido
    When o SetupVibe lê a saída
    Then classifica cada estado e não roda a checagem fora do Windows
```

#### AC-008 — Achado do doctor e aviso no init

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-008
Feature: Saúde do Windows

  Scenario: repositório reparável ou quebrado
    Given um repositório reparável ou quebrado
    When o doctor e o init mostram a saúde
    Then o reparável aponta doctor --repair-windows, o quebrado falha no doctor e o init só avisa, sem parar
```

#### AC-009 — Reparo com DISM RestoreHealth e sfc

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Saúde do Windows

  Scenario: doctor --repair-windows
    Given um repositório que precisa de reparo
    When a pessoa roda doctor --repair-windows, inclusive com --dry-run
    Then o plano roda DISM RestoreHealth e depois sfc /scannow
```

#### AC-010 — Completion de PowerShell

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Plataforma

  Scenario: completion powershell
    Given o registry de commands
    When a pessoa pede a completion de bash, zsh, fish ou powershell
    Then o script traz commands aninhados, globais e valores, sem commands ocultos, e cada shell disponível aceita a sintaxe
```

#### AC-011 — Edição nativa sugerida no Windows e no macOS

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Plataforma

  Scenario: command sem edição
    Given uma máquina Windows ou macOS sem edição salva
    When o SetupVibe escolhe a edição
    Then sugere a edição nativa windows ou macos e o MCP não descreve mais a Desktop como padrão
```

#### AC-012 — install.ps1 com a pasta do LOCALAPPDATA e a lista de tags

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Plataforma

  Scenario: instalador do Windows
    Given o install.ps1 e o install.sh
    When o instalador acha a pasta e confere a release
    Then a pasta vem do LOCALAPPDATA, os dois instaladores usam a mesma lista de tags antigas e, com pwsh, a release é conferida antes de gravar
```

#### AC-013 — macOS sem diálogo e Homebrew com cask e fórmula

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-013
Feature: Plataforma

  Scenario: init e itens no macOS
    Given o init e itens do Homebrew no macOS
    When o SetupVibe planeja a instalação e a remoção
    Then as ferramentas da linha de comando entram sem o diálogo e o Homebrew distingue cask de fórmula
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve, no Windows, instalar o mise pelo `.exe` da release em `~/.local/bin`, rodar as conferências pelo `cmd` com o comando literal e o `PATH` do usuário e da máquina lido do registro, instalar a base do WSL 2, rodar os instaladores oficiais de um `.ps1` baixado com `-File` e pular o item de WinGet de um pacote quando a conferência passa.
- **FR-002**: O sistema deve ler o reinício pendente do registro do Windows, mostrá-lo no `doctor` e, com `--reboot`, retomar o `auto` por uma tarefa de logon que se apaga depois de rodar.
- **FR-003**: O sistema deve rodar `DISM /CheckHealth` no `doctor` e no `init` do Windows e dizer se o repositório de componentes está íntegro, reparável ou quebrado, e `doctor --repair-windows` deve rodar `DISM /RestoreHealth` e `sfc /scannow` num PowerShell elevado.
- **FR-004**: O sistema deve gerar a completion de PowerShell pelo registry, sugerir a edição nativa no Windows e no macOS quando não há edição salva, oferecer o `install.ps1` que lê `version.json` da branch `v2` e confere o binário, e instalar no macOS as ferramentas da linha de comando sem o diálogo.

#### Não funcionais

- **NFR-001**: Nenhuma leitura própria do Windows (registro, `cmd`, DISM) roda fora do Windows, e o resultado da saúde do Windows nunca para o `init`. **Verificação**: casos de plataforma simulada em `bun test shared/tests/windows-health.test.ts shared/tests/remaining.test.ts shared/tests/init-security.test.ts`.

#### Erros e casos-limite

- DISM sem permissão (código 740) → estado `needs-admin`; saída desconhecida → `unknown`.
- Repositório quebrado → achado `fail` no doctor e aviso no init.
- Item de WinGet já instalado → passo pulado.
- Shell de completion ausente na máquina → o caso de sintaxe pula.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy; a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript e o núcleo do Termfy (`package.json`). Testes com `bun test`; os runners de CI de Windows e macOS rodam o binário real.

#### Arquitetura e módulos

- `shared/install/methods.ts`: métodos por sistema, conferência pelo `cmd` e `PATH` do registro.
- `shared/commands/init.ts` e `shared/commands/auto.ts`: pré-requisitos, saúde no init e reinício.
- `shared/ops/windows-health.ts`: DISM, achado e reparo.
- `shared/core/cli/completion.ts`: completion dos quatro shells.
- `install.ps1`: instalador de uma linha do Windows.

#### Migrations

- Não aplicável: não há banco.

#### Models

- Tipo `WindowsHealth` em `shared/ops/windows-health.ts` e as entradas por sistema do inventário (`shared/inventory.schema.json`).

#### Controllers e casos de uso

- `doctorCommand` com `--repair-windows`, o `init`, o `auto` com `--reboot` e o command `completion` do núcleo.

#### Views e experiência

- Texto e envelope JSON; o achado de saúde como `ok`, `warn` ou `fail`.

#### Queries e repositórios

- Registro do Windows (`RebootPending`, `PATH`), saída do DISM e `cmd`.

#### Jobs e processamento assíncrono

- Tarefa agendada `ONLOGON` que retoma o `auto` e se apaga.

#### Estrutura de arquivos

```text
specs/completed/0011-windows-macos/
  spec.md
shared/
  install/methods.ts  commands/init.ts  commands/auto.ts  ops/windows-health.ts  core/cli/completion.ts
install.ps1
shared/tests/ (arquivos da seção 14)
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Saúde do Windows | estado do DISM | `healthy`, `repairable`, `broken`, `needs-admin` ou `unknown` | um por execução do doctor ou do init |
| Tarefa de retomada | `WINDOWS_RESUME_TASK` | `ONLOGON`, roda o mesmo `auto` e se apaga | uma por reinício |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Repositório de componentes | reparável | `doctor --repair-windows` | íntegro | DISM antes do sfc |
| Auto | reinício pendente | `--reboot` | retomado no logon | a tarefa se apaga |

#### Migração e retenção

- A tarefa de retomada se apaga depois de rodar; nenhum estado novo é gravado.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o CLI, os instaladores e as conferências por sistema; as telas da TUI ficam na spec 0007.

#### Stack e convenções de interface

- Não aplicável nesta spec: nenhuma tela é criada ou alterada.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama o binário diretamente ou pelo instalador de uma linha.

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

- CLI: `doctor --repair-windows`, `auto --reboot` e `completion powershell`.
- `install.ps1` pela URL de uma linha do Windows.

#### APIs externas utilizadas

- WinGet, `cmd`, `schtasks`, `shutdown`, DISM e `sfc` no Windows; Homebrew e `xcode-select` no macOS.
- `version.json` e `SHA256SUMS` da branch `v2`.

#### Documentação das APIs consultadas

- `shared/ops/windows-health.ts`, `shared/install/methods.ts` e `install.ps1`.

#### Eventos e outros contratos

- Achado `windows-health` do doctor e checagem do init.

### 11. Estratégia TDD

- **Unidade**: métodos do Windows, reinício, saúde, completion e edição sugerida, com a plataforma simulada.
- **Integração/contrato**: `doctor --repair-windows --dry-run` pelo command e o `install.ps1` num `pwsh` real, quando existe.
- **E2E**: o CI de Windows Server 2025 e de macOS Intel e Apple Silicon não foi repetido nesta conversão.
- **Verificação manual**: nenhuma.
- **BDD/aceite**: os cenários AC-001 a AC-013 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/init-security.test.ts` e `shared/tests/edition-install-methods.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts -t "mise comes from the release \.exe\|checks run through cmd with a ; separated PATH\|a conferência com aspas internas segue literal\|the Windows check adds the user and machine PATH"`: 4 pass, 0 fail | T018 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "the wsl item installs the WSL base\|Windows installs Git and mise with WinGet"`: 2 pass, 0 fail | T018 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "Windows installers run a downloaded \.ps1 with -File\|single-package WinGet items skip when their check passes\|WinGet items skip what is already installed"`: 3 pass, 0 fail | T018 |
| US-002, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "a pending restart on Windows comes from the registry"`: 1 pass, 0 fail | T018 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "Windows resumes through a self-deleting logon task"`: 1 pass, 0 fail | T018 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "doctor reports a pending restart and the WSL firewall"`: 1 pass, 0 fail | T018 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/windows-health.test.ts` | Não observado (retroativo) | `bun test shared/tests/windows-health.test.ts -t "DISM CheckHealth output is read\|the check is quick and runs only on Windows"`: 2 pass, 0 fail | T018 |
| US-003, FR-003, NFR-001, AC-008 | AC-008 | `shared/tests/windows-health.test.ts` | Não observado (retroativo) | `bun test shared/tests/windows-health.test.ts -t "findings: repairable points at --repair-windows\|init shows the result as a warning, never as a block"`: 2 pass, 0 fail | T018 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/windows-health.test.ts` e `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/windows-health.test.ts shared/tests/commands.test.ts -t "the repair runs DISM RestoreHealth, then sfc /scannow\|doctor --repair-windows plans DISM and sfc"`: 2 pass, 0 fail | T018 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/core/completion.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/completion.test.ts -t "completion follows command depth and option or argument enums\|accepts the generated script syntax"`: 3 pass, 2 skip (shell ausente na máquina, como o PowerShell), 0 fail | T018 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/platform-editions.test.ts` e `shared/tests/mcp-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/platform-editions.test.ts shared/tests/mcp-editions.test.ts -t "the suggested edition: native on Windows and macOS\|the edition field no longer names Desktop"`: 2 pass, 0 fail | T018 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/native-editions-defects.test.ts` e `shared/tests/installer-signature.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts shared/tests/installer-signature.test.ts -t "the install folder of install\.ps1 is found from LOCALAPPDATA\|both installers share the closed legacy list\|install\.ps1 installs after checking the exact tag in a real pwsh"`: 2 pass, 1 skip (`pwsh` ausente nesta máquina), 0 fail | T018 |
| US-004, FR-004, AC-013 | AC-013 | `shared/tests/init-security.test.ts` e `shared/tests/edition-install-methods.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts -t "macOS installs the Command Line Tools without the dialog\|Homebrew tells cask from formula"`: 2 pass, 0 fail | T018 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade | `shared/tests/init-security.test.ts`, `shared/tests/edition-install-methods.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Unidade | `shared/tests/init-security.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-004 | Unidade | `shared/tests/remaining.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/remaining.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Unidade | `shared/tests/windows-health.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-008 | Unidade | `shared/tests/windows-health.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade e integração | `shared/tests/windows-health.test.ts`, `shared/tests/commands.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Integração | `shared/tests/core/completion.test.ts` | Passed: 3 pass, 2 skip (shell ausente na máquina, como o PowerShell), 0 fail (2026-12-06) |
| FR-004 | AC-011 | Unidade | `shared/tests/platform-editions.test.ts`, `shared/tests/mcp-editions.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Unidade | `shared/tests/native-editions-defects.test.ts`, `shared/tests/installer-signature.test.ts` | Passed: 2 pass, 1 skip (`pwsh` ausente nesta máquina), 0 fail (2026-12-06) |
| FR-004 | AC-013 | Unidade | `shared/tests/init-security.test.ts`, `shared/tests/edition-install-methods.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0011` (antes com `--allow-draft`) e `specsfy gate findings 0011`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 13, DEC 2; cada US, FR e NFR com três AC ou mais; 0 findings.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0011` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 18 tarefas, 13 TDD, 4 CODE, 1 regressão; 22 de 22 IDs cobertos. As 13 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0011`, `specsfy gate acceptance 0011`, `specsfy gate evidence 0011 --delivery` e `specsfy verify --spec 0011`
- **Achados**:
  - `gate trace`: aprovado, 22 de 22 IDs cobertos em 11 arquivos de teste, com 27 linhas de marcador `// SPECSFY: SPEC-0011 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 13 de 13 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T014 a T017 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T018): `bun test shared/tests/commands.test.ts shared/tests/core/completion.test.ts shared/tests/edition-install-methods.test.ts shared/tests/init-security.test.ts shared/tests/installer-signature.test.ts shared/tests/maintenance.test.ts shared/tests/mcp-editions.test.ts shared/tests/native-editions-defects.test.ts shared/tests/platform-editions.test.ts shared/tests/remaining.test.ts shared/tests/windows-health.test.ts`: 241 pass, 6 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0011`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.6` a `v2.0.0-dev.11`, `v2.0.0-dev.14`, `v2.0.0-dev.16` e `v2.0.0-dev.34`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/init-security.test.ts e shared/tests/edition-install-methods.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "mise comes from the release .exe", "checks run through cmd with a ; separated PATH", "a conferência com aspas internas segue literal", "the Windows check adds the user and machine PATH".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/init-security.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the wsl item installs the WSL base", "Windows installs Git and mise with WinGet".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/init-security.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "Windows installers run a downloaded .ps1 with -File", "single-package WinGet items skip when their check passes", "WinGet items skip what is already installed".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T004 [TEST] [TDD] [US-002] Registrar o caso de AC-004 em shared/tests/remaining.test.ts — Refs: AC-004, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "a pending restart on Windows comes from the registry".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T005 [TEST] [TDD] [US-002] Registrar o caso de AC-005 em shared/tests/remaining.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "Windows resumes through a self-deleting logon task".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T006 [TEST] [TDD] [US-002] Registrar o caso de AC-006 em shared/tests/maintenance.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "doctor reports a pending restart and the WSL firewall".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O caso também confere o firewall do WSL da spec 0023; ver a seção 16.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/windows-health.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "DISM CheckHealth output is read", "the check is quick and runs only on Windows".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/windows-health.test.ts — Refs: AC-008, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "findings: repairable points at --repair-windows", "init shows the result as a warning, never as a block".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/windows-health.test.ts e shared/tests/commands.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the repair runs DISM RestoreHealth, then sfc /scannow", "doctor --repair-windows plans DISM and sfc".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O caso de `commands.test.ts` também confere o `self uninstall --dry-run` da spec 0010; ver a seção 16.

- [x] T010 [TEST] [TDD] [US-004] Registrar os casos de AC-010 em shared/tests/core/completion.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "completion follows command depth and option or argument enums", "accepts the generated script syntax".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 3 pass, 2 skip (shell ausente na máquina, como o PowerShell), 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/platform-editions.test.ts e shared/tests/mcp-editions.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the suggested edition: native on Windows and macOS", "the edition field no longer names Desktop".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/native-editions-defects.test.ts e shared/tests/installer-signature.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the install folder of install.ps1 is found from LOCALAPPDATA", "both installers share the closed legacy list", "install.ps1 installs after checking the exact tag in a real pwsh".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 2 pass, 1 skip (`pwsh` ausente nesta máquina), 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T013 [TEST] [TDD] [US-004] Registrar os casos de AC-013 em shared/tests/init-security.test.ts e shared/tests/edition-install-methods.test.ts — Refs: AC-013, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "macOS installs the Command Line Tools without the dialog", "Homebrew tells cask from formula".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-013 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

#### Fase 2 — US-001 Instalar no Windows (P1)

**Objetivo**: métodos do Windows.
**Teste independente**: `bun test shared/tests/init-security.test.ts -t "windows"`.

- [x] T014 [CODE] [US-001] Implementar os métodos do Windows em shared/install/methods.ts e shared/commands/init.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.6` a `v2.0.0-dev.11`.
  - [x] **EXECUTE**: Código existente: o mise pelo `.exe`, a conferência pelo `cmd` com o `PATH` do registro, o item `wsl` e os instaladores `.ps1` com `-File`.
  - [x] **VERIFY**: Commands da linha AC-001 da seção 11: 4 pass, 0 fail; linha AC-002 da seção 11: 2 pass, 0 fail; linha AC-003 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/install/methods.ts","shared/commands/init.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts -t \"mise comes from the release \\.exe|checks run through cmd with a ; separated PATH|a conferência com aspas internas segue literal|the Windows check adds the user and machine PATH\"","exit":0},{"run":"bun test shared/tests/init-security.test.ts -t \"the wsl item installs the WSL base|Windows installs Git and mise with WinGet\"","exit":0},{"run":"bun test shared/tests/init-security.test.ts -t \"Windows installers run a downloaded \\.ps1 with -File|single-package WinGet items skip when their check passes|WinGet items skip what is already installed\"","exit":0}]} -->

**Checkpoint**: um item de WinGet já instalado é pulado.

#### Fase 3 — US-002 Retomar depois do reinício (P1)

**Objetivo**: reinício pendente e retomada.
**Teste independente**: `bun test shared/tests/remaining.test.ts -t "Windows"`.

- [x] T015 [CODE] [US-002] Implementar o reinício pendente em shared/commands/auto.ts e shared/commands/maintenance.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006 e o código entregue em `v2.0.0-dev.14`.
  - [x] **EXECUTE**: Código existente: `rebootRequired`, `windowsRebootSteps`, `WINDOWS_RESUME_TASK` e o achado de reinício do doctor.
  - [x] **VERIFY**: Commands da linha AC-004 da seção 11: 1 pass, 0 fail; linha AC-005 da seção 11: 1 pass, 0 fail; linha AC-006 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/commands/auto.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/remaining.test.ts -t \"a pending restart on Windows comes from the registry\"","exit":0},{"run":"bun test shared/tests/remaining.test.ts -t \"Windows resumes through a self-deleting logon task\"","exit":0},{"run":"bun test shared/tests/maintenance.test.ts -t \"doctor reports a pending restart and the WSL firewall\"","exit":0}]} -->

**Checkpoint**: o plano com `--reboot` cria a tarefa `ONLOGON`.

#### Fase 4 — US-003 Saúde do Windows (P2)

**Objetivo**: DISM no doctor e no init.
**Teste independente**: `bun test shared/tests/windows-health.test.ts`.

- [x] T016 [CODE] [US-003] Implementar a saúde do Windows em shared/ops/windows-health.ts e shared/commands/init.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009 e o código entregue em `v2.0.0-dev.16`.
  - [x] **EXECUTE**: Código existente: `DISM_CHECK`, `parseDismHealth`, `windowsHealth`, `windowsHealthFinding`, `windowsRepairSteps` e `windowsHealthChecks`.
  - [x] **VERIFY**: Commands da linha AC-007 da seção 11: 2 pass, 0 fail; linha AC-008 da seção 11: 2 pass, 0 fail; linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/ops/windows-health.ts","shared/commands/init.ts"],"commands":[{"run":"bun test shared/tests/windows-health.test.ts -t \"DISM CheckHealth output is read|the check is quick and runs only on Windows\"","exit":0},{"run":"bun test shared/tests/windows-health.test.ts -t \"findings: repairable points at --repair-windows|init shows the result as a warning, never as a block\"","exit":0},{"run":"bun test shared/tests/windows-health.test.ts shared/tests/commands.test.ts -t \"the repair runs DISM RestoreHealth, then sfc /scannow|doctor --repair-windows plans DISM and sfc\"","exit":0}]} -->

**Checkpoint**: `doctor --repair-windows --dry-run` lista DISM e sfc.

#### Fase 5 — US-004 Completion, edição sugerida e instalador (P2)

**Objetivo**: completion, edição sugerida, `install.ps1` e macOS.
**Teste independente**: `bun test shared/tests/core/completion.test.ts shared/tests/platform-editions.test.ts`.

- [x] T017 [CODE] [US-004] Implementar a completion, a edição sugerida e o instalador em shared/core/cli/completion.ts, shared/commands/edition.ts e install.ps1 — Refs: US-004, FR-004, AC-010, AC-011, AC-012, AC-013 — Depends: T010, T011, T012, T013
  - [x] **PREP**: Confirmar os casos de T010, T011, T012 e T013 e o código entregue em `v2.0.0-dev.6` e `v2.0.0-dev.34`; edição nativa desde a spec 0023.
  - [x] **EXECUTE**: Código existente: `COMPLETION_SHELLS` com `powershell`, `platformEdition`, `suggestedEdition` e o `install.ps1`.
  - [x] **VERIFY**: Commands da linha AC-010 da seção 11: 3 pass, 2 skip, 0 fail; linha AC-011 da seção 11: 2 pass, 0 fail; linha AC-012 da seção 11: 2 pass, 1 skip, 0 fail; linha AC-013 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T017","refs":["US-004","FR-004","AC-010","AC-011","AC-012","AC-013"],"files":["shared/core/cli/completion.ts","shared/commands/edition.ts","install.ps1"],"commands":[{"run":"bun test shared/tests/core/completion.test.ts -t \"completion follows command depth and option or argument enums|accepts the generated script syntax\"","exit":0},{"run":"bun test shared/tests/platform-editions.test.ts shared/tests/mcp-editions.test.ts -t \"the suggested edition: native on Windows and macOS|the edition field no longer names Desktop\"","exit":0},{"run":"bun test shared/tests/native-editions-defects.test.ts shared/tests/installer-signature.test.ts -t \"the install folder of install\\.ps1 is found from LOCALAPPDATA|both installers share the closed legacy list|install\\.ps1 installs after checking the exact tag in a real pwsh\"","exit":0},{"run":"bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts -t \"macOS installs the Command Line Tools without the dialog|Homebrew tells cask from formula\"","exit":0},{"run":"HOME=/tmp/claude-1001/s/411161753136/scratchpad/svhome bun run linux/src/main.ts linux completion powershell > /dev/null","exit":0}]} -->

**Checkpoint**: `setupvibe linux completion powershell` imprime o script.

#### Fase final — Qualidade

- [x] T018 [TEST] Executar a regressão de shared/tests/init-security.test.ts, shared/tests/edition-install-methods.test.ts, shared/tests/remaining.test.ts, shared/tests/maintenance.test.ts, shared/tests/windows-health.test.ts, shared/tests/commands.test.ts, shared/tests/core/completion.test.ts, shared/tests/platform-editions.test.ts, shared/tests/mcp-editions.test.ts, shared/tests/native-editions-defects.test.ts e shared/tests/installer-signature.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T014, T015, T016, T017
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts shared/tests/remaining.test.ts shared/tests/maintenance.test.ts shared/tests/windows-health.test.ts shared/tests/commands.test.ts shared/tests/core/completion.test.ts shared/tests/platform-editions.test.ts shared/tests/mcp-editions.test.ts shared/tests/native-editions-defects.test.ts shared/tests/installer-signature.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T013 → T014–T017 → T018.
- Tarefas paralelas: T001 a T013 são independentes; T014 a T017 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, que instalam e retomam no Windows.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; `pwsh` e os shells de completion são opcionais e mudam só os casos que pulam.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0011 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- Os casos de `install.ps1` num `pwsh` real e a sintaxe da completion de PowerShell pulam sem `pwsh` → no Linux sem PowerShell, a prova real fica no CI de Windows.
- Vários casos citados também servem às specs 0010, 0023 e 0001 → os marcadores dessas linhas precisam do prefixo da spec.
- O CI de Windows e macOS citado na spec antiga não foi repetido → a prova no sistema real é a da época, registrada no `CHANGELOG.md`.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do código e dos testes, sem RED inventado; a alternativa de copiar o texto antigo deixaria a spec falsa onde o código mudou.
- **DEC-002**: descrever a edição sugerida atual (nativa `windows` ou `macos`, pela spec 0023, sem a `desktop`, pela spec 0026) no lugar da Desktop como padrão no Windows e no macOS; a capacidade de escolher a edição sozinho continua, com outro destino.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:14:53.760Z: 1 → 5. Retroativo: métodos do Windows, reinício, saúde do Windows, completion de PowerShell, edição sugerida e macOS; 13 cenários conferidos em testes existentes, CI não repetido.
