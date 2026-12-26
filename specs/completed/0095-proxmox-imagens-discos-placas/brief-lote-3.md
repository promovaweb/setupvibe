# Brief do lote 3 da spec 0095: web, mockup e Storybook das imagens, dos discos e das placas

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0094 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

A spec 0095 acrescenta ao Proxmox o catálogo de templates, o download e a
remoção de imagens, os discos e as placas de rede. Os lotes 1 e 2 fizeram o
núcleo, a CLI, a API e o MCP. Este lote faz a web. Leia
`relatorio-lote-1.md` e `relatorio-lote-2.md` na pasta da spec para ver os
formatos exatos das respostas e os nomes das opções.

## Contratos que a web precisa seguir

- Leituras: `GET /api/v1/proxmox/:connection/images` (spec 0094),
  `GET /api/v1/proxmox/:connection/image-catalog` (com `node`, `section` e
  `search` pela query), `GET /api/v1/proxmox/:connection/bridges` e o
  detalhe do guest, que já traz discos e placas.
- Escritas por `POST /api/v1/operations`, com os commands
  `proxmox image download`, `proxmox image remove`,
  `proxmox guest disk add`, `proxmox guest disk remove`,
  `proxmox guest nic add`, `proxmox guest nic set` e
  `proxmox guest nic remove`, no mesmo fluxo de plano e execução das ações
  das specs 0091 a 0094.
- Confirmação digitada: `image remove` pede o volume em `--confirm`;
  `guest disk remove` com `--destroy` pede o ID em `--confirm`. Use o padrão
  do `GuestRemoveDialog` e do `JobRemoveDialog`.
- Na edição de placa, envie só o que mudou.
- Tamanho de disco em GiB inteiros.
- Sem sessão a API responde 401 `session_required`.

Se faltar um campo na API ou o contrato divergir do que está aqui, siga o
código dos lotes 1 e 2 e anote no relatório.

## Leia antes

1. `setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/spec.md`:
   AC-025 a AC-028, FR-009, NFR-001, NFR-002 e a seção 10 inteira.
2. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/`.
3. O módulo que você amplia, com o que as specs 0091 a 0094 fizeram e que é
   o modelo: `setupvibe/web/src/modules/proxmox/` (`ProxmoxPage.tsx`,
   `GuestDetailPage.tsx`, `GuestCreateForm.tsx`, `GuestConfigDialog.tsx`,
   `DiskResizeDialog.tsx`, `GuestRemoveDialog.tsx`, `JobSection.tsx`,
   `JobRemoveDialog.tsx`, `Meta.tsx`, `RadioCards.tsx`, `model.ts`) e o
   teste `setupvibe/web/tests/modules/proxmox-create.test.tsx`.
4. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
5. Mockup e Storybook: `mockup/data/proxmox.ts`, `mockup/routes.json`,
   `resources/js/pages/proxmox.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` e os testes
   `web/tests/mockup-coverage.test.ts`, `web/tests/storybook-coverage.test.ts`
   e `web/tests/storybook-render.test.tsx`.
6. O relatório do lote 3 da spec 0094, em
   `setupvibe/specs/completed/0094-proxmox-criar-configurar/relatorio-lote-3.md`,
   para os tropeços já conhecidos da web.

## Tarefas deste lote

T025 a T028 e T038 a T040 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-hardware.test.tsx`, com
   `// SPECSFY: AC-025`, `AC-026`, `AC-027` e `AC-028`, pelo menos três
   casos por AC, um marcador por caso. Espere botões e dados com
   `findBy...`. Dentro de `waitFor`, compare valores booleanos, não
   elementos: `expect(elemento).toBeNull()` imprime a árvore inteira a cada
   tentativa e estoura o tempo. Anote o RED no relatório antes do código.
2. T038, imagens:
   - `ImageSection.tsx`: seção da página do Proxmox, por conexão, depois do
     armazenamento, no padrão de `JobSection`: título, a ação Baixar imagem
     e a lista de largura inteira com nome, tipo (ISO ou Template),
     armazenamento, nó e tamanho, e a ação Apagar em cada linha. Estados:
     carregando, vazio (com a ação de baixar e uma frase que diz para que
     servem as imagens), erro de leitura com tentar de novo.
   - `ImageDownloadDialog.tsx`: origem em segmentado (URL ou Catálogo), nó
     e armazenamento (só os que aceitam o tipo). Por URL: endereço, nome do
     arquivo (preenchido a partir da URL, editável), tipo (deduzido da
     extensão, editável) e, recolhida, a soma de conferência com o
     algoritmo. Pelo catálogo: lista dos templates do nó com filtro por
     seção, marcando os que já estão baixados (não podem ser escolhidos).
     Catálogo vazio mostra o motivo (`pveam update` no nó) e não deixa
     seguir. Validação no cliente igual à da CLI. Depois do resultado, a
     lista é relida.
   - `ImageRemoveDialog.tsx`: mostra a imagem e pede o volume digitado; o
     botão libera quando o texto confere. Mostra quem usa a ISO quando o
     plano trouxer.
3. T039, no detalhe do guest:
   - `GuestDiskDialog.tsx`, com dois modos. Adicionar: armazenamento (os
     que aceitam `images` na VM e `rootdir` no contêiner), tamanho em GiB
     e, em VM, barramento, SSD e descarte; em contêiner, caminho de
     montagem e o toggle "Entra no backup". Remover: mostra o disco e o
     volume, o toggle "Apagar o volume" e, com ele ligado, o ID digitado.
     Sem o toggle, explica que o volume fica guardado como disco sem uso.
   - `GuestNicDialog.tsx`, com três modos. Adicionar: bridge do nó, VLAN
     (vazio é sem VLAN), firewall e, em VM, modelo; em contêiner, endereço
     (DHCP ou fixo com gateway). Editar: abre com os valores atuais, com o
     botão de atualizar liberado só quando algo mudou, e envia só o que
     mudou. Remover: confirmação simples, com o aviso de que a máquina fica
     sem rede quando é a única placa. Com o guest ligado, o aviso de que a
     mudança pode cortar o acesso.
4. T040: em `ProxmoxPage.tsx`, a seção Imagens de cada conexão. Em
   `GuestDetailPage.tsx`, Adicionar disco no cabeçalho dos discos e
   Remover em cada disco que pode sair (não no disco de boot, no `rootfs`
   nem no leitor de CD); Adicionar placa no cabeçalho das placas e Editar e
   Remover em cada placa. Depois do resultado, o detalhe é relido. O
   diálogo de operação mostra o progresso enquanto a tarefa roda e a
   mensagem do Proxmox se ela falhar. Leitura do catálogo em
   `web/src/lib/api.ts` e textos em `web/src/i18n/web-messages.ts`
   (português e inglês).
5. Mockup e Storybook: dados do catálogo em `mockup/data/proxmox.ts`, a
   resposta da rota nova em `resources/js/lib/mockup-shell.tsx` e em
   `web/dev/preview.ts`, o registro em `web/tests/redesign-routes.json` e
   uma story por componente novo, com as variantes que os testes de
   cobertura exigem (`ImageSection`: com imagens, vazio e erro;
   `ImageDownloadDialog`: URL, catálogo e catálogo vazio;
   `ImageRemoveDialog`; `GuestDiskDialog`: adicionar em VM, adicionar em
   contêiner e remover; `GuestNicDialog`: adicionar, editar e remover).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos precisam ficar
atrás dessas páginas: não importe nada de `web/src/modules/proxmox/` em
arquivo que o primeiro carregamento usa. Rode
`shared/tests/web-build.test.ts` e registre o resultado.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa e em números; data fora da mono.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Botão com texto visível tem o nome acessível igual ao texto visível.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro. Use o mesmo `PageHeader` das telas vizinhas.

Estados obrigatórios: carregando imagens, catálogo e bridges, sem imagem,
catálogo vazio, erro de leitura, campo inválido, plano, tarefa em
andamento, tarefa com falha e resultado.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts`
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas e dos planos
  novos)
- `setupvibe/web/tests/modules/proxmox-hardware.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-hardware.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 500 bun test web/tests < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 400 bun test shared/tests/web-build.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode o teste novo cinco vezes seguidas, uma execução por comando, e
registre que não houve falha intermitente. O teste do build gera
`web/src/i18n/messages.gen.json`: se ele aparecer alterado, não o edite à
mão e anote no relatório.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia em 1440, 1024 e
390 px, em todos os estados listados, pelo Storybook, pelo mockup ou pelo
preview (`bun run web/dev/preview.ts --port <porta livre> --state ready`).
Se subir um servidor, anote o PID e encerre só esse PID ao terminar.
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv95-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0095 (Proxmox imagens, discos e placas na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0095-proxmox-imagens-discos-placas/relatorio-lote-3.md'
```

## Avisos dos lotes 1 e 2

- `/image-catalog` devolve `{ node, total, templates }`; cada template tem
  `template`, `package`, `version`, `section`, `os`, `headline` e `volume`
  (o volume quando já está baixado, senão `null`). `total` separa o
  catálogo vazio do filtro sem resultado.
- O detalhe do guest ganhou, em cada placa, `firewall` e `gateway` (`vlan`
  já existia), e `unusedDisks` (`id` e `volume`). Os tipos de
  `web/src/lib/types.ts` ainda não têm esses campos nem o catálogo. Mostre
  os discos sem uso na lista de discos, com a ação Apagar (que pede o ID
  digitado, porque disco sem uso só pode ser apagado).
- Na API de operações, executar `image remove` sem `--confirm` igual ao
  volume, ou `guest disk remove` com `--destroy` (ou num `unusedN`) sem
  `--confirm` igual ao ID, é recusado com 400 `invalid_argument`.
- `image remove` aceita `--node`: envie o nó da linha da imagem.
- `nic add` aceita `--firewall` sozinho; `nic set` pede `true` ou `false`.
  `--vlan none` tira a VLAN em `nic set`. `nic set --ip dhcp` tira o
  gateway.
- `--ssd` com `--bus virtio` é recusado: esconda o toggle SSD nesse
  barramento.
- `disk add` em contêiner não aceita `--bus`, `--ssd` nem `--discard`; em VM
  não aceita `--path`.
- Conexão que não existe responde 404 `connection_not_found`.
