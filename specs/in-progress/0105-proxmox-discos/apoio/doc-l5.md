## O que documentar (spec 0105, já implementado)

Leia `setupvibe/specs/in-progress/0105-proxmox-discos/spec.md` (com a
DEC-009) e os relatórios dos lotes 1 a 4 na mesma pasta. Em resumo:

- os oito commands de `proxmox disk` (`list`, `show`, `init`, `wipe`) e de
  `proxmox disk pool` (`list`, `show`, `create`, `remove`), nas edições
  `remote`, `omarchy`, `linux` e `server`, com todas as opções e os padrões
  de cada uma, tirados da ajuda real do binário (`--help` de cada command):
  `--unused`, `--confirm`, `--expect-serial`, `--kind`, `--device`,
  `--no-storage`, `--raid`, `--ashift`, `--compression`, `--filesystem`,
  `--confirm-name`, `--cleanup-config`, `--cleanup-disks`,
  `--volume-group`;
- o que é cada coisa, em uma frase: disco físico e partição, GPT, SMART,
  saúde e desgaste, grupo de volumes LVM, pool LVM-thin, pool ZFS e os
  níveis (single, mirror, raid10, raidz, raidz2, raidz3, com a quantidade
  mínima de discos e quantos podem falhar), ashift, compressão, diretório,
  e a diferença entre o pool e o armazenamento do Proxmox registrado sobre
  ele;
- uma tabela que ajuda a escolher o tipo de pool: para que serve cada um, o
  que guarda (discos de máquina, backups, ISOs), se tem snapshot e
  redundância;
- as proteções, com o motivo de cada uma: o disco do sistema nunca é
  tocado; disco em uso é recusado; disco entregue inteiro a uma máquina
  conta como em uso; o plano mostra modelo, número de série e tamanho;
  `--expect-serial` e por que `/dev/sdX` muda entre reinícios; limpar pede
  `--confirm <caminho>` e remover pede `--confirm-name <nome>`; pool com
  disco de máquina e pool do sistema (incluído o `local-lvm` padrão) nunca
  saem; os nomes que o ZFS reserva; nome que já existe como armazenamento;
- o limite que o Proxmox impõe (DEC-009): limpar um disco só executa pela
  conexão local, porque a rota recusa todo token; por token sai o plano com
  o aviso e o comando do nó;
- os privilégios (tabela do relatório do lote 1): `Sys.Audit` para ler,
  `Sys.Modify` para mudar e `Datastore.Allocate` em `/storage` para
  registrar ou tirar o armazenamento;
- a API: as leituras `disks`, `disks/detail`, `disk-pools` e
  `disk-pools/detail` (com `volume_group`), as quatro operações com as
  opções em hífen, e a regra de que `expect-serial` vai já no pedido do
  plano;
- o MCP: `proxmox_disks` e `proxmox_disks_action` (97 tools), com `dry_run`
  verdadeiro por padrão e `confirm: true`; inicializa disco vazio e cria
  pool; não limpa disco, não remove pool e recusa os campos que pedem isso;
- a web: a seção Discos, o detalhe com SMART, Novo pool, Inicializar,
  Limpar e Remover com o texto digitado;
- a TUI: a tecla nova (relatório do lote 4) e as ações da tela;
- o que fica de fora: Ceph, iSCSI, dRAID, cache e log do ZFS, trocar disco,
  ampliar pool, scrub e testes de SMART;
- o que não foi conferido: nada rodou contra um Proxmox real.

Um exemplo completo do começo ao fim, nos manuais das quatro edições, em
português e inglês: ver os discos sem uso, criar um pool ZFS em espelho com
dois discos e `--expect-serial`, conferir o pool e o armazenamento
registrado, e criar um diretório para backups num terceiro disco.

Corrija também as contagens de tools do MCP que estiverem defasadas nos
manuais (achado do lote 5 da spec 0104): conte pelo binário ou pelos testes
`mcp-tools` e `docs-mcp-reference`, por edição, e escreva o número real.

