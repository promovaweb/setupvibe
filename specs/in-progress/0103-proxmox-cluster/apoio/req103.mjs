
const FR = {
  "FR-001": "`proxmox cluster status`, `cluster options show`, `cluster join-info`, `proxmox ha status`, `ha resource list` e `show` e `ha group list` e `show` devem ler o cluster (nome, quórum, votos, nós e enlaces), as opções do datacenter e a alta disponibilidade (recursos, grupos e estado do gerente), sem nenhum segredo.",
  "FR-002": "`proxmox cluster options set`, `ha resource add`, `set`, `remove`, `migrate` e `relocate` e `ha group create`, `set` e `remove` devem mudar as opções do datacenter e gerir os recursos e os grupos de alta disponibilidade, com validação antes do envio e plano com valor atual e novo.",
  "FR-003": "`proxmox cluster create`, `cluster join` e `cluster node remove` devem criar um cluster e remover um nó desligado pela conexão local, com os avisos no plano e a confirmação pelo nome, e recusar por token de API com o comando do `pvecm`; `cluster join` só mostra o plano, os avisos e o `pvecm add`, sem opção de senha.",
  "FR-004": "A API do serviço deve ler o cluster e a alta disponibilidade em `GET /api/v1/proxmox/:connection/cluster/{status,options,join-info}` e `/ha/{status,resources,groups}`, aceitar as escritas em `POST /api/v1/operations`, com o plano da entrada num cluster por `dry_run`, e descrever tudo no OpenAPI.",
  "FR-005": "O MCP deve registrar `proxmox_cluster` (leitura) e `proxmox_cluster_action` (opções e alta disponibilidade, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox; criar cluster, juntar nó e remover nó são recusados.",
  "FR-006": "A web deve mostrar a seção Cluster na página do Proxmox, com o estado, as abas Nós, Alta disponibilidade, Grupos e Opções, o detalhe, os formulários e as ações de criar cluster, entrar num cluster e remover nó.",
  "FR-007": "A aba Proxmox da TUI deve ter a tela do cluster, com o estado, as quatro listas, o detalhe e as ações, cada uma com plano, confirmação, progresso e resultado, e o guia de entrada num cluster com o `pvecm add`.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o nó, a máquina, o grupo ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "nenhuma superfície pede, recebe ou guarda a senha do outro nó: a entrada num cluster é feita no nó, pelo `pvecm add`; a credencial de uma URL de proxy vem mascarada.",
  "NFR-003": "o SetupVibe não derruba o cluster: remover nó só vale para nó desligado, que não é o da conexão e cuja saída não tira o quórum; criar cluster, entrar num cluster e remover nó pedem o nome digitado e o MCP não os faz; a leitura avisa quando não há quórum.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de cluster e de alta disponibilidade nas quatro edições e nas quatro superfícies.",
};
