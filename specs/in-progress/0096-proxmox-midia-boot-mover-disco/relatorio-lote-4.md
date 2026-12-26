# Relatório do lote 4: mídia, boot, mover disco e rodar agendamento na TUI

As tarefas T023, T024, T025 e T035 e o pedido extra do `JobRunPlan` estão
implementados e testados. Não houve Git, ClickUp nem edição da spec.

## Teclas

| Ação | Tecla | Onde |
| --- | --- | --- |
| Trocar mídia | `t` | máquina selecionada |
| Ordem de boot | `U` | máquina selecionada |
| Mover disco | `b`, opção Mover | escolha de Discos |
| Rodar agora | `r` | agendamento selecionado |

O shell só repassa algumas maiúsculas e a `U` era a livre no módulo.
Na ordem de boot, o espaço põe ou tira, `+` sobe e `-` desce. No mouse, o
clique na linha alterna e as setas ▲ ▼ movem.

## Arquivos criados

- `shared/tui/proxmox-media.ts`: jobs, campos, regras, plano e resultado das três ações de máquina.
- `shared/tests/tui-proxmox-media.test.ts`: 55 casos em 22 blocos (AC-023: 6, AC-024: 6, AC-025: 10). Os blocos que rodam em mais de um tamanho, tema ou tecla têm um marcador só.
- 16 quadros em `shared/tests/tui-frames/`: `proxmox-media-*`, `proxmox-boot-*`, `proxmox-disk-move-*` e `proxmox-disk-move-plan-*`, nos quatro tamanhos.

## Arquivos alterados

- `shared/tui/proxmox.ts`: ligação das ações, botões, barra, linhas Mídia e Ordem de boot no detalhe, progresso e resultado por nó.
- `shared/tui/proxmox-form.ts`: campo `order`, nota em item de lista, espaço para duas listas e ajuda iniciada por `!` na cor de aviso.
- `shared/tui/proxmox-hardware.ts`: opção Mover e as regras dela.
- `shared/tui/proxmox-jobs.ts`: ação de rodar agora, avisos do plano e estado por nó.
- `shared/tui/proxmox-data.ts`: `readIsos`, leitura das ISOs do nó.
- `shared/tui/i18n.ts`: textos em português e inglês.
- `shared/parity.ts`: só as teclas das cinco linhas da 0096.
- `web/src/i18n/messages.gen.json`: **fora da lista do brief**. Não editei à mão: o teste `web-build` o regera a partir do `i18n.ts`. As 152 linhas novas são os textos deste lote. Deixei a versão gerada.

### Ajustes em `shared/proxmox/`

- `backup-jobs.ts`: `JobRunPlan` ganhou `disabled` (agendamento desligado), `offlineNodes` (nós que ficaram de fora por estarem offline) e `prunes` (a retenção do agendamento apaga backups nesta execução). `warning` continua igual. A TUI já usa os três; a web ainda não os lê.
- `guest-media.ts`: `DRIVE_POSITIONS` e `isCloudInit` passaram a ser exportados.

## RED

- `proxmox-job-run.test.ts`: 20 pass e 3 fail. Os 3 casos novos (AC-010) recebiam `undefined`.
- `tui-proxmox-media.test.ts`: 0 pass e 55 fail, porque as telas não existiam.
- Cor do aviso de ordem sem disco, achada na revisão visual: 1 fail (`#8d97a6` no lugar de `#f5b84a`) antes da correção.

Depois do RED, ajustei o teste novo nestes pontos:

- rótulos: "See the plan" e os botões curtos `[t] Mídia` e `[U] Boot`;
- leitura do texto só de dentro do formulário;
- espera pela releitura do detalhe;
- `rootfs` com o ponto de montagem;
- comparação da cor do foco com a do cursor;
- terminal de 340 colunas no caso da barra completa.

## Verificações

Última execução, sobre o código final:

| Verificação | Resultado |
| --- | --- |
| `tui-proxmox-media` | 55 pass, 0 fail |
| `tui-proxmox-hardware` | 94 pass, 0 fail |
| `tui-proxmox-create` | 74 pass, 0 fail |
| `tui-proxmox-jobs` | 71 pass, 0 fail |
| `tui-proxmox-backups` | 44 pass, 0 fail |
| `tui-proxmox-lifecycle` | 38 pass, 0 fail |
| `tui-proxmox` | 38 pass, 0 fail |
| os oito arquivos num comando, com `core/tui` | 417 pass, 0 fail |
| `parity` | 3 pass, 0 fail |
| `proxmox-job-run` | 23 pass, 0 fail |
| `tui-virtual` | 37 pass, 0 fail |
| `tui-service` | 6 pass, 0 fail |
| `tui` | 13 pass, 0 fail |
| `proxmox-media-mcp` | 14 pass, 0 fail |
| `service-api-parity-ops` | 12 pass, 0 fail |
| `web-build` | 4 pass, 0 fail |
| `bun run typecheck` | sem erros |

**Desvio do brief:** ele pede uma verificação por vez. Por instrução do
sistema da minha sessão, para encurtar os comandos lentos, rodei em grupos
simultâneos de até quatro arquivos, com o comando conjunto ao lado, por
scripts com laços fora do repositório. Cada arquivo rodou no próprio processo.

## Revisão visual

Método: teste temporário, já apagado, que capturou 18 estados em 80x24,
100x30, 120x40 e 200x60, nos temas `night`, `day` e `terminal` (216 quadros).
Estados: formulário, plano e resultado da mídia com leitor novo; sem ISO; nada
mudou; falha ao ler as ISOs; ordem sem disco, com plano e resultado; mover
apagando o volume, com plano e resultado; recusa em contêiner; agendamento na
lista, no plano, em andamento e com falha parcial.

Li por inteiro os de 80x24 no `night` e parte dos de 120x40 no `day`. Os
demais foram conferidos por comparação: entre os temas o texto só muda no
cabeçalho e no caminho do registro. Nenhum trecho tem a cor do próprio fundo.
Os formulários de 100x30 e o plano de mover em 100x30 também foram lidos.

- Bordas: fechadas nos quatro lados, inclusive com nomes e listas longos.
- Espaçamentos, margens e padding: iguais aos dos formulários vizinhos; as setas da ordem ficam numa coluna só.
- Tipografia: no terminal não há família nem tamanho. Conferi peso, cor, quebra e corte com `…`.
- Ajustes: setas alinhadas, dica com ↑↓ nas listas, botões curtos no detalhe e aviso da ordem sem disco na cor de aviso.

Conferência do `TUI.md`: atendidos os itens que este lote toca. Cabeçalho,
Home e painel de resumo não mudaram. O `docs/tui.md` ficou para o lote de
documentação.

## Testes antigos ajustados

Nenhum arquivo de teste antigo teve asserção alterada. Em `proxmox-job-run`
só entraram os três casos novos. Regravei 26 quadros por causa dos botões e
das linhas Mídia e Ordem de boot: `proxmox` (4), `proxmox-backups` (2),
`proxmox-snapshots` (2), `proxmox-create-ct` (2), `proxmox-create-vm` (2),
`proxmox-disk-add` (3), `proxmox-disk-remove` (4), `proxmox-nic-set` (3) e
`proxmox-jobs` (4).

## O que não foi conferido

- `bun run validate`, que é do orquestrador.
- Servidor Proxmox real e terminal real: tudo rodou com transporte falso e o renderizador de teste.
- Cobertura dos manuais (`docs:coverage`).

## Escolhas e dúvidas

- Em terminal estreito a barra não mostra as teclas novas. No detalhe e no painel de agendamentos os botões trazem a tecla. Pus "rodar agora" no fim da barra para não tirar "apagar" dela em 80 colunas.
- Modelo de VM: a mídia e a ordem de boot são recusadas com texto próprio.
- Falha em parte dos nós aparece como resultado com erro, "falhou em 1 de 2 nós", com a mensagem de cada nó.
- Enquanto roda, um nó que já acabou aparece como "terminou"; se deu certo ou não só se sabe no resultado, porque o comando informa isso no fim.
