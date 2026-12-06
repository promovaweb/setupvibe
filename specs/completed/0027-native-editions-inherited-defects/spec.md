# Especificação integrada: Defeitos herdados nas edições nativas

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0027 |
| Slug | 0027-native-editions-inherited-defects |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:19:38.188Z |
| Effort rationale | Retroativo: dez defeitos herdados corrigidos em MCP, TUI, options e exit codes das edições nativas; 12 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. Na TUI a entrega só tira da edição `wsl` telas e abas que ela não executa, sem tela nova nem layout novo; o resto é MCP, options e exit codes. |
| Spec retroativa | Sim. Converte `specs/0027-native-editions-inherited-defects.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Os manuais da spec 0025 documentaram macOS, Windows e WSL como o binário se
comportava e acharam pontos em que ele oferecia o que não funcionava, sobras
do tempo em que essas edições eram montadas a partir da Desktop: tools do MCP
que chamavam commands inexistentes na WSL, elevação não repassada no Windows,
`self uninstall` sem a pasta do `install.ps1`, options sem efeito no macOS,
telas da pilha Linux na TUI da WSL e exit codes não declarados.

#### Resultado desejado

Cada edição só mostra o que executa. As tools do MCP seguem os commands e as
options da edição; o Windows repassa `--allow-elevation` quando a chamada é
confirmada e remove a própria pasta no `self uninstall`; a WSL fica só com as
suas telas e abas; o macOS deixa de registrar options sem efeito; `mcp install`
grava a edição ativa; e todo command declara os exit codes que devolve.

#### Métricas de sucesso

- `bun test shared/tests/native-editions-defects.test.ts`: um caso por item de Behavior, 0 falhas.
- `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0027 entregou → dez itens reproduzidos com
  teste em `shared/tests/native-editions-defects.test.ts` e corrigidos em MCP,
  TUI e commands; entregue em `v2.0.0-dev.49` (`CHANGELOG.md`).
- **R-002**: o item das teclas globais da TUI não reproduziu como contagem
  dupla; a lista passou a ter fonte única em `shared/core/tui/keys.ts`.
- **R-003**: escolhas registradas na entrega: `windows list --check` e `--yes`
  do kit nativo deixaram de ser registradas, no lugar de ganhar comportamento
  novo; o gatilho da elevação é a option declarada no command, então vale
  também no macOS; a tela Máquina fica na WSL porque só lê a máquina; a regra
  das tools por edição vale para todas as edições.
- **R-004**: limites conhecidos: a remoção da pasta no Windows roda três
  segundos depois de o binário sair e só é confirmada num Windows real;
  `init --skip-network-check` segue oculta; a descrição longa de `mcp` ainda
  mostra o bloco sem edição.

#### Fontes e contexto consultados

- `specs/0027-native-editions-inherited-defects.md`, `CHANGELOG.md` e `CLISPEC.md`.
- Código: `shared/mcp/tools.ts`, `shared/commands/elevation.ts`,
  `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`,
  `shared/commands/mcp-install.ts`, `shared/commands/auto.ts`,
  `platforms/native/index.ts`, `shared/core/cli/commands.ts`,
  `shared/tui/screens.ts`, `shared/core/config/settings.ts`,
  `shared/core/tui/keys.ts`, `shared/startup.ts`.
- Testes: `shared/tests/native-editions-defects.test.ts`, `shared/tests/tui-virtual.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e os manuais de `platforms/macos/docs/`,
  `platforms/windows/docs/` e `platforms/wsl/docs/`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o atual, conferido no código e nos testes em 2026-12-06.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Tools do MCP por edição e options da tool `init`.
- Elevação no MCP e na TUI, `self uninstall`, `list` e ajuda da raiz no Windows.
- Telas e abas da TUI da WSL; options de `auto`, `init` e `doctor` no macOS.
- `mcp install` com a edição, exit codes 11 e 12 declarados,
  `auto --skip-network-check` documentada e teclas globais com fonte única.

#### Fora de escopo

- A troca da edição `desktop` pela `linux` (spec 0026).
- O conteúdo dos manuais (spec 0025), atualizado aqui só onde o código mudou.

#### Atores

- **Pessoa usuária** em macOS, Windows ou WSL.
- **Agente pelo MCP**: chama as tools da edição.

### 4. Princípios e restrições do projeto

- **PR-001**: todo command declara os exit codes e as options que aceita
  (spec 0019, `CLISPEC.md`).
- **PR-002**: TUI e MCP chamam os mesmos commands registrados do CLI.
- **PR-003**: cada item começa por um teste que reproduz o defeito.

### 5. Histórias de usuário

#### US-001 — Ver no MCP só o que a edição executa (P1)

Como agente pelo MCP, quero que cada edição registre só as tools e os campos
que os seus commands aceitam, para não chamar um command que não existe.

**Por que P1**: a WSL registrava tools que chamavam commands inexistentes.
**Teste independente**: `bun test shared/tests/native-editions-defects.test.ts -t "MCP"` passa.
**Requisitos**: FR-001

#### US-002 — Usar o Windows sem caminhos quebrados (P1)

Como pessoa no Windows, quero que a elevação confirmada chegue ao command, que
`self uninstall` remova a pasta do instalador e que a ajuda e o `list` só
mostrem o que existe.

**Por que P1**: são caminhos visíveis que falhavam.
**Teste independente**: `bun test shared/tests/native-editions-defects.test.ts -t "Windows"` passa.
**Requisitos**: FR-002

#### US-003 — Ter na WSL e no macOS só telas e options que funcionam (P2)

Como pessoa na WSL ou no macOS, quero que a TUI e as options mostrem só o que
a edição faz.

**Por que P2**: o defeito engana, mas não muda a máquina.
**Teste independente**: `bun test shared/tests/native-editions-defects.test.ts shared/tests/tui-virtual.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Contar com contratos declarados (P2)

Como script ou agente, quero que `mcp install` grave a edição, que todo command
declare os exit codes que devolve e que a documentação conte cada option e
tecla uma vez.

**Por que P2**: sustenta a automação e a cobertura de 100%.
**Teste independente**: `bun test shared/tests/native-editions-defects.test.ts -t "contract|exit|keys"` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — A WSL não registra tool sem command

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Tools por edição

  Scenario: edição wsl
    Given o registro de tools da edição wsl
    When o MCP lista as tools
    Then nenhuma tool genérica chama command ausente e list e check só levam o que os commands aceitam
```

#### AC-002 — Campos da tool init seguem o command

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Tools por edição

  Scenario: campos de init e install
    Given as tools init e install nas edições
    When o MCP monta o schema de entrada
    Then user, ssh_key e nopasswd só aparecem onde init os aceita, install no Windows só mapeia o que o command declara e a descrição está em inglês
```

#### AC-003 — Edição sem o command ou a option é recusada antes do CLI

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Tools por edição

  Scenario: servidor sem edição na partida
    Given um MCP iniciado sem edição
    When a chamada nomeia uma edição que não tem o command ou a option
    Then a tool recusa antes de chamar o CLI
```

#### AC-004 — Elevação confirmada é repassada

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Windows sem caminhos quebrados

  Scenario: install e init
    Given uma tool install ou init e uma ação confirmada na TUI
    When a chamada vem sem confirm ou com confirm
    Then sem confirm devolve o plano com o aviso de elevação, com confirm passa --allow-elevation, e a TUI só acrescenta a option onde o command a declara
```

#### AC-005 — self uninstall remove a pasta do install.ps1

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Windows sem caminhos quebrados

  Scenario: desinstalação
    Given LOCALAPPDATA e a pasta Programs\SetupVibe
    When self uninstall monta o plano
    Then encontra a pasta, remove a pasta e a entrada do PATH e apaga o estado sem rm
```

#### AC-006 — list e ajuda só mostram o que existe

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Windows sem caminhos quebrados

  Scenario: list e ajuda da raiz
    Given o list do Windows e os exemplos da ajuda da raiz
    When o parser registra as options e lê os exemplos
    Then list não registra --check e cada exemplo roda um command, categoria e item da edição
```

#### AC-007 — Telas da pilha Linux saem da TUI da WSL

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: WSL e macOS coerentes

  Scenario: telas da wsl
    Given a TUI da edição wsl
    When o registro monta as telas e a Home
    Then ficam só as telas próprias, a Home tem os cinco módulos e o próximo passo aponta para a WSL
```

#### AC-008 — --tab e tui.initialTab da WSL aceitam só as suas abas

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: WSL e macOS coerentes

  Scenario: abas da wsl
    Given tui --tab e a setting tui.initialTab na edição wsl
    When a pessoa pede qemu ou outra aba ausente
    Then o valor é recusado e só as abas da edição são aceitas
```

#### AC-009 — macOS sem options sem efeito

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: WSL e macOS coerentes

  Scenario: auto, init e doctor
    Given os commands auto, init e doctor do macOS
    When o parser registra as options
    Then auto não registra Swarm nem conta e init e doctor nativos não registram --yes
```

#### AC-010 — mcp install grava a edição ativa

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Contratos declarados

  Scenario: registro do servidor
    Given uma edição ativa
    When mcp install grava o servidor no cliente
    Then os argumentos levam a edição
```

#### AC-011 — Exit codes declarados batem com o que o command devolve

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Contratos declarados

  Scenario: declaração de exit codes
    Given os commands que a checagem de partida pode recusar e o list das edições com catálogo
    When o contrato é lido
    Then 11 e 12 estão declarados e list não declara 3 e 6
```

#### AC-012 — Option documentada e teclas contadas uma vez

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Contratos declarados

  Scenario: documentação medida
    Given auto --skip-network-check e as teclas globais da TUI
    When o parser e o medidor de cobertura leem a edição
    Then a option é pública e documentada e as teclas vêm de uma fonte e contam uma vez
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Cada edição deve registrar no MCP só as tools cujo command
  existe nela, e a tool `init` só deve expor `user`, `ssh_key` e `nopasswd`
  onde o command os aceita; uma chamada que nomeia edição sem o command ou a
  option é recusada antes do CLI.
- **FR-002**: No Windows, as tools e as ações da TUI que precisam de elevação
  devem repassar `--allow-elevation` com `confirm: true` ou com a confirmação
  da pessoa e devolver o plano com o aviso sem ela; `self uninstall` deve
  remover `%LOCALAPPDATA%\Programs\SetupVibe` e a entrada do PATH; `list` não
  registra `--check`; os exemplos da ajuda usam commands da edição.
- **FR-003**: A TUI da `wsl` deve ficar só com as telas próprias e a Máquina,
  e `tui --tab` e `tui.initialTab` só aceitam as suas abas; no macOS, `auto`
  não registra as options de Swarm e de conta, e `init` e `doctor` nativos não
  registram `--yes`.
- **FR-004**: `mcp install` deve gravar a edição ativa nos argumentos; todo
  command que a checagem de partida pode recusar declara 11 e 12; `list` das
  edições com catálogo não declara 3 e 6; `auto --skip-network-check` é option
  documentada; as teclas globais da TUI vêm de `shared/core/tui/keys.ts`.

#### Não funcionais

- **NFR-001**: Nenhuma edição oferece em tool, tela, aba, option ou exemplo o
  que não executa. **Verificação**: casos de AC-001, AC-006 e AC-007.

#### Erros e casos-limite

- Edição sem o command → recusa antes do CLI.
- Install ou init sem `confirm` no Windows → plano com aviso de elevação, nada executado.
- `tui --tab qemu` na WSL → valor recusado.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre o registro de commands do SetupVibe.

#### Contexto existente

- Bun 1.4.5, TypeScript, OpenTUI 0.9.9 e o SDK do MCP (`package.json`).

#### Arquitetura e módulos

- `shared/mcp/tools.ts`: tools por edição a partir dos commands registrados.
- `shared/commands/elevation.ts`: gatilho da elevação pela option declarada.
- `shared/ops/maintenance.ts` e `shared/commands/maintenance.ts`: plano do `self uninstall`.
- `shared/tui/screens.ts`, `shared/tui/home.ts`, `shared/core/config/settings.ts`: telas e abas por edição.
- `shared/commands/auto.ts`, `platforms/native/index.ts`: options do macOS.
- `shared/commands/mcp-install.ts`, `shared/core/cli/commands.ts`, `shared/core/tui/keys.ts`.

#### Migrations

- Não aplicável: não há banco.

#### Models

- Objetos `Command` com `options` e `exitCodes` declarados.

#### Controllers e casos de uso

- Commands do registry e tools do MCP de cada edição.

#### Views e experiência

- Ajuda da raiz do Windows e Home da TUI da WSL.

#### Queries e repositórios

- `LOCALAPPDATA` e PATH do usuário no Windows.

#### Jobs e processamento assíncrono

- A remoção da pasta no Windows roda três segundos depois de o binário sair.

#### Estrutura de arquivos

```text
specs/completed/0027-native-editions-inherited-defects/
  spec.md
shared/mcp/tools.ts  shared/commands/elevation.ts  shared/commands/mcp-install.ts
shared/commands/auto.ts  shared/ops/maintenance.ts  shared/tui/screens.ts
shared/core/tui/keys.ts  platforms/native/index.ts
shared/tests/native-editions-defects.test.ts  shared/tests/tui-virtual.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Tool do MCP | nome | schema de entrada derivado das options do command | uma por command da edição |
| Tecla global | tecla | descrição | fonte única em `shared/core/tui/keys.ts` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Chamada de escrita no Windows | sem `confirm` | `confirm: true` | executa com `--allow-elevation` | sem confirmação só há plano |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A TUI da WSL perde telas e abas que não
  executava; nenhuma tela nova ou layout novo.

#### Stack e convenções de interface

- Não aplicável nesta spec.

#### Telas e responsabilidades

- Não aplicável: as telas restantes da WSL são as da spec 0023.

#### Fluxo de informação e navegação

- Não aplicável.

#### Menus e navegação principal

- Não há menu novo nesta spec; o acesso é a linha de comando, o MCP e as telas existentes.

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

- Não aplicável: nenhuma tarefa desta spec desenha tela; a Home da WSL é
  conferida pelo teste dos cinco módulos.

#### APIs expostas

- Tools `init`, `install` e as genéricas por edição; options de `macos auto`,
  `macos init`, `macos doctor`, `windows list`, `windows self uninstall`;
  argumentos de `mcp install`; valores de `tui.initialTab`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `CLISPEC.md` e os manuais de `platforms/*/docs/`.

#### Eventos e outros contratos

- Declaração de exit codes por command.

### 11. Estratégia TDD

- **Unidade**: registro de tools, options, telas, abas, exit codes e teclas.
- **Integração/contrato**: tools chamadas pelo servidor MCP sem edição na partida.
- **BDD/aceite**: os cenários AC-001 a AC-012 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável; a remoção da pasta no Windows só é confirmada em máquina real.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado nesta conversão e não é registrado como observado; a spec
antiga registra que dez itens reproduziram com teste antes da correção. A
coluna GREEN traz o command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "WSL registers no generic tool whose command it lacks"`: 1 pass, 0 fail | T017 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "init exposes user, ssh_key and nopasswd only where\|install on Windows only maps what the Windows install declares\|the description of init is in English"`: 3 pass, 0 fail | T017 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "a call that names an edition without the command or the option is refused"`: 1 pass, 0 fail | T017 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "install and init without confirm return the plan with the elevation notice\|the TUI adds --allow-elevation to a confirmed action"`: 2 pass, 0 fail | T017 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "the install folder of install\.ps1 is found from LOCALAPPDATA\|the plan removes the folder and its PATH entry"`: 2 pass, 0 fail | T017 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "list no longer registers --check\|every example of the root help runs a command"`: 2 pass, 0 fail | T017 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/native-editions-defects.test.ts`, `shared/tests/tui-virtual.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts shared/tests/tui-virtual.test.ts -t "the screens inherited from the Linux stack leave the WSL TUI\|the Home of the WSL edition has only its five modules"`: 2 pass, 0 fail | T017 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "--tab and tui\.initialTab of the WSL edition accept only its tabs"`: 1 pass, 0 fail | T017 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "auto no longer registers the Swarm and account options\|the native init and doctor no longer register --yes"`: 2 pass, 0 fail | T017 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "registers the server with the active edition in the arguments"`: 1 pass, 0 fail | T017 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "11 and 12 are declared by every command\|list of the catalog editions no longer declares 3 and 6"`: 2 pass, 0 fail | T017 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/native-editions-defects.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-editions-defects.test.ts -t "is a documented option, not a hidden one\|the global keys come from the TUI and count once"`: 2 pass, 0 fail | T017 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Unidade | `shared/tests/native-editions-defects.test.ts`, `shared/tests/tui-virtual.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Unidade | `shared/tests/native-editions-defects.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0027` (antes com `--allow-draft`) e `specsfy gate findings 0027`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 12, DEC 2; cada US, FR e NFR com três AC ou mais; `gate findings` sem finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0027` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 17 tarefas, 12 TDD, 4 CODE, 1 regressão; 21 de 21 IDs cobertos. As 12 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0027`, `specsfy gate acceptance 0027`, `specsfy gate evidence 0027 --delivery` e `specsfy verify --spec 0027`
- **Achados**:
  - `gate trace`: aprovado, 21 de 21 IDs cobertos em 2 arquivos de teste, com 21 linhas de marcador `// SPECSFY: SPEC-0027 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 12 de 12 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T013 a T016 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T017): `bun test shared/tests/native-editions-defects.test.ts shared/tests/tui-virtual.test.ts`: 57 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0027`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED nesta conversão. As tarefas `[CODE]`
registram o código entregue em `v2.0.0-dev.49`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar o caso de AC-001 em shared/tests/native-editions-defects.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "WSL registers no generic tool whose command it lacks, and list and check carry only what the commands accept".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre o registro da WSL.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/native-editions-defects.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes dos campos da tool `init`, do mapa da tool `install` no Windows e da descrição em inglês.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os campos das duas tools.

- [x] T003 [TEST] [TDD] [US-001] Registrar o caso de AC-003 em shared/tests/native-editions-defects.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "without an edition at startup, a call that names an edition without the command or the option is refused before the CLI".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre a recusa antes do CLI.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/native-editions-defects.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes da elevação nas tools `install` e `init` e na ação confirmada da TUI.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem MCP e TUI.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/native-editions-defects.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the install folder of install.ps1 is found from LOCALAPPDATA" e "the plan removes the folder and its PATH entry, and drops the state without rm".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: A remoção real da pasta só é confirmada num Windows; registrado na seção 16.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/native-editions-defects.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "list no longer registers --check, which it ignored" e "every example of the root help runs a command, category and item of the edition".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o list e a ajuda.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/native-editions-defects.test.ts e shared/tests/tui-virtual.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the screens inherited from the Linux stack leave the WSL TUI; its own screens stay" e "the Home of the WSL edition has only its five modules".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste; a Home é conferida pelo próprio caso.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o registro e a Home.

- [x] T008 [TEST] [TDD] [US-003] Registrar o caso de AC-008 em shared/tests/native-editions-defects.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "--tab and tui.initialTab of the WSL edition accept only its tabs".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre a option e a setting.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/native-editions-defects.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "auto no longer registers the Swarm and account options on macOS" e "the native init and doctor no longer register --yes, which they never read".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os três commands.

- [x] T010 [TEST] [TDD] [US-004] Registrar o caso de AC-010 em shared/tests/native-editions-defects.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "registers the server with the active edition in the arguments".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: A descrição longa de `mcp` ainda mostra o bloco sem edição; registrado em R-004.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/native-editions-defects.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "11 and 12 are declared by every command the startup check can refuse" e "list of the catalog editions no longer declares 3 and 6".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as duas declarações.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/native-editions-defects.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "is a documented option, not a hidden one" e "the global keys come from the TUI and count once".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O item das teclas não reproduziu como contagem dupla (R-002).

#### Fase 2 — US-001 Ver no MCP só o que a edição executa (P1)

**Objetivo**: tools por edição.
**Teste independente**: `bun test shared/tests/native-editions-defects.test.ts`: 20 pass, 0 fail.

- [x] T013 [CODE] [US-001] Implementar as tools por edição em shared/mcp/tools.ts e shared/core/cli/lookup.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.49`.
  - [x] **EXECUTE**: Código existente: registro das tools a partir dos commands da edição e recusa antes do CLI.
  - [x] **VERIFY**: `bun test shared/tests/native-editions-defects.test.ts`: 20 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: servidor MCP sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/mcp/tools.ts","shared/core/cli/lookup.ts"],"commands":[{"run":"bun test shared/tests/native-editions-defects.test.ts","exit":0}]} -->

#### Fase 3 — US-002 Usar o Windows sem caminhos quebrados (P1)

**Objetivo**: elevação, desinstalação, list e ajuda.
**Teste independente**: `bun test shared/tests/native-editions-defects.test.ts`: 20 pass, 0 fail.

- [x] T014 [CODE] [US-002] Implementar a elevação em shared/commands/elevation.ts, a desinstalação em shared/ops/maintenance.ts e a ajuda em shared/core/cli/commands.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006.
  - [x] **EXECUTE**: Código existente: gatilho pela option declarada, plano do `self uninstall` com a pasta do `install.ps1`, `list` sem `--check` e exemplos da raiz.
  - [x] **VERIFY**: `bun test shared/tests/native-editions-defects.test.ts`: 20 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: CLI e MCP sem tela nova.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/commands/elevation.ts","shared/ops/maintenance.ts","shared/core/cli/commands.ts"],"commands":[{"run":"bun test shared/tests/native-editions-defects.test.ts","exit":0}]} -->

#### Fase 4 — US-003 Ter na WSL e no macOS só telas e options que funcionam (P2)

**Objetivo**: telas, abas e options.
**Teste independente**: `bun test shared/tests/tui-virtual.test.ts`: 37 pass, 0 fail.

- [x] T015 [CODE] [US-003] Implementar as telas da WSL em shared/tui/screens.ts e shared/core/config/settings.ts e as options do macOS em shared/commands/auto.ts e platforms/native/index.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009.
  - [x] **EXECUTE**: Código existente: telas e abas por edição, `auto` sem Swarm no macOS e `init` e `doctor` nativos sem `--yes`.
  - [x] **VERIFY**: `bun test shared/tests/native-editions-defects.test.ts`: 20 pass, 0 fail; `bun test shared/tests/tui-virtual.test.ts`: 37 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: telas removidas, sem layout novo; os quadros de referência de `tui-virtual.test.ts` seguem verdes.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/tui/screens.ts","shared/core/config/settings.ts","shared/commands/auto.ts","platforms/native/index.ts"],"commands":[{"run":"bun test shared/tests/native-editions-defects.test.ts","exit":0},{"run":"bun test shared/tests/tui-virtual.test.ts","exit":0}]} -->

#### Fase 5 — US-004 Contar com contratos declarados (P2)

**Objetivo**: `mcp install`, exit codes, option documentada e teclas.
**Teste independente**: `bun test shared/tests/native-editions-defects.test.ts`: 20 pass, 0 fail.

- [x] T016 [CODE] [US-004] Implementar os contratos em shared/commands/mcp-install.ts, shared/startup.ts e shared/core/tui/keys.ts — Refs: US-004, FR-004, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011 e T012.
  - [x] **EXECUTE**: Código existente: argumentos com a edição, declarações de 11 e 12, `--skip-network-check` pública e teclas globais com fonte única.
  - [x] **VERIFY**: `bun test shared/tests/native-editions-defects.test.ts`: 20 pass, 0 fail; `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.
  - [x] **VISUAL**: Não aplicável: contrato de CLI sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-004","FR-004","AC-010","AC-011","AC-012"],"files":["shared/commands/mcp-install.ts","shared/startup.ts","shared/core/tui/keys.ts"],"commands":[{"run":"bun test shared/tests/native-editions-defects.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase final — Qualidade

- [x] T017 [TEST] Executar a regressão de shared/tests/native-editions-defects.test.ts e shared/tests/tui-virtual.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T013, T014, T015, T016
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/native-editions-defects.test.ts shared/tests/tui-virtual.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec desenha tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013–T016 → T017.
- Tarefas paralelas: T001 a T012 são independentes.
- Estratégia de MVP: US-001 e US-002.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0023 (edições nativas), 0025 (manuais) e 0026 (edição `linux`).

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0027 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/tui-virtual.test.ts` também prova a spec 0023 → os IDs se
  repetem entre as duas; o marcador leva o número da spec.
- A remoção da pasta no Windows, a elevação real e a TUI da WSL num Windows
  real não foram exercitadas nesta conversão.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado.
- **DEC-002**: onde havia duas saídas, deixar de registrar a option (`windows
  list --check`, `--yes` do kit nativo) em vez de criar comportamento novo; o
  gatilho da elevação é a option declarada, e por isso vale também no macOS.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:19:38.188Z: 1 → 4. Retroativo: dez defeitos herdados corrigidos em MCP, TUI, options e exit codes das edições nativas; 12 cenários conferidos em testes existentes.
