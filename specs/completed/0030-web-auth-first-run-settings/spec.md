# Especificação integrada: Primeira execução, conta, sessão e configurações do serviço

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0030 |
| Slug | 0030-web-auth-first-run-settings |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-06 |
| Effort rationale | Autenticação de um serviço exposto na rede que executa commands na máquina: hash de senha, sessão por cookie, chave da API, defesa contra outra origem e força bruta, permissões que desligam rotas e coletores e recuperação pelo terminal. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O modo serviço da spec 0029 escuta em `0.0.0.0:7373` e vai executar
commands na máquina pela web e pela API (specs 0031 a 0034): instalar,
atualizar, remover, mexer no Docker e no Tailscale. Sem conta, qualquer
pessoa que alcance a porta teria esse poder. O Luiz pediu, em 06/12/2026,
que a primeira abertura do SetupVibe web peça usuário e senha e duas
permissões (habilitar a API e habilitar o acesso ao socket do Docker), e que
as configurações permitam trocar a senha e mudar essas permissões depois.
Hoje o binário não tem conta, sessão, chave de API nem recuperação de
acesso.

#### Resultado desejado

Na primeira vez que o serviço sobe, ele gera um código de configuração e o
mostra no terminal. Enquanto não há conta, toda rota da web leva à criação
da conta (tela da spec 0033) e toda rota da API responde que falta a
configuração. Com o código, a pessoa cria a única conta da instalação,
escolhe se a API e o acesso ao Docker ficam ligados e já sai autenticada.
Depois, entra e sai por sessão em cookie seguro, troca a senha, liga e
desliga a API e o Docker, gera e revoga a chave da API e, se esquecer a
senha, a redefine por `setupvibe <edição> service reset-password` no
terminal da máquina. Senha, hash, chave e token nunca saem numa resposta
nem num log.

#### Métricas de sucesso

- Nenhuma rota além de `/healthz`, da leitura do estado da configuração e
  do login responde com dados sem uma sessão ou chave válida (teste que
  percorre a tabela de rotas).
- A sexta tentativa de login errada de um mesmo IP em 15 min recebe 429.
- Com a API desligada, 100% das chamadas com chave recebem 403 e a web
  continua funcionando pela sessão.
- Com o acesso ao Docker desligado, o socket recebe zero conexões (mesma
  medição da spec 0029).
- `service reset-password` devolve o acesso sem apagar estatísticas,
  configurações ou a chave da API.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: O binário já guarda segredos? → Sim, `shared/core/config/credentials.ts`
  cifra com AES-256-GCM em `credentials.json`. Para senha e chave da API
  não há por que cifrar de forma reversível: guarda-se só o hash
  (`Bun.password` com argon2id para a senha, SHA-256 para chave e tokens de
  32 bytes aleatórios).
- **R-002**: Onde as rotas e a autenticação se encaixam? → No roteador da
  spec 0029 (`registerRoute` com `auth` obrigatório e `setAuthGuard`). Esta
  spec fornece o guarda e as rotas de configuração, sessão e conta.
- **R-003**: Como o CLI pede senha escondida? → `shared/core/cli/input.ts`
  tem as entradas interativas do CLI; `service reset-password` usa a entrada
  sem eco e aceita `--password-stdin` fora de um terminal.
- **R-004**: Quem roda o serviço? → O usuário que instalou a unit (root na
  `server`), pela spec 0029. O mesmo usuário lê `service.db` no terminal, o
  que torna o terminal da máquina a prova de posse para a recuperação.
- **R-005**: O log já filtra segredos? → `maskSecrets` em
  `shared/state/log.ts` filtra variáveis conhecidas. O log do serviço da spec
  0029 usa a mesma função; esta spec acrescenta a regra de nunca passar
  senha, cookie, chave ou código ao log.

#### Fontes e contexto consultados

- Pedido original do Luiz em
  `specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md`.
- Escolhas de arquitetura do orquestrador para as specs 0029 a 0035
  (06/12/2026).
- Spec 0029 (`specs/defined/0029-service-mode-metrics-store/spec.md`):
  roteador, banco, migrations e `setDockerAccess`.
- Código: `shared/core/config/credentials.ts`, `shared/core/config/crypto.ts`,
  `shared/core/cli/input.ts`, `shared/core/cli/registry.ts`,
  `shared/core/app/exit-codes.ts`, `shared/state/log.ts`,
  `shared/startup.ts`, `V2.md`, `AGENTS.md`.

#### Documentação consultada

- Bun 1.4: `Bun.password.hash` e `Bun.password.verify` com argon2id,
  `crypto.getRandomValues`, `crypto.subtle.digest` e
  `crypto.timingSafeEqual` de `node:crypto`. Fonte: `bun-types` instalado em
  `node_modules/`.
- OWASP Cheat Sheets (Password Storage, Session Management, CSRF
  Prevention), consultadas de memória para os parâmetros: argon2id com no
  mínimo 19 MiB de memória e 2 iterações, cookie `HttpOnly`,
  `SameSite=Strict`, conferência de `Origin` e `Sec-Fetch-Site` nas
  requisições que mudam estado.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. As referências externas acima orientam
  parâmetros reversíveis e não sustentam claim `critical`.

#### Dúvidas respondidas

- **Q**: Quantas contas? → **A**: Uma por instalação.
- **Q**: Como guardar a senha? → **A**: `Bun.password` com argon2id.
- **Q**: Como manter a sessão? → **A**: cookie `HttpOnly`,
  `SameSite=Strict`, sessão guardada no SQLite.
- **Q**: O que as configurações oferecem? → **A**: trocar a senha (pede a
  atual), ligar e desligar a API, ligar e desligar o acesso ao Docker,
  gerar e revogar a chave da API. A URL do MCP é da spec 0032.
- **Q**: O que acontece com o Docker desligado? → **A**: nenhuma rota,
  coleta ou tool toca o socket, e a web mostra o módulo como desabilitado.
- **Q**: Como recuperar a senha? → **A**: `setupvibe <edição> service
  reset-password` no terminal.
- **Q**: O que a API desligada faz? → **A**: chamadas com chave recebem 403;
  a web segue funcionando pela sessão.

#### Dúvidas abertas

- Nenhuma que impeça esta spec. O código de configuração da primeira
  execução (DEC-001) não estava no pedido; é a forma de impedir que outra
  pessoa na rede crie a conta antes do dono. Fica registrado para o Luiz
  confirmar.

### 3. Escopo e atores

#### Incluído

- Estado da configuração e criação da conta: `GET /api/v1/setup` e
  `POST /api/v1/setup`, com código de configuração mostrado no terminal.
- Guarda de autenticação do roteador da spec 0029: níveis `none`,
  `first-run`, `session` e `session-or-key`; redirecionamento das rotas de
  página para `/setup` ou `/login`; 409 nas rotas da API enquanto não há
  conta.
- Login, logout e leitura da sessão: `POST /api/v1/auth/login`,
  `POST /api/v1/auth/logout`, `GET /api/v1/auth/session`.
- Configurações: `GET /api/v1/settings`, `PATCH /api/v1/settings`
  (`apiEnabled`, `dockerEnabled`), `POST /api/v1/settings/password`,
  `POST /api/v1/settings/api-key` e `DELETE /api/v1/settings/api-key`.
- Efeito das permissões: API desligada recusa a chave; Docker desligado
  passa `false` para `setDockerAccess` da spec 0029 e expõe
  `dockerAccessEnabled()` para as specs 0031 e 0032.
- Proteção contra força bruta no login, na criação da conta e na troca de
  senha; conferência de origem nas requisições que mudam estado.
- Command `setupvibe <edição> service reset-password` nas edições
  `remote`, `server`, `linux` e `omarchy`.
- Registro de eventos de autenticação e de configuração em
  `auth_events` e em `logs/service.log`, sem segredos.
- Migration `0002_auth` com as tabelas da seção 9.

#### Fora de escopo

- Telas de criação da conta, login e configurações: spec 0033, que consome
  o contrato da seção 10.
- Rotas de dados e operações da API (`/api/v1/system`, `/api/v1/docker/*`,
  `/api/v1/operations`) e o documento OpenAPI: spec 0031.
- Geração, revogação e uso da URL do MCP: spec 0032, que usa a tabela
  `credentials` desta spec com `kind = 'mcp_url'`.
- Mais de uma conta, papéis, convite, login social, 2FA e recuperação por
  e-mail.
- TLS e cookies `Secure` emitidos pelo próprio binário sem proxy (ver
  DEC-005).

#### Atores

- **Pessoa dona da máquina**: cria a conta, entra, ajusta as permissões,
  troca a senha, gera a chave e recupera o acesso pelo terminal.
- **Cliente da API**: script ou sistema (por exemplo, o Hermes) que chama
  `/api/v1` com `Authorization: Bearer <chave>`.
- **Visitante sem conta**: qualquer um que alcance a porta; só vê
  `/healthz`, o estado da configuração e o login.
- **Serviço SetupVibe**: aplica o guarda, guarda conta, sessões e
  configurações e informa as permissões ao coletor.
- **Specs 0031, 0032 e 0033**: consumidoras do guarda, das permissões e do
  contrato das rotas.

### 4. Princípios e restrições do projeto

- **PR-001**: Segredos nunca saem: senha, hash, digest, token de sessão,
  chave da API e código de configuração não aparecem em corpo de resposta,
  log, saída do CLI ou mensagem de erro. Exceções exatas: a chave da API no
  corpo da resposta que a cria, uma única vez; o token de sessão no
  cabeçalho `Set-Cookie`; o código de configuração no terminal da máquina.
- **PR-002**: Negar por padrão: rota sem regra de autenticação não sobe
  (spec 0029); permissão desligada é o estado inicial de `apiEnabled` e
  `dockerEnabled` até a conta ser criada.
- **PR-003**: Um binário: hash e aleatoriedade vêm do Bun (`Bun.password`,
  `crypto`), sem pacote novo.
- **PR-004**: Todo command novo entra pelo registro com `--help`, `--json`,
  `--opencli` e `--skill`, e o manual muda no mesmo trabalho
  (`bun run docs:coverage` em 100%).
- **PR-005**: Testes com `bun test` em `shared/tests/`, banco em
  `SETUPVIBE_HOME` temporário e parâmetros de argon2id reduzidos só no
  ambiente de teste, por injeção.

### 5. Histórias de usuário

#### US-001 — Criar a conta na primeira execução (P1)

Como pessoa dona da máquina, quero criar usuário e senha e escolher se a API
e o acesso ao Docker ficam ligados na primeira vez que abro o SetupVibe web,
para que ninguém mais use o serviço e ele só tenha o acesso que eu autorizei.

**Por que P1**: sem conta, o serviço não pode expor nada além da saúde.
**Teste independente**: com o banco vazio, `GET /api/v1/setup` informa que a
configuração falta; `POST /api/v1/setup` com o código do terminal cria a
conta e devolve o cookie de sessão.
**Requisitos**: FR-001, FR-002, FR-007

#### US-002 — Entrar e sair com sessão segura (P1)

Como pessoa dona da máquina, quero entrar com usuário e senha e sair quando
terminar, para usar a web sem repetir a senha a cada tela e sem deixar a
sessão aberta para outra origem.

**Por que P1**: toda a web e as operações dependem da sessão.
**Teste independente**: login correto devolve cookie `HttpOnly` e
`SameSite=Strict`; logout invalida a sessão; requisição de outra origem é
recusada.
**Requisitos**: FR-003, FR-004, FR-005

#### US-003 — Ligar e desligar a API e o Docker (P1)

Como pessoa dona da máquina, quero mudar nas configurações se a API aceita
chave e se o serviço pode usar o socket do Docker, para conceder e retirar
esses acessos quando eu quiser.

**Por que P1**: é pedido direto do Luiz e controla o que o serviço toca.
**Teste independente**: `PATCH /api/v1/settings` muda as permissões e o
efeito aparece na próxima chamada com chave e no próximo ciclo do coletor.
**Requisitos**: FR-006, FR-007, FR-011

#### US-004 — Trocar a senha (P1)

Como pessoa dona da máquina, quero trocar a senha informando a atual, para
proteger a conta e derrubar sessões abertas em outros lugares.

**Por que P1**: pedido direto do Luiz.
**Teste independente**: `POST /api/v1/settings/password` com a senha atual
correta troca o hash e revoga as outras sessões.
**Requisitos**: FR-008

#### US-005 — Gerar e revogar a chave da API (P1)

Como pessoa dona da máquina, quero gerar uma chave para scripts e sistemas
chamarem a API e revogá-la quando vazar, para dar acesso à API sem
entregar minha senha.

**Por que P1**: a API completa pedida pelo Luiz precisa de um meio de
autenticação sem sessão de navegador.
**Teste independente**: a chave gerada aparece uma vez, autentica com
`Bearer` numa rota `session-or-key` e deixa de funcionar ao ser revogada.
**Requisitos**: FR-009

#### US-006 — Recuperar a senha pelo terminal (P2)

Como pessoa dona da máquina, quero redefinir a senha pelo terminal da
máquina quando eu a esquecer, para recuperar o acesso sem perder
estatísticas e configurações.

**Por que P2**: é raro, mas sem ele a única saída seria apagar o banco.
**Teste independente**: `service reset-password --password-stdin` troca o
hash, revoga todas as sessões e sai com 0.
**Requisitos**: FR-010

### 6. Cenários BDD de aceite

#### AC-001 — Estado inicial exige configuração

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-001
Feature: Primeira execução

  Scenario: Banco sem conta
    Given o serviço ativo com service.db sem conta
    When um cliente pede "GET /api/v1/setup"
    Then a resposta é 200 com {"ok":true,"data":{"required":true}}
    And "GET /api/v1/settings" responde 409 com error.code "setup_required"
    And uma rota de página registrada pela spec 0033 responde 303 para "/setup"
    And "GET /healthz" continua 200
```

#### AC-002 — Criar a conta com as permissões

**Cobre**: US-001, FR-001, FR-007, NFR-001

```gherkin
@US-001 @FR-001 @FR-007 @NFR-001 @AC-002
Feature: Primeira execução

  Scenario: Criação com o código do terminal
    Given o serviço sem conta e o código de configuração "K7Q2M-9XH4P" mostrado no terminal
    When um cliente envia "POST /api/v1/setup" com setupCode, username "luiz",
      password de 16 caracteres, apiEnabled true e dockerEnabled false
    Then a resposta é 201 com data.username "luiz", data.apiEnabled true e data.dockerEnabled false
    And a resposta traz Set-Cookie de sessão
    And o corpo não traz password, hash, digest nem setupCode
    And account.password_hash começa com "$argon2id$"
    And o código de configuração deixa de existir
    And setDockerAccess passa a devolver false
```

#### AC-003 — Código de configuração errado ou ausente

**Cobre**: US-001, FR-001, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-001 @NFR-002 @AC-003
Feature: Primeira execução

  Scenario: Código inválido
    Given o serviço sem conta
    When um cliente envia "POST /api/v1/setup" sem setupCode ou com um código errado
    Then a resposta é 403 com error.code "invalid_setup_code"
    And nenhuma conta é criada

  Scenario: Tentativas demais
    Given 5 envios com código errado do mesmo IP nos últimos 15 minutos
    When o mesmo IP envia o sexto
    Then a resposta é 429 com o cabeçalho Retry-After
```

#### AC-004 — Configuração já feita e envios simultâneos

**Cobre**: US-001, FR-001, FR-002, NFR-004

```gherkin
@US-001 @FR-001 @FR-002 @NFR-004 @AC-004
Feature: Primeira execução

  Scenario: A conta já existe
    Given uma conta criada
    When um cliente envia "POST /api/v1/setup"
    Then a resposta é 409 com error.code "already_configured"
    And "GET /api/v1/setup" responde {"required":false}

  Scenario: Dois envios ao mesmo tempo
    Given o serviço sem conta
    When dois clientes enviam "POST /api/v1/setup" válidos ao mesmo tempo
    Then exatamente um recebe 201 e o outro recebe 409
    And a tabela account tem uma linha
```

#### AC-005 — Campos inválidos na criação

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-005
Feature: Primeira execução

  Scenario Outline: Usuário ou senha fora da regra
    Given o serviço sem conta e um código válido
    When um cliente envia username "<usuario>" e password "<senha>"
    Then a resposta é 400 com error.code "validation" e error.fields citando "<campo>"
    And a mensagem não repete a senha enviada
    And nenhuma conta é criada

    Examples:
      | usuario | senha               | campo    |
      | Lu      | senha-boa-e-longa-1 | username |
      | luiz@x  | senha-boa-e-longa-1 | username |
      | luiz    | curta               | password |
      | luiz    | 257 caracteres      | password |
```

#### AC-006 — Login correto

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-006
Feature: Sessão

  Scenario: Usuário e senha corretos
    Given a conta "luiz" criada
    When um cliente envia "POST /api/v1/auth/login" com o usuário e a senha corretos
    Then a resposta é 200 e traz Set-Cookie "setupvibe_session" com HttpOnly,
      SameSite=Strict, Path=/ e Max-Age=604800
    And sessions guarda só o digest SHA-256 do token, nunca o token
    And "GET /api/v1/auth/session" com o cookie responde authenticated true e username "luiz"
```

#### AC-007 — Login errado e limite de tentativas

**Cobre**: US-002, FR-003, FR-011, NFR-002

```gherkin
@US-002 @FR-003 @FR-011 @NFR-002 @AC-007
Feature: Sessão

  Scenario: Senha errada e usuário inexistente respondem igual
    Given a conta "luiz" criada
    When um cliente envia a senha errada para "luiz" e depois qualquer senha para "maria"
    Then as duas respostas são 401 com o mesmo corpo de error.code "invalid_credentials"
    And as duas passam por uma verificação de argon2id
    And auth_events e service.log registram "login_failed" com o IP, sem usuário digitado nem senha

  Scenario: Força bruta
    Given 5 falhas de login do mesmo IP nos últimos 15 minutos
    When o mesmo IP tenta de novo, mesmo com a senha certa
    Then a resposta é 429 com Retry-After e nenhuma sessão é criada
```

#### AC-008 — Sessão expirada, adulterada e logout

**Cobre**: US-002, FR-004, NFR-004

```gherkin
@US-002 @FR-004 @NFR-004 @AC-008
Feature: Sessão

  Scenario: Fim da sessão
    Given uma sessão válida
    When o cliente envia "POST /api/v1/auth/logout"
    Then a linha da sessão é apagada e a resposta limpa o cookie com Max-Age=0
    And o mesmo cookie recebe 401 com error.code "session_required"

  Scenario: Sessão parada por mais de 7 dias ou com 30 dias de vida
    Given uma sessão sem uso há 7 dias e 1 minuto e outra criada há 30 dias e 1 minuto
    When cada uma é usada
    Then as duas recebem 401 e as linhas são apagadas

  Scenario: Cookie alterado
    When o cliente envia um cookie com um caractere trocado
    Then a resposta é 401 sem dizer se o token existiu
```

#### AC-009 — Pedido de outra origem

**Cobre**: US-002, FR-005, NFR-001

```gherkin
@US-002 @FR-005 @NFR-001 @AC-009
Feature: Sessão

  Scenario: Mudança de estado vinda de outro site
    Given uma sessão válida e o serviço em http://10.0.0.5:7373
    When chega "POST /api/v1/auth/logout" com o cookie e Origin "https://evil.example"
    Then a resposta é 403 com error.code "cross_origin" e a sessão continua
    And um POST com Sec-Fetch-Site "cross-site" também recebe 403
    And um POST sem Content-Type application/json recebe 415
    And "GET /api/v1/auth/session" de qualquer origem não muda estado e responde normalmente
```

#### AC-010 — Ler as configurações sem segredos

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-010
Feature: Configurações

  Scenario: Leitura pela sessão
    Given a conta com chave da API gerada
    When o cliente pede "GET /api/v1/settings" com a sessão
    Then data traz username, apiEnabled, dockerEnabled, docker.socketAccessible
      e apiKey com exists, prefix, createdAt e lastUsedAt
    And o corpo não contém password, password_hash, digest, token nem a chave completa

  Scenario: Leitura com a chave da API
    When o cliente pede "GET /api/v1/settings" com Authorization Bearer e a chave válida
    Then a resposta é 403 com error.code "session_required"
```

#### AC-011 — Desligar e religar a API

**Cobre**: US-003, FR-007, FR-009

```gherkin
@US-003 @FR-007 @FR-009 @AC-011
Feature: Configurações

  Scenario: API desligada recusa a chave e mantém a sessão
    Given uma chave da API válida e uma rota de teste com auth "session-or-key"
    When o cliente envia "PATCH /api/v1/settings" com {"apiEnabled":false} pela sessão
    Then a rota de teste com a chave responde 403 com error.code "api_disabled"
    And a mesma rota com a sessão responde 200
    And depois de {"apiEnabled":true} a chave volta a responder 200
```

#### AC-012 — Ligar e desligar o acesso ao Docker

**Cobre**: US-003, FR-007, NFR-004

```gherkin
@US-003 @FR-007 @NFR-004 @AC-012
Feature: Configurações

  Scenario: Docker ligado e desligado
    Given dockerEnabled false e um Engine falso que conta conexões
    When o cliente envia {"dockerEnabled":true}
    Then dockerAccessEnabled() devolve true e o coletor da spec 0029 conecta no ciclo seguinte
    When o cliente envia {"dockerEnabled":false}
    Then dockerAccessEnabled() devolve false e o Engine falso não recebe mais conexões

  Scenario: Socket sem permissão para o usuário do serviço
    Given o socket existe, mas o usuário do serviço não pode lê-lo
    When o cliente envia {"dockerEnabled":true}
    Then a resposta é 200 com data.docker.socketAccessible false e uma dica sobre o grupo docker
    And a escolha fica gravada
```

#### AC-013 — Mudança de configuração auditada e validada

**Cobre**: US-003, FR-006, FR-011, FR-005

```gherkin
@US-003 @FR-006 @FR-011 @FR-005 @AC-013
Feature: Configurações

  Scenario: Registro da mudança
    When o cliente envia {"apiEnabled":false} pela sessão a partir do IP 10.0.0.9
    Then auth_events registra "settings_changed" com o campo, o valor anterior, o novo e o IP

  Scenario: Pedidos recusados
    When o cliente envia {"apiEnabled":"sim"} ou {"outra":true}
    Then a resposta é 400 com error.code "validation" e nada muda
    When o cliente envia o PATCH com a chave da API
    Then a resposta é 403 com error.code "session_required"
    When o cliente envia o PATCH com a sessão e Origin de outro site
    Then a resposta é 403 com error.code "cross_origin"
```

#### AC-014 — Trocar a senha

**Cobre**: US-004, FR-008, FR-011, NFR-001

```gherkin
@US-004 @FR-008 @FR-011 @NFR-001 @AC-014
Feature: Troca de senha

  Scenario: Senha atual correta
    Given duas sessões abertas da conta
    When uma delas envia "POST /api/v1/settings/password" com currentPassword correta e newPassword válida
    Then a resposta é 200 sem senha nem hash no corpo
    And account.password_hash muda e password_changed_at é atualizado
    And a outra sessão recebe 401 na próxima chamada e a sessão que trocou continua
    And auth_events registra "password_changed" sem as senhas
```

#### AC-015 — Senha atual errada

**Cobre**: US-004, FR-008, NFR-002

```gherkin
@US-004 @FR-008 @NFR-002 @AC-015
Feature: Troca de senha

  Scenario: Senha atual errada
    When a sessão envia currentPassword errada
    Then a resposta é 403 com error.code "invalid_current_password"
    And o hash não muda e nenhuma sessão é revogada
    And a falha conta no limite de 5 tentativas por IP em 15 minutos, como no login
```

#### AC-016 — Nova senha fora da regra

**Cobre**: US-004, FR-008, NFR-001

```gherkin
@US-004 @FR-008 @NFR-001 @AC-016
Feature: Troca de senha

  Scenario: Nova senha recusada
    When a sessão envia newPassword com 11 caracteres, com 257 caracteres ou igual à atual
    Then a resposta é 400 com error.code "validation" e error.fields citando newPassword
    And o hash não muda
```

#### AC-017 — Gerar a chave da API

**Cobre**: US-005, FR-009, FR-005, NFR-001

```gherkin
@US-005 @FR-009 @FR-005 @NFR-001 @AC-017
Feature: Chave da API

  Scenario: Geração mostrada uma vez
    Given a API ligada e nenhuma chave
    When a sessão envia "POST /api/v1/settings/api-key"
    Then a resposta é 201 com data.key no formato "svk_" seguido de 43 caracteres base64url
    And credentials guarda kind "api_key", o digest SHA-256 e o prefixo de 8 caracteres
    And "GET /api/v1/settings" mostra só o prefixo
    And a chave autentica uma rota "session-or-key" e atualiza lastUsedAt
    And gerar de novo invalida a chave anterior

  Scenario: Geração vinda de outra origem
    When o POST chega com Sec-Fetch-Site "cross-site"
    Then a resposta é 403 e nenhuma chave é criada
```

#### AC-018 — Revogar a chave da API

**Cobre**: US-005, FR-009, NFR-004

```gherkin
@US-005 @FR-009 @NFR-004 @AC-018
Feature: Chave da API

  Scenario: Revogação
    Given uma chave da API válida
    When a sessão envia "DELETE /api/v1/settings/api-key"
    Then a resposta é 204
    And a chave antiga recebe 401 com error.code "invalid_key"
    And "GET /api/v1/settings" traz apiKey.exists false
    And repetir o DELETE responde 204 sem erro
```

#### AC-019 — Chave malformada, chave em rota de sessão e log

**Cobre**: US-005, FR-009, FR-006, FR-011, NFR-001

```gherkin
@US-005 @FR-009 @FR-006 @FR-011 @NFR-001 @AC-019
Feature: Chave da API

  Scenario: Chaves recusadas sem vazar informação
    When um cliente envia Authorization "Bearer abc", "Basic xyz" ou uma chave revogada
    Then a resposta é 401 com error.code "invalid_key" e o mesmo corpo nos três casos
    When um cliente envia uma chave válida para "POST /api/v1/settings/api-key"
    Then a resposta é 403 com error.code "session_required"
    And service.log e auth_events não contêm a chave, o prefixo completo seguido do resto nem o cabeçalho Authorization
```

#### AC-020 — Recuperar a senha pelo terminal

**Cobre**: US-006, FR-010, FR-011, NFR-003

```gherkin
@US-006 @FR-010 @FR-011 @NFR-003 @AC-020
Feature: Recuperação pelo terminal

  Scenario: Redefinição interativa
    Given a conta "luiz" com duas sessões abertas
    When a pessoa roda "setupvibe server service reset-password" num terminal
      e digita a nova senha duas vezes sem eco
    Then o command sai com 0 e não imprime a senha
    And account.password_hash muda e todas as sessões são apagadas
    And auth_events registra "password_reset_cli"
    And estatísticas, configurações e a chave da API continuam

  Scenario: Redefinição por stdin
    When a pessoa roda "printf 'senha-nova-e-longa\n' | setupvibe server service reset-password --password-stdin --json"
    Then o command sai com 0 e o envelope traz data.sessionsRevoked
```

#### AC-021 — Recuperação sem conta, sem terminal ou sem acesso

**Cobre**: US-006, FR-010, NFR-003

```gherkin
@US-006 @FR-010 @NFR-003 @AC-021
Feature: Recuperação pelo terminal

  Scenario Outline: Recusas
    Given <condição>
    When a pessoa roda "setupvibe linux service reset-password"
    Then o command sai com <código>

    Examples:
      | condição                                         | código                |
      | nenhuma conta criada                             | 6 (NOT_FOUND)         |
      | stdin sem terminal e sem --password-stdin        | 2 (USAGE)             |
      | as duas senhas digitadas diferentes              | 2 (USAGE)             |
      | service.db sem permissão de escrita              | 7 (PERMISSION)        |
      | service.db com esquema mais novo que o binário   | 3 (CONFIG)            |
```

#### AC-022 — Contrato do CLI e da tabela de rotas

**Cobre**: US-006, FR-010, FR-002, NFR-003

```gherkin
@US-006 @FR-010 @FR-002 @NFR-003 @AC-022
Feature: Contrato

  Scenario: Command e rotas declarados
    When o teste lê o registro das sete edições
    Then remote, server, linux e omarchy têm "service reset-password" com --password-stdin
      e os códigos 2, 3, 6 e 7 em --help, --opencli e --skill cli
    And macos, windows e wsl não têm o command
    When o teste lê a tabela de rotas do serviço
    Then /api/v1/setup tem auth "first-run", /api/v1/auth/login tem "none",
      /api/v1/auth/session tem "none" e toda rota /api/v1/settings tem "session"
```

#### AC-023 — Persistência entre reinícios e migration

**Cobre**: US-002, FR-004, FR-007, NFR-004

```gherkin
@US-002 @FR-004 @FR-007 @NFR-004 @AC-023
Feature: Persistência

  Scenario: Reinício do serviço
    Given uma conta, uma sessão válida, apiEnabled true e dockerEnabled true
    When o serviço para e sobe de novo
    Then a sessão continua válida e as duas permissões continuam ligadas
    And schema_migrations tem as versões 1 e 2, cada uma aplicada uma vez

  Scenario: Banco novo
    When o serviço sobe pela primeira vez
    Then apiEnabled e dockerEnabled valem false até a criação da conta
```

#### AC-024 — Código de configuração no terminal

**Cobre**: US-001, FR-001, NFR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-001 @NFR-003 @AC-024
Feature: Primeira execução

  Scenario: O código aparece só na máquina
    Given o serviço sem conta
    When "setupvibe server service run" sobe
    Then a saída padrão mostra uma vez o código de configuração de 10 caracteres em dois grupos
    And "setupvibe server service status --json" traz data.setupCode
    And service.log registra "setup_pending" sem o código
    And nenhuma resposta HTTP contém o código
    When a conta é criada
    Then "service status" deixa de mostrar o código
```

#### AC-025 — Custo do login

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-025
Feature: Sessão

  Scenario: Verificação de senha sob carga
    Given os parâmetros de produção de argon2id (64 MiB, 3 iterações)
    When 10 logins chegam ao mesmo tempo
    Then cada verificação termina em menos de 1 s na máquina de CI
    And "GET /healthz" responde em menos de 200 ms durante os logins
    And senhas com mais de 256 caracteres são recusadas antes do hash
```

#### AC-026 — Chave da API pelo terminal

**Cobre**: US-005, FR-012, FR-011

```gherkin
@US-005 @FR-012 @FR-011 @AC-026
Feature: Paridade das Configurações

  Scenario: Gerar e revogar a chave
    Given a conta criada
    When "setupvibe server service api-key create --dry-run --json" roda
    Then nenhuma chave é gravada
    When "setupvibe server service api-key create --json" roda
    Then data.key começa com "svk_" e aparece só nesta saída
    And auth_events registra "api_key_created" com o prefixo, sem a chave
    When "setupvibe server service api-key revoke --json" roda duas vezes
    Then a primeira traz revoked true, a segunda revoked false
    And sem conta o command sai com 6
```

#### AC-027 — Permissões pelo terminal

**Cobre**: US-005, FR-012, FR-008

```gherkin
@US-005 @FR-012 @FR-008 @AC-027
Feature: Paridade das Configurações

  Scenario: Ler e gravar API e Docker
    Given a conta criada com as duas permissões desligadas
    When "setupvibe server service settings --api on --docker on --dry-run --json" roda
    Then data.changed lista apiEnabled e dockerEnabled e nada é gravado
    When o mesmo command roda sem --dry-run
    Then as permissões ficam ligadas e "settings_changed" é gravado duas vezes
    And data.docker.socketAccessible informa se o socket abre
    And "--api talvez" sai com 2
```

#### AC-028 — Estado no service status

**Cobre**: US-005, FR-012, NFR-001

```gherkin
@US-005 @FR-012 @NFR-001 @AC-028
Feature: Paridade das Configurações

  Scenario: Status sem segredo
    Given a conta com a chave e a URL do MCP geradas
    When "setupvibe server service status --json" roda
    Then data.api.enabled e data.docker.enabled refletem as permissões
    And data.apiKey e data.mcpUrl trazem exists ou enabled e o prefixo de 8 caracteres
    And a saída não contém a chave nem o hash da URL
```

#### AC-029 — Gerar e trocar a URL do MCP

**Cobre**: US-005, FR-013, NFR-001

```gherkin
@US-005 @FR-013 @NFR-001 @AC-029
Feature: URL do MCP nas Configurações

  Scenario: Criação e troca
    Given uma sessão válida
    When "POST /api/v1/settings/mcp-url" é chamado
    Then a resposta é 201 com url completa sobre o endereço da requisição e prefix
    And "GET /api/v1/settings/mcp-url" e "GET /api/v1/settings" trazem só enabled e prefix
    When o POST é chamado de novo
    Then a URL anterior deixa de responder no /mcp
```

#### AC-030 — Revogar a URL do MCP

**Cobre**: US-005, FR-013, FR-011

```gherkin
@US-005 @FR-013 @FR-011 @AC-030
Feature: URL do MCP nas Configurações

  Scenario: Revogação idempotente
    Given a URL do MCP gerada
    When "DELETE /api/v1/settings/mcp-url" é chamado duas vezes
    Then as duas respostas são 204
    And auth_events registra "mcp_url_created" e um único "mcp_url_revoked"
```

#### AC-031 — URL do MCP só com sessão

**Cobre**: US-004, FR-013, FR-007

```gherkin
@US-004 @FR-013 @FR-007 @AC-031
Feature: URL do MCP nas Configurações

  Scenario: Chave da API recusada
    Given a API ligada e uma chave válida
    When GET, POST ou DELETE de "/api/v1/settings/mcp-url" chegam com a chave
    Then a resposta é 403 session_required
    And sem credencial a resposta é 401
    And de outra origem a resposta é 403 cross_origin
```

#### AC-032 — Limite das chaves erradas

**Cobre**: US-005, FR-014, NFR-002

```gherkin
@US-005 @FR-014 @NFR-002 @AC-032
Feature: Limite da chave da API

  Scenario: Cinco chaves erradas
    Given a API ligada e uma chave válida
    When cinco requisições com chaves erradas chegam do mesmo IP
    Then cada uma recebe 401 invalid_key
    And a sexta, mesmo com a chave certa, recebe 429 too_many_attempts com Retry-After
    And "api_key_rate_limited" é gravado sem a chave
```

#### AC-033 — Limite próprio

**Cobre**: US-002, FR-014, FR-009

```gherkin
@US-002 @FR-014 @FR-009 @AC-033
Feature: Limite da chave da API

  Scenario: Login e sessão do mesmo IP seguem
    Given o IP bloqueado por chaves erradas
    When a sessão do mesmo IP chama a API e o login é feito
    Then as duas respostas são 200
    And login_attempts não recebe nenhuma linha
```

#### AC-034 — Janela do limite

**Cobre**: US-005, FR-014

```gherkin
@US-005 @FR-014 @AC-034
Feature: Limite da chave da API

  Scenario: Liberação
    Given o IP bloqueado por chaves erradas
    When passam 15 minutos da falha mais antiga
    Then a chave certa volta a receber 200
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Enquanto não houver conta, o serviço deve gerar e guardar um
  código de configuração de 10 caracteres (alfabeto Crockford base32, sem
  caracteres ambíguos), mostrá-lo na saída padrão ao subir e em
  `service status`, responder `GET /api/v1/setup` com `required`, e aceitar
  `POST /api/v1/setup` com `setupCode`, `username` (3 a 32 caracteres em
  `[a-z0-9._-]`), `password` (12 a 256 caracteres), `apiEnabled` e
  `dockerEnabled`, criando a única conta numa transação, apagando o código,
  gravando as permissões e abrindo a sessão; depois da conta, o mesmo POST
  responde 409.
- **FR-002**: O guarda instalado com `setAuthGuard` deve responder, enquanto
  não houver conta, 409 `setup_required` nas rotas `session` e
  `session-or-key` da API e 303 para `/setup` nas rotas de página; com conta,
  401 `session_required` sem sessão nas rotas de API, 303 para `/login` nas
  rotas de página, e liberar `none` sempre e `first-run` só sem conta.
- **FR-003**: `POST /api/v1/auth/login` deve verificar a senha com
  `Bun.password.verify` (argon2id), responder 401 `invalid_credentials` com
  o mesmo corpo para senha errada e usuário inexistente (verificando um hash
  fictício neste caso), e responder 429 com `Retry-After` depois de 5 falhas
  do mesmo IP em 15 min, contadas entre login, código de configuração e
  senha atual.
- **FR-004**: A sessão deve usar um token de 32 bytes aleatórios em base64url
  no cookie `setupvibe_session` (`HttpOnly`, `SameSite=Strict`, `Path=/`,
  `Max-Age=604800`, `Secure` quando a requisição chegou por HTTPS ou com
  `X-Forwarded-Proto: https` de um proxy em loopback), guardar só o digest
  SHA-256, expirar após 7 dias sem uso ou 30 dias de vida, renovar
  `last_seen_at` a cada uso, manter no máximo 20 sessões (a mais antiga sai)
  e apagar a linha no `POST /api/v1/auth/logout`.
- **FR-005**: Toda requisição que muda estado (`POST`, `PATCH`, `PUT`,
  `DELETE`) autenticada por sessão deve ser recusada com 403 `cross_origin`
  quando `Origin` não for a própria origem do serviço ou `Sec-Fetch-Site`
  for `cross-site`, e com 415 quando o corpo não for `application/json`.
- **FR-006**: `GET /api/v1/settings` deve devolver `username`, `apiEnabled`,
  `dockerEnabled`, `docker.socketAccessible` e `apiKey` (`exists`,
  `prefix`, `createdAt`, `lastUsedAt`), nunca senha, hash, digest, token ou
  chave completa; as rotas de configuração e de conta aceitam só sessão
  (403 `session_required` com chave) e recusam campos desconhecidos com 400.
- **FR-007**: `PATCH /api/v1/settings` deve mudar `apiEnabled` e
  `dockerEnabled`; com `apiEnabled` falso, toda chamada com chave recebe 403
  `api_disabled`; `dockerAccessEnabled()` deve refletir `dockerEnabled` e
  ser passado a `setDockerAccess` da spec 0029, valendo a partir do ciclo
  seguinte; ao ligar o Docker, o serviço confere se consegue abrir o socket
  e devolve `socketAccessible` com uma dica quando não consegue; antes da
  conta, as duas permissões valem falso.
- **FR-008**: `POST /api/v1/settings/password` deve exigir `currentPassword`
  correta (403 `invalid_current_password`), aceitar `newPassword` de 12 a
  256 caracteres diferente da atual, gravar o novo hash e
  `password_changed_at`, e revogar todas as outras sessões, mantendo a que
  fez o pedido.
- **FR-009**: `POST /api/v1/settings/api-key` deve gerar a chave `svk_` mais
  32 bytes aleatórios em base64url, devolvê-la só nessa resposta, guardar o
  digest SHA-256, o prefixo de 8 caracteres e `created_at`, invalidar a
  anterior; `DELETE` deve revogar (204, idempotente); a autenticação por
  `Authorization: Bearer` compara digests em tempo constante, atualiza
  `last_used_at` no máximo uma vez por minuto e responde 401 `invalid_key`
  com o mesmo corpo para chave ausente, malformada ou revogada.
- **FR-010**: `setupvibe <edição> service reset-password` deve pedir a nova
  senha duas vezes sem eco num terminal ou lê-la de `--password-stdin`,
  aplicar a regra de 12 a 256 caracteres, gravar o hash, apagar todas as
  sessões, registrar o evento e sair com 0; sem conta sai com 6, sem
  terminal e sem `--password-stdin` ou com senhas diferentes sai com 2, sem
  permissão no banco sai com 7 e com esquema mais novo sai com 3.
- **FR-011**: Os eventos `setup_completed`, `login_ok`, `login_failed`,
  `login_rate_limited`, `logout`, `settings_changed`, `password_changed`,
  `password_reset_cli`, `api_key_created` e `api_key_revoked` devem ir para
  `auth_events` (retenção de 30 dias) e para `logs/service.log` com horário,
  IP e o campo alterado, nunca com senha, hash, token, chave, prefixo
  completo seguido do resto, código de configuração, cookie ou cabeçalho
  `Authorization`; o usuário digitado só é registrado no login bem-sucedido.

- **FR-012**: O terminal deve ter os commands de paridade das
  Configurações nas edições com serviço: `service api-key create` gera a
  chave e a mostra uma única vez, `service api-key revoke` a revoga
  (idempotente), e `service settings` lê e grava as duas permissões com
  `--api on|off` e `--docker on|off`. Todos aceitam `--json` e, onde
  gravam, `--dry-run`; usam os exit codes 2 (valor fora de on e off), 6
  (sem conta), 7 (service.db sem escrita) e 3 (schema mais novo), e gravam os
  mesmos eventos da web. `service status --json` informa `api.enabled`,
  `docker.enabled`, `apiKey` e `mcpUrl`, a chave e a URL só pelo
  prefixo de 8 caracteres.
- **FR-013**: A web deve ver, gerar, trocar e revogar a URL do MCP por HTTP
  (spec 0032) em `GET`, `POST` e `DELETE /api/v1/settings/mcp-url`, só
  com sessão: a chave da API recebe 403 `session_required`. A URL completa
  volta só no `POST` (201), montada sobre o endereço que o navegador usou;
  o `GET` e `GET /api/v1/settings` (campo `mcpUrl`) trazem só o estado e
  o prefixo. A troca invalida a URL anterior; o `DELETE` responde 204 e é
  idempotente. Os eventos `mcp_url_created` e `mcp_url_revoked` entram em
  `auth_events` e no log, sem o hash.
- **FR-014**: O guarda deve contar as chaves da API inválidas por IP num
  limitador próprio, em memória, separado de `login_attempts` (login,
  código de configuração e senha atual) e do limitador do MCP por HTTP:
  depois de cinco chaves erradas do mesmo IP em 15 minutos, toda requisição
  com `Authorization` desse IP recebe 429 `too_many_attempts` com
  `Retry-After`, mesmo com a chave certa, até a falha mais antiga sair da
  janela. O bloqueio grava `api_key_rate_limited` sem a chave.

#### Não funcionais

- **NFR-001**: Segurança dos segredos: argon2id com 64 MiB e 3 iterações em
  produção; tokens, chaves e códigos de `crypto.getRandomValues`; só digests
  no banco; comparação em tempo constante; nenhum segredo em corpo, log,
  saída do CLI ou erro, salvo as exceções de PR-001. **Verificação**: casos de
  `shared/tests/service-setup.test.ts`, `service-auth.test.ts`,
  `service-settings.test.ts` e `service-api-key.test.ts` que varrem corpo,
  `service.log` e as tabelas procurando os valores secretos usados no caso.
- **NFR-002**: Resistência a força bruta e custo: 5 falhas por IP em 15 min
  levam a 429; senha acima de 256 caracteres é recusada antes do hash; uma
  verificação de argon2id termina em menos de 1 s e não segura
  `/healthz` por mais de 200 ms com 10 logins simultâneos.
  **Verificação**: casos de limite e de carga em
  `shared/tests/service-auth.test.ts` e `service-setup.test.ts`, com
  medição de tempo.
- **NFR-003**: Contrato do CLI e das rotas: `service reset-password` no
  registro das quatro edições com `--help`, `--json`, `--opencli` e
  `--skill`; toda rota desta spec declara `auth`; o código de configuração
  aparece só no terminal; manuais atualizados e `bun run docs:coverage` em
  100%. **Verificação**: casos de `shared/tests/service-reset-password.test.ts`
  e `service-setup.test.ts`, mais `bun run docs:coverage`.
- **NFR-004**: Robustez e persistência: conta, sessões e permissões
  sobrevivem a reinícios; a criação da conta é atômica sob concorrência; a
  migration `0002` aplica uma vez sobre a `0001`; `DELETE` da chave é
  idempotente; sessões vencidas, tentativas e eventos antigos são limpos no
  ciclo de 60 s da spec 0029. **Verificação**: casos de persistência,
  concorrência e migration em `shared/tests/service-auth.test.ts`,
  `service-setup.test.ts`, `service-settings.test.ts` e
  `service-api-key.test.ts`.

#### Erros e casos-limite

- Duas criações de conta ao mesmo tempo → uma 201 e uma 409, pela linha
  única `account(id = 1)` numa transação `BEGIN IMMEDIATE`.
- Relógio que volta no tempo → sessões usam `expires_at` e `last_seen_at`
  absolutos; uma sessão com `last_seen_at` no futuro não é renovada até o
  relógio passar dela.
- IP atrás de proxy → o IP do limite é o da conexão; `X-Forwarded-For` só é
  lido quando a conexão vem de loopback (proxy local).
- Cookie com vários tokens ou malformado → 401 `session_required`.
- Corpo JSON inválido → 400 `validation` sem eco do conteúdo.
- Banco travado por outra escrita → `busy_timeout` de 5 s; depois, 503
  `busy` sem mudança parcial.
- `dockerEnabled` ligado sem Docker instalado → grava a escolha,
  `socketAccessible` falso e a fonte `docker` da spec 0029 fica
  `unavailable`.
- `reset-password` com o serviço ativo → funciona pelo WAL; a próxima
  requisição de qualquer sessão recebe 401.
- Edição que roda como root fora da `server` → 12 (`ROOT`) pela regra de
  `shared/startup.ts`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista Specsfy se aplica: os instalados cobrem Laravel e
interfaces React; esta spec é servidor e CLI em Bun. O padrão técnico vem de
`V2.md`, `CLISPEC.md`, das skills `setupvibe-v2-dev` e `setupvibe-docs` e da
spec 0029.

#### Contexto existente

- Bun 1.4.5 ou superior, TypeScript, `bun test` em `shared/tests/` e
  `bun run validate`.
- Spec 0029: `startService`, `registerRoute` com `auth` obrigatório,
  `setAuthGuard`, `openServiceDb` com migrations em `migrations/service/`,
  `setDockerAccess`, `onCycle` e `shared/service/log.ts`.
- `shared/core/cli/input.ts` para entrada sem eco; `shared/commands/service.ts`
  da spec 0029 recebe o subcommand novo.

#### Arquitetura e módulos

- `shared/service/auth/passwords.ts`: regra de usuário e senha, hash e
  verificação com argon2id (parâmetros injetáveis para teste) e hash
  fictício para usuário inexistente.
- `shared/service/auth/tokens.ts`: geração de token de sessão, chave da API
  (`svk_`) e código de configuração; digest SHA-256 e comparação em tempo
  constante.
- `shared/service/auth/store.ts`: acesso às tabelas da `0002`: conta,
  sessões, configurações do serviço, credenciais, tentativas e eventos;
  limpeza registrada em `onCycle`.
- `shared/service/auth/rate-limit.ts`: contagem de falhas por IP em janela
  de 15 min, persistida em `login_attempts`.
- `shared/service/auth/guard.ts`: implementação do guarda (`none`,
  `first-run`, `session`, `session-or-key`), conferência de origem e de
  `Content-Type`, resolução do IP e o estado `apiEnabled`.
- `shared/service/auth/routes-setup.ts`: `GET` e `POST /api/v1/setup`.
- `shared/service/auth/routes-session.ts`: login, logout e sessão.
- `shared/service/auth/routes-settings.ts`: configurações, senha e chave.
- `shared/service/auth/index.ts`: `installAuth(service)` registra rotas,
  instala o guarda, liga `setDockerAccess(dockerAccessEnabled)`, gera o
  código de configuração quando falta conta e exporta
  `dockerAccessEnabled()` e `apiEnabled()`.
- `shared/commands/service-reset-password.ts`: subcommand, ligado em
  `shared/commands/service.ts`.

#### Migrations

- `migrations/service/0002_auth.ts` cria `account`, `sessions`,
  `service_settings`, `credentials`, `login_attempts` e `auth_events`, com
  os índices da seção 9, e grava `schema_migrations(version=2)`. Depende da
  `0001` da spec 0029 e entra em `migrations/service/index.ts`.
- Rollback: sem migration descendente; binário antigo recusa o banco com 3,
  pela regra da spec 0029.
- Compatibilidade: só cria tabelas novas; nenhuma tabela da `0001` muda.

#### Models

- Não aplicável como ORM. Tipos `Account`, `Session`, `ServiceSettings`,
  `Credential` e `AuthEvent` em `shared/service/auth/types.ts`, com as
  invariantes da seção 9. Nenhum tipo exportado para respostas contém
  `password_hash`, `token_digest` ou `digest`: as respostas usam tipos
  próprios (`SettingsView`, `SessionView`).

#### Controllers e casos de uso

- `GET /api/v1/setup` (`first-run` mais leitura sem conta): `{ required }`.
- `POST /api/v1/setup` (`first-run`): entrada `{ setupCode, username,
  password, apiEnabled, dockerEnabled }`; saída 201 `SettingsView` e cookie.
- `POST /api/v1/auth/login` (`none`): `{ username, password }`; 200
  `SessionView` e cookie.
- `POST /api/v1/auth/logout` (`session`): 204 e cookie apagado.
- `GET /api/v1/auth/session` (`none`): `{ authenticated, username?,
  setupRequired, apiEnabled, dockerEnabled }`.
- `GET /api/v1/settings`, `PATCH /api/v1/settings`,
  `POST /api/v1/settings/password`, `POST /api/v1/settings/api-key`,
  `DELETE /api/v1/settings/api-key` (`session`).
- CLI `service reset-password` com `--password-stdin` e `--json`.
- Autorização: só sessão muda configuração, conta ou chave; a chave da API
  vale só em rotas `session-or-key` das specs 0031 e 0032.

#### Views e experiência

- Não aplicável: as telas de criação da conta, login e configurações são da
  spec 0033. O contrato que elas consomem está na seção 10.

#### Queries e repositórios

- `createAccount(tx, input)`: `INSERT INTO account(id, ...) VALUES (1, ...)`
  em `BEGIN IMMEDIATE`; conflito vira 409.
- `findSessionByDigest(digest)`, `touchSession(id, now)`,
  `revokeSessions({ except? })`, `pruneSessions(now)` (índices em
  `token_digest`, `expires_at`).
- `getSetting(key)`, `setSetting(key, value)` em `service_settings`.
- `getCredential(kind)`, `replaceCredential(kind, digest, prefix)`,
  `deleteCredential(kind)`.
- `countFailures(ip, since)`, `recordFailure(ip, now)`,
  `pruneAttempts(now)` (índice `(ip, ts)`).
- `recordAuthEvent(event)`, `pruneAuthEvents(now)` (30 dias).

#### Jobs e processamento assíncrono

- Sem fila. A limpeza de sessões vencidas, tentativas com mais de 1 dia e
  eventos com mais de 30 dias roda no `onCycle` da spec 0029, a cada 60 s,
  numa transação própria; falha da limpeza vira evento `error` da fonte
  `database` e não derruba o serviço.

#### Estrutura de arquivos

```text
specs/defined/0030-web-auth-first-run-settings/
  spec.md
migrations/service/
  0002_auth.ts
shared/service/auth/
  types.ts
  passwords.ts
  tokens.ts
  store.ts
  rate-limit.ts
  guard.ts
  routes-setup.ts
  routes-session.ts
  routes-settings.ts
  index.ts
shared/commands/
  service-reset-password.ts
  service.ts
shared/tests/
  service-setup.test.ts
  service-auth.test.ts
  service-settings.test.ts
  service-api-key.test.ts
  service-reset-password.test.ts
  service-settings-parity.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| `account` | `id` INTEGER PK com `CHECK (id = 1)` | `username` TEXT 3 a 32 em `[a-z0-9._-]`, `password_hash` TEXT argon2id (nunca sai do servidor), `created_at`, `password_changed_at` TEXT ISO 8601 | 1 para N com `sessions` |
| `sessions` | `id` INTEGER PK | `token_digest` BLOB UNIQUE (SHA-256 do token), `created_at`, `last_seen_at`, `expires_at` INTEGER, `ip` TEXT, `user_agent` TEXT até 200 caracteres; no máximo 20 linhas | N para 1 com `account` |
| `service_settings` | `key` TEXT PK | `value` TEXT, `updated_at` TEXT; chaves `api.enabled`, `docker.enabled` (`"true"` ou `"false"`, padrão `"false"`) e `setup.code` (só enquanto não há conta) | nenhuma |
| `credentials` | `kind` TEXT PK em `api_key`, `mcp_url` | `digest` BLOB (SHA-256), `prefix` TEXT de 8 caracteres, `created_at` TEXT, `last_used_at` TEXT nulo; `mcp_url` é usado pela spec 0032 | nenhuma |
| `login_attempts` | `id` INTEGER PK | `ip` TEXT, `ts` INTEGER, `kind` TEXT em `login`, `setup_code`, `current_password`; índice `(ip, ts)`; retenção de 1 dia | nenhuma |
| `auth_events` | `id` INTEGER PK | `ts` INTEGER, `event` TEXT (lista de FR-011), `ip` TEXT, `detail` TEXT JSON sem segredos; índice `ts`; retenção de 30 dias | nenhuma |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Instalação | sem conta | `POST /api/v1/setup` válido | configurada | uma linha em `account`; `setup.code` apagado |
| Instalação | configurada | `POST /api/v1/setup` | configurada | 409, nada muda |
| Sessão | ativa | uso dentro dos prazos | ativa | `last_seen_at` renovado |
| Sessão | ativa | 7 dias sem uso, 30 dias de vida, logout, troca de senha por outra sessão ou `reset-password` | apagada | 401 no próximo uso |
| Chave da API | ausente | `POST /api/v1/settings/api-key` | ativa | chave aparece uma vez |
| Chave da API | ativa | novo `POST` | ativa com digest novo | a anterior deixa de valer |
| Chave da API | ativa | `DELETE` | ausente | 401 `invalid_key` |
| `api.enabled` | `true` | `PATCH` falso | `false` | chave recebe 403 `api_disabled` |
| `docker.enabled` | `false` | `PATCH` verdadeiro | `true` | coletor conecta no ciclo seguinte |
| `docker.enabled` | `true` | `PATCH` falso | `false` | zero conexões ao socket a partir do ciclo seguinte |
| IP | livre | 5 falhas em 15 min | limitado | 429 com `Retry-After` até a falha mais antiga sair da janela |

#### Migração e retenção

- `0002_auth` cria as tabelas; `service_settings` nasce com `api.enabled` e
  `docker.enabled` em `"false"`.
- Retenção: sessões até vencer; `login_attempts` 1 dia; `auth_events` 30
  dias; limpeza no `onCycle`.
- `service uninstall` (spec 0029) preserva estas tabelas.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. Esta spec entrega o servidor e o
  contrato. As telas de criação da conta, login e configurações são da spec
  0033, que consome as rotas desta seção; o command
  `service reset-password` é do CLI.

#### Stack e convenções de interface

- Não aplicável: sem tela nesta spec. A saída do CLI segue
  `shared/core/cli/format.ts` e o envelope `{ ok, command, data }`.

#### Telas e responsabilidades

- Não aplicável: nenhuma tela criada ou alterada. A spec 0033 cria `/setup`,
  `/login` e `/settings` sobre este contrato.

#### Fluxo de informação e navegação

- Não aplicável a telas. O fluxo de servidor é: sem conta, rotas de página
  respondem 303 para `/setup`; com conta e sem sessão, 303 para `/login`;
  depois do login ou da criação da conta, a sessão vale para todas as rotas
  `session`.

#### Menus e navegação principal

- Não aplicável: sem menu nesta spec.

#### Formulários e ações

- Não aplicável a telas. Campos e validações que a spec 0033 usa nos
  formulários: `setupCode` (10 caracteres, aceita hífen e minúsculas),
  `username` (3 a 32 em `[a-z0-9._-]`), `password` e `newPassword` (12 a
  256), `currentPassword`, `apiEnabled` e `dockerEnabled` (booleanos). Erros
  de campo saem em `error.fields: { <campo>: <código> }` com os códigos
  `required`, `too_short`, `too_long`, `invalid_format`, `same_as_current`.

#### Composição e disposição

- Não aplicável a telas. Runtime: o binário `setupvibe` em `service run`;
  verificação de saúde em `GET /healthz`. Octane e processos Laravel não se
  aplicam.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Não aplicável | Não aplicável | Sem tela nesta spec | Não aplicável | Não aplicável | Não aplicável | As telas são da spec 0033 |

#### Estados e acessibilidade

- Não aplicável a telas. Estados que o servidor informa à spec 0033:
  `setupRequired`, `authenticated`, `apiEnabled`, `dockerEnabled`,
  `docker.socketAccessible`, `apiKey.exists`, e os erros 401, 403, 409, 415,
  429 e 503 com `error.code`.

#### Contrato CRUD

- Não aplicável: a conta é única e não há listagem; a chave da API tem só
  gerar e revogar.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera uma tela; cada tarefa
  registra `Não aplicável` no item `VISUAL` com esse motivo.

#### APIs expostas

Todas as respostas usam o envelope `{ "ok": true, "data": ... }` ou
`{ "ok": false, "error": { "code", "message", "fields"? } }` e os cabeçalhos
de segurança da spec 0029.

| Método e rota | Auth | Request | Response | Erros |
| --- | --- | --- | --- | --- |
| `GET /api/v1/setup` | `none` | nenhum | `{ required: boolean }` | nenhum |
| `POST /api/v1/setup` | `first-run` | `{ setupCode, username, password, apiEnabled, dockerEnabled }` | 201 `SettingsView` e `Set-Cookie` | 400 `validation`, 403 `invalid_setup_code`, 409 `already_configured`, 415, 429 |
| `POST /api/v1/auth/login` | `none` | `{ username, password }` | 200 `SessionView` e `Set-Cookie` | 400, 401 `invalid_credentials`, 409 `setup_required`, 415, 429 |
| `POST /api/v1/auth/logout` | `session` | nenhum | 204 e cookie com `Max-Age=0` | 401, 403 `cross_origin` |
| `GET /api/v1/auth/session` | `none` | nenhum | `{ authenticated, username?, setupRequired, apiEnabled, dockerEnabled }` | nenhum |
| `GET /api/v1/settings` | `session` | nenhum | `SettingsView` | 401, 403 `session_required`, 409 |
| `PATCH /api/v1/settings` | `session` | `{ apiEnabled?, dockerEnabled? }` | `SettingsView` | 400, 401, 403, 409, 415 |
| `POST /api/v1/settings/password` | `session` | `{ currentPassword, newPassword }` | 200 `{ sessionsRevoked }` | 400, 401, 403 `invalid_current_password`, 415, 429 |
| `POST /api/v1/settings/api-key` | `session` | nenhum | 201 `{ key, prefix, createdAt }` | 401, 403 |
| `DELETE /api/v1/settings/api-key` | `session` | nenhum | 204 | 401, 403 |

- `SettingsView`: `{ username, apiEnabled, dockerEnabled, docker: {
  socketAccessible, hint? }, apiKey: { exists, prefix?, createdAt?,
  lastUsedAt? } }`.
- `SessionView`: `{ username, expiresAt }`.
- Contrato interno para as specs 0031, 0032 e 0033 (`shared/service/auth/index.ts`):
  `apiEnabled()`, `dockerAccessEnabled()`, `currentPrincipal(request)`
  (`{ kind: "session" | "key", username? }`), o nível `session-or-key` do
  guarda (403 `api_disabled` com a API desligada) e a tabela `credentials`
  com `kind = 'mcp_url'` reservada para a spec 0032.
- Versionamento: prefixo `/api/v1`; campos só são acrescentados.

#### APIs externas utilizadas

- Nenhuma. Ao ligar o Docker, a conferência do socket usa o cliente da spec
  0029 (`GET /_ping`, timeout de 2 s), só depois da escolha da pessoa.

#### Documentação das APIs consultadas

- Bun: `Bun.password` (argon2id, `memoryCost`, `timeCost`), `crypto`.
- OWASP Password Storage, Session Management e CSRF Prevention Cheat
  Sheets, de memória, para parâmetros e cabeçalhos.

#### Eventos e outros contratos

- Linhas de `logs/service.log` com `event` em `auth`, `source: "auth"`, o
  nome do evento de FR-011, `ip` e `detail` sem segredos.
- CLI `setupvibe <edição> service reset-password [--password-stdin]
  [--json]`: envelope `{ ok, command, data: { sessionsRevoked } }`; códigos
  0, 2, 3, 6 e 7 (e 11 ou 12 pela regra de `shared/startup.ts`).
- Saída de `service status` (spec 0029) ganha `setupCode` e
  `setupRequired` enquanto não há conta.

### 11. Estratégia TDD

- **Unidade**: regras de usuário e senha, geração e digest de tokens,
  comparação em tempo constante, janela do limite, conferência de origem.
- **Integração/contrato**: servidor real da spec 0029 em porta efêmera com
  `fetch` e cookies, banco em `SETUPVIBE_HOME` temporário, coletor com
  Engine falso, command `reset-password` com stdin simulado.
- **BDD/aceite**: o Gherkin AC-001 a AC-025 da seção 6 orienta os casos; não
  há arquivo `.feature`.
- **Runner TDD**: `bun test`, como na spec 0029 (DEC-006); o comando focal é
  `bun test shared/tests/<arquivo>.test.ts`.
- **E2E**: as jornadas pelo navegador são da spec 0033 (Playwright).
- **Verificação manual**: nenhuma além de abrir o serviço numa VM antes do
  release.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, AC-001 | AC-001 na seção 6 | caso `sem conta exige configuração e protege as rotas` em shared/tests/service-setup.test.ts com `SPECSFY: AC-001` próprio | 2026-12-06: `bun test shared/tests/service-setup.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-setup.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-001, FR-001, FR-007, NFR-001, AC-002 | AC-002 na seção 6 | caso `criação com código abre sessão e grava permissões` em shared/tests/service-setup.test.ts com `SPECSFY: AC-002` próprio | 2026-12-06: `bun test shared/tests/service-setup.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-setup.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-001, FR-001, NFR-001, NFR-002, AC-003 | AC-003 na seção 6 | caso `código errado dá 403 e o sexto dá 429` em shared/tests/service-setup.test.ts com `SPECSFY: AC-003` próprio | 2026-12-06: `bun test shared/tests/service-setup.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-setup.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-001, FR-001, FR-002, NFR-004, AC-004 | AC-004 na seção 6 | caso `segunda criação dá 409 e envios simultâneos criam uma conta` em shared/tests/service-setup.test.ts com `SPECSFY: AC-004` próprio | 2026-12-06: `bun test shared/tests/service-setup.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-setup.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-001, FR-001, NFR-001, AC-005 | AC-005 na seção 6 | caso `campos fora da regra dão 400 com error.fields` em shared/tests/service-setup.test.ts com `SPECSFY: AC-005` próprio | 2026-12-06: `bun test shared/tests/service-setup.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-setup.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-002, FR-003, FR-004, NFR-001, AC-006 | AC-006 na seção 6 | caso `login correto devolve cookie seguro e guarda só o digest` em shared/tests/service-auth.test.ts com `SPECSFY: AC-006` próprio | 2026-12-06: `bun test shared/tests/service-auth.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-auth.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-002, FR-003, FR-011, NFR-002, AC-007 | AC-007 na seção 6 | caso `falha igual para senha errada e usuário inexistente e 429 na sexta` em shared/tests/service-auth.test.ts com `SPECSFY: AC-007` próprio | 2026-12-06: `bun test shared/tests/service-auth.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-auth.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-002, FR-004, NFR-004, AC-008 | AC-008 na seção 6 | caso `logout, sessão vencida e cookie alterado dão 401` em shared/tests/service-auth.test.ts com `SPECSFY: AC-008` próprio | 2026-12-06: `bun test shared/tests/service-auth.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-auth.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-002, FR-005, NFR-001, AC-009 | AC-009 na seção 6 | caso `POST de outra origem dá 403 e sem JSON dá 415` em shared/tests/service-auth.test.ts com `SPECSFY: AC-009` próprio | 2026-12-06: `bun test shared/tests/service-auth.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-auth.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-003, FR-006, NFR-001, AC-010 | AC-010 na seção 6 | caso `settings lista permissões e prefixo sem segredos` em shared/tests/service-settings.test.ts com `SPECSFY: AC-010` próprio | 2026-12-06: `bun test shared/tests/service-settings.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-settings.test.ts` passou (7 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-003, FR-007, FR-009, AC-011 | AC-011 na seção 6 | caso `API desligada recusa a chave e mantém a sessão` em shared/tests/service-settings.test.ts com `SPECSFY: AC-011` próprio | 2026-12-06: `bun test shared/tests/service-settings.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-settings.test.ts` passou (7 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-003, FR-007, NFR-004, AC-012 | AC-012 na seção 6 | caso `Docker ligado e desligado muda as conexões do coletor` em shared/tests/service-settings.test.ts com `SPECSFY: AC-012` próprio | 2026-12-06: `bun test shared/tests/service-settings.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-settings.test.ts` passou (7 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-003, FR-006, FR-011, FR-005, AC-013 | AC-013 na seção 6 | caso `PATCH registra o evento e recusa campo, chave e outra origem` em shared/tests/service-settings.test.ts com `SPECSFY: AC-013` próprio | 2026-12-06: `bun test shared/tests/service-settings.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-settings.test.ts` passou (7 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-004, FR-008, FR-011, NFR-001, AC-014 | AC-014 na seção 6 | caso `troca de senha revoga as outras sessões` em shared/tests/service-settings.test.ts com `SPECSFY: AC-014` próprio | 2026-12-06: `bun test shared/tests/service-settings.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-settings.test.ts` passou (7 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-004, FR-008, NFR-002, AC-015 | AC-015 na seção 6 | caso `senha atual errada dá 403 e conta no limite` em shared/tests/service-settings.test.ts com `SPECSFY: AC-015` próprio | 2026-12-06: `bun test shared/tests/service-settings.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-settings.test.ts` passou (7 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-004, FR-008, NFR-001, AC-016 | AC-016 na seção 6 | caso `nova senha curta, longa ou igual dá 400` em shared/tests/service-settings.test.ts com `SPECSFY: AC-016` próprio | 2026-12-06: `bun test shared/tests/service-settings.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-settings.test.ts` passou (7 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-005, FR-009, FR-005, NFR-001, AC-017 | AC-017 na seção 6 | caso `chave gerada aparece uma vez e autentica com Bearer` em shared/tests/service-api-key.test.ts com `SPECSFY: AC-017` próprio | 2026-12-06: `bun test shared/tests/service-api-key.test.ts` falhou com `Cannot find module '../service/auth/tokens'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-api-key.test.ts` passou (3 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-005, FR-009, NFR-004, AC-018 | AC-018 na seção 6 | caso `revogação invalida a chave e repete com 204` em shared/tests/service-api-key.test.ts com `SPECSFY: AC-018` próprio | 2026-12-06: `bun test shared/tests/service-api-key.test.ts` falhou com `Cannot find module '../service/auth/tokens'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-api-key.test.ts` passou (3 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-005, FR-009, FR-006, FR-011, NFR-001, AC-019 | AC-019 na seção 6 | caso `chave malformada dá 401 igual e chave não entra no log` em shared/tests/service-api-key.test.ts com `SPECSFY: AC-019` próprio | 2026-12-06: `bun test shared/tests/service-api-key.test.ts` falhou com `Cannot find module '../service/auth/tokens'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-api-key.test.ts` passou (3 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-006, FR-010, FR-011, NFR-003, AC-020 | AC-020 na seção 6 | caso `reset-password troca o hash e apaga as sessões` em shared/tests/service-reset-pin.test.ts com `SPECSFY: AC-020` próprio | 2026-12-06: `bun test shared/tests/service-reset-pin.test.ts` falhou com `Cannot find module '../commands/service-reset-password'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-reset-pin.test.ts` passou (3 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-006, FR-010, NFR-003, AC-021 | AC-021 na seção 6 | caso `reset-password recusa com 6, 2, 7 e 3` em shared/tests/service-reset-pin.test.ts com `SPECSFY: AC-021` próprio | 2026-12-06: `bun test shared/tests/service-reset-pin.test.ts` falhou com `Cannot find module '../commands/service-reset-password'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-reset-pin.test.ts` passou (3 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-006, FR-010, FR-002, NFR-003, AC-022 | AC-022 na seção 6 | caso `reset-password só nas quatro edições e rotas com auth declarado` em shared/tests/service-reset-pin.test.ts com `SPECSFY: AC-022` próprio | 2026-12-06: `bun test shared/tests/service-reset-pin.test.ts` falhou com `Cannot find module '../commands/service-reset-password'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-reset-pin.test.ts` passou (3 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-002, FR-004, FR-007, NFR-004, AC-023 | AC-023 na seção 6 | caso `reinício mantém sessão e permissões e aplica a 0002 uma vez` em shared/tests/service-auth.test.ts com `SPECSFY: AC-023` próprio | 2026-12-06: `bun test shared/tests/service-auth.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-auth.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-001, FR-001, NFR-001, NFR-003, AC-024 | AC-024 na seção 6 | caso `código aparece no terminal e nunca no HTTP` em shared/tests/service-setup.test.ts com `SPECSFY: AC-024` próprio | 2026-12-06: `bun test shared/tests/service-setup.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-setup.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-002, FR-003, NFR-002, AC-025 | AC-025 na seção 6 | caso `dez logins simultâneos ficam abaixo de 1 s e não seguram /healthz` em shared/tests/service-auth.test.ts com `SPECSFY: AC-025` próprio | 2026-12-06: `bun test shared/tests/service-auth.test.ts` falhou com `Cannot find module '../service/auth/passwords'` (0 pass, 1 fail): comportamento ausente | 2026-12-06: `bun test shared/tests/service-auth.test.ts` passou (6 pass, 0 fail) | 2026-12-06: regressão `bun test` com 978 pass, 9 skip e 3 fail fora da 0030 (T040); `bunx tsc --noEmit` sem erro nos arquivos da 0030 |
| US-005, FR-012, FR-011, AC-026 | AC-026 na seção 6 | caso em shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: AC-026` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail | Regressão no relatório do lote de integração |
| US-005, FR-012, FR-008, AC-027 | AC-027 na seção 6 | caso em shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: AC-027` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail | Regressão no relatório do lote de integração |
| US-005, FR-012, NFR-001, AC-028 | AC-028 na seção 6 | caso em shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: AC-028` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail | Regressão no relatório do lote de integração |
| US-005, FR-013, NFR-001, AC-029 | AC-029 na seção 6 | caso em shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: AC-029` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail | Regressão no relatório do lote de integração |
| US-005, FR-013, FR-011, AC-030 | AC-030 na seção 6 | caso em shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: AC-030` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail | Regressão no relatório do lote de integração |
| US-004, FR-013, FR-007, AC-031 | AC-031 na seção 6 | caso em shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: AC-031` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail | Regressão no relatório do lote de integração |
| US-005, FR-014, NFR-002, AC-032 | AC-032 na seção 6 | caso em shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: AC-032` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail | Regressão no relatório do lote de integração |
| US-002, FR-014, FR-009, AC-033 | AC-033 na seção 6 | caso em shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: AC-033` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail | Regressão no relatório do lote de integração |
| US-005, FR-014, AC-034 | AC-034 na seção 6 | caso em shared/tests/service-settings-parity.test.ts com marcador `SPECSFY: AC-034` próprio | Lote de integração 2026-12-06: RED não isolado; o código e os casos foram escritos na mesma rodada, sem execução dos casos antes do código (registrado no relatório) | 2026-12-06: `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail | Regressão no relatório do lote de integração |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-002 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-003 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-004 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-005 | Unidade | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-024 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-001 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-004 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-022 | Contrato | `bun test shared/tests/service-reset-pin.test.ts` | Passed — `bun test shared/tests/service-reset-pin.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-006 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-007 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-025 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-006 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-008 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-023 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-009 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-013 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-017 | Integração | `bun test shared/tests/service-api-key.test.ts` | Passed — `bun test shared/tests/service-api-key.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-010 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-013 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-019 | Integração | `bun test shared/tests/service-api-key.test.ts` | Passed — `bun test shared/tests/service-api-key.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-002 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-011 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-012 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-023 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-014 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-015 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-016 | Unidade | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-011 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-017 | Integração | `bun test shared/tests/service-api-key.test.ts` | Passed — `bun test shared/tests/service-api-key.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-018 | Integração | `bun test shared/tests/service-api-key.test.ts` | Passed — `bun test shared/tests/service-api-key.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-019 | Integração | `bun test shared/tests/service-api-key.test.ts` | Passed — `bun test shared/tests/service-api-key.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-020 | Integração | `bun test shared/tests/service-reset-pin.test.ts` | Passed — `bun test shared/tests/service-reset-pin.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-021 | Integração | `bun test shared/tests/service-reset-pin.test.ts` | Passed — `bun test shared/tests/service-reset-pin.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-022 | Contrato | `bun test shared/tests/service-reset-pin.test.ts` | Passed — `bun test shared/tests/service-reset-pin.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-007 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-013 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-014 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-019 | Integração | `bun test shared/tests/service-api-key.test.ts` | Passed — `bun test shared/tests/service-api-key.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-020 | Integração | `bun test shared/tests/service-reset-pin.test.ts` | Passed — `bun test shared/tests/service-reset-pin.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-002 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-003 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-005 | Unidade | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-006 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-009 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-010 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-014 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-016 | Unidade | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-017 | Integração | `bun test shared/tests/service-api-key.test.ts` | Passed — `bun test shared/tests/service-api-key.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-019 | Integração | `bun test shared/tests/service-api-key.test.ts` | Passed — `bun test shared/tests/service-api-key.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-024 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-003 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-007 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-015 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-025 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-020 | Integração | `bun test shared/tests/service-reset-pin.test.ts` | Passed — `bun test shared/tests/service-reset-pin.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-021 | Integração | `bun test shared/tests/service-reset-pin.test.ts` | Passed — `bun test shared/tests/service-reset-pin.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-022 | Contrato | `bun test shared/tests/service-reset-pin.test.ts` | Passed — `bun test shared/tests/service-reset-pin.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-024 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-004 | Integração | `bun test shared/tests/service-setup.test.ts` | Passed — `bun test shared/tests/service-setup.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-008 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-012 | Integração | `bun test shared/tests/service-settings.test.ts` | Passed — `bun test shared/tests/service-settings.test.ts` → 7 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-018 | Integração | `bun test shared/tests/service-api-key.test.ts` | Passed — `bun test shared/tests/service-api-key.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-023 | Integração | `bun test shared/tests/service-auth.test.ts` | Passed — `bun test shared/tests/service-auth.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-012 | AC-026 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-026 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-012 | AC-027 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-027 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-012 | AC-028 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-028 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-013 | AC-029 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-029 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-013 | AC-030 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-030 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-013 | AC-031 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-031 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-014 | AC-032 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-032 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-014 | AC-033 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-033 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |
| FR-014 | AC-034 | Integração | `bun test shared/tests/service-settings-parity.test.ts` | Passed — `bun test shared/tests/service-settings-parity.test.ts` → 9 pass, 0 fail — 2026-12-06 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: READY em 2026-12-06. Passed.
- **Comando**: `$SPECSFY gate spec 0030 --project .`
- **Achados**: 6 US, 11 FR, 4 NFR e 25 AC; cada US, FR e NFR tem ao menos
  três AC em `**Cobre**`. Nenhum BLOCKER. WARNING: o código de configuração
  (DEC-001) muda a tela da spec 0033 e espera confirmação do Luiz. NOTE: a
  URL do MCP ficou na spec 0032 por DEC-007.
- **FIND-SEC-001** [P2] [Accepted] Na primeira subida em 0.0.0.0, qualquer pessoa na rede poderia criar a conta antes do dono — Refs: FR-001, AC-003, AC-024 — Evidence: specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md:1 — Effect: tomada do serviço e execução de commands na máquina — Suggestion: código de configuração de uso único mostrado só no terminal, com limite de tentativas (DEC-001).
- **FIND-SEC-002** [P2] [Accepted] O cookie de sessão trafega sem TLS quando o acesso é por HTTP fora do Tailscale — Refs: FR-004, NFR-001 — Evidence: shared/core/config/settings.ts:52 — Effect: sessão capturável numa rede não confiável — Suggestion: Secure quando houver HTTPS ou proxy local, prazos curtos, revogação na troca de senha e recomendação de Tailscale ou proxy (DEC-005).
- **FIND-SEC-003** [P2] [Resolved] Uma chave da API vazada poderia trocar a senha, gerar outra chave ou religar o Docker — Refs: FR-006, AC-010, AC-013, AC-019 — Evidence: shared/core/config/credentials.ts:9 — Effect: perda do controle da conta — Suggestion: resolvido por DEC-004 e FR-006, que aceitam só sessão nas rotas de conta e configuração.
- **FIND-PROD-001** [P3] [Resolved] O código de configuração não estava no pedido do Luiz — Refs: FR-001, AC-024 — Evidence: specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md:1 — Effect: um campo a mais na primeira tela — Suggestion: confirmar com o Luiz; se ele recusar, trocar por criação aceita só de loopback ou do Tailscale. Resolvido em 2026-12-06: o Luiz confirmou o código de configuração do terminal (specs/inbox/processed/2026-12-06-165702-decisoes-web-senha-sudo.md, item 1, e spec 0036, DEC-002).
- **Nota de 2026-12-06 (spec 0039)**: a entrada por PIN substituiu usuário e senha. `service reset-password` virou `service reset-pin`, e a evidência material de T036 e T051 aponta para `shared/commands/service-reset-pin.ts` e `shared/tests/service-reset-pin.test.ts`, cujos casos levam também os marcadores `SPEC-0030 AC-020`, `AC-021` e `AC-022`. Os arquivos originais ficam no commit `1c3f987`.

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-06.
- **Comando**: `$SPECSFY gate tasks 0030 --project .`
- **Achados**: 40 tarefas (25 `[TEST] [TDD]`, 11 `[CODE]` com uma
  `[MIGRATION]`, 3 `[DOC]`, 1 `[TEST]` de regressão); 46 IDs da spec
  cobertos. T001 a T025 concluídas com RED observado em 2026-12-06: os cinco
  arquivos `shared/tests/service-setup`, `service-auth`,
  `service-settings`, `service-api-key` e `service-reset-password`
  falharam por módulo ausente (`../service/auth/passwords`,
  `../service/auth/tokens` e `../commands/service-reset-password`), como
  registrado na coluna RED da seção 11. `gate database` devolveu `safe`
  para `bun test` antes de cada execução.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06.
- **Comandos**: `$SPECSFY gate spec 0030`, `gate tasks 0030`,
  `gate trace 0030`, `gate acceptance 0030`, `gate findings 0030`,
  `gate evidence 0030 --delivery` e `verify --spec 0030`, todos com
  `--project .`: todos saíram com 0.
- **Achados**:
  - `gate spec`: Passed, 6 US, 14 FR, 4 NFR, 34 AC e 8 DEC, sem erros nem avisos.
  - `gate tasks`: Passed, 52 de 52 tarefas e 312 de 312 itens concluídos, 58 de 58 IDs cobertos.
  - `gate trace`: Passed, 58 de 58 IDs cobertos, seis arquivos de teste lidos.
  - `gate acceptance`: Passed, os 34 AC com `Passed`, comando e
    resultado na seção 12.
  - `gate evidence --delivery`: Passed em modo estrito, sem erros nem avisos.
  - `gate findings`: Passed.
  - `verify --spec 0030`: `ok: true` (checks `spec` e `tasks` passed).
  - Testes da spec: seis arquivos com marcador `SPECSFY: SPEC-0030`, cada um rodado com `bun test <arquivo>` em 2026-12-06: 34 pass, 0 fail (`service-setup` 6, `service-auth` 6, `service-settings` 7, `service-api-key` 3, `service-reset-password` 3, `service-settings-parity` 9).
  - Regressão (`bun run validate` do orquestrador, log de 2026-12-06):
    `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro; `bun test`
    com 1111 pass, 9 skip e 0 fail (1120 testes em 120 arquivos); build de
    `dist/setupvibe` com a web embutida (5 arquivos, 179,3 KB com gzip),
    saída 0.
  - `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.
  - Seção 12: a tabela ganhou as linhas de AC-026 a AC-034 (lote de integração), por requisito do `@` de cada cenário, com o resultado real de `service-settings-parity.test.ts`.
  - Achado FIND-PROD-001 reescrito no formato do gate (`[Resolved]`), com a confirmação do Luiz movida para a sugestão.
- **Exceções registradas nesta execução**:
  - Não rodados por ordem do brief: `$SPECSFY install`, `update`,
    `migrate`, `changelog`, `release` e `docs build`. O `docs build`
    não roda neste repositório: `docs/` é o manual oficial das edições,
    mantido pela skill `setupvibe-docs`.
  - `.specsfy/PACKAGES.md`: o projeto não usa o documentator: `docs/` é o
    manual das edições; dependências registradas em `.specsfy/STACK.md`.
  - Desvio de processo registrado na seção 11 e mantido aqui: no lote de integração (AC-026 a AC-034) o RED não foi isolado, porque código e casos foram escritos na mesma rodada. O Plan Gate já estava Passed com esse registro; os casos passam hoje e cobrem os AC.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 o caso `sem conta exige configuração e protege as rotas` falhando em shared/tests/service-setup.test.ts — Refs: AC-001, US-001, FR-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-001 e confirmar IDs, fixtures (serviço da spec 0029 em porta efêmera e banco vazio) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-setup.test.ts com o marcador próprio `SPECSFY: AC-001`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-setup.test.ts` e observar RED pela ausência de o guarda e GET /api/v1/setup.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-001 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 o caso `criação com código abre sessão e grava permissões` falhando em shared/tests/service-setup.test.ts — Refs: AC-002, US-001, FR-001, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-002 e confirmar IDs, fixtures (código de configuração conhecido e Engine falso) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-setup.test.ts com o marcador próprio `SPECSFY: AC-002`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-setup.test.ts` e observar RED pela ausência de POST /api/v1/setup e a migration 0002.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-002 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 o caso `código errado dá 403 e o sexto dá 429` falhando em shared/tests/service-setup.test.ts — Refs: AC-003, US-001, FR-001, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-003 e confirmar IDs, fixtures (seis envios do mesmo IP) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-setup.test.ts com o marcador próprio `SPECSFY: AC-003`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-setup.test.ts` e observar RED pela ausência de a verificação do código e o limite.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-003 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 o caso `segunda criação dá 409 e envios simultâneos criam uma conta` falhando em shared/tests/service-setup.test.ts — Refs: AC-004, US-001, FR-001, FR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-004 e confirmar IDs, fixtures (dois fetch simultâneos) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-setup.test.ts com o marcador próprio `SPECSFY: AC-004`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-setup.test.ts` e observar RED pela ausência de a transação única de createAccount.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-004 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T005 [TEST] [TDD] [US-001] Derivar do AC-005 o caso `campos fora da regra dão 400 com error.fields` falhando em shared/tests/service-setup.test.ts — Refs: AC-005, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-005 e confirmar IDs, fixtures (tabela de exemplos de usuário e senha) e o nível unidade.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-setup.test.ts com o marcador próprio `SPECSFY: AC-005`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-setup.test.ts` e observar RED pela ausência de as regras de shared/service/auth/passwords.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-005 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 o caso `login correto devolve cookie seguro e guarda só o digest` falhando em shared/tests/service-auth.test.ts — Refs: AC-006, US-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-006 e confirmar IDs, fixtures (conta criada com argon2id de teste) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-auth.test.ts com o marcador próprio `SPECSFY: AC-006`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-auth.test.ts` e observar RED pela ausência de POST /api/v1/auth/login.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-006 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T007 [TEST] [TDD] [US-002] Derivar do AC-007 o caso `falha igual para senha errada e usuário inexistente e 429 na sexta` falhando em shared/tests/service-auth.test.ts — Refs: AC-007, US-002, FR-003, FR-011, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-007 e confirmar IDs, fixtures (conta criada e seis tentativas do mesmo IP) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-auth.test.ts com o marcador próprio `SPECSFY: AC-007`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-auth.test.ts` e observar RED pela ausência de o hash fictício e o limite de login.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-007 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T008 [TEST] [TDD] [US-002] Derivar do AC-008 o caso `logout, sessão vencida e cookie alterado dão 401` falhando em shared/tests/service-auth.test.ts — Refs: AC-008, US-002, FR-004, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-008 e confirmar IDs, fixtures (relógio injetado e sessões com 7 e 30 dias) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-auth.test.ts com o marcador próprio `SPECSFY: AC-008`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-auth.test.ts` e observar RED pela ausência de o fim de sessão.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-008 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T009 [TEST] [TDD] [US-002] Derivar do AC-009 o caso `POST de outra origem dá 403 e sem JSON dá 415` falhando em shared/tests/service-auth.test.ts — Refs: AC-009, US-002, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-009 e confirmar IDs, fixtures (cabeçalhos Origin e Sec-Fetch-Site de outro site) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-auth.test.ts com o marcador próprio `SPECSFY: AC-009`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-auth.test.ts` e observar RED pela ausência de a conferência de origem do guarda.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-009 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T010 [TEST] [TDD] [US-003] Derivar do AC-010 o caso `settings lista permissões e prefixo sem segredos` falhando em shared/tests/service-settings.test.ts — Refs: AC-010, US-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-010 e confirmar IDs, fixtures (conta com chave gerada) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings.test.ts com o marcador próprio `SPECSFY: AC-010`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings.test.ts` e observar RED pela ausência de GET /api/v1/settings.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-010 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T011 [TEST] [TDD] [US-003] Derivar do AC-011 o caso `API desligada recusa a chave e mantém a sessão` falhando em shared/tests/service-settings.test.ts — Refs: AC-011, US-003, FR-007, FR-009 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-011 e confirmar IDs, fixtures (rota de teste session-or-key e chave válida) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings.test.ts com o marcador próprio `SPECSFY: AC-011`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings.test.ts` e observar RED pela ausência de o estado apiEnabled no guarda.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-011 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T012 [TEST] [TDD] [US-003] Derivar do AC-012 o caso `Docker ligado e desligado muda as conexões do coletor` falhando em shared/tests/service-settings.test.ts — Refs: AC-012, US-003, FR-007, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-012 e confirmar IDs, fixtures (Engine falso que conta conexões e socket sem permissão) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings.test.ts com o marcador próprio `SPECSFY: AC-012`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings.test.ts` e observar RED pela ausência de dockerAccessEnabled e a ligação com setDockerAccess.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-012 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T013 [TEST] [TDD] [US-003] Derivar do AC-013 o caso `PATCH registra o evento e recusa campo, chave e outra origem` falhando em shared/tests/service-settings.test.ts — Refs: AC-013, US-003, FR-006, FR-011, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-013 e confirmar IDs, fixtures (sessão vinda do IP 10.0.0.9) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings.test.ts com o marcador próprio `SPECSFY: AC-013`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings.test.ts` e observar RED pela ausência de PATCH /api/v1/settings e auth_events.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-013 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T014 [TEST] [TDD] [US-004] Derivar do AC-014 o caso `troca de senha revoga as outras sessões` falhando em shared/tests/service-settings.test.ts — Refs: AC-014, US-004, FR-008, FR-011, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-014 e confirmar IDs, fixtures (duas sessões da mesma conta) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings.test.ts com o marcador próprio `SPECSFY: AC-014`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings.test.ts` e observar RED pela ausência de POST /api/v1/settings/password.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-014 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T015 [TEST] [TDD] [US-004] Derivar do AC-015 o caso `senha atual errada dá 403 e conta no limite` falhando em shared/tests/service-settings.test.ts — Refs: AC-015, US-004, FR-008, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-015 e confirmar IDs, fixtures (sessão válida e senha atual errada) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings.test.ts com o marcador próprio `SPECSFY: AC-015`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings.test.ts` e observar RED pela ausência de a verificação de currentPassword.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-015 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T016 [TEST] [TDD] [US-004] Derivar do AC-016 o caso `nova senha curta, longa ou igual dá 400` falhando em shared/tests/service-settings.test.ts — Refs: AC-016, US-004, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-016 e confirmar IDs, fixtures (três senhas novas fora da regra) e o nível unidade.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings.test.ts com o marcador próprio `SPECSFY: AC-016`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings.test.ts` e observar RED pela ausência de a regra de newPassword.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-016 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T017 [TEST] [TDD] [US-005] Derivar do AC-017 o caso `chave gerada aparece uma vez e autentica com Bearer` falhando em shared/tests/service-api-key.test.ts — Refs: AC-017, US-005, FR-009, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-017 e confirmar IDs, fixtures (API ligada e rota de teste session-or-key) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-key.test.ts com o marcador próprio `SPECSFY: AC-017`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-key.test.ts` e observar RED pela ausência de POST /api/v1/settings/api-key.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-017 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T018 [TEST] [TDD] [US-005] Derivar do AC-018 o caso `revogação invalida a chave e repete com 204` falhando em shared/tests/service-api-key.test.ts — Refs: AC-018, US-005, FR-009, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-018 e confirmar IDs, fixtures (chave válida gerada no caso) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-key.test.ts com o marcador próprio `SPECSFY: AC-018`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-key.test.ts` e observar RED pela ausência de DELETE /api/v1/settings/api-key.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-018 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T019 [TEST] [TDD] [US-005] Derivar do AC-019 o caso `chave malformada dá 401 igual e chave não entra no log` falhando em shared/tests/service-api-key.test.ts — Refs: AC-019, US-005, FR-009, FR-006, FR-011, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-019 e confirmar IDs, fixtures (cabeçalhos Bearer, Basic e chave revogada) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-api-key.test.ts com o marcador próprio `SPECSFY: AC-019`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-api-key.test.ts` e observar RED pela ausência de a resposta uniforme de invalid_key e o filtro do log.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-019 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T020 [TEST] [TDD] [US-006] Derivar do AC-020 o caso `reset-password troca o hash e apaga as sessões` falhando em shared/tests/service-reset-password.test.ts (hoje shared/tests/service-reset-pin.test.ts, spec 0039) — Refs: AC-020, US-006, FR-010, FR-011, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-020 e confirmar IDs, fixtures (banco com conta e duas sessões e stdin simulado) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-reset-password.test.ts com o marcador próprio `SPECSFY: AC-020`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-reset-password.test.ts` e observar RED pela ausência de o subcommand service reset-password.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-020 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T021 [TEST] [TDD] [US-006] Derivar do AC-021 o caso `reset-password recusa com 6, 2, 7 e 3` falhando em shared/tests/service-reset-password.test.ts (hoje shared/tests/service-reset-pin.test.ts, spec 0039) — Refs: AC-021, US-006, FR-010, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-021 e confirmar IDs, fixtures (banco sem conta, sem permissão e com esquema 9) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-reset-password.test.ts com o marcador próprio `SPECSFY: AC-021`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-reset-password.test.ts` e observar RED pela ausência de os códigos de saída do subcommand.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-021 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T022 [TEST] [TDD] [US-006] Derivar do AC-022 o caso `reset-password só nas quatro edições e rotas com auth declarado` falhando em shared/tests/service-reset-password.test.ts (hoje shared/tests/service-reset-pin.test.ts, spec 0039) — Refs: AC-022, US-006, FR-010, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-022 e confirmar IDs, fixtures (registro das sete edições e tabela de rotas) e o nível contrato.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-reset-password.test.ts com o marcador próprio `SPECSFY: AC-022`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-reset-password.test.ts` e observar RED pela ausência de o registro do subcommand e das rotas de auth.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-022 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T023 [TEST] [TDD] [US-002] Derivar do AC-023 o caso `reinício mantém sessão e permissões e aplica a 0002 uma vez` falhando em shared/tests/service-auth.test.ts — Refs: AC-023, US-002, FR-004, FR-007, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-023 e confirmar IDs, fixtures (serviço parado e reiniciado no mesmo SETUPVIBE_HOME) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-auth.test.ts com o marcador próprio `SPECSFY: AC-023`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-auth.test.ts` e observar RED pela ausência de a persistência em shared/service/auth/store.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-023 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T024 [TEST] [TDD] [US-001] Derivar do AC-024 o caso `código aparece no terminal e nunca no HTTP` falhando em shared/tests/service-setup.test.ts — Refs: AC-024, US-001, FR-001, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-024 e confirmar IDs, fixtures (saída padrão capturada de service run e service status --json) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-setup.test.ts com o marcador próprio `SPECSFY: AC-024`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-setup.test.ts` e observar RED pela ausência de a geração do código em installAuth.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-024 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

- [x] T025 [TEST] [TDD] [US-002] Derivar do AC-025 o caso `dez logins simultâneos ficam abaixo de 1 s e não seguram /healthz` falhando em shared/tests/service-auth.test.ts — Refs: AC-025, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-025 e confirmar IDs, fixtures (parâmetros de produção de argon2id) e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-auth.test.ts com o marcador próprio `SPECSFY: AC-025`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-auth.test.ts` e observar RED pela ausência de os parâmetros de hash e o corte de 256 caracteres.
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída e causa do RED na linha do AC-025 da seção 11.
  - [x] **IMPROVE**: Registrar ajuste de fixture ou de nome do caso, ou declarar que nenhum foi necessário.

#### Fase 2 — Fundação: tabelas e repositório (US-001 e US-002)

**Objetivo**: conta, sessões, configurações, credenciais, tentativas e eventos persistidos.
**Teste independente**: `bun test shared/tests/service-auth.test.ts` com AC-023 verde.

- [x] T026 [CODE] [MIGRATION] [US-001] Criar a migration das tabelas de conta e sessão em migrations/service/0002_auth.ts e registrá-la em migrations/service/index.ts — Refs: US-001, US-002, FR-001, FR-004, FR-007, NFR-004, AC-002, AC-006, AC-023 — Depends: T002, T006, T023
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Criar `account`, `sessions`, `service_settings` (com `api.enabled` e `docker.enabled` em false), `credentials`, `login_attempts` e `auth_events` com os índices da seção 9.
  - [x] **VERIFY**: Aplicar no banco de teste com `SETUPVIBE_HOME=$(mktemp -d) bun test shared/tests/service-auth.test.ts` e consultar o estado com `SETUPVIBE_HOME=<mesmo diretório> bun run server/src/main.ts service status --json` (campo `schemaVersion` igual a 2).
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar os dois comandos e o `schemaVersion` na linha de AC-002, AC-006 e AC-023 da seção 11.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T026","refs":["US-001","US-002","FR-001","FR-004","FR-007","NFR-004","AC-002","AC-006","AC-023"],"files":["migrations/service/0002_auth.ts","migrations/service/index.ts"],"commands":[{"run":"SETUPVIBE_HOME=~/.cache/sv-0030/t026/h bun test shared/tests/service-auth.test.ts","exit":0},{"run":"SETUPVIBE_HOME=~/.cache/sv-0030/t026/h2 bun test shared/tests/service-db.test.ts","exit":0},{"run":"SETUPVIBE_HOME=~/.cache/sv-0030/t026/h bun run server/src/main.ts service status --json","exit":0}]} -->

- [x] T027 [CODE] [US-002] Implementar o repositório de conta, sessões, configurações, credenciais, tentativas e eventos em shared/service/auth/store.ts e os tipos em shared/service/auth/types.ts — Refs: US-001, US-002, FR-001, FR-004, FR-011, NFR-004, AC-002, AC-008, AC-023 — Depends: T002, T008, T023, T026
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Escrever as consultas da seção 8 com `BEGIN IMMEDIATE` na criação da conta e a limpeza registrada em `onCycle`; tipos de resposta sem campos secretos.
  - [x] **VERIFY**: Casos de AC-008 e AC-023 verdes em `bun test shared/tests/service-auth.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN parcial e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T027","refs":["US-001","US-002","FR-001","FR-004","FR-011","NFR-004","AC-002","AC-008","AC-023"],"files":["shared/service/auth/store.ts","shared/service/auth/types.ts"],"commands":[{"run":"bun test shared/tests/service-auth.test.ts","exit":0}]} -->

#### Fase 3 — US-001 e US-002: segredos, limite, guarda, criação da conta e sessão

**Objetivo**: conta criada com o código e sessão segura.
**Teste independente**: `bun test shared/tests/service-setup.test.ts shared/tests/service-auth.test.ts` verde.

- [x] T028 [CODE] [US-001] Implementar as regras de usuário e senha e o hash argon2id em shared/service/auth/passwords.ts — Refs: US-001, US-004, FR-001, FR-008, NFR-001, NFR-002, AC-005, AC-016, AC-025 — Depends: T005, T016, T025
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Validar 3 a 32 caracteres em `[a-z0-9._-]` e senha de 12 a 256 antes do hash, usar `Bun.password` com 64 MiB e 3 iterações injetáveis e manter um hash fictício.
  - [x] **VERIFY**: Casos de AC-005, AC-016 e AC-025 verdes.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T028","refs":["US-001","US-004","FR-001","FR-008","NFR-001","NFR-002","AC-005","AC-016","AC-025"],"files":["shared/service/auth/passwords.ts"],"commands":[{"run":"bun test shared/tests/service-setup.test.ts shared/tests/service-settings.test.ts shared/tests/service-auth.test.ts","exit":0}]} -->

- [x] T029 [CODE] [US-002] Implementar token de sessão, chave svk_ e código de configuração com digest e comparação em tempo constante em shared/service/auth/tokens.ts — Refs: US-002, US-005, US-001, FR-004, FR-009, FR-001, NFR-001, AC-006, AC-017, AC-024 — Depends: T006, T017, T024
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Gerar 32 bytes com `crypto.getRandomValues`, codificar em base64url, calcular SHA-256 e comparar com `timingSafeEqual`; código de 10 caracteres em Crockford base32.
  - [x] **VERIFY**: Casos unitários de formato e digest verdes em `bun test shared/tests/service-auth.test.ts shared/tests/service-api-key.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T029","refs":["US-002","US-005","US-001","FR-004","FR-009","FR-001","NFR-001","AC-006","AC-017","AC-024"],"files":["shared/service/auth/tokens.ts"],"commands":[{"run":"bun test shared/tests/service-auth.test.ts shared/tests/service-api-key.test.ts shared/tests/service-setup.test.ts","exit":0}]} -->

- [x] T030 [CODE] [US-002] Implementar o limite de 5 falhas por IP em 15 minutos em shared/service/auth/rate-limit.ts — Refs: US-002, US-001, US-004, FR-003, NFR-002, AC-003, AC-007, AC-015 — Depends: T003, T007, T015, T027
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Contar falhas de login, código e senha atual por IP em `login_attempts`, devolver `Retry-After` e ler `X-Forwarded-For` só de conexão em loopback.
  - [x] **VERIFY**: Casos de AC-003, AC-007 e AC-015 que tratam do limite verdes.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T030","refs":["US-002","US-001","US-004","FR-003","NFR-002","AC-003","AC-007","AC-015"],"files":["shared/service/auth/rate-limit.ts"],"commands":[{"run":"bun test shared/tests/service-setup.test.ts shared/tests/service-auth.test.ts shared/tests/service-settings.test.ts","exit":0}]} -->

- [x] T031 [CODE] [US-002] Implementar o guarda com níveis none, first-run, session e session-or-key e a conferência de origem em shared/service/auth/guard.ts — Refs: US-002, US-003, US-005, FR-002, FR-005, FR-007, FR-009, NFR-001, AC-001, AC-009, AC-011, AC-019 — Depends: T001, T009, T011, T019, T027, T029
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Resolver sessão por cookie e chave por `Bearer`, responder 409, 303, 401, 403 e 415 conforme FR-002, FR-005 e FR-007 e instalar com `setAuthGuard`.
  - [x] **VERIFY**: Casos de AC-001, AC-009, AC-011 e AC-019 verdes.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T031","refs":["US-002","US-003","US-005","FR-002","FR-005","FR-007","FR-009","NFR-001","AC-001","AC-009","AC-011","AC-019"],"files":["shared/service/auth/guard.ts","shared/service/router.ts"],"commands":[{"run":"bun test shared/tests/service-setup.test.ts shared/tests/service-auth.test.ts shared/tests/service-settings.test.ts shared/tests/service-api-key.test.ts","exit":0}]} -->

- [x] T032 [CODE] [US-001] Implementar GET e POST /api/v1/setup em shared/service/auth/routes-setup.ts — Refs: US-001, FR-001, FR-002, FR-007, NFR-001, NFR-004, AC-001, AC-002, AC-003, AC-004, AC-005, AC-024 — Depends: T001, T002, T003, T004, T005, T024, T027, T028, T029, T030, T031
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Validar os campos, conferir o código em tempo constante, criar a conta e as permissões numa transação, apagar o código e abrir a sessão.
  - [x] **VERIFY**: `bun test shared/tests/service-setup.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-001 a AC-005 e AC-024 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T032","refs":["US-001","FR-001","FR-002","FR-007","NFR-001","NFR-004","AC-001","AC-002","AC-003","AC-004","AC-005","AC-024"],"files":["shared/service/auth/routes-setup.ts","shared/commands/service.ts"],"commands":[{"run":"bun test shared/tests/service-setup.test.ts","exit":0}]} -->

- [x] T033 [CODE] [US-002] Implementar login, logout e leitura da sessão em shared/service/auth/routes-session.ts — Refs: US-002, FR-003, FR-004, FR-011, NFR-001, NFR-002, AC-006, AC-007, AC-008, AC-025 — Depends: T006, T007, T008, T025, T027, T028, T029, T030, T031
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Verificar a senha ou o hash fictício, emitir o cookie com os atributos de FR-004, limitar a 20 sessões e registrar os eventos sem o usuário digitado na falha.
  - [x] **VERIFY**: `bun test shared/tests/service-auth.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-006, AC-007, AC-008, AC-023 e AC-025 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T033","refs":["US-002","FR-003","FR-004","FR-011","NFR-001","NFR-002","AC-006","AC-007","AC-008","AC-025"],"files":["shared/service/auth/routes-session.ts"],"commands":[{"run":"bun test shared/tests/service-auth.test.ts","exit":0}]} -->

**Checkpoint**: com o banco vazio, a conta nasce com o código do terminal e a sessão vale nas rotas `session`.

#### Fase 4 — US-003, US-004 e US-005: configurações, senha e chave

**Objetivo**: permissões, troca de senha e chave da API pela sessão.
**Teste independente**: `bun test shared/tests/service-settings.test.ts shared/tests/service-api-key.test.ts` verde.

- [x] T034 [CODE] [US-003] Implementar settings, troca de senha e chave da API em shared/service/auth/routes-settings.ts — Refs: US-003, US-004, US-005, FR-006, FR-007, FR-008, FR-009, FR-011, NFR-001, NFR-004, AC-010, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019 — Depends: T010, T012, T013, T014, T015, T016, T017, T018, T019, T031, T028, T029
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Montar `SettingsView` sem segredos, aplicar o PATCH com validação estrita, conferir o socket ao ligar o Docker, trocar a senha revogando as outras sessões, gerar e revogar a chave.
  - [x] **VERIFY**: `bun test shared/tests/service-settings.test.ts shared/tests/service-api-key.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-010 a AC-019 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T034","refs":["US-003","US-004","US-005","FR-006","FR-007","FR-008","FR-009","FR-011","NFR-001","NFR-004","AC-010","AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019"],"files":["shared/service/auth/routes-settings.ts"],"commands":[{"run":"bun test shared/tests/service-settings.test.ts shared/tests/service-api-key.test.ts","exit":0}]} -->

- [x] T035 [CODE] [US-003] Ligar rotas, guarda, código de configuração e setDockerAccess no serviço em shared/service/auth/index.ts — Refs: US-003, US-001, FR-002, FR-007, FR-001, NFR-003, NFR-004, AC-012, AC-022, AC-023 — Depends: T012, T022, T023, T032, T033, T034
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Exportar `installAuth`, `apiEnabled`, `dockerAccessEnabled` e `currentPrincipal`, chamar `installAuth` em `startService` e acrescentar `setupCode` e `setupRequired` ao `service status`.
  - [x] **VERIFY**: `bun test shared/tests/service-*.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-012, AC-022 e AC-023 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T035","refs":["US-003","US-001","FR-002","FR-007","FR-001","NFR-003","NFR-004","AC-012","AC-022","AC-023"],"files":["shared/service/auth/index.ts","shared/service/server.ts","shared/service/log.ts"],"commands":[{"run":"bun test shared/tests/service-settings.test.ts shared/tests/service-auth.test.ts shared/tests/service-reset-pin.test.ts","exit":0}]} -->

#### Fase 5 — US-006: recuperação pelo terminal

**Objetivo**: senha redefinida sem perder dados.
**Teste independente**: `bun test shared/tests/service-reset-password.test.ts` verde.

- [x] T036 [CODE] [US-006] Criar o subcommand reset-password em shared/commands/service-reset-password.ts e ligá-lo em shared/commands/service.ts — Refs: US-006, FR-010, FR-011, NFR-003, AC-020, AC-021, AC-022 — Depends: T020, T021, T022, T027, T028
  - [x] **PREP**: Confirmar o RED dos predecessores e a entrega da spec 0029 citada em Ordem de execução, e rodar a reconstrução de `docs/` pela skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Ler a senha duas vezes sem eco ou de `--password-stdin`, validar, gravar o hash, apagar as sessões, registrar o evento e declarar os códigos 2, 3, 6 e 7 no registro.
  - [x] **VERIFY**: `bun test shared/tests/service-reset-password.test.ts shared/tests/cli-contracts.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN de AC-020, AC-021 e AC-022 e o bloco `specsfy:evidence`.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T036","refs":["US-006","FR-010","FR-011","NFR-003","AC-020","AC-021","AC-022"],"files":["shared/commands/service-reset-pin.ts","shared/commands/service.ts","shared/tests/service-commands.test.ts"],"commands":[{"run":"bun test shared/tests/service-reset-pin.test.ts shared/tests/service-commands.test.ts","exit":0}]} -->

#### Fase final — Documentação e qualidade

- [x] T037 [DOC] [US-001] Descrever as tabelas da migration 0002 em .specsfy/DATABASE.md — Refs: FR-001, FR-004, FR-009, AC-002, AC-006, AC-023 — Depends: T026
  - [x] **PREP**: Ler a seção 9 e a migration 0002.
  - [x] **EXECUTE**: Registrar tabelas, campos, índices, retenção e o que nunca é guardado em texto claro, pela skill `specsfy-setup` no modo `database`.
  - [x] **VERIFY**: `$SPECSFY context monitor --project . --check` sem `PENDING` para DATABASE.md.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar o comando e o resultado.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T037","refs":["FR-001","FR-004","FR-009","AC-002","AC-006","AC-023"],"files":[".specsfy/DATABASE.md"],"commands":[{"run":"npx --yes markdownlint-cli2 .specsfy/DATABASE.md","exit":0}]} -->

- [x] T038 [DOC] [US-006] Documentar service reset-password, o código de configuração e as permissões em server/docs/cli.md e nos manuais cli.md, configuration.md e troubleshooting.md, pt-BR e en, de remote, linux e omarchy — Refs: NFR-003, FR-010, FR-001, AC-022 — Depends: T036, T035
  - [x] **PREP**: Ler a skill `setupvibe-docs` e a saída de `--help` e `--opencli` do subcommand.
  - [x] **EXECUTE**: Escrever a referência do subcommand, o passo da primeira execução com o código do terminal e a seção de senha esquecida nas quatro edições e nos dois idiomas.
  - [x] **VERIFY**: `bun run docs:coverage` em 100% e `bun test shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts` verde.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar o percentual e os arquivos alterados.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T038","refs":["NFR-003","FR-010","FR-001","AC-022"],"files":["remote/docs/cli.md","remote/docs/en/cli.md","omarchy/docs/cli.md","omarchy/docs/en/cli.md","linux/docs/cli.md","linux/docs/en/cli.md","server/docs/cli.md","server/docs/en/cli.md","docs/comandos.md","docs/en/commands.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun test shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/remote-docs.test.ts","exit":0}]} -->

- [x] T039 [DOC] Descrever a conta, a sessão e as permissões do serviço em V2.md e revisar PROJECT.md — Refs: FR-002, FR-007, NFR-001, AC-001, AC-011, AC-012 — Depends: T035
  - [x] **PREP**: Ler `V2.md` e `PROJECT.md`.
  - [x] **EXECUTE**: Acrescentar `shared/service/auth/` ao Layout e as regras de segurança do serviço, ou registrar por que o PROJECT.md não muda.
  - [x] **VERIFY**: Markdownlint do projeto sem erro nos dois arquivos.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar o comando e o resultado.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T039","refs":["FR-002","FR-007","NFR-001","AC-001","AC-011","AC-012"],"files":["V2.md","PROJECT.md"],"commands":[{"run":"npx --yes markdownlint-cli2 V2.md PROJECT.md .specsfy/DATABASE.md","exit":0}]} -->

- [x] T040 [TEST] Executar a regressão completa e a rastreabilidade com shared/tests/service-*.test.ts — Refs: US-001, US-002, US-003, US-004, US-005, US-006, NFR-001, NFR-002, NFR-003, NFR-004, AC-001, AC-010, AC-020 — Depends: T037, T038, T039
  - [x] **PREP**: Identificar suítes, gates e o monitor de contexto.
  - [x] **EXECUTE**: Rodar `bun run validate`, `bun run docs:coverage`, `$SPECSFY gate tasks 0030` e `$SPECSFY gate trace 0030`, e varrer `service.log` dos testes procurando senha, chave e código.
  - [x] **VERIFY**: Todos os comandos com saída 0 e nenhum ID sem teste.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrar contagens, cobertura e saída dos gates na seção 13.
  - [x] **IMPROVE**: Registrar a melhoria aplicada ou declarar, com motivo, que nenhuma foi necessária.
  <!-- specsfy:evidence {"task":"T040","refs":["US-001","US-002","US-003","US-004","US-005","US-006","NFR-001","NFR-002","NFR-003","NFR-004","AC-001","AC-010","AC-020"],"files":["shared/tests/service-setup.test.ts","shared/tests/service-auth.test.ts","shared/tests/service-settings.test.ts","shared/tests/service-api-key.test.ts","shared/tests/service-reset-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-setup.test.ts shared/tests/service-auth.test.ts shared/tests/service-settings.test.ts shared/tests/service-api-key.test.ts shared/tests/service-reset-pin.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"$SPECSFY gate trace 0030 --project .","exit":0}]} -->

- [x] T041 [TEST] [TDD] [US-005] Derivar do AC-026 o caso `service api-key create mostra a chave uma vez e revoke a invalida` em shared/tests/service-settings-parity.test.ts — Refs: AC-026, US-005, FR-012, FR-009, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-026 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings-parity.test.ts com o marcador próprio `SPECSFY: SPEC-0030 AC-026`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings-parity.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-026 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T041","refs":["AC-026","US-005","FR-012","FR-009","NFR-001","NFR-003"],"files":["shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T042 [TEST] [TDD] [US-003] Derivar do AC-027 o caso `service settings lê e grava as duas permissões com --dry-run e recusa valor errado` em shared/tests/service-settings-parity.test.ts — Refs: AC-027, US-003, FR-012, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-027 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings-parity.test.ts com o marcador próprio `SPECSFY: SPEC-0030 AC-027`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings-parity.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-027 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T042","refs":["AC-027","US-003","FR-012","FR-007","NFR-003"],"files":["shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T043 [TEST] [TDD] [US-003] Derivar do AC-028 o caso `service status --json informa API, Docker, chave e URL do MCP só pelo prefixo` em shared/tests/service-settings-parity.test.ts — Refs: AC-028, US-003, US-005, FR-012, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-028 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings-parity.test.ts com o marcador próprio `SPECSFY: SPEC-0030 AC-028`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings-parity.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-028 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T043","refs":["AC-028","US-003","US-005","FR-012","NFR-001"],"files":["shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T044 [TEST] [TDD] [US-005] Derivar do AC-029 o caso `POST cria e troca a URL, que aparece só na resposta` em shared/tests/service-settings-parity.test.ts — Refs: AC-029, US-005, FR-013, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-029 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings-parity.test.ts com o marcador próprio `SPECSFY: SPEC-0030 AC-029`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings-parity.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-029 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T044","refs":["AC-029","US-005","FR-013","NFR-001"],"files":["shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T045 [TEST] [TDD] [US-005] Derivar do AC-030 o caso `DELETE revoga a URL de forma idempotente e registra o evento` em shared/tests/service-settings-parity.test.ts — Refs: AC-030, US-005, FR-013, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-030 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings-parity.test.ts com o marcador próprio `SPECSFY: SPEC-0030 AC-030`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings-parity.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-030 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T045","refs":["AC-030","US-005","FR-013","NFR-004"],"files":["shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T046 [TEST] [TDD] [US-005] Derivar do AC-031 o caso `as rotas da URL do MCP aceitam só sessão e a própria origem` em shared/tests/service-settings-parity.test.ts — Refs: AC-031, US-005, FR-013, FR-005, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-031 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings-parity.test.ts com o marcador próprio `SPECSFY: SPEC-0030 AC-031`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings-parity.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-031 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T046","refs":["AC-031","US-005","FR-013","FR-005","FR-006"],"files":["shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T047 [TEST] [TDD] [US-005] Derivar do AC-032 o caso `cinco chaves erradas do mesmo IP levam a 429 mesmo com a chave certa` em shared/tests/service-settings-parity.test.ts — Refs: AC-032, US-005, FR-014, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-032 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings-parity.test.ts com o marcador próprio `SPECSFY: SPEC-0030 AC-032`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings-parity.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-032 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T047","refs":["AC-032","US-005","FR-014","NFR-002"],"files":["shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T048 [TEST] [TDD] [US-002] Derivar do AC-033 o caso `o limite da chave é próprio: sessão e login do mesmo IP seguem e login_attempts fica vazio` em shared/tests/service-settings-parity.test.ts — Refs: AC-033, US-002, FR-014, FR-009 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-033 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings-parity.test.ts com o marcador próprio `SPECSFY: SPEC-0030 AC-033`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings-parity.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-033 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T048","refs":["AC-033","US-002","FR-014","FR-009"],"files":["shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T049 [TEST] [TDD] [US-005] Derivar do AC-034 o caso `passados 15 minutos da falha mais antiga a chave certa volta a responder` em shared/tests/service-settings-parity.test.ts — Refs: AC-034, US-005, FR-014 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-034 e confirmar IDs, fixtures e o nível integração.
  - [x] **EXECUTE**: Escrever o caso em shared/tests/service-settings-parity.test.ts com o marcador próprio `SPECSFY: SPEC-0030 AC-034`, sem criar ou executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-settings-parity.test.ts`. RED não isolado no lote de integração: o caso e o código foram escritos na mesma rodada (registrado no relatório e na seção 12).
  - [x] **VISUAL**: Não aplicável: a tarefa só materializa um teste de servidor, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando e saída na linha do AC-034 da seção 12.
  - [x] **IMPROVE**: Nenhum ajuste de fixture além do registrado no relatório do lote de integração.
  <!-- specsfy:evidence {"task":"T049","refs":["AC-034","US-005","FR-014"],"files":["shared/tests/service-settings-parity.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T050 [CODE] [US-005] Criar service api-key create|revoke e service settings em shared/commands/service-settings.ts, registrá-los e ampliar service status em shared/commands/service.ts — Refs: AC-026, US-005, FR-012, FR-009, NFR-001, NFR-003, AC-027, US-003, FR-007, AC-028 — Depends: T041, T042, T043
  - [x] **PREP**: Reler do disco os arquivos centrais tocados e os relatórios das specs 0029 a 0034.
  - [x] **EXECUTE**: Commands com `--json`, `--dry-run` e exit codes 2, 6, 7 e 3; status com api, docker, apiKey e mcpUrl; uma linha em shared/parity.ts.
  - [x] **VERIFY**: `bun test shared/tests/service-settings-parity.test.ts` e `bun test shared/tests/service-commands.test.ts` verdes.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrado no relatório do lote de integração.
  - [x] **IMPROVE**: Nenhuma melhoria além do escopo: mudanças no menor trecho dos arquivos centrais.
  <!-- specsfy:evidence {"task":"T050","refs":["AC-026","US-005","FR-012","FR-009","NFR-001","NFR-003","AC-027","US-003","FR-007","AC-028"],"files":["shared/commands/service-settings.ts","shared/commands/service.ts","shared/parity.ts","shared/tests/service-commands.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0},{"run":"bun test shared/tests/service-commands.test.ts","exit":0}]} -->

- [x] T051 [CODE] [US-005] Criar as rotas da URL do MCP em shared/service/auth/routes-settings.ts e o limitador próprio da chave em shared/service/auth/guard.ts, com os eventos em shared/service/auth/types.ts — Refs: AC-029, US-005, FR-013, NFR-001, AC-030, NFR-004, AC-031, FR-005, FR-006, AC-032, FR-014, NFR-002, AC-033, US-002, FR-009, AC-034 — Depends: T044, T045, T046, T047, T048, T049
  - [x] **PREP**: Reler do disco os arquivos centrais tocados e os relatórios das specs 0029 a 0034.
  - [x] **EXECUTE**: Rotas com auth `session` e `requestBase`; `McpFailureLimiter` instanciado por guarda, separado de `login_attempts`.
  - [x] **VERIFY**: `bun test shared/tests/service-settings-parity.test.ts` e `bun test shared/tests/service-reset-password.test.ts` verdes.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrado no relatório do lote de integração.
  - [x] **IMPROVE**: Nenhuma melhoria além do escopo: mudanças no menor trecho dos arquivos centrais.
  <!-- specsfy:evidence {"task":"T051","refs":["AC-029","US-005","FR-013","NFR-001","AC-030","NFR-004","AC-031","FR-005","FR-006","AC-032","FR-014","NFR-002","AC-033","US-002","FR-009","AC-034"],"files":["shared/service/auth/routes-settings.ts","shared/service/auth/guard.ts","shared/service/auth/types.ts","shared/tests/service-reset-pin.test.ts"],"commands":[{"run":"bun test shared/tests/service-settings-parity.test.ts","exit":0}]} -->

- [x] T052 [DOC] [US-005] Documentar service api-key e service settings em server/docs/cli.md, linux/docs/cli.md, remote/docs/cli.md, omarchy/docs/cli.md, nas versões en e em docs/comandos.md — Refs: FR-012, FR-013, NFR-003, AC-026, AC-027, AC-029 — Depends: T050, T051
  - [x] **PREP**: Reler do disco os arquivos centrais tocados e os relatórios das specs 0029 a 0034.
  - [x] **EXECUTE**: Referência dos commands e das rotas da URL do MCP, pela skill `setupvibe-docs`.
  - [x] **VERIFY**: `bun run docs:coverage` em 100%.
  - [x] **VISUAL**: Não aplicável: a tarefa muda servidor, CLI ou documentação, sem superfície visual.
  - [x] **EVIDENCE**: Registrado no relatório do lote de integração.
  - [x] **IMPROVE**: Nenhuma melhoria além do escopo: mudanças no menor trecho dos arquivos centrais.
  <!-- specsfy:evidence {"task":"T052","refs":["FR-012","FR-013","NFR-003","AC-026","AC-027","AC-029"],"files":["server/docs/cli.md","server/docs/en/cli.md","linux/docs/cli.md","linux/docs/en/cli.md","remote/docs/cli.md","remote/docs/en/cli.md","omarchy/docs/cli.md","omarchy/docs/en/cli.md","docs/comandos.md","docs/en/commands.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T025 (RED) → T026 (migration) → T027 (store) →
  T031 (guarda) → T032, T033, T034 (rotas) → T035 (instalação) → T037 a
  T039 (documentação) → T040 (regressão).
- Tarefas paralelas: depois de T026 e T027, duas trilhas com arquivos
  disjuntos. Trilha A, conta e sessão: T028 (`passwords.ts`), T029
  (`tokens.ts`), T030 (`rate-limit.ts`), T032 (`routes-setup.ts`) e T033
  (`routes-session.ts`). Trilha B, permissões e terminal: T031
  (`guard.ts`), T034 (`routes-settings.ts`) e T036
  (`service-reset-password.ts`); T034 e T036 esperam T028 (e T034 também
  T029) da trilha A, que vêm primeiro nela. Os RED também se dividem por arquivo: a
  trilha A escreve `service-setup` e `service-auth`; a trilha B escreve
  `service-settings`, `service-api-key` e `service-reset-password`. As
  trilhas se juntam em T035.
- Dependências de outras specs: todas as tarefas `[CODE]` desta spec
  dependem da spec 0029 entregue até T025 (banco e executor de migrations),
  T030 (`setDockerAccess`, `onCycle`), T031 (roteador e `setAuthGuard`) e
  T033 (árvore `service`). A spec 0033 depende de T032, T033 e T034 desta
  spec; as specs 0031 e 0032 dependem de T031 e T035.
- Estratégia de MVP: US-001 e US-002 (conta e sessão) fecham o serviço para
  visitantes; US-003, US-004, US-005 e US-006 completam as configurações.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0029: servidor, roteador, banco, migrations, coletor e log.
- Bun 1.4.5 ou superior com `Bun.password` (argon2id).

#### Riscos

- Alguém na rede cria a conta antes do dono → código de configuração
  mostrado só no terminal (DEC-001) e limite de tentativas.
- Força bruta no login → 5 falhas por IP em 15 min, argon2id caro e senha
  mínima de 12 caracteres.
- Cookie roubado numa rede sem TLS → `HttpOnly`, `SameSite=Strict`, sessão
  com prazo, revogação na troca de senha; o manual recomenda Tailscale ou
  proxy com HTTPS (FIND-SEC-001 da spec 0029).
- CSRF a partir de outro site → `SameSite=Strict`, conferência de `Origin`
  e `Sec-Fetch-Site`, exigência de JSON.
- Chave da API vazada → revogação imediata, prefixo visível para
  identificação, `last_used_at` para auditoria.
- argon2id pesado em máquinas pequenas → 64 MiB por verificação e limite de
  tentativas; parâmetro revisável em DEC-003.

#### Suposições

- Um proxy local (loopback) que termina HTTPS envia `X-Forwarded-Proto` e
  `X-Forwarded-For`; de outros endereços esses cabeçalhos são ignorados.
- A chave da API usa o prefixo `svk_` para que ferramentas de varredura de
  segredos a reconheçam.
- `auth_events` guarda 30 dias, mais que as estatísticas, porque é
  auditoria de acesso.

### 17. Decisões

- **DEC-001**: Código de configuração de uso único mostrado no terminal e
  exigido na criação da conta — o serviço escuta em `0.0.0.0` desde a
  primeira subida, e sem o código qualquer pessoa na rede poderia criar a
  conta antes do dono. Alternativas: aceitar a criação só de loopback (não
  serve para a `server` acessada pelo Tailscale) ou sem proteção (rejeitada).
  Custo: um campo a mais na tela da spec 0033. Confirmada pelo Luiz em
  06/12/2026 (specs/inbox/processed/2026-12-06-165702-decisoes-web-senha-sudo.md, item
  1; spec 0036, DEC-002), pela skill `specsfy-update-spec`: esclarecimento
  sem mudança de comportamento, sem reabrir atos.
- **DEC-002**: Hash SHA-256 para token de sessão e chave da API, argon2id só
  para a senha — tokens têm 32 bytes aleatórios, então um digest rápido
  basta e permite busca por índice; a senha é escolhida por pessoas e
  precisa de hash caro.
- **DEC-003**: argon2id com 64 MiB e 3 iterações — acima do mínimo da OWASP
  (19 MiB e 2) e abaixo de 1 s nas máquinas de referência; os testes injetam
  parâmetros menores.
- **DEC-004**: Configurações, conta e chave só por sessão — uma chave vazada
  não pode desligar a auditoria, trocar a senha nem gerar outra chave.
- **DEC-005**: Sem cookie `Secure` fixo — o serviço é servido por HTTP
  atrás do Tailscale; o atributo entra quando a requisição chega por HTTPS
  ou por proxy local que informe HTTPS.
- **DEC-006**: Runner de testes `bun test`, e não Vitest — igual à spec 0029
  (DEC-001 de lá).
- **DEC-007**: A URL do MCP fica na spec 0032, usando a tabela
  `credentials` desta spec — evita duas tabelas de segredo e mantém a
  revogação no mesmo lugar.

- **DEC-008**: Lote de integração de 2026-12-06 — os commands de paridade
  (FR-012) abrem service.db sozinhos, como `reset-password`, para funcionar
  com o serviço ativo; as rotas da URL do MCP (FR-013) ficam nesta spec,
  junto das outras Configurações, e usam as funções de `token.ts` da 0032;
  o limite da chave (FR-014) fica em memória, por processo, porque um
  reinício do serviço já invalida o ataque em curso e não deve depender de
  `login_attempts`, que trava o login.
- **DEC-009**: Nota de 2026-12-06 — a spec 0039
  ([`specs/completed/0039-web-pin-login/spec.md`](../0039-web-pin-login/spec.md))
  substitui o nome de usuário e a senha desta spec por um PIN de 6 dígitos:
  setup `{ setupCode, pin, apiEnabled, dockerEnabled }`, login `{ pin }`,
  sessão e configurações sem `username`, `POST /api/v1/settings/pin` no lugar
  de `/settings/password`, `service reset-pin` no lugar de `service
  reset-password`, `auth_attempts` no lugar de `login_attempts` e trava
  global (423 `login_locked`). A migration `0004_pin` leva as instalações
  desta spec à primeira execução. Registrada pela skill `specsfy-update-spec`
  como mudança entregue em outra spec: esta spec continua `Complete`, com
  seus gates e evidências do dia da entrega; os trechos sobre usuário e senha
  descrevem o contrato até a versão anterior à 0039.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`).
- [x] `bun run docs:coverage` em 100% com `service reset-password` nos
  manuais das quatro edições.
- [x] `.specsfy/DATABASE.md` descreve as tabelas da migration `0002`.
- [x] `PROJECT.md` revisado com a conta e as permissões do serviço, ou
  justificativa registrada.
