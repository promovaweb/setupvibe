# Especificação integrada: Painel no Tailscale, o SetupVibe pelo nome da máquina na tailnet

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0054 |
| Slug | 0054-tailscale-panel |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-08T21:00:00Z |
| Effort rationale | Fatia vertical nas quatro edições com serviço: leitura e escrita do Tailscale Serve com reconhecimento do que já existe, conflito e porta mudada, o serviço atrás do proxy (cookie, origem, WebSocket, URLs), CLI, API, MCP, visão nova na TUI e na web, manuais, capturas e jornada e2e, sem nunca escrever no Tailscale real. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components), security (proxy, exposure) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: visão Painel do Tailscale na web (/tailscale/panel) e visão Painel do módulo Tailscale da TUI |
| Atualizada em | 2026-12-08 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 08/12/2026 o Luiz pediu, nas palavras dele: "seria legal ter uma opção no
Tailscale chamada Painel, para habilitar o proxy reverso do tailscale para o
endereço do painel do setupvibe, sendo assim, conseguimos acessar o setupvibe
pelo nome da vps na rede". A captura está em
`specs/inbox/processed/2026-12-08-133826-painel-no-tailscale-publicar-o-setupvibe-pelo-nome-da-maquina-na-tailnet.md`.

Hoje a pessoa abre o painel do SetupVibe pelo IP e pela porta
(`http://100.64.0.1:7373`). Publicar o painel pelo nome da máquina exige
montar à mão um `tailscale serve` com a porta certa, sem saber se outro
serviço já ocupa o endereço, e o serviço não informa esse endereço em
`service url`.

#### Resultado desejado

Uma opção Painel no módulo Tailscale liga e desliga, com plano e confirmação,
o encaminhamento do Tailscale Serve de `https://<máquina>.<tailnet>.ts.net/`
para o serviço local do SetupVibe, só dentro da tailnet. A opção reconhece o
que já existe, explica o que impede ligar e qual é o próximo passo, nunca
sobrescreve outro destino sem confirmação e nunca abre o painel na internet.
O painel funciona inteiro pelo nome: entrada, operações ao vivo, API e MCP.

#### Métricas de sucesso

- Um command (`tailscale panel on`) deixa o painel em `https://<máquina>.<tailnet>.ts.net/`, conferido pelo estado lido depois.
- Zero escritas no Tailscale sem plano e sem confirmação; zero substituições de destino sem `--replace`; zero Funnel.
- `service url` lista o endereço da tailnet primeiro quando o Painel está ligado.
- Entrada, operação ao vivo (WebSocket) e mudança de estado funcionam pelo nome, com cookie `Secure`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Gerenciador da spec 0049 → `shared/tailscale/manage.ts` lê `serve status --json` (`serveConfig`, `serveEntries`), o estado (`nodeState`) e escreve por `runTailscale` com a regra de permissão e sudo (DEC-007 da 0049); `tailscale serve add` já publica `http://127.0.0.1:<porta>` em `--https=443 --set-path=/`. O Painel reaproveita essas funções, sem caminho paralelo.
- **R-002**: Endereço do serviço → `effectiveServiceAddress()` (`shared/service/server.ts`) devolve o host e a porta em uso, lidos do `service.lock` do serviço rodando, ou os de `service.host` e `service.port` quando ele não roda; `serviceLockOwner()` diz se há serviço vivo.
- **R-003**: Serviço atrás de proxy local → o Tailscale Serve chega pelo loopback com `X-Forwarded-For` (IP da tailnet), `X-Forwarded-Host` (nome `.ts.net`) e `X-Forwarded-Proto: https`. `viaHttps` (`auth/rate-limit.ts`) confia no `X-Forwarded-Proto` vindo do loopback e liga o `Secure` do cookie; `requireSameOrigin` (`auth/guard.ts`) aceita o `X-Forwarded-Host` vindo do loopback; o upgrade do WebSocket guarda `origin` e `host` para conferir a credencial (`router.ts`). A spec prova esse caminho com testes e corrige o que falhar.
- **R-004**: Endereços do serviço → `serviceUrls` e `apiUrls` (`shared/commands/service.ts`) listam uma URL por interface e preferem a do Tailscale; `service mcp-url` escolhe a mesma. Nenhum deles conhece o Serve.
- **R-005**: Executor falso → `shared/tests/fake-tailscale.ts` e `shared/tests/fixtures/tailscale/fake-cli.ts` guardam o estado do Serve num arquivo e registram cada argv; a web tem `web/e2e/fake-tailscale.ts` para a jornada.

#### Fontes e contexto consultados

- Specs `specs/completed/0049-tailscale-manager/spec.md`, `0029-service-mode-metrics-store`, `0030-web-auth-first-run-settings`, `0031` (credenciais e WebSocket, citada pelo router) e `0043-service-help-web-fixes`.
- `shared/tailscale/manage.ts`, `shared/commands/remote-tailscale.ts`, `shared/mcp/tailscale-manage.ts`, `shared/tui/tailscale.ts`, `web/src/modules/tailscale/`, `shared/service/server.ts`, `shared/service/auth/`, `shared/service/router.ts`, `shared/commands/service.ts` e `shared/commands/service-mcp-url.ts`.

#### Documentação consultada

- Documentação do Tailscale Serve (`tailscale serve --help` do cliente instalado, só leitura): `--bg`, `--https=<porta>`, `--set-path`, `off`, e os cabeçalhos `X-Forwarded-*` que o proxy envia.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Painel é uma visão nova ou um item de Serviços? → **A**: Visão nova chamada Painel, com um `Switch` "Publicar o painel na tailnet" (leitura do orquestrador já informada ao Luiz).
- **Q**: O painel pode ir para a internet? → **A**: Não. Só dentro da tailnet; o Painel nunca usa Funnel e recusa ligar quando o Funnel está aberto no endereço (DEC-002).
- **Q**: E quando o endereço já atende outro destino? → **A**: Mostra o conflito com o destino atual e só substitui com confirmação explícita (`--replace`) (DEC-002).
- **Q**: E quando a porta do serviço muda com o Painel ligado? → **A**: A visão acusa o desalinhamento e oferece corrigir; o serviço não escreve no Tailscale sozinho (DEC-004).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Leitura do estado do Painel: ligado ou desligado, endereço, destino, alinhamento e impedimentos.
- Ligar e desligar pelo Tailscale Serve, com plano, confirmação, conferência do estado e registro local do que o SetupVibe publicou.
- O serviço atrás do proxy: cookie `Secure`, origem e host aceitos, WebSocket, `service url`, URL do MCP e tela API.
- CLI `tailscale panel status|on|off`, rota `GET /api/v1/tailscale/panel`, ações `panel_*` da tool `tailscale_manage`, visão Painel na TUI e na web.
- Manuais pt e en, guia (capítulos 07 e 12), guias por edição, README, OpenAPI, glossário, capturas e jornada e2e.

#### Fora de escopo

- Funnel do painel, em qualquer forma.
- Certificados próprios, TLS no binário e proxies que não sejam o Tailscale Serve.
- Escrita automática no Tailscale pelo serviço ao mudar de porta.
- Edições sem serviço (macOS, Windows e WSL).
- `CHANGELOG.md`, versão e ebook.

#### Atores

- **Pessoa que administra a máquina**: liga o Painel pela web, pela TUI ou pelo terminal e abre o SetupVibe pelo nome da máquina.
- **Agente de IA**: lê e muda o Painel pela tool `tailscale_manage` e pela API.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade entre TUI e web (regra de 06/12/2026): a visão Painel existe nas duas e roda o mesmo command registrado, com plano, confirmação, progresso e resultado.
- **PR-002**: Escrita no Tailscale real desta máquina é proibida nos testes: todo teste de escrita usa o executor falso; `--dry-run` e `status` reais são permitidos.
- **PR-003**: Manuais atualizados no mesmo trabalho, com `bun run docs:coverage` em 100%.
- **PR-004**: Textos da interface e do plano em português na web e na TUI; nomes de commands e opções em inglês.

### 5. Histórias de usuário

#### US-001 — Abrir o SetupVibe pelo nome da máquina (P1)

Como pessoa que administra a máquina, quero ligar a opção Painel no módulo
Tailscale e abrir o SetupVibe em `https://<máquina>.<tailnet>.ts.net/`, para
não decorar IP e porta.

**Por que P1**: pedido direto do Luiz.
**Teste independente**: ligar o Painel pela web ou pela TUI com o Tailscale falso e conferir o endereço.
**Requisitos**: FR-001, FR-002, FR-003, FR-005

#### US-002 — Automatizar pelo terminal, pela API e pelo MCP (P1)

Como pessoa ou agente que automatiza a máquina, quero ler e mudar o Painel por
command, rota e tool, com o mesmo plano e a mesma confirmação, para scripts e
agentes fazerem o mesmo que a tela.

**Por que P1**: paridade de superfícies do SetupVibe 2.
**Teste independente**: rodar `tailscale panel status|on|off` e a tool `tailscale_manage`.
**Requisitos**: FR-001, FR-002, FR-003, FR-005

#### US-003 — O painel funciona inteiro pelo nome (P1)

Como pessoa que entrou pelo nome da máquina, quero entrar, operar ao vivo e ver
os endereços da API e do MCP, para usar o painel como se estivesse no IP.

**Por que P1**: sem isso o endereço novo abre mas não funciona.
**Teste independente**: requisições pelo proxy falso ao serviço de ensaio e `service url`.
**Requisitos**: FR-004, FR-006

### 6. Cenários BDD de aceite

#### AC-001 — O estado desligado mostra o endereço previsto e o destino local

**Cobre**: US-001, US-002, FR-001

```gherkin
@US-001 @US-002 @FR-001 @AC-001
Feature: Estado desligado

  Scenario: máquina conectada, sem Serve
    Given o Tailscale conectado com HTTPS na tailnet e o serviço rodando na porta 7650
    And nenhum endereço publicado no Serve
    When a pessoa roda tailscale panel status --json
    Then enabled é false e url é https://vps-01.tail1234.ts.net
    And target é http://127.0.0.1:7650, port é 7650 e não há impedimentos
```

#### AC-002 — O Painel reconhece um encaminhamento que já existe

**Cobre**: US-001, US-003, FR-001

```gherkin
@US-001 @US-003 @FR-001 @AC-002
Feature: Reconhecimento

  Scenario: Serve já aponta para o serviço
    Given o Serve publica https://vps-01.tail1234.ts.net/ para http://127.0.0.1:7650
    When a pessoa consulta o Painel
    Then enabled é true e o endereço é o publicado
    And outro destino em /app não é tratado como Painel
```

#### AC-003 — Cada impedimento tem código, explicação e próximo passo

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Impedimentos

  Scenario: o que impede ligar
    Given o cliente ausente, desconectado, sem HTTPS, o serviço parado, o endereço com outro destino ou com Funnel
    When a pessoa consulta o Painel
    Then cada caso traz o código (not_installed, not_connected, https_off, service_down, conflict, funnel_open)
    And a mensagem e o próximo passo em português
    And nenhuma consulta escreve no Tailscale
```

#### AC-004 — Ligar começa por um plano e confere o estado depois

**Cobre**: US-001, US-002, FR-002

```gherkin
@US-001 @US-002 @FR-002 @AC-004
Feature: Ligar

  Scenario: plano e execução
    Given a máquina sem Painel
    When a pessoa roda tailscale panel on --dry-run
    Then o plano mostra tailscale serve --bg --https=443 --set-path=/ http://127.0.0.1:7650 e nada é escrito
    When a pessoa roda tailscale panel on
    Then o Serve recebe essa escrita, o estado lido depois tem o destino e a saída traz a url
```

#### AC-005 — Outro destino só é substituído com --replace e o Funnel nunca

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-005
Feature: Conflito

  Scenario: endereço ocupado
    Given https://vps-01.tail1234.ts.net/ aponta para http://127.0.0.1:3000
    When a pessoa roda tailscale panel on sem --replace
    Then sai com 2, nomeia o destino atual e não escreve
    When roda com --replace
    Then o destino passa a ser o do painel
    And com o Funnel aberto no endereço o Painel recusa com 3, mesmo com --replace
```

#### AC-006 — Desligar remove só a entrada do Painel

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-006
Feature: Desligar

  Scenario: outras entradas intactas
    Given o Painel ligado e outros endereços publicados (/app, HTTP 80, TCP 5432, svc:grafana)
    When a pessoa roda tailscale panel off
    Then o Serve recebe tailscale serve --bg --https=443 --set-path=/ off
    And as outras entradas continuam
    And desligar um Painel já desligado não escreve nada
```

#### AC-007 — Com a porta do serviço mudada, o Painel acusa e corrige

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-007
Feature: Porta mudada

  Scenario: desalinhamento
    Given o SetupVibe publicou o painel na porta 7373 e o serviço passou para a 7650
    When a pessoa consulta o Painel
    Then enabled é true, aligned é false e o aviso nomeia as duas portas
    When roda tailscale panel on
    Then a entrada passa a apontar para a 7650 sem pedir --replace
```

#### AC-008 — service url e a URL do MCP mostram o endereço da tailnet

**Cobre**: US-003, FR-004

```gherkin
@US-003 @FR-004 @AC-008
Feature: Endereços do serviço

  Scenario: Painel ligado
    Given o Painel ligado
    When a pessoa roda service url --json
    Then a primeira URL é https://vps-01.tail1234.ts.net com panel true
    And a tela API e o OpenAPI usam esse endereço
    And sem o Painel a lista é a de antes
```

#### AC-009 — O serviço funciona atrás do proxy do Tailscale Serve

**Cobre**: US-003, FR-004, NFR-001

```gherkin
@US-003 @FR-004 @NFR-001 @AC-009
Feature: Serviço atrás do proxy

  Scenario: requisições vindas do Serve
    Given o serviço de ensaio e requisições do loopback com X-Forwarded-Proto https, X-Forwarded-Host e X-Forwarded-For da tailnet
    When a pessoa entra, muda um estado e abre o WebSocket ao vivo
    Then o cookie de sessão tem Secure
    And a origem https://vps-01.tail1234.ts.net é aceita e o WebSocket abre
    And a mesma origem vinda de fora do loopback é recusada
```

#### AC-010 — A API devolve o estado do Painel nas edições com serviço

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-010
Feature: Rota do Painel

  Scenario: leitura pela API
    Given a edição server
    When um cliente lê GET /api/v1/tailscale/panel
    Then recebe enabled, url, target, port, aligned e impediments
    And a rota aparece no OpenAPI
```

#### AC-011 — A tool tailscale_manage lê e muda o Painel com confirmação

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-011
Feature: Tool do MCP

  Scenario: agente
    Given a tool tailscale_manage
    When o agente pede panel_status, panel_on e panel_off
    Then a leitura vira tailscale panel status e as escritas começam pelo dry run
    And aplicar exige confirm, e substituir exige confirm_replace, que vira --replace
```

#### AC-012 — A TUI tem a visão Painel com plano, confirmação e resultado

**Cobre**: US-001, FR-003, FR-005, FR-006, NFR-002

```gherkin
@US-001 @FR-003 @FR-005 @FR-006 @NFR-002 @AC-012
Feature: Visão Painel da TUI

  Scenario: terminal
    Given o módulo Tailscale da TUI numa edição com serviço
    When a pessoa vai à visão Painel e aperta espaço
    Then vê o estado, o endereço, o destino e os impedimentos
    And a ação passa por plano, confirmação, progresso e resultado com tailscale panel on ou off
    And os quadros de 80×24, 100×30 e 130×40 batem com a tela
```

#### AC-013 — A web tem a visão Painel com Switch, endereço e impedimentos

**Cobre**: US-001, FR-003, FR-005, FR-006, NFR-002

```gherkin
@US-001 @FR-003 @FR-005 @FR-006 @NFR-002 @AC-013
Feature: Visão Painel da web

  Scenario: navegador
    Given /tailscale/panel numa edição com serviço
    When a página carrega
    Then há um switch "Publicar o painel na tailnet", o endereço com Copiar e Abrir e a porta local
    And ligar e desligar abrem o diálogo de operação com tailscale panel on ou off
    And o conflito pede a confirmação Substituir e manda replace
```

#### AC-014 — Manuais, guia e OpenAPI descrevem o Painel

**Cobre**: US-003, FR-004, FR-006

```gherkin
@US-003 @FR-004 @FR-006 @AC-014
Feature: Documentação

  Scenario: manuais
    Given os manuais pt e en das quatro edições com serviço e o guia
    When a pessoa procura o Painel
    Then o manual da CLI documenta tailscale panel status, on e off com as opções
    And os manuais do MCP e da TUI, os capítulos 07 e 12 e o glossário citam o Painel
```

#### AC-015 — Edições sem serviço não têm o Painel

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-015
Feature: Edições

  Scenario: macOS, Windows e WSL
    Given as edições remote, server, linux e omarchy e as edições macos, windows e wsl
    When a pessoa procura tailscale panel
    Then o command existe nas quatro primeiras
    And não existe nas outras três, nem a rota
```

#### AC-016 — A jornada no navegador cobre desligado, ligado e impedimento

**Cobre**: US-001, FR-006, NFR-002

```gherkin
@US-001 @FR-006 @NFR-002 @AC-016
Feature: Jornada do Painel

  Scenario: e2e
    Given o serviço de ensaio na porta 7650 com HOME temporário e o Tailscale falso
    When a jornada abre /tailscale/panel em 390 e 1366 px, escuro e claro
    Then a visão desligada, a ligada e a com impedimento cabem sem corte
    And as capturas da documentação são regravadas
```

### 7. Requisitos

#### Funcionais

- **FR-001**: A leitura do Painel devolve `enabled`, `url` (`https://<nome DNS da máquina>` mais a porta quando não é 443), `host`, `target`, `port`, `aligned`, a entrada reconhecida (`listen`, `path`, `target`) e `impediments` com `code`, `message` e `next`; reconhece a entrada registrada pelo SetupVibe ou, sem registro, uma entrada privada que já aponta para o serviço; nunca escreve.
- **FR-002**: `tailscale panel on` publica `--https=443 --set-path=/` para o destino do serviço pelo gerenciador da 0049 (`runTailscale`), com `--dry-run` e plano; recusa com o impedimento quando há; substitui outro destino só com `--replace`; corrige a própria entrada desalinhada; recusa sempre com o Funnel aberto no endereço; confere o estado lido depois e registra a entrada em `tailscale-panel.json`.
- **FR-003**: `tailscale panel off` remove só a entrada do Painel (`--https=<porta> --set-path=<caminho> off`), apaga o registro e não escreve quando o Painel já está desligado.
- **FR-004**: Atrás do Tailscale Serve o serviço marca o cookie `Secure`, aceita a origem e o host da tailnet, abre o WebSocket ao vivo e lista o endereço da tailnet primeiro em `service url`, na tela API e em `service mcp-url` quando o Painel está ligado.
- **FR-005**: O Painel existe como command (`tailscale panel status|on|off`), rota `GET /api/v1/tailscale/panel`, ações `panel_status`, `panel_on` e `panel_off` da tool `tailscale_manage`, visão Painel na TUI e em `/tailscale/panel` na web, nas edições remote, server, linux e omarchy; não existe em macos, windows e wsl.
- **FR-006**: Manuais pt e en, guia (capítulos 07 e 12), guias por edição, README, OpenAPI, glossário, quadros de referência da TUI, capturas da web e da TUI e a jornada e2e mostram o Painel.

#### Não funcionais

- **NFR-001**: Segurança da exposição: o painel nunca vai para a internet, nenhum destino é substituído sem confirmação, as consultas não escrevem e os testes nunca chamam o Tailscale real. **Verificação**: casos com o executor falso, que registra cada argv.
- **NFR-002**: Layout sem corte em 390 e 1366 px nos dois temas e TUI em 80×24, 100×30 e 130×40. **Verificação**: jornada e2e e quadros de referência.

#### Erros e casos-limite

- Cliente ausente → `not_installed`, próximo passo `setupvibe <edição> init`; `on` sai com 6.
- Desconectado → `not_connected`, próximo passo `setupvibe <edição> tailscale login`; `on` sai com 3.
- HTTPS ou MagicDNS desligados na tailnet → `https_off`, próximo passo: ativar MagicDNS e HTTPS Certificates em login.tailscale.com/admin/dns; `on` sai com 3.
- Serviço parado → `service_down`, próximo passo `setupvibe <edição> service install`; `on` sai com 3.
- Endereço com outro destino → `conflict` com o destino atual; `on` sem `--replace` sai com 2.
- Funnel aberto no endereço → `funnel_open`; `on` sai com 3 mesmo com `--replace`.
- Serviço escutando num IP específico → o destino usa esse IP, não 127.0.0.1.
- Painel publicado em outra porta da tailnet (8443) → reconhecido, com a URL dessa porta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | visão Painel da web e da TUI | specify, implement |
| ui-components | components | SwitchRow, SummaryStrip, StatusBadge e OperationDialog reaproveitados | tasks, implement |
| security | proxy, exposure | serviço atrás do proxy, nunca Funnel, conflito | specify, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (escopo `app`) e as skills `setupvibe-v2-dev` e
`setupvibe-docs`.

#### Contexto existente

- Bun 1.4.5, React 19 com Tailwind 4 e `wouter` na web; OpenTUI 0.9.9 na TUI; Termfy para CLI, MCP e registro de commands.

#### Arquitetura e módulos

- `shared/tailscale/panel.ts` (novo): `panelDeps` (endereço e estado do serviço, substituíveis nos testes), `panelTarget`, `panelStatus` (leitura pura sobre `serveConfig`, `nodeState` e o registro), `panelPlan` e o registro `tailscale-panel.json` em `statePath`.
- `shared/commands/remote-tailscale.ts`: subárvore `panel` com `status`, `on` (`--replace`, `--dry-run`) e `off` (`--dry-run`).
- `shared/service/api/routes/modules.ts` e `shared/service/api/openapi.ts`: `GET /api/v1/tailscale/panel`.
- `shared/mcp/tailscale-manage.ts`: ações `panel_status`, `panel_on`, `panel_off`, `replace` e `confirm_replace`.
- `shared/commands/service.ts` e `service-mcp-url.ts`: endereço do Painel primeiro.
- `shared/tui/tailscale.ts` e `shared/tui/i18n.ts`: visão Painel.
- `web/src/modules/tailscale/PanelView.tsx` (novo), `TailscalePage.tsx`, `web/src/app/modules.ts`, `web/src/lib/types.ts` e `web/src/i18n/web-messages.ts`.

#### Migrations

- Não aplicável: sem banco. O registro `tailscale-panel.json` fica no diretório de estado, com modo 0600.

#### Models

- `PanelStatus` e `PanelRecord` (seção 9).

#### Controllers e casos de uso

- Commands `tailscale panel status|on|off`; rota e tool chamam o mesmo command.

#### Views e experiência

- Visão Painel da web e da TUI (seção 10).

#### Queries e repositórios

- Leituras do cliente: `status --json` e `serve status --json`.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
shared/tailscale/panel.ts
shared/commands/{remote-tailscale,service,service-mcp-url}.ts
shared/mcp/tailscale-manage.ts
shared/service/api/{routes/modules,openapi}.ts
shared/tui/{tailscale,i18n}.ts
web/src/modules/tailscale/{PanelView,TailscalePage}.tsx
web/src/app/modules.ts
web/src/i18n/web-messages.ts
shared/tests/tailscale-panel.test.ts
shared/tests/service-proxy-panel.test.ts
shared/tests/tui-tailscale-panel.test.ts
web/tests/modules/tailscale-panel.test.tsx
shared/tests/tailscale-panel-docs.test.ts
web/e2e/tailscale.e2e.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| PanelStatus (leitura) | máquina | enabled, url, host, target, port, aligned, entry, impediments | Serve, serviço |
| PanelRecord | arquivo `tailscale-panel.json` | host, listen, path, target, at; escrito por `on`, apagado por `off` | entrada do Serve |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Painel | desligado | panel on | ligado | estado lido depois tem o destino; sem Funnel |
| Painel | ligado | porta do serviço muda | desalinhado | nada é escrito sozinho |
| Painel | desalinhado | panel on | ligado | só a entrada do Painel muda |
| Painel | ligado | panel off | desligado | outras entradas intactas |

#### Migração e retenção

- O registro só existe enquanto o Painel está ligado pelo SetupVibe.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Guia [`VIEWSPEC.md`](../../../VIEWSPEC.md); viewspec `viewspec/0024-web-tailscale-panel/VIEWSPEC.md`, criado por esta spec.

#### Stack e convenções de interface

- Web: React 19, Tailwind 4 com os tokens Petróleo, `SwitchRow`, `SummaryStrip`, `StatusBadge`, `Button`, `OperationDialog`, textos em `web/src/i18n/web-messages.ts`, ícones lucide.
- TUI: OpenTUI, textos em `shared/tui/i18n.ts` (pt-BR e en).

#### Telas e responsabilidades

- **Tailscale › Painel** (`/tailscale/panel`): estado, Switch, endereço, destino, impedimentos e conflito.
- **TUI › Tailscale › Painel**: a mesma informação; espaço liga e desliga.

#### Fluxo de informação e navegação

- A pessoa abre Tailscale › Painel, lê o estado, liga o Switch, confere o plano no diálogo e confirma; o resultado traz o endereço, que ela copia ou abre.

#### Menus e navegação principal

- **Menu**: subitem Painel do Tailscale — **Rótulo**: Painel — **Destino**: `/tailscale/panel`, depois de Funnel.

#### Formulários e ações

- Switch "Publicar o painel na tailnet": `tailscale panel on` ou `off` pelo `OperationDialog`.
- Botão "Corrigir" quando desalinhado: `tailscale panel on`.
- Conflito: diálogo de alerta "Substituir" que manda `replace`.

#### Composição e disposição

- Faixa: Estado, Endereço e Porta local; abaixo, o Switch com a explicação, o endereço com Copiar e Abrir e a lista de impedimentos com o próximo passo de cada um.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Painel | PanelView | estado, Switch e impedimentos | web/src/modules/tailscale/PanelView.tsx | SummaryStrip, SwitchRow, StatusBadge, OperationDialog | próprio | reuso |

#### Estados e acessibilidade

- Carregando, erro, sem cliente, desconectado e impedimento com `role=status`; o Switch tem nome acessível e descrição; os impedimentos usam símbolo, cor e palavra.

#### Contrato CRUD

- **Operações**: consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **consultar**: o estado do Painel abre no link do subitem Painel do Tailscale, e o detalhe é a própria visão — Tarefa: T020

Listar, criar, editar e apagar não se aplicam: o Painel é um interruptor de uma entrada.

#### Revisão visual durante o desenvolvimento

- A tarefa de interface confere bordas, espaçamentos, margens, padding e tipografia nas capturas de 390 e 1366 px, escuro e claro, pelo ensaio da porta 7650, e na TUI nos três tamanhos de referência.

#### APIs expostas

- `GET /api/v1/tailscale/panel`; `tailscale panel status|on|off`; ações `panel_*` da tool `tailscale_manage`.

#### APIs externas utilizadas

- Cliente local `tailscale` (`status --json`, `serve status --json`, `serve --bg`).

#### Documentação das APIs consultadas

- `tailscale serve --help` do cliente instalado.

#### Eventos e outros contratos

- Nenhum.

### 11. Estratégia TDD

- **Unidade**: `panelTarget` e a leitura pura de `panelStatus`.
- **Integração/contrato**: commands com o executor falso, rota, tool, serviço de ensaio com cabeçalhos do proxy, TUI no renderer de teste, web com o harness.
- **BDD/aceite**: o Gherkin da seção 6 orienta cada caso; nenhum `.feature` é criado.
- **Runner TDD**: `bun test`.
- **E2E**: jornada `web/e2e/tailscale.e2e.ts` na porta 7650 com `HOME` temporário e o Tailscale falso.
- **Verificação manual**: leitura das capturas de `shots-0054/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, US-002, FR-001, AC-001 | AC-001 na seção 6 | caso `AC-001` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-001` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: `panelDeps` indefinido: o módulo shared/tailscale/panel.ts não existia. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-001, US-003, FR-001, AC-002 | AC-002 na seção 6 | caso `AC-002` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-002` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: `panelDeps` indefinido: sem leitura do Painel nem impedimentos. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-001, FR-001, NFR-001, AC-003 | AC-003 na seção 6 | caso `AC-003` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-003` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: `panelDeps` indefinido: sem a recusa por Funnel aberto. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-001, US-002, FR-002, AC-004 | AC-004 na seção 6 | caso `AC-004` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-004` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: `panelDeps` indefinido: sem o plano `tailscale serve --bg --https=443 --set-path=/`. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-002, FR-002, NFR-001, AC-005 | AC-005 na seção 6 | caso `AC-005` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-005` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: `panelDeps` indefinido: sem a recusa por conflito e o `--replace`. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-001, FR-003, NFR-001, AC-006 | AC-006 na seção 6 | caso `AC-006` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-006` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: `panelDeps` indefinido: sem o `off` que remove só a entrada do painel. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-001, FR-001, FR-002, AC-007 | AC-007 na seção 6 | caso `AC-007` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-007` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: `panelDeps` indefinido: sem o desalinhamento de porta. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-003, FR-004, AC-008 | AC-008 na seção 6 | caso `AC-008` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-008` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: `service url` sem a entrada `tailscale serve` com `panel: true`. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-003, FR-004, NFR-001, AC-009 | AC-009 na seção 6 | caso `AC-009` em shared/tests/service-proxy-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-009` | Observado em 2026-12-08: `bun test shared/tests/service-proxy-panel.test.ts` saiu com 1: POST `tailscale panel` recusado com 403 `command_not_allowed`. | Observado em 2026-12-08: `bun test shared/tests/service-proxy-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-002, FR-005, AC-010 | AC-010 na seção 6 | caso `AC-010` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-010` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: `GET /api/v1/tailscale/panel` respondeu 404. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-002, FR-005, AC-011 | AC-011 na seção 6 | caso `AC-011` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-011` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: a tool `tailscale_manage` não tinha as ações `panel_*`. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-001, FR-003, FR-005, FR-006, NFR-002, AC-012 | AC-012 na seção 6 | caso `AC-012` em shared/tests/tui-tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-012` | Observado em 2026-12-08: `bun test shared/tests/tui-tailscale-panel.test.ts` saiu com 1: `panelDeps` indefinido e sem a visão Painel na TUI. | Observado em 2026-12-08: `bun test shared/tests/tui-tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-001, FR-003, FR-005, FR-006, NFR-002, AC-013 | AC-013 na seção 6 | caso `AC-013` em web/tests/modules/tailscale-panel.test.tsx com marcador próprio `SPECSFY: SPEC-0054 AC-013` | Observado em 2026-12-08: `bun test web/tests/modules/tailscale-panel.test.tsx` saiu com 1: sem a visão `/tailscale/panel` nem o Switch "Publicar o painel na tailnet". | Observado em 2026-12-08: `bun test web/tests/modules/tailscale-panel.test.tsx` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-003, FR-004, FR-006, AC-014 | AC-014 na seção 6 | caso `AC-014` em shared/tests/tailscale-panel-docs.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-014` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel-docs.test.ts` saiu com 1: os manuais não citavam `tailscale panel status`. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel-docs.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-002, FR-005, AC-015 | AC-015 na seção 6 | caso `AC-015` em shared/tests/tailscale-panel.test.ts com marcador próprio `SPECSFY: SPEC-0054 AC-015` | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 1: sem o subcommand `panel` nas quatro edições. | Observado em 2026-12-08: `bun test shared/tests/tailscale-panel.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |
| US-001, FR-006, NFR-002, AC-016 | AC-016 na seção 6 | caso `AC-016` em web/tests/modules/tailscale-panel.test.tsx com marcador próprio `SPECSFY: SPEC-0054 AC-016` | Observado em 2026-12-08: `bun test web/tests/modules/tailscale-panel.test.tsx` saiu com 1: a jornada web/e2e/tailscale.e2e.ts não visitava `/tailscale/panel`. | Observado em 2026-12-08: `bun test web/tests/modules/tailscale-panel.test.tsx` saiu com 0; jornada `bun run web/e2e/run.ts tailscale` na porta 7650 com 17 checagens e 0 falhas. | Passou em 2026-12-08: `bun run validate` (typecheck, 1534 testes e build) com 0 falhas. |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-004, AC-006, AC-007, AC-012, AC-013, AC-016 | Integração | `bun test shared/tests/tailscale-panel.test.ts shared/tests/tui-tailscale-panel.test.ts web/tests/modules/tailscale-panel.test.tsx` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| US-002 | AC-001, AC-004, AC-005, AC-010, AC-011, AC-015 | Integração | `bun test shared/tests/tailscale-panel.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| US-003 | AC-002, AC-008, AC-009, AC-014 | Integração | `bun test shared/tests/tailscale-panel.test.ts shared/tests/service-proxy-panel.test.ts shared/tests/tailscale-panel-docs.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-001 | AC-001, AC-002, AC-003, AC-007 | Integração | `bun test shared/tests/tailscale-panel.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-002 | AC-004, AC-005, AC-007 | Integração | `bun test shared/tests/tailscale-panel.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-003 | AC-006, AC-012, AC-013 | Integração | `bun test shared/tests/tailscale-panel.test.ts shared/tests/tui-tailscale-panel.test.ts web/tests/modules/tailscale-panel.test.tsx` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-004 | AC-008, AC-009, AC-014 | Integração | `bun test shared/tests/tailscale-panel.test.ts shared/tests/service-proxy-panel.test.ts shared/tests/tailscale-panel-docs.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-005 | AC-010, AC-011, AC-012, AC-013, AC-015 | Integração | `bun test shared/tests/tailscale-panel.test.ts shared/tests/tui-tailscale-panel.test.ts web/tests/modules/tailscale-panel.test.tsx` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-006 | AC-012, AC-013, AC-014, AC-016 | Integração | `bun test shared/tests/tui-tailscale-panel.test.ts web/tests/modules/tailscale-panel.test.tsx shared/tests/tailscale-panel-docs.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| NFR-001 | AC-003, AC-005, AC-006, AC-009 | Integração | `bun test shared/tests/tailscale-panel.test.ts shared/tests/service-proxy-panel.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| NFR-002 | AC-012, AC-013, AC-016 | Integração | `bun test shared/tests/tui-tailscale-panel.test.ts web/tests/modules/tailscale-panel.test.tsx` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed em 2026-12-08
- **Comando**: `specsfy gate spec 54 --project . --allow-draft` e `specsfy gate findings 54 --project .`
- **Achados**: nenhum aberto; CRUD ajustado para `consultar` (T020).
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-08
- **Comando**: `specsfy gate tasks 54 --project .`, `specsfy gate evidence 54 --project .` e `specsfy gate trace 54 --project .`
- **Achados**: nenhum aberto; RED observado nos 16 casos antes do código.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-08, aprovado pelo orquestrador depois de olhar as capturas da visão Painel ligada e com impedimento, revisar o relatório e rodar `bun run validate`, `bun run docs:coverage` e `bun run ebook:verify`. Nenhuma escrita foi feita no Tailscale real. Antes: Pending
- **Comando**: `specsfy gate spec|tasks|trace|acceptance|findings 54 --project .` e `specsfy gate evidence 54 --delivery --project .`
- **Achados**: evidência de entrega registrada em 2026-12-08 (`gate evidence 54 --delivery`); o gate fica Pending até a revisão do orquestrador.

### 14. Tarefas

Formato:

`- [x] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-001, US-001, US-002, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, US-002, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","US-002","FR-001"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-002, US-001, US-003, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, US-003, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","US-003","FR-001"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-001, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-001","NFR-001"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-004, US-001, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, US-002, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","US-002","FR-002"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-002] Derivar do AC-005 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-005, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-002, FR-002, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-002","FR-002","NFR-001"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-001] Derivar do AC-006 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-006, US-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-001, FR-003, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-001","FR-003","NFR-001"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-001] Derivar do AC-007 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-007, US-001, FR-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-001, FR-001, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-001","FR-001","FR-002"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-003] Derivar do AC-008 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-008, US-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-003, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-003","FR-004"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-003] Derivar do AC-009 um caso `bun test` falhando em shared/tests/service-proxy-panel.test.ts — Refs: AC-009, US-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-003, FR-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/service-proxy-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-003","FR-004","NFR-001"],"files":["shared/tests/service-proxy-panel.test.ts"],"commands":[{"run":"bun test shared/tests/service-proxy-panel.test.ts","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-002] Derivar do AC-010 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-010, US-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-002, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-002","FR-005"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-002] Derivar do AC-011 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-011, US-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-002, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-002","FR-005"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-001] Derivar do AC-012 um caso `bun test` falhando em shared/tests/tui-tailscale-panel.test.ts — Refs: AC-012, US-001, FR-003, FR-005, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-001, FR-003, FR-005, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-001","FR-003","FR-005","FR-006","NFR-002"],"files":["shared/tests/tui-tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tui-tailscale-panel.test.ts","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-001] Derivar do AC-013 um caso `bun test` falhando em web/tests/modules/tailscale-panel.test.tsx — Refs: AC-013, US-001, FR-003, FR-005, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-001, FR-003, FR-005, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/tailscale-panel.test.tsx` o caso com o marcador `SPECSFY: SPEC-0054 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-001","FR-003","FR-005","FR-006","NFR-002"],"files":["web/tests/modules/tailscale-panel.test.tsx"],"commands":[{"run":"bun test web/tests/modules/tailscale-panel.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-003] Derivar do AC-014 um caso `bun test` falhando em shared/tests/tailscale-panel-docs.test.ts — Refs: AC-014, US-003, FR-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-003, FR-004, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel-docs.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-003","FR-004","FR-006"],"files":["shared/tests/tailscale-panel-docs.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel-docs.test.ts","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-002] Derivar do AC-015 um caso `bun test` falhando em shared/tests/tailscale-panel.test.ts — Refs: AC-015, US-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-002, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-panel.test.ts` o caso com o marcador `SPECSFY: SPEC-0054 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-002","FR-005"],"files":["shared/tests/tailscale-panel.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-001] Derivar do AC-016 um caso `bun test` falhando em web/tests/modules/tailscale-panel.test.tsx — Refs: AC-016, US-001, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-001, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/tailscale-panel.test.tsx` o caso com o marcador `SPECSFY: SPEC-0054 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-001","FR-006","NFR-002"],"files":["web/tests/modules/tailscale-panel.test.tsx"],"commands":[{"run":"bun test web/tests/modules/tailscale-panel.test.tsx","exit":1}]} -->

#### Fase 2 — Painel, superfícies, documentação e regressão

- [x] T017 [CODE] [US-002] Criar a leitura e a escrita do Painel e os commands em shared/tailscale/panel.ts e shared/commands/remote-tailscale.ts — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-015, US-001, US-002, FR-001, FR-002, FR-003, FR-005, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T015
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar a leitura e a escrita do Painel e os commands em shared/tailscale/panel.ts e shared/commands/remote-tailscale.ts.
  - [x] **VERIFY**: `bun test shared/tests/tailscale-panel.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contratos, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Tailscale ganha o Painel).
  <!-- specsfy:evidence {"task":"T017","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-015","US-001","US-002","FR-001","FR-002","FR-003","FR-005","NFR-001"],"files":["shared/tailscale/panel.ts","shared/commands/remote-tailscale.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts","exit":0}]} -->

- [x] T018 [CODE] [US-003] Pôr o endereço do Painel em service url, mcp-url e na API, a rota e a tool, e provar o serviço atrás do proxy em shared/commands/service.ts, shared/commands/service-mcp-url.ts, shared/service/api/routes/modules.ts, shared/service/api/openapi.ts e shared/mcp/tailscale-manage.ts — Refs: AC-008, AC-009, AC-010, AC-011, US-002, US-003, FR-004, FR-005 — Depends: T008, T009, T010, T011, T017
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Pôr o endereço do Painel em service url, mcp-url e na API, a rota e a tool, e provar o serviço atrás do proxy em shared/commands/service.ts, shared/commands/service-mcp-url.ts, shared/service/api/routes/modules.ts, shared/service/api/openapi.ts e shared/mcp/tailscale-manage.ts.
  - [x] **VERIFY**: `bun test shared/tests/tailscale-panel.test.ts shared/tests/service-proxy-panel.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contratos, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Tailscale ganha o Painel).
  <!-- specsfy:evidence {"task":"T018","refs":["AC-008","AC-009","AC-010","AC-011","US-002","US-003","FR-004","FR-005"],"files":["shared/commands/service.ts","shared/commands/service-mcp-url.ts","shared/service/api/routes/modules.ts","shared/mcp/tailscale-manage.ts"],"commands":[{"run":"bun test shared/tests/tailscale-panel.test.ts shared/tests/service-proxy-panel.test.ts","exit":0}]} -->

- [x] T019 [CODE] [US-001] Criar a visão Painel da TUI em shared/tui/tailscale.ts e shared/tui/i18n.ts e gravar os quadros de referência — Refs: AC-012, US-001, FR-003, FR-005, FR-006, NFR-002 — Depends: T012, T017
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar a visão Painel da TUI em shared/tui/tailscale.ts e shared/tui/i18n.ts e gravar os quadros de referência.
  - [x] **VERIFY**: `bun test shared/tests/tui-tailscale-panel.test.ts` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas e quadros (390 e 1366 px, escuro e claro; TUI em 80×24, 100×30 e 130×40).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Tailscale ganha o Painel).
  <!-- specsfy:evidence {"task":"T019","refs":["AC-012","US-001","FR-003","FR-005","FR-006","NFR-002"],"files":["shared/tui/tailscale.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-tailscale-panel.test.ts","exit":0}]} -->

- [x] T020 [CODE] [US-001] Criar a visão Painel da web (o link do subitem Painel abre a tela de detalhe do estado) em web/src/modules/tailscale/PanelView.tsx, TailscalePage.tsx, web/src/app/modules.ts e web/src/i18n/web-messages.ts e a jornada em web/e2e/tailscale.e2e.ts — Refs: AC-013, AC-016, US-001, FR-003, FR-005, FR-006, NFR-002 — Depends: T013, T016, T018
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar a visão Painel da web (o link do subitem Painel abre a tela de detalhe do estado) em web/src/modules/tailscale/PanelView.tsx, TailscalePage.tsx, web/src/app/modules.ts e web/src/i18n/web-messages.ts e a jornada em web/e2e/tailscale.e2e.ts.
  - [x] **VERIFY**: `bun test web/tests/modules/tailscale-panel.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas e quadros (390 e 1366 px, escuro e claro; TUI em 80×24, 100×30 e 130×40).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Tailscale ganha o Painel).
  <!-- specsfy:evidence {"task":"T020","refs":["AC-013","AC-016","US-001","FR-003","FR-005","FR-006","NFR-002"],"files":["web/src/modules/tailscale/PanelView.tsx","web/src/modules/tailscale/TailscalePage.tsx","web/src/app/modules.ts","web/e2e/tailscale.e2e.ts"],"commands":[{"run":"bun test web/tests/modules/tailscale-panel.test.tsx","exit":0}]} -->

- [x] T021 [CODE] [US-003] Documentar o Painel nos manuais, no guia, no glossário, no README, no viewspec e nas capturas em linux/docs/, server/docs/, omarchy/docs/, remote/docs/, docs/user/ e viewspec/0024-web-tailscale-panel/VIEWSPEC.md — Refs: AC-014, US-003, FR-004, FR-006 — Depends: T014, T019, T020
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Documentar o Painel nos manuais, no guia, no glossário, no README, no viewspec e nas capturas em linux/docs/, server/docs/, omarchy/docs/, remote/docs/, docs/user/ e viewspec/0024-web-tailscale-panel/VIEWSPEC.md.
  - [x] **VERIFY**: `bun test shared/tests/tailscale-panel-docs.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contratos, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Tailscale ganha o Painel).
  <!-- specsfy:evidence {"task":"T021","refs":["AC-014","US-003","FR-004","FR-006"],"files":["linux/docs/cli.md","server/docs/cli.md","docs/user/07-servidor-e-seguranca.md","viewspec/0024-web-tailscale-panel/VIEWSPEC.md"],"commands":[{"run":"bun test shared/tests/tailscale-panel-docs.test.ts","exit":0}]} -->

- [x] T022 [CODE] [US-001] Rodar a regressão completa e registrar a evidência na spec specs/in-progress/0054-tailscale-panel/spec.md — Refs: AC-001, AC-008, AC-009, AC-012, AC-013, AC-014, US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002 — Depends: T017, T018, T019, T020, T021
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Rodar a regressão completa e registrar a evidência na spec specs/in-progress/0054-tailscale-panel/spec.md.
  - [x] **VERIFY**: `bun run validate` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contratos, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o Tailscale ganha o Painel).
  <!-- specsfy:evidence {"task":"T022","refs":["AC-001","AC-008","AC-009","AC-012","AC-013","AC-014","US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002"],"files":["specs/in-progress/0054-tailscale-panel/spec.md"],"commands":[{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T016 (RED) → T017 (núcleo e commands) → T018 (serviço, rota e tool) → T019 (TUI) e T020 (web) → T021 (documentação) → T022 (regressão).
- Tarefas paralelas: T001 a T016; T019 e T020 tocam arquivos disjuntos. Um só agente executa o lote (lote R).
- Estratégia de MVP: T017 entrega o Painel pelo terminal; T018 a T021 completam a paridade e os manuais.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0049 (gerenciador do Tailscale), specs 0029 a 0031 (serviço, entrada e WebSocket) e spec 0043 (endereço em uso).

#### Riscos

- Substituir sem querer o serviço de outra pessoa no endereço → conflito explícito e `--replace` obrigatório.
- Expor o painel na internet → o Painel nunca usa Funnel e recusa ligar com Funnel aberto.
- Escrever no Tailscale real durante o desenvolvimento → executor falso em todos os testes de escrita; só `status` e `--dry-run` reais.

#### Suposições

- O Tailscale Serve envia `X-Forwarded-Proto`, `X-Forwarded-Host` e `X-Forwarded-For` ao destino, como o `httputil.ReverseProxy` com `SetXForwarded`.

### 17. Decisões

- **DEC-001**: O destino é `http://127.0.0.1:<porta>` quando o serviço escuta em 0.0.0.0, ::, 127.0.0.1 ou localhost, e `http://<host>:<porta>` quando escuta num IP específico; a porta e o host vêm de `effectiveServiceAddress()`, nunca de constante.
- **DEC-002**: O Painel publica em HTTPS 443, caminho `/`, só dentro da tailnet. Outro destino nesse endereço é conflito e só é substituído com `--replace` (MCP: `confirm_replace`; web e TUI: confirmação "Substituir"). Com o Funnel aberto no endereço o Painel recusa sempre: ele nunca fica público.
- **DEC-003**: O Painel é a entrada registrada em `tailscale-panel.json` quando ela ainda existe no Serve; sem registro, é a primeira entrada privada (fora de `svc:` e sem Funnel) cujo destino aponta para o host e a porta do serviço. Desligar remove só essa entrada.
- **DEC-004**: Quando a porta do serviço muda, o serviço não escreve no Tailscale sozinho; a leitura acusa `aligned: false` com as duas portas, e `panel on` (botão Corrigir na web e na TUI) aponta a própria entrada para a porta nova sem pedir `--replace`.
- **DEC-005**: `service url` lê o Painel com o mesmo cliente local; quando ligado, a primeira URL é a da tailnet com `interface: "tailscale serve"` e `panel: true`, e a tela API e `service mcp-url` usam essa URL.
- **DEC-006**: A regra de origem do serviço fica num só helper, `ownHosts` em `shared/service/auth/rate-limit.ts` (Host, host da URL e o primeiro `X-Forwarded-Host` vindo do loopback). As mudanças de estado, o canal ao vivo (`live.ts`) e o MCP por HTTP usam o mesmo helper; antes, o WebSocket e o MCP recusavam a origem da tailnet atrás do Serve.
- **DEC-007**: Com sete visões, a linha de abas da TUI encolhe o separador quando não cabe na largura (80 colunas), em vez de cortar a última visão.

### 18. Definition of Done

- [ ] `Definition Gate` está `Passed`.
- [ ] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornada `tailscale`).
