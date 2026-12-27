// Gera a spec 0103 do SetupVibe (Proxmox: cluster e alta disponibilidade) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  st: "shared/tests/proxmox-cluster.test.ts",
  wr: "shared/tests/proxmox-cluster-write.test.ts",
  api: "shared/tests/proxmox-cluster-api.test.ts",
  mcp: "shared/tests/proxmox-cluster-mcp.test.ts",
  web: "web/tests/modules/proxmox-cluster.test.tsx",
  tui: "shared/tests/tui-proxmox-cluster.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Ler o estado do cluster", "US-001, FR-001", "st", `Feature: Cluster do Proxmox

  Scenario: cluster com três nós
    Given a conexão "casa" num cluster "lab" com os nós "pve1", "pve2" e "pve3"
    When o operador roda "proxmox cluster status --json"
    Then a saída traz o nome do cluster, se há quórum, os votos esperados e presentes, e cada nó com o id, o endereço, se está online, os votos e se é o nó da conexão

  Scenario: enlaces
    Then a saída traz os enlaces do corosync de cada nó, com o endereço de cada enlace

  Scenario: nó sozinho
    Given um servidor que não está em cluster
    Then a saída diz que não há cluster e mostra só o nó`],
  ["Ler as opções do datacenter", "US-001, FR-001", "st", `Feature: Opções do datacenter

  Scenario: opções
    When o operador roda "proxmox cluster options show"
    Then a saída traz o teclado, o idioma, o console, a rede e o tipo da migração, o limite de banda, o prefixo de MAC, o e-mail de origem, a política de desligamento da alta disponibilidade e a descrição

  Scenario: valor padrão
    Then uma opção não definida aparece com o padrão do Proxmox e a marca de padrão

  Scenario: opção que o SetupVibe não conhece
    Then ela aparece na leitura, em "outras", sem ser alterável`],
  ["Ler a alta disponibilidade", "US-001, FR-001, NFR-003", "st", `Feature: Alta disponibilidade

  Scenario: recursos
    When o operador roda "proxmox ha resource list --json"
    Then a saída traz cada recurso com a máquina, o estado pedido, o estado atual, o nó, o grupo, os limites de reinício e de realocação e o comentário

  Scenario: grupos
    When o operador roda "proxmox ha group list"
    Then a saída traz cada grupo com os nós e as prioridades, se é restrito, se não volta ao nó preferido e quais recursos o usam

  Scenario: estado
    When o operador roda "proxmox ha status"
    Then a saída traz o nó mestre, o estado do gerente em cada nó e se há quórum

  Scenario: sem quórum
    Given o cluster sem quórum
    Then a leitura avisa que a alta disponibilidade está parada e que escritas no cluster serão recusadas pelo Proxmox`],
  ["Leitura que falha e sem segredo", "US-001, FR-001, NFR-001, NFR-002", "st", `Feature: Erros de leitura do cluster

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                               | motivo                                     |
      | proxmox ha resource show 999          | a máquina não está na alta disponibilidade |
      | proxmox ha group show nada            | o grupo não existe, com os que existem     |
      | proxmox ha resource show abc          | o id da máquina é inválido                 |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: proxy com credencial
    Given a opção de proxy HTTP com usuário e senha na URL
    Then a leitura mostra a URL com a credencial mascarada

  Scenario: servidor com grupos trocados por regras
    Given um Proxmox que não tem mais grupos de alta disponibilidade
    Then a leitura dos grupos diz isso, sem erro`],
  ["Mudar as opções do datacenter", "US-002, FR-002", "wr", `Feature: Opções

  Scenario: plano com atual e novo
    When o operador roda "proxmox cluster options set --migration-network 10.10.0.0/24 --migration-type secure --dry-run"
    Then o plano mostra o valor atual e o novo de cada opção, e nada é gravado

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é PUT /cluster/options com migration "type=secure,network=10.10.0.0/24"

  Scenario: tirar uma opção
    When o operador roda "proxmox cluster options set --email-from= --yes"
    Then a requisição leva "delete" com "email_from"

  Scenario: nada mudou
    Then alterar com os mesmos valores diz que nada mudou e não envia`],
  ["Pôr e tirar máquinas da alta disponibilidade", "US-002, FR-002", "wr", `Feature: Recursos

  Scenario: plano
    When o operador roda "proxmox ha resource add 100 --group principal --max-restart 2 --dry-run"
    Then o plano mostra a máquina, o grupo, o estado pedido "started" e os limites

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /cluster/ha/resources com sid "vm:100", group "principal" e max_restart 2

  Scenario: contêiner
    Then para um contêiner o sid é "ct:<id>"

  Scenario: tirar
    When o operador roda "proxmox ha resource remove 100 --yes"
    Then a requisição é DELETE /cluster/ha/resources/vm:100
    And o plano diz que a máquina segue como está, só deixa de ser vigiada`],
  ["Mudar o estado e mover um recurso", "US-002, FR-002, NFR-003", "wr", `Feature: Estado e movimento

  Scenario: estado pedido
    When o operador roda "proxmox ha resource set 100 --state stopped --yes"
    Then a requisição é PUT /cluster/ha/resources/vm:100 com state "stopped"
    And o plano avisa que a alta disponibilidade vai desligar a máquina

  Scenario: migrar
    When o operador roda "proxmox ha resource migrate 100 --target pve2 --yes"
    Then a requisição é POST /cluster/ha/resources/vm:100/migrate com node "pve2"

  Scenario: realocar
    Then "ha resource relocate" envia para /relocate, e o plano avisa que a máquina é desligada e ligada no destino

  Scenario: destino fora do grupo restrito
    Then o command recusa com os nós do grupo`],
  ["Grupos de alta disponibilidade", "US-002, FR-002", "wr", `Feature: Grupos

  Scenario: criar
    When o operador roda "proxmox ha group create principal --nodes pve1:2,pve2:1 --restricted --yes"
    Then a requisição é POST /cluster/ha/groups com group "principal", nodes "pve1:2,pve2:1" e restricted 1

  Scenario: alterar com atual e novo
    When o operador roda "proxmox ha group set principal --nodes pve1:2,pve2:1,pve3 --dry-run"
    Then o plano mostra os nós atuais e os novos

  Scenario: remover grupo em uso
    When o operador remove um grupo usado por recursos
    Then o command recusa e lista os recursos

  Scenario: nó que não existe
    Then o command recusa com os nós do cluster`],
  ["Criar um cluster", "US-002, FR-003, NFR-003", "wr", `Feature: Criar cluster

  Scenario: plano
    When o operador roda "proxmox cluster create lab --link0 10.10.0.11 --dry-run"
    Then o plano mostra o nome, o enlace e o aviso de que o nome não muda depois e de que os serviços do cluster são iniciados

  Scenario: execução pela conexão local
    When o operador roda o mesmo command com "--yes" e "--confirm-name lab" numa conexão local
    Then a requisição é POST /cluster/config com clustername "lab" e link0 "10.10.0.11"

  Scenario: conexão por token de API
    Given uma conexão por token de API
    Then o command recusa antes de qualquer requisição, diz que o Proxmox só aceita root@pam e mostra o "pvecm create" pronto

  Scenario: servidor que já está em cluster
    Then o command recusa com o nome do cluster atual

  Scenario: nome inválido
    Then o command recusa com a regra do nome`],
  ["Juntar um nó a um cluster", "US-002, FR-003, NFR-002, NFR-003", "wr", `Feature: Entrar num cluster

  Scenario: dados de entrada
    When o operador roda "proxmox cluster join-info" na conexão do cluster
    Then a saída traz o endereço, a impressão digital e os nós, sem segredo

  Scenario: plano
    When o operador roda "proxmox cluster join --hostname 10.10.0.11 --fingerprint <SHA-256> --dry-run" na conexão do nó novo
    Then o plano avisa que o nó precisa estar vazio, que a configuração dele é trocada pela do cluster e que a conexão com ele cai durante a entrada
    And o plano traz o "pvecm add" pronto para rodar no nó

  Scenario: execução
    When o operador roda o command sem "--dry-run"
    Then o command recusa em qualquer conexão, sem requisição: o Proxmox só aceita a entrada por root@pam, e o "pvecm add" pergunta a senha no próprio nó

  Scenario: nó com máquinas
    Then o plano avisa que o nó que entra não pode ter máquinas

  Scenario: sem opção de senha
    Then o command não tem opção de senha, e uma passada é recusada sem repetir o valor`],
  ["Remover um nó e valores recusados", "US-002, FR-002, FR-003, NFR-001, NFR-003", "wr", `Feature: Remoção de nó e validação

  Scenario: remover nó desligado
    When o operador roda "proxmox cluster node remove pve3 --confirm-node pve3 --yes" numa conexão local
    Then a requisição é DELETE /cluster/config/nodes/pve3
    And o plano avisa que o nó removido nunca mais deve ser ligado na mesma rede

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "proxmox <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição é enviada

    Examples:
      | opções                                              | motivo                                          |
      | cluster node remove pve2 --confirm-node pve2        | o nó está online: desligue-o antes              |
      | cluster node remove pve1 --confirm-node pve1        | é o nó desta conexão                            |
      | cluster node remove pve3                            | falta confirmar o nome do nó                    |
      | cluster node remove pve3 (por token de API)         | o Proxmox só aceita root@pam: use o pvecm delnode |
      | cluster node remove pve3 --confirm-node pve3 (2 nós)| o cluster ficaria sem quórum                    |
      | cluster options set --migration-type rapido         | o tipo de migração é inválido                   |
      | cluster options set --migration-network nada        | a rede é inválida                               |
      | ha resource add 999                                 | a máquina não existe                            |
      | ha resource add 100 --group nada                    | o grupo não existe                              |
      | ha resource set 100 --state talvez                  | o estado é inválido                             |

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados`],
  ["Cluster pela API do serviço", "US-003, FR-004", "api", `Feature: Cluster pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota              |
      | cluster/status    |
      | cluster/options   |
      | cluster/join-info |
      | ha/status         |
      | ha/resources      |
      | ha/groups         |

  Scenario: detalhe
    Then GET /ha/resources/:vmid e /ha/groups/:group respondem como os commands

  Scenario: sem segredo
    Then nenhuma leitura traz senha, e o proxy vem mascarado

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json`],
  ["Operações de cluster pela API", "US-003, FR-004, NFR-002", "api", `Feature: Mudar o cluster pela API

  Scenario: operações aceitas
    When o cliente envia as operações de opções, de recurso e de grupo de alta disponibilidade, de criar cluster e de remover nó
    Then elas entram na fila como as outras do Proxmox

  Scenario: sem campo de senha
    When o cliente envia "password" numa operação
    Then a resposta é 400 e nenhum valor é repetido

  Scenario: plano da entrada
    When o cliente envia a operação "proxmox cluster join" com dry_run
    Then a resposta traz o plano, os avisos e o "pvecm add"

  Scenario: entrada sem dry_run
    Then a operação termina recusada, com o motivo e o "pvecm add", e nada é enviado ao Proxmox`],
  ["API: erros e proteções", "US-003, FR-004, NFR-001, NFR-003", "api", `Feature: Erros do cluster pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                        | status | código                |
      | a leitura sem sessão                          | 401    | session_required      |
      | a leitura de uma conexão inexistente          | 404    | connection_not_found  |
      | o detalhe de um grupo inexistente             | 404    | not_found             |
      | uma operação com opção que o command não tem  | 400    | unknown_option        |
      | o detalhe de um recurso fora da alta disponibilidade | 404 | not_found          |

  Scenario: proteções
    Then remover o nó da conexão, um nó online ou um nó que tira o quórum pela API é recusado como na CLI
    And criar cluster e remover nó numa conexão por token são recusados com o comando do pvecm

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha`],
  ["Tools de cluster no MCP", "US-003, FR-005, NFR-004", "mcp", `Feature: Cluster pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_cluster" e "proxmox_cluster_action" aparecem e o total é 93

  Scenario: leitura
    When o cliente chama "proxmox_cluster" com o recurso "status"
    Then o resultado traz o cluster como o command

  Scenario: os outros recursos
    Then "options", "join_info", "ha_status", "ha_resources" e "ha_groups" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP`],
  ["MCP: ações sem segredo", "US-003, FR-005, NFR-002", "mcp", `Feature: Mudar o cluster pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_cluster_action" para pôr uma máquina na alta disponibilidade
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a máquina entra na alta disponibilidade

  Scenario: entrada num cluster
    When o cliente pede juntar um nó
    Then a tool recusa e indica o "pvecm add" no nó

  Scenario: esquema
    Then o esquema não tem campo de senha, e uma chamada com um é recusada sem repetir o valor`],
  ["MCP: edições, paridade e proteções", "US-003, FR-005, NFR-001, NFR-003, NFR-004", "mcp", `Feature: Limites do cluster no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de cluster e de alta disponibilidade nas quatro edições e nas quatro superfícies

  Scenario: ações que o MCP não faz
    Then criar cluster e remover nó são recusados pelo MCP, com a indicação da CLI, da TUI ou da web

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_cluster_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                          | motivo                          |
      | um recurso sem ação                 | falta a ação                    |
      | dry_run falso sem confirm           | falta a confirmação             |`],
  ["Web: cluster e alta disponibilidade", "US-003, FR-006", "web", `Feature: Seção Cluster na página do Proxmox

  Scenario: estado
    When o operador abre /proxmox
    Then a seção Cluster mostra o nome, o quórum com os votos, e os nós em tabela com a coluna ID

  Scenario: abas
    Then as abas Nós, Alta disponibilidade, Grupos e Opções mostram cada leitura, com tabela e coluna ID onde há lista

  Scenario: detalhe
    When o operador abre um recurso de alta disponibilidade
    Then o detalhe mostra o estado pedido e o atual, o nó, o grupo, os limites e as ações que valem

  Scenario: nó sozinho
    Then a seção diz que não há cluster e oferece Criar cluster e Entrar num cluster`],
  ["Web: mudar opções e alta disponibilidade", "US-003, FR-006, NFR-002", "web", `Feature: Mudar o cluster pela web

  Scenario: pôr na alta disponibilidade
    When o operador escolhe a máquina, o grupo e os limites
    Then o plano aparece e a operação "proxmox ha resource add" é enviada

  Scenario: editar opções
    Then o formulário abre com os valores atuais e a operação leva só o que mudou

  Scenario: migrar e realocar
    Then as duas ações pedem o destino e passam por plano

  Scenario: entrar num cluster
    When o operador preenche o endereço e a impressão digital do cluster
    Then a tela mostra o plano, os avisos e o "pvecm add" para copiar, sem campo de senha e sem botão de enviar`],
  ["Web: estados e proteções", "US-003, FR-006, NFR-001, NFR-003", "web", `Feature: Estados da seção Cluster

  Scenario: remover nó
    Then Remover aparece desligado no nó da conexão e nos nós online, com o motivo, e pede o nome do nó digitado

  Scenario: sem quórum
    Then a seção avisa que o cluster está sem quórum e que as mudanças serão recusadas

  Scenario: criar cluster e remover nó
    Then as duas ações pedem o nome digitado e mostram os avisos do plano antes de enviar
    And numa conexão por token mostram o comando do pvecm no lugar do botão de enviar

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada, plano recusado e grupos que o servidor não tem`],
  ["TUI: cluster", "US-003, FR-007", "tui", `Feature: Cluster na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do cluster
    Then a tela mostra o nome, o quórum em medidor de votos, e as listas de nós, recursos de alta disponibilidade, grupos e opções, uma por vez, com a troca por tecla

  Scenario: detalhe
    When o operador seleciona um recurso
    Then o painel mostra o estado pedido e o atual, o nó, o grupo e os limites

  Scenario: sem segredo
    Then nenhum quadro traz senha, e o proxy vem mascarado`],
  ["TUI: mudar o cluster", "US-003, FR-007, NFR-002", "tui", `Feature: Mudar o cluster pela TUI

  Scenario: pôr na alta disponibilidade
    Then a ação segue plano, confirmação, progresso e resultado

  Scenario: opções
    Then o formulário abre com os valores atuais e o plano mostra o atual e o novo

  Scenario: entrar num cluster
    When o operador preenche o endereço e a impressão digital
    Then a TUI mostra o plano, os avisos e o "pvecm add", sem campo de senha e sem enviar

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido`],
  ["TUI: teclas, estados e paridade", "US-003, FR-007, NFR-001, NFR-003, NFR-004", "tui", `Feature: Teclas do cluster na TUI

  Scenario: barra e ajuda
    Then a tecla do cluster aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os commands de cluster e de alta disponibilidade têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteções
    Then remover o nó da conexão ou um nó online não é oferecido, e criar cluster e remover nó pedem o nome digitado e, por token, mostram o comando do pvecm

  Scenario: quadros de referência
    Then a tela do cluster, o formulário de alta disponibilidade e o plano de entrar num cluster têm quadros em 80x24, 100x30, 120x40 e 200x60`],
];
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");


const FR = {
  "FR-001": "`proxmox cluster status`, `cluster options show`, `cluster join-info`, `proxmox ha status`, `ha resource list` e `show` e `ha group list` e `show` devem ler o cluster (nome, quórum, votos, nós e enlaces), as opções do datacenter e a alta disponibilidade (recursos, grupos e estado do gerente), sem nenhum segredo.",
  "FR-002": "`proxmox cluster options set`, `ha resource add`, `set`, `remove`, `migrate` e `relocate` e `ha group create`, `set` e `remove` devem mudar as opções do datacenter e gerir os recursos e os grupos de alta disponibilidade, com validação antes do envio e plano com valor atual e novo.",
  "FR-003": "`proxmox cluster create`, `cluster join` e `cluster node remove` devem criar um cluster e remover um nó desligado pela conexão local, com os avisos no plano e a confirmação pelo nome, e recusar por token de API com o comando do `pvecm`; `cluster join` só mostra o plano, os avisos e o `pvecm add`, sem opção de senha.",
  "FR-004": "A API do serviço deve ler o cluster e a alta disponibilidade em `GET /api/v1/proxmox/:connection/cluster/{status,options,join-info}` e `/ha/{status,resources,groups}`, aceitar as escritas em `POST /api/v1/operations`, com o plano da entrada num cluster por `dry_run`, e descrever tudo no OpenAPI.",
  "FR-005": "O MCP deve registrar `proxmox_cluster` (leitura) e `proxmox_cluster_action` (opções e alta disponibilidade, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox; criar cluster, juntar nó e remover nó são recusados.",
  "FR-006": "A web deve mostrar a seção Cluster na página do Proxmox, com o estado, as abas Nós, Alta disponibilidade, Grupos e Opções, o detalhe, os formulários e as ações de criar cluster, entrar num cluster e remover nó.",
  "FR-007": "A aba Proxmox da TUI deve ter a tela do cluster, com o estado, as quatro listas, o detalhe e as ações, cada uma com plano, confirmação, progresso e resultado, e o guia de entrada num cluster com o `pvecm add`.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o nó, a máquina, o grupo ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "nenhuma superfície pede, recebe ou guarda a senha do outro nó: a entrada num cluster é feita no nó, pelo `pvecm add`; a credencial de uma URL de proxy vem mascarada.",
  "NFR-003": "o SetupVibe não derruba o cluster: remover nó só vale para nó desligado, que não é o da conexão e cuja saída não tira o quórum; criar cluster, entrar num cluster e remover nó pedem o nome digitado e o MCP não os faz; a leitura avisa quando não há quórum.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de cluster e de alta disponibilidade nas quatro edições e nas quatro superfícies.",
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
  [24, "US-001", "Implementar a leitura do cluster, das opções do datacenter, dos dados de entrada e da alta disponibilidade, com o proxy mascarado e o aviso de quórum, em `shared/proxmox/cluster.ts`", ["FR-001", "NFR-001", "NFR-002", "NFR-003"], FILES.st, 0],
  [25, "US-002", "Implementar os planos e a execução das escritas de opções, de recurso e de grupo de alta disponibilidade, de criar cluster, de entrar num cluster e de remover nó, com a validação, as recusas por token e as proteções, em `shared/proxmox/cluster.ts`", ["FR-002", "FR-003", "NFR-001", "NFR-002", "NFR-003"], FILES.wr, 0],
  [26, "US-002", "Registrar os commands de `proxmox cluster` e de `proxmox ha` em `shared/commands/proxmox.ts`", ["FR-001", "FR-002", "FR-003"], FILES.wr, 0],
  [27, "US-003", "Expor as rotas de leitura em `shared/service/api/routes/proxmox.ts`, aceitar as escritas em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts`", ["FR-004", "NFR-001", "NFR-002", "NFR-003"], FILES.api, 0],
  [28, "US-003", "Registrar as tools `proxmox_cluster` e `proxmox_cluster_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`", ["FR-005", "NFR-002", "NFR-003", "NFR-004"], FILES.mcp, 0],
  [29, "US-003", "Implementar a listagem de nós, de recursos de alta disponibilidade e de grupos em `DataGrid` em largura total com a coluna ID, o estado do cluster, e a linha como link que abre o painel de detalhe do item, em `web/src/modules/proxmox/ClusterSection.tsx`, com story e os dados em `mockup/data/proxmox.ts`", ["FR-006", "NFR-001"], FILES.web, 1],
  [30, "US-003", "Implementar os formulários de criar e editar recurso e grupo de alta disponibilidade, de opções, de criar cluster e o guia de entrada num cluster, em `web/src/modules/proxmox/ClusterDialog.tsx`, com story", ["FR-006", "NFR-001", "NFR-002"], FILES.web, 1],
  [31, "US-003", "Implementar a ação de apagar recurso, grupo e nó em `web/src/modules/proxmox/ClusterRemoveDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/cluster-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx`", ["FR-006", "NFR-003"], FILES.web, 1],
  [32, "US-003", "Implementar a tela do cluster na TUI em `shared/tui/proxmox-cluster.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-007", "NFR-001", "NFR-002", "NFR-003", "NFR-004"], FILES.tui, 1],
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
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-004 e FR-005.").replace("specs 0090 a 0094", "specs 0090 a 0102") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-27 | 8 | Estimativa inicial: leitura do cluster, das opções do datacenter e da alta disponibilidade, gestão de recursos e grupos de alta disponibilidade, e criação de cluster e entrada de nó com a senha fora de argumentos e confirmação forte, nas cinco superfícies, sem tabela nova. |\n",
].join("");
fs.writeFileSync(out, spec);
