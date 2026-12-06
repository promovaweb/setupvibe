# Especificação integrada: Binário único sobre o Termfy, estado e detecção do sistema

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0001 |
| Slug | 0001-binary-core-state |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-06T18:57:39.910Z |
| Effort rationale | Retroativo: núcleo do binário com detecção, estado e núcleo do Termfy; 15 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é CLI, saída JSON e MCP; as telas da TUI pertencem à spec 0007. |
| Spec retroativa | Sim. Converte `specs/0001-binary-core-state.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe 1 era um conjunto de scripts de shell e PowerShell, sem testes,
sem saída estruturada e sem estado legível por outra ferramenta. Cada script
detectava o sistema do seu jeito e mudava a máquina sem conferir antes se o
sistema, a versão, a arquitetura e a conta eram suportados.

#### Resultado desejado

O SetupVibe 2 é um executável em Bun sobre o núcleo do Termfy, com TUI, CLI e
MCP no mesmo arquivo. Ele detecta o sistema antes de qualquer mudança, guarda o
estado em `~/.setupvibe/` com schemas versionados e responde com exit codes
fixos que scripts e agentes tratam sem ler a mensagem.

#### Métricas de sucesso

- `setupvibe <edição> system --json` devolve sistema, versão, arquitetura, WSL,
  headless, IP público, variante e atualização no envelope `{ ok, command, data }`.
- Os testes de `shared/tests/system.test.ts`, `shared/tests/state.test.ts`,
  `shared/tests/repo.test.ts` e `shared/tests/core/` passam com 0 falhas.
- Nenhum arquivo do código da v2 aponta para `main` ou para tag do SetupVibe 1.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0001 entregou → binário sobre o núcleo do
  Termfy, command `system`, estado com schemas, checagens de partida, exit
  codes do SetupVibe e commands do núcleo; entregue em `v2.0.0-dev.2` e
  `v2.0.0-dev.14` (`CHANGELOG.md`).
- **R-002**: o comportamento atual da recusa de root → mudou depois da spec
  antiga: `rootRefusal` em `shared/startup.ts` libera Windows, a edição
  `server`, os pedidos de metadados e o `init` da edição `remote`; as demais
  edições recusam root com o exit code 12. A spec descreve o comportamento
  atual.
- **R-003**: onde os testes da recusa de root vivem → em
  `shared/tests/edition-dispatch.test.ts` e
  `shared/tests/remote-edition.test.ts`, criados pelas specs 0016 e 0017, que
  também os usam.

#### Fontes e contexto consultados

- `specs/0001-binary-core-state.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/startup.ts`, `shared/repo.ts`, `shared/commands/system.ts`,
  `shared/system/detect.ts`, `shared/state/`, `shared/core/`.
- Testes: `shared/tests/system.test.ts`, `shared/tests/state.test.ts`,
  `shared/tests/repo.test.ts`, `shared/tests/core/`,
  `shared/tests/commands.test.ts`, `shared/tests/edition-dispatch.test.ts`,
  `shared/tests/remote-edition.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e o núcleo do Termfy copiado em
  `shared/core/`, com a documentação embutida por `setupvibe --skill`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o atual, conferido no código e nos testes em 2026-12-06.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Detecção do sistema e command `system`.
- Checagens de partida: sistema fora da lista, root, estado e aviso de
  atualização.
- Arquivos de estado em `~/.setupvibe/`, schemas publicados, log de execução e
  checksums.
- Commands do núcleo do Termfy (`about`, `config`, `credentials`, `docs`,
  `completion`), as settings `output.format`, `output.colors` e
  `telemetry.enabled` e a tabela de exit codes.
- URLs do repositório centralizadas em `shared/repo.ts`, todas da branch `v2`.

#### Fora de escopo

- Inventário, instalação e remoção de itens (specs 0002 e 0005).
- Telas da TUI (spec 0007) e tools do MCP por edição (specs 0008 e 0023).
- Escolha e despacho das sete edições (spec 0016).

#### Atores

- **Pessoa usuária**: roda o binário numa máquina e lê o sistema detectado.
- **Script ou agente**: chama o CLI com `--json` ou o MCP e reage ao exit code.

### 4. Princípios e restrições do projeto

- **PR-001**: um único executável em Bun entrega TUI, CLI e MCP com a mesma
  identidade, configuração, cofre e tabela de exit codes (`CLISPEC.md`).
- **PR-002**: nada muda na máquina antes da checagem do sistema e da conta.
- **PR-003**: toda URL do SetupVibe na v2 aponta para a branch `v2`
  (`V2.md`).

### 5. Histórias de usuário

#### US-001 — Ver o sistema detectado (P1)

Como pessoa usuária, quero ver o sistema, a versão, a arquitetura, o WSL, o
modo headless, o IP público e a variante da máquina, para saber o que o
SetupVibe vai fazer antes de qualquer mudança.

**Por que P1**: toda decisão das edições parte dessa detecção.
**Teste independente**: `bun test shared/tests/system.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Parar antes de mudar uma máquina errada (P1)

Como pessoa usuária, quero que o binário pare antes do plano quando o sistema
não é suportado ou quando rodo como root numa edição que não aceita root, e
que me avise de estado inválido e de versão nova, para não estragar a máquina.

**Por que P1**: protege a máquina antes de qualquer comando com efeito.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts shared/tests/remote-edition.test.ts shared/tests/state.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Guardar o estado de forma segura (P1)

Como script ou agente, quero ler o estado de `~/.setupvibe/` em arquivos
JSON com `schemaVersion`, gravados de forma atômica, com log de execução e
checksums, para retomar e conferir o que o SetupVibe fez.

**Por que P1**: as demais specs gravam e leem esse estado.
**Teste independente**: `bun test shared/tests/state.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Usar os commands do núcleo com exit codes fixos (P2)

Como script ou agente, quero `about`, `config`, `credentials`, `docs` e
`completion` com saída JSON e exit codes fixos, para automatizar o binário sem
ler a mensagem.

**Por que P2**: o núcleo vem do Termfy e sustenta os commands do SetupVibe.
**Teste independente**: `bun test shared/tests/core` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Sistema suportado é detectado e mostrado

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Detecção do sistema

  Scenario: os-release de uma distribuição suportada
    Given um os-release de Ubuntu 24.04, Debian 12, Linux Mint 22 ou Zorin 18
    When o SetupVibe detecta o sistema e roda o command system
    Then o sistema suportado é identificado e o command devolve os campos detectados
```

#### AC-002 — WSL, Omarchy, headless, IP público e variante

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Detecção do sistema

  Scenario: sinais da máquina
    Given variáveis de ambiente, a versão do kernel e os endereços de rede
    When o SetupVibe avalia WSL, Omarchy, sessão gráfica e IP público
    Then marca WSL, Omarchy e headless e escolhe a variante local, remote-headless ou remote-exposed
```

#### AC-003 — Sistema, versão ou arquitetura fora da lista

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Detecção do sistema

  Scenario: sistema não suportado
    Given Fedora, Pop!_OS, Ubuntu 22.04, arm64 numa distribuição só x64 ou macOS na edição server
    When o SetupVibe confere as regras de suporte da edição
    Then devolve o motivo da recusa com o sistema, a versão ou a arquitetura
```

#### AC-004 — Root recusado onde a edição não aceita root

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-004
Feature: Checagens de partida

  Scenario: execução como root
    Given o processo roda como root
    When a pessoa chama install na edição linux, check na omarchy ou auto na server, ou init na remote
    Then linux e omarchy recusam com a mensagem de root e server e o init da remote seguem
```

#### AC-005 — Estado inválido é apontado pelo campo

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Checagens de partida

  Scenario: arquivo de estado fora do schema
    Given config.json ou selection.json com um campo inválido
    When o SetupVibe confere o estado contra os schemas
    Then o problema nomeia o campo e os schemas publicados batem com a fonte zod
```

#### AC-006 — Aviso de versão nova sem travar o command

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Checagens de partida

  Scenario: canal com release mais nova
    Given o manifesto de versões do canal stable ou beta
    When o SetupVibe confere a atualização
    Then informa atualização disponível ou obrigatória, usa o cache recente e segue offline quando a rede falha
```

#### AC-007 — Estado gravado de forma atômica e migrado

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Arquivos de estado

  Scenario: leitura e gravação
    Given um arquivo de estado ausente, atual ou de schema mais antigo
    When o SetupVibe lê e grava o estado
    Then devolve o padrão com o schema atual, grava com schemaVersion por arquivo temporário e migra o antigo com cópia de segurança
```

#### AC-008 — Log de execução sem segredos e checksums

**Cobre**: US-003, FR-003, NFR-002

```gherkin
@US-003 @FR-003 @NFR-002 @AC-008
Feature: Arquivos de estado

  Scenario: log e conferência de arquivos
    Given eventos com tokens e senhas e um arquivo com sua lista de checksums
    When o SetupVibe grava o log e confere o arquivo
    Then o log NDJSON mascara os segredos e o digest confere com a lista
```

#### AC-009 — Arquivo de estado mais novo é recusado

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Arquivos de estado

  Scenario: schema mais novo que o binário
    Given um arquivo de estado com schemaVersion maior que a conhecida
    When o SetupVibe lê o arquivo
    Then recusa a leitura em vez de sobrescrever o arquivo
```

#### AC-010 — Commands do núcleo respondem no envelope

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Núcleo do Termfy

  Scenario: metadados e descoberta
    Given o binário montado sobre o núcleo do Termfy
    When a pessoa chama --version, --help, about --json, completion ou o MCP
    Then recebe a versão, a ajuda com os exit codes, o envelope JSON, o script de completion e a lista de tools
```

#### AC-011 — Configuração e cofre cifrado

**Cobre**: US-004, FR-004, NFR-002

```gherkin
@US-004 @FR-004 @NFR-002 @AC-011
Feature: Núcleo do Termfy

  Scenario: settings e credenciais
    Given uma setting e uma credencial enviada por stdin
    When a pessoa grava, lê, lista e troca a chave do cofre
    Then a setting volta com o tipo certo e a credencial fica cifrada e aparece mascarada
```

#### AC-012 — Falhas saem com exit code fixo e sem vazar conteúdo

**Cobre**: US-004, FR-004, NFR-001, NFR-002

```gherkin
@US-004 @FR-004 @NFR-001 @NFR-002 @AC-012
Feature: Núcleo do Termfy

  Scenario: entrada inválida e cofre ilegível
    Given uma option desconhecida, uma credencial ausente ou um cofre que não decifra
    When a pessoa chama o command
    Then o exit code é 2, 4 ou de configuração, sem mostrar o conteúdo privado, e cada código da tabela é único
```

#### AC-013 — Instaladores de uma linha leem a branch v2

**Cobre**: NFR-003

```gherkin
@NFR-003 @AC-013
Feature: URLs do repositório

  Scenario: instaladores de uma linha
    Given os instaladores de uma linha da v2
    When a pessoa lê a URL que eles baixam
    Then a URL aponta para a branch v2
```

#### AC-014 — URLs de shared/repo.ts usam a branch v2

**Cobre**: NFR-003

```gherkin
@NFR-003 @AC-014
Feature: URLs do repositório

  Scenario: funções de URL
    Given as funções de URL de shared/repo.ts
    When o SetupVibe monta a URL de um arquivo do repositório
    Then a URL usa a branch v2
```

#### AC-015 — Nenhum arquivo da v2 aponta para main ou tag da v1

**Cobre**: NFR-003

```gherkin
@NFR-003 @AC-015
Feature: URLs do repositório

  Scenario: varredura do código da v2
    Given todos os arquivos de código da v2
    When o teste procura URLs do repositório
    Then nenhuma aponta para main ou para tag do SetupVibe 1
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve detectar sistema, versão, arquitetura, WSL,
  Omarchy, sessão headless, IP público e variante, e o command `system` deve
  mostrá-los em texto ou no envelope JSON, com `--no-update-check` para pular a
  checagem de versão e exit code 11 (`UNSUPPORTED_SYSTEM`) quando a edição não
  roda no sistema.
- **FR-002**: Antes de cada command fora de `edition`, `completion`, `docs` e
  do MCP sem `install`, o sistema deve recusar sistema fora da lista com exit
  code 11, recusar root com exit code 12 nas edições que não aceitam root,
  conferir `config.json`, `selection.json`, `external.json` e `edition.json`
  contra os schemas e avisar em stderr quando o canal tem release mais nova.
- **FR-003**: O sistema deve guardar o estado em `~/.setupvibe/` com
  `schemaVersion`, gravação atômica, migração com cópia de segurança, recusa de
  schema mais novo, schemas publicados em `shared/schemas/`, log NDJSON por
  execução e checksums.
- **FR-004**: O sistema deve oferecer `about`, `config list|get|set|unset|path|schema`,
  `credentials set|get|list|remove|status|clear|rotate-key`, `docs` e
  `completion`, com as settings `output.format`, `output.colors` e
  `telemetry.enabled`.

#### Não funcionais

- **NFR-001**: Cada falha sai com um exit code único da tabela de
  `shared/core/app/exit-codes.ts`, com as famílias do SetupVibe 10, 11, 12,
  13, 14, 15, 20, 30 e 130. **Verificação**: `bun test shared/tests/core/exit-codes.test.ts`.
- **NFR-002**: Segredos nunca aparecem no log, na saída do CLI nem no
  diagnóstico do cofre. **Verificação**: testes de log, de credenciais e do
  doctor em `shared/tests/state.test.ts` e `shared/tests/core/`.
- **NFR-003**: Toda URL do SetupVibe no código da v2 aponta para a branch
  `v2`. **Verificação**: `bun test shared/tests/repo.test.ts`.

#### Erros e casos-limite

- Sistema, versão ou arquitetura fora da lista → exit code 11 com o motivo.
- Root numa edição que não aceita root → exit code 12 com a mensagem.
- Estado fora do schema → aviso em stderr com o campo, sem parar o command.
- Estado com schema mais novo → leitura recusada, arquivo preservado.
- Rede indisponível na checagem de versão → o command segue sem aviso.
- Option desconhecida → exit code 2; credencial ausente → exit code 4.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy;
a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript, OpenTUI 0.9.9, zod 4 e o SDK do MCP
  (`package.json`). Testes com `bun test`; validação com `bun run validate`.

#### Arquitetura e módulos

- `shared/core/`: núcleo do Termfy (parser, registry, config, cofre, doctor,
  MCP, completion e componentes de TUI).
- `shared/system/`: detecção pelo os-release, pelo WSL e pela sessão gráfica.
- `shared/state/`: arquivos de estado, log, checksums e checagem de versão.
- `shared/startup.ts`: checagens de partida; `shared/repo.ts`: URLs da `v2`.

#### Migrations

- Não aplicável: não há banco. A migração equivalente é a dos arquivos JSON de
  estado, por `schemaVersion`, em `shared/state/store.ts`, com cópia em
  `~/.setupvibe/backups/`.

#### Models

- Os tipos do estado saem dos schemas zod de `shared/state/schemas.ts`; os
  JSON Schemas publicados em `shared/schemas/` são gerados por
  `bun run state:schemas`.

#### Controllers e casos de uso

- Cada command é um objeto `Command` do registry: `shared/commands/system.ts`
  e os commands do núcleo em `shared/core/cli/commands/`.

#### Views e experiência

- Saída em texto por `shared/core/cli/format.ts` e em JSON no envelope
  `{ ok, command, data }` por `shared/core/cli/output.ts`.

#### Queries e repositórios

- Leitura de arquivos em `~/.setupvibe/` por `readState` e de
  `/etc/os-release` por `shared/system/detect.ts`.

#### Jobs e processamento assíncrono

- Não aplicável. A checagem de versão roda com timeout curto e cache de
  `~/.setupvibe/state/update-check.json`.

#### Estrutura de arquivos

```text
specs/completed/0001-binary-core-state/
  spec.md
shared/
  core/  system/  state/  schemas/  commands/system.ts  startup.ts  repo.ts
  tests/system.test.ts  tests/state.test.ts  tests/repo.test.ts  tests/core/
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Arquivo de estado | nome em `STATE_FILES` | `schemaVersion` obrigatório, campos validados pelo schema zod | um por edição, `edition.json` compartilhado |
| Log de execução | arquivo por execução em `logs/` | eventos NDJSON com segredos mascarados | um por execução |
| Cache de atualização | `state/update-check.json` | `fetchedAt` e o manifesto do canal | um por usuário |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Arquivo de estado | schema antigo | leitura pelo binário novo | schema atual | cópia anterior em `backups/` |
| Arquivo de estado | schema mais novo | leitura | recusado | arquivo preservado |

#### Migração e retenção

- Migrações registradas por `<arquivo>@<N>` rodam em ordem; o arquivo anterior
  fica em `backups/`.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o CLI, a saída JSON e o MCP;
  as telas da TUI ficam na spec 0007.

#### Stack e convenções de interface

- Não aplicável nesta spec: o núcleo de TUI em `shared/core/tui/` é usado
  pelas telas da spec 0007.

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

- CLI: `system [--no-update-check] [--json]`, `about`, `config`, `credentials`,
  `docs`, `completion`, com os exit codes de `shared/core/app/exit-codes.ts`.
- MCP stdio do núcleo, com as tools `about`, `skill` e `credentials_status`.

#### APIs externas utilizadas

- `version.json` da branch `v2` em `raw.githubusercontent.com`, timeout de 2 s
  (1,5 s no aviso de partida), cache de horas e sem retry: offline segue.

#### Documentação das APIs consultadas

- `shared/repo.ts` e `shared/state/update.ts`.

#### Eventos e outros contratos

- JSON Schemas de `shared/schemas/` para `config.json`, `selection.json`,
  `external.json` e `edition.json`.

### 11. Estratégia TDD

- **Unidade**: detecção, regras de suporte, estado, log, checksums, versão,
  parser, config, cofre e exit codes.
- **Integração/contrato**: CLI e MCP do núcleo por processo, command `system`.
- **BDD/aceite**: os cenários AC-001 a AC-015 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável nesta spec; os contêineres da spec 0006 cobrem o
  binário instalado.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/system.test.ts` e `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/system.test.ts shared/tests/commands.test.ts -t "maps supported\|accepts its systems\|system describes"`: 3 pass | T021 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/system.test.ts` | Não observado (retroativo) | `bun test shared/tests/system.test.ts -t "Omarchy and WSL\|WSL from\|headless\|public addresses\|variants"`: 6 pass | T021 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/system.test.ts` | Não observado (retroativo) | `bun test shared/tests/system.test.ts -t "rejects other\|rejects old\|server accepts"`: 3 pass | T021 |
| US-002, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/edition-dispatch.test.ts` e `shared/tests/remote-edition.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts shared/tests/remote-edition.test.ts -t "root guards\|Remote admite"`: 2 pass | T021 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/state.test.ts` | Não observado (retroativo) | `bun test shared/tests/state.test.ts -t "name the field\|match the zod"`: 2 pass | T021 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/state.test.ts` | Não observado (retroativo) | `bun test shared/tests/state.test.ts -t "update\|prereleases\|offline"`: 3 pass | T021 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/state.test.ts` | Não observado (retroativo) | `bun test shared/tests/state.test.ts -t "fallback\|atomic\|migrated"`: 3 pass | T021 |
| US-003, FR-003, NFR-002, AC-008 | AC-008 | `shared/tests/state.test.ts` | Não observado (retroativo) | `bun test shared/tests/state.test.ts -t "NDJSON\|maskSecrets\|digests\|checksum list"`: 4 pass | T021 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/state.test.ts` | Não observado (retroativo) | `bun test shared/tests/state.test.ts -t "newer files"`: 1 pass | T021 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/core/cli.test.ts`, `completion.test.ts` e `mcp.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/cli.test.ts shared/tests/core/completion.test.ts shared/tests/core/mcp.test.ts -t "version\|lists commands\|envelope\|completion\|scripts include\|lists tools\|calls about"`: 7 pass | T021 |
| US-004, FR-004, NFR-002, AC-011 | AC-011 | `shared/tests/core/cli.test.ts`, `config.test.ts` e `rotate-key.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/cli.test.ts shared/tests/core/config.test.ts shared/tests/core/rotate-key.test.ts -t "config set\|credentials set\|saves encrypted\|rotation"`: 4 pass | T021 |
| US-004, FR-004, NFR-001, NFR-002, AC-012 | AC-012 | `shared/tests/core/cli.test.ts`, `config.test.ts`, `doctor.test.ts` e `exit-codes.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/cli.test.ts shared/tests/core/config.test.ts shared/tests/core/doctor.test.ts shared/tests/core/exit-codes.test.ts -t "unknown option\|missing credential\|without exposing\|codes are unique"`: 4 pass | T021 |
| NFR-003, AC-013 | AC-013 | `shared/tests/repo.test.ts` | Não observado (retroativo) | `bun test shared/tests/repo.test.ts -t "one-line installers"`: 1 pass | T021 |
| NFR-003, AC-014 | AC-014 | `shared/tests/repo.test.ts` | Não observado (retroativo) | `bun test shared/tests/repo.test.ts -t "point at the v2"`: 1 pass | T021 |
| NFR-003, AC-015 | AC-015 | `shared/tests/repo.test.ts` | Não observado (retroativo) | `bun test shared/tests/repo.test.ts -t "main or a v1 tag"`: 1 pass | T021 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade e command | `shared/tests/system.test.ts`, `shared/tests/commands.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/system.test.ts` | Passed: 6 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Unidade | `shared/tests/system.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-004 | Unidade | `shared/tests/edition-dispatch.test.ts`, `shared/tests/remote-edition.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/state.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Unidade | `shared/tests/state.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade | `shared/tests/state.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003, NFR-002 | AC-008 | Unidade | `shared/tests/state.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/state.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Integração | `shared/tests/core/cli.test.ts`, `completion.test.ts`, `mcp.test.ts` | Passed: 7 pass, 0 fail (2026-12-06) |
| FR-004, NFR-002 | AC-011 | Unidade e integração | `shared/tests/core/cli.test.ts`, `config.test.ts`, `rotate-key.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| FR-004, NFR-001, NFR-002 | AC-012 | Unidade e integração | `shared/tests/core/cli.test.ts`, `config.test.ts`, `doctor.test.ts`, `exit-codes.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| NFR-003 | AC-013 | Unidade | `shared/tests/repo.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| NFR-003 | AC-014 | Unidade | `shared/tests/repo.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| NFR-003 | AC-015 | Unidade | `shared/tests/repo.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0001` (antes com `--allow-draft`) e `specsfy gate findings 0001`
- **Achados**: nenhum erro; US 4, FR 4, NFR 3, AC 15, DEC 1; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0001` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 21 tarefas, 15 TDD, 5 CODE, 1 regressão; 26 de 26 IDs cobertos. As 15 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0001`, `specsfy gate acceptance 0001`, `specsfy gate evidence 0001 --delivery` e `specsfy verify --spec 0001`
- **Achados**:
  - `gate trace`: aprovado, 26 de 26 IDs cobertos em 13 arquivos de teste, com 44 linhas de marcador `// SPECSFY: SPEC-0001 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 15 de 15 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T016 a T020 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T021): `bun test shared/tests/core shared/tests/repo.test.ts shared/tests/state.test.ts shared/tests/system.test.ts`: 88 pass, 3 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0001`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.2` e `v2.0.0-dev.14`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/system.test.ts e shared/tests/commands.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "maps supported distributions", "the development base accepts its systems at the minimum versions" e "system describes the machine and SetupVibe 1".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/system.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes de Omarchy e WSL, WSL pelo kernel, headless, endereços públicos e variantes.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 6 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os cinco sinais do cenário.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/system.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "rejects other distributions", "the development base rejects old versions, unknown systems and unsupported architectures" e "server accepts only Ubuntu and Debian".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O exit code 11 do command `system` é provado em `shared/tests/commands.test.ts`, fora desta lista; registrado na seção 16.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/edition-dispatch.test.ts e shared/tests/remote-edition.test.ts — Refs: AC-004, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "suggestions and platform and root guards" e "Remote admite Debian e Ubuntu, inclusive como convidados WSL".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos são compartilhados com as specs 0016 e 0017; registrado em R-003.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/state.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the published JSON Schemas match the zod source" e "valid files pass and broken ones name the field".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o aviso por campo e o schema publicado.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/state.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes de comparação de prereleases, atualização disponível e obrigatória com cache e execução offline.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem rede, cache e offline.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/state.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes de arquivo ausente, gravação atômica com schemaVersion e migração com cópia de segurança.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os três estados do arquivo.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/state.test.ts — Refs: AC-008, US-003, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes de log NDJSON com segredos mascarados, `maskSecrets` sem segredo, digests e busca na lista de checksums.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem log e checksums.

- [x] T009 [TEST] [TDD] [US-003] Registrar o caso de AC-009 em shared/tests/state.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "newer files are refused".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre a recusa.

- [x] T010 [TEST] [TDD] [US-004] Registrar os casos de AC-010 em shared/tests/core/cli.test.ts, shared/tests/core/completion.test.ts e shared/tests/core/mcp.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes de `--version`, `--help`, `about --json`, scripts de completion e MCP stdio.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 7 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os commands de metadados do núcleo.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/core/cli.test.ts, shared/tests/core/config.test.ts e shared/tests/core/rotate-key.test.ts — Refs: AC-011, US-004, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes de `config set/get`, credencial por stdin mascarada, cofre cifrado e troca de chave.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem settings e cofre.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/core/cli.test.ts, shared/tests/core/config.test.ts, shared/tests/core/doctor.test.ts e shared/tests/core/exit-codes.test.ts — Refs: AC-012, US-004, FR-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes de option desconhecida, credencial ausente, cofre que não decifra e códigos únicos.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as três falhas e a tabela.

- [x] T013 [TEST] [TDD] Registrar o caso de AC-013 em shared/tests/repo.test.ts — Refs: AC-013, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "the one-line installers read the v2 branch".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-013 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre os instaladores.

- [x] T014 [TEST] [TDD] Registrar o caso de AC-014 em shared/tests/repo.test.ts — Refs: AC-014, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "point at the v2 branch".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-014 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre as funções de URL.

- [x] T015 [TEST] [TDD] Registrar o caso de AC-015 em shared/tests/repo.test.ts — Refs: AC-015, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "no v2 source file points at main or a v1 tag of the repository".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-015 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso varre o código da v2.

#### Fase 2 — US-001 Ver o sistema detectado (P1)

**Objetivo**: detecção do sistema e command `system`.
**Teste independente**: `bun test shared/tests/system.test.ts`: 13 pass, 0 fail.

- [x] T016 [CODE] [US-001] Implementar a detecção em shared/system/detect.ts e o command em shared/commands/system.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.2`.
  - [x] **EXECUTE**: Código existente: `detectSystem`, `unsupportedReason`, `variantOf` e `systemCommand`.
  - [x] **VERIFY**: `bun test shared/tests/system.test.ts`: 13 pass, 0 fail; `bun run linux/src/main.ts linux system --json --no-update-check`: exit 0 com o envelope.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/system/detect.ts","shared/commands/system.ts"],"commands":[{"run":"bun test shared/tests/system.test.ts","exit":0},{"run":"bun run linux/src/main.ts linux system --json --no-update-check","exit":0}]} -->

**Checkpoint**: `setupvibe linux system --json` devolve o envelope com os campos detectados.

#### Fase 3 — US-002 Parar antes de mudar uma máquina errada (P1)

**Objetivo**: checagens de partida.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts shared/tests/remote-edition.test.ts shared/tests/state.test.ts`.

- [x] T017 [CODE] [US-002] Implementar as checagens de partida em shared/startup.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006.
  - [x] **EXECUTE**: Código existente: `startup`, `rootRefusal`, `startupCodes` e `wantsUpdateNotice`.
  - [x] **VERIFY**: Commands das linhas AC-004, AC-005 e AC-006 da seção 11: 7 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T017","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/startup.ts"],"commands":[{"run":"bun test shared/tests/edition-dispatch.test.ts shared/tests/remote-edition.test.ts -t \"root guards|Remote admite\"","exit":0},{"run":"bun test shared/tests/state.test.ts -t \"name the field|match the zod\"","exit":0},{"run":"bun test shared/tests/state.test.ts -t \"update|prereleases|offline\"","exit":0}]} -->

**Checkpoint**: root recusado nas edições linux e omarchy e aceito na server.

#### Fase 4 — US-003 Guardar o estado de forma segura (P1)

**Objetivo**: arquivos de estado, log e checksums.
**Teste independente**: `bun test shared/tests/state.test.ts`: 14 pass, 0 fail.

- [x] T018 [CODE] [US-003] Implementar o estado em shared/state/store.ts, shared/state/schemas.ts, shared/state/log.ts e shared/state/checksum.ts — Refs: US-003, FR-003, NFR-002, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009.
  - [x] **EXECUTE**: Código existente: `readState`, `writeJsonAtomic`, `stateProblems`, o log NDJSON e os checksums.
  - [x] **VERIFY**: `bun test shared/tests/state.test.ts`: 14 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: arquivos de estado sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T018","refs":["US-003","FR-003","NFR-002","AC-007","AC-008","AC-009"],"files":["shared/state/store.ts","shared/state/schemas.ts","shared/state/log.ts","shared/state/checksum.ts"],"commands":[{"run":"bun test shared/tests/state.test.ts","exit":0}]} -->

**Checkpoint**: um arquivo de schema antigo é migrado com cópia em `backups/`.

#### Fase 5 — US-004 Usar os commands do núcleo com exit codes fixos (P2)

**Objetivo**: núcleo do Termfy e tabela de exit codes.
**Teste independente**: `bun test shared/tests/core`: 58 pass, 3 skip, 0 fail.

- [x] T019 [CODE] [US-004] Implementar o núcleo em shared/core/cli/registry.ts, shared/core/config/credentials.ts e shared/core/app/exit-codes.ts — Refs: US-004, FR-004, NFR-001, NFR-002, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011 e T012.
  - [x] **EXECUTE**: Código existente do núcleo do Termfy em `shared/core/` com os exit codes do SetupVibe.
  - [x] **VERIFY**: `bun test shared/tests/core`: 58 pass, 3 skip (shells ausentes e caso só do Windows), 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T019","refs":["US-004","FR-004","NFR-001","NFR-002","AC-010","AC-011","AC-012"],"files":["shared/core/cli/registry.ts","shared/core/config/credentials.ts","shared/core/app/exit-codes.ts"],"commands":[{"run":"bun test shared/tests/core","exit":0}]} -->

**Checkpoint**: `setupvibe about --json` devolve o envelope.

#### Fase 6 — URLs da branch v2

**Objetivo**: URLs do repositório centralizadas.
**Teste independente**: `bun test shared/tests/repo.test.ts`: 3 pass, 0 fail.

- [x] T020 [CODE] Implementar as URLs da branch v2 em shared/repo.ts — Refs: NFR-003, AC-013, AC-014, AC-015 — Depends: T013, T014, T015
  - [x] **PREP**: Confirmar os casos de T013, T014 e T015.
  - [x] **EXECUTE**: Código existente: `REPOSITORY`, `BRANCH`, `RAW_BASE` e `rawUrl`.
  - [x] **VERIFY**: `bun test shared/tests/repo.test.ts`: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: constantes de URL sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T020","refs":["NFR-003","AC-013","AC-014","AC-015"],"files":["shared/repo.ts"],"commands":[{"run":"bun test shared/tests/repo.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T021 [TEST] Executar a regressão de shared/tests/system.test.ts, shared/tests/state.test.ts, shared/tests/repo.test.ts e shared/tests/core — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003 — Depends: T016, T017, T018, T019, T020
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/system.test.ts shared/tests/state.test.ts shared/tests/repo.test.ts shared/tests/core` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T015 → T016–T020 → T021.
- Tarefas paralelas: T001 a T015 são independentes; T016 a T020 tocam
  arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, que protegem a máquina.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior e o núcleo do Termfy copiado em `shared/core/`.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0001 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- A recusa de root é provada por testes de outras specs (0016 e 0017) → uma
  mudança nesses testes reabre esta spec.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a spec antiga descrevia a recusa de
  root da época; a alternativa de copiar o texto antigo deixaria a spec falsa.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T18:57:39.910Z: 1 → 5. Retroativo: núcleo do binário com detecção, estado e núcleo do Termfy; 15 cenários conferidos em testes existentes.
