
const FR = {
  "FR-001": "`proxmox guest console <vmid> --link` e `proxmox node console <nó> --link` devem mostrar o endereço do console na interface do Proxmox (noVNC para VM, xterm.js para contêiner e para o shell do nó), sem segredo no endereço, e o detalhe do guest e a lista de nós passam a trazer `console`: o tipo, se há console de texto, o motivo quando não há, o endereço e o command de terminal.",
  "FR-002": "`proxmox guest console <vmid>` deve ligar o terminal ao console de texto da máquina pela API: contêiner, ou VM com porta serial. Pede a sessão em `termproxy`, abre o WebSocket com a credencial da conexão, autentica com o tíquete, repassa teclas, saída e tamanho da janela, mantém a sessão viva e encerra com Ctrl+], devolvendo o terminal ao modo normal.",
  "FR-003": "Na conexão local, `proxmox guest console <vmid>` deve executar `qm terminal` ou `pct console` ligado ao terminal, e `proxmox node console <nó>` deve abrir o shell de um nó pela API (`termproxy` do nó); na conexão local ele diz que o terminal já está no nó.",
  "FR-004": "A API do serviço deve trazer `console` no detalhe do guest e em cada nó, descrever os campos no OpenAPI e recusar os dois commands em `POST /api/v1/operations`, porque pedem um terminal.",
  "FR-005": "O MCP deve registrar `proxmox_console` (leitura do endereço e do command, por `vmid` ou por `node`), por stdio e HTTP, nas quatro edições com Proxmox, sem nenhuma ação que abra sessão.",
  "FR-006": "A web deve oferecer Abrir console no detalhe do guest e Abrir shell em cada nó online, como links para a interface do Proxmox em outra aba, e mostrar o command de terminal com o botão de copiar.",
  "FR-007": "A aba Proxmox da TUI deve abrir o console de texto da máquina selecionada e o shell do nó em foco, cedendo o terminal à sessão e voltando à mesma tela, e mostrar o endereço do console gráfico quando não há console de texto.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma sessão aberta quando a máquina não existe, está desligada, é modelo ou não tem console de texto, quando o nó não existe ou está offline e quando a entrada não é um terminal; o terminal sempre volta ao modo normal.",
  "NFR-002": "o tíquete e a credencial da sessão nunca aparecem em saída, registro, erro, histórico de operações, resposta da API ou resultado do MCP, e o endereço do console não leva segredo; API, MCP e web não abrem sessão.",
  "NFR-003": "paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies, com a sessão marcada como de terminal.",
};
