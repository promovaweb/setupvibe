## O pedido

Os lotes 1 a 3 da spec 0100 entregaram os armazenamentos do Proxmox na CLI,
na API, no MCP e na web. Este lote põe a tela dos armazenamentos na aba
Proxmox da TUI. Os manuais ficam para o lote 5.

## A regra do segredo e das proteções (leia duas vezes)

- O campo da senha esconde o que é digitado (como o do token em
  `shared/tui/proxmox.ts`, na conexão). A senha vai ao command pela entrada
  (`password-stdin`, pelo mesmo caminho que `proxmox-data.ts` usa para
  `token-stdin`), nunca por argumento, e não aparece em plano, resultado,
  mensagem, quadro de referência nem registro.
- Depois do envio, com sucesso ou erro, o campo da senha é limpo; o resto
  do formulário fica preenchido no erro.
- O painel diz só "senha definida" ou "sem senha", e se há chave de
  criptografia.
- Remover não é oferecido no armazenamento do sistema nem nos de tipo
  `other`. O plano diz que só a definição sai e que os dados ficam; a
  recusa por discos de máquinas aparece com as máquinas.
- Desligar um armazenamento com máquinas ligadas pede uma confirmação a
  mais na própria tela, que liga `force`.

## Leia antes

1. `setupvibe/specs/in-progress/0100-proxmox-armazenamentos/spec.md`:
   AC-021, AC-022, AC-023, FR-006, NFR-001 a NFR-004 e a seção 10.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato da leitura, os
   campos de cada tipo, os fixos depois de criado, as funções de plano e de
   execução, a conexão local que não aceita senha) e o do lote 3 (como a
   web resolveu os estados e os formulários por tipo).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-network.ts` (o modelo mais próximo: tela aberta por tecla, com
   lista, detalhe, criar, alterar e remover, plano e resultado),
   `proxmox-jobs.ts`, e os testes
   `setupvibe/shared/tests/tui-proxmox-network.test.ts` (o auxiliar de
   montagem, o transporte falso e as esperas) e o caso da conexão com
   segredo em `tui-proxmox.test.ts`.
5. `setupvibe/shared/proxmox/storage.ts`.
6. O relatório do lote 4 da spec 0099, em
   `setupvibe/specs/completed/0099-proxmox-redes-do-no/relatorio-lote-4.md`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-storage.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso digita uma senha, confirma e procura o
   valor em todos os quadros capturados e nos argumentos do command: não
   acha. Anote o RED no relatório antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-storage.ts`:
   - uma tecla livre da aba para os armazenamentos (confira as teclas em
     uso na aba e em `shared/parity.ts`; a tecla `u` já mostra o uso por nó
     e segue como está; registre a escolhida no relatório);
   - a lista das definições com tipo, conteúdos, estado (símbolo, cor e
     palavra) e um medidor de uso, as marcas de sistema, compartilhado e
     somente leitura, seleção de três sinais e filtro por tipo;
   - o painel de detalhe do armazenamento selecionado: os campos do tipo, a
     linha da senha, o uso por nó em medidores, quem usa e as ações que
     valem para ele;
   - criar: o tipo em lista, depois só os campos do tipo (conteúdos e nós
     em lista de seleção múltipla, limitados ao que o tipo aceita, com o
     padrão do tipo marcado), a senha escondida nos dois tipos que a têm;
   - alterar: os campos que o tipo permite mudar, com os valores atuais; o
     plano mostra o atual e o novo; sem mudança, diz que nada mudou e não
     executa; "nova senha" vazia não troca a senha;
   - remover: plano com o que deixa de aparecer e quem usa;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido, menos a
     senha;
   - estados: carregando, vazio, erro de leitura, permissão negada com a
     dica do papel (`Datastore.Audit` para ler, `Datastore.Allocate` para
     mudar; confira no relatório do lote 1), nó offline;
   - a tecla nova na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da tela dos armazenamentos, do
   formulário de criação e do plano de remover em 80x24, 100x30, 120x40 e
   200x60, os quadros da aba que mudarem, e as teclas dos cinco commands em
   `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês. Se o
teste do build da web reclamar de chaves da TUI no pacote da web, siga o
caminho das specs 0097 a 0099 (`TUI_ONLY_KEYS`). O teste
`web/tests/pin-wording.test.tsx` lê também as mensagens geradas da TUI: se
ele reprovar um texto com "senha", use chaves com o prefixo que ele libera
(veja a lista `REAL_PASSWORD` no teste) ou mantenha a chave só na TUI.

Regra de execução: um comando por vez. Nada de grupos de testes em segundo
plano nem de comandos encadeados com `sed` no meio: o orquestrador não
aprova pedido de permissão, e um comando assim trava o lote.
