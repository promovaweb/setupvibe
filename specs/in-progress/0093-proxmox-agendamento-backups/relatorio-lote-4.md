# Relatório do lote 4 da spec 0093: agendamentos de backup na TUI

Tarefas T027, T028, T029 (testes) e T041 (código). Tudo rodou nesta máquina,
com servidor Proxmox simulado. Não fiz commit, não mexi no ClickUp e não
editei a spec.

## O que ficou pronto

- `h` abre o painel de agendamentos do servidor, a partir das máquinas, dos
  servidores ou dos backups. Mostra ID, horário em palavras, máquinas,
  retenção, próxima execução e estado (`●`/`○`, cor e palavra), mais a faixa
  das máquinas sem backup agendado.
- No painel: `n` cria, `i` altera, `w` liga ou desliga, `d` apaga com o ID
  digitado. Cada ação passa por plano, confirmação, progresso e resultado.
- A alteração envia só o que mudou. Sem mudança, o formulário fica aberto e
  avisa.
- Nos backups, `i` altera anotações e proteção. Proteger pede a confirmação
  simples; tirar a proteção pede o volume, mostrado inteiro.
- Vazio, leitura, erro e falta de permissão têm texto próprio. O de permissão
  cita `Sys.Audit` e `Sys.Modify`.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/tui/proxmox-jobs.ts` | novo: ações, comandos, textos e regras do formulário |
| `shared/tui/proxmox.ts` | painel, detalhe, planos, resultado, teclas e mouse |
| `shared/tui/proxmox-form.ts` | lista com caixas, quantidades, exemplos de horário e modo compacto |
| `shared/tui/proxmox-backups.ts` | ação `editBackup` |
| `shared/tui/proxmox-data.ts` | leitura dos agendamentos e das máquinas cobertas |
| `shared/tui/i18n.ts` | textos em pt-BR e inglês |
| `shared/parity.ts` | teclas das sete linhas da 0093 |
| `shared/tests/tui-proxmox-jobs.test.ts` | novo |
| `shared/tests/tui-frames/proxmox-jobs-*.txt` | novos: 80x24, 100x30, 120x40 e 200x60 |

Nada mudou em `shared/proxmox/`.

## RED

Antes do código, o arquivo tinha 63 casos: 0 passaram e 63 falharam. Essa
contagem é de uma rodada com a espera por texto reduzida de 2 s para 0,25 s,
só para ela terminar logo; a espera voltou a 2 s depois.

Durante o código mudei expectativas do teste novo, sem tirar casos:

- o rótulo `Por quantidade` virou `Quantidade`, para as três opções caberem;
- `Próxima execução` virou `Próxima vez` no detalhe, pela largura do rótulo;
- `cofre` já vem escolhido no formulário, e o teste passou a conferir isso;
- em 80x24, comando e volume são lidos com PgDn;
- textos quebrados em duas linhas são comparados sem a quebra;
- a tecla `w` aparece como `ligar` ou `desligar`, conforme o agendamento.

Somei 8 casos: formulário em sete alturas e filtros das máquinas inertes no
painel. Marcadores no arquivo: AC-027 11, AC-028 11 e AC-029 5. Alguns ficam
dentro de laços de tamanho, então um marcador cobre vários casos executados.

## Comandos e resultados

Última rodada de cada um, depois da última mudança no código.

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/tui-proxmox-jobs.test.ts` | 71 passam, 0 falham |
| `bun test shared/tests/tui-proxmox-backups.test.ts` | 44 passam, 0 falham |
| `bun test shared/tests/tui-proxmox-lifecycle.test.ts` | 38 passam, 0 falham |
| `bun test shared/tests/tui-proxmox.test.ts` | 38 passam, 0 falham |
| os quatro juntos com `shared/tests/core/tui.test.ts` | 194 passam, 0 falham |
| `bun test shared/tests/parity.test.ts` | 3 passam, 0 falham |
| `bun run typecheck` | saída 0 |
| `bun test shared/tests/tui-virtual.test.ts` | 37 passam, 0 falham |
| `bun test shared/tests/tui-service.test.ts` | 6 passam, 0 falham |
| `bun test shared/tests/tui.test.ts` | 13 passam, 0 falham |
| `bun test shared/tests/proxmox-jobs-mcp.test.ts` | 14 passam, 0 falham |
| `bun test shared/tests/service-api-parity-ops.test.ts` | 12 passam, 0 falham |

## Revisão visual

Método: um teste temporário, já apagado, gravou em texto os quadros de cada
estado. Li esses quadros; não abri a TUI num terminal real nem fiz captura de
imagem.

- Quadros gerados: 80x24 e 120x40 em `night`, 100x30 em `terminal` e 200x60
  em `day` (inglês).
- Estados gerados: formulário novo, com quantidades e sem mudança; plano,
  progresso e resultado de desligar; exclusão com ID errado; ajuda; backups;
  edição do backup; retirada da proteção; vazio; e sem permissão.
- Li todos em 80x24. Em 120x40 li o formulário, os planos, a retirada da
  proteção e a falta de permissão; em 100x30, o formulário e a retirada da
  proteção; em 200x60, o formulário e a exclusão.
- As outras combinações de tamanho e tema não foram lidas uma a uma. O teste
  confere os textos do painel nos quatro tamanhos com `night`, `day` e
  `terminal`, e a cor do erro e da faixa só em `night`.

Ajustes feitos pela revisão:

- em 80x24 o resumo do topo cede duas linhas e os dois agendamentos cabem;
- `web-01 (100)` e `Sys.Audit` não quebram mais no meio;
- a retenção do armazenamento não é mais cortada;
- a dica de `w` ficou curta, e `d apagar` voltou à barra em 80x24;
- o formulário longo não cabia entre 42 e 51 linhas; agora fica compacto
  nessa faixa, com teste em 24, 30, 41, 42, 51, 52 e 60 linhas.

Conferência do `TUI.md`: os itens que tocam este painel estão atendidos, com
duas exceções. O painel não tem filtro, e o `docs/tui.md` não foi atualizado,
porque docs está fora da lista do lote.

## Testes antigos ajustados

- `tui-proxmox-backups.test.ts`: a recusa de apagar um backup protegido agora
  aponta para `Alterar (tecla i)`, e não mais para o Proxmox.
- Quadros `proxmox-backups-*` nos quatro tamanhos: entraram os botões
  `[i] Alterar` e `[h] Agendamentos`.

## O que não foi conferido

- Nenhum servidor Proxmox real, nem as permissões reais do token.
- `bun run validate` e `bun run screenshots`, que são do orquestrador.
- Os manuais e a cobertura de docs, que precisam das teclas novas.

## Dúvidas e avisos

- A `spec.md` da 0093 aparece alterada no worktree (duas linhas da tabela de
  erros da API). A mudança não é deste lote.
- Um agendamento que grava em pasta, sem armazenamento, mantém isso na edição
  até a pessoa escolher um armazenamento. Esse caso não tem teste.
- Anotação com várias linhas vira uma linha só quando é alterada pela TUI; a
  ajuda do campo avisa. Também sem teste.
