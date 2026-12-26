# Brief do lote 4 da spec 0092: aba Proxmox da TUI

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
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
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo.
- O `bun run validate` e o `bun run screenshots` ficam com o orquestrador.
  Você pode rodar `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`).
- Código, nomes e comentários em inglês; textos da TUI pelo
  `shared/tui/i18n.ts`, em pt-BR e inglês.

- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
  No lote 4 da spec 0091 o relatório dizia que tudo passava e um teste
  falhava em toda execução.

## O pedido

A spec 0092 acrescenta backups, restauração e migração ao Proxmox. Os lotes
1 a 3 fizeram o núcleo, a CLI, a API, o MCP e a web. Este lote faz a TUI.
Leia os relatórios dos lotes anteriores na pasta da spec.

## Avisos dos lotes anteriores

- O estado da tarefa vem em `exitStatus`; o plano de apagar backup e o da
  restauração por cima trazem o campo `warning` com a perda; o plano da
  restauração traz o ID de destino e `unique`; o da migração traz origem,
  destino, modo e `needsLocalDisks`.
- As cinco linhas novas de `shared/parity.ts` (a leitura
  `proxmox backup list` e as quatro operações) estão sem `key`: preencha
  com as teclas que você definir, sem repetir as da spec 0091 (`p`, `n`,
  `b`, `d`, `l`) com outro sentido no mesmo foco.
- A Home da TUI é uma instância única no processo e guarda o cartão em
  foco. Um teste que clica num cartão ou move o foco da Home devolve o foco
  ao primeiro cartão no fim (tecla `ESCAPE`, depois `k` e `h` repetidas),
  como `shared/tests/tui-proxmox.test.ts` já faz.
- A captura de telas calcula a tecla de cada módulo por `keyedModules`
  (`shared/core/tui/screens/ids.ts`): não mude a ordem nem as teclas dos
  módulos.
- Com um campo de texto em foco, as teclas não chegam ao `onKey` da tela:
  o campo trata `tab`, `pageup` e `pagedown` no próprio `onKeyDown`, como o
  campo de confirmação de `shared/tui/proxmox.ts` faz desde a spec 0091.
  Plano que não cabe em 80x24 precisa rolar com PgUp e PgDn enquanto a
  confirmação é digitada, com teste.

## Leia antes

1. `setupvibe/specs/in-progress/0092-proxmox-backups-migracao/spec.md`:
   AC-024, AC-025, AC-026, FR-009, NFR-001 e a seção 10.
2. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
3. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-dialog.ts`, `proxmox-lifecycle.ts`,
   `proxmox-form.ts` e os testes `setupvibe/shared/tests/tui-proxmox.test.ts`
   e `tui-proxmox-lifecycle.test.ts` (o auxiliar de montagem, o transporte
   falso e as esperas).
4. `setupvibe/shared/proxmox/backups.ts` e `migrate.ts`, com as funções de
   plano e execução que a TUI chama.

## Tarefas deste lote

T024, T025, T026 e T039 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-backups.test.ts`, com
   `// SPECSFY: AC-024`, `AC-025` e `AC-026`, pelo menos três casos por AC.
2. T039, na aba Proxmox:
   - painel de backups do guest selecionado, com data, tamanho,
     armazenamento e proteção, o estado vazio com a tecla de criar e o
     estado de erro com símbolo, cor e palavra;
   - criar backup pelos campos (armazenamento, modo, compressão, notas e
     proteção), com plano, confirmação, progresso vivo e resultado com o
     UPID e o volume novo;
   - restaurar um backup: num ID novo, com o próximo ID livre no plano e o
     guest novo no resultado; por cima do guest, pedindo o ID digitado e
     mostrando a perda do `warning`;
   - apagar backup, pedindo o volume digitado, e recusando o protegido com
     o motivo;
   - migrar o guest selecionado (nó de destino entre os online, copiar os
     discos locais quando o plano pedir, armazenamento de destino), com
     origem, destino e modo no plano e o nó novo no resultado; com um nó só
     a TUI recusa dizendo que precisa de outro nó;
   - teclas novas na barra de teclas com chips e na ajuda (`?`), e o mouse
     espelhando o teclado.
3. Quadros de referência versionados do painel de backups nos tamanhos de
   referência, os quadros da aba que mudarem, e as teclas em
   `shared/parity.ts`.

O volume do backup é longo. Na confirmação digitada de apagar, aceite o
volume inteiro e mostre o texto esperado sem cortar, com quebra de linha.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts` e arquivos novos
  `setupvibe/shared/tui/proxmox-*.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-backups.test.ts` (novo) e os quadros
  de referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 400 bun test shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O quarto comando roda os quatro arquivos juntos de propósito: é ele que
mostra se o foco da Home vazou para a suíte seguinte. Rode também, um por
vez, `tui-virtual`, `tui-service`, `tui`, `proxmox-backups-mcp` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 130x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 4 da 0092 (Proxmox backups, restauração e migração na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0092-proxmox-backups-migracao/relatorio-lote-4.md'
```
