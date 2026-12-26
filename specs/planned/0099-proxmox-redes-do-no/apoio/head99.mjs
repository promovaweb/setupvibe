// Gera a spec 0099 do SetupVibe (Proxmox: redes do nó) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  net: "shared/tests/proxmox-network.test.ts",
  wr: "shared/tests/proxmox-network-write.test.ts",
  api: "shared/tests/proxmox-network-api.test.ts",
  mcp: "shared/tests/proxmox-network-mcp.test.ts",
  web: "web/tests/modules/proxmox-network.test.tsx",
  tui: "shared/tests/tui-proxmox-network.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Listar as interfaces de rede de um nó", "US-001, FR-001", "net", `Feature: Interfaces de rede do nó

  Scenario: lista
    Given a conexão "casa" e o nó "pve1" com "eno1", "bond0", "vmbr0" e "vmbr0.20"
    When o operador roda "proxmox network list --node pve1 --json"
    Then a saída traz cada interface com tipo, se está ativa, se sobe no boot, endereço IPv4 e IPv6, gateway, portas ou membros, VLAN e comentário

  Scenario: todos os nós
    When o operador roda "proxmox network list" sem "--node"
    Then a saída traz as interfaces de cada nó online e a lista dos nós offline

  Scenario: filtro por tipo
    When o operador roda "proxmox network list --node pve1 --type bridge"
    Then a saída traz só as bridges`],
  ["Detalhe de uma interface", "US-001, FR-001", "net", `Feature: Detalhe da interface

  Scenario: bridge
    When o operador roda "proxmox network show vmbr0 --node pve1"
    Then a saída mostra endereço, gateway, portas, se aceita VLAN, MTU, início no boot e comentário

  Scenario: bond
    When o operador roda "proxmox network show bond0 --node pve1"
    Then a saída mostra os membros, o modo e a interface primária

  Scenario: quem usa
    Then o detalhe de uma bridge lista as máquinas do nó com placa nela
    And o detalhe de uma interface física diz em que bridge ou bond ela está`],
  ["Mudanças pendentes", "US-001, FR-001, NFR-002", "net", `Feature: Mudanças que ainda não valem

  Scenario: há mudanças
    Given o nó "pve1" tem mudanças gravadas e não aplicadas
    When o operador roda "proxmox network list --node pve1"
    Then a saída avisa que há mudanças pendentes e mostra a diferença que o Proxmox informa
    And cada interface alterada vem marcada como pendente

  Scenario: sem mudanças
    Given o nó não tem mudanças pendentes
    Then a saída diz que a configuração gravada é a que está valendo

  Scenario: JSON
    Then "pending" traz a diferença em texto, ou nulo quando não há`],
  ["Interface de gerência e leitura que falha", "US-001, FR-001, NFR-001, NFR-002", "net", `Feature: Interface de gerência e erros de leitura

  Scenario: interface de gerência
    Given "vmbr0" tem o endereço pelo qual a conexão alcança o nó
    Then a leitura marca "vmbr0" e as portas dela como de gerência

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                   | motivo                                   |
      | proxmox network list --node pve9          | o nó não existe, com os que existem      |
      | proxmox network show vmbr9 --node pve1    | a interface não existe, com as do nó     |
      | proxmox network list --node pve3          | o nó está offline                        |
      | proxmox network list --type roteador      | o tipo é inválido, com os aceitos        |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta`],
  ["Criar uma bridge", "US-002, FR-002", "wr", `Feature: Criar bridge

  Scenario: plano
    When o operador roda "proxmox network create --node pve1 --type bridge --name vmbr1 --ports eno2 --address 10.0.1.1/24 --dry-run"
    Then o plano mostra a interface, o tipo, as portas, o endereço e que a mudança fica pendente até aplicar
    And nada é gravado

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /nodes/pve1/network com iface "vmbr1", type "bridge", bridge_ports "eno2", cidr "10.0.1.1/24" e autostart 1
    And o resultado diz que a mudança está pendente e mostra o command de aplicar

  Scenario: bridge sem porta e com VLAN
    When o operador cria "vmbr2" sem "--ports" e com "--vlan-aware"
    Then a requisição leva bridge_vlan_aware 1 e nenhuma porta`],
  ["Criar VLAN e bond", "US-002, FR-002", "wr", `Feature: Criar VLAN e bond

  Scenario: VLAN pelo nome
    When o operador roda "proxmox network create --node pve1 --type vlan --name vmbr0.30 --yes"
    Then a requisição leva iface "vmbr0.30" e type "vlan"

  Scenario: VLAN com nome próprio
    When o operador roda "proxmox network create --node pve1 --type vlan --name vlan30 --vlan-device eno1 --vlan-id 30 --yes"
    Then a requisição leva vlan-raw-device "eno1" e vlan-id 30

  Scenario: bond
    When o operador roda "proxmox network create --node pve1 --type bond --name bond1 --members eno2,eno3 --bond-mode 802.3ad --yes"
    Then a requisição leva slaves "eno2 eno3" e bond_mode "802.3ad"

  Scenario: padrões
    Then sem "--no-autostart" toda interface criada sobe no boot`],
  ["Alterar uma interface", "US-002, FR-002", "wr", `Feature: Alterar interface

  Scenario: plano com atual e novo
    Given "vmbr1" com endereço "10.0.1.1/24"
    When o operador roda "proxmox network set vmbr1 --node pve1 --address 10.0.2.1/24 --comment rede-interna --dry-run"
    Then o plano mostra o valor atual e o novo de cada campo

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é PUT /nodes/pve1/network/vmbr1 com o tipo da interface e os campos novos

  Scenario: tirar um campo
    When o operador roda "proxmox network set vmbr1 --node pve1 --address= --gateway= --yes"
    Then a requisição leva "delete" com "cidr" e "gateway"

  Scenario: nada mudou
    When os valores pedidos são os atuais
    Then o command diz que nada mudou e não envia requisição`],
  ["Remover uma interface", "US-002, FR-002, NFR-002", "wr", `Feature: Remover interface

  Scenario: plano
    When o operador roda "proxmox network remove vmbr1 --node pve1 --dry-run"
    Then o plano mostra a interface, o que ela tem e que a remoção fica pendente até aplicar

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é DELETE /nodes/pve1/network/vmbr1

  Scenario: bridge em uso
    Given a VM 100 tem placa em "vmbr1"
    Then o plano avisa quais máquinas ficam sem rede nessa bridge

  Scenario: interface física
    When o operador tenta remover "eno1"
    Then o command recusa: interface física não é criada nem removida pelo SetupVibe`],
  ["Aplicar e descartar as mudanças", "US-002, FR-003, NFR-002", "wr", `Feature: Aplicar e descartar

  Scenario: plano de aplicar
    Given o nó "pve1" tem mudanças pendentes
    When o operador roda "proxmox network apply --node pve1 --dry-run"
    Then o plano mostra a diferença e avisa que a rede do nó é recarregada

  Scenario: aplicar
    When o operador roda "proxmox network apply --node pve1 --yes"
    Then a requisição é PUT /nodes/pve1/network
    And o command acompanha a tarefa e lê a rede de novo

  Scenario: descartar
    When o operador roda "proxmox network revert --node pve1 --yes"
    Then a requisição é DELETE /nodes/pve1/network
    And o resultado diz que as mudanças pendentes foram descartadas

  Scenario: nada pendente
    Given o nó não tem mudanças pendentes
    Then aplicar e descartar dizem que não há o que fazer e não enviam requisição`],
  ["A interface de gerência é protegida", "US-002, FR-002, FR-003, NFR-002", "wr", `Feature: Não cortar o próprio acesso

  Scenario: remover a interface de gerência
    Given "vmbr0" é a interface de gerência
    When o operador roda "proxmox network remove vmbr0 --node pve1 --yes"
    Then o command recusa e explica que por ela o nó é alcançado
    And nenhuma requisição é enviada

  Scenario: alterar a interface de gerência
    When o operador roda "proxmox network set vmbr0 --node pve1 --address 10.9.9.9/24 --yes"
    Then o command recusa e indica "--allow-management"

  Scenario: com a permissão explícita
    When o operador repete com "--allow-management"
    Then o plano avisa que o nó pode ficar inalcançável e a requisição é enviada

  Scenario: aplicar com mudança na gerência
    Given as mudanças pendentes tocam a interface de gerência
    Then o plano de aplicar traz o aviso em destaque e pede "--allow-management"`],
  ["Valores recusados antes de enviar", "US-002, FR-002, NFR-001", "wr", `Feature: Validação das mudanças

  Scenario Outline: valor recusado
    When o operador roda "proxmox network create --node pve1 <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição é enviada

    Examples:
      | opções                                              | motivo                                         |
      | --type bridge --name ponte                          | o nome de bridge segue vmbr e um número        |
      | --type bridge --name vmbr0                          | a interface já existe                          |
      | --type bridge --name vmbr5 --ports eno9             | a porta não existe no nó                       |
      | --type bridge --name vmbr5 --address 10.0.0.300/24  | o endereço é inválido                          |
      | --type bridge --name vmbr5 --gateway 10.0.0.1       | gateway pede um endereço                       |
      | --type vlan --name vlan30                           | falta a interface e o número da VLAN           |
      | --type vlan --name vmbr0.5000                       | o número da VLAN vai de 1 a 4094               |
      | --type bond --name bond1 --members eno2             | um bond pede pelo menos dois membros           |
      | --type bond --name bond1 --members eno2,eno3 --bond-mode rapido | o modo é inválido, com os aceitos  |

  Scenario: segundo gateway
    Given "vmbr0" já tem o gateway padrão do nó
    When o operador cria outra interface com "--gateway"
    Then o command recusa: o nó tem um gateway padrão por família

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega inteira ao operador`],
  ["Rede do nó pela API do serviço", "US-003, FR-004", "api", `Feature: Rede do nó pela API

  Scenario: leitura
    When o cliente lê GET /api/v1/proxmox/casa/network?node=pve1
    Then a resposta traz as interfaces, a diferença pendente e a interface de gerência

  Scenario: uma interface
    When o cliente lê GET /api/v1/proxmox/casa/network/vmbr0?node=pve1
    Then a resposta traz o detalhe e quem usa a interface

  Scenario: OpenAPI
    Then as duas rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Operações de rede pela API", "US-003, FR-003, FR-004, NFR-002", "api", `Feature: Mudar a rede pela API

  Scenario: plano
    When o cliente envia POST /api/v1/operations com "proxmox network create" e dry_run verdadeiro
    Then a resposta traz o plano, com o aviso de que a mudança fica pendente

  Scenario Outline: operação aceita
    When o cliente envia a operação "<command>"
    Then ela entra na fila como as outras do Proxmox

    Examples:
      | command                 |
      | proxmox network create  |
      | proxmox network set     |
      | proxmox network remove  |
      | proxmox network apply   |
      | proxmox network revert  |

  Scenario: gerência sem a permissão explícita
    When o cliente envia "proxmox network remove" para a interface de gerência
    Then a operação termina recusada, com o motivo, e nada chega ao Proxmox`],
  ["API: erros e limites", "US-003, FR-004, NFR-001", "api", `Feature: Erros da rede pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                        | status | código            |
      | a leitura sem sessão                          | 401    | session_required  |
      | a leitura de uma conexão inexistente          | 404    | not_found         |
      | a leitura de um nó inexistente                | 404    | not_found         |
      | a leitura com tipo inválido                   | 400    | invalid_argument  |
      | uma operação com opção que o command não tem  | 400    | invalid_argument  |

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha

  Scenario: valor vazio
    Then "--address", "--gateway", "--address6", "--gateway6", "--comment" e "--mtu" aceitam valor vazio, que tira o campo`],
  ["Tools de rede no MCP", "US-003, FR-005, NFR-003", "mcp", `Feature: Rede do nó pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_network" e "proxmox_network_action" aparecem e o total é 85

  Scenario: leitura
    When o cliente chama "proxmox_network" com o nó "pve1"
    Then o resultado traz as interfaces, a diferença pendente e a interface de gerência

  Scenario: uma interface
    When o cliente chama "proxmox_network" com o nó "pve1" e a interface "vmbr0"
    Then o resultado traz o detalhe e quem usa

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: ações com plano e confirmação", "US-003, FR-005, NFR-002", "mcp", `Feature: Mudar a rede pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_network_action" com a ação "create"
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a mudança é gravada e o resultado diz que está pendente

  Scenario: sem confirmação
    When o cliente chama com dry_run falso e sem confirm
    Then a tool recusa

  Scenario: gerência
    When a ação toca a interface de gerência sem allow_management
    Then a tool recusa com o motivo`],
  ["MCP: edições, paridade e recusas", "US-003, FR-005, NFR-001, NFR-003", "mcp", `Feature: Limites da rede no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os sete commands nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_network_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                              | motivo                                  |
      | a ação "create" sem tipo                | falta o tipo                            |
      | a ação "apply" com nome de interface    | a opção não vale para a ação            |
      | um campo que o esquema não tem          | campo desconhecido                      |`],
  ["Web: redes do nó", "US-003, FR-006", "web", `Feature: Seção Rede na página do Proxmox

  Scenario: tabela
    When o operador abre /proxmox
    Then a seção Rede mostra, por nó, as interfaces com ID, tipo, estado, endereço, portas e início no boot

  Scenario: detalhe
    When o operador abre uma interface
    Then o detalhe mostra os campos, quem usa e as ações que valem para ela

  Scenario: gerência
    Then a interface de gerência aparece marcada, com a explicação`],
  ["Web: criar, alterar e remover", "US-003, FR-006", "web", `Feature: Mudar a rede pela web

  Scenario: criar
    When o operador escolhe Nova interface, o tipo Bridge e preenche o nome e as portas
    Then o plano aparece e, ao confirmar, a operação "proxmox network create" é enviada

  Scenario: alterar
    When o operador edita o comentário de uma bridge
    Then a operação leva só o campo que mudou

  Scenario: remover
    When o operador remove uma bridge em uso
    Then o plano avisa quais máquinas ficam sem rede

  Scenario: campos por tipo
    Then o formulário mostra portas na bridge, membros e modo no bond, e interface e número na VLAN`],
  ["Web: pendências, aplicar e estados", "US-003, FR-006, NFR-001, NFR-002", "web", `Feature: Aplicar pela web

  Scenario: faixa de pendências
    Given o nó tem mudanças pendentes
    Then a seção mostra a faixa com a diferença e as ações Aplicar e Descartar

  Scenario: aplicar
    When o operador escolhe Aplicar
    Then o plano mostra a diferença e o aviso de que a rede do nó é recarregada

  Scenario: gerência
    When o operador tenta remover a interface de gerência
    Then a ação aparece desligada, com o motivo

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada e nó offline`],
  ["TUI: redes do nó", "US-003, FR-007", "tui", `Feature: Rede na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla da rede
    Then a tela lista as interfaces do nó em foco, com tipo, estado, endereço e portas

  Scenario: detalhe
    When o operador seleciona uma interface
    Then o painel mostra os campos, quem usa e as ações que valem

  Scenario: pendências
    Given o nó tem mudanças pendentes
    Then a tela mostra o aviso, a diferença e as ações de aplicar e descartar`],
  ["TUI: mudar a rede", "US-003, FR-007, NFR-002", "tui", `Feature: Mudar a rede pela TUI

  Scenario: criar
    When o operador escolhe criar, o tipo e preenche os campos
    Then a TUI mostra o plano, pede confirmação, mostra o progresso e o resultado

  Scenario: alterar e remover
    Then as duas ações seguem o mesmo fluxo, com o valor atual e o novo no plano

  Scenario: gerência
    When o operador tenta remover a interface de gerência
    Then a TUI diz o motivo e não executa

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido`],
  ["TUI: teclas, estados e paridade", "US-003, FR-007, NFR-001, NFR-003", "tui", `Feature: Teclas da rede na TUI

  Scenario: barra e ajuda
    Then a tecla da rede aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os sete commands têm a tecla da TUI em "shared/parity.ts"

  Scenario: estados
    Then a tela trata vazio, erro de leitura, permissão negada e nó offline, com símbolo, cor e palavra

  Scenario: quadros de referência
    Then a tela da rede, o formulário e o plano de aplicar têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
