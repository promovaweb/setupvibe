import fs from "node:fs";
const ids=process.argv.slice(2);const p="specs/in-progress/0096-proxmox-midia-boot-mover-disco/spec.md";
const L=fs.readFileSync(p,"utf8").split("\n");let on=false;
for(let i=0;i<L.length;i++){const m=L[i].match(/^- \[.\] (T\d{3}) /);if(m){on=ids.includes(m[1]);continue;}
 if(on&&/^  - \[ \] \*\*/.test(L[i]))L[i]=L[i].replace("- [ ]","- [x]");else if(!/^  - /.test(L[i])&&L[i].trim()!=="")on=false;}
fs.writeFileSync(p,L.join("\n"));
