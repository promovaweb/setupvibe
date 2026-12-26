# Brief do lote 3 da spec 0093: web, mockup e Storybook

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
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo ou pela
  pasta `web/tests/modules`.
- O `bun run validate` e o `bun run screenshots` ficam com o orquestrador.
  Você pode rodar `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  servidor para ver a tela, guarde o PID e encerre só ele. Não use as
  portas 4460, 4321 nem 49760.
- Código, nomes e comentários em inglês; textos da interface pelo i18n da
  web, em pt-BR e inglês.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- A máquina está com pouca memória livre: rode um teste por vez e não deixe
  processo em segundo plano.

## O pedido

A spec 0093 acrescenta ao Proxmox os agendamentos de backup, as máquinas
sem backup agendado e a alteração de notas e proteção de um backup. Os
lotes 1 e 2 fizeram o núcleo, a CLI, a API e o MCP. Este lote faz a web.
Leia `relatorio-lote-1.md` e `relatorio-lote-2.md` na pasta da spec para ver
os formatos exatos das respostas e os nomes das opções.

## Contratos que a web precisa seguir

- Leituras: `GET /api/v1/proxmox/:connection/backup-jobs` (lista),
  `GET /api/v1/proxmox/:connection/backup-jobs/:id` (detalhe com as
  máquinas cobertas) e `GET /api/v1/proxmox/:connection/backup-jobs/uncovered`
  (máquinas fora de todo agendamento).
- Escritas por `POST /api/v1/operations`, com os commands
  `proxmox backup job create`, `proxmox backup job update`,
  `proxmox backup job remove` e `proxmox backup update`, no mesmo fluxo de
  plano e execução das ações das specs 0091 e 0092.
- Em `proxmox backup job remove`, envie `confirm` igual ao id do
  agendamento. Em `proxmox backup update` com `protected` falso, envie
  `confirm` igual ao volume. A opção vai no plano e na execução. Com
  `protected` verdadeiro ou só com notas, não há confirmação digitada.
- Na edição do agendamento, envie só o que mudou. Ligar e desligar pelo
  toggle usa `proxmox backup job update` com a opção de habilitar ou
  desabilitar, no nome que o relatório do lote 2 registrar.
- Sem sessão a API responde 401 `session_required`.

Se faltar um campo na API ou o contrato divergir do que está aqui, siga o
código dos lotes 1 e 2 e anote no relatório.

## Leia antes

1. `setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/spec.md`:
   AC-023 a AC-026, FR-009, NFR-001, NFR-003 e a seção 10 inteira.
2. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/`.
3. O módulo que você amplia, com o que a spec 0092 fez e que é o modelo:
   `setupvibe/web/src/modules/proxmox/` (`ProxmoxPage.tsx`,
   `BackupSection.tsx`, `BackupList.tsx`, `BackupForm.tsx`,
   `BackupRemoveDialog.tsx`, `BackupRestoreDialog.tsx`, `Meta.tsx`,
   `RadioCards.tsx`, `model.ts`) e o teste
   `setupvibe/web/tests/modules/proxmox-backups.test.tsx`.
4. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
5. Mockup e Storybook: `mockup/data/proxmox.ts`, `mockup/routes.json`,
   `resources/js/pages/proxmox.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` e os testes
   `web/tests/mockup-coverage.test.ts`, `web/tests/storybook-coverage.test.ts`
   e `web/tests/storybook-render.test.tsx`.
6. O relatório do lote 3 da spec 0092, em
   `setupvibe/specs/completed/0092-proxmox-backups-migracao/relatorio-lote-3.md`,
   para os tropeços já conhecidos da web.

## Tarefas deste lote

T023 a T026 e T036 a T040 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-jobs.test.tsx`, com
   `// SPECSFY: AC-023`, `AC-024`, `AC-025` e `AC-026`, pelo menos três
   casos por AC, um marcador por caso. Espere botões e dados com
   `findBy...`. Dentro de `waitFor`, compare valores booleanos, não
   elementos: `expect(elemento).toBeNull()` imprime a árvore inteira a cada
   tentativa e estoura o tempo. Anote o RED no relatório antes do código.
2. T036: `JobList.tsx`, a tabela dos agendamentos em largura total com o
   DataGrid do projeto e as colunas ID, horário, máquinas, armazenamento,
   retenção, próxima execução e o toggle de ligado. Agendamento desligado
   aparece sem próxima execução e com o estado em símbolo e palavra, não só
   em cor. Em 390 px vira lista de cartões, sem rolagem horizontal. Dados
   em `mockup/data/proxmox.ts`.
3. T037: `JobForm.tsx`, o formulário de criação: horário (com exemplos
   prontos de todo dia, dias úteis e semanal), armazenamento entre os que
   aceitam backup, máquinas (lista com seleção múltipla, todas com
   exceções, ou pool), nó, modo, compressão, retenção (guardar todos ou
   quantidades por última, hora, dia, semana, mês e ano), modelo de notas,
   comentário e ligado. Validação no cliente igual à da CLI: sem horário ou
   sem máquina escolhida, o formulário aponta o campo e não envia nada. Em
   armazenamento `pbs` a compressão some, com o motivo, como no `BackupForm`.
4. T038: a edição abre o `JobForm` com os valores atuais, com o botão de
   atualizar liberado só quando algo mudou, e envia só o que mudou. O
   toggle de ligar e desligar na linha envia a operação e volta ao estado
   anterior se ela falhar. `BackupEditDialog.tsx` edita a nota (uma linha) e
   o toggle Protegido de um backup; ao desligar a proteção, pede o volume
   digitado e avisa que o backup passa a poder ser apagado pela retenção.
5. T039: `JobRemoveDialog.tsx`: apagar agendamento com o ID digitado, a
   lista das máquinas que perdem o backup automático e o aviso de que os
   backups já feitos são mantidos.
6. T040: `JobSection.tsx`, com leitura própria, ligada em `ProxmoxPage.tsx`
   abaixo dos Backups de cada conexão: o aviso das máquinas sem backup
   agendado no topo, quando houver, com a ação Novo agendamento já com elas
   escolhidas; o botão Novo agendamento no cabeçalho da seção; a linha do
   agendamento como link por mouse e teclado para o painel de detalhe dele
   na mesma tela, com as máquinas cobertas. Em `BackupSection.tsx`, a
   entrada Editar no painel de detalhe do backup. Leituras em
   `web/src/lib/api.ts` e textos em `web/src/i18n/web-messages.ts`.
7. Mockup e Storybook: dados em `mockup/data/proxmox.ts`, as respostas das
   três rotas novas em `resources/js/lib/mockup-shell.tsx` e em
   `web/dev/preview.ts`, o registro em `web/tests/redesign-routes.json` e
   uma story por componente novo (`JobList`, `JobForm`, `JobRemoveDialog`,
   `BackupEditDialog`, `JobSection`), com as variantes que os testes de
   cobertura exigem.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa e em números; data fora da mono.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro. Use o mesmo `PageHeader` das telas vizinhas.

Estados obrigatórios: carregando, vazio (sem agendamento, com o botão Novo
agendamento), erro do servidor, agendamento desligado, toggle em andamento,
operação que falhou (o toggle volta), tudo coberto (sem o aviso) e
resultado.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts`
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas novas)
- `setupvibe/web/tests/modules/proxmox-jobs.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, backups): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API, pare e
explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-jobs.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 500 bun test web/tests < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode o teste novo cinco vezes seguidas, uma execução por comando, e
registre que não houve falha intermitente.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e
390 px, em todos os estados listados, pelo Storybook, pelo mockup ou pelo
preview (`bun run web/dev/preview.ts --port <porta livre> --state ready`).
Registre no relatório o método, os estados percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0093 (Proxmox agendamentos de backup na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-3.md'
```

## Avisos do lote 2

- Ligar e desligar um agendamento pela API: `proxmox backup job update` com
  a opção `enable` ou `disable` igual a `true`. Na criação, `disabled`
  igual a `true` cria o agendamento desligado.
- `proxmox backup update`: `protected` vai como booleano (`true` ou
  `false`) e `notes` igual a `""` apaga as notas.
- A API recusa quebra de linha e mais de 1.024 caracteres em qualquer
  opção, o que inclui `notes` e `notes-template`: use campo de uma linha
  nos dois.
- Erros das rotas: 404 `connection_not_found` para a conexão, 404
  `not_found` para o agendamento e 502 com o `kind` do erro (`unreachable`,
  `timeout`, `tls`) quando o servidor não responde.
- O detalhe do agendamento traz `selection` (`all` com `exclude`, `vmid`
  com `vmids`, ou `pool`), `retention` (nulo quando vale a do
  armazenamento), `nextRun` (nulo quando desligado) e `guests`. Os esquemas
  estão em `setupvibe/shared/service/api/routes/proxmox.ts`.
