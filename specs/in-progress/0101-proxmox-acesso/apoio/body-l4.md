## O pedido

Os lotes 1 a 3 da spec 0101 entregaram o acesso do Proxmox (usuários,
grupos, papéis, tokens de API e permissões) na CLI, na API, no MCP e na
web. Este lote põe a tela do acesso na aba Proxmox da TUI. Os manuais ficam
para o lote 5.

## A regra dos segredos e do próprio acesso (leia duas vezes)

- O campo da senha de um usuário novo esconde o que é digitado (como o da
  senha de armazenamento em `shared/tui/proxmox-storage.ts`) e só aparece
  quando o realm guarda senha no Proxmox. A senha vai ao command pela
  entrada (`password-stdin`, pelo mesmo caminho da spec 0100), nunca por
  argumento, e não aparece em plano, resultado, mensagem, quadro de
  referência nem registro. Depois do envio, com sucesso ou erro, o campo é
  limpo; o resto do formulário fica preenchido no erro.
- Não existe troca de senha (DEC-008): editar usuário não tem campo de
  senha e mostra a nota do `pveum passwd <usuário>` no nó.
- O segredo de um token novo aparece **uma vez**, no painel de resultado,
  com o aviso de que não será mostrado de novo, e some ao fechar o
  resultado: não fica em estado da aba, não volta ao reabrir, não entra em
  registro nem em quadro de referência (os quadros usam um valor falso de
  teste que os testes procuram fora do resultado). Com "guardar como
  conexão", o segredo não é mostrado e o resultado diz o nome da conexão
  criada.
- Próprio acesso: a leitura marca `self` e `protected`. Remover não é
  oferecido no usuário e no token da conexão nem em `root@pam`. As mudanças
  que pedem `--allow-self` (relatório do lote 1, Complemento) mostram a
  recusa e pedem que a pessoa digite o nome do servidor (ou da conexão)
  para seguir, o que liga `allow-self`.
- Papéis que vêm com o Proxmox não têm editar nem remover.

## Leia antes

1. `setupvibe/specs/in-progress/0101-proxmox-acesso/spec.md`: AC-021,
   AC-022, AC-023, FR-008, NFR-001 a NFR-004, a seção 10 e a seção 17.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato das leituras,
   as funções de plano e de execução, o que pede `--allow-self`, a tabela
   de privilégios) e o do lote 3 (como a web resolveu abas, formulários,
   o segredo do token e os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-storage.ts` (o modelo mais próximo: tela aberta por tecla, com
   lista, detalhe, criar com senha escondida, alterar e remover, plano e
   resultado), `proxmox-network.ts`, e os testes
   `setupvibe/shared/tests/tui-proxmox-storage.test.ts` (o auxiliar de
   montagem, o transporte falso, as esperas e a busca do segredo nos
   quadros).
5. `setupvibe/shared/proxmox/access.ts`.
6. O relatório do lote 4 da spec 0100, em
   `setupvibe/specs/completed/0100-proxmox-armazenamentos/relatorio-lote-4.md`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-access.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso digita uma senha, confirma e procura o
   valor em todos os quadros capturados e nos argumentos do command: não
   acha. Outro cria um token e confere que o segredo aparece no resultado,
   não aparece em nenhum quadro depois de fechar e não está nos argumentos
   nem na pasta de dados. Anote o RED no relatório antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-access.ts` (divida em mais
   arquivos `proxmox-access-*.ts` se passar de umas 900 linhas):
   - uma tecla livre da aba para o acesso (confira as teclas em uso na aba
     e em `shared/parity.ts`; registre a escolhida no relatório);
   - cinco listas (usuários, grupos, papéis, tokens, permissões), uma por
     vez, com a troca por tecla (e por clique) e o nome da lista ativa à
     vista; cada lista com estado em símbolo, cor e palavra, a marca "esta
     conexão", seleção de três sinais e filtro; só a lista aberta é lida;
   - o painel de detalhe do item selecionado: no usuário, dados, grupos,
     tokens e permissões; no papel, os privilégios agrupados por área e
     onde é usado; e as ações que valem para o item;
   - criar e alterar cada recurso (seção 10 da spec): realm e grupos em
     lista, privilégios do papel em lista de seleção múltipla agrupada,
     validade com data ou sem validade, permissão com caminho, papel, quem
     recebe e propagar; o plano mostra o atual e o novo; sem mudança, diz
     que nada mudou e não executa;
   - remover e tirar permissão: plano com o que sai junto;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido, menos a
     senha;
   - aviso de lista parcial quando `complete` é falso;
   - estados: carregando, vazio, erro de leitura e permissão negada com a
     dica do privilégio;
   - a tecla nova na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da tela do acesso (usuários e
   permissões), do formulário de dar permissão e do resultado do token em
   80x24, 100x30, 120x40 e 200x60, os quadros da aba que mudarem, e as
   teclas dos 22 commands em `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês. Se o
teste do build da web reclamar de chaves da TUI no pacote da web, siga o
caminho das specs 0097 a 0100 (`TUI_ONLY_KEYS`). O teste
`web/tests/pin-wording.test.tsx` lê também as mensagens geradas da TUI: se
ele reprovar um texto com "senha", use chaves com um prefixo que ele libera
(veja a lista `REAL_PASSWORD` no teste; `pve.ac.` já está lá) ou mantenha a
chave só na TUI.

Regra de execução: um comando por vez. Nada de grupos de testes em segundo
plano nem de comandos encadeados com `sed` no meio: o orquestrador não
aprova pedido de permissão, e um comando assim trava o lote.

