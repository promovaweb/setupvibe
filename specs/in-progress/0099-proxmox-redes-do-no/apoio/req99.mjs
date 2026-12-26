
const FR = {
  "FR-001": "`proxmox network list` e `proxmox network show <interface>` devem ler as interfaces de rede de um nó (física, bridge, bond e VLAN): tipo, estado, início no boot, endereços, gateway, portas ou membros, VLAN, MTU e comentário, com a diferença das mudanças pendentes, a marca da interface de gerência e quem usa cada bridge.",
  "FR-002": "`proxmox network create`, `proxmox network set <interface>` e `proxmox network remove <interface>` devem gravar a criação, a alteração e a remoção de bridge, VLAN e bond como mudança pendente do nó, com validação antes do envio, plano com valor atual e novo, e a recusa de tocar a interface de gerência sem `--allow-management`.",
  "FR-003": "`proxmox network apply` deve aplicar as mudanças pendentes de um nó, mostrando a diferença no plano e acompanhando a tarefa, e `proxmox network revert` deve descartá-las; os dois dizem que não há o que fazer quando nada está pendente.",
  "FR-004": "A API do serviço deve ler a rede do nó em `GET /api/v1/proxmox/:connection/network` e uma interface em `GET /api/v1/proxmox/:connection/network/:iface`, aceitar os cinco commands de escrita em `POST /api/v1/operations` e descrever tudo no OpenAPI.",
  "FR-005": "O MCP deve registrar `proxmox_network` (leitura) e `proxmox_network_action` (criar, alterar, remover, aplicar e descartar, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox.",
  "FR-006": "A web deve mostrar a seção Rede na página do Proxmox, com a tabela de interfaces por nó, o detalhe, os formulários de criar e alterar por tipo, a remoção, e a faixa de mudanças pendentes com Aplicar e Descartar.",
  "FR-007": "A aba Proxmox da TUI deve ter a tela da rede do nó em foco, com a lista, o detalhe, as mudanças pendentes e as ações de criar, alterar, remover, aplicar e descartar, cada uma com plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o nó ou a interface não existe, o nó está offline, um valor é inválido ou falta a permissão; o erro do Proxmox chega inteiro.",
  "NFR-002": "nenhuma mudança vale sem o passo explícito de aplicar; o plano de aplicar mostra a diferença; a interface pela qual o nó é alcançado não é removida, e só é alterada ou aplicada com `--allow-management`, com o aviso de que o nó pode ficar inalcançável.",
  "NFR-003": "paridade: o teste de paridade cobre os sete commands nas quatro edições e nas quatro superfícies.",
};
