# Brief do lote 4 da spec 0096: TUI da mídia, da ordem de boot, de mover disco e de rodar agendamento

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0095 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

A spec 0096 acrescenta ao Proxmox a mídia do leitor de CD, a ordem de boot,
a mudança de armazenamento de um disco e a execução imediata de um
agendamento. Os lotes 1 a 3 fizeram o núcleo, a CLI, a API, o MCP e a web.
Este lote faz a TUI. Leia os relatórios dos lotes anteriores na pasta da
spec.

## Avisos dos lotes anteriores

- As linhas novas de `shared/parity.ts` (a leitura da ordem de boot e as
  quatro operações da spec 0096) estão sem `key`: preencha com as teclas
  que você definir, sem repetir com outro sentido, no mesmo foco, as teclas
  que as specs 0091 a 0095 já usam na aba (a 0094 usa `M`, `i` e `r`; a
  0095 usa `y`, `b` e `w`, e `n` e `d` no painel de imagens). O shell
  (`shared/core/tui/index.ts`, fora do lote) só repassa uma lista fechada
  de maiúsculas: prefira minúsculas livres.
- A Home da TUI é uma instância única no processo e guarda o cartão em
  foco. Um teste que clica num cartão ou move o foco da Home devolve o foco
  ao primeiro cartão no fim, como `shared/tests/tui-proxmox.test.ts` faz.
- A captura de telas calcula a tecla de cada módulo por `keyedModules`
  (`shared/core/tui/screens/ids.ts`): não mude a ordem nem as teclas dos
  módulos.
- Com um campo de texto em foco, as teclas não chegam ao `onKey` da tela.
  Formulário e plano que não cabem em 80x24 precisam rolar, com teste.
- A TUI chama as funções de plano e execução do núcleo
  (`shared/proxmox/guest-media.ts`, `guest-hardware.ts` e
  `backup-jobs.ts`), as mesmas dos commands registrados, por `runProxmox`.
  Nada de caminho paralelo.
- O plano de `backup job run` vem em `plan.runs`, um item por nó, com as
  opções em `plan.options`; o resultado traz `runs` e `failed`.
- Contêiner ligado não move volume: o núcleo recusa. Mídia e ordem de boot
  valem só para VM.
- Texto com `http://` ou `https://` seguido de ponto em `shared/tui/i18n.ts`
  reprova o teste do build da web, que carrega esses textos.

## Leia antes

1. `setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/spec.md`:
   AC-023, AC-024, AC-025, FR-008, NFR-001, NFR-003 e a seção 10.
2. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
3. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts` (com o campo `list`),
   `proxmox-hardware.ts` (a tecla `b` abre Discos, com Adicionar e Remover:
   Mover entra ali), `proxmox-jobs.ts` (o painel de agendamentos: Rodar
   agora entra ali) e os testes
   `setupvibe/shared/tests/tui-proxmox-hardware.test.ts` e
   `tui-proxmox-jobs.test.ts` (o auxiliar de montagem, o transporte falso e
   as esperas).
4. `setupvibe/shared/proxmox/guest-media.ts`, `guest-hardware.ts`
   (`planDiskMove`) e `backup-jobs.ts` (`planJobRun`).
5. O relatório do lote 4 da spec 0095, em
   `setupvibe/specs/completed/0095-proxmox-imagens-discos-placas/relatorio-lote-4.md`.

## Tarefas deste lote

T023, T024, T025 e T035 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-media.test.ts`, com
   `// SPECSFY: AC-023`, `AC-024` e `AC-025`, pelo menos três casos por AC,
   um marcador por caso. Anote o RED no relatório antes do código.
2. T035, na aba Proxmox, em `shared/tui/proxmox-media.ts`:
   - mídia: uma tecla própria na máquina selecionada abre a escolha da
     mídia, em lista com Sem mídia e as ISOs do nó, com a atual marcada;
     sem ISO, o estado vazio com o próximo passo (a tecla das imagens), e
     ejetar continua possível; a mesma mídia diz que nada mudou e não
     executa;
   - ordem de boot: uma tecla própria abre a lista dos dispositivos, os da
     ordem primeiro; uma tecla move para cima, outra para baixo e o espaço
     põe ou tira da ordem, com as teclas mostradas na dica; a mesma ordem
     diz que nada mudou; sem disco na ordem, o aviso;
   - mover disco: em Discos (`b`), a opção Mover ao lado de Adicionar e
     Remover: o disco em lista (sem o leitor de CD e os sem uso), o
     armazenamento em lista (sem o atual), apagar o volume antigo e, em VM,
     o formato;
   - rodar agendamento: no painel de agendamentos, uma tecla no agendamento
     selecionado mostra o plano por nó e, depois da confirmação, o
     progresso e o resultado por nó, com a mensagem do nó que falhou;
   - em contêiner, a mídia e a ordem de boot dizem que valem só para VM;
   - toda ação com plano, confirmação, progresso vivo e resultado; erro do
     command mostra a causa e mantém a escolha;
   - teclas novas na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da mídia, da ordem de boot e do plano
   de mover disco em 80x24, 100x30, 120x40 e 200x60, os quadros da aba que
   mudarem, e as teclas em `shared/parity.ts`. O detalhe da máquina mostra
   a ordem de boot numa linha.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts`, `proxmox-create.ts`,
  `proxmox-hardware.ts`, `proxmox-jobs.ts` e o novo
  `setupvibe/shared/tui/proxmox-media.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-media.test.ts` (novo) e os quadros
  de referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-media.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-hardware.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-create.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-jobs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun test shared/tests/tui-proxmox-media.test.ts shared/tests/tui-proxmox-hardware.test.ts shared/tests/tui-proxmox-create.test.ts shared/tests/tui-proxmox-jobs.test.ts shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O comando com oito arquivos roda todos juntos de propósito: é ele que
mostra se o foco da Home vazou para a suíte seguinte. Rode um comando por
vez, sem grupos simultâneos: a máquina está com pouca memória. Rode também,
um por vez, `tui-virtual`, `tui-service`, `tui`, `proxmox-media-mcp` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 120x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0096 (Proxmox mídia, boot, mover disco e rodar agendamento na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0096-proxmox-midia-boot-mover-disco/relatorio-lote-4.md'
```

## Pedido extra do orquestrador

A web traduz os avisos do plano de `backup job run` comparando as frases em
inglês de `warning`, o que quebra se o texto mudar. Acrescente ao plano, em
`shared/proxmox/backup-jobs.ts` (única exceção ao limite de "pequenos
ajustes" em `shared/proxmox/`), campos estruturados sem tirar `warning`:
`disabled` (booleano: o agendamento está desligado), `offlineNodes` (os nós
que ficaram de fora por estarem offline) e `prunes` (booleano: a retenção
do próprio agendamento apaga backups antigos nesta execução). Cubra com
casos em `shared/tests/proxmox-job-run.test.ts`, marcados com
`// SPECSFY: AC-010`, e use esses campos na TUI. A web passa a lê-los
depois, pelo orquestrador. Liste a mudança no relatório.
