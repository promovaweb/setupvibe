## O pedido

Os lotes 1 a 3 da spec 0107 entregaram, na CLI, na API, no MCP e na web, o
histórico de uso do Proxmox: a série de cada nó, máquina, contêiner e
armazenamento, com o resumo, a tendência, os maiores consumidores e a
previsão. Este lote põe tudo isso na aba Proxmox da TUI. Os manuais ficam
para o lote 5.

## As regras deste lote (leia duas vezes)

- **Só leitura**: a tela não executa command de escrita, não tem plano nem
  confirmação.
- **Lacuna não é zero**: um ponto sem dado aparece como espaço vazio na
  barra, com um sinal próprio, nunca como barra de altura zero igual a um
  valor baixo.
- **Só os pontos que cabem** (NFR-002): a tela pede `points` conforme a
  largura do painel e pede de novo quando o terminal muda de tamanho.
- **A previsão é estimativa**: o texto diz isso. Armazenamento estável,
  encolhendo ou com pouco histórico diz o estado, sem número.
- **Tendência e previsão com símbolo, cor e palavra**, nunca só cor.
- **Não roube tecla de outra ação**: liste TODAS as teclas que a aba
  Proxmox trata fora de uma tela aberta (`ACTION_KEYS`, `LIFECYCLE_KEYS`,
  `BACKUP_KEYS`, `JOB_KEYS`, `HARDWARE_KEYS`, `MEDIA_KEYS`,
  `PROVISION_KEYS`, `NETWORK_KEYS`, `STORAGE_KEYS`, `ACCESS_KEYS`,
  `WALL_KEYS`, `CLUSTER_KEYS`, as teclas das specs 0104 a 0106,
  `CLOUD_KEY`, `CONSOLE_KEY` e as teclas soltas do `proxmox.ts`) e as de
  `shared/parity.ts`, ponha a lista no relatório, e escreva um teste que
  prova que nenhuma tecla nova tira uma antiga. O histórico ganha uma tela
  própria, numa tecla livre que chegue à tela (as maiúsculas `F`, `K` e `J`
  não chegam; veja os relatórios dos lotes 4 das specs 0102 a 0106; `.` e
  `~` são candidatas, se estiverem livres e chegarem). A tela abre no alvo
  selecionado: nó, guest ou armazenamento.

## Leia antes

1. `setupvibe/specs/in-progress/0107-proxmox-historico/spec.md`: AC-021,
   AC-022, AC-023, FR-008, FR-004, NFR-001, NFR-002, NFR-004, a seção 10 e
   a seção 17, com a DEC-009.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato das leituras e
   as funções do núcleo) e o do lote 3 (como a web resolveu os gráficos, o
   seletor de período e os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-storage.ts` (medidores e barras),
   `proxmox-node.ts`, `proxmox-node-panel.ts` e `proxmox-node-forms.ts` (o
   modelo mais recente de tela aberta por tecla, com partes), e os testes
   `setupvibe/shared/tests/tui-proxmox-node.test.ts` e
   `tui-proxmox-disks.test.ts`. Veja também como outras abas da TUI
   desenham gráfico de barras (procure em `shared/tui/` por barras e
   medidores) e reaproveite.
5. `setupvibe/shared/proxmox/metrics.ts`, e como o command desenha as
   barras em texto na saída para pessoas.
6. O relatório do lote 4 da spec 0106, em
   `setupvibe/specs/completed/0106-proxmox-no/`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-metrics.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso abre o histórico de um nó e confere
   as métricas e o resumo. Outro troca o período e confere a leitura nova.
   Outro abre num guest e outro num armazenamento. Outro confere a lista
   dos consumidores e a troca de métrica. Outro confere a previsão com um
   armazenamento que enche e um estável. Outro prova que uma série com
   lacuna mostra a lacuna. Outro prova que nenhuma tecla nova tira uma
   antiga. Os textos são conferidos por chave nos dois idiomas, não pelo
   idioma do processo. Anote o RED no relatório antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-metrics.ts` (divida em
   `proxmox-metrics-*.ts` se passar de umas 900 linhas):
   - a tela do histórico do alvo selecionado: por métrica, um gráfico de
     barras em texto na largura do painel, com o último valor, o mínimo, a
     média, o máximo e a tendência; memória e disco com a porcentagem do
     total; rede e disco de guest com as duas séries;
   - o seletor de período (hora, dia, semana, mês, ano) por tecla e por
     mouse, e a escolha entre média e máximo;
   - a parte dos maiores consumidores (da conexão ou do nó selecionado),
     com barras, a troca da métrica e a ida ao guest selecionado;
   - a parte da previsão: os armazenamentos do que enche antes para o que
     enche depois, com o uso atual em medidor, o crescimento por dia, os
     dias estimados e o estado;
   - estados: carregando, vazio (sem dado no período, com o motivo), erro
     de leitura com tentar de novo, permissão negada com a dica do
     privilégio e do caminho (tabela do relatório do lote 1), nó offline e
     guest desligado;
   - as teclas novas na barra de teclas com chips e na ajuda (`?`), `?` e
     `q` sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados do histórico do nó, do de um guest,
   dos consumidores e da previsão em 80x24, 100x30, 120x40 e 200x60, os
   quadros da aba que mudarem, e as teclas dos commands novos em
   `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês
(prefixo `px.mt.`). Se o teste do build da web reclamar de chaves da TUI no
pacote da web, siga o caminho das specs 0097 a 0106 (`TUI_ONLY_KEYS`).

Testes com quadros grandes (200x60) e muitos estados passam de 5 s com a
máquina carregada: dê a esses casos um limite de 20 s no próprio `test`.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
chamadas de ferramenta na mesma resposta e sem script que rode testes em
paralelo. O orquestrador não aprova pedido de permissão, e um comando assim
trava o lote.

