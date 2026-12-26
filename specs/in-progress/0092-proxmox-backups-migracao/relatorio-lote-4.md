# Relatório do lote 4 da spec 0092: a TUI

Tarefas T024, T025, T026 e T039. A aba Proxmox da TUI lista, cria, restaura e
apaga backups e migra o guest selecionado. Todos os testes do lote passam na
última execução. Não fiz git, ClickUp nem edição da spec.

## Teclas

| Tecla | Foco | Ação |
| --- | --- | --- |
| `o` | qualquer painel da aba | abre e foca o painel de backups |
| `n` | backups | criar backup |
| `r` | backups | restaurar o backup selecionado |
| `d` | backups | apagar o backup selecionado |
| `m` | máquinas | migrar a máquina |
| `Tab` | plano de migração | aceita ou recusa a cópia dos discos locais e refaz o plano |

`n` e `d` já existem na spec 0091 e aqui mudam de alvo conforme o foco. Com o
foco nos backups, o painel de snapshots mostra só `[p] Escolher`, para a tela
não ter dois botões `[n]`.

O painel começou em `B` e mudou para `o`: o shell
(`shared/core/tui/index.ts:700`) só repassa maiúsculas de uma lista fechada,
sem o `B`, e esse arquivo está fora da lista do lote.

## Arquivos

Criados:

- `shared/tui/proxmox-backups.ts`
- `shared/tests/tui-proxmox-backups.test.ts` (44 casos)
- `shared/tests/tui-frames/proxmox-backups-{80x24,100x30,130x40,200x60}.txt`

Alterados:

- `shared/tui/proxmox.ts`: painel, formulários, planos, resultado e teclas
- `shared/tui/proxmox-data.ts`: leitura dos backups e status HTTP da falha
- `shared/tui/proxmox-form.ts`: campo que aparece conforme outro campo
- `shared/tui/proxmox-lifecycle.ts`: exporta funções reaproveitadas
- `shared/tui/i18n.ts`: textos em pt-BR e inglês
- `shared/parity.ts`: só as teclas das cinco linhas

Nada mudou em `shared/proxmox/`.

## Testes antigos ajustados

- `shared/tests/tui-proxmox.test.ts`: o servidor falso ganhou a rota de
  conteúdo do armazenamento `nfs`, que devolve uma lista vazia.
- Quadros `proxmox-{80x24,100x30,130x40,200x60}` e
  `proxmox-snapshots-{130x40,200x60}`: regravados com `SETUPVIBE_UPDATE_PROXMOX_FRAMES=1`.
  O diff mostra os botões `[o] Backups` e `[m] Migrar` e, em 200x60, o painel de
  backups. Em 80x24 os botões ocupam mais uma linha, e a linha de redes do
  detalhe passou a exigir rolagem.

## RED

Antes do código, `tui-proxmox-backups.test.ts` deu 0 pass e 44 fail, por falta
do painel, dos formulários e das teclas.

Já com o código, houve duas rodadas com falhas:

- 7 pass e 37 fail, por causa da tecla `B`.
- 42 pass e 2 fail. Nesses dois casos o erro era do teste: o formulário abre
  no armazenamento `cofre` e o teste supunha `nfs`. Corrigi os dois testes para
  escolher o armazenamento antes de conferir.

## Comandos e resultados

Todos com `TMPDIR=$HOME/.cache/tmp`, sem a variável que regrava quadros.
Os três primeiros são da execução repetida logo antes deste relatório.

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/tui-proxmox-backups.test.ts` | 44 pass, 0 fail |
| `bun test shared/tests/tui-proxmox-lifecycle.test.ts` | 38 pass, 0 fail |
| `bun test shared/tests/tui-proxmox.test.ts` | 38 pass, 0 fail |
| os três acima e `shared/tests/core/tui.test.ts`, juntos | 123 pass, 0 fail |
| `bun test shared/tests/parity.test.ts` | 3 pass, 0 fail |
| `bun run typecheck` | sem erros |
| `bun test shared/tests/tui-virtual.test.ts` | 37 pass, 0 fail |
| `bun test shared/tests/tui-service.test.ts` | 6 pass, 0 fail |
| `bun test shared/tests/tui.test.ts` | 13 pass, 0 fail |
| `bun test shared/tests/proxmox-backups-mcp.test.ts` | 15 pass, 0 fail |
| `bun test shared/tests/service-api-parity-ops.test.ts` | 12 pass, 0 fail |

## Revisão visual

Método: um roteiro fora do repositório, com o renderizador de teste e o
servidor falso, gravou 20 telas em cada um dos quatro tamanhos e três temas
(12 execuções): `terminal` e `night` em pt-BR, `day` em inglês.

- Estados do roteiro: detalhe, painel, formulários e planos de criar,
  restaurar (ID novo e por cima) e migrar, plano de apagar, texto digitado
  errado, progresso, resultados de criar, restaurar e migrar, recusa com um nó
  só, erro 403 e ajuda.
- Li o texto das telas em 80x24 `night` (todas) e parte das telas em 100x30
  `day`, 130x40 `day` e 200x60 `terminal`, além dos quadros versionados do
  painel nos quatro tamanhos. Não vi corte nem sobreposição.
- Contraste: o roteiro mediu cada trecho com letras em `night` e `day` contra
  o próprio fundo e não achou nenhum abaixo de 3:1. No `terminal` as cores vêm
  do terminal da pessoa, então não medi.
- Vazio, leitura em andamento e recusa do backup protegido têm caso no teste,
  mas ficaram fora do roteiro.
- Ajuste feito: o botão `[n]` repetido entre snapshots e backups em 200x60.

Conferência do `TUI.md`: dos itens que tocam esta aba, dois ficam abertos.
`docs/tui.md` está fora da lista de arquivos do lote, e a lista de backups não
tem filtro nem seleção múltipla, que o brief não pede.

## O que não foi conferido

- Proxmox real: todos os testes usam o servidor falso.
- Cores e bordas em um terminal real: a revisão foi por texto e medição.
- `bun run validate` e `bun run screenshots`, que ficam com o orquestrador.

## Pontos para o orquestrador

- A TUI mostra os backups da máquina selecionada, como pede a FR-009. O backup
  de uma máquina já apagada não aparece nela, só na lista da web, na CLI e no
  MCP. Se a paridade tiver de cobrir esse caso, é trabalho novo.
- A lista de backups é relida no máximo a cada 60 segundos, ou na hora com `u`
  e depois de cada ação. Um backup feito por fora pode demorar até isso para
  aparecer.
- Os manuais ainda precisam das teclas novas.

## Revisão do orquestrador

Lote aceito em 26/12/2026. Rodei `bun run typecheck` (sem erros) e dez
arquivos de TUI, paridade, MCP e API juntos: 209 passando, 0 falhas.
