## O pedido

Os lotes 1 a 3 da spec 0102 entregaram o firewall do Proxmox (regras,
grupos, aliases, conjuntos de IP e opções, no datacenter, no nó e na
máquina) na CLI, na API, no MCP e na web. Este lote põe a tela do firewall
na aba Proxmox da TUI. Os manuais ficam para o lote 5.

## As duas proteções (leia duas vezes)

- **Não trancar a gerência**: o cabeçalho da tela diz se a gerência está
  coberta (`management`), com o motivo. A regra que cobre leva a marca.
  Toda mudança que o núcleo recusa por pedir `allow-lockout` mostra a
  recusa, oferece criar a regra de gerência (formulário já preenchido:
  entrada, aceitar, TCP, porta 8006) e só segue quando a pessoa digita o
  nome da conexão, o que liga `allow-lockout`.
- **Não gravar sobre lista que mudou**: `rule set`, `move` e `remove` levam
  `expect` com o digest da lista lida; se a lista mudou, a tela diz isso,
  relê e pede para refazer.
- Firewall do datacenter desligado: aviso em todos os níveis de que as
  regras existem e não valem.

## Leia antes

1. `setupvibe/specs/in-progress/0102-proxmox-firewall/spec.md`: AC-021,
   AC-022, AC-023, FR-007, NFR-001 a NFR-004, a seção 10 e a seção 17.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato das leituras,
   as funções de plano e de execução, o que pede `allow-lockout`, a tabela
   de privilégios) e o do lote 3 (como a web resolveu níveis, abas,
   formulários e os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-access.ts` e `proxmox-access-forms.ts` (o modelo mais próximo:
   tela aberta por tecla, com várias listas trocadas por tecla, detalhe,
   criar, alterar e remover, plano, resultado e a confirmação digitada),
   `proxmox-network.ts` (digest), e os testes
   `setupvibe/shared/tests/tui-proxmox-access.test.ts`.
5. `setupvibe/shared/proxmox/firewall.ts`.
6. O relatório do lote 4 da spec 0101, em
   `setupvibe/specs/completed/0101-proxmox-acesso/relatorio-lote-4.md`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-firewall.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso move uma regra e confere o `expect`
   nos argumentos do command. Outro tenta ligar o firewall sem cobertura e
   confere a recusa e a confirmação digitada. Anote o RED no relatório
   antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-firewall.ts` (divida em
   `proxmox-firewall-*.ts` se passar de umas 900 linhas):
   - uma tecla livre da aba para o firewall (confira as teclas em uso na
     aba e em `shared/parity.ts`; em 80 colunas a barra já corta teclas:
     veja como o lote 4 da 0101 tratou; registre a escolhida);
   - o nível à vista (datacenter, o nó selecionado ou a máquina
     selecionada na aba), com uma tecla para trocar, o estado (símbolo, cor
     e palavra), as políticas e a gerência;
   - cinco listas (regras, grupos, aliases, conjuntos, opções), uma por
     vez, com a troca por tecla e por clique; só as que o nível tem;
     seleção de três sinais e filtro; só a lista aberta é lida;
   - regras na ordem do Proxmox, com posição, sentido, ação (cor e
     palavra), o que casa, origem, destino e ligada; duas teclas sobem e
     descem a regra selecionada e uma liga ou desliga, todas com plano;
   - o painel de detalhe do item; no grupo, as regras dele; no conjunto, as
     entradas, com adicionar e tirar;
   - criar e alterar regra (com "usar um grupo", macro em lista com filtro
     ou protocolo e portas, origem e destino, posição), grupo, alias,
     conjunto, entrada e opções; o plano mostra o atual e o novo; sem
     mudança, diz que nada mudou e não executa;
   - remover, com o plano do que sai junto e onde é usado; conjunto com
     entradas pede a confirmação que liga `force`;
   - o log do nível (nó e máquina) numa ação que mostra as últimas linhas;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido;
   - estados: carregando, vazio, erro de leitura, permissão negada com a
     dica do privilégio, nó offline e firewall desligado;
   - a tecla nova na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da tela do firewall (regras do
   datacenter e da máquina), do formulário de regra e do plano de ligar o
   firewall em 80x24, 100x30, 120x40 e 200x60, os quadros da aba que
   mudarem, e as teclas dos 24 commands em `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês
(prefixo `px.fw.`). Se o teste do build da web reclamar de chaves da TUI no
pacote da web, siga o caminho das specs 0097 a 0101 (`TUI_ONLY_KEYS`).

Testes com quadros grandes (200x60) e muitos estados passam de 5 s com a
máquina carregada: dê a esses casos um limite de 20 s no próprio `test`.

Regra de execução: um comando por vez. Nada de grupos de testes em segundo
plano, de laços nem de comandos encadeados: o orquestrador não aprova
pedido de permissão, e um comando assim trava o lote.

