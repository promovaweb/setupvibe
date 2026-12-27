# Brief do lote 4 da spec 0102: TUI do firewall do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0101 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

Os lotes 1 a 3 da spec 0102 entregaram o firewall do Proxmox (regras,
grupos, aliases, conjuntos de IP e opções, no datacenter, no nó e na
máquina) na CLI, na API, no MCP e na web. Este lote põe a tela do firewall
na aba Proxmox da TUI. Os manuais ficam para o lote 5.

## As duas proteções (leia duas vezes)

- **Não trancar a gerência**: o cabeçalho da tela diz se a gerência está
  coberta (`management`), com o motivo. A regra que cobre leva a marca.
  Toda mudança que o núcleo recusa por pedir `allow-lockout` mostra a
  recusa, oferece criar a regra de gerência (formulário já preenchido:
  entrada, aceitar, TCP, porta 8006) e só segue quando a pessoa digita o
  nome da conexão, o que liga `allow-lockout`.
- **Não gravar sobre lista que mudou**: `rule set`, `move` e `remove` levam
  `expect` com o digest da lista lida; se a lista mudou, a tela diz isso,
  relê e pede para refazer.
- Firewall do datacenter desligado: aviso em todos os níveis de que as
  regras existem e não valem.

## Leia antes

1. `setupvibe/specs/in-progress/0102-proxmox-firewall/spec.md`: AC-021,
   AC-022, AC-023, FR-007, NFR-001 a NFR-004, a seção 10 e a seção 17.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato das leituras,
   as funções de plano e de execução, o que pede `allow-lockout`, a tabela
   de privilégios) e o do lote 3 (como a web resolveu níveis, abas,
   formulários e os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-access.ts` e `proxmox-access-forms.ts` (o modelo mais próximo:
   tela aberta por tecla, com várias listas trocadas por tecla, detalhe,
   criar, alterar e remover, plano, resultado e a confirmação digitada),
   `proxmox-network.ts` (digest), e os testes
   `setupvibe/shared/tests/tui-proxmox-access.test.ts`.
5. `setupvibe/shared/proxmox/firewall.ts`.
6. O relatório do lote 4 da spec 0101, em
   `setupvibe/specs/completed/0101-proxmox-acesso/relatorio-lote-4.md`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-firewall.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso move uma regra e confere o `expect`
   nos argumentos do command. Outro tenta ligar o firewall sem cobertura e
   confere a recusa e a confirmação digitada. Anote o RED no relatório
   antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-firewall.ts` (divida em
   `proxmox-firewall-*.ts` se passar de umas 900 linhas):
   - uma tecla livre da aba para o firewall (confira as teclas em uso na
     aba e em `shared/parity.ts`; em 80 colunas a barra já corta teclas:
     veja como o lote 4 da 0101 tratou; registre a escolhida);
   - o nível à vista (datacenter, o nó selecionado ou a máquina
     selecionada na aba), com uma tecla para trocar, o estado (símbolo, cor
     e palavra), as políticas e a gerência;
   - cinco listas (regras, grupos, aliases, conjuntos, opções), uma por
     vez, com a troca por tecla e por clique; só as que o nível tem;
     seleção de três sinais e filtro; só a lista aberta é lida;
   - regras na ordem do Proxmox, com posição, sentido, ação (cor e
     palavra), o que casa, origem, destino e ligada; duas teclas sobem e
     descem a regra selecionada e uma liga ou desliga, todas com plano;
   - o painel de detalhe do item; no grupo, as regras dele; no conjunto, as
     entradas, com adicionar e tirar;
   - criar e alterar regra (com "usar um grupo", macro em lista com filtro
     ou protocolo e portas, origem e destino, posição), grupo, alias,
     conjunto, entrada e opções; o plano mostra o atual e o novo; sem
     mudança, diz que nada mudou e não executa;
   - remover, com o plano do que sai junto e onde é usado; conjunto com
     entradas pede a confirmação que liga `force`;
   - o log do nível (nó e máquina) numa ação que mostra as últimas linhas;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido;
   - estados: carregando, vazio, erro de leitura, permissão negada com a
     dica do privilégio, nó offline e firewall desligado;
   - a tecla nova na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da tela do firewall (regras do
   datacenter e da máquina), do formulário de regra e do plano de ligar o
   firewall em 80x24, 100x30, 120x40 e 200x60, os quadros da aba que
   mudarem, e as teclas dos 24 commands em `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês
(prefixo `px.fw.`). Se o teste do build da web reclamar de chaves da TUI no
pacote da web, siga o caminho das specs 0097 a 0101 (`TUI_ONLY_KEYS`).

Testes com quadros grandes (200x60) e muitos estados passam de 5 s com a
máquina carregada: dê a esses casos um limite de 20 s no próprio `test`.

Regra de execução: um comando por vez. Nada de grupos de testes em segundo
plano, de laços nem de comandos encadeados: o orquestrador não aprova
pedido de permissão, e um comando assim trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts`, `proxmox-create.ts`,
  `proxmox-hardware.ts`, `proxmox-jobs.ts`, `proxmox-media.ts`,
  `proxmox-cloudinit.ts`, `proxmox-console.ts`, `proxmox-network.ts`, `proxmox-storage.ts`, `proxmox-access*.ts` e os novos
  `setupvibe/shared/tui/proxmox-firewall*.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-firewall.test.ts` (novo) e os quadros
  de referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-firewall.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-access.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-storage.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-network.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-console.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-cloudinit.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-media.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-hardware.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-create.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-jobs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun test shared/tests/tui-proxmox-firewall.test.ts shared/tests/tui-proxmox-access.test.ts shared/tests/tui-proxmox-storage.test.ts shared/tests/tui-proxmox-network.test.ts shared/tests/tui-proxmox-console.test.ts shared/tests/tui-proxmox-cloudinit.test.ts shared/tests/tui-proxmox-media.test.ts shared/tests/tui-proxmox-hardware.test.ts shared/tests/tui-proxmox-create.test.ts shared/tests/tui-proxmox-jobs.test.ts shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O último comando de teste roda os catorze arquivos juntos de propósito: é ele que
mostra se o foco da Home vazou para a suíte seguinte. Rode um comando por
vez, sem grupos simultâneos: a máquina está com pouca memória. Rode também,
um por vez, `tui-virtual`, `tui-service`, `tui`, `proxmox-firewall-mcp`, `pin-wording` (em `web/tests`), `web-build` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 120x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0102-proxmox-firewall/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0102 (Proxmox firewall na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0102-proxmox-firewall/relatorio-lote-4.md'
```
