// Gera a spec 0102 do SetupVibe (Proxmox: firewall) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  st: "shared/tests/proxmox-firewall.test.ts",
  wr: "shared/tests/proxmox-firewall-write.test.ts",
  api: "shared/tests/proxmox-firewall-api.test.ts",
  mcp: "shared/tests/proxmox-firewall-mcp.test.ts",
  web: "web/tests/modules/proxmox-firewall.test.tsx",
  tui: "shared/tests/tui-proxmox-firewall.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Ler opções e regras nos três níveis", "US-001, FR-001", "st", `Feature: Firewall do Proxmox

  Scenario: datacenter
    Given a conexão "casa" com o firewall do datacenter ligado
    When o operador roda "proxmox firewall show --json"
    Then a saída traz se está ligado, a política de entrada e a de saída e quantas regras, grupos, aliases e conjuntos de IP existem

  Scenario: regras do datacenter
    When o operador roda "proxmox firewall rule list"
    Then a saída traz cada regra com a posição, o sentido, a ação, a macro, o protocolo, a origem, o destino, as portas, a interface, se está ligada e o comentário

  Scenario: nó e máquina
    Then "--node pve1" lê o firewall do nó e "--guest 100" lê o da máquina, com as opções próprias de cada nível`],
  ["Grupos, aliases e conjuntos de IP", "US-001, FR-001", "st", `Feature: Objetos do firewall

  Scenario: grupos de segurança
    When o operador roda "proxmox firewall group list"
    Then a saída traz cada grupo com o comentário, quantas regras tem e onde é usado

  Scenario: regras de um grupo
    When o operador roda "proxmox firewall rule list --group web"
    Then a saída traz as regras do grupo "web"

  Scenario: aliases e conjuntos
    Then "proxmox firewall alias list" traz nome, endereço e comentário, e "proxmox firewall ipset show gerencia" traz as entradas do conjunto

  Scenario: máquina
    Then "--guest 100" lê os aliases e os conjuntos próprios da máquina`],
  ["Macros, log e resumo de exposição", "US-001, FR-001, NFR-002", "st", `Feature: Apoio à leitura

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
    Then a saída diz que as regras existem mas não valem`],
  ["Leitura que falha", "US-001, FR-001, NFR-001", "st", `Feature: Erros de leitura do firewall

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
    Then a leitura do nó diz que ele está offline, sem derrubar a do datacenter`],
  ["Criar regra", "US-002, FR-002", "wr", `Feature: Regras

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
    Then a requisição leva type "group" e action "web" para a máquina 100`],
  ["Alterar, ligar e desligar regra", "US-002, FR-002, NFR-003", "wr", `Feature: Mudar regras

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
    Then alterar com os mesmos valores diz que nada mudou e não envia`],
  ["Mover e remover regra", "US-002, FR-002, NFR-003", "wr", `Feature: Ordem e remoção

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
    Then o command recusa com as posições que existem`],
  ["Grupos de segurança", "US-002, FR-003", "wr", `Feature: Grupos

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
    Then o plano lista as regras que saem junto`],
  ["Aliases, conjuntos de IP e opções", "US-002, FR-003", "wr", `Feature: Objetos e opções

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
    Then "options set --guest 100 --enable --ipfilter" envia as opções da máquina`],
  ["Não se trancar para fora", "US-002, FR-002, FR-003, NFR-002", "wr", `Feature: Proteção da gerência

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
    Then na conexão local (sem rede) a recusa vira aviso no plano`],
  ["Valores recusados antes de enviar", "US-002, FR-002, FR-003, NFR-001, NFR-003", "wr", `Feature: Validação do firewall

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
    Then a mensagem do Proxmox chega inteira ao operador`],
  ["Firewall pela API do serviço", "US-003, FR-004", "api", `Feature: Firewall pela API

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
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Operações do firewall pela API", "US-003, FR-004, NFR-003", "api", `Feature: Mudar o firewall pela API

  Scenario: operações aceitas
    When o cliente envia as operações de regra, grupo, alias, conjunto de IP e opções
    Then elas entram na fila como as outras do Proxmox

  Scenario: plano
    When o cliente envia uma operação com dry_run
    Then a resposta traz o plano e nada é gravado

  Scenario: regra que mudou no meio
    Then a operação termina como falha, com a indicação de ler de novo

  Scenario: valor vazio
    Then uma opção com valor vazio tira o campo, como na CLI`],
  ["API: erros e proteção da gerência", "US-003, FR-004, NFR-001, NFR-002", "api", `Feature: Erros do firewall pela API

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
    Then a leitura responde 502 com o tipo da falha`],
  ["Tools do firewall no MCP", "US-003, FR-005, NFR-004", "mcp", `Feature: Firewall pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_firewall" e "proxmox_firewall_action" aparecem e o total é 91

  Scenario: leitura
    When o cliente chama "proxmox_firewall" com o recurso "rules"
    Then o resultado traz as regras como o command

  Scenario: os outros recursos
    Then "summary", "groups", "aliases", "ipsets", "macros" e "log" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: ações com plano", "US-003, FR-005, NFR-003", "mcp", `Feature: Mudar o firewall pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_firewall_action" para criar uma regra
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a regra é criada

  Scenario: mover e remover
    Then mover e remover uma regra levam o digest do plano

  Scenario: esquema
    Then o esquema é estrito: campo desconhecido ou que não vale para a ação é recusado`],
  ["MCP: edições, paridade e proteção", "US-003, FR-005, NFR-001, NFR-002, NFR-004", "mcp", `Feature: Limites do firewall no MCP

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
      | dry_run falso sem confirm           | falta a confirmação             |`],
  ["Web: regras e objetos do firewall", "US-003, FR-006", "web", `Feature: Seção Firewall na página do Proxmox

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
    Then o detalhe mostra as regras do grupo e onde ele é usado`],
  ["Web: criar, alterar, mover e remover", "US-003, FR-006, NFR-003", "web", `Feature: Mudar o firewall pela web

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
    Then cada item tem remover com plano, que lista o que sai junto`],
  ["Web: estados e proteção da gerência", "US-003, FR-006, NFR-001, NFR-002", "web", `Feature: Estados da seção Firewall

  Scenario: ligar sem regra de gerência
    When o operador liga o firewall do datacenter sem regra que cubra a porta 8006
    Then a tela mostra a recusa, oferece criar a regra e só segue com a confirmação a mais

  Scenario: regra que cobre a gerência
    Then a regra que cobre a gerência leva a marca, e removê-la ou desligá-la pede a confirmação a mais

  Scenario: firewall desligado
    Then a seção avisa que as regras não valem enquanto o firewall do datacenter estiver desligado

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó offline e plano recusado`],
  ["TUI: firewall", "US-003, FR-007", "tui", `Feature: Firewall na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do firewall
    Then a tela mostra o nível, o estado, as políticas e as listas de regras, grupos, aliases, conjuntos e opções, uma por vez, com a troca por tecla

  Scenario: nível
    Then uma tecla troca entre o datacenter, o nó selecionado e a máquina selecionada

  Scenario: detalhe
    When o operador seleciona uma regra
    Then o painel mostra todos os campos e as ações que valem`],
  ["TUI: mudar o firewall", "US-003, FR-007, NFR-003", "tui", `Feature: Mudar o firewall pela TUI

  Scenario: nova regra
    Then o formulário pede sentido, ação, macro ou protocolo e portas, origem e destino, e segue plano, confirmação, progresso e resultado

  Scenario: mover
    Then duas teclas sobem e descem a regra selecionada, com plano

  Scenario: ligar e desligar
    Then uma tecla liga ou desliga a regra selecionada, com plano

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido`],
  ["TUI: teclas, estados e paridade", "US-003, FR-007, NFR-001, NFR-002, NFR-004", "tui", `Feature: Teclas do firewall na TUI

  Scenario: barra e ajuda
    Then a tecla do firewall aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os commands do firewall têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteção da gerência
    Then ligar o firewall sem regra de gerência, ou tirar essa regra, pede que a pessoa digite o nome da conexão

  Scenario: quadros de referência
    Then a tela do firewall, o formulário de regra e o plano de ligar o firewall têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");


const FR = {
  "FR-001": "`proxmox firewall show`, `rule list`, `group list` e `show`, `alias list`, `ipset list` e `show`, `macros` e `log` devem ler o firewall do Proxmox no datacenter, num nó (`--node`) ou numa máquina (`--guest`): opções, regras, grupos de segurança, aliases, conjuntos de IP, macros e as últimas linhas do log, dizendo se a porta de gerência está coberta por uma regra ligada.",
  "FR-002": "`proxmox firewall rule add`, `set`, `move` e `remove` devem criar, alterar, ligar, desligar, mover e remover regras no datacenter, num nó, numa máquina ou num grupo de segurança, com validação antes do envio, plano com valor atual e novo e o digest do Proxmox para não gravar sobre uma lista que mudou.",
  "FR-003": "`proxmox firewall group create`, `set` e `remove`, `alias create`, `set` e `remove`, `ipset create`, `remove`, `add` e `delete` e `options set` devem gerir os grupos de segurança, os aliases, os conjuntos de IP com as entradas e as opções de cada nível (ligado, políticas e, na máquina, os filtros), com plano e a recusa de remover o que está em uso.",
  "FR-004": "A API do serviço deve ler o firewall em `GET /api/v1/proxmox/:connection/firewall/{summary,rules,groups,aliases,ipsets,macros,log}`, com os parâmetros de nível, aceitar as escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.",
  "FR-005": "O MCP deve registrar `proxmox_firewall` (leitura) e `proxmox_firewall_action` (as escritas, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox.",
  "FR-006": "A web deve mostrar a seção Firewall na página do Proxmox, com o seletor de nível, o estado, as abas Regras, Grupos, Aliases, Conjuntos de IP e Opções, o detalhe, os formulários de criar e alterar, mover, ligar e desligar e a remoção.",
  "FR-007": "A aba Proxmox da TUI deve ter a tela do firewall, com o nível, o estado, as cinco listas, o detalhe e as ações de criar, alterar, mover, ligar, desligar e remover, cada uma com plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o nó, a máquina, o grupo, o conjunto, a macro ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro.",
  "NFR-002": "o SetupVibe não tranca a gerência para fora: ligar o firewall do datacenter, pôr a política de entrada em DROP ou REJECT, ou remover, desligar ou alterar a única regra ligada que aceita a porta 8006 é recusado sem `--allow-lockout`, que o MCP não tem; a leitura diz se a gerência está coberta.",
  "NFR-003": "nenhuma escrita grava sobre uma lista que mudou: alterar, mover e remover levam o digest lido no plano, e a recusa do Proxmox vira a indicação de ler de novo; alterar sem mudança não envia nada.",
  "NFR-004": "paridade: o teste de paridade cobre os commands do firewall nas quatro edições e nas quatro superfícies.",
};
const coverOf = (id) => AC.map((a, i) => (a[1].split(", ").includes(id) ? acId(i) : null)).filter(Boolean);
const fileOf = (id) => { const first = AC.find((a) => a[1].split(", ").includes(id)); return FILES[first[2]]; };
const level = (f) => (f.includes("web/") || f.includes("tui-") ? "Componente" : f.includes("-api") || f.includes("-mcp") ? "Integração" : "Unidade");
const trace = [...Object.keys(FR), ...Object.keys(NFR)].map((id) => `| ${id} | ${coverOf(id).join(", ")} | ${level(fileOf(id))} | \`${fileOf(id)}\` | Pending |`).join("\n");

const usOf = (covers) => covers.split(", ")[0];
const visual = (f) => f.includes("web/") || f.includes("tui-");
const sub = (verify, vis) => `  - [ ] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [ ] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [ ] **VERIFY**: Rodar \`${verify}\`.
  - [ ] **VISUAL**: ${vis ? "Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório." : "Não aplicável: a tarefa não altera superfície visual da TUI nem da web."}
  - [ ] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [ ] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
`;
const tdd = AC.map(([title, covers, file], i) => {
  const f = FILES[file];
  return `- [ ] T${pad(i + 1)} [TEST] [TDD] [${usOf(covers)}] Escrever o teste RED de ${acId(i)} (${title.toLowerCase()}) em \`${f}\`, com o marcador \`SPECSFY: ${acId(i)}\` — Refs: ${acId(i)}, ${covers} — Depends: none\n${sub("bun test " + f, visual(f))}`;
}).join("\n");
const allTdd = AC.map((_, i) => `T${pad(i + 1)}`).join(", ");
const acsOf = (...ids) => [...new Set(ids.flatMap(coverOf))].sort().join(", ");
const CODE = [
  [24, "US-001", "Implementar a leitura das opções, das regras, dos grupos, dos aliases, dos conjuntos de IP, das macros e do log nos três níveis, com o resumo da gerência coberta, em `shared/proxmox/firewall.ts`", ["FR-001", "NFR-001", "NFR-002"], FILES.st, 0],
  [25, "US-002", "Implementar os planos e a execução das escritas de regra, grupo, alias, conjunto de IP e opções, com a validação, o digest e a proteção da gerência, em `shared/proxmox/firewall.ts`", ["FR-002", "FR-003", "NFR-001", "NFR-002", "NFR-003"], FILES.wr, 0],
  [26, "US-002", "Registrar os commands de `proxmox firewall` (`show`, `rule`, `group`, `alias`, `ipset`, `options`, `macros` e `log`) em `shared/commands/proxmox.ts`", ["FR-001", "FR-002", "FR-003"], FILES.wr, 0],
  [27, "US-003", "Expor as rotas de leitura em `shared/service/api/routes/proxmox.ts`, aceitar as escritas em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-004", "NFR-001", "NFR-002", "NFR-003"], FILES.api, 0],
  [28, "US-003", "Registrar as tools `proxmox_firewall` e `proxmox_firewall_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-005", "NFR-002", "NFR-003", "NFR-004"], FILES.mcp, 0],
  [29, "US-003", "Implementar a listagem de regras, grupos, aliases e conjuntos de IP em `DataGrid` em largura total com a coluna ID, o seletor de nível, e a linha como link que abre o painel de detalhe do item, em `web/src/modules/proxmox/FirewallSection.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-006", "NFR-001"], FILES.web, 1],
  [30, "US-003", "Implementar os formulários de criar e editar regra, grupo, alias, conjunto de IP e opções, com mover e ligar e desligar regra, em `web/src/modules/proxmox/FirewallDialog.tsx`, com story", ["FR-006", "NFR-001", "NFR-003"], FILES.web, 1],
  [31, "US-003", "Implementar a ação de apagar regra, grupo, alias, conjunto de IP e entrada em `web/src/modules/proxmox/FirewallRemoveDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/firewall-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx`", ["FR-006", "NFR-002"], FILES.web, 1],
  [32, "US-003", "Implementar a tela do firewall na TUI em `shared/tui/proxmox-firewall.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-007", "NFR-001", "NFR-002", "NFR-003", "NFR-004"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-004", "FR-005")}, US-003, FR-004, FR-005 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T034 [TEST] [US-003] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-004")}, US-003, NFR-004 — Depends: T033
${sub("bun run validate", 0)}`;
const T = fs.readFileSync(new URL("./tpl95.txt", import.meta.url), "utf8").split("\n");
const tpl = (a, b) => eval("`" + T.slice(a - 1, b).join("\n") + "`");
const raw = (name) => fs.readFileSync(new URL("./" + name, import.meta.url), "utf8");
const dod = T.findIndex((l) => l.startsWith("### 18. Definition of Done")) + 1;
const eff = T.findIndex((l) => l.startsWith("## Effort history")) + 1;
const spec = [
  raw("blk-a.md"),
  tpl(205, 217) + "\n",
  raw("blk-b.md"),
  tpl(237, 244) + "\n",
  raw("blk-c.md"),
  tpl(261, 268) + "\n",
  raw("blk-d.md"),
  tpl(281, 284) + "\n",
  raw("blk-e.md"),
  tpl(327, 331) + "\n",
  raw("blk-f.md"),
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-004 e FR-005.").replace("specs 0090 a 0094", "specs 0090 a 0101") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-27 | 8 | Estimativa inicial: leitura e gestão do firewall do Proxmox nos três níveis (regras, grupos, aliases, conjuntos de IP e opções) nas cinco superfícies, com o digest contra gravação concorrente e a proteção contra trancar a gerência, sem tabela nova. |\n",
].join("");
fs.writeFileSync(out, spec);
