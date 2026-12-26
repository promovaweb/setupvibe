## O pedido

Os lotes 1 a 3 da spec 0098 entregaram o console do Proxmox na CLI, na API,
no MCP e na web. Este lote põe o console na aba Proxmox da TUI: uma tecla
abre o console de texto da máquina selecionada ou o shell do nó em foco,
cedendo o terminal à sessão e voltando à mesma tela. Os manuais ficam para
o lote 5.

## A regra do segredo e do terminal

- O tíquete da sessão não aparece em tela, registro nem mensagem. As
  funções `attachGuestConsole` e `attachNodeConsole` já cuidam disso: use-as,
  não refaça a sessão na TUI.
- O terminal é cedido à sessão e devolvido em todo caminho de saída. Depois
  da sessão, com ou sem erro, a TUI volta desenhada na mesma tela e com a
  mesma seleção.

## Leia antes

1. `setupvibe/specs/in-progress/0098-proxmox-console/spec.md`: AC-019,
   AC-020, AC-021, FR-007, NFR-001, NFR-003 e a seção 10.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o que as funções de sessão
   recebem, escrevem e devolvem; `console` no guest e no nó).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-dialog.ts`, `proxmox-cloudinit.ts` (o modelo
   mais próximo de tela aberta por uma tecla a partir da máquina
   selecionada) e os testes
   `setupvibe/shared/tests/tui-proxmox-cloudinit.test.ts` e
   `tui-proxmox.test.ts` (o auxiliar de montagem, o transporte falso e as
   esperas).
5. Como a TUI cede o terminal hoje: `renderer.suspend()` e a retomada em
   `setupvibe/shared/tui/accounts.ts` e `shared/tui/docker-stacks.ts`
   (editor de terminal com lançador injetável). Siga o mesmo desenho: um
   lançador de sessão injetável, que os testes trocam por um falso.
6. `setupvibe/shared/proxmox/console.ts`.
7. O relatório do lote 4 da spec 0097, em
   `setupvibe/specs/completed/0097-proxmox-cloud-init/relatorio-lote-4.md`.

## Tarefas deste lote

T019, T020, T021 e T029 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-console.test.ts`, com
   `// SPECSFY: AC-019`, `AC-020` e `AC-021`, pelo menos quatro casos por
   AC, um marcador por caso. Anote o RED no relatório antes do código.
2. T029, na aba Proxmox, em `shared/tui/proxmox-console.ts`:
   - uma tecla livre da aba para o console (confira as teclas em uso na aba
     e em `shared/parity.ts`; registre a escolhida no relatório). Com uma
     máquina selecionada, age sobre ela; com o foco nos nós, sobre o nó;
   - máquina com console de texto (`console.text` verdadeiro): um aviso
     curto em painel, com o nome da máquina, o tipo de console e a tecla
     que encerra a sessão (Ctrl+] pela API; a do programa do Proxmox na
     conexão local), e Enter para entrar. Ao confirmar, a TUI suspende o
     desenho, chama o lançador (por padrão `attachGuestConsole` com o
     terminal do processo) e, quando ele volta, retoma o desenho na mesma
     tela e seleção, com uma linha de resultado: sessão encerrada, sessão
     encerrada pela máquina ou pela rede, ou o erro com a causa;
   - VM sem porta serial: uma tela que explica que falta a porta serial,
     mostra o command que a cria e o endereço do console gráfico
     (`console.url`), sem ceder o terminal. Sem endereço, diz que a conexão
     local não tem endereço de rede;
   - máquina desligada ou modelo: diz o motivo, sem ceder o terminal;
   - nó: o mesmo aviso e a sessão por `attachNodeConsole`; na conexão local,
     a tela diz que o terminal já está no nó; nó offline não abre;
   - o detalhe da máquina ganha a linha Console (tipo e se há console de
     texto);
   - estado com símbolo, cor e palavra; a tecla nova na barra de teclas com
     chips e na ajuda (`?`), `?` e `q` sempre presentes, e o mouse
     espelhando o teclado (botão Console no detalhe).
3. Quadros de referência versionados do aviso antes da sessão e da tela sem
   console de texto em 80x24, 100x30, 120x40 e 200x60, os quadros da aba que
   mudarem, e as teclas dos dois commands em `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês. Se o
teste do build da web reclamar de chaves da TUI no pacote da web, veja como
a spec 0097 resolveu (`TUI_ONLY_KEYS`) e siga o mesmo caminho.
