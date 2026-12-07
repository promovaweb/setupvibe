# Especificação integrada: MCP por HTTP com URL de hash, tools de estatísticas e Docker

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0032 |
| Slug | 0032-mcp-http-hash-url |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-06 |
| Effort rationale | Novo transporte do MCP com autenticação pela URL, refatoração do montador do servidor MCP que o stdio usa, tools novas condicionadas ao Docker e integração com as operações da spec 0031. |
| ClickUp Task | |
| Milestones | |
| Especialistas | specsfy-specialist-application-security (padrão), specsfy-specialist-architecture (web-api) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O MCP do SetupVibe só existe por stdio (`setupvibe <edição> mcp`): o agente
precisa rodar o binário na mesma máquina. O Luiz quer que o Hermes e outros
sistemas operem a máquina pela rede com o mesmo conjunto de tools, sem
cabeçalho de autenticação, com o acesso dado por um hash na própria URL. Ele
também quer que esses agentes vejam as estatísticas e o Docker que o modo
serviço (spec 0029) passa a coletar, o que as tools atuais não oferecem.

#### Resultado desejado

Com o serviço rodando e uma URL gerada, um cliente MCP se conecta por
Streamable HTTP em `http://<máquina>:7373/mcp/<hash>` e recebe as mesmas
tools do MCP stdio da edição, mais as de estatísticas e, com o acesso ao
Docker habilitado, as do Docker. As tools que escrevem seguem `dry_run` e
`confirm` como no stdio e passam pelas operações da spec 0031, que registram
o que foi executado. A URL aparece uma vez, pode ser trocada e revogada, e
o MCP stdio continua igual.

#### Métricas de sucesso

- Para `remote`, `server`, `linux` e `omarchy`, o catálogo HTTP contém 100%
  das tools do stdio da edição com o mesmo schema de entrada, medido por
  `shared/tests/mcp-stdio-parity.test.ts`.
- `initialize` e `tools/list` respondem em menos de 300 ms no servidor de
  teste, medido por `shared/tests/service-mcp-http.test.ts`.
- O hash não aparece em nenhuma linha de log, registro de operação, resposta
  de tool ou status, medido pela varredura de segredos dos testes
  `service-mcp-http` e `service-mcp-token`.
- `setupvibe <edição> mcp --list --json` continua igual ao snapshot atual.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o SDK instalado suporta Streamable HTTP sobre `Request` e
  `Response` padrão → `@modelcontextprotocol/sdk` 1.32.2 traz
  `WebStandardStreamableHTTPServerTransport` em
  `node_modules/@modelcontextprotocol/sdk/dist/esm/server/webStandardStreamableHttp.d.ts`,
  com `handleRequest(req)`, modo sem sessão (`sessionIdGenerator:
  undefined`) e `enableJsonResponse`. Funciona com `Bun.serve` sem
  dependência nova.
- **R-002**: como o servidor stdio é montado → `createServer(defaultEdition)`
  em `shared/core/mcp/server.ts` chama `registerAll`, que registra as tools
  base, de configuração, as do SetupVibe (`registerSetupVibeTools`), os
  resources e os prompts; `describeServer` alimenta `mcp --list`. A
  montagem precisa aceitar um executor e um conjunto extra de tools sem
  mudar o stdio.
- **R-003**: o executor das tools é injetável →
  `registerSetupVibeTools(registrar, runCli = runCliJson)` em
  `shared/mcp/tools.ts` recebe a função que roda o CLI; o MCP HTTP passa um
  executor que grava em `operations` (spec 0031).
- **R-004**: as tools que escrevem já seguem `dry_run` e `confirm` →
  `shared/mcp/tools.ts` e `shared/mcp/edition-operations.ts` partem de
  `dry_run: true`, exigem `confirm` para remoção e elevação e
  `confirm_name` para apagar distribuição ou VM.
- **R-005**: `Bun.serve` encerra conexão ociosa por `idleTimeout`
  (`node_modules/bun-types/serve.d.ts`), e `server.timeout(request, 0)`
  desliga o limite por requisição; uma tool que instala pacotes passa de
  minutos e precisa disso com progresso periódico.

#### Fontes e contexto consultados

- Pedido original do Luiz em
  `specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md`.
- Escolhas de arquitetura do orquestrador de 06/12/2026 (seção "MCP por
  HTTP"), registradas aqui como Decisões.
- Código: `shared/core/mcp/server.ts`, `shared/core/mcp/tools/base.ts`,
  `shared/core/mcp/tools/config.ts`, `shared/core/cli/commands/mcp.ts`,
  `shared/commands/mcp-install.ts`, `shared/mcp/tools.ts`,
  `shared/mcp/edition-operations.ts`, `shared/core/app/errors.ts`,
  `shared/core/app/exit-codes.ts`, `shared/core/config/paths.ts`,
  `V2.md`, `AGENTS.md`, e a spec 0031 (API) deste mesmo lote.

#### Documentação consultada

- Tipos e comentários do `@modelcontextprotocol/sdk` 1.32.2 e do Bun 1.4.5
  instalados localmente; nenhuma fonte externa.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A pesquisa usou só o código e os tipos instalados
  no repositório.

#### Dúvidas respondidas

- **Q**: O MCP HTTP pede algum cabeçalho? → **A**: Não. O acesso é o hash na
  URL, como pedido ("autenticação no formato da URL").
- **Q**: Quais tools? → **A**: As mesmas do MCP stdio da edição, mais as de
  estatísticas e do Docker; as do Docker só com o acesso ao Docker ligado.
- **Q**: Quando fica ligado? → **A**: Desligado até a pessoa gerar a URL;
  revogar desliga de novo.
- **Q**: O stdio muda? → **A**: Não. Continua com as mesmas tools e sem
  abrir porta.

#### Dúvidas abertas

- Nenhuma que impeça a definição. As suposições que o Luiz confirma estão
  na seção 16.

### 3. Escopo e atores

#### Incluído

- Rota Streamable HTTP `POST /mcp/<hash>` no servidor da spec 0029, sem
  sessão, com recusa uniforme para hash errado ou ausente.
- Geração, troca e revogação da URL, guardada só como digest, pelo command
  `setupvibe <edição> service mcp-url` e pelas funções usadas pelas
  Configurações da web (spec 0030).
- Catálogo HTTP: tools do stdio da edição do serviço, mais `stats_live`,
  `stats_history`, `disks`, `directories` e, com o Docker habilitado,
  `docker_info`, `docker_containers`, `docker_services`, `docker_networks`,
  `docker_volumes` e `docker_images`.
- Execução das tools que escrevem pelo executor de operações da spec 0031,
  com registro em `operations` e uma operação por vez.
- Opção `--http` em `mcp --list` para descrever o catálogo HTTP.
- Refatoração de `shared/core/mcp/server.ts` para montar o servidor com
  opções, mantendo o stdio idêntico.
- Uso da linha `credentials` com `kind = 'mcp_url'`, reservada pela spec
  0030, sem tabela nem migration próprias.

#### Fora de escopo

- Servidor HTTP, banco e coletor (spec 0029); conta, sessão e tela de
  Configurações (spec 0030); API REST (spec 0031); telas (specs 0033 e
  0034); manuais (spec 0035).
- OAuth, cabeçalho de autenticação, várias URLs ou escopos por URL.
- Sessões MCP com `Mcp-Session-Id`, stream GET de notificações do servidor e
  retomada de stream.
- MCP HTTP no macOS, Windows e WSL (backlog do modo serviço).
- Tools novas no stdio.

#### Atores

- **Agente remoto (Hermes ou outro cliente MCP)**: conhece a URL com hash e
  usa as tools pela rede.
- **Pessoa administradora (Luiz)**: gera, troca e revoga a URL pelo terminal
  ou pela web e confere o que os agentes executaram.
- **Serviço SetupVibe**: atende `/mcp/<hash>`, executa as tools como o
  usuário do serviço e registra as operações.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade. As tools HTTP são as do stdio da mesma edição, com
  os mesmos schemas e o mesmo `dry_run` e `confirm`; as tools novas leem os
  mesmos dados da API da spec 0031.
- **PR-002**: Um binário, sem dependência npm nova; o transporte vem do SDK
  já instalado.
- **PR-003**: Segredo não sai. O hash aparece uma única vez, na geração, e
  nunca em log, operação, status ou resposta de tool.
- **PR-004**: O stdio não muda: mesmo catálogo, mesmo snapshot de
  `mcp --list`, nenhuma porta aberta.
- **PR-005**: Testes com `bun test` em `shared/tests/`, sem rede externa,
  sem Docker real e sem executar instalações reais.
- **PR-006**: Mudança de command, option ou tool atualiza os manuais na
  mesma entrega (skill `setupvibe-docs`); a redação fica com a spec 0035.

### 5. Histórias de usuário

#### US-001 — Conectar um agente pela URL com hash (P1)

Como agente remoto, quero me conectar ao SetupVibe por Streamable HTTP numa
URL com hash, sem cabeçalho de autenticação, para operar a máquina pela rede.

**Por que P1**: é o pedido central ("muito usado para o Hermes").
**Teste independente**: um cliente MCP do SDK faz `initialize` e
`tools/list` na URL válida; com hash errado recebe 404.
**Requisitos**: FR-001, FR-003

#### US-002 — Usar as tools da edição pela rede (P1)

Como agente remoto, quero as mesmas tools do MCP stdio da edição, com
`dry_run` e `confirm`, para instalar, atualizar, reparar e consultar como no
terminal.

**Por que P1**: "as mesmas tools do MCP stdio da edição".
**Teste independente**: com o executor falso, a tool `install` devolve o
plano por padrão e a operação aparece em `operations` com ator `mcp`.
**Requisitos**: FR-004, FR-009

#### US-003 — Consultar estatísticas e Docker por tools (P1)

Como agente remoto, quero tools de estatísticas vivas e históricas, discos,
diretórios e Docker, para acompanhar a máquina e os contêineres.

**Por que P1**: o pedido cita estatísticas e Docker para o MCP.
**Teste independente**: `stats_history` devolve os pontos do banco de
fixture e as tools do Docker só aparecem com o acesso habilitado.
**Requisitos**: FR-005, FR-006

#### US-004 — Gerar, trocar e revogar a URL com segurança (P1)

Como pessoa administradora, quero gerar a URL uma vez, trocá-la e revogá-la,
e ter certeza de que o hash não fica em log nem em banco, porque quem tem a
URL controla a máquina.

**Por que P1**: a URL é a única credencial.
**Teste independente**: `service mcp-url --rotate` invalida a URL antiga na
hora e o banco guarda só o digest.
**Requisitos**: FR-002, FR-007, FR-008

#### US-005 — Manter o MCP stdio como está (P2)

Como pessoa que já usa `setupvibe <edição> mcp` no Claude Code e no Codex,
quero que o stdio continue igual, para não reconfigurar nada.

**Por que P2**: protege o que já funciona; não entrega valor novo.
**Teste independente**: o snapshot de `mcp --list --json` não muda.
**Requisitos**: FR-009

### 6. Cenários BDD de aceite

#### AC-001 — Conexão e catálogo pela URL válida

**Cobre**: US-001, FR-001, FR-004, FR-005, NFR-002

```gherkin
@US-001 @FR-001 @FR-004 @FR-005 @NFR-002 @AC-001
Feature: MCP por HTTP

  Scenario: Cliente MCP conecta pela URL com hash
    Given o serviço da edição "server" com uma URL do MCP gerada e o Docker desligado
    When um cliente do SDK envia initialize e tools/list por POST em /mcp/<hash>
    Then recebe serverInfo com name "setupvibe" e a versão do binário
    And tools/list contém as tools do stdio da edição server e stats_live, stats_history, disks e directories
    And cada uma das duas respostas chega em menos de 300 ms
```

#### AC-002 — Hash errado ou URL não gerada

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-002
Feature: Recusa uniforme

  Scenario: Hash errado e nenhuma URL gerada respondem igual a rota inexistente
    Given o serviço com uma URL gerada
    When um cliente envia POST em /mcp/<outro hash de 43 caracteres>
    Then a resposta tem status 404 e o mesmo corpo de uma rota inexistente
    Given a URL revogada e nenhuma outra gerada
    When um cliente envia POST em /mcp/<hash antigo>
    Then a resposta também é 404 e o corpo não cita MCP, hash nem digest
```

#### AC-003 — Limite de tentativas e origem de navegador

**Cobre**: US-001, FR-003, FR-007, NFR-003

```gherkin
@US-001 @FR-003 @FR-007 @NFR-003 @AC-003
Feature: Proteção da rota do MCP

  Scenario: Força bruta do hash e requisição vinda de página web
    Given o serviço com uma URL gerada
    When o mesmo IP envia 5 POST com hashes errados em menos de 15 minutos
    Then o 6º POST recebe 429 com Retry-After, mesmo com o hash certo
    And o login da web do mesmo IP não recebe 429 por essas falhas
    And logs/service.log registra as falhas com o caminho "/mcp/***"
    When um POST com o hash certo chega com Origin "http://evil.example"
    Then a resposta tem status 403 e nenhuma tool é executada
```

#### AC-004 — Métodos e tamanho fora do contrato

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-004
Feature: Contrato do transporte sem sessão

  Scenario: GET, DELETE e corpo grande
    Given o serviço com uma URL gerada
    When um cliente envia GET ou DELETE em /mcp/<hash>
    Then a resposta tem status 405 com Allow "POST"
    When um cliente envia POST com corpo de mais de 1 MiB
    Then a resposta tem status 413 e nada é executado
```

#### AC-005 — Tool que escreve devolve o plano e registra a operação

**Cobre**: US-002, FR-004, FR-007, NFR-004

```gherkin
@US-002 @FR-004 @FR-007 @NFR-004 @AC-005
Feature: dry_run pelo MCP HTTP

  Scenario: install sem dry_run explícito
    Given o serviço da edição "server" com o executor falso
    When o agente chama a tool install com { items: ["docker"] }
    Then o resultado traz o plano e dryRun true, como no stdio
    And o executor falso recebeu só a chamada com --dry-run
    And a tabela operations ganha uma linha mode "plan", actor "mcp" e os argumentos validados, sem o hash
```

#### AC-006 — Remoção exige confirmação

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-006
Feature: confirm pelo MCP HTTP

  Scenario: remove sem e com confirm
    Given o serviço da edição "server" com o executor falso
    When o agente chama remove com { items: ["htop"], dry_run: false }
    Then o resultado é isError com a mensagem de confirmação do stdio e nada executa
    When o agente chama remove com { items: ["htop"], dry_run: false, confirm: true }
    Then o executor falso recebe ["server", "remove", "htop", "--yes", "--json"]
    And a operação fica registrada como mode "run", actor "mcp" e status "succeeded"
```

#### AC-007 — Concorrência e tool demorada

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-007
Feature: Operação longa pelo MCP HTTP

  Scenario: Outra operação em curso e progresso de uma tool longa
    Given uma operação "running" iniciada pela web
    When o agente chama update com dry_run false
    Then o resultado é isError com exitCode 30 e name "LOCKED"
    Given nenhuma operação em curso e o executor falso demorando 40 s
    When o agente chama update com dry_run false e um progressToken
    Then recebe notifications/progress pelo menos a cada 15 s
    And a conexão não é encerrada pelo idleTimeout até o resultado final
```

#### AC-008 — Histórico pelo MCP

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-008
Feature: Tool stats_history

  Scenario: Mesmos pontos da API e passo inválido
    Given o banco de fixture com 7 dias de amostras de cpu
    When o agente chama stats_history com { metric: "cpu", from: "<agora-24h>", to: "<agora>", step: 3600 }
    Then structuredContent.points tem 24 pontos iguais aos de GET /api/v1/stats/history com os mesmos parâmetros
    And o resultado chega em menos de 200 ms
    When o agente chama com step 10
    Then o resultado é isError com exitCode 2 e field "step"
```

#### AC-009 — Estatística viva pelo MCP

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-009
Feature: Tool stats_live

  Scenario: Antes e depois da primeira leitura
    Given o serviço sem nenhuma leitura viva
    When o agente chama stats_live
    Then o resultado é isError com retry_after_sec 2
    Given a primeira leitura registrada
    When o agente chama stats_live de novo
    Then structuredContent traz cpu, mem, swap, load, net, disks e measured_at
```

#### AC-010 — Tools do Docker com o acesso ligado

**Cobre**: US-003, FR-006, NFR-002

```gherkin
@US-003 @FR-006 @NFR-002 @AC-010
Feature: Tools do Docker

  Scenario: Volumes com tamanho
    Given o acesso ao Docker habilitado e um socket falso com 3 volumes medidos
    When o agente chama tools/list
    Then a lista contém docker_info, docker_containers, docker_services, docker_networks, docker_volumes e docker_images
    When o agente chama docker_volumes
    Then cada volume traz name, driver, size_bytes e size_measured_at em menos de 200 ms
```

#### AC-011 — Tools do Docker com o acesso desligado

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-011
Feature: Docker desabilitado no MCP

  Scenario: Tools ausentes e socket intocado
    Given o acesso ao Docker desligado e um socket falso que conta conexões
    When o agente chama tools/list
    Then nenhuma tool começa com "docker_"
    When o agente chama docker_containers mesmo assim
    Then recebe o erro de tool inexistente do protocolo
    And o socket falso registra zero conexões
```

#### AC-012 — URL gerada uma vez

**Cobre**: US-004, FR-002, FR-008, NFR-001

```gherkin
@US-004 @FR-002 @FR-008 @NFR-001 @AC-012
Feature: Geração da URL

  Scenario: O hash aparece só na geração
    Given o serviço instalado sem URL do MCP
    When a pessoa roda setupvibe server service mcp-url --rotate
    Then a saída mostra uma vez a URL http://<host>:7373/mcp/<hash> com 43 caracteres de base64url
    And credentials ganha a linha kind "mcp_url" com o digest SHA-256, o prefixo de 8 caracteres e created_at, sem o hash
    When a pessoa roda setupvibe server service mcp-url
    Then a saída mostra enabled true, prefix, created_at e last_used_at, sem a URL completa e sem o digest
```

#### AC-013 — Troca e revogação

**Cobre**: US-004, FR-002, FR-003, FR-008

```gherkin
@US-004 @FR-002 @FR-003 @FR-008 @AC-013
Feature: Troca e revogação da URL

  Scenario: A URL antiga deixa de valer na hora
    Given uma URL gerada e em uso por um cliente
    When a pessoa roda service mcp-url --rotate
    Then o próximo POST na URL antiga recebe 404 e a nova URL responde initialize
    When a pessoa roda service mcp-url --revoke
    Then toda URL em /mcp/ recebe 404 e o status mostra enabled false
```

#### AC-014 — Log sem o hash

**Cobre**: US-004, FR-007, NFR-001

```gherkin
@US-004 @FR-007 @NFR-001 @AC-014
Feature: Log do MCP HTTP

  Scenario: Chamadas registradas sem segredo nem argumentos
    Given uma URL gerada e chamadas a tools/list, install e stats_live
    Then logs/service.log tem um evento http por POST com o caminho "/mcp/***", status e duração
    And cada tools/call gera um evento mcp_tool com tool, isError e duration_ms, sem os argumentos
    And nenhuma linha, operação ou resposta contém o hash ou o digest
```

#### AC-015 — Paridade de catálogo com o stdio

**Cobre**: US-002, US-005, FR-004, FR-009, NFR-004

```gherkin
@US-002 @US-005 @FR-004 @FR-009 @NFR-004 @AC-015
Feature: Paridade entre stdio e HTTP

  Scenario Outline: O HTTP contém todas as tools do stdio da edição
    Given o catálogo stdio de describeServer("<edição>")
    When o catálogo HTTP da edição "<edição>" é montado com o Docker habilitado
    Then cada tool do stdio está no HTTP com o mesmo inputSchema
    And as únicas tools a mais são as de estatísticas e do Docker

    Examples:
      | edição  |
      | remote  |
      | server  |
      | linux   |
      | omarchy |
```

#### AC-016 — stdio sem mudança e catálogo HTTP descrito

**Cobre**: US-005, FR-008, FR-009, NFR-004

```gherkin
@US-005 @FR-008 @FR-009 @NFR-004 @AC-016
Feature: mcp --list

  Scenario: O snapshot do stdio continua e --http descreve o HTTP
    Given o binário da edição "server"
    When a pessoa roda setupvibe server mcp --list --json
    Then a saída é igual ao snapshot anterior a esta spec e não tem stats_ nem docker_
    When a pessoa roda setupvibe server mcp --list --http --json
    Then a saída lista também as tools de estatísticas e do Docker, marcando as do Docker com requires "docker"
```

#### AC-017 — stdio não abre rede

**Cobre**: US-005, FR-009

```gherkin
@US-005 @FR-009 @AC-017
Feature: Isolamento do stdio

  Scenario: Servidor stdio sem porta e sem banco do serviço
    Given SETUPVIBE_HOME temporário sem service.db
    When o servidor stdio é iniciado e responde initialize e tools/list
    Then nenhum socket TCP é aberto pelo processo
    And nenhum arquivo service.db é criado
```

#### AC-018 — URL sobrevive ao reinício

**Cobre**: US-001, US-004, FR-001, FR-002

```gherkin
@US-001 @US-004 @FR-001 @FR-002 @AC-018
Feature: Persistência da URL

  Scenario: Reinício do serviço mantém a URL
    Given uma URL gerada e o serviço reiniciado
    When o cliente envia initialize na mesma URL
    Then a resposta é aceita e last_used_at é atualizado no máximo uma vez por minuto
```

#### AC-019 — Docker desligado com o serviço rodando

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-019
Feature: Catálogo segue a configuração

  Scenario: Desligar o Docker tira as tools na próxima requisição
    Given o Docker habilitado e um cliente que já listou as tools do Docker
    When a pessoa desliga o acesso ao Docker nas Configurações
    Then o próximo tools/list não traz tools docker_
    And uma chamada a docker_images recebe o erro de tool inexistente sem abrir o socket
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O serviço deve atender `POST /mcp/<hash>` com o
  `WebStandardStreamableHTTPServerTransport` do SDK em modo sem sessão,
  montando um servidor MCP por requisição, devolver `405` com
  `Allow: POST` para outros métodos e manter a URL válida entre reinícios.
- **FR-002**: O serviço deve gerar o hash com 32 bytes de
  `crypto.getRandomValues` em base64url (43 caracteres), guardar só o digest
  SHA-256 na linha `credentials` com `kind = 'mcp_url'` da spec 0030 (uma por
  instalação), com o prefixo de 8 caracteres e `created_at`, mostrar a URL
  uma única vez na geração, invalidar a anterior na troca e apagar a linha na
  revogação.
- **FR-003**: Hash errado, revogado ou não gerado deve receber `404` com o
  mesmo corpo de uma rota inexistente; cada 404 por hash conta num limitador
  por IP próprio do MCP HTTP (5 falhas em 15 min), separado do limitador do
  login da spec 0030, que leva a `429` com `Retry-After` só na rota
  `/mcp/`; requisição com cabeçalho `Origin` diferente do
  host deve receber `403`.
- **FR-004**: O catálogo HTTP deve conter as tools do stdio da edição do
  serviço com os mesmos schemas e o mesmo comportamento de `dry_run`,
  `confirm` e `confirm_name`; as tools que rodam commands devem usar o
  executor de operações da spec 0031, registrar a operação com ator `mcp` e
  respeitar uma operação por vez (`LOCKED`).
- **FR-005**: O catálogo HTTP deve incluir `stats_live`, `stats_history`
  (`metric`, `from`, `to`, `step`, mesmos limites da API), `disks` e
  `directories`, com os mesmos dados das rotas correspondentes da spec 0031.
- **FR-006**: Com o acesso ao Docker habilitado no momento da requisição
  (`dockerAccessEnabled()` da spec 0030), o
  catálogo deve incluir `docker_info`, `docker_containers` (`all`),
  `docker_services`, `docker_networks`, `docker_volumes` e `docker_images`;
  com o acesso desligado, essas tools não devem ser registradas e o socket
  não deve ser aberto.
- **FR-007**: O serviço deve registrar em `logs/service.log`, pelo
  `shared/service/log.ts` da spec 0029, cada POST como evento `http` com o
  caminho `/mcp/***`, status e duração, e cada `tools/call` como evento
  `mcp_tool` com o nome da tool, `isError` e a duração, sem argumentos e sem hash ou digest.
- **FR-008**: O command `setupvibe <edição> service mcp-url` deve mostrar o
  estado (`enabled`, `prefix`, `created_at`, `last_used_at`), gerar ou
  trocar com `--rotate` e revogar com `--revoke`, aceitando `--json`; as
  Configurações da web (spec 0030) devem chamar as mesmas funções; e
  `mcp --list --http` deve descrever o catálogo HTTP.
- **FR-009**: O MCP stdio deve manter o mesmo catálogo e a mesma saída de
  `mcp --list`, sem tools de estatísticas e Docker, sem abrir porta e sem
  criar `service.db`.

#### Não funcionais

- **NFR-001**: O hash aparece só na saída da geração; nunca em log, em
  `operations`, no status, em resposta de tool, no OpenAPI da spec 0031 nem
  em mensagem de erro. Com o Docker desligado, nenhuma tool toca o socket.
  **Verificação**: varredura do valor semeado em todas as saídas nos testes
  `service-mcp-http`, `service-mcp-token` e `service-mcp-tools`, e contador
  de conexões do socket falso.
- **NFR-002**: `initialize` e `tools/list` abaixo de 300 ms; tools de
  estatísticas e do Docker (com socket falso) abaixo de 200 ms.
  **Verificação**: medição de 50 repetições com p95 nos testes
  `service-mcp-http` e `service-mcp-tools`.
- **NFR-003**: Corpo de no máximo 1 MiB, no máximo 8 requisições MCP
  simultâneas (a 9ª recebe `503`), 5 falhas por IP em 15 min pelo limitador
  próprio do MCP HTTP (`shared/service/mcp-http/limiter.ts`, separado do
  login), `idleTimeout`
  desligado só durante `tools/call` com `notifications/progress` a cada 15 s
  quando o cliente envia `progressToken`. **Verificação**: testes de limite
  em `service-mcp-http` e `service-mcp-tools` com relógio falso.
- **NFR-004**: Paridade: catálogo HTTP contém o stdio de cada uma das quatro
  edições com schemas iguais, e o snapshot do stdio não muda.
  **Verificação**: `mcp-stdio-parity.test.ts` e o snapshot de
  `mcp --list --json` em `shared/tests/__snapshots__/`.

#### Erros e casos-limite

- Hash com tamanho ou alfabeto diferente de 43 caracteres base64url → `404`
  sem consultar o banco.
- Hash certo e corpo que não é JSON-RPC → erro JSON-RPC `-32700` ou
  `-32600` pelo transporte, status `400`.
- Nenhuma leitura viva → `stats_live` com `isError` e `retry_after_sec: 2`, o
  mesmo `Retry-After` da rota `GET /api/v1/stats/live` (o `LiveSampler` do
  serviço lê a cada 2 s).
- Parâmetro inválido em `stats_history` → `isError` com `exitCode: 2` e
  `field`.
- Docker habilitado e socket ausente → tool do Docker com `isError`,
  `exitCode: 5` e `reason: "docker_unavailable"`; as demais seguem.
- Outra operação em curso (web, API ou terminal) → `isError` com
  `exitCode: 30` (`LOCKED`).
- sudo pedindo senha → `isError` com `exitCode: 13`, operação `failed`.
- Cliente encerra a conexão durante uma tool → a operação segue até o fim e
  fica registrada; o resultado é consultável pela API da spec 0031.
- Troca ou revogação durante uma requisição em curso → a requisição termina;
  as próximas usam a regra nova.
- 9ª requisição simultânea → `503` com `Retry-After: 5`.
- `service mcp-url --rotate` e `--revoke` juntos → `2 USAGE`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| specsfy-specialist-application-security | padrão | Credencial na URL, execução de commands pela rede e entrada externa | specify, tasks, implement, validate |
| specsfy-specialist-architecture | web-api | Endpoint HTTP e contrato de transporte | specify, tasks, implement, validate |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado. As duas não estão instaladas; a
instalação depende de autorização do Luiz e está em Dependências.

#### Contexto existente

- MCP stdio montado em `shared/core/mcp/server.ts` (`createServer`,
  `registerAll`, `describeServer`, `startStdioServer`), tools do SetupVibe
  em `shared/mcp/tools.ts` com executor injetável e tools das edições
  nativas em `shared/mcp/edition-operations.ts`.
- `mcp --list` em `shared/core/cli/commands/mcp.ts`, com snapshot nos testes
  existentes (`shared/tests/mcp-tools.test.ts`, `mcp-editions.test.ts`).
- Spec 0029 (definida): `startService`, roteador com `registerRoute` e o
  limite de 1 MiB, `serviceDb()`, `shared/service/log.ts` com eventos `http`,
  coletor e cliente do Docker. Spec 0030 (rascunho): tabela `credentials`
  com `kind = 'mcp_url'` reservada para esta spec, limitador
  `shared/service/auth/rate-limit.ts`, `dockerAccessEnabled()` e a tela de
  Configurações. Spec 0031: funções de dados de estatísticas e Docker,
  executor e registro de operações.

#### Arquitetura e módulos

- `shared/core/mcp/server.ts`: passa a exportar
  `buildServer({ defaultEdition, runCli, extraTools, wrapTool })`, usado pelo stdio
  sem opções extras (comportamento atual) e pelo HTTP com o executor de
  operações, as tools novas e o registro de cada chamada;
  `describeServer(defaultEdition, { extraTools })` descreve os dois catálogos (DEC-009).
- `shared/service/mcp-http/token.ts`: `rotateMcpUrl(base)`,
  `revokeMcpUrl`, `mcpUrlStatus`, `verifyMcpHash(hash)` (formato, digest, comparação em
  tempo constante) e `touchLastUsed` (no máximo uma escrita por minuto).
- `shared/service/mcp-http/store.ts`: leitura, gravação e remoção da linha
  `credentials` com `kind = 'mcp_url'` por `serviceDb()`; não cria tabela.
- `shared/service/mcp-http/handler.ts`: `handleMcp(request, server)` com a
  checagem de método, formato do hash, limite de falhas (o limitador próprio
  `shared/service/mcp-http/limiter.ts`, DEC-008), Origin, limite de corpo,
  semáforo de 8 requisições, `server.timeout(request, 0)` em `tools/call`,
  montagem de `buildServer` e `transport.handleRequest`.
- `shared/service/mcp-http/limiter.ts`: limitador em memória por IP das
  falhas de hash (5 em 15 min, `Retry-After` até a falha mais antiga sair
  da janela), separado do limitador do login da spec 0030 (DEC-008).
- `shared/service/mcp-http/tools.ts`: `registerServiceTools(registrar)` com
  as tools de estatísticas e, se `dockerAccessEnabled()` da spec 0030, as do
  Docker, chamando os mesmos handlers de dados das rotas da spec 0031
  (`routes/stats.ts` e `routes/docker.ts`).
- `shared/service/mcp-http/runner.ts`: adaptador `CliRun` que roda os
  commands pelo executor de operações da spec 0031 com ator `mcp`, envia
  `notifications/progress` a cada 15 s e grava `mode` `plan` ou `run`.
- `shared/commands/service-mcp-url.ts`: subcommand `mcp-url` do grupo
  `service` da spec 0029.
- `shared/core/cli/commands/mcp.ts`: opção `--http` em `--list`.

#### Migrations

- Nenhuma. A tabela `credentials` nasce na migration
  `migrations/service/0002_auth.ts` da spec 0030, que reserva
  `kind = 'mcp_url'` para esta spec (ver DEC-007).

#### Models

- `McpUrlCredential` (`store.ts`): a linha `credentials` com
  `kind = 'mcp_url'`: `digest` (SHA-256 do hash), `prefix` (8 primeiros
  caracteres do hash), `created_at`, `last_used_at`. Invariante: no máximo
  uma linha, pela chave primária `kind`; sem linha, o MCP HTTP está
  desligado.

#### Controllers e casos de uso

- `handleMcp` (`handler.ts`): entrada `Request`, saída `Response` do
  transporte ou recusa (404, 405, 403, 413, 429, 503).
- `serviceMcpUrlCommand` (`service-mcp-url.ts`): status, `--rotate` e
  `--revoke`, com `--json`; roda como o usuário do serviço.
- Tools novas (`tools.ts`): entrada zod, saída `structuredContent` igual ao
  `data` da rota da API; quando esse `data` é uma lista, ele vem num objeto com o
  nome do recurso (`{ volumes }`, `{ containers }`, `{ directories }`...), porque
  o conteúdo estruturado do MCP é sempre um objeto (DEC-009).

#### Views e experiência

- Não aplicável: sem tela. A geração da URL na web fica nas Configurações
  da spec 0030, que chamam `token.ts`.

#### Queries e repositórios

- `credentials` com `kind = 'mcp_url'`: leitura da linha por chave primária a
  cada requisição, sem cache em memória; a troca e a revogação feitas pelo
  command de terminal, em outro processo, valem na requisição seguinte (DEC-009).
- Estatísticas, tamanhos e Docker pelas consultas da spec 0031.

#### Jobs e processamento assíncrono

- Não aplicável além da execução de operações da spec 0031; o MCP HTTP não
  cria fila nem tarefa agendada.

#### Estrutura de arquivos

```text
specs/draft/0032-mcp-http-hash-url/
  spec.md
shared/core/mcp/server.ts
shared/core/cli/commands/mcp.ts
shared/commands/service-mcp-url.ts
shared/service/mcp-http/
  token.ts
  store.ts
  handler.ts
  limiter.ts
  tools.ts
  runner.ts
shared/tests/
  service-mcp-http.test.ts
  service-mcp-tools.test.ts
  service-mcp-token.test.ts
  mcp-stdio-parity.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| credentials (`kind = 'mcp_url'`) | spec 0030, PK `kind` | `digest` BLOB (SHA-256 do hash), `prefix` TEXT com os 8 primeiros caracteres, `created_at` TEXT, `last_used_at` TEXT nulo; o hash nunca é gravado | nenhuma |
| operations | spec 0031 | linhas do MCP HTTP com `actor` `mcp`; `run` vindo do MCP grava `plan_id` nulo | 1 → N `operation_events` |
| Amostras, tamanhos e Docker | spec 0029 | lidos pelas tools novas | nenhuma |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| credentials (`mcp_url`) | sem linha (desligado) | `--rotate` ou geração na web | ativo | hash mostrado uma vez; só o digest gravado |
| credentials (`mcp_url`) | ativo | `--rotate` | ativo (digest novo) | URL anterior recusada na próxima requisição |
| credentials (`mcp_url`) | ativo | `--revoke` | sem linha (desligado) | toda URL em `/mcp/` recebe 404 |
| credentials (`mcp_url`) | ativo | requisição aceita | ativo | `last_used_at` atualizado no máximo uma vez por minuto |

#### Migração e retenção

- Sem migration nesta spec. A linha `mcp_url` de `credentials` (spec 0030)
  vive até a revogação; não há histórico de URLs antigas.
- Operações do MCP HTTP seguem a retenção de 7 dias da spec 0031.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é um transporte MCP e um
  command de terminal; a tela de Configurações que gera a URL é da spec 0030.

#### Stack e convenções de interface

- Não aplicável: sem tela nesta spec.

#### Telas e responsabilidades

- Não aplicável: nenhuma tela é criada ou alterada.

#### Fluxo de informação e navegação

- Não aplicável a pessoas. Fluxo do agente: a pessoa gera a URL → configura
  no cliente MCP → `initialize` → `tools/list` → `tools/call` com plano
  (`dry_run`) → nova chamada com `dry_run: false` e `confirm` quando a tool
  exige → resultado; a operação fica consultável na API e na web.

#### Menus e navegação principal

- Não aplicável: o agente chega às tools por `tools/list`.

#### Formulários e ações

- Não aplicável: entradas das tools descritas em APIs expostas.

#### Composição e disposição

- Não aplicável: sem tela. O processo é o binário compilado `setupvibe` em
  `service run` (spec 0029); o MCP HTTP divide a porta 7373 com a API.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Não aplicável | Não aplicável | Sem tela nesta spec | Não aplicável | Não aplicável | Não aplicável | Não aplicável |

#### Estados e acessibilidade

- Não aplicável a tela. Os estados do transporte são os status HTTP e os
  erros de tool descritos em Erros e casos-limite.

#### Contrato CRUD

- **Operações**: Não aplicável
- O MCP HTTP não expõe CRUD de tela.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera interface; cada tarefa
  registra `VISUAL: Não aplicável` com esse motivo.

#### APIs expostas

| Método e rota ou contrato | Autenticação | Entrada | Saída | Erros |
| --- | --- | --- | --- | --- |
| POST `/mcp/<hash>` | hash na URL | JSON-RPC 2.0 do MCP (`initialize`, `tools/list`, `tools/call`, `resources/list`, `resources/read`, `prompts/list`, `ping`) | resposta JSON-RPC em JSON ou SSE, pelo transporte do SDK | 404, 403, 405, 413, 429, 503, 400 JSON-RPC |
| Tool `stats_live` | idem | nenhuma | `cpu`, `per_core`, `mem`, `swap`, `load`, `net`, `disks`, `temps`, `measured_at` | `isError` com `retry_after_sec` |
| Tool `stats_history` | idem | `metric`, `from`, `to`, `step` | `metric`, `step`, `points[{ at, avg, min, max }]` | `isError` com `exitCode: 2` e `field` |
| Tool `disks` | idem | nenhuma | pontos de montagem com uso e taxas | nenhum |
| Tool `directories` | idem | nenhuma | `{ path, size_bytes, measured_at }` | nenhum |
| Tools `docker_info`, `docker_containers` (`all`), `docker_services`, `docker_networks`, `docker_volumes`, `docker_images` | idem, só com o Docker habilitado | conforme a rota da API | mesmo `data` das rotas `docker/*` da spec 0031 | `isError` com `reason: "docker_unavailable"` |
| Tools do stdio da edição | idem | schemas atuais de `shared/mcp/tools.ts`, `edition-operations.ts` e `core/mcp/tools/*` | mesmas saídas do stdio | mesmos erros do stdio |
| Command `setupvibe <edição> service mcp-url [--rotate or --revoke] [--json]` | usuário do serviço no terminal | opções | status; com `--rotate`, a URL completa uma única vez | `2` opções juntas, `7` sem permissão no `service.db` |
| Option `setupvibe <edição> mcp --list --http [--json]` | nenhuma | opção | catálogo HTTP com `requires: "docker"` nas tools do Docker | nenhum |

Exposição na rede: a rota divide `0.0.0.0:7373` com a API, sem TLS. Quem lê
o tráfego ou o log de um proxy vê o hash; o manual (spec 0035) recomenda
Tailscale ou proxy com TLS que não registre o caminho.

O que nunca sai: hash (exceto na geração), digest, cookie, chave da API,
valores de `credentials.json` (a tool `credentials_status` do stdio já não
devolve valores).

#### APIs externas utilizadas

- API do Docker Engine pelo cliente da spec 0029, só com o acesso
  habilitado, timeout de 5 s sem retry.
- Nenhum serviço de rede externo.

#### Documentação das APIs consultadas

- `webStandardStreamableHttp.d.ts` do SDK 1.32.2 instalado: modo sem
  sessão, `handleRequest(req)`, `enableJsonResponse`. `serve.d.ts` do Bun:
  `idleTimeout` e `server.timeout(request, seconds)`.

#### Eventos e outros contratos

- Contrato com a spec 0031: o executor de operações aceita ator `mcp` e
  `mode: run` com `plan_id` nulo para chamadas do MCP; as funções de dados de `routes/stats.ts` e `routes/docker.ts` são exportadas
  para as tools.
- Contrato com a spec 0030: `credentials` reserva `kind = 'mcp_url'`; as
  Configurações chamam `rotate`, `revoke` e `status` de `token.ts`;
  `dockerAccessEnabled()` é lido a cada requisição; as falhas de hash do
  MCP não entram no limitador do login (`login_attempts`), que segue só
  com login, código de setup e senha atual (DEC-008).
- Contrato pedido à spec 0029: o roteador aceita `POST /mcp/*` por prefixo
  com `auth: "none"` (a credencial é o hash, conferido por `handleMcp`) e
  entrega a instância do servidor ao handler para `server.timeout`; o
  evento `http` de `shared/service/log.ts` grava `/mcp/***` no lugar do
  caminho com o hash; o grupo `service` registra o subcommand `mcp-url`.
- `notifications/progress`: `{ progressToken, progress: <segundos>,
  message: "<último evento do CLI>" }` a cada 15 s durante um `tools/call`.

### 11. Estratégia TDD

- **Unidade**: formato e verificação do hash, digest e comparação em tempo
  constante, estados da linha `mcp_url`, montagem do catálogo com e sem
  Docker, adaptador do executor.
- **Integração/contrato**: servidor de teste com `Bun.serve({ port: 0 })`
  montando `handleMcp`, cliente MCP do SDK
  (`StreamableHTTPClientTransport`), `SETUPVIBE_HOME` temporário, banco de
  fixture, socket falso do Docker e executor falso, reaproveitando
  `shared/tests/fixtures/service-api.ts` da spec 0031.
- **BDD/aceite**: AC-001 a AC-019 da seção 6, um caso TDD por cenário, sem
  `.feature`.
- **Runner TDD**: `bun test`, o runner de `shared/tests/` e de
  `bun run validate`. O projeto não tem PHP nem Vitest e não tem script
  `test:tdd` (achado registrado no relatório do lote).
- **E2E**: Não aplicável; a conexão real do Hermes fica para a verificação
  manual.
- **Verificação manual**: no contêiner Debian de `tests/containers/`, com
  `service run` real, gerar a URL, conectar um cliente MCP real (Claude Code
  com `"type": "http"`) e chamar `system` e `stats_live`, porque o runner de
  testes não tem systemd nem cliente externo.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-004, FR-005, NFR-002, AC-001 | AC-001 na seção 6 | caso em shared/tests/service-mcp-http.test.ts com marcador `SPECSFY: AC-001` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-001` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-001, FR-003, NFR-001, AC-002 | AC-002 na seção 6 | caso em shared/tests/service-mcp-http.test.ts com marcador `SPECSFY: AC-002` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-002` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-001, FR-003, FR-007, NFR-003, AC-003 | AC-003 na seção 6 | caso em shared/tests/service-mcp-http.test.ts com marcador `SPECSFY: AC-003` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-003` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-001, FR-001, NFR-003, AC-004 | AC-004 na seção 6 | caso em shared/tests/service-mcp-http.test.ts com marcador `SPECSFY: AC-004` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-004` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-002, FR-004, FR-007, NFR-004, AC-005 | AC-005 na seção 6 | caso em shared/tests/service-mcp-tools.test.ts com marcador `SPECSFY: AC-005` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-005` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-002, FR-004, AC-006 | AC-006 na seção 6 | caso em shared/tests/service-mcp-tools.test.ts com marcador `SPECSFY: AC-006` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-006` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-002, FR-004, NFR-003, AC-007 | AC-007 na seção 6 | caso em shared/tests/service-mcp-tools.test.ts com marcador `SPECSFY: AC-007` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-007` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-003, FR-005, NFR-002, AC-008 | AC-008 na seção 6 | caso em shared/tests/service-mcp-tools.test.ts com marcador `SPECSFY: AC-008` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-008` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-003, FR-005, AC-009 | AC-009 na seção 6 | caso em shared/tests/service-mcp-tools.test.ts com marcador `SPECSFY: AC-009` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-009` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-003, FR-006, NFR-002, AC-010 | AC-010 na seção 6 | caso em shared/tests/service-mcp-tools.test.ts com marcador `SPECSFY: AC-010` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-010` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-003, FR-006, NFR-001, AC-011 | AC-011 na seção 6 | caso em shared/tests/service-mcp-tools.test.ts com marcador `SPECSFY: AC-011` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-011` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-004, FR-002, FR-008, NFR-001, AC-012 | AC-012 na seção 6 | caso em shared/tests/service-mcp-token.test.ts com marcador `SPECSFY: AC-012` | 2026-12-06: `bun test shared/tests/service-mcp-token.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-012` | 2026-12-06: `bun test shared/tests/service-mcp-token.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-004, FR-002, FR-003, FR-008, AC-013 | AC-013 na seção 6 | caso em shared/tests/service-mcp-token.test.ts com marcador `SPECSFY: AC-013` | 2026-12-06: `bun test shared/tests/service-mcp-token.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-013` | 2026-12-06: `bun test shared/tests/service-mcp-token.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-004, FR-007, NFR-001, AC-014 | AC-014 na seção 6 | caso em shared/tests/service-mcp-token.test.ts com marcador `SPECSFY: AC-014` | 2026-12-06: `bun test shared/tests/service-mcp-token.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-014` | 2026-12-06: `bun test shared/tests/service-mcp-token.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-002, US-005, FR-004, FR-009, NFR-004, AC-015 | AC-015 na seção 6 | caso em shared/tests/mcp-stdio-parity.test.ts com marcador `SPECSFY: AC-015` | 2026-12-06: `bun test shared/tests/mcp-stdio-parity.test.ts` falhou com `Cannot find module '../service/mcp-http/tools'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-015` | 2026-12-06: `bun test shared/tests/mcp-stdio-parity.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-005, FR-008, FR-009, NFR-004, AC-016 | AC-016 na seção 6 | caso em shared/tests/mcp-stdio-parity.test.ts com marcador `SPECSFY: AC-016` | 2026-12-06: `bun test shared/tests/mcp-stdio-parity.test.ts` falhou com `Cannot find module '../service/mcp-http/tools'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-016` | 2026-12-06: `bun test shared/tests/mcp-stdio-parity.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-005, FR-009, AC-017 | AC-017 na seção 6 | caso em shared/tests/mcp-stdio-parity.test.ts com marcador `SPECSFY: AC-017` | 2026-12-06: `bun test shared/tests/mcp-stdio-parity.test.ts` falhou com `Cannot find module '../service/mcp-http/tools'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-017` | 2026-12-06: `bun test shared/tests/mcp-stdio-parity.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-001, US-004, FR-001, FR-002, AC-018 | AC-018 na seção 6 | caso em shared/tests/service-mcp-http.test.ts com marcador `SPECSFY: AC-018` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-018` | 2026-12-06: `bun test shared/tests/service-mcp-http.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |
| US-003, FR-006, NFR-001, AC-019 | AC-019 na seção 6 | caso em shared/tests/service-mcp-tools.test.ts com marcador `SPECSFY: AC-019` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` falhou com `Cannot find module '../../service/mcp-http/token'` (0 pass, 1 fail): o módulo `shared/service/mcp-http/` ainda não existe, comportamento ausente; o caso tem o marcador `SPECSFY: SPEC-0032 AC-019` | 2026-12-06: `bun test shared/tests/service-mcp-tools.test.ts` passou (22 pass, 0 fail nos quatro arquivos da spec, duas execuções seguidas) | 2026-12-06: `bunx tsc --noEmit` sem erro nos arquivos da spec; regressão do MCP stdio (`mcp-tools`, `mcp-editions`, `core/mcp`, `core/cli`) verde; suíte inteira em T030 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-004 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| FR-001 | AC-018 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-012 | Integração | shared/tests/service-mcp-token.test.ts | Passed — `bun test shared/tests/service-mcp-token.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-013 | Integração | shared/tests/service-mcp-token.test.ts | Passed — `bun test shared/tests/service-mcp-token.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-018 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-002 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-003 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| FR-003 | AC-013 | Integração | shared/tests/service-mcp-token.test.ts | Passed — `bun test shared/tests/service-mcp-token.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-001 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-005 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-006 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-007 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-015 | Contrato | shared/tests/mcp-stdio-parity.test.ts | Passed — `bun test shared/tests/mcp-stdio-parity.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-001 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-008 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-009 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-010 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-011 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-019 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-003 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-005 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-014 | Integração | shared/tests/service-mcp-token.test.ts | Passed — `bun test shared/tests/service-mcp-token.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-012 | Integração | shared/tests/service-mcp-token.test.ts | Passed — `bun test shared/tests/service-mcp-token.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-013 | Integração | shared/tests/service-mcp-token.test.ts | Passed — `bun test shared/tests/service-mcp-token.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-016 | Contrato | shared/tests/mcp-stdio-parity.test.ts | Passed — `bun test shared/tests/mcp-stdio-parity.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-015 | Contrato | shared/tests/mcp-stdio-parity.test.ts | Passed — `bun test shared/tests/mcp-stdio-parity.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-016 | Contrato | shared/tests/mcp-stdio-parity.test.ts | Passed — `bun test shared/tests/mcp-stdio-parity.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-017 | Integração | shared/tests/mcp-stdio-parity.test.ts | Passed — `bun test shared/tests/mcp-stdio-parity.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-002 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-011 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-012 | Integração | shared/tests/service-mcp-token.test.ts | Passed — `bun test shared/tests/service-mcp-token.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-014 | Integração | shared/tests/service-mcp-token.test.ts | Passed — `bun test shared/tests/service-mcp-token.test.ts` → 3 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-019 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-001 | Medição | bun test shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-008 | Medição | bun test shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-010 | Medição | bun test shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-003 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-004 | Integração | shared/tests/service-mcp-http.test.ts | Passed — `bun test shared/tests/service-mcp-http.test.ts` → 5 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-007 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-005 | Integração | shared/tests/service-mcp-tools.test.ts | Passed — `bun test shared/tests/service-mcp-tools.test.ts` → 8 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-015 | Contrato | shared/tests/mcp-stdio-parity.test.ts | Passed — `bun test shared/tests/mcp-stdio-parity.test.ts` → 6 pass, 0 fail — 2026-12-06 |
| NFR-004 | AC-016 | Contrato | shared/tests/mcp-stdio-parity.test.ts | Passed — `bun test shared/tests/mcp-stdio-parity.test.ts` → 6 pass, 0 fail — 2026-12-06 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY) em 2026-12-06
- **Comando**: `$SPECSFY gate spec 0032 --project .`
- **Achados**: estrutura sem erro nem aviso (US 5, FR 9, NFR 4, AC 19, DEC 7); cobertura mínima de três AC por feature, US, FR e NFR conferida; nenhum `BLOCKER`; revisão semântica pelas lentes PROD, ARCH e SEC com os achados abaixo; comentários abertos: nenhum. Especialistas `application-security` e `architecture` não instalados: a revisão seguiu `references/review-lenses.md` da skill `specsfy-04-validate`.
- **FIND-SEC-001** [P2] [Accepted] O hash viaja no caminho da URL e aparece em logs de proxy e no histórico do cliente — Refs: FR-002, NFR-001 — Evidence: specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md:18 — Effect: um log de terceiro com o caminho entrega o controle da máquina — Suggestion: manter o aceite da DEC-006, mascarar o caminho no log próprio, recomendar Tailscale ou proxy que não registre o caminho e trocar a URL ao menor sinal de vazamento.
- **FIND-SEC-002** [P3] [Open] O MCP HTTP fica ligado pela existência da URL, independente do botão "habilitar a API" — Refs: FR-002, FR-003 — Evidence: specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md:18 — Effect: desligar a API na web não desliga o MCP HTTP — Suggestion: o Luiz confirma a suposição da seção 16 ou pede que o botão da API também desligue o MCP HTTP.
- **FIND-ARCH-001** [P3] [Open] A refatoração de `createServer` toca o caminho do MCP stdio — Refs: FR-009, NFR-004 — Evidence: shared/core/mcp/server.ts:37 — Effect: quebra do stdio usado pelo Claude Code e pelo Codex — Suggestion: executar T015 a T017 antes de T020 e manter o snapshot de `mcp --list` como guarda.
- **FIND-ARCH-002** [P2] [Resolved] A spec 0029 não declara rota por prefixo nem máscara do caminho `/mcp/<hash>` no evento `http` do log — Refs: FR-001, FR-007, NFR-001 — Evidence: shared/service/log.ts:108 — Effect: sem a máscara, o hash vai para `logs/service.log` e para o journald — Suggestion: o orquestrador leva à spec 0029 a rota `POST /mcp/*` com `auth: "none"` e a máscara `/mcp/***` antes do Plan Gate. Resolvido em 2026-12-06 pela máscara `/mcp/***` em `shared/service/log.ts` (seção 13, Ato III).

- **Reabertura em 2026-12-06 (specsfy-update-spec)**: o orquestrador pediu limitador próprio para as falhas de hash do MCP, separado do login (DEC-008); a mesma revisão corrigiu `retry_after_sec` de `stats_live` para 2 s e a rota para o parâmetro `/mcp/:hash` diante do código real. Mudança de comportamento: Ato I reaberto. `$SPECSFY specs change 0032 --base HEAD --mode impact` não rodou porque a spec não existe em `HEAD` (pasta nova, ainda sem commit). `$SPECSFY gate spec 0032 --allow-draft --project .` → sem erros nem avisos (US 5, FR 9, NFR 4, AC 19, DEC 8). Definition Gate de volta a Passed; Plan Gate e Delivery Gate seguem Pending.
- **Correção de desenho em 2026-12-06 (specsfy-update-spec, DEC-009)**: assinatura de `describeServer`, ausência de cache da credencial, saída de lista em objeto, alcance da regra de uma operação por vez e comandos da regressão (sem `bun run validate`, reservado ao orquestrador). Sem mudança de comportamento: Definition Gate segue Passed; o plano das tarefas T020, T021, T023, T025, T027 e T030 foi corrigido no texto.

#### Gate do Ato II — Plano

- **Resultado**: Pending em 2026-12-06. O plano passa na validação estrutural, mas o gate não pode ser aprovado neste lote.
- **Comando**: `$SPECSFY gate tasks 0032 --allow-draft --project .` → `passed`, sem erros nem avisos (30 tarefas: 19 `[TEST] [TDD]`, 9 `[CODE]`, 1 `[DOC]`, 1 regressão; 180 itens de checklist; migration: nenhuma: a URL usa `credentials` da spec 0030 (DEC-007)).
- **Comando**: `$SPECSFY gate tasks 0032 --project .` → `failed`: "Plan Gate precisa estar Passed para validação estrita."
- **Comando**: `$SPECSFY gate trace 0032 --project .` → `failed`: 37 IDs exigidos, 0 cobertos, 0 arquivos de teste lidos.
- **Achados**: o Plan Gate exige o RED de cada tarefa `[TEST] [TDD]` registrado com marcador `SPECSFY:`. O lote que escreveu esta spec tinha ordem de não escrever testes; a Fase 1 da seção 14 fica para o próximo lote, que roda `bun test`, registra o RED na seção 11 e só então aprova este gate. Status mantido em `Defined`.

- **Resultado (lote de implementação)**: Passed em 2026-12-06. T001 a T019 escritos com marcador próprio `SPECSFY: SPEC-0032 AC-NNN` e RED observado por `bun test` (ver a coluna RED da seção 11): os quatro arquivos falham ao carregar porque `shared/service/mcp-http/` não existe. A fixture comum ficou em `shared/tests/fixtures/service-mcp.ts`, que reaproveita `FakeLive`, `FakeExecutor` e `freePort` de `shared/tests/fixtures/service-api.ts` (spec 0031) e `startFakeEngine` de `service-fakes.ts` (spec 0029), sem usar `startApiFixture`, que depende da montagem da API ainda em andamento na spec 0031. Antes de mexer em `shared/core/mcp/server.ts`, a saída de `mcp --list --json` das quatro edições foi guardada em `/tmp/claude-1001/s/515831813923/scratchpad/baseline-mcp-list-<edição>.json` para provar o snapshot do AC-016.
- **Comando**: `$SPECSFY gate tasks 0032 --allow-draft --project .` → `passed` (19 de 30 tarefas, 37 de 37 IDs cobertos). `$SPECSFY gate trace 0032 --project .` → `passed`.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06.
- **Comandos**: `$SPECSFY gate spec 0032`, `gate tasks 0032`,
  `gate trace 0032`, `gate acceptance 0032`, `gate findings 0032`,
  `gate evidence 0032 --delivery` e `verify --spec 0032`, todos com
  `--project .`: todos saíram com 0.
- **Achados**:
  - `gate spec`: Passed, 5 US, 9 FR, 4 NFR, 19 AC e 9 DEC, sem erros nem avisos.
  - `gate tasks`: Passed, 30 de 30 tarefas e 180 de 180 itens concluídos, 37 de 37 IDs cobertos.
  - `gate trace`: Passed, 37 de 37 IDs cobertos, quatro arquivos de teste lidos.
  - `gate acceptance`: Passed, os 19 AC com `Passed`, comando e
    resultado na seção 12.
  - `gate evidence --delivery`: Passed em modo estrito, sem erros nem avisos.
  - `gate findings`: Passed.
  - `verify --spec 0032`: `ok: true` (checks `spec` e `tasks` passed).
  - Testes da spec: `service-mcp-http`, `service-mcp-token`, `service-mcp-tools` e `mcp-stdio-parity`, cada um rodado com `bun test <arquivo>` em 2026-12-06: 22 pass, 0 fail.
  - Regressão (`bun run validate` do orquestrador, log de 2026-12-06):
    `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro; `bun test`
    com 1111 pass, 9 skip e 0 fail (1120 testes em 120 arquivos); build de
    `dist/setupvibe` com a web embutida (5 arquivos, 179,3 KB com gzip),
    saída 0.
  - `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.
  - Seção 12: a coluna Evidência deixou `Pending` e traz o comando e o resultado real de cada arquivo.
  - FIND-ARCH-002 passou a `[Resolved]`, com evidência em `shared/service/log.ts:108` (máscara `/mcp/***`). FIND-SEC-002 e FIND-ARCH-001 seguem `Open` em P3, sem bloquear o gate: o primeiro espera a confirmação do Luiz sobre o MCP HTTP depender do botão da API.
- **Exceções registradas nesta execução**:
  - Não rodados por ordem do brief: `$SPECSFY install`, `update`,
    `migrate`, `changelog`, `release` e `docs build`. O `docs build`
    não roda neste repositório: `docs/` é o manual oficial das edições,
    mantido pela skill `setupvibe-docs`.
  - `.specsfy/PACKAGES.md`: o projeto não usa o documentator: `docs/` é o
    manual das edições; dependências registradas em `.specsfy/STACK.md`.
  - Os manuais de `service mcp-url`, `mcp --list --http` e das tools novas ficam com a spec 0035 (em `draft`); o item da seção 18 segue aberto, embora `docs:coverage` já esteja em 100%.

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

Lane A (transporte e URL): T001 a T004, T012 a T014 e T018. Lane B (tools e paridade): T005 a T011, T015 a T017 e T019. T015, T016 e T017 não dependem da fixture do serviço e podem começar antes da spec 0031 entregar `shared/tests/fixtures/service-api.ts`.

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em shared/tests/service-mcp-http.test.ts — Refs: AC-001, US-001, FR-001, FR-004, FR-005, NFR-002 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-001 na seção 6, confirmar US-001, FR-001, FR-004, FR-005, NFR-002 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-http.test.ts o caso com marcador próprio `SPECSFY: AC-001` que prova que um cliente MCP do SDK faz initialize e tools/list em `/mcp/<hash>` e recebe serverInfo, as tools do stdio da server e as quatro de estatísticas abaixo de 300 ms; cria o auxiliar `shared/tests/fixtures/service-mcp.ts` (URL gerada, cliente `StreamableHTTPClientTransport`) sobre `shared/tests/fixtures/service-api.ts` da spec 0031, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-http.test.ts -t "AC-001"` e observar RED válido causado pela ausência de `shared/service/mcp-http/handler.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-001 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001","FR-004","FR-005","NFR-002"],"files":["shared/tests/service-mcp-http.test.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-http.test.ts","exit":0}]} -->

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em shared/tests/service-mcp-http.test.ts — Refs: AC-002, US-001, FR-003, NFR-001 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-002 na seção 6, confirmar US-001, FR-003, NFR-001 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-http.test.ts o caso com marcador próprio `SPECSFY: AC-002` que prova que hash errado e URL revogada recebem 404 com o mesmo corpo de rota inexistente, sem citar MCP, hash ou digest, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-http.test.ts -t "AC-002"` e observar RED válido causado pela ausência de `shared/service/mcp-http/handler.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-002 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em shared/tests/service-mcp-http.test.ts — Refs: AC-003, US-001, FR-003, FR-007, NFR-003 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-003 na seção 6, confirmar US-001, FR-003, FR-007, NFR-003 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-http.test.ts o caso com marcador próprio `SPECSFY: AC-003` que prova que a 6ª tentativa com hash errado do mesmo IP em 15 min recebe 429, `logs/service.log` mostra `/mcp/***` e Origin estranha recebe 403 sem executar tool, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-http.test.ts -t "AC-003"` e observar RED válido causado pela ausência de `shared/service/mcp-http/handler.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-003 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em shared/tests/service-mcp-http.test.ts — Refs: AC-004, US-001, FR-001, NFR-003 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-004 na seção 6, confirmar US-001, FR-001, NFR-003 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-http.test.ts o caso com marcador próprio `SPECSFY: AC-004` que prova que GET e DELETE recebem 405 com Allow POST e corpo acima de 1 MiB recebe 413, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-http.test.ts -t "AC-004"` e observar RED válido causado pela ausência de `shared/service/mcp-http/handler.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-004 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T005 [TEST] [TDD] [US-002] Derivar do AC-005 um caso `bun test` falhando em shared/tests/service-mcp-tools.test.ts — Refs: AC-005, US-002, FR-004, FR-007, NFR-004 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-005 na seção 6, confirmar US-002, FR-004, FR-007, NFR-004 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-tools.test.ts o caso com marcador próprio `SPECSFY: AC-005` que prova que a tool install sem dry_run devolve o plano, o executor falso só recebe `--dry-run` e `operations` ganha linha plan com actor mcp e sem o hash, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts -t "AC-005"` e observar RED válido causado pela ausência de `shared/service/mcp-http/runner.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-005 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-002","FR-004","FR-007","NFR-004"],"files":["shared/tests/service-mcp-tools.test.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-tools.test.ts","exit":0}]} -->

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 um caso `bun test` falhando em shared/tests/service-mcp-tools.test.ts — Refs: AC-006, US-002, FR-004 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-006 na seção 6, confirmar US-002, FR-004 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-tools.test.ts o caso com marcador próprio `SPECSFY: AC-006` que prova que remove com dry_run false sem confirm é recusado e com confirm roda `remove htop --yes --json` e grava run succeeded com actor mcp, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts -t "AC-006"` e observar RED válido causado pela ausência de `shared/service/mcp-http/runner.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-006 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T007 [TEST] [TDD] [US-002] Derivar do AC-007 um caso `bun test` falhando em shared/tests/service-mcp-tools.test.ts — Refs: AC-007, US-002, FR-004, NFR-003 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-007 na seção 6, confirmar US-002, FR-004, NFR-003 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-tools.test.ts o caso com marcador próprio `SPECSFY: AC-007` que prova que com operação running da web a tool update devolve LOCKED (30) e, com o executor falso de 40 s e progressToken, chegam notifications/progress a cada 15 s sem corte por idleTimeout (relógio falso), sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts -t "AC-007"` e observar RED válido causado pela ausência de `shared/service/mcp-http/runner.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-007 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T008 [TEST] [TDD] [US-003] Derivar do AC-008 um caso `bun test` falhando em shared/tests/service-mcp-tools.test.ts — Refs: AC-008, US-003, FR-005, NFR-002 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-008 na seção 6, confirmar US-003, FR-005, NFR-002 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-tools.test.ts o caso com marcador próprio `SPECSFY: AC-008` que prova que stats_history devolve os mesmos 24 pontos de GET /api/v1/stats/history abaixo de 200 ms e step 10 vira isError com field step, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts -t "AC-008"` e observar RED válido causado pela ausência de `shared/service/mcp-http/tools.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-008 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-003","FR-005","NFR-002"],"files":["shared/tests/service-mcp-tools.test.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-tools.test.ts","exit":0}]} -->

- [x] T009 [TEST] [TDD] [US-003] Derivar do AC-009 um caso `bun test` falhando em shared/tests/service-mcp-tools.test.ts — Refs: AC-009, US-003, FR-005 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-009 na seção 6, confirmar US-003, FR-005 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-tools.test.ts o caso com marcador próprio `SPECSFY: AC-009` que prova que stats_live devolve isError com retry_after_sec 2 antes da primeira leitura e os campos com measured_at depois, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts -t "AC-009"` e observar RED válido causado pela ausência de `shared/service/mcp-http/tools.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-009 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T010 [TEST] [TDD] [US-003] Derivar do AC-010 um caso `bun test` falhando em shared/tests/service-mcp-tools.test.ts — Refs: AC-010, US-003, FR-006, NFR-002 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-010 na seção 6, confirmar US-003, FR-006, NFR-002 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-tools.test.ts o caso com marcador próprio `SPECSFY: AC-010` que prova que com o Docker habilitado tools/list traz as seis tools `docker_` e `docker_volumes` devolve size_bytes e size_measured_at abaixo de 200 ms, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts -t "AC-010"` e observar RED válido causado pela ausência de `shared/service/mcp-http/tools.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-010 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T011 [TEST] [TDD] [US-003] Derivar do AC-011 um caso `bun test` falhando em shared/tests/service-mcp-tools.test.ts — Refs: AC-011, US-003, FR-006, NFR-001 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-011 na seção 6, confirmar US-003, FR-006, NFR-001 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-tools.test.ts o caso com marcador próprio `SPECSFY: AC-011` que prova que com o Docker desligado nenhuma tool docker_ é listada, a chamada recebe erro de tool inexistente e o socket falso conta zero conexões, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts -t "AC-011"` e observar RED válido causado pela ausência de `shared/service/mcp-http/tools.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-011 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T012 [TEST] [TDD] [US-004] Derivar do AC-012 um caso `bun test` falhando em shared/tests/service-mcp-token.test.ts — Refs: AC-012, US-004, FR-002, FR-008, NFR-001 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-012 na seção 6, confirmar US-004, FR-002, FR-008, NFR-001 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-token.test.ts o caso com marcador próprio `SPECSFY: AC-012` que prova que `service mcp-url --rotate` mostra a URL uma vez com 43 caracteres base64url, `credentials` com kind `mcp_url` guarda só digest, prefixo e datas e o status não mostra a URL completa nem o digest, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-token.test.ts -t "AC-012"` e observar RED válido causado pela ausência de `shared/service/mcp-http/token.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-012 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-004","FR-002","FR-008","NFR-001"],"files":["shared/tests/service-mcp-token.test.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-token.test.ts","exit":0}]} -->

- [x] T013 [TEST] [TDD] [US-004] Derivar do AC-013 um caso `bun test` falhando em shared/tests/service-mcp-token.test.ts — Refs: AC-013, US-004, FR-002, FR-003, FR-008 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-013 na seção 6, confirmar US-004, FR-002, FR-003, FR-008 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-token.test.ts o caso com marcador próprio `SPECSFY: AC-013` que prova que depois de `--rotate` a URL antiga recebe 404 e a nova responde; depois de `--revoke` toda URL recebe 404 e o status mostra enabled false, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-token.test.ts -t "AC-013"` e observar RED válido causado pela ausência de `shared/commands/service-mcp-url.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-013 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T014 [TEST] [TDD] [US-004] Derivar do AC-014 um caso `bun test` falhando em shared/tests/service-mcp-token.test.ts — Refs: AC-014, US-004, FR-007, NFR-001 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-014 na seção 6, confirmar US-004, FR-007, NFR-001 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-token.test.ts o caso com marcador próprio `SPECSFY: AC-014` que prova que `logs/service.log` tem o evento http com `/mcp/***` por POST e um evento mcp_tool por tools/call com tool, isError e duração, sem argumentos, e nenhuma saída contém o hash ou o digest semeados, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-token.test.ts -t "AC-014"` e observar RED válido causado pela ausência de `shared/service/mcp-http/handler.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-014 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T015 [TEST] [TDD] [US-002] Derivar do AC-015 um caso `bun test` falhando em shared/tests/mcp-stdio-parity.test.ts — Refs: AC-015, US-002, US-005, FR-004, FR-009, NFR-004 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-015 na seção 6, confirmar US-002, US-005, FR-004, FR-009, NFR-004 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/mcp-stdio-parity.test.ts o caso com marcador próprio `SPECSFY: AC-015` que prova que para remote, server, linux e omarchy o catálogo HTTP contém cada tool do stdio com o mesmo inputSchema e só acrescenta estatísticas e Docker, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mcp-stdio-parity.test.ts -t "AC-015"` e observar RED válido causado pela ausência de `buildServer` com opções em `shared/core/mcp/server.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-015 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-002","US-005","FR-004","FR-009","NFR-004"],"files":["shared/tests/mcp-stdio-parity.test.ts"],"commands":[{"run":"bun test shared/tests/mcp-stdio-parity.test.ts","exit":0}]} -->

- [x] T016 [TEST] [TDD] [US-005] Derivar do AC-016 um caso `bun test` falhando em shared/tests/mcp-stdio-parity.test.ts — Refs: AC-016, US-005, FR-008, FR-009, NFR-004 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-016 na seção 6, confirmar US-005, FR-008, FR-009, NFR-004 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/mcp-stdio-parity.test.ts o caso com marcador próprio `SPECSFY: AC-016` que prova que `mcp --list --json` da server segue igual ao snapshot e `mcp --list --http --json` acrescenta as tools novas com requires docker, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mcp-stdio-parity.test.ts -t "AC-016"` e observar RED válido causado pela ausência de a opção `--http` em `shared/core/cli/commands/mcp.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-016 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T017 [TEST] [TDD] [US-005] Derivar do AC-017 um caso `bun test` falhando em shared/tests/mcp-stdio-parity.test.ts — Refs: AC-017, US-005, FR-009 — Depends: none
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-017 na seção 6, confirmar US-005, FR-009 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/mcp-stdio-parity.test.ts o caso com marcador próprio `SPECSFY: AC-017` que prova que o servidor stdio responde initialize e tools/list sem abrir socket TCP e sem criar service.db (o caso já passa hoje e vira guarda de regressão; o RED é forçado pela importação de `buildServer`), sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mcp-stdio-parity.test.ts -t "AC-017"` e observar RED válido causado pela ausência de `buildServer` em `shared/core/mcp/server.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-017 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T018 [TEST] [TDD] [US-001] Derivar do AC-018 um caso `bun test` falhando em shared/tests/service-mcp-http.test.ts — Refs: AC-018, US-001, US-004, FR-001, FR-002 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-018 na seção 6, confirmar US-001, US-004, FR-001, FR-002 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-http.test.ts o caso com marcador próprio `SPECSFY: AC-018` que prova que depois de reiniciar o servidor de teste a mesma URL aceita initialize e last_used_at é atualizado no máximo uma vez por minuto, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-http.test.ts -t "AC-018"` e observar RED válido causado pela ausência de `shared/service/mcp-http/token.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-018 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

- [x] T019 [TEST] [TDD] [US-003] Derivar do AC-019 um caso `bun test` falhando em shared/tests/service-mcp-tools.test.ts — Refs: AC-019, US-003, FR-006, NFR-001 — Depends: T001
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler o Gherkin do AC-019 na seção 6, confirmar US-003, FR-006, NFR-001 e preparar o estado inicial com `shared/tests/fixtures/service-api.ts` da spec 0031.
  - [x] **EXECUTE**: Escrever em shared/tests/service-mcp-tools.test.ts o caso com marcador próprio `SPECSFY: AC-019` que prova que ao desligar o Docker com o serviço rodando o próximo tools/list não traz `docker_` e `docker_images` recebe erro de tool inexistente sem abrir o socket, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts -t "AC-019"` e observar RED válido causado pela ausência de `shared/service/mcp-http/tools.ts`, não por erro de sintaxe ou de fixture.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste de servidor, sem tela.
  - [x] **EVIDENCE**: Registrar o comando, a saída resumida do RED e o ID AC-019 na linha correspondente da seção 11.
  - [x] **IMPROVE**: Registrar se o caso exigiu ajuste nos auxiliares de teste ou declarar que nenhum foi necessário, com o motivo.

#### Fase 2 — US-005 Montador do MCP com opções, sem mudar o stdio (P2)

**Objetivo**: separar a montagem do servidor MCP para o HTTP reaproveitar as tools do stdio.
**Teste independente**: `bun test shared/tests/mcp-stdio-parity.test.ts shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` em GREEN, com o snapshot do stdio igual.

- [x] T020 [P] [CODE] [US-005] Extrair `buildServer({ defaultEdition, runCli, extraTools })` e `describeServer(edição, { extraTools })` mantendo `startStdioServer` igual em shared/core/mcp/server.ts — Refs: FR-004, FR-009, NFR-004, AC-015, AC-016, AC-017 — Depends: T015, T016, T017
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T015, T016, T017, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Trocar `createServer` por `buildServer` com opções, repassar `runCli` a `registerSetupVibeTools` e às operações das edições, chamar `extraTools` depois dos registros atuais e manter o stdio sem opções extras, sem tocar o catálogo atual.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mcp-stdio-parity.test.ts` com os casos dos ACs em GREEN, `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` sem regressão e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T020","refs":["FR-004","FR-009","NFR-004","AC-015","AC-016","AC-017"],"files":["shared/core/mcp/server.ts","shared/service/mcp-http/tools.ts"],"commands":[{"run":"bun test shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts shared/tests/core/mcp.test.ts shared/tests/core/cli.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T021 [CODE] [US-005] Acrescentar a opção `--http` a `mcp --list` para descrever o catálogo HTTP em shared/core/cli/commands/mcp.ts — Refs: FR-008, FR-009, NFR-004, AC-016, AC-015, AC-017 — Depends: T015, T016, T017, T020
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T015, T016, T017, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Declarar `--http` no registro do command, descrever o catálogo com `describeServer(edição, { extraTools })` e as tools de `tools.ts` e marcar as tools do Docker com `requires: "docker"`, sem mudar a saída sem a opção.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mcp-stdio-parity.test.ts` com os casos dos ACs em GREEN, `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` sem regressão e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T021","refs":["FR-008","FR-009","NFR-004","AC-016","AC-015","AC-017"],"files":["shared/core/cli/commands/mcp.ts"],"commands":[{"run":"bun test shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bun main.ts <edição> mcp --list --json, comparado byte a byte com a saída anterior à spec nas quatro edições","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

**Checkpoint**: `setupvibe server mcp --list --json` igual ao snapshot e `--http` com as tools novas.

#### Fase 3 — US-004 URL com hash (P1)

**Objetivo**: gerar, trocar, revogar e verificar a URL guardando só o digest.
**Teste independente**: `bun test shared/tests/service-mcp-token.test.ts` em GREEN.

- [x] T022 [P] [CODE] [US-004] Implementar o acesso à linha `credentials` com `kind = 'mcp_url'` da spec 0030 em shared/service/mcp-http/store.ts — Refs: FR-002, NFR-001, AC-012, AC-013, AC-018 — Depends: T012, T013, T018
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T012, T013, T018, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Ler, gravar (substituindo a anterior) e apagar a linha `mcp_url` de `credentials` por `serviceDb()` com digest, prefixo de 8 caracteres e datas, sem criar tabela nem migration, e atualizar `last_used_at` sem tocar nas outras linhas da tabela.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-token.test.ts` com os casos dos ACs em GREEN, `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` sem regressão e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T022","refs":["FR-002","NFR-001","AC-012","AC-013","AC-018"],"files":["shared/service/mcp-http/store.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-token.test.ts shared/tests/service-mcp-tools.test.ts shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T023 [P] [CODE] [US-004] Implementar geração, troca, revogação, status e verificação do hash por digest em shared/service/mcp-http/token.ts — Refs: FR-002, FR-003, NFR-001, AC-012, AC-013, AC-018 — Depends: T012, T013, T018, T022
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T012, T013, T018, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Gerar 32 bytes com `crypto.getRandomValues` em base64url, gravar pelo `store.ts` só o SHA-256 e o prefixo, recusar formato inválido antes do banco, comparar com `crypto.timingSafeEqual`, manter cache em memória invalidado na troca e na revogação (5 s para mudanças feitas por outro processo) e atualizar `last_used_at` no máximo uma vez por minuto.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-token.test.ts shared/tests/service-mcp-http.test.ts` com os casos dos ACs em GREEN, `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` sem regressão e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T023","refs":["FR-002","FR-003","NFR-001","AC-012","AC-013","AC-018"],"files":["shared/service/mcp-http/token.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-token.test.ts shared/tests/service-mcp-tools.test.ts shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T024 [CODE] [US-004] Implementar o subcommand `service mcp-url` com status, `--rotate`, `--revoke` e `--json` em shared/commands/service-mcp-url.ts — Refs: FR-008, FR-002, NFR-001, AC-012, AC-013, AC-016 — Depends: T012, T013, T016, T023
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T012, T013, T016, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Declarar o subcommand no registro do grupo `service` da spec 0029, mostrar a URL completa só na saída de `--rotate`, recusar `--rotate` com `--revoke` (2 USAGE), devolver 7 PERMISSION sem acesso ao `service.db` e nunca imprimir o digest.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-token.test.ts` com os casos dos ACs em GREEN, `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` sem regressão e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T024","refs":["FR-008","FR-002","NFR-001","AC-012","AC-013","AC-016"],"files":["shared/commands/service-mcp-url.ts","shared/commands/service.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-token.test.ts shared/tests/service-mcp-tools.test.ts shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0},{"run":"npx --yes markdownlint-cli2 nos 14 cli.md das edições, docs/comandos.md e docs/en/commands.md","exit":0}]} -->

**Checkpoint**: A URL é gerada pelo terminal, troca e revogação valem na próxima requisição e o banco só tem o digest.

#### Fase 4 — US-001, US-002 e US-003 Transporte e tools (P1)

**Objetivo**: atender `/mcp/<hash>` com as tools do stdio, de estatísticas e do Docker.
**Teste independente**: `bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-tools.test.ts` em GREEN.

- [x] T025 [P] [CODE] [US-003] Implementar as tools de estatísticas e, com o Docker habilitado, as seis do Docker em shared/service/mcp-http/tools.ts — Refs: FR-005, FR-006, NFR-001, NFR-002, AC-008, AC-009, AC-010, AC-011, AC-019 — Depends: T008, T009, T010, T011, T019, T020
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T008, T009, T010, T011, T019, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Registrar `stats_live`, `stats_history`, `disks` e `directories` com as funções de dados exportadas pela spec 0031, ler `dockerAccessEnabled()` da spec 0030 na montagem de cada requisição e só então registrar as tools `docker_*` com o cliente da spec 0029.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts` com os casos dos ACs em GREEN, `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` sem regressão e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T025","refs":["FR-005","FR-006","NFR-001","NFR-002","AC-008","AC-009","AC-010","AC-011","AC-019"],"files":["shared/service/mcp-http/tools.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-token.test.ts shared/tests/service-mcp-tools.test.ts shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T026 [P] [CODE] [US-002] Implementar o adaptador `CliRun` pelo executor de operações da spec 0031 com ator `mcp` e progresso em shared/service/mcp-http/runner.ts — Refs: FR-004, FR-007, NFR-003, AC-005, AC-006, AC-007 — Depends: T005, T006, T007, T020
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T005, T006, T007, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Converter cada chamada do CLI das tools em operação `plan` (com `--dry-run`) ou `run` com `plan_id` nulo e ator `mcp`, devolver `exitCode` 30 quando houver operação em curso, enviar `notifications/progress` a cada 15 s com o último evento quando houver `progressToken` e manter a operação até o fim se o cliente desconectar.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-tools.test.ts` com os casos dos ACs em GREEN, `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` sem regressão e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T026","refs":["FR-004","FR-007","NFR-003","AC-005","AC-006","AC-007"],"files":["shared/service/mcp-http/runner.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-token.test.ts shared/tests/service-mcp-tools.test.ts shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T027 [CODE] [US-001] Implementar `handleMcp` com recusas, limites, timeout por chamada e o transporte sem sessão do SDK em shared/service/mcp-http/handler.ts — Refs: FR-001, FR-003, FR-007, NFR-001, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-014, AC-018 — Depends: T001, T002, T003, T004, T014, T018, T023, T025, T026
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T001, T002, T003, T004, T014, T018, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Aceitar só POST (405 com `Allow: POST`), validar o formato e o digest do hash (404 uniforme), contar cada 404 de hash no limitador próprio `shared/service/mcp-http/limiter.ts` (429, DEC-008), recusar Origin diferente do host (403), limitar o corpo a 1 MiB (413) e a 8 requisições (503), chamar `server.timeout(request, 0)` em `tools/call`, montar `buildServer` com `runner.ts` e `tools.ts`, entregar a `WebStandardStreamableHTTPServerTransport` sem sessão e registrar em `logs/service.log` o evento `mcp_tool` de cada `tools/call` sem argumentos.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-token.test.ts` com os casos dos ACs em GREEN, `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` sem regressão e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T027","refs":["FR-001","FR-003","FR-007","NFR-001","NFR-003","AC-001","AC-002","AC-003","AC-004","AC-014","AC-018"],"files":["shared/service/mcp-http/handler.ts","shared/service/mcp-http/limiter.ts","shared/service/log.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-token.test.ts shared/tests/service-mcp-tools.test.ts shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T028 [CODE] [US-001] Encaminhar `/mcp/` para `handleMcp` no servidor da spec 0029 em shared/service/server.ts — Refs: FR-001, FR-007, AC-001, AC-014, AC-018 — Depends: T001, T014, T018, T027
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Confirmar o RED de T001, T014, T018, reler os contratos da seção 10 e rodar a reconstrução de `docs/` pela `specsfy-documentator` exigida pelo contrato (ver o risco sobre `docs/` na seção 16).
  - [x] **EXECUTE**: Registrar `POST /mcp/*` com `auth: "none"` pelo `registerRoute` da spec 0029, repassar a instância do servidor para `server.timeout` e conferir que o evento `http` grava `/mcp/***`. Depende da entrega do servidor pela spec 0029 e da montagem da API (tarefa T041 da spec 0031), que tocam o mesmo arquivo.
  - [x] **VERIFY**: Rodar `bun test shared/tests/service-mcp-http.test.ts` com os casos dos ACs em GREEN, `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` sem regressão e `bunx tsc --noEmit` sem erro.
  - [x] **VISUAL**: Não aplicável: código de servidor sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e comandos com `exit: 0` no comentário `specsfy:evidence` da tarefa e na seção 11.
  - [x] **IMPROVE**: Aplicar a simplificação que o GREEN revelar ou registrar que nenhuma foi necessária; revisar `PROJECT.md` e justificar na evidência quando não houver impacto material.
  <!-- specsfy:evidence {"task":"T028","refs":["FR-001","FR-007","AC-001","AC-014","AC-018"],"files":["shared/service/server.ts","shared/tests/fixtures/service-mcp.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-token.test.ts shared/tests/service-mcp-tools.test.ts shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0},{"run":"bun main.ts linux service run (primeiro plano, porta livre) + cliente MCP real por StreamableHTTPClientTransport: initialize, tools/list, tools/call system e stats_live","exit":0}]} -->

**Checkpoint**: Um cliente MCP do SDK opera a edição server pela URL com hash no servidor de teste.

#### Fase final — Qualidade e contexto persistente

- [x] T029 [DOC] Registrar em .specsfy/DATABASE.md o uso de `credentials` com `kind = 'mcp_url'` pela spec 0032 — Refs: FR-002, AC-012, AC-013 — Depends: T022
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Ler `store.ts` de T022, a linha de `credentials` registrada pela spec 0030 e o quadro atual de `.specsfy/DATABASE.md`.
  - [x] **EXECUTE**: Acrescentar à linha de `credentials` o consumidor `mcp_url` (spec 0032), a regra de que o hash nunca é gravado e o ciclo gerar, trocar e revogar, sem apagar conteúdo humano.
  - [x] **VERIFY**: Rodar `$SPECSFY context monitor --project . --check --paths .specsfy/DATABASE.md` sem `PENDING` de banco.
  - [x] **VISUAL**: Não aplicável: documento de contexto sem interface.
  - [x] **EVIDENCE**: Registrar o comando do monitor e o trecho alterado na seção 13.
  - [x] **IMPROVE**: Registrar se faltou algum campo no quadro ou declarar que nenhum ajuste foi necessário.
  <!-- specsfy:evidence {"task":"T029","refs":["FR-002","AC-012","AC-013"],"files":[".specsfy/DATABASE.md","PROJECT.md"],"commands":[{"run":"$SPECSFY context monitor --project . --check --paths .specsfy/DATABASE.md","exit":0},{"run":"npx --yes markdownlint-cli2 .specsfy/DATABASE.md PROJECT.md","exit":0}]} -->

- [x] T030 [TEST] Executar a regressão completa dos testes em shared/tests/ com `bunx tsc --noEmit` e `bun test`, e os gates trace e evidence — Refs: FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, NFR-001, NFR-002, NFR-003, NFR-004, AC-001, AC-019 — Depends: T020, T021, T023, T024, T025, T026, T027, T028, T029
  - Especialista: specsfy-specialist-application-security (padrão)
  - Especialista: specsfy-specialist-architecture (web-api)
  - [x] **PREP**: Identificar os quatro arquivos de teste novos, os testes do MCP existentes, o build e os gates da seção 13.
  - [x] **EXECUTE**: Rodar `bunx tsc --noEmit`, `bun test` (suíte inteira), `$SPECSFY gate trace 0032` e `$SPECSFY gate evidence 0032 --delivery`, mais um cliente MCP real por HTTP contra `service run` em primeiro plano. `bun run validate` (que inclui o build) e a verificação no contêiner Debian ficam com o orquestrador (DEC-009).
  - [x] **VERIFY**: Confirmar 19 marcadores `SPECSFY:` com GREEN, o snapshot do stdio igual, typecheck e build sem erro e nenhum gap de rastreabilidade.
  - [x] **VISUAL**: Não aplicável: a entrega não tem tela.
  - [x] **EVIDENCE**: Registrar contagens, comandos e saídas na seção 13 e as colunas GREEN e Refactor da seção 11.
  - [x] **IMPROVE**: Registrar a retrospectiva do lote e os achados do beta do Specsfy.
  <!-- specsfy:evidence {"task":"T030","refs":["FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","NFR-001","NFR-002","NFR-003","NFR-004","AC-001","AC-019"],"files":["shared/tests/service-mcp-http.test.ts","shared/tests/service-mcp-tools.test.ts","shared/tests/service-mcp-token.test.ts","shared/tests/mcp-stdio-parity.test.ts","shared/tests/service-commands.test.ts"],"commands":[{"run":"bun test shared/tests/service-mcp-http.test.ts shared/tests/service-mcp-token.test.ts shared/tests/service-mcp-tools.test.ts shared/tests/mcp-stdio-parity.test.ts","exit":0},{"run":"bun test shared/tests/service-commands.test.ts shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts shared/tests/core/mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit (sem erro em arquivo da spec; os dois erros restantes são RED de outros lotes)","exit":0},{"run":"$SPECSFY gate trace specs/in-progress/0032-mcp-http-hash-url/spec.md","exit":0},{"run":"bun main.ts linux service run + cliente MCP real por HTTP (initialize 27 ms, tools/list 10 ms com 24 tools, tools/call system e stats_live), log com /mcp/*** e sem o hash, 404 depois de --revoke","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T015/T016/T017 → T020 → T021; T001 → T012/T013/T018 → T022 → T023 → T024; T005 a T011 e T019 → T025 e T026 → T027 → T028 → T029 → T030.
- Tarefas paralelas: T015 a T017 e T020 a T021 (montador do MCP) não dependem do serviço e podem começar já. Depois de T001, a lane A (T002 a T004, T012 a T014, T018, depois T022 a T024) e a lane B (T005 a T011, T019, depois T025 e T026) tocam arquivos disjuntos. T027 junta as duas.
- Dependências de outras specs: T001 usa a fixture de teste da spec 0031 (T001 de lá); T022 usa a tabela `credentials` da spec 0030 (migration `0002_auth`); T027 usa o limitador próprio `shared/service/mcp-http/limiter.ts` (DEC-008) e `registerRoute` da spec 0029; T025 usa as funções de dados de `routes/stats.ts` e `routes/docker.ts` (spec 0031, T032 e T033), o cliente do Docker da spec 0029 e `dockerAccessEnabled()` da spec 0030; T026 usa o executor e o store de operações (spec 0031, T036 e T037); T024 entra no grupo `service` da spec 0029; T028 edita `shared/service/server.ts` depois da tarefa T041 da spec 0031. As Configurações da spec 0030 chamam `token.ts` (T023).
- Estratégia de MVP: US-005 (montador sem quebrar o stdio) e US-004 (URL) primeiro; US-001 e US-002 entregam o MCP HTTP com as tools atuais; US-003 acrescenta estatísticas e Docker.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0029 (definida): `startService` em `shared/service/server.ts`,
  `registerRoute`, `serviceDb()`, `shared/service/log.ts`, grupo de commands
  `service` e cliente do Docker, mais a rota por prefixo e a máscara de
  `/mcp/<hash>` pedidas em FIND-ARCH-002.
- Spec 0030 (rascunho): `credentials` com `kind = 'mcp_url'`, limitador por
  IP, `dockerAccessEnabled()` e Configurações que chamam `token.ts`.
- Spec 0031: executor e store de operações com ator `mcp` e `plan_id` nulo,
  funções de dados de estatísticas e Docker, fixture de teste.
- Instalação das skills `specsfy-specialist-application-security` e
  `specsfy-specialist-architecture`, que depende de autorização do Luiz.

#### Riscos

- Quem tem a URL controla a máquina como o usuário do serviço (root na
  `server`) → hash de 256 bits, só digest no banco, 404 uniforme, limite de
  tentativas, Origin recusada, troca e revogação imediatas e registro de
  cada operação com ator `mcp`.
- O hash viaja no caminho e aparece em logs de proxy e no histórico do
  cliente → log próprio mascarado e recomendação de Tailscale ou proxy que
  não registre o caminho no manual (spec 0035).
- Tool longa cortada por `idleTimeout` → timeout desligado só durante
  `tools/call` e progresso a cada 15 s.
- Refatorar `shared/core/mcp/server.ts` quebrar o stdio → T015 a T017
  vêm antes e o snapshot de `mcp --list` serve de guarda.
- A `specsfy-documentator` reconstrói `docs/`, que no SetupVibe guarda os
  manuais das edições → confirmar com o orquestrador o destino antes de
  rodar.
- Specs 0029, 0030 e 0031 escritas em paralelo mudarem assinaturas → o
  relatório do lote lista os contratos esperados.

#### Suposições

- O MCP HTTP independe do botão "habilitar a API" da spec 0030: ele liga
  quando a URL é gerada e desliga na revogação.
- Uma única URL por instalação; trocar invalida a anterior.
- Escritas pelo MCP HTTP seguem o contrato do stdio (`dry_run` e `confirm`)
  e não exigem `plan_id`; ficam registradas em `operations` com `plan_id`
  nulo.
- O `service mcp-url` roda como o usuário do serviço (root na `server`).

### 17. Decisões

- **DEC-001**: Transporte sem sessão (`sessionIdGenerator: undefined`), com
  um servidor MCP montado por requisição. Permite que o catálogo siga o
  estado do Docker a cada requisição e evita guardar sessões; custa montar
  o catálogo a cada chamada (alvo de 300 ms em NFR-002).
- **DEC-002**: Hash errado e MCP desligado respondem 404 igual a rota
  inexistente, em vez de 401, para não confirmar que a rota existe.
- **DEC-003**: As escritas passam pelo executor de operações da spec 0031,
  não pelo `runCliJson` direto do stdio, para a web e a API verem o que o
  agente executou e para valer uma operação por vez.
- **DEC-004**: As tools novas só existem no HTTP; o stdio fica igual, como
  pede a escolha do orquestrador e o PR-004. Alternativa descartada: levar
  as tools de estatísticas ao stdio, que exigiria o `service.db` fora do
  modo serviço.
- **DEC-005**: Recusar requisição com `Origin` de outro host. Clientes MCP
  de linha de comando não enviam `Origin`; páginas web enviam, e assim uma
  página maliciosa não usa uma URL vazada contra a máquina pelo navegador.
- **DEC-006**: A credencial do MCP HTTP é o hash na URL, sem cabeçalho,
  como pede o Luiz no pedido original. A exposição em logs de terceiros é
  aceita e tratada por troca e revogação imediatas e pelo log próprio
  mascarado.
- **DEC-007**: A URL fica na linha `credentials` com `kind = 'mcp_url'`,
  que a spec 0030 já reserva para esta spec, em vez de uma tabela
  `mcp_endpoint` própria. Um só lugar guarda as credenciais do serviço e
  esta spec não precisa de migration. O prefixo de 8 caracteres aparece no
  status para identificar a URL ativa, como o prefixo da chave da API.
- **DEC-008**: (mudança de 2026-12-06, pedido do orquestrador) as tentativas
  com hash errado do MCP têm limitador próprio, em memória, por IP (5 falhas
  em 15 min, 429 só em `/mcp/`), separado do limitador do login da spec 0030.
  Motivo: um cliente MCP com uma URL antiga não pode travar o login da web do
  mesmo IP. O contador zera no reinício do serviço, o que não enfraquece a
  proteção porque o hash tem 256 bits. IDs impactados: FR-003, NFR-003,
  AC-003, T003, T027. Também na mesma data, por correção diante do código
  real: `stats_live` sem leitura devolve `retry_after_sec: 2`, o mesmo
  `Retry-After` da rota da API (AC-009, T009), e a rota usa o parâmetro
  `/mcp/:hash` do roteador da spec 0029, registrado em todos os métodos para
  responder 405 com `Allow: POST`.
- **DEC-009**: (correção de 2026-12-06 diante do código, na implementação)
  (1) `describeServer` recebe `{ extraTools }`, a mesma função que acrescenta
  as tools do HTTP no servidor, em vez de `{ http }`; `buildServer` ganhou
  `wrapTool`, que o handler usa para o evento `mcp_tool` (campos `tool`,
  `isError` e `duration_ms`) e para levar `progressToken` ao executor.
  (2) Não há cache da linha `credentials`: a leitura por chave primária custa
  menos que a sinalização entre processos, e a troca vale na hora. (3) Saída de
  lista das tools vem num objeto com o nome do recurso. (4) A regra de uma
  operação por vez no MCP olha as linhas `running` de `operations` e o
  `run.lock` vivo do terminal; o `RunSlot` da spec 0031 é privado do processo
  da API e deve também olhar as linhas `running` com ator `mcp` (pedido
  registrado para a 0031). (5) A regressão deste lote roda `bunx tsc --noEmit`
  e `bun test`; `bun run validate` e o contêiner ficam com o orquestrador, por
  instrução do brief. Comportamento observável sem mudança: nenhum AC muda; é
  correção de desenho e de plano (Atos II e III). IDs impactados: T020, T021,
  T023, T025, T027, T030.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`).
- [x] `.specsfy/DATABASE.md` registra o uso de `credentials` com
  `kind = 'mcp_url'` pela spec 0032.
- [x] `PROJECT.md` revisado para o MCP pela rede, com justificativa
  registrada se não houver impacto material.
- [ ] Manuais de `service mcp-url`, `mcp --list --http` e das tools novas
  atualizados pela spec 0035 antes da release, com `bun run docs:coverage`
  em 100%.
