# Brief do lote 4 da spec 0093: aba Proxmox da TUI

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

- A máquina está com pouca memória livre: rode um teste por vez e não deixe
  processo em segundo plano.

- Nunca rode `rm` com variável ou curinga (`rm -f $D/*`): a guarda da máquina
  barra e a sessão trava. Apague por caminho literal, um arquivo por vez, ou
  sobrescreva o arquivo. Se um comando for recusado, troque de caminho e
  siga o lote, sem parar para pedir liberação.

## O pedido

A spec 0093 acrescenta ao Proxmox os agendamentos de backup, as máquinas
sem backup agendado e a alteração de notas e proteção de um backup. Os
lotes 1 a 3 fizeram o núcleo, a CLI, a API, o MCP e a web. Este lote faz a
TUI. Leia os relatórios dos lotes anteriores na pasta da spec.

## Avisos dos lotes anteriores

- As linhas novas de `shared/parity.ts` (as três leituras e as quatro
  operações da spec 0093) estão sem `key`: preencha com as teclas que você
  definir, sem repetir com outro sentido, no mesmo foco, as teclas que as
  specs 0091 e 0092 já usam na aba.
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
- A TUI chama as funções de plano e execução do núcleo
  (`shared/proxmox/backup-jobs.ts` e `planBackupUpdate`/`runBackupUpdate`
  de `backups.ts`), as mesmas dos commands registrados. Nada de caminho
  paralelo.

## Leia antes

1. `setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/spec.md`:
   AC-027, AC-028, AC-029, FR-010, NFR-001 e a seção 10.
2. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
3. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-dialog.ts`, `proxmox-lifecycle.ts`,
   `proxmox-form.ts`, `proxmox-backups.ts` e os testes
   `setupvibe/shared/tests/tui-proxmox.test.ts`,
   `tui-proxmox-lifecycle.test.ts` e `tui-proxmox-backups.test.ts` (o
   auxiliar de montagem, o transporte falso e as esperas).
4. `setupvibe/shared/proxmox/backup-jobs.ts` e `backups.ts`.
5. O relatório do lote 4 da spec 0092, em
   `setupvibe/specs/completed/0092-proxmox-backups-migracao/relatorio-lote-4.md`.

## Tarefas deste lote

T027, T028, T029 e T041 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-jobs.test.ts`, com
   `// SPECSFY: AC-027`, `AC-028` e `AC-029`, pelo menos três casos por AC,
   um marcador por caso. Anote o RED no relatório antes do código.
2. T041, na aba Proxmox:
   - painel de agendamentos da conexão, em `shared/tui/proxmox-jobs.ts`,
     aberto por uma tecla própria: id, horário, máquinas, retenção, próxima
     execução e o estado com símbolo, cor e palavra; a faixa das máquinas
     sem backup agendado quando houver; o estado vazio com o próximo passo
     e o estado de erro com a causa;
   - criar agendamento pelos campos (horário, armazenamento, máquinas,
     modo, compressão, retenção, modelo de notas, comentário e ligado), com
     plano, confirmação, progresso vivo e resultado;
   - alterar o agendamento selecionado, enviando só o que mudou;
   - ligar e desligar por uma tecla, com `proxmox backup job update` e
     enable ou disable;
   - apagar, pedindo o ID digitado e mostrando as máquinas que ficam sem
     backup automático;
   - no painel de backups (`shared/tui/proxmox-backups.ts`), editar a nota
     e a proteção do backup selecionado: proteger com confirmação simples,
     desproteger pedindo o volume digitado, que é longo e aparece sem
     corte, com quebra de linha;
   - teclas novas na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados do painel de agendamentos em 80x24,
   120x40 e 200x60, os quadros da aba que mudarem, e as teclas em
   `shared/parity.ts`.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts`, `proxmox-backups.ts` e o novo
  `setupvibe/shared/tui/proxmox-jobs.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-jobs.test.ts` (novo) e os quadros de
  referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-jobs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 500 bun test shared/tests/tui-proxmox-jobs.test.ts shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O quinto comando roda os cinco arquivos juntos de propósito: é ele que
mostra se o foco da Home vazou para a suíte seguinte. Rode também, um por
vez, `tui-virtual`, `tui-service`, `tui`, `proxmox-jobs-mcp` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 120x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0093 (Proxmox agendamentos de backup na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0093-proxmox-agendamento-backups/relatorio-lote-4.md'
```
