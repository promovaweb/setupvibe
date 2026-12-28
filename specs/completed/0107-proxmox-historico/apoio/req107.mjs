
const FR = {
  "FR-001": "`proxmox metrics node`, `guest` e `storage` devem ler o histórico de uso que o Proxmox guarda, nos períodos de hora, dia, semana, mês e ano, com a consolidação por média ou por máximo, a escolha de métricas e a redução da série a uma quantidade de pontos.",
  "FR-002": "Cada série deve vir com o resumo (mínimo, média, máximo, último valor, quando o máximo aconteceu, a porcentagem do total ou a taxa), a cobertura do período e a tendência (subindo, caindo, estável ou desconhecida).",
  "FR-003": "`proxmox metrics top` deve listar os guests que mais consumiram processador, memória, rede ou disco no período, pela média ou pelo máximo, por conexão ou por nó, com limite.",
  "FR-004": "`proxmox metrics forecast` deve estimar, pela tendência do histórico, em quantos dias cada armazenamento chega ao limiar, e dizer quando não há como estimar.",
  "FR-005": "A API do serviço deve ler em `GET /api/v1/proxmox/:connection/metrics/{node,guest,storage,top,forecast}` e descrever tudo no OpenAPI, sem operação de escrita.",
  "FR-006": "O MCP deve registrar a tool de leitura `proxmox_metrics`, com o resumo por padrão e os pontos sob pedido, por stdio e HTTP, nas quatro edições com Proxmox.",
  "FR-007": "A web deve mostrar o histórico em gráficos na página do nó, no detalhe do guest e na seção de armazenamento, com o seletor de período, os maiores consumidores e a previsão.",
  "FR-008": "A aba Proxmox da TUI deve ter a tela do histórico, com gráficos de barras, o seletor de período, os maiores consumidores e a previsão.",
};
const NFR = {
  "NFR-001": "erro com causa legível quando o alvo, o período, a métrica ou um valor não existe ou é inválido, ou falta a permissão; série sem dado não é erro, e um gráfico que falha não derruba a tela.",
  "NFR-002": "volume sob controle: a série sai reduzida a no máximo 500 pontos por métrica (120 no MCP, com o resumo por padrão), e a web e a TUI pedem só os pontos que mostram.",
  "NFR-003": "só leitura: nenhum command, rota ou tool desta spec envia requisição de escrita ao Proxmox nem existe no catálogo de operações.",
  "NFR-004": "paridade: o teste de paridade cobre os commands de `proxmox metrics` nas quatro edições e nas quatro superfícies.",
};
