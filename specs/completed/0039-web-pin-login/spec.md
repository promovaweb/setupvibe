# Especificação integrada: Entrada por PIN de 6 dígitos

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0039 |
| Slug | 0039-web-pin-login |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-06 |
| Effort rationale | Troca a credencial da conta inteira: hash, rotas, limite por IP e trava global, command de recuperação, migration destrutiva da credencial com preservação do resto, web e TUI, e a prova real com um banco da versão anterior. |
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

A conta única do serviço (spec 0030) pede nome de usuário e uma senha de 12 a
256 caracteres. Para a pessoa dona da máquina, que é a única usuária, o nome
não identifica ninguém e a senha longa é digitada no celular a cada sessão
nova. O pedido do Luiz é entrar com um PIN de 6 dígitos, sem usuário.

Um PIN de 6 dígitos tem só 1.000.000 de valores. Sem defesa, um atacante na
rede o descobre em horas; com a defesa da 0030 (5 falhas por IP em 15
minutos), descobre trocando de IP.

#### Resultado desejado

A pessoa cria a conta com o código do terminal e um PIN de 6 dígitos, entra só
com o PIN, troca o PIN nas Configurações ou na TUI e o recupera pelo terminal.
Adivinhar o PIN leva anos mesmo com muitos IPs, e quem atualiza de uma versão
com usuário e senha volta à primeira execução sem perder chave da API, URL do
MCP, permissões e métricas.

#### Métricas de sucesso

- 100% das rotas de conta aceitam só `pin`, `currentPin` e `newPin`;
  `username` e `password` respondem 400 `validation`.
- 20 PINs errados em uma hora, de qualquer IP, travam a entrada por 15
  minutos (423 `login_locked`).
- Percorrer o espaço de 1.000.000 de PINs leva no mínimo 4,7 anos (cálculo
  na seção 4).
- Nenhum PIN em log, auditoria, eventos, respostas ou banco (AC-013).

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: quantos PINs um atacante testa por hora com as duas defesas? →
  a trava global aceita no máximo 20 erros por hora antes de travar 15
  minutos; depois de cada trava, um novo erro dentro da hora trava de novo.
  O teto é cerca de 24 tentativas por hora (cálculo na seção 4).
- **R-002**: o SQLite do Bun aceita `ALTER TABLE DROP COLUMN` e `RENAME
  COLUMN`? → sim (SQLite 3.35 ou mais novo); a migration usa os dois e cria
  `auth_attempts` em vez de recriar `login_attempts`, porque o CHECK de
  `kind` não muda por ALTER e as migrations do projeto não apagam tabelas.
- **R-003**: qual status HTTP para a trava? → 423 Locked (RFC 4918) com
  `Retry-After`, distinto do 429 do IP, para a web explicar que a trava vale
  para todos e que `service reset-pin` destrava.

#### Fontes e contexto consultados

- Specs 0030 (conta, sessão, limite), 0031 (API), 0032 (MCP por HTTP), 0033
  (web) e 0036 (senha do sudo), e o código em `shared/service/auth/`.
- Brief do orquestrador para a 0039, de 2026-12-06.

#### Documentação consultada

- SQLite 3.45, `ALTER TABLE` (DROP COLUMN, RENAME COLUMN), sqlite.org/lang_altertable.html.
- Bun 1.4.5, `Bun.password` (argon2id) e `bun:sqlite`.
- RFC 4918, seção 11.3 (423 Locked) e RFC 9110, seção 10.2.3 (Retry-After).

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: as conclusões vêm do código do projeto e do
  comportamento observado nos testes e no ensaio real.

#### Dúvidas respondidas

- **Q**: login sem conta responde 409 ou 401? → **A**: 409 `setup_required`,
  como na 0030, porque `GET /api/v1/setup` já diz publicamente se a conta
  existe; a rota roda a verificação argon2id falsa antes, para o tempo ser
  parecido (DEC-003).
- **Q**: `reset-password` fica como alias? → **A**: não, por ordem do brief.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- PIN de exatamente 6 dígitos no lugar de usuário e senha, com regra de PIN
  fraco, em setup, login, sessão e troca de PIN.
- Limite por IP (5 falhas em 15 minutos) e trava global (20 erros em 1 hora
  travam 15 minutos), com evento no log e na auditoria.
- `service reset-pin` (TTY sem eco ou `--pin-stdin`), que destrava a
  entrada e encerra as sessões; `service status` mostra a trava.
- Migration 0004 de `service.db`.
- Formulário de PIN nas Configurações da web e tecla `p` da TUI.
- Manuais das quatro edições com o serviço e referência geral de commands.

#### Fora de escopo

- Telas de setup e login da web (spec 0037, outro agente).
- Senha do sudo (0036), `stdin_secret`, chave da API e URL do MCP: sem
  mudança.
- Segundo fator, várias contas e recuperação pela web.

#### Atores

- Pessoa dona da máquina, única conta do serviço.
- Atacante na mesma rede, sem acesso ao terminal.
- Cliente da API e cliente MCP, com chave ou URL.

### 4. Princípios e restrições do projeto

- O terminal da máquina é a prova de posse: o código de configuração e o
  `reset-pin` continuam só no terminal.
- O PIN fica só como hash argon2id (`Bun.password`, 64 MiB, 3 iterações).
- Migrations não apagam tabelas nem rodam comandos destrutivos de schema
  fora de `DROP COLUMN` da credencial.
- Paridade TUI e web: a troca de PIN existe nas duas.

**Cálculo de adivinhação.** Com a trava global, o atacante erra 20 vezes na
primeira hora e fica 15 minutos parado. Ao fim da trava, a janela de 1 hora
ainda tem 20 ou mais erros, então cada novo erro trava de novo por 15
minutos. Em regime, isso dá no máximo 1 tentativa a cada 15 minutos, mais as
20 iniciais quando a janela esvazia: cerca de 24 tentativas por hora. O limite
por IP (5 em 15 minutos) só reduz isso. Para percorrer os 1.000.000 de PINs:
1.000.000 ÷ 24 ≈ 41.667 horas ≈ 4,75 anos; na média, o PIN aparece na metade,
em cerca de 2,4 anos. A regra de PIN fraco tira os PINs que um atacante
testaria primeiro. Cada trava gera `login_locked` no log e em `auth_events`
e aparece em `service status`, então a dona da máquina vê o ataque.

### 5. Histórias de usuário

#### US-001 — Criar a conta com um PIN (P1)

Como pessoa dona da máquina, quero criar a conta com o código do terminal e um
PIN de 6 dígitos, para entrar depois sem usuário nem senha longa.

**Por que P1**: sem isso não há conta.
**Teste independente**: criar a conta com PIN válido, fraco e fora do formato.
**Requisitos**: FR-001, FR-002

#### US-002 — Entrar só com o PIN (P1)

Como pessoa dona da máquina, quero entrar digitando só o PIN, para abrir a web
rápido no celular.

**Por que P1**: é o uso diário.
**Teste independente**: entrar com PIN certo, errado e fora do formato.
**Requisitos**: FR-003, FR-005

#### US-003 — Impedir que adivinhem o PIN (P1)

Como pessoa dona da máquina, quero que erros repetidos travem a entrada, para
que ninguém na rede descubra o PIN trocando de IP.

**Por que P1**: um PIN de 6 dígitos sem trava cai em horas.
**Teste independente**: errar de um IP e de vários IPs e ver 429 e 423.
**Requisitos**: FR-005, FR-006, FR-008

#### US-004 — Trocar e recuperar o PIN (P1)

Como pessoa dona da máquina, quero trocar o PIN nas Configurações e na TUI e
recuperá-lo pelo terminal quando esquecer ou quando a entrada travar.

**Por que P1**: sem recuperação, um PIN esquecido trava o serviço.
**Teste independente**: trocar pela web, pela TUI e por `service reset-pin`.
**Requisitos**: FR-004, FR-007, FR-010, FR-011

#### US-005 — Atualizar sem perder o resto (P1)

Como pessoa que já usa o serviço com usuário e senha, quero atualizar o
binário e voltar à primeira execução sem perder chave da API, URL do MCP,
permissões e métricas.

**Por que P1**: toda instalação existente passa por aqui.
**Teste independente**: abrir um `service.db` da versão anterior com o
binário novo.
**Requisitos**: FR-009

### 6. Cenários BDD de aceite

#### AC-001 — Primeira execução com código e PIN

**Cobre**: US-001, FR-001, NFR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-001 @NFR-003 @AC-001
Feature: primeira execução com código e pin

  Scenario: primeira execução com código e pin
    Given o serviço sem conta e o código de configuração do terminal
    When a pessoa envia o código, o PIN 482915 e as duas permissões
    Then a conta nasce com 201, a sessão abre e o banco guarda só o hash argon2id; username e password não são campos aceitos
```

#### AC-002 — PIN fora do formato na criação

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-002
Feature: pin fora do formato na criação

  Scenario: pin fora do formato na criação
    Given o serviço sem conta
    When a pessoa envia um PIN com letras, com 5 ou 7 dígitos ou vazio
    Then a resposta é 400 invalid_pin com error.fields.pin e nada é gravado
```

#### AC-003 — PIN fraco recusado na criação

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-003
Feature: pin fraco recusado na criação

  Scenario: pin fraco recusado na criação
    Given o serviço sem conta
    When a pessoa escolhe 000000, 123456, 654321, 901234 ou 121212
    Then a resposta é 400 weak_pin, a regra cobre repetição, sequência crescente e decrescente com volta e a lista comum, e nada mais
```

#### AC-004 — Código do terminal continua obrigatório

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-004
Feature: código do terminal continua obrigatório

  Scenario: código do terminal continua obrigatório
    Given o serviço sem conta
    When a pessoa envia um PIN válido sem o código ou com o código errado
    Then a resposta recusa a criação e a falha de código conta no limite do IP
```

#### AC-005 — Entrada com o PIN certo

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-005
Feature: entrada com o pin certo

  Scenario: entrada com o pin certo
    Given a conta criada com o PIN 482915
    When a pessoa envia { pin: 482915 } a POST /api/v1/auth/login
    Then a resposta é 200 com expiresAt, o cookie de sessão é emitido e nenhuma resposta traz username
```

#### AC-006 — PIN errado na entrada

**Cobre**: US-002, FR-003, FR-005

```gherkin
@US-002 @FR-003 @FR-005 @AC-006
Feature: pin errado na entrada

  Scenario: pin errado na entrada
    Given a conta criada
    When a pessoa envia um PIN errado e depois um PIN fora do formato
    Then o PIN errado responde 401 invalid_credentials e conta no limite; o PIN fora do formato responde 400 invalid_pin e não conta
```

#### AC-007 — Limite por endereço

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-007
Feature: limite por endereço

  Scenario: limite por endereço
    Given a conta criada
    When o mesmo IP erra o PIN 5 vezes em 15 minutos
    Then a sexta tentativa responde 429 too_many_attempts com Retry-After, mesmo com o PIN certo
```

#### AC-008 — Trava global da entrada

**Cobre**: US-003, FR-006, FR-004, NFR-002

```gherkin
@US-003 @FR-006 @FR-004 @NFR-002 @AC-008
Feature: trava global da entrada

  Scenario: trava global da entrada
    Given a conta criada
    When 20 PINs errados chegam em uma hora de vários IPs
    Then a entrada responde 423 login_locked com Retry-After e error.retry_after para todos, também na troca de PIN; o evento login_locked vai ao log e a auth_events; a trava dura 15 minutos e volta com um novo erro dentro da hora
```

#### AC-009 — Trava visível no status

**Cobre**: US-003, FR-008, FR-006

```gherkin
@US-003 @FR-008 @FR-006 @AC-009
Feature: trava visível no status

  Scenario: trava visível no status
    Given a entrada travada
    When a pessoa roda service status
    Then o texto mostra a linha Entry com o fim da trava e o command reset-pin, e data.loginLock traz locked, until e retryAfter; sem trava, Entry mostra open
```

#### AC-010 — Troca do PIN pela web

**Cobre**: US-004, FR-004, FR-002, FR-005, NFR-001

```gherkin
@US-004 @FR-004 @FR-002 @FR-005 @NFR-001 @AC-010
Feature: troca do pin pela web

  Scenario: troca do pin pela web
    Given uma sessão aberta
    When a pessoa envia { currentPin, newPin } a POST /api/v1/settings/pin
    Then com o PIN atual certo grava o novo hash e encerra as outras sessões; PIN atual errado é 403 invalid_current_pin e conta no limite; novo PIN fraco, fora do formato ou igual é 400 e nada muda
```

#### AC-011 — Recuperação pelo terminal

**Cobre**: US-004, FR-007, FR-008, FR-004, NFR-001

```gherkin
@US-004 @FR-007 @FR-008 @FR-004 @NFR-001 @AC-011
Feature: recuperação pelo terminal

  Scenario: recuperação pelo terminal
    Given a entrada travada e duas sessões abertas
    When a pessoa roda service reset-pin e digita o novo PIN duas vezes
    Then o hash muda, as sessões terminam, a trava e as falhas somem, pin_reset_cli vai a auth_events e ao log sem o PIN; o command existe nas quatro edições do serviço e reset-password não existe
```

#### AC-012 — Migração de conta com usuário e senha

**Cobre**: US-005, FR-009, NFR-001

```gherkin
@US-005 @FR-009 @NFR-001 @AC-012
Feature: migração de conta com usuário e senha

  Scenario: migração de conta com usuário e senha
    Given um service.db da versão anterior com conta, senha, sessões, chave da API, URL do MCP e métricas
    When o binário novo aplica a migration 0004
    Then a conta e as sessões somem, o serviço volta à primeira execução, e chave, URL, permissões e métricas ficam
```

#### AC-013 — PIN fora do log, dos eventos e das respostas

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-013
Feature: pin fora do log, dos eventos e das respostas

  Scenario: pin fora do log, dos eventos e das respostas
    Given a conta criada
    When a pessoa cria a conta, entra, erra e troca o PIN
    Then nenhum PIN aparece no log, em auth_events, nas respostas ou no banco em texto
```

#### AC-014 — Tempo e resposta parecidos

**Cobre**: US-002, FR-003, FR-005, NFR-002

```gherkin
@US-002 @FR-003 @FR-005 @NFR-002 @AC-014
Feature: tempo e resposta parecidos

  Scenario: tempo e resposta parecidos
    Given o serviço com e sem conta
    When a pessoa envia um PIN errado
    Then os dois casos rodam uma verificação argon2id e todo PIN errado recebe o mesmo corpo
```

#### AC-015 — Formulário de PIN nas Configurações

**Cobre**: US-004, FR-010, FR-004, NFR-001

```gherkin
@US-004 @FR-010 @FR-004 @NFR-001 @AC-015
Feature: formulário de pin nas configurações

  Scenario: formulário de pin nas configurações
    Given a tela Configurações com sessão
    When a pessoa digita o PIN atual, o novo e a confirmação e envia
    Then a web chama POST /api/v1/settings/pin, mostra PIN alterado, esvazia os campos mascarados e numéricos e não guarda o PIN no navegador
```

#### AC-016 — Tecla p da TUI com reset-pin

**Cobre**: US-004, FR-011, NFR-001

```gherkin
@US-004 @FR-011 @NFR-001 @AC-016
Feature: tecla p da tui com reset-pin

  Scenario: tecla p da tui com reset-pin
    Given o módulo Serviço da TUI
    When a pessoa aperta p e digita o novo PIN duas vezes
    Then a TUI roda reset-pin --pin-stdin com o PIN só no stdin, nunca no argv
```

#### AC-017 — Chave da API e URL do MCP sem mudança

**Cobre**: NFR-003, FR-003

```gherkin
@NFR-003 @FR-003 @AC-017
Feature: chave da api e url do mcp sem mudança

  Scenario: chave da api e url do mcp sem mudança
    Given a conta com PIN, chave da API e URL do MCP
    When a API recebe a chave e o MCP recebe a URL
    Then as duas credenciais seguem funcionando como antes da spec
```

#### AC-018 — Contrato OpenAPI

**Cobre**: FR-003, FR-004, FR-006

```gherkin
@FR-003 @FR-004 @FR-006 @AC-018
Feature: contrato openapi

  Scenario: contrato openapi
    Given o documento /api/v1/openapi.json
    When um cliente lê as rotas de setup, login, sessão e PIN
    Then o documento descreve pin com o padrão de 6 dígitos, o status 423 e nenhum username
```

#### AC-019 — Código novo depois da migração

**Cobre**: US-005, FR-009, FR-001

```gherkin
@US-005 @FR-009 @FR-001 @AC-019
Feature: código novo depois da migração

  Scenario: código novo depois da migração
    Given o banco migrado
    When o serviço sobe
    Then o código novo aparece no terminal e em service status e a criação aceita o PIN
```

#### AC-020 — Banco novo no esquema 4

**Cobre**: US-005, FR-009

```gherkin
@US-005 @FR-009 @AC-020
Feature: banco novo no esquema 4

  Scenario: banco novo no esquema 4
    Given nenhum service.db
    When o serviço abre o banco pela primeira vez
    Then o esquema chega à versão 4 com account vazia, auth_attempts e um código de configuração
```

#### AC-021 — reset-pin pelo stdin e recusas

**Cobre**: US-004, FR-007, FR-002

```gherkin
@US-004 @FR-007 @FR-002 @AC-021
Feature: reset-pin pelo stdin e recusas

  Scenario: reset-pin pelo stdin e recusas
    Given a conta criada
    When a pessoa envia pelo --pin-stdin um PIN vazio, fora do formato ou fraco, ou digita dois PINs diferentes
    Then o command sai com 2 e nada muda; um PIN válido pelo stdin é gravado
```

#### AC-022 — reset-pin sem conta, sem permissão ou com esquema novo

**Cobre**: US-004, FR-007, NFR-003

```gherkin
@US-004 @FR-007 @NFR-003 @AC-022
Feature: reset-pin sem conta, sem permissão ou com esquema novo

  Scenario: reset-pin sem conta, sem permissão ou com esquema novo
    Given um service.db sem conta, sem permissão de escrita ou com esquema mais novo
    When a pessoa roda service reset-pin
    Then o command sai com 6, 7 ou 3 e o arquivo não muda
```

#### AC-023 — Trava lida do banco

**Cobre**: US-003, FR-006, FR-008

```gherkin
@US-003 @FR-006 @FR-008 @AC-023
Feature: trava lida do banco

  Scenario: trava lida do banco
    Given login.locked_until gravado em service_settings
    When o serviço lê a trava
    Then a leitura devolve o fim em ISO e os segundos restantes, e nada depois do fim
```

#### AC-024 — Validação local do formulário de PIN

**Cobre**: US-004, FR-010, FR-002

```gherkin
@US-004 @FR-010 @FR-002 @AC-024
Feature: validação local do formulário de pin

  Scenario: validação local do formulário de pin
    Given a tela Configurações
    When a pessoa digita letras, um PIN curto, um PIN fraco ou uma confirmação diferente
    Then letras não entram, e cada erro aparece no seu campo sem chamar a API
```

#### AC-025 — PIN atual errado no formulário

**Cobre**: US-004, FR-010, FR-004

```gherkin
@US-004 @FR-010 @FR-004 @AC-025
Feature: pin atual errado no formulário

  Scenario: pin atual errado no formulário
    Given a tela Configurações
    When o serviço responde 403 invalid_current_pin
    Then o erro aparece no campo PIN atual e nada muda
```

#### AC-026 — Trava e limite explicados no formulário

**Cobre**: US-003, FR-010, FR-006

```gherkin
@US-003 @FR-010 @FR-006 @AC-026
Feature: trava e limite explicados no formulário

  Scenario: trava e limite explicados no formulário
    Given a tela Configurações
    When o serviço responde 423 login_locked com Retry-After de 840 s, ou 429
    Then o formulário diz que a entrada está travada por 14 min e cita service reset-pin, ou explica o limite do endereço
```

#### AC-027 — PIN fora do formato na TUI

**Cobre**: US-004, FR-011, FR-002

```gherkin
@US-004 @FR-011 @FR-002 @AC-027
Feature: pin fora do formato na tui

  Scenario: pin fora do formato na tui
    Given o módulo Serviço da TUI
    When a pessoa digita um PIN sem exatamente 6 dígitos
    Then a TUI mostra a regra e não roda nada
```

#### AC-028 — PIN fraco na TUI

**Cobre**: US-004, FR-011, FR-007

```gherkin
@US-004 @FR-011 @FR-007 @AC-028
Feature: pin fraco na tui

  Scenario: pin fraco na tui
    Given o módulo Serviço da TUI
    When a pessoa digita 123456 duas vezes
    Then o command recusa e a tela mostra a mensagem dele
```

#### AC-029 — Executável em disco no status

**Cobre**: FR-008, NFR-003

```gherkin
@FR-008 @NFR-003 @AC-029
Feature: executável em disco no status

  Scenario: executável em disco no status
    Given um serviço vivo registrado em state/service-runtime.json numa versão mais velha que o arquivo em disco
    When a pessoa roda service status --json
    Then data.update.installed traz version, restartRequired true, restartCommand e restartMode; com a mesma versão restartRequired é false; sem versão conhecida installed é null
```

#### AC-030 — Menu da conta sem nome de usuário

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-030
Feature: menu da conta sem nome de usuário

  Scenario: menu da conta sem nome de usuário
    Given uma sessão aberta na web, mesmo que um serviço antigo ainda mande username na sessão
    When a pessoa olha a barra do topo e abre o menu da conta
    Then o botão se chama Conta, nenhum nome de usuário aparece e o menu traz Configurações, Atalhos e Sair
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `POST /api/v1/setup` recebe `{ setupCode, pin, apiEnabled,
  dockerEnabled }`. O código do terminal continua obrigatório. `pin` tem
  exatamente 6 dígitos (`/^\d{6}$/`); fora disso responde 400 `invalid_pin`
  com `error.fields.pin`. A conta não tem nome de usuário.
- **FR-002**: PIN fraco é recusado com 400 `weak_pin` na criação, na troca e
  no `reset-pin`: seis dígitos iguais, sequência crescente ou decrescente de
  passo 1 com volta (`123456`, `654321`, `901234`) e a lista comum
  (`121212`, `112233`, `696969`, `159753` e outros de
  `shared/service/auth/pins.ts`).
- **FR-003**: `POST /api/v1/auth/login` recebe `{ pin }` e responde 200
  `{ expiresAt }` com o cookie; PIN errado responde 401
  `invalid_credentials` ("Wrong PIN."); PIN fora do formato responde 400
  `invalid_pin` sem contar. `GET /api/v1/auth/session` e as configurações não
  trazem `username`. Chave da API e URL do MCP não mudam.
- **FR-004**: `POST /api/v1/settings/pin` recebe `{ currentPin, newPin }`
  com sessão. PIN atual errado responde 403 `invalid_current_pin` e conta no
  limite; novo PIN fora do formato, fraco ou igual ao atual responde 400. A
  troca grava o hash e encerra as outras sessões (`{ sessionsRevoked }`).
  `/settings/password` deixa de existir.
- **FR-005**: falhas de login, de código e de PIN atual contam em
  `auth_attempts` por IP: 5 em 15 minutos levam a 429 `too_many_attempts`
  com `Retry-After`, antes de verificar o PIN.
- **FR-006**: 20 PINs errados (login e PIN atual) em 1 hora, somando todos os
  IPs, gravam `login.locked_until` e travam a entrada por 15 minutos: login e
  troca de PIN respondem 423 `login_locked` com `Retry-After` e
  `error.retry_after`, mesmo com o PIN certo. A criação da trava registra
  `login_locked` no log e em `auth_events`.
- **FR-007**: `service reset-pin` substitui `service reset-password`, sem
  alias. Lê o novo PIN duas vezes no TTY sem eco, ou uma linha com
  `--pin-stdin`; aplica FR-001 e FR-002; grava o hash, encerra as sessões,
  remove a trava, zera as falhas e registra `pin_reset_cli`. Saídas: 2, 3, 6
  e 7 como na 0030; `data` traz `sessionsRevoked` e `unlocked`.
- **FR-008**: `service status` mostra a linha `Entry` (`open` ou `locked until
  <fim>` com o command de destravar) e `data.loginLock` (`{ locked: false }` ou
  `{ locked: true, until, retryAfter }`) quando a conta existe. Mostra também a
  linha `Executable` e `data.update.installed` (`{ version, restartRequired,
  restartCommand, restartMode }` ou `null`), lidos de
  `shared/service/installed.ts` da spec 0038: com um serviço vivo no registro
  `state/service-runtime.json`, compara a versão dele com a do executável em
  disco; sem serviço vivo, `restartRequired` é `false`.
- **FR-009**: a migration `0004_pin` apaga a conta e as sessões, remove
  `username`, renomeia as colunas para `pin_hash` e `pin_changed_at`, cria
  `auth_attempts`, esvazia `login_attempts`, grava um código de configuração
  novo e registra `pin_migration`. Chave da API, URL do MCP, permissões e
  métricas ficam.
- **FR-010**: a seção PIN das Configurações da web (`#pin`) pede PIN atual,
  novo e confirmação em campos mascarados, numéricos e de 6 dígitos, confere
  formato, fraco, igual e confirmação antes de enviar, e explica
  `invalid_current_pin`, `weak_pin`, 423 e 429.
- **FR-011**: a tecla `p` do módulo Serviço da TUI pede o novo PIN duas
  vezes, recusa na tela o que não tem 6 dígitos e o entrega a `service
  reset-pin --pin-stdin` pela entrada padrão; PIN fraco volta com a mensagem
  do command.

#### Não funcionais

- **NFR-001**: o PIN existe só em memória e como hash argon2id: nunca em log,
  auditoria, eventos, respostas, argv ou banco em texto. **Verificação**:
  AC-001, AC-005, AC-010, AC-011, AC-012, AC-013, AC-015, AC-016.
- **NFR-002**: PIN errado e conta ausente rodam uma verificação argon2id e
  recebem o mesmo corpo; o limite e a trava respondem sem verificar.
  **Verificação**: AC-007, AC-008, AC-014.
- **NFR-003**: senha do sudo, `stdin_secret`, chave da API, URL do MCP e o
  código do terminal não mudam. **Verificação**: AC-001, AC-004, AC-017,
  AC-022.

#### Erros e casos-limite

- PIN com espaços nas pontas no terminal → `trim` antes de validar; na API,
  o valor é conferido como chegou.
- Trava vencida e novo erro dentro da hora → trava de novo por 15 minutos.
- `reset-pin` com o serviço rodando → vale na hora (WAL); a próxima
  requisição de qualquer sessão recebe 401.
- Banco da versão anterior aberto pelo binário antigo depois da migração →
  recusa com `CONFIG` (3), esquema mais novo.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| specsfy-specialist-application-security | padrão | credencial curta exposta na rede | specify, tasks, implement, validate |

O especialista não está instalado: a revisão segue `references/review-lenses.md`
da skill `specsfy-04-validate`.

#### Contexto existente

- Bun 1.4.5, TypeScript, `bun test`; guarda e rotas da 0030 em
  `shared/service/auth/`, roteador da 0029 e API da 0031.

#### Arquitetura e módulos

- `shared/service/auth/pins.ts` (novo): `PIN_PATTERN`, `COMMON_PINS`,
  `isWeakPin`, `pinFormatError`, `validateNewPin`, `pinErrorCode`,
  `hashPin`, `checkPin` (verify ou dummy).
- `passwords.ts`: só o hash argon2id e a verificação falsa.
- `rate-limit.ts`: `GLOBAL_MAX_FAILURES`, `GLOBAL_WINDOW_SECONDS`,
  `LOCK_SECONDS`, `pinFailure`, `LoginLocked` e `lockedResponse` (423).
- `store.ts`: `pin_hash`, `updatePin`, `auth_attempts`, `readLoginLock`.
- `guard.ts`: 423 em `guarded`, `FieldsError` com código.
- `routes-setup.ts`, `routes-session.ts`, `routes-settings.ts`: contrato da
  seção 10.
- `shared/commands/service-reset-pin.ts` e `service.ts` (status).
- `shared/service/api/openapi.ts`: `PIN_ROUTES` e 423.
- Web: `PinForm.tsx`, `pin-messages.ts`, `pin-api.ts`; TUI: ação `p`.

#### Migrations

- `[MIGRATION]` `migrations/service/0004_pin.ts` (versão 4), aplicada pelo
  `openServiceDb` na abertura, numa transação.

#### Models

- `Account { pinHash, createdAt, pinChangedAt }`.

#### Controllers e casos de uso

- Setup, login, sessão e troca de PIN (seção 10); `reset-pin` e `status`.

#### Views e experiência

- Seção PIN das Configurações e tecla `p` da TUI.

#### Queries e repositórios

- `countFailures`, `countPinFailures`, `clearPinFailures`, `readLoginLock`.

#### Jobs e processamento assíncrono

- `pruneAuth` limpa `auth_attempts` antigas no ciclo do coletor.

#### Estrutura de arquivos

```text
shared/service/auth/{pins,passwords,types,store,guard,rate-limit,routes-setup,routes-session,routes-settings,index}.ts
shared/service/api/{openapi,operations/index}.ts
shared/commands/{service,service-reset-pin}.ts
shared/parity.ts
shared/tui/{service,i18n}.ts
migrations/service/{0004_pin,index}.ts
web/src/features/settings/{PinForm.tsx,pin-messages.ts,pin-api.ts,SettingsPage.tsx}
web/src/lib/api.ts
shared/tests/{service-pin,service-reset-pin}.test.ts
web/tests/settings.test.tsx
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Conta | `id = 1` | `pin_hash` argon2id, `created_at`, `pin_changed_at` | sessões |
| Falha de autenticação | `id` | `ip`, `ts`, `kind` em login, setup_code, current_pin | — |
| Trava global | chave `login.locked_until` | segundos Unix do fim | — |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Entrada | aberta | 20.º erro na hora | travada | `login_locked` registrado |
| Entrada | travada | 15 minutos | aberta | novo erro na hora trava de novo |
| Entrada | travada | `reset-pin` | aberta | falhas zeradas, sessões encerradas |
| Serviço | com conta (senha) | migration 0004 | sem conta | código novo; chave, URL e métricas ficam |

#### Migração e retenção

- Migration 0004 descrita em FR-009; `auth_attempts` segue a retenção das
  tentativas (limpeza no ciclo); `auth_events` segue 30 dias.

#### Notas para o CHANGELOG

- A conta do serviço entra com um PIN de 6 dígitos, sem usuário nem senha.
- Ao atualizar, o serviço volta à primeira execução: leia o código novo no
  terminal ou em `service status` e escolha o PIN. Chave da API, URL do MCP,
  permissões e estatísticas ficam.
- `service reset-password` virou `service reset-pin` (`--pin-stdin`), que
  também destrava a entrada.
- 20 PINs errados em uma hora travam a entrada por 15 minutos (HTTP 423).

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Seção PIN das Configurações da web e
  tecla `p` da TUI; telas de setup e login são da spec 0037.

#### Stack e convenções de interface

- React com o shell da spec 0033 em `web/`, componentes `Field`, `Input` e
  `Button` de `web/src/components/ui/`; TUI OpenTUI do módulo Serviço.

#### Telas e responsabilidades

- Configurações, seção PIN: trocar o PIN. ViewSpec:
  [`viewspec/0005-web-settings/VIEWSPEC.md`](../../../viewspec/0005-web-settings/VIEWSPEC.md).
- TUI, módulo Serviço, tecla `p`: definir um PIN novo pelo terminal.

#### Fluxo de informação e navegação

- PIN atual → novo → confirmação → Trocar PIN → `PIN alterado.` com os campos
  vazios; erros voltam ao campo; 423 e 429 aparecem como alerta.

#### Menus e navegação principal

- Sem menu novo: o item Configurações do menu lateral da spec 0033 leva à rota
  `/settings`, e a seção PIN fica nela com a âncora `#pin` no lugar de
  `#senha`; na TUI, a tecla `p` fica na barra de teclas do módulo Serviço
  (cartão 9, ou 0 na Omarchy).

#### Formulários e ações

- Três campos `type=password`, `inputMode=numeric`, `maxLength=6`, só
  dígitos; ação principal Trocar PIN.

#### Composição e disposição

- Coluna de até 26,25 rem, como o formulário anterior, nos dois tamanhos.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Configurações | PinForm | trocar o PIN | web/src/features/settings/PinForm.tsx | Field, Input, Button | componentes do projeto | substitui PasswordForm |

#### Estados e acessibilidade

- Estados: vazio, validando, erro por campo (`aria-invalid`,
  `aria-describedby`), sucesso (`role=status`), trava e limite
  (`role=alert`). Foco vai ao primeiro campo com erro.

#### Revisão visual durante o desenvolvimento

- Conferida na tarefa de interface: bordas, espaçamentos, margens, padding e
  tipografia dos campos seguem `Field` e `Input`; dígitos em fonte mono com
  espaçamento largo.

#### APIs expostas

- `POST /api/v1/setup`: `{ setupCode, pin, apiEnabled, dockerEnabled }` →
  201 com as configurações; 400 `invalid_pin` ou `weak_pin`
  (`error.fields.pin`); código errado como na 0030.
- `POST /api/v1/auth/login`: `{ pin }` → 200 `{ expiresAt }`; 400
  `invalid_pin`; 401 `invalid_credentials`; 409 `setup_required`; 429
  `too_many_attempts`; 423 `login_locked` (`Retry-After`,
  `error.retry_after`).
- `GET /api/v1/auth/session`: `{ authenticated, setupRequired, apiEnabled,
  dockerEnabled }`, sem `username`.
- `POST /api/v1/settings/pin`: `{ currentPin, newPin }` → 200
  `{ sessionsRevoked }`; 400 `invalid_pin`, `weak_pin` ou `same_as_current`;
  403 `invalid_current_pin`; 429; 423.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- RFC 4918 e RFC 9110 (seção 2).

#### Eventos e outros contratos

- `auth_events`: `pin_changed`, `pin_reset_cli`, `login_locked` e
  `pin_migration` no lugar de `password_changed` e `password_reset_cli`.
- `service status --json`: `data.loginLock` e `data.update.installed` (pendência da 0038 passada à 0039 pelo orquestrador em 2026-12-06).

### 11. Estratégia TDD

- **Unidade**: `isWeakPin`, `readLoginLock`.
- **Integração/contrato**: serviço real em memória pelas fixtures de
  `shared/tests/fixtures/service-auth.ts`, command `reset-pin` com
  dependências trocadas, OpenAPI.
- **Componente**: `web/tests/settings.test.tsx` (happy-dom) e
  `shared/tests/tui-service.test.ts` (renderizador de teste do OpenTUI).
- **BDD/aceite**: Gherkin da seção 6, só como referência.
- **Runner TDD**: `bun test`.
- **E2E**: Não aplicável: as jornadas de setup e login são da 0037.
- **Verificação manual**: ensaio com o binário compilado (T037).

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, NFR-003, AC-001 | AC-001 na seção 6 | caso em shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts com marcador `SPECSFY: SPEC-0039 AC-001` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-001, FR-001, FR-002, AC-002 | AC-002 na seção 6 | caso em shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts com marcador `SPECSFY: SPEC-0039 AC-002` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-001, FR-002, NFR-001, AC-003 | AC-003 na seção 6 | caso em shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts com marcador `SPECSFY: SPEC-0039 AC-003` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-001, FR-001, NFR-003, AC-004 | AC-004 na seção 6 | caso em shared/tests/service-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-004` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-002, FR-003, NFR-001, AC-005 | AC-005 na seção 6 | caso em shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts, shared/tests/service-settings.test.ts com marcador `SPECSFY: SPEC-0039 AC-005` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-002, FR-003, FR-005, AC-006 | AC-006 na seção 6 | caso em shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts com marcador `SPECSFY: SPEC-0039 AC-006` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-003, FR-005, NFR-002, AC-007 | AC-007 na seção 6 | caso em shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts com marcador `SPECSFY: SPEC-0039 AC-007` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-003, FR-006, FR-004, NFR-002, AC-008 | AC-008 na seção 6 | caso em shared/tests/service-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-008` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-003, FR-008, FR-006, AC-009 | AC-009 na seção 6 | caso em shared/tests/service-reset-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-009` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-004, FR-002, FR-005, NFR-001, AC-010 | AC-010 na seção 6 | caso em shared/tests/service-pin.test.ts, shared/tests/service-settings.test.ts com marcador `SPECSFY: SPEC-0039 AC-010` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-007, FR-008, FR-004, NFR-001, AC-011 | AC-011 na seção 6 | caso em shared/tests/service-reset-pin.test.ts, shared/tests/service-commands.test.ts com marcador `SPECSFY: SPEC-0039 AC-011` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-005, FR-009, NFR-001, AC-012 | AC-012 na seção 6 | caso em shared/tests/service-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-012` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-002, FR-003, NFR-001, AC-013 | AC-013 na seção 6 | caso em shared/tests/service-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-013` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-002, FR-003, FR-005, NFR-002, AC-014 | AC-014 na seção 6 | caso em shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts com marcador `SPECSFY: SPEC-0039 AC-014` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-010, FR-004, NFR-001, AC-015 | AC-015 na seção 6 | caso em web/tests/settings.test.tsx com marcador `SPECSFY: SPEC-0039 AC-015` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-011, NFR-001, AC-016 | AC-016 na seção 6 | caso em shared/tests/tui-service.test.ts com marcador `SPECSFY: SPEC-0039 AC-016` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| NFR-003, FR-003, AC-017 | AC-017 na seção 6 | caso em shared/tests/service-pin.test.ts, shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: SPEC-0039 AC-017` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| FR-003, FR-004, FR-006, AC-018 | AC-018 na seção 6 | caso em shared/tests/service-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-018` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-005, FR-009, FR-001, AC-019 | AC-019 na seção 6 | caso em shared/tests/service-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-019` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-005, FR-009, AC-020 | AC-020 na seção 6 | caso em shared/tests/service-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-020` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-007, FR-002, AC-021 | AC-021 na seção 6 | caso em shared/tests/service-reset-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-021` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-007, NFR-003, AC-022 | AC-022 na seção 6 | caso em shared/tests/service-reset-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-022` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-003, FR-006, FR-008, AC-023 | AC-023 na seção 6 | caso em shared/tests/service-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-023` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-010, FR-002, AC-024 | AC-024 na seção 6 | caso em web/tests/settings.test.tsx com marcador `SPECSFY: SPEC-0039 AC-024` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-010, FR-004, AC-025 | AC-025 na seção 6 | caso em web/tests/settings.test.tsx com marcador `SPECSFY: SPEC-0039 AC-025` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-003, FR-010, FR-006, AC-026 | AC-026 na seção 6 | caso em web/tests/settings.test.tsx com marcador `SPECSFY: SPEC-0039 AC-026` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-011, FR-002, AC-027 | AC-027 na seção 6 | caso em shared/tests/tui-service.test.ts com marcador `SPECSFY: SPEC-0039 AC-027` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-004, FR-011, FR-007, AC-028 | AC-028 na seção 6 | caso em shared/tests/tui-service.test.ts com marcador `SPECSFY: SPEC-0039 AC-028` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| FR-008, NFR-003, AC-029 | AC-029 na seção 6 | caso em shared/tests/service-reset-pin.test.ts com marcador `SPECSFY: SPEC-0039 AC-029` | 2026-12-06: `bun test shared/tests/service-pin.test.ts shared/tests/service-reset-pin.test.ts shared/tests/tui-service.test.ts web/tests/settings.test.tsx` na cópia do HEAD (`git archive` em ~/.cache/sv-0039/red) falhou pelo comportamento ausente (setup e login pedem username e password, não existem /settings/pin, reset-pin, trava global nem a tecla p com PIN): 35 fail, 7 pass; o AC-029 falhou numa cópia da árvore sem `update.installed` (1 fail) | 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail | regressão: `bun test` completo com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos) |
| US-002, FR-003, NFR-001, AC-030 | AC-030 na seção 6 | caso em web/tests/shell.test.tsx com marcador `SPECSFY: SPEC-0039 AC-030` | 2026-12-06: `bun test web/tests/shell.test.tsx -t AC-030` numa cópia da árvore com o TopBar anterior (nome da sessão no rótulo e no botão): 1 fail, o botão sem o texto Conta | 2026-12-06: `bun test web/tests/shell.test.tsx` → 8 pass, 0 fail | regressão: `bun test` completo com 1175 pass, 9 skip e 0 fail (1184 testes em 127 arquivos) |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-001 | AC-002 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-001 | AC-004 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-001 | AC-019 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-002 | AC-002 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-002 | AC-003 | Unidade e integração | shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-002 | AC-010 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-settings.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-002 | AC-021 | Integração | shared/tests/service-reset-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-002 | AC-024 | Componente | web/tests/settings.test.tsx | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-002 | AC-027 | Componente | shared/tests/tui-service.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-003 | AC-005 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts, shared/tests/service-settings.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-003 | AC-006 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-003 | AC-013 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-003 | AC-014 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-003 | AC-017 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-settings-parity.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-003 | AC-018 | Contrato | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-004 | AC-008 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-004 | AC-010 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-settings.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-004 | AC-011 | Integração | shared/tests/service-reset-pin.test.ts, shared/tests/service-commands.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-004 | AC-015 | Componente | web/tests/settings.test.tsx | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-004 | AC-018 | Contrato | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-004 | AC-025 | Componente | web/tests/settings.test.tsx | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-005 | AC-006 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-005 | AC-007 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-005 | AC-010 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-settings.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-005 | AC-014 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-006 | AC-008 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-006 | AC-009 | Integração | shared/tests/service-reset-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-006 | AC-018 | Contrato | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-006 | AC-023 | Unidade | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-006 | AC-026 | Componente | web/tests/settings.test.tsx | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-007 | AC-011 | Integração | shared/tests/service-reset-pin.test.ts, shared/tests/service-commands.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-007 | AC-021 | Integração | shared/tests/service-reset-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-007 | AC-022 | Integração | shared/tests/service-reset-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-007 | AC-028 | Componente | shared/tests/tui-service.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-008 | AC-009 | Integração | shared/tests/service-reset-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-008 | AC-011 | Integração | shared/tests/service-reset-pin.test.ts, shared/tests/service-commands.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-008 | AC-023 | Unidade | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-008 | AC-029 | Integração | shared/tests/service-reset-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-009 | AC-012 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-009 | AC-019 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-009 | AC-020 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-010 | AC-015 | Componente | web/tests/settings.test.tsx | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-010 | AC-024 | Componente | web/tests/settings.test.tsx | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-010 | AC-025 | Componente | web/tests/settings.test.tsx | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-010 | AC-026 | Componente | web/tests/settings.test.tsx | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-011 | AC-016 | Componente | shared/tests/tui-service.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-011 | AC-027 | Componente | shared/tests/tui-service.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-011 | AC-028 | Componente | shared/tests/tui-service.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-001 | AC-001 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-001 | AC-003 | Unidade e integração | shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-001 | AC-005 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts, shared/tests/service-settings.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-001 | AC-010 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-settings.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-001 | AC-011 | Integração | shared/tests/service-reset-pin.test.ts, shared/tests/service-commands.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-001 | AC-012 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-001 | AC-013 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-001 | AC-015 | Componente | web/tests/settings.test.tsx | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-001 | AC-016 | Componente | shared/tests/tui-service.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-002 | AC-007 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-002 | AC-008 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-002 | AC-014 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-auth.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-003 | AC-001 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-setup.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-003 | AC-004 | Integração | shared/tests/service-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-003 | AC-017 | Integração | shared/tests/service-pin.test.ts, shared/tests/service-settings-parity.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-003 | AC-022 | Integração | shared/tests/service-reset-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| NFR-003 | AC-029 | Integração | shared/tests/service-reset-pin.test.ts | Passed: 2026-12-06: `bun test` dos nove arquivos da spec → 75 pass, 0 fail |
| FR-003 | AC-030 | Componente | web/tests/shell.test.tsx | Passed: 2026-12-06: `bun test web/tests/shell.test.tsx` → 8 pass, 0 fail |
| NFR-001 | AC-030 | Componente | web/tests/shell.test.tsx | Passed: 2026-12-06: `bun test web/tests/shell.test.tsx` → 8 pass, 0 fail |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY) em 2026-12-06
- **Comando**: `$SPECSFY gate spec 0039 --allow-draft --project .` e, depois da transição, `$SPECSFY gate spec 0039 --project .`
- **Achados**: estrutura sem erro (US 5, FR 11, NFR 3, AC 29, DEC 5); cada US, FR e NFR com ao menos três AC em `**Cobre**`; nenhum `BLOCKER`; revisão pelas lentes PROD, ARCH e SEC de `references/review-lenses.md`.
- **FIND-SEC-001** [P2] [Accepted] Um atacante na rede pode travar a entrada da dona por 15 minutos de cada vez — Refs: FR-006, US-003 — Evidence: shared/service/auth/rate-limit.ts:1 — Effect: negação de entrada temporária para a dona da máquina — Suggestion: `service reset-pin` destrava na hora, a linha `Entry` do status e o evento `login_locked` mostram o ataque.
- **FIND-SEC-002** [P3] [Accepted] Linhas antigas de `auth_events` (anteriores à migration) guardam o nome de usuário no `detail` até a retenção de 30 dias — Refs: FR-009 — Evidence: migrations/service/0004_pin.ts:1 — Effect: o nome antigo fica visível por até 30 dias para quem lê o banco — Suggestion: aceitar, porque o nome não é segredo e sai na limpeza de 30 dias.
- **FIND-SEC-003** [P3] [Accepted] O hash antigo da senha pode sobrar numa página livre do SQLite até ser reaproveitada — Refs: FR-009, NFR-001 — Evidence: migrations/service/0004_pin.ts:1 — Effect: quem lê o arquivo, com modo 0600, poderia achar o hash antigo — Suggestion: aceitar; no ensaio real nenhum hash antigo restou, e um VACUUM fica para uma spec futura.

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-06.
- **Comando**: `$SPECSFY gate tasks 0039 --allow-draft --project .` → sem erros nem avisos (38 tarefas, 29 `[TEST] [TDD]`, 48 de 48 IDs cobertos); `$SPECSFY gate trace 0039 --project .` → passed, 48 de 48 IDs, nove arquivos de teste lidos.
- **Achados**: T001 a T029 com RED observado em 2026-12-06 na cópia do HEAD (35 fail em quatro arquivos) e o AC-029 numa cópia sem `update.installed` (1 fail); saída em `~/.cache/sv-0039/red-output-final.txt`. A tarefa `[CODE] [MIGRATION]` T032 traz aplicação (`bun test shared/tests/service-pin.test.ts`) e conferência (`service status --json`).

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06.
- **Comandos**: `$SPECSFY gate spec 0039`, `gate tasks 0039`, `gate trace 0039`,
  `gate acceptance 0039`, `gate findings 0039`, `gate evidence 0039 --delivery`
  e `verify --spec 0039`, todos com `--project .`: todos saíram com 0.
- **Achados**:
  - `gate spec`: Passed, 5 US, 11 FR, 3 NFR, 29 AC e 5 DEC, sem erros nem avisos.
  - `gate tasks`: Passed, 38 de 38 tarefas e 228 de 228 itens, 48 de 48 IDs; tarefas registradas pelo `tasks status` em `spec.json`.
  - `gate trace`: Passed, 48 de 48 IDs em nove arquivos de teste.
  - `gate acceptance`: Passed, os 29 AC com `Passed` na seção 12.
  - `gate evidence --delivery`: Passed em modo estrito (T030 a T034, com a migration aplicada e conferida).
  - `gate findings`: Passed (FIND-SEC-001 a 003 aceitos).
  - Testes da spec: `bun test` dos nove arquivos → 75 pass, 0 fail.
  - Regressão: `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro; `bun test` com 1172 pass, 9 skip e 0 fail (1181 testes em 127 arquivos).
  - `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas; testes `*doc*` 105 pass.
  - `$SPECSFY context monitor --project . --check`: current, depois de atualizar `.specsfy/DATABASE.md` e `PROJECT.md`.
  - Ensaio real (T037) com `bun build main.ts --compile` em `~/.cache/sv-0039/setupvibe`, HOME e TMPDIR em `~/.cache/sv-0039/trial` e `migr`, portas 7611 e 7612, processos parados pelo PID: código e PIN 482915 → 201; `123456` → 400 `weak_pin`; `12ab56` → 400 `invalid_pin`; login → 200 sem username; cinco PINs errados de 10.0.0.9 → 401 e o sexto → 429 com `Retry-After: 900`; 15 erros de outros quatro IPs completam 20 e a próxima tentativa, mesmo com o PIN certo, → 423 `login_locked` com `retry_after` 900; `service status` mostra `Entry locked until ...` e `loginLock.locked: true`; um `login_locked` no log e nenhum PIN no log; `reset-pin --pin-stdin` com 111111 → saída 2, sem TTY → 2, com 205817 → `{ sessionsRevoked: 2, unlocked: true }`, `Entry open`, sessão antiga sem autenticação e login com o PIN novo → 200; `/settings/pin` com PIN atual errado → 403 `invalid_current_pin`, certo → 200, `/settings/password` → 404. Migração: `dist/setupvibe` 2.0.0-dev.51 criou conta `luiz` com senha, chave `svk_nWnT` e URL `T5RDhX5d`; o binário novo subiu com código novo, esquema 4, `GET /api/v1/setup` → required true, cookie antigo sem autenticação, corpo antigo → 400 `validation`; a criação com PIN devolveu a chave `svk_nWnT` e a URL `T5RDhX5d`; `account` com `id, pin_hash, created_at, pin_changed_at` e `pin_migration {"sessionsRevoked":2}` em `auth_events`.
- **Sobras fechadas a pedido do orquestrador (2026-12-06, T039 e T040)**: `username` saiu de `SessionState`, `SettingsView`, `state.tsx` e do `TopBar.tsx` (rótulo fixo Conta, AC-030 com RED e GREEN); as sete chaves de senha sem uso saíram de `shared/tui/i18n.ts` nos dois idiomas, conferidas por grep, e `messages.gen.json` foi regenerado; a viewspec 0005 trocou a seção Senha pela PIN (`#pin`, `PinForm`, `/settings/pin`), com markdownlint sem achados. `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro; `bun test` com 1175 pass, 9 skip e 0 fail (1184 testes em 127 arquivos). `useSession.ts`, `form.username`, `form.usernameHelp` e `settings.password` ficam com o agente da spec 0037.
- **Exceções registradas nesta execução**:
  - Não rodados por ordem do brief: `$SPECSFY install`, `update`, `migrate`, `changelog`, `release` e `docs build`.
  - `.specsfy/PACKAGES.md`: o projeto não usa o documentator; `docs/` é o manual das edições.
  - `viewspec/0005-web-settings/VIEWSPEC.md` ainda descreve a seção de senha: arquivo fora da lista do brief, registrado como pendência no relatório.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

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

Um caso por AC, em quatro arquivos novos ou reescritos e cinco adaptados.

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 o caso `primeira execução com código e pin` em shared/tests/service-pin.test.ts e shared/tests/service-setup.test.ts — Refs: AC-001, US-001, FR-001, NFR-001, NFR-003 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001","NFR-001","NFR-003"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-setup.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-setup.test.ts","exit":0}]} -->

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 o caso `pin fora do formato na criação` em shared/tests/service-pin.test.ts e shared/tests/service-setup.test.ts — Refs: AC-002, US-001, FR-001, FR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001","FR-002"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-setup.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-setup.test.ts","exit":0}]} -->

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 o caso `pin fraco recusado na criação` em shared/tests/service-pin.test.ts e shared/tests/service-setup.test.ts — Refs: AC-003, US-001, FR-002, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-002","NFR-001"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-setup.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-setup.test.ts","exit":0}]} -->

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 o caso `código do terminal continua obrigatório` em shared/tests/service-pin.test.ts — Refs: AC-004, US-001, FR-001, NFR-003 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-001","NFR-003"],"files":["shared/tests/service-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts","exit":0}]} -->

- [x] T005 [TEST] [TDD] [US-002] Derivar do AC-005 o caso `entrada com o pin certo` em shared/tests/service-pin.test.ts e shared/tests/service-auth.test.ts e shared/tests/service-settings.test.ts — Refs: AC-005, US-002, FR-003, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-002","FR-003","NFR-001"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-auth.test.ts","shared/tests/service-settings.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-auth.test.ts shared/tests/service-settings.test.ts","exit":0}]} -->

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 o caso `pin errado na entrada` em shared/tests/service-pin.test.ts e shared/tests/service-auth.test.ts — Refs: AC-006, US-002, FR-003, FR-005 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-002","FR-003","FR-005"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-auth.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-auth.test.ts","exit":0}]} -->

- [x] T007 [TEST] [TDD] [US-003] Derivar do AC-007 o caso `limite por endereço` em shared/tests/service-pin.test.ts e shared/tests/service-auth.test.ts — Refs: AC-007, US-003, FR-005, NFR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-003","FR-005","NFR-002"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-auth.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-auth.test.ts","exit":0}]} -->

- [x] T008 [TEST] [TDD] [US-003] Derivar do AC-008 o caso `trava global da entrada` em shared/tests/service-pin.test.ts — Refs: AC-008, US-003, FR-006, FR-004, NFR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-003","FR-006","FR-004","NFR-002"],"files":["shared/tests/service-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts","exit":0}]} -->

- [x] T009 [TEST] [TDD] [US-003] Derivar do AC-009 o caso `trava visível no status` em shared/tests/service-reset-pin.test.ts — Refs: AC-009, US-003, FR-008, FR-006 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-003","FR-008","FR-006"],"files":["shared/tests/service-reset-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-reset-pin.test.ts","exit":0}]} -->

- [x] T010 [TEST] [TDD] [US-004] Derivar do AC-010 o caso `troca do pin pela web` em shared/tests/service-pin.test.ts e shared/tests/service-settings.test.ts — Refs: AC-010, US-004, FR-004, FR-002, FR-005, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-004","FR-004","FR-002","FR-005","NFR-001"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-settings.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-settings.test.ts","exit":0}]} -->

- [x] T011 [TEST] [TDD] [US-004] Derivar do AC-011 o caso `recuperação pelo terminal` em shared/tests/service-reset-pin.test.ts e shared/tests/service-commands.test.ts — Refs: AC-011, US-004, FR-007, FR-008, FR-004, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-004","FR-007","FR-008","FR-004","NFR-001"],"files":["shared/tests/service-reset-pin.test.ts","shared/tests/service-commands.test.ts"],"commands":[{"run":"bun test shared/tests/service-reset-pin.test.ts shared/tests/service-commands.test.ts","exit":0}]} -->

- [x] T012 [TEST] [TDD] [US-005] Derivar do AC-012 o caso `migração de conta com usuário e senha` em shared/tests/service-pin.test.ts — Refs: AC-012, US-005, FR-009, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-005","FR-009","NFR-001"],"files":["shared/tests/service-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts","exit":0}]} -->

- [x] T013 [TEST] [TDD] [US-002] Derivar do AC-013 o caso `pin fora do log, dos eventos e das respostas` em shared/tests/service-pin.test.ts — Refs: AC-013, US-002, FR-003, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-002","FR-003","NFR-001"],"files":["shared/tests/service-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts","exit":0}]} -->

- [x] T014 [TEST] [TDD] [US-002] Derivar do AC-014 o caso `tempo e resposta parecidos` em shared/tests/service-pin.test.ts e shared/tests/service-auth.test.ts — Refs: AC-014, US-002, FR-003, FR-005, NFR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-002","FR-003","FR-005","NFR-002"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-auth.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-auth.test.ts","exit":0}]} -->

- [x] T015 [TEST] [TDD] [US-004] Derivar do AC-015 o caso `formulário de pin nas configurações` em web/tests/settings.test.tsx — Refs: AC-015, US-004, FR-010, FR-004, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-004","FR-010","FR-004","NFR-001"],"files":["web/tests/settings.test.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx","exit":0}]} -->

- [x] T016 [TEST] [TDD] [US-004] Derivar do AC-016 o caso `tecla p da tui com reset-pin` em shared/tests/tui-service.test.ts — Refs: AC-016, US-004, FR-011, NFR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-004","FR-011","NFR-001"],"files":["shared/tests/tui-service.test.ts"],"commands":[{"run":"bun test shared/tests/tui-service.test.ts","exit":0}]} -->

- [x] T017 [TEST] [TDD] Derivar do AC-017 o caso `chave da api e url do mcp sem mudança` em shared/tests/service-pin.test.ts e shared/tests/service-settings-parity.test.ts — Refs: AC-017, NFR-003, FR-003 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","NFR-003","FR-003"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T018 [TEST] [TDD] Derivar do AC-018 o caso `contrato openapi` em shared/tests/service-pin.test.ts — Refs: AC-018, FR-003, FR-004, FR-006 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","FR-003","FR-004","FR-006"],"files":["shared/tests/service-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts","exit":0}]} -->

- [x] T019 [TEST] [TDD] [US-005] Derivar do AC-019 o caso `código novo depois da migração` em shared/tests/service-pin.test.ts — Refs: AC-019, US-005, FR-009, FR-001 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-005","FR-009","FR-001"],"files":["shared/tests/service-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts","exit":0}]} -->

- [x] T020 [TEST] [TDD] [US-005] Derivar do AC-020 o caso `banco novo no esquema 4` em shared/tests/service-pin.test.ts — Refs: AC-020, US-005, FR-009 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-005","FR-009"],"files":["shared/tests/service-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts","exit":0}]} -->

- [x] T021 [TEST] [TDD] [US-004] Derivar do AC-021 o caso `reset-pin pelo stdin e recusas` em shared/tests/service-reset-pin.test.ts — Refs: AC-021, US-004, FR-007, FR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-021","US-004","FR-007","FR-002"],"files":["shared/tests/service-reset-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-reset-pin.test.ts","exit":0}]} -->

- [x] T022 [TEST] [TDD] [US-004] Derivar do AC-022 o caso `reset-pin sem conta, sem permissão ou com esquema novo` em shared/tests/service-reset-pin.test.ts — Refs: AC-022, US-004, FR-007, NFR-003 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-022","US-004","FR-007","NFR-003"],"files":["shared/tests/service-reset-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-reset-pin.test.ts","exit":0}]} -->

- [x] T023 [TEST] [TDD] [US-003] Derivar do AC-023 o caso `trava lida do banco` em shared/tests/service-pin.test.ts — Refs: AC-023, US-003, FR-006, FR-008 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-023","US-003","FR-006","FR-008"],"files":["shared/tests/service-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts","exit":0}]} -->

- [x] T024 [TEST] [TDD] [US-004] Derivar do AC-024 o caso `validação local do formulário de pin` em web/tests/settings.test.tsx — Refs: AC-024, US-004, FR-010, FR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-024","US-004","FR-010","FR-002"],"files":["web/tests/settings.test.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx","exit":0}]} -->

- [x] T025 [TEST] [TDD] [US-004] Derivar do AC-025 o caso `pin atual errado no formulário` em web/tests/settings.test.tsx — Refs: AC-025, US-004, FR-010, FR-004 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-025","US-004","FR-010","FR-004"],"files":["web/tests/settings.test.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx","exit":0}]} -->

- [x] T026 [TEST] [TDD] [US-003] Derivar do AC-026 o caso `trava e limite explicados no formulário` em web/tests/settings.test.tsx — Refs: AC-026, US-003, FR-010, FR-006 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-026","US-003","FR-010","FR-006"],"files":["web/tests/settings.test.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx","exit":0}]} -->

- [x] T027 [TEST] [TDD] [US-004] Derivar do AC-027 o caso `pin fora do formato na tui` em shared/tests/tui-service.test.ts — Refs: AC-027, US-004, FR-011, FR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-027","US-004","FR-011","FR-002"],"files":["shared/tests/tui-service.test.ts"],"commands":[{"run":"bun test shared/tests/tui-service.test.ts","exit":0}]} -->

- [x] T028 [TEST] [TDD] [US-004] Derivar do AC-028 o caso `pin fraco na tui` em shared/tests/tui-service.test.ts — Refs: AC-028, US-004, FR-011, FR-007 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-028","US-004","FR-011","FR-007"],"files":["shared/tests/tui-service.test.ts"],"commands":[{"run":"bun test shared/tests/tui-service.test.ts","exit":0}]} -->

- [x] T029 [TEST] [TDD] Derivar do AC-029 o caso `executável em disco no status` em shared/tests/service-reset-pin.test.ts — Refs: AC-029, FR-008, NFR-003 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido: falha pelo comportamento ausente, sem erro de sintaxe nem de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-029","FR-008","NFR-003"],"files":["shared/tests/service-reset-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-reset-pin.test.ts","exit":0}]} -->

#### Fase 2 — US-001 e US-002 PIN no servidor (P1)

- [x] T030 [CODE] [US-001] Implementar o PIN de 6 dígitos, a regra de PIN fraco, setup, login, sessão sem username e a troca de PIN em shared/service/auth/pins.ts, shared/service/auth/passwords.ts, shared/service/auth/types.ts, shared/service/auth/store.ts, shared/service/auth/guard.ts, shared/service/auth/routes-setup.ts, shared/service/auth/routes-session.ts, shared/service/auth/routes-settings.ts, shared/service/auth/index.ts e shared/service/api/operations/index.ts — Refs: US-001, US-002, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-008, AC-010, AC-011, AC-013, AC-014, AC-015, AC-017, AC-018, AC-019, AC-021, AC-024, AC-025, AC-027 — Depends: T001, T002, T003, T004, T005, T006, T008, T010, T011, T013, T014, T015, T017, T018, T019, T021, T024, T025, T027
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test shared/tests/service-pin.test.ts shared/tests/service-setup.test.ts shared/tests/service-auth.test.ts shared/tests/service-settings.test.ts shared/tests/service-settings-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: código do servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T030","refs":["US-001","US-002","US-004","FR-001","FR-002","FR-003","FR-004","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-008","AC-010","AC-011","AC-013","AC-014","AC-015","AC-017","AC-018","AC-019","AC-021","AC-024","AC-025","AC-027"],"files":["shared/service/auth/pins.ts","shared/service/auth/passwords.ts","shared/service/auth/types.ts","shared/service/auth/store.ts","shared/service/auth/guard.ts","shared/service/auth/routes-setup.ts","shared/service/auth/routes-session.ts","shared/service/auth/routes-settings.ts","shared/service/auth/index.ts","shared/service/api/operations/index.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-setup.test.ts shared/tests/service-auth.test.ts shared/tests/service-settings.test.ts shared/tests/service-settings-parity.test.ts","exit":0}]} -->

#### Fase 3 — US-003 Limites e trava global (P1)

- [x] T031 [CODE] [US-003] Implementar o limite por IP sobre auth_attempts, a trava global de 20 erros em 1 hora por 15 minutos, o 423 login_locked com Retry-After e os eventos em shared/service/auth/rate-limit.ts, shared/service/auth/store.ts, shared/service/auth/guard.ts e shared/service/auth/routes-session.ts — Refs: US-003, FR-005, FR-006, NFR-002, AC-006, AC-007, AC-008, AC-009, AC-010, AC-014, AC-018, AC-023, AC-026 — Depends: T006, T007, T008, T009, T010, T014, T018, T023, T026
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test shared/tests/service-pin.test.ts shared/tests/service-auth.test.ts`.
  - [x] **VISUAL**: Não aplicável: código do servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T031","refs":["US-003","FR-005","FR-006","NFR-002","AC-006","AC-007","AC-008","AC-009","AC-010","AC-014","AC-018","AC-023","AC-026"],"files":["shared/service/auth/rate-limit.ts","shared/service/auth/store.ts","shared/service/auth/guard.ts","shared/service/auth/routes-session.ts"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts shared/tests/service-auth.test.ts","exit":0}]} -->

#### Fase 4 — US-005 Migração (P1)

**Objetivo**: devolver o serviço à primeira execução sem perder chave, URL do MCP, permissões e métricas.
**Teste independente**: `bun test shared/tests/service-pin.test.ts -t AC-012`.

- [x] T032 [CODE] [MIGRATION] [US-005] Criar a migration versionada migrations/service/0004_pin.ts, registrá-la em migrations/service/index.ts, aplicá-la num banco de teste e registrar a consulta de estado — Refs: US-005, FR-009, NFR-001, AC-012, AC-019, AC-020 — Depends: T012, T019, T020
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Ler 0002_auth e 0003_operations, conferir que nenhuma migration apaga tabela.
  - [x] **EXECUTE**: Escrever 0004_pin (DROP COLUMN, RENAME COLUMN, auth_attempts nova, código novo, evento pin_migration) e registrar em SERVICE_MIGRATIONS.
  - [x] **VERIFY**: Aplicar no banco de teste do caso AC-012 (SERVICE_MIGRATIONS.slice(0, 3) com conta e senha, depois openServiceDb) e no ensaio real com o binário antigo; consulta de estado: `pragma table_info(account)` → id, pin_hash, created_at, pin_changed_at; `schema_migrations` → 4; `setup.code` presente.
  - [x] **VISUAL**: Não aplicável: migration sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: login_attempts fica vazia em vez de apagada, pela regra de não apagar tabelas.
  <!-- specsfy:evidence {"task":"T032","refs":["US-005","FR-009","NFR-001","AC-012","AC-019","AC-020"],"files":["migrations/service/0004_pin.ts","migrations/service/index.ts",".specsfy/DATABASE.md"],"commands":[{"run":"bun test shared/tests/service-pin.test.ts","exit":0},{"run":"HOME=~/.cache/sv-0039/migr/home ~/.cache/sv-0039/setupvibe linux service status --json","exit":0}]} -->

#### Fase 5 — US-004 Terminal, status e OpenAPI (P1)

- [x] T033 [CODE] [US-004] Implementar service reset-pin no lugar de reset-password, a linha Entry e data.loginLock do service status, a paridade e o OpenAPI em shared/commands/service-reset-pin.ts, shared/commands/service.ts, shared/parity.ts e shared/service/api/openapi.ts — Refs: US-003, US-004, FR-007, FR-008, FR-003, FR-004, FR-006, NFR-003, AC-005, AC-006, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-017, AC-018, AC-021, AC-022, AC-023, AC-025, AC-026, AC-028, AC-029 — Depends: T005, T006, T008, T009, T010, T011, T013, T014, T015, T017, T018, T021, T022, T023, T025, T026, T028, T029
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test shared/tests/service-reset-pin.test.ts shared/tests/service-commands.test.ts shared/tests/service-pin.test.ts`.
  - [x] **VISUAL**: Não aplicável: saída de terminal em texto, sem tela nova.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T033","refs":["US-003","US-004","FR-007","FR-008","FR-003","FR-004","FR-006","NFR-003","AC-005","AC-006","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-017","AC-018","AC-021","AC-022","AC-023","AC-025","AC-026","AC-028","AC-029"],"files":["shared/commands/service-reset-pin.ts","shared/commands/service.ts","shared/parity.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/service-reset-pin.test.ts shared/tests/service-commands.test.ts shared/tests/service-pin.test.ts","exit":0}]} -->

#### Fase de interface

- [x] T034 [CODE] [US-004] Implementar o formulário de PIN nas Configurações e a tecla p da TUI em web/src/features/settings/PinForm.tsx, web/src/features/settings/pin-messages.ts, web/src/features/settings/pin-api.ts, web/src/features/settings/SettingsPage.tsx, web/src/lib/api.ts, shared/tui/service.ts e shared/tui/i18n.ts (viewspec/0005-web-settings/VIEWSPEC.md) — Refs: US-003, US-004, FR-010, FR-011, NFR-001, AC-015, AC-016, AC-024, AC-025, AC-026, AC-027, AC-028 — Depends: T015, T016, T024, T025, T026, T027, T028
  - Especialista: specsfy-specialist-application-security (padrão)
  - [x] **PREP**: Confirmar o RED das tarefas predecessoras.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bun test web/tests/settings.test.tsx shared/tests/tui-service.test.ts`.
  - [x] **VISUAL**: Conferido no componente: os três campos usam `Field` e `Input` do sistema (bordas, padding e foco do token; espaçamentos de 0,5 rem entre os campos e margens do `Section` das Configurações, sem margem própria), largura máxima de 26,25 rem como o formulário anterior, tipografia mono com espaçamento de 0,4 em para os seis dígitos, erros no campo por `aria-describedby`, sucesso em `role=status` e falha em `role=alert`; na TUI, prompts e mensagens no painel do módulo Serviço.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T034","refs":["US-003","US-004","FR-010","FR-011","NFR-001","AC-015","AC-016","AC-024","AC-025","AC-026","AC-027","AC-028"],"files":["web/src/features/settings/PinForm.tsx","web/src/features/settings/pin-messages.ts","web/src/features/settings/pin-api.ts","web/src/features/settings/SettingsPage.tsx","web/src/lib/api.ts","shared/tui/service.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test web/tests/settings.test.tsx shared/tests/tui-service.test.ts","exit":0}]} -->

#### Fase 6 — Documentação, contexto e prova real

- [x] T035 [DOC] Documentar primeira execução com PIN, entrada, trava global, reset-pin e a migração nos manuais remote/docs, linux/docs, omarchy/docs, server/docs (cli, configuration, troubleshooting e tui, nos dois idiomas), docs/comandos.md e docs/en/commands.md — Refs: FR-001, FR-002, FR-003, FR-006, FR-007, FR-008, FR-009, FR-011, AC-001, AC-008, AC-009, AC-011, AC-012 — Depends: T030, T031, T032, T033, T034
  - [x] **PREP**: Ler a skill `setupvibe-docs` e as seções do serviço.
  - [x] **EXECUTE**: Trocar a seção reset-password por reset-pin e reescrever os parágrafos da conta.
  - [x] **VERIFY**: Rodar `bun run docs:coverage` em 100% e os testes `*-docs`.
  - [x] **VISUAL**: Não aplicável: manual em Markdown.
  - [x] **EVIDENCE**: Registrar comandos e resultado na seção 13.
  - [x] **IMPROVE**: Exemplos com `$NOVO_PIN` nos dois idiomas para a paridade de exemplos.
  <!-- specsfy:evidence {"task":"T035","refs":["FR-001","FR-002","FR-003","FR-006","FR-007","FR-008","FR-009","FR-011","AC-001","AC-008","AC-009","AC-011","AC-012"],"files":["remote/docs/cli.md","remote/docs/en/cli.md","remote/docs/configuration.md","remote/docs/en/configuration.md","remote/docs/troubleshooting.md","remote/docs/en/troubleshooting.md","remote/docs/tui.md","remote/docs/en/tui.md","linux/docs/cli.md","linux/docs/en/cli.md","linux/docs/configuration.md","linux/docs/en/configuration.md","linux/docs/troubleshooting.md","linux/docs/en/troubleshooting.md","linux/docs/tui.md","linux/docs/en/tui.md","omarchy/docs/cli.md","omarchy/docs/en/cli.md","omarchy/docs/configuration.md","omarchy/docs/en/configuration.md","omarchy/docs/troubleshooting.md","omarchy/docs/en/troubleshooting.md","omarchy/docs/tui.md","omarchy/docs/en/tui.md","server/docs/cli.md","server/docs/en/cli.md","server/docs/configuration.md","server/docs/en/configuration.md","server/docs/troubleshooting.md","server/docs/en/troubleshooting.md","server/docs/tui.md","server/docs/en/tui.md","docs/comandos.md","docs/en/commands.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T036 [DOC] Registrar em PROJECT.md, .specsfy/DATABASE.md e na spec 0030 (specs/completed/0030-web-auth-first-run-settings/spec.md) que a 0039 substitui usuário e senha — Refs: FR-001, FR-003, FR-009, AC-001, AC-005, AC-012 — Depends: T030, T031, T032, T033, T034
  - [x] **PREP**: Ler o parágrafo do serviço em PROJECT.md, a seção de autenticação de DATABASE.md e a 0030.
  - [x] **EXECUTE**: Atualizar os dois contextos e acrescentar a nota na 0030 pela skill `specsfy-update-spec`, sem reabrir a 0030.
  - [x] **VERIFY**: Rodar `$SPECSFY context monitor --project . --check` (status current).
  - [x] **VISUAL**: Não aplicável: documento de contexto.
  - [x] **EVIDENCE**: Registrar comandos e resultado na seção 13.
  - [x] **IMPROVE**: Registrar ajuste ou nenhum.
  <!-- specsfy:evidence {"task":"T036","refs":["FR-001","FR-003","FR-009","AC-001","AC-005","AC-012"],"files":["PROJECT.md",".specsfy/DATABASE.md","specs/completed/0030-web-auth-first-run-settings/spec.md"],"commands":[{"run":"$SPECSFY context monitor --project . --check","exit":0}]} -->

- [x] T037 [TEST] Provar com o binário compilado em ~/.cache/sv-0039 (HOME e TMPDIR isolados, portas 7611 e 7612) a primeira execução, PIN fraco, entrada, 429, trava global, reset-pin, troca pela web e a migração de um banco com usuário e senha — Refs: FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, NFR-001, AC-001, AC-003, AC-005, AC-007, AC-008, AC-009, AC-011, AC-012 — Depends: T030, T031, T032, T033, T034
  - [x] **PREP**: Compilar `bun build main.ts --compile` em ~/.cache/sv-0039/setupvibe; nunca a porta 7373 nem o ~/.setupvibe real.
  - [x] **EXECUTE**: Rodar os passos da seção 13 com curl e o próprio binário.
  - [x] **VERIFY**: Conferir códigos HTTP, status e banco; parar cada processo pelo PID.
  - [x] **VISUAL**: Não aplicável: prova de servidor.
  - [x] **EVIDENCE**: Registrar comandos e resultado na seção 13.
  - [x] **IMPROVE**: Registrar ajuste ou nenhum.
  <!-- specsfy:evidence {"task":"T037","refs":["FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","NFR-001","AC-001","AC-003","AC-005","AC-007","AC-008","AC-009","AC-011","AC-012"],"files":["shared/service/auth/routes-session.ts","shared/service/auth/rate-limit.ts","shared/commands/service-reset-pin.ts","migrations/service/0004_pin.ts"],"commands":[{"run":"bun build main.ts --compile --minify --outfile=~/.cache/sv-0039/setupvibe","exit":0}]} -->

#### Fase final — Qualidade

- [x] T038 [TEST] Executar a regressão completa em shared/tests/ e web/tests/ com `bunx tsc --noEmit`, `bunx tsc --noEmit -p web`, `bun test` e os gates — Refs: FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, NFR-001, NFR-002, NFR-003, AC-001, AC-028 — Depends: T030, T031, T032, T033, T034, T035, T036, T037
  - [x] **PREP**: Identificar suítes e gates.
  - [x] **EXECUTE**: Rodar typecheck, suíte inteira e gates.
  - [x] **VERIFY**: Confirmar ausência de gaps.
  - [x] **VISUAL**: Não aplicável: regressão.
  - [x] **EVIDENCE**: Registrar comandos e resultado na seção 13.
  - [x] **IMPROVE**: Registrar ajuste ou nenhum.
  <!-- specsfy:evidence {"task":"T038","refs":["FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","FR-010","FR-011","NFR-001","NFR-002","NFR-003","AC-001","AC-028"],"files":["shared/tests/service-pin.test.ts","shared/tests/service-reset-pin.test.ts","shared/tests/tui-service.test.ts","web/tests/settings.test.tsx"],"commands":[{"run":"bun test","exit":0}]} -->

- [x] T039 [TEST] [TDD] [US-002] Derivar do AC-030 o caso `menu da conta sem nome de usuário` em web/tests/shell.test.tsx — Refs: AC-030, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin na seção 6 e confirmar IDs e nível de teste.
  - [x] **EXECUTE**: Escrever o caso com o marcador próprio, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Observar RED válido numa cópia com o TopBar anterior: falha pelo rótulo sem Conta.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa teste; a conferência visual fica na T040.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: O teste injeta um username numa sessão antiga para provar que a barra o ignora.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-030","US-002","FR-003","NFR-001"],"files":["web/tests/shell.test.tsx"],"commands":[{"run":"bun test web/tests/shell.test.tsx","exit":0}]} -->

- [x] T040 [CODE] [US-002] Fechar as sobras de usuário e senha: tirar username de web/src/lib/types.ts, web/src/app/state.tsx e web/src/components/shell/TopBar.tsx (menu com o rótulo fixo Conta), remover de shared/tui/i18n.ts as chaves de senha sem uso (svc.plan.password, svc.newPassword, svc.repeatPassword, svc.passwordRule, svc.passwordMismatch, svc.passwordDone, key.svcPassword) com web/src/i18n/messages.gen.json regenerado por writeMessages, e trocar a seção Senha pela seção PIN em viewspec/0005-web-settings/VIEWSPEC.md — Refs: US-002, FR-003, FR-010, FR-011, NFR-001, AC-030, AC-015, AC-016 — Depends: T039, T015, T016
  - [x] **PREP**: Ler o pedido do orquestrador de 2026-12-06 e cada arquivo logo antes de editar.
  - [x] **EXECUTE**: Implementar a menor mudança.
  - [x] **VERIFY**: Executar `bunx tsc --noEmit`, `bunx tsc --noEmit -p web` e os testes afetados.
  - [x] **VISUAL**: Conferido na barra do topo: o botão da conta mantém o ícone `UserRound`, a borda, o padding e os espaçamentos do `DropdownMenu`, sem margem nova, e mostra a palavra Conta na tipografia da barra (escondida no celular, com `aria-label` Conta); o truncamento de nome deixou de ser preciso. A viewspec 0005 descreve os campos mascarados de 6 dígitos em fonte mono.
  - [x] **EVIDENCE**: Registrar comando e resultado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar melhoria ou nenhuma.
  <!-- specsfy:evidence {"task":"T040","refs":["US-002","FR-003","FR-010","FR-011","NFR-001","AC-030","AC-015","AC-016"],"files":["web/src/lib/types.ts","web/src/app/state.tsx","web/src/components/shell/TopBar.tsx","shared/tui/i18n.ts","web/src/i18n/messages.gen.json","viewspec/0005-web-settings/VIEWSPEC.md"],"commands":[{"run":"bunx tsc --noEmit","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0},{"run":"bun test","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T028 (RED) → T030 → T031 → T032 → T033 → T034 → T035 → T036 → T037 → T038.
- Tarefas paralelas: os casos RED entre si; a tarefa de interface depois do servidor.
- Estratégia de MVP: US-001, US-002 e US-003 entregam a entrada segura; US-004 e US-005 completam a operação.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0030, 0031 e 0033 concluídas; `shared/service/installed.ts` da spec 0038; spec 0037 para as telas de setup e
  login com PIN.

#### Riscos

- Um atacante trava a entrada da dona de propósito → a trava dura 15 minutos,
  aparece em `service status` e `reset-pin` destrava na hora.
- PIN curto adivinhado → cálculo da seção 4 e regra de PIN fraco.
- Instalação atualizada sem acesso ao terminal → o código novo também aparece
  em `service status` e no journal da unit.

#### Suposições

- A pessoa tem acesso ao terminal da máquina para o código e o `reset-pin`.

### 17. Decisões

- **DEC-001**: PIN de exatamente 6 dígitos, sem usuário, por pedido do Luiz no
  brief de 2026-12-06; a 0030 continua concluída com a nota que aponta para a 0039.
- **DEC-002**: trava global em `service_settings` (`login.locked_until`) com
  as falhas em `auth_attempts`, em vez de memória, para valer entre
  reinícios e aparecer no `service status`.
- **DEC-003**: login sem conta mantém 409 `setup_required`, porque o estado
  do setup já é público em `GET /api/v1/setup`; a verificação falsa roda
  antes, para o tempo ser parecido.
- **DEC-004**: 423 `login_locked` para a trava global, separado do 429 do IP.
- **DEC-005**: a migration esvazia `login_attempts` e cria `auth_attempts`,
  em vez de apagar e recriar a tabela.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
