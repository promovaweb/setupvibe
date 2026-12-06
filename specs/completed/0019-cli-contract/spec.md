# Especificação integrada: Contrato do CLI: options obrigatórias, exit codes declarados e doctor --dry-run sem gravar

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0019 |
| Slug | 0019-cli-contract |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-06T19:27:14.703Z |
| Effort rationale | Retroativo: options obrigatórias, exit codes declarados, --external por edição e doctor --dry-run sem gravar; 9 cenários conferidos em testes existentes. |
| ClickUp Task | <https://app.clickup.com/t/17tr6jhe084> |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é o contrato do CLI: parser, ajuda, referência embutida, OpenCLI e exit codes. |
| Spec retroativa | Sim. Converte `specs/0019-cli-contract.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Ao escrever a referência de todos os commands, apareceram diferenças entre o
que a ajuda dizia e o que o binário fazia: option que o command exigia sem
declarar, exit code devolvido sem constar na ajuda, `--external` oferecido
onde o mise global pertence à distribuição e uma simulação de reparo que
gravava estado.

#### Resultado desejado

As options declaram `required` e o parser recusa a falta com 2; ajuda,
`--skill reference` e `--opencli` marcam a exigência. Cada command declara os
exit codes que devolve, a Omarchy não oferece `--external` e
`doctor --fix --dry-run` só mostra o plano.

#### Métricas de sucesso

- `setupvibe remote tailscale serve add` sem `--port` sai com 2 e a ajuda
  mostra `add --port <porta> [options]`.
- Os subcommands de `tailscale` publicam os exit codes que devolvem.
- `doctor --fix --dry-run` num HOME vazio sai com 0 e não cria arquivo.
- Os testes de `shared/tests/cli-contracts.test.ts`,
  `shared/tests/core/parser.test.ts`, `shared/tests/core/cli.test.ts`,
  `shared/tests/docs-coverage.test.ts` e `shared/tests/maintenance.test.ts`
  passam com 0 falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0019 entregou → o campo `required` nas
  options com recusa pelo parser, exit codes declarados em `init`, `install`,
  `remove`, `update`, `config import`, `shell apply`, `security apply`,
  `security remove`, `self uninstall`, `doctor`, `credentials` e nos commands
  `tailscale`, `--external` fora da Omarchy, `doctor --fix --dry-run` sem
  gravação e os manuais `cli.md` e `exit-codes.md`; entregue em
  `v2.0.0-dev.39` (`CHANGELOG.md`).
- **R-002**: os exit codes dos commands `tailscale` hoje → `status` 3, 6, 11
  e 12; `netcheck` 5, 11 e 12; `login` 3, 6, 11 e 12; `serve list` 3, 11 e
  12; `serve add` e `serve remove` 3, 7, 11 e 12. Os códigos 11 e 12 vieram
  da checagem de partida da Remote (spec 0027). A spec descreve o atual.
- **R-003**: `--external` hoje → recusado na Omarchy e também no `install`
  da edição `windows`, que só aceita IDs do catálogo (spec 0023, lote 5); a
  edição `wsl` não tem inventário. O teste de hoje cobre as sete edições.
- **R-004**: a declaração de exit codes de cada command → o registro completa
  os códigos comuns (`shared/core/cli/commands.ts`), a ajuda e o OpenCLI os
  mostram e o medidor de cobertura confere cada código no manual de cada
  edição; não há um caso por command para `init`, `install` e os demais.

#### Fontes e contexto consultados

- `specs/0019-cli-contract.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/core/cli/parser.ts`, `shared/core/cli/help.ts`,
  `shared/core/cli/opencli.ts`, `shared/core/skill/index.ts`,
  `shared/core/cli/commands.ts`, `shared/commands/remote-tailscale.ts`,
  `shared/commands/inventory.ts`, `shared/commands/maintenance.ts`.
- Testes: `shared/tests/cli-contracts.test.ts`, `shared/tests/core/parser.test.ts`,
  `shared/tests/core/cli.test.ts`, `shared/tests/docs-coverage.test.ts`,
  `shared/tests/maintenance.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e a receita de conversão retroativa do
  piloto da spec 0001.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: os manuais `cli.md` e `exit-codes.md` das quatro edições da época
  entram como evidência? → **A**: entram pelos manuais de hoje, das sete
  edições, com a cobertura de 100% medida por `bun run docs:coverage`.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Campo `required` nas options, recusa pelo parser e marcação na ajuda, na
  referência embutida e no OpenCLI.
- Exit codes declarados nos commands listados em R-001.
- `--external` fora da Omarchy.
- `doctor --fix --dry-run` sem gravação.

#### Fora de escopo

- Os commands `tailscale` em si (spec 0017).
- O núcleo do parser e a tabela de exit codes (spec 0001).
- Os manuais das sete edições e o medidor de cobertura (spec 0025).

#### Atores

- **Pessoa usuária**: lê a ajuda e recebe a recusa antes de qualquer efeito.
- **Script ou agente**: lê o OpenCLI e trata o exit code sem ler a mensagem.

### 4. Princípios e restrições do projeto

- **PR-001**: a ajuda, a referência embutida, o OpenCLI e os manuais saem da
  mesma definição do command (`CLISPEC.md`).
- **PR-002**: todo command declara os exit codes que pode devolver
  (`AGENTS.md`, skill `setupvibe-docs`).
- **PR-003**: simulação (`--dry-run`) nunca grava (`CLISPEC.md`).

### 5. Histórias de usuário

#### US-001 — Saber o que é obrigatório antes de rodar (P1)

Como pessoa usuária ou agente, quero que a ajuda, a referência e o OpenCLI
marquem as options obrigatórias e que o parser recuse a falta com 2, para não
descobrir a exigência no meio da execução.

**Por que P1**: o contrato do CLI é lido por agentes.
**Teste independente**: `bun test shared/tests/cli-contracts.test.ts shared/tests/core/parser.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Conhecer os exit codes de cada command (P1)

Como script ou agente, quero que cada command declare os exit codes que
devolve e que a ajuda e o manual os listem, para tratar cada falha sem ler a
mensagem.

**Por que P1**: automação depende dos códigos.
**Teste independente**: `bun test shared/tests/cli-contracts.test.ts shared/tests/core/cli.test.ts shared/tests/docs-coverage.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Não receber option nem gravação que a edição não faz (P2)

Como pessoa usuária, quero que a Omarchy não ofereça `--external` e que
`doctor --fix --dry-run` só mostre o plano, para não mexer no que a
distribuição gerencia nem gravar numa simulação.

**Por que P2**: evita efeitos que a pessoa não pediu.
**Teste independente**: `bun test shared/tests/cli-contracts.test.ts shared/tests/maintenance.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Option obrigatória ausente sai com 2

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Options obrigatórias

  Scenario: tailscale serve sem a option
    Given os commands tailscale serve add e tailscale serve remove da edição remote
    When a pessoa chama sem --port ou sem --path
    Then o parser recusa com 2 e aceita a chamada com o valor
```

#### AC-002 — Ajuda, referência e OpenCLI marcam a exigência

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Options obrigatórias

  Scenario: metadados do command
    Given tailscale serve add com --port obrigatória
    When a pessoa pede --help, --skill reference ou --opencli
    Then o pedido não é recusado, a ajuda mostra add --port <porta> [options], a referência diz Required e o OpenCLI marca required só nessa option
```

#### AC-003 — Argumento obrigatório e valor fora da lista saem com 2

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Options obrigatórias

  Scenario: argumento e valor
    Given um command com argumento obrigatório e uma option com valores aceitos
    When a pessoa omite o argumento ou passa um valor fora da lista
    Then o parser recusa com 2
```

#### AC-004 — Subcommands de tailscale publicam seus exit codes

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Exit codes declarados

  Scenario: tailscale
    Given os subcommands status, netcheck, login, serve list, serve add e serve remove
    When o SetupVibe monta a definição de cada um
    Then cada um declara os códigos que devolve, inclusive 5 no netcheck, 6 sem cliente e 7 no Serve
```

#### AC-005 — A ajuda lista os exit codes

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Exit codes declarados

  Scenario: --help
    Given o binário com os commands registrados
    When a pessoa pede --help
    Then a ajuda lista os commands e a tabela de exit codes
```

#### AC-006 — Cada exit code declarado aparece no manual

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Exit codes declarados

  Scenario: manuais das edições
    Given os exit codes declarados por cada command de cada edição
    When o medidor de cobertura lê os manuais em português e inglês
    Then a cobertura é 100% e um código ausente no manual é apontado
```

#### AC-007 — --external só nas edições com ferramentas externas

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Options por edição

  Scenario: install e remove
    Given as edições com inventário
    When a pessoa pede install ou remove com --external
    Then a Omarchy e o install da windows recusam com 2 e não mostram a option, e as demais aceitam
```

#### AC-008 — doctor --fix --dry-run não grava

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Simulação do reparo

  Scenario: HOME vazio e HOME com estado
    Given um HOME vazio e outro com config.json, edition.json e .zshrc
    When a pessoa roda doctor --fix --dry-run
    Then o exit code é 0, o plano aparece em data.steps e nenhum arquivo, conteúdo ou permissão muda
```

#### AC-009 — O reparo planejado aponta o achado seguro

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Simulação do reparo

  Scenario: bloco do shell ausente
    Given o init feito e o bloco do shell ausente
    When o doctor monta os achados
    Then o achado do shell é aviso com o reparo setupvibe shell apply marcado como seguro
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve aceitar `required` na definição de option,
  recusar com 2 a execução sem a option, o argumento obrigatório ausente e o
  valor fora da lista, e marcar a exigência na ajuda, em `--skill reference`
  e em `--opencli`, sem recusar esses pedidos de metadados.
- **FR-002**: O sistema deve declarar em cada command os exit codes que ele
  devolve, inclusive nos subcommands de `tailscale`, e mostrá-los na ajuda,
  no OpenCLI e nos manuais de cada edição.
- **FR-003**: O sistema deve deixar de registrar `--external` em `install` e
  `remove` na Omarchy e fazer `doctor --fix --dry-run` mostrar o plano do
  reparo, em texto ou em `data.steps`, sem gravar nada.

#### Não funcionais

- **NFR-001**: Todo erro de uso sai com 2 (`USAGE`) antes de qualquer efeito.
  **Verificação**: `bun test shared/tests/cli-contracts.test.ts shared/tests/core/parser.test.ts`.

#### Erros e casos-limite

- Option obrigatória ausente → exit code 2 com a option em `details`.
- `--help`, `--skill reference` e `--opencli` sem a option → aceitos.
- `--external` na Omarchy → exit code 2.
- `doctor --fix --dry-run` com arquivos de estado antigos → plano sem gravar.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy;
a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript e zod 4 (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `shared/core/cli/parser.ts`: recusa de option e argumento obrigatórios.
- `shared/core/cli/help.ts`, `shared/core/skill/index.ts`,
  `shared/core/cli/opencli.ts`: ajuda, referência e OpenCLI com `required` e
  exit codes.
- `shared/core/cli/commands.ts`: exit codes comuns completados no registro.
- `shared/commands/remote-tailscale.ts`, `shared/commands/inventory.ts`,
  `shared/commands/maintenance.ts`: declarações por command.

#### Migrations

- Não aplicável: não há banco nem arquivo de estado novo nesta spec.

#### Models

- Tipos TS de definição de option (`required`) e de command (`exitCodes`).

#### Controllers e casos de uso

- Os objetos `Command` com `exitCodes` declarados ao lado do `run`.

#### Views e experiência

- Linha de uso da ajuda, seção de exit codes, referência embutida e OpenCLI.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0019-cli-contract/
  spec.md
shared/core/cli/parser.ts  shared/core/cli/help.ts  shared/core/cli/opencli.ts
shared/core/cli/commands.ts  shared/core/skill/index.ts
shared/commands/remote-tailscale.ts  shared/commands/inventory.ts  shared/commands/maintenance.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Option | nome `--<option>` | `required`, argumento, valores aceitos | pertence a um command |
| Command | caminho na árvore | `exitCodes` declarados e completados | tem options e subcommands |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Execução | option obrigatória ausente | parse | recusada com 2 | nada roda |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o contrato do CLI.

#### Stack e convenções de interface

- Não aplicável nesta spec.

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

- Não aplicável.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera tela.

#### APIs expostas

- CLI: `tailscale serve add` com `--port` obrigatória, `tailscale serve remove`
  com `--path` obrigatória, exit codes declarados nos commands de R-001,
  `install` e `remove` sem `--external` na Omarchy e `doctor --fix --dry-run`.
- OpenCLI: `required` nas options e `exitCodes` nos commands.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/core/cli/opencli.ts` e `shared/core/cli/help.ts`.

#### Eventos e outros contratos

- Documento OpenCLI de `--opencli`.

### 11. Estratégia TDD

- **Unidade**: parser, definição dos commands, achados do doctor.
- **Integração/contrato**: ajuda, referência e OpenCLI montados; `doctor --fix
  --dry-run` por processo; medidor de cobertura dos manuais.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável nesta spec.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/cli-contracts.test.ts` | Não observado (retroativo) | `bun test shared/tests/cli-contracts.test.ts -t "Serve exige a opção"`: 1 pass | T013 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/cli-contracts.test.ts` e `shared/tests/core/cli.test.ts` | Não observado (retroativo) | `bun test shared/tests/cli-contracts.test.ts shared/tests/core/cli.test.ts -t "Serve exige a opção\|opencli returns a valid document"`: 2 pass | T013 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/core/parser.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/parser.test.ts -t "missing required argument\|outside the accepted list"`: 2 pass | T013 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/cli-contracts.test.ts` | Não observado (retroativo) | `bun test shared/tests/cli-contracts.test.ts -t "cada subcomando Tailscale"`: 1 pass | T013 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/core/cli.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/cli.test.ts -t "help lists commands and exit codes"`: 1 pass | T013 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/docs-coverage.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-coverage.test.ts -t "documentation coverage is 100%\|missing exit code"`: 15 pass | T013 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/cli-contracts.test.ts` | Não observado (retroativo) | `bun test shared/tests/cli-contracts.test.ts -t "external apenas"`: 1 pass | T013 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/cli-contracts.test.ts` | Não observado (retroativo) | `bun test shared/tests/cli-contracts.test.ts -t "doctor --fix --dry-run"`: 1 pass | T013 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "a missing shell block is a safe fix"`: 1 pass | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade | `shared/tests/cli-contracts.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade e integração | `shared/tests/cli-contracts.test.ts`, `shared/tests/core/cli.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Unidade | `shared/tests/core/parser.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/cli-contracts.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Integração | `shared/tests/core/cli.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Documentação | `shared/tests/docs-coverage.test.ts` | Passed: 15 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Unidade | `shared/tests/cli-contracts.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Integração | `shared/tests/cli-contracts.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0019` (antes com `--allow-draft`) e `specsfy gate findings 0019`
- **Achados**: nenhum erro; US 3, FR 3, NFR 1, AC 9, DEC 2; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0019` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 16 de 16 IDs cobertos. As 9 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0019`, `specsfy gate acceptance 0019`, `specsfy gate evidence 0019 --delivery` e `specsfy verify --spec 0019`
- **Achados**:
  - `gate trace`: aprovado, 16 de 16 IDs cobertos em 5 arquivos de teste, com 11 linhas de marcador `// SPECSFY: SPEC-0019 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T013): `bun test shared/tests/cli-contracts.test.ts shared/tests/core/cli.test.ts shared/tests/core/parser.test.ts shared/tests/docs-coverage.test.ts shared/tests/maintenance.test.ts`: 78 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0019`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.39` e ajustado pelas specs 0023 e 0027, conferido em
2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar o caso de AC-001 em shared/tests/cli-contracts.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "Serve exige a opção no parser, na ajuda, na referência e no OpenCLI", nas chamadas de `parse`.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/cli-contracts.test.ts e shared/tests/core/cli.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "Serve exige a opção no parser, na ajuda, na referência e no OpenCLI", nas conferências da ajuda, da referência e do OpenCLI, e "--opencli returns a valid document".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: AC-001 e AC-002 dividem o caso do Serve; ver a seção 16.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/core/parser.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "rejects a missing required argument" e "rejects a value outside the accepted list".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O arquivo também serve à spec 0001; ver a seção 16.

- [x] T004 [TEST] [TDD] [US-002] Registrar o caso de AC-004 em shared/tests/cli-contracts.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "cada subcomando Tailscale publica seus códigos de saída".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os códigos 11 e 12 vieram da spec 0027; registrado em R-002.

- [x] T005 [TEST] [TDD] [US-002] Registrar o caso de AC-005 em shared/tests/core/cli.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "--help lists commands and exit codes".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Não há um caso por command para `init`, `install` e os demais; ver R-004.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/docs-coverage.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "${id} documentation coverage is 100% (${language})", gerado para as sete edições nos dois idiomas, e "the meter reports repeated examples, a missing exit code and a missing settings value".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 15 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O arquivo também é declarado pela spec 0025; ver a seção 16.

- [x] T007 [TEST] [TDD] [US-003] Registrar o caso de AC-007 em shared/tests/cli-contracts.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "install e remove oferecem --external apenas nas edições com ferramentas externas".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O caso cobre também a recusa da edição `windows`, da spec 0023; registrado em R-003.

- [x] T008 [TEST] [TDD] [US-003] Registrar o caso de AC-008 em shared/tests/cli-contracts.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "doctor --fix --dry-run mostra os reparos sem criar arquivos ou alterar permissões".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre o HOME vazio e o HOME com estado.

- [x] T009 [TEST] [TDD] [US-003] Registrar o caso de AC-009 em shared/tests/maintenance.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "after init, a missing shell block is a safe fix".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O arquivo também serve à spec 0010; ver a seção 16.

#### Fase 2 — US-001 Saber o que é obrigatório antes de rodar (P1)

**Objetivo**: campo `required` e recusa pelo parser.
**Teste independente**: `bun test shared/tests/cli-contracts.test.ts shared/tests/core/parser.test.ts`.

- [x] T010 [CODE] [US-001] Implementar o campo required em shared/core/cli/parser.ts, shared/core/cli/help.ts e shared/core/cli/opencli.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.39`.
  - [x] **EXECUTE**: Código existente: a recusa de option obrigatória no parser, a linha de uso da ajuda, o `Required.` da referência e o `required` do OpenCLI.
  - [x] **VERIFY**: Commands das linhas AC-001, AC-002 e AC-003 da seção 11, juntos no comentário abaixo; `bun run main.ts remote tailscale serve add --help` com `HOME` isolado: exit 0.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/core/cli/parser.ts","shared/core/cli/help.ts","shared/core/cli/opencli.ts","shared/core/skill/index.ts"],"commands":[{"run":"bun test shared/tests/cli-contracts.test.ts shared/tests/core/cli.test.ts shared/tests/core/parser.test.ts -t \"Serve exige a opção|opencli returns a valid document|missing required argument|outside the accepted list\"","exit":0},{"run":"bun run main.ts remote tailscale serve add --help","exit":0}]} -->

#### Fase 3 — US-002 Conhecer os exit codes de cada command (P1)

**Objetivo**: exit codes declarados.
**Teste independente**: `bun test shared/tests/cli-contracts.test.ts shared/tests/core/cli.test.ts shared/tests/docs-coverage.test.ts`.

- [x] T011 [CODE] [US-002] Implementar os exit codes declarados em shared/core/cli/commands.ts e shared/commands/remote-tailscale.ts — Refs: US-002, FR-002, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006.
  - [x] **EXECUTE**: Código existente: `exitCodes` ao lado do `run` de cada command e a conclusão dos códigos comuns no registro.
  - [x] **VERIFY**: Commands das linhas AC-004, AC-005 e AC-006 da seção 11, juntos no comentário abaixo; `bun run docs:coverage`: 100% em todas as edições e idiomas.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","AC-004","AC-005","AC-006"],"files":["shared/core/cli/commands.ts","shared/commands/remote-tailscale.ts","shared/core/cli/help.ts"],"commands":[{"run":"bun test shared/tests/cli-contracts.test.ts shared/tests/core/cli.test.ts shared/tests/docs-coverage.test.ts -t \"cada subcomando Tailscale|help lists commands and exit codes|documentation coverage is 100%|missing exit code\"","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase 4 — US-003 Não receber option nem gravação que a edição não faz (P2)

**Objetivo**: `--external` fora da Omarchy e `doctor --fix --dry-run` sem gravação.
**Teste independente**: `bun test shared/tests/cli-contracts.test.ts shared/tests/maintenance.test.ts`.

- [x] T012 [CODE] [US-003] Implementar o recorte de options e a simulação do reparo em shared/commands/inventory.ts e shared/commands/maintenance.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009.
  - [x] **EXECUTE**: Código existente: `--external` registrado só nas edições com ferramentas externas e o plano do `doctor --fix --dry-run`.
  - [x] **VERIFY**: Commands das linhas AC-007, AC-008 e AC-009 da seção 11, juntos no comentário abaixo.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/commands/inventory.ts","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/cli-contracts.test.ts shared/tests/maintenance.test.ts -t \"external apenas|doctor --fix --dry-run|a missing shell block is a safe fix\"","exit":0}]} -->

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/cli-contracts.test.ts, shared/tests/core/parser.test.ts, shared/tests/core/cli.test.ts, shared/tests/docs-coverage.test.ts e shared/tests/maintenance.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: Rodar as cinco suítes e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010–T012 → T013.
- Tarefas paralelas: T001 a T009 são independentes; T010 a T012 tocam
  arquivos diferentes, salvo `shared/core/cli/help.ts` em T010 e T011.
- Estratégia de MVP: US-001, que fecha o contrato lido por agentes.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 e o núcleo do CLI de `shared/core/cli/`.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0019 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/core/parser.test.ts` e `shared/tests/core/cli.test.ts` servem
  à spec 0001, `shared/tests/docs-coverage.test.ts` à spec 0025 e
  `shared/tests/maintenance.test.ts` à spec 0010 → como o `gate trace` conta
  IDs sem o número da spec, marcadores de outra spec nesses arquivos contam
  para esta.
- Não há um caso por command para os exit codes de `init`, `install` e os
  demais de R-001; a cobertura vem do registro, da ajuda e do medidor dos
  manuais (R-004).

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto
  antigo deixaria a spec falsa.
- **DEC-002**: os manuais `cli.md` e `exit-codes.md` desta entrega contam pela
  cobertura de hoje das sete edições — as quatro edições da época foram
  substituídas pelas specs 0023 e 0026.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:27:14.703Z: 1 → 3. Retroativo: options obrigatórias, exit codes declarados, --external por edição e doctor --dry-run sem gravar; 9 cenários conferidos em testes existentes.
