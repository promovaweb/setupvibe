# Especificação integrada: Senha do sudo na tela para operações da web

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0036 |
| Slug | 0036-web-sudo-password-prompt |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-06 |
| Effort rationale | Segredo de root atravessa dois processos (serviço e command) sem tocar disco, argv, ambiente ou log; convive com o stdin_secret; precisa de limitador próprio e de prova real do sudo num contêiner. |
| ClickUp Task | |
| Milestones | |
| Especialistas | specsfy-specialist-application-security (padrão) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Nas edições `remote`, `linux` e `omarchy`, o serviço web (spec 0029) roda
como o usuário comum. Toda operação da web que precisa de root (instalar,
remover, atualizar, criar usuário, conceder sudo, `doctor --fix`, login do
Tailscale por URL) roda o command em subprocesso sem terminal, e o runner
chama `sudo -n` (`shared/exec/runner.ts:107`). Quando o sudo desse usuário
pede senha, o command para com o código 13 (`SUDO_PASSWORD`) antes de mudar
qualquer coisa (`shared/commands/execute.ts:86`) e a web só pode mandar a
pessoa ao terminal ou a uma regra `NOPASSWD`.

#### Resultado desejado

Quando a operação precisa de root e o sudo pede senha, a web pede a senha do
sudo na própria tela de confirmação e o serviço a entrega ao sudo pela
entrada padrão, só em memória, sem gravar em lugar nenhum. A pessoa conclui
a operação no navegador, sem `NOPASSWD` e sem abrir o terminal.

#### Métricas de sucesso

- Uma operação com root, num sudo que pede senha, termina pela web com
  sucesso em uma confirmação (prova no contêiner `debian:13`, seção 11).
- Zero ocorrências da senha em `service.db`, `service.log`, respostas,
  eventos do tempo real, argv e ambiente dos processos (teste da seção 12).
- Cinco senhas erradas em 15 minutos levam a 429 em 100% das tentativas
  seguintes da mesma sessão ou do mesmo IP.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Como o Bun entrega um descritor extra ao filho? →
  `Bun.spawn({ stdio: [stdin, stdout, stderr, "pipe"] })` abre o fd 3 no
  filho e devolve no pai o número do descritor de escrita em
  `proc.stdio[3]`; o pai grava com `writeSync` e fecha. Testado em
  2026-12-06 com Bun 1.4.5: o filho leu `s3cret\n` do fd 3 e, ao mesmo
  tempo, `in\n` do stdin. Um `Uint8Array` na quarta posição não funciona
  (o filho fica bloqueado). Impacto: a senha do sudo e o `stdin_secret`
  usam canais distintos na mesma operação.
- **R-002**: Como o sudo lê a senha sem terminal e sem deixar carimbo? →
  `sudo -S` lê a senha do stdin byte a byte até a quebra de linha, e o que
  vem depois fica para o command; `-p ''` deixa o prompt vazio; `-k` junto
  de um command ignora o carimbo de tempo e não cria outro, então o sudo
  sempre consome a linha da senha. Impacto: o runner prefixa a senha ao
  stdin do command e usa `sudo -S -k -p ''`.
- **R-003**: Quando o sudo não pede senha (regra `NOPASSWD`), `sudo -S -k`
  não lê a linha e ela iria para o command. → O processo do command confere
  `sudo -n true` antes de usar a senha e a descarta quando o sudo não pede
  senha.

#### Fontes e contexto consultados

- `shared/exec/runner.ts`, `shared/commands/execute.ts`,
  `shared/commands/remote-tailscale.ts`, `shared/core/run.ts`.
- `shared/service/api/operations/{index,runner,catalog}.ts`,
  `shared/service/api/{runtime,errors}.ts`.
- `shared/service/auth/{rate-limit,routes-settings,guard}.ts`,
  `shared/service/mcp-http/limiter.ts`.
- Specs 0029, 0030, 0031 e 0032 e os relatórios de implementação delas.
- Inbox `specs/inbox/processed/2026-12-06-165702-decisoes-web-senha-sudo.md`.

#### Documentação consultada

- Manual do sudo (sudo 1.9, Debian 13): opções `-S`, `-k`, `-p`, `-n`, `-v`.
- Documentação do `Bun.spawn` (Bun 1.4.5), opção `stdio`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: os testes de R-001 e R-002 rodaram nesta máquina e
  no contêiner da seção 11, com o resultado registrado aqui.

#### Dúvidas respondidas

- **Q**: A web pede a senha do sudo ou exige `NOPASSWD`? → **A**: pede a
  senha na tela e entrega pelo stdin, sem gravar (Luiz, 06/12/2026, item 2
  da inbox).
- **Q**: O código de configuração do terminal fica? → **A**: fica; DEC-001 e
  FIND-PROD-001 da spec 0030 confirmados (item 1).
- **Q**: As ações do Docker mudam? → **A**: não; ficam iniciar, parar,
  reiniciar e remover contêiner e remover imagem, volume e rede (item 3).
- **Q**: Como sai a release? → **A**: tudo junto, numa só versão (item 4).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- `plan.sudo: { required, passwordless }` no plano de uma operação.
- Campo `sudo_secret` em `POST /api/v1/operations` na execução confirmada.
- Validação única da senha antes de executar, com `sudo_denied` e limitador
  próprio.
- Entrega da senha ao processo do command por um descritor herdado (fd 3) e
  uso de `sudo -S -k -p ''` no runner e no login do Tailscale por URL.
- `sudo -k` depois de cada operação que usou a senha.
- `connection` em `GET /api/v1/settings`, com o aviso de conexão insegura.
- Manuais das quatro edições do serviço, em pt-BR e en.
- Registro das decisões de 06/12/2026 (código de configuração, Docker,
  release única).

#### Fora de escopo

- A tela (campo de senha no diálogo de operação, aviso de conexão, estados
  de erro): tarefas T026 e T027, do agente da interface, contra o contrato da
  seção 10.
- TLS no binário (DEC-007 da spec 0031).
- Commands da QEMU que chamam `sudo -n` direto (`shared/virtualization/qemu.ts`)
  e o `auto`: seguem exigindo sudo sem senha pela web.
- CLI e TUI: no terminal o sudo continua pedindo a senha do jeito dele.

#### Atores

- **Pessoa dona da máquina**: usuário comum com sudo que pede senha; usa a
  web com sessão do navegador.
- **Cliente com chave da API ou MCP**: automação; nunca envia a senha do sudo.
- **Serviço SetupVibe**: processo do usuário comum (root na edição `server`).

### 4. Princípios e restrições do projeto

- **PR-001**: Nenhuma senha, chave ou hash em log, banco, resposta ou evento
  (AGENTS.md, regras de segurança do brief).
- **PR-002**: Paridade TUI e web: a TUI já pede a senha do sudo pelo
  terminal; a web passa a pedir na tela, pelos mesmos commands registrados.
- **PR-003**: Steps nunca montam string de shell: argv sem shell
  (`shared/exec/runner.ts`).
- **PR-004**: TypeScript com Bun, sem dependência nova.

### 5. Histórias de usuário

#### US-001 — Confirmar pela web uma operação que precisa de root (P1)

Como pessoa dona da máquina com sudo que pede senha, quero digitar a senha
do sudo na confirmação da operação, para concluir a instalação ou a
correção pela web sem abrir o terminal.

**Por que P1**: sem isso a web não executa nenhuma operação com root nas
edições do usuário comum.
**Teste independente**: planejar `install docker`, confirmar com
`sudo_secret` certo e ver o executor receber a senha no canal do sudo.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, FR-007

#### US-002 — Proteger a senha do sudo (P1)

Como pessoa dona da máquina, quero que a senha do sudo nunca seja guardada
nem aceita fora da sessão do navegador, para que uma chave vazada ou um
log não entregue root a ninguém.

**Por que P1**: a senha do sudo vale root na máquina inteira.
**Teste independente**: enviar a senha com a chave da API e com senha
errada repetida, e procurar o valor no banco e no log.
**Requisitos**: FR-002, FR-004, FR-005, FR-006, FR-007

#### US-003 — Saber se a conexão protege a senha (P2)

Como pessoa dona da máquina, quero ver um aviso antes do campo de senha
quando a conexão não é segura, para não digitar a senha do sudo em HTTP
aberto na rede.

**Por que P2**: o binário não tem TLS; o aviso evita o vazamento por
descuido.
**Teste independente**: consultar `GET /api/v1/settings` por loopback, por
proxy HTTPS local, pela tailnet e por um IP comum.
**Requisitos**: FR-008

### 6. Cenários BDD de aceite

#### AC-001 — Plano informa root e senha pedida

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-001
Feature: plano com sudo

  Scenario: sudo que pede senha
    Given a edição linux com o serviço como usuário comum
    And o sudo desse usuário pede senha
    When a web planeja install docker e o preview traz sudoRequired true
    Then o plano responde 201 com plan.sudo igual a required true e passwordless false
```

#### AC-002 — Plano sem root ou com sudo sem senha

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: plano com sudo

  Scenario: sem necessidade de senha
    Given a edição linux com o serviço como usuário comum
    When a web planeja um command cujo preview traz sudoRequired false
    Then plan.sudo traz required false
    When o sudo não pede senha e o preview traz sudoRequired true
    Then plan.sudo traz required true e passwordless true
```

#### AC-003 — Plano com o serviço como root

**Cobre**: US-001, FR-001, FR-004

```gherkin
@US-001 @FR-001 @FR-004 @AC-003
Feature: plano com sudo

  Scenario: edição server
    Given a edição server com o serviço como root
    When a web planeja install docker
    Then plan.sudo traz passwordless true e o sudo não é consultado
```

#### AC-004 — Execução confirmada com a senha certa

**Cobre**: US-001, FR-002, FR-003, FR-007, NFR-001

```gherkin
@US-001 @FR-002 @FR-003 @FR-007 @NFR-001 @AC-004
Feature: senha do sudo na execução

  Scenario: senha certa
    Given um plano de install docker com plan.sudo.required true e passwordless false
    When a sessão confirma com sudo_secret certo
    Then a senha é validada uma vez e a resposta é 202
    And o executor recebe a senha no canal do sudo e não no argv nem no stdin
    And depois do fim da operação o serviço roda sudo -k
```

#### AC-005 — Senha errada

**Cobre**: US-001, US-002, FR-002, FR-006, NFR-002

```gherkin
@US-001 @US-002 @FR-002 @FR-006 @NFR-002 @AC-005
Feature: senha do sudo na execução

  Scenario: senha errada
    Given um plano válido que precisa de root com sudo que pede senha
    When a sessão confirma com sudo_secret errado
    Then a resposta é 403 sudo_denied e nada executa
    And o mesmo plan_id continua válido para uma nova confirmação com a senha certa
```

#### AC-006 — Sem a senha, o comportamento de hoje

**Cobre**: US-001, FR-004, NFR-003

```gherkin
@US-001 @FR-004 @NFR-003 @AC-006
Feature: senha do sudo na execução

  Scenario: confirmação sem sudo_secret
    Given um plano que precisa de root com sudo que pede senha
    When a sessão confirma sem sudo_secret
    Then a operação começa sem canal do sudo e o command termina com o código 13
    And o resultado guarda o erro SUDO_PASSWORD que a web traduz no pedido de senha
```

#### AC-007 — Só com sessão do navegador

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-007
Feature: proteção da senha

  Scenario: chave da API e MCP
    Given um plano válido que precisa de root
    When a confirmação chega com a chave da API e sudo_secret
    Then a resposta é 403 session_required e nada executa
    And o mesmo vale para submitOperation chamado pelo MCP sem sessão
```

#### AC-008 — Limitador próprio

**Cobre**: US-002, FR-006, NFR-002

```gherkin
@US-002 @FR-006 @NFR-002 @AC-008
Feature: proteção da senha

  Scenario: cinco senhas erradas
    Given cinco confirmações com sudo_secret errado da mesma sessão em 15 minutos
    When chega a sexta com a senha certa
    Then a resposta é 429 too_many_attempts com Retry-After e a senha não é validada
```

#### AC-009 — Senha fora do banco, do log e das respostas

**Cobre**: US-002, FR-005, FR-007, NFR-001

```gherkin
@US-002 @FR-005 @FR-007 @NFR-001 @AC-009
Feature: proteção da senha

  Scenario: procurar o valor
    Given uma operação confirmada com sudo_secret certo e outra com sudo_secret errado
    When o teste lê operations, operation_events, o log, as respostas e os eventos publicados
    Then o valor da senha não aparece em nenhum deles
```

#### AC-010 — Processo do command usa a senha do fd 3

**Cobre**: US-001, FR-003, FR-007, NFR-001

```gherkin
@US-001 @FR-003 @FR-007 @NFR-001 @AC-010
Feature: runner com a senha

  Scenario: descritor herdado
    Given SETUPVIBE_SUDO_FD aponta um descritor com a senha
    When o command carrega a senha e roda um passo com sudo
    Then o argv usa sudo -S -k -p '' e o stdin começa pela senha seguida do input do passo
    And a variável sai do ambiente e a senha é descartada quando sudo -n true funciona
```

#### AC-011 — Senha do sudo e senha do usuário novo juntas

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-011
Feature: dois segredos na mesma operação

  Scenario: user create com sudo que pede senha
    Given um plano de user create
    When a sessão confirma com stdin_secret e sudo_secret
    Then o executor recebe o stdin_secret no stdin e o sudo_secret no canal do sudo
    And no processo do command o passo com input recebe a senha do sudo antes do input
```

#### AC-012 — Conexão segura por loopback e tailnet

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-012
Feature: segurança da conexão

  Scenario: loopback e tailnet
    Given a conexão vem de 127.0.0.1, de 100.101.102.103 ou de fd7a:115c:a1e0::1
    When a sessão lê GET /api/v1/settings
    Then connection traz secure true com reason loopback ou tailnet
```

#### AC-013 — HTTPS por proxy local e cabeçalho forjado

**Cobre**: US-003, FR-008, NFR-001

```gherkin
@US-003 @FR-008 @NFR-001 @AC-013
Feature: segurança da conexão

  Scenario: proxy
    Given um proxy local envia X-Forwarded-Proto https e X-Forwarded-For de um IP comum
    Then connection traz secure true com reason https
    When um cliente de IP comum envia X-Forwarded-Proto https direto
    Then connection traz secure false com reason plain
```

#### AC-014 — Serviço como root ignora a senha

**Cobre**: US-001, FR-004, FR-005

```gherkin
@US-001 @FR-004 @FR-005 @AC-014
Feature: senha do sudo na execução

  Scenario: edição server
    Given a edição server com o serviço como root
    When a sessão confirma com sudo_secret
    Then a resposta é 202 com o aviso sudo_secret_ignored em notices
    And a senha não é validada nem entregue ao executor
```

#### AC-015 — Conexão comum sem proteção

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-015
Feature: segurança da conexão

  Scenario: IP da rede local por HTTP
    Given a conexão vem de 192.168.0.20 sem proxy
    When a sessão lê GET /api/v1/settings
    Then connection traz secure false com reason plain
```

#### AC-016 — Formato e momento do sudo_secret

**Cobre**: US-002, FR-002, FR-005

```gherkin
@US-002 @FR-002 @FR-005 @AC-016
Feature: proteção da senha

  Scenario: campo inválido
    Given um plano válido
    When sudo_secret vem vazio, com quebra de linha, acima de 4096 caracteres ou junto do plano sem confirm
    Then a resposta é 400 usage com details.field sudo_secret sem repetir o valor
```

#### AC-017 — CLI e TUI sem mudança

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-017
Feature: terminal sem mudança

  Scenario: sem descritor
    Given o processo sem SETUPVIBE_SUDO_FD, ou com um valor abaixo de 3
    When um passo com sudo roda
    Then o argv usa sudo -n como antes e nenhum descritor é lido
```

#### AC-018 — Limitador separado e por IP

**Cobre**: US-002, FR-006, NFR-002

```gherkin
@US-002 @FR-006 @NFR-002 @AC-018
Feature: proteção da senha

  Scenario: contagem própria
    Given cinco senhas do sudo erradas do mesmo IP
    Then login_attempts não ganha nenhuma linha
    And o mesmo IP recebe 429 na senha do sudo mesmo com outra sessão
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O plano de uma operação traz `plan.sudo: { required,
  passwordless }`. `required` vem de `sudoRequired` do preview `--dry-run`
  (`planNeedsSudo` dos passos), ou é `true` para `tailscale login` sem root.
  `passwordless` é `true` quando o serviço roda como root ou quando
  `sudo -n true` sai com 0, a mesma checagem da TUI.
- **FR-002**: `POST /api/v1/operations` aceita `sudo_secret` (1 a 4096
  caracteres, sem quebra de linha nem NUL) só na execução confirmada. Depois
  de conferir o plano e antes de consumi-lo, o serviço valida a senha uma
  vez com `sudo -S -k -p '' true` (15 s no máximo). Senha errada responde
  403 `sudo_denied`, sem executar nada e sem consumir o plano.
- **FR-003**: A senha validada vai ao processo do command por um pipe
  herdado no fd 3, anunciado por `SETUPVIBE_SUDO_FD=3`. O processo lê o fd
  uma vez ao iniciar, fecha o descritor e apaga a variável. Cada passo com
  `sudo` roda `sudo -S -k -p '' env ...` com a senha e uma quebra de linha
  antes do input do passo. O `stdin_secret` segue no stdin do processo.
- **FR-004**: Sem `sudo_secret`, o comportamento de hoje continua: a
  operação começa e o command para com o código 13. Com o serviço como root,
  `sudo_secret` é ignorado sem validação, com `notices:
  ["sudo_secret_ignored"]` na resposta. Sem `SETUPVIBE_SUDO_FD` (CLI e TUI),
  nada muda.
- **FR-005**: `sudo_secret` só é aceito com sessão do navegador; chave da
  API e MCP recebem 403 `session_required`.
- **FR-006**: Cada senha errada conta num limitador próprio, em memória, por
  sessão e por IP: 5 erros em 15 minutos levam a 429 `too_many_attempts`
  com `Retry-After`, antes de validar. É separado de `login_attempts`, do
  limitador da chave e do MCP.
- **FR-007**: A senha não é guardada entre operações. Ao fim de cada
  operação que recebeu a senha, o serviço roda `sudo -k`; os passos usam
  `-k`, que não cria carimbo de tempo.
- **FR-008**: `GET /api/v1/settings` traz `connection: { secure, reason }`:
  `https` (protocolo da requisição ou `X-Forwarded-Proto` vindo de loopback),
  `loopback`, `tailnet` (100.64.0.0/10 ou fd7a:115c:a1e0::/48) ou `plain`
  (inseguro).

#### Não funcionais

- **NFR-001**: A senha fica só em memória, do corpo da requisição ao stdin do
  sudo: nunca em argv, ambiente, arquivo, `operations`, `operation_events`,
  auditoria, log, resposta ou evento. **Verificação**: AC-004, AC-009,
  AC-010, AC-011 e AC-013 procuram o valor.
- **NFR-002**: A validação termina em até 15 s e nunca muda a máquina; o
  limitador responde 429 sem chamar o sudo. **Verificação**: AC-005, AC-008
  e AC-018.
- **NFR-003**: CLI e TUI não mudam: sem o descritor, o argv continua `sudo
  -n` e `ensureSudo` age como antes. **Verificação**: AC-001, AC-006 e
  AC-017 mais a suíte existente.

#### Erros e casos-limite

- Sudo com regra `NOPASSWD` → o processo do command descarta a senha e usa
  `sudo -n`.
- Regra mista (`NOPASSWD` só para alguns commands) → `sudo -S -k` pode não
  ler a linha e ela chegaria ao stdin do command: limite aceito
  (FIND-SEC-002).
- Validação passa e a senha muda antes do passo → o passo falha com a saída
  do sudo e o resultado é PARTIAL.
- `sudo_secret` num plano que não precisa de root → ignorado com o aviso
  `sudo_secret_ignored`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| specsfy-specialist-application-security | padrão | segredo de root pela rede | specify, tasks, implement, validate |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado. O especialista não está instalado: a
revisão segue `references/review-lenses.md` da skill `specsfy-04-validate`.

#### Contexto existente

- Bun 1.4.5, TypeScript, `bun test`; serviço `Bun.serve` com roteador da
  spec 0029, guarda da 0030 e API da 0031.
- Operações rodam o próprio binário em subprocesso (`createSpawnExecutor`),
  com o `stdin_secret` no stdin.

#### Arquitetura e módulos

- `shared/exec/sudo-secret.ts` (novo): `SUDO_FD_ENV`, `loadSudoSecret`,
  `sudoSecret`, `activeSudoSecret` (descarta com `sudo -n true`),
  `clearSudoSecret`, `sudoSecretArgv`.
- `shared/exec/runner.ts`: `finalArgv(cmd, root, secret)` e o stdin com a
  senha no `realRunner`.
- `shared/commands/execute.ts`: `sudoRequired` no preview e `ensureSudo`
  aceita a senha carregada.
- `shared/commands/remote-tailscale.ts`: `elevate` com a senha.
- `shared/core/run.ts`: chama `loadSudoSecret()` antes do dispatch.
- `shared/service/api/operations/sudo.ts` (novo): `sudoDeps` (root, probe,
  validate, forget), `SudoLimiter`, `planSudo`.
- `shared/service/api/operations/{index,runner}.ts` e
  `shared/service/api/runtime.ts`: campo, validação, fd 3 e `sudo -k`.
- `shared/service/api/errors.ts`: `sudo_denied` (403) e `too_many_attempts`
  (429).
- `shared/service/auth/connection.ts` (novo) e `routes-settings.ts`:
  `connection` no `GET /api/v1/settings`.

#### Migrations

- Não aplicável: nada é persistido.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- `submitOperation` (POST `/api/v1/operations`): entrada `sudo_secret`,
  saída `notices`, erros `sudo_denied`, `too_many_attempts`,
  `session_required`, `usage`.

#### Views e experiência

- Tela do agente da interface (T026, T027), contra a seção 10.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- `sudo -k` ao fim da operação, no mesmo `done` que fecha o registro.

#### Estrutura de arquivos

```text
shared/exec/sudo-secret.ts
shared/exec/runner.ts
shared/commands/execute.ts
shared/commands/remote-tailscale.ts
shared/core/run.ts
shared/service/api/operations/sudo.ts
shared/service/api/operations/index.ts
shared/service/api/operations/runner.ts
shared/service/api/runtime.ts
shared/service/api/errors.ts
shared/service/auth/connection.ts
shared/service/auth/routes-settings.ts
shared/tests/sudo-secret.test.ts
shared/tests/service-api-sudo.test.ts
shared/tests/service-connection.test.ts
shared/tests/fixtures/service-api.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Senha do sudo | nenhuma | só em memória, 1 a 4096 caracteres, sem quebra de linha | uma por operação |
| Falha do sudo | sessão ou IP | instantes em memória, janela de 15 minutos | — |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Plano | planned | sudo_denied | planned | o plano não é consumido |
| Plano | planned | senha validada | consumed | a execução começa |

#### Migração e retenção

- Não aplicável: nada é gravado; o limitador zera ao reiniciar.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. O diálogo de operação da web ganha o
  campo da senha do sudo; a tela é do agente da interface (T026, T027).

#### Stack e convenções de interface

- React com o shell da spec 0033 em `web/`, diálogo de operação da spec 0034
  (`viewspec/0015-web-operation`). Esta spec define só o contrato do
  servidor; a stack segue a da 0033.

#### Telas e responsabilidades

- Diálogo de operação (todas as rotas de módulo): confirmar o plano; quando
  `plan.sudo.required && !plan.sudo.passwordless`, pedir a senha do sudo.
  ViewSpec: [`viewspec/0015-web-operation/VIEWSPEC.md`](../../../viewspec/0015-web-operation/VIEWSPEC.md).

#### Fluxo de informação e navegação

- Plano → diálogo com o resumo → campo de senha (quando pedido) →
  confirmar → progresso → resultado. `sudo_denied` volta ao campo com erro;
  429 mostra a espera de `Retry-After`; resultado com código 13 sem senha
  enviada reabre o diálogo pedindo a senha. Breadcrumb: o do módulo de
  origem, sem tela nova.

#### Menus e navegação principal

- Sem menu novo: a pessoa chega ao campo pela tela do módulo de origem, no diálogo de operação já existente, sem rota nem navegação nova.

#### Formulários e ações

- Campo `Senha do sudo` (`type=password`, `autocomplete=off`), obrigatório
  quando pedido, nunca guardado no estado persistente nem na URL; limpo
  depois de cada envio. Ação principal: Confirmar. Padrão: modal existente.

#### Composição e disposição

- Aviso de conexão insegura (`connection.secure === false`) acima do campo,
  com o texto do manual (proxy HTTPS ou Tailscale).

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Diálogo de operação | SudoPasswordField | pedir a senha do sudo | definido pelo agente da interface em `web/` | Input type password | shadcn/ui | extensão do diálogo da 0034 |

#### Estados e acessibilidade

- Estados: pedido de senha, validando, `sudo_denied`, limite (429),
  conexão insegura, edição root (sem campo). Foco no campo ao abrir; erro
  anunciado por `aria-live`.

#### Revisão visual durante o desenvolvimento

- A revisão visual é das tarefas T026 e T027, do agente da interface, e
  confere bordas, espaçamentos, margens, padding e tipografia do diálogo nos
  estados da seção anterior, em celular e desktop. As tarefas do servidor
  registram `Não aplicável`.

#### APIs expostas

- `POST /api/v1/operations` (sessão ou chave):
  - plano (sem `confirm`): `201 { id, status, plan: { preview, data?, argv?,
    sudo: { required, passwordless } }, expires_at }`.
  - execução: `{ ..., confirm: true, plan_id, sudo_secret? }` → `202
    <operação>` com `notices?: ["sudo_secret_ignored"]`.
  - erros novos: `403 sudo_denied` (senha recusada; plano preservado),
    `429 too_many_attempts` com `Retry-After`; `403 session_required` para
    `sudo_secret` sem sessão; `400 usage` com `details.field: "sudo_secret"`.
  - sem `sudo_secret` e sudo que pede senha: `202`, e a operação termina
    `failed` com `exit_code: 13` e `result.error.name: "SUDO_PASSWORD"`.
- `GET /api/v1/settings` (sessão): acrescenta `connection: { secure:
  boolean, reason: "https" | "loopback" | "tailnet" | "plain" }`.

#### APIs externas utilizadas

- `sudo` local (`-S -k -p ''`, `-n true`, `-k`), timeout de 15 s na
  validação.

#### Documentação das APIs consultadas

- Manual do sudo 1.9 e `Bun.spawn` (seção 2).

#### Eventos e outros contratos

- Variável `SETUPVIBE_SUDO_FD` (só o número do descritor, nunca a senha)
  entre o serviço e o processo do command.
- Campo `sudoRequired` no `data` do `--dry-run --json` dos commands que usam
  `executePlan`.

### 11. Estratégia TDD

- **Unidade**: `loadSudoSecret`, `finalArgv`, `realRunner` com stdin,
  `connectionSecurity`, `SudoLimiter`.
- **Integração/contrato**: API real (`startApiFixture`) com executor falso e
  `sudoDeps` trocados.
- **BDD/aceite**: Gherkin da seção 6, só como referência.
- **Runner TDD**: `bun test` (padrão do projeto).
- **E2E**: Não aplicável nesta spec; a tela é das tarefas T026 e T027.
- **Verificação manual**: prova real no contêiner `debian:13` com usuário de
  teste e senha conhecida (T024), porque o sudo de verdade não roda nos
  testes e a máquina do Luiz não pode ser usada.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-003, AC-001 | AC-001 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-001` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-001, FR-001, AC-002 | AC-002 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-002` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-001, FR-001, FR-004, AC-003 | AC-003 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-003` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-001, FR-002, FR-003, FR-007, NFR-001, AC-004 | AC-004 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-004` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-001, US-002, FR-002, FR-006, NFR-002, AC-005 | AC-005 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-005` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-001, FR-004, NFR-003, AC-006 | AC-006 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-006` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-002, FR-005, AC-007 | AC-007 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-007` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-002, FR-006, NFR-002, AC-008 | AC-008 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-008` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-002, FR-005, FR-007, NFR-001, AC-009 | AC-009 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-009` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-001, FR-003, FR-007, NFR-001, AC-010 | AC-010 na seção 6 | caso em shared/tests/sudo-secret.test.ts com marcador `SPECSFY: SPEC-0036 AC-010` | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts` falhou com `Cannot find module '../exec/sudo-secret'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-001, FR-003, NFR-001, AC-011 | AC-011 na seção 6 | casos em shared/tests/sudo-secret.test.ts e shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-011` | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts` falhou com `Cannot find module '../exec/sudo-secret'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-003, FR-008, AC-012 | AC-012 na seção 6 | caso em shared/tests/service-connection.test.ts com marcador `SPECSFY: SPEC-0036 AC-012` | 2026-12-06: `bun test shared/tests/service-connection.test.ts` falhou com `Cannot find module '../service/auth/connection'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-003, FR-008, NFR-001, AC-013 | AC-013 na seção 6 | caso em shared/tests/service-connection.test.ts com marcador `SPECSFY: SPEC-0036 AC-013` | 2026-12-06: `bun test shared/tests/service-connection.test.ts` falhou com `Cannot find module '../service/auth/connection'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-001, FR-004, FR-005, AC-014 | AC-014 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-014` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-003, FR-008, AC-015 | AC-015 na seção 6 | caso em shared/tests/service-connection.test.ts com marcador `SPECSFY: SPEC-0036 AC-015` | 2026-12-06: `bun test shared/tests/service-connection.test.ts` falhou com `Cannot find module '../service/auth/connection'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-002, FR-002, FR-005, AC-016 | AC-016 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-016` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-002, FR-004, NFR-003, AC-017 | AC-017 na seção 6 | caso em shared/tests/sudo-secret.test.ts com marcador `SPECSFY: SPEC-0036 AC-017` | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts` falhou com `Cannot find module '../exec/sudo-secret'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |
| US-002, FR-006, NFR-002, AC-018 | AC-018 na seção 6 | caso em shared/tests/service-api-sudo.test.ts com marcador `SPECSFY: SPEC-0036 AC-018` | 2026-12-06: `bun test shared/tests/service-api-sudo.test.ts` falhou com `Cannot find module '../service/api/operations/sudo'` (0 pass, 1 fail): comportamento ausente, sem erro de sintaxe nem de fixture | 2026-12-06: `bun test shared/tests/sudo-secret.test.ts shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts` → 19 pass, 0 fail; `bunx tsc --noEmit` sem erro | Regressão 2026-12-06: `bun test` completo 1110 pass, 10 skip, 0 fail (120 arquivos); prova real em `debian:13` com sudo 1.9.16p2 (T024) |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-001 | AC-002 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-001 | AC-003 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-002 | AC-004 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-002 | AC-005 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-002 | AC-016 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-003 | AC-004 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-003 | AC-010 | Unidade | shared/tests/sudo-secret.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-003 | AC-011 | Unidade e integração | shared/tests/sudo-secret.test.ts, shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-004 | AC-003 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-004 | AC-006 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-004 | AC-014 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-004 | AC-017 | Unidade | shared/tests/sudo-secret.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-005 | AC-007 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-005 | AC-009 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-005 | AC-014 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-005 | AC-016 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-006 | AC-005 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-006 | AC-008 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-006 | AC-018 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-007 | AC-004 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-007 | AC-009 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-007 | AC-010 | Unidade | shared/tests/sudo-secret.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-008 | AC-012 | Unidade e integração | shared/tests/service-connection.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-008 | AC-013 | Unidade | shared/tests/service-connection.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| FR-008 | AC-015 | Unidade | shared/tests/service-connection.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-001 | AC-004 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-001 | AC-009 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-001 | AC-010 | Unidade | shared/tests/sudo-secret.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-001 | AC-011 | Unidade e integração | shared/tests/sudo-secret.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-001 | AC-013 | Unidade | shared/tests/service-connection.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-002 | AC-005 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-002 | AC-008 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-002 | AC-018 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-003 | AC-001 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-003 | AC-006 | Integração | shared/tests/service-api-sudo.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |
| NFR-003 | AC-017 | Unidade | shared/tests/sudo-secret.test.ts | Passed: `bun test` dos três arquivos da spec em 2026-12-06, 19 pass, 0 fail |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY) em 2026-12-06
- **Comando**: `$SPECSFY gate spec 0036 --allow-draft --project .` e, depois da transição, `$SPECSFY gate spec 0036 --project .`
- **Achados**: estrutura sem erro (US 3, FR 8, NFR 3, AC 18, DEC 5); cada US, FR e NFR com ao menos três AC em `**Cobre**`; nenhum `BLOCKER`; revisão semântica pelas lentes PROD, ARCH e SEC de `references/review-lenses.md` (especialista `application-security` não instalado). O ViewSpec `viewspec/0015-web-operation` é do agente da interface e não foi validado com `designfy viewspec validate` nesta entrega do servidor: o vínculo fica para T026.
- **FIND-SEC-001** [P2] [Accepted] A senha do sudo trafega sem TLS quando o acesso é HTTP fora de loopback e da tailnet — Refs: FR-008, US-003 — Evidence: shared/service/auth/rate-limit.ts:38 — Effect: quem observa a rede lê uma senha que vale root — Suggestion: `connection.secure` com aviso antes do campo (FR-008), manual com Tailscale ou proxy HTTPS (T008), sem TLS no binário (DEC-007 da spec 0031).
- **FIND-SEC-002** [P3] [Accepted] Com regra `NOPASSWD` só para alguns commands, `sudo -S -k` não lê a linha e ela chega ao stdin do command — Refs: FR-003, NFR-001 — Evidence: shared/exec/runner.ts:107 — Effect: a senha pode aparecer na entrada de um programa privilegiado — Suggestion: descartar a senha quando `sudo -n true` funciona (AC-010) e registrar o limite no manual.
- **FIND-ARCH-001** [P3] [Accepted] Commands que chamam `sudo -n` direto (QEMU, `auto`) não recebem a senha — Refs: FR-003, FR-004 — Evidence: shared/virtualization/qemu.ts:34 — Effect: essas operações seguem exigindo sudo sem senha pela web — Suggestion: fora de escopo; nova spec se o Luiz pedir.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-06.
- **Comando**: `$SPECSFY gate tasks 0036 --allow-draft --project .` → sem erros nem avisos (27 tarefas, 18 `[TEST] [TDD]` concluídas, 32 de 32 IDs cobertos); `$SPECSFY gate trace 0036 --project .` → passou, três arquivos lidos, 32 de 32 IDs cobertos; `$SPECSFY gate database --command "bun test shared/tests/service-api-sudo.test.ts"` → `safe`.
- **Achados**: T001 a T018 concluídas com RED observado em 2026-12-06: os três arquivos (`shared/tests/sudo-secret.test.ts`, `shared/tests/service-api-sudo.test.ts`, `shared/tests/service-connection.test.ts`) falharam por módulo ausente (`../exec/sudo-secret`, `../service/api/operations/sudo`, `../service/auth/connection`), sem erro de sintaxe ou de fixture. O banco dos testes é um `service.db` em `SETUPVIBE_HOME` temporário.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06.
- **Comandos**: `$SPECSFY gate spec 0036`, `gate tasks 0036`,
  `gate trace 0036`, `gate acceptance 0036`, `gate findings 0036`,
  `gate evidence 0036 --delivery` e `verify --spec 0036`, todos com
  `--project .`: todos saíram com 0.
- **Achados**:
  - `gate spec`: Passed, 3 US, 8 FR, 3 NFR, 18 AC e 5 DEC, sem erros nem avisos.
  - `gate tasks`: Passed, 27 de 27 tarefas e 162 de 162 itens concluídos, 32 de 32 IDs cobertos; T026 e T027 do agente da interface concluídas.
  - `gate trace`: Passed, 32 de 32 IDs cobertos, três arquivos de teste lidos.
  - `gate acceptance`: Passed, os 18 AC com `Passed`, comando e
    resultado na seção 12.
  - `gate evidence --delivery`: Passed em modo estrito, sem erros nem avisos.
  - `gate findings`: Passed.
  - `verify --spec 0036`: `ok: true` (checks `spec` e `tasks` passed).
  - Testes da spec: `bun test shared/tests/service-api-sudo.test.ts shared/tests/service-connection.test.ts shared/tests/sudo-secret.test.ts web/tests/modules/sudo.test.tsx` em 2026-12-06 → 25 pass, 0 fail.
  - Regressão (`bun run validate` do orquestrador, log de 2026-12-06):
    `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro; `bun test`
    com 1111 pass, 9 skip e 0 fail (1120 testes em 120 arquivos); build de
    `dist/setupvibe` com a web embutida (5 arquivos, 179,3 KB com gzip),
    saída 0.
  - `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.
  - Prova real de T024 no contêiner `debian:13` registrada na rodada anterior deste gate: a senha certa sai 0, a errada 1, sem a senha o command sai 13 `SUDO_PASSWORD`, e a senha não aparece em `~/.setupvibe`.
  - Jornadas no navegador contra o serviço real: `bun run web/e2e/run.ts` em 2026-12-06 → 95 pass, 0 pending, 0 fail.
- **Exceções registradas nesta execução**:
  - Não rodados por ordem do brief: `$SPECSFY install`, `update`,
    `migrate`, `changelog`, `release` e `docs build`. O `docs build`
    não roda neste repositório: `docs/` é o manual oficial das edições,
    mantido pela skill `setupvibe-docs`.
  - `.specsfy/PACKAGES.md`: o projeto não usa o documentator: `docs/` é o
    manual das edições; dependências registradas em `.specsfy/STACK.md`.
  - Commands que chamam `sudo -n` direto (QEMU, `auto`) seguem sem receber a senha (FIND-ARCH-001, aceito, fora de escopo).

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Quando aplicável, inclua logo abaixo da linha da tarefa um item sem checkbox
`Especialista: specsfy-specialist-<nome> (<modo>)` para cada especialista.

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

Um caso por AC. Os três arquivos de teste são disjuntos.

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 o caso `o plano traz plan.sudo required true e passwordless false com sudo que pede senha` em shared/tests/service-api-sudo.test.ts — Refs: AC-001, US-001, FR-001, NFR-003 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-001 na seção 6 e confirmar US-001, FR-001, NFR-003 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-001`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 o caso `plan.sudo traz required false sem root e passwordless true com sudo sem senha` em shared/tests/service-api-sudo.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-002 na seção 6 e confirmar US-001, FR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-002`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 o caso `com o serviço como root o plano traz passwordless true sem consultar o sudo` em shared/tests/service-api-sudo.test.ts — Refs: AC-003, US-001, FR-001, FR-004 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-003 na seção 6 e confirmar US-001, FR-001, FR-004 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-003`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 o caso `a senha certa é validada uma vez, vai ao canal do sudo do executor e o serviço roda sudo -k no fim` em shared/tests/service-api-sudo.test.ts — Refs: AC-004, US-001, FR-002, FR-003, FR-007, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-004 na seção 6 e confirmar US-001, FR-002, FR-003, FR-007, NFR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-004`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T005 [TEST] [TDD] [US-001] Derivar do AC-005 o caso `a senha errada responde 403 sudo_denied, nada executa e o plano segue válido` em shared/tests/service-api-sudo.test.ts — Refs: AC-005, US-001, US-002, FR-002, FR-006, NFR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-005 na seção 6 e confirmar US-001, US-002, FR-002, FR-006, NFR-002 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-005`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T006 [TEST] [TDD] [US-001] Derivar do AC-006 o caso `sem sudo_secret a operação começa sem canal do sudo e termina com 13 e SUDO_PASSWORD` em shared/tests/service-api-sudo.test.ts — Refs: AC-006, US-001, FR-004, NFR-003 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-006 na seção 6 e confirmar US-001, FR-004, NFR-003 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-006`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T007 [TEST] [TDD] [US-002] Derivar do AC-007 o caso `chave da API e MCP recebem 403 session_required com sudo_secret` em shared/tests/service-api-sudo.test.ts — Refs: AC-007, US-002, FR-005 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-007 na seção 6 e confirmar US-002, FR-005 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-007`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T008 [TEST] [TDD] [US-002] Derivar do AC-008 o caso `cinco senhas erradas da sessão levam a 429 too_many_attempts sem validar a sexta` em shared/tests/service-api-sudo.test.ts — Refs: AC-008, US-002, FR-006, NFR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-008 na seção 6 e confirmar US-002, FR-006, NFR-002 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-008`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T009 [TEST] [TDD] [US-002] Derivar do AC-009 o caso `o valor da senha não aparece no banco, no log, nas respostas nem nos eventos publicados` em shared/tests/service-api-sudo.test.ts — Refs: AC-009, US-002, FR-005, FR-007, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-009 na seção 6 e confirmar US-002, FR-005, FR-007, NFR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-009`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T010 [TEST] [TDD] [US-001] Derivar do AC-010 o caso `o processo lê o fd 3, usa sudo -S -k -p '' com a senha antes do input e descarta a senha com sudo sem senha` em shared/tests/sudo-secret.test.ts — Refs: AC-010, US-001, FR-003, FR-007, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-010 na seção 6 e confirmar US-001, FR-003, FR-007, NFR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-010`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T011 [TEST] [TDD] [US-001] Derivar do AC-011 o caso `stdin_secret no stdin e sudo_secret no canal do sudo na mesma operação` em shared/tests/sudo-secret.test.ts e em shared/tests/service-api-sudo.test.ts — Refs: AC-011, US-001, FR-003, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-011 na seção 6 e confirmar US-001, FR-003, NFR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-011`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T012 [TEST] [TDD] [US-003] Derivar do AC-012 o caso `loopback e tailnet dão connection secure true` em shared/tests/service-connection.test.ts — Refs: AC-012, US-003, FR-008 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-012 na seção 6 e confirmar US-003, FR-008 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-012`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T013 [TEST] [TDD] [US-003] Derivar do AC-013 o caso `HTTPS por proxy local é seguro e o cabeçalho forjado de IP comum não` em shared/tests/service-connection.test.ts — Refs: AC-013, US-003, FR-008, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-013 na seção 6 e confirmar US-003, FR-008, NFR-001 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-013`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T014 [TEST] [TDD] [US-001] Derivar do AC-014 o caso `com o serviço como root sudo_secret é ignorado com o aviso sudo_secret_ignored` em shared/tests/service-api-sudo.test.ts — Refs: AC-014, US-001, FR-004, FR-005 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-014 na seção 6 e confirmar US-001, FR-004, FR-005 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-014`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T015 [TEST] [TDD] [US-003] Derivar do AC-015 o caso `IP da rede local por HTTP dá connection secure false com reason plain` em shared/tests/service-connection.test.ts — Refs: AC-015, US-003, FR-008 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-015 na seção 6 e confirmar US-003, FR-008 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-015`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T016 [TEST] [TDD] [US-002] Derivar do AC-016 o caso `sudo_secret inválido ou junto do plano responde 400 usage sem repetir o valor` em shared/tests/service-api-sudo.test.ts — Refs: AC-016, US-002, FR-002, FR-005 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-016 na seção 6 e confirmar US-002, FR-002, FR-005 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-016`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T017 [TEST] [TDD] [US-002] Derivar do AC-017 o caso `sem SETUPVIBE_SUDO_FD, ou abaixo de 3, o argv continua sudo -n` em shared/tests/sudo-secret.test.ts — Refs: AC-017, US-002, FR-004, NFR-003 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-017 na seção 6 e confirmar US-002, FR-004, NFR-003 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-017`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T018 [TEST] [TDD] [US-002] Derivar do AC-018 o caso `o limitador do sudo não grava em login_attempts e conta por IP entre sessões` em shared/tests/service-api-sudo.test.ts — Refs: AC-018, US-002, FR-006, NFR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin do AC-018 na seção 6 e confirmar US-002, FR-006, NFR-002 e o nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio `SPECSFY: SPEC-0036 AC-018`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

#### Fase 2 — US-001 Processo do command com a senha (P1)

**Objetivo**: o command lê a senha do fd 3 e a entrega ao sudo pelo stdin.
**Teste independente**: `bun test shared/tests/sudo-secret.test.ts`.

- [x] T019 [CODE] [US-001] Implementar a leitura do fd 3 e o `sudo -S -k -p ''` em shared/exec/sudo-secret.ts, shared/exec/runner.ts, shared/commands/execute.ts, shared/commands/remote-tailscale.ts e shared/core/run.ts — Refs: US-001, US-002, FR-003, FR-004, FR-007, NFR-001, NFR-003, AC-010, AC-011, AC-017 — Depends: T010, T011, T017
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test shared/tests/sudo-secret.test.ts` e os testes do runner.
  - [x] **VISUAL**: Não aplicável: código de processo sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T019","refs":["US-001","US-002","FR-003","FR-004","FR-007","NFR-001","NFR-003","AC-010","AC-011","AC-017"],"files":["shared/exec/sudo-secret.ts","shared/exec/runner.ts","shared/commands/execute.ts","shared/commands/remote-tailscale.ts","shared/core/run.ts"],"commands":[{"run":"bun test shared/tests/sudo-secret.test.ts","exit":0},{"run":"bun test shared/tests/tailscale-login-url.test.ts shared/tests/init-security.test.ts shared/tests/commands.test.ts","exit":0}]} -->

#### Fase 3 — US-001 e US-002 Senha na API (P1)

**Objetivo**: plano com `plan.sudo`, `sudo_secret` validado, protegido e entregue no fd 3.
**Teste independente**: `bun test shared/tests/service-api-sudo.test.ts`.

- [x] T020 [CODE] [US-001] Implementar `plan.sudo`, `sudo_secret`, validação, limitador, fd 3 e `sudo -k` em shared/service/api/operations/sudo.ts, shared/service/api/operations/index.ts, shared/service/api/operations/runner.ts, shared/service/api/runtime.ts, shared/service/api/errors.ts e shared/tests/fixtures/service-api.ts — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-011, AC-014, AC-016, AC-018 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T011, T014, T016, T018, T019
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test shared/tests/service-api-sudo.test.ts` e as suítes `service-api-*`.
  - [x] **VISUAL**: Não aplicável: API sem superfície visual; a tela é de T026.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T020","refs":["US-001","US-002","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-011","AC-014","AC-016","AC-018"],"files":["shared/service/api/operations/sudo.ts","shared/service/api/operations/index.ts","shared/service/api/operations/runner.ts","shared/service/api/runtime.ts","shared/service/api/errors.ts","shared/tests/fixtures/service-api.ts"],"commands":[{"run":"bun test shared/tests/service-api-sudo.test.ts","exit":0},{"run":"bun test shared/tests/service-api-*.test.ts shared/tests/service-*.test.ts shared/tests/mcp-*.test.ts (sem service-connection)","exit":0}]} -->

#### Fase 4 — US-003 Conexão segura (P2)

**Objetivo**: `connection` em `GET /api/v1/settings`.
**Teste independente**: `bun test shared/tests/service-connection.test.ts`.

- [x] T021 [CODE] [US-003] Implementar `connectionSecurity` e o campo `connection` em shared/service/auth/connection.ts e shared/service/auth/routes-settings.ts — Refs: US-003, FR-008, NFR-001, AC-012, AC-013, AC-015 — Depends: T012, T013, T015
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test shared/tests/service-connection.test.ts` e as suítes de Configurações.
  - [x] **VISUAL**: Não aplicável: API sem superfície visual; o aviso é de T027.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T021","refs":["US-003","FR-008","NFR-001","AC-012","AC-013","AC-015"],"files":["shared/service/auth/connection.ts","shared/service/auth/routes-settings.ts"],"commands":[{"run":"bun test shared/tests/service-connection.test.ts","exit":0},{"run":"bun test shared/tests/service-*.test.ts shared/tests/mcp-*.test.ts","exit":0}]} -->

#### Fase 5 — Documentação, contexto e prova real

- [x] T022 [DOC] Documentar `sudo_secret`, `plan.sudo`, `sudo_denied`, o limitador, `connection` e o aviso de conexão em remote/docs/cli.md, linux/docs/cli.md, omarchy/docs/cli.md, server/docs/cli.md e nos `docs/en/cli.md` das quatro edições — Refs: FR-001, FR-002, FR-005, FR-006, FR-008, AC-004, AC-008, AC-012 — Depends: T020, T021
  - [x] **PREP**: Ler a skill `setupvibe-docs` e a seção `service run` dos manuais.
  - [x] **EXECUTE**: Acrescentar o parágrafo nos oito manuais.
  - [x] **VERIFY**: Rodar `bun run docs:coverage` em 100% e os testes `docs-*`.
  - [x] **VISUAL**: Não aplicável: manual em Markdown.
  - [x] **EVIDENCE**: Registrar comandos e resultado na seção 13.
  - [x] **IMPROVE**: Registrar ajuste ou nenhum.
  <!-- specsfy:evidence {"task":"T022","refs":["FR-001","FR-002","FR-005","FR-006","FR-008","AC-004","AC-008","AC-012"],"files":["remote/docs/cli.md","remote/docs/en/cli.md","linux/docs/cli.md","linux/docs/en/cli.md","omarchy/docs/cli.md","omarchy/docs/en/cli.md","server/docs/cli.md","server/docs/en/cli.md","remote/docs/configuration.md","linux/docs/configuration.md","omarchy/docs/configuration.md","server/docs/configuration.md","platforms/macos/docs/configuration.md","platforms/windows/docs/configuration.md","platforms/wsl/docs/configuration.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun test shared/tests/docs-*.test.ts","exit":0},{"run":"npx markdownlint-cli2 */docs/cli.md */docs/en/cli.md */docs/configuration.md */docs/en/configuration.md platforms/*/docs/configuration.md platforms/*/docs/en/configuration.md","exit":0}]} -->

- [x] T023 [DOC] Revisar PROJECT.md e registrar as decisões de 06/12/2026 na spec 0030 em specs/review/0030-web-auth-first-run-settings/spec.md — Refs: FR-004, FR-007, AC-006, AC-009, AC-014 — Depends: T020
  - [x] **PREP**: Ler o parágrafo do serviço em `PROJECT.md` e a DEC-001 e o FIND-PROD-001 da 0030.
  - [x] **EXECUTE**: Acrescentar a capacidade em `PROJECT.md` e confirmar DEC-001 e FIND-PROD-001 pela skill `specsfy-update-spec`.
  - [x] **VERIFY**: Rodar `$SPECSFY context monitor --project . --check` e `$SPECSFY gate spec 0030`.
  - [x] **VISUAL**: Não aplicável: documento de contexto.
  - [x] **EVIDENCE**: Registrar comandos e resultado na seção 13.
  - [x] **IMPROVE**: Registrar ajuste ou nenhum.
  <!-- specsfy:evidence {"task":"T023","refs":["FR-004","FR-007","AC-006","AC-009","AC-014"],"files":["PROJECT.md","specs/review/0030-web-auth-first-run-settings/spec.md"],"commands":[{"run":"$SPECSFY gate spec 0030 --project .","exit":0}]} -->

- [x] T024 [TEST] Provar o sudo real num contêiner debian:13 com usuário de teste, senha conhecida e o runner de shared/exec/runner.ts — Refs: FR-002, FR-003, FR-007, NFR-001, AC-004, AC-010, AC-011 — Depends: T019, T020
  - [x] **PREP**: Subir `sv-0036-teste` (`debian:13`), criar o usuário e a senha.
  - [x] **EXECUTE**: Rodar a validação, um passo com sudo e input, a senha errada, `NOPASSWD` e `sudo -k`.
  - [x] **VERIFY**: Conferir saídas e remover o contêiner.
  - [x] **VISUAL**: Não aplicável: prova de processo.
  - [x] **EVIDENCE**: Registrar comandos e resultado na seção 13.
  - [x] **IMPROVE**: Registrar ajuste ou nenhum.
  <!-- specsfy:evidence {"task":"T024","refs":["FR-002","FR-003","FR-007","NFR-001","AC-004","AC-010","AC-011"],"files":["shared/exec/runner.ts","shared/exec/sudo-secret.ts","shared/service/api/operations/runner.ts","shared/service/api/operations/sudo.ts"],"commands":[{"run":"docker exec -u tester sv-0036-teste bun /ct/parent.ts (debian:13, sudo 1.9.16p2)","exit":0},{"run":"docker exec -u tester sv-0036-teste bun /ct/real.ts (linux user sudo ana --json pelo executor real)","exit":0},{"run":"docker rm -f sv-0036-teste","exit":0}]} -->

- [x] T025 [TEST] Executar a regressão completa em shared/tests/ com `bunx tsc --noEmit`, `bun test` e os gates trace e evidence — Refs: FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003, AC-001, AC-018 — Depends: T019, T020, T021, T022, T023, T024
  - [x] **PREP**: Identificar suítes e gates.
  - [x] **EXECUTE**: Rodar typecheck, suíte inteira e gates.
  - [x] **VERIFY**: Confirmar ausência de gaps.
  - [x] **VISUAL**: Não aplicável: regressão do servidor.
  - [x] **EVIDENCE**: Registrar comandos e resultado na seção 13.
  - [x] **IMPROVE**: Registrar ajuste ou nenhum.
  <!-- specsfy:evidence {"task":"T025","refs":["FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","NFR-001","NFR-002","NFR-003","AC-001","AC-018"],"files":["shared/tests/sudo-secret.test.ts","shared/tests/service-api-sudo.test.ts","shared/tests/service-connection.test.ts"],"commands":[{"run":"bunx tsc --noEmit","exit":0},{"run":"bun test","exit":0}]} -->

#### Fase de interface

Tarefas do agente da interface (`web/`, `viewspec/`), contra o contrato da
seção 10. Ficam abertas nesta entrega do servidor.

- [x] T026 [CODE] [US-001] Implementar o campo da senha do sudo e os estados `sudo_denied`, 429 e código 13 no diálogo de operação em web/ (viewspec/0015-web-operation/VIEWSPEC.md) — Refs: US-001, US-002, FR-001, FR-002, FR-004, FR-006, AC-001, AC-004, AC-005, AC-006, AC-008 — Depends: T001, T004, T005, T006, T008, T020
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Confirmar stack, diálogo atual, fluxo e estados da seção 10.
  - [x] **EXECUTE**: Implementar o campo e os estados; registrar em `INTERFACE.md`.
  - [x] **VERIFY**: Exercitar teclado, foco, erro e limite.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: Registrar arquivos e capturas.
  - [x] **IMPROVE**: Registrar melhoria ou nenhuma.

  <!-- specsfy:evidence {"task":"T026","refs":["US-001","US-002","FR-001","FR-002","FR-004","FR-006","AC-001","AC-004","AC-005","AC-006","AC-008"],"files":["web/src/components/operation/SudoPasswordField.tsx","web/src/components/operation/OperationDialog.tsx","web/src/components/operation/useOperation.ts","web/src/lib/operations.ts","web/src/lib/api.ts","web/src/lib/types.ts","web/src/i18n/web-messages.ts","web/tests/modules/sudo.test.tsx","web/tests/modules/inventory.test.tsx","web/tests/harness.tsx","web/dev/preview.ts","INTERFACE.md","viewspec/0015-web-operation/VIEWSPEC.md"],"commands":[{"run":"bun test web/tests/modules/sudo.test.tsx","exit":0},{"run":"bun test web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0},{"run":"bun run web/e2e/run.ts","exit":0}]} -->

- [x] T027 [CODE] [US-003] Implementar o aviso de conexão insegura acima do campo de senha em web/ (viewspec/0015-web-operation/VIEWSPEC.md) — Refs: US-003, FR-008, AC-012, AC-013, AC-015 — Depends: T012, T013, T015, T021
  - [x] **PREP**: Confirmar o campo `connection` e o texto do manual.
  - [x] **EXECUTE**: Implementar o aviso nos dois idiomas.
  - [x] **VERIFY**: Exercitar `secure` verdadeiro e falso.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: Registrar arquivos e capturas.
  - [x] **IMPROVE**: Registrar melhoria ou nenhuma.

  <!-- specsfy:evidence {"task":"T027","refs":["US-003","FR-008","AC-012","AC-013","AC-015"],"files":["web/src/components/operation/SudoPasswordField.tsx","web/src/i18n/web-messages.ts","web/src/lib/types.ts","web/tests/modules/sudo.test.tsx","web/dev/preview.ts","viewspec/0015-web-operation/VIEWSPEC.md"],"commands":[{"run":"bun test web/tests/modules/sudo.test.tsx","exit":0},{"run":"bun test web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T010, T011 e T017 → T019 → T001 a T009, T014, T016 e T018 → T020 → T012, T013 e T015 → T021 → T022 → T023 → T024 → T025.
- Tarefas paralelas: T001 a T018 entre si (três arquivos de teste); T026 e T027 (agente da interface, em `web/`) depois de T020 e T021.
- Estratégia de MVP: US-001 e US-002 (T001 a T011, T014, T016 a T020) entregam a operação com root; US-003 é o aviso.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0029, 0030 e 0031 (serviço, guarda, operações), em `review`.
- Agente da interface para T026 e T027.

#### Riscos

- Senha na rede sem TLS → `connection` e aviso na web; manual recomenda
  Tailscale ou proxy HTTPS (FIND-SEC-001).
- Regra `NOPASSWD` parcial entrega a linha da senha ao command →
  conferência `sudo -n true` e limite registrado (FIND-SEC-002).
- `sudo-rs` ou `requiretty` recusam `-S` → a validação falha com
  `sudo_denied` e a pessoa usa o terminal.

#### Suposições

- O serviço da `server` roda como root; as outras três edições, como o
  usuário comum.

### 17. Decisões

- **DEC-001**: A senha do sudo vai ao processo do command por um pipe
  herdado no fd 3, não pelo stdin, porque o stdin já leva o `stdin_secret`
  de `user create`. Alternativas: prefixar o stdin com uma linha de cabeçalho
  (mistura os dois segredos no mesmo canal) ou variável de ambiente
  (proibida). A variável `SETUPVIBE_SUDO_FD` carrega só o número.
- **DEC-002**: Registro das respostas do Luiz em 06/12/2026: o código de
  configuração do terminal fica (DEC-001 e FIND-PROD-001 da spec 0030
  confirmados pela skill `specsfy-update-spec`), as ações do Docker ficam
  como estão e a release sai única, junto com as specs 0029 a 0036.
- **DEC-003**: Cada passo usa `sudo -S -k -p ''`: `-k` faz o sudo sempre ler
  a senha e não deixar carimbo, então a linha nunca sobra para o command, e
  `sudo -k` ao fim fecha qualquer carimbo restante.
- **DEC-004**: Sem a senha, a operação começa e termina com 13 (regra 5 do
  pedido), em vez de uma recusa 4xx antes de começar; a web traduz o 13 no
  pedido de senha.
- **DEC-005**: `notices: ["sudo_secret_ignored"]` na resposta, em vez de
  erro, quando o serviço é root ou o plano não precisa de root.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas, inclusive T026 e T027
  do agente da interface.
- [x] Testes e checks estáticos disponíveis passam.
- [x] Manuais das quatro edições atualizados e `bun run docs:coverage` em 100%.
