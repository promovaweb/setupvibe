# Brief do lote 4 — spec 0107 (Proxmox: histórico de uso na TUI)

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Rode um comando simples por vez, sem laços nem arrays do shell.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos
  comandos de teste.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Nunca use `rm` com variável ou curinga (`rm $X/*`, `rm -rf "$DIR"`): a
  guarda da máquina barra e abre um diálogo que ninguém vai responder.
  Apague por caminho literal, um arquivo por comando. Se algum comando for
  barrado, não insista: siga por outro caminho e anote no relatório.
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o programa `pvesh`, o
  `service.db` real, o cofre real nem a pasta `~/.setupvibe` real. Use o
  transporte falso e os bancos temporários que os testes
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0104 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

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

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts`, `proxmox-create.ts`,
  `proxmox-hardware.ts`, `proxmox-jobs.ts`, `proxmox-media.ts`,
  `proxmox-cloudinit.ts`, `proxmox-console.ts`, `proxmox-network.ts`, `proxmox-storage.ts`, `proxmox-access*.ts`, `proxmox-firewall*.ts`, `proxmox-cluster*.ts`, `proxmox-files*.ts`, `proxmox-disks*.ts`, `proxmox-node*.ts` e os novos
  `setupvibe/shared/tui/proxmox-metrics*.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-metrics.test.ts` (novo) e os quadros
  de referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-metrics.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-node.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-disks.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-files.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-cluster.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-firewall.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-access.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-storage.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-network.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-console.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-cloudinit.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-media.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-hardware.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-create.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-jobs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 1900 bun test shared/tests/tui-proxmox-metrics.test.ts shared/tests/tui-proxmox-node.test.ts shared/tests/tui-proxmox-disks.test.ts shared/tests/tui-proxmox-files.test.ts shared/tests/tui-proxmox-cluster.test.ts shared/tests/tui-proxmox-firewall.test.ts shared/tests/tui-proxmox-access.test.ts shared/tests/tui-proxmox-storage.test.ts shared/tests/tui-proxmox-network.test.ts shared/tests/tui-proxmox-console.test.ts shared/tests/tui-proxmox-cloudinit.test.ts shared/tests/tui-proxmox-media.test.ts shared/tests/tui-proxmox-hardware.test.ts shared/tests/tui-proxmox-create.test.ts shared/tests/tui-proxmox-jobs.test.ts shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O último comando de teste roda os dezenove arquivos juntos de propósito: é ele que
mostra se o foco da Home vazou para a suíte seguinte. Rode um comando por
vez, sem grupos simultâneos: a máquina está com pouca memória. Rode também,
um por vez, `tui-virtual`, `tui-service`, `tui`, `proxmox-metrics-mcp`, `pin-wording` (em `web/tests`), `web-build` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 120x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0107-proxmox-historico/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0107 (Proxmox histórico na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0107-proxmox-historico/relatorio-lote-4.md'
```
