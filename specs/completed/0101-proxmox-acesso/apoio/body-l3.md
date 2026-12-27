## O pedido

Os lotes 1 e 2 da spec 0101 entregaram o acesso do Proxmox (usuários,
grupos, papéis, tokens de API e permissões) na CLI, na API e no MCP. Este
lote põe a seção Acesso na página do Proxmox da web, com cinco abas,
detalhe, criar, editar e remover, com mockup e Storybook. TUI e manuais
ficam para os lotes seguintes.

## A regra dos segredos e do próprio acesso (leia duas vezes)

- Criar usuário, **com ou sem senha**, usa
  `POST /api/v1/proxmox/:connection/access/users` (primeiro com `dry_run`,
  que devolve o plano; a pessoa confirma; depois a criação). A senha nunca
  vai pela rota de operações. Não existe troca de senha (DEC-008): o
  formulário de editar usuário não tem campo de senha e mostra a nota de
  que a senha de um usuário existente é trocada no nó, com
  `pveum passwd <usuário>`.
- O campo da senha é `type="password"`, com rótulo,
  `autocomplete="new-password"`, só aparece quando o realm escolhido guarda
  senha no Proxmox, e é limpo depois do envio, com sucesso ou com erro. A
  senha não entra em estado global, URL, `localStorage`, console nem no
  "command equivalente", que usa `--password-stdin` sem valor.
- Criar token usa `POST /api/v1/proxmox/:connection/access/tokens` (com
  `dry_run` antes). O segredo vem uma vez na resposta: a tela o mostra numa
  região anunciada (`role="status"` ou equivalente), em fonte mono, com o
  botão Copiar e o aviso de que não será mostrado de novo. Ele vive só no
  estado local do diálogo, some ao fechar e não volta; não entra em estado
  global, URL, `localStorage`, console nem em nenhuma outra chamada. Com
  "Guardar como conexão" (`save_connection`, com o nome), o segredo não
  vem e a tela diz que a conexão foi criada. Se o token tem privilégios
  separados e nenhuma permissão, o resultado avisa e oferece Dar permissão
  já com o token preenchido.
- Nenhuma leitura traz segredo; nenhuma tela mostra segredo de token já
  criado.
- Próprio acesso: a leitura marca `self` e `protected`. O usuário e o token
  da conexão levam a marca "esta conexão". Remover fica desligado neles e
  em `root@pam`, com o motivo ligado por `aria-describedby`. As mudanças
  que pedem `--allow-self` (relatório do lote 1, Complemento: tirar
  permissão da conexão, tirar o usuário dela de um grupo, remover um grupo
  dela, reduzir um papel que a alcança, separar os privilégios do token
  dela) mostram a recusa do plano e o toggle "Sei que o SetupVibe pode
  perder o acesso a este servidor", que reenvia com `allow-self`.
- Papéis que vêm com o Proxmox (`builtin`) não têm Editar nem Remover.
  Papel em uso: a recusa vem do plano, com os caminhos.

## Leia antes

1. `setupvibe/specs/in-progress/0101-proxmox-acesso/spec.md`: AC-018 a
   AC-020, FR-007, NFR-001 a NFR-003, a seção 10 inteira (telas,
   formulários, composição, estados e o Contrato CRUD) e a seção 17.
2. Os relatórios dos lotes 1 e 2 na mesma pasta: o formato de cada leitura
   (com `complete`, `self`, `protected`, `builtin`), as rotas, o corpo e as
   respostas das duas rotas próprias (200 com o plano, 201 na criação, 409
   `conflict`, 422 `invalid_field` com `details.field`), as opções de cada
   operação, a lista de privilégios conhecidos e a de realms.
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/` (`DataGrid`, diálogo, aviso,
   `RegionState`, abas).
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`ProxmoxPage.tsx`; a seção de armazenamento da spec 0100 —
   `StorageSection.tsx`, `StorageList.tsx`, `StorageDialog.tsx`,
   `StorageOperation.tsx`, `StorageRemoveDialog.tsx`, `storage.ts`,
   `storage-messages.ts` — como modelo de seção com DataGrid, detalhe,
   criar com rota própria e segredo, editar e apagar; `usePlannedForm.ts`,
   `RadioCards.tsx`, `Meta.tsx`) e o teste
   `setupvibe/web/tests/modules/proxmox-storage.test.tsx`.
5. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` (guarda o hash de
   `lib/api.ts`, `lib/types.ts` e `lib/operations.ts`: atualize quando mudar
   esses arquivos) e os testes `web/tests/mockup-coverage.test.ts`,
   `storybook-coverage.test.ts` e `storybook-render.test.tsx`.
7. O relatório do lote 3 da spec 0100, em
   `setupvibe/specs/completed/0100-proxmox-armazenamentos/relatorio-lote-3.md`.

## Tarefas deste lote

T018 a T020 e T029 a T031 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-access.test.tsx`, com
   `// SPECSFY: AC-018`, `AC-019` e `AC-020`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso confere que a criação de usuário com
   senha chama a rota própria, que nenhuma chamada à rota de operações leva
   a senha e que o campo fica vazio depois do envio. Outro confere que o
   segredo do token aparece uma vez, some ao fechar o diálogo e não está em
   nenhuma outra chamada nem no `localStorage`. Espere botões e dados com
   `findBy...`; antes de clicar num botão que nasce desligado, espere ele
   ficar ligado. Dentro de `waitFor`, compare valores booleanos, não
   elementos. Para achar um diálogo aberto, consulte
   `document.querySelector("dialog[open]")` dentro de `waitFor` e use
   `within` nele. Anote o RED no relatório antes do código.
2. T029, `AccessSection.tsx`: a seção Acesso, depois da de armazenamento.
   - Cinco abas (Usuários, Grupos, Papéis, Tokens, Permissões), no padrão
     de teclado de abas, com a aba na URL como as outras abas do projeto.
     Só a aba aberta lê os dados dela. Em 390 px as abas viram lista de
     seleção e a tabela, cartões.
   - Cada aba tem um `DataGrid` em largura total com a coluna ID:
     usuários (ID `usuário@realm`, nome, e-mail, grupos, estado ligado ou
     desligado com símbolo, cor e palavra, validade, tokens);
     grupos (ID, comentário, membros); papéis (ID, quantos privilégios, a
     marca "do Proxmox"); tokens (ID `usuário@realm!nome`, comentário,
     validade, privilégios separados ou do usuário); permissões (ID
     composto de caminho, quem e papel; caminho, quem recebe com o tipo,
     papel, propaga). Marca "esta conexão" onde `self`.
   - A linha inteira é link por mouse e teclado e abre o painel de detalhe
     na mesma tela, com as ações Editar e Remover que valem. Detalhe do
     usuário: dados, grupos, tokens e permissões (dele e dos grupos).
     Detalhe do papel: privilégios agrupados por área e onde é usado.
   - O botão de criar da aba no cabeçalho (Novo usuário, Novo grupo, Novo
     papel, Novo token, Dar permissão).
   - Quando a leitura vem com `complete: false`, um aviso de que a lista
     pode estar parcial por falta de privilégio.
   - Estados: carregando, vazio, erro de leitura com tentar de novo e
     permissão negada com a dica do privilégio (tabela do relatório do
     lote 1).
3. T030, `AccessDialog.tsx`: criar e editar os cinco recursos, conforme a
   seção 10 da spec. Realm numa lista dos que existem; grupos em seleção
   múltipla; validade com data ou "sem validade"; privilégios do papel em
   caixas agrupadas por área (o prefixo antes do ponto), com contagem;
   permissão com caminho (campo com sugestões: `/`, `/vms`, `/vms/<id>` das
   máquinas, `/storage/<nome>`, `/nodes/<nó>`), papel (com os privilégios
   dele à vista), quem recebe (tipo em cartões: usuário, grupo ou token, e
   a lista) e propagar. Editar leva só o que mudou. Erro de campo ligado
   por `aria-describedby`, inclusive o do 422. O plano mostra o atual e o
   novo, sem segredo.
4. T031: `AccessRemoveDialog.tsx` (remover os quatro recursos e tirar
   permissão; o plano lista o que sai junto), a leitura e os envios em
   `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em
   `web/src/modules/proxmox/access-messages.ts` (com `addWebMessages`, em
   português e inglês) e a ligação em `ProxmoxPage.tsx`. Divida em mais
   arquivos do módulo se um passar de umas 400 linhas.
5. Mockup e Storybook: em `mockup/data/proxmox.ts`, `root@pam`, a conexão
   usando `root@pam!setupvibe`, uma usuária `ana@pve` com grupo, token e
   permissão em `/vms/100`, um usuário desligado, um com validade vencida,
   dois grupos, os papéis do Proxmox e um papel `SetupVibe` próprio, três
   tokens e umas oito permissões; as respostas e os planos em
   `web/dev/preview.ts`; e uma story por componente novo, com as variantes
   que os testes de cobertura exigem (`AccessSection`: usuários,
   permissões, vazio, erro; `AccessDialog`: novo usuário, novo token com o
   segredo mostrado, dar permissão; `AccessRemoveDialog`: plano, recusado
   pelo próprio acesso).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos e os textos
precisam ficar atrás dessas páginas; o primeiro carregamento tem limite de
400 KB em gzip e está no limite. Texto com `http://` ou `https://` seguido
de ponto reprova o teste do build.

Palavras: o teste `web/tests/pin-wording.test.tsx` reprova "senha" e
"password" em textos da web fora de alguns prefixos de chave. Use o prefixo
`pve.ac.` em todos os textos deste lote e acrescente `pve\.ac\.` à
expressão `REAL_PASSWORD` da linha 15 desse teste (única mudança permitida
nele).

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa, em identificadores e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Botão com texto visível tem o nome acessível começando pelo texto visível.
- Erro de campo e motivo de controle desligado ligados por
  `aria-describedby`.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro.
- Em 390 px a tabela vira lista de cartões, sem rolagem horizontal da
  página.

Estados obrigatórios: carregando, vazio, erro de leitura, permissão negada,
lista parcial, usuário desligado, validade vencida, nada mudou, erro de
campo, plano, plano recusado, enviando, erro do Proxmox, resultado e
segredo do token mostrado.

Regra de execução: um comando por vez, sem grupos em segundo plano nem
comandos encadeados com `sed` no meio: o orquestrador não aprova pedido de
permissão, e um comando assim trava o lote.

