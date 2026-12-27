# Brief do lote 4 da spec 0099: TUI das redes do nó do Proxmox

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

Os lotes 1 a 3 da spec 0099 entregaram as redes do nó do Proxmox na CLI, na
API, no MCP e na web. Este lote põe a tela da rede na aba Proxmox da TUI. Os
manuais ficam para o lote 5.

## A regra da segurança (leia duas vezes)

- Criar, alterar e remover só gravam a mudança pendente. A tela diz isso no
  plano e no resultado.
- Aplicar e descartar são ações separadas, com o plano que mostra a
  diferença inteira. A TUI chama as funções do núcleo
  (`shared/proxmox/network.ts`) e passa o `pendingDigest` do plano mostrado
  como `expect` na execução: se a diferença mudou, a execução é recusada e a
  tela mostra o motivo e lê de novo.
- A interface de gerência aparece marcada. Remover não é oferecido nela.
  Alterá-la ou aplicar mudanças que a tocam pede uma confirmação a mais na
  própria tela (digitar o nome do nó), que liga `allowManagement`.
- Com `pendingKnown` falso, a tela diz que não é possível saber se há
  mudanças pendentes e não oferece aplicar nem descartar.

## Leia antes

1. `setupvibe/specs/in-progress/0099-proxmox-redes-do-no/spec.md`: AC-021,
   AC-022, AC-023, FR-007, NFR-001, NFR-002, NFR-003 e a seção 10.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato da leitura, as
   funções de plano e de execução, o Complemento com `pendingDigest` e
   `expect`) e o do lote 3 (como a web resolveu os estados).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-jobs.ts` (o modelo mais próximo: lista com detalhe, criar,
   editar e apagar, com plano e resultado), `proxmox-cloudinit.ts` e
   `proxmox-console.ts` (tela aberta por uma tecla, a partir do nó em foco),
   e os testes `setupvibe/shared/tests/tui-proxmox-jobs.test.ts` e
   `tui-proxmox-console.test.ts` (o auxiliar de montagem, o transporte
   falso e as esperas).
5. `setupvibe/shared/proxmox/network.ts`.
6. O relatório do lote 4 da spec 0098, em
   `setupvibe/specs/completed/0098-proxmox-console/relatorio-lote-4.md`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-network.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Anote o RED no relatório antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-network.ts`:
   - uma tecla livre da aba para a rede (confira as teclas em uso na aba e
     em `shared/parity.ts`; registre a escolhida no relatório). Abre a tela
     da rede do nó em foco; sem nó em foco, do primeiro nó online, com a
     troca de nó por tecla mostrada na dica;
   - a lista das interfaces com tipo, estado (símbolo, cor e palavra),
     endereço e portas ou membros, as marcas de gerência, pendente e somente
     leitura, seleção de três sinais e filtro por tipo;
   - o painel de detalhe da interface selecionada: campos, quem usa e as
     ações que valem para ela;
   - as mudanças pendentes: o aviso, a diferença com rolagem quando não
     cabe, e as ações aplicar e descartar; sem pendências, a frase de que a
     configuração gravada é a que vale; com `pendingKnown` falso, a frase de
     que não é possível saber;
   - criar: o tipo em lista, depois os campos do tipo (portas e membros em
     lista de seleção múltipla com as interfaces livres do nó, modo do bond
     em lista, número da VLAN, endereço e gateway em IPv4 e IPv6, MTU, subir
     no boot, comentário), com o nome sugerido;
   - alterar: os mesmos campos com os valores atuais; o plano mostra o atual
     e o novo; sem mudança, diz que nada mudou e não executa;
   - remover: plano com o que a interface tem e quem fica sem rede;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido;
   - estados: carregando, vazio, erro de leitura, permissão negada com a
     dica do papel, nó offline;
   - a tecla nova na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da tela da rede, do formulário de
   criação e do plano de aplicar em 80x24, 100x30, 120x40 e 200x60, os
   quadros da aba que mudarem, e as teclas dos sete commands em
   `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês. Se o
teste do build da web reclamar de chaves da TUI no pacote da web, siga o
caminho das specs 0097 e 0098 (`TUI_ONLY_KEYS`).

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts`, `proxmox-create.ts`,
  `proxmox-hardware.ts`, `proxmox-jobs.ts`, `proxmox-media.ts`,
  `proxmox-cloudinit.ts`, `proxmox-console.ts` e o novo
  `setupvibe/shared/tui/proxmox-network.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-network.test.ts` (novo) e os quadros
  de referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, explique no relatório.

## Verificações

```bash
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
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun test shared/tests/tui-proxmox-network.test.ts shared/tests/tui-proxmox-console.test.ts shared/tests/tui-proxmox-cloudinit.test.ts shared/tests/tui-proxmox-media.test.ts shared/tests/tui-proxmox-hardware.test.ts shared/tests/tui-proxmox-create.test.ts shared/tests/tui-proxmox-jobs.test.ts shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O último comando de teste roda os onze arquivos juntos de propósito: é ele que
mostra se o foco da Home vazou para a suíte seguinte. Rode um comando por
vez, sem grupos simultâneos: a máquina está com pouca memória. Rode também,
um por vez, `tui-virtual`, `tui-service`, `tui`, `proxmox-network-mcp`, `web-build` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 120x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0099 (Proxmox redes do nó na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-4.md'
```
