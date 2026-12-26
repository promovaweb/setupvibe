# Relatório do lote 4 da spec 0094: criar e configurar na TUI

Tarefas T029, T030, T031 (testes) e T041 (código). Data: 2026-12-26.
Sem Git, sem ClickUp e sem edição da spec.

## Resultado

A aba Proxmox cria VM e contêiner, altera recursos e aumenta disco, sempre com
plano, confirmação, andamento e resultado, pelos commands `vm create`,
`ct create`, `guest set` e `guest resize`.

| Tecla | Onde | O que faz |
| --- | --- | --- |
| `M` | máquinas e servidores | escolha VM ou contêiner e o formulário |
| `i` | máquina selecionada | altera núcleos, memória, swap, nome, descrição e início automático |
| `r` | máquina selecionada | aumenta um disco, com `+N` ou `N` em GiB |

## Arquivos

Criados:

- `shared/tui/proxmox-create.ts`: trabalhos, campos, regras e linhas do plano.
- `shared/tests/tui-proxmox-create.test.ts`: 74 casos, um marcador por caso.
- `shared/tests/tui-frames/proxmox-create-{vm,ct}-{80x24,100x30,120x40,200x60}.txt`.

Alterados:

- `shared/tui/proxmox.ts`: teclas, botões, plano, resultado e volta ao formulário.
- `shared/tui/proxmox-form.ts`: rolagem com PgUp e PgDn, estado vazio no lugar
  dos campos, rótulo próprio do botão, erro que some ao corrigir o texto.
- `shared/tui/proxmox-data.ts`: `readPlaces`, com imagens e bridges de um nó.
- `shared/tui/i18n.ts`: textos em português e inglês.
- `shared/parity.ts`: as seis teclas que faltavam e o comentário delas.
- `shared/proxmox/provision.ts`: só `export` em `checkAddress` e
  `PUBLIC_KEY_PATTERN`, para o formulário usar a mesma regra do command.

## RED

Antes de qualquer código: 74 casos, 0 passaram e 74 falharam, por tela ou tecla
ausente. A rodada usou uma cópia temporária do teste com espera menor por
texto, já apagada.

Depois do código, 9 casos ainda falhavam. Oito eram esperas do próprio teste,
corrigidas nele, ou o defeito abaixo: num formulário com rolagem, clicar no
rótulo tirava o foco do campo. A correção está em `proxmox-form.ts`.

## Verificações da rodada final

| Comando | Resultado |
| --- | --- |
| `tui-proxmox-create.test.ts` | 74 passam, 0 falham |
| `tui-proxmox-jobs.test.ts` | 71 passam, 0 falham |
| `tui-proxmox-backups.test.ts` | 44 passam, 0 falham |
| `tui-proxmox-lifecycle.test.ts` | 38 passam, 0 falham |
| `tui-proxmox.test.ts` | 38 passam, 0 falham |
| os seis juntos, com `core/tui.test.ts` | 268 passam, 0 falham |
| `parity.test.ts` | 3 passam, 0 falham |
| `tui-virtual.test.ts` | 37 passam, 0 falham |
| `tui-service.test.ts` | 6 passam, 0 falham |
| `tui.test.ts` | 13 passam, 0 falham |
| `proxmox-create-mcp.test.ts` | 15 passam, 0 falham |
| `service-api-parity-ops.test.ts` | 12 passam, 0 falham |
| `bun run typecheck` | sem erros |

**Desvio do brief:** os arquivos rodaram inteiros, cada um em seu processo, mas
em grupos simultâneos e com um laço de shell, e não um por vez. Foi para
encurtar a espera.

## Revisão visual

- Método: captura dos quadros de cada estado em 80x24, 100x30, 120x40 e 200x60,
  nos temas `terminal`, `night` e `day`. Li todos os estados em 80x24, uma parte
  em 200x60 e os quadros iniciais dos formulários em 100x30 e 120x40.
- Estados: aba, escolha, formulário preenchido, erro, sem template, plano,
  andamento, resultado, alteração sem mudança, disco e falha.
- Contraste: medido em `night` e `day`; nenhum texto ficou abaixo de 3:1. Em
  `terminal` as cores são do terminal da pessoa e não dão para medir.
- Ajustes: foco no rótulo; erro que ficava na tela depois da correção; erro de
  duas linhas no formulário longo em 24 linhas.
- `TUI.md`: chips, `?` e `q`, títulos na borda, símbolo com palavra, mouse,
  tokens e quadros conferidos. `docs/tui.md` está fora deste lote.

## Testes antigos ajustados

Nenhuma asserção mudou. Regravei 12 quadros, por causa dos botões novos:
`proxmox-*`, `proxmox-backups-*` e `proxmox-snapshots-*`, em 80x24, 100x30,
130x40 e 200x60. Revisei linha a linha a diferença de `proxmox-80x24` e
`proxmox-200x60`; os outros dez não foram lidos.

## Escolhas para revisar

- Os valores atuais da alteração vêm de um `guest set --dry-run`, como na web.
- Um modelo pode ser alterado, mas não tem botão de disco; `r` explica o motivo.
- Falha ou plano recusado: Enter volta ao formulário preenchido. Se a tarefa
  ainda roda no Proxmox, essa volta não aparece, para não criar duas vezes.
- Sair do plano com Esc guarda o rascunho da criação; o da alteração e o do
  disco são descartados.

## O que não foi conferido

- Servidor Proxmox real e terminal real, com uso à mão.
- `bun run validate` e a suíte completa, que ficam com o orquestrador.
- Manuais: `docs/tui.md` ainda não cita as teclas `M`, `i` e `r`.
