
const FR = {
  "FR-001": "`proxmox node show`, `service list`, `update list` e `changelog`, `dns show`, `time show`, `certificate list`, `log`, `task list` e `task show` devem ler o estado detalhado do nó, a assinatura e os repositórios, os serviços, as atualizações pendentes com as notas, o DNS, a hora, os certificados com a validade, os registros do sistema e as tarefas com o registro de cada uma.",
  "FR-002": "`proxmox node service start`, `stop`, `restart` e `reload` devem agir sobre um serviço do nó, com plano, a recusa de parar um serviço essencial para a conexão e a opção a mais para reiniciá-lo.",
  "FR-003": "`proxmox node update refresh` e `plan`, `dns set` e `time set` devem atualizar a lista de pacotes, mostrar o guia de instalação sem instalar nada, e mudar o DNS e o fuso com o valor atual e o novo no plano.",
  "FR-004": "`proxmox node power reboot` e `shutdown` devem reiniciar e desligar o nó com o nome digitado, mostrando as máquinas ligadas, o quórum e se a conexão passa pelo nó, e recusar a perda de quórum sem a opção a mais.",
  "FR-005": "A API do serviço deve ler em `GET /api/v1/proxmox/:connection/nodes/:node/{status,services,updates,updates/changelog,dns,time,certificates,log,tasks,tasks/detail}`, aceitar as escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_node` (leitura, com os registros como últimas linhas com filtro de tempo) e `proxmox_node_action` (serviço não essencial, atualizar a lista, DNS e fuso, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox, sem energia nem serviço essencial.",
  "FR-007": "A web deve ter a página do nó, com o resumo, os serviços, as atualizações, a rede e a hora, os certificados, os registros e as tarefas, e as ações de serviço, de DNS, de fuso e de energia.",
  "FR-008": "A aba Proxmox da TUI deve ter a tela do nó com as mesmas partes e ações, cada ação com plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o nó, o serviço, o pacote ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.",
  "NFR-002": "os registros do sistema e das tarefas saem com segredos mascarados e com limite de linhas em toda superfície; no MCP vêm como últimas linhas com filtro de tempo, nunca como fluxo.",
  "NFR-003": "nenhuma ação derruba a conexão ou o cluster em silêncio: parar um serviço essencial é recusado, reiniciá-lo e perder o quórum pedem a opção a mais, a energia pede o nome do nó digitado, e o MCP não tem energia nem serviço essencial.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de `proxmox node` nas quatro edições e nas quatro superfícies.",
};
