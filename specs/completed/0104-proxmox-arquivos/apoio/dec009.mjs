// Aplica a DEC-009 (achados do lote 1) às fontes do gerador da spec 0104.
import fs from "node:fs";
const dir = new URL(".", import.meta.url).pathname;
const ed = (f, pairs) => { let s = fs.readFileSync(dir + f, "utf8"); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(f + ": " + a.slice(0, 70)); s = s.replace(a, b); } fs.writeFileSync(dir + f, s); };
ed("head104.mjs", [
  [`  Scenario: por token de API
    Then escrever e remover são recusados antes de qualquer requisição, com o caminho do arquivo no nó e o motivo`,
   `  Scenario: por token de API
    Then escrever é recusado antes de qualquer requisição, com o caminho do arquivo no nó e o motivo
    And remover vale: a requisição é DELETE /nodes/pve1/storage/local/content/local:snippets/base-user.yaml`],
  [`    Then a requisição é PUT /nodes/pve1/qemu/100/config com cicustom "user=local:snippets/base-user.yaml"`,
   `    Then a requisição é POST /nodes/pve1/qemu/100/config com cicustom "user=local:snippets/base-user.yaml"`],
  [`  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é DELETE /nodes/pve1/storage/local/content/local:import/noble-server-cloudimg-amd64.qcow2`,
   `  Scenario: execução
    When o operador confirma com "--confirm local:import/noble-server-cloudimg-amd64.qcow2"
    Then a requisição é DELETE /nodes/pve1/storage/local/content/local:import/noble-server-cloudimg-amd64.qcow2`],
  [`  Scenario: tipo pela extensão
    Then ".iso" vai como "iso", ".tar.zst" como "vztmpl" e ".qcow2", ".raw" e ".vmdk" como "import"`,
   `  Scenario: tipo pela extensão
    Then ".iso" vai como "iso", ".tar.zst" como "vztmpl" e ".qcow2", ".raw" e ".vmdk" como "import"
    And um ".img" com "--kind disk" ganha a extensão do formato lido no começo do arquivo`],
]);
ed("blk-g.md", [
  [`- **DEC-008**: o envio pela conexão local copia o arquivo para a pasta do
  armazenamento quando ele é de pasta; quando não é, recusa com o motivo.`,
   `- **DEC-008**: o envio pela conexão local copia o arquivo para a pasta do
  armazenamento quando ele é de pasta; quando não é, recusa com o motivo.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do \`pve-storage\` e
  do \`qemu-server\`): a API apaga um snippet, então \`snippet remove\` vale
  também por token; ler e gravar o conteúdo seguem só pela conexão local.
  \`image remove\` de imagem de disco usa \`--confirm <volume>\`, como as
  outras imagens. O \`upload\` do Proxmox exige o tamanho do arquivo,
  substitui sem avisar e grava antes em \`/var/tmp\` do nó: o SetupVibe
  envia o tamanho, confere se o arquivo já existe antes de enviar e recusa
  o que não cabe no espaço livre. O \`cicustom\` vai por \`POST /config\`,
  que devolve tarefa. Um \`.img\` enviado como disco ganha a extensão do
  formato real, porque o conteúdo \`import\` não aceita \`.img\`. OVA e OVF
  não entram na lista de discos. Na leitura, \`custom\` do cloud-init vira
  um objeto por parte. A lista de snippets pede \`Datastore.Allocate\`: sem
  ele o Proxmox os omite sem erro, e a leitura avisa.`],
  ["- O token da conexão tem `Datastore.AllocateTemplate` no armazenamento para\n  enviar, `Datastore.Allocate` para remover,", "- O token da conexão tem `Datastore.AllocateTemplate` no armazenamento para\n  enviar, `Datastore.Allocate` para remover e para ver os snippets,"],
]);
ed("blk-b.md", [
  ["- Snippets por token de API: só a lista; ler, gravar e remover dizem o\n  caminho no nó e o motivo.", "- Snippets por token de API: a lista e a remoção; ler e gravar dizem o\n  caminho no nó e o motivo. Sem `Datastore.Allocate` a lista vem vazia sem\n  erro, e a leitura avisa."],
]);
console.log("ok");
