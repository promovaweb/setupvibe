
const FR = {
  "FR-001": "`proxmox pool list` e `show`, `proxmox tag list` e `show`, `proxmox guests --tag` e `proxmox bulk plan` devem ler os pools de recursos com os membros e o uso somado, as etiquetas em uso com as regras do datacenter, e resolver a seleção de um grupo por etiqueta, pool, nó, tipo e VMIDs.",
  "FR-002": "`proxmox pool create`, `set`, `add`, `drop` e `remove` devem criar um pool, editar o comentário, pôr e tirar guests e armazenamentos, mover um guest de pool só com a opção a mais, e remover só um pool vazio, com o nome digitado.",
  "FR-003": "`proxmox tag add` e `remove` devem pôr e tirar uma etiqueta de um guest ou de uma seleção, mostrando no plano as etiquetas de antes e de depois de cada um.",
  "FR-004": "`proxmox bulk start`, `shutdown`, `stop`, `reboot` e `suspend` devem agir sobre a seleção com um limite de simultâneos, acompanhar cada tarefa, seguir depois de uma falha, e pedir a quantidade de guests digitada em tudo que não seja ligar.",
  "FR-005": "`proxmox node guests start`, `stop` e `migrate` devem ligar, desligar e migrar todos os guests de um nó, com o plano por guest e o nome do nó digitado para desligar e migrar.",
  "FR-006": "A API do serviço deve ler em `GET /api/v1/proxmox/:connection/{pools,pools/detail,tags,tags/detail,bulk/selection}`, aceitar as escritas em `POST /api/v1/operations` com o andamento por guest e descrever tudo no OpenAPI.",
  "FR-007": "O MCP deve registrar `proxmox_groups` (leitura) e `proxmox_groups_action` (pool sem remover, etiquetas e ligar um grupo, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox.",
  "FR-008": "A web deve ter a seção Grupos na página do Proxmox, a seleção múltipla com a barra de ações em grupo na lista de guests, e as ações de nó inteiro na página do nó.",
  "FR-009": "A aba Proxmox da TUI deve ter a tela de grupos e as ações em grupo sobre a seleção múltipla, cada ação com plano, confirmação, progresso por guest e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o pool, a etiqueta, o guest, o nó ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "todo plano e toda seleção identificam cada guest pelo VMID, pelo nome, pelo tipo, pelo nó e pelo estado, e dizem quantos ficaram fora e por quê.",
  "NFR-003": "nenhuma ação em grupo derruba máquinas em silêncio: desligar, parar, reiniciar e suspender pedem a quantidade digitada e recusam quando a seleção mudou; desligar e migrar um nó inteiro e remover um pool pedem o nome digitado; o MCP só liga.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de `proxmox pool`, `proxmox tag`, `proxmox bulk` e `proxmox node guests` nas quatro edições e nas quatro superfícies.",
};
