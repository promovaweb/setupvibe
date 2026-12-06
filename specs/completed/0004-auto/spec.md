# Especificação integrada: Modo automático (auto) para máquinas headless e automação

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0004 |
| Slug | 0004-auto |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-06T19:14:21.204Z |
| Effort rationale | Retroativo: auto sem perguntas com plano, trava, Swarm, Docker e rede corporativa; 12 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é o command `auto`, sem perguntas, com plano em texto e resultado em JSON; não há tela. |
| Spec retroativa | Sim. Converte `specs/0004-auto.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Quem criava uma VPS, uma imagem ou um job de CI com o SetupVibe 1 rodava um script interativo, sem plano antes e sem resultado legível por máquina depois. Rede corporativa com proxy, CA própria e cache não era tratada.

#### Resultado desejado

O command `auto` prepara a máquina inteira sem perguntas, com respostas por option, variável `SETUPVIBE_*` ou arquivo, plano legível antes (`--dry-run`, `--plan`), trava de execução, eventos NDJSON e `last-run.json`. No Server cuida do Swarm, da rotação de logs do Docker, do PM2 e do Tailscale SSH; em toda edição aplica proxy, CA e cache e repete os commands de rede com espera crescente.

#### Métricas de sucesso

- `setupvibe <edição> auto --dry-run` lista o plano inteiro sem mudar a máquina.
- Os testes de `shared/tests/auto.test.ts` passam com 0 falhas.
- Uma segunda execução com a trava ocupada por processo vivo termina com o exit code 30.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0004 entregou → `auto` com respostas, NDJSON, `last-run.json`, trava, `--reboot`, proxy, CA e cache, `mise.lock`, rotação de logs do Docker, `--encrypted-network`, `--pm2-autostart`, `swarm token`, `--tailscale-ssh` e as tentativas de rede; entregue em `v2.0.0-dev.2`, `dev.5`, `dev.13` e `dev.14` (`CHANGELOG.md`).
- **R-002**: o que tem teste de unidade hoje → respostas, seleção, plano, trava, Swarm, Docker, PM2, `mise.lock`, Tailscale SSH, proxy, CA, cache e tentativas. `swarm token`, `last-run.json`, a saída NDJSON do `auto` e o reinício com `--reboot` (exit code 20) não têm caso de unidade próprio: a prova deles é o contêiner da dev.13 e da dev.14 registrado no `CHANGELOG.md`, não repetido nesta conversão.
- **R-003**: o que mudou depois → a spec 0026 trocou a edição `desktop` pela `linux`; o `live-restore` do Docker vale só na edição `linux`, como o teste atual confere.

#### Fontes e contexto consultados

- `specs/0004-auto.md`, `CHANGELOG.md`, `CLISPEC.md`, `V2.md` e `DEBIAN.md`.
- Código: `shared/commands/auto.ts`, `shared/commands/swarm.ts`, `shared/auto/answers.ts`, `shared/auto/selection.ts`, `shared/auto/plan.ts`, `shared/exec/network.ts`, `shared/exec/runner.ts`.
- Testes: `shared/tests/auto.test.ts`, `shared/tests/remaining.test.ts`, `shared/tests/init-security.test.ts`, `shared/tests/commands.test.ts`.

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

- Command `auto` com as options de usuário, Git, seleção, Swarm, rede e execução listadas na spec antiga.
- Respostas por option, variável `SETUPVIBE_*` e `--config`; plano por `--dry-run` e `--plan`.
- Trava de execução, `last-run.json`, eventos NDJSON e reinício com `--reboot`.
- Swarm, `--encrypted-network`, rotação de logs do Docker, `--pm2-autostart`, `mise.lock` e `--tailscale-ssh`.
- Proxy, CA e cache em todos os commands e tentativas de rede com espera de 2, 4 e 8 segundos.
- Command `swarm token` da edição Server.

#### Fora de escopo

- `init`, usuário de trabalho e módulo de segurança, usados pelo plano (spec 0003).
- Métodos de instalação de cada item (spec 0005).
- Testes em contêiner, no macOS e no Windows (spec 0006).

#### Atores

- **Operador de VPS ou imagem**: roda `auto` como root numa máquina nova.
- **Job de CI ou agente**: roda `auto --json` e lê o envelope e os eventos.

### 4. Princípios e restrições do projeto

- **PR-001**: o `auto` nunca pergunta; toda resposta vem de option, variável ou arquivo (`CLISPEC.md`).
- **PR-002**: o plano é mostrado antes de qualquer mudança e o resultado sai em JSON (`CLISPEC.md`).
- **PR-003**: segredo não vai no argv nem no arquivo de respostas (`V2.md`).

### 5. Histórias de usuário

#### US-001 — Responder sem perguntas e escolher os itens (P1)

Como operador de VPS, quero passar as respostas por option, variável ou arquivo e escolher os itens por perfil, `--only` e `--exclude`, para rodar o `auto` sem nenhuma pergunta.

**Por que P1**: sem respostas completas o auto não roda sem pessoa.
**Teste independente**: `bun test shared/tests/auto.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Ver o plano e rodar com trava (P1)

Como job de CI, quero o plano antes, uma trava que impede duas execuções ao mesmo tempo e, como root, a criação do usuário com a execução seguindo como ele, para preparar a máquina de forma previsível.

**Por que P1**: é o fluxo central do auto.
**Teste independente**: `bun test shared/tests/auto.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Preparar o servidor com Swarm, Docker e PM2 (P2)

Como operador de VPS, quero o Swarm (init ou join), a rede overlay cifrada, a rotação de logs do Docker, o PM2 com systemd, o `mise.lock` e o Tailscale SSH, para entregar um servidor pronto para produção.

**Por que P2**: é o que a edição server acrescenta ao auto.
**Teste independente**: `bun test shared/tests/auto.test.ts shared/tests/remaining.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Rodar em rede corporativa e instável (P2)

Como operador numa rede corporativa, quero que proxy, CA e cache cheguem a todo command, inclusive os com sudo, e que os commands de rede repitam com espera crescente, para que o auto termine numa rede com restrições.

**Por que P2**: sem isso o auto falha atrás de proxy ou com rede instável.
**Teste independente**: `bun test shared/tests/remaining.test.ts shared/tests/init-security.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Precedência das respostas

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Respostas do auto

  Scenario: option, variável e arquivo
    Given a mesma resposta numa option, numa variável SETUPVIBE_ e no arquivo
    When o auto resolve as respostas
    Then a option vence a variável, a variável vence o arquivo e listas, flags e segredos são lidos
```

#### AC-002 — Segredo no arquivo e item desconhecido são recusados

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Respostas do auto

  Scenario: entrada inválida
    Given um arquivo de respostas com segredo ou um item que o inventário não conhece
    When a pessoa roda auto
    Then o arquivo é recusado e o item desconhecido sai com erro de uso
```

#### AC-003 — Seleção por perfil, only, exclude e requisitos

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Seleção de itens

  Scenario: montar a seleção
    Given perfis, --only, --exclude, máquina headless e requisitos entre itens
    When o auto seleciona os itens
    Then sem perfil entra tudo o que instala no sistema, a máquina headless perde os gráficos, os requisitos vêm primeiro e um ciclo é informado
```

#### AC-004 — Plano completo por --dry-run e --plan

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Plano e execução

  Scenario: simulação
    Given uma máquina simulada antes e depois do init
    When a pessoa roda auto --dry-run ou auto --plan
    Then o plano começa pelo init quando falta, atualiza o índice quando não falta e é impresso ou gravado em arquivo
```

#### AC-005 — Trava de execução

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Plano e execução

  Scenario: segunda execução
    Given uma trava de outra execução
    When o auto tenta rodar
    Then um dono vivo bloqueia a segunda execução e um dono morto tem a trava assumida
```

#### AC-006 — Root cria o usuário e segue como ele

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Plano e execução

  Scenario: auto como root com --user
    Given o auto rodando como root com --user
    When o plano cria a conta e reexecuta o binário como ela
    Then os argumentos do filho perdem as options só de root e a identidade do Git, o login do Tailscale e a regra temporária de sudo entram no plano
```

#### AC-007 — Swarm init ou join e rede overlay cifrada

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Servidor

  Scenario: Swarm
    Given a edição server com --manager ou --join e --encrypted-network
    When o auto monta o plano
    Then o Swarm inicia ou entra com o token fora do argv, a segurança abre as portas do manager e a rede overlay é cifrada
```

#### AC-008 — Docker com rotação de logs e grupo

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Servidor

  Scenario: daemon do Docker
    Given um Docker nativo com daemon.json existente
    When o auto configura o Docker
    Then a rotação de logs entra em toda edição, o live-restore só na linux, as chaves existentes ficam e o usuário entra no grupo docker
```

#### AC-009 — PM2, mise.lock e Tailscale SSH

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Servidor

  Scenario: options de produção
    Given --pm2-autostart, ferramentas do mise e --tailscale-ssh por option ou variável
    When o auto monta o plano
    Then o PM2 ganha o passo do systemd, o mise.lock é gravado uma vez depois das instalações e o Tailscale SSH vem da option ou do ambiente
```

#### AC-010 — Proxy, CA e cache em todos os commands

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Rede corporativa

  Scenario: variáveis de proxy
    Given variáveis de proxy, --ca-file e --cache-dir
    When o auto roda commands, inclusive com sudo
    Then o proxy sai nas duas grafias e CA, cache e proxy chegam a toda ferramenta
```

#### AC-011 — CA e cache salvos em config.json

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Rede corporativa

  Scenario: configuração salva
    Given CA e cache gravados em config.json sem option na chamada
    When o auto monta o ambiente de rede
    Then CA e cache vêm da configuração salva
```

#### AC-012 — Commands de rede repetem com espera crescente

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Rede instável

  Scenario: falha de rede
    Given um command de rede que falha e depois funciona
    When o executor roda o passo com tentativas
    Then repete com espera crescente, roda uma vez sem tentativas e nunca repete numa simulação
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O command `auto` deve resolver as respostas por option, variável `SETUPVIBE_*` e `--config <file>`, nessa precedência, recusar segredo no arquivo e item desconhecido, e selecionar os itens por `--profile`, `--only` e `--exclude` com os requisitos primeiro.
- **FR-002**: O command `auto` deve mostrar o plano com `--dry-run` e gravá-lo com `--plan`, usar uma trava (exit code 30 com dono vivo), criar o usuário com `--user` quando roda como root e seguir como ele, gravar `last-run.json`, emitir eventos NDJSON com `--json` e tratar reinício pendente com `--reboot` (exit code 20).
- **FR-003**: Na edição Server, o `auto` deve iniciar ou entrar no Swarm (`--manager`, `--join`, `--advertise-addr`), cifrar a overlay com `--encrypted-network`, juntar a rotação de logs ao `daemon.json`, aceitar `--pm2-autostart` e `--tailscale-ssh` e gravar `~/.config/mise/mise.lock`; `swarm token <role> [--rotate]` imprime o token.
- **FR-004**: Todo command deve receber as variáveis de proxy, o bundle de `--ca-file` e o cache de `--cache-dir`, inclusive pelo sudo, e os commands de rede devem repetir com espera de 2, 4 e 8 segundos.

#### Não funcionais

- **NFR-001**: Segredos (senha, token do Swarm, chave do Tailscale) não aparecem no argv nem no arquivo de respostas. **Verificação**: casos de respostas, do root e do Swarm em `shared/tests/auto.test.ts`.

#### Erros e casos-limite

- Item desconhecido → exit code 2.
- Outra execução segura a trava → exit code 30.
- Reinício pendente → exit code 20 com `--reboot`.
- Segredo no arquivo de respostas → arquivo recusado.
- Ciclo entre requisitos → informado na seleção.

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

- `shared/auto/answers.ts`, `selection.ts`, `plan.ts` e `check.ts`: respostas, seleção, plano e conferência.
- `shared/commands/auto.ts` e `shared/commands/swarm.ts`: os commands.
- `shared/exec/network.ts`: proxy, CA e cache; `shared/exec/runner.ts`: o campo `retries` de cada passo.

#### Migrations

- Não aplicável: não há banco. `last-run.json` e a trava são arquivos novos em `~/.setupvibe/`.

#### Models

- Tipos `AutoAnswers`, `AnswersFile`, `Selection`, `AutoContext` e `AutoPlan` de `shared/auto/`.

#### Controllers e casos de uso

- Objetos `Command` de `shared/commands/auto.ts` e `shared/commands/swarm.ts`.

#### Views e experiência

- Plano em texto no `--dry-run`, arquivo de plano com `--plan`, eventos NDJSON e envelope JSON com `--json`.

#### Queries e repositórios

- Leitura do inventário, de `selection.json`, de `config.json`, do `daemon.json` existente e da trava.

#### Jobs e processamento assíncrono

- Não aplicável: o auto roda no processo chamado; o reinício segue pelo `--reboot`.

#### Estrutura de arquivos

```text
specs/completed/0004-auto/
  spec.md
shared/
  auto/answers.ts  auto/selection.ts  auto/plan.ts  auto/check.ts
  commands/auto.ts  commands/swarm.ts  exec/network.ts  exec/runner.ts
  tests/auto.test.ts  tests/remaining.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Trava de execução | arquivo de trava em `~/.setupvibe/` | PID do dono | uma por usuário |
| Última execução | `last-run.json` | resultado e passos | uma por usuário |
| Arquivo de respostas | caminho de `--config` | respostas sem segredo, formato do `config export` | lido pelo auto |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Trava | livre | auto começa | ocupada | um dono por vez |
| Trava | ocupada por dono morto | auto começa | assumida | o PID antigo não roda |

#### Migração e retenção

- Não aplicável: a spec não muda o formato de arquivo de estado.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o command `auto`, sem perguntas, com plano em texto e resultado em JSON; não há tela.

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

- CLI: `auto` com as options de usuário, Git, seleção, Swarm, rede e execução; exit codes 2, 5, 10, 11, 12, 13, 14, 20, 30 e 130.
- CLI: `swarm token <role> [--rotate]`, `data` `{ role, token }`.

#### APIs externas utilizadas

- Docker Engine, Swarm, PM2 e Tailscale na máquina real; downloads pelo proxy, CA e cache configurados.

#### Documentação das APIs consultadas

- `shared/auto/plan.ts`, `shared/exec/network.ts` e `DEBIAN.md`.

#### Eventos e outros contratos

- Eventos NDJSON do log, um por linha antes do envelope com `--json`.

### 11. Estratégia TDD

- **Unidade**: respostas, seleção, plano, trava, Swarm, Docker, PM2, rede e tentativas.
- **Integração/contrato**: `auto --dry-run` e `auto --plan` em contexto simulado.
- **BDD/aceite**: os cenários AC-001 a AC-012 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- - **E2E**: `scripts/container-test.ts --system debian:13` e o contêiner Ubuntu 24.04 server da dev.13 e da dev.14 não foram repetidos nesta conversão.
- - **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts -t "options win over variables, variables over the file\|lists, flags and secrets"`: 2 pass, 0 fail | T017 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts -t "the answers file refuses secrets\|unknown items are a usage error"`: 2 pass, 0 fail | T017 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts -t "without a profile, everything installable on the system\|profiles, --only, --exclude and requirements\|headless machines drop GUI items\|requirements come first\|cycles are reported"`: 5 pass, 0 fail | T017 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/auto.test.ts`, `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts shared/tests/commands.test.ts -t "auto --dry-run lists the whole plan\|auto --plan writes the plan to a file\|starts with init when it was not done, and refreshes the index otherwise\|auto --dry-run plans init, items, shell and the git skip"`: 4 pass, 0 fail | T017 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts -t "a live owner blocks a second run; a dead one is taken over"`: 1 pass, 0 fail | T017 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts -t "child arguments drop the root-only options\|self argv from source and compiled\|Git identity, Tailscale login and the temporary sudo rule"`: 3 pass, 0 fail | T017 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/auto.test.ts`, `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts shared/tests/remaining.test.ts -t "server: Swarm init or join, with the token kept out of the argv\|the server plan applies security and opens the Swarm ports for a manager\|--encrypted-network encrypts the overlay network"`: 3 pass, 0 fail | T017 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/remaining.test.ts`, `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts shared/tests/auto.test.ts -t "log rotation everywhere, live-restore only on the Linux edition, existing keys kept\|a native Docker install adds the daemon step\|the working user joins the docker group after a native Docker install"`: 3 pass, 0 fail | T017 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/remaining.test.ts`, `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts shared/tests/auto.test.ts -t "--pm2-autostart adds the systemd startup step\|mise tools are locked once after their installs\|--tailscale-ssh comes from the option or the environment"`: 3 pass, 0 fail | T017 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "proxy variables get both cases; CA and cache reach every tool\|commands, including sudo ones, carry the proxy"`: 2 pass, 0 fail | T017 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "CA and cache fall back to config\.json network"`: 1 pass, 0 fail | T017 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "retries a failing command with a growing wait, then succeeds\|commands without retries run once; dry runs never retry\|network install commands carry retries"`: 3 pass, 0 fail | T017 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/auto.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Unidade e command | `shared/tests/auto.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Unidade | `shared/tests/auto.test.ts` | Passed: 5 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade e command | `shared/tests/auto.test.ts`, `shared/tests/commands.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/auto.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade | `shared/tests/auto.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Unidade | `shared/tests/auto.test.ts`, `shared/tests/remaining.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/remaining.test.ts`, `shared/tests/auto.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/remaining.test.ts`, `shared/tests/auto.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Unidade | `shared/tests/remaining.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | Unidade | `shared/tests/remaining.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Unidade | `shared/tests/init-security.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0004` (antes com `--allow-draft`) e `specsfy gate findings 0004`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 12, DEC 3; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0004` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 17 tarefas, 12 TDD, 4 CODE, 1 regressão; 21 de 21 IDs cobertos. As 12 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0004`, `specsfy gate acceptance 0004`, `specsfy gate evidence 0004 --delivery` e `specsfy verify --spec 0004`
- **Achados**:
  - `gate trace`: aprovado, 21 de 21 IDs cobertos em 4 arquivos de teste, com 32 linhas de marcador `// SPECSFY: SPEC-0004 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 12 de 12 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T013 a T016 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T017): `bun test shared/tests/auto.test.ts shared/tests/commands.test.ts shared/tests/init-security.test.ts shared/tests/remaining.test.ts`. A primeira execução, com `HOME` no `/tmp` (tmpfs com 3,2 GB livres), deu 141 pass, 1 skip, 3 fail: os casos que chamam `auto` ou `security apply` pararam no preflight de disco (`DISK_SPACE`, exit 14, que pede 10 GB livres na pasta pessoal), sem relação com o código da spec. Repetida com `HOME` e `TMPDIR` no disco: 144 pass, 1 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0004`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.2`, `dev.5`, `dev.13` e `dev.14`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/auto.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "options win over variables, variables over the file", "lists, flags and secrets".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/auto.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the answers file refuses secrets", "unknown items are a usage error".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/auto.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "without a profile, everything installable on the system", "profiles, --only, --exclude and requirements", "headless machines drop GUI items", "requirements come first", "cycles are reported".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 5 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/auto.test.ts e shared/tests/commands.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "auto --dry-run lists the whole plan", "auto --plan writes the plan to a file", "starts with init when it was not done, and refreshes the index otherwise", "auto --dry-run plans init, items, shell and the git skip".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/auto.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "a live owner blocks a second run; a dead one is taken over".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/auto.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "child arguments drop the root-only options", "self argv from source and compiled", "Git identity, Tailscale login and the temporary sudo rule".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/auto.test.ts e shared/tests/remaining.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "server: Swarm init or join, with the token kept out of the argv", "the server plan applies security and opens the Swarm ports for a manager", "--encrypted-network encrypts the overlay network".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/remaining.test.ts e shared/tests/auto.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "log rotation everywhere, live-restore only on the Linux edition, existing keys kept", "a native Docker install adds the daemon step", "the working user joins the docker group after a native Docker install".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/remaining.test.ts e shared/tests/auto.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "--pm2-autostart adds the systemd startup step", "mise tools are locked once after their installs", "--tailscale-ssh comes from the option or the environment".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T010 [TEST] [TDD] [US-004] Registrar os casos de AC-010 em shared/tests/remaining.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "proxy variables get both cases; CA and cache reach every tool", "commands, including sudo ones, carry the proxy".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/remaining.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "CA and cache fall back to config.json network".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/init-security.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "retries a failing command with a growing wait, then succeeds", "commands without retries run once; dry runs never retry", "network install commands carry retries".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

#### Fase 2 — US-001 Responder sem perguntas e escolher os itens (P1)

**Objetivo**: respostas e seleção sem perguntas.
**Teste independente**: `bun test shared/tests/auto.test.ts`: 34 pass, 0 fail.

- [x] T013 [CODE] [US-001] Implementar as respostas em shared/auto/answers.ts e a seleção em shared/auto/selection.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002, T003 e o código entregue.
  - [x] **EXECUTE**: Código existente: `resolveAnswers`, `readAnswersFile`, `selectItems` e `orderByRequirements`.
  - [x] **VERIFY**: `bun test shared/tests/auto.test.ts`: 34 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/auto/answers.ts","shared/auto/selection.ts"],"commands":[{"run":"bun test shared/tests/auto.test.ts","exit":0}]} -->

**Checkpoint**: o arquivo de respostas com segredo é recusado.

#### Fase 3 — US-002 Ver o plano e rodar com trava (P1)

**Objetivo**: plano, trava e execução como o usuário.
**Teste independente**: `bun test shared/tests/auto.test.ts shared/tests/commands.test.ts`: 65 pass, 0 fail.

- [x] T014 [CODE] [US-002] Implementar o plano em shared/auto/plan.ts e o command em shared/commands/auto.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005, T006 e o código entregue.
  - [x] **EXECUTE**: Código existente: `autoPlan`, a trava, a reexecução como o usuário e o command `auto`.
  - [x] **VERIFY**: `bun test shared/tests/auto.test.ts shared/tests/commands.test.ts`: 65 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/auto/plan.ts","shared/commands/auto.ts"],"commands":[{"run":"bun test shared/tests/auto.test.ts shared/tests/commands.test.ts","exit":0}]} -->

**Checkpoint**: `auto --dry-run` lista o plano inteiro.

#### Fase 4 — US-003 Preparar o servidor com Swarm, Docker e PM2 (P2)

**Objetivo**: servidor pronto para produção.
**Teste independente**: `bun test shared/tests/auto.test.ts shared/tests/remaining.test.ts`: 51 pass, 0 fail.

- [x] T015 [CODE] [US-003] Implementar o Swarm e o Docker em shared/auto/plan.ts e o command em shared/commands/swarm.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008, T009 e o código entregue.
  - [x] **EXECUTE**: Código existente: `swarmSteps`, `daemonSettings`, os passos do PM2 e do `mise.lock` e o command `swarm token`.
  - [x] **VERIFY**: `bun test shared/tests/auto.test.ts shared/tests/remaining.test.ts`: 51 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/auto/plan.ts","shared/commands/swarm.ts"],"commands":[{"run":"bun test shared/tests/auto.test.ts shared/tests/remaining.test.ts","exit":0}]} -->

**Checkpoint**: o plano do server traz Swarm, Docker e PM2.

#### Fase 5 — US-004 Rodar em rede corporativa e instável (P2)

**Objetivo**: rede corporativa e instável.
**Teste independente**: `bun test shared/tests/remaining.test.ts shared/tests/init-security.test.ts`: 79 pass, 1 skip, 0 fail.

- [x] T016 [CODE] [US-004] Implementar a rede em shared/exec/network.ts e as tentativas em shared/exec/runner.ts — Refs: US-004, FR-004, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011, T012 e o código entregue.
  - [x] **EXECUTE**: Código existente: `networkEnv`, `applyNetworkOptions`, `savedNetworkSettings`, `NETWORK_OPTIONS` e o campo `retries`.
  - [x] **VERIFY**: `bun test shared/tests/remaining.test.ts shared/tests/init-security.test.ts`: 79 pass, 1 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-004","FR-004","AC-010","AC-011","AC-012"],"files":["shared/exec/network.ts","shared/exec/runner.ts"],"commands":[{"run":"bun test shared/tests/remaining.test.ts shared/tests/init-security.test.ts","exit":0}]} -->

**Checkpoint**: um command com sudo leva o proxy.

#### Fase final — Qualidade

- [x] T017 [TEST] Executar a regressão de shared/tests/auto.test.ts, shared/tests/commands.test.ts, shared/tests/remaining.test.ts, shared/tests/init-security.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T013, T014, T015, T016
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/auto.test.ts shared/tests/commands.test.ts shared/tests/remaining.test.ts shared/tests/init-security.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013–T016 → T017.
- Tarefas paralelas: T001 a T012 são independentes; T013 a T016 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, o auto sem perguntas com plano e trava.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; Docker, PM2 e Tailscale só na máquina real, simulados nos testes; specs 0003 e 0005 para init e métodos.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0004 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `swarm token`, `last-run.json`, a saída NDJSON e o `--reboot` não têm caso de unidade → uma regressão neles só aparece no contêiner do CI.
- Os casos de tentativa de rede ficam em `shared/tests/init-security.test.ts`, que também serve às specs 0003 e 0005 → marcador com prefixo `SPEC-0004`.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto antigo
  deixaria a spec falsa onde o código mudou depois.
- **DEC-002**: registrar sem evidência inventada as capacidades sem caso de unidade (`swarm token`, `last-run.json`, NDJSON e `--reboot`) — elas existem no código e foram provadas em contêiner nas dev.13 e dev.14, sem nova execução nesta conversão.
- **DEC-003**: descrever o `live-restore` só na edição `linux` — a spec 0026 trocou a edição `desktop` pela `linux`.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:14:21.204Z: 1 → 5. Retroativo: auto sem perguntas com plano, trava, Swarm, Docker e rede corporativa; 12 cenários conferidos em testes existentes.
