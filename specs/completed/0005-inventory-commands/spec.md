# Especificação integrada: Commands do inventário: install, remove, update e check

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0005 |
| Slug | 0005-inventory-commands |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:17:40.539Z |
| Effort rationale | Retroativo: install, remove, update, check e métodos de instalação por sistema; 12 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é CLI (`install`, `remove`, `update` e `check`); as ações da tela do inventário pertencem à spec 0007. |
| Spec retroativa | Sim. Converte `specs/0005-inventory-commands.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Depois da primeira instalação, o SetupVibe 1 não tinha como acrescentar um item, tirar outro, acompanhar uma versão nova fixada ou conferir que a máquina continuava igual ao declarado: a única opção era rodar o script inteiro de novo.

#### Resultado desejado

Os commands `install`, `remove`, `update` e `check` operam item a item sobre o inventário: instalam com as dependências e pulam o que já passa na conferência, removem só o que o SetupVibe instala no espaço do usuário salvo pedido explícito, atualizam o que mudou de versão e conferem cada item com a saída e o esperado. Cada método do inventário vira passos por sistema.

#### Métricas de sucesso

- `setupvibe <edição> install <item> --dry-run` mostra o plano com as dependências.
- Os testes de `shared/tests/inventory-ops.test.ts` passam com 0 falhas.
- Um passo que falha numa execução real termina com o exit code 10 (`PARTIAL`).

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0005 entregou → `install` idempotente com `--force` e `--external`, `remove` com recusa por dependente e confirmação, `update` para versão fixada que mudou e `check` com saída e esperado; entregue em `v2.0.0-dev.2`, `dev.4`, `dev.14` e `dev.25` (`CHANGELOG.md`).
- **R-002**: onde ficam os métodos de instalação → `shared/install/methods.ts`, citado no Design da spec antiga, com os casos no arquivo `shared/tests/init-security.test.ts` (describe `install methods`); esta spec os assume, e a spec 0003 fica com o init.
- **R-003**: o que não tem caso de unidade → a preservação da cópia de outro gerenciador no `install` e o exit code 6 da ferramenta desconhecida do mise; o `otherManagerPath` é provado pelos testes das specs 0002 e 0017, e o contêiner Debian 13 da dev.4 provou o fluxo completo sem nova execução nesta conversão.

#### Fontes e contexto consultados

- `specs/0005-inventory-commands.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/commands/inventory.ts`, `shared/commands/check.ts`, `shared/ops/inventory-ops.ts`, `shared/ops/other-manager.ts`, `shared/install/methods.ts`.
- Testes: `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts`, `shared/tests/init-security.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `CLISPEC.md`, `V2.md` e o `CHANGELOG.md` do projeto.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o atual, conferido no código e nos testes em 2026-12-06; as mudanças posteriores ficam nos researchs e nas decisões.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Command `install` com `<items>...`, `--external`, `--force`, `--dry-run`, `--confirm-security`, `--verbose`, `--cache-dir` e `--ca-file`.
- Command `remove` com `--include-native`, `--force`, `--yes`, `--external` e `--dry-run`.
- Commands `update` e `check`.
- Métodos de instalação por sistema em `shared/install/methods.ts`.

#### Fora de escopo

- O inventário e o command `list` (spec 0002).
- O `init`, pré-requisito do `install` (spec 0003), e o `auto` (spec 0004).
- As ações de instalar e remover na TUI (spec 0007) e no MCP (spec 0008).

#### Atores

- **Pessoa usuária**: acrescenta, remove, atualiza e confere itens.
- **Script ou agente**: chama os commands com `--json` e lê o exit code.

### 4. Princípios e restrições do projeto

- **PR-001**: o SetupVibe remove só o que instalou no espaço do usuário; pacote do sistema exige pedido explícito (`V2.md`).
- **PR-002**: toda instalação usa a versão fixada do inventário e é conferida depois (`CLISPEC.md`).
- **PR-003**: cópia de outro gerenciador é preservada e avisada.

### 5. Histórias de usuário

#### US-001 — Instalar itens e ferramentas externas (P1)

Como pessoa usuária, quero `install <itens>` com as dependências, pulando o que já passa na conferência, e `install --external` para uma ferramenta do mise fora do inventário, para acrescentar o que falta sem rodar tudo de novo.

**Por que P1**: é a operação mais comum depois do init.
**Teste independente**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Remover itens com segurança (P1)

Como pessoa usuária, quero `remove` que tira só o que o SetupVibe instalou no meu espaço, recusa item do qual outro depende e pede confirmação, para limpar a máquina sem quebrar o resto.

**Por que P1**: uma remoção errada derruba outras ferramentas.
**Teste independente**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Atualizar e conferir os itens (P2)

Como pessoa usuária, quero `update` para os itens cuja versão fixada mudou e `check` com a saída e o esperado de cada item, para manter a máquina igual ao declarado.

**Por que P2**: o inventário muda de versão com o tempo.
**Teste independente**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/init-security.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Traduzir cada método em passos por sistema (P2)

Como mantenedor, quero que cada método do inventário (APT, pacman, Homebrew, WinGet, mise, Git, arquivo conferido, instalador oficial, Composer e gem) vire passos com argv por sistema, para que install e update usem o mesmo caminho em toda edição.

**Por que P2**: todos os commands de instalação passam por aqui.
**Teste independente**: `bun test shared/tests/init-security.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — install puxa os requisitos em ordem

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Command install

  Scenario: instalar itens
    Given itens com requisitos e uma máquina com init feito
    When a pessoa roda install com --dry-run
    Then os requisitos entram antes, o plano usa o mise e um item desconhecido é avisado
```

#### AC-002 — install --external fixa a versão

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Command install

  Scenario: ferramenta fora do inventário
    Given uma ferramenta do mise com ou sem versão
    When a pessoa roda install --external
    Then a especificação é lida e a versão fica fixada em external.json
```

#### AC-003 — install antes do init e passo que falha

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Command install

  Scenario: falha
    Given uma máquina sem init ou um passo que falha na execução real
    When a pessoa roda install ou update
    Then o command recusa antes do init e a execução com passo falho termina com PARTIAL
```

#### AC-004 — Remoção no espaço do usuário

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Command remove

  Scenario: itens do usuário
    Given itens do mise, Git, Composer, gem e npm com escopo
    When o SetupVibe monta o plano de remoção
    Then os itens saem do espaço do usuário e o npm com escopo perde só a versão
```

#### AC-005 — Pacote do sistema e dependente exigem pedido

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-005
Feature: Command remove

  Scenario: remoção recusada
    Given um pacote do sistema, um item do init, um instalador de fornecedor ou um item do qual outro depende
    When a pessoa pede a remoção
    Then o pacote do sistema exige --include-native, os itens do init e de fornecedor são recusados e o dependente bloqueia a remoção
```

#### AC-006 — Confirmação, item desconhecido e item adotado

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Command remove

  Scenario: confirmação
    Given nenhum terminal, um item desconhecido ou um item adotado pelo init
    When a pessoa roda remove
    Then o command pede --yes, recusa o desconhecido e mantém o adotado sem --force
```

#### AC-007 — update lista o que mudou de versão

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Commands update e check

  Scenario: versão fixada nova
    Given uma seleção com a versão antiga de um item
    When a pessoa roda update --dry-run
    Then o item aparece como desatualizado com a versão de origem e a nova
```

#### AC-008 — check confere a saída com o esperado

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Commands update e check

  Scenario: conferência
    Given os itens selecionados e suas expectativas
    When a pessoa roda check
    Then cada item mostra a saída e o esperado por substring, regex ou versão mínima
```

#### AC-009 — Seleção gravada sem duplicar

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Commands update e check

  Scenario: gravação da seleção
    Given itens novos e já presentes na seleção
    When install ou update gravam selection.json
    Then o item com o mesmo id é trocado e a lista fica ordenada
```

#### AC-010 — Pacotes nativos e mise por sistema

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Métodos de instalação

  Scenario: métodos básicos
    Given itens nativos e do mise
    When o SetupVibe monta os passos
    Then o pacote nativo usa o gerenciador do sistema, o mise fixa a versão do inventário e itens pré-instalados ou sem suporte não têm passo
```

#### AC-011 — Repositório, Git e downloads conferidos

**Cobre**: US-004, FR-004, NFR-001

```gherkin
@US-004 @FR-004 @NFR-001 @AC-011
Feature: Métodos de instalação

  Scenario: métodos com fonte externa
    Given itens com repositório APT, commit Git, arquivo ou instalador
    When o SetupVibe monta os passos
    Then o repositório entra antes com a chave fixada, o Git usa o commit fixado e arquivo e instalador são downloads conferidos
```

#### AC-012 — WinGet e base Ubuntu do Mint

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Métodos de instalação

  Scenario: casos de sistema
    Given itens do WinGet e o Docker no Linux Mint
    When o SetupVibe monta os passos
    Then o WinGet pula o que já está instalado e o Mint usa a base Ubuntu no repositório do Docker
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O command `install <itens>` deve instalar os itens e os requisitos em ordem, pular o que já passa na conferência salvo `--force`, recusar antes do init, fixar em `external.json` a ferramenta de `--external <tool[@version]>` e terminar com 10 (`PARTIAL`) quando um passo falha.
- **FR-002**: O command `remove` deve remover o que o SetupVibe instala no espaço do usuário, exigir `--include-native` para pacote do sistema, recusar itens do init, pré-instalados e de fornecedor, recusar item com dependente selecionado salvo `--force` e pedir confirmação ou `--yes`.
- **FR-003**: O command `update` deve atualizar os itens selecionados cuja versão fixada mudou, e o command `check` deve rodar a conferência de cada item e mostrar a saída e o esperado.
- **FR-004**: O sistema deve traduzir cada método do inventário (APT, pacman, Homebrew, WinGet, mise, Git, arquivo conferido, instalador oficial, Composer e gem) em passos com argv por sistema em `shared/install/methods.ts`.

#### Não funcionais

- **NFR-001**: Nenhuma operação muda a máquina fora do que foi pedido: pacote do sistema só com `--include-native`, download só conferido, repositório só com a chave fixada e falha parcial sempre informada pelo exit code. **Verificação**: casos de remoção, de métodos e de execução em `shared/tests/inventory-ops.test.ts`, `shared/tests/init-security.test.ts` e `shared/tests/commands.test.ts`.

#### Erros e casos-limite

- install antes do init → recusado.
- Passo ou conferência que falha → exit code 10 (`PARTIAL`).
- Ferramenta desconhecida do mise → exit code 6.
- Item desconhecido no remove → recusado; sem terminal e sem `--yes` → pede confirmação.
- Cópia instalada por outro gerenciador → preservada, com o caminho no aviso.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy;
a conversão seguiu as skills `termfy-*` e `setupvibe-v2-dev` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript, OpenTUI 0.9.9, zod 4 e o SDK do MCP
  (`package.json`). Testes com `bun test`; validação com `bun run validate`.

#### Arquitetura e módulos

- `shared/ops/inventory-ops.ts`: seleção, dependentes, remoção, atualização e apps externos.
- `shared/install/methods.ts`: métodos de instalação em passos.
- `shared/ops/other-manager.ts`: detecção da cópia fora das pastas do mise.
- Commands em `shared/commands/inventory.ts` e `shared/commands/check.ts`.

#### Migrations

- Não aplicável: não há banco. `external.json` é um arquivo de estado com schema da spec 0001.

#### Models

- Tipos `SelectedItem`, `ExternalApp` e `RemovePlan` de `shared/ops/inventory-ops.ts`; schemas zod de `selection.json` e `external.json` em `shared/state/schemas.ts`.

#### Controllers e casos de uso

- Objetos `Command` de `install`, `remove` e `update` em `shared/commands/inventory.ts` e de `check` em `shared/commands/check.ts`.

#### Views e experiência

- Plano em texto no `--dry-run`, saída e esperado no `check` e envelope JSON.

#### Queries e repositórios

- Leitura do inventário, de `selection.json` e `external.json`, e dos caminhos do mise e do sistema.

#### Jobs e processamento assíncrono

- Não aplicável: os commands rodam no processo que a pessoa chamou.

#### Estrutura de arquivos

```text
specs/completed/0005-inventory-commands/
  spec.md
shared/
  ops/inventory-ops.ts  ops/other-manager.ts  install/methods.ts
  commands/inventory.ts  commands/check.ts
  tests/inventory-ops.test.ts  tests/commands.test.ts  tests/init-security.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Seleção da máquina | `selection.json` | itens com a versão instalada, ordenados por id | um por edição |
| App externo | `external.json` | ferramenta do mise e versão fixada | fora do inventário |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Item selecionado | instalado | versão fixada muda | desatualizado | update leva à versão nova |
| Item selecionado | instalado | remove | fora da seleção | dependente bloqueia sem --force |

#### Migração e retenção

- Não aplicável: a spec não muda o formato de arquivo de estado.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é CLI (`install`, `remove`, `update` e `check`); as ações da tela do inventário pertencem à spec 0007.

#### Stack e convenções de interface

- Não aplicável nesta spec: as telas da TUI pertencem à spec 0007.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe <edição> <command>` diretamente.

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

- CLI: `install <items>... [--external] [--force] [--dry-run] [--confirm-security] [--verbose] [--cache-dir <dir>] [--ca-file <file>]`.
- CLI: `remove <items>... [--include-native] [--force] [--yes] [--external] [--dry-run]`.
- CLI: `update [--dry-run]` e `check`.

#### APIs externas utilizadas

- Gerenciadores de pacote do sistema, mise, Git e downloads conferidos por checksum, na máquina real.

#### Documentação das APIs consultadas

- `shared/install/methods.ts` e `shared/inventory.schema.json`.

#### Eventos e outros contratos

- Log NDJSON de cada passo, do núcleo da spec 0001.

### 11. Estratégia TDD

- **Unidade**: seleção, dependentes, remoção, apps externos, status e métodos de instalação.
- **Integração/contrato**: commands em contexto simulado em `shared/tests/commands.test.ts`.
- **BDD/aceite**: os cenários AC-001 a AC-012 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- - **E2E**: o contêiner Debian 13 da dev.4 (`install go`, `check go`, `update`, `--external hyperfine`) não foi repetido nesta conversão.
- - **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts -t "install <items> pulls requirements in order\|install --dry-run plans the mise install and warns about unknown items"`: 2 pass, 0 fail | T017 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/inventory-ops.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts -t "tool specs\|external installs pin the version"`: 2 pass, 0 fail | T017 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts -t "install refuses to run before init\|install and update refuse before init\|a real run logs each step and returns PARTIAL when one fails"`: 3 pass, 0 fail | T017 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/inventory-ops.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts -t "mise, Git, Composer and gem items are removed in the user's space\|scoped npm tools lose only the version"`: 2 pass, 0 fail | T017 |
| US-002, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/inventory-ops.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts -t "system packages need --include-native\|init items, preinstalled items and vendor installers are refused\|dependents block removal"`: 3 pass, 0 fail | T017 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts -t "remove asks for --yes when there is no terminal\|remove refuses unknown items\|remove keeps adopted items without --force and plans the rest\|install --dry-run plans the mise install and warns about unknown items"`: 4 pass, 0 fail | T017 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts -t "outdated items are those whose inventory version changed\|update --dry-run lists outdated items\|install --dry-run plans the mise install and warns about unknown items"`: 3 pass, 0 fail | T017 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/commands.test.ts`, `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/commands.test.ts shared/tests/init-security.test.ts -t "check reports the selected items\|verify expectations: substring, regex and minimum\|install --dry-run plans the mise install and warns about unknown items"`: 3 pass, 0 fail | T017 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/inventory-ops.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts -t "merge replaces items with the same id and keeps the list sorted"`: 1 pass, 0 fail | T017 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "native packages per system\|mise items pin the inventory version\|preinstalled and unsupported items have no steps"`: 3 pass, 0 fail | T017 |
| US-004, FR-004, NFR-001, AC-011 | AC-011 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "native items with a repository add it first, pinned to the key\|Git items check out the pinned commit, including tmux plugins\|archives and installers are verified downloads, previewed in dry runs"`: 3 pass, 0 fail | T017 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "WinGet items skip what is already installed\|Mint uses its Ubuntu base for the Docker repository"`: 2 pass, 0 fail | T017 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade e command | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/inventory-ops.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Unidade e command | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/inventory-ops.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-005 | Unidade | `shared/tests/inventory-ops.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Unidade e command | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade e command | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade e command | `shared/tests/commands.test.ts`, `shared/tests/init-security.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/inventory-ops.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Unidade | `shared/tests/init-security.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-004, NFR-001 | AC-011 | Unidade | `shared/tests/init-security.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0005` (antes com `--allow-draft`) e `specsfy gate findings 0005`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 12, DEC 3; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0005` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 17 tarefas, 12 TDD, 4 CODE, 1 regressão; 21 de 21 IDs cobertos. As 12 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0005`, `specsfy gate acceptance 0005`, `specsfy gate evidence 0005 --delivery` e `specsfy verify --spec 0005`
- **Achados**:
  - `gate trace`: aprovado, 21 de 21 IDs cobertos em 3 arquivos de teste, com 28 linhas de marcador `// SPECSFY: SPEC-0005 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 12 de 12 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T013 a T016 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T017): `bun test shared/tests/commands.test.ts shared/tests/init-security.test.ts shared/tests/inventory-ops.test.ts`: 108 pass, 1 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0005`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.2`, `dev.4`, `dev.14` e `dev.25`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/inventory-ops.test.ts e shared/tests/commands.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "install `<items>` pulls requirements in order", "install --dry-run plans the mise install and warns about unknown items".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/inventory-ops.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "tool specs", "external installs pin the version".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/inventory-ops.test.ts e shared/tests/commands.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "install refuses to run before init", "install and update refuse before init", "a real run logs each step and returns PARTIAL when one fails".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/inventory-ops.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "mise, Git, Composer and gem items are removed in the user's space", "scoped npm tools lose only the version".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/inventory-ops.test.ts — Refs: AC-005, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "system packages need --include-native", "init items, preinstalled items and vendor installers are refused", "dependents block removal".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/inventory-ops.test.ts e shared/tests/commands.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "remove asks for --yes when there is no terminal", "remove refuses unknown items", "remove keeps adopted items without --force and plans the rest".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O filtro inclui "install --dry-run plans the mise install and warns about unknown items", que grava o estado de init que os casos usam; os casos dependem da ordem do describe.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/inventory-ops.test.ts e shared/tests/commands.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "outdated items are those whose inventory version changed", "update --dry-run lists outdated items".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O filtro inclui "install --dry-run plans the mise install and warns about unknown items", que grava o estado de init que os casos usam; os casos dependem da ordem do describe.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/commands.test.ts e shared/tests/init-security.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "check reports the selected items", "verify expectations: substring, regex and minimum".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O filtro inclui "install --dry-run plans the mise install and warns about unknown items", que grava o estado de init que os casos usam; os casos dependem da ordem do describe.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/inventory-ops.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "merge replaces items with the same id and keeps the list sorted".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T010 [TEST] [TDD] [US-004] Registrar os casos de AC-010 em shared/tests/init-security.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "native packages per system", "mise items pin the inventory version", "preinstalled and unsupported items have no steps".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/init-security.test.ts — Refs: AC-011, US-004, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "native items with a repository add it first, pinned to the key", "Git items check out the pinned commit, including tmux plugins", "archives and installers are verified downloads, previewed in dry runs".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/init-security.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "WinGet items skip what is already installed", "Mint uses its Ubuntu base for the Docker repository".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

#### Fase 2 — US-001 Instalar itens e ferramentas externas (P1)

**Objetivo**: instalação idempotente.
**Teste independente**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts`: 46 pass, 0 fail.

- [x] T013 [CODE] [US-001] Implementar o install em shared/commands/inventory.ts e os apps externos em shared/ops/inventory-ops.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002, T003 e o código entregue.
  - [x] **EXECUTE**: Código existente: o command `install`, `mergeSelection` e o registro em `external.json`.
  - [x] **VERIFY**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts`: 46 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/commands/inventory.ts","shared/ops/inventory-ops.ts"],"commands":[{"run":"bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts","exit":0}]} -->

**Checkpoint**: `install --dry-run` mostra os requisitos antes.

#### Fase 3 — US-002 Remover itens com segurança (P1)

**Objetivo**: remoção segura.
**Teste independente**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts`: 46 pass, 0 fail.

- [x] T014 [CODE] [US-002] Implementar o remove em shared/ops/inventory-ops.ts e shared/commands/inventory.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005, T006 e o código entregue.
  - [x] **EXECUTE**: Código existente: `removePlan`, `dependentsOf`, `dropFromSelection` e o command `remove`.
  - [x] **VERIFY**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts`: 46 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/ops/inventory-ops.ts","shared/commands/inventory.ts"],"commands":[{"run":"bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts","exit":0}]} -->

**Checkpoint**: remove sem terminal pede `--yes`.

#### Fase 4 — US-003 Atualizar e conferir os itens (P2)

**Objetivo**: atualização e conferência.
**Teste independente**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/init-security.test.ts`: 108 pass, 1 skip, 0 fail.

- [x] T015 [CODE] [US-003] Implementar o update em shared/commands/inventory.ts e o check em shared/commands/check.ts — Refs: US-003, FR-003, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008, T009 e o código entregue.
  - [x] **EXECUTE**: Código existente: `outdatedItems`, o command `update` e o `checkCommand`.
  - [x] **VERIFY**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/init-security.test.ts`: 108 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-003","FR-003","AC-007","AC-008","AC-009"],"files":["shared/commands/inventory.ts","shared/commands/check.ts","shared/ops/inventory-ops.ts"],"commands":[{"run":"bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/init-security.test.ts","exit":0}]} -->

**Checkpoint**: `update --dry-run` lista os itens desatualizados.

#### Fase 5 — US-004 Traduzir cada método em passos por sistema (P2)

**Objetivo**: métodos por sistema.
**Teste independente**: `bun test shared/tests/init-security.test.ts`: 62 pass, 1 skip, 0 fail.

- [x] T016 [CODE] [US-004] Implementar os métodos de instalação em shared/install/methods.ts — Refs: US-004, FR-004, NFR-001, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011, T012 e o código entregue.
  - [x] **EXECUTE**: Código existente: `itemSteps`, `nativeInstallCmd`, `aptRepositorySteps`, `miseSteps`, `verifyCmd` e `verifyOutputMatches`.
  - [x] **VERIFY**: `bun test shared/tests/init-security.test.ts`: 62 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-004","FR-004","NFR-001","AC-010","AC-011","AC-012"],"files":["shared/install/methods.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts","exit":0}]} -->

**Checkpoint**: um item com repositório adiciona o repositório antes.

#### Fase final — Qualidade

- [x] T017 [TEST] Executar a regressão de shared/tests/inventory-ops.test.ts, shared/tests/commands.test.ts, shared/tests/init-security.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T013, T014, T015, T016
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/init-security.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013–T016 → T017.
- Tarefas paralelas: T001 a T012 são independentes; T013 a T016 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-004, que instalam os itens.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; specs 0002 (inventário) e 0003 (init).

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0005 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- Os métodos de instalação são testados em `shared/tests/init-security.test.ts`, que também serve às specs 0003, 0004 e 0022 → marcadores com prefixo `SPEC-0005`.
- A preservação da cópia de outro gerenciador e o exit code 6 não têm caso de unidade → regressão neles só aparece no contêiner.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto antigo
  deixaria a spec falsa onde o código mudou depois.
- **DEC-002**: assumir nesta spec os métodos de instalação de `shared/install/methods.ts` — o Design da spec antiga os cita e eles servem a install, update e auto.
- **DEC-003**: registrar sem evidência inventada a preservação da cópia de outro gerenciador e o exit code 6, provados no contêiner da dev.4.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:17:40.539Z: 1 → 4. Retroativo: install, remove, update, check e métodos de instalação por sistema; 12 cenários conferidos em testes existentes.
