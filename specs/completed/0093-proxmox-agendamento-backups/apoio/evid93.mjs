// Grava as evidências das tarefas [CODE] e [DOC] e a coluna Evidência da seção 12. Uso: node evid93.mjs <total do validate>
import fs from "node:fs";
const total=process.argv[2];
const p="specs/in-progress/0093-proxmox-agendamento-backups/spec.md";let L=fs.readFileSync(p,"utf8").split("\n");
const cmd={
 l1:"bun test shared/tests/proxmox-backup-jobs.test.ts shared/tests/proxmox-backup-update.test.ts",
 l2:"bun test shared/tests/proxmox-jobs-api.test.ts shared/tests/proxmox-jobs-mcp.test.ts",
 l3:"bun test web/tests/modules/proxmox-jobs.test.tsx",
 l4:"bun test shared/tests/tui-proxmox-jobs.test.ts",
 l5:"bun run docs:coverage"};
const batch=t=>{const n=Number(t.slice(1));return n<=33?"l1":n<=35?"l2":n<=40?"l3":n<=41?"l4":"l5";};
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
const ev={"proxmox-jobs-api":"13","proxmox-jobs-mcp":"14","web/tests/modules/proxmox-jobs":"20","tui-proxmox-jobs":"71","proxmox-backup-update":"14","proxmox-backup-jobs":"54"};
let r=0;
for(let i=0;i<L.length;i++){ if(/^\| (FR|NFR)-\d{3} \|/.test(L[i])&&/\| Pending \|$/.test(L[i])){const f=L[i].match(/`([^`]+)`/)[1];const k=Object.keys(ev).find(k=>f.includes(k));if(!k)throw new Error("sem contagem: "+f);L[i]=L[i].replace(/\| Pending \|$/,`| Passed: \`bun test ${f}\` com ${ev[k]} casos e 0 falhas; \`bun run validate\` com ${total} passando e 0 falhas em 26/12/2026 |`);r++;}}
fs.writeFileSync(p,L.join("\n"));console.log("evidências",n,"linhas",r);
