## O pedido

Os lotes 1 a 3 da spec 0103 entregaram o cluster e a alta disponibilidade
do Proxmox (estado do cluster, opções do datacenter, recursos e grupos de
alta disponibilidade, criar cluster, guia de entrada e remover nó) na CLI,
na API, no MCP e na web. Este lote põe a tela do cluster na aba Proxmox da
TUI. Os manuais ficam para o lote 5.

## As proteções (leia duas vezes)

- **Não há campo de senha** (DEC-008). "Entrar num cluster" é um guia: o
  formulário pede o endereço, a impressão digital e o enlace, roda o
  command com `--dry-run` e mostra o plano, os avisos e o `pvecm add`. Não
  há passo de execução.
- **Criar cluster e remover nó**: por token de API o plano vem recusado com
  o comando do `pvecm`, que a tela mostra no lugar da confirmação. Pela
  conexão local, a pessoa digita o nome (do cluster ou do nó), o que
  preenche `--confirm-name` ou `--confirm-node`.
- **Remover nó** não é oferecido no nó da conexão nem em nó online: a ação
  aparece desligada com o motivo.
- **Sem quórum**: aviso no cabeçalho de que as mudanças serão recusadas.
- **Não roube tecla de outra ação**: o lote 4 da spec 0102 deu ao firewall
  a tecla `v`, que já retomava uma VM suspensa, e isso só foi visto no lote
  5. Antes de escolher qualquer tecla, liste TODAS as teclas que a aba
  Proxmox trata fora de uma tela aberta (`ACTION_KEYS`, `LIFECYCLE_KEYS`,
  `BACKUP_KEYS`, `JOB_KEYS`, `HARDWARE_KEYS`, `MEDIA_KEYS`,
  `PROVISION_KEYS`, `NETWORK_KEYS`, `STORAGE_KEYS`, `ACCESS_KEYS`,
  `WALL_KEYS`, `CLOUD_KEY`, `CONSOLE_KEY` e as teclas soltas do
  `proxmox.ts`) e as de `shared/parity.ts`, ponha a lista no relatório, e
  escreva um teste que prova que a tecla nova não tira nenhuma das antigas
  (a sugestão é `]`, par do `[` do firewall, se estiver livre e chegar à
  tela).

## Leia antes

1. `setupvibe/specs/in-progress/0103-proxmox-cluster/spec.md`: AC-021,
   AC-022, AC-023, FR-007, NFR-001 a NFR-004, a seção 10 e a seção 17, com
   a DEC-008.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato das leituras,
   as funções de plano e de execução, as recusas, a tabela de privilégios)
   e o do lote 3 (como a web resolveu as abas, os formulários, o guia de
   entrada e os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-firewall.ts` e `proxmox-firewall-forms.ts` (o modelo mais
   próximo: tela aberta por tecla, com várias listas trocadas por tecla,
   detalhe, criar, alterar e remover, plano, resultado e a confirmação
   digitada), `proxmox-access.ts`, e os testes
   `setupvibe/shared/tests/tui-proxmox-firewall.test.ts`.
5. `setupvibe/shared/proxmox/cluster.ts`.
6. Os relatórios dos lotes 4 e 5 da spec 0102, em
   `setupvibe/specs/completed/0102-proxmox-firewall/`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-cluster.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso abre o guia de entrada e confere que o
   command roda com `--dry-run`, que o `pvecm add` aparece e que não há
   campo escondido nem execução. Outro remove um nó pela conexão local e
   confere `--confirm-node` nos argumentos. Outro prova que a tecla nova
   não tira nenhuma tecla antiga da aba. Os textos são conferidos por
   chave nos dois idiomas, não pelo idioma do processo. Anote o RED no
   relatório antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-cluster.ts` (divida em
   `proxmox-cluster-*.ts` se passar de umas 900 linhas):
   - a tecla do cluster, pela regra de cima;
   - no cabeçalho, o nome do cluster, o quórum (símbolo, cor e palavra) e
     um medidor dos votos presentes de esperados; servidor sozinho diz que
     não há cluster e oferece criar e o guia de entrada;
   - quatro listas (nós, alta disponibilidade, grupos, opções), uma por
     vez, com a troca por tecla e por clique; seleção de três sinais e
     filtro; só a lista aberta é lida; grupos que o servidor não tem mais
     dizem isso;
   - nós com id, endereço, online ou offline, votos, a marca da conexão e
     os enlaces; recursos com máquina, estado pedido e atual (cor e
     palavra), nó, grupo e limites, mais o nó mestre e o estado do gerente;
     grupos com nós e prioridades, restrito, não volta e quem usa; opções
     com valor, padrão e "outras";
   - o painel de detalhe do item, com as ações que valem;
   - pôr na alta disponibilidade, editar recurso, migrar, realocar, novo
     grupo, editar grupo, editar opções, criar cluster e o guia de entrada;
     o plano mostra o atual e o novo; sem mudança, diz que nada mudou e não
     executa;
   - tirar da alta disponibilidade, remover grupo (em uso: recusado com os
     recursos) e remover nó;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido;
   - estados: carregando, vazio, sem cluster, sem quórum, erro de leitura,
     permissão negada com a dica do privilégio e o caminho (`Sys.Audit`,
     `Sys.Modify` nas opções e `Sys.Console` na alta disponibilidade, em
     `/`), e grupos que o servidor não tem;
   - a tecla nova na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da tela do cluster (nós e alta
   disponibilidade), do formulário de alta disponibilidade e do plano do
   guia de entrada em 80x24, 100x30, 120x40 e 200x60, os quadros da aba que
   mudarem, e as teclas dos 20 commands em `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês
(prefixo `px.cl.`). Se o teste do build da web reclamar de chaves da TUI no
pacote da web, siga o caminho das specs 0097 a 0102 (`TUI_ONLY_KEYS`).

Testes com quadros grandes (200x60) e muitos estados passam de 5 s com a
máquina carregada: dê a esses casos um limite de 20 s no próprio `test`.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&` e sem várias
chamadas de ferramenta na mesma resposta. O orquestrador não aprova pedido
de permissão, e um comando assim trava o lote.

