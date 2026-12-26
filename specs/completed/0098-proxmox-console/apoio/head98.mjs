// Gera a spec 0098 do SetupVibe (Proxmox: console) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  con: "shared/tests/proxmox-console.test.ts",
  att: "shared/tests/proxmox-console-attach.test.ts",
  api: "shared/tests/proxmox-console-api.test.ts",
  mcp: "shared/tests/proxmox-console-mcp.test.ts",
  web: "web/tests/modules/proxmox-console.test.tsx",
  tui: "shared/tests/tui-proxmox-console.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Endereço do console na interface do Proxmox", "US-001, FR-001", "con", `Feature: Endereço do console

  Scenario: VM
    Given a conexão "casa" em "pve.casa:8006" e a VM 100 "web" no nó "pve1"
    When o operador roda "proxmox guest console 100 --link --json"
    Then a saída traz o tipo "graphical" e o endereço do console noVNC da VM 100 no nó "pve1", em "https://pve.casa:8006/"

  Scenario: contêiner
    When o operador roda "proxmox guest console 200 --link"
    Then a saída mostra o endereço do console xterm.js do contêiner 200

  Scenario: nó
    When o operador roda "proxmox node console pve1 --link"
    Then a saída mostra o endereço do shell do nó "pve1"`],
  ["O que cada máquina oferece", "US-001, FR-001, NFR-001", "con", `Feature: Tipo de console de cada máquina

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
      | 999  | a máquina 999 não existe                    |`],
  ["O endereço não leva segredo", "US-001, FR-001, NFR-002", "con", `Feature: Endereço sem segredo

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
    Then o endereço mantém os colchetes e a porta`],
  ["Sessão de texto pela API", "US-002, FR-002", "att", `Feature: Abrir o console de texto pela rede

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
    Then antes de ligar o terminal o command mostra a máquina e a tecla que encerra a sessão`],
  ["Protocolo do terminal", "US-002, FR-002", "att", `Feature: Dados entre o terminal e o Proxmox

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
    Then a sessão fecha e a tecla não é enviada à máquina`],
  ["Fim da sessão e falhas", "US-002, FR-002, NFR-001", "att", `Feature: Encerrar e falhar com clareza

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
    Then o command falha com o prazo e o terminal continua no modo normal`],
  ["Console no próprio nó", "US-002, FR-003", "att", `Feature: Console pela conexão local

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
    Then o command termina com o código do programa executado`],
  ["Shell do nó", "US-002, FR-003", "att", `Feature: Abrir o shell de um nó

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
      | pve3  | o nó está offline                       |`],
  ["O tíquete da sessão não aparece", "US-002, FR-002, FR-003, NFR-002", "att", `Feature: Segredo da sessão

  Scenario: saída e registro
    Given o Proxmox devolve o tíquete "PVEVNC:falso-123"
    When a sessão abre e fecha
    Then o texto "PVEVNC:falso-123" não aparece na saída, no registro nem no histórico de operações

  Scenario: erro do WebSocket
    Given o WebSocket falha ao abrir
    Then a mensagem cita o caminho sem o tíquete nem a credencial

  Scenario: não há modo JSON para a sessão
    When o operador roda "proxmox guest console 200 --json" sem "--link"
    Then o command recusa e indica "--link --json"`],
  ["Console no detalhe do guest e nos nós, pela API", "US-003, FR-004", "api", `Feature: Dados do console pela API do serviço

  Scenario: detalhe da VM
    When o cliente lê GET /api/v1/proxmox/casa/guests/100
    Then a resposta traz "console" com o tipo, se há console de texto, o endereço e o command de terminal

  Scenario: contêiner
    When o cliente lê o detalhe do contêiner 200
    Then "console" traz o tipo "container" e console de texto disponível

  Scenario: nós
    When o cliente lê GET /api/v1/proxmox/casa
    Then cada nó traz "console" com o endereço do shell e o command de terminal

  Scenario: OpenAPI
    Then os campos estão descritos em GET /api/v1/openapi.json`],
  ["A API não abre sessão de terminal", "US-003, FR-004, NFR-002", "api", `Feature: Sessão só no terminal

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
    Then os dois commands aparecem em "shared/parity.ts" como de terminal, com a leitura do endereço na API`],
  ["API: estados e recusas", "US-003, FR-004, NFR-001", "api", `Feature: Estados do console pela API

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
      | o detalhe de um guest numa conexão inexistente | 404    | connection_not_found |
      | o detalhe de um guest sem sessão               | 401    | session_required     |`],
  ["Tool do console no MCP", "US-003, FR-005, NFR-003", "mcp", `Feature: Console pelo MCP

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
    Then a tool responde igual por stdio e por HTTP`],
  ["O MCP não abre sessão", "US-003, FR-005, NFR-002", "mcp", `Feature: Sessão fora do MCP

  Scenario: sem ação de abrir
    Then o esquema de "proxmox_console" não tem campo para abrir sessão nem para enviar teclas

  Scenario: resultado sem segredo
    When o cliente chama a tool
    Then nenhuma requisição termproxy foi feita
    And o resultado não traz tíquete nem credencial

  Scenario: explicação
    Then o resultado diz que a sessão de terminal é aberta por uma pessoa, na CLI ou na TUI`],
  ["MCP: edições, paridade e recusas", "US-003, FR-005, NFR-001, NFR-003", "mcp", `Feature: Limites do console no MCP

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
      | o vmid 999         | a máquina 999 não existe                |`],
  ["Web: console no detalhe do guest", "US-003, FR-006", "web", `Feature: Console no detalhe do guest

  Scenario: abrir o console
    Given a VM 100 ligada
    When o operador abre /proxmox/casa/guests/100
    Then a ação "Abrir console" é um link para o endereço do console, que abre em outra aba

  Scenario: command de terminal
    Given o contêiner 200 ligado
    Then o detalhe mostra o command "setupvibe proxmox guest console 200" com o botão de copiar

  Scenario: VM com porta serial
    Then o detalhe oferece o console gráfico pelo link e o de texto pelo command`],
  ["Web: shell do nó e estados", "US-003, FR-006", "web", `Feature: Shell do nó e estados na web

  Scenario: nó
    When o operador abre /proxmox
    Then cada nó online oferece "Abrir shell", que abre o endereço em outra aba

  Scenario: máquina desligada
    Given a VM 120 desligada
    Then "Abrir console" aparece desligado, com o motivo

  Scenario: VM sem porta serial
    Then o detalhe explica que o console de texto pede uma porta serial e mantém o link do console gráfico

  Scenario: nó offline
    Then o nó offline não oferece o shell`],
  ["Web: sem segredo e acessível", "US-003, FR-006, NFR-001, NFR-002", "web", `Feature: Link do console

  Scenario: sem segredo
    Then o endereço do link não traz tíquete, token nem usuário
    And o texto de apoio diz que a interface do Proxmox pede o login

  Scenario: outra aba
    Then o link tem nome acessível que diz que abre em outra aba e não entrega a página de origem à nova

  Scenario: conexão sem endereço
    Given a conexão é local e o Proxmox não informa o endereço do nó
    Then a web explica que não há endereço e mostra só o command de terminal`],
  ["TUI: abrir o console", "US-003, FR-007", "tui", `Feature: Console pela aba Proxmox da TUI

  Scenario: contêiner
    Given o contêiner 200 selecionado e ligado
    When o operador aperta a tecla do console
    Then a TUI mostra a máquina e a tecla de saída, cede o terminal à sessão e volta à mesma tela quando ela termina

  Scenario: VM com porta serial
    Given a VM 100 selecionada
    Then a mesma tecla abre o console de texto pela porta serial

  Scenario: fim com erro
    Given a sessão termina com erro
    Then a TUI volta e mostra a causa`],
  ["TUI: sem console de texto e shell do nó", "US-003, FR-007, NFR-001", "tui", `Feature: Limites do console na TUI

  Scenario: VM sem porta serial
    Given a VM 110 selecionada
    When o operador aperta a tecla do console
    Then a tela explica que falta a porta serial e mostra o endereço do console gráfico

  Scenario: máquina desligada
    Then a tela diz que a máquina está desligada e não cede o terminal

  Scenario: nó
    Given um nó em foco
    When o operador aperta a tecla do console
    Then a TUI abre o shell do nó, e na conexão local diz que o terminal já está no nó`],
  ["TUI: teclas e paridade", "US-003, FR-007, NFR-003", "tui", `Feature: Teclas do console na TUI

  Scenario: barra e ajuda
    Then a tecla do console aparece na barra de teclas e na ajuda

  Scenario: mouse
    Then o botão Console do detalhe faz o mesmo que a tecla

  Scenario: paridade
    Then os dois commands têm a tecla da TUI em "shared/parity.ts"

  Scenario: quadros de referência
    Then o aviso antes da sessão e a tela sem console de texto têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
