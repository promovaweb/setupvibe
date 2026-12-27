# Especificação integrada: Proxmox VE: firewall

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0102 |
| Slug | 0102-proxmox-firewall |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0101 com o firewall: um módulo de lógica novo com três níveis (datacenter, nó e máquina) e cinco recursos (regra, grupo, alias, conjunto de IP e opções), uns vinte commands, rotas de leitura, duas tools no MCP, uma seção com cinco abas na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Não há segredo; o perigo é trancar a gerência para fora e gravar sobre uma lista de regras que mudou. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqft |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Firewall na página do Proxmox, na web, e a tela do firewall na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0101 deixaram o SetupVibe 2 operar máquinas, discos, redes,
armazenamentos e o acesso do Proxmox. O firewall do Proxmox, que decide o
que entra e sai do datacenter, de cada nó e de cada máquina, ainda pede a
interface do Proxmox. Quem cria uma máquina pelo SetupVibe não consegue
abrir a porta 443 dela nem conferir o que está exposto. O Luiz pediu em
23/12/2026 o "suport total para manipulação do proxmox tanto por api quando
local" e "tudo que for possivel fazer", e em 26/12/2026 mandou seguir o
programa até o fim.

#### Resultado desejado

O operador vê o firewall dos três níveis, cria, altera, move e remove
regras, gere grupos de segurança, aliases e conjuntos de IP e liga ou
desliga o firewall de cada nível, pela CLI, pela API, pelo MCP, pela web e
pela TUI, sem trancar a própria gerência para fora.

#### Métricas de sucesso

- Uma máquina nova tem a porta 443 aberta e o resto fechado sem abrir a
  interface do Proxmox.
- A leitura diz se a porta de gerência está coberta antes de qualquer
  mudança.
- Ligar o firewall do datacenter sem regra de gerência é recusado.
- Nenhuma escrita grava sobre uma lista de regras que mudou.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0101 em 27/12/2026: nenhum
  module lê nem grava em `/firewall`. A criação de máquina (spec 0094) e a
  rede (spec 0095) aceitam a opção `firewall` da placa de rede, que só
  marca a placa como filtrada.
- A proteção do próprio acesso da spec 0101 (`--allow-self`, ausente no
  MCP) e a da interface de gerência da spec 0099 (`--allow-management`)
  definem o desenho da proteção desta spec.

#### Fontes e contexto consultados

- `specs/completed/0099-proxmox-redes-do-no/spec.md`,
  `specs/in-progress/0101-proxmox-acesso/spec.md` e os relatórios dos
  lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `/cluster/firewall/options`, `rules`,
  `groups` (e `groups/{group}` com as regras), `aliases`, `ipset` (e
  `ipset/{name}` com as entradas), `macros` e `refs`;
  `/nodes/{node}/firewall/options`, `rules` e `log`;
  `/nodes/{node}/{qemu|lxc}/{vmid}/firewall/options`, `rules`, `aliases`,
  `ipset`, `log` e `refs`. Campos de regra: `pos`, `type` (`in`, `out` ou
  `group`), `action` (`ACCEPT`, `DROP`, `REJECT` ou o nome do grupo),
  `enable`, `macro`, `proto`, `source`, `dest`, `sport`, `dport`, `iface`,
  `log`, `comment`, `digest` e `moveto`. Opções do datacenter: `enable`,
  `policy_in`, `policy_out`. Opções da máquina: `enable`, `dhcp`,
  `ipfilter`, `macfilter`, `ndp`, `radv`, `policy_in`, `policy_out`.
- Regra do Proxmox: o firewall do datacenter desligado desliga tudo; com
  ele ligado, o Proxmox mantém regras próprias que aceitam a gerência a
  partir da rede local do nó, e quem chega de fora dela precisa de regra.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: regras, grupos, aliases, conjuntos de IP, opções, macros e log
  ficam nesta spec. O firewall das redes do SDN (`vnets`) e as opções
  finas do nó (conntrack, níveis de log por tipo) aparecem só na leitura
  (DEC-001).
- Trancar-se para fora: a proteção cobre a porta de gerência (DEC-004).
- Ordem das regras: a posição é o identificador, sempre conferida com o
  digest (DEC-003).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura de opções, regras, grupos, aliases, conjuntos de IP, macros e log
  no datacenter, no nó e na máquina.
- Criar, alterar, ligar, desligar, mover e remover regras, inclusive dentro
  de grupos de segurança.
- Criar, alterar e remover grupos, aliases e conjuntos de IP, com as
  entradas.
- Ligar e desligar o firewall de cada nível e mudar as políticas.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Firewall das redes do SDN e o motor `nftables` em prévia.
- Opções finas do nó (conntrack, `nosmurfs`, `tcpflags`, níveis de log por
  tipo): só leitura.
- Editar os arquivos `.fw` no disco e regras de `iptables` fora do Proxmox.
- Acompanhar o log ao vivo: a leitura traz as últimas linhas.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidor Proxmox VE 8 ou superior, alcançado pela rede ou no próprio nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente (não há segredo nesta spec).
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver o que está aberto (P1)

Como operador, quero ver as regras, os grupos, os aliases, os conjuntos e
as opções do firewall em cada nível, para saber o que está exposto antes de
mexer.

**Por que P1**: toda mudança parte da leitura, e ela diz se a gerência está
coberta.
**Teste independente**: `firewall rule list --guest 100 --json` devolver as
regras da máquina na ordem em que valem.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Abrir e fechar com segurança (P1)

Como operador, quero criar, alterar, mover e remover regras e gerir os
objetos e as opções do firewall, para expor só o que precisa sem me trancar
para fora.

**Por que P1**: é a ação que a spec entrega, e um erro aqui fecha o
servidor ou o abre demais.
**Teste independente**: `firewall rule add` abrir a 443 de uma máquina e
`firewall options set --enable` ser recusado sem regra de gerência.
**Requisitos**: FR-002, FR-003, NFR-001, NFR-002, NFR-003

#### US-003 — Ter o firewall em todas as superfícies (P1)

Como operador, quero o firewall na API, no MCP, na web e na TUI, para
operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_firewall` e
`proxmox_firewall_action` aparecem no MCP, a seção Firewall na web e a tela
do firewall na TUI.
**Requisitos**: FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Ler opções e regras nos três níveis

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Firewall do Proxmox

  Scenario: datacenter
    Given a conexão "casa" com o firewall do datacenter ligado
    When o operador roda "proxmox firewall show --json"
    Then a saída traz se está ligado, a política de entrada e a de saída e quantas regras, grupos, aliases e conjuntos de IP existem

  Scenario: regras do datacenter
    When o operador roda "proxmox firewall rule list"
    Then a saída traz cada regra com a posição, o sentido, a ação, a macro, o protocolo, a origem, o destino, as portas, a interface, se está ligada e o comentário

  Scenario: nó e máquina
    Then "--node pve1" lê o firewall do nó e "--guest 100" lê o da máquina, com as opções próprias de cada nível
```

#### AC-002 — Grupos, aliases e conjuntos de IP

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Objetos do firewall

  Scenario: grupos de segurança
    When o operador roda "proxmox firewall group list"
    Then a saída traz cada grupo com o comentário, quantas regras tem e onde é usado

  Scenario: regras de um grupo
    When o operador roda "proxmox firewall rule list --group web"
    Then a saída traz as regras do grupo "web"

  Scenario: aliases e conjuntos
    Then "proxmox firewall alias list" traz nome, endereço e comentário, e "proxmox firewall ipset show gerencia" traz as entradas do conjunto

  Scenario: máquina
    Then "--guest 100" lê os aliases e os conjuntos próprios da máquina
```

#### AC-003 — Macros, log e resumo de exposição

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Apoio à leitura

  Scenario: macros
    When o operador roda "proxmox firewall macros"
    Then a saída traz as macros do Proxmox com a descrição

  Scenario: log
    When o operador roda "proxmox firewall log --node pve1 --lines 50"
    Then a saída traz as últimas linhas do log do firewall do nó, e "--guest 100" as da máquina

  Scenario: gerência coberta
    When o operador roda "proxmox firewall show"
    Then a saída diz se há regra ligada que aceita a porta de gerência (8006) e o SSH (22), e de onde

  Scenario: firewall desligado
    Given o firewall do datacenter desligado
    Then a saída diz que as regras existem mas não valem
```

#### AC-004 — Leitura que falha

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-004
Feature: Erros de leitura do firewall

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                         | motivo                                        |
      | proxmox firewall rule list --node nada          | o nó não existe, com os que existem           |
      | proxmox firewall rule list --guest 999          | a máquina não existe                          |
      | proxmox firewall rule list --group nada         | o grupo não existe, com os que existem        |
      | proxmox firewall ipset show nada                | o conjunto não existe, com os que existem     |
      | proxmox firewall show --node pve1 --guest 100   | só um nível por vez                           |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then a leitura do nó diz que ele está offline, sem derrubar a do datacenter
```

#### AC-005 — Criar regra

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Regras

  Scenario: plano
    When o operador roda "proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 443 --comment HTTPS --dry-run"
    Then o plano mostra a regra, o nível, a posição onde entra e que ela nasce ligada, e nada é gravado

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /cluster/firewall/rules com type "in", action "ACCEPT", proto "tcp", dport "443" e enable 1

  Scenario: com macro, origem e posição
    When o operador roda "proxmox firewall rule add --direction in --action ACCEPT --macro SSH --source +gerencia --pos 0 --node pve1 --yes"
    Then a requisição é POST /nodes/pve1/firewall/rules com macro "SSH", source "+gerencia" e pos 0

  Scenario: usar um grupo
    When o operador roda "proxmox firewall rule add --use-group web --guest 100 --yes"
    Then a requisição leva type "group" e action "web" para a máquina 100
```

#### AC-006 — Alterar, ligar e desligar regra

**Cobre**: US-002, FR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-003 @AC-006
Feature: Mudar regras

  Scenario: plano com atual e novo
    When o operador roda "proxmox firewall rule set 2 --dport 8443 --dry-run"
    Then o plano mostra a regra da posição 2 com o valor atual e o novo

  Scenario: execução com digest
    When o operador roda o mesmo command com "--yes"
    Then a requisição é PUT /cluster/firewall/rules/2 com dport "8443" e o digest lido no plano

  Scenario: desligar
    When o operador roda "proxmox firewall rule set 2 --disable --yes"
    Then a requisição leva enable 0

  Scenario: tirar um campo
    Then "--source=" envia "delete" com o campo

  Scenario: nada mudou
    Then alterar com os mesmos valores diz que nada mudou e não envia
```

#### AC-007 — Mover e remover regra

**Cobre**: US-002, FR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-003 @AC-007
Feature: Ordem e remoção

  Scenario: mover
    When o operador roda "proxmox firewall rule move 4 --to 0 --yes"
    Then a requisição é PUT /cluster/firewall/rules/4 com moveto 0
    And o plano mostra a ordem atual e a nova

  Scenario: remover
    When o operador roda "proxmox firewall rule remove 3 --yes"
    Then a requisição é DELETE /cluster/firewall/rules/3 com o digest

  Scenario: a regra mudou no meio
    Given a lista de regras mudou entre o plano e a execução
    Then o Proxmox recusa pelo digest e o command diz para ler de novo

  Scenario: posição que não existe
    Then o command recusa com as posições que existem
```

#### AC-008 — Grupos de segurança

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-008
Feature: Grupos

  Scenario: criar
    When o operador roda "proxmox firewall group create web --comment Servidores web --yes"
    Then a requisição é POST /cluster/firewall/groups com group "web" e comment

  Scenario: regra no grupo
    When o operador roda "proxmox firewall rule add --group web --direction in --action ACCEPT --macro HTTPS --yes"
    Then a requisição é POST /cluster/firewall/groups/web

  Scenario: alterar comentário
    Then "group set web --comment" envia o comentário novo

  Scenario: remover grupo em uso
    When o operador remove um grupo citado em regras
    Then o command recusa e lista onde o grupo é usado

  Scenario: remover grupo com regras
    Then o plano lista as regras que saem junto
```

#### AC-009 — Aliases, conjuntos de IP e opções

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-009
Feature: Objetos e opções

  Scenario: alias
    When o operador roda "proxmox firewall alias create escritorio --cidr 203.0.113.0/24 --yes"
    Then a requisição é POST /cluster/firewall/aliases com name e cidr

  Scenario: conjunto e entrada
    When o operador roda "proxmox firewall ipset create gerencia --yes" e "proxmox firewall ipset add gerencia 10.0.0.0/24 --yes"
    Then as requisições são POST /cluster/firewall/ipset e POST /cluster/firewall/ipset/gerencia

  Scenario: tirar entrada e remover conjunto
    Then "ipset delete gerencia 10.0.0.0/24" tira a entrada, e "ipset remove gerencia" recusa enquanto houver entradas ou uso, sem "--force"

  Scenario: opções
    When o operador roda "proxmox firewall options set --policy-in DROP --dry-run"
    Then o plano mostra a política atual e a nova

  Scenario: opções da máquina
    Then "options set --guest 100 --enable --ipfilter" envia as opções da máquina
```

#### AC-010 — Não se trancar para fora

**Cobre**: US-002, FR-002, FR-003, NFR-002

```gherkin
@US-002 @FR-002 @FR-003 @NFR-002 @AC-010
Feature: Proteção da gerência

  Scenario: ligar o firewall do datacenter sem regra de gerência
    Given nenhuma regra ligada aceita a porta 8006
    When o operador roda "proxmox firewall options set --enable --yes"
    Then o command recusa: o SetupVibe e a interface do Proxmox podem ficar inacessíveis
    And indica a regra que falta e "--allow-lockout"

  Scenario: com a regra
    Given uma regra ligada aceita a porta 8006 a partir do endereço da conexão
    Then ligar o firewall segue, com o plano dizendo a regra que cobre a gerência

  Scenario: política de entrada
    Then mudar a política de entrada para DROP ou REJECT com o firewall ligado segue a mesma regra

  Scenario: tirar a regra que cobre a gerência
    When o operador remove, desliga ou altera a única regra ligada que aceita a porta 8006 com o firewall ligado
    Then o command recusa e indica "--allow-lockout"

  Scenario: conexão local
    Then na conexão local (sem rede) a recusa vira aviso no plano
```

#### AC-011 — Valores recusados antes de enviar

**Cobre**: US-002, FR-002, FR-003, NFR-001, NFR-003

```gherkin
@US-002 @FR-002 @FR-003 @NFR-001 @NFR-003 @AC-011
Feature: Validação do firewall

  Scenario Outline: valor recusado
    When o operador roda "proxmox firewall <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição é enviada

    Examples:
      | opções                                                          | motivo                                        |
      | rule add --direction lado --action ACCEPT                       | o sentido é inválido                          |
      | rule add --direction in --action PASSA                          | a ação é inválida                             |
      | rule add --direction in --action ACCEPT --dport 443             | porta pede protocolo ou macro                 |
      | rule add --direction in --action ACCEPT --macro Nada            | a macro não existe                            |
      | rule add --direction in --action ACCEPT --source 10.0.0.300     | o endereço é inválido                         |
      | rule add --direction in --action ACCEPT --source +nada          | o conjunto não existe                         |
      | rule add --use-group nada                                       | o grupo não existe                            |
      | group create 1web                                               | o nome do grupo é inválido                    |
      | alias create casa --cidr nada                                   | o endereço é inválido                         |
      | options set --policy-in TALVEZ                                  | a política é inválida                         |

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega inteira ao operador
```

#### AC-012 — Firewall pela API do serviço

**Cobre**: US-003, FR-004

```gherkin
@US-003 @FR-004 @AC-012
Feature: Firewall pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/firewall/<recurso>
    Then a resposta traz a mesma leitura do command

    Examples:
      | recurso |
      | summary |
      | rules   |
      | groups  |
      | aliases |
      | ipsets  |
      | macros  |

  Scenario: níveis
    Then os parâmetros "node", "guest" e "group" escolhem o nível, como na CLI

  Scenario: log
    Then GET /firewall/log com "node" ou "guest" e "lines" traz as últimas linhas

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — Operações do firewall pela API

**Cobre**: US-003, FR-004, NFR-003

```gherkin
@US-003 @FR-004 @NFR-003 @AC-013
Feature: Mudar o firewall pela API

  Scenario: operações aceitas
    When o cliente envia as operações de regra, grupo, alias, conjunto de IP e opções
    Then elas entram na fila como as outras do Proxmox

  Scenario: plano
    When o cliente envia uma operação com dry_run
    Then a resposta traz o plano e nada é gravado

  Scenario: regra que mudou no meio
    Then a operação termina como falha, com a indicação de ler de novo

  Scenario: valor vazio
    Then uma opção com valor vazio tira o campo, como na CLI
```

#### AC-014 — API: erros e proteção da gerência

**Cobre**: US-003, FR-004, NFR-001, NFR-002

```gherkin
@US-003 @FR-004 @NFR-001 @NFR-002 @AC-014
Feature: Erros do firewall pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                        | status | código                |
      | a leitura sem sessão                          | 401    | session_required      |
      | a leitura de uma conexão inexistente          | 404    | connection_not_found  |
      | a leitura das regras de um grupo inexistente  | 404    | not_found             |
      | a leitura com nó e máquina juntos             | 400    | invalid_argument      |
      | uma operação com opção que o command não tem  | 400    | unknown_option        |

  Scenario: proteção da gerência
    Then ligar o firewall sem regra de gerência pela API termina como falha, com o motivo, e passa com "allow-lockout"

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha
```

#### AC-015 — Tools do firewall no MCP

**Cobre**: US-003, FR-005, NFR-004

```gherkin
@US-003 @FR-005 @NFR-004 @AC-015
Feature: Firewall pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_firewall" e "proxmox_firewall_action" aparecem e o total é 91

  Scenario: leitura
    When o cliente chama "proxmox_firewall" com o recurso "rules"
    Then o resultado traz as regras como o command

  Scenario: os outros recursos
    Then "summary", "groups", "aliases", "ipsets", "macros" e "log" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-016 — MCP: ações com plano

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-016
Feature: Mudar o firewall pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_firewall_action" para criar uma regra
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a regra é criada

  Scenario: mover e remover
    Then mover e remover uma regra levam o digest do plano

  Scenario: esquema
    Then o esquema é estrito: campo desconhecido ou que não vale para a ação é recusado
```

#### AC-017 — MCP: edições, paridade e proteção

**Cobre**: US-003, FR-005, NFR-001, NFR-002, NFR-004

```gherkin
@US-003 @FR-005 @NFR-001 @NFR-002 @NFR-004 @AC-017
Feature: Limites do firewall no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands do firewall nas quatro edições e nas quatro superfícies

  Scenario: proteção da gerência
    Then o MCP não tem "allow_lockout": ligar o firewall sem regra de gerência, ou tirar essa regra, é recusado com a indicação da CLI, da TUI ou da web

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_firewall_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                          | motivo                          |
      | um recurso sem ação                 | falta a ação                    |
      | dry_run falso sem confirm           | falta a confirmação             |
```

#### AC-018 — Web: regras e objetos do firewall

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-018
Feature: Seção Firewall na página do Proxmox

  Scenario: níveis e abas
    When o operador abre /proxmox
    Then a seção Firewall mostra o seletor de nível (datacenter, nó ou máquina) e as abas Regras, Grupos, Aliases, Conjuntos de IP e Opções, cada uma com a tabela e a coluna ID

  Scenario: estado
    Then o cabeçalho da seção diz se o firewall do nível está ligado, as políticas e se a gerência está coberta

  Scenario: detalhe
    When o operador abre uma regra
    Then o detalhe mostra todos os campos e as ações que valem

  Scenario: grupo
    When o operador abre um grupo
    Then o detalhe mostra as regras do grupo e onde ele é usado
```

#### AC-019 — Web: criar, alterar, mover e remover

**Cobre**: US-003, FR-006, NFR-003

```gherkin
@US-003 @FR-006 @NFR-003 @AC-019
Feature: Mudar o firewall pela web

  Scenario: nova regra
    When o operador preenche sentido, ação, macro ou protocolo e portas, origem e destino
    Then o plano aparece e a operação "proxmox firewall rule add" é enviada

  Scenario: editar
    Then o formulário abre com os valores atuais e a operação leva só o que mudou

  Scenario: mover
    Then subir e descer uma regra envia "proxmox firewall rule move" com a posição nova

  Scenario: ligar e desligar
    Then o interruptor da regra envia a alteração, com plano

  Scenario: remover
    Then cada item tem remover com plano, que lista o que sai junto
```

#### AC-020 — Web: estados e proteção da gerência

**Cobre**: US-003, FR-006, NFR-001, NFR-002

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-002 @AC-020
Feature: Estados da seção Firewall

  Scenario: ligar sem regra de gerência
    When o operador liga o firewall do datacenter sem regra que cubra a porta 8006
    Then a tela mostra a recusa, oferece criar a regra e só segue com a confirmação a mais

  Scenario: regra que cobre a gerência
    Then a regra que cobre a gerência leva a marca, e removê-la ou desligá-la pede a confirmação a mais

  Scenario: firewall desligado
    Then a seção avisa que as regras não valem enquanto o firewall do datacenter estiver desligado

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó offline e plano recusado
```

#### AC-021 — TUI: firewall

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-021
Feature: Firewall na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do firewall
    Then a tela mostra o nível, o estado, as políticas e as listas de regras, grupos, aliases, conjuntos e opções, uma por vez, com a troca por tecla

  Scenario: nível
    Then uma tecla troca entre o datacenter, o nó selecionado e a máquina selecionada

  Scenario: detalhe
    When o operador seleciona uma regra
    Then o painel mostra todos os campos e as ações que valem
```

#### AC-022 — TUI: mudar o firewall

**Cobre**: US-003, FR-007, NFR-003

```gherkin
@US-003 @FR-007 @NFR-003 @AC-022
Feature: Mudar o firewall pela TUI

  Scenario: nova regra
    Then o formulário pede sentido, ação, macro ou protocolo e portas, origem e destino, e segue plano, confirmação, progresso e resultado

  Scenario: mover
    Then duas teclas sobem e descem a regra selecionada, com plano

  Scenario: ligar e desligar
    Then uma tecla liga ou desliga a regra selecionada, com plano

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-007, NFR-001, NFR-002, NFR-004

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-002 @NFR-004 @AC-023
Feature: Teclas do firewall na TUI

  Scenario: barra e ajuda
    Then a tecla do firewall aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os commands do firewall têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteção da gerência
    Then ligar o firewall sem regra de gerência, ou tirar essa regra, pede que a pessoa digite o nome da conexão

  Scenario: quadros de referência
    Then a tela do firewall, o formulário de regra e o plano de ligar o firewall têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox firewall show`, `rule list`, `group list` e `show`, `alias list`, `ipset list` e `show`, `macros` e `log` devem ler o firewall do Proxmox no datacenter, num nó (`--node`) ou numa máquina (`--guest`): opções, regras, grupos de segurança, aliases, conjuntos de IP, macros e as últimas linhas do log, dizendo se a porta de gerência está coberta por uma regra ligada.
- **FR-002**: `proxmox firewall rule add`, `set`, `move` e `remove` devem criar, alterar, ligar, desligar, mover e remover regras no datacenter, num nó, numa máquina ou num grupo de segurança, com validação antes do envio, plano com valor atual e novo e o digest do Proxmox para não gravar sobre uma lista que mudou.
- **FR-003**: `proxmox firewall group create`, `set` e `remove`, `alias create`, `set` e `remove`, `ipset create`, `remove`, `add` e `delete` e `options set` devem gerir os grupos de segurança, os aliases, os conjuntos de IP com as entradas e as opções de cada nível (ligado, políticas e, na máquina, os filtros), com plano e a recusa de remover o que está em uso.
- **FR-004**: A API do serviço deve ler o firewall em `GET /api/v1/proxmox/:connection/firewall/{summary,rules,groups,aliases,ipsets,macros,log}`, com os parâmetros de nível, aceitar as escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.
- **FR-005**: O MCP deve registrar `proxmox_firewall` (leitura) e `proxmox_firewall_action` (as escritas, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox.
- **FR-006**: A web deve mostrar a seção Firewall na página do Proxmox, com o seletor de nível, o estado, as abas Regras, Grupos, Aliases, Conjuntos de IP e Opções, o detalhe, os formulários de criar e alterar, mover, ligar e desligar e a remoção.
- **FR-007**: A aba Proxmox da TUI deve ter a tela do firewall, com o nível, o estado, as cinco listas, o detalhe e as ações de criar, alterar, mover, ligar, desligar e remover, cada uma com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o nó, a máquina, o grupo, o conjunto, a macro ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro.
- **NFR-002**: o SetupVibe não tranca a gerência para fora: ligar o firewall do datacenter, pôr a política de entrada em DROP ou REJECT, ou remover, desligar ou alterar a única regra ligada que aceita a porta 8006 é recusado sem `--allow-lockout`, que o MCP não tem; a leitura diz se a gerência está coberta.
- **NFR-003**: nenhuma escrita grava sobre uma lista que mudou: alterar, mover e remover levam o digest lido no plano, e a recusa do Proxmox vira a indicação de ler de novo; alterar sem mudança não envia nada.
- **NFR-004**: paridade: o teste de paridade cobre os commands do firewall nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Firewall do datacenter desligado: as regras existem e não valem; a
  leitura avisa em todos os níveis.
- Ligar o firewall do datacenter, pôr a política de entrada em DROP ou
  REJECT, ou tirar a única regra ligada que aceita a porta 8006: recusado
  sem `--allow-lockout`.
- Conexão local: não há rede entre o SetupVibe e o Proxmox; a recusa vira
  aviso no plano.
- Regra que mudou entre o plano e a execução: o Proxmox recusa pelo digest
  e o command manda ler de novo.
- A posição de uma regra muda quando outra é criada, movida ou removida: o
  plano mostra a regra inteira, não só a posição.
- Regra que usa um grupo: tem só o grupo, a interface e o estado.
- Porta sem protocolo nem macro: recusada.
- Origem e destino aceitam endereço, faixa, alias e `+conjunto`; o que não
  existe é recusado antes do envio.
- Grupo, alias ou conjunto em uso: a remoção é recusada com os lugares.
- Conjunto com entradas: a remoção pede `--force`.
- Máquina com o firewall ligado e a placa sem a opção `firewall`: a leitura
  avisa que as regras não valem para essa placa.
- Nó offline: a leitura do nó e das máquinas dele diz isso; a do
  datacenter segue.
- Token sem `Sys.Audit`, `Sys.Modify`, `VM.Audit` ou `VM.Config.Network`: a
  ação falha com a permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0101 é a base: transporte,
conexões, a leitura de nós e máquinas e as proteções de gerência das specs
0099 e 0101.

#### Arquitetura e módulos

- `shared/proxmox/firewall.ts`: a leitura dos três níveis, o resumo da
  gerência coberta, e os planos e a execução das escritas, com a validação,
  o digest e a proteção contra trancar a gerência.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox firewall`.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Rotas de leitura sob `/firewall` (`summary`, `rules`, `groups`,
`groups/:group`, `aliases`, `ipsets`, `ipsets/:name`, `macros` e `log`),
com os parâmetros `node`, `guest` e `group` para o nível. As escritas são
operações em `POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `FirewallSection`, `FirewallDialog` e `FirewallRemoveDialog` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-firewall.ts`, ligado em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Não se aplica: as leituras e as escritas do firewall respondem na hora.

#### Estrutura de arquivos

```text
shared/proxmox/firewall.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-firewall}.ts
shared/tests/proxmox-{firewall,firewall-write,firewall-api,firewall-mcp}.test.ts
shared/tests/tui-proxmox-firewall.test.ts
web/src/modules/proxmox/{FirewallSection,FirewallDialog,FirewallRemoveDialog}.tsx
web/src/modules/proxmox/firewall-messages.ts
web/tests/modules/proxmox-firewall.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Regras, grupos, aliases, conjuntos de IP e opções
vivem no Proxmox.

#### Estados e transições

O firewall de cada nível está ligado ou desligado. Uma regra está ligada ou
desligada e tem uma posição na lista do nível ou do grupo.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Firewall na página do Proxmox, na web, com o seletor de nível,
cinco abas, detalhe e formulários, e a tela do firewall na aba Proxmox da
TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, acesso, imagens, backups, agendamentos e a seção Firewall, com regras, grupos, aliases, conjuntos de IP e opções de cada nível |
| Aba Proxmox (TUI) | os mesmos dados e a tela do firewall |

#### Fluxo de informação e navegação

`/proxmox` → seção Firewall → nível → aba → linha → detalhe → Editar, Mover
ou Remover → plano → resultado → leitura nova. Ligar o firewall → plano com
a regra que cobre a gerência, ou a recusa com Criar a regra. Na TUI: tecla
do firewall → nível → lista → ação → plano → confirmação → progresso →
resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Firewall —
  **Destino**: a seção Firewall de `/proxmox`.
- **Menu**: seletor de nível da seção — **Rótulo**: Datacenter, o nome de
  cada nó e Máquina — **Destino**: o firewall do nível escolhido.
- **Menu**: abas da seção Firewall — **Rótulo**: Regras, Grupos, Aliases,
  Conjuntos de IP e Opções — **Destino**: a tabela de cada recurso.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Nova regra: sentido (entrada ou saída) ou "usar um grupo"; ação (aceitar,
  descartar, rejeitar); macro (lista com busca) ou protocolo com portas de
  origem e de destino; origem e destino (endereço, faixa, alias ou
  conjunto, com sugestões); interface; registrar no log; comentário;
  ligada; posição (no fim, no começo ou numa posição). Editar: os mesmos,
  com os valores atuais.
- Mover: subir e descer na linha, ou "mover para a posição".
- Novo grupo: nome e comentário. Novo alias: nome, endereço e comentário.
  Novo conjunto: nome e comentário; entradas com endereço, "não casar" e
  comentário.
- Opções: ligado, política de entrada e de saída; na máquina, DHCP, filtro
  de IP, filtro de MAC, NDP e anúncio de roteador.
- Remover: ação independente, com o plano que diz o que sai junto e onde o
  item é usado.

#### Composição e disposição

A seção Firewall fica depois da de acesso. No cabeçalho, o seletor de
nível, o estado (ligado ou desligado, políticas, gerência coberta) e o
botão de criar da aba. Cinco abas, cada uma com um `DataGrid` em largura
total e a coluna ID (a posição da regra ou o nome do item). O detalhe abre
num painel na mesma tela. Em 390 px o seletor e as abas viram listas de
seleção e a tabela, cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, abas) e os do módulo Proxmox das specs 0091 a 0101 (`Meta`,
`RadioCards`, `ToggleList`, `usePlannedForm`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, firewall desligado, plano, plano recusado, enviando, erro do
Proxmox e resultado. A linha da tabela é link por mouse e teclado, as abas
seguem o padrão de teclado de abas, mover tem botões com nome acessível
(não depende de arrastar), o interruptor de ligar a regra tem rótulo, e o
motivo de uma ação recusada fica ligado a ela.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID em cada aba da seção Firewall — Tarefa: T029
- **consultar**: a linha do item é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de regra, grupo, alias, conjunto de IP e entrada, aberto pelo botão de criar de cada aba — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão do item, independente, que confirma a consequência antes de executar — Tarefa: T031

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
código. O transporte é injetado, como nas specs 0090 a 0101: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-firewall.test.ts` | Passed: `bun test shared/tests/proxmox-firewall.test.ts` com 23 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-005, AC-006, AC-007, AC-010, AC-011 | Unidade | `shared/tests/proxmox-firewall-write.test.ts` | Passed: `bun test shared/tests/proxmox-firewall-write.test.ts` com 45 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-008, AC-009, AC-010, AC-011 | Unidade | `shared/tests/proxmox-firewall-write.test.ts` | Passed: `bun test shared/tests/proxmox-firewall-write.test.ts` com 45 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-firewall-api.test.ts` | Passed: `bun test shared/tests/proxmox-firewall-api.test.ts` com 15 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-firewall-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-firewall-mcp.test.ts` com 13 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-firewall.test.tsx` | Passed: `bun test web/tests/modules/proxmox-firewall.test.tsx` com 21 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-firewall.test.ts` | Passed: `bun test shared/tests/tui-proxmox-firewall.test.ts` com 63 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-004, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-firewall.test.ts` | Passed: `bun test shared/tests/proxmox-firewall.test.ts` com 23 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-003, AC-010, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-firewall.test.ts` | Passed: `bun test shared/tests/proxmox-firewall.test.ts` com 23 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-006, AC-007, AC-011, AC-013, AC-016, AC-019, AC-022 | Unidade | `shared/tests/proxmox-firewall-write.test.ts` | Passed: `bun test shared/tests/proxmox-firewall-write.test.ts` com 45 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |
| NFR-004 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-firewall-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-firewall-mcp.test.ts` com 13 casos e 0 falhas; `bun run validate` com 4373 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-firewall.test.ts shared/tests/proxmox-firewall-write.test.ts shared/tests/proxmox-firewall-api.test.ts shared/tests/proxmox-firewall-mcp.test.ts web/tests/modules/proxmox-firewall.test.tsx shared/tests/tui-proxmox-firewall.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (ler opções e regras nos três níveis) em `shared/tests/proxmox-firewall.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (grupos, aliases e conjuntos de ip) em `shared/tests/proxmox-firewall.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (macros, log e resumo de exposição) em `shared/tests/proxmox-firewall.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura que falha) em `shared/tests/proxmox-firewall.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (criar regra) em `shared/tests/proxmox-firewall-write.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (alterar, ligar e desligar regra) em `shared/tests/proxmox-firewall-write.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (mover e remover regra) em `shared/tests/proxmox-firewall-write.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (grupos de segurança) em `shared/tests/proxmox-firewall-write.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (aliases, conjuntos de ip e opções) em `shared/tests/proxmox-firewall-write.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (não se trancar para fora) em `shared/tests/proxmox-firewall-write.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (valores recusados antes de enviar) em `shared/tests/proxmox-firewall-write.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-002, FR-003, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (firewall pela api do serviço) em `shared/tests/proxmox-firewall-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (operações do firewall pela api) em `shared/tests/proxmox-firewall-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros e proteção da gerência) em `shared/tests/proxmox-firewall-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tools do firewall no mcp) em `shared/tests/proxmox-firewall-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-005, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: ações com plano) em `shared/tests/proxmox-firewall-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: edições, paridade e proteção) em `shared/tests/proxmox-firewall-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-005, NFR-001, NFR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: regras e objetos do firewall) em `web/tests/modules/proxmox-firewall.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-firewall.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: criar, alterar, mover e remover) em `web/tests/modules/proxmox-firewall.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-firewall.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados e proteção da gerência) em `web/tests/modules/proxmox-firewall.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-006, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-firewall.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: firewall) em `shared/tests/tui-proxmox-firewall.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-firewall.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: mudar o firewall) em `shared/tests/tui-proxmox-firewall.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-firewall.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-firewall.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-007, NFR-001, NFR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-firewall.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura das opções, das regras, dos grupos, dos aliases, dos conjuntos de IP, das macros e do log nos três níveis, com o resumo da gerência coberta, em `shared/proxmox/firewall.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-010, AC-011, AC-014, AC-017, AC-020, AC-023, US-001, FR-001, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-010","AC-011","AC-014","AC-017","AC-020","AC-023","US-001","FR-001","NFR-001","NFR-002"],"files":["shared/proxmox/firewall.ts"],"commands":[{"run":"bun test shared/tests/proxmox-firewall.test.ts shared/tests/proxmox-firewall-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar os planos e a execução das escritas de regra, grupo, alias, conjunto de IP e opções, com a validação, o digest e a proteção da gerência, em `shared/proxmox/firewall.ts` — Refs: AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-002, FR-002, FR-003, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-002","FR-002","FR-003","NFR-001","NFR-002","NFR-003"],"files":["shared/proxmox/firewall.ts"],"commands":[{"run":"bun test shared/tests/proxmox-firewall.test.ts shared/tests/proxmox-firewall-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands de `proxmox firewall` (`show`, `rule`, `group`, `alias`, `ipset`, `options`, `macros` e `log`) em `shared/commands/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, US-002, FR-001, FR-002, FR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","US-002","FR-001","FR-002","FR-003"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-firewall.test.ts shared/tests/proxmox-firewall-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura em `shared/service/api/routes/proxmox.ts`, aceitar as escritas em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-003, AC-004, AC-006, AC-007, AC-010, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-004, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-004","AC-006","AC-007","AC-010","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-004","NFR-001","NFR-002","NFR-003"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-firewall-api.test.ts shared/tests/proxmox-firewall-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar as tools `proxmox_firewall` e `proxmox_firewall_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-006, AC-007, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-005, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-firewall-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-003","AC-006","AC-007","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-005","NFR-002","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-firewall-api.test.ts shared/tests/proxmox-firewall-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a listagem de regras, grupos, aliases e conjuntos de IP em `DataGrid` em largura total com a coluna ID, o seletor de nível, e a linha como link que abre o painel de detalhe do item, em `web/src/modules/proxmox/FirewallSection.tsx`, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-004, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-006, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-firewall.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-006","NFR-001"],"files":["web/src/modules/proxmox/FirewallSection.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-firewall.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar os formulários de criar e editar regra, grupo, alias, conjunto de IP e opções, com mover e ligar e desligar regra, em `web/src/modules/proxmox/FirewallDialog.tsx`, com story — Refs: AC-004, AC-006, AC-007, AC-011, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-006, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-firewall.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-004","AC-006","AC-007","AC-011","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-006","NFR-001","NFR-003"],"files":["web/src/modules/proxmox/FirewallDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-firewall.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a ação de apagar regra, grupo, alias, conjunto de IP e entrada em `web/src/modules/proxmox/FirewallRemoveDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/firewall-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx` — Refs: AC-003, AC-010, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-006, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-firewall.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-003","AC-010","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-006","NFR-002"],"files":["web/src/modules/proxmox/FirewallRemoveDialog.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/firewall-messages.ts","web/src/modules/proxmox/ProxmoxPage.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-firewall.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar a tela do firewall na TUI em `shared/tui/proxmox-firewall.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-004, AC-006, AC-007, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-007, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-firewall.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-004","AC-006","AC-007","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-007","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tui/proxmox-firewall.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-firewall.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, US-003, FR-004, FR-005 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","US-003","FR-004","FR-005"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-firewall-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-004 — Depends: T033
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T011 e T024 a T026.
2. Lote 2 (API e MCP): T012 a T017, T027 e T028.
3. Lote 3 (web, mockup e Storybook): T018 a T020 e T029 a T031.
4. Lote 4 (TUI): T021 a T023 e T032.
5. Lote 5 (manuais): T033.

T034 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0101 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.115`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Trancar a gerência para fora → a leitura diz se a porta 8006 está
  coberta, ligar o firewall e tirar a regra que a cobre são recusados, e o
  MCP não tem como passar por cima.
- Gravar sobre uma lista de regras que mudou, acertando a regra errada →
  alterar, mover e remover levam o digest, e o plano mostra a regra
  inteira.
- Regra aberta demais (origem vazia) → o plano avisa quando uma regra de
  entrada aceita de qualquer origem.
- Campo diferente da documentação → o lote 1 confere nos fontes públicos e
  registra o que divergir.
- Não há servidor Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para ler e `Sys.Modify` para mudar o
  firewall do datacenter e dos nós, e `VM.Audit` e `VM.Config.Network` para
  o das máquinas. A lista vem da documentação; os lotes 1 e 5 conferem nos
  fontes públicos.
- O Proxmox aceita a gerência a partir da rede local do nó mesmo sem regra;
  a proteção desta spec é mais estrita de propósito, porque o SetupVibe
  costuma chegar de outra rede (Tailscale).

### 17. Decisões

- **DEC-001**: esta spec cobre regras, grupos, aliases, conjuntos de IP,
  opções principais, macros e log; SDN, `nftables` e opções finas do nó
  ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: uma regra é identificada pela posição no nível (ou no
  grupo). Toda alteração lê a lista, mostra a regra no plano e envia o
  digest; se a lista mudou, a execução falha e manda ler de novo.
- **DEC-004**: a gerência está coberta quando há, no datacenter ou no nó
  da conexão, uma regra de entrada ligada com ação ACCEPT que alcança a
  porta 8006 por TCP (por porta, faixa ou macro), sem interface, sem origem ou com origem
  que contém o endereço de onde o SetupVibe chega, quando ele é conhecido.
  Sem cobertura, ligar o firewall do datacenter, pôr a política de entrada
  em DROP ou REJECT e tirar a regra pedem `--allow-lockout` (um toggle na
  web, o nome da conexão digitado na TUI), que o MCP não tem. Na conexão
  local a recusa vira aviso.
- **DEC-005**: grupo, alias e conjunto em uso não são removidos; conjunto
  com entradas pede `--force`.
- **DEC-008**: achados do lote 1 nos fontes do Proxmox: o nó não tem
  políticas (só liga e desliga); a aceitação automática da gerência pelo
  conjunto `management` e pela rede local do nó não conta como cobertura,
  mas aparece no motivo; mudar grupo, alias ou entrada de conjunto que
  tire a cobertura também pede `--allow-lockout`; `rule set`, `move` e
  `remove` aceitam `--expect <digest>`, como a rede da spec 0099.
- **DEC-006**: os commands ficam sob `proxmox firewall`, com o nível por
  `--node`, `--guest` e, nas regras, `--group`; sem nada, é o datacenter.
  No MCP há duas tools: `proxmox_firewall` (leitura, com `resource`) e
  `proxmox_firewall_action` (escritas, com `resource` e `action`).
- **DEC-007**: na web o firewall fica numa seção da página do Proxmox, com
  seletor de nível e abas, sem rota nova.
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
| 2026-12-27 | 8 | Estimativa inicial: leitura e gestão do firewall do Proxmox nos três níveis (regras, grupos, aliases, conjuntos de IP e opções) nas cinco superfícies, com o digest contra gravação concorrente e a proteção contra trancar a gerência, sem tabela nova. |
