// Gera a spec 0107 do SetupVibe (Proxmox: histórico de uso e gráficos) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  st: "shared/tests/proxmox-metrics.test.ts",
  wr: "shared/tests/proxmox-metrics-analysis.test.ts",
  api: "shared/tests/proxmox-metrics-api.test.ts",
  mcp: "shared/tests/proxmox-metrics-mcp.test.ts",
  web: "web/tests/modules/proxmox-metrics.test.tsx",
  tui: "shared/tests/tui-proxmox-metrics.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Ler o histórico de um nó", "US-001, FR-001", "st", `Feature: Histórico do nó

  Scenario: série do dia
    When o operador roda "proxmox metrics node pve1 --timeframe day --json"
    Then a saída traz os pontos com a hora e as métricas de processador, espera de disco, carga, memória, troca, disco raiz e rede de entrada e de saída

  Scenario: unidades
    Then cada métrica vem com a unidade (fração, bytes ou bytes por segundo) e o total quando existe, como a memória total

  Scenario: uma métrica só
    When o operador passa "--metric cpu"
    Then só a métrica pedida aparece

  Scenario: saída para pessoas
    When o operador roda sem "--json"
    Then a saída traz um gráfico de barras em texto e o resumo de cada métrica`],
  ["Ler o histórico de uma máquina e de um armazenamento", "US-001, FR-001", "st", `Feature: Histórico de guest e de armazenamento

  Scenario: máquina virtual
    When o operador roda "proxmox metrics guest 100 --timeframe hour --json"
    Then a saída traz processador, memória, rede e leitura e escrita de disco da VM 100

  Scenario: contêiner
    When o operador roda "proxmox metrics guest 101"
    Then a leitura usa a rota do contêiner, sem o operador dizer o tipo

  Scenario: armazenamento
    When o operador roda "proxmox metrics storage local-lvm --node pve1 --timeframe week --json"
    Then a saída traz o espaço usado e o total ao longo do período

  Scenario: guest desligado
    Then a série vem com os trechos sem dado marcados, sem erro`],
  ["Períodos, consolidação e quantidade de pontos", "US-001, FR-001, NFR-002", "st", `Feature: Período e pontos

  Scenario Outline: período
    When o operador passa "--timeframe <período>"
    Then a requisição leva timeframe "<período>"

    Examples:
      | período |
      | hour    |
      | day     |
      | week    |
      | month   |
      | year    |

  Scenario: consolidação
    When o operador passa "--cf max"
    Then a requisição leva cf "MAX", e o padrão é "AVERAGE"

  Scenario: redução de pontos
    When o operador passa "--points 30"
    Then a série sai com no máximo 30 pontos, cada um a média (ou o máximo, com "--cf max") do trecho que representa

  Scenario: limite
    Then o padrão é 70 pontos e o máximo é 500`],
  ["Leitura que falha", "US-001, FR-001, NFR-001", "st", `Feature: Erros de leitura

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                              | motivo                              |
      | proxmox metrics node nada                            | o nó não existe, com os que existem |
      | proxmox metrics guest 999                            | o guest não existe                  |
      | proxmox metrics storage nada --node pve1             | o armazenamento não existe          |
      | proxmox metrics node pve1 --timeframe decade         | o período é inválido                |
      | proxmox metrics node pve1 --metric nada              | a métrica não existe, com as que existem |
      | proxmox metrics node pve1 --points 0                 | a quantidade de pontos é inválida   |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then o command diz que o nó não responde, sem travar`],
  ["Resumo de cada série", "US-001, FR-002", "wr", `Feature: Resumo

  Scenario: números do período
    When o operador roda "proxmox metrics node pve1 --timeframe day --json"
    Then cada métrica traz o mínimo, a média, o máximo, o último valor e quando o máximo aconteceu

  Scenario: fração do total
    Then a memória e o disco trazem também a porcentagem do total

  Scenario: taxa
    Then a rede e o disco de um guest trazem a taxa média e o total transferido no período`],
  ["Tendência", "US-001, FR-002", "wr", `Feature: Tendência

  Scenario: subindo
    Given uma série que cresce de forma constante
    Then a tendência é "rising", com a variação por dia

  Scenario: caindo
    Then a tendência é "falling"

  Scenario: estável
    Given uma série que oscila dentro de uma faixa pequena
    Then a tendência é "stable"

  Scenario: poucos pontos
    Given menos de quatro pontos com dado
    Then a tendência é "unknown"`],
  ["Lacunas e série vazia", "US-001, FR-002, NFR-001", "wr", `Feature: Lacunas

  Scenario: pontos sem dado
    Given uma série com trechos nulos
    Then o resumo ignora os nulos e informa a cobertura do período em porcentagem

  Scenario: série vazia
    Given nenhum ponto com dado
    Then o resumo vem nulo, com o motivo, e o command termina com sucesso

  Scenario: valores fora da faixa
    Given um valor negativo ou não numérico
    Then o ponto é tratado como sem dado`],
  ["Maiores consumidores", "US-002, FR-003", "wr", `Feature: Maiores consumidores

  Scenario: por processador
    When o operador roda "proxmox metrics top --metric cpu --timeframe day --json"
    Then a saída traz os guests ordenados pela média de processador no período, com o VMID, o nome, o nó, a média e o máximo

  Scenario: por memória
    When o operador passa "--metric memory"
    Then a ordem segue a média de memória usada

  Scenario: limite
    When o operador passa "--limit 5"
    Then só os cinco primeiros aparecem, e o padrão é 10`],
  ["Maiores consumidores: filtros e ordem", "US-002, FR-003", "wr", `Feature: Filtros dos consumidores

  Scenario: um nó
    When o operador passa "--node pve1"
    Then só os guests desse nó entram

  Scenario: pelo máximo
    When o operador passa "--by max"
    Then a ordem segue o máximo do período

  Scenario: rede e disco
    When o operador passa "--metric network" ou "--metric disk-io"
    Then a ordem segue a soma de entrada e saída, ou de leitura e escrita

  Scenario: guest sem dado
    Then um guest sem dado no período fica fora da lista e conta num aviso

  Scenario: leituras em quantidade limitada
    Then as leituras por guest têm um teto de simultâneas e um teto de guests, com aviso quando o teto corta`],
  ["Previsão de quando um armazenamento enche", "US-002, FR-004", "wr", `Feature: Previsão

  Scenario: armazenamento que cresce
    When o operador roda "proxmox metrics forecast --json"
    Then cada armazenamento traz o uso atual, o crescimento por dia e a estimativa de dias até encher

  Scenario: estável ou caindo
    Then a estimativa vem nula, com o estado "stable" ou "shrinking"

  Scenario: pouco histórico
    Given menos de uma semana de dados
    Then a estimativa vem nula, com o estado "insufficient"

  Scenario: ordem
    Then a lista vem do que enche antes para o que enche depois

  Scenario: limiar
    When o operador passa "--threshold 90"
    Then a estimativa é de dias até 90%, e o padrão é 100%`],
  ["Valores recusados e nenhuma escrita", "US-002, FR-003, FR-004, NFR-001, NFR-003", "wr", `Feature: Validação

  Scenario Outline: pedido recusado
    When o operador roda "proxmox metrics <opções>"
    Then o command falha com <motivo>

    Examples:
      | opções                              | motivo                          |
      | top --metric nada                   | a métrica não existe            |
      | top --limit 0                       | o limite é inválido             |
      | top --by mediana                    | a ordem não existe              |
      | forecast --threshold 0              | o limiar é inválido             |
      | forecast --threshold 101            | o limiar é inválido             |
      | forecast --storage nada             | o armazenamento não existe      |

  Scenario: só leitura
    Then nenhum command de "proxmox metrics" envia requisição de escrita, e nenhum tem "--yes" nem "--dry-run"

  Scenario: a previsão é estimativa
    Then a saída diz que a estimativa vem de uma linha reta sobre o histórico e pode errar`],
  ["Histórico pela API do serviço", "US-003, FR-005", "api", `Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/metrics/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota     |
      | node     |
      | guest    |
      | storage  |
      | top      |
      | forecast |

  Scenario: parâmetros
    Then "node", "vmid", "storage", "timeframe", "cf", "metric", "points", "by", "limit" e "threshold" valem na consulta como nas opções dos commands

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["API: só leitura", "US-003, FR-005, NFR-003", "api", `Feature: Só leitura na API

  Scenario: sem operação
    Then nenhum command de "proxmox metrics" existe no catálogo de operações

  Scenario: método
    When o cliente envia POST a uma rota de métricas
    Then a resposta é 405 ou 404, como as outras rotas de leitura do projeto

  Scenario: nenhuma escrita no Proxmox
    Then as leituras só fazem requisições GET ao Proxmox`],
  ["API: erros e limites", "US-003, FR-005, NFR-001, NFR-002", "api", `Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                   | status | código                |
      | a leitura sem sessão                     | 401    | session_required      |
      | a leitura de uma conexão inexistente     | 404    | connection_not_found  |
      | a leitura de um nó inexistente           | 404    | not_found             |
      | um período inválido                      | 400    | invalid_argument      |
      | pontos acima do limite                   | 400    | invalid_argument      |
      | a leitura de guest sem o vmid            | 400    | invalid_argument      |

  Scenario: tamanho
    Then a resposta nunca passa de 500 pontos por métrica

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha`],
  ["Tool do histórico no MCP", "US-003, FR-006, NFR-004", "mcp", `Feature: Histórico pelo MCP

  Scenario: tool registrada
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_metrics" aparece e o total é 100

  Scenario: leitura
    When o cliente chama "proxmox_metrics" com o recurso "node"
    Then o resultado traz o resumo de cada métrica como o command

  Scenario: os outros recursos
    Then "guest", "storage", "top" e "forecast" respondem como os commands

  Scenario: stdio e HTTP
    Then a tool responde igual por stdio e por HTTP`],
  ["MCP: resumo primeiro e pontos limitados", "US-003, FR-006, NFR-002, NFR-003", "mcp", `Feature: Volume no MCP

  Scenario: resumo por padrão
    When o cliente chama sem pedir os pontos
    Then o resultado traz só o resumo e a tendência de cada métrica

  Scenario: pontos sob pedido
    When o cliente passa "points" com um número
    Then a série vem com no máximo esse número de pontos, e nunca mais de 120

  Scenario: é leitura
    Then a tool é marcada como leitura e não tem "dry_run" nem "confirm"`],
  ["MCP: limites, edições e paridade", "US-003, FR-006, NFR-001, NFR-003, NFR-004", "mcp", `Feature: Limites no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then a tool não aparece

  Scenario: paridade
    Then o teste de paridade tem os commands de "proxmox metrics" nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_metrics" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                      | motivo                    |
      | um recurso que não existe       | o recurso não existe      |
      | "guest" sem o vmid              | falta o vmid              |
      | "points" acima de 120           | o limite de pontos        |
      | um campo que não vale no recurso | o campo não vale          |`],
  ["Web: gráficos na página do nó", "US-003, FR-007", "web", `Feature: Histórico do nó na web

  Scenario: aba
    When o operador abre a aba Histórico da página do nó
    Then os gráficos de processador, memória, rede e carga aparecem, cada um com o mínimo, a média, o máximo e o último valor

  Scenario: período
    When o operador troca o período
    Then os gráficos leem de novo com o período escolhido, e a escolha fica na URL

  Scenario: maiores consumidores
    Then a aba mostra a tabela dos maiores consumidores do nó, com a coluna ID (o VMID) e a linha como link para o detalhe do guest

  Scenario: valor no ponto
    Then cada gráfico tem uma tabela equivalente dos valores, alcançável por teclado e por leitor de tela`],
  ["Web: guest, armazenamento e previsão", "US-003, FR-004, FR-007", "web", `Feature: Histórico de guest e de armazenamento na web

  Scenario: guest
    When o operador abre o detalhe de uma máquina
    Then o histórico de processador, memória, rede e disco aparece com o seletor de período

  Scenario: armazenamento
    Then a seção de armazenamento mostra o uso ao longo do tempo de cada armazenamento

  Scenario: previsão
    Then cada armazenamento que cresce mostra os dias estimados até encher, com símbolo, cor e palavra, e o aviso de que é estimativa

  Scenario: sem previsão
    Then um armazenamento estável ou com pouco histórico diz isso, sem número`],
  ["Web: estados e acessibilidade", "US-003, FR-007, NFR-001, NFR-002", "web", `Feature: Estados

  Scenario: sem dado
    Then um gráfico sem dado no período mostra o estado vazio com o motivo, e os trechos sem dado aparecem como lacuna, sem linha inventada

  Scenario: leitura que falha
    Then cada gráfico tem o próprio erro com tentar de novo, sem derrubar a página

  Scenario: pontos
    Then a web pede no máximo os pontos que a largura mostra

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura, permissão negada, nó offline e guest desligado

  Scenario: movimento
    Then os gráficos respeitam "prefers-reduced-motion"`],
  ["TUI: tela do histórico", "US-003, FR-008", "tui", `Feature: Histórico na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do histórico
    Then a tela mostra o gráfico de barras de cada métrica do alvo selecionado (nó, guest ou armazenamento), com o mínimo, a média, o máximo e o último valor

  Scenario: período
    Then uma tecla troca o período entre hora, dia, semana, mês e ano

  Scenario: tendência
    Then cada métrica traz a tendência com símbolo, cor e palavra`],
  ["TUI: consumidores e previsão", "US-003, FR-004, FR-008", "tui", `Feature: Consumidores e previsão na TUI

  Scenario: maiores consumidores
    Then a tela lista os maiores consumidores com barras e deixa trocar a métrica

  Scenario: previsão
    Then a tela lista os armazenamentos com os dias estimados até encher, do que enche antes para o que enche depois

  Scenario: sem previsão
    Then um armazenamento estável ou com pouco histórico diz isso, sem número

  Scenario: erro
    Given a leitura falha
    Then a TUI mostra a causa e deixa tentar de novo`],
  ["TUI: teclas, estados e paridade", "US-003, FR-008, NFR-001, NFR-002, NFR-004", "tui", `Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: pontos
    Then a TUI pede os pontos que cabem na largura do painel

  Scenario: quadros de referência
    Then o histórico do nó, o de um guest, os consumidores e a previsão têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");


const FR = {
  "FR-001": "`proxmox metrics node`, `guest` e `storage` devem ler o histórico de uso que o Proxmox guarda, nos períodos de hora, dia, semana, mês e ano, com a consolidação por média ou por máximo, a escolha de métricas e a redução da série a uma quantidade de pontos.",
  "FR-002": "Cada série deve vir com o resumo (mínimo, média, máximo, último valor, quando o máximo aconteceu, a porcentagem do total ou a taxa), a cobertura do período e a tendência (subindo, caindo, estável ou desconhecida).",
  "FR-003": "`proxmox metrics top` deve listar os guests que mais consumiram processador, memória, rede ou disco no período, pela média ou pelo máximo, por conexão ou por nó, com limite.",
  "FR-004": "`proxmox metrics forecast` deve estimar, pela tendência do histórico, em quantos dias cada armazenamento chega ao limiar, e dizer quando não há como estimar.",
  "FR-005": "A API do serviço deve ler em `GET /api/v1/proxmox/:connection/metrics/{node,guest,storage,top,forecast}` e descrever tudo no OpenAPI, sem operação de escrita.",
  "FR-006": "O MCP deve registrar a tool de leitura `proxmox_metrics`, com o resumo por padrão e os pontos sob pedido, por stdio e HTTP, nas quatro edições com Proxmox.",
  "FR-007": "A web deve mostrar o histórico em gráficos na página do nó, no detalhe do guest e na seção de armazenamento, com o seletor de período, os maiores consumidores e a previsão.",
  "FR-008": "A aba Proxmox da TUI deve ter a tela do histórico, com gráficos de barras, o seletor de período, os maiores consumidores e a previsão.",
};
const NFR = {
  "NFR-001": "erro com causa legível quando o alvo, o período, a métrica ou um valor não existe ou é inválido, ou falta a permissão; série sem dado não é erro, e um gráfico que falha não derruba a tela.",
  "NFR-002": "volume sob controle: a série sai reduzida a no máximo 500 pontos por métrica (120 no MCP, com o resumo por padrão), e a web e a TUI pedem só os pontos que mostram.",
  "NFR-003": "só leitura: nenhum command, rota ou tool desta spec envia requisição de escrita ao Proxmox nem existe no catálogo de operações.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de `proxmox metrics` nas quatro edições e nas quatro superfícies.",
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
  [24, "US-001", "Implementar a leitura do histórico do nó, do guest e do armazenamento, com os períodos, a consolidação, a escolha de métricas, as unidades e a redução de pontos, em `shared/proxmox/metrics.ts`", ["FR-001", "NFR-001", "NFR-002"], FILES.st, 0],
  [25, "US-002", "Implementar o resumo, a cobertura, a tendência, os maiores consumidores com teto de leituras e a previsão de armazenamento em `shared/proxmox/metrics.ts`", ["FR-002", "FR-003", "FR-004", "NFR-001", "NFR-003"], FILES.wr, 0],
  [26, "US-002", "Registrar os commands `proxmox metrics node`, `guest`, `storage`, `top` e `forecast` em `shared/commands/proxmox.ts`, com o gráfico de barras em texto na saída para pessoas", ["FR-001", "FR-002", "FR-003", "FR-004"], FILES.wr, 0],
  [27, "US-003", "Expor as rotas de leitura do histórico em `shared/service/api/routes/proxmox.ts` e descrever tudo em `shared/service/api/openapi.ts`, sem operação no catálogo", ["FR-005", "NFR-001", "NFR-002", "NFR-003"], FILES.api, 0],
  [28, "US-003", "Registrar a tool `proxmox_metrics` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-006", "NFR-002", "NFR-003", "NFR-004"], FILES.mcp, 0],
  [29, "US-003", "Implementar o componente de gráfico de série `web/src/components/viz/TimeSeries.tsx`, com a tabela equivalente dos valores, e a aba Histórico da página do nó em `web/src/modules/proxmox/NodeHistory.tsx`, com a listagem dos maiores consumidores em `DataGrid` em largura total com a coluna ID e a linha como link que abre o detalhe do guest, com story e os dados em `mockup/data/proxmox.ts`", ["FR-007", "NFR-001", "NFR-002"], FILES.web, 1],
  [30, "US-003", "Implementar o histórico no detalhe do guest em `web/src/modules/proxmox/GuestHistory.tsx`, com o seletor de período e os estados, com story", ["FR-007", "NFR-001", "NFR-002"], FILES.web, 1],
  [31, "US-003", "Implementar o uso ao longo do tempo e a previsão na seção de armazenamento em `web/src/modules/proxmox/StorageHistory.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/modules/proxmox/metrics-messages.ts`", ["FR-004", "FR-007", "NFR-001"], FILES.web, 1],
  [32, "US-003", "Implementar a tela do histórico na TUI em `shared/tui/proxmox-metrics.ts`, com os gráficos de barras, o seletor de período, os consumidores e a previsão, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-008", "FR-004", "NFR-001", "NFR-002", "NFR-004"], FILES.tui, 1],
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
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-005 e FR-006.").replace("specs 0090 a 0094", "specs 0090 a 0106") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-27 | 7 | Estimativa inicial: leitura do histórico do Proxmox com resumo, tendência, maiores consumidores e previsão, um componente de gráfico novo na web em três telas e uma tela na TUI; só leitura, sem tabela nova e sem escrita no Proxmox. |\n",
].join("");
fs.writeFileSync(out, spec);
