const T = fs.readFileSync(new URL("./tpl95.txt", import.meta.url), "utf8").split("\n");
const tpl = (a, b) => eval("`" + T.slice(a - 1, b).join("\n") + "`");
const raw = (name) => fs.readFileSync(new URL("./" + name, import.meta.url), "utf8");
const swap = (s, pairs) => { for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error("falta: " + a); s = s.replace(a, () => b); } return s; };
const dod = T.findIndex((l) => l.startsWith("### 18. Definition of Done")) + 1;
const eff = T.findIndex((l) => l.startsWith("## Effort history")) + 1;
const spec = [
  raw("blk-a.md"),
  tpl(205, 217) + "\n",
  raw("blk-b.md"),
  tpl(237, 244) + "\n",
  raw("blk-c.md"),
  swap(tpl(261, 268) + "\n", [["Nenhuma: a spec não cria nem altera tabela.", "`migrations/service/0008_ansible_projects.ts`, aditiva, registrada em\n`SERVICE_MIGRATIONS`."]].filter(([a]) => tpl(261, 268).includes(a)).concat([["Sem ORM e sem tabela nova.", "Sem ORM: funções de acesso em `projects.ts`."], ["Nenhuma consulta nova ao `service.db`.", "Leitura e escrita da tabela `ansible_projects`."]].filter(([a]) => tpl(261, 268).includes(a)))),
  raw("blk-d.md"),
  tpl(281, 284) + "\n",
  raw("blk-e.md"),
  tpl(327, 331) + "\n",
  raw("blk-f.md"),
  swap(tpl(403, 475) + "\n", [
    ["Seção 7, FR-007 e FR-008.", "Seção 7, FR-008 e FR-009."],
    ["API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.", "Nenhuma API de rede: os programas do Ansible instalado na máquina."],
    ["Documentação pública da API do Proxmox VE, citada na seção 2.", "Documentação pública do Ansible, citada na seção 2."],
    ["código. O transporte é injetado, como nas specs 0090 a 0094: os testes usam\num transporte falso que registra as requisições e devolve respostas\ngravadas.", "código. O processo do Ansible é injetado: os testes usam um executor falso\nque registra os argumentos, a entrada e o ambiente e devolve saídas\ngravadas do Ansible real. Um ensaio fora da suíte usa o Ansible instalado e\numa máquina descartável."],
  ]),
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-28 | 9 | Estimativa inicial: módulo novo com projetos, edição de inventário que preserva comentários, segredos do Ansible Vault e chaves por ambiente, em cinco superfícies e seis edições, com uma tabela nova e tratamento de segredo em todas as camadas. |\n",
].join("");
fs.writeFileSync(out, spec);
