// Gera a spec 0108 do SetupVibe (Proxmox: pools de recursos, etiquetas e ações em grupo) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  st: "shared/tests/proxmox-groups.test.ts",
  wr: "shared/tests/proxmox-groups-write.test.ts",
  api: "shared/tests/proxmox-groups-api.test.ts",
  mcp: "shared/tests/proxmox-groups-mcp.test.ts",
  web: "web/tests/modules/proxmox-groups.test.tsx",
  tui: "shared/tests/tui-proxmox-groups.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Listar os pools de recursos e os membros", "US-001, FR-001", "st", `Feature: Pools de recursos

  Scenario: lista
    When o operador roda "proxmox pool list --json"
    Then a saída traz cada pool com o nome, o comentário e a quantidade de máquinas, de contêineres e de armazenamentos

  Scenario: detalhe
    When o operador roda "proxmox pool show producao --json"
    Then a saída traz os membros: cada guest com o VMID, o nome, o tipo, o nó e o estado, e cada armazenamento com o nome e o nó

  Scenario: uso somado
    Then o detalhe traz a soma de processador, memória e disco dos guests do pool

  Scenario: sem pool
    Then a lista vazia diz que não há pool`],
  ["Listar as etiquetas em uso", "US-001, FR-001", "st", `Feature: Etiquetas

  Scenario: lista
    When o operador roda "proxmox tag list --json"
    Then a saída traz cada etiqueta em uso com a quantidade de guests e a cor, quando o datacenter define uma

  Scenario: guests de uma etiqueta
    When o operador roda "proxmox tag show web --json"
    Then a saída traz os guests com essa etiqueta

  Scenario: regras do datacenter
    Then a saída de "proxmox tag list" traz as etiquetas registradas, o modo de quem pode usar etiqueta livre e a ordem de exibição

  Scenario: etiquetas na lista de guests
    When o operador roda "proxmox guests --tag web"
    Then só os guests com a etiqueta aparecem`],
  ["Resolver a seleção de um grupo", "US-001, FR-001, NFR-002", "st", `Feature: Seleção

  Scenario Outline: por critério
    When o operador roda "proxmox bulk plan start <critério>"
    Then o plano lista cada guest que o critério alcança, com o VMID, o nome, o tipo, o nó e o estado atual

    Examples:
      | critério              |
      | --tag web             |
      | --pool producao       |
      | --node pve1           |
      | --vmid 100 --vmid 101 |

  Scenario: critérios combinados
    When o operador passa "--tag web --node pve1"
    Then só entram os guests que atendem aos dois

  Scenario: modelos ficam fora
    Then um guest que é modelo nunca entra numa ação em grupo, e o plano diz quantos ficaram fora

  Scenario: tipo
    When o operador passa "--type lxc"
    Then só os contêineres entram`],
  ["Leitura que falha", "US-001, FR-001, NFR-001", "st", `Feature: Erros de leitura

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                | motivo                              |
      | proxmox pool show nada                 | o pool não existe, com os que existem |
      | proxmox tag show nada                  | nenhum guest usa a etiqueta         |
      | proxmox bulk plan start                | falta o critério                    |
      | proxmox bulk plan start --tag nada     | nenhum guest atende ao critério     |
      | proxmox bulk plan dançar --tag web     | a ação não existe                   |
      | proxmox bulk plan start --vmid abc     | o VMID é inválido                   |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: guests escondidos pelo token
    Then o plano avisa que o token pode não ver todos os guests`],
  ["Criar, editar e remover um pool", "US-002, FR-002", "wr", `Feature: Pools

  Scenario: plano
    When o operador roda "proxmox pool create producao --comment 'Clientes' --dry-run"
    Then o plano mostra o nome e o comentário, e nada é enviado

  Scenario: criar
    When o operador confirma com "--yes"
    Then a requisição é POST /pools com poolid "producao" e comment "Clientes"

  Scenario: editar o comentário
    When o operador roda "proxmox pool set producao --comment 'Clientes pagantes' --yes"
    Then a requisição é PUT /pools/producao com o comentário novo

  Scenario: remover um pool vazio
    When o operador roda "proxmox pool remove producao --confirm-name producao"
    Then a requisição é DELETE /pools/producao

  Scenario: remover um pool com membros
    Then o command recusa com a lista dos membros, e diz para tirá-los antes`],
  ["Pôr e tirar membros de um pool", "US-002, FR-002", "wr", `Feature: Membros

  Scenario: pôr guests
    When o operador roda "proxmox pool add producao --vmid 100 --vmid 101 --yes"
    Then a requisição é PUT /pools/producao com vms "100,101"

  Scenario: pôr armazenamento
    When o operador passa "--storage local-lvm"
    Then a requisição leva storage "local-lvm"

  Scenario: tirar
    When o operador roda "proxmox pool drop producao --vmid 100 --yes"
    Then a requisição leva vms "100" e delete 1

  Scenario: guest que já está em outro pool
    Then o plano mostra o pool de origem, e o command só move com "--move"

  Scenario: já é membro
    Then pôr um membro que já está no pool diz isso e não envia nada`],
  ["Pôr e tirar etiquetas", "US-002, FR-003", "wr", `Feature: Etiquetas dos guests

  Scenario: plano
    When o operador roda "proxmox tag add web --vmid 100 --vmid 101 --dry-run"
    Then o plano mostra, por guest, as etiquetas de antes e de depois

  Scenario: pôr
    When o operador confirma com "--yes"
    Then cada guest recebe PUT na configuração com a lista inteira de etiquetas, a nova incluída

  Scenario: tirar
    When o operador roda "proxmox tag remove web --vmid 100 --yes"
    Then o guest recebe a lista sem a etiqueta

  Scenario: por seleção
    When o operador passa "--pool producao" no lugar de "--vmid"
    Then a etiqueta vai para todos os guests do pool

  Scenario: nada a mudar
    Then um guest que já tem (ou já não tem) a etiqueta fica fora do envio, e o plano diz isso`],
  ["Ligar um grupo", "US-002, FR-004", "wr", `Feature: Ligar em grupo

  Scenario: plano
    When o operador roda "proxmox bulk start --tag web --dry-run"
    Then o plano mostra os guests que serão ligados, os que já estão ligados e ficam fora, a ordem e o limite de simultâneos

  Scenario: execução
    When o operador confirma com "--yes"
    Then cada guest parado recebe POST de start, no máximo "--parallel" por vez, e o command acompanha cada tarefa

  Scenario: resultado
    Then o resultado traz, por guest, se ligou, se falhou e por quê, e o command termina com erro quando algum falhou

  Scenario: falha não para o grupo
    Given um guest que falha ao ligar
    Then os outros seguem, salvo com "--stop-on-error"`],
  ["Desligar, reiniciar e suspender um grupo", "US-002, FR-004, NFR-003", "wr", `Feature: Desligar em grupo

  Scenario: desligar pede o texto digitado
    When o operador roda "proxmox bulk shutdown --pool producao --yes"
    Then o command recusa e pede "--confirm-count <quantidade>", com a quantidade de guests do plano

  Scenario: execução
    When o operador passa "--confirm-count 3" e o plano tem 3 guests
    Then cada guest ligado recebe POST de shutdown, com o tempo de espera de "--timeout"

  Scenario: a quantidade mudou
    Given o plano agora alcança 4 guests
    Then o command recusa: a seleção mudou desde a conferência

  Scenario Outline: as outras ações
    When o operador roda "proxmox bulk <ação> --tag web --confirm-count 2"
    Then cada guest recebe a requisição de <ação>

    Examples:
      | ação    |
      | stop    |
      | reboot  |
      | suspend |

  Scenario: guest protegido
    Then um guest com proteção ligada ou gerido pela alta disponibilidade entra no plano com o aviso do que acontece com ele`],
  ["Todos os guests de um nó", "US-002, FR-005, NFR-003", "wr", `Feature: Nó inteiro

  Scenario: ligar todos
    When o operador roda "proxmox node guests start pve1 --yes"
    Then a requisição é POST /nodes/pve1/startall, e o command acompanha a tarefa

  Scenario: desligar todos
    When o operador roda "proxmox node guests stop pve1 --confirm-name pve1"
    Then a requisição é POST /nodes/pve1/stopall

  Scenario: migrar todos
    When o operador roda "proxmox node guests migrate pve1 --target pve2 --confirm-name pve1 --dry-run"
    Then o plano lista cada guest, se a migração é ao vivo, e os que não podem ir (disco local, dispositivo preso), com o motivo

  Scenario: execução da migração
    When o operador confirma
    Then a requisição é POST /nodes/pve1/migrateall com target "pve2" e maxworkers

  Scenario: sem o nome digitado
    Then desligar todos e migrar todos recusam sem "--confirm-name <nó>"`],
  ["Valores recusados antes de enviar", "US-002, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-003", "wr", `Feature: Validação

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "proxmox <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita é enviada

    Examples:
      | opções                                         | motivo                                  |
      | pool create "meu pool"                         | o nome é inválido                       |
      | pool create producao                           | o pool já existe                        |
      | pool add producao --vmid 999                   | o guest não existe                      |
      | pool add producao                              | falta o membro                          |
      | pool remove producao --confirm-name outro      | o nome não bate                         |
      | tag add "Minha Tag" --vmid 100                 | a etiqueta é inválida                   |
      | tag add web                                    | falta a seleção                         |
      | bulk start --tag web --parallel 0              | o limite de simultâneos é inválido      |
      | bulk start --tag web --parallel 50             | o limite passa do máximo                |
      | node guests migrate pve1 --target pve1         | o destino é o próprio nó                |
      | node guests migrate pve1 --target nada         | o destino não existe                    |

  Scenario: etiqueta fora das registradas
    Given o datacenter só aceita etiquetas registradas para o usuário do token
    Then o command avisa no plano que o Proxmox pode recusar

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados`],
  ["Pools, etiquetas e seleção pela API", "US-003, FR-006", "api", `Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota          |
      | pools         |
      | pools/detail  |
      | tags          |
      | tags/detail   |
      | bulk/selection |

  Scenario: seleção
    Then "tag", "pool", "node", "vmid" e "type" valem na consulta de "bulk/selection" como nas opções do command

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Operações de grupo pela API", "US-003, FR-006, NFR-003", "api", `Feature: Mudar pela API

  Scenario: operações aceitas
    When o cliente envia as operações de pool, de etiqueta, de ação em grupo e de nó inteiro
    Then elas entram na fila como as outras do Proxmox

  Scenario: plano
    When o cliente envia uma operação com dry_run
    Then a resposta traz o plano com cada guest, e nada muda

  Scenario: desligar sem a quantidade
    When o cliente envia "proxmox bulk shutdown" sem "confirm-count"
    Then a operação termina recusada, com o motivo

  Scenario: progresso
    Then os eventos da operação trazem o andamento por guest`],
  ["API: erros", "US-003, FR-006, NFR-001, NFR-002", "api", `Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                   | status | código                |
      | a leitura sem sessão                     | 401    | session_required      |
      | a leitura de uma conexão inexistente     | 404    | connection_not_found  |
      | o detalhe de um pool inexistente         | 404    | not_found             |
      | a seleção sem critério                   | 400    | invalid_argument      |
      | o detalhe de pool sem o nome             | 400    | invalid_argument      |

  Scenario: a seleção identifica cada guest
    Then cada item traz o VMID, o nome, o tipo, o nó e o estado

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha`],
  ["Tools de grupo no MCP", "US-003, FR-007, NFR-004", "mcp", `Feature: Grupos pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_groups" e "proxmox_groups_action" aparecem e o total é 102

  Scenario: leitura
    When o cliente chama "proxmox_groups" com o recurso "pools"
    Then o resultado traz os pools como o command

  Scenario: os outros recursos
    Then "pool", "tags", "tag" e "selection" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: ações com plano por padrão", "US-003, FR-007, NFR-002, NFR-003", "mcp", `Feature: Mudar pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_groups_action" para pôr uma etiqueta
    Then o resultado é o plano e nada é enviado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a etiqueta é posta

  Scenario: as outras ações
    Then criar pool, editar o comentário, pôr e tirar membros, tirar etiqueta e ligar um grupo seguem a mesma regra

  Scenario: o plano identifica cada guest
    Then o plano de ligar um grupo traz cada guest com o VMID, o nome e o nó`],
  ["MCP: o que não existe, edições e paridade", "US-003, FR-007, NFR-001, NFR-003, NFR-004", "mcp", `Feature: Limites no MCP

  Scenario: sem desligar em grupo nem nó inteiro
    Then o MCP não desliga, não para, não reinicia e não suspende em grupo, não remove pool e não age sobre todos os guests de um nó: o que os pede é recusado com a indicação da CLI, da TUI ou da web

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de "proxmox pool", "proxmox tag", "proxmox bulk" e "proxmox node guests" nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_groups_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                     | motivo                      |
      | um recurso sem ação            | falta a ação                |
      | dry_run falso sem confirm      | falta a confirmação         |
      | a ação "shutdown"              | a ação não existe no MCP    |`],
  ["Web: pools e etiquetas", "US-003, FR-003, FR-008", "web", `Feature: Pools e etiquetas na web

  Scenario: seção
    When o operador abre a página do Proxmox
    Then a seção Grupos mostra os pools numa tabela com a coluna ID (o nome do pool), o comentário e as contagens, e as etiquetas em uso com a contagem

  Scenario: detalhe do pool
    When o operador clica na linha de um pool
    Then o painel de detalhe abre com os membros e o uso somado

  Scenario: criar e editar
    Then Novo pool e Editar abrem o formulário, e o botão de atualizar liga quando algo mudou

  Scenario: filtro por etiqueta
    When o operador clica numa etiqueta
    Then a lista de guests filtra por ela`],
  ["Web: seleção e ações em grupo", "US-003, FR-004, FR-005, FR-008, NFR-003", "web", `Feature: Ações em grupo na web

  Scenario: seleção múltipla
    When o operador marca guests na lista
    Then a barra de ações em grupo aparece com a quantidade e as ações

  Scenario: plano
    When o operador escolhe Ligar
    Then o plano lista cada guest e a operação "proxmox bulk start" é enviada com os VMIDs

  Scenario: desligar
    Then Desligar mostra o plano e pede a quantidade digitada antes de enviar "confirm-count"

  Scenario: nó inteiro
    Then a página do nó tem Ligar todas, Desligar todas e Migrar todas, as duas últimas com o nome do nó digitado

  Scenario: progresso por guest
    Then o resultado mostra cada guest com o estado em símbolo, cor e palavra`],
  ["Web: estados e proteções", "US-003, FR-008, NFR-001, NFR-002, NFR-003", "web", `Feature: Estados

  Scenario: remover pool com membros
    Then o plano recusado mostra os membros e não há como seguir

  Scenario: mover de pool
    Then pôr num pool um guest de outro pool mostra a origem e pede o toggle que envia "move"

  Scenario: a seleção mudou
    Then a recusa por quantidade diferente manda conferir o plano de novo

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura com tentar de novo, permissão negada, sem seleção, plano, plano recusado, executando com progresso por guest, falha parcial, erro do Proxmox e resultado`],
  ["TUI: tela de grupos", "US-003, FR-003, FR-009", "tui", `Feature: Grupos na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla dos grupos
    Then a tela mostra os pools com as contagens, as etiquetas em uso e os membros do pool selecionado

  Scenario: criar e editar pool
    Then os formulários seguem plano, confirmação, progresso e resultado

  Scenario: etiquetas
    Then pôr e tirar etiqueta valem para o guest selecionado ou para a seleção múltipla`],
  ["TUI: ações em grupo", "US-003, FR-004, FR-005, FR-009, NFR-003", "tui", `Feature: Ações em grupo na TUI

  Scenario: seleção múltipla
    When o operador marca guests na lista
    Then as ações em grupo agem sobre os marcados, com o plano que lista cada um

  Scenario: desligar
    Then desligar em grupo pede a quantidade digitada, e a confirmação comum não basta

  Scenario: nó inteiro
    Then desligar todas e migrar todas pedem o nome do nó digitado

  Scenario: progresso
    Then o progresso mostra cada guest com o estado

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém a seleção`],
  ["TUI: teclas, estados e paridade", "US-003, FR-009, NFR-001, NFR-002, NFR-003, NFR-004", "tui", `Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: o plano identifica cada guest
    Then o plano mostra o VMID, o nome e o nó de cada guest, com rolagem quando a lista é longa

  Scenario: quadros de referência
    Then os pools, as etiquetas, o plano de uma ação em grupo e o progresso têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");


const FR = {
  "FR-001": "`proxmox pool list` e `show`, `proxmox tag list` e `show`, `proxmox guests --tag` e `proxmox bulk plan` devem ler os pools de recursos com os membros e o uso somado, as etiquetas em uso com as regras do datacenter, e resolver a seleção de um grupo por etiqueta, pool, nó, tipo e VMIDs.",
  "FR-002": "`proxmox pool create`, `set`, `add`, `drop` e `remove` devem criar um pool, editar o comentário, pôr e tirar guests e armazenamentos, mover um guest de pool só com a opção a mais, e remover só um pool vazio, com o nome digitado.",
  "FR-003": "`proxmox tag add` e `remove` devem pôr e tirar uma etiqueta de um guest ou de uma seleção, mostrando no plano as etiquetas de antes e de depois de cada um.",
  "FR-004": "`proxmox bulk start`, `shutdown`, `stop`, `reboot` e `suspend` devem agir sobre a seleção com um limite de simultâneos, acompanhar cada tarefa, seguir depois de uma falha, e pedir a quantidade de guests digitada em tudo que não seja ligar.",
  "FR-005": "`proxmox node guests start`, `stop` e `migrate` devem ligar, desligar e migrar todos os guests de um nó, com o plano por guest e o nome do nó digitado para desligar e migrar.",
  "FR-006": "A API do serviço deve ler em `GET /api/v1/proxmox/:connection/{pools,pools/detail,tags,tags/detail,bulk/selection}`, aceitar as escritas em `POST /api/v1/operations` com o andamento por guest e descrever tudo no OpenAPI.",
  "FR-007": "O MCP deve registrar `proxmox_groups` (leitura) e `proxmox_groups_action` (pool sem remover, etiquetas e ligar um grupo, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox.",
  "FR-008": "A web deve ter a seção Grupos na página do Proxmox, a seleção múltipla com a barra de ações em grupo na lista de guests, e as ações de nó inteiro na página do nó.",
  "FR-009": "A aba Proxmox da TUI deve ter a tela de grupos e as ações em grupo sobre a seleção múltipla, cada ação com plano, confirmação, progresso por guest e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o pool, a etiqueta, o guest, o nó ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "todo plano e toda seleção identificam cada guest pelo VMID, pelo nome, pelo tipo, pelo nó e pelo estado, e dizem quantos ficaram fora e por quê.",
  "NFR-003": "nenhuma ação em grupo derruba máquinas em silêncio: desligar, parar, reiniciar e suspender pedem a quantidade digitada e recusam quando a seleção mudou; desligar e migrar um nó inteiro e remover um pool pedem o nome digitado; o MCP só liga.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de `proxmox pool`, `proxmox tag`, `proxmox bulk` e `proxmox node guests` nas quatro edições e nas quatro superfícies.",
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
  [24, "US-001", "Implementar a leitura dos pools com os membros e o uso somado, das etiquetas em uso com as regras do datacenter, e a resolução da seleção de um grupo em `shared/proxmox/groups.ts`, com o filtro por etiqueta em `proxmox guests`", ["FR-001", "NFR-001", "NFR-002"], FILES.st, 0],
  [25, "US-002", "Implementar os planos e a execução de criar, editar, pôr e tirar membros e remover pool, de pôr e tirar etiqueta, das ações em grupo com limite de simultâneos e andamento por guest, e das ações de nó inteiro, com a validação e as confirmações digitadas, em `shared/proxmox/groups.ts`", ["FR-002", "FR-003", "FR-004", "FR-005", "NFR-001", "NFR-003"], FILES.wr, 0],
  [26, "US-002", "Registrar os commands `proxmox pool`, `proxmox tag`, `proxmox bulk` e `proxmox node guests` em `shared/commands/proxmox.ts`", ["FR-001", "FR-002", "FR-003", "FR-004", "FR-005"], FILES.wr, 0],
  [27, "US-003", "Expor as rotas de leitura em `shared/service/api/routes/proxmox.ts`, aceitar as escritas em `shared/service/api/operations/catalog.ts` com o andamento por guest e descrever tudo em `shared/service/api/openapi.ts`", ["FR-006", "NFR-001", "NFR-002", "NFR-003"], FILES.api, 0],
  [28, "US-003", "Registrar as tools `proxmox_groups` e `proxmox_groups_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-007", "NFR-002", "NFR-003", "NFR-004"], FILES.mcp, 0],
  [29, "US-003", "Implementar a seção Grupos em `web/src/modules/proxmox/GroupSection.tsx`, com a listagem dos pools em `DataGrid` em largura total com a coluna ID e a linha como link que abre o painel de detalhe do pool, e as etiquetas em uso, com story e os dados em `mockup/data/proxmox.ts`", ["FR-008", "NFR-001", "NFR-002"], FILES.web, 1],
  [30, "US-003", "Implementar o formulário de criação e de edição de pool e o de membros em `web/src/modules/proxmox/PoolDialog.tsx`, a ação independente de apagar pool com o nome digitado em `PoolRemoveDialog.tsx` e o de etiquetas em `TagDialog.tsx`, com story", ["FR-008", "NFR-001", "NFR-003"], FILES.web, 1],
  [31, "US-003", "Implementar a seleção múltipla e a barra de ações em grupo na lista de guests e as ações de nó inteiro na página do nó em `web/src/modules/proxmox/BulkBar.tsx` e `BulkDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/modules/proxmox/groups-messages.ts`", ["FR-004", "FR-005", "FR-008", "NFR-003"], FILES.web, 1],
  [32, "US-003", "Implementar a tela de grupos e as ações em grupo sobre a seleção múltipla na TUI em `shared/tui/proxmox-groups.ts`, com os formulários, as confirmações digitadas e o progresso por guest, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-009", "FR-004", "FR-005", "NFR-001", "NFR-002", "NFR-003", "NFR-004"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-005", "FR-006")}, US-003, FR-005, FR-006 — Depends: ${allCode}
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
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-006 e FR-007.").replace("specs 0090 a 0094", "specs 0090 a 0107") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-27 | 8 | Estimativa inicial: pools de recursos, etiquetas e ações em grupo com andamento por guest e confirmações digitadas, mais as ações de nó inteiro; seleção múltipla nova na lista de guests da web e da TUI, sem tabela nova. |\n",
].join("");
fs.writeFileSync(out, spec);
