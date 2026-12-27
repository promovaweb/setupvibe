
const FR = {
  "FR-001": "`proxmox disk list` e `show` e `proxmox disk pool list` e `show` devem ler os discos de cada nó com o uso, a saúde e o desgaste, o SMART e as partições de um disco, e os grupos LVM, os pools LVM-thin, os pools ZFS e os diretórios com o tamanho, o livre, os discos e o armazenamento ligado.",
  "FR-002": "`proxmox disk init` e `proxmox disk wipe` devem inicializar um disco vazio com GPT e limpar um disco que já foi usado, com plano, a recusa de disco em uso e de disco do sistema, e o caminho digitado para limpar.",
  "FR-003": "`proxmox disk pool create` deve criar um grupo LVM, um pool LVM-thin, um pool ZFS (com nível, compressão e ashift) ou um diretório (ext4 ou xfs) sobre discos sem uso, registrando o armazenamento por padrão, com a validação da quantidade de discos por nível.",
  "FR-004": "`proxmox disk pool remove` deve remover um pool com o nome digitado, opcionalmente tirando o armazenamento registrado e limpando os discos, e recusar quando o armazenamento guarda disco de alguma máquina.",
  "FR-005": "A API do serviço deve ler em `GET /api/v1/proxmox/:connection/{disks,disks/detail,disk-pools,disk-pools/detail}`, aceitar as quatro escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_disks` (leitura) e `proxmox_disks_action` (inicializar disco e criar pool, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox, sem limpar disco nem remover pool.",
  "FR-007": "A web deve mostrar a seção Discos na página do Proxmox, com a lista de discos, o detalhe com SMART, os pools, e as ações de inicializar, criar pool, limpar e remover.",
  "FR-008": "A aba Proxmox da TUI deve ter a tela dos discos e dos pools, com o detalhe e as mesmas ações, cada uma com plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o disco, o pool, o nó ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "todo plano e toda confirmação que toca um disco mostra o caminho, o modelo, o número de série e o tamanho, para o operador não errar de disco; o caminho sozinho nunca basta.",
  "NFR-003": "nenhuma ação toca num disco em uso nem no disco do sistema; limpar um disco e remover um pool pedem o nome digitado, que o MCP não tem; um pool cujo armazenamento guarda disco de máquina nunca é removido.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de `proxmox disk` nas quatro edições e nas quatro superfícies.",
};
