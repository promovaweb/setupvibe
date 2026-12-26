# Brief do lote 6 da spec 0098: aviso de login do contêiner e tecla de saída no modo shell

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0097 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

Os lotes 1 a 5 da spec 0098 entregaram o console do Proxmox na CLI, na API,
no MCP, na web, na TUI e nos manuais. O lote 5 achou dois defeitos de
orientação nas telas. Este lote curto corrige os dois, com teste.

1. **Contêiner sem senha.** O console de um contêiner no modo padrão (`tty`)
   pede login. O SetupVibe cria contêiner sem senha, e a pessoa abre o
   console e não entra. Nenhuma tela avisa. Corrija com um aviso curto no
   console do contêiner, na CLI (a linha antes de entrar e a saída de
   `--link`), na TUI (o painel antes da sessão) e na web (o bloco Console do
   contêiner): o console pede o login do contêiner; num contêiner criado sem
   senha, entre pelo nó com `pct enter <vmid>`. O texto não usa a palavra
   "senha" nem "password" na web (`web/tests/pin-wording.test.tsx` reprova):
   lá diga "contêiner criado sem login por console" ou equivalente claro.
2. **Tecla de saída com `cmode: shell`.** Numa conexão local, um contêiner
   com `cmode: shell` abre por `lxc-attach`, e Ctrl+A seguido de q não sai:
   sai-se com `exit` (ou Ctrl+D). `LOCAL_CONSOLE` em
   `shared/proxmox/console.ts` e `px.co.leaveLxc` na TUI mostram sempre a
   primeira tecla. Leia `cmode` da configuração do contêiner (o detalhe do
   guest já lê a configuração; não faça requisição a mais se o campo já
   vier) e mostre a saída certa: `tty` e `console` usam Ctrl+A seguido de q;
   `shell` usa `exit`. No modo `shell` não há login, então o aviso do item 1
   não aparece. Se couber sem mudar o formato publicado, acrescente
   `mode` (`tty`, `console` ou `shell`, `null` em VM) ao `console` do guest
   e descreva o campo no OpenAPI e no tipo da web; se isso quebrar muitos
   testes, mantenha interno e registre.

## Leia antes

1. `setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-5.md`
   (seção de achados) e os relatórios dos lotes 1, 3 e 4.
2. `setupvibe/shared/proxmox/console.ts`, `shared/proxmox/resources.ts`,
   `shared/commands/proxmox.ts` (os dois commands de console),
   `shared/tui/proxmox-console.ts`, `shared/tui/i18n.ts`,
   `web/src/modules/proxmox/ConsoleAccess.tsx` e `console-messages.ts`.
3. Os testes `shared/tests/proxmox-console.test.ts`,
   `proxmox-console-attach.test.ts`, `tui-proxmox-console.test.ts` e
   `web/tests/modules/proxmox-console.test.tsx`.
4. Confira nos fontes públicos do Proxmox (`pve-container`: `pct.pm` e
   `PVE/LXC.pm`, o tratamento de `cmode`) como `pct console` e o
   `termproxy` do contêiner se comportam em cada modo, pela API e no nó, e
   registre no relatório.

## Tarefas

1. Testes primeiro, com RED anotado: acrescente casos aos quatro arquivos de
   teste do console, cada um com o marcador `// SPECSFY: AC-0NN` do cenário
   mais próximo (AC-002 e AC-007 no núcleo, AC-016 ou AC-017 na web, AC-019
   ou AC-020 na TUI). Não troque o marcador de casos existentes.
2. Código nos arquivos da lista abaixo.
3. Quadros de referência da TUI que mudarem: regrave e liste.
4. Manuais: acrescente uma frase sobre `cmode: shell` e sobre o aviso de
   login onde os manuais das quatro edições (pt-BR e `en/`) e a página
   `docs/conceitos/proxmox.md` (e `docs/en/concepts/proxmox.md`) tratam da
   tecla de saída e do contêiner sem senha. Na edição Remote um teste limita
   as linhas de cada manual: junte linhas afins sem tirar informação.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/console.ts` e `resources.ts`
- `setupvibe/shared/commands/proxmox.ts`, só os dois commands de console
- `setupvibe/shared/service/api/routes/proxmox.ts` e
  `shared/service/api/openapi.ts`, só se o campo `mode` entrar
- `setupvibe/shared/mcp/tools.ts`, só a descrição da tool `proxmox_console`
  se o campo `mode` entrar
- `setupvibe/shared/tui/proxmox-console.ts`, `shared/tui/i18n.ts` e os
  quadros em `shared/tests/tui-frames/`
- `setupvibe/web/src/modules/proxmox/ConsoleAccess.tsx`,
  `console-messages.ts`, `web/src/components/proxmox/ConsoleAccess.stories.tsx`,
  `web/src/lib/types.ts` com o hash em `web/tests/redesign-routes.json`,
  `web/tests/modules/fixtures.ts`, `mockup/data/proxmox.ts` e
  `web/dev/preview.ts`
- os quatro arquivos de teste do console e os testes existentes que
  quebrarem (liste cada um)
- os manuais citados na tarefa 4

Não toque na spec. Não faça git nem ClickUp.

## Verificações

Um comando por vez, sem laços nem grupos simultâneos:

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-console.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-console-attach.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-console-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-console-mcp.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-console.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-resources.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/service-api-openapi.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 500 bun test web/tests < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 400 bun test shared/tests/web-build.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/remote-docs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docs-cli-reference.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun run docs:coverage < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-6.md`
com: arquivos alterados, o RED observado, cada comando rodado com o
resultado, o que foi conferido nos fontes do Proxmox, testes antigos
ajustados, o que não foi conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 6 da 0098 (Proxmox console, aviso de login e modo shell): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-6.md'
```
