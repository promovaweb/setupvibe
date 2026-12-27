// Aplica a DEC-008 (achado do lote 1) às fontes do gerador da spec 0103.
import fs from "node:fs";
const dir = new URL(".", import.meta.url).pathname;
const ed = (f, pairs) => { let s = fs.readFileSync(dir + f, "utf8"); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(f + ": " + a.slice(0, 70)); s = s.replace(a, b); } fs.writeFileSync(dir + f, s); };
ed("head103.mjs", [
  [`  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /cluster/config com clustername "lab" e link0 "10.10.0.11"`,
   `  Scenario: execução pela conexão local
    When o operador roda o mesmo command com "--yes" e "--confirm-name lab" numa conexão local
    Then a requisição é POST /cluster/config com clustername "lab" e link0 "10.10.0.11"

  Scenario: conexão por token de API
    Given uma conexão por token de API
    Then o command recusa antes de qualquer requisição, diz que o Proxmox só aceita root@pam e mostra o "pvecm create" pronto`],
  [`    When o operador roda "proxmox cluster join --hostname 10.10.0.11 --fingerprint AA:BB --password-stdin --dry-run" na conexão do nó novo
    Then o plano avisa que o nó precisa estar vazio, que a configuração dele é trocada pela do cluster e que a conexão com ele cai durante a entrada
    And a senha não aparece

  Scenario: execução
    When o operador confirma com "--yes" e "--confirm-node <nome do nó>"
    Then a requisição é POST /cluster/config/join com hostname, fingerprint e a senha lida da entrada

  Scenario: nó com máquinas
    Then o command recusa: o nó que entra não pode ter máquinas

  Scenario: senha como valor de opção
    Then o command recusa sem repetir o valor`,
   `    When o operador roda "proxmox cluster join --hostname 10.10.0.11 --fingerprint <SHA-256> --dry-run" na conexão do nó novo
    Then o plano avisa que o nó precisa estar vazio, que a configuração dele é trocada pela do cluster e que a conexão com ele cai durante a entrada
    And o plano traz o "pvecm add" pronto para rodar no nó

  Scenario: execução
    When o operador roda o command sem "--dry-run"
    Then o command recusa em qualquer conexão, sem requisição: o Proxmox só aceita a entrada por root@pam, e o "pvecm add" pergunta a senha no próprio nó

  Scenario: nó com máquinas
    Then o plano avisa que o nó que entra não pode ter máquinas

  Scenario: sem opção de senha
    Then o command não tem opção de senha, e uma passada é recusada sem repetir o valor`],
  [`    When o operador roda "proxmox cluster node remove pve3 --confirm-node pve3 --yes"
    Then a requisição é DELETE /cluster/config/nodes/pve3`,
   `    When o operador roda "proxmox cluster node remove pve3 --confirm-node pve3 --yes" numa conexão local
    Then a requisição é DELETE /cluster/config/nodes/pve3`],
  [`      | cluster node remove pve3                            | falta confirmar o nome do nó                    |`,
   `      | cluster node remove pve3                            | falta confirmar o nome do nó                    |
      | cluster node remove pve3 (por token de API)         | o Proxmox só aceita root@pam: use o pvecm delnode |`],
  [`  Scenario: senha fora da rota de operações
    When o cliente envia "password" numa operação, ou pede "proxmox cluster join"
    Then a resposta é 400 e nenhum valor é repetido

  Scenario: entrar num cluster
    When o cliente envia POST /api/v1/proxmox/novo/cluster/join com a senha e sessão
    Then a entrada começa, e a senha não entra no histórico nem no registro

  Scenario: plano da entrada
    Then o mesmo pedido com dry_run devolve o plano, sem a senha`,
   `  Scenario: sem campo de senha
    When o cliente envia "password" numa operação
    Then a resposta é 400 e nenhum valor é repetido

  Scenario: plano da entrada
    When o cliente envia a operação "proxmox cluster join" com dry_run
    Then a resposta traz o plano, os avisos e o "pvecm add"

  Scenario: entrada sem dry_run
    Then a operação termina recusada, com o motivo e o "pvecm add", e nada é enviado ao Proxmox`],
  [`      | a entrada num cluster com chave de API        | 403    | session_required      |`,
   `      | o detalhe de um recurso fora da alta disponibilidade | 404 | not_found          |`],
  [`  Scenario: proteções
    Then remover o nó da conexão, um nó online ou um nó que tira o quórum pela API é recusado como na CLI`,
   `  Scenario: proteções
    Then remover o nó da conexão, um nó online ou um nó que tira o quórum pela API é recusado como na CLI
    And criar cluster e remover nó numa conexão por token são recusados com o comando do pvecm`],
  [`    Then a tool recusa: a senha não passa pelo agente, e indica a CLI, a TUI ou a web`,
   `    Then a tool recusa e indica o "pvecm add" no nó`],
  [`    When o operador preenche o endereço, a impressão digital e a senha do outro nó
    Then o envio vai para a rota própria, não para a rota de operações, e o campo é limpo`,
   `    When o operador preenche o endereço e a impressão digital do cluster
    Then a tela mostra o plano, os avisos e o "pvecm add" para copiar, sem campo de senha e sem botão de enviar`],
  [`  Scenario: criar cluster e entrar
    Then as duas ações pedem o nome digitado e mostram os avisos do plano antes de enviar`,
   `  Scenario: criar cluster e remover nó
    Then as duas ações pedem o nome digitado e mostram os avisos do plano antes de enviar
    And numa conexão por token mostram o comando do pvecm no lugar do botão de enviar`],
  [`    When o operador digita a senha do outro nó
    Then o campo esconde o que é digitado, e a senha vai ao command pela entrada`,
   `    When o operador preenche o endereço e a impressão digital
    Then a TUI mostra o plano, os avisos e o "pvecm add", sem campo de senha e sem enviar`],
  [`    Then a TUI mostra a causa e mantém o formulário preenchido, menos a senha`, `    Then a TUI mostra a causa e mantém o formulário preenchido`],
  [`    Then remover o nó da conexão ou um nó online não é oferecido, e criar cluster, entrar e remover nó pedem o nome digitado`,
   `    Then remover o nó da conexão ou um nó online não é oferecido, e criar cluster e remover nó pedem o nome digitado e, por token, mostram o comando do pvecm`],
]);
ed("req103.mjs", [
  ["devem criar um cluster, juntar o nó da conexão a um cluster e remover um nó desligado, com a senha do outro nó lida só de `--password-stdin` ou `--password-env`, os avisos no plano e a confirmação pelo nome.",
   "devem criar um cluster e remover um nó desligado pela conexão local, com os avisos no plano e a confirmação pelo nome, e recusar por token de API com o comando do `pvecm`; `cluster join` só mostra o plano, os avisos e o `pvecm add`, sem opção de senha."],
  ["aceitar as escritas sem segredo em `POST /api/v1/operations`, juntar um nó em rota própria com sessão e descrever tudo no OpenAPI.",
   "aceitar as escritas em `POST /api/v1/operations`, com o plano da entrada num cluster por `dry_run`, e descrever tudo no OpenAPI."],
  ["cada uma com plano, confirmação, progresso e resultado, e o campo de senha escondido.", "cada uma com plano, confirmação, progresso e resultado, e o guia de entrada num cluster com o `pvecm add`."],
  ["a senha do outro nó não passa por argumento, por corpo de operação nem pelo contexto de um agente, e não aparece em plano, registro, histórico nem leitura;",
   "nenhuma superfície pede, recebe ou guarda a senha do outro nó: a entrada num cluster é feita no nó, pelo `pvecm add`;"],
]);
ed("code103.mjs", [
  ["com a validação, a leitura da senha e as proteções,", "com a validação, as recusas por token e as proteções,"],
  ["Expor as rotas de leitura e a rota de entrada num cluster em", "Expor as rotas de leitura em"],
  ["aceitar as escritas sem segredo em", "aceitar as escritas em"],
  ["de criar cluster e de entrar num cluster, com o campo de senha, em", "de criar cluster e o guia de entrada num cluster, em"],
  ["a leitura e o envio com segredo em `web/src/lib/api.ts`", "a leitura em `web/src/lib/api.ts`"],
]);
ed("blk-a.md", [
  ["| Status | Draft |", "| Status | Implementing |"], ["| Definition Gate | Pending |", "| Definition Gate | Passed |"], ["| Plan Gate | Pending |", "| Plan Gate | Passed |"], ["| Delivery Gate | Pending |", "| Delivery Gate | In Progress |"],
  ["rotas de leitura e uma rota com segredo, duas tools", "rotas de leitura, duas tools"],
  ["Há um segredo (a senha do outro nó na entrada) e ações que não se desfazem (criar cluster, entrar, remover nó).", "Há ações que não se desfazem (criar cluster e remover nó), que o Proxmox só aceita por root@pam."],
  ["cria um cluster, junta um nó e remove um nó desligado, pela CLI, pela API,\npelo MCP, pela web e pela TUI, sem expor a senha do outro nó e sem derrubar\no cluster.",
   "cria um cluster e remove um nó desligado pela conexão local, e recebe o\nplano e o `pvecm add` para juntar um nó, pela CLI, pela API, pelo MCP, pela\nweb e pela TUI, sem que nenhuma superfície peça a senha do outro nó e sem\nderrubar o cluster."],
  ["- Um segundo servidor entra no cluster sem `pvecm` e sem a senha em\n  argumento, registro ou histórico.", "- O plano de entrada traz o `pvecm add` pronto, e nenhuma superfície pede\n  a senha do outro nó."],
  ["  de senha (DEC-004).", "  de senha (DEC-004).\n- Achado do lote 1, nos fontes do `pve-cluster`: criar cluster, entrar e\n  remover nó só aceitam `root@pam` em pessoa, nunca token; e as escritas\n  da alta disponibilidade pedem `Sys.Console` em `/` (DEC-008)."],
  ["sem expor a senha do outro nó e sem derrubar o cluster.", "sem que a senha do outro nó passe pelo SetupVibe e sem derrubar o cluster."],
]);
ed("blk-b.md", [
  ["- Senha escrita como valor de opção: recusada sem repetir o valor.\n", "- Não há opção de senha: uma passada é recusada como opção desconhecida,\n  sem repetir o valor.\n"],
  ["- Entrar num cluster: o nó que entra é o da conexão; ele não pode ter\n  máquinas; a conexão cai durante a entrada, e o resultado diz para ler de\n  novo depois; o token da conexão deixa de valer se o cluster não o tiver.",
   "- Entrar num cluster: o command nunca envia; o plano avisa que o nó não\n  pode ter máquinas, que a conexão cai durante a entrada e que o token da\n  conexão deixa de valer se o cluster não o tiver, e traz o `pvecm add`.\n- Criar cluster e remover nó por token de API: recusados antes de qualquer\n  requisição, com o `pvecm create` ou o `pvecm delnode`."],
  ["- Token sem `Sys.Audit` ou `Sys.Modify`:", "- Token sem `Sys.Audit`, `Sys.Modify` (opções) ou `Sys.Console` (alta\n  disponibilidade):"],
]);
ed("blk-c.md", [["a senha fora de tudo o que é gravado e as proteções de quórum e de nó.", "as recusas por token e as proteções de quórum e de nó."]]);
ed("blk-d.md", [["`/ha/groups` e `/ha/groups/:group`, e uma rota com segredo, com sessão:\n`POST /cluster/join` (com `dry_run` para o plano). As escritas sem segredo\nsão operações", "`/ha/groups` e `/ha/groups/:group`. Não há rota com segredo. As escritas\nsão operações"]]);
ed("blk-f.md", [
  ["  de onde copiar: \"dados de entrada\" na conexão do cluster), a senha do\n  outro nó e o endereço do enlace; confirma com o nome do nó digitado.", "  de onde copiar: \"dados de entrada\" na conexão do cluster) e o endereço\n  do enlace; a tela mostra o plano e o `pvecm add` para copiar, sem campo\n  de senha e sem enviar."],
  ["de uma ação desligada fica ligado a ela, e o campo de senha não é\npreenchido e é limpo depois do envio.", "de uma ação desligada fica ligado a ela, e o comando do `pvecm` tem botão\nde copiar."],
  ["de cluster e de entrada num cluster, aberto pelo botão", "e de cluster, e o guia de entrada num cluster, aberto pelo botão"],
]);
ed("blk-g.md", [
  ["- O token da conexão tem `Sys.Audit` para ler e `Sys.Modify` para mudar as\n  opções e a alta disponibilidade; criar cluster, entrar e remover nó pedem\n  `root@pam`.", "- O token da conexão tem `Sys.Audit` para ler, `Sys.Modify` para mudar as\n  opções e `Sys.Console` para a alta disponibilidade; criar cluster, entrar\n  e remover nó pedem `root@pam` em pessoa."],
  ["- **DEC-007**: na web o cluster fica numa seção da página do Proxmox, com\n  abas, sem rota nova.", "- **DEC-007**: na web o cluster fica numa seção da página do Proxmox, com\n  abas, sem rota nova.\n- **DEC-008** (27/12/2026, achado do lote 1 nos fontes do `pve-cluster`):\n  criar cluster, entrar e remover nó só aceitam `root@pam` em pessoa, e um\n  token nunca é `root@pam`. Por isso `cluster join` nunca envia: mostra o\n  plano, os avisos e o `pvecm add`, e nenhuma superfície tem campo de\n  senha; a DEC-003 deixa de valer. `cluster create` e `cluster node remove`\n  executam só pela conexão local, com `--yes` e o nome digitado, e por\n  token recusam com o comando do `pvecm`. As escritas da alta\n  disponibilidade pedem `Sys.Console`; `migrate` e `relocate` não devolvem\n  tarefa; os grupos saíram no Proxmox VE 9 e a leitura diz isso."],
]);
console.log("ok");
