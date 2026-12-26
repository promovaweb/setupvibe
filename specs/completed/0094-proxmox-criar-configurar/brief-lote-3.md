# Brief do lote 3 da spec 0094: web, mockup e Storybook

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0093 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

A spec 0094 acrescenta ao Proxmox a leitura de ISOs, templates e bridges, a
criação de VM e de contêiner, a alteração de recursos e o aumento de disco.
Os lotes 1 e 2 fizeram o núcleo, a CLI, a API e o MCP. Este lote faz a web.
Leia `relatorio-lote-1.md` e `relatorio-lote-2.md` na pasta da spec para ver
os formatos exatos das respostas e os nomes das opções.

## Contratos que a web precisa seguir

- Leituras: `GET /api/v1/proxmox/:connection/images` (com `kind`, `storage`
  e `node` pela query) e `GET /api/v1/proxmox/:connection/bridges` (com
  `node`), além das leituras de nós, guests e armazenamentos que já existem.
- Escritas por `POST /api/v1/operations`, com os commands
  `proxmox vm create`, `proxmox ct create`, `proxmox guest set` e
  `proxmox guest resize`, no mesmo fluxo de plano e execução das ações das
  specs 0091 a 0093. Nenhuma pede confirmação digitada.
- Na edição de recursos, envie só o que mudou.
- No aumento de disco, o tamanho vai como `+<N>G` (acréscimo) ou `<N>G`
  (tamanho final), sempre GiB inteiros.
- Não existe campo de senha em nenhuma tela.
- Sem sessão a API responde 401 `session_required`.

Se faltar um campo na API ou o contrato divergir do que está aqui, siga o
código dos lotes 1 e 2 e anote no relatório.

## Leia antes

1. `setupvibe/specs/in-progress/0094-proxmox-criar-configurar/spec.md`:
   AC-025 a AC-028, FR-009, NFR-002 e a seção 10 inteira.
2. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/`.
3. O módulo que você amplia, com o que as specs 0091 a 0093 fizeram e que é
   o modelo: `setupvibe/web/src/modules/proxmox/` (`ProxmoxPage.tsx`,
   `GuestList.tsx`, `GuestDetailPage.tsx`, `CloneDialog.tsx`,
   `JobForm.tsx`, `JobSection.tsx`, `BackupEditDialog.tsx`, `Meta.tsx`,
   `RadioCards.tsx`, `model.ts`) e o teste
   `setupvibe/web/tests/modules/proxmox-jobs.test.tsx`.
4. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
5. Mockup e Storybook: `mockup/data/proxmox.ts`, `mockup/routes.json`,
   `resources/js/pages/proxmox.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` e os testes
   `web/tests/mockup-coverage.test.ts`, `web/tests/storybook-coverage.test.ts`
   e `web/tests/storybook-render.test.tsx`.
6. O relatório do lote 3 da spec 0093, em
   `setupvibe/specs/completed/0093-proxmox-agendamento-backups/relatorio-lote-3.md`,
   para os tropeços já conhecidos da web.

## Tarefas deste lote

T025 a T028 e T038 a T040 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-create.test.tsx`, com
   `// SPECSFY: AC-025`, `AC-026`, `AC-027` e `AC-028`, pelo menos três
   casos por AC, um marcador por caso. Espere botões e dados com
   `findBy...`. Dentro de `waitFor`, compare valores booleanos, não
   elementos: `expect(elemento).toBeNull()` imprime a árvore inteira a cada
   tentativa e estoura o tempo. Anote o RED no relatório antes do código.
2. T038: `GuestCreateForm.tsx`, um componente com a propriedade `kind`
   (`vm` ou `ct`), aberto em painel lateral (o mesmo padrão do `JobForm`;
   se o `JobForm` abre em diálogo, siga o padrão dele). Campos em grupos
   com título: Identificação (nó, nome, ID com o texto de ajuda de que
   vazio usa o próximo livre), Recursos (núcleos, memória e, em contêiner,
   swap), Disco e imagem (armazenamento entre os que aceitam `images` na VM
   e `rootdir` no contêiner, tamanho em GiB, ISO ou "sem mídia" na VM,
   template no contêiner), Rede (bridge do nó; no contêiner, DHCP ou
   endereço fixo com máscara e gateway, e a chave pública) e Opções
   (toggles: na VM, agente, início automático e ligar depois de criar, mais
   tipo de sistema e firmware; no contêiner, privilegiado, aninhamento,
   início automático e ligar depois de criar). Padrões iguais aos da CLI.
   Trocar o nó recarrega bridges e imagens. Validação no cliente igual à da
   CLI: campo obrigatório ausente ou inválido é apontado e nada é enviado.
   Sem template, o formulário do contêiner mostra o estado vazio com o
   próximo passo e não deixa criar; sem ISO, a VM segue sem mídia com o
   aviso. Erro ao ler imagens ou bridges mostra a causa e a ação de tentar
   de novo. O formulário do contêiner explica, em uma frase, que o acesso é
   pela chave pública ou pelo console do nó. Dados em
   `mockup/data/proxmox.ts`.
3. T039: `GuestConfigDialog.tsx`: edição de núcleos, memória, nome,
   descrição, início automático e, em contêiner, swap; abre com os valores
   atuais, com o botão de atualizar liberado só quando algo mudou, e envia
   só o que mudou. Guest ligado mostra o aviso de que núcleos e memória
   podem valer só depois de reiniciar. `DiskResizeDialog.tsx`: mostra o
   disco e o tamanho atual, aceita "acrescentar N GiB" ou "tamanho final
   N GiB" (use `RadioCards`), mostra o antes e o depois, recusa tamanho
   final menor ou igual ao atual e avisa que o disco não diminui depois e
   que, em VM, a partição de dentro é aumentada à parte.
4. T040: em `ProxmoxPage.tsx`, os botões Nova VM e Novo contêiner no
   cabeçalho da lista de guests de cada conexão; depois do resultado, a
   lista é relida. Em `GuestDetailPage.tsx`, a ação Editar e, em cada
   disco que não é mídia de CD, a ação Aumentar; depois do resultado, o
   detalhe é relido. O diálogo de operação mostra o progresso enquanto a
   tarefa roda e a mensagem do Proxmox se ela falhar. Leituras em
   `web/src/lib/api.ts` e textos em `web/src/i18n/web-messages.ts`
   (português e inglês).
5. Mockup e Storybook: dados em `mockup/data/proxmox.ts`, as respostas das
   duas rotas novas em `resources/js/lib/mockup-shell.tsx` e em
   `web/dev/preview.ts`, o registro em `web/tests/redesign-routes.json` e
   uma story por componente novo (`GuestCreateForm` nas variantes VM,
   contêiner, sem template e erro de leitura; `GuestConfigDialog`;
   `DiskResizeDialog`), com as variantes que os testes de cobertura exigem.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa e em números; data fora da mono.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Botão com texto visível tem o nome acessível igual ao texto visível.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro. Use o mesmo `PageHeader` das telas vizinhas.

Estados obrigatórios: carregando imagens e bridges, sem ISO, sem template,
erro de leitura, campo inválido, plano, tarefa em andamento, tarefa com
falha e resultado.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts`
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas novas)
- `setupvibe/web/tests/modules/proxmox-create.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-create.test.tsx < /dev/null)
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
Se subir um servidor, anote o PID e encerre só esse PID ao terminar.
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv94-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0094 (Proxmox criar e configurar na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-3.md'
```

## Avisos dos lotes 1 e 2

- `cores`, `memory`, `swap` e `disk` vão como texto nas operações; em
  `proxmox guest resize`, `size` vai como `+10G` ou `50G`, com o sinal de
  mais preservado.
- Em `proxmox guest set`, envie `onboot` como booleano (`true` ou `false`)
  e `description` igual a `""` para apagar a descrição.
- A API de operações recusa quebra de linha e mais de 1.024 caracteres em
  qualquer opção: a descrição é um campo de uma linha, e a chave pública
  também (ela já é uma linha só). Decisão do orquestrador: descrição de uma
  linha é o limite aceito na web.
- `proxmox ct create` não tem `description`; só a VM tem.
- `kind` inválido em `/images` responde 400 `usage`. Conexão que não
  existe responde 404 `connection_not_found`; servidor fora do ar, 502 com
  o `kind` do erro.
- `/bridges` devolve `{ bridges, offlineNodes }`. `/images` devolve a lista
  com `volume`, `name`, `kind` (`iso` ou `template`), `storage`, `node` e
  `sizeBytes`. Os esquemas estão em
  `setupvibe/shared/service/api/routes/proxmox.ts`.
- O plano de `proxmox guest set` traz a configuração atual no mesmo formato
  do resultado (`config`), que serve ao diálogo Editar; o detalhe do guest
  já traz os discos com `sizeBytes` e `cdrom`.
- Em VM com mais de um soquete, `cores` é por soquete.
- Criar sem o nó pela API devolve 201 com `status: "failed"` e a causa em
  `result`: trate a falha do plano no diálogo.
