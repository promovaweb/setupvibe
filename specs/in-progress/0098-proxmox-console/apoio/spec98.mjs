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
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");


const FR = {
  "FR-001": "`proxmox guest console <vmid> --link` e `proxmox node console <nó> --link` devem mostrar o endereço do console na interface do Proxmox (noVNC para VM, xterm.js para contêiner e para o shell do nó), sem segredo no endereço, e o detalhe do guest e a lista de nós passam a trazer `console`: o tipo, se há console de texto, o motivo quando não há, o endereço e o command de terminal.",
  "FR-002": "`proxmox guest console <vmid>` deve ligar o terminal ao console de texto da máquina pela API: contêiner, ou VM com porta serial. Pede a sessão em `termproxy`, abre o WebSocket com a credencial da conexão, autentica com o tíquete, repassa teclas, saída e tamanho da janela, mantém a sessão viva e encerra com Ctrl+], devolvendo o terminal ao modo normal.",
  "FR-003": "Na conexão local, `proxmox guest console <vmid>` deve executar `qm terminal` ou `pct console` ligado ao terminal, e `proxmox node console <nó>` deve abrir o shell de um nó pela API (`termproxy` do nó); na conexão local ele diz que o terminal já está no nó.",
  "FR-004": "A API do serviço deve trazer `console` no detalhe do guest e em cada nó, descrever os campos no OpenAPI e recusar os dois commands em `POST /api/v1/operations`, porque pedem um terminal.",
  "FR-005": "O MCP deve registrar `proxmox_console` (leitura do endereço e do command, por `vmid` ou por `node`), por stdio e HTTP, nas quatro edições com Proxmox, sem nenhuma ação que abra sessão.",
  "FR-006": "A web deve oferecer Abrir console no detalhe do guest e Abrir shell em cada nó online, como links para a interface do Proxmox em outra aba, e mostrar o command de terminal com o botão de copiar.",
  "FR-007": "A aba Proxmox da TUI deve abrir o console de texto da máquina selecionada e o shell do nó em foco, cedendo o terminal à sessão e voltando à mesma tela, e mostrar o endereço do console gráfico quando não há console de texto.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma sessão aberta quando a máquina não existe, está desligada, é modelo ou não tem console de texto, quando o nó não existe ou está offline e quando a entrada não é um terminal; o terminal sempre volta ao modo normal.",
  "NFR-002": "o tíquete e a credencial da sessão nunca aparecem em saída, registro, erro, histórico de operações, resposta da API ou resultado do MCP, e o endereço do console não leva segredo; API, MCP e web não abrem sessão.",
  "NFR-003": "paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies, com a sessão marcada como de terminal.",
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
  [22, "US-001", "Implementar o endereço do console, o tipo de console de cada máquina e `console` no detalhe do guest e nos nós em `shared/proxmox/console.ts` e `shared/proxmox/resources.ts`", ["FR-001", "NFR-001", "NFR-002"], FILES.con, 0],
  [23, "US-002", "Implementar a sessão de texto pela API (pedido em `termproxy`, WebSocket, autenticação, protocolo, tecla de saída e modo do terminal) e a execução local de `qm terminal` e `pct console` em `shared/proxmox/console.ts`", ["FR-002", "FR-003", "NFR-001", "NFR-002"], FILES.att, 0],
  [24, "US-002", "Registrar os commands `proxmox guest console` e `proxmox node console` em `shared/commands/proxmox.ts`, com `--connection`, `--link` e `--json` só com `--link`", ["FR-001", "FR-002", "FR-003"], FILES.att, 0],
  [25, "US-003", "Expor `console` no esquema do guest e dos nós em `shared/service/api/routes/proxmox.ts`, marcar os dois commands como de terminal em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-004", "NFR-001", "NFR-002"], FILES.api, 0],
  [26, "US-003", "Registrar a tool `proxmox_console` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-005", "NFR-002", "NFR-003"], FILES.mcp, 0],
  [27, "US-003", "Implementar a consulta do console, com o link e o command de terminal, em `web/src/modules/proxmox/ConsoleAccess.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-006", "NFR-002"], FILES.web, 1],
  [28, "US-003", "Ligar o console em `web/src/modules/proxmox/GuestDetailPage.tsx` e o shell do nó em `web/src/modules/proxmox/ProxmoxPage.tsx`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/modules/proxmox/console-messages.ts`", ["FR-006", "NFR-001"], FILES.web, 1],
  [29, "US-003", "Implementar o console na TUI em `shared/tui/proxmox-console.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-007", "NFR-001", "NFR-003"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T030 [DOC] [US-003] Documentar os commands, a tool, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-004", "FR-005")}, US-003, FR-004, FR-005 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T031 [TEST] [US-003] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-003")}, US-003, NFR-003 — Depends: T030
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
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-004 e FR-005.").replace("specs 0090 a 0094", "specs 0090 a 0097") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-26 | 7 | Estimativa inicial: console de texto por WebSocket e no próprio nó, com o endereço do console nas cinco superfícies, sem tabela nova. |\n",
].join("");
fs.writeFileSync(out, spec);
