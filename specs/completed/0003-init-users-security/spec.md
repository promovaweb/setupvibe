# Especificação integrada: Preparo da máquina: init, usuário de trabalho e módulo de segurança

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0003 |
| Slug | 0003-init-users-security |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-06T19:12:23.133Z |
| Effort rationale | Retroativo: init com mise por checksum, usuário de trabalho e módulo de segurança reversível; 13 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é CLI com plano, simulação e resultado; as telas de usuário pertencem às specs 0007 e 0018. |
| Spec retroativa | Sim. Converte `specs/0003-init-users-security.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Uma máquina nova não tinha os pré-requisitos do inventário (dependências de compilação, mise, identidade do Git), e um servidor recém-criado só tinha root e SSH aberto. O SetupVibe 1 fazia esse preparo dentro dos scripts, sem simulação e sem desfazer o que mudava.

#### Resultado desejado

O command `init` confere os requisitos e instala as dependências e o mise conferido por checksum; `user create` e `user nopasswd` criam o usuário de trabalho e o sudo sem senha; `security apply` endurece o servidor gravando o estado anterior e `security remove` desfaz só o que o SetupVibe mudou. Todo command que altera a máquina aceita `--dry-run` e roda passos com argv em array.

#### Métricas de sucesso

- `setupvibe <edição> init --dry-run` lista o plano sem mudar nada.
- Os testes de `shared/tests/init-security.test.ts` passam com 0 falhas.
- `security remove` sem registro anterior para antes de mudar a máquina.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0003 entregou → `init` com requisitos, dependências e mise por checksum, `user create`, `user nopasswd`, `security apply` com registro e `security remove`; entregue em `v2.0.0-dev.2` e `v2.0.0-dev.14` (`CHANGELOG.md`).
- **R-002**: o que mudou depois → a spec 0018 ampliou o command `user` com `list` e `sudo` e a conta criada passou a ser comum por padrão, com sudo por `--sudo` ou `--nopasswd`; a spec 0026 trocou a edição `desktop` pela `linux`, então `security apply` vale hoje nas edições `linux` e `server`. Esta spec descreve o comportamento atual de `create` e `nopasswd`.
- **R-003**: onde ficam os métodos de instalação → `shared/install/methods.ts`, testados no mesmo arquivo `shared/tests/init-security.test.ts`; a conversão os deixa na spec 0005, que instala os itens.

#### Fontes e contexto consultados

- `specs/0003-init-users-security.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/commands/init.ts`, `shared/commands/user.ts`, `shared/commands/security.ts`, `shared/init/`, `shared/users/`, `shared/security/`, `shared/exec/runner.ts`.
- Testes: `shared/tests/init-security.test.ts` e `shared/tests/commands.test.ts`.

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

- Command `init`: requisitos, dependências de compilação, mise conferido por checksum, identidade do Git e adoção dos itens que já passam.
- Commands `user create` e `user nopasswd`.
- Commands `security apply` (`--timezone`, `--swarm`, `--dry-run`) e `security remove`.
- Executor de passos em `shared/exec/runner.ts`, com argv em array e `sudo -n`.

#### Fora de escopo

- Métodos de instalação dos itens e commands do inventário (spec 0005).
- Modo automático e Swarm (spec 0004).
- `user list`, `user sudo` e a tela de contas (spec 0018).

#### Atores

- **Pessoa usuária**: prepara a própria máquina com `init`.
- **Administrador de servidor**: cria o usuário de trabalho e endurece a VPS como root.

### 4. Princípios e restrições do projeto

- **PR-001**: nada muda na máquina sem plano; todo command com efeito aceita `--dry-run` (`CLISPEC.md`).
- **PR-002**: nenhum passo monta string de shell com entrada da pessoa; segredo vai por `env` (`V2.md`).
- **PR-003**: o SetupVibe desfaz só o que ele mesmo mudou e preserva o que já existia.

### 5. Histórias de usuário

#### US-001 — Preparar a máquina com init (P1)

Como pessoa usuária, quero que `init` confira os requisitos da máquina, instale as dependências de compilação e o mise conferido por checksum e peça a identidade do Git uma vez, para que o inventário possa ser instalado.

**Por que P1**: nenhum item do inventário é instalado antes do init.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Criar o usuário de trabalho (P1)

Como administrador de servidor, quero `user create <nome>` e `user nopasswd`, para trabalhar com um usuário comum e sudo em vez de root.

**Por que P1**: servidor novo só tem root; o auto depende desse usuário.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Endurecer o servidor (P1)

Como administrador de servidor, quero `security apply` com UFW, fail2ban, atualizações automáticas, SSH só por chave validado por `sshd -t` e hora sincronizada, para fechar a máquina exposta.

**Por que P1**: servidor recém-criado tem SSH aberto para a internet.
**Teste independente**: `bun test shared/tests/init-security.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Desfazer o módulo de segurança (P2)

Como administrador de servidor, quero `security remove` desfazendo só o que o SetupVibe mudou, a partir do estado gravado antes, para voltar atrás sem perder a configuração anterior.

**Por que P2**: o módulo precisa ser reversível sem apagar o que já existia.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Plano do init por sistema

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Command init

  Scenario: plano de pré-requisitos
    Given Debian, Omarchy, macOS, Windows ou a edição server
    When o SetupVibe monta o plano do init
    Then o plano traz índice de pacotes, dependências de compilação e mise pelo gerenciador de cada sistema
```

#### AC-002 — Requisitos, simulação, identidade do Git e adoção

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Command init

  Scenario: init com --dry-run e com itens já presentes
    Given uma máquina simulada com disco, memória, locale e relógio
    When a pessoa roda init e init --dry-run
    Then os requisitos aparecem com o símbolo, a simulação não muda nada, a identidade do Git é pedida uma vez e os itens que já passam são adotados
```

#### AC-003 — mise conferido contra os checksums

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Command init

  Scenario: download do mise
    Given a versão do mise fixada no inventário
    When o init baixa o mise
    Then o hash local cobre os seis alvos, uma versão sem hash local usa a lista da release e o nome do arquivo bate com a release
```

#### AC-004 — Nome, chave ou sistema inválido é recusado

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Usuário de trabalho

  Scenario: argumentos inválidos
    Given um nome de conta inválido, uma chave SSH malformada ou um sistema sem suporte
    When a pessoa chama user create
    Then o command recusa com exit code de uso antes de qualquer passo
```

#### AC-005 — Conta comum com chave SSH e grupo de sudo da distribuição

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Usuário de trabalho

  Scenario: criação e adoção
    Given um nome válido e uma chave SSH
    When o SetupVibe cria ou adota a conta
    Then a conta é comum por padrão, a chave é instalada como a própria conta, o sudo usa o grupo da distribuição e a adoção preserva senha e grupos
```

#### AC-006 — Falha na criação para antes das permissões

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Usuário de trabalho

  Scenario: passo que falha
    Given uma criação de conta ou um grupo que falha, ou uma regra de sudo inválida
    When o plano roda
    Then as permissões não mudam e a regra temporária de sudo é validada antes de ser instalada
```

#### AC-007 — security apply com portas, fuso e simulação

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Módulo de segurança

  Scenario: plano do módulo
    Given as edições server e linux, um fuso e o --dry-run
    When a pessoa roda security apply
    Then o server abre as portas do Swarm e a linux não, o fuso é aplicado e a simulação mostra o plano
```

#### AC-008 — SSH só por chave, validado por sshd -t

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Módulo de segurança

  Scenario: endurecimento do SSH
    Given uma conta com ou sem chave autorizada
    When o módulo endurece o SSH
    Then o drop-in só entra com chave autorizada, passa por sshd -t e nunca liga a autenticação por senha
```

#### AC-009 — Sistemas que preservam a própria segurança

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Módulo de segurança

  Scenario: Omarchy, macOS e Windows
    Given Omarchy, macOS ou Windows
    When o SetupVibe monta o plano de segurança
    Then o módulo não altera as configurações de segurança desses sistemas
```

#### AC-010 — Estado anterior gravado antes de mudar

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Desfazer a segurança

  Scenario: registro do estado
    Given uma máquina com UFW, fail2ban e arquivos de configuração
    When o módulo roda
    Then a sonda lê o estado e o registro é gravado antes do primeiro passo
```

#### AC-011 — Remove desfaz só o que o SetupVibe fez

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Desfazer a segurança

  Scenario: security remove
    Given um registro de máquina limpa e outro com configuração anterior
    When a pessoa roda security remove
    Then tudo o que o SetupVibe fez é desfeito e o que existia antes fica
```

#### AC-012 — Remove sem registro para

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Desfazer a segurança

  Scenario: sem registro anterior
    Given uma máquina sem o registro de segurança
    When a pessoa roda security remove
    Then o command para sem mudar a máquina
```

#### AC-013 — Executor com argv, sudo -n e erros legíveis

**Cobre**: NFR-001

```gherkin
@NFR-001 @AC-013
Feature: Executor de passos

  Scenario: passos com sudo e falhas
    Given passos com argv em array, alguns com sudo e alguns que falham
    When o executor roda o plano
    Then o sudo vai com -n e ambiente não interativo, a linha de erro real aparece e um passo opcional que falha não derruba os seguintes
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O command `init` deve conferir requisitos (disco, memória, locale, relógio, root e edição), mostrá-los com ✓, ! ou ✗, instalar as dependências de compilação e o mise conferido por SHA-256, pedir a identidade do Git uma vez, adotar os itens que já passam e aceitar `--dry-run`, `--verbose`, `--cache-dir` e `--ca-file`.
- **FR-002**: Os commands `user create <nome>` e `user nopasswd` devem criar a conta de trabalho com chave SSH e sudo pelo grupo da distribuição, validar nome, chave, sistema e a regra de sudo antes de instalar e parar antes das permissões quando a criação falha.
- **FR-003**: O command `security apply` deve aplicar UFW, fail2ban, atualizações automáticas, SSH só por chave validado por `sshd -t` e sincronização de hora nas edições `linux` e `server`, com `--timezone`, `--swarm` e `--dry-run`, gravando antes o estado em `~/.setupvibe/state/security.json`.
- **FR-004**: O command `security remove` deve ler o registro gravado e desfazer só o que o SetupVibe mudou, parando quando não há registro.

#### Não funcionais

- **NFR-001**: Todo command que altera a máquina aceita `--dry-run`, roda passos com argv em array por `shared/exec/runner.ts`, usa `sudo -n` com ambiente não interativo e nunca monta string de shell com entrada da pessoa. **Verificação**: casos do runner, do init e do security em `shared/tests/init-security.test.ts`.

#### Erros e casos-limite

- Nome de conta ou chave inválida → exit code 2 (`USAGE`) antes de qualquer passo.
- Criação de conta ou grupo que falha → permissões não mudam.
- Conta sem chave autorizada → o SSH não é endurecido, para não trancar a pessoa fora.
- `security remove` sem registro → o command para; sem sudo, exit code 13.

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

- `shared/init/`: requisitos (`requirements.ts`) e plano (`plan.ts`).
- `shared/users/`: criação de conta, senha e chave SSH.
- `shared/security/`: plano do módulo (`plan.ts`) e registro (`record.ts`).
- `shared/exec/runner.ts`: executor de `Step` com argv em array.
- Commands em `shared/commands/init.ts`, `user.ts` e `security.ts`.

#### Migrations

- Não aplicável: não há banco. O registro `~/.setupvibe/state/security.json` é um arquivo novo desta spec.

#### Models

- Tipos `Step`, `InitRecord` e `SecurityRecord` de `shared/init/plan.ts` e `shared/security/record.ts`.

#### Controllers e casos de uso

- Objetos `Command` de `shared/commands/init.ts`, `shared/commands/user.ts` e `shared/commands/security.ts`.

#### Views e experiência

- Lista de requisitos com ✓, ! e ✗, plano em texto no `--dry-run` e envelope JSON com `system`, `checks` e o plano ou o resultado.

#### Queries e repositórios

- Leitura de `/etc/os-release`, `df`, `locale`, do estado do UFW e do fail2ban e dos arquivos de configuração do SSH.

#### Jobs e processamento assíncrono

- Não aplicável: os commands rodam no processo que a pessoa chamou.

#### Estrutura de arquivos

```text
specs/completed/0003-init-users-security/
  spec.md
shared/
  init/  users/  security/  exec/runner.ts
  commands/init.ts  commands/user.ts  commands/security.ts
  tests/init-security.test.ts  tests/commands.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Registro de segurança | `state/security.json` | estado anterior de UFW, fail2ban, arquivos e serviços | um por máquina |
| Registro do init | `init` em `config.json` | pré-requisitos instalados | lido pelo `auto` e pelo `install` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Módulo de segurança | ausente | security apply | aplicado | registro gravado antes do primeiro passo |
| Módulo de segurança | aplicado | security remove | ausente | o que existia antes fica |

#### Migração e retenção

- O registro de segurança fica até o `security remove`, que o usa para desfazer o módulo.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é CLI com plano, simulação e resultado; as telas de usuário pertencem às specs 0007 e 0018.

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

- CLI: `init [--dry-run] [--verbose] [--cache-dir <dir>] [--ca-file <file>]`.
- CLI: `user create <nome> [--ssh-key] [--sudo] [--nopasswd] [--dry-run]` e `user nopasswd [--remove] [--dry-run]`.
- CLI: `security apply [--timezone <zone>] [--swarm] [--dry-run]` e `security remove [--dry-run]`.

#### APIs externas utilizadas

- Release do mise no GitHub, conferida pelo SHA-256 local ou pela lista de checksums da release.

#### Documentação das APIs consultadas

- `shared/install/mise-sha256.json` e `shared/init/plan.ts`.

#### Eventos e outros contratos

- Log NDJSON de cada passo, do núcleo da spec 0001.

### 11. Estratégia TDD

- **Unidade**: requisitos, planos do init, contas, módulo de segurança, registro e executor.
- **Integração/contrato**: commands `init`, `user create` e `security` em contexto simulado.
- **BDD/aceite**: os cenários AC-001 a AC-013 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- - **E2E**: o contêiner Ubuntu 24.04 server a partir de root da dev.14 (registro de segurança, `security remove` com e sem sudo) não foi repetido nesta conversão.
- - **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "Debian: package index, build dependencies, mise\|Omarchy keeps its mise and installs build dependencies with omarchy pkg\|macOS installs the Command Line Tools without the dialog\|Windows installs Git and mise with WinGet\|the server init is the same set of prerequisites"`: 5 pass, 0 fail | T019 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/init-security.test.ts`, `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts -t "disk, memory, locale, clock, root and edition\|init --dry-run lists the plan and changes nothing\|new prerequisites are reported after an old init\|init --dry-run checks the requirements\|init asks for the Git identity once and saves it in the temporary home\|init adopts items that already pass their check, once"`: 6 pass, 0 fail | T019 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "a versão do inventário tem SHA-256 local nos seis alvos\|uma versão sem hash local usa a lista da própria release\|mise asset names match the release"`: 3 pass, 0 fail | T019 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/init-security.test.ts`, `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts -t "validates names, keys and systems\|user create rejects an invalid name with USAGE\|user create --dry-run and its argument check"`: 3 pass, 0 fail | T019 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "creates an ordinary account by default and installs SSH keys as the account\|uses the distro group for ordinary and passwordless sudo\|adopting the working account preserves its password and group memberships"`: 3 pass, 0 fail | T019 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "stops before changing permissions when account creation or group assignment fails\|validates the temporary sudo rule before installing it"`: 2 pass, 0 fail | T019 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "server opens the Swarm ports; linux does not\|time zone is set when given\|security apply --dry-run previews the module"`: 3 pass, 0 fail | T019 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "SSH hardening only with an authorized key, validated with sshd -t\|never turns password authentication on"`: 2 pass, 0 fail | T019 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "Omarchy preserves its security settings, like macOS and Windows"`: 1 pass, 0 fail | T019 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "the module records the previous state first\|the probe reads UFW, fail2ban and the files"`: 2 pass, 0 fail | T019 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "on a clean machine everything SetupVibe made is undone\|what existed before stays"`: 2 pass, 0 fail | T019 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/commands.test.ts -t "security apply and shell apply plan their steps; security remove needs a record"`: 1 pass, 0 fail | T019 |
| NFR-001, AC-013 | AC-013 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "a failure keeps the real error line ahead of a generic footer\|adds sudo -n with a non-interactive environment when not root\|a failed step does not stop the next ones; optional commands do not fail"`: 3 pass, 0 fail | T019 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/init-security.test.ts` | Passed: 5 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Unidade e command | `shared/tests/init-security.test.ts`, `shared/tests/commands.test.ts` | Passed: 6 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Unidade | `shared/tests/init-security.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade e command | `shared/tests/init-security.test.ts`, `shared/tests/commands.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/init-security.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Unidade e command | `shared/tests/init-security.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Command | `shared/tests/commands.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| NFR-001 | AC-013 | Unidade | `shared/tests/init-security.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0003` (antes com `--allow-draft`) e `specsfy gate findings 0003`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 13, DEC 3; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0003` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 19 tarefas, 13 TDD, 5 CODE, 1 regressão; 22 de 22 IDs cobertos. As 13 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0003`, `specsfy gate acceptance 0003`, `specsfy gate evidence 0003 --delivery` e `specsfy verify --spec 0003`
- **Achados**:
  - `gate trace`: aprovado, 22 de 22 IDs cobertos em 2 arquivos de teste, com 36 linhas de marcador `// SPECSFY: SPEC-0003 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 13 de 13 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T014 a T018 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T019): `bun test shared/tests/commands.test.ts shared/tests/init-security.test.ts`: 93 pass, 1 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0003`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.2` e `v2.0.0-dev.14`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/init-security.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "Debian: package index, build dependencies, mise", "Omarchy keeps its mise and installs build dependencies with omarchy pkg", "macOS installs the Command Line Tools without the dialog", "Windows installs Git and mise with WinGet", "the server init is the same set of prerequisites".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 5 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/init-security.test.ts e shared/tests/commands.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "disk, memory, locale, clock, root and edition", "init --dry-run lists the plan and changes nothing", "new prerequisites are reported after an old init", "init --dry-run checks the requirements", "init asks for the Git identity once and saves it in the temporary home", "init adopts items that already pass their check, once".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 6 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/init-security.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "a versão do inventário tem SHA-256 local nos seis alvos", "uma versão sem hash local usa a lista da própria release", "mise asset names match the release".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/init-security.test.ts e shared/tests/commands.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "validates names, keys and systems", "user create rejects an invalid name with USAGE", "user create --dry-run and its argument check".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/init-security.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "creates an ordinary account by default and installs SSH keys as the account", "uses the distro group for ordinary and passwordless sudo", "adopting the working account preserves its password and group memberships".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/init-security.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "stops before changing permissions when account creation or group assignment fails", "validates the temporary sudo rule before installing it".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/init-security.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "server opens the Swarm ports; linux does not", "time zone is set when given", "security apply --dry-run previews the module".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/init-security.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "SSH hardening only with an authorized key, validated with sshd -t", "never turns password authentication on".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/init-security.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "Omarchy preserves its security settings, like macOS and Windows".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T010 [TEST] [TDD] [US-004] Registrar os casos de AC-010 em shared/tests/init-security.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the module records the previous state first", "the probe reads UFW, fail2ban and the files".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/init-security.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "on a clean machine everything SetupVibe made is undone", "what existed before stays".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/commands.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "security apply and shell apply plan their steps; security remove needs a record".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T013 [TEST] [TDD] Registrar os casos de AC-013 em shared/tests/init-security.test.ts — Refs: AC-013, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "a failure keeps the real error line ahead of a generic footer", "adds sudo -n with a non-interactive environment when not root", "a failed step does not stop the next ones; optional commands do not fail".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-013 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

#### Fase 2 — US-001 Preparar a máquina com init (P1)

**Objetivo**: init com requisitos e mise conferido.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts`: 93 pass, 1 skip, 0 fail.

- [x] T014 [CODE] [US-001] Implementar o init em shared/init/requirements.ts, shared/init/plan.ts e shared/commands/init.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002, T003 e o código entregue.
  - [x] **EXECUTE**: Código existente: requisitos, `initPlan`, `missingPrerequisites` e o command `init`.
  - [x] **VERIFY**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts`: 93 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/init/requirements.ts","shared/init/plan.ts","shared/commands/init.ts","shared/install/mise-sha256.json"],"commands":[{"run":"bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts","exit":0}]} -->

**Checkpoint**: `setupvibe linux init --dry-run` lista o plano.

#### Fase 3 — US-002 Criar o usuário de trabalho (P1)

**Objetivo**: usuário de trabalho.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts`: 93 pass, 1 skip, 0 fail.

- [x] T015 [CODE] [US-002] Implementar a conta de trabalho em shared/users/create.ts e o command em shared/commands/user.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005, T006 e o código entregue.
  - [x] **EXECUTE**: Código existente: `userCreatePlan`, `nopasswdStep`, `validateUserOptions` e os commands `user create` e `user nopasswd`.
  - [x] **VERIFY**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts`: 93 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/users/create.ts","shared/users/ssh-key.ts","shared/commands/user.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts","exit":0}]} -->

**Checkpoint**: `user create` recusa nome inválido com exit code 2.

#### Fase 4 — US-003 Endurecer o servidor (P1)

**Objetivo**: endurecimento do servidor.
**Teste independente**: `bun test shared/tests/init-security.test.ts`: 62 pass, 1 skip, 0 fail.

- [x] T016 [CODE] [US-003] Implementar o módulo de segurança em shared/security/plan.ts e o command em shared/commands/security.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008, T009 e o código entregue.
  - [x] **EXECUTE**: Código existente: `securityPlan`, `securitySupported`, `SWARM_PORTS` e o command `security apply`.
  - [x] **VERIFY**: `bun test shared/tests/init-security.test.ts`: 62 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/security/plan.ts","shared/commands/security.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts","exit":0}]} -->

**Checkpoint**: `security apply --dry-run` mostra o plano do módulo.

#### Fase 5 — US-004 Desfazer o módulo de segurança (P2)

**Objetivo**: módulo reversível.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts`: 93 pass, 1 skip, 0 fail.

- [x] T017 [CODE] [US-004] Implementar o registro e a remoção em shared/security/record.ts — Refs: US-004, FR-004, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011, T012 e o código entregue.
  - [x] **EXECUTE**: Código existente: `probeSecurity`, `recordStep`, `readSecurityRecord` e `securityRemovePlan`.
  - [x] **VERIFY**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts`: 93 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T017","refs":["US-004","FR-004","AC-010","AC-011","AC-012"],"files":["shared/security/record.ts","shared/commands/security.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts","exit":0}]} -->

**Checkpoint**: `security remove` desfaz só o que o SetupVibe fez.

#### Fase 6 — Executor de passos

**Objetivo**: passos com argv em array e erros legíveis.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts`: 93 pass, 1 skip, 0 fail.

- [x] T018 [CODE] Implementar o executor de passos em shared/exec/runner.ts — Refs: NFR-001, AC-013 — Depends: T002, T007, T013
  - [x] **PREP**: Confirmar os casos de T002, T007, T013 e o código entregue.
  - [x] **EXECUTE**: Código existente: o executor de `Step` com argv, `sudo -n`, ambiente não interativo e passos opcionais.
  - [x] **VERIFY**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts`: 93 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T018","refs":["NFR-001","AC-013"],"files":["shared/exec/runner.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts","exit":0}]} -->

**Checkpoint**: um passo que falha mostra a linha de erro real.

#### Fase final — Qualidade

- [x] T019 [TEST] Executar a regressão de shared/tests/init-security.test.ts, shared/tests/commands.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T014, T015, T016, T017, T018
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T013 → T014–T018 → T019.
- Tarefas paralelas: T001 a T013 são independentes; T014 a T018 tocam arquivos diferentes.
- Estratégia de MVP: US-001, sem a qual nenhum item é instalado.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; `sudo`, `ufw`, `fail2ban` e `sshd` na máquina real, simulados nos testes.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0003 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/init-security.test.ts` também carrega os testes dos métodos de instalação (spec 0005), da rede (spec 0004) e do PHP (spec 0022) → o arquivo recebe marcadores de várias specs e precisa do prefixo `SPEC-0003` em cada linha.
- O caso `security apply and shell apply plan their steps; security remove needs a record` também prova o `shell apply` da spec 0009 → marcador compartilhado.
- O teste em contêiner da dev.14 não foi repetido → a prova da execução real como root é o registro do `CHANGELOG.md`.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto antigo
  deixaria a spec falsa onde o código mudou depois.
- **DEC-002**: descrever o command `user` só nos subcommands desta entrega (`create` e `nopasswd`) e no comportamento atual deles — a spec 0018 acrescentou `list` e `sudo` e mudou a conta para comum por padrão.
- **DEC-003**: dar ao executor de passos uma fase própria ligada ao NFR-001 — a regra de argv em array vale para todo command que muda a máquina, não para uma história só.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:12:23.133Z: 1 → 5. Retroativo: init com mise por checksum, usuário de trabalho e módulo de segurança reversível; 13 cenários conferidos em testes existentes.
