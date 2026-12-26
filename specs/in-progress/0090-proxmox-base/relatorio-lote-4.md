# Relatório do lote 4: Proxmox na TUI

Lote entregue: T020, T042 e T043 (testes) e T032 (tela). Nada foi feito no
Git, no ClickUp nem na spec. `bun run validate` não foi rodado, conforme o
brief.

## Para resolver na integração

Quatro pontos envolvem arquivos fora da lista do brief. Não editei nenhum.

1. **`setupvibe tui --tab proxmox` ainda não é aceito.** A lista vem de
   `shared/core/cli/commands/tui.ts`. Falta acrescentar `proxmox` em `extra` e
   em `modules`. A chave `tui.initialTab` já aceita o valor.
2. **`web/src/i18n/messages.gen.json` aparece alterado, e não fui eu.** Outra
   sessão abriu `web/dev/preview.ts` às 20:04 e a prévia gerou o arquivo de
   novo. O diff tem só os textos deste lote (`px.*`, `tab.proxmox` e
   `sub.proxmox`), então ele precisa entrar no commit. Os dois últimos também
   existem em `web-messages.ts`. Há outra sessão mexendo em `setupvibe/`:
   confira o estado antes de publicar.
3. **Falta um ícone `proxmox` em `shared/tui/icons.ts`.** A trilha e o título
   do módulo saem sem ícone. O cartão da Home usa o de kits até lá e passa a
   usar o próprio assim que ele existir.
4. **O Omarchy tem onze módulos.** Docker passou de 9 para 0 e Serviço ficou
   sem tecla numérica. Ele abre por setas, Enter ou clique, e o cartão não
   mostra número. Na web, quem fica sem tecla é o Proxmox. Igualar os dois
   depende de `shared/core/tui/index.ts` ou da web. Em Linux, Server e Remote,
   Proxmox é 8, Docker 9 e Serviço 0.

## Arquivos criados

- `shared/tui/proxmox.ts`: a tela.
- `shared/tui/proxmox-data.ts`: leitura por servidor, execução do comando
  `proxmox` registrado, filtros, totais e estados.
- `shared/tui/proxmox-dialog.ts`: campos para adicionar servidor.
- `shared/tests/tui-proxmox.test.ts`: 38 casos.
- `shared/tests/tui-frames/proxmox-{80x24,100x30,130x40,200x60}.txt`.

## Arquivos alterados

- `shared/tui/i18n.ts`: textos em pt-BR e en.
- `shared/tui/home.ts`: cartão Proxmox, terceira linha da grade e título sem
  número depois do décimo módulo.
- `shared/core/tui/screens/ids.ts` e `index.ts`: registro depois do QEMU e
  antes do Docker.
- `shared/core/config/settings.ts`: `proxmox` em `tui.initialTab`.
- `shared/parity.ts`: saiu o `owner: "SPEC-0090"` e entraram as teclas.

`shared/proxmox/*.ts` não mudou. Durante o trabalho acrescentei duas linhas a
`shared/tui/icons.ts` por engano e as removi: o arquivo está sem diferença.

## Como funciona

- Toda alteração passa pelo comando `proxmox` registrado, com `--dry-run` no
  plano e o mesmo registro em log da CLI.
- Teclas nas máquinas: `S` ligar, `s` desligar, `R` reiniciar, `z` suspender,
  `v` retomar, `x` parar à força, `/` texto, `f` tipo, `e` estado.
- Teclas nos servidores: `a` adicionar, `t` testar, `x` remover. `c`, `g` e
  Tab trocam de painel. `u` lê de novo.
- A mesma tecla confirma o plano. Parar à força pede o ID e remover pede o
  nome.
- A tarefa continua quando a pessoa sai da tela, e o resultado aparece na
  volta. A leitura se repete a cada 15 s com a tela aberta.
- O segredo aparece só como máscara, vai ao comando por `--token-stdin` e é
  apagado ao fechar o diálogo. O teste procura o valor em todos os arquivos
  gravados na pasta temporária e não o encontra.

## RED observado

Antes da tela, `tui-proxmox.test.ts` deu 0 aprovados e 38 falhas. Quase todas
falharam porque `proxmox` não estava entre as telas. `proxmox-data.ts` já
estava escrito nesse momento; tela, diálogo, registro e Home, não.

Depois do RED, o teste mudou nestes pontos:

- a conferência de `tui --tab` virou `tui.initialTab` (item 1 acima);
- cada caso passou a criar a própria tela, porque ela guarda estado;
- a VM `backup` virou `arquivo`, para não coincidir com o conteúdo do storage;
- a busca pelo comando do plano ignora `--yes`, que quebra de linha;
- o clique no servidor com falha usa o endereço, e não o nome.

## Verificações

Cada arquivo rodou no próprio processo do Bun. Para reduzir a espera, rodei
até quatro ao mesmo tempo, e não um por vez como o brief pedia.

| Comando | Resultado |
| --- | --- |
| `tui-proxmox.test.ts` | 38 de 38, também em três execuções simultâneas |
| `bun run typecheck` | sem erros |
| `parity`, `service-api-parity`, `service-api-parity-ops` | 3, 4 e 12 aprovados |
| `tui-*` (24 arquivos, fora o novo) | todos aprovados depois dos ajustes abaixo |
| `tui`, `core/tui`, `core/tui-list`, `core/config` | 13, 3, 3 e 8 aprovados |
| `overview`, `service-api-read`, `native-editions-defects` | 3, 6 e 20 aprovados |
| `docker-service-actions`, `docker-mcp-parity` | 4 e 5 aprovados |
| `web/tests/shell.test.tsx`, `web/tests/views.test.tsx` | 8 e 38 aprovados, sem mudança |

Os testes de documentação não rodaram. Eles já falhavam antes e são do lote 5.

## Testes antigos ajustados

- `tui-service.test.ts`: o Omarchy passou de 10 para 11 módulos.
- `tui-virtual.test.ts`: 10 módulos em Linux, Server e Remote; ordem com
  `proxmox`; Docker e Serviço na terceira linha da Home do Omarchy.
- `tui-frames/bundles-130x40.txt`: o rodapé passou de `1-9` para `0-9`.

## Conferência do TUI.md

| Item | Situação |
| --- | --- |
| Cabeçalho em faixa | Sim, do núcleo; sem ícone próprio (item 3) |
| Home com cartões e resumo vivo | Sim; Serviço sem número no Omarchy (item 4) |
| Próximo passo | Sim, a faixa da Home não mudou |
| Barra com chips, `?` e `q` | Sim |
| Título na borda e painel ativo | Sim |
| Resumo com medidores, barras e totais | Sim |
| Estado com símbolo, cor e palavra | Sim |
| Listas | Três sinais, grupos e filtro. **Sem seleção múltipla**: comando e web não têm ação em lote |
| Plano, confirmação, progresso e resultado | Sim |
| Carregando, vazio e erro | Sim |
| Tema por tokens | Sim, nenhuma cor literal |
| Ícones com reserva | Parcial (item 3) |
| Mouse espelhando o teclado | Botões, listas, diálogo e chips; tipo e estado só pelo chip |
| Tamanhos de referência | Sim |
| Quadros de referência | Sim |
| Documentação | Pendente, lote 5 |

## Revisão visual

Método: leitura dos quadros de texto em 80×24, 100×30, 130×40 e 200×60, e das
cores de cada trecho em `terminal`, `night` e `day` a 130×40. Não abri a TUI
num terminal real nem conectei a um Proxmox real.

Estados gerados: lista, filtro, plano, parar à força, cancelado, em andamento,
resultado, servidores, remover, adicionar, campo recusado, sem servidor,
servidor com erro e Home em Linux e Omarchy. Li todos em 80×24 e uma amostra
nos outros tamanhos. Carregando e token recusado ficaram só nos testes.

Ajustes que saíram da revisão:

- em 80×24, a confirmação ficava abaixo da dobra; agora vem antes dos detalhes;
- o diálogo passava da altura em 80×24 quando um campo era recusado;
- o medidor do nó quebrava de linha em 80 colunas;
- os tamanhos do armazenamento quebravam em 130 colunas e foram para a segunda
  linha;
- a lista estreita cortava a memória no meio e agora omite a medida inteira;
- as etapas pendentes tinham nome de etapa concluída;
- o servidor com falha não aparecia no cartão da Home do Omarchy em 80 colunas.

Fica assim: em 80 e 100 colunas o armazenamento mostra só o percentual. Os
tamanhos em GB aparecem a partir de 130.

## Revisão do orquestrador (25/12/2026)

- `tui --tab proxmox` aceito e Proxmox na descrição do command
  (`shared/core/cli/commands/tui.ts`).
- Ícone `proxmox` em `shared/tui/icons.ts`, com reserva.
- Teclas: `keyedModules` em `shared/core/tui/screens/ids.ts`. Com onze
  módulos (Omarchy), o Proxmox fica sem tecla e os demais mantêm as suas,
  igual à web. Usado na Home e no atalho global.
- `web/src/i18n/messages.gen.json` entra no commit: o diff tem só os textos
  novos, gerados pelo preview que o orquestrador abriu.
- Conferido: 27 arquivos (`tui-*`, `shell`, `views`), 231 pass, e typecheck 0.
