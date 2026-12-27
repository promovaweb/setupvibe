
const FR = {
  "FR-001": "`proxmox firewall show`, `rule list`, `group list` e `show`, `alias list`, `ipset list` e `show`, `macros` e `log` devem ler o firewall do Proxmox no datacenter, num nó (`--node`) ou numa máquina (`--guest`): opções, regras, grupos de segurança, aliases, conjuntos de IP, macros e as últimas linhas do log, dizendo se a porta de gerência está coberta por uma regra ligada.",
  "FR-002": "`proxmox firewall rule add`, `set`, `move` e `remove` devem criar, alterar, ligar, desligar, mover e remover regras no datacenter, num nó, numa máquina ou num grupo de segurança, com validação antes do envio, plano com valor atual e novo e o digest do Proxmox para não gravar sobre uma lista que mudou.",
  "FR-003": "`proxmox firewall group create`, `set` e `remove`, `alias create`, `set` e `remove`, `ipset create`, `remove`, `add` e `delete` e `options set` devem gerir os grupos de segurança, os aliases, os conjuntos de IP com as entradas e as opções de cada nível (ligado, políticas e, na máquina, os filtros), com plano e a recusa de remover o que está em uso.",
  "FR-004": "A API do serviço deve ler o firewall em `GET /api/v1/proxmox/:connection/firewall/{summary,rules,groups,aliases,ipsets,macros,log}`, com os parâmetros de nível, aceitar as escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.",
  "FR-005": "O MCP deve registrar `proxmox_firewall` (leitura) e `proxmox_firewall_action` (as escritas, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox.",
  "FR-006": "A web deve mostrar a seção Firewall na página do Proxmox, com o seletor de nível, o estado, as abas Regras, Grupos, Aliases, Conjuntos de IP e Opções, o detalhe, os formulários de criar e alterar, mover, ligar e desligar e a remoção.",
  "FR-007": "A aba Proxmox da TUI deve ter a tela do firewall, com o nível, o estado, as cinco listas, o detalhe e as ações de criar, alterar, mover, ligar, desligar e remover, cada uma com plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando o nó, a máquina, o grupo, o conjunto, a macro ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro.",
  "NFR-002": "o SetupVibe não tranca a gerência para fora: ligar o firewall do datacenter, pôr a política de entrada em DROP ou REJECT, ou remover, desligar ou alterar a única regra ligada que aceita a porta 8006 é recusado sem `--allow-lockout`, que o MCP não tem; a leitura diz se a gerência está coberta.",
  "NFR-003": "nenhuma escrita grava sobre uma lista que mudou: alterar, mover e remover levam o digest lido no plano, e a recusa do Proxmox vira a indicação de ler de novo; alterar sem mudança não envia nada.",
  "NFR-004": "paridade: o teste de paridade cobre os commands do firewall nas quatro edições e nas quatro superfícies.",
};
