// Aplica a DEC-009 (achados do lote 1) às fontes do gerador da spec 0105.
import fs from "node:fs";
const dir = new URL(".", import.meta.url).pathname;
const ed = (f, pairs) => { let s = fs.readFileSync(dir + f, "utf8"); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(f + ": " + a.slice(0, 70)); s = s.replace(a, b); } fs.writeFileSync(dir + f, s); };
ed("head105.mjs", [
  [`  Scenario: execução
    When o operador confirma com "--confirm /dev/sdb"
    Then a requisição é PUT /nodes/pve1/disks/wipedisk com disk "/dev/sdb"`,
   `  Scenario: execução pela conexão local
    Given uma conexão local
    When o operador confirma com "--confirm /dev/sdb"
    Then a requisição é PUT /nodes/pve1/disks/wipedisk com disk "/dev/sdb"

  Scenario: por token de API
    Then o plano sai, com o aviso de que a limpeza não parte dali, e a execução é recusada antes de qualquer requisição, com o comando do nó`],
  [`      | raidz3 | 4      | recusa: pede pelo menos 5         |`,
   `      | raidz3 | 4      | recusa: pede pelo menos 5         |
      | single | 2      | recusa: pede o nível              |`],
]);
ed("blk-g.md", [
  [`- **DEC-008**: na web os discos ganham uma seção na página do Proxmox, sem
  rota nova.`,
   `- **DEC-008**: na web os discos ganham uma seção na página do Proxmox, sem
  rota nova.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do \`pve-storage\`):
  a rota \`wipedisk\` não declara permissão, e o Proxmox recusa todo token,
  inclusive os de \`root@pam\`. Limpar um disco executa só pela conexão
  local; por token o plano sai com o aviso e a execução é recusada com o
  comando do nó. As outras rotas servem a um token com \`Sys.Audit\` (ler) e
  \`Sys.Modify\` (mudar), mais \`Datastore.Allocate\` em \`/storage\` para
  registrar ou tirar o armazenamento. O ZFS reserva nomes (\`mirror\`,
  \`raidz\`, \`spare\`, \`draid\` e \`log\` no começo), e eles são recusados.
  O nível \`single\` aceita um disco só. Um nome que já existe como
  armazenamento é recusado mesmo em outro nó. O pool do sistema (\`pve\`,
  \`rpool\` ou o que divide disco com ele, incluído o \`local-lvm\` padrão)
  nunca é removido. Um disco entregue inteiro a uma máquina conta como em
  uso. O desgaste sai como o que já foi gasto, em porcentagem. O Proxmox
  não informa o disco de um diretório: ele só aparece quando um único
  serve, marcado como deduzido.`],
]);
ed("blk-b.md", [
  ["- Nó offline: a lista traz os outros nós e avisa.", "- Limpar disco por token de API: o Proxmox recusa todo token nessa rota; a\n  execução vale só pela conexão local (DEC-009).\n- Nó offline: a lista traz os outros nós e avisa."],
]);
console.log("ok");
