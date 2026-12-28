// Aplica a DEC-009 (achados do lote 1) às fontes do gerador da spec 0107.
import fs from "node:fs";
const dir = new URL(".", import.meta.url).pathname;
const ed = (f, pairs) => { let s = fs.readFileSync(dir + f, "utf8"); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(f + ": " + a.slice(0, 70)); s = s.replace(a, b); } fs.writeFileSync(dir + f, s); };
ed("blk-g.md", [
  [`- **DEC-008**: o gráfico da web é SVG próprio (\`TimeSeries\`), sem
  biblioteca nova, com tabela equivalente; na TUI são barras em texto.`,
   `- **DEC-008**: o gráfico da web é SVG próprio (\`TimeSeries\`), sem
  biblioteca nova, com tabela equivalente; na TUI são barras em texto.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do \`pve-cluster\`,
  do \`pve-manager\` e do \`pve-storage\`): o Proxmox 9 guarda o histórico
  com mais pontos que o 8, e depois da atualização a mesma resposta pode
  juntar passos diferentes; por isso a média, a cobertura, o total
  transferido e a tendência têm peso por tempo. Um histórico que ainda não
  tem arquivo vem como erro do Proxmox e é tratado como série sem dado. O
  nó não tem leitura e escrita de disco, só os guests. As métricas de
  pressão, que só existem na versão 9, ficam fora. O contêiner ganha a
  métrica \`rootfs\`. Na previsão há crescimento quando a mudança no
  período passa de 0,5% do tamanho ou quando faltam 90 dias ou menos;
  abaixo disso o estado é estável. \`top --by max\` ordena pelo maior ponto
  da série de médias. Os privilégios: \`Sys.Audit\` em \`/nodes/{node}\`,
  \`VM.Audit\` em \`/vms/{vmid}\` e \`Datastore.Audit\` ou
  \`Datastore.AllocateSpace\` em \`/storage/{storage}\`.`],
]);
ed("blk-b.md", [
  ["- Nó offline: a leitura falha com a causa, sem travar;", "- Histórico que ainda não tem arquivo no Proxmox: série sem dado, não\n  erro (DEC-009).\n- Nó offline: a leitura falha com a causa, sem travar;"],
]);
ed("blk-a.md", [
  ["| Status | Draft |", "| Status | Implementing |"],
  ["| Definition Gate | Pending |", "| Definition Gate | Passed |"],
  ["| Plan Gate | Pending |", "| Plan Gate | Passed |"],
  ["| Delivery Gate | Pending |", "| Delivery Gate | In Progress |"],
]);
console.log("ok");
