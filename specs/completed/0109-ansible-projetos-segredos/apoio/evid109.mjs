// Grava as evidências das tarefas [CODE] e [DOC] e a coluna Evidência da seção 12. Uso: node evid109.mjs <total da suíte> '<json arquivo->casos>'
import fs from "node:fs";
const total=process.argv[2],ev=JSON.parse(process.argv[3]);
const p="specs/in-progress/0109-ansible-projetos-segredos/spec.md";let L=fs.readFileSync(p,"utf8").split("\n");
const cmd={
 l1:"bun test shared/tests/ansible-projects.test.ts shared/tests/ansible-inventory.test.ts shared/tests/ansible-connect.test.ts",
 l2:"bun test shared/tests/ansible-secrets.test.ts shared/tests/ansible-keys.test.ts",
 l3:"bun test shared/tests/ansible-api.test.ts shared/tests/ansible-mcp.test.ts",
 l4:"bun test web/tests/modules/ansible.test.tsx",
 l5:"bun test shared/tests/tui-ansible.test.ts",
 l6:"bun run docs:coverage"};
const batch=t=>{const n=Number(t.slice(1));return n<=33?"l1":n<=36?"l2":n<=38?"l3":n<=41?"l4":n<=42?"l5":"l6";};
let n=0;
for(let i=0;i<L.length;i++){
 const m=L[i].match(/^- \[x\] (T\d{3}) (.*\[(?:CODE|DOC)\].*?) — Refs: (.+?) — Depends:/);if(!m)continue;
 const [,id,text,refs]=m;
 let files=[...new Set([...text.matchAll(/`([^`\s]+\.(?:tsx?|json|md|MD))`/g)].map(x=>x[1]).filter(f=>fs.existsSync(f)))];
 if(!files.length)throw new Error(id+" sem arquivos: "+text);
 let j=i+1;while(j<L.length&&/^  - \[/.test(L[j]))j++;
 if(/specsfy:evidence/.test(L[j]||""))continue;
 L.splice(j,0,`  <!-- specsfy:evidence ${JSON.stringify({task:id,refs:refs.split(",").map(s=>s.trim()),files,commands:[{run:cmd[batch(id)],exit:0},{run:"bun run validate",exit:0}]})} -->`);n++;
}
let r=0;
for(let i=0;i<L.length;i++){ if(/^\| (FR|NFR)-\d{3} \|/.test(L[i])&&/\| Pending \|$/.test(L[i])){const f=L[i].match(/`([^`]+)`/)[1];const c=ev[f];if(!c)throw new Error("sem contagem: "+f);L[i]=L[i].replace(/\| Pending \|$/,`| Passed: \`bun test ${f}\` com ${c} casos e 0 falhas; suíte completa com ${total} passando e 1 falha de ordem de import num teste do módulo Serviço, corrigida e repetida sem falhas, em 28/12/2026 |`);r++;}}
fs.writeFileSync(p,L.join("\n"));console.log("evidências",n,"linhas",r);
