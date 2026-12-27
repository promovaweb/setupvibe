### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T011 e T024 a T026.
2. Lote 2 (API e MCP): T012 a T017, T027 e T028.
3. Lote 3 (web, mockup e Storybook): T018 a T020 e T029 a T031.
4. Lote 4 (TUI): T021 a T023 e T032.
5. Lote 5 (manuais): T033.

T034 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0106 (módulo `shared/proxmox/` e a página do nó),
  publicadas até a `v2.0.0-dev.120`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Nomes e unidades das métricas diferentes entre versões do Proxmox → o
  lote 1 confere nos fontes (`pve-manager` e `pve-cluster`), normaliza os
  nomes e trata campo ausente sem erro.
- Centenas de pontos indo para um agente ou para o navegador → redução de
  pontos no núcleo, teto por superfície e resumo por padrão no MCP.
- Maiores consumidores com centenas de leituras numa conexão grande →
  teto de guests e de leituras simultâneas, com aviso.
- Previsão lida como promessa → dita como estimativa em toda superfície,
  sem número quando o histórico não sustenta.
- Gráfico que só funciona com cor ou com mouse → traço e rótulo por
  série, resumo em texto e tabela equivalente.
- Peso do componente de gráfico no primeiro carregamento da web → SVG
  próprio, sem biblioteca nova, atrás da carga sob demanda do Proxmox.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para o nó, `VM.Audit` para o guest e
  `Datastore.Audit` para o armazenamento. A lista vem da documentação; os
  lotes 1 e 5 conferem nos fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre a leitura do histórico, o resumo, a
  tendência, os maiores consumidores e a previsão de armazenamento.
  Servidores de métricas externos, alertas, notificações e histórico
  próprio ficam fora.
- **DEC-002**: sem tabela nova; nada do histórico é copiado.
- **DEC-003**: só leitura. Nenhum command desta spec tem `--yes` nem
  `--dry-run`, e nenhum entra no catálogo de operações.
- **DEC-004**: o núcleo reduz a série a no máximo 500 pontos por métrica
  (padrão 70). No MCP a tool devolve o resumo por padrão e os pontos só
  quando `points` vem, com teto de 120.
- **DEC-005**: a previsão é uma regressão linear sobre o uso do período
  (padrão `month`), com limiar padrão de 100%, e sai como estimativa. Sem
  crescimento ou com menos de uma semana de dados não há número.
- **DEC-006**: os commands ficam sob `proxmox metrics`: `node <nó>`,
  `guest <vmid>`, `storage <armazenamento>`, `top` e `forecast`. No MCP há
  uma tool de leitura, `proxmox_metrics`, com `resource`.
- **DEC-007**: a tendência compara a inclinação da regressão com a média da
  série: variação menor que 5% da média no período é estável.
- **DEC-008**: o gráfico da web é SVG próprio (`TimeSeries`), sem
  biblioteca nova, com tabela equivalente; na TUI são barras em texto.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do `pve-cluster`,
  do `pve-manager` e do `pve-storage`): o Proxmox 9 guarda o histórico
  com mais pontos que o 8, e depois da atualização a mesma resposta pode
  juntar passos diferentes; por isso a média, a cobertura, o total
  transferido e a tendência têm peso por tempo. Um histórico que ainda não
  tem arquivo vem como erro do Proxmox e é tratado como série sem dado. O
  nó não tem leitura e escrita de disco, só os guests. As métricas de
  pressão, que só existem na versão 9, ficam fora. O contêiner ganha a
  métrica `rootfs`. Na previsão há crescimento quando a mudança no
  período passa de 0,5% do tamanho ou quando faltam 90 dias ou menos;
  abaixo disso o estado é estável. `top --by max` ordena pelo maior ponto
  da série de médias. Os privilégios: `Sys.Audit` em `/nodes/{node}`,
  `VM.Audit` em `/vms/{vmid}` e `Datastore.Audit` ou
  `Datastore.AllocateSpace` em `/storage/{storage}`.
