# Relatório do lote 4: histórico do Proxmox na TUI

Tarefas T021, T022, T023 e T032 da spec 0107. Sem Git, sem ClickUp e sem
edição da spec.

## O que ficou pronto

A tecla `%`, em qualquer ponto da aba Proxmox, abre o histórico do que está
selecionado. O painel ocupa a largura toda e tem três partes:

- **Uso**: um gráfico por métrica do nó, da máquina ou do armazenamento, com
  último valor, tendência, mínimo, média, máximo com horário e trechos sem
  dado. Em telas largas são dois gráficos por linha. Os pares de rede e de
  disco usam a mesma escala.
- **Maiores consumidores**: por CPU, memória, rede ou disco, em todos os nós
  ou só no nó do alvo. `Enter` abre a máquina na lista.
- **Previsão**: sempre sobre o último mês, com o aviso de estimativa. `Enter`
  abre o uso do armazenamento.

## Arquivos

Criados:

- `shared/tui/proxmox-metrics.ts` (162 linhas): teclas, contas e textos.
- `shared/tui/proxmox-metrics-panel.ts` (431 linhas): leituras, desenho e teclas.
- `shared/tests/tui-proxmox-metrics.test.ts`: 38 casos.
- `shared/tests/tui-frames/proxmox-metrics-{node,guest,top,forecast}-{80x24,100x30,120x40,200x60}.txt`: 16 quadros.

Alterados:

- `shared/tui/proxmox.ts`: painel, foco `history`, abertura e teclas.
- `shared/tui/proxmox-node-panel.ts`: getter `node` e a tecla na barra.
- `shared/tui/proxmox-data.ts`: `readHistory`.
- `shared/tui/i18n.ts`: textos `px.mt.*` em pt e en.
- `shared/parity.ts`: `%` nas cinco linhas `proxmox metrics *`.

Nada mudou em `shared/proxmox/`. Nenhum teste nem quadro antigo precisou de
ajuste.

## RED observado

1. Sem o módulo: 0 passaram, 1 falhou, 1 erro (`Cannot find module '../tui/proxmox-metrics'`).
2. Só com as constantes e funções vazias: 0 passaram, 38 falharam.

Na primeira execução com o código, 34 passaram e 4 falharam. A falha era do
teste, que esperava `10.0 GB`; `formatBytes` escreve `10 GB`. Outras duas
correções nos testes novos, feitas antes dessa execução: o caso da previsão
passou a procurar os nomes só abaixo do título do painel, porque o resumo do
topo também os mostra, e o chip do alcance passou a ser o nome do nó, sem a
palavra "Só".

## Verificações

Última execução de cada arquivo, já com o código final:

| Verificação | Resultado |
| --- | --- |
| `tui-proxmox-metrics` | 38 passaram, 0 falharam |
| `tui-proxmox-node` | 41 passaram, 0 falharam |
| `tui-proxmox-disks` | 38 passaram, 0 falharam |
| `tui-proxmox-files` | 45 passaram, 0 falharam |
| `tui-proxmox-cluster` | 72 passaram, 0 falharam |
| `tui-proxmox-firewall` | 63 passaram, 0 falharam |
| `tui-proxmox-access` | 77 passaram, 0 falharam |
| `tui-proxmox-storage` | 69 passaram, 0 falharam |
| `tui-proxmox-network` | 76 passaram, 0 falharam |
| `tui-proxmox-console` | 47 passaram, 0 falharam |
| `tui-proxmox-cloudinit` | 67 passaram, 0 falharam |
| `tui-proxmox-media` | 55 passaram, 0 falharam |
| `tui-proxmox-hardware` | 94 passaram, 0 falharam |
| `tui-proxmox-create` | 74 passaram, 0 falharam |
| `tui-proxmox-jobs` | 71 passaram, 0 falharam |
| `tui-proxmox-backups` | 44 passaram, 0 falharam |
| `tui-proxmox-lifecycle` | 38 passaram, 0 falharam |
| `tui-proxmox` | 38 passaram, 0 falharam |
| Os 18 mais `core/tui.test.ts` no mesmo processo | 1050 passaram, 0 falharam, 19 arquivos, 455 s |
| `parity` | 3 passaram, 0 falharam |
| `bun run typecheck` | saída 0 |
| `tui-virtual` | 37 passaram, 0 falharam |
| `tui-service` | 6 passaram, 0 falharam |
| `tui` | 13 passaram, 0 falharam |
| `proxmox-metrics-mcp` | 12 passaram, 0 falharam |
| `web/tests/pin-wording` | 3 passaram, 0 falharam |
| `web-build` | 4 passaram, 0 falharam |
| `service-api-parity-ops` | 12 passaram, 0 falharam |

## Revisão visual

Método: um teste temporário, já apagado, desenhou 13 estados em 80x24, 100x30,
120x40 e 200x60, nos temas `terminal`, `night` e `day`, em pt e en (312
quadros). Ele conferiu por programa as bordas laterais do painel e a ausência
de chave de texto, furo, `undefined` ou `NaN` à mostra: nenhum defeito. Li a
olho os estados em 80x24 em inglês e parte dos quadros versionados em
português.

Estados: nó, nó por máximo, nó no ano, consumidores por memória, rede de um só
nó, previsão, armazenamento, outro armazenamento, máquina desligada o período
todo, sem permissão no uso, sem permissão na previsão, consumidores com leitura
parcial e previsão com leitura parcial. A previsão foi alcançada também a
partir da máquina desligada, sem quadro próprio. O teste do lote cobre ainda
lendo, período vazio e nó offline.

Ajuste feito: a parte vazia da barra dos consumidores só se distinguia da cheia
pela cor. Ela ficou em branco, e o comprimento se lê sem cor.

Conferência do `TUI.md`: título na borda, painel ativo, estado com símbolo, cor
e palavra, carregando, vazio e erro, três temas, mouse igual ao teclado,
tamanhos e quadros estão atendidos no painel. Plano e confirmação não se
aplicam, porque a tela só lê. `docs/` fica fora do escopo do lote.

## Teclas

Nova na aba: `%`. Só dentro do histórico: `p` período, `v` média ou máximo, `m`
medida, `n` nó ou todos, `o` outro nó ou armazenamento, setas laterais para a
parte, `Enter`, `u`, `Esc`, `g`, `c` e `Tab`, além das teclas que abrem os
outros painéis.

Já usadas na aba, e preservadas:

- Ações: `S s R z v x`. Ciclo de vida: `p n b d l`.
- Backups: `o n r d i m`. Tarefas: `h n i w d r`. Hardware: `y b w n d`.
- Mídia: `t U`. Provisionamento: `M i r`. Rede: `; n i d a x f`.
- Armazenamento: `= n i d f`. Acesso: `- n i d p /`.
- Firewall: `[ n i d < > w l o r e x /`. Cluster: `] n i d m r e /`.
- Arquivos: `\ e t f n i d / x`. Discos: `' i n d f /`.
- Nó: `` ` o s x r e i z f / b d ``. Console: `.`. Cloud-init: `,`.
- Soltas: `a u c g j k f e / t x`, `Tab`, `Enter`, `Esc`, `Backspace`, `PgUp`, `PgDn` e setas.
- Globais: `? q L T E P` e `0` a `9`.

`%` foi escolhida no lugar de `~`, que é tecla morta no teclado ABNT. Os casos
AC-023 provam que ela não colide com a aba nem com a paridade, abre de todos os
painéis e que todos abrem a partir do histórico.

## Desvios do brief

- **Um comando por vez.** Na leitura inicial juntei chamadas e encadeei
  comandos com `;`. Depois, por instrução do ambiente da sessão para encurtar
  comandos demorados, rodei os testes por arquivo em até 4 processos ao mesmo
  tempo, com 12 núcleos e 10 GB livres. O `web-build` rodou sozinho. A execução
  conjunta rodou em segundo plano, inteira e num só processo, sem outro teste
  ao lado. Se quiser a prova estritamente em sequência, repita os comandos do
  brief.
- Um dos comandos trocou de pasta com `cd` e voltou à raiz no fim.
- O teste da revisão visual ficou por instantes em `setupvibe/node_modules/`,
  fora do Git, e foi apagado.

## Não conferido

- Servidor Proxmox real e terminal real: tudo usou o servidor falso e o
  renderizador de teste.
- `bun run validate`, que fica com o orquestrador.
- Leitura a olho dos 312 quadros: só a parte citada acima.

## Dúvidas

Nenhuma trava a entrega. A previsão não tem seletor de período: fica em um mês,
o padrão do núcleo.
