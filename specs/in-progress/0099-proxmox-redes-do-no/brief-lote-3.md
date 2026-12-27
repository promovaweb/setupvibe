# Brief do lote 3 da spec 0099: web, mockup e Storybook das redes do nó do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0098 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

Os lotes 1 e 2 da spec 0099 entregaram as redes do nó do Proxmox na CLI, na
API e no MCP. Este lote põe a seção Rede na página do Proxmox da web, com
mockup e Storybook. TUI e manuais ficam para os lotes seguintes.

## A regra da segurança (leia duas vezes)

- Criar, editar e remover só gravam a mudança pendente. A tela diz isso no
  plano e no resultado, e mostra a faixa de mudanças pendentes depois.
- Aplicar e Descartar são ações separadas, na faixa de pendências, com o
  plano que mostra a diferença inteira.
- **Trava da diferença**: para Aplicar e Descartar, a web faz dois planos. O
  primeiro (`dry_run` verdadeiro, sem `expect`) dá `pendingDigest`; o
  segundo (`dry_run` verdadeiro, com `expect` igual a esse valor) é o que a
  pessoa confirma, e a execução leva o mesmo `expect`. Se a diferença mudou,
  a execução falha com o motivo: a tela mostra e oferece ler de novo. Leia a
  seção Complemento do relatório do lote 2.
- A interface de gerência (`management`) aparece marcada. Remover fica
  desligado nela, com o motivo. Editar a gerência e aplicar mudanças que a
  tocam pedem uma confirmação a mais no próprio diálogo (um toggle "Sei que
  o nó pode ficar inalcançável"), que envia `allow-management`.
- Com `pendingKnown` falso (conexão local, outro nó do cluster), a tela diz
  que não é possível saber se há mudanças pendentes; não diz que não há, e
  não oferece Aplicar nem Descartar.

## Leia antes

1. `setupvibe/specs/in-progress/0099-proxmox-redes-do-no/spec.md`: AC-018 a
   AC-020, FR-006, NFR-001, NFR-002 e a seção 10 inteira (telas,
   formulários, composição, estados e o Contrato CRUD).
2. Os relatórios dos lotes 1 e 2 na mesma pasta: o formato da leitura
   (`{ interfaces, nodes, offlineNodes }`, `pending`, `pendingKnown`,
   `management`, `rawType`, `method`, `method6`, `editable`, `usedBy`), as
   opções de cada operação, o que a API recusa e o Complemento.
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/` (`DataGrid`, diálogo, aviso,
   `RegionState`).
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`ProxmoxPage.tsx` e as seções de agendamentos e de imagens como modelo
   de seção com DataGrid, detalhe, criar, editar e apagar;
   `GuestCloudInitDialog.tsx` e `GuestNicDialog.tsx` como modelo de
   formulário com plano; `usePlannedForm.ts`, `useNodeRead.ts`,
   `RadioCards.tsx`, `Meta.tsx`, `model.ts`, `cloudinit-messages.ts`) e os
   testes `setupvibe/web/tests/modules/proxmox.test.tsx` e
   `proxmox-cloudinit.test.tsx`.
5. `web/src/lib/api.ts`, `web/src/lib/types.ts`, o i18n da web,
   `web/tests/modules/fixtures.ts` e `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx`, `resources/js/lib/mockup-shell.tsx`,
   `web/dev/preview.ts`, `web/tests/redesign-routes.json` (guarda o hash de
   `lib/api.ts`, `lib/types.ts` e `lib/operations.ts`: atualize quando mudar
   esses arquivos) e os testes `web/tests/mockup-coverage.test.ts`,
   `storybook-coverage.test.ts` e `storybook-render.test.tsx`.
7. O relatório do lote 3 da spec 0093 (agendamentos, o CRUD mais próximo),
   em `setupvibe/specs/completed/0093-*/relatorio-lote-3.md`, e o do lote 3
   da spec 0098.

## Tarefas deste lote

T018 a T020 e T029 a T031 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-network.test.tsx`, com
   `// SPECSFY: AC-018`, `AC-019` e `AC-020`, pelo menos quatro casos por
   AC, um marcador por caso. Espere botões e dados com `findBy...` (as
   páginas do Proxmox carregam sob demanda). Dentro de `waitFor`, compare
   valores booleanos, não elementos. Para achar um diálogo aberto, consulte
   `document.querySelector("dialog[open]")` dentro de `waitFor` e use
   `within` nele: a busca por papel e nome na página inteira é lenta e
   estoura o tempo com a máquina carregada. Anote o RED no relatório antes
   do código.
2. T029, `NetworkSection.tsx`: a seção Rede, depois do armazenamento.
   - Por nó online, um `DataGrid` em largura total com a coluna ID (o nome
     da interface), o tipo, o estado (ativa ou inativa, com símbolo, cor e
     palavra), o endereço (IPv4 e, quando há, IPv6), as portas ou os
     membros, e se sobe no boot. A interface de gerência leva a marca
     "gerência"; a interface com mudança pendente, a marca "pendente"; a de
     tipo `other`, "somente leitura" com o tipo original.
   - A linha inteira é link por mouse e teclado e abre o painel de detalhe
     na mesma tela: todos os campos, o gateway, o MTU, o comentário, quem
     usa (`usedBy`: máquinas com placa na bridge, a bridge ou o bond que
     contém a interface, as VLANs sobre ela) e as ações Editar e Remover
     que valem para ela.
   - O botão Nova interface no cabeçalho da seção.
   - Estados: carregando, sem interface, erro de leitura com tentar de novo,
     permissão negada com a dica do papel, nó offline (na lista de nós
     offline, sem tabela) e o aviso de bridges escondidas quando a leitura o
     trouxer (veja o relatório do lote 1 sobre o privilégio de SDN).
3. T030, `NetworkDialog.tsx`: criar e editar.
   - Criar: tipo em cartões (Bridge, VLAN ou Bond), nó (lista, só quando há
     mais de um), nome com o próximo livre sugerido (`vmbr<n>`, `bond<n>`),
     e os campos do tipo: bridge com portas (seleção múltipla entre as
     interfaces livres do nó) e "Aceitar VLAN"; VLAN com a interface de base
     (lista) e o número (1 a 4094), com o nome montado e mostrado; bond com
     membros (seleção múltipla, pelo menos dois), modo (lista dos modos que
     a CLI aceita) e a primária quando o modo pede. Em todos: endereço e
     gateway em IPv4 e IPv6, MTU, "Subir no boot" e comentário.
   - Editar: os mesmos campos com os valores atuais, sem tipo, nó e nome. A
     operação leva só o que mudou; campo esvaziado vai como valor vazio. O
     botão de enviar libera quando algo mudou e não há erro. Interface
     física: só comentário, MTU e subir no boot. Interface com DHCP ou
     automática: o diálogo explica que a mudança pede endereço fixo (veja o
     relatório do lote 1) e não deixa enviar sem ele. Na gerência, o toggle
     de confirmação a mais.
   - Erro de campo ligado ao campo por `aria-describedby`. O plano mostra o
     atual e o novo e o aviso de que a mudança fica pendente.
4. T031: `NetworkPending.tsx` e a remoção.
   - Remover: ação independente no detalhe, com o plano que diz o que a
     interface tem e avisa as máquinas que ficam sem rede; desligada na
     gerência, na interface física e na de tipo `other`, com o motivo ligado
     por `aria-describedby`.
   - A faixa de mudanças pendentes, acima da tabela do nó: o aviso, a
     diferença em fonte mono numa região que rola e recebe foco pelo
     teclado, e as ações Aplicar e Descartar, cada uma com o plano em dois
     passos descrito acima, o progresso da tarefa e o resultado. Depois do
     resultado, a seção lê de novo.
   - A leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`,
     os textos em `web/src/modules/proxmox/network-messages.ts` (registrados
     com `addWebMessages`, em português e inglês) e a ligação em
     `ProxmoxPage.tsx`.
5. Mockup e Storybook: a rede em `mockup/data/proxmox.ts` (um nó com
   interface física, bond, duas bridges, uma VLAN e mudanças pendentes; um
   nó sem pendências; um nó offline), as respostas e os planos em
   `web/dev/preview.ts` e uma story por componente novo, com as variantes
   que os testes de cobertura exigem (`NetworkSection`: com pendências, sem
   pendências, vazio, erro; `NetworkDialog`: criar bridge, criar bond,
   editar, gerência; `NetworkPending`: com diferença, pendências
   desconhecidas, aplicando).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). Os componentes novos e os textos
precisam ficar atrás dessas páginas; o primeiro carregamento tem limite de
400 KB em gzip e está no limite. Texto com `http://` ou `https://` seguido
de ponto reprova o teste do build.

Palavras: nenhum texto da web deste lote usa "senha" nem "password"
(`web/tests/pin-wording.test.tsx` reprova).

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
nó offline, com pendências, sem pendências, pendências desconhecidas, nada
mudou, erro de campo, plano, plano recusado, diferença que mudou desde o
plano, tarefa em andamento, tarefa com falha e resultado.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts` (este só se um texto existente mudar)
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`, `proxmox-guest.tsx`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas e dos planos
  novos)
- `setupvibe/web/tests/modules/proxmox-network.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-network.test.tsx < /dev/null)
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
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv99-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0099 (Proxmox redes do nó na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-3.md'
```
