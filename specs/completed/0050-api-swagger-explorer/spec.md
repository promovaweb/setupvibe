# Especificação integrada: Swagger da API embutido no sistema

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0050 |
| Slug | 0050-api-swagger-explorer |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-08T14:00:00Z |
| Effort rationale | Documento OpenAPI completo para cerca de 45 operações, Swagger UI oficial embutido no build com CSP fechada e carregamento sob demanda, tema Petróleo em biblioteca de terceiros, experimentar com sessão e chave, command novo, TUI, manuais, e2e e capturas. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: tela API da web (/api-docs, item API do grupo Serviço) e as linhas API e OpenAPI do módulo Serviço da TUI |
| Atualizada em | 2026-12-08 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 08/12/2026 o Luiz pediu, nas palavras dele: "devemos ter um swagger para
a API embutiudo no sistema para o usuario explorar". A captura está em
`specs/inbox/processed/2026-12-08-082956-swagger-da-api-embutido-no-sistema.md` e o
item refinado em `specs/backlog/0003-swagger-da-api.md`.

Hoje o serviço serve `GET /api/v1/openapi.json` (spec 0031), gerado das
rotas declaradas, mas ninguém o lê na web: não há tela para explorar a API,
as rotas de autenticação e configurações aparecem com resposta genérica ou
nem aparecem, as operações não têm descrição nem tags descritas e nada avisa
quais chamadas alteram a máquina.

#### Resultado desejado

Quem administra a máquina abre a tela API da web e explora a API pelo
Swagger UI oficial, embutido no binário, no visual Petróleo, e experimenta as
rotas com a própria sessão ou com a chave da API, avisado antes de cada
chamada que altera a máquina. O documento OpenAPI fica completo e válido, e o
terminal mostra onde ficam a tela e o documento.

#### Métricas de sucesso

- Toda rota HTTP registrada no serviço aparece no documento com tag, resumo, descrição e resposta (teste).
- O documento passa no validador OpenAPI 3.1 nas quatro edições com serviço.
- Na jornada e2e o navegador não faz nenhuma requisição para fora do host e o Experimentar de uma rota de leitura devolve 200.
- A CSP continua sem `unsafe-inline` e `unsafe-eval`; o Swagger UI fica fora do pacote inicial.
- `bun run docs:coverage` em 100%.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Documento atual → `shared/service/api/openapi.ts` (`buildOpenApi`, `PIN_ROUTES`), rota em `shared/service/api/routes.ts`, teste `shared/tests/service-api-openapi.test.ts` (AC-020 a AC-022 da spec 0031, que fixa o 401 sem credencial).
- **R-002**: Rotas reais → API declarada em `routes/`, `operations/` e `live.ts` (`session-or-key`); autenticação em `shared/service/auth/routes-*.ts` (`none`, `first-run`, `session`); MCP em `shared/service/mcp-http/handler.ts` (`/mcp/:hash` em todos os métodos, 405 fora do POST); `/healthz` em `server.ts`.
- **R-003**: Web → `scripts/build-web.ts` (Bun.build de `web/index.html`, uma folha de estilo, fontes copiadas com hash, manifesto `assets.gen.ts`), `shared/service/web/headers.ts` (CSP `script-src 'self'`, `style-src 'self'`) e `serve.ts` (`/api` e `/mcp` são caminhos do serviço).
- **R-004**: Navegação → `web/src/app/modules.ts` (`navItems`, grupos, teclas 1 a 9 e 0) e `App.tsx` (rotas e redirecionamento ao login).
- **R-005**: `swagger-ui-dist` 5.36.0 (Apache-2.0): `swagger-ui-bundle.js` 1.806.268 bytes (474.591 com gzip) e `swagger-ui.css` 205.828 bytes (30.511 com gzip); o validador padrão é `https://validator.swagger.io/validator`, desligado por `validatorUrl: null`.
- **R-006**: Terminal → `shared/commands/service.ts` (`service url`) e `shared/tui/service.ts` (lê `service url --json`).

#### Fontes e contexto consultados

- Brief do orquestrador (lote N), `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, specs 0031, 0033, 0046, 0047 e 0049, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `docs/user/12-servico-web-api-e-mcp.md`.

#### Documentação consultada

- README e opções de configuração do Swagger UI no pacote `swagger-ui-dist` 5.36.0 instalado (`node_modules/swagger-ui-dist/README.md`), lidos em 2026-12-08.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: as medidas estão em R-005 e na seção 17.

#### Dúvidas respondidas

- **Q**: Swagger UI oficial ou outra ferramenta? → **A**: o oficial, porque foi o pedido (brief).
- **Q**: O documento exige sessão? → **A**: sim, como hoje; o teste AC-022 da spec 0031 fixa o 401 (DEC-003).
- **Q**: Onde fica a tela? → **A**: item próprio no grupo Serviço, em `/api-docs` (DEC-001).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Documento: `shared/service/api/openapi.ts` completo (tags, resumos, descrições, segurança por rota, rotas de autenticação, configurações, `/healthz` e `/mcp/{hash}`, marca de escrita).
- Build e serviço: `scripts/build-web.ts` embute o Swagger UI com hash; a CSP não muda.
- Web: tela `web/src/features/api/` com faixa, Swagger UI sob demanda, tema e interceptador de escrita; item na barra lateral.
- Terminal: `service url` com `api`, `service openapi` novo e as linhas no módulo Serviço da TUI.
- Documentação: manuais das quatro edições com serviço (pt e en), `docs/comandos.md`, `docs/en/commands.md`, capítulo 12 do guia com captura, glossário, licença de terceiros, `INTERFACE.md`, `VIEWSPEC.md` e o viewspec 0021.

#### Fora de escopo

- Edição do documento pela web, geração de clientes e outros visualizadores (Redoc, Scalar).
- Tool do MCP para o documento: o MCP já lista as próprias tools; `service openapi` cobre o terminal (DEC-005).
- Documentar o WebSocket `/api/v1/live` como operação: OpenAPI não descreve WebSocket; a descrição do documento e a tag `live` explicam o protocolo.
- macOS, Windows e WSL (sem serviço); `CHANGELOG.md`, versão em `package.json`, `version.json` e `ebook/`.

#### Atores

- **Administrador pela web**: explora e experimenta a API no navegador.
- **Integrador**: lê o `openapi.json` para escrever um cliente ou script com a chave da API.
- **Administrador no terminal**: acha os endereços pela TUI ou pela CLI e imprime o documento.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade TUI e web (06/12/2026): a TUI mostra o caminho da tela que a web oferece.
- **PR-002**: CSP fechada da spec 0033: só a origem do serviço, sem inline e sem eval.
- **PR-003**: Anatomia da spec 0046, tema Petróleo da spec 0047 e layout fluido.
- **PR-004**: Nenhuma escrita sem plano e confirmação: o Swagger não cria atalho para o que o serviço exige.

### 5. Histórias de usuário

#### US-001 — Explorar a API pela web (P1)

Como administrador do serviço, quero uma tela API na web com o Swagger UI embutido para ver as rotas, os parâmetros, os corpos e as respostas da API desta máquina sem sair do sistema.

**Por que P1**: é o pedido do Luiz em 08/12/2026.
**Teste independente**: `bun test web/tests/api-explorer.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003, FR-006

#### US-002 — Experimentar com segurança (P1)

Como administrador, quero experimentar as rotas com a minha sessão ou com a chave da API, sabendo antes quais chamadas alteram a máquina de verdade.

**Por que P1**: explorar sem executar deixa o Swagger pela metade; executar sem aviso expõe a máquina.
**Teste independente**: `bun test shared/tests/service-api-openapi-explorer.test.ts`.
**Requisitos**: FR-004, FR-005

#### US-003 — Documento OpenAPI à altura (P1)

Como pessoa que integra com a API, quero um openapi.json completo e válido, com tags, resumos, schemas, erros e segurança por rota.

**Por que P1**: o Swagger só é tão bom quanto o documento que lê.
**Teste independente**: `bun test shared/tests/service-api-openapi-explorer.test.ts`.
**Requisitos**: FR-005, FR-006

#### US-004 — Achar a API pela TUI e pela CLI (P2)

Como administrador no terminal, quero ver o endereço da tela da API e do documento, e imprimir o documento sem o serviço rodando.

**Por que P2**: regra de paridade TUI e web de 06/12/2026.
**Teste independente**: `bun test shared/tests/service-openapi-cli.test.ts`.
**Requisitos**: FR-007

### 6. Cenários BDD de aceite

#### AC-001 — A tela API mostra cabeçalho, faixa de acesso e o Swagger UI no conteúdo

**Cobre**: US-001, FR-002, FR-003

```gherkin
@US-001 @FR-002 @FR-003 @AC-001
Feature: A tela API mostra cabeçalho, faixa de acesso e o Swagger UI no conteúdo

  Scenario: Tela API com sessão
    Given uma sessão válida na web da edição linux, versão da API 2.0.0-dev.71
    When a pessoa abre /api-docs
    Then o PageHeader mostra o título API e a descrição da tela
    And a faixa mostra a versão da API, o endereço base /api/v1, o link para baixar /api/v1/openapi.json e como autenticar (sessão do navegador ou chave da API pelo Authorize)
    And o contêiner do Swagger UI ocupa o conteúdo sem largura máxima e com a classe do tema
```

#### AC-002 — O Swagger UI carrega sob demanda dos arquivos do próprio serviço

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-002
Feature: O Swagger UI carrega sob demanda dos arquivos do próprio serviço

  Scenario: Carregamento sob demanda
    Given a web aberta no Dashboard
    When a pessoa ainda não abriu a tela API e depois abre /api-docs
    Then no Dashboard nenhum script nem folha de estilo do Swagger UI está no documento
    And ao abrir /api-docs a página insere um script e uma folha de estilo com caminhos locais /assets/swagger-ui-*
    And SwaggerUIBundle é chamado com o elemento da página e a url /api/v1/openapi.json
```

#### AC-003 — O build embute o Swagger UI com nome de hash, à parte do pacote inicial

**Cobre**: FR-001, NFR-002

```gherkin
@FR-001 @NFR-002 @AC-003
Feature: O build embute o Swagger UI com nome de hash, à parte do pacote inicial

  Scenario: Build da web
    Given swagger-ui-dist instalado
    When o build da web roda num diretório temporário
    Then o manifesto lista /assets/swagger-ui-bundle-<hash>.js e /assets/swagger-ui-<hash>.css imutáveis
    And o pacote inicial (index.html, app.js e app.css) não contém o código do Swagger UI e cita o caminho do bundle só como texto
    And o resultado do build informa os bytes com gzip do pacote inicial e do Swagger UI
```

#### AC-004 — A CSP continua fechada e nenhum asset carregável aponta para fora

**Cobre**: FR-001, NFR-001

```gherkin
@FR-001 @NFR-001 @AC-004
Feature: A CSP continua fechada e nenhum asset carregável aponta para fora

  Scenario: Cabeçalhos e assets
    Given o serviço com a web embutida
    When a pessoa pede /api-docs e os assets do Swagger UI
    Then a resposta traz a mesma Content-Security-Policy, sem unsafe-inline nem unsafe-eval em script-src e style-src
    And o index.html e as folhas de estilo não têm src, href, url() ou @import para outro host
    And a configuração embutida do Swagger UI desliga o validador externo (validatorUrl null)
```

#### AC-005 — A navegação tem o item API no grupo Serviço com endereço próprio

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-005
Feature: A navegação tem o item API no grupo Serviço com endereço próprio

  Scenario: Item API na navegação
    Given os módulos da edição linux
    When a barra lateral é montada
    Then o item API aparece depois de Configurações, no grupo Serviço, com a rota /api-docs
    And o item não ocupa uma tecla numérica e não muda as teclas dos módulos
    And /api-docs não é tratado como caminho do serviço pelo servidor da web
```

#### AC-006 — O Swagger UI segue a Petróleo nos temas escuro e claro

**Cobre**: US-001, FR-003, NFR-003

```gherkin
@US-001 @FR-003 @NFR-003 @AC-006
Feature: O Swagger UI segue a Petróleo nos temas escuro e claro

  Scenario: Tema
    Given a folha de estilo da web
    When o teste lê as regras do tema do Swagger UI e os tokens Petróleo
    Then as regras usam só tokens do tema (cores, Inter, JetBrains Mono e raios) e escondem a barra superior e o logo
    And texto, métodos e links passam em contraste AA nos dois temas
    And o layout usado é o BaseLayout, sem a barra verde do Swagger
```

#### AC-007 — A configuração do Swagger UI usa a sessão e nada de fora

**Cobre**: FR-001, FR-004, NFR-001

```gherkin
@FR-001 @FR-004 @NFR-001 @AC-007
Feature: A configuração do Swagger UI usa a sessão e nada de fora

  Scenario: Configuração
    Given a função que monta as opções do Swagger UI
    When a tela pede as opções
    Then url é /api/v1/openapi.json e validatorUrl é null
    And as chamadas saem com credentials same-origin e sem cabeçalho de outro host
    And persistAuthorization é false, para a chave da API não ficar guardada no navegador
```

#### AC-008 — Uma chamada que escreve pede confirmação antes de sair do navegador

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-008
Feature: Uma chamada que escreve pede confirmação antes de sair do navegador

  Scenario: Experimentar uma escrita
    Given o interceptador de requisições da tela
    When a pessoa executa um POST, PATCH ou DELETE pelo Experimentar
    Then a tela pergunta, nomeando o método e o caminho, se quer alterar a máquina de verdade
    And se a pessoa recusar, a requisição não é enviada
    And um GET passa sem pergunta
```

#### AC-009 — O documento marca as rotas que escrevem e mantém plano e confirmação

**Cobre**: US-002, FR-004, FR-005

```gherkin
@US-002 @FR-004 @FR-005 @AC-009
Feature: O documento marca as rotas que escrevem e mantém plano e confirmação

  Scenario: Rotas de escrita
    Given o documento do serviço real da edição server
    When o teste lê as operações POST, PATCH e DELETE
    Then cada uma traz x-setupvibe-writes true e a descrição começa com o aviso de que altera a máquina
    And POST /api/v1/operations descreve o plano (dry_run) e a confirmação com plan_id, com sudo_secret só pela sessão
    And nenhuma operação GET leva a marca de escrita
```

#### AC-010 — O documento cobre toda rota registrada com tag, resumo, descrição e resposta

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-010
Feature: O documento cobre toda rota registrada com tag, resumo, descrição e resposta

  Scenario: Cobertura
    Given o serviço real com autenticação, API e MCP por HTTP
    When o teste percorre as rotas do roteador
    Then toda rota HTTP registrada aparece no documento, com as exceções declaradas (WebSocket e os métodos de /mcp/{hash} que respondem 405)
    And cada operação tem tag declarada em tags com descrição, summary curto, description e ao menos uma resposta de sucesso com schema
    And cada erro usa o envelope Error do produto
```

#### AC-011 — O documento é OpenAPI 3.1 válido

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-011
Feature: O documento é OpenAPI 3.1 válido

  Scenario: Validação
    Given o documento das edições server, linux, remote e omarchy
    When o validador OpenAPI lê cada documento
    Then a validação passa sem erro
    And info tem título, versão do binário e descrição
    And servers tem a mesma origem com descrição
```

#### AC-012 — securitySchemes e security seguem a regra de acesso de cada rota

**Cobre**: US-003, FR-005, FR-006

```gherkin
@US-003 @FR-005 @FR-006 @AC-012
Feature: securitySchemes e security seguem a regra de acesso de cada rota

  Scenario: Segurança
    Given o documento do serviço real
    When o teste compara cada operação com a regra registrada
    Then rotas session-or-key declaram cookieAuth e bearerAuth
    And rotas só com sessão declaram só cookieAuth
    And rotas públicas (sessão, login, setup e healthz) declaram security vazio e /mcp/{hash} explica que o hash é a credencial
```

#### AC-013 — openapi.json exige credencial como as outras rotas

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-013
Feature: openapi.json exige credencial como as outras rotas

  Scenario: Acesso ao documento
    Given o serviço real com conta
    When o documento é pedido sem credencial, com sessão e com a chave da API
    Then sem credencial a resposta é 401 sem nenhuma rota no corpo
    And com sessão a resposta é 200
    And com a chave da API e a API ligada a resposta é 200
```

#### AC-014 — O documento não traz segredo em exemplo, descrição ou resposta

**Cobre**: US-002, FR-005, NFR-001

```gherkin
@US-002 @FR-005 @NFR-001 @AC-014
Feature: O documento não traz segredo em exemplo, descrição ou resposta

  Scenario: Segredos
    Given o documento do serviço real com conta, sessão, chave da API e URL do MCP criadas
    When o teste procura os valores reais no documento
    Then nenhum token de sessão, chave da API, hash do MCP, código de setup ou PIN aparece
    And os exemplos usam só marcadores como svk_... e 123456 descrito como formato
    And o documento servido é igual com e sem segredos criados, fora a versão
```

#### AC-015 — service url mostra a tela da API e o documento

**Cobre**: US-004, FR-007

```gherkin
@US-004 @FR-007 @AC-015
Feature: service url mostra a tela da API e o documento

  Scenario: Endereços
    Given a edição server com o endereço padrão
    When a pessoa roda service url --json e service url
    Then data.api traz page /api-docs, document /api/v1/openapi.json e as URLs completas do primeiro endereço
    And o texto mostra as linhas API e OpenAPI
    And as URLs antigas continuam iguais
```

#### AC-016 — service openapi imprime o documento da edição sem o serviço rodando

**Cobre**: US-004, FR-007

```gherkin
@US-004 @FR-007 @AC-016
Feature: service openapi imprime o documento da edição sem o serviço rodando

  Scenario: Command de leitura
    Given HOME temporário sem serviço
    When a pessoa roda service openapi e service openapi --json
    Then sem --json a saída é o documento OpenAPI 3.1 em JSON, com exit 0
    And com --json o envelope traz o documento em data
    And o documento é o mesmo que o serviço daquela edição serve, com as rotas de Docker na server e o QEMU só na omarchy
```

#### AC-017 — A TUI de Serviço mostra o endereço da API

**Cobre**: US-004, FR-007, NFR-003

```gherkin
@US-004 @FR-007 @NFR-003 @AC-017
Feature: A TUI de Serviço mostra o endereço da API

  Scenario: TUI
    Given o módulo Serviço com service url falso devolvendo um endereço
    When a tela é desenhada
    Then aparece a linha API com <endereço>/api-docs
    And aparece a linha OpenAPI com <endereço>/api/v1/openapi.json
    And sem endereço a linha mostra o traço
```

#### AC-018 — Jornada: abrir a tela, expandir uma rota de leitura e experimentar com a sessão

**Cobre**: US-001, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @FR-002 @FR-003 @FR-004 @NFR-001 @NFR-002 @AC-018
Feature: Jornada: abrir a tela, expandir uma rota de leitura e experimentar com a sessão

  Scenario: Navegador real
    Given o serviço de ensaio na porta 7649 com HOME temporário e uma conta
    When a pessoa entra, abre /api-docs, expande GET /api/v1/system e clica em Experimentar e Executar
    Then a resposta mostrada é 200 com o envelope ok
    And nenhuma requisição do navegador saiu do host do serviço e o Dashboard não pediu o Swagger UI
    And o fundo do Swagger UI segue o token do tema no escuro e no claro, sem violação de CSP no console
```

#### AC-019 — A documentação cobre o command, a tela e o termo OpenAPI

**Cobre**: US-004, FR-007, NFR-003

```gherkin
@US-004 @FR-007 @NFR-003 @AC-019
Feature: A documentação cobre o command, a tela e o termo OpenAPI

  Scenario: Manuais
    Given os manuais das edições com serviço, docs/comandos.md, docs/en/commands.md, o guia e o glossário
    When o teste procura o command e a tela
    Then service openapi aparece nos manuais das quatro edições, em pt e en
    And o capítulo 12 do guia explica a tela API com captura
    And o glossário define OpenAPI e a licença Apache-2.0 do Swagger UI está registrada
```

#### AC-020 — Sem sessão a tela API leva ao login e volta depois

**Cobre**: US-001, FR-002, FR-006

```gherkin
@US-001 @FR-002 @FR-006 @AC-020
Feature: Sem sessão a tela API leva ao login e volta depois

  Scenario: Acesso à tela
    Given uma conta criada e nenhuma sessão
    When a pessoa abre /api-docs
    Then a web leva a /login?next=%2Fapi-docs
    And nenhum script do Swagger UI é inserido antes do login
    And o documento não é pedido sem sessão
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Swagger UI oficial do pacote `swagger-ui-dist` 5.x embutido no binário: o build copia `swagger-ui-bundle.js` e `swagger-ui.css` para `assets/` com nome de hash e passa os caminhos à web por `define`; a tela insere o script e a folha de estilo só ao abrir; `validatorUrl: null`; nenhum CDN, fonte externa ou requisição a terceiros.
- **FR-002**: Tela `API` em `/api-docs` (o caminho `/api` pertence ao serviço): item na barra lateral no grupo Serviço, depois de Configurações, sem tecla numérica; `PageHeader` com título e descrição; faixa curta com a versão da API, o endereço base `/api/v1`, o link para baixar `/api/v1/openapi.json` e como autenticar; o Swagger UI ocupa o conteúdo principal, fluido, sem largura máxima.
- **FR-003**: Tema Petróleo no Swagger UI, escuro e claro, pelos tokens da web (cores, Inter, JetBrains Mono, raios), com `BaseLayout` (sem a barra verde nem o logo) e contraste AA.
- **FR-004**: Experimentar: as chamadas saem pelo navegador com a sessão (cookie `SameSite=Strict`; o serviço confere `Origin` e `Sec-Fetch-Site`) e aceitam a chave da API pelo Authorize (`bearerAuth`), sem guardar a chave (`persistAuthorization: false`); antes de um POST, PATCH ou DELETE a tela pede confirmação que nomeia método e caminho; plano, confirmação, PIN e sudo do serviço continuam exigidos pelo próprio serviço.
- **FR-005**: Documento OpenAPI 3.1 completo: `info` (título, versão, descrição com autenticação, escrita e tópicos ao vivo), `servers`, `tags` com descrição, `summary` curto e `description` por operação, parâmetros, corpos e respostas com schemas, erros no envelope `Error`, `securitySchemes` (`cookieAuth`, `bearerAuth`) e `security` por rota; as rotas de autenticação, configurações, `/healthz` e `/mcp/{hash}` declaradas; as escritas com `x-setupvibe-writes: true` e o aviso na descrição.
- **FR-006**: Acesso: `GET /api/v1/openapi.json` segue exigindo sessão ou chave da API (teste AC-022 da spec 0031); a tela `/api-docs` segue a regra de sessão das outras telas.
- **FR-007**: Terminal: `service url` ganha `api` (`page`, `document` e as URLs completas) e as linhas API e OpenAPI; o módulo Serviço da TUI mostra as duas linhas; novo command de leitura `service openapi` imprime o documento da edição (JSON puro sem `--json`, envelope com `--json`), sem precisar do serviço rodando.

#### Não funcionais

- **NFR-001**: Segurança: a CSP de `headers.ts` não muda (nada de `unsafe-inline` ou `unsafe-eval`); nenhum asset carregável aponta para outro host; o navegador não faz requisição para fora do host na tela; nenhum segredo no documento, em exemplo ou em log. **Verificação**: `bun test shared/tests/service-web-swagger.test.ts shared/tests/service-api-openapi-explorer.test.ts web/tests/api-explorer.test.tsx`.
- **NFR-002**: Peso: o Swagger UI fica fora do carregamento inicial das outras telas; o gzip do pacote inicial antes e depois, o tamanho do Swagger UI e o do binário ficam registrados na seção 17. **Verificação**: `bun test shared/tests/service-web-swagger.test.ts web/tests/api-explorer.test.tsx`.
- **NFR-003**: Desenho e documentação: anatomia da spec 0046, Petróleo da spec 0047, layout fluido de 390 a 1920 px; manuais, guia e glossário atualizados e `bun run docs:coverage` em 100%. **Verificação**: `bun test shared/tests/service-openapi-cli.test.ts web/tests/api-explorer.test.tsx && bun run docs:coverage`.

#### Erros e casos-limite

- Build sem `swagger-ui-dist` → o build falha com a mensagem do pacote ausente; a tela mostra o aviso de que o Swagger UI não está nesta compilação.
- Script do Swagger UI não carrega → a tela mostra o erro com Tentar de novo e o link do `openapi.json`.
- Sessão expira durante o uso → a próxima chamada do Swagger devolve 401 e a web leva ao login pelo fluxo de sempre.
- API desligada (`api.enabled` false) → a chave da API no Authorize recebe 403 `api_disabled`; a sessão continua funcionando.
- Pessoa recusa a confirmação de escrita → a requisição não sai e o Swagger mostra que foi cancelada.
- `/mcp/{hash}` no Experimentar sem o hash real → 404, como hoje; o documento avisa que o hash aparece só na criação.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | tela nova, tema de biblioteca de terceiros, foco e contraste | specify, implement |
| ui-components | components | PageHeader, faixa de resumo, estados e CopyCommand reaproveitados | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (escopo `app`) e as skills `setupvibe-v2-dev`,
`setupvibe-docs` e `designfy-webapps`.

#### Contexto existente

- Bun 1.4.5, React 19 com Tailwind 4, shadcn/ui sobre `radix-ui` e `wouter` na web; OpenTUI 0.9.9 na TUI; serviço HTTP próprio em `shared/service/`.

#### Arquitetura e módulos

- `shared/service/api/openapi.ts`: textos das tags e das operações, `SERVICE_ROUTES` (autenticação, configurações, `/healthz`, `/mcp/{hash}`), segurança pela regra de acesso, marca de escrita; `openApiDocument(edition)` monta o documento sem o serviço rodando.
- `scripts/build-web.ts`: copia o Swagger UI com hash antes do Bun.build e passa os caminhos por `define` (`__SWAGGER_UI__`).
- `web/src/features/api/`: `ApiPage.tsx` (página), `swagger.ts` (carregador, opções e interceptador), `swagger-theme.css` (tema por tokens, importado na folha da web).
- `web/src/app/modules.ts` e `App.tsx`: item e rota `/api-docs`.
- `shared/commands/service.ts` e `shared/commands/service-openapi.ts`: `service url` com `api` e `service openapi`; `shared/tui/service.ts`: linhas API e OpenAPI.

#### Migrations

- Não aplicável: nada é persistido.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- `buildOpenApi` e `openApiDocument` são o caso de uso do documento; `service openapi` e a rota servem o mesmo objeto.

#### Views e experiência

- Web: página com a anatomia da spec 0046. TUI: duas linhas a mais no painel do serviço.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
shared/service/api/openapi.ts                 documento completo
shared/commands/service-openapi.ts            command service openapi
shared/commands/service.ts                    service url com api
shared/tui/service.ts                         linhas API e OpenAPI
scripts/build-web.ts                          Swagger UI embutido com hash
web/src/features/api/ApiPage.tsx              tela API
web/src/features/api/swagger.ts              carregador, opções e interceptador
web/src/features/api/swagger-theme.css        tema Petróleo do Swagger UI
shared/tests/service-api-openapi-explorer.test.ts
shared/tests/service-web-swagger.test.ts
shared/tests/service-openapi-cli.test.ts
web/tests/api-explorer.test.tsx
web/e2e/api.e2e.ts
viewspec/0021-web-api-explorer/VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Operação do documento | método e caminho | tag, summary, description, parâmetros, corpo, respostas, security, `x-setupvibe-writes` | pertence a uma tag |
| Tag | nome | descrição | agrupa operações |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Tela API | carregando | script e estilo carregados | pronta | Swagger UI só dos assets locais |
| Tela API | carregando | falha do script | erro | Tentar de novo e link do documento |
| Chamada de escrita | pedida | confirmação aceita | enviada | regra do serviço continua valendo |
| Chamada de escrita | pedida | confirmação recusada | cancelada | nada sai do navegador |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Guia [`VIEWSPEC.md`](../../../VIEWSPEC.md); viewspec [`viewspec/0021-web-api-explorer/VIEWSPEC.md`](../../../viewspec/0021-web-api-explorer/VIEWSPEC.md).

#### Stack e convenções de interface

- Web: React 19, Tailwind 4 com os tokens Petróleo, `PageHeader`, `SummaryStrip`, `CopyCommand`, `RegionState`/`ErrorNote`, textos em `web/src/i18n/web-messages.ts`; Swagger UI de `swagger-ui-dist` com tema por CSS de tokens.
- TUI: painel do módulo Serviço, textos em `shared/tui/i18n.ts` (pt-BR e en).

#### Telas e responsabilidades

- **API** (`/api-docs`): explorar e experimentar a API desta máquina; baixar o documento; saber como autenticar.
- **Serviço** (TUI): mostrar os endereços da tela API e do documento.

#### Fluxo de informação e navegação

- A pessoa abre API pela barra lateral, lê a faixa, expande uma tag e uma rota, clica em Experimentar e Executar; para uma escrita, confirma ou cancela; para usar a chave da API, clica em Authorize.

#### Menus e navegação principal

- **Menu**: AppSidebar — **Rótulo**: API — **Destino**: `/api-docs`, no grupo Serviço, depois de Configurações, sem tecla numérica.

#### Formulários e ações

- Os formulários são os do Swagger UI (parâmetros e corpo de cada rota, Authorize com a chave); a página acrescenta Baixar openapi.json e Copiar endereço base, e a confirmação de escrita.

#### Composição e disposição

- `PageHeader` com Baixar openapi.json; `SummaryStrip` com versão, endereço base e autenticação; o Swagger UI em largura total do conteúdo, uma coluna no telefone.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| API | ApiPage | cabeçalho, faixa, estados e montagem | web/src/features/api/ApiPage.tsx | PageHeader, SummaryStrip | próprio | reuso |
| API | SwaggerHost | elemento que recebe o Swagger UI | web/src/features/api/ApiPage.tsx | div com tema | próprio | novo |
| API | swagger.ts | carregador, opções e interceptador | web/src/features/api/swagger.ts | Swagger UI BaseLayout | swagger-ui-dist | novo |

#### Estados e acessibilidade

- Carregando: esqueleto com a forma das tags. Erro: `ErrorNote` com Tentar de novo e o link do documento. Ausente na compilação: aviso. Sessão perdida: login.
- Teclado: o Swagger UI usa botões nativos; a faixa e o cabeçalho recebem foco na ordem da página; o foco visível usa o anel do tema.
- Contraste AA nos dois temas para texto, métodos e links.

#### Contrato CRUD

- **Operações**: consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **consultar**: tela `/api-docs` com o detalhe de cada rota aberto por um botão do Swagger UI (consultar parâmetros, corpo e respostas) e o Experimentar — Tarefa: T023

Listar, criar, editar e apagar não se aplicam: a tela lê um documento.

#### Revisão visual durante o desenvolvimento

- A tarefa de interface confere bordas, espaçamentos, margens, padding e tipografia nas capturas de 390, 1366 e 1920 px, escuro e claro, pelo ensaio da porta 7649; tarefa sem superfície registra `Não aplicável` e o motivo.

#### APIs expostas

- `GET /api/v1/openapi.json`: o documento completo; sessão ou chave da API.
- Command `service openapi [--json]`: o mesmo documento, sem o serviço rodando.
- `service url --json`: `data.api` com `page`, `document` e `urls`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- Swagger UI 5.36.0, README do pacote instalado, lido em 2026-12-08.

#### Eventos e outros contratos

- Nenhum evento novo; o documento descreve o WebSocket `/api/v1/live` e o SSE `/api/v1/events` existentes.

### 11. Estratégia TDD

- **Unidade**: opções do Swagger UI, interceptador, item da navegação, tema.
- **Integração/contrato**: documento no serviço real com autenticação e MCP, validador OpenAPI, build da web, cabeçalhos, commands e TUI.
- **BDD/aceite**: o Gherkin da seção 6 orienta cada caso; nenhum `.feature` é criado.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: jornada `web/e2e/api.e2e.ts` no serviço de ensaio da porta 7649 com `HOME` temporário.
- **Verificação manual**: leitura das capturas de `shots-0050/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-002, FR-003, AC-001 | AC-001 na seção 6 | caso `AC-001` em web/tests/api-explorer.test.tsx com marcador próprio `SPECSFY: SPEC-0050 AC-001` | RED válido, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 1 pass, 6 fail; rota /api-docs, item API, tema e opções inexistentes (stubs vazios em `swagger.ts`) | GREEN, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 7 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-001, FR-001, NFR-002, AC-002 | AC-002 na seção 6 | caso `AC-002` em web/tests/api-explorer.test.tsx com marcador próprio `SPECSFY: SPEC-0050 AC-002` | RED válido, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 1 pass, 6 fail; rota /api-docs, item API, tema e opções inexistentes (stubs vazios em `swagger.ts`) | GREEN, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 7 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| FR-001, NFR-002, AC-003 | AC-003 na seção 6 | caso `AC-003` em shared/tests/service-web-swagger.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-003` | RED válido, 2026-12-08: `bun test shared/tests/service-web-swagger.test.ts` 0 pass, 2 fail; o build não copia o Swagger UI e a web não tem `validatorUrl: null` | GREEN, 2026-12-08: `bun test shared/tests/service-web-swagger.test.ts` 3 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| FR-001, NFR-001, AC-004 | AC-004 na seção 6 | caso `AC-004` em shared/tests/service-web-swagger.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-004` | RED válido, 2026-12-08: `bun test shared/tests/service-web-swagger.test.ts` 0 pass, 2 fail; o build não copia o Swagger UI e a web não tem `validatorUrl: null` | GREEN, 2026-12-08: `bun test shared/tests/service-web-swagger.test.ts` 3 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-001, FR-002, AC-005 | AC-005 na seção 6 | caso `AC-005` em web/tests/api-explorer.test.tsx com marcador próprio `SPECSFY: SPEC-0050 AC-005` | RED válido, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 1 pass, 6 fail; rota /api-docs, item API, tema e opções inexistentes (stubs vazios em `swagger.ts`) | GREEN, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 7 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-001, FR-003, NFR-003, AC-006 | AC-006 na seção 6 | caso `AC-006` em web/tests/api-explorer.test.tsx com marcador próprio `SPECSFY: SPEC-0050 AC-006` | RED válido, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 1 pass, 6 fail; rota /api-docs, item API, tema e opções inexistentes (stubs vazios em `swagger.ts`) | GREEN, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 7 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| FR-001, FR-004, NFR-001, AC-007 | AC-007 na seção 6 | caso `AC-007` em web/tests/api-explorer.test.tsx com marcador próprio `SPECSFY: SPEC-0050 AC-007` | RED válido, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 1 pass, 6 fail; rota /api-docs, item API, tema e opções inexistentes (stubs vazios em `swagger.ts`) | GREEN, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 7 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-002, FR-004, NFR-001, AC-008 | AC-008 na seção 6 | caso `AC-008` em web/tests/api-explorer.test.tsx com marcador próprio `SPECSFY: SPEC-0050 AC-008` | RED válido, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 1 pass, 6 fail; rota /api-docs, item API, tema e opções inexistentes (stubs vazios em `swagger.ts`) | GREEN, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 7 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-002, FR-004, FR-005, AC-009 | AC-009 na seção 6 | caso `AC-009` em shared/tests/service-api-openapi-explorer.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-009` | RED válido, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 1 pass, 5 fail; operações sem marca de escrita, sem tags descritas, rotas de autenticação ausentes e `openApiDocument` vazio | GREEN, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 6 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-003, FR-005, AC-010 | AC-010 na seção 6 | caso `AC-010` em shared/tests/service-api-openapi-explorer.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-010` | RED válido, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 1 pass, 5 fail; operações sem marca de escrita, sem tags descritas, rotas de autenticação ausentes e `openApiDocument` vazio | GREEN, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 6 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-003, FR-005, AC-011 | AC-011 na seção 6 | caso `AC-011` em shared/tests/service-api-openapi-explorer.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-011` | RED válido, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 1 pass, 5 fail; operações sem marca de escrita, sem tags descritas, rotas de autenticação ausentes e `openApiDocument` vazio | GREEN, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 6 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-003, FR-005, FR-006, AC-012 | AC-012 na seção 6 | caso `AC-012` em shared/tests/service-api-openapi-explorer.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-012` | RED válido, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 1 pass, 5 fail; operações sem marca de escrita, sem tags descritas, rotas de autenticação ausentes e `openApiDocument` vazio | GREEN, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 6 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-003, FR-006, NFR-001, AC-013 | AC-013 na seção 6 | caso `AC-013` em shared/tests/service-api-openapi-explorer.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-013` | Verde desde o início, 2026-12-08: o caso guarda o 401 da DEC-003 e passou antes da implementação, como previsto (comportamento preservado) | GREEN, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 6 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-002, FR-005, NFR-001, AC-014 | AC-014 na seção 6 | caso `AC-014` em shared/tests/service-api-openapi-explorer.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-014` | RED válido, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 1 pass, 5 fail; operações sem marca de escrita, sem tags descritas, rotas de autenticação ausentes e `openApiDocument` vazio | GREEN, 2026-12-08: `bun test shared/tests/service-api-openapi-explorer.test.ts` 6 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-004, FR-007, AC-015 | AC-015 na seção 6 | caso `AC-015` em shared/tests/service-openapi-cli.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-015` | RED válido, 2026-12-08: `bun test shared/tests/service-openapi-cli.test.ts` 0 pass, 4 fail; `service url` sem `api`, `service openapi` inexistente, TUI sem as linhas e manuais sem o command | GREEN, 2026-12-08: `bun test shared/tests/service-openapi-cli.test.ts` 4 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-004, FR-007, AC-016 | AC-016 na seção 6 | caso `AC-016` em shared/tests/service-openapi-cli.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-016` | RED válido, 2026-12-08: `bun test shared/tests/service-openapi-cli.test.ts` 0 pass, 4 fail; `service url` sem `api`, `service openapi` inexistente, TUI sem as linhas e manuais sem o command | GREEN, 2026-12-08: `bun test shared/tests/service-openapi-cli.test.ts` 4 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-004, FR-007, NFR-003, AC-017 | AC-017 na seção 6 | caso `AC-017` em shared/tests/service-openapi-cli.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-017` | RED válido, 2026-12-08: `bun test shared/tests/service-openapi-cli.test.ts` 0 pass, 4 fail; `service url` sem `api`, `service openapi` inexistente, TUI sem as linhas e manuais sem o command | GREEN, 2026-12-08: `bun test shared/tests/service-openapi-cli.test.ts` 4 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-001, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-002, AC-018 | AC-018 na seção 6 | caso `AC-018` em web/e2e/api.e2e.ts com marcador próprio `SPECSFY: SPEC-0050 AC-018` e o caso de registro da jornada em shared/tests/service-web-swagger.test.ts | RED válido, 2026-12-08: `SV_E2E_PORT=7649 bun run web/e2e/run.ts api` 12 pass, 4 fail; a jornada api não acha o item API nem o título da tela /api-docs | GREEN, 2026-12-08: `SV_E2E_PORT=7649 bun run web/e2e/run.ts api` 16 pass, 0 fail (4 da jornada api) | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-004, FR-007, NFR-003, AC-019 | AC-019 na seção 6 | caso `AC-019` em shared/tests/service-openapi-cli.test.ts com marcador próprio `SPECSFY: SPEC-0050 AC-019` | RED válido, 2026-12-08: `bun test shared/tests/service-openapi-cli.test.ts` 0 pass, 4 fail; `service url` sem `api`, `service openapi` inexistente, TUI sem as linhas e manuais sem o command | GREEN, 2026-12-08: `bun test shared/tests/service-openapi-cli.test.ts` 4 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |
| US-001, FR-002, FR-006, AC-020 | AC-020 na seção 6 | caso `AC-020` em web/tests/api-explorer.test.tsx com marcador próprio `SPECSFY: SPEC-0050 AC-020` | Verde desde o início, 2026-12-08: o redirecionamento ao login vale para toda rota nova; o caso guarda que o Swagger não carrega nem pede o documento sem sessão | GREEN, 2026-12-08: `bun test tests/api-explorer.test.tsx` em `web/` 7 pass, 0 fail | Regressão, 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100% |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-005, AC-006, AC-018, AC-020 | Integração e e2e | `bun test web/tests/api-explorer.test.tsx` e `bun run web/e2e/run.ts api` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| US-002 | AC-008, AC-009, AC-014, AC-018 | Integração e e2e | `bun test web/tests/api-explorer.test.tsx` e `bun test shared/tests/service-api-openapi-explorer.test.ts` e `bun run web/e2e/run.ts api` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| US-003 | AC-010, AC-011, AC-012, AC-013 | Integração | `bun test shared/tests/service-api-openapi-explorer.test.ts` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| US-004 | AC-015, AC-016, AC-017, AC-019 | Integração | `bun test shared/tests/service-openapi-cli.test.ts` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| FR-001 | AC-002, AC-003, AC-004, AC-007 | Integração | `bun test web/tests/api-explorer.test.tsx` e `bun test shared/tests/service-web-swagger.test.ts` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| FR-002 | AC-001, AC-005, AC-018, AC-020 | Integração e e2e | `bun test web/tests/api-explorer.test.tsx` e `bun run web/e2e/run.ts api` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| FR-003 | AC-001, AC-006, AC-018 | Integração e e2e | `bun test web/tests/api-explorer.test.tsx` e `bun run web/e2e/run.ts api` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| FR-004 | AC-007, AC-008, AC-009, AC-018 | Integração e e2e | `bun test web/tests/api-explorer.test.tsx` e `bun test shared/tests/service-api-openapi-explorer.test.ts` e `bun run web/e2e/run.ts api` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| FR-005 | AC-009, AC-010, AC-011, AC-012, AC-014 | Integração | `bun test shared/tests/service-api-openapi-explorer.test.ts` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| FR-006 | AC-012, AC-013, AC-020 | Integração | `bun test shared/tests/service-api-openapi-explorer.test.ts` e `bun test web/tests/api-explorer.test.tsx` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| FR-007 | AC-015, AC-016, AC-017, AC-019 | Integração | `bun test shared/tests/service-openapi-cli.test.ts` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| NFR-001 | AC-004, AC-007, AC-008, AC-013, AC-014, AC-018 | Integração e e2e | `bun test shared/tests/service-web-swagger.test.ts` e `bun test web/tests/api-explorer.test.tsx` e `bun test shared/tests/service-api-openapi-explorer.test.ts` e `bun run web/e2e/run.ts api` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| NFR-002 | AC-002, AC-003, AC-018 | Integração e e2e | `bun test web/tests/api-explorer.test.tsx` e `bun test shared/tests/service-web-swagger.test.ts` e `bun run web/e2e/run.ts api` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |
| NFR-003 | AC-006, AC-017, AC-019 | Integração | `bun test web/tests/api-explorer.test.tsx` e `bun test shared/tests/service-openapi-cli.test.ts` | Passed, 2026-12-08: os comandos da linha saem com 0 e `bun run validate` termina com 1455 pass, 0 fail |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed, 2026-12-08: `gate spec` sem erros nem avisos, 20 AC; `gate findings` sem pendência.
- **Comando**: `specsfy gate spec 50 --project . --allow-draft` e `specsfy gate findings 50 --project .`
- **Contagens**: US 4, FR 7, NFR 3, AC 20.
- **Achados**: nenhum achado.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-08: `gate tasks` sem erros (28 tarefas), `gate trace` com os 20 AC marcados, `gate evidence` passed; RED válido nos cinco arquivos de teste e na jornada e2e; AC-013 e AC-020 verdes desde o início por guardarem comportamento preservado.
- **Comando**: `specsfy gate tasks 50 --project .`, `specsfy gate evidence 50 --project .` e `specsfy gate trace 50 --project .`
- **Achados**: nenhum achado.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-08, aprovado pelo orquestrador depois de olhar as capturas da tela, revisar o relatório e rodar `bun run validate`, `bun run docs:coverage` e `bun run ebook:verify`. Conferências do lote em 2026-12-08: `bun run validate` 1455 pass, 0 fail, build ok; `web/` 290 pass; `docs:coverage` 100%; markdownlint 0 issues nos Markdown alterados; e2e `api` 16 pass, 0 fail na porta 7649; `gate spec`, `tasks`, `trace`, `acceptance` e `findings` com exit 0 e `gate evidence 50 --delivery` passed.
- **Comando**: `specsfy gate spec|tasks|trace|acceptance|findings 50 --project .` e `specsfy gate evidence 50 --delivery --project .`
- **Achados**: Pending.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/api-explorer.test.tsx — Refs: AC-001, US-001, FR-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-002, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/api-explorer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0050 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-002","FR-003"],"files":["web/tests/api-explorer.test.tsx"],"commands":[{"run":"bun test web/tests/api-explorer.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/api-explorer.test.tsx — Refs: AC-002, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/api-explorer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0050 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001","NFR-002"],"files":["web/tests/api-explorer.test.tsx"],"commands":[{"run":"bun test web/tests/api-explorer.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-003] Derivar do AC-003 um caso `bun test` falhando em shared/tests/service-web-swagger.test.ts — Refs: AC-003, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, FR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-web-swagger.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","FR-001","NFR-002"],"files":["shared/tests/service-web-swagger.test.ts"],"commands":[{"run":"bun test shared/tests/service-web-swagger.test.ts","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-003] Derivar do AC-004 um caso `bun test` falhando em shared/tests/service-web-swagger.test.ts — Refs: AC-004, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, FR-001, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-web-swagger.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","FR-001","NFR-001"],"files":["shared/tests/service-web-swagger.test.ts"],"commands":[{"run":"bun test shared/tests/service-web-swagger.test.ts","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-001] Derivar do AC-005 um caso `bun test` falhando em web/tests/api-explorer.test.tsx — Refs: AC-005, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-001, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/api-explorer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0050 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-001","FR-002"],"files":["web/tests/api-explorer.test.tsx"],"commands":[{"run":"bun test web/tests/api-explorer.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-001] Derivar do AC-006 um caso `bun test` falhando em web/tests/api-explorer.test.tsx — Refs: AC-006, US-001, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-001, FR-003, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/api-explorer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0050 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-001","FR-003","NFR-003"],"files":["web/tests/api-explorer.test.tsx"],"commands":[{"run":"bun test web/tests/api-explorer.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-003] Derivar do AC-007 um caso `bun test` falhando em web/tests/api-explorer.test.tsx — Refs: AC-007, FR-001, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, FR-001, FR-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/api-explorer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0050 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","FR-001","FR-004","NFR-001"],"files":["web/tests/api-explorer.test.tsx"],"commands":[{"run":"bun test web/tests/api-explorer.test.tsx","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-002] Derivar do AC-008 um caso `bun test` falhando em web/tests/api-explorer.test.tsx — Refs: AC-008, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-002, FR-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/api-explorer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0050 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-002","FR-004","NFR-001"],"files":["web/tests/api-explorer.test.tsx"],"commands":[{"run":"bun test web/tests/api-explorer.test.tsx","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-002] Derivar do AC-009 um caso `bun test` falhando em shared/tests/service-api-openapi-explorer.test.ts — Refs: AC-009, US-002, FR-004, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-002, FR-004, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-api-openapi-explorer.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-002","FR-004","FR-005"],"files":["shared/tests/service-api-openapi-explorer.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-openapi-explorer.test.ts","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-003] Derivar do AC-010 um caso `bun test` falhando em shared/tests/service-api-openapi-explorer.test.ts — Refs: AC-010, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-003, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-api-openapi-explorer.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-003","FR-005"],"files":["shared/tests/service-api-openapi-explorer.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-openapi-explorer.test.ts","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-003] Derivar do AC-011 um caso `bun test` falhando em shared/tests/service-api-openapi-explorer.test.ts — Refs: AC-011, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-003, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-api-openapi-explorer.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-003","FR-005"],"files":["shared/tests/service-api-openapi-explorer.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-openapi-explorer.test.ts","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-003] Derivar do AC-012 um caso `bun test` falhando em shared/tests/service-api-openapi-explorer.test.ts — Refs: AC-012, US-003, FR-005, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-003, FR-005, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-api-openapi-explorer.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-003","FR-005","FR-006"],"files":["shared/tests/service-api-openapi-explorer.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-openapi-explorer.test.ts","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-003] Derivar do AC-013 um caso `bun test` falhando em shared/tests/service-api-openapi-explorer.test.ts — Refs: AC-013, US-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-003, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-api-openapi-explorer.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-003","FR-006","NFR-001"],"files":["shared/tests/service-api-openapi-explorer.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-openapi-explorer.test.ts","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-002] Derivar do AC-014 um caso `bun test` falhando em shared/tests/service-api-openapi-explorer.test.ts — Refs: AC-014, US-002, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-002, FR-005, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-api-openapi-explorer.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-002","FR-005","NFR-001"],"files":["shared/tests/service-api-openapi-explorer.test.ts"],"commands":[{"run":"bun test shared/tests/service-api-openapi-explorer.test.ts","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-004] Derivar do AC-015 um caso `bun test` falhando em shared/tests/service-openapi-cli.test.ts — Refs: AC-015, US-004, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-004, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-openapi-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-004","FR-007"],"files":["shared/tests/service-openapi-cli.test.ts"],"commands":[{"run":"bun test shared/tests/service-openapi-cli.test.ts","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-004] Derivar do AC-016 um caso `bun test` falhando em shared/tests/service-openapi-cli.test.ts — Refs: AC-016, US-004, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-004, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-openapi-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-004","FR-007"],"files":["shared/tests/service-openapi-cli.test.ts"],"commands":[{"run":"bun test shared/tests/service-openapi-cli.test.ts","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-004] Derivar do AC-017 um caso `bun test` falhando em shared/tests/service-openapi-cli.test.ts — Refs: AC-017, US-004, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-004, FR-007, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-openapi-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-004","FR-007","NFR-003"],"files":["shared/tests/service-openapi-cli.test.ts"],"commands":[{"run":"bun test shared/tests/service-openapi-cli.test.ts","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-001] Derivar do AC-018 um caso `bun test` falhando em web/e2e/api.e2e.ts — Refs: AC-018, US-001, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-001, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/e2e/api.e2e.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-001","US-002","FR-002","FR-003","FR-004","NFR-001","NFR-002"],"files":["web/e2e/api.e2e.ts"],"commands":[{"run":"bun run web/e2e/run.ts api","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-004] Derivar do AC-019 um caso `bun test` falhando em shared/tests/service-openapi-cli.test.ts — Refs: AC-019, US-004, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-004, FR-007, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-openapi-cli.test.ts` o caso com o marcador `SPECSFY: SPEC-0050 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-004","FR-007","NFR-003"],"files":["shared/tests/service-openapi-cli.test.ts"],"commands":[{"run":"bun test shared/tests/service-openapi-cli.test.ts","exit":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-001] Derivar do AC-020 um caso `bun test` falhando em web/tests/api-explorer.test.tsx — Refs: AC-020, US-001, FR-002, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-001, FR-002, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/api-explorer.test.tsx` o caso com o marcador `SPECSFY: SPEC-0050 AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: registrado na seção 11.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-020 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-001","FR-002","FR-006"],"files":["web/tests/api-explorer.test.tsx"],"commands":[{"run":"bun test web/tests/api-explorer.test.tsx","exit":1}]} -->

#### Fase 2 — Documento, build, tela, terminal e documentação

- [x] T021 [CODE] [US-003] Completar o documento OpenAPI (tags, resumos, descrições, segurança por rota, rotas de autenticação, configurações, healthz e MCP, marca de escrita) em shared/service/api/openapi.ts e shared/service/api/routes.ts — Refs: AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, FR-005, FR-006, FR-004, NFR-001 — Depends: T009, T010, T011, T012, T013, T014
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Completar o documento OpenAPI (tags, resumos, descrições, segurança por rota, rotas de autenticação, configurações, healthz e MCP, marca de escrita) em shared/service/api/openapi.ts e shared/service/api/routes.ts.
  - [x] **VERIFY**: `bun test shared/tests/service-api-openapi-explorer.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (documento, build, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a web ganha a tela API).
  <!-- specsfy:evidence {"task":"T021","refs":["AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","FR-005","FR-006","FR-004","NFR-001"],"files":["shared/service/api/openapi.ts","shared/service/api/routes.ts"],"commands":[{"run":"bun test shared/tests/service-api-openapi-explorer.test.ts","exit":0}]} -->

- [x] T022 [CODE] [US-001] Embutir o Swagger UI no build com hash e passar os caminhos por define em scripts/build-web.ts, sem mudar a CSP de shared/service/web/headers.ts — Refs: AC-003, AC-004, AC-007, FR-001, NFR-001, NFR-002 — Depends: T003, T004, T007
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Embutir o Swagger UI no build com hash e passar os caminhos por define em scripts/build-web.ts, sem mudar a CSP de shared/service/web/headers.ts.
  - [x] **VERIFY**: `bun test shared/tests/service-web-swagger.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (documento, build, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a web ganha a tela API).
  <!-- specsfy:evidence {"task":"T022","refs":["AC-003","AC-004","AC-007","FR-001","NFR-001","NFR-002"],"files":["scripts/build-web.ts","scripts/build.ts","package.json","bun.lock","shared/tests/web-build.test.ts","web/tests/refine-deps.json","web/tests/views-deps.json"],"commands":[{"run":"bun test shared/tests/service-web-swagger.test.ts","exit":0}]} -->

- [x] T023 [CODE] [US-001] Criar a tela API (consultar o detalhe de cada rota por botão do Swagger UI) com faixa, Swagger UI sob demanda, tema Petróleo e confirmação de escrita em web/src/features/api/ e o item e a rota /api-docs em web/src/app/modules.ts e web/src/app/App.tsx — Refs: AC-001, AC-002, AC-005, AC-006, AC-007, AC-008, AC-020, FR-002, FR-003, FR-004, FR-006, NFR-001, NFR-002, NFR-003 — Depends: T021, T022, T001, T002, T005, T006, T007, T008, T020
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar a tela API (consultar o detalhe de cada rota por botão do Swagger UI) com faixa, Swagger UI sob demanda, tema Petróleo e confirmação de escrita em web/src/features/api/ e o item e a rota /api-docs em web/src/app/modules.ts e web/src/app/App.tsx.
  - [x] **VERIFY**: `bun test web/tests/api-explorer.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da tela API em 390, 1366 e 1920 px, escuro e claro, e da TUI nos tamanhos de referência.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a web ganha a tela API).
  <!-- specsfy:evidence {"task":"T023","refs":["AC-001","AC-002","AC-005","AC-006","AC-007","AC-008","AC-020","FR-002","FR-003","FR-004","FR-006","NFR-001","NFR-002","NFR-003"],"files":["web/src/features/api/ApiPage.tsx","web/src/features/api/swagger.ts","web/src/features/api/swagger-theme.css","web/src/app/modules.ts","web/src/app/App.tsx","web/src/i18n/web-messages.ts","web/src/styles/app.css","web/src/components/shell/AppSidebar.tsx","web/src/components/shell/ShortcutsDialog.tsx","web/tests/shell.test.tsx"],"commands":[{"run":"cd web && bun test tests/api-explorer.test.tsx","exit":0}]} -->

- [x] T024 [CODE] [US-004] Acrescentar api ao service url, criar service openapi e as linhas API e OpenAPI no módulo Serviço em shared/commands/service.ts, shared/commands/service-openapi.ts e shared/tui/service.ts — Refs: AC-015, AC-016, AC-017, FR-007, NFR-003 — Depends: T021, T015, T016, T017
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Acrescentar api ao service url, criar service openapi e as linhas API e OpenAPI no módulo Serviço em shared/commands/service.ts, shared/commands/service-openapi.ts e shared/tui/service.ts.
  - [x] **VERIFY**: `bun test shared/tests/service-openapi-cli.test.ts` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da tela API em 390, 1366 e 1920 px, escuro e claro, e da TUI nos tamanhos de referência.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a web ganha a tela API).
  <!-- specsfy:evidence {"task":"T024","refs":["AC-015","AC-016","AC-017","FR-007","NFR-003"],"files":["shared/commands/service.ts","shared/commands/service-openapi.ts","shared/tui/service.ts","shared/tui/i18n.ts","shared/core/app/manifest.ts","shared/tests/service-commands.test.ts"],"commands":[{"run":"bun test shared/tests/service-openapi-cli.test.ts","exit":0}]} -->

- [x] T025 [CODE] [US-002] Jornada e2e da tela API em web/e2e/api.e2e.ts no ensaio da porta 7649 com HOME temporário e capturas em shots-0050 — Refs: AC-018, FR-002, FR-003, FR-004, NFR-001, NFR-002 — Depends: T023, T018
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Jornada e2e da tela API em web/e2e/api.e2e.ts no ensaio da porta 7649 com HOME temporário e capturas em shots-0050.
  - [x] **VERIFY**: `bun run web/e2e/run.ts api` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da tela API em 390, 1366 e 1920 px, escuro e claro, e da TUI nos tamanhos de referência.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a web ganha a tela API).
  <!-- specsfy:evidence {"task":"T025","refs":["AC-018","FR-002","FR-003","FR-004","NFR-001","NFR-002"],"files":["web/e2e/api.e2e.ts","web/e2e/run.ts","docs/images/web/api.png"],"commands":[{"run":"SV_E2E_PORT=7649 bun run web/e2e/run.ts api","exit":0}]} -->

- [x] T026 [CODE] [US-004] Atualizar os manuais das quatro edições com serviço, docs/comandos.md, docs/en/commands.md, o capítulo 12 do guia com captura, o glossário e a licença de terceiros — Refs: AC-019, FR-007, NFR-003 — Depends: T023, T024, T019
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar os manuais das quatro edições com serviço, docs/comandos.md, docs/en/commands.md, o capítulo 12 do guia com captura, o glossário e a licença de terceiros.
  - [x] **VERIFY**: `bun run docs:coverage` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (documento, build, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a web ganha a tela API).
  <!-- specsfy:evidence {"task":"T026","refs":["AC-019","FR-007","NFR-003"],"files":["docs/comandos.md","docs/en/commands.md","docs/user/12-servico-web-api-e-mcp.md","docs/user/11-problemas-e-glossario.md","remote/docs/cli.md","remote/docs/en/cli.md","server/docs/cli.md","server/docs/en/cli.md","linux/docs/cli.md","linux/docs/en/cli.md","omarchy/docs/cli.md","omarchy/docs/en/cli.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T027 [CODE] [US-001] Atualizar INTERFACE.md, VIEWSPEC.md, viewspec/0021-web-api-explorer/VIEWSPEC.md e o carimbo da Hallmark depois do sweep — Refs: AC-001, AC-005, AC-006, NFR-003 — Depends: T023, T001, T005, T006
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar INTERFACE.md, VIEWSPEC.md, viewspec/0021-web-api-explorer/VIEWSPEC.md e o carimbo da Hallmark depois do sweep.
  - [x] **VERIFY**: `bun test web/tests` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da tela API em 390, 1366 e 1920 px, escuro e claro, e da TUI nos tamanhos de referência.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a web ganha a tela API).
  <!-- specsfy:evidence {"task":"T027","refs":["AC-001","AC-005","AC-006","NFR-003"],"files":["INTERFACE.md","VIEWSPEC.md","viewspec/0021-web-api-explorer/VIEWSPEC.md","PROJECT.md"],"commands":[{"run":"cd web && bun test","exit":0}]} -->

- [x] T028 [CODE] [US-003] Regressão e evidência em specs/in-progress/0050-api-swagger-explorer/spec.md: validate, docs:coverage, markdownlint, e2e e gates — Refs: AC-010, AC-011, AC-018, AC-019, NFR-001, NFR-002, NFR-003 — Depends: T021, T022, T023, T024, T025, T026, T027, T010, T011, T018, T019
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Regressão e evidência em specs/in-progress/0050-api-swagger-explorer/spec.md: validate, docs:coverage, markdownlint, e2e e gates.
  - [x] **VERIFY**: `bun run validate` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (documento, build, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a web ganha a tela API).
  <!-- specsfy:evidence {"task":"T028","refs":["AC-010","AC-011","AC-018","AC-019","NFR-001","NFR-002","NFR-003"],"files":["specs/in-progress/0050-api-swagger-explorer/spec.md"],"commands":[{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T020 (RED) → T021 (documento) → T022 (build) → T023 (tela) → T024 (terminal) → T025 (e2e) → T026 (manuais) → T027 (documentos de interface e sweep) → T028 (regressão).
- Tarefas paralelas: T001 a T020; T021 e T022 tocam arquivos disjuntos. As tarefas de código são feitas por um só agente.
- Estratégia de MVP: T021 a T023 entregam a tela com o documento completo; T024 completa a paridade.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Documento da SPEC-0031, CSP da SPEC-0033, anatomia da SPEC-0046 e paleta da SPEC-0047; pacote `swagger-ui-dist` 5.x (Apache-2.0).

#### Riscos

- O Swagger UI pode precisar de estilo inline e esbarrar na CSP → tema por folha externa, React escreve estilo pelo CSSOM; a jornada e2e falha com qualquer violação de CSP no console.
- O Experimentar executa uma escrita real por engano → confirmação no navegador antes de cada POST, PATCH ou DELETE, e o serviço mantém plano, confirmação e sudo.
- O bundle de 1,8 MB pesa na primeira abertura → carregado só na tela API, com cache imutável.

#### Suposições

- `SwaggerUIBundle` aceita `domNode`, `layout: "BaseLayout"`, `validatorUrl: null`, `requestInterceptor` assíncrono e `persistAuthorization`, como na 5.36.0.

### 17. Decisões

- **DEC-001**: A tela fica num item próprio, API, no grupo Serviço da barra lateral, depois de Configurações, em `/api-docs`. Ela explora a API do serviço (mesmo grupo), não é uma configuração, e como página própria o Swagger UI usa toda a largura e chega em um clique. `/api` não serve: é o prefixo do serviço em `serve.ts`. O item fica sem tecla numérica para não mexer nas teclas dos módulos, que espelham a TUI.
- **DEC-002**: `swagger-ui-dist` (bundle pronto) no lugar de `swagger-ui-react`: o bundle oficial entra como arquivo estático com hash, fora do Bun.build, sem polyfills de Node no pacote da web e sem passar pela checagem de uma só folha de estilo; a página o carrega com um `<script src>` local, que `script-src 'self'` permite.
- **DEC-003**: `openapi.json` continua exigindo sessão ou chave da API, como fixa o teste AC-022 da spec 0031: o documento descreve a máquina (edição, módulos, QEMU) e a regra de acesso do serviço não muda.
- **DEC-004**: A tela pergunta antes de cada POST, PATCH ou DELETE (interceptador do Swagger UI). O serviço já exige plano, confirmação, PIN e sudo; a pergunta evita o clique acidental em Executar sobre uma rota como `DELETE /api/v1/settings/api-key`.
- **DEC-005**: `service openapi` existe porque o documento serve a quem integra sem navegador (gerar cliente, revisar num PR) e o `openapi.json` exige credencial; o command monta o mesmo documento localmente, sem o serviço. Não há tool do MCP: o MCP descreve as próprias tools.
- **DEC-006**: A CSP não muda: o tema vem da folha da web e o Swagger UI escreve estilos pelo CSSOM; nenhuma exceção em `style-src` foi necessária (conferido na jornada e2e).
- **DEC-007**: O teste de host externo olha o que o navegador carrega: `src`, `href`, `url()` e `@import` do HTML e das folhas de estilo, e as requisições reais da jornada. O bundle do Swagger UI contém textos com endereços (namespaces SVG, links de RFC e o validador padrão desligado), que não são carregados.
- **DEC-008**: Pesos medidos em 2026-12-08 com `buildWeb` no HEAD (`git archive`) e na árvore de trabalho: pacote inicial (HTML, JS e CSS da web) de 257.455 B para 260.606 B com gzip (+3.151 B, a tela API, o tema e os textos); Swagger UI à parte, carregado só em `/api-docs`, com 510.252 B com gzip (bundle e folha); binário `dist/setupvibe` de 144.144.560 B para 146.225.328 B (+2.080.768 B). O limite de 400 KB do teste da spec 0033 passa a valer para o pacote inicial.
- **DEC-009**: O carregamento do documento pelo Swagger UI chega ao `requestInterceptor` sem `method`; o guarda trata a ausência como GET (achado da jornada e2e). O e2e troca `hostname`, `binary.executable` e `binary.data_dir` da resposta de `/api/v1/system` por dados de exemplo nas capturas.
- **DEC-010**: Testes antigos que travavam a lista de dependências (`refine-deps.json`, `views-deps.json`), os subcommands do `service`, a sintaxe do grupo nos manuais, a barra lateral (item sem tecla) e o build da web (folha única e hosts) foram atualizados para incluir o `swagger-ui-dist`, o `service openapi` e o item API, mantendo cada restrição para o pacote da web.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornadas de `web/e2e/`).
