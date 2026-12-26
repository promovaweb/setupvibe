# Especificação integrada: Proxmox VE: console

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0098 |
| Slug | 0098-proxmox-console |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0097 com o console: um módulo de lógica novo com sessão de terminal por WebSocket e execução local, dois commands de terminal, `console` no detalhe do guest e nos nós, uma tool no MCP, um componente na web com mockup e Storybook, a cessão do terminal na TUI e manuais de quatro edições em dois idiomas. O tíquete da sessão é segredo e fica fora de todas as saídas. Sem tabela nova. |
| ClickUp Task | 17tr6jhmpp2 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (Abrir console no detalhe do guest e Abrir shell nos nós, na web, e o console na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0097 deixaram o SetupVibe 2 criar, configurar e manter
máquinas do Proxmox. Quando uma máquina não responde pela rede, ou acabou
de ser criada sem chave de SSH, o operador ainda abre a interface do
Proxmox, procura a máquina e clica em Console. O Luiz pediu em 23/12/2026
o "suport total para manipulação do proxmox tanto por api quando local" e
"tudo que for possivel fazer", e em 26/12/2026 mandou seguir o programa
até o fim; a spec 0097 deixou o console para esta.

#### Resultado desejado

O operador entra no console de texto de um contêiner, de uma VM com porta
serial ou no shell de um nó direto do terminal, pela CLI ou pela TUI, com
a conexão que já está gravada. Para o console gráfico, a CLI, a TUI, a
web, a API e o MCP entregam o endereço certo da interface do Proxmox. A
sessão é de uma pessoa num terminal: a API, o MCP e a web não a abrem, e
o tíquete dela não aparece em lugar nenhum.

#### Métricas de sucesso

- Um contêiner recém-criado é acessado pelo console sem abrir a interface
  do Proxmox.
- O terminal volta ao modo normal em todo fim de sessão, com ou sem erro.
- Nenhuma saída, resposta ou registro traz o tíquete ou a credencial.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0097 em 26/12/2026:
  `shared/proxmox/transport.ts` fala com a API por token e com o `pvesh`
  no próprio nó; `shared/proxmox/connections.ts` guarda o endereço e a
  credencial no cofre; `shared/proxmox/resources.ts` lê nós e guests.
  Nenhum módulo abre WebSocket para o Proxmox.
- `shared/service/api/operations/catalog.ts` já tem `TERMINAL_ONLY`, com
  `qemu vm console`: é o precedente de um command que pede terminal e fica
  fora da rota de operações. A TUI já cede o terminal a um programa
  (`renderer.suspend()` em `shared/tui/accounts.ts` e
  `shared/tui/docker-stacks.ts`).

#### Fontes e contexto consultados

- `specs/completed/0097-proxmox-cloud-init/spec.md` e os relatórios dos
  cinco lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `POST /nodes/{node}/lxc/{vmid}/termproxy`,
  `POST /nodes/{node}/qemu/{vmid}/termproxy` (com `serial`) e
  `POST /nodes/{node}/termproxy` devolvem `port`, `ticket`, `user` e
  `upid`. O terminal segue pelo WebSocket
  `GET /nodes/{node}/<tipo>/{vmid}/vncwebsocket` (`port` e `vncticket`),
  com a credencial da API no cabeçalho. O protocolo do terminal é o do
  xterm.js do Proxmox: a primeira linha é `<user>:<ticket>`, a resposta é
  `OK`, a entrada vai como `0:<tamanho>:<dados>`, o tamanho da janela como
  `1:<colunas>:<linhas>:` e o sinal de vida como `2`.
- A interface web do Proxmox abre o console por parâmetros de endereço:
  `?console=kvm&novnc=1&vmid=<id>&node=<nó>`,
  `?console=lxc&xtermjs=1&vmid=<id>&node=<nó>` e
  `?console=shell&xtermjs=1&node=<nó>`.
- No próprio nó: `qm terminal <vmid>` (porta serial da VM) e
  `pct console <vmid>`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: console de texto no terminal e endereço do console gráfico
  ficam nesta spec; o console embutido na web (xterm.js e noVNC atrás do
  serviço), redes do nó, cluster, usuários, firewall e Proxmox Backup
  Server vão para as seguintes (DEC-001).
- Sessão só no terminal: uma sessão de console é interativa e leva um
  tíquete; o PR-004 proíbe segredo no contexto de um agente. A API, o MCP
  e a web entregam o endereço e o command (DEC-003).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Console de texto de contêiner e de VM com porta serial, pela API e no
  próprio nó.
- Shell de um nó pela API.
- Endereço do console na interface do Proxmox, para VM, contêiner e nó.
- `console` no detalhe do guest e nos nós, na API, no MCP e na web.
- CLI e TUI com a sessão; API, MCP e web com o endereço e o command.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Console embutido na web do SetupVibe (xterm.js e noVNC).
- Console gráfico dentro do terminal e SPICE.
- Criar a porta serial de uma VM: o command explica como fazer.
- Enviar teclas ou comandos a uma sessão por API ou por MCP.
- Redes do nó, cluster, usuários e firewall do Proxmox.
- Proxmox Backup Server.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidor Proxmox VE 8 ou superior, alcançado pela rede ou no próprio nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  desta spec existe nas três superfícies e na CLI; a sessão de terminal é
  marcada como de terminal, como `qemu vm console`.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado. Abrir um console não muda estado: mostra a máquina e a tecla
  de saída antes de ceder o terminal.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam transporte e WebSocket falsos; nenhum teste chama
  um servidor Proxmox real nem roda `pvesh`, `qm` ou `pct`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Achar o console de uma máquina (P1)

Como operador, quero o endereço do console de uma VM, de um contêiner ou
de um nó, para abrir o console gráfico sem procurar na interface do
Proxmox.

**Por que P1**: é o caminho para a VM sem porta serial e para quem está
na web.
**Teste independente**: `guest console 100 --link --json` devolver o
endereço do noVNC da VM 100.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Entrar no console pelo terminal (P1)

Como operador, quero entrar no console de texto de uma máquina e no shell
de um nó pelo terminal, para consertar uma máquina que não responde pela
rede.

**Por que P1**: é o acesso de emergência, e o contêiner criado pelo
SetupVibe sem chave só é alcançado assim.
**Teste independente**: `guest console 200` pedir `termproxy`, abrir o
WebSocket e repassar as teclas.
**Requisitos**: FR-002, FR-003, NFR-001, NFR-002

#### US-003 — Ter o console em todas as superfícies (P1)

Como operador, quero o console na TUI e o endereço dele na web, na API e
no MCP, para que eu ou um agente saiba como chegar à máquina.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: a tool `proxmox_console` aparece no MCP, Abrir
console aparece no detalhe do guest na web e a tecla do console na TUI.
**Requisitos**: FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Endereço do console na interface do Proxmox

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Endereço do console

  Scenario: VM
    Given a conexão "casa" em "pve.casa:8006" e a VM 100 "web" no nó "pve1"
    When o operador roda "proxmox guest console 100 --link --json"
    Then a saída traz o tipo "graphical" e o endereço do console noVNC da VM 100 no nó "pve1", em "https://pve.casa:8006/"

  Scenario: contêiner
    When o operador roda "proxmox guest console 200 --link"
    Then a saída mostra o endereço do console xterm.js do contêiner 200

  Scenario: nó
    When o operador roda "proxmox node console pve1 --link"
    Then a saída mostra o endereço do shell do nó "pve1"
```

#### AC-002 — O que cada máquina oferece

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Tipo de console de cada máquina

  Scenario: VM com porta serial
    Given a VM 100 com "serial0: socket"
    Then o console de texto está disponível e o gráfico vem pelo endereço

  Scenario: VM sem porta serial
    Given a VM 110 sem "serial0"
    When o operador roda "proxmox guest console 110"
    Then o command explica que a VM não tem console de texto, como criar a porta serial e mostra o endereço do console gráfico
    And nenhuma sessão é aberta

  Scenario Outline: máquina sem sessão
    When o operador roda "proxmox guest console <vmid>"
    Then o command falha com <motivo>

    Examples:
      | vmid | motivo                                      |
      | 120  | a máquina está desligada                    |
      | 130  | a VM é um modelo                            |
      | 999  | a máquina 999 não existe                    |
```

#### AC-003 — O endereço não leva segredo

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Endereço sem segredo

  Scenario: conexão por token
    Given a conexão usa um token de API
    When o operador pede o endereço do console
    Then o endereço não traz token, tíquete nem usuário
    And a saída diz que a interface do Proxmox pede o login

  Scenario: conexão no próprio nó
    Given a conexão é local, sem endereço de rede gravado
    Then o endereço usa o endereço que o Proxmox informa para o nó
    And quando o Proxmox não informa, a saída diz que não há endereço e segue sem falhar

  Scenario: porta e IPv6
    Given a conexão em "[fd00::10]:8006"
    Then o endereço mantém os colchetes e a porta
```

#### AC-004 — Sessão de texto pela API

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Abrir o console de texto pela rede

  Scenario: contêiner
    Given o terminal é interativo e a conexão "casa" usa a API
    When o operador roda "proxmox guest console 200"
    Then a requisição é POST /nodes/pve1/lxc/200/termproxy
    And o command abre o WebSocket de /nodes/pve1/lxc/200/vncwebsocket com a porta e o tíquete recebidos e a credencial da conexão
    And envia a linha de autenticação e espera o "OK" do Proxmox

  Scenario: VM com porta serial
    When o operador roda "proxmox guest console 100"
    Then a requisição é POST /nodes/pve1/qemu/100/termproxy com serial "serial0"

  Scenario: aviso antes de entrar
    Then antes de ligar o terminal o command mostra a máquina e a tecla que encerra a sessão
```

#### AC-005 — Protocolo do terminal

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Dados entre o terminal e o Proxmox

  Scenario: teclas
    When o operador digita "ls" e Enter
    Then o WebSocket recebe quadros no formato "0:<tamanho em bytes>:<dados>"

  Scenario: tamanho da janela
    When a janela do terminal muda para 120 colunas e 40 linhas
    Then o WebSocket recebe "1:120:40:"
    And o tamanho atual é enviado logo depois da autenticação

  Scenario: saída
    When o Proxmox envia bytes
    Then eles vão para a saída do terminal sem alteração

  Scenario: sessão parada
    Then o command envia "2" a cada 30 segundos para manter a sessão

  Scenario: tecla de saída
    When o operador aperta Ctrl+]
    Then a sessão fecha e a tecla não é enviada à máquina
```

#### AC-006 — Fim da sessão e falhas

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Encerrar e falhar com clareza

  Scenario: a máquina fecha a sessão
    When o WebSocket fecha
    Then o terminal volta ao modo normal e o command termina com sucesso

  Scenario: autenticação recusada
    Given o Proxmox não responde "OK" à linha de autenticação
    Then o command falha com a causa e o terminal volta ao modo normal

  Scenario: sem terminal
    Given a entrada não é um terminal interativo
    When o operador roda "proxmox guest console 200"
    Then o command recusa antes de qualquer requisição e indica "--link"

  Scenario: Proxmox recusa
    Given o Proxmox responde 403 a termproxy
    Then o command falha como permissão negada, com a mensagem do Proxmox

  Scenario: WebSocket que não abre
    Given o WebSocket não abre em 10 segundos
    Then o command falha com o prazo e o terminal continua no modo normal
```

#### AC-007 — Console no próprio nó

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-007
Feature: Console pela conexão local

  Scenario: VM
    Given a conexão é local e a VM 100 tem porta serial
    When o operador roda "proxmox guest console 100"
    Then o command executa "qm terminal 100" ligado ao terminal
    And mostra antes a tecla que o programa do Proxmox usa para sair

  Scenario: contêiner
    When o operador roda "proxmox guest console 200"
    Then o command executa "pct console 200" ligado ao terminal

  Scenario: máquina em outro nó do cluster
    Given a VM 300 está no nó "pve2" e a conexão local é do nó "pve1"
    Then o command recusa, diz em que nó a máquina está e mostra o endereço do console

  Scenario: código de saída
    Then o command termina com o código do programa executado
```

#### AC-008 — Shell do nó

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-008
Feature: Abrir o shell de um nó

  Scenario: pela API
    When o operador roda "proxmox node console pve1"
    Then a requisição é POST /nodes/pve1/termproxy
    And a sessão segue o mesmo protocolo do console de texto

  Scenario: conexão local
    Given a conexão é local
    When o operador roda "proxmox node console pve1"
    Then o command diz que o terminal já está no nó e não abre sessão

  Scenario Outline: nó recusado
    When o operador roda "proxmox node console <nó>"
    Then o command falha com <motivo>

    Examples:
      | nó    | motivo                                  |
      | pve9  | o nó não existe, com os que existem     |
      | pve3  | o nó está offline                       |
```

#### AC-009 — O tíquete da sessão não aparece

**Cobre**: US-002, FR-002, FR-003, NFR-002

```gherkin
@US-002 @FR-002 @FR-003 @NFR-002 @AC-009
Feature: Segredo da sessão

  Scenario: saída e registro
    Given o Proxmox devolve o tíquete "PVEVNC:falso-123"
    When a sessão abre e fecha
    Then o texto "PVEVNC:falso-123" não aparece na saída, no registro nem no histórico de operações

  Scenario: erro do WebSocket
    Given o WebSocket falha ao abrir
    Then a mensagem cita o caminho sem o tíquete nem a credencial

  Scenario: não há modo JSON para a sessão
    When o operador roda "proxmox guest console 200 --json" sem "--link"
    Then o command recusa e indica "--link --json"
```

#### AC-010 — Console no detalhe do guest e nos nós, pela API

**Cobre**: US-003, FR-004

```gherkin
@US-003 @FR-004 @AC-010
Feature: Dados do console pela API do serviço

  Scenario: detalhe da VM
    When o cliente lê GET /api/v1/proxmox/casa/guests/100
    Then a resposta traz "console" com o tipo, se há console de texto, o endereço e o command de terminal

  Scenario: contêiner
    When o cliente lê o detalhe do contêiner 200
    Then "console" traz o tipo "container" e console de texto disponível

  Scenario: nós
    When o cliente lê GET /api/v1/proxmox
    Then cada nó traz "console" com o endereço do shell e o command de terminal

  Scenario: OpenAPI
    Then os campos estão descritos em GET /api/v1/openapi.json
```

#### AC-011 — A API não abre sessão de terminal

**Cobre**: US-003, FR-004, NFR-002

```gherkin
@US-003 @FR-004 @NFR-002 @AC-011
Feature: Sessão só no terminal

  Scenario Outline: operação recusada
    When o cliente envia POST /api/v1/operations com o command "<command>"
    Then a resposta é 400 e diz que o command pede um terminal

    Examples:
      | command                  |
      | proxmox guest console    |
      | proxmox node console     |

  Scenario: nenhum tíquete nas respostas
    When o cliente lê o detalhe do guest e os nós
    Then nenhuma requisição termproxy foi feita ao Proxmox
    And nenhuma resposta traz tíquete nem credencial

  Scenario: paridade
    Then os dois commands aparecem em "shared/parity.ts" como de terminal, com a leitura do endereço na API
```

#### AC-012 — API: estados e recusas

**Cobre**: US-003, FR-004, NFR-001

```gherkin
@US-003 @FR-004 @NFR-001 @AC-012
Feature: Estados do console pela API

  Scenario: máquina desligada
    When o cliente lê o detalhe de uma máquina desligada
    Then "console" diz que não há sessão possível e o motivo

  Scenario: VM sem porta serial
    Then "console" traz console de texto indisponível, o motivo e o endereço do console gráfico

  Scenario Outline: pedido recusado
    When o cliente lê <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                         | status | código               |
      | o detalhe de um guest numa conexão inexistente | 404    | not_found            |
      | o detalhe de um guest sem sessão               | 401    | session_required     |
```

#### AC-013 — Tool do console no MCP

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-013
Feature: Console pelo MCP

  Scenario: tool registrada
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_console" aparece e o total de tools é 83

  Scenario: guest
    When o cliente chama "proxmox_console" com o vmid 100
    Then o resultado traz o tipo, se há console de texto, o endereço e o command de terminal

  Scenario: nó
    When o cliente chama "proxmox_console" com o nó "pve1"
    Then o resultado traz o endereço do shell e o command de terminal

  Scenario: stdio e HTTP
    Then a tool responde igual por stdio e por HTTP
```

#### AC-014 — O MCP não abre sessão

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-014
Feature: Sessão fora do MCP

  Scenario: sem ação de abrir
    Then o esquema de "proxmox_console" não tem campo para abrir sessão nem para enviar teclas

  Scenario: resultado sem segredo
    When o cliente chama a tool
    Then nenhuma requisição termproxy foi feita
    And o resultado não traz tíquete nem credencial

  Scenario: explicação
    Then o resultado diz que a sessão de terminal é aberta por uma pessoa, na CLI ou na TUI
```

#### AC-015 — MCP: edições, paridade e recusas

**Cobre**: US-003, FR-005, NFR-001, NFR-003

```gherkin
@US-003 @FR-005 @NFR-001 @NFR-003 @AC-015
Feature: Limites do console no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then "proxmox_console" não aparece

  Scenario: paridade
    Then o teste de paridade tem os dois commands nas quatro edições com Proxmox, com a tool que dá o endereço

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_console" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos         | motivo                                  |
      | vmid e nó juntos   | escolha a máquina ou o nó               |
      | nem vmid nem nó    | falta a máquina ou o nó                 |
      | o vmid 999         | a máquina 999 não existe                |
```

#### AC-016 — Web: console no detalhe do guest

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-016
Feature: Console no detalhe do guest

  Scenario: abrir o console
    Given a VM 100 ligada
    When o operador abre /proxmox/casa/guests/100
    Then a ação "Abrir console" é um link para o endereço do console, que abre em outra aba

  Scenario: command de terminal
    Given o contêiner 200 ligado
    Then o detalhe mostra o command "setupvibe proxmox guest console 200" com o botão de copiar

  Scenario: VM com porta serial
    Then o detalhe oferece o console gráfico pelo link e o de texto pelo command
```

#### AC-017 — Web: shell do nó e estados

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-017
Feature: Shell do nó e estados na web

  Scenario: nó
    When o operador abre /proxmox
    Then cada nó online oferece "Abrir shell", que abre o endereço em outra aba

  Scenario: máquina desligada
    Given a VM 120 desligada
    Then "Abrir console" aparece desligado, com o motivo

  Scenario: VM sem porta serial
    Then o detalhe explica que o console de texto pede uma porta serial e mantém o link do console gráfico

  Scenario: nó offline
    Then o nó offline não oferece o shell
```

#### AC-018 — Web: sem segredo e acessível

**Cobre**: US-003, FR-006, NFR-001, NFR-002

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-002 @AC-018
Feature: Link do console

  Scenario: sem segredo
    Then o endereço do link não traz tíquete, token nem usuário
    And o texto de apoio diz que a interface do Proxmox pede o login

  Scenario: outra aba
    Then o link tem nome acessível que diz que abre em outra aba e não entrega a página de origem à nova

  Scenario: conexão sem endereço
    Given a conexão é local e o Proxmox não informa o endereço do nó
    Then a web explica que não há endereço e mostra só o command de terminal
```

#### AC-019 — TUI: abrir o console

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-019
Feature: Console pela aba Proxmox da TUI

  Scenario: contêiner
    Given o contêiner 200 selecionado e ligado
    When o operador aperta a tecla do console
    Then a TUI mostra a máquina e a tecla de saída, cede o terminal à sessão e volta à mesma tela quando ela termina

  Scenario: VM com porta serial
    Given a VM 100 selecionada
    Then a mesma tecla abre o console de texto pela porta serial

  Scenario: fim com erro
    Given a sessão termina com erro
    Then a TUI volta e mostra a causa
```

#### AC-020 — TUI: sem console de texto e shell do nó

**Cobre**: US-003, FR-007, NFR-001

```gherkin
@US-003 @FR-007 @NFR-001 @AC-020
Feature: Limites do console na TUI

  Scenario: VM sem porta serial
    Given a VM 110 selecionada
    When o operador aperta a tecla do console
    Then a tela explica que falta a porta serial e mostra o endereço do console gráfico

  Scenario: máquina desligada
    Then a tela diz que a máquina está desligada e não cede o terminal

  Scenario: nó
    Given um nó em foco
    When o operador aperta a tecla do console
    Then a TUI abre o shell do nó, e na conexão local diz que o terminal já está no nó
```

#### AC-021 — TUI: teclas e paridade

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-021
Feature: Teclas do console na TUI

  Scenario: barra e ajuda
    Then a tecla do console aparece na barra de teclas e na ajuda

  Scenario: mouse
    Then o botão Console do detalhe faz o mesmo que a tecla

  Scenario: paridade
    Then os dois commands têm a tecla da TUI em "shared/parity.ts"

  Scenario: quadros de referência
    Then o aviso antes da sessão e a tela sem console de texto têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox guest console <vmid> --link` e `proxmox node console <nó> --link` devem mostrar o endereço do console na interface do Proxmox (noVNC para VM, xterm.js para contêiner e para o shell do nó), sem segredo no endereço, e o detalhe do guest e a lista de nós passam a trazer `console`: o tipo, se há console de texto, o motivo quando não há, o endereço e o command de terminal.
- **FR-002**: `proxmox guest console <vmid>` deve ligar o terminal ao console de texto da máquina pela API: contêiner, ou VM com porta serial. Pede a sessão em `termproxy`, abre o WebSocket com a credencial da conexão, autentica com o tíquete, repassa teclas, saída e tamanho da janela, mantém a sessão viva e encerra com Ctrl+], devolvendo o terminal ao modo normal.
- **FR-003**: Na conexão local, `proxmox guest console <vmid>` deve executar `qm terminal` ou `pct console` ligado ao terminal, e `proxmox node console <nó>` deve abrir o shell de um nó pela API (`termproxy` do nó); na conexão local ele diz que o terminal já está no nó.
- **FR-004**: A API do serviço deve trazer `console` no detalhe do guest e em cada nó, descrever os campos no OpenAPI e recusar os dois commands em `POST /api/v1/operations`, porque pedem um terminal.
- **FR-005**: O MCP deve registrar `proxmox_console` (leitura do endereço e do command, por `vmid` ou por `node`), por stdio e HTTP, nas quatro edições com Proxmox, sem nenhuma ação que abra sessão.
- **FR-006**: A web deve oferecer Abrir console no detalhe do guest e Abrir shell em cada nó online, como links para a interface do Proxmox em outra aba, e mostrar o command de terminal com o botão de copiar.
- **FR-007**: A aba Proxmox da TUI deve abrir o console de texto da máquina selecionada e o shell do nó em foco, cedendo o terminal à sessão e voltando à mesma tela, e mostrar o endereço do console gráfico quando não há console de texto.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma sessão aberta quando a máquina não existe, está desligada, é modelo ou não tem console de texto, quando o nó não existe ou está offline e quando a entrada não é um terminal; o terminal sempre volta ao modo normal.
- **NFR-002**: o tíquete e a credencial da sessão nunca aparecem em saída, registro, erro, histórico de operações, resposta da API ou resultado do MCP, e o endereço do console não leva segredo; API, MCP e web não abrem sessão.
- **NFR-003**: paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies, com a sessão marcada como de terminal.

#### Erros e casos-limite

- VM sem porta serial: não há console de texto; o command explica como
  criar (`serial0: socket`) e mostra o endereço do console gráfico.
- Máquina desligada ou modelo: nenhuma sessão; o motivo aparece.
- Entrada que não é terminal (pipe, CI, agente): a sessão é recusada antes
  de qualquer requisição.
- Queda da rede no meio da sessão: o WebSocket fecha, o terminal volta ao
  modo normal e o command diz que a sessão caiu.
- Certificado próprio do Proxmox: o WebSocket segue a mesma regra de
  verificação da conexão.
- Conexão local com a máquina em outro nó do cluster: `qm` e `pct` só
  alcançam o próprio nó; o command recusa e mostra o endereço.
- Conexão local sem endereço de rede: o endereço do console usa o que o
  Proxmox informa do nó, ou fica ausente com a explicação.
- Ctrl+] dentro da máquina: fica reservado para sair; a tecla é mostrada
  antes de a sessão começar.
- Token sem `VM.Console` ou `Sys.Console`: a ação falha com a permissão
  que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0097 é a base: transporte,
conexões com a credencial no cofre e leitura de nós e guests.
`TERMINAL_ONLY` e a cessão do terminal pela TUI já existem.

#### Arquitetura e módulos

- `shared/proxmox/console.ts`: o endereço e o tipo do console, o pedido da
  sessão, o WebSocket com o protocolo do terminal e a execução local, com
  o WebSocket, o terminal e o executor de programas injetados.
- `shared/proxmox/resources.ts`: ganha `console` no detalhe do guest e nos
  nós.
- `shared/commands/proxmox.ts`: os dois commands novos.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Nenhuma rota nova: `console` entra no detalhe do guest e na leitura dos
nós. Os dois commands ficam fora da rota de operações, como de terminal.

#### Views e experiência

Web: `ConsoleAccess` em `web/src/modules/proxmox/`, ligado em
`GuestDetailPage` e em `ProxmoxPage`. TUI: `shared/tui/proxmox-console.ts`,
ligado em `shared/tui/proxmox.ts`, que cede o terminal à sessão.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Nenhum job: a sessão vive enquanto o command roda, em primeiro plano.

#### Estrutura de arquivos

```text
shared/proxmox/{console,resources}.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-console}.ts
shared/tests/proxmox-{console,console-attach,console-api,console-mcp}.test.ts
shared/tests/tui-proxmox-console.test.ts
web/src/modules/proxmox/{ConsoleAccess.tsx,console-messages.ts}
web/tests/modules/proxmox-console.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O tíquete da sessão vive só na memória do command,
enquanto a sessão dura.

#### Estados e transições

A sessão passa por pedida, autenticada, aberta e encerrada (pela tecla de
saída, pela máquina ou por queda), e em todo fim o terminal volta ao modo
normal.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`, e a sessão não entra no
histórico de operações.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: Abrir console no detalhe do guest e Abrir shell em cada nó, na web,
com o command de terminal para copiar, e a tecla do console na aba Proxmox
da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós (com Abrir shell), guests, armazenamento, imagens, backups e agendamentos |
| `/proxmox/:connection/guests/:vmid` | detalhe do guest, com Abrir console e o command de terminal |
| Aba Proxmox (TUI) | os mesmos dados e a sessão de console da máquina selecionada ou do nó em foco |

#### Fluxo de informação e navegação

`/proxmox` → linha do guest → detalhe → Abrir console → a interface do
Proxmox em outra aba. Na TUI: máquina selecionada → tecla do console →
aviso com a tecla de saída → sessão → a mesma tela.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: ações do detalhe do guest — **Rótulo**: Abrir console —
  **Destino**: console da máquina na interface do Proxmox, em outra aba.
- **Menu**: cartão do nó — **Rótulo**: Abrir shell — **Destino**: shell do
  nó na interface do Proxmox, em outra aba.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Sem formulário. Abrir console e Abrir shell são links. O command de
terminal aparece em texto, com o botão de copiar.

#### Composição e disposição

No detalhe do guest, Abrir console fica entre as ações do cabeçalho, e o
bloco Console, na visão geral, traz o tipo, o texto de apoio e o command
de terminal. No cartão do nó, Abrir shell fica junto das ações do nó. Em
390 px o command quebra dentro do bloco, sem rolagem horizontal da página.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (botão como link, bloco de
comando com copiar, aviso) e os do módulo Proxmox das specs 0091 a 0097
(`Meta`). Componente novo ganha story.

#### Estados e acessibilidade

Console disponível, só gráfico (VM sem porta serial), máquina desligada,
modelo, nó offline e conexão sem endereço. O link diz no nome acessível
que abre em outra aba, o estado desligado traz o motivo ligado ao controle
e o botão de copiar anuncia que copiou.

#### Contrato CRUD

- **Operações**: consultar
- As telas usam o mesmo `PageHeader` reutilizável.
- **consultar**: o detalhe do guest mostra o tipo de console, o link e o command de terminal, alcançáveis por mouse e teclado — Tarefa: T027

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-004 e FR-005.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0097: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/proxmox-console.test.ts` | Passed: `bun test shared/tests/proxmox-console.test.ts` com 12 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-004, AC-005, AC-006, AC-009 | Unidade | `shared/tests/proxmox-console-attach.test.ts` | Passed: `bun test shared/tests/proxmox-console-attach.test.ts` com 23 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-007, AC-008, AC-009 | Unidade | `shared/tests/proxmox-console-attach.test.ts` | Passed: `bun test shared/tests/proxmox-console-attach.test.ts` com 23 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-010, AC-011, AC-012 | Integração | `shared/tests/proxmox-console-api.test.ts` | Passed: `bun test shared/tests/proxmox-console-api.test.ts` com 10 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-013, AC-014, AC-015 | Integração | `shared/tests/proxmox-console-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-console-mcp.test.ts` com 11 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-016, AC-017, AC-018 | Componente | `web/tests/modules/proxmox-console.test.tsx` | Passed: `bun test web/tests/modules/proxmox-console.test.tsx` com 18 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-019, AC-020, AC-021 | Componente | `shared/tests/tui-proxmox-console.test.ts` | Passed: `bun test shared/tests/tui-proxmox-console.test.ts` com 47 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-002, AC-006, AC-012, AC-015, AC-018, AC-020 | Unidade | `shared/tests/proxmox-console.test.ts` | Passed: `bun test shared/tests/proxmox-console.test.ts` com 12 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-003, AC-009, AC-011, AC-014, AC-018 | Unidade | `shared/tests/proxmox-console.test.ts` | Passed: `bun test shared/tests/proxmox-console.test.ts` com 12 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-013, AC-015, AC-021 | Integração | `shared/tests/proxmox-console-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-console-mcp.test.ts` com 11 casos e 0 falhas; `bun run validate` com 3606 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-console.test.ts shared/tests/proxmox-console-attach.test.ts shared/tests/proxmox-console-api.test.ts shared/tests/proxmox-console-mcp.test.ts web/tests/modules/proxmox-console.test.tsx shared/tests/tui-proxmox-console.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Pending.

#### Gate do Ato II — Plano

Pending.

#### Gate do Ato III — Entrega

Pending.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (endereço do console na interface do proxmox) em `shared/tests/proxmox-console.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (o que cada máquina oferece) em `shared/tests/proxmox-console.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (o endereço não leva segredo) em `shared/tests/proxmox-console.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-002] Escrever o teste RED de AC-004 (sessão de texto pela api) em `shared/tests/proxmox-console-attach.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-attach.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (protocolo do terminal) em `shared/tests/proxmox-console-attach.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-attach.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (fim da sessão e falhas) em `shared/tests/proxmox-console-attach.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-attach.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (console no próprio nó) em `shared/tests/proxmox-console-attach.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-attach.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (shell do nó) em `shared/tests/proxmox-console-attach.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-attach.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (o tíquete da sessão não aparece) em `shared/tests/proxmox-console-attach.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-attach.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-003] Escrever o teste RED de AC-010 (console no detalhe do guest e nos nós, pela api) em `shared/tests/proxmox-console-api.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-003] Escrever o teste RED de AC-011 (a api não abre sessão de terminal) em `shared/tests/proxmox-console-api.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-003, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (api: estados e recusas) em `shared/tests/proxmox-console-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (tool do console no mcp) em `shared/tests/proxmox-console-mcp.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (o mcp não abre sessão) em `shared/tests/proxmox-console-mcp.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (mcp: edições, paridade e recusas) em `shared/tests/proxmox-console-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-005, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (web: console no detalhe do guest) em `web/tests/modules/proxmox-console.test.tsx`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-console.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (web: shell do nó e estados) em `web/tests/modules/proxmox-console.test.tsx`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-console.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: sem segredo e acessível) em `web/tests/modules/proxmox-console.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-006, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-console.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (tui: abrir o console) em `shared/tests/tui-proxmox-console.test.ts`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-console.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (tui: sem console de texto e shell do nó) em `shared/tests/tui-proxmox-console.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-console.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: teclas e paridade) em `shared/tests/tui-proxmox-console.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-console.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T022 [CODE] [US-001] Implementar o endereço do console, o tipo de console de cada máquina e `console` no detalhe do guest e nos nós em `shared/proxmox/console.ts` e `shared/proxmox/resources.ts` — Refs: AC-001, AC-002, AC-003, AC-006, AC-009, AC-011, AC-012, AC-014, AC-015, AC-018, AC-020, US-001, FR-001, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-001","AC-002","AC-003","AC-006","AC-009","AC-011","AC-012","AC-014","AC-015","AC-018","AC-020","US-001","FR-001","NFR-001","NFR-002"],"files":["shared/proxmox/console.ts","shared/proxmox/resources.ts"],"commands":[{"run":"bun test shared/tests/proxmox-console.test.ts shared/tests/proxmox-console-attach.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T023 [CODE] [US-002] Implementar a sessão de texto pela API (pedido em `termproxy`, WebSocket, autenticação, protocolo, tecla de saída e modo do terminal) e a execução local de `qm terminal` e `pct console` em `shared/proxmox/console.ts` — Refs: AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-011, AC-012, AC-014, AC-015, AC-018, AC-020, US-002, FR-002, FR-003, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-attach.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-011","AC-012","AC-014","AC-015","AC-018","AC-020","US-002","FR-002","FR-003","NFR-001","NFR-002"],"files":["shared/proxmox/console.ts"],"commands":[{"run":"bun test shared/tests/proxmox-console.test.ts shared/tests/proxmox-console-attach.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T024 [CODE] [US-002] Registrar os commands `proxmox guest console` e `proxmox node console` em `shared/commands/proxmox.ts`, com `--connection`, `--link` e `--json` só com `--link` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, US-002, FR-001, FR-002, FR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-attach.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","US-002","FR-001","FR-002","FR-003"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-console.test.ts shared/tests/proxmox-console-attach.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-003] Expor `console` no esquema do guest e dos nós em `shared/service/api/routes/proxmox.ts`, marcar os dois commands como de terminal em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-002, AC-003, AC-006, AC-009, AC-010, AC-011, AC-012, AC-014, AC-015, AC-018, AC-020, US-003, FR-004, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-002","AC-003","AC-006","AC-009","AC-010","AC-011","AC-012","AC-014","AC-015","AC-018","AC-020","US-003","FR-004","NFR-001","NFR-002"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-console-api.test.ts shared/tests/proxmox-console-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-003] Registrar a tool `proxmox_console` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-009, AC-011, AC-013, AC-014, AC-015, AC-018, AC-021, US-003, FR-005, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-console-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-003","AC-009","AC-011","AC-013","AC-014","AC-015","AC-018","AC-021","US-003","FR-005","NFR-002","NFR-003"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-console-api.test.ts shared/tests/proxmox-console-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Implementar a consulta do console, com o link e o command de terminal, em `web/src/modules/proxmox/ConsoleAccess.tsx`, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-003, AC-009, AC-011, AC-014, AC-016, AC-017, AC-018, US-003, FR-006, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-console.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-009","AC-011","AC-014","AC-016","AC-017","AC-018","US-003","FR-006","NFR-002"],"files":["web/src/modules/proxmox/ConsoleAccess.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-console.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Ligar o console em `web/src/modules/proxmox/GuestDetailPage.tsx` e o shell do nó em `web/src/modules/proxmox/ProxmoxPage.tsx`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/modules/proxmox/console-messages.ts` — Refs: AC-002, AC-006, AC-012, AC-015, AC-016, AC-017, AC-018, AC-020, US-003, FR-006, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-console.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-002","AC-006","AC-012","AC-015","AC-016","AC-017","AC-018","AC-020","US-003","FR-006","NFR-001"],"files":["web/src/modules/proxmox/GuestDetailPage.tsx","web/src/modules/proxmox/ProxmoxPage.tsx","web/src/lib/types.ts","web/src/modules/proxmox/console-messages.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-console.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar o console na TUI em `shared/tui/proxmox-console.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-002, AC-006, AC-012, AC-013, AC-015, AC-018, AC-019, AC-020, AC-021, US-003, FR-007, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-console.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-002","AC-006","AC-012","AC-013","AC-015","AC-018","AC-019","AC-020","AC-021","US-003","FR-007","NFR-001","NFR-003"],"files":["shared/tui/proxmox-console.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-console.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T030 [DOC] [US-003] Documentar os commands, a tool, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, US-003, FR-004, FR-005 — Depends: T022, T023, T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","US-003","FR-004","FR-005"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-console-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-013, AC-015, AC-021, US-003, NFR-003 — Depends: T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T009 e T022 a T024.
2. Lote 2 (API e MCP): T010 a T015, T025 e T026.
3. Lote 3 (web, mockup e Storybook): T016 a T018, T027 e T028.
4. Lote 4 (TUI): T019 a T021 e T029.
5. Lote 5 (manuais): T030.

T031 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0097 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.111`.
- Proxmox VE 8 ou superior para o endereço do console e para a conexão
  local. A sessão por token de API pede Proxmox VE 9 atualizado
  (`pve-manager` 9.0.13 e `libpve-access-control` 9.0.4, pelos changelogs
  lidos no lote 1); em versão anterior o command explica e indica `--link`.

#### Riscos

- Terminal preso em modo bruto depois de um erro → o modo normal é
  devolvido em todo caminho de saída, com teste para cada um.
- Tíquete exposto → o tíquete só existe na memória da sessão, as mensagens
  passam por uma máscara e a sessão não entra no histórico.
- Agente operando uma máquina por console → a API e o MCP não abrem sessão
  nem enviam teclas.
- Protocolo diferente entre versões do Proxmox → o lote 1 confere nos
  fontes públicos e registra o que divergir.
- Não há servidor Proxmox nos testes → transporte e WebSocket injetados; a
  conferência real fica devida.

#### Suposições

- O token da conexão tem `VM.Console` nas máquinas e `Sys.Console` no nó
  para o shell. A lista vem da documentação da API e não foi conferida num
  servidor; o lote dos manuais confere nos fontes públicos do Proxmox.
- O WebSocket do Proxmox aceita a credencial de token de API no cabeçalho,
  com o tíquete da sessão no endereço. Conferido nos fontes no lote 1: vale
  a partir do Proxmox VE 9 atualizado. Com token, o shell do nó abre no
  `/bin/login`; a entrada direta como root é só de `root@pam`.

### 17. Decisões

- **DEC-001**: esta spec cobre o console de texto no terminal e o endereço
  do console gráfico; o console embutido na web, redes do nó, cluster,
  usuários, firewall e Proxmox Backup Server vão para as seguintes.
- **DEC-002**: sem tabela nova, e a sessão não entra no histórico de
  operações.
- **DEC-003**: a sessão só abre na CLI e na TUI, para uma pessoa num
  terminal. A API, o MCP e a web entregam o endereço e o command; os dois
  commands entram em `TERMINAL_ONLY`, como `qemu vm console`.
- **DEC-004**: a tecla de saída da sessão pela API é Ctrl+], mostrada
  antes de a sessão começar; na conexão local valem as teclas de `qm
  terminal` e de `pct console`, também mostradas antes.
- **DEC-005**: o endereço do console aponta para a interface do Proxmox,
  que pede o login dela; nenhum tíquete vai no endereço.
- **DEC-006**: VM sem porta serial não ganha a porta por este command: ele
  explica e mostra o console gráfico.
- **DEC-007**: no MCP há uma tool só, `proxmox_console`, de leitura, por
  máquina ou por nó.
### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
## Effort history

| Data | Effort | Motivo |
| --- | --- | --- |
| 2026-12-26 | 7 | Estimativa inicial: console de texto por WebSocket e no próprio nó, com o endereço do console nas cinco superfícies, sem tabela nova. |
