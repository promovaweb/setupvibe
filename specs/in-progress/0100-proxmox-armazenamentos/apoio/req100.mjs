
const FR = {
  "FR-001": "`proxmox storage list` e `proxmox storage show <armazenamento>` devem ler os armazenamentos definidos no Proxmox: tipo, conteúdos aceitos, nós em que vale, se é compartilhado, se está ligado, os campos do tipo, o estado e o uso por nó, e quantos discos, imagens e backups cada um guarda, dizendo só se há senha ou chave, sem mostrar o valor.",
  "FR-002": "`proxmox storage create`, `proxmox storage set <armazenamento>` e `proxmox storage remove <armazenamento>` devem criar, alterar e remover a definição de armazenamento de pasta, NFS, CIFS, Proxmox Backup Server, LVM, LVM thin e ZFS, com validação antes do envio, plano com valor atual e novo, a senha lida só de `--password-stdin` ou `--password-env`, e a recusa de remover o armazenamento do sistema ou um que guarda discos de máquinas.",
  "FR-003": "A API do serviço deve ler os armazenamentos em `GET /api/v1/proxmox/:connection/storages` e um em `GET /api/v1/proxmox/:connection/storages/:storage`, aceitar os três commands de escrita em `POST /api/v1/operations` sem campo de segredo, criar armazenamento com senha em `POST /api/v1/proxmox/:connection/storages`, trocar a senha em `PUT /api/v1/proxmox/:connection/storages/:storage/secret` e descrever tudo no OpenAPI.",
  "FR-004": "O MCP deve registrar `proxmox_storage_config` (leitura) e `proxmox_storage_action` (criar, alterar e remover, com plano por padrão e confirmação, sem campo de segredo), por stdio e HTTP, nas quatro edições com Proxmox.",
  "FR-005": "A web deve mostrar na seção Armazenamento da página do Proxmox a tabela dos armazenamentos, o detalhe, os formulários de criar e alterar por tipo, com o campo de senha quando o tipo pede, e a remoção.",
  "FR-006": "A aba Proxmox da TUI deve ter a tela dos armazenamentos, com a lista, o detalhe e as ações de criar, alterar e remover, cada uma com plano, confirmação, progresso e resultado, e o campo de senha escondido.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o armazenamento ou o nó não existe, um valor é inválido, a opção não vale para o tipo ou falta a permissão; o erro do Proxmox chega inteiro.",
  "NFR-002": "a senha e a chave de um armazenamento não passam por argumento, por corpo de operação nem pelo contexto de um agente, e não aparecem em plano, resultado, registro, histórico nem leitura; o MCP não cria nem altera a senha.",
  "NFR-003": "o armazenamento do sistema do nó não é removido; um armazenamento com discos de máquinas não é removido; desligar um em uso por máquinas ligadas pede `--force`; remover tira só a definição e o plano diz que os dados ficam.",
  "NFR-004": "paridade: o teste de paridade cobre os cinco commands nas quatro edições e nas quatro superfícies.",
};
