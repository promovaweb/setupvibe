# Brief do lote 3 — spec 0106 (Proxmox: administração do nó na web)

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0104 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

Os lotes 1 e 2 da spec 0106 entregaram, na CLI, na API e no MCP, a
administração do nó do Proxmox: estado, serviços, atualizações, DNS e
fuso, certificados, registros, tarefas e energia. Este lote põe tudo isso
na web, numa página própria do nó (`/proxmox/:connection/node/:node`,
DEC-007), com mockup e Storybook. TUI e manuais ficam para os lotes
seguintes.

## As proteções (leia duas vezes)

Parar um serviço ou reiniciar um nó derruba a conexão. A tela precisa
tornar o engano difícil.

- **Serviço essencial** (`essential: true` na leitura): marcado com
  símbolo e palavra; Parar fica desligado, com o motivo ligado ao controle
  por `aria-describedby`; Reiniciar e Recarregar mostram o plano com o
  aviso de que a conexão pode cair e um toggle que envia
  `allow-essential`. Sem o toggle ligado, o botão de executar fica
  desligado.
- **Energia com o nome digitado**: Reiniciar e Desligar abrem o plano
  (operação com `dry_run`), que mostra as máquinas e os contêineres
  ligados, o que o Proxmox faz com eles, o quórum e o aviso de conexão que
  cai. O botão de confirmar só liga quando o nome do nó digitado bate, e a
  operação leva `confirm-name`. Colar é permitido.
- **Perda de quórum**: o plano recusado mostra o motivo e um toggle que
  envia `allow-quorum-loss`, com o aviso. Sem ele não há como seguir.
- **Depois da energia** (DEC-009): o Proxmox não devolve tarefa. O
  resultado diz que o pedido foi enviado; quando a conexão passa pelo nó,
  a página mostra o estado de conexão perdida, com tentar de novo, em vez
  de um erro genérico.
- **Guia de instalação**: só mostra o comando, em fonte mono, com copiar,
  e o caminho para o console do nó. Não existe botão de instalar.
- **Registros**: as linhas já vêm mascaradas; a tela não guarda linhas
  entre visitas e não atualiza sozinha quando a pessoa rolou para cima.
- As opções das operações usam hífen (`allow-essential`, `confirm-name`,
  `allow-quorum-loss`).

## Leia antes

1. `setupvibe/specs/in-progress/0106-proxmox-no/spec.md`: AC-018 a
   AC-020, FR-007, FR-004, NFR-001 a NFR-003, a seção 10 inteira (telas,
   navegação, formulários, composição, estados e o Contrato CRUD) e a
   seção 17, com a DEC-009.
2. Os relatórios dos lotes 1 e 2 na mesma pasta: o formato de cada
   leitura, as rotas, as opções de cada operação, as recusas e os
   privilégios.
3. `setupvibe/INTERFACE.md`, `setupvibe/DESIGNSYSTEM.MD` e os componentes de
   `setupvibe/web/src/components/` (`PageHeader`, `DataGrid`, diálogo,
   aviso, `RegionState`, medidor, abas).
4. O módulo que você amplia: `setupvibe/web/src/modules/proxmox/`
   (`ProxmoxPage.tsx`; a página de detalhe do guest, que já é uma página
   própria com rota, cabeçalho e abas, como modelo; `DiskSection.tsx` e os
   diálogos de discos da spec 0105; `ClusterRemoveDialog.tsx` para o nome
   digitado; `usePlannedForm.ts`, `Meta.tsx`, `ToggleList`) e os testes
   `setupvibe/web/tests/modules/proxmox-disks.test.tsx` e o do detalhe do
   guest.
5. `web/src/app/App.tsx` (rotas e `onDemand`), `web/src/lib/api.ts`,
   `web/src/lib/types.ts`, o i18n da web, `web/tests/modules/fixtures.ts`
   e `web/tests/harness.tsx`.
6. Mockup e Storybook: `mockup/data/proxmox.ts`,
   `resources/js/pages/proxmox.tsx` e `proxmox-guest.tsx`,
   `resources/js/lib/mockup-shell.tsx`, `web/dev/preview.ts`,
   `web/tests/redesign-routes.json` (guarda as rotas e o hash de
   `lib/api.ts`, `lib/types.ts` e `lib/operations.ts`: atualize quando
   mudar esses arquivos ou criar rota) e os testes
   `web/tests/mockup-coverage.test.ts`, `storybook-coverage.test.ts` e
   `storybook-render.test.tsx`.
7. O relatório do lote 3 da spec 0105, em
   `setupvibe/specs/completed/0105-proxmox-discos/`.

## Tarefas deste lote

T018 a T020 e T029 a T031 da seção 14.

1. Testes RED primeiro em `web/tests/modules/proxmox-node.test.tsx`, com
   `// SPECSFY: AC-018`, `AC-019` e `AC-020`, pelo menos quatro casos por
   AC, um marcador por caso. Casos obrigatórios: o nó na página do Proxmox
   é link para a página dele; a ação de serviço envia a operação certa;
   Parar num serviço essencial está desligado; Reiniciar um essencial só
   envia com o toggle e leva `allow-essential`; a energia só envia depois
   do nome digitado e leva `confirm-name`; o plano recusado por quórum
   mostra o toggle que envia `allow-quorum-loss`; o formulário de DNS só
   liga o botão quando algo mudou; a linha de uma tarefa abre o detalhe
   com o registro; o certificado perto de vencer vem marcado. Espere
   botões e dados com `findBy...`; antes de clicar num botão que nasce
   desligado, espere ele ficar ligado. Dentro de `waitFor`, compare valores
   booleanos, não elementos. Para achar um diálogo aberto, consulte
   `document.querySelector("dialog[open]")` dentro de `waitFor` e use
   `within` nele. Dê limite de 30000 ms aos casos que percorrem um fluxo
   inteiro. Anote o RED no relatório antes do código.
2. T029, `NodePage.tsx`: o `PageHeader` do módulo com a trilha de volta ao
   Proxmox, o nome do nó, o estado e as ações Reiniciar e Desligar. Abas:
   - **Resumo**: versão, kernel, tempo ligado, medidores de processador,
     memória, troca e disco raiz, a assinatura, os repositórios e os avisos
     (atualizações pendentes, reinício pendente, certificado perto de
     vencer, serviço com falha, repositório de empresa sem assinatura),
     cada aviso levando à aba dele;
   - **Serviços**: `DataGrid` em largura total com a coluna ID (o nome do
     serviço), a descrição, o estado, o boot e a marca de essencial, com as
     ações na linha;
   - **Atualizações**: os pacotes pendentes (versão instalada e nova),
     quando a lista foi atualizada, o botão de atualizar a lista, as notas
     de um pacote sob demanda e o guia de instalação; nó em dia tem estado
     próprio;
   - **Rede e hora**: DNS e fuso, com a hora do nó, e Editar;
   - **Certificados**: emissor, nomes, validade e dias que faltam, com o
     estado em símbolo, cor e palavra;
   - **Registros**: as últimas linhas em fonte mono, numa caixa com
     rolagem própria e nome acessível, com linhas, período e serviço, e
     Atualizar;
   - **Tarefas**: `DataGrid` em largura total com a coluna ID (o UPID
     encurtado, com o inteiro no detalhe), o tipo, o alvo, o usuário, o
     início, a duração e o estado; filtro "só com erro"; a linha inteira é
     link por mouse e teclado e abre o painel de detalhe na mesma tela, com
     o registro da tarefa.
   A aba escolhida fica na URL (parâmetro de consulta), para o link levar
   direto a ela. Cada aba lê só quando abre. Na página do Proxmox, o nome
   de cada nó vira link para a página dele.
3. T030: `NodeServiceDialog.tsx` (plano, toggle do essencial, progresso e
   resultado) e `NodeNetworkDialog.tsx` (DNS: até três servidores e o
   domínio de busca; fuso: lista com busca; o valor atual preenchido; o
   botão de atualizar liga quando algo mudou; erro de campo ligado por
   `aria-describedby`; plano com o atual e o novo; resultado). Atualizar a
   lista de pacotes segue o mesmo padrão de plano e resultado.
4. T031: `NodePowerDialog.tsx`, a leitura em `web/src/lib/api.ts`, os tipos
   em `web/src/lib/types.ts`, os textos em
   `web/src/modules/proxmox/node-messages.ts` (com `addWebMessages`, em
   português e inglês, prefixo `pve.nd.`) e a rota em `web/src/app/App.tsx`,
   sob demanda. Divida em mais arquivos do módulo (uma aba por arquivo, por
   exemplo) se um passar de umas 400 linhas.
5. Mockup e Storybook: em `mockup/data/proxmox.ts`, no `pve1`: o estado com
   um kernel novo esperando reinício, uns doze serviços (os essenciais, um
   parado e um com falha), seis atualizações pendentes com um kernel, DNS e
   fuso, dois certificados (um a 21 dias de vencer), umas quarenta linhas
   de registro e umas quinze tarefas (duas com erro, uma em curso); a
   página do nó no mockup (`resources/js/pages/`), as respostas e os planos
   em `web/dev/preview.ts`; e uma story por componente novo, com as
   variantes que os testes de cobertura exigem (`NodePage`: resumo,
   serviços, atualizações, em dia, registros, tarefas com detalhe, offline,
   permissão negada; `NodeServiceDialog`: plano, essencial, recusado;
   `NodeNetworkDialog`: DNS, fuso, erro de campo; `NodePowerDialog`: plano
   com máquinas, sem quórum, conexão que cai, enviado).

Tamanho do bundle: as páginas do Proxmox carregam sob demanda
(`web/src/app/App.tsx`, `onDemand`). A página nova, os componentes e os
textos precisam ficar atrás dessa carga; o primeiro carregamento tem limite
de 400 KB em gzip e está no limite. Texto com `http://` ou `https://`
seguido de ponto reprova o teste do build.

Palavras: o teste `web/tests/pin-wording.test.tsx` reprova "senha" e
"password" em textos da web fora de alguns prefixos. Não escreva essas
palavras. Não toque nesse teste.

Regras de acabamento, conferidas pelo Hallmark neste projeto:

- Nenhum rótulo em maiúsculas nem com espaçamento entre letras.
- Nada de dados unidos por ponto mediano (`·`): use o componente `Meta`.
- Fonte mono só em saída de programa (registros, comando), em
  identificadores (UPID, nome de serviço, pacote) e em números.
- Toda cor e toda fonte pelos tokens de `web/src/styles/app.css`.
- Estado de serviço, de tarefa e de certificado com símbolo, cor e
  palavra, nunca só cor.
- Toda ação com nome acessível, foco visível e diálogo com foco preso.
- Botão com texto visível tem o nome acessível começando pelo texto visível.
- Erro de campo e motivo de controle desligado ligados por
  `aria-describedby`.
- Medidor com `role="meter"` ou equivalente, nome e valor acessíveis.
- Abas com o padrão de teclado de abas (setas, Home, End) e `aria-selected`.
- Reaproveite os componentes do módulo e de `web/src/components` antes de
  criar outro.
- Em 390 px as tabelas viram lista de cartões e as abas rolam dentro da
  própria faixa, sem rolagem horizontal da página.

Estados obrigatórios: carregando, vazio, erro de leitura com tentar de
novo, permissão negada com a dica do privilégio, nó offline, nó em dia,
serviço essencial, plano, plano recusado, executando, conexão perdida
depois de reiniciar, erro do Proxmox e resultado.

Regra de execução: um comando por vez, de verdade: sem grupos em segundo
plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
chamadas de ferramenta na mesma resposta e sem script que rode testes em
paralelo. O orquestrador não aprova pedido de permissão, e um comando assim
trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/web/src/modules/proxmox/` (componentes novos e os existentes)
- `setupvibe/web/src/components/proxmox/` (stories)
- `setupvibe/web/src/app/App.tsx` (a rota nova), `web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts` (este só se um texto existente mudar)
- `setupvibe/mockup/data/proxmox.ts`, `setupvibe/resources/js/pages/proxmox.tsx`, `proxmox-guest.tsx`, a página nova do nó em `resources/js/pages/`
  e `setupvibe/resources/js/lib/mockup-shell.tsx`
- `setupvibe/web/dev/preview.ts` (só as respostas das rotas e dos planos
  novos)
- `setupvibe/web/tests/modules/proxmox-node.test.tsx` (novo),
  `web/tests/modules/fixtures.ts`, `web/tests/harness.tsx` e
  `web/tests/redesign-routes.json`
- `setupvibe/INTERFACE.md`, para registrar os componentes criados
- testes existentes que quebrarem (cobertura do mockup e do Storybook,
  página Proxmox, detalhe do guest): ajuste e liste cada um no relatório

Não toque em `shared/`, docs nem na spec. Se a tela precisar de um dado que a leitura não traz, anote no relatório. Se faltar um campo na API,
explique no relatório e siga com o que existe.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test web/tests/modules/proxmox-node.test.tsx < /dev/null)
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
Arquivos temporários de captura ficam em `$HOME/.cache/tmp/sv106-l3/` e não
precisam ser apagados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0106-proxmox-no/relatorio-lote-3.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 3 da 0106 (Proxmox nó na web): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0106-proxmox-no/relatorio-lote-3.md'
```
