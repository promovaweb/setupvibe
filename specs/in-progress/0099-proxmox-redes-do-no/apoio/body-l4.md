## O pedido

Os lotes 1 a 3 da spec 0099 entregaram as redes do nó do Proxmox na CLI, na
API, no MCP e na web. Este lote põe a tela da rede na aba Proxmox da TUI. Os
manuais ficam para o lote 5.

## A regra da segurança (leia duas vezes)

- Criar, alterar e remover só gravam a mudança pendente. A tela diz isso no
  plano e no resultado.
- Aplicar e descartar são ações separadas, com o plano que mostra a
  diferença inteira. A TUI chama as funções do núcleo
  (`shared/proxmox/network.ts`) e passa o `pendingDigest` do plano mostrado
  como `expect` na execução: se a diferença mudou, a execução é recusada e a
  tela mostra o motivo e lê de novo.
- A interface de gerência aparece marcada. Remover não é oferecido nela.
  Alterá-la ou aplicar mudanças que a tocam pede uma confirmação a mais na
  própria tela (digitar o nome do nó), que liga `allowManagement`.
- Com `pendingKnown` falso, a tela diz que não é possível saber se há
  mudanças pendentes e não oferece aplicar nem descartar.

## Leia antes

1. `setupvibe/specs/in-progress/0099-proxmox-redes-do-no/spec.md`: AC-021,
   AC-022, AC-023, FR-007, NFR-001, NFR-002, NFR-003 e a seção 10.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato da leitura, as
   funções de plano e de execução, o Complemento com `pendingDigest` e
   `expect`) e o do lote 3 (como a web resolveu os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-jobs.ts` (o modelo mais próximo: lista com detalhe, criar,
   editar e apagar, com plano e resultado), `proxmox-cloudinit.ts` e
   `proxmox-console.ts` (tela aberta por uma tecla, a partir do nó em foco),
   e os testes `setupvibe/shared/tests/tui-proxmox-jobs.test.ts` e
   `tui-proxmox-console.test.ts` (o auxiliar de montagem, o transporte
   falso e as esperas).
5. `setupvibe/shared/proxmox/network.ts`.
6. O relatório do lote 4 da spec 0098, em
   `setupvibe/specs/completed/0098-proxmox-console/relatorio-lote-4.md`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-network.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Anote o RED no relatório antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-network.ts`:
   - uma tecla livre da aba para a rede (confira as teclas em uso na aba e
     em `shared/parity.ts`; registre a escolhida no relatório). Abre a tela
     da rede do nó em foco; sem nó em foco, do primeiro nó online, com a
     troca de nó por tecla mostrada na dica;
   - a lista das interfaces com tipo, estado (símbolo, cor e palavra),
     endereço e portas ou membros, as marcas de gerência, pendente e somente
     leitura, seleção de três sinais e filtro por tipo;
   - o painel de detalhe da interface selecionada: campos, quem usa e as
     ações que valem para ela;
   - as mudanças pendentes: o aviso, a diferença com rolagem quando não
     cabe, e as ações aplicar e descartar; sem pendências, a frase de que a
     configuração gravada é a que vale; com `pendingKnown` falso, a frase de
     que não é possível saber;
   - criar: o tipo em lista, depois os campos do tipo (portas e membros em
     lista de seleção múltipla com as interfaces livres do nó, modo do bond
     em lista, número da VLAN, endereço e gateway em IPv4 e IPv6, MTU, subir
     no boot, comentário), com o nome sugerido;
   - alterar: os mesmos campos com os valores atuais; o plano mostra o atual
     e o novo; sem mudança, diz que nada mudou e não executa;
   - remover: plano com o que a interface tem e quem fica sem rede;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido;
   - estados: carregando, vazio, erro de leitura, permissão negada com a
     dica do papel, nó offline;
   - a tecla nova na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da tela da rede, do formulário de
   criação e do plano de aplicar em 80x24, 100x30, 120x40 e 200x60, os
   quadros da aba que mudarem, e as teclas dos sete commands em
   `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês. Se o
teste do build da web reclamar de chaves da TUI no pacote da web, siga o
caminho das specs 0097 e 0098 (`TUI_ONLY_KEYS`).
