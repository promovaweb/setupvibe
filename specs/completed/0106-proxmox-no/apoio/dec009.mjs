// Aplica a DEC-009 (achados do lote 1) às fontes do gerador da spec 0106.
import fs from "node:fs";
const dir = new URL(".", import.meta.url).pathname;
const ed = (f, pairs) => { let s = fs.readFileSync(dir + f, "utf8"); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(f + ": " + a.slice(0, 70)); s = s.replace(a, b); } fs.writeFileSync(dir + f, s); };
ed("head106.mjs", [
  [`    Then o plano avisa que a conexão cai, e o command não espera a tarefa terminar`,
   `    Then o plano avisa que a conexão cai

  Scenario: sem tarefa para acompanhar
    Then o resultado diz que o pedido foi enviado e que o Proxmox não devolve tarefa para a energia, em qualquer nó`],
  [`    Then a requisição é PUT /nodes/pve1/dns com dns1 "1.1.1.1", dns2 "9.9.9.9" e search "casa.lan"`,
   `    Then a requisição é PUT /nodes/pve1/dns com dns1 "1.1.1.1", dns2 "9.9.9.9" e search "casa.lan"

  Scenario: só os servidores mudam
    Then o pedido leva a lista inteira de servidores e o domínio de busca atual, porque o Proxmox apaga o que for omitido`],
]);
ed("blk-g.md", [
  [`- **DEC-008**: os registros não têm fluxo ao vivo nesta spec: cada leitura
  traz as últimas linhas, com Atualizar.`,
   `- **DEC-008**: os registros não têm fluxo ao vivo nesta spec: cada leitura
  traz as últimas linhas, com Atualizar.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do \`pve-manager\`):
  a energia do nó (\`POST /nodes/{node}/status\`) não devolve tarefa; o
  resultado diz que o pedido foi enviado e não há espera, em qualquer nó.
  O \`PUT /dns\` apaga o servidor omitido, então o pedido leva sempre a
  lista inteira e o domínio de busca. As notas de um pacote pedem
  \`Sys.Modify\`, não \`Sys.Audit\`. \`reload\` vira reinício num serviço que
  não sabe recarregar e é recusado num serviço parado. O filtro de erros
  das tarefas usa o estado \`error\` e \`unknown\` do arquivo, porque o
  filtro do Proxmox traz também avisos e tarefas em curso. Os registros
  vêm da rota \`journal\`, com o filtro por serviço feito no SetupVibe.
  Todas as rotas servem a um token: \`Sys.Audit\` para ler, \`Sys.Syslog\`
  para os registros, \`Sys.Modify\` para serviços, pacotes, DNS e fuso, e
  \`Sys.PowerMgmt\` para a energia, em \`/nodes/{node}\`. A data da lista de
  pacotes vem da última tarefa de atualização com sucesso. Um quórum que
  não pôde ser lido recusa a energia.`],
]);
ed("blk-b.md", [
  ["  não espera a tarefa.", "  segue; o Proxmox não devolve tarefa para a energia em nenhum nó\n  (DEC-009)."],
]);
ed("blk-a.md", [
  ["| Status | Draft |", "| Status | Implementing |"],
  ["| Definition Gate | Pending |", "| Definition Gate | Passed |"],
  ["| Plan Gate | Pending |", "| Plan Gate | Passed |"],
  ["| Delivery Gate | Pending |", "| Delivery Gate | In Progress |"],
]);
console.log("ok");
