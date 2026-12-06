# Especificação integrada: Edição Remote para Debian e Ubuntu

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0017 |
| Slug | 0017-remote-edition |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-06T19:18:17.831Z |
| Effort rationale | Retroativo: remote init com conta, base, shell e pareamento, commands tailscale e doctor da Remote; 12 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é o `remote init`, os commands `tailscale` e o `doctor` no CLI; as telas da Remote pertencem às specs 0007 e 0013. |
| Spec retroativa | Sim. Converte `specs/0017-remote-edition.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O primeiro percurso de uso definido em 30/11/2026 é instalar o executável
numa VPS Debian ou Ubuntu, preparar a máquina e programar nela por SSH. Até
então, preparar a conta de trabalho, a chave, o shell, o mise e o Tailscale
numa VPS exigia vários commands manuais e não havia como publicar um serviço
local só dentro da tailnet.

#### Resultado desejado

A edição `remote` entrega um ambiente de desenvolvimento headless: `remote
init` prepara o Debian ou o Ubuntu com conta de trabalho, acesso por chave,
Git, Zsh, mise, Starship, OpenSSH e Tailscale; os commands `tailscale` mostram
o estado, pareiam a máquina, conferem a rede e publicam rotas privadas pelo
Tailscale Serve; o `doctor` aponta o que falta.

#### Métricas de sucesso

- `setupvibe remote init` numa VPS Debian 12, Debian 13 ou Ubuntu 24.04 deixa
  a conta acessível por chave e a máquina pareada na tailnet.
- A segunda execução do `remote init` não repete operações de APT nem troca
  credenciais da conta.
- Os testes de `shared/tests/remote-init.test.ts`,
  `shared/tests/remote-coverage.test.ts`, `shared/tests/remote-edition.test.ts`
  e `shared/tests/remote-network-cli.test.ts` passam com 0 falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0017 entregou → a edição `remote` com o
  `init` próprio, os commands `tailscale status`, `netcheck`, `login`,
  `serve list`, `serve add` e `serve remove`, os achados da Remote no
  `doctor` e o manual em português e inglês; entregue em `v2.0.0-dev.35` e
  `v2.0.0-dev.39` (`CHANGELOG.md`).
- **R-002**: onde a edição é definida hoje → em `platforms/editions.ts`, com
  os manuais em `remote/docs/` e `remote/src/docs.ts`; a spec 0023 reuniu ali
  as edições sem pasta própria de código. O preparo segue em
  `shared/commands/remote-init.ts` e `shared/init/remote-*.ts`.
- **R-003**: as descrições dos commands `tailscale` → continuam em português
  no registry (`shared/commands/remote-tailscale.ts`), contra a regra de
  texto de CLI em inglês anotada na spec antiga em 2026-12-05. Nenhuma spec
  posterior corrigiu; fica registrado na seção 16, fora das AC.
- **R-004**: `--port` e `--path` obrigatórias em `serve add` e `serve remove`
  → declaradas pela spec 0019, que tem as AC desse contrato.

#### Fontes e contexto consultados

- `specs/0017-remote-edition.md`, `CHANGELOG.md`, `CLISPEC.md`, `V2.md`,
  `DEBIAN.md` e `remote/docs/`.
- Código: `platforms/editions.ts`, `shared/commands/remote-init.ts`,
  `shared/init/remote-account.ts`, `shared/init/remote-environment.ts`,
  `shared/init/remote-packages.ts`, `shared/init/remote-network.ts`,
  `shared/commands/remote-tailscale.ts`, `shared/ops/remote-doctor.ts`.
- Testes: `shared/tests/remote-init.test.ts`, `shared/tests/remote-coverage.test.ts`,
  `shared/tests/remote-edition.test.ts`, `shared/tests/remote-network-cli.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e a receita de conversão retroativa do
  piloto da spec 0001.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a matriz de contêineres da dev.35 entra como evidência? → **A**: não;
  ela não foi rodada nesta conversão. A evidência são os testes de unidade e
  de integração rodados em 2026-12-06.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- `remote init` com conta, chave, Git, Zsh, mise, Starship, OpenSSH e Tailscale.
- Commands `tailscale status`, `tailscale netcheck` e `tailscale login`.
- Commands `tailscale serve list`, `tailscale serve add` e `tailscale serve remove`.
- Achados da Remote no `doctor`.

#### Fora de escopo

- Options obrigatórias e exit codes declarados dos commands `tailscale`
  (spec 0019).
- Telas Tailscale e Máquina da TUI (spec 0013).
- Gestão de contas Linux fora do `remote init` (spec 0018).
- Manuais da Remote: cobertos pela documentação das sete edições (spec 0025).

#### Atores

- **Pessoa usuária**: prepara uma VPS e programa nela por SSH.
- **Script ou agente**: roda o `remote init` com arquivo de respostas e lê o
  resultado em JSON.

### 4. Princípios e restrições do projeto

- **PR-001**: nada muda na máquina antes da checagem da edição, do sistema e
  das respostas (`CLISPEC.md`).
- **PR-002**: credenciais nunca passam pelo argv nem aparecem na saída
  (`DEBIAN.md`).
- **PR-003**: a Remote só roda em Debian e Ubuntu, inclusive como convidados
  do WSL (`V2.md`).

### 5. Histórias de usuário

#### US-001 — Preparar a conta de trabalho com segurança (P1)

Como pessoa usuária, quero que o `remote init` crie ou adote a conta de
trabalho com acesso por chave, recusando entradas inválidas antes de mudar a
máquina, para entrar na VPS por SSH sem senha.

**Por que P1**: sem a conta não há como programar na VPS.
**Teste independente**: `bun test shared/tests/remote-init.test.ts shared/tests/remote-coverage.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Instalar e reparar só o que falta na base (P1)

Como pessoa usuária, quero que o `remote init` instale a base de pacotes e o
ambiente do shell e, na execução seguinte, repare só o que falta, para rodar
o preparo de novo sem medo.

**Por que P1**: a reexecução é o caminho de conserto da VPS.
**Teste independente**: `bun test shared/tests/remote-init.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Parear a VPS na tailnet (P1)

Como pessoa usuária, quero parear a máquina na tailnet por chave ou por URL e
QR no terminal e ver o estado do daemon, para acessar a VPS pela rede privada.

**Por que P1**: o acesso previsto para a Remote é pela tailnet.
**Teste independente**: `bun test shared/tests/remote-init.test.ts shared/tests/remote-edition.test.ts shared/tests/remote-coverage.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Publicar serviços na tailnet e diagnosticar a Remote (P2)

Como pessoa usuária, quero publicar um serviço local pelo Tailscale Serve e ver
no `doctor` o que falta na Remote, para testar aplicações pela tailnet.

**Por que P2**: completa o percurso depois do preparo.
**Teste independente**: `bun test shared/tests/remote-edition.test.ts shared/tests/remote-network-cli.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Entrada inválida ou edição errada é recusada antes de mudar

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Conta de trabalho

  Scenario: entradas recusadas
    Given um nome reservado, uma home insegura, um shell restrito, uma entrada com várias linhas ou outra edição
    When a pessoa roda remote init
    Then o SetupVibe recusa antes de detectar ou alterar a máquina e não imprime a entrada recusada
```

#### AC-002 — Credenciais e chave entregues por stdin

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Conta de trabalho

  Scenario: criação da conta
    Given uma conta nova com senha e uma chave pública
    When o SetupVibe cria a conta e instala a chave
    Then a senha e a chave vão por stdin e a chave fica no HOME do convidado
```

#### AC-003 — Reexecução preserva a chave e confere o sudo sem mudar

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Conta de trabalho

  Scenario: conta existente
    Given uma conta com authorized_keys e uma política de sudo
    When o remote init roda de novo
    Then authorized_keys mantém opções, comentários e modos e o sudo é conferido sem alteração
```

#### AC-004 — Base completa não dispara APT

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Base de pacotes

  Scenario: base já instalada
    Given todos os pacotes da base, inclusive os retidos
    When o SetupVibe confere a base
    Then nenhuma operação de APT é feita
```

#### AC-005 — Reparo só do pacote que falta

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Base de pacotes

  Scenario: base incompleta
    Given conffiles restantes, um pacote desempacotado ou o pacote do Tailscale ausente
    When o SetupVibe confere a base
    Then repara apenas os pacotes afetados e, para o Tailscale, confere repositório e pacote
```

#### AC-006 — PATH por SSH sem apagar os dotfiles da pessoa

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Ambiente do shell

  Scenario: bloco gerenciado
    Given dotfiles pessoais com permissões próprias
    When o SetupVibe grava o PATH usado por SSH
    Then preserva os dotfiles, as permissões, a cópia original e um único bloco gerenciado
```

#### AC-007 — Pareamento por chave sem gastar a chave à toa

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Pareamento na tailnet

  Scenario: chave de pareamento
    Given uma máquina já conectada, uma chave válida ou uma chave recusada
    When o SetupVibe pareia a máquina
    Then não gasta a chave quando já conectada, entrega a chave por stdin com tempo limite e mostra a recusa sem repetir a saída do tailscale
```

#### AC-008 — Pareamento interativo no terminal e próxima ação em automação

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Pareamento na tailnet

  Scenario: sem chave
    Given uma sessão interativa ou uma automação sem chave
    When o SetupVibe precisa parear
    Then a URL fica no terminal e a automação recebe a próxima ação sem URL temporária
```

#### AC-009 — Estado do daemon distinguido

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Pareamento na tailnet

  Scenario: daemon em estados diferentes
    Given um daemon ausente, iniciando, com autorização pendente ou conectado
    When o SetupVibe consulta o estado
    Then o doctor distingue cada caso e o pareamento espera o daemon sair de Starting
```

#### AC-010 — Destino do Serve validado

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Tailscale Serve

  Scenario: rota e destino
    Given uma porta e uma rota para publicar
    When a pessoa roda tailscale serve add
    Then o destino é um serviço HTTP local e a rota é validada
```

#### AC-011 — Serve confirma o estado e preserva rotas em conflito

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Tailscale Serve

  Scenario: publicar e remover
    Given rotas já publicadas por outra ferramenta
    When a pessoa adiciona ou remove uma rota
    Then o SetupVibe confirma o estado observado e preserva as rotas em conflito
```

#### AC-012 — Doctor reconhece o gerenciador escolhido

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Diagnóstico da Remote

  Scenario: ferramenta instalada pelo gerenciador nativo
    Given uma ferramenta que o inventário instala pelo APT nesta distribuição
    When o doctor confere a Remote
    Then reconhece o gerenciador escolhido e não aponta a ferramenta como ausente
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve, no `remote init`, validar nome, home, shell e
  respostas antes de qualquer mudança, recusar outra edição, criar ou adotar a
  conta de trabalho com senha e chave entregues por stdin e conferir a
  política de sudo sem alterá-la numa conta existente.
- **FR-002**: O sistema deve instalar a base de pacotes do Debian ou do Ubuntu,
  sem operação de APT quando a base está completa, reparar só os pacotes
  afetados e gravar o PATH usado por SSH num único bloco gerenciado.
- **FR-003**: O sistema deve parear a máquina na tailnet por chave entregue por
  stdin, com tempo limite, ou por URL e QR no terminal, informar a próxima
  ação em automação e mostrar o estado do daemon em `tailscale status` e no
  `doctor`.
- **FR-004**: O sistema deve listar, adicionar e remover rotas do Tailscale
  Serve para serviços HTTP locais, confirmando o estado observado, e o
  `doctor` deve reconhecer as ferramentas instaladas pelo gerenciador nativo.

#### Não funcionais

- **NFR-001**: Senhas, chaves de pareamento e entradas recusadas nunca passam
  pelo argv nem aparecem na saída. **Verificação**: `bun test shared/tests/remote-init.test.ts`
  (casos de stdin, de entrada multilinha e de chave recusada).

#### Erros e casos-limite

- Outra edição → recusa antes de detectar o sistema.
- Entrada com várias linhas ou nome reservado → recusa sem imprimir a entrada.
- Chave do OpenSSH recusada → a conta não é criada.
- Falha do APT → a etapa é nomeada e nenhuma conta é criada.
- Chave de pareamento recusada → falha sem repetir a saída do tailscale.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy;
a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript, OpenTUI 0.9.9, zod 4 e o SDK do MCP
  (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `shared/commands/remote-init.ts`: command `remote init`.
- `shared/init/remote-account.ts`: validação, conta, chave e sudo.
- `shared/init/remote-packages.ts` e `shared/init/remote-environment.ts`: base
  de pacotes, OpenSSH e ambiente do shell.
- `shared/init/remote-network.ts`: pacotes e pareamento do Tailscale.
- `shared/commands/remote-tailscale.ts`: commands `tailscale`.
- `shared/ops/remote-doctor.ts`: achados da Remote.

#### Migrations

- Não aplicável: não há banco nem arquivo de estado novo nesta spec.

#### Models

- Tipos TS das respostas do `remote init` e do estado do Tailscale; o
  arquivo de respostas é validado antes de procurar o usuário.

#### Controllers e casos de uso

- Objetos `Command` `remoteInitCommand` e `remoteTailscaleCommand`.

#### Views e experiência

- Saída em texto, QR no terminal no `tailscale login` e envelope JSON.

#### Queries e repositórios

- Consulta ao NSS, ao `dpkg`, ao `tailscale status --json` e ao Serve.

#### Jobs e processamento assíncrono

- Não aplicável; o pareamento por chave tem tempo limite.

#### Estrutura de arquivos

```text
specs/completed/0017-remote-edition/
  spec.md
platforms/editions.ts
shared/commands/remote-init.ts  shared/commands/remote-tailscale.ts
shared/init/remote-account.ts  shared/init/remote-environment.ts
shared/init/remote-packages.ts  shared/init/remote-network.ts
shared/ops/remote-doctor.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Conta de trabalho | login no NSS | UID, home, shell, grupos e authorized_keys | uma por máquina preparada |
| Rota do Serve | rota e protocolo | destino HTTP local, porta | várias por máquina |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Conta de trabalho | ausente no NSS | `remote init` com senha ou chave | criada | só um login ausente permite criação |
| Máquina na tailnet | NeedsLogin | chave ou login interativo | Running | já conectada não consome a chave |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o CLI; as telas da Remote
  ficam nas specs 0007 e 0013.

#### Stack e convenções de interface

- Não aplicável nesta spec.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe remote <command>` diretamente.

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

- CLI: `remote init`, `tailscale status`, `tailscale netcheck`,
  `tailscale login`, `tailscale serve list`, `tailscale serve add`
  (`--path`, `--http`, `--port`, `--dry-run`) e `tailscale serve remove`
  (`--path`, `--http`, `--dry-run`).

#### APIs externas utilizadas

- O cliente `tailscale` local e o repositório APT do Tailscale, com a
  impressão digital do inventário.

#### Documentação das APIs consultadas

- `shared/commands/remote-tailscale.ts` e `shared/init/remote-network.ts`.

#### Eventos e outros contratos

- Nenhum.

### 11. Estratégia TDD

- **Unidade**: validação de conta, base de pacotes, PATH, pareamento e Serve.
- **Integração/contrato**: `remote init` por processo e Serve com cliente falso.
- **BDD/aceite**: os cenários AC-001 a AC-012 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável nesta conversão; a matriz de contêineres da dev.35
  não foi rodada de novo.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/remote-init.test.ts` e `shared/tests/remote-coverage.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-init.test.ts shared/tests/remote-coverage.test.ts -t "rejects reserved names\|rejects malformed and multiline\|recusa uma edição que não é Remote"`: 3 pass | T017 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/remote-init.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-init.test.ts -t "creation sends credentials on stdin only\|a instalação da chave usa o HOME"`: 2 pass | T017 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/remote-init.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-init.test.ts -t "authorized_keys stays valid\|existing sudo policy is checked"`: 2 pass | T017 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/remote-init.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-init.test.ts -t "the complete base, including held"`: 1 pass | T017 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/remote-init.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-init.test.ts -t "remaining conffiles\|one absent tailscale package"`: 2 pass | T017 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/remote-init.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-init.test.ts -t "keeps personal dotfiles"`: 1 pass | T017 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/remote-init.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-init.test.ts -t "already connected never consumes\|key enrollment uses stdin\|rejected keys surface"`: 3 pass | T017 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/remote-init.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-init.test.ts -t "interactive auth URLs stay\|automation reports the next action"`: 2 pass | T017 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/remote-edition.test.ts` e `shared/tests/remote-coverage.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-edition.test.ts shared/tests/remote-coverage.test.ts -t "doctor distingue falta do daemon\|pairRemote espera o daemon"`: 2 pass | T017 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/remote-edition.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-edition.test.ts -t "o destino de Serve"`: 1 pass | T017 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/remote-network-cli.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-network-cli.test.ts -t "Serve confirma"`: 1 pass | T017 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/remote-edition.test.ts` | Não observado (retroativo) | `bun test shared/tests/remote-edition.test.ts -t "doctor reconhece o gerenciador"`: 1 pass | T017 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade e integração | `shared/tests/remote-init.test.ts`, `shared/tests/remote-coverage.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Unidade | `shared/tests/remote-init.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Unidade | `shared/tests/remote-init.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/remote-init.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/remote-init.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Unidade | `shared/tests/remote-init.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Unidade | `shared/tests/remote-init.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/remote-init.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/remote-edition.test.ts`, `shared/tests/remote-coverage.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Unidade | `shared/tests/remote-edition.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | Integração | `shared/tests/remote-network-cli.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Unidade | `shared/tests/remote-edition.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0017` (antes com `--allow-draft`) e `specsfy gate findings 0017`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 12, DEC 2; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0017` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 17 tarefas, 12 TDD, 4 CODE, 1 regressão; 21 de 21 IDs cobertos. As 12 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0017`, `specsfy gate acceptance 0017`, `specsfy gate evidence 0017 --delivery` e `specsfy verify --spec 0017`
- **Achados**:
  - `gate trace`: aprovado, 21 de 21 IDs cobertos em 4 arquivos de teste, com 21 linhas de marcador `// SPECSFY: SPEC-0017 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 12 de 12 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T013 a T016 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T017): `bun test shared/tests/remote-coverage.test.ts shared/tests/remote-edition.test.ts shared/tests/remote-init.test.ts shared/tests/remote-network-cli.test.ts`: 70 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0017`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.35` e `v2.0.0-dev.39`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/remote-init.test.ts e shared/tests/remote-coverage.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "rejects reserved names, unsafe houses, restricted shells and UID aliases", "rejects malformed and multiline input without printing it" e "recusa uma edição que não é Remote antes de detectar ou alterar a máquina".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/remote-init.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "creation sends credentials on stdin only" e "a instalação da chave usa o HOME do convidado e entrega a chave por stdin".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem senha e chave.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/remote-init.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "authorized_keys stays valid and preserves options, comments and file modes on rerun" e "existing sudo policy is checked without mutation".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O caso de authorized_keys só roda no Linux; nesta máquina rodou.

- [x] T004 [TEST] [TDD] [US-002] Registrar o caso de AC-004 em shared/tests/remote-init.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "the complete base, including held packages, causes no APT operations".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre a base completa.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/remote-init.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "remaining conffiles and unpacked packages trigger only their own repair" e "one absent tailscale package triggers repository and package checks".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os dois reparos.

- [x] T006 [TEST] [TDD] [US-002] Registrar o caso de AC-006 em shared/tests/remote-init.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "keeps personal dotfiles, permissions, the original backup and a single managed block".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O caso do `zsh -c` sem terminal também cobre o PATH, mas o nome dele tem parênteses no `skipIf` e ficou fora da lista de marcadores.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/remote-init.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "already connected never consumes the enrollment key", "key enrollment uses stdin, bounds its wait and rechecks device approval" e "rejected keys surface a failure without replaying output from tailscale".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os três desfechos da chave.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/remote-init.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "interactive auth URLs stay on the terminal" e "automation reports the next action without a temporary URL".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os dois modos sem chave.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/remote-edition.test.ts e shared/tests/remote-coverage.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "doctor distingue falta do daemon, autorização pendente e conexão" e "pairRemote espera o daemon sair de Starting antes de declarar conexão".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o diagnóstico e a espera.

- [x] T010 [TEST] [TDD] [US-004] Registrar o caso de AC-010 em shared/tests/remote-edition.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "o destino de Serve é um serviço HTTP local e a rota é validada".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre destino e rota.

- [x] T011 [TEST] [TDD] [US-004] Registrar o caso de AC-011 em shared/tests/remote-network-cli.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "Serve confirma o estado observado e preserva rotas em conflito".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso roda o CLI com um cliente falso.

- [x] T012 [TEST] [TDD] [US-004] Registrar o caso de AC-012 em shared/tests/remote-edition.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "doctor reconhece o gerenciador que o inventário escolheu para o SO".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre o gerenciador nativo.

#### Fase 2 — US-001 Preparar a conta de trabalho com segurança (P1)

**Objetivo**: validação, conta, chave e sudo.
**Teste independente**: `bun test shared/tests/remote-init.test.ts shared/tests/remote-coverage.test.ts`.

- [x] T013 [CODE] [US-001] Implementar a conta de trabalho em shared/init/remote-account.ts e shared/commands/remote-init.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.35`.
  - [x] **EXECUTE**: Código existente: `validateRemoteName`, `validateLogin`, `inspectHome`, `createAccountStep`, `installKeyStep`, `verifyAccountSudo` e `remoteInitCommand`.
  - [x] **VERIFY**: Commands das linhas AC-001, AC-002 e AC-003 da seção 11, juntos no comentário abaixo: 7 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/init/remote-account.ts","shared/commands/remote-init.ts"],"commands":[{"run":"bun test shared/tests/remote-init.test.ts shared/tests/remote-coverage.test.ts -t \"rejects reserved names|rejects malformed and multiline|recusa uma edição que não é Remote|creation sends credentials on stdin only|a instalação da chave usa o HOME|authorized_keys stays valid|existing sudo policy is checked\"","exit":0}]} -->

**Checkpoint**: a conta de trabalho aceita login por chave.

#### Fase 3 — US-002 Instalar e reparar só o que falta na base (P1)

**Objetivo**: base de pacotes, OpenSSH e ambiente do shell.
**Teste independente**: `bun test shared/tests/remote-init.test.ts`.

- [x] T014 [CODE] [US-002] Implementar a base e o ambiente em shared/init/remote-packages.ts e shared/init/remote-environment.ts — Refs: US-002, FR-002, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006.
  - [x] **EXECUTE**: Código existente: `remotePackages`, `checkSshServer`, `applyRemote`, `remoteSshPathStep` e `prepareEnvironment`.
  - [x] **VERIFY**: Commands das linhas AC-004, AC-005 e AC-006 da seção 11, juntos no comentário abaixo: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-002","AC-004","AC-005","AC-006"],"files":["shared/init/remote-packages.ts","shared/init/remote-environment.ts"],"commands":[{"run":"bun test shared/tests/remote-init.test.ts -t \"the complete base, including held|remaining conffiles|one absent tailscale package|keeps personal dotfiles\"","exit":0}]} -->

#### Fase 4 — US-003 Parear a VPS na tailnet (P1)

**Objetivo**: pareamento por chave ou interativo e estado do daemon.
**Teste independente**: `bun test shared/tests/remote-init.test.ts shared/tests/remote-edition.test.ts shared/tests/remote-coverage.test.ts`.

- [x] T015 [CODE] [US-003] Implementar o pareamento em shared/init/remote-network.ts e shared/commands/remote-tailscale.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009.
  - [x] **EXECUTE**: Código existente: `tailscalePackages`, `pairRemote` e `loginWithQr`.
  - [x] **VERIFY**: Commands das linhas AC-007, AC-008 e AC-009 da seção 11, juntos no comentário abaixo: 7 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: o QR é texto no terminal, sem tela da TUI.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/init/remote-network.ts","shared/commands/remote-tailscale.ts"],"commands":[{"run":"bun test shared/tests/remote-init.test.ts shared/tests/remote-edition.test.ts shared/tests/remote-coverage.test.ts -t \"already connected never consumes|key enrollment uses stdin|rejected keys surface|interactive auth URLs stay|automation reports the next action|doctor distingue falta do daemon|pairRemote espera o daemon\"","exit":0}]} -->

#### Fase 5 — US-004 Publicar serviços na tailnet e diagnosticar a Remote (P2)

**Objetivo**: Tailscale Serve e achados do `doctor`.
**Teste independente**: `bun test shared/tests/remote-edition.test.ts shared/tests/remote-network-cli.test.ts`.

- [x] T016 [CODE] [US-004] Implementar o Serve e os achados em shared/commands/remote-tailscale.ts e shared/ops/remote-doctor.ts — Refs: US-004, FR-004, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011 e T012.
  - [x] **EXECUTE**: Código existente: `serveTarget`, `remoteTailscaleCommand`, `remoteBaseFindings`, `verifyRemoteBase` e `remoteNetworkFinding`.
  - [x] **VERIFY**: `bun test shared/tests/remote-edition.test.ts shared/tests/remote-network-cli.test.ts`: 6 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: As descrições dos commands `tailscale` seguem em português; ver R-003.
  <!-- specsfy:evidence {"task":"T016","refs":["US-004","FR-004","AC-010","AC-011","AC-012"],"files":["shared/commands/remote-tailscale.ts","shared/ops/remote-doctor.ts"],"commands":[{"run":"bun test shared/tests/remote-edition.test.ts shared/tests/remote-network-cli.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T017 [TEST] Executar a regressão de shared/tests/remote-init.test.ts, shared/tests/remote-coverage.test.ts, shared/tests/remote-edition.test.ts e shared/tests/remote-network-cli.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T013, T014, T015, T016
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: Rodar as quatro suítes e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013–T016 → T017.
- Tarefas paralelas: T001 a T012 são independentes; T013 a T016 tocam
  arquivos diferentes, salvo `shared/commands/remote-tailscale.ts` em T015 e T016.
- Estratégia de MVP: US-001 e US-002, que deixam a VPS acessível por SSH.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; nos testes, `zsh` e Linux para os casos com `skipIf`.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0017 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- As descrições dos commands `tailscale` seguem em português (R-003).
- A matriz de contêineres da Remote (Debian 12, Debian 13 e Ubuntu 24.04, x64
  e ARM64) não foi rodada nesta conversão; a evidência é de unidade e de
  integração.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto
  antigo deixaria a spec falsa.
- **DEC-002**: o contrato das options obrigatórias do Serve fica com a spec
  0019 e os manuais da Remote com a spec 0025 — assim cada arquivo de teste
  de contrato e de documentação fica declarado por uma spec só.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:18:17.831Z: 1 → 6. Retroativo: remote init com conta, base, shell e pareamento, commands tailscale e doctor da Remote; 12 cenários conferidos em testes existentes.
