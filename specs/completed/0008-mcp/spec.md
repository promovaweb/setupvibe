# Especificação integrada: Servidor MCP e registro nos agentes

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0008 |
| Slug | 0008-mcp |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:28:02.765Z |
| Effort rationale | Retroativo: servidor MCP com tools do núcleo, de leitura e de escrita simulada por padrão e mcp install; 12 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é um servidor MCP por stdio e o command `mcp install`; não há tela. |
| Spec retroativa | Sim. Converte `specs/0008-mcp.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Agentes de código que queriam ler o estado da máquina ou instalar o que faltava precisavam montar commands de shell e interpretar texto, sem simulação por padrão e sem confirmação para o que apaga.

#### Resultado desejado

`setupvibe <edição> mcp` expõe por JSON-RPC em stdio as mesmas operações do CLI: tools do núcleo, tools de leitura e tools de escrita que simulam enquanto `dry_run` não for `false`, com `confirm: true` exigido para remoção e migração reais, além de resources e do prompt `operate`. `mcp install` registra o servidor no Claude Code, no Codex e no OpenCode.

#### Métricas de sucesso

- `setupvibe <edição> mcp --list` lista tools, resources e prompts.
- Os testes de `shared/tests/core/mcp.test.ts` e `shared/tests/mcp-tools.test.ts` passam com 0 falhas, com conversa real por stdio.
- Uma chamada de `install` sem `dry_run: false` não muda a máquina.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0008 entregou → commands `mcp` e `mcp install`, as tools do núcleo, as tools de leitura e de escrita, os resources `setupvibe://about`, `setupvibe://exit-codes`, `setupvibe://skill` e `setupvibe://skill/{topic}` e o prompt `operate`; entregue em `v2.0.0-dev.4` e `v2.0.0-dev.25` (`CHANGELOG.md`).
- **R-002**: o que mudou depois → a spec 0016 unificou as edições num binário e toda tool passou a aceitar `edition`, usando a salva quando falta; a spec 0023 acrescentou tools por edição (WSL, QEMU, Omarchy) e a spec 0032 o MCP por HTTP. Esta spec cobre as tools da entrega original e o `edition` por chamada.
- **R-003**: o que não tem caso de unidade → o registro real com `claude mcp get setupvibe`, provado no contêiner Debian 13 da dev.4 e não repetido nesta conversão.

#### Fontes e contexto consultados

- `specs/0008-mcp.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/mcp/tools.ts`, `shared/core/mcp/server.ts`, `shared/core/mcp/prompts.ts`, `shared/core/mcp/tools/`, `shared/core/mcp/resources/`, `shared/commands/mcp-install.ts`.
- Testes: `shared/tests/core/mcp.test.ts`, `shared/tests/mcp-tools.test.ts`, `shared/tests/core/cli.test.ts`, `shared/tests/commands.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `CLISPEC.md` e o SDK do MCP declarado em `package.json`, usado pelos testes como client real.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o atual, conferido no código e nos testes em 2026-12-06; as mudanças posteriores ficam nos researchs e nas decisões.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Commands `mcp` (`--list`) e `mcp install` (`--dry-run`).
- Tools do núcleo `about`, `exit_codes`, `skill`, `config_list`, `config_get` e `credentials_status`.
- Tools de leitura `system`, `list`, `check`, `health`, `doctor`, `report` e `logs`.
- Tools de escrita `install`, `remove`, `update`, `init` e `migrate`, com simulação por padrão.
- Resources `setupvibe://about`, `setupvibe://exit-codes`, `setupvibe://skill` e `setupvibe://skill/{topic}`, e o prompt `operate`.

#### Fora de escopo

- Resources `setupvibe://inventory` e `setupvibe://selection` (spec 0002).
- Tools por edição (spec 0023) e MCP por HTTP (spec 0032).
- Os commands que as tools chamam (specs 0001 a 0005 e 0010).

#### Atores

- **Agente de código**: chama as tools pelo MCP.
- **Pessoa usuária**: registra o servidor nos agentes com `mcp install`.

### 4. Princípios e restrições do projeto

- **PR-001**: o MCP expõe as mesmas operações do CLI, sem caminho paralelo (`CLISPEC.md`).
- **PR-002**: tudo o que altera a máquina simula por padrão, e o que apaga exige confirmação (`V2.md`).
- **PR-003**: credenciais nunca saem pelo MCP.

### 5. Histórias de usuário

#### US-001 — Conectar um agente ao servidor MCP (P1)

Como agente de código, quero um servidor MCP por stdio com as tools do núcleo, os resources e o prompt `operate`, para descobrir o SetupVibe sem ler a documentação à mão.

**Por que P1**: é a porta de entrada dos agentes.
**Teste independente**: `bun test shared/tests/core/mcp.test.ts shared/tests/mcp-tools.test.ts shared/tests/core/cli.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Ler o estado da máquina (P1)

Como agente de código, quero as tools `system`, `list`, `check`, `health`, `doctor`, `report` e `logs`, marcadas como leitura, para entender a máquina antes de agir.

**Por que P1**: o agente lê antes de instalar.
**Teste independente**: `bun test shared/tests/mcp-tools.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Instalar e remover com simulação por padrão (P1)

Como agente de código, quero `install`, `remove`, `update`, `init` e `migrate` que simulam enquanto `dry_run` não for `false` e exigem `confirm: true` para remoção e migração reais, para não mudar a máquina por engano.

**Por que P1**: protege a máquina de uma chamada errada do agente.
**Teste independente**: `bun test shared/tests/mcp-tools.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Registrar o servidor nos agentes (P2)

Como pessoa usuária, quero `mcp install` registrando o servidor no Claude Code, no Codex e no OpenCode, achando os agentes antes de o shell carregar o `PATH` novo, e quero escolher a edição por chamada, para usar o MCP logo depois da instalação.

**Por que P2**: sem registro o agente não acha o servidor.
**Teste independente**: `bun test shared/tests/mcp-tools.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Tools registradas e listadas no catálogo

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Servidor MCP

  Scenario: descoberta
    Given um client MCP conectado por stdio
    When o client lista as tools e pede a skill por tópico
    Then as tools do SetupVibe aparecem registradas e no catálogo e a skill volta pelo tópico
```

#### AC-002 — Resources, prompt e mcp --list

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Servidor MCP

  Scenario: resources e prompt
    Given o servidor MCP do binário
    When o client lê o resource de exit codes e o prompt operate, e a pessoa roda mcp --list
    Then o resource devolve a tabela, o prompt existe e o --list enumera tools, resources e prompts
```

#### AC-003 — credentials_status não expõe valores

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Servidor MCP

  Scenario: credenciais
    Given credenciais gravadas no cofre
    When o client chama credentials_status
    Then a resposta traz o estado sem nenhum valor
```

#### AC-004 — list e filtros das tools de leitura

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Tools de leitura

  Scenario: inventário e filtros
    Given o servidor MCP com um executor simulado
    When o client chama list e as tools de leitura com filtros
    Then list devolve o inventário e os filtros chegam ao CLI
```

#### AC-005 — health e o envelope final

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Tools de leitura

  Scenario: saúde da máquina
    Given uma máquina sem init e uma saída com eventos NDJSON
    When o client chama health
    Then health informa o init pendente com os achados do doctor sem rodar o CLI e o último envelope vence os eventos
```

#### AC-006 — logs recusa execução desconhecida

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Tools de leitura

  Scenario: execuções
    Given execuções gravadas e um id que não existe
    When o client chama logs
    Then logs lista as execuções, recusa o id desconhecido e os resources devolvem JSON
```

#### AC-007 — install e update simulam por padrão

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Tools de escrita

  Scenario: instalação
    Given o servidor MCP antes e depois do init
    When o client chama install ou update sem dry_run
    Then a chamada simula, exige init, passa external com a versão e só força ou executa com force e dry_run false
```

#### AC-008 — Remoção e migração reais exigem confirm

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-008
Feature: Tools de escrita

  Scenario: remoção e migração
    Given uma remoção ou migração com dry_run false
    When o client chama sem confirm: true
    Then a chamada é recusada, a simulação passa sem confirm e a migração confirmada repassa as sobras ao remove
```

#### AC-009 — doctor, report e init rodam o CLI

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-009
Feature: Tools de escrita

  Scenario: init e migrate
    Given o servidor MCP com um executor simulado
    When o client chama doctor, report, init e migrate
    Then as tools rodam o CLI e init e migrate simulam por padrão
```

#### AC-010 — mcp install só nos agentes instalados

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Registro nos agentes

  Scenario: registrar
    Given Claude Code, Codex e OpenCode instalados ou não, com ou sem o servidor já configurado
    When a pessoa roda mcp install
    Then só os agentes instalados ganham passo, o já configurado é pulado e a configuração do OpenCode preserva o resto
```

#### AC-011 — Agentes achados fora do PATH

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Registro nos agentes

  Scenario: PATH ainda antigo
    Given agentes em ~/.local/bin ou nos shims do mise fora do PATH
    When o mcp install procura os agentes e monta o command do servidor
    Then os agentes são achados e o command serve ao binário compilado e ao código-fonte
```

#### AC-012 — Edição salva e edição por chamada

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Registro nos agentes

  Scenario: edition
    Given uma edição salva e chamadas com edition diferente
    When o client chama as tools
    Then sem edition vale a salva e cada chamada com edition fica independente
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O command `mcp` deve servir JSON-RPC por stdio com as tools do núcleo (`about`, `exit_codes`, `skill`, `config_list`, `config_get`, `credentials_status`), os resources `setupvibe://about`, `setupvibe://exit-codes`, `setupvibe://skill` e `setupvibe://skill/{topic}` e o prompt `operate`, e `mcp --list` deve listá-los.
- **FR-002**: O servidor deve oferecer as tools `system`, `list`, `check`, `health`, `doctor`, `report` e `logs`, com efeito `read` e `readOnlyHint`, chamando o CLI por um executor substituível nos testes.
- **FR-003**: O servidor deve oferecer `install` (com `external`), `remove` (com `force` e `external`), `update`, `init` e `migrate`, com efeito `write`, simulando enquanto `dry_run` não for `false` e exigindo `confirm: true` em `remove` e `migrate` reais.
- **FR-004**: O command `mcp install` (`--dry-run`) deve registrar o servidor no Claude Code, no Codex e no OpenCode instalados, achando-os em `~/.local/bin` e nos shims do mise, e toda tool deve aceitar `edition`, usando a salva quando falta.

#### Não funcionais

- **NFR-001**: Nenhuma tool de escrita muda a máquina sem `dry_run: false`, e nenhuma remoção ou migração real roda sem `confirm: true`. **Verificação**: casos de `install`, `update`, `remove`, `init` e `migrate` em `shared/tests/mcp-tools.test.ts`.

#### Erros e casos-limite

- Tool de escrita sem `dry_run: false` → simulação.
- `remove` ou `migrate` real sem `confirm: true` → recusado.
- `install` antes do init → recusado.
- `logs` com id desconhecido → recusado.
- Agente não instalado → nenhum passo para ele no `mcp install`.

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

- `shared/core/mcp/`: servidor, tools do núcleo, resources e o prompt `operate`.
- `shared/mcp/tools.ts`: tools do SetupVibe e o executor do CLI.
- `shared/commands/mcp-install.ts`: registro nos agentes.

#### Migrations

- Não aplicável: não há banco nem mudança de arquivo de estado nesta spec.

#### Models

- Schemas zod dos argumentos das tools em `shared/mcp/tools.ts` e do núcleo em `shared/core/mcp/tools/`.

#### Controllers e casos de uso

- Tools do MCP registradas em `shared/mcp/tools.ts` e `shared/core/mcp/tools/`; command `mcp install` em `shared/commands/mcp-install.ts`.

#### Views e experiência

- Respostas MCP com o envelope JSON do CLI; `mcp --list` em texto ou JSON.

#### Queries e repositórios

- As tools de leitura chamam o CLI do mesmo binário; o `health` lê os achados do doctor sem processo novo.

#### Jobs e processamento assíncrono

- Não aplicável: o servidor responde a cada chamada no processo do `mcp`.

#### Estrutura de arquivos

```text
specs/completed/0008-mcp/
  spec.md
shared/
  core/mcp/server.ts  core/mcp/prompts.ts  core/mcp/tools/  core/mcp/resources/
  mcp/tools.ts  commands/mcp-install.ts
  tests/core/mcp.test.ts  tests/mcp-tools.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Tool MCP | nome da tool | schema dos argumentos, efeito `read` ou `write`, `readOnlyHint` | chama um command do CLI |
| Registro num agente | agente e nome `setupvibe` | command do servidor | um por agente instalado |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Chamada de escrita | simulação | `dry_run: false` | execução real | `remove` e `migrate` exigem `confirm: true` |

#### Migração e retenção

- Não aplicável: a spec não muda o formato de arquivo de estado.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é um servidor MCP por stdio e o command `mcp install`; não há tela.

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

- CLI: `mcp [--list]` e `mcp install [--dry-run]`.
- MCP: tools do núcleo, de leitura e de escrita, os resources `setupvibe://about`, `setupvibe://exit-codes`, `setupvibe://skill` e `setupvibe://skill/{topic}` e o prompt `operate`.

#### APIs externas utilizadas

- Configuração do Claude Code, do Codex e do OpenCode na máquina, alterada só pelo `mcp install`.

#### Documentação das APIs consultadas

- SDK do MCP (`package.json`), `shared/core/mcp/server.ts` e `shared/mcp/tools.ts`.

#### Eventos e outros contratos

- JSON-RPC 2.0 por stdio, no protocolo MCP.

### 11. Estratégia TDD

- **Unidade**: helpers do `mcp install` e do executor.
- **Integração/contrato**: conversa MCP real por stdio com o client do SDK e handlers com executor simulado.
- **BDD/aceite**: os cenários AC-001 a AC-012 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- - **E2E**: o contêiner Debian 13 da dev.4 (`mcp install` duas vezes e `claude mcp get setupvibe`) não foi repetido nesta conversão.
- - **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/core/mcp.test.ts`, `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/mcp.test.ts shared/tests/mcp-tools.test.ts -t "skill by topic\|the SetupVibe tools are registered\|every tool is registered and listed in the catalog"`: 3 pass, 0 fail | T017 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/core/mcp.test.ts`, `shared/tests/core/cli.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/mcp.test.ts shared/tests/core/cli.test.ts -t "reads the exit-codes resource\|operate prompt\|mcp --list enumerates tools, resources and prompts"`: 3 pass, 0 fail | T017 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/core/mcp.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/mcp.test.ts -t "credentials_status does not expose values"`: 1 pass, 0 fail | T017 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "list returns the inventory\|read-only tools pass their filters to the CLI"`: 2 pass, 0 fail | T017 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "health reports pending init\|health returns the doctor findings without running the CLI\|the last envelope wins over NDJSON events"`: 3 pass, 0 fail | T017 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "logs lists the runs and refuses an unknown one; the resources return JSON"`: 1 pass, 0 fail | T017 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "install defaults to a dry run and needs init\|install and update default to a dry run; force and dry_run false are passed\|install with external passes the tool and its version"`: 3 pass, 0 fail | T017 |
| US-003, FR-003, NFR-001, AC-008 | AC-008 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "a real removal needs confirm\|a real removal needs confirm; the dry run does not\|a real migrate needs confirm: true and passes the leftovers to remove"`: 3 pass, 0 fail | T017 |
| US-003, FR-003, NFR-001, AC-009 | AC-009 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "doctor, report and init run the CLI; init and migrate default to a dry run"`: 1 pass, 0 fail | T017 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/mcp-tools.test.ts`, `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts shared/tests/commands.test.ts -t "only installed agents get a step, each skipped when already configured\|OpenCode config keeps other servers and settings\|mcp install --dry-run plans for the agents it finds"`: 3 pass, 0 fail | T017 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "agents are found in ~/\.local/bin even outside PATH\|server command for compiled and source runs"`: 2 pass, 0 fail | T017 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "unified MCP reads the saved edition and keeps per-request overrides independent"`: 1 pass, 0 fail | T017 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração MCP | `shared/tests/core/mcp.test.ts`, `shared/tests/mcp-tools.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Integração MCP | `shared/tests/core/mcp.test.ts`, `shared/tests/core/cli.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Integração MCP | `shared/tests/core/mcp.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Integração MCP | `shared/tests/mcp-tools.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Integração MCP | `shared/tests/mcp-tools.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Integração MCP | `shared/tests/mcp-tools.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Integração MCP | `shared/tests/mcp-tools.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-008 | Integração MCP | `shared/tests/mcp-tools.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-009 | Integração MCP | `shared/tests/mcp-tools.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Unidade e command | `shared/tests/mcp-tools.test.ts`, `shared/tests/commands.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | Unidade | `shared/tests/mcp-tools.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Integração MCP | `shared/tests/mcp-tools.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0008` (antes com `--allow-draft`) e `specsfy gate findings 0008`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 12, DEC 3; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0008` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 17 tarefas, 12 TDD, 4 CODE, 1 regressão; 21 de 21 IDs cobertos. As 12 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0008`, `specsfy gate acceptance 0008`, `specsfy gate evidence 0008 --delivery` e `specsfy verify --spec 0008`
- **Achados**:
  - `gate trace`: aprovado, 21 de 21 IDs cobertos em 4 arquivos de teste, com 26 linhas de marcador `// SPECSFY: SPEC-0008 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 12 de 12 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T013 a T016 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T017): `bun test shared/tests/commands.test.ts shared/tests/core/cli.test.ts shared/tests/core/mcp.test.ts shared/tests/mcp-tools.test.ts`: 69 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0008`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.4` e `v2.0.0-dev.25`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/core/mcp.test.ts e shared/tests/mcp-tools.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "skill by topic", "the SetupVibe tools are registered", "every tool is registered and listed in the catalog".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/core/mcp.test.ts e shared/tests/core/cli.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "reads the exit-codes resource", "operate prompt", "mcp --list enumerates tools, resources and prompts".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/core/mcp.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "credentials_status does not expose values".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/mcp-tools.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "list returns the inventory", "read-only tools pass their filters to the CLI".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/mcp-tools.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "health reports pending init", "health returns the doctor findings without running the CLI", "the last envelope wins over NDJSON events".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/mcp-tools.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "logs lists the runs and refuses an unknown one; the resources return JSON".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/mcp-tools.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "install defaults to a dry run and needs init", "install and update default to a dry run; force and dry_run false are passed", "install with external passes the tool and its version".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/mcp-tools.test.ts — Refs: AC-008, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "a real removal needs confirm", "a real removal needs confirm; the dry run does not", "a real migrate needs confirm: true and passes the leftovers to remove".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/mcp-tools.test.ts — Refs: AC-009, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "doctor, report and init run the CLI; init and migrate default to a dry run".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T010 [TEST] [TDD] [US-004] Registrar os casos de AC-010 em shared/tests/mcp-tools.test.ts e shared/tests/commands.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "only installed agents get a step, each skipped when already configured", "OpenCode config keeps other servers and settings", "mcp install --dry-run plans for the agents it finds".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/mcp-tools.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "agents are found in ~/.local/bin even outside PATH", "server command for compiled and source runs".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/mcp-tools.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "unified MCP reads the saved edition and keeps per-request overrides independent".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

#### Fase 2 — US-001 Conectar um agente ao servidor MCP (P1)

**Objetivo**: servidor MCP com o núcleo.
**Teste independente**: `bun test shared/tests/core/mcp.test.ts shared/tests/mcp-tools.test.ts shared/tests/core/cli.test.ts`: 38 pass, 0 fail.

- [x] T013 [CODE] [US-001] Implementar o servidor em shared/core/mcp/server.ts, as tools do núcleo em shared/core/mcp/tools/base.ts e o prompt em shared/core/mcp/prompts.ts — Refs: US-001, FR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002, T003 e o código entregue.
  - [x] **EXECUTE**: Código existente: o servidor stdio, as tools do núcleo, os resources e o prompt `operate`.
  - [x] **VERIFY**: `bun test shared/tests/core/mcp.test.ts shared/tests/mcp-tools.test.ts shared/tests/core/cli.test.ts`: 38 pass, 0 fail; `HOME=/tmp/claude-1001/s/324436834796/scratchpad/retro-a/svhome bun run linux/src/main.ts linux mcp --list`: exit 0.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","AC-001","AC-002","AC-003"],"files":["shared/core/mcp/server.ts","shared/core/mcp/tools/base.ts","shared/core/mcp/tools/config.ts","shared/core/mcp/resources/base.ts","shared/core/mcp/prompts.ts"],"commands":[{"run":"bun test shared/tests/core/mcp.test.ts shared/tests/mcp-tools.test.ts shared/tests/core/cli.test.ts","exit":0},{"run":"HOME=/tmp/claude-1001/s/324436834796/scratchpad/retro-a/svhome bun run linux/src/main.ts linux mcp --list","exit":0}]} -->

**Checkpoint**: `setupvibe linux mcp --list` lista tools, resources e prompts.

#### Fase 3 — US-002 Ler o estado da máquina (P1)

**Objetivo**: leitura do estado.
**Teste independente**: `bun test shared/tests/mcp-tools.test.ts`: 20 pass, 0 fail.

- [x] T014 [CODE] [US-002] Implementar as tools de leitura em shared/mcp/tools.ts — Refs: US-002, FR-002, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005, T006 e o código entregue.
  - [x] **EXECUTE**: Código existente: as tools `system`, `list`, `check`, `health`, `doctor`, `report` e `logs` com `readOnlyHint`.
  - [x] **VERIFY**: `bun test shared/tests/mcp-tools.test.ts`: 20 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-002","AC-004","AC-005","AC-006"],"files":["shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/mcp-tools.test.ts","exit":0}]} -->

**Checkpoint**: `health` informa o init pendente.

#### Fase 4 — US-003 Instalar e remover com simulação por padrão (P1)

**Objetivo**: escrita com simulação por padrão.
**Teste independente**: `bun test shared/tests/mcp-tools.test.ts`: 20 pass, 0 fail.

- [x] T015 [CODE] [US-003] Implementar as tools de escrita em shared/mcp/tools.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008, T009 e o código entregue.
  - [x] **EXECUTE**: Código existente: as tools `install`, `remove`, `update`, `init` e `migrate` com `dry_run` e `confirm`.
  - [x] **VERIFY**: `bun test shared/tests/mcp-tools.test.ts`: 20 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/mcp-tools.test.ts","exit":0}]} -->

**Checkpoint**: `remove` real sem `confirm` é recusado.

#### Fase 5 — US-004 Registrar o servidor nos agentes (P2)

**Objetivo**: registro nos agentes.
**Teste independente**: `bun test shared/tests/mcp-tools.test.ts shared/tests/commands.test.ts`: 51 pass, 0 fail.

- [x] T016 [CODE] [US-004] Implementar o registro nos agentes em shared/commands/mcp-install.ts — Refs: US-004, FR-004, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011, T012 e o código entregue.
  - [x] **EXECUTE**: Código existente: o command `mcp install`, a busca dos agentes fora do `PATH` e o `edition` por chamada.
  - [x] **VERIFY**: `bun test shared/tests/mcp-tools.test.ts shared/tests/commands.test.ts`: 51 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-004","FR-004","AC-010","AC-011","AC-012"],"files":["shared/commands/mcp-install.ts","shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/mcp-tools.test.ts shared/tests/commands.test.ts","exit":0}]} -->

**Checkpoint**: `mcp install --dry-run` planeja só para os agentes achados.

#### Fase final — Qualidade

- [x] T017 [TEST] Executar a regressão de shared/tests/core/mcp.test.ts, shared/tests/mcp-tools.test.ts, shared/tests/core/cli.test.ts, shared/tests/commands.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T013, T014, T015, T016
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/core/mcp.test.ts shared/tests/mcp-tools.test.ts shared/tests/core/cli.test.ts shared/tests/commands.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013–T016 → T017.
- Tarefas paralelas: T001 a T012 são independentes; T013 a T016 tocam arquivos diferentes.
- Estratégia de MVP: US-001, US-002 e US-003, o servidor com leitura e escrita protegida.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior e o SDK do MCP de `package.json`; Claude Code, Codex e OpenCode só para o `mcp install` real.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0008 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- O caso `logs lists the runs and refuses an unknown one; the resources return JSON` também prova os resources da spec 0002 → marcadores das duas specs no mesmo caso, com prefixo `SPEC-0008`.
- As tools por edição da spec 0023 vivem no mesmo servidor → os casos desta lista cobrem só as tools da entrega original.
- O registro real nos agentes só foi provado em contêiner na dev.4 → a configuração dos agentes pode mudar sem que o `bun test` perceba.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto antigo
  deixaria a spec falsa onde o código mudou depois.
- **DEC-002**: cobrir o `edition` por chamada nesta spec — a spec antiga já descrevia que toda tool aceita `edition`, e o caso atual prova a edição salva e a de cada chamada.
- **DEC-003**: deixar os resources `setupvibe://inventory` e `setupvibe://selection` na spec 0002, que os declarou.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:28:02.765Z: 1 → 4. Retroativo: servidor MCP com tools do núcleo, de leitura e de escrita simulada por padrão e mcp install; 12 cenários conferidos em testes existentes.
