// Gera a spec 0106 do SetupVibe (Proxmox: administração do nó) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  st: "shared/tests/proxmox-node.test.ts",
  wr: "shared/tests/proxmox-node-write.test.ts",
  api: "shared/tests/proxmox-node-api.test.ts",
  mcp: "shared/tests/proxmox-node-mcp.test.ts",
  web: "web/tests/modules/proxmox-node.test.tsx",
  tui: "shared/tests/tui-proxmox-node.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Ler o estado detalhado de um nó", "US-001, FR-001", "st", `Feature: Estado do nó

  Scenario: resumo
    When o operador roda "proxmox node show pve1 --json"
    Then a saída traz a versão do Proxmox, o kernel, o processador, a carga, a memória, a troca, o disco raiz, o tempo ligado e se há reinício pendente por kernel novo

  Scenario: assinatura e repositórios
    Then a saída traz o estado da assinatura e os repositórios de pacotes, com o aviso de repositório de empresa sem assinatura

  Scenario: DNS, hora e certificados
    When o operador roda "proxmox node dns show pve1", "proxmox node time show pve1" e "proxmox node certificate list pve1"
    Then cada saída traz os servidores e o domínio de busca, o fuso e a hora do nó, e os certificados com emissor, nomes, validade e dias que faltam`],
  ["Listar os serviços e as atualizações", "US-001, FR-001", "st", `Feature: Serviços e pacotes

  Scenario: serviços
    When o operador roda "proxmox node service list pve1 --json"
    Then a saída traz cada serviço com o nome, a descrição, o estado, se sobe no boot e se é essencial para a conexão

  Scenario: atualizações pendentes
    When o operador roda "proxmox node update list pve1 --json"
    Then a saída traz cada pacote com a versão instalada, a nova, a origem e se pede reinício

  Scenario: notas de um pacote
    When o operador roda "proxmox node update changelog pve-manager --node pve1"
    Then a saída traz as notas da versão nova

  Scenario: nada pendente
    Then a saída diz que o nó está em dia e quando a lista foi atualizada`],
  ["Ler os registros e as tarefas do nó", "US-001, FR-001, NFR-002", "st", `Feature: Registros e tarefas

  Scenario: últimas linhas
    When o operador roda "proxmox node log pve1 --lines 50"
    Then a saída traz as 50 últimas linhas do registro do sistema, com segredos mascarados

  Scenario: filtro por tempo e serviço
    When o operador passa "--since 1h" e "--service pveproxy"
    Then só as linhas desse período e desse serviço aparecem

  Scenario: tarefas
    When o operador roda "proxmox node task list pve1 --errors --limit 20 --json"
    Then a saída traz as tarefas com falha, com o tipo, o alvo, o usuário, o início, a duração e o estado

  Scenario: uma tarefa
    When o operador roda "proxmox node task show <UPID>"
    Then a saída traz o estado e as últimas linhas do registro da tarefa`],
  ["Leitura que falha", "US-001, FR-001, NFR-001", "st", `Feature: Erros de leitura

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                              | motivo                              |
      | proxmox node show nada                               | o nó não existe, com os que existem |
      | proxmox node update changelog nada --node pve1       | o pacote não está na lista          |
      | proxmox node log pve1 --lines 0                      | o número de linhas é inválido       |
      | proxmox node log pve1 --since ontem                  | o período é inválido                |
      | proxmox node task show abc                           | o identificador é inválido          |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then o command diz que o nó não responde, sem travar`],
  ["Iniciar, reiniciar e recarregar um serviço", "US-002, FR-002", "wr", `Feature: Serviços

  Scenario: plano
    When o operador roda "proxmox node service restart chrony --node pve1 --dry-run"
    Then o plano mostra o serviço, o estado atual e o que acontece, e nada é enviado

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/services/chrony/restart
    And o command acompanha a tarefa do Proxmox até o fim

  Scenario Outline: as outras ações
    When o operador roda "proxmox node service <ação> chrony --node pve1 --yes"
    Then a requisição é POST /nodes/pve1/services/chrony/<ação>

    Examples:
      | ação   |
      | start  |
      | stop   |
      | reload |

  Scenario: já no estado pedido
    Then iniciar um serviço que já roda diz isso e não envia nada`],
  ["Serviços essenciais para a conexão", "US-002, FR-002, NFR-003", "wr", `Feature: Serviços essenciais

  Scenario: parar é recusado
    When o operador roda "proxmox node service stop pveproxy --node pve1 --yes"
    Then o command recusa: parar esse serviço derruba a própria conexão, e o caminho é o console do nó

  Scenario: reiniciar pede a opção a mais
    When o operador roda "proxmox node service restart pveproxy --node pve1 --yes"
    Then o command recusa e pede "--allow-essential"

  Scenario: reiniciar com a opção
    When o operador passa "--allow-essential"
    Then a requisição é enviada, e o plano avisa que a conexão pode cair por alguns segundos

  Scenario: lista dos essenciais
    Then pveproxy, pvedaemon, pve-cluster, corosync e sshd são tratados como essenciais`],
  ["Atualizar a lista de pacotes e o guia de instalação", "US-002, FR-003", "wr", `Feature: Atualizações

  Scenario: atualizar a lista
    When o operador roda "proxmox node update refresh pve1 --yes"
    Then a requisição é POST /nodes/pve1/apt/update
    And o command acompanha a tarefa e mostra quantos pacotes ficaram pendentes

  Scenario: guia de instalação
    When o operador roda "proxmox node update plan pve1"
    Then a saída traz os pacotes, se há kernel novo, as máquinas ligadas no nó e o comando para rodar no console do nó

  Scenario: o guia nunca instala
    Then nenhuma requisição de escrita é enviada, com qualquer opção

  Scenario: repositório de empresa sem assinatura
    Then o guia avisa que a atualização da lista vai falhar nesse repositório e mostra como trocar`],
  ["Mudar o DNS, a hora e o fuso", "US-002, FR-003", "wr", `Feature: DNS e hora

  Scenario: plano do DNS
    When o operador roda "proxmox node dns set pve1 --server 1.1.1.1 --server 9.9.9.9 --search casa.lan --dry-run"
    Then o plano mostra o atual e o novo de cada campo

  Scenario: execução do DNS
    When o operador confirma com "--yes"
    Then a requisição é PUT /nodes/pve1/dns com dns1 "1.1.1.1", dns2 "9.9.9.9" e search "casa.lan"

  Scenario: só os servidores mudam
    Then o pedido leva a lista inteira de servidores e o domínio de busca atual, porque o Proxmox apaga o que for omitido

  Scenario: fuso
    When o operador roda "proxmox node time set pve1 --timezone America/Sao_Paulo --yes"
    Then a requisição é PUT /nodes/pve1/time com timezone "America/Sao_Paulo"

  Scenario: nada mudou
    Then um pedido igual ao estado atual diz isso e não envia nada`],
  ["Reiniciar e desligar o nó", "US-002, FR-004, NFR-003", "wr", `Feature: Energia do nó

  Scenario: plano
    When o operador roda "proxmox node power reboot pve1 --dry-run"
    Then o plano mostra as máquinas e os contêineres ligados no nó, o que o Proxmox faz com eles, o estado do quórum e se a conexão passa por esse nó

  Scenario: execução
    When o operador confirma com "--confirm-name pve1"
    Then a requisição é POST /nodes/pve1/status com command "reboot"

  Scenario: desligar
    When o operador roda "proxmox node power shutdown pve1 --confirm-name pve1"
    Then a requisição leva command "shutdown"

  Scenario: sem o nome digitado
    When o operador passa só "--yes"
    Then o command recusa e pede "--confirm-name pve1"`],
  ["Energia: quórum e o nó da conexão", "US-002, FR-004, NFR-003", "wr", `Feature: Proteções de energia

  Scenario: perda de quórum
    Given um cluster de três nós com um já fora
    When o operador pede o reinício de outro
    Then o command recusa: o cluster ficaria sem quórum, e só segue com "--allow-quorum-loss"

  Scenario: nó da conexão
    Given a conexão aponta para o próprio nó
    Then o plano avisa que a conexão cai

  Scenario: sem tarefa para acompanhar
    Then o resultado diz que o pedido foi enviado e que o Proxmox não devolve tarefa para a energia, em qualquer nó

  Scenario: conexão local
    Then o plano avisa que a máquina onde o SetupVibe roda vai reiniciar

  Scenario: nó sem máquinas ligadas
    Then o plano diz que nenhuma máquina está ligada`],
  ["Valores recusados antes de enviar", "US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003", "wr", `Feature: Validação

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "proxmox node <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita é enviada

    Examples:
      | opções                                              | motivo                                |
      | service restart nada --node pve1                    | o serviço não existe                  |
      | service restart chrony --node nada                  | o nó não existe                       |
      | dns set pve1 --server 999.1.1.1                     | o endereço é inválido                 |
      | dns set pve1 --server 1.1.1.1 --server 2.2.2.2 --server 3.3.3.3 --server 4.4.4.4 | são no máximo três servidores |
      | dns set pve1 --search "casa lan"                    | o domínio é inválido                  |
      | dns set pve1                                        | nada para mudar                       |
      | time set pve1 --timezone Marte/Olimpo               | o fuso não existe                     |
      | power reboot pve1 --confirm-name pve2               | o nome não bate                       |
      | power hibernate pve1                                | a ação não existe                     |

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados`],
  ["Nó pela API do serviço", "US-003, FR-005", "api", `Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/nodes/pve1/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota              |
      | status            |
      | services          |
      | updates           |
      | updates/changelog |
      | dns               |
      | time              |
      | certificates      |
      | log               |
      | tasks             |
      | tasks/detail      |

  Scenario: filtros
    Then "lines", "since", "service", "errors" e "limit" valem na consulta como nas opções dos commands

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Operações do nó pela API", "US-003, FR-005, NFR-003", "api", `Feature: Mudar pela API

  Scenario: operações aceitas
    When o cliente envia as operações de serviço, de atualizar a lista, de DNS, de fuso e de energia
    Then elas entram na fila como as outras do Proxmox

  Scenario: plano
    When o cliente envia uma operação com dry_run
    Then a resposta traz o plano e nada muda

  Scenario: energia sem o nome
    When o cliente envia "proxmox node power reboot" sem "confirm-name"
    Then a operação termina recusada, com o motivo

  Scenario: serviço essencial
    Then parar um serviço essencial termina recusado, com qualquer campo`],
  ["API: erros e registros", "US-003, FR-005, NFR-001, NFR-002", "api", `Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                   | status | código                |
      | a leitura sem sessão                     | 401    | session_required      |
      | a leitura de uma conexão inexistente     | 404    | connection_not_found  |
      | a leitura de um nó inexistente           | 404    | not_found             |
      | o registro com linhas acima do limite    | 400    | invalid_argument      |
      | o detalhe de tarefa sem o identificador  | 400    | invalid_argument      |

  Scenario: registros mascarados
    Then as linhas do registro e das tarefas saem com segredos mascarados e com limite de linhas

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha`],
  ["Tools do nó no MCP", "US-003, FR-006, NFR-004", "mcp", `Feature: Nó pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_node" e "proxmox_node_action" aparecem e o total é 99

  Scenario: leitura
    When o cliente chama "proxmox_node" com o recurso "status"
    Then o resultado traz o estado do nó como o command

  Scenario: os outros recursos
    Then "services", "updates", "changelog", "dns", "time", "certificates", "log", "tasks" e "task" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: ações com plano por padrão e registros limitados", "US-003, FR-006, NFR-002, NFR-003", "mcp", `Feature: Mudar pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_node_action" para reiniciar um serviço
    Then o resultado é o plano e nada é enviado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then o serviço é reiniciado

  Scenario: as outras ações
    Then atualizar a lista de pacotes, mudar o DNS e mudar o fuso seguem a mesma regra

  Scenario: registros
    Then o recurso "log" devolve as últimas linhas, com filtro de tempo, limite de linhas e segredos mascarados`],
  ["MCP: o que não existe, edições e paridade", "US-003, FR-006, NFR-001, NFR-003, NFR-004", "mcp", `Feature: Limites no MCP

  Scenario: sem energia nem serviço essencial
    Then o MCP não reinicia nem desliga o nó e não mexe em serviço essencial: o que os pede é recusado com a indicação da CLI, da TUI ou da web

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de "proxmox node" nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_node_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                     | motivo                    |
      | um recurso sem ação            | falta a ação              |
      | dry_run falso sem confirm      | falta a confirmação       |
      | o recurso "power"              | o recurso não existe no MCP |`],
  ["Web: página do nó", "US-003, FR-007", "web", `Feature: Página do nó

  Scenario: abrir
    When o operador clica num nó em /proxmox
    Then a página do nó abre com o resumo: versão, kernel, medidores de processador, memória, troca e disco, tempo ligado, assinatura e reinício pendente

  Scenario: serviços
    Then a aba Serviços mostra a tabela com a coluna ID (o nome do serviço), a descrição, o estado e se é essencial

  Scenario: atualizações
    Then a aba Atualizações mostra os pacotes pendentes, quando a lista foi atualizada e o guia de instalação com o comando do nó

  Scenario: registros e tarefas
    Then a aba Registros mostra as últimas linhas com filtro, e a aba Tarefas mostra a tabela com a linha como link para o detalhe e o registro da tarefa`],
  ["Web: serviços, DNS, hora e energia", "US-003, FR-004, FR-007, NFR-003", "web", `Feature: Mudar pela web

  Scenario: ação de serviço
    When o operador reinicia um serviço
    Then o plano aparece e a operação "proxmox node service restart" é enviada

  Scenario: serviço essencial
    Then parar um serviço essencial fica desligado com o motivo, e reiniciar pede o toggle que envia "allow-essential"

  Scenario: DNS e fuso
    Then os formulários mostram o valor atual, o botão de atualizar liga quando algo mudou, e a operação leva só o que mudou

  Scenario: energia
    Then Reiniciar e Desligar mostram as máquinas ligadas e pedem o nome do nó digitado antes de enviar "confirm-name"`],
  ["Web: estados e proteções", "US-003, FR-004, FR-007, NFR-001, NFR-002, NFR-003", "web", `Feature: Estados

  Scenario: perda de quórum
    Then o plano recusado mostra o motivo e o toggle que envia "allow-quorum-loss", com o aviso

  Scenario: certificado perto de vencer
    Then o certificado com menos de 30 dias vem marcado com símbolo, cor e palavra

  Scenario: registros
    Then as linhas saem mascaradas, em fonte mono, com rolagem na própria caixa e sem atualizar sozinhas quando o operador rolou para cima

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó offline, nó em dia, plano, plano recusado, executando, conexão perdida depois de reiniciar, erro do Proxmox e resultado`],
  ["TUI: tela do nó", "US-003, FR-008", "tui", `Feature: Nó na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do nó
    Then a tela mostra o resumo com medidores, e as partes de serviços, atualizações, rede e hora, certificados, registros e tarefas

  Scenario: serviços
    Then a lista de serviços traz o estado com símbolo, cor e palavra, e a marca de essencial

  Scenario: registros e tarefas
    Then os registros mostram as últimas linhas com filtro, e a tarefa selecionada mostra o registro dela`],
  ["TUI: serviços, DNS, hora e energia", "US-003, FR-004, FR-008, NFR-003", "tui", `Feature: Mudar pela TUI

  Scenario: ação de serviço
    When o operador reinicia um serviço
    Then a ação segue plano, confirmação, progresso e resultado

  Scenario: energia
    Then reiniciar e desligar pedem o nome do nó digitado, e a confirmação comum não basta

  Scenario: serviço essencial
    Then parar um serviço essencial aparece desligado com o motivo

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido`],
  ["TUI: teclas, estados e paridade", "US-003, FR-008, NFR-001, NFR-002, NFR-003, NFR-004", "tui", `Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: registros mascarados
    Then as linhas dos registros saem com segredos mascarados

  Scenario: quadros de referência
    Then o resumo do nó, os serviços, as atualizações e as tarefas têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");


const FR = {
  "FR-001": "`proxmox node show`, `service list`, `update list` e `changelog`, `dns show`, `time show`, `certificate list`, `log`, `task list` e `task show` devem ler o estado detalhado do nó, a assinatura e os repositórios, os serviços, as atualizações pendentes com as notas, o DNS, a hora, os certificados com a validade, os registros do sistema e as tarefas com o registro de cada uma.",
  "FR-002": "`proxmox node service start`, `stop`, `restart` e `reload` devem agir sobre um serviço do nó, com plano, a recusa de parar um serviço essencial para a conexão e a opção a mais para reiniciá-lo.",
  "FR-003": "`proxmox node update refresh` e `plan`, `dns set` e `time set` devem atualizar a lista de pacotes, mostrar o guia de instalação sem instalar nada, e mudar o DNS e o fuso com o valor atual e o novo no plano.",
  "FR-004": "`proxmox node power reboot` e `shutdown` devem reiniciar e desligar o nó com o nome digitado, mostrando as máquinas ligadas, o quórum e se a conexão passa pelo nó, e recusar a perda de quórum sem a opção a mais.",
  "FR-005": "A API do serviço deve ler em `GET /api/v1/proxmox/:connection/nodes/:node/{status,services,updates,updates/changelog,dns,time,certificates,log,tasks,tasks/detail}`, aceitar as escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_node` (leitura, com os registros como últimas linhas com filtro de tempo) e `proxmox_node_action` (serviço não essencial, atualizar a lista, DNS e fuso, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox, sem energia nem serviço essencial.",
  "FR-007": "A web deve ter a página do nó, com o resumo, os serviços, as atualizações, a rede e a hora, os certificados, os registros e as tarefas, e as ações de serviço, de DNS, de fuso e de energia.",
  "FR-008": "A aba Proxmox da TUI deve ter a tela do nó com as mesmas partes e ações, cada ação com plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o nó, o serviço, o pacote ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "os registros do sistema e das tarefas saem com segredos mascarados e com limite de linhas em toda superfície; no MCP vêm como últimas linhas com filtro de tempo, nunca como fluxo.",
  "NFR-003": "nenhuma ação derruba a conexão ou o cluster em silêncio: parar um serviço essencial é recusado, reiniciá-lo e perder o quórum pedem a opção a mais, a energia pede o nome do nó digitado, e o MCP não tem energia nem serviço essencial.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de `proxmox node` nas quatro edições e nas quatro superfícies.",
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
  [24, "US-001", "Implementar a leitura do estado do nó, da assinatura e dos repositórios, dos serviços com a marca de essencial, das atualizações com as notas, do DNS, da hora, dos certificados, dos registros mascarados e das tarefas em `shared/proxmox/node.ts`", ["FR-001", "NFR-001", "NFR-002"], FILES.st, 0],
  [25, "US-002", "Implementar os planos e a execução das ações de serviço, de atualizar a lista, do guia de instalação, do DNS, do fuso e da energia, com a validação e as proteções de serviço essencial, de quórum e de nome digitado, em `shared/proxmox/node.ts`", ["FR-002", "FR-003", "FR-004", "NFR-001", "NFR-003"], FILES.wr, 0],
  [26, "US-002", "Registrar os commands de `proxmox node` (`show`, `service`, `update`, `dns`, `time`, `certificate`, `log`, `task` e `power`) em `shared/commands/proxmox.ts`", ["FR-001", "FR-002", "FR-003", "FR-004"], FILES.wr, 0],
  [27, "US-003", "Expor as rotas de leitura do nó em `shared/service/api/routes/proxmox.ts`, aceitar as escritas em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-005", "NFR-001", "NFR-002", "NFR-003"], FILES.api, 0],
  [28, "US-003", "Registrar as tools `proxmox_node` e `proxmox_node_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-006", "NFR-002", "NFR-003", "NFR-004"], FILES.mcp, 0],
  [29, "US-003", "Implementar a página do nó com o resumo em medidores, a listagem dos serviços em `DataGrid` em largura total com a coluna ID, as atualizações, os certificados, os registros e a tabela de tarefas com a linha como link que abre o painel de detalhe da tarefa, em `web/src/modules/proxmox/NodePage.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-007", "NFR-001", "NFR-002"], FILES.web, 1],
  [30, "US-003", "Implementar os formulários de edição do DNS e do fuso e as ações de serviço e de atualizar a lista em `web/src/modules/proxmox/NodeNetworkDialog.tsx` e `NodeServiceDialog.tsx`, com story", ["FR-007", "NFR-001", "NFR-003"], FILES.web, 1],
  [31, "US-003", "Implementar as ações de reiniciar e desligar o nó com o nome digitado em `web/src/modules/proxmox/NodePowerDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/node-messages.ts` e a rota em `web/src/app/App.tsx`", ["FR-004", "FR-007", "NFR-003"], FILES.web, 1],
  [32, "US-003", "Implementar a tela do nó na TUI em `shared/tui/proxmox-node.ts`, com o resumo, as partes, os formulários e a confirmação digitada, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-008", "NFR-001", "NFR-002", "NFR-003", "NFR-004"], FILES.tui, 1],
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
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-005 e FR-006.").replace("specs 0090 a 0094", "specs 0090 a 0105") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-27 | 8 | Estimativa inicial: estado do nó, serviços, atualizações, DNS e hora, certificados, registros, tarefas e energia, com proteções contra derrubar a conexão e o cluster, uma página nova na web e uma tela na TUI, sem tabela nova. |\n",
].join("");
fs.writeFileSync(out, spec);
