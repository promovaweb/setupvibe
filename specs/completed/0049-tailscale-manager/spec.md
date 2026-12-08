# Especificação integrada: Tailscale como gerenciador: Serve, Funnel, configurações do nó e sessão

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0049 |
| Slug | 0049-tailscale-manager |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-08T13:00:00Z |
| Effort rationale | Quatro blocos de ação novos (Serve, Funnel, configurações e sessão) em commands, API, MCP, TUI com seis visões e web com seis visões, com permissão do tailscaled, ações sensíveis, queda da própria conexão, executor falso, manuais e capturas. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: módulo Tailscale da TUI (tecla 5, seis visões por Tab) e da web (/tailscale com as visões Esta máquina, Serviços, Funnel, Configurações, Máquinas e Diagnóstico) |
| Atualizada em | 2026-12-08 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 08/12/2026 o Luiz pediu, nas palavras dele: "o tailscale ser um
gerenciador de serviços, proxies configurações etc". A captura está em
`specs/inbox/processed/2026-12-08-033014-tailscale-como-gerenciador-de-servicos-proxies-e-configuracoes.md`
e o item refinado em `specs/backlog/0002-tailscale-gerenciador.md`. O
escopo foi confirmado pelo Luiz em quatro blocos: Serviços (Serve), Proxy
público (Funnel), Configurações do nó e Sessão.

Hoje o módulo Tailscale da TUI e da web só lê o estado (spec 0034 e 0046).
O command `tailscale` existe só na edição Remote, com `status`,
`netcheck`, `login` e `serve list|add|remove` (HTTPS 443 ou HTTP 80 para
uma porta local); nenhuma tela chama o `serve add`. Publicar um serviço,
abrir o Funnel, mudar uma preferência ou entrar e sair da tailnet exige o
terminal e o `tailscale` com sudo ou operador.

#### Resultado desejado

Quem administra uma máquina Remote, Server, Linux ou Omarchy gere o
Tailscale dela pela TUI, pela web, pela CLI ou por um agente pelo MCP: vê e
publica serviços na tailnet, abre e fecha o Funnel sabendo o que fica
público, muda as configurações do nó e entra, conecta, desconecta e sai,
sempre pelo mesmo command, com plano, confirmação, progresso e resultado.

#### Métricas de sucesso

- Cada ação nova é um command registrado com `--dry-run` nas escritas e saída `--json` nas leituras.
- Nenhum caminho de execução fora do command: a web usa `POST /api/v1/operations`, a TUI o binário com `--json`, o MCP o CLI.
- Nenhum teste nem ensaio roda escrita no tailscale real.
- Funnel, exit node, shields-up, SSH desligado, down e logout pedem confirmação que nomeia o efeito nas quatro interfaces.
- `bun run docs:coverage` em 100%.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Commands atuais → `shared/commands/remote-tailscale.ts` (`status`, `netcheck`, `login` com `--url-only`, `serve list|add|remove`), registrados só com a capacidade `tailscale-serve` da edição Remote (`shared/core/app/edition.ts`, `shared/core/cli/commands.ts`).
- **R-002**: Leitura atual → `shared/tailscale/status.ts` (`collect`, `parseStatus`, `parseServe` em texto) e `shared/tailscale/client.ts` (`queryClient` com runner substituível).
- **R-003**: Cliente instalado nesta máquina, só leitura: `tailscale version` 1.104.6; `tailscale set --help` lista accept-dns, accept-routes, advertise-connector, advertise-exit-node, advertise-routes, auto-update, exit-node, exit-node-allow-lan-access, hostname, netfilter-mode, nickname, operator, relay-server-port, relay-server-static-endpoints, report-posture, shields-up, snat-subnet-routes, ssh, stateful-filtering, update-check, webclient e accept-risk; `tailscale debug prefs` devolve as preferências com `Config` (chaves zeradas, `UserProfile`, `NodeID`); `serve status --json` e `funnel status --json` devolvem `TCP`, `Web`, `AllowFunnel` e `Services`; o Funnel aceita as portas 443, 8443 e 10000; a capacidade `funnel` aparece em `Self.Capabilities` ou `Self.CapMap` quando a política da tailnet permite.
- **R-004**: Execução pela web → `shared/parity.ts`, `shared/service/api/operations/catalog.ts` (catálogo derivado da paridade), `sudo.ts` (`plan.sudo` por `data.sudoRequired`) e `OperationDialog.tsx`.
- **R-005**: MCP → `shared/mcp/tools.ts` (tool `tailscale` só leitura) e `shared/mcp/edition-operations.ts` (`remote_tailscale` só na Remote, sem Linux e Server).
- **R-006**: TUI → `shared/tui/tailscale.ts` (uma tela, `j`/`k`, `n`, `u`, `l` na Remote) e o padrão de ação por subprocesso de `docker.ts` e `migrate.ts`.

#### Fontes e contexto consultados

- Brief do orquestrador (lote M), `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, specs 0031, 0034, 0036, 0046, 0047 e 0048, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `/home/luizeof/hub/TUI.md`.

#### Documentação consultada

- Ajuda embutida do cliente Tailscale 1.104.6 (`tailscale set --help`, `serve --help`, `funnel --help`, `up --help`, `login --help`), lida nesta máquina em 2026-12-08, só leitura.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: a ajuda do cliente foi lida no terminal e as fixtures anonimizadas ficam em `shared/tests/fixtures/tailscale/`.

#### Dúvidas respondidas

- **Q**: Quais blocos entram? → **A**: os quatro, confirmados pelo Luiz em 08/12/2026.
- **Q**: Em quais edições? → **A**: Remote, Server, Linux e Omarchy, as quatro com serviço e com o módulo Tailscale na web (DEC-001).
- **Q**: Quais preferências entram? → **A**: as dez de FR-004; as demais ficam de fora com motivo (DEC-004).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Núcleo: `shared/tailscale/manage.ts` com leitura estruturada de Serve e Funnel, leitura das preferências, planos de `serve`, `funnel`, `set`, `up`, `down` e `logout`, permissão e redação de segredos.
- Commands: `tailscale serve list|add|remove` ampliados, `tailscale funnel list|on|off`, `tailscale prefs`, `tailscale set`, `tailscale up|down|logout`, nas quatro edições com serviço.
- Serviço: ações na tabela de paridade, catálogo de operações e `GET /api/v1/tailscale/prefs`; `GET /api/v1/tailscale` com `services` e `funnel`.
- MCP: tool `tailscale` ampliada e tool `tailscale_manage`.
- TUI: seis visões por `Tab`, formulário de publicar, ações com plano, confirmação, progresso e resultado, quadros versionados.
- Web: seis visões no submenu, painel de publicar, Switches, diálogo de operação, aviso de queda e estados.
- Documentação: manuais, `docs/comandos.md`, `docs/en/commands.md`, manual do MCP, guia, glossário, capturas da TUI e da web, `INTERFACE.md`, `VIEWSPEC.md` e o viewspec 0020.

#### Fora de escopo

- Login por chave de autenticação (`--auth-key`) e reautenticação forçada (DEC-006).
- Preferências `operator`, `netfilter-mode`, `relay-server-*`, `webclient`, `advertise-connector`, `report-posture`, `snat-subnet-routes`, `stateful-filtering`, `nickname` e `update-check` (DEC-004).
- Serviços `svc:` da tailnet (`serve advertise`, `drain`, `clear`, `set-config`): a lista mostra, a escrita fica para outra spec.
- Destino diferente de uma porta no loopback (arquivo, texto, socket Unix, `https+insecure`).
- macOS, Windows e WSL; `CHANGELOG.md`, versão em `package.json`, `version.json` e `ebook/`.

#### Atores

- **Administrador pela TUI**: entra por SSH e gere a máquina no terminal.
- **Administrador pela web**: opera pelo navegador, muitas vezes pelo próprio endereço da tailnet.
- **Agente de IA pelo MCP**: lê o estado e propõe mudanças com plano e confirmação.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade TUI e web (regra de 06/12/2026): o mesmo dado e a mesma ação nas duas, pelo mesmo command.
- **PR-002**: Nenhum caminho shell paralelo: a web roda só o que a tabela de paridade lista.
- **PR-003**: Anatomia de página da spec 0046, tema Petróleo da spec 0047, `Switch` no lugar de checkbox, layout fluido e movimento por token com versão parada.
- **PR-004**: O tailscale desta máquina é real e é por ele que o Luiz acessa o servidor: só leitura nele; testes e ensaio usam o tailscale falso.

### 5. Histórias de usuário

#### US-001 — Publicar e remover serviços da máquina na tailnet (P1)

Como administrador, quero listar, publicar e remover o que esta máquina publica dentro da tailnet (porta, caminho, HTTPS, HTTP ou TCP e destino local), sem abrir o terminal.

**Por que P1**: é o primeiro bloco do pedido: serviços.
**Teste independente**: `bun test shared/tests/tailscale-manage.test.ts`.
**Requisitos**: FR-001, FR-002, FR-007

#### US-002 — Abrir e fechar o Funnel com confirmação explícita (P1)

Como administrador, quero ver o que está exposto na internet pelo Funnel e ligar ou desligar essa exposição, sabendo exatamente qual URL e qual porta ficam abertas.

**Por que P1**: é o segundo bloco do pedido e a ação mais sensível.
**Teste independente**: `bun test shared/tests/tailscale-manage.test.ts`.
**Requisitos**: FR-001, FR-003

#### US-003 — Ler e mudar as configurações do nó (P2)

Como administrador, quero ler e alterar as preferências do tailscale set que fazem sentido (rotas, DNS, exit node, Tailscale SSH, shields-up, hostname e atualização automática).

**Por que P2**: terceiro bloco do pedido; a máquina funciona sem ele.
**Teste independente**: `bun test shared/tests/tailscale-manage.test.ts`.
**Requisitos**: FR-004, FR-005

#### US-004 — Entrar, conectar, desconectar e sair da tailnet (P1)

Como administrador, quero ver o estado do login, entrar pela URL, conectar, desconectar e sair, avisado de que desconectar ou sair derruba o acesso por tailnet a esta máquina.

**Por que P1**: quarto bloco do pedido; sem ele uma máquina deslogada fica sem saída pela web.
**Teste independente**: `bun test shared/tests/tailscale-manage.test.ts`.
**Requisitos**: FR-006

#### US-005 — As mesmas ações na TUI, na web, na API e no MCP (P1)

Como pessoa que usa qualquer interface, quero as mesmas visões e ações em todas, pelo mesmo command registrado, nas quatro edições com serviço.

**Por que P1**: regra de paridade de 06/12/2026.
**Teste independente**: `bun test shared/tests/tailscale-service.test.ts shared/tests/tui-tailscale-manage.test.ts web/tests/modules/tailscale-manage.test.tsx`.
**Requisitos**: FR-009, FR-010, FR-011, FR-012, FR-013

### 6. Cenários BDD de aceite

#### AC-001 — A lista de serviços do Serve sai estruturada

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: A lista de serviços do Serve sai estruturada

  Scenario: Serve com HTTPS, HTTP, TCP, Funnel e serviço svc
    Given um tailscale falso cujo serve status --json publica https na 443 com / e /app, http na 80, tcp na 5432, Funnel na 8443 e o serviço svc:grafana
    When a pessoa roda setupvibe server tailscale serve list --json
    Then data.services traz uma linha por destino com host, port, scheme, path, target, funnel e url
    And a linha da 8443 tem funnel true e a do serviço tem service grafana
    And data.routes continua com as linhas de texto de antes
```

#### AC-002 — Publicar um serviço começa por um plano com a linha do tailscale e o sudo

**Cobre**: US-001, FR-002, FR-007

```gherkin
@US-001 @FR-002 @FR-007 @AC-002
Feature: Publicar um serviço começa por um plano com a linha do tailscale e o sudo

  Scenario: Plano de serve add
    Given o tailscale falso conectado e o operador do tailscaled diferente do usuário atual
    When a pessoa roda tailscale serve add --port 3000 --path /app --listen 8443 --dry-run --json
    Then data.steps traz a linha tailscale serve --bg --https=8443 --set-path=/app http://127.0.0.1:3000
    And data.sudoRequired é true
    And o tailscale falso não recebeu nenhum comando de escrita
```

#### AC-003 — Publicar de verdade chama o tailscale e confere o estado lido depois

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-003
Feature: Publicar de verdade chama o tailscale e confere o estado lido depois

  Scenario: serve add e conferência
    Given o tailscale falso conectado, sem a rota /app e com o usuário atual como operador
    When a pessoa roda tailscale serve add --port 3000 --path /app
    Then o tailscale falso registra serve --bg --https=443 --set-path=/app http://127.0.0.1:3000
    And a saída é 0 e data.url é https://<nome da máquina>/app
    And um tailscale que não grava a rota faz o command sair com 3 dizendo que o estado diverge
```

#### AC-004 — Publicar recusa conflito, Funnel ativo, desconexão e entrada inválida

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-004
Feature: Publicar recusa conflito, Funnel ativo, desconexão e entrada inválida

  Scenario: Recusas de serve add
    Given o tailscale falso com a rota / da 443 já apontando para outra porta
    When a pessoa publica / na 443 para a porta 3000, publica com o cliente parado, publica com --port 70000 e com --tcp e --path juntos
    Then o conflito sai com 3 e diz que a rota já tem outro destino
    And o cliente parado sai com 3 e manda conectar
    And as entradas inválidas saem com 2 sem chamar o tailscale
```

#### AC-005 — Remover um serviço desliga só o destino indicado

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-005
Feature: Remover um serviço desliga só o destino indicado

  Scenario: serve remove
    Given o tailscale falso com /app na 8443 e / na 443
    When a pessoa roda tailscale serve remove --path /app --listen 8443 e depois remove um destino que não existe
    Then o tailscale falso registra serve --bg --https=8443 --set-path=/app off
    And / da 443 continua publicado
    And o destino inexistente sai com 0 e enabled false sem chamar o tailscale
```

#### AC-006 — A lista do Funnel diz se a tailnet permite e quais endereços estão abertos

**Cobre**: US-002, FR-001, FR-003

```gherkin
@US-002 @FR-001 @FR-003 @AC-006
Feature: A lista do Funnel diz se a tailnet permite e quais endereços estão abertos

  Scenario: funnel list
    Given o tailscale falso com Funnel na 8443 e a capacidade funnel ausente do status
    When a pessoa roda tailscale funnel list --json
    Then data.available é false e data.ports é 443, 8443 e 10000
    And data.listeners traz a 8443 com enabled true, a URL pública e os caminhos
    And com a capacidade funnel no status, data.available passa a true
```

#### AC-007 — Ligar o Funnel exige confirmação pública, porta aceita e Funnel habilitado

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-007
Feature: Ligar o Funnel exige confirmação pública, porta aceita e Funnel habilitado

  Scenario: Recusas de funnel on
    Given o tailscale falso com um serviço HTTPS na 443 e a capacidade funnel
    When a pessoa liga o Funnel sem --confirm-public, na porta 8080, num endereço sem serviço e numa tailnet sem a capacidade
    Then sem --confirm-public sai com 2 e nomeia a URL e a porta que ficariam abertas na internet
    And a porta 8080 sai com 2 e lista 443, 8443 e 10000
    And o endereço sem serviço e a tailnet sem Funnel saem com 3, sem chamar o tailscale
```

#### AC-008 — Ligar e desligar o Funnel muda só a exposição pública do endereço

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-008
Feature: Ligar e desligar o Funnel muda só a exposição pública do endereço

  Scenario: funnel on e off
    Given o tailscale falso com / na 443 para http://127.0.0.1:3000 e a capacidade funnel
    When a pessoa roda funnel on --listen 443 --confirm-public, depois funnel off --listen 443, e o plano de funnel on com --dry-run
    Then o on registra funnel --bg --https=443 --set-path=/ http://127.0.0.1:3000 e confere AllowFunnel
    And o off registra serve --bg --https=443 --set-path=/ http://127.0.0.1:3000 e o destino continua
    And o plano traz o efeito público com a URL e a porta, sem chamar o tailscale de escrita
```

#### AC-009 — As configurações do nó saem sem segredo

**Cobre**: US-003, FR-004, FR-008

```gherkin
@US-003 @FR-004 @FR-008 @AC-009
Feature: As configurações do nó saem sem segredo

  Scenario: tailscale prefs
    Given o tailscale falso com debug prefs que inclui Config com chaves privadas e AdvertiseRoutes com 0.0.0.0/0, ::/0 e 10.0.0.0/24
    When a pessoa roda tailscale prefs --json
    Then data.settings traz acceptRoutes, acceptDns, advertiseExitNode, exitNode, exitNodeAllowLan, ssh, shieldsUp, hostname, advertiseRoutes e autoUpdate
    And advertiseExitNode é true e advertiseRoutes é só 10.0.0.0/24
    And a saída não tem privkey, nlpriv, Config nem NodeID
```

#### AC-010 — Mudar configurações mostra antes e depois e trava os itens sensíveis

**Cobre**: US-003, FR-005, NFR-001

```gherkin
@US-003 @FR-005 @NFR-001 @AC-010
Feature: Mudar configurações mostra antes e depois e trava os itens sensíveis

  Scenario: Plano de tailscale set
    Given o tailscale falso com accept-routes desligado e sem exit node
    When a pessoa roda set --accept-routes on --dry-run, set --exit-node relay-01 sem --confirm-sensitive e set sem opção
    Then o plano traz accept-routes de off para on e a linha tailscale set --accept-routes=true
    And o exit node sem confirmação sai com 2 e diz que o tráfego de internet passa pela outra máquina
    And set sem opção sai com 2
```

#### AC-011 — Aplicar configurações chama tailscale set com as opções pedidas

**Cobre**: US-003, FR-005, FR-007, NFR-002

```gherkin
@US-003 @FR-005 @FR-007 @NFR-002 @AC-011
Feature: Aplicar configurações chama tailscale set com as opções pedidas

  Scenario: set real
    Given o tailscale falso e o usuário atual como operador
    When a pessoa roda set --hostname vps-02 --ssh on --advertise-routes 10.0.0.0/24 e depois set --shields-up on --confirm-sensitive
    Then o tailscale falso registra set --hostname=vps-02 --ssh=true --advertise-routes=10.0.0.0/24
    And o shields-up confirmado registra set --shields-up=true
    And um hostname com espaço sai com 2 sem chamar o tailscale
```

#### AC-012 — Conectar, desconectar e sair avisam da queda e podem ser agendados

**Cobre**: US-004, FR-006, NFR-004

```gherkin
@US-004 @FR-006 @NFR-004 @AC-012
Feature: Conectar, desconectar e sair avisam da queda e podem ser agendados

  Scenario: up, down e logout
    Given o tailscale falso conectado
    When a pessoa roda down sem --confirm-disconnect, down --confirm-disconnect --after 5, logout --confirm-disconnect e up
    Then sem confirmação sai com 2 e diz que o acesso pela tailnet a esta máquina cai
    And com --after 5 a resposta volta antes da queda com scheduled true e o desligamento fica com um processo à parte
    And logout registra logout e up registra up
```

#### AC-013 — Entrar pela URL e o command tailscale existem nas quatro edições com serviço

**Cobre**: US-004, FR-006, FR-013

```gherkin
@US-004 @FR-006 @FR-013 @AC-013
Feature: Entrar pela URL e o command tailscale existem nas quatro edições com serviço

  Scenario: login e edições
    Given as edições remote, server, linux, omarchy, macos, windows e wsl
    When o teste lê a árvore de commands de cada edição e roda tailscale login --url-only com o tailscale falso deslogado
    Then remote, server, linux e omarchy têm tailscale com serve, funnel, prefs, set, up, down e logout
    And macos, windows e wsl não têm o command tailscale
    And o login devolve data.auth_url do tailscale falso
```

#### AC-014 — Sem permissão no tailscaled a escrita tenta o sudo e sai com 13 sem terminal

**Cobre**: US-001, FR-007

```gherkin
@US-001 @FR-007 @AC-014
Feature: Sem permissão no tailscaled a escrita tenta o sudo e sai com 13 sem terminal

  Scenario: sudo e operador
    Given um tailscale falso que recusa a escrita com access denied para quem não é root
    When a pessoa publica um serviço sem terminal e sem sudo sem senha
    Then o command sai com 13 e diz que o sudo pede senha
    And com sudo sem senha a segunda tentativa vai pelo sudo
    And a mensagem sugere tailscale set --operator para dispensar o sudo
```

#### AC-015 — Chave de autenticação e chaves privadas nunca aparecem

**Cobre**: FR-008, NFR-001

```gherkin
@FR-008 @NFR-001 @AC-015
Feature: Chave de autenticação e chaves privadas nunca aparecem

  Scenario: Redação de segredos
    Given um tailscale falso cuja recusa repete tskey-auth-abc123-XYZ e privkey:abcd
    When a pessoa roda um set que falha e o teste lê a saída e o log da execução
    Then a saída e o log trazem tskey-•••• e privkey:•••• no lugar dos valores
    And redactSecrets troca tskey-, privkey:, nlpriv: e nodekey:
    And nenhum plano de --dry-run traz o valor de --auth-key
```

#### AC-016 — A paridade e o catálogo do serviço listam cada ação do Tailscale

**Cobre**: US-005, FR-009, FR-010, FR-013

```gherkin
@US-005 @FR-009 @FR-010 @FR-013 @AC-016
Feature: A paridade e o catálogo do serviço listam cada ação do Tailscale

  Scenario: Paridade e catálogo
    Given a tabela de paridade e o catálogo de operações das edições remote, server, linux e omarchy
    When o teste lê a linha tailscale e operationCatalog de cada edição
    Then a linha tailscale tem as ações publicar, remover, Funnel ligar e desligar, aplicar configurações, conectar, desconectar, sair e entrar
    And operationCatalog tem tailscale serve add, serve remove, funnel on, funnel off, set, up, down, logout e login com dryRun nas escritas
    And machineCommands do MCP por HTTP inclui as mesmas escritas
```

#### AC-017 — A API lê serviços, Funnel e configurações

**Cobre**: US-005, FR-009, FR-001, FR-004

```gherkin
@US-005 @FR-009 @FR-001 @FR-004 @AC-017
Feature: A API lê serviços, Funnel e configurações

  Scenario: Rotas de leitura
    Given o serviço de teste com o tailscale falso
    When o teste chama GET /api/v1/tailscale e GET /api/v1/tailscale/prefs com a chave da API
    Then /api/v1/tailscale traz services e funnel além do que já trazia
    And /api/v1/tailscale/prefs traz settings e sudoRequired sem chave privada
    And POST /api/v1/operations aceita tailscale funnel on com listen e confirm-public e recusa uma opção que o command não tem
```

#### AC-018 — O MCP lê serviços, Funnel e configurações

**Cobre**: US-005, FR-010, FR-008

```gherkin
@US-005 @FR-010 @FR-008 @AC-018
Feature: O MCP lê serviços, Funnel e configurações

  Scenario: Tools de leitura
    Given o registro de tools do MCP da edição server
    When o teste chama tailscale e tailscale_manage com action serve_list, funnel_list e prefs
    Then tailscale devolve services e funnel
    And tailscale_manage devolve as listas e as configurações sem chave privada
    And tailscale_manage aparece só nas quatro edições com serviço
```

#### AC-019 — O MCP escreve só com plano e confirmação nomeada

**Cobre**: US-005, FR-010, NFR-001

```gherkin
@US-005 @FR-010 @NFR-001 @AC-019
Feature: O MCP escreve só com plano e confirmação nomeada

  Scenario: Tools de escrita
    Given o registro de tools do MCP da edição server com o CLI substituído
    When o teste pede serve_add sem dry_run e sem confirm, funnel_on sem confirm_public, set com exit_node sem confirm_sensitive e down sem confirm_disconnect
    Then cada pedido sai com 2 sem rodar o CLI e diz qual confirmação falta
    And o pedido padrão roda o CLI com --dry-run
    And com as confirmações o CLI recebe --confirm-public, --confirm-sensitive ou --confirm-disconnect
```

#### AC-020 — A TUI troca de visão com Tab nas seis visões do Tailscale

**Cobre**: US-005, FR-011, NFR-003

```gherkin
@US-005 @FR-011 @NFR-003 @AC-020
Feature: A TUI troca de visão com Tab nas seis visões do Tailscale

  Scenario: Visões da TUI
    Given a TUI montada no renderizador de teste com o tailscale falso
    When a pessoa abre o Tailscale e aperta Tab cinco vezes
    Then a faixa de visões mostra Esta máquina, Serviços, Funnel, Configurações, Máquinas e Diagnóstico, com a ativa entre colchetes
    And cada visão cabe em 80x24, 100x30, 130x40 e 200x60 sem texto cortado no meio de palavra no cabeçalho
    And os quadros de referência ficam versionados em shared/tests/tui-frames/tailscale-*.txt
```

#### AC-021 — Publicar, remover e ligar o Funnel pela TUI passam por plano, confirmação, progresso e resultado

**Cobre**: US-001, US-002, FR-011

```gherkin
@US-001 @US-002 @FR-011 @AC-021
Feature: Publicar, remover e ligar o Funnel pela TUI passam por plano, confirmação, progresso e resultado

  Scenario: Ações de Serviços e Funnel na TUI
    Given a TUI na visão Serviços com o CLI substituído
    When a pessoa aperta a, preenche porta 3000 e caminho /app, confirma, e depois aperta f na visão Funnel duas vezes
    Then o primeiro passo roda o command com --dry-run e mostra o plano
    And a confirmação roda tailscale serve add --port 3000 --path /app e mostra o resultado com símbolo, cor e palavra
    And o Funnel pede a confirmação que nomeia a URL pública antes de rodar funnel on com --confirm-public
```

#### AC-022 — Configurações e sessão pela TUI usam o mesmo command e avisam da queda

**Cobre**: US-003, US-004, FR-011, FR-006, NFR-004

```gherkin
@US-003 @US-004 @FR-011 @FR-006 @NFR-004 @AC-022
Feature: Configurações e sessão pela TUI usam o mesmo command e avisam da queda

  Scenario: Configurações e sessão na TUI
    Given a TUI nas visões Configurações e Esta máquina com o CLI substituído
    When a pessoa alterna accept-routes com espaço, confirma, e aperta d em Esta máquina
    Then a alternância roda tailscale set --accept-routes on depois do plano
    And d mostra o aviso de que o acesso pela tailnet cai antes de pedir a confirmação
    And a confirmação roda tailscale down --confirm-disconnect
```

#### AC-023 — A web publica e remove serviços pela visão Serviços

**Cobre**: US-001, FR-012, FR-009, NFR-003

```gherkin
@US-001 @FR-012 @FR-009 @NFR-003 @AC-023
Feature: A web publica e remove serviços pela visão Serviços

  Scenario: Visão Serviços da web
    Given a web montada no harness com a leitura de serviços
    When a pessoa abre /tailscale/services, publica pelo painel com porta, caminho e protocolo e remove uma linha
    Then a tabela tem até seis colunas e o detalhe da linha mostra destino, porta e Funnel
    And o painel de publicar tem descrição em cada campo e pede POST /api/v1/operations com tailscale serve add e dry_run true
    And remover abre o diálogo destrutivo com tailscale serve remove
```

#### AC-024 — A web liga o Funnel só com a confirmação que nomeia a URL e a porta

**Cobre**: US-002, FR-012, NFR-001

```gherkin
@US-002 @FR-012 @NFR-001 @AC-024
Feature: A web liga o Funnel só com a confirmação que nomeia a URL e a porta

  Scenario: Visão Funnel da web
    Given a web em /tailscale/funnel com um endereço HTTPS na 443
    When a pessoa liga o Funnel do endereço
    Then o diálogo diz que a URL pública e a porta 443 ficam abertas para a internet
    And a operação leva confirm-public true
    And com a tailnet sem Funnel a visão mostra o aviso e o comando de habilitar, sem o botão de ligar
```

#### AC-025 — A web muda configurações com Switch e o diálogo de operação

**Cobre**: US-003, FR-012, FR-004, FR-005

```gherkin
@US-003 @FR-012 @FR-004 @FR-005 @AC-025
Feature: A web muda configurações com Switch e o diálogo de operação

  Scenario: Visão Configurações da web
    Given a web em /tailscale/settings com a leitura das configurações
    When a pessoa liga Aceitar rotas e escolhe um exit node
    Then cada preferência booleana é um Switch com descrição
    And ligar Aceitar rotas pede tailscale set com accept-routes on
    And o exit node pede a confirmação sensível e manda confirm-sensitive true
```

#### AC-026 — Sair e desconectar pela web avisam e não travam a página

**Cobre**: US-004, FR-012, FR-006, NFR-004

```gherkin
@US-004 @FR-012 @FR-006 @NFR-004 @AC-026
Feature: Sair e desconectar pela web avisam e não travam a página

  Scenario: Sessão na web
    Given a web aberta pelo endereço da tailnet desta máquina
    When a pessoa pede Desconectar e confirma
    Then o diálogo avisa que esta página está aberta pela tailnet e vai perder a conexão
    And a operação leva confirm-disconnect true e after 5
    And ao fim a página mostra o aviso de conexão encerrada sem esperar outra resposta
```

#### AC-027 — A web mostra os estados do Tailscale com o próximo passo

**Cobre**: US-005, FR-012, NFR-003

```gherkin
@US-005 @FR-012 @NFR-003 @AC-027
Feature: A web mostra os estados do Tailscale com o próximo passo

  Scenario: Estados da web
    Given as leituras de Tailscale ausente, parado, deslogado, sem permissão, sem serviços e Funnel não habilitado
    When a pessoa abre cada visão
    Then ausente oferece Instalar, parado oferece Conectar e deslogado oferece Entrar
    And sem serviços mostra o vazio com Publicar serviço
    And sem permissão mostra o comando tailscale set --operator
```

#### AC-028 — A documentação cobre commands, tools, rotas e telas

**Cobre**: US-005, FR-010, FR-013, NFR-003

```gherkin
@US-005 @FR-010 @FR-013 @NFR-003 @AC-028
Feature: A documentação cobre commands, tools, rotas e telas

  Scenario: Manuais
    Given os manuais das edições, docs/comandos.md, docs/en/commands.md, o manual do MCP e o glossário
    When o teste procura os commands novos, a tool tailscale_manage, as rotas e os termos
    Then cada command novo aparece nos manuais das quatro edições
    And tailscale_manage e GET /api/v1/tailscale/prefs aparecem no manual do MCP e da API
    And o glossário define Serve, Funnel e exit node
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Leitura estruturada: `tailscale serve list --json` devolve `services` (host, port, scheme `https`|`http`|`tcp`, path, target, funnel, url e `service` para `svc:`) além de `routes`; `tailscale funnel list --json` devolve `available` (capacidade `funnel` do nó), `https`, `ports` (443, 8443, 10000) e `listeners` (host, port, url, enabled, paths); `GET /api/v1/tailscale` e a tool `tailscale` ganham `services` e `funnel`.
- **FR-002**: `tailscale serve add --port <porta> [--path <rota>] [--http | --tcp] [--listen <porta>]` e `tailscale serve remove [--path] [--http | --tcp] [--listen]`: HTTPS na 443 por padrão, HTTP na 80, TCP exige `--listen` e não aceita `--path`; o destino é sempre `127.0.0.1:<porta>`; `--dry-run` devolve `steps` com a linha do tailscale e `sudoRequired`; a escrita exige o cliente `Running`, recusa rota com outro destino e endereço com Funnel ativo ao publicar, e confere o estado lido depois.
- **FR-003**: `tailscale funnel on --listen <443|8443|10000> --confirm-public` e `tailscale funnel off --listen <porta>` agem num endereço HTTPS já publicado: on roda `tailscale funnel --bg` com o primeiro destino do endereço, off roda `tailscale serve --bg` com o mesmo destino (o serviço continua só na tailnet). On recusa sem `--confirm-public` (2, com a URL e a porta), porta fora da lista (2), endereço sem serviço (3) e tailnet sem a capacidade `funnel` ou sem HTTPS (3, com o caminho de habilitar no painel).
- **FR-004**: `tailscale prefs --json` lê `tailscale debug prefs` e `status --json` e devolve `settings` com `acceptRoutes`, `acceptDns`, `advertiseExitNode`, `exitNode`, `exitNodeAllowLan`, `ssh`, `shieldsUp`, `hostname`, `advertiseRoutes` (sem 0.0.0.0/0 e ::/0), `autoUpdate`, além de `operator` e `sudoRequired`; nunca devolve `Config`, chaves nem IDs de nó.
- **FR-005**: `tailscale set` aceita `--accept-routes`, `--accept-dns`, `--advertise-exit-node`, `--exit-node-allow-lan`, `--ssh`, `--shields-up` e `--auto-update` com `on|off`, `--exit-node <nome|IP|off>`, `--hostname <nome>` e `--advertise-routes <cidr,...|off>`, mais `--confirm-sensitive` e `--dry-run`; o plano lista cada mudança de antes para depois; exit node (usar ou anunciar), `--shields-up on` e `--ssh off` são sensíveis e exigem `--confirm-sensitive` (2 sem ele); `--ssh off` confirmado leva `--accept-risk=lose-ssh`; sem opção sai com 2.
- **FR-006**: `tailscale up`, `tailscale down` e `tailscale logout` com `--dry-run`; down e logout exigem `--confirm-disconnect` (2 sem ele, avisando que o acesso pela tailnet a esta máquina cai) e aceitam `--after <0-60>`, que agenda a ação num processo à parte e responde antes com `scheduled: true`; `tailscale login --url-only` passa a existir nas quatro edições.
- **FR-007**: Permissão: a escrita roda primeiro sem sudo; com recusa de acesso do tailscaled, repete pelo sudo do runner (senha da web pela spec 0036); sem terminal e com sudo que pede senha sai com 13; o plano diz `sudoRequired` (falso para root e para o operador do tailscaled) e a mensagem sugere `tailscale set --operator=$USER`.
- **FR-008**: Segredos: `redactSecrets` troca `tskey-*`, `privkey:`, `nlpriv:` e `nodekey:` por `••••` em toda saída, erro, plano e log; login por chave de autenticação fica fora (DEC-006).
- **FR-009**: Serviço: a linha `tailscale` da tabela de paridade ganha as ações publicar, remover, Funnel ligar e desligar, aplicar configurações, conectar, desconectar, sair e entrar (agora nas quatro edições); `GET /api/v1/tailscale/prefs` lê as configurações; toda escrita vai por `POST /api/v1/operations`.
- **FR-010**: MCP: a tool `tailscale` traz `services` e `funnel`; a tool `tailscale_manage` (remote, server, linux, omarchy) tem as ações `serve_list`, `funnel_list`, `prefs`, `serve_add`, `serve_remove`, `funnel_on`, `funnel_off`, `set`, `up`, `down`, `logout` e `login_url`; escrita em dry run por padrão, aplicação com `confirm`, Funnel com `confirm_public`, itens sensíveis com `confirm_sensitive`, down e logout com `confirm_disconnect`.
- **FR-011**: TUI: o módulo Tailscale troca de visão com `Tab` (Esta máquina, Serviços, Funnel, Configurações, Máquinas, Diagnóstico); Serviços: `a` publica por formulário, `x` remove; Funnel: `f` liga ou desliga; Configurações: `j`/`k`, espaço alterna, `e` edita texto; Esta máquina: `l` entra, `c` conecta, `d` desconecta, `o` sai; cada ação roda o command em subprocesso com plano, confirmação pela mesma tecla, progresso e resultado.
- **FR-012**: Web: o submenu do Tailscale passa a ter Esta máquina, Serviços, Funnel, Configurações, Máquinas e Diagnóstico, cada visão com cabeçalho, faixa de resumo e um conteúdo principal; Serviços com tabela de até seis colunas, detalhe da linha e painel de publicar com descrição em cada campo; Configurações com `Switch`; toda escrita pelo diálogo de operação; estados ausente, parado, deslogado, sem permissão, Funnel não habilitado e vazio com próximo passo.
- **FR-013**: O command `tailscale` passa a existir em remote, server, linux e omarchy (capacidade `tailscale-serve`); macOS, Windows e WSL continuam sem ele; os manuais das quatro edições, `docs/comandos.md`, `docs/en/commands.md`, o manual do MCP, o guia do usuário e o glossário descrevem os commands, a tool, as rotas e as telas.

#### Não funcionais

- **NFR-001**: Segurança: Funnel, exit node, shields-up, SSH desligado, down e logout pedem confirmação explícita que nomeia o efeito em todas as interfaces; a web roda só o que a tabela de paridade lista; nenhum segredo em saída, plano, tela ou log. **Verificação**: `bun test shared/tests/tailscale-manage.test.ts shared/tests/tailscale-service.test.ts web/tests/modules/tailscale-manage.test.tsx`.
- **NFR-002**: Isolamento: os testes usam um tailscale falso no `PATH` e `HOME` temporário; nenhum teste nem ensaio roda `up`, `down`, `logout`, `set`, `serve` ou `funnel` no tailscale real. **Verificação**: `bun test shared/tests/tailscale-manage.test.ts`.
- **NFR-003**: Desenho e documentação: TUI nos quatro tamanhos de referência com quadros versionados; web na anatomia da spec 0046, tema Petróleo, Switch, layout fluido de 390 a 1920 px e movimento com versão parada; `docs:coverage` em 100%. **Verificação**: `bun test shared/tests/tui-tailscale-manage.test.ts web/tests/modules/tailscale-manage.test.tsx && bun run docs:coverage`.
- **NFR-004**: Disponibilidade da interface: desconectar ou sair pela web e pela TUI responde antes da queda (`--after`) e a web mostra o aviso de conexão encerrada sem ficar esperando uma resposta que não chega. **Verificação**: `bun test shared/tests/tailscale-manage.test.ts shared/tests/tui-tailscale-manage.test.ts web/tests/modules/tailscale-manage.test.tsx`.

#### Erros e casos-limite

- Tailscale ausente → leituras com `installed: false`; escritas saem com 6 e mandam instalar.
- Cliente parado ou deslogado → publicar e Funnel saem com 3 e mandam conectar ou entrar; a TUI e a web oferecem Conectar ou Entrar.
- tailscaled recusa a escrita → nova tentativa pelo sudo; sem terminal e com senha, 13 e o diálogo da web pede a senha.
- Funnel não habilitado na tailnet → leitura com `available: false`; ligar sai com 3 e aponta a política `funnel` do painel da tailnet.
- Estado lido depois diverge do pedido → 3, sem dizer que deu certo.
- Desconectar pela web aberta na tailnet → resposta antes da queda e aviso de conexão encerrada.
- Hostname, rota ou exit node com formato inválido → 2 sem chamar o tailscale.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | seis visões na TUI e na web, formulários, estados e confirmações | specify, implement |
| ui-components | components | Switch, DataGrid, DetailPanel, SummaryStrip e diálogo de operação reaproveitados | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (escopo `app`), o `TUI.md` do Hub e as skills
`setupvibe-v2-dev` e `setupvibe-docs`.

#### Contexto existente

- Bun 1.4.5, OpenTUI 0.9.9 na TUI, React 19 com Tailwind 4, shadcn/ui sobre `radix-ui` e `wouter` na web; serviço HTTP próprio em `shared/service/`.

#### Arquitetura e módulos

- `shared/tailscale/manage.ts`: `serveEntries`, `funnelInfo`, `parsePrefs`, `nodeSettings`, `setChanges`, `redactSecrets`, `runTailscale` (tentativa direta, sudo na recusa) e `tailscaleDeps` (cliente, sudo e processo à parte substituíveis).
- `shared/commands/remote-tailscale.ts`: árvore `tailscale` com os commands novos; `shared/core/app/edition.ts`: capacidade `tailscale-serve` em server, linux e omarchy.
- `shared/parity.ts`, `shared/service/api/routes/modules.ts` (`GET /api/v1/tailscale/prefs`), `shared/mcp/tailscale-manage.ts` (tool `tailscale_manage`) e `shared/mcp/tools.ts`.
- `shared/tui/tailscale.ts` (visões, desenho de cada visão e ações) e `shared/tui/form-dialog.ts` (formulário genérico de texto e escolha).
- `web/src/modules/tailscale/`: `TailscalePage.tsx` (visões e sessão), `ServicesView.tsx` (com o `PublishDialog`), `FunnelView.tsx` e `SettingsView.tsx`; submenu em `web/src/app/modules.ts`.

#### Migrations

- Não aplicável: nada é persistido pelo SetupVibe; o estado é o do tailscaled.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Os commands de `tailscale` são os casos de uso; a leitura é `collect` mais `serveEntries`, `funnelInfo` e `nodeSettings`.

#### Views e experiência

- TUI: uma faixa de visões e painéis com estado em símbolo, cor e palavra. Web: páginas com a anatomia da spec 0046.

#### Queries e repositórios

- `tailscale status --json`, `serve status --json` e `debug prefs` pelo cliente local.

#### Jobs e processamento assíncrono

- `down` e `logout` com `--after` agendam a ação num processo à parte (`sh -c 'sleep N; exec ...'`) que segue depois do command terminar.

#### Estrutura de arquivos

```text
shared/tailscale/manage.ts                  leitura, planos, permissão e segredos
shared/commands/remote-tailscale.ts         commands serve, funnel, prefs, set, up, down, logout
shared/mcp/tailscale-manage.ts              tool tailscale_manage
shared/tui/tailscale.ts                     módulo com visões e ações
shared/tui/form-dialog.ts                   formulário da TUI
web/src/modules/tailscale/*.tsx             visões da web
shared/tests/fixtures/tailscale/            fixtures anonimizadas
shared/tests/fake-tailscale.ts              tailscale falso dos testes
shared/tests/tailscale-manage.test.ts       núcleo e commands
shared/tests/tailscale-service.test.ts      paridade, API, MCP e docs
shared/tests/tui-tailscale-manage.test.ts   TUI por quadro
web/tests/modules/tailscale-manage.test.tsx web
web/e2e/tailscale.e2e.ts                    jornada e evidência
viewspec/0020-web-tailscale-manager/VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Serviço do Serve | host, porta e caminho | scheme https, http ou tcp; destino `http://127.0.0.1:<porta>` ou `127.0.0.1:<porta>`; funnel do endereço | pertence a um endereço (host:porta) |
| Endereço do Funnel | host e porta | porta em 443, 8443 ou 10000; aberto ou fechado | agrupa serviços HTTPS |
| Configurações do nó | o nó local | as dez preferências de FR-004 | lidas de `debug prefs` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Sessão | Running | down confirmado | Stopped | aviso de queda antes |
| Sessão | Stopped | up | Running | |
| Sessão | Running ou Stopped | logout confirmado | NeedsLogin | aviso de queda antes |
| Sessão | NeedsLogin | login --url-only aprovado | Running | URL só na tela de quem pediu |
| Endereço | fechado | funnel on confirmado | aberto | capacidade funnel e HTTPS |
| Endereço | aberto | funnel off | fechado | serviço continua na tailnet |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Guia [`VIEWSPEC.md`](../../../VIEWSPEC.md); viewspec [`viewspec/0020-web-tailscale-manager/VIEWSPEC.md`](../../../viewspec/0020-web-tailscale-manager/VIEWSPEC.md).

#### Stack e convenções de interface

- TUI: OpenTUI, `panel` do núcleo, tokens de `theme.ts`, ícones de `icons.ts`, textos em `shared/tui/i18n.ts` (pt-BR e en).
- Web: React 19, Tailwind 4 com os tokens Petróleo, `PageHeader`, `SummaryStrip`, `RegionState`, `DataGrid`, `DetailPanel`, `StatusBadge`, `Switch`, `CopyCommand`, `OperationDialog`; textos em `shared/tui/i18n.ts` e `web/src/i18n/web-messages.ts`.

#### Telas e responsabilidades

- **Esta máquina** (`/tailscale`, TUI visão 1): estado, nomes, IPs, tailnet e as ações de sessão (Entrar, Conectar, Desconectar, Sair).
- **Serviços** (`/tailscale/services`, visão 2): o que a máquina publica na tailnet; publicar e remover.
- **Funnel** (`/tailscale/funnel`, visão 3): endereços HTTPS e o que está aberto na internet; ligar e desligar.
- **Configurações** (`/tailscale/settings`, visão 4): as preferências do nó; alternar e editar.
- **Máquinas** (`/tailscale/peers`, visão 5) e **Diagnóstico** (`/tailscale/check`, visão 6): como hoje.

#### Fluxo de informação e navegação

- A pessoa abre o Tailscale, escolhe a visão no submenu (web) ou com `Tab` (TUI), lê a faixa de resumo, age pelo cabeçalho ou pela linha e acompanha o diálogo de operação; ao fim a visão relê o estado.

#### Menus e navegação principal

- **Menu**: AppSidebar — **Rótulo**: Tailscale — **Destino**: `/tailscale`, com os filhos Esta máquina, Serviços, Funnel, Configurações, Máquinas e Diagnóstico.
- **Menu**: faixa de visões da TUI — **Rótulo**: as seis visões — **Destino**: `Tab` e `Shift+Tab`.

#### Formulários e ações

- Publicar serviço: Porta local (1 a 65535), Caminho (`/` por padrão), Protocolo (HTTPS, HTTP ou TCP) e Porta na tailnet (443, 80 ou a escolhida), cada campo com descrição; ação Publicar abre o diálogo de operação.
- Configurações: um `Switch` por preferência booleana; hostname, rotas anunciadas e exit node em campos de texto com Aplicar; itens sensíveis com aviso próprio no diálogo.
- Sessão: Entrar (URL e QR), Conectar, Desconectar e Sair, com aviso de queda.

#### Composição e disposição

- Web: `PageHeader` com Ler de novo e a ação da visão; `SummaryStrip`; um conteúdo principal (tabela com detalhe, lista de endereços ou grade de preferências), em uma coluna no telefone e com o detalhe ao lado a partir de `lg`.
- TUI: faixa de visões no topo do conteúdo, painel principal e painel de detalhe ou plano, empilhados abaixo de 100 colunas.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Serviços | ServicesView | tabela, detalhe e ações | web/src/modules/tailscale/ServicesView.tsx | DataGrid, DetailPanel | próprio | novo, compõe blocos existentes |
| Serviços | PublishDialog | formulário de publicar | web/src/modules/tailscale/ServicesView.tsx | Dialog, Field, Input, Select | shadcn/ui | novo |
| Funnel | FunnelView | endereços e exposição pública | web/src/modules/tailscale/FunnelView.tsx | Panel, StatusBadge, Alert | próprio | novo |
| Configurações | SettingsView | preferências | web/src/modules/tailscale/SettingsView.tsx | Switch, Input | shadcn/ui | reuso |
| Esta máquina | SessionActions | sessão e aviso de queda | web/src/modules/tailscale/TailscalePage.tsx | Button, OperationDialog | próprio | novo |
| Todas | OperationDialog | plano, confirmação, sudo e progresso | web/src/components/operation/OperationDialog.tsx | diálogo de operação | próprio | reuso |

#### Estados e acessibilidade

- Carregando: esqueleto com a forma da visão. Erro: aviso com Tentar de novo. Vazio: sem serviços com Publicar serviço; sem endereços HTTPS com o caminho de publicar antes. Ausente: Instalar. Parado: Conectar. Deslogado: Entrar. Sem permissão: `tailscale set --operator`. Funnel não habilitado: aviso com o caminho da política.
- Teclado: `Tab` troca a visão na TUI; na web as ações recebem foco na ordem da página, o painel e o diálogo prendem o foco, `Esc` fecha.
- Estado com símbolo, cor e palavra; os Switches têm rótulo e descrição ligados por `aria-describedby`.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, apagar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **listar**: `DataGrid` de serviços em largura total com a coluna `ID` (endereço e caminho) — Tarefa: T032
- **consultar**: a linha inteira é um link que abre o detalhe por mouse e teclado — Tarefa: T032
- **criar**: formulário de criação (Publicar serviço) aberto pelo botão do cabeçalho — Tarefa: T032
- **apagar**: ação e botão Remover independentes, com o diálogo destrutivo que nomeia o endereço — Tarefa: T032

#### Revisão visual durante o desenvolvimento

- Cada tarefa de interface confere bordas, espaçamentos, margens, padding e tipografia nas capturas de 390, 1366 e 1920 px, escuro e claro, pelo ensaio da porta 7648, e a TUI nos quatro tamanhos; tarefa sem superfície registra `Não aplicável` e o motivo.

#### APIs expostas

- `GET /api/v1/tailscale`: o snapshot de antes mais `services` e `funnel`; sessão ou chave da API.
- `GET /api/v1/tailscale/prefs`: `settings`, `operator` e `sudoRequired`; sessão ou chave.
- `POST /api/v1/operations` com `command` em `tailscale serve add|remove`, `tailscale funnel on|off`, `tailscale set`, `tailscale up|down|logout` e `tailscale login` (`url-only`): contrato da spec 0031.
- Tool MCP `tailscale_manage`: entrada `edition` e `operation` (ação e campos); saída o envelope do CLI.

#### APIs externas utilizadas

- Nenhuma: só o cliente `tailscale` local.

#### Documentação das APIs consultadas

- Ajuda embutida do cliente Tailscale 1.104.6, lida em 2026-12-08.

#### Eventos e outros contratos

- O tópico `operations` do WebSocket (spec 0031) leva o progresso; a visão relê o Tailscale no fechamento do diálogo.

### 11. Estratégia TDD

- **Unidade**: leitura de Serve, Funnel e preferências, planos, redação.
- **Integração/contrato**: commands com o tailscale falso no `PATH`, rota da API, tools do MCP, tabela de paridade, TUI no renderizador de teste e web no harness.
- **BDD/aceite**: o Gherkin da seção 6 orienta cada caso; nenhum `.feature` é criado.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: jornada `web/e2e/tailscale.e2e.ts` com o serviço de ensaio da porta 7648, `HOME` temporário e o tailscale falso.
- **Verificação manual**: leitura das capturas de `shots-0049/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 na seção 6 | caso `AC-001` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-001` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-001, FR-002, FR-007, AC-002 | AC-002 na seção 6 | caso `AC-002` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-002` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-001, FR-002, NFR-002, AC-003 | AC-003 na seção 6 | caso `AC-003` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-003` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-001, FR-002, AC-004 | AC-004 na seção 6 | caso `AC-004` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-004` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-001, FR-002, AC-005 | AC-005 na seção 6 | caso `AC-005` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-005` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-002, FR-001, FR-003, AC-006 | AC-006 na seção 6 | caso `AC-006` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-006` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-002, FR-003, NFR-001, AC-007 | AC-007 na seção 6 | caso `AC-007` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-007` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-002, FR-003, NFR-002, AC-008 | AC-008 na seção 6 | caso `AC-008` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-008` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-003, FR-004, FR-008, AC-009 | AC-009 na seção 6 | caso `AC-009` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-009` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-003, FR-005, NFR-001, AC-010 | AC-010 na seção 6 | caso `AC-010` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-010` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-003, FR-005, FR-007, NFR-002, AC-011 | AC-011 na seção 6 | caso `AC-011` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-011` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-004, FR-006, NFR-004, AC-012 | AC-012 na seção 6 | caso `AC-012` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-012` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-004, FR-006, FR-013, AC-013 | AC-013 na seção 6 | caso `AC-013` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-013` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-001, FR-007, AC-014 | AC-014 na seção 6 | caso `AC-014` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-014` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| FR-008, NFR-001, AC-015 | AC-015 na seção 6 | caso `AC-015` em shared/tests/tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-015` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 0 pass, 15 fail; a edição server ainda não tem o command `tailscale`, `shared/tailscale/manage.ts` não existe e faltam `funnel`, `prefs`, `set`, `up`, `down` e `logout`. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-manage.test.ts` 15 pass, 0 fail. | Regressão em `bun run validate` |
| US-005, FR-009, FR-010, FR-013, AC-016 | AC-016 na seção 6 | caso `AC-016` em shared/tests/tailscale-service.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-016` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 0 pass, 5 fail; paridade sem as escritas, rota `/api/v1/tailscale/prefs` e tool `tailscale_manage` ausentes, manuais sem os commands novos. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 5 pass, 0 fail (AC-028 verde com os manuais). | Regressão em `bun run validate` |
| US-005, FR-009, FR-001, FR-004, AC-017 | AC-017 na seção 6 | caso `AC-017` em shared/tests/tailscale-service.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-017` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 0 pass, 5 fail; paridade sem as escritas, rota `/api/v1/tailscale/prefs` e tool `tailscale_manage` ausentes, manuais sem os commands novos. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 5 pass, 0 fail (AC-028 verde com os manuais). | Regressão em `bun run validate` |
| US-005, FR-010, FR-008, AC-018 | AC-018 na seção 6 | caso `AC-018` em shared/tests/tailscale-service.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-018` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 0 pass, 5 fail; paridade sem as escritas, rota `/api/v1/tailscale/prefs` e tool `tailscale_manage` ausentes, manuais sem os commands novos. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 5 pass, 0 fail (AC-028 verde com os manuais). | Regressão em `bun run validate` |
| US-005, FR-010, NFR-001, AC-019 | AC-019 na seção 6 | caso `AC-019` em shared/tests/tailscale-service.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-019` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 0 pass, 5 fail; paridade sem as escritas, rota `/api/v1/tailscale/prefs` e tool `tailscale_manage` ausentes, manuais sem os commands novos. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 5 pass, 0 fail (AC-028 verde com os manuais). | Regressão em `bun run validate` |
| US-005, FR-011, NFR-003, AC-020 | AC-020 na seção 6 | caso `AC-020` em shared/tests/tui-tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-020` | RED válido, 2026-12-08: `bun test shared/tests/tui-tailscale-manage.test.ts` 0 pass, 3 fail; `tailscaleTuiDeps` não existe e a tela tem uma visão só. | GREEN, 2026-12-08: `bun test shared/tests/tui-tailscale-manage.test.ts` 3 pass, 0 fail, duas rodadas seguidas; 24 quadros em shared/tests/tui-frames/. | Regressão em `bun run validate` |
| US-001, US-002, FR-011, AC-021 | AC-021 na seção 6 | caso `AC-021` em shared/tests/tui-tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-021` | RED válido, 2026-12-08: `bun test shared/tests/tui-tailscale-manage.test.ts` 0 pass, 3 fail; `tailscaleTuiDeps` não existe e a tela tem uma visão só. | GREEN, 2026-12-08: `bun test shared/tests/tui-tailscale-manage.test.ts` 3 pass, 0 fail, duas rodadas seguidas; 24 quadros em shared/tests/tui-frames/. | Regressão em `bun run validate` |
| US-003, US-004, FR-011, FR-006, NFR-004, AC-022 | AC-022 na seção 6 | caso `AC-022` em shared/tests/tui-tailscale-manage.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-022` | RED válido, 2026-12-08: `bun test shared/tests/tui-tailscale-manage.test.ts` 0 pass, 3 fail; `tailscaleTuiDeps` não existe e a tela tem uma visão só. | GREEN, 2026-12-08: `bun test shared/tests/tui-tailscale-manage.test.ts` 3 pass, 0 fail, duas rodadas seguidas; 24 quadros em shared/tests/tui-frames/. | Regressão em `bun run validate` |
| US-001, FR-012, FR-009, NFR-003, AC-023 | AC-023 na seção 6 | caso `AC-023` em web/tests/modules/tailscale-manage.test.tsx com marcador próprio `SPECSFY: SPEC-0049 AC-023` | RED válido, 2026-12-08: `bun test tests/modules/tailscale-manage.test.tsx` em `web/` 0 pass, 5 fail; faltam as visões Serviços, Funnel e Configurações e as ações de sessão. | GREEN, 2026-12-08: `bun test web/tests/modules/tailscale-manage.test.tsx` 5 pass, 0 fail; suíte web inteira verde. | Regressão em `bun run validate` |
| US-002, FR-012, NFR-001, AC-024 | AC-024 na seção 6 | caso `AC-024` em web/tests/modules/tailscale-manage.test.tsx com marcador próprio `SPECSFY: SPEC-0049 AC-024` | RED válido, 2026-12-08: `bun test tests/modules/tailscale-manage.test.tsx` em `web/` 0 pass, 5 fail; faltam as visões Serviços, Funnel e Configurações e as ações de sessão. | GREEN, 2026-12-08: `bun test web/tests/modules/tailscale-manage.test.tsx` 5 pass, 0 fail; suíte web inteira verde. | Regressão em `bun run validate` |
| US-003, FR-012, FR-004, FR-005, AC-025 | AC-025 na seção 6 | caso `AC-025` em web/tests/modules/tailscale-manage.test.tsx com marcador próprio `SPECSFY: SPEC-0049 AC-025` | RED válido, 2026-12-08: `bun test tests/modules/tailscale-manage.test.tsx` em `web/` 0 pass, 5 fail; faltam as visões Serviços, Funnel e Configurações e as ações de sessão. | GREEN, 2026-12-08: `bun test web/tests/modules/tailscale-manage.test.tsx` 5 pass, 0 fail; suíte web inteira verde. | Regressão em `bun run validate` |
| US-004, FR-012, FR-006, NFR-004, AC-026 | AC-026 na seção 6 | caso `AC-026` em web/tests/modules/tailscale-manage.test.tsx com marcador próprio `SPECSFY: SPEC-0049 AC-026` | RED válido, 2026-12-08: `bun test tests/modules/tailscale-manage.test.tsx` em `web/` 0 pass, 5 fail; faltam as visões Serviços, Funnel e Configurações e as ações de sessão. | GREEN, 2026-12-08: `bun test web/tests/modules/tailscale-manage.test.tsx` 5 pass, 0 fail; suíte web inteira verde. | Regressão em `bun run validate` |
| US-005, FR-012, NFR-003, AC-027 | AC-027 na seção 6 | caso `AC-027` em web/tests/modules/tailscale-manage.test.tsx com marcador próprio `SPECSFY: SPEC-0049 AC-027` | RED válido, 2026-12-08: `bun test tests/modules/tailscale-manage.test.tsx` em `web/` 0 pass, 5 fail; faltam as visões Serviços, Funnel e Configurações e as ações de sessão. | GREEN, 2026-12-08: `bun test web/tests/modules/tailscale-manage.test.tsx` 5 pass, 0 fail; suíte web inteira verde. | Regressão em `bun run validate` |
| US-005, FR-010, FR-013, NFR-003, AC-028 | AC-028 na seção 6 | caso `AC-028` em shared/tests/tailscale-service.test.ts com marcador próprio `SPECSFY: SPEC-0049 AC-028` | RED válido, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 0 pass, 5 fail; paridade sem as escritas, rota `/api/v1/tailscale/prefs` e tool `tailscale_manage` ausentes, manuais sem os commands novos. | GREEN, 2026-12-08: `bun test shared/tests/tailscale-service.test.ts` 5 pass, 0 fail (AC-028 verde com os manuais). | Regressão em `bun run validate` |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-004, AC-005, AC-014, AC-021, AC-023 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tui-tailscale-manage.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| US-002 | AC-006, AC-007, AC-008, AC-021, AC-024 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tui-tailscale-manage.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| US-003 | AC-009, AC-010, AC-011, AC-022, AC-025 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tui-tailscale-manage.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| US-004 | AC-012, AC-013, AC-022, AC-026 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tui-tailscale-manage.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| US-005 | AC-016, AC-017, AC-018, AC-019, AC-020, AC-027, AC-028 | Integração | `bun test shared/tests/tailscale-service.test.ts` e `bun test shared/tests/tui-tailscale-manage.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-001 | AC-001, AC-006, AC-017 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tailscale-service.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-002 | AC-002, AC-003, AC-004, AC-005 | Unidade e integração | `bun test shared/tests/tailscale-manage.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-003 | AC-006, AC-007, AC-008 | Unidade e integração | `bun test shared/tests/tailscale-manage.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-004 | AC-009, AC-017, AC-025 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tailscale-service.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-005 | AC-010, AC-011, AC-025 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-006 | AC-012, AC-013, AC-022, AC-026 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tui-tailscale-manage.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-007 | AC-002, AC-011, AC-014 | Unidade e integração | `bun test shared/tests/tailscale-manage.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-008 | AC-009, AC-015, AC-018 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tailscale-service.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-009 | AC-016, AC-017, AC-023 | Integração | `bun test shared/tests/tailscale-service.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-010 | AC-016, AC-018, AC-019, AC-028 | Unidade e integração | `bun test shared/tests/tailscale-service.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-011 | AC-020, AC-021, AC-022 | Unidade e integração | `bun test shared/tests/tui-tailscale-manage.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-012 | AC-023, AC-024, AC-025, AC-026, AC-027 | Unidade e integração | `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| FR-013 | AC-013, AC-016, AC-028 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tailscale-service.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| NFR-001 | AC-007, AC-010, AC-015, AC-019, AC-024 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tailscale-service.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| NFR-002 | AC-003, AC-008, AC-011 | Unidade e integração | `bun test shared/tests/tailscale-manage.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| NFR-003 | AC-020, AC-023, AC-027, AC-028 | Integração | `bun test shared/tests/tui-tailscale-manage.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` e `bun test shared/tests/tailscale-service.test.ts` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |
| NFR-004 | AC-012, AC-022, AC-026 | Integração | `bun test shared/tests/tailscale-manage.test.ts` e `bun test shared/tests/tui-tailscale-manage.test.ts` e `bun test web/tests/modules/tailscale-manage.test.tsx` | Passed, 2026-12-08: os comandos da linha saíram com 0; tailscale-manage 15 pass, tailscale-service 5 pass, tui-tailscale-manage 3 pass e tailscale-manage.test.tsx 5 pass, 0 fail |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed, 2026-12-08: `gate spec` sem erros nem avisos, 28 AC; `gate findings` sem pendência.
- **Comando**: `specsfy gate spec 49 --project . --allow-draft` e `specsfy gate findings 49 --project .`
- **Contagens**: US 5, FR 13, NFR 4, AC 28.
- **Achados**: nenhum achado.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-08: `gate tasks` sem erros (36 tarefas, 50 IDs cobertos), `gate trace` com os 28 AC marcados, `gate evidence` passed; RED válido nos quatro arquivos de teste.
- **Comando**: `specsfy gate tasks 49 --project .`, `specsfy gate evidence 49 --project .` e `specsfy gate trace 49 --project .`
- **Achados**: nenhum achado.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-08, aprovado pelo orquestrador depois de olhar as capturas da web, revisar o relatório e rodar `bun run validate`, `bun run docs:coverage` e `bun run ebook:verify`. Antes: Pending. O Delivery Gate fica `Pending` por ordem do brief do lote, até a revisão do orquestrador.
- **Comando**: `specsfy gate spec|tasks|trace|acceptance|findings 49 --project .` e `specsfy gate evidence 49 --delivery --project .`
- **Achados**: Pending.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-002, US-001, FR-002, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-002, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-002","FR-007"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-003, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-002","NFR-002"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-004, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-002"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-001] Derivar do AC-005 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-005, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-001, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-001","FR-002"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-002] Derivar do AC-006 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-006, US-002, FR-001, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-002, FR-001, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-002","FR-001","FR-003"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-002] Derivar do AC-007 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-007, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-002, FR-003, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-002","FR-003","NFR-001"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-002] Derivar do AC-008 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-008, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-002, FR-003, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-002","FR-003","NFR-002"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-003] Derivar do AC-009 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-009, US-003, FR-004, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-003, FR-004, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-003","FR-004","FR-008"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-003] Derivar do AC-010 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-010, US-003, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-003, FR-005, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-003","FR-005","NFR-001"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-003] Derivar do AC-011 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-011, US-003, FR-005, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-003, FR-005, FR-007, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-003","FR-005","FR-007","NFR-002"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-004] Derivar do AC-012 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-012, US-004, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-004, FR-006, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-004","FR-006","NFR-004"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-004] Derivar do AC-013 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-013, US-004, FR-006, FR-013 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-004, FR-006, FR-013) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-004","FR-006","FR-013"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-001] Derivar do AC-014 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-014, US-001, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-001, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-001","FR-007"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-005] Derivar do AC-015 um caso `bun test` falhando em shared/tests/tailscale-manage.test.ts — Refs: AC-015, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, FR-008, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","FR-008","NFR-001"],"files":["shared/tests/tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-005] Derivar do AC-016 um caso `bun test` falhando em shared/tests/tailscale-service.test.ts — Refs: AC-016, US-005, FR-009, FR-010, FR-013 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-005, FR-009, FR-010, FR-013) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-service.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-005","FR-009","FR-010","FR-013"],"files":["shared/tests/tailscale-service.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-service.test.ts","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-005] Derivar do AC-017 um caso `bun test` falhando em shared/tests/tailscale-service.test.ts — Refs: AC-017, US-005, FR-009, FR-001, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-005, FR-009, FR-001, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-service.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-005","FR-009","FR-001","FR-004"],"files":["shared/tests/tailscale-service.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-service.test.ts","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-005] Derivar do AC-018 um caso `bun test` falhando em shared/tests/tailscale-service.test.ts — Refs: AC-018, US-005, FR-010, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-005, FR-010, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-service.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-005","FR-010","FR-008"],"files":["shared/tests/tailscale-service.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-service.test.ts","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-005] Derivar do AC-019 um caso `bun test` falhando em shared/tests/tailscale-service.test.ts — Refs: AC-019, US-005, FR-010, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-005, FR-010, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-service.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-005","FR-010","NFR-001"],"files":["shared/tests/tailscale-service.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-service.test.ts","exit":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-005] Derivar do AC-020 um caso `bun test` falhando em shared/tests/tui-tailscale-manage.test.ts — Refs: AC-020, US-005, FR-011, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-005, FR-011, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-020 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-005","FR-011","NFR-003"],"files":["shared/tests/tui-tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tui-tailscale-manage.test.ts","exit":1}]} -->

- [x] T021 [P] [TEST] [TDD] [US-001] Derivar do AC-021 um caso `bun test` falhando em shared/tests/tui-tailscale-manage.test.ts — Refs: AC-021, US-001, US-002, FR-011 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-021 na seção 6 e confirmar IDs (AC-021, US-001, US-002, FR-011) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-021`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-021 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-021","US-001","US-002","FR-011"],"files":["shared/tests/tui-tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tui-tailscale-manage.test.ts","exit":1}]} -->

- [x] T022 [P] [TEST] [TDD] [US-003] Derivar do AC-022 um caso `bun test` falhando em shared/tests/tui-tailscale-manage.test.ts — Refs: AC-022, US-003, US-004, FR-011, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-022 na seção 6 e confirmar IDs (AC-022, US-003, US-004, FR-011, FR-006, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-tailscale-manage.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-022`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-022 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-022","US-003","US-004","FR-011","FR-006","NFR-004"],"files":["shared/tests/tui-tailscale-manage.test.ts"],"commands":[{"run":"bun test shared/tests/tui-tailscale-manage.test.ts","exit":1}]} -->

- [x] T023 [P] [TEST] [TDD] [US-001] Derivar do AC-023 um caso `bun test` falhando em web/tests/modules/tailscale-manage.test.tsx — Refs: AC-023, US-001, FR-012, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-023 na seção 6 e confirmar IDs (AC-023, US-001, FR-012, FR-009, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/tailscale-manage.test.tsx` o caso com o marcador `SPECSFY: SPEC-0049 AC-023`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-023 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-023","US-001","FR-012","FR-009","NFR-003"],"files":["web/tests/modules/tailscale-manage.test.tsx"],"commands":[{"run":"bun test web/tests/modules/tailscale-manage.test.tsx","exit":1}]} -->

- [x] T024 [P] [TEST] [TDD] [US-002] Derivar do AC-024 um caso `bun test` falhando em web/tests/modules/tailscale-manage.test.tsx — Refs: AC-024, US-002, FR-012, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-024 na seção 6 e confirmar IDs (AC-024, US-002, FR-012, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/tailscale-manage.test.tsx` o caso com o marcador `SPECSFY: SPEC-0049 AC-024`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-024 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-024","US-002","FR-012","NFR-001"],"files":["web/tests/modules/tailscale-manage.test.tsx"],"commands":[{"run":"bun test web/tests/modules/tailscale-manage.test.tsx","exit":1}]} -->

- [x] T025 [P] [TEST] [TDD] [US-003] Derivar do AC-025 um caso `bun test` falhando em web/tests/modules/tailscale-manage.test.tsx — Refs: AC-025, US-003, FR-012, FR-004, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-025 na seção 6 e confirmar IDs (AC-025, US-003, FR-012, FR-004, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/tailscale-manage.test.tsx` o caso com o marcador `SPECSFY: SPEC-0049 AC-025`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-025 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-025","US-003","FR-012","FR-004","FR-005"],"files":["web/tests/modules/tailscale-manage.test.tsx"],"commands":[{"run":"bun test web/tests/modules/tailscale-manage.test.tsx","exit":1}]} -->

- [x] T026 [P] [TEST] [TDD] [US-004] Derivar do AC-026 um caso `bun test` falhando em web/tests/modules/tailscale-manage.test.tsx — Refs: AC-026, US-004, FR-012, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-026 na seção 6 e confirmar IDs (AC-026, US-004, FR-012, FR-006, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/tailscale-manage.test.tsx` o caso com o marcador `SPECSFY: SPEC-0049 AC-026`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-026 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-026","US-004","FR-012","FR-006","NFR-004"],"files":["web/tests/modules/tailscale-manage.test.tsx"],"commands":[{"run":"bun test web/tests/modules/tailscale-manage.test.tsx","exit":1}]} -->

- [x] T027 [P] [TEST] [TDD] [US-005] Derivar do AC-027 um caso `bun test` falhando em web/tests/modules/tailscale-manage.test.tsx — Refs: AC-027, US-005, FR-012, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-027 na seção 6 e confirmar IDs (AC-027, US-005, FR-012, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/tailscale-manage.test.tsx` o caso com o marcador `SPECSFY: SPEC-0049 AC-027`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-027 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-027","US-005","FR-012","NFR-003"],"files":["web/tests/modules/tailscale-manage.test.tsx"],"commands":[{"run":"bun test web/tests/modules/tailscale-manage.test.tsx","exit":1}]} -->

- [x] T028 [P] [TEST] [TDD] [US-005] Derivar do AC-028 um caso `bun test` falhando em shared/tests/tailscale-service.test.ts — Refs: AC-028, US-005, FR-010, FR-013, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-028 na seção 6 e confirmar IDs (AC-028, US-005, FR-010, FR-013, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-service.test.ts` o caso com o marcador `SPECSFY: SPEC-0049 AC-028`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Pendente.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-028 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-028","US-005","FR-010","FR-013","NFR-003"],"files":["shared/tests/tailscale-service.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-service.test.ts","exit":1}]} -->

#### Fase 2 — Núcleo, serviço, TUI e web

- [x] T029 [CODE] [US-001] Implementar a leitura estruturada, os planos, a permissão e a redação em shared/tailscale/manage.ts e os commands serve, funnel, prefs, set, up, down e logout em shared/commands/remote-tailscale.ts — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-013, NFR-001, NFR-002, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Implementar a leitura estruturada, os planos, a permissão e a redação em shared/tailscale/manage.ts e os commands serve, funnel, prefs, set, up, down e logout em shared/commands/remote-tailscale.ts.
  - [x] **VERIFY**: `bun test shared/tests/tailscale-manage.test.ts` com saída 0. Feito: saída 0; 15 pass em tailscale-manage.test.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contrato, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o módulo Tailscale passa a gerir Serve, Funnel, configurações e sessão).
  <!-- specsfy:evidence {"task":"T029","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-013","NFR-001","NFR-002","NFR-004"],"files":["shared/tailscale/manage.ts","shared/commands/remote-tailscale.ts","shared/tailscale/status.ts","shared/core/app/edition.ts"],"commands":[{"run":"bun test shared/tests/tailscale-manage.test.ts","exit":0}]} -->

- [x] T030 [CODE] [US-005] Ligar a paridade, o catálogo, GET /api/v1/tailscale/prefs e as tools tailscale e tailscale_manage em shared/parity.ts, shared/service/api/routes/modules.ts e shared/mcp/tailscale-manage.ts — Refs: AC-016, AC-017, AC-018, AC-019, FR-009, FR-010, FR-001, FR-004, FR-008, NFR-001 — Depends: T029, T016, T017, T018, T019
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Ligar a paridade, o catálogo, GET /api/v1/tailscale/prefs e as tools tailscale e tailscale_manage em shared/parity.ts, shared/service/api/routes/modules.ts e shared/mcp/tailscale-manage.ts.
  - [x] **VERIFY**: `bun test shared/tests/tailscale-service.test.ts` com saída 0. Feito: saída 0; AC-016 a AC-019 verdes e os seis testes antigos de paridade, MCP, login e contratos atualizados para DEC-001 (46 pass).
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contrato, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o módulo Tailscale passa a gerir Serve, Funnel, configurações e sessão).
  <!-- specsfy:evidence {"task":"T030","refs":["AC-016","AC-017","AC-018","AC-019","FR-009","FR-010","FR-001","FR-004","FR-008","NFR-001"],"files":["shared/parity.ts","shared/service/api/routes/modules.ts","shared/mcp/tailscale-manage.ts","shared/mcp/tools.ts","shared/service/api/operations/catalog.ts"],"commands":[{"run":"bun test shared/tests/tailscale-service.test.ts","exit":0}]} -->

- [x] T031 [CODE] [US-005] Reescrever o módulo Tailscale da TUI com as seis visões, o formulário de publicar e as ações em shared/tui/tailscale.ts e shared/tui/form-dialog.ts — Refs: AC-020, AC-021, AC-022, FR-011, NFR-003, NFR-004 — Depends: T029, T020, T021, T022
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Reescrever o módulo Tailscale da TUI com as seis visões, o formulário de publicar e as ações em shared/tui/tailscale.ts e shared/tui/form-dialog.ts.
  - [x] **VERIFY**: `bun test shared/tests/tui-tailscale-manage.test.ts` com saída 0. Feito: saída 0; 3 pass e os 35 testes de tui-network-states, tailscale-machine, tui-states e tui-mouse verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia das seis visões em 80x24, 100x30, 130x40 e 200x60, temas night e day. Feito: os 24 quadros das seis visões em 80x24, 100x30, 130x40 e 200x60 lidos um a um; linhas de serviço por porta e caminho, rótulos de configuração em 30 colunas, texto da máquina sem quebra e detalhe das máquinas com rolagem.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o módulo Tailscale passa a gerir Serve, Funnel, configurações e sessão).
  <!-- specsfy:evidence {"task":"T031","refs":["AC-020","AC-021","AC-022","FR-011","NFR-003","NFR-004"],"files":["shared/tui/tailscale.ts","shared/tui/form-dialog.ts","shared/tui/i18n.ts","shared/tests/tui-frames"],"commands":[{"run":"bun test shared/tests/tui-tailscale-manage.test.ts","exit":0}]} -->

- [x] T032 [CODE] [US-005] Criar as visões Serviços, Funnel e Configurações e a sessão da web em web/src/modules/tailscale/ e o submenu em web/src/app/modules.ts: listar em DataGrid com coluna ID, link da linha para consultar o detalhe, formulário com botão para criar (publicar) e ação de remover para apagar — Refs: AC-023, AC-024, AC-025, AC-026, AC-027, FR-012, FR-009, FR-004, FR-005, NFR-001, NFR-003, NFR-004 — Depends: T030, T023, T024, T025, T026, T027
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar as visões Serviços, Funnel e Configurações e a sessão da web em web/src/modules/tailscale/ e o submenu em web/src/app/modules.ts: listar em DataGrid com coluna ID, link da linha para consultar o detalhe, formulário com botão para criar (publicar) e ação de remover para apagar.
  - [x] **VERIFY**: `bun test web/tests/modules/tailscale-manage.test.tsx` com saída 0. Feito: saída 0; AC-023 a AC-027 verdes e a suíte web com 280+ testes verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia das seis visões em 390, 1366 e 1920 px, escuro e claro. Feito: Serviços, Funnel e Configurações conferidos nas capturas do e2e em 390, 1366 e 1920 px, escuro e claro; bordas, espaçamento e tipografia no sistema da spec 0047.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o módulo Tailscale passa a gerir Serve, Funnel, configurações e sessão).
  <!-- specsfy:evidence {"task":"T032","refs":["AC-023","AC-024","AC-025","AC-026","AC-027","FR-012","FR-009","FR-004","FR-005","NFR-001","NFR-003","NFR-004"],"files":["web/src/modules/tailscale/TailscalePage.tsx","web/src/modules/tailscale/ServicesView.tsx","web/src/modules/tailscale/FunnelView.tsx","web/src/modules/tailscale/SettingsView.tsx","web/src/app/modules.ts","web/src/lib/api.ts","web/src/lib/types.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/modules/tailscale-manage.test.tsx","exit":0}]} -->

- [x] T033 [CODE] [US-005] Jornada e2e do Tailscale em web/e2e/tailscale.e2e.ts no ensaio da porta 7648 com HOME temporário e tailscale falso, e evidência em shots-0049 — Refs: AC-023, AC-024, AC-026, NFR-002, NFR-003 — Depends: T032
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Jornada e2e do Tailscale em web/e2e/tailscale.e2e.ts no ensaio da porta 7648 com HOME temporário e tailscale falso, e evidência em shots-0049.
  - [x] **VERIFY**: `bun run web/e2e/run.ts tailscale` com saída 0. Feito: saída 0; jornada tailscale 4/4 e 16/16 no total, porta 7648, HOME temporário, tailscale e sudo falsos no PATH; 18 capturas em shots-0049.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia das visões e estados em 390, 1366 e 1920 px, escuro e claro. Feito: 18 capturas lidas; no celular a tabela de Serviços rola de lado com a coluna ID.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o módulo Tailscale passa a gerir Serve, Funnel, configurações e sessão).
  <!-- specsfy:evidence {"task":"T033","refs":["AC-023","AC-024","AC-026","NFR-002","NFR-003"],"files":["web/e2e/tailscale.e2e.ts","web/e2e/fake-tailscale.ts"],"commands":[{"run":"bun run web/e2e/run.ts tailscale","exit":0}]} -->

- [x] T034 [CODE] [US-005] Atualizar os manuais das quatro edições, docs/comandos.md, docs/en/commands.md, o manual do MCP, o guia, o glossário e as capturas da TUI e da web — Refs: AC-028, FR-013, FR-010, NFR-003 — Depends: T030, T031, T032, T028
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar os manuais das quatro edições, docs/comandos.md, docs/en/commands.md, o manual do MCP, o guia, o glossário e as capturas da TUI e da web.
  - [x] **VERIFY**: `bun run docs:coverage` com saída 0. Feito: saída 0; docs:coverage 100% nas sete edições em pt e en; markdownlint sem achados nos 39 Markdown alterados.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contrato, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o módulo Tailscale passa a gerir Serve, Funnel, configurações e sessão).
  <!-- specsfy:evidence {"task":"T034","refs":["AC-028","FR-013","FR-010","NFR-003"],"files":["docs/comandos.md","docs/en/commands.md","shared/docs/mcp.md","docs/user","docs/images/web"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T035 [CODE] [US-005] Atualizar INTERFACE.md, VIEWSPEC.md, viewspec/0020-web-tailscale-manager/VIEWSPEC.md e o carimbo da Hallmark depois do sweep — Refs: AC-023, AC-027, NFR-003 — Depends: T032, T023, T027, T028
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar INTERFACE.md, VIEWSPEC.md, viewspec/0020-web-tailscale-manager/VIEWSPEC.md e o carimbo da Hallmark depois do sweep.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito: saída 0; sloplint 0 FAIL, 0 REFLEX, 0 WARN; carimbo em web/src/styles/app.css.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia das visões no sweep da Hallmark. Feito: sweep da Hallmark nos arquivos do módulo, sem token novo.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o módulo Tailscale passa a gerir Serve, Funnel, configurações e sessão).
  <!-- specsfy:evidence {"task":"T035","refs":["AC-023","AC-027","NFR-003"],"files":["INTERFACE.md","VIEWSPEC.md","viewspec/0020-web-tailscale-manager/VIEWSPEC.md"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

- [x] T036 [CODE] [US-005] Regressão e evidência em specs/in-progress/0049-tailscale-manager/spec.md: validate, docs:coverage, markdownlint, e2e e gates — Refs: AC-001, AC-016, AC-020, AC-023, AC-028, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T029, T030, T031, T032, T033, T034, T035
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Regressão e evidência em specs/in-progress/0049-tailscale-manager/spec.md: validate, docs:coverage, markdownlint, e2e e gates.
  - [x] **VERIFY**: `bun run validate` com saída 0. Feito: saída 0; bun run validate 1435 pass, 0 fail, typecheck e build; docs:coverage 100%; markdownlint 0 achados em 39 arquivos; e2e 16 pass, 0 fail na porta 7648; gates spec, tasks, trace, acceptance, findings e evidence --delivery sem erros. Delivery Gate fica Pending para o orquestrador.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contrato, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (o módulo Tailscale passa a gerir Serve, Funnel, configurações e sessão).
  <!-- specsfy:evidence {"task":"T036","refs":["AC-001","AC-016","AC-020","AC-023","AC-028","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["specs/in-progress/0049-tailscale-manager/spec.md"],"commands":[{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T028 (RED) → T029 (núcleo e commands) → T030 (paridade, API e MCP) → T031 (TUI) → T032 (web) → T033 (e2e) → T034 (manuais) → T035 (documentos de interface e sweep) → T036 (regressão).
- Tarefas paralelas: T001 a T028. As tarefas de código são sequenciais: um só agente escreve.
- Estratégia de MVP: T029 e T030 entregam os quatro blocos na CLI, na API e no MCP; T031 e T032 completam a paridade.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Executor de operações da SPEC-0031, sudo pela web da SPEC-0036, anatomia da SPEC-0046 e paleta da SPEC-0047.

#### Riscos

- Desligar a tailnet por engano derruba o acesso do Luiz ao servidor → confirmação que nomeia a queda, `--after` e nenhum teste no tailscale real.
- Abrir na internet um serviço interno → Funnel só com `--confirm-public`, a URL e a porta no aviso e a política da tailnet conferida.
- Comportamento do `tailscale serve` de desligar o Funnel do endereço muda entre versões → o command relê o estado e sai com 3 quando diverge.

#### Suposições

- O cliente aceita `tailscale serve --bg` e `tailscale funnel --bg` com `--https`, `--http`, `--tcp` e `--set-path`, como na 1.104.6.

### 17. Decisões

- **DEC-001**: O command `tailscale` passa a existir em Remote, Server, Linux e Omarchy (capacidade `tailscale-serve`), porque o módulo Tailscale da TUI e da web já existe nas quatro e a gestão pela web exige o command na edição do serviço. macOS, Windows e WSL ficam de fora: não têm o serviço e o cliente deles é o app da plataforma.
- **DEC-002**: Seis visões no submenu da web e na TUI: Esta máquina, Serviços, Funnel, Configurações, Máquinas e Diagnóstico. A sessão fica em Esta máquina, porque entrar, conectar, desconectar e sair mudam o estado mostrado ali; Funnel ganha visão própria por ser exposição pública, com aviso e regra diferentes de Serviços.
- **DEC-003**: O Funnel age num endereço já publicado (host e porta), não cria destino: publicar é em Serviços e o Funnel abre ou fecha esse endereço para a internet. Um só lugar define o destino, e fechar o Funnel não apaga o serviço da tailnet.
- **DEC-004**: Preferências que entram: accept-routes, accept-dns, advertise-exit-node, exit-node, exit-node-allow-lan-access, ssh, shields-up, hostname, advertise-routes e auto-update. Ficam de fora: `operator` (muda quem controla o tailscaled, só pelo terminal), `netfilter-mode` e `stateful-filtering` (firewall do sistema, risco de cortar a rede), `relay-server-*` e `advertise-connector` (papéis de infraestrutura da tailnet), `webclient` (abre outra interface de administração na porta 5252), `report-posture` (política da organização), `snat-subnet-routes` (só com roteador de sub-rede avançado), `nickname` e `update-check` (sem efeito na operação).
- **DEC-005**: Desconectar e sair com `--after`: a web manda `after: 5`, o command responde com `scheduled: true` e a queda acontece num processo à parte, então o resultado chega ao navegador antes do túnel cair. A TUI roda na hora (quem está no SSH pela tailnet vê o aviso antes).
- **DEC-006**: Login só pela URL (`login --url-only`, como na spec 0034), nas quatro edições. Chave de autenticação fica fora: exigiria um canal de segredo novo na API além da senha de usuário e do sudo; `redactSecrets` protege qualquer `tskey-` que apareça numa saída.
- **DEC-007**: Permissão: tentar sem sudo e repetir pelo sudo só na recusa do tailscaled, porque com `--operator` (como nesta máquina) nenhuma senha é pedida; o plano mostra `sudoRequired` para a web pedir a senha antes.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornadas de `web/e2e/`).
