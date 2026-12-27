## O pedido

Os lotes 1 a 3 da spec 0106 entregaram, na CLI, na API, no MCP e na web, a
administração do nó do Proxmox: estado, serviços, atualizações, DNS e
fuso, certificados, registros, tarefas e energia. Este lote põe tudo isso
na aba Proxmox da TUI. Os manuais ficam para o lote 5.

## As proteções (leia duas vezes)

Parar um serviço ou reiniciar um nó derruba a conexão.

- **Serviço essencial** (`essential: true`): marcado com símbolo e palavra;
  parar aparece desligado com o motivo; reiniciar e recarregar mostram o
  plano com o aviso e pedem uma escolha a mais, que leva
  `--allow-essential`.
- **Energia com o nome digitado**: reiniciar e desligar mostram o plano com
  as máquinas ligadas, o que acontece com elas, o quórum e o aviso de
  conexão que cai, e pedem o nome do nó digitado (`--confirm-name`). A
  confirmação comum (Enter ou `y`) não basta.
- **Perda de quórum**: o plano recusado mostra o motivo e uma escolha a
  mais, que leva `--allow-quorum-loss`, com o aviso.
- **Depois da energia** (DEC-009): não há tarefa para acompanhar. O
  resultado diz que o pedido foi enviado, e quando a conexão passa pelo nó
  a tela mostra o estado de conexão perdida com tentar de novo.
- **O guia não instala**: mostra o comando do nó e o caminho do console
  (a tecla do console da spec 0098), sem ação de instalar.
- **Registros mascarados**: use as leituras do núcleo, que já mascaram; a
  tela não guarda linhas.
- **Não roube tecla de outra ação**: liste TODAS as teclas que a aba
  Proxmox trata fora de uma tela aberta (`ACTION_KEYS`, `LIFECYCLE_KEYS`,
  `BACKUP_KEYS`, `JOB_KEYS`, `HARDWARE_KEYS`, `MEDIA_KEYS`,
  `PROVISION_KEYS`, `NETWORK_KEYS`, `STORAGE_KEYS`, `ACCESS_KEYS`,
  `WALL_KEYS`, `CLUSTER_KEYS`, as teclas das specs 0104 e 0105,
  `CLOUD_KEY`, `CONSOLE_KEY` e as teclas soltas do `proxmox.ts`) e as de
  `shared/parity.ts`, ponha a lista no relatório, e escreva um teste que
  prova que nenhuma tecla nova tira uma antiga. O nó ganha uma tela
  própria, numa tecla livre que chegue à tela (as maiúsculas `F`, `K` e `J`
  não chegam; veja os relatórios dos lotes 4 das specs 0102 a 0105; `` ` ``
  e `.` são candidatas, se estiverem livres e chegarem). A tela abre no nó
  selecionado, ou no único nó da conexão.

## Leia antes

1. `setupvibe/specs/in-progress/0106-proxmox-no/spec.md`: AC-021,
   AC-022, AC-023, FR-008, FR-004, NFR-001 a NFR-004, a seção 10 e a seção
   17, com a DEC-009.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato das leituras, as
   funções de plano e de execução, as recusas, a tabela de privilégios) e o
   do lote 3 (como a web resolveu as abas, as ações de serviço, a energia e
   os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-storage.ts` (medidores), `proxmox-cluster.ts` e
   `proxmox-cluster-forms.ts` (nome digitado), `proxmox-disks.ts` e
   `proxmox-disks-forms.ts` (o modelo mais recente de tela aberta por
   tecla, com partes, detalhe, plano, resultado e comando mostrado), e os
   testes `setupvibe/shared/tests/tui-proxmox-disks.test.ts` e
   `tui-proxmox-cluster.test.ts`.
5. `setupvibe/shared/proxmox/node.ts`.
6. O relatório do lote 4 da spec 0105, em
   `setupvibe/specs/completed/0105-proxmox-discos/`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-node.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso reinicia um serviço e confere os
   argumentos. Outro prova que parar um essencial está desligado e que
   reiniciar um essencial leva `--allow-essential` só depois da escolha a
   mais. Outro prova que a energia não executa com a confirmação comum e
   executa com o nome digitado, levando `--confirm-name`. Outro prova que
   nenhuma tecla nova tira uma antiga. Os textos são conferidos por chave
   nos dois idiomas, não pelo idioma do processo. Anote o RED no relatório
   antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-node.ts` (divida em
   `proxmox-node-*.ts` se passar de umas 900 linhas):
   - a tela do nó, com as partes resumo, serviços, atualizações, rede e
     hora, certificados, registros e tarefas, trocadas por tecla e por
     mouse, cada uma lendo só quando abre;
   - o resumo: versão, kernel, tempo ligado, medidores de processador,
     memória, troca e disco raiz, a assinatura e os avisos (atualizações,
     reinício pendente, certificado perto de vencer, serviço com falha,
     repositório de empresa sem assinatura);
   - serviços: lista com estado em símbolo, cor e palavra, a marca de
     essencial, filtro, e as ações iniciar, parar, reiniciar e recarregar;
   - atualizações: os pacotes pendentes, quando a lista foi atualizada,
     atualizar a lista, as notas do pacote selecionado e o guia com o
     comando; nó em dia tem estado próprio;
   - rede e hora: DNS e fuso, com os formulários (o valor atual
     preenchido, só envia quando algo mudou);
   - certificados: emissor, nomes, validade e dias que faltam, com o
     estado;
   - registros: as últimas linhas, com linhas, período e serviço, rolagem
     e atualizar;
   - tarefas: lista com tipo, alvo, usuário, início, duração e estado,
     filtro "só com erro", e o painel da tarefa selecionada com o registro;
   - energia: reiniciar e desligar, com as proteções acima;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido;
   - estados: carregando, vazio, erro de leitura, permissão negada com a
     dica do privilégio e do caminho (`Sys.Audit`, `Sys.Syslog`,
     `Sys.Modify` e `Sys.PowerMgmt` em `/nodes/<nó>`, conforme a tabela do
     relatório do lote 1), nó offline e conexão perdida;
   - as teclas novas na barra de teclas com chips e na ajuda (`?`), `?` e
     `q` sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados do resumo, dos serviços, das
   atualizações e das tarefas com o painel em 80x24, 100x30, 120x40 e
   200x60, os quadros da aba que mudarem, e as teclas dos commands novos em
   `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês
(prefixo `px.nd.`). Se o teste do build da web reclamar de chaves da TUI no
pacote da web, siga o caminho das specs 0097 a 0105 (`TUI_ONLY_KEYS`).

Testes com quadros grandes (200x60) e muitos estados passam de 5 s com a
máquina carregada: dê a esses casos um limite de 20 s no próprio `test`.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
chamadas de ferramenta na mesma resposta e sem script que rode testes em
paralelo. O orquestrador não aprova pedido de permissão, e um comando assim
trava o lote.

