# Brief do lote 4 da spec 0100: TUI dos armazenamentos do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0099 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

Os lotes 1 a 3 da spec 0100 entregaram os armazenamentos do Proxmox na CLI,
na API, no MCP e na web. Este lote põe a tela dos armazenamentos na aba
Proxmox da TUI. Os manuais ficam para o lote 5.

## A regra do segredo e das proteções (leia duas vezes)

- O campo da senha esconde o que é digitado (como o do token em
  `shared/tui/proxmox.ts`, na conexão). A senha vai ao command pela entrada
  (`password-stdin`, pelo mesmo caminho que `proxmox-data.ts` usa para
  `token-stdin`), nunca por argumento, e não aparece em plano, resultado,
  mensagem, quadro de referência nem registro.
- Depois do envio, com sucesso ou erro, o campo da senha é limpo; o resto
  do formulário fica preenchido no erro.
- O painel diz só "senha definida" ou "sem senha", e se há chave de
  criptografia.
- Remover não é oferecido no armazenamento do sistema nem nos de tipo
  `other`. O plano diz que só a definição sai e que os dados ficam; a
  recusa por discos de máquinas aparece com as máquinas.
- Desligar um armazenamento com máquinas ligadas pede uma confirmação a
  mais na própria tela, que liga `force`.

## Leia antes

1. `setupvibe/specs/in-progress/0100-proxmox-armazenamentos/spec.md`:
   AC-021, AC-022, AC-023, FR-006, NFR-001 a NFR-004 e a seção 10.
2. Os relatórios dos lotes 1 e 2 na mesma pasta (o formato da leitura, os
   campos de cada tipo, os fixos depois de criado, as funções de plano e de
   execução, a conexão local que não aceita senha) e o do lote 3 (como a
   web resolveu os estados e os formulários por tipo).
3. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
4. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts`, `proxmox-dialog.ts`,
   `proxmox-network.ts` (o modelo mais próximo: tela aberta por tecla, com
   lista, detalhe, criar, alterar e remover, plano e resultado),
   `proxmox-jobs.ts`, e os testes
   `setupvibe/shared/tests/tui-proxmox-network.test.ts` (o auxiliar de
   montagem, o transporte falso e as esperas) e o caso da conexão com
   segredo em `tui-proxmox.test.ts`.
5. `setupvibe/shared/proxmox/storage.ts`.
6. O relatório do lote 4 da spec 0099, em
   `setupvibe/specs/completed/0099-proxmox-redes-do-no/relatorio-lote-4.md`.

## Tarefas deste lote

T021, T022, T023 e T032 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-storage.test.ts`, com
   `// SPECSFY: AC-021`, `AC-022` e `AC-023`, pelo menos quatro casos por
   AC, um marcador por caso. Um caso digita uma senha, confirma e procura o
   valor em todos os quadros capturados e nos argumentos do command: não
   acha. Anote o RED no relatório antes do código.
2. T032, na aba Proxmox, em `shared/tui/proxmox-storage.ts`:
   - uma tecla livre da aba para os armazenamentos (confira as teclas em
     uso na aba e em `shared/parity.ts`; a tecla `u` já mostra o uso por nó
     e segue como está; registre a escolhida no relatório);
   - a lista das definições com tipo, conteúdos, estado (símbolo, cor e
     palavra) e um medidor de uso, as marcas de sistema, compartilhado e
     somente leitura, seleção de três sinais e filtro por tipo;
   - o painel de detalhe do armazenamento selecionado: os campos do tipo, a
     linha da senha, o uso por nó em medidores, quem usa e as ações que
     valem para ele;
   - criar: o tipo em lista, depois só os campos do tipo (conteúdos e nós
     em lista de seleção múltipla, limitados ao que o tipo aceita, com o
     padrão do tipo marcado), a senha escondida nos dois tipos que a têm;
   - alterar: os campos que o tipo permite mudar, com os valores atuais; o
     plano mostra o atual e o novo; sem mudança, diz que nada mudou e não
     executa; "nova senha" vazia não troca a senha;
   - remover: plano com o que deixa de aparecer e quem usa;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do núcleo mostra a causa e mantém o formulário preenchido, menos a
     senha;
   - estados: carregando, vazio, erro de leitura, permissão negada com a
     dica do papel (`Datastore.Audit` para ler, `Datastore.Allocate` para
     mudar; confira no relatório do lote 1), nó offline;
   - a tecla nova na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da tela dos armazenamentos, do
   formulário de criação e do plano de remover em 80x24, 100x30, 120x40 e
   200x60, os quadros da aba que mudarem, e as teclas dos cinco commands em
   `shared/parity.ts`.

Os textos novos entram em `shared/tui/i18n.ts`, em português e inglês. Se o
teste do build da web reclamar de chaves da TUI no pacote da web, siga o
caminho das specs 0097 a 0099 (`TUI_ONLY_KEYS`). O teste
`web/tests/pin-wording.test.tsx` lê também as mensagens geradas da TUI: se
ele reprovar um texto com "senha", use chaves com o prefixo que ele libera
(veja a lista `REAL_PASSWORD` no teste) ou mantenha a chave só na TUI.

Regra de execução: um comando por vez. Nada de grupos de testes em segundo
plano nem de comandos encadeados com `sed` no meio: o orquestrador não
aprova pedido de permissão, e um comando assim trava o lote.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts`, `proxmox-create.ts`,
  `proxmox-hardware.ts`, `proxmox-jobs.ts`, `proxmox-media.ts`,
  `proxmox-cloudinit.ts`, `proxmox-console.ts`, `proxmox-network.ts` e o novo
  `setupvibe/shared/tui/proxmox-storage.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-storage.test.ts` (novo) e os quadros
  de referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, explique no relatório.

## Verificações

```bash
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
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun test shared/tests/tui-proxmox-storage.test.ts shared/tests/tui-proxmox-network.test.ts shared/tests/tui-proxmox-console.test.ts shared/tests/tui-proxmox-cloudinit.test.ts shared/tests/tui-proxmox-media.test.ts shared/tests/tui-proxmox-hardware.test.ts shared/tests/tui-proxmox-create.test.ts shared/tests/tui-proxmox-jobs.test.ts shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O último comando de teste roda os doze arquivos juntos de propósito: é ele que
mostra se o foco da Home vazou para a suíte seguinte. Rode um comando por
vez, sem grupos simultâneos: a máquina está com pouca memória. Rode também,
um por vez, `tui-virtual`, `tui-service`, `tui`, `proxmox-storage-mcp`, `web-build` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 120x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0100 (Proxmox armazenamentos na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-4.md'
```
