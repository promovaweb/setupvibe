# Brief do lote 4 da spec 0097: TUI do cloud-init do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0096 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

A spec 0097 acrescenta ao Proxmox o cloud-init das VMs. Os lotes 1 a 3
fizeram o núcleo, a CLI, a API, o MCP e a web. Este lote faz a TUI. Leia
os relatórios dos lotes anteriores na pasta da spec.

## A regra da senha (leia duas vezes)

A TUI não tem campo para digitar a senha do cloud-init (PR-004, NFR-002,
DEC-003). Com `passwordSet`, a tela diz que há uma senha gravada e oferece
só a opção de tirá-la. A configuração gerada já sai mascarada de
`dumpCloudInit`: mostre como veio. Testes e quadros usam
`password: (oculta)`, nunca um valor que pareça senha.

## Avisos dos lotes anteriores

- As cinco linhas do cloud-init em `shared/parity.ts` estão sem `key`:
  preencha com a tecla que você definir, sem repetir com outro sentido, no
  mesmo foco, as teclas que as specs 0091 a 0096 já usam na aba (a 0094 usa
  `M`, `i` e `r`; a 0095 usa `y`, `b` e `w`, e `n` e `d` no painel de
  imagens; a 0096 usa `t`, `U` e `r` no painel de agendamentos). O shell
  (`shared/core/tui/index.ts`, fora do lote) só repassa uma lista fechada
  de maiúsculas: prefira uma minúscula livre. Uma tecla só abre a tela do
  cloud-init; as ações (Editar, a unidade, Regenerar, Ver configuração)
  ficam dentro dela, em lista.
- A Home da TUI é uma instância única no processo e guarda o cartão em
  foco. Um teste que clica num cartão ou move o foco da Home devolve o foco
  ao primeiro cartão no fim, como `shared/tests/tui-proxmox.test.ts` faz.
- A captura de telas calcula a tecla de cada módulo por `keyedModules`
  (`shared/core/tui/screens/ids.ts`): não mude a ordem nem as teclas dos
  módulos.
- Com um campo de texto em foco, as teclas não chegam ao `onKey` da tela.
  Formulário, plano e texto que não cabem em 80x24 precisam rolar, com
  teste.
- A TUI chama as funções de plano e execução do núcleo
  (`shared/proxmox/cloudinit.ts`: `readCloudInit`, `planCloudInitSet`,
  `runCloudInitSet`, `planCloudInitDrive`, `runCloudInitDrive`,
  `planCloudInitRegenerate`, `runCloudInitRegenerate`, `dumpCloudInit`),
  as mesmas dos commands registrados, por `runProxmox`. Nada de caminho
  paralelo.
- A leitura traz `sshKeys` com `key` (o texto público; nulo na chave que
  não deu para ler). `--ssh-key` troca a lista inteira: a edição das chaves
  parte da lista atual, deixa tirar uma chave da lista e acrescentar uma
  nova colada num campo de texto, e envia a lista toda. Chave sem `key` é
  mostrada com o aviso de que sai da VM se a lista for alterada.
- `pending` pode vir vazio com uma rede por aplicar e `null` quando o
  Proxmox não informa: Regenerar imagem fica disponível sempre que há
  unidade.
- Com a VM ligada e a unidade em `ide` ou `sata`, criar ou remover a
  unidade fica pendente até a VM parar; o plano traz o aviso.
- Contêiner não usa cloud-init: a tecla diz isso e não abre a tela.
- Texto com `http://` ou `https://` seguido de ponto em `shared/tui/i18n.ts`
  reprova o teste do build da web, que carrega esses textos. O primeiro
  carregamento da web está perto do limite de 400 KB: escreva textos
  curtos e reaproveite os que já existem.

## Leia antes

1. `setupvibe/specs/in-progress/0097-proxmox-cloud-init/spec.md`: AC-025,
   AC-026, AC-027, FR-008, NFR-001, NFR-002, NFR-003 e a seção 10.
2. `/home/luizeof/hub/TUI.md` inteiro: é o padrão obrigatório das TUIs. Rode
   a conferência do fim do arquivo antes de entregar.
3. A aba que você amplia: `setupvibe/shared/tui/proxmox.ts`,
   `proxmox-data.ts`, `proxmox-form.ts` (campos `list` e `order`),
   `proxmox-media.ts` (o modelo mais próximo: ação de máquina com lista,
   plano e resultado) e `proxmox-hardware.ts` (escolha entre ações dentro
   de uma tecla), e os testes
   `setupvibe/shared/tests/tui-proxmox-media.test.ts` e
   `tui-proxmox-hardware.test.ts` (o auxiliar de montagem, o transporte
   falso e as esperas).
4. `setupvibe/shared/proxmox/cloudinit.ts` e a parte de cloud-init de
   `resources.ts`.
5. O relatório do lote 4 da spec 0096, em
   `setupvibe/specs/completed/0096-proxmox-midia-boot-mover-disco/relatorio-lote-4.md`.

## Tarefas deste lote

T025, T026, T027 e T036 da seção 14.

1. Testes RED primeiro em `shared/tests/tui-proxmox-cloudinit.test.ts`, com
   `// SPECSFY: AC-025`, `AC-026` e `AC-027`, pelo menos quatro casos por
   AC, um marcador por caso. Anote o RED no relatório antes do código.
2. T036, na aba Proxmox, em `shared/tui/proxmox-cloudinit.ts`:
   - a tela do cloud-init da VM selecionada: unidade, usuário, senha
     (definida ou sem senha), chaves com tipo e comentário, rede de cada
     placa, DNS, domínio, atualização de pacotes, pendências e avisos, e a
     lista de ações que valem para o estado (sem unidade: Editar e
     Adicionar unidade; com unidade: Editar, Regenerar imagem, Ver
     configuração e Remover unidade);
   - Editar: usuário, chaves (lista atual com tirar e acrescentar), IPv4 e
     IPv6 de cada placa (modo em lista e, no endereço fixo, endereço e
     gateway), DNS, domínio, atualização de pacotes e, com senha gravada,
     tirar a senha; o plano mostra o valor atual e o novo de cada campo;
     sem mudança, diz que nada mudou e não executa;
   - Adicionar unidade: o armazenamento em lista (os do nó que aceitam
     discos de VM); sem nenhum, o estado vazio com a explicação;
   - Remover unidade e Regenerar imagem: plano, confirmação, progresso e
     resultado;
   - Ver configuração: o texto de usuário, rede e metadados, com troca por
     tecla mostrada na dica e rolagem quando não cabe;
   - o detalhe da máquina ganha uma linha Cloud-init (unidade, usuário e
     quantas chaves) nas VMs que têm unidade ou campo gravado;
   - toda escrita com plano, confirmação, progresso vivo e resultado; erro
     do command mostra a causa e mantém o formulário preenchido;
   - a tecla nova na barra de teclas com chips e na ajuda (`?`), `?` e `q`
     sempre presentes, e o mouse espelhando o teclado.
3. Quadros de referência versionados da tela do cloud-init, do formulário
   de edição e da configuração gerada em 80x24, 100x30, 120x40 e 200x60, os
   quadros da aba que mudarem, e as teclas em `shared/parity.ts`.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/tui/proxmox.ts`, `proxmox-data.ts`, `proxmox-dialog.ts`,
  `proxmox-lifecycle.ts`, `proxmox-form.ts`, `proxmox-create.ts`,
  `proxmox-hardware.ts`, `proxmox-jobs.ts`, `proxmox-media.ts` e o novo
  `setupvibe/shared/tui/proxmox-cloudinit.ts`
- `setupvibe/shared/tui/i18n.ts`
- `setupvibe/shared/parity.ts`, só para as teclas
- `setupvibe/shared/tests/tui-proxmox-cloudinit.test.ts` (novo) e os quadros
  de referência em `setupvibe/shared/tests/tui-frames/`
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` quando a tela precisar
  de uma função exportada; liste cada um no relatório
- testes existentes que quebrarem (quadros da aba Proxmox, paridade):
  ajuste e liste cada um no relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`, web, docs
nem na spec. Se precisar de outro arquivo, explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-cloudinit.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-media.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-hardware.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-create.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-jobs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-backups.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox-lifecycle.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tui-proxmox.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun test shared/tests/tui-proxmox-cloudinit.test.ts shared/tests/tui-proxmox-media.test.ts shared/tests/tui-proxmox-hardware.test.ts shared/tests/tui-proxmox-create.test.ts shared/tests/tui-proxmox-jobs.test.ts shared/tests/tui-proxmox-backups.test.ts shared/tests/tui-proxmox-lifecycle.test.ts shared/tests/tui-proxmox.test.ts shared/tests/core/tui.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

O último comando de teste roda os nove arquivos juntos de propósito: é ele que
mostra se o foco da Home vazou para a suíte seguinte. Rode um comando por
vez, sem grupos simultâneos: a máquina está com pouca memória. Rode também,
um por vez, `tui-virtual`, `tui-service`, `tui`, `proxmox-cloudinit-mcp` e
`service-api-parity-ops`, e registre o resultado de cada um.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia nos tamanhos de
referência (80x24, 100x30, 120x40 e 200x60) e nos temas `terminal`, `night`
e `day`, em todos os estados. Registre no relatório o método, os estados
percorridos e os ajustes feitos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0097-proxmox-cloud-init/relatorio-lote-4.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, a revisão visual, testes antigos ajustados, o que não foi
conferido e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 4 da 0097 (Proxmox cloud-init na TUI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0097-proxmox-cloud-init/relatorio-lote-4.md'
```
