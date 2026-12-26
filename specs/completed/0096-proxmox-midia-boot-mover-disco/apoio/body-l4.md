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

