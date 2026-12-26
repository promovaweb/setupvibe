# Brief do lote 4 da spec 0094: TUI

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
Os lotes 1 a 3 fizeram o núcleo, a CLI, a API, o MCP e a web. Este lote faz
a TUI. Leia os relatórios dos lotes anteriores na pasta da spec.

## Avisos dos lotes anteriores

- As linhas novas de `shared/parity.ts` (as duas leituras e as quatro
  operações da spec 0094) estão sem `key`: preencha com as teclas que você
  definir, sem repetir com outro sentido, no mesmo foco, as teclas que as
  specs 0091 a 0093 já usam na aba.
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
  Formulário e plano que não cabem em 80x24 precisam rolar, com teste.
- A TUI chama as funções de plano e execução do núcleo
  (`shared/proxmox/provision.ts` e `guest-config.ts`), as mesmas dos
  commands registrados. Nada de caminho paralelo.

## Leia antes

1. `setupvibe/specs/in-progress/0094-proxmox-criar-configurar/spec.md`:
   AC-029, AC-030, AC-031, FR-010, NFR-001, NFR-003 e a seção 10.
2. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
3. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-dialog.ts`, `proxmox-lifecycle.ts`,
   `proxmox-form.ts`, `proxmox-backups.ts`, `proxmox-jobs.ts` e os testes
   `setupvibe/shared/tests/tui-proxmox.test.ts`,
   `tui-proxmox-lifecycle.test.ts` e `tui-proxmox-jobs.test.ts` (o auxiliar
   de montagem, o transporte falso e as esperas). O formulário de
   agendamento de `proxmox-jobs.ts` é o modelo de formulário com vários
   campos, escolha em lista, plano, confirmação, progresso e resultado.
4. `setupvibe/shared/proxmox/provision.ts` e `guest-config.ts`.
5. O relatório do lote 4 da spec 0093, em
   `setupvibe/specs/completed/0093-proxmox-agendamento-backups/relatorio-lote-4.md`.

## Tarefas deste lote

T029, T030, T031 e T041 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-create.test.ts`, com
   `// SPECSFY: AC-029`, `AC-030` e `AC-031`, pelo menos três casos por AC,
   um marcador por caso. Anote o RED no relatório antes do código.
2. T041, na aba Proxmox, em `shared/tui/proxmox-create.ts`:
   - criar: uma tecla própria na lista de guests abre a escolha entre VM e
     Contêiner e depois o formulário. VM: nó, nome, ID (vazio usa o próximo
     livre), núcleos, memória, armazenamento, disco em GiB, ISO (ou sem
     mídia), bridge, firmware e os toggles de agente, início automático e
     ligar depois de criar. Contêiner: nó, nome, ID, template, núcleos,
     memória, swap, armazenamento, disco, bridge, endereço (DHCP ou fixo
     com gateway), chave pública e os toggles de privilegiado,
     aninhamento, início automático e ligar depois de criar. Nó,
     armazenamento, ISO, template, bridge e firmware são escolha em lista
     com os valores lidos do Proxmox; trocar o nó relê bridges e imagens.
     Padrões iguais aos da CLI. Sem campo de senha;
   - sem template, a opção Contêiner mostra o estado vazio com o próximo
     passo; sem ISO, a VM segue sem mídia;
   - editar: uma tecla no guest selecionado abre o formulário com núcleos,
     memória, nome, descrição, início automático e, em contêiner, swap,
     com os valores atuais; envia só o que mudou; sem mudança, diz que
     nada mudou e não executa;
   - aumentar disco: uma tecla no guest selecionado abre a escolha do
     disco (sem as mídias de CD) e o campo de tamanho, que aceita `+N` ou
     `N` em GiB; o plano mostra o antes e o depois e os avisos;
   - toda ação com plano, confirmação simples, progresso vivo e resultado;
     campo obrigatório ausente ou inválido é apontado no formulário e
     nenhum command é executado; erro do command mostra a causa e mantém o
     formulário preenchido;
   - teclas novas na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados do formulário de criação de VM e de
   contêiner em 80x24, 100x30, 120x40 e 200x60, os quadros da aba que
   mudarem, e as teclas em `shared/parity.ts`.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts` e o novo
  `setupvibe/shared/tui/proxmox-create.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-create.test.ts` (novo) e os quadros de
  referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-create.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-jobs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 600 bun test shared/tests/tui-proxmox-create.test.ts shared/tests/tui-proxmox-jobs.test.ts shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O sexto comando roda os seis arquivos juntos de propósito: é ele que mostra
se o foco da Home vazou para a suíte seguinte. Rode também, um por vez,
`tui-virtual`, `tui-service`, `tui`, `proxmox-create-mcp` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 120x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0094 (Proxmox criar e configurar na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-4.md'
```
