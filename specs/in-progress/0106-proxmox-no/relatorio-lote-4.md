# Relatório do lote 4 da spec 0106: nó do Proxmox na TUI

Tarefas T021 a T023 (testes) e T032 (código). A tela está pronta, com as sete partes, as ações e as proteções. Todos os testes pedidos passam. O que não foi conferido e os desvios das regras do brief estão no fim.

## Arquivos

Criados:

- `shared/tui/proxmox-node.ts` (textos, estados, pedidos e planos), `proxmox-node-forms.ts` (DNS, fuso e filtro dos registros) e `proxmox-node-panel.ts` (leituras, desenho e teclas);
- `shared/tests/tui-proxmox-node.test.ts`, com 41 casos;
- 16 quadros em `shared/tests/tui-frames/`: `proxmox-node-{summary,services,updates,tasks}` em 80x24, 100x30, 120x40 e 200x60.

Alterados:

- `shared/tui/proxmox.ts`: painel, plano, confirmação, resultado, barra e teclas;
- `shared/tui/proxmox-data.ts`: leituras do nó e `server` entre as opções que se repetem;
- `shared/tui/i18n.ts`: textos `px.nd.*` em pt e en, só na TUI;
- `shared/parity.ts`: só as teclas das 20 linhas do nó.

Nenhum arquivo de `shared/proxmox/` mudou. Nenhum teste ou quadro antigo precisou de ajuste.

## RED

1. Sem o módulo: 0 passaram, 1 falha e 1 erro (`Cannot find module '../tui/proxmox-node'`).
2. Só com as constantes de teclas e partes: 0 passaram, 41 falharam, quase todos porque a parte não aparecia na tela.

Mudei quatro pontos do teste novo depois do RED:

- o título esperado do formulário da máquina estava errado ("Alterar máquina");
- "nenhum comando chamado" virou "nada enviado ao servidor", porque abrir esse formulário roda um plano;
- o rótulo do DNS passou a `px.nd.server2`;
- no resumo, o primeiro aviso esperado passou de "3 atualizações" para "postfix falhou": em 80x24 os últimos avisos só aparecem com a rolagem. O caso continua conferindo todos, página por página.

## Verificações

Última execução de cada arquivo, a partir de `setupvibe/`, com `TMPDIR=$HOME/.cache/tmp`:

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/tui-proxmox-node.test.ts`, em três partes (`-t AC-021`, `AC-022`, `AC-023`) | 20 + 11 + 10 = 41 passaram, 0 falhas |
| `tui-proxmox-disks` | 38 passaram, 0 falhas |
| `tui-proxmox-files` | 45 passaram, 0 falhas |
| `tui-proxmox-cluster` | 72 passaram, 0 falhas |
| `tui-proxmox-firewall` | 63 passaram, 0 falhas |
| `tui-proxmox-access` | 77 passaram, 0 falhas |
| `tui-proxmox-storage` | 69 passaram, 0 falhas |
| `tui-proxmox-network` | 76 passaram, 0 falhas |
| `tui-proxmox-console` | 47 passaram, 0 falhas |
| `tui-proxmox-cloudinit` | 67 passaram, 0 falhas |
| `tui-proxmox-media` | 55 passaram, 0 falhas |
| `tui-proxmox-hardware` | 94 passaram, 0 falhas |
| `tui-proxmox-create` | 74 passaram, 0 falhas |
| `tui-proxmox-jobs` | 71 passaram, 0 falhas |
| `tui-proxmox-backups` | 44 passaram, 0 falhas |
| `tui-proxmox-lifecycle` | 38 passaram, 0 falhas |
| `tui-proxmox` | 38 passaram, 0 falhas |
| Os 17 e `core/tui.test.ts` num só processo | 1012 passaram, 0 falhas, 454,81 s |
| `parity.test.ts` | 3 passaram, 0 falhas |
| `tui-virtual` | 37 passaram, 0 falhas |
| `tui-service` | 6 passaram, 0 falhas |
| `tui` | 13 passaram, 0 falhas |
| `core/tui.test.ts` isolado | 3 passaram, 0 falhas |
| `proxmox-node-mcp` | 13 passaram, 0 falhas |
| `web/tests/pin-wording.test.tsx` | 3 passaram, 0 falhas |
| `web-build` | 4 passaram, 0 falhas |
| `service-api-parity-ops` | 12 passaram, 0 falhas |
| `bun run typecheck` | sem erros |

Depois da rodada completa mudei só o comentário de cabeçalho do `proxmox.ts`. Repeti então o arquivo do nó e o typecheck, não os demais. `bun run validate` ficou com o orquestrador.

## Teclas

Do nó (`NODE_KEYS`); só a primeira age fora do painel dele:

| Tecla | Ação | Onde |
| --- | --- | --- |
| `` ` `` | abre o nó da máquina selecionada ou, a partir dos servidores, o primeiro online | toda a aba |
| `←` `→` | muda a parte | nó |
| `o` | outro nó | nó |
| `b`, `d` | reiniciar e desligar o nó | resumo |
| `s`, `x`, `r`, `e`, `/` | iniciar, parar, reiniciar, recarregar, filtrar | serviços |
| `r`, `i` | atualizar a lista, como instalar | atualizações |
| `i`, `z` | DNS, fuso | rede e hora |
| `f` | filtro dos registros; só com erro | registros; tarefas |
| `.` | shell do mesmo nó | nó |
| `Tab` | aceitar serviço essencial ou perda de quórum | plano |

Que já existiam na aba:

- `ACTION_KEYS`: `S s R z v x`
- `LIFECYCLE_KEYS`: `p n b d l`
- `BACKUP_KEYS`: `o n r d i m`
- `JOB_KEYS`: `h n i w d r`
- `HARDWARE_KEYS`: `y b w n d`
- `MEDIA_KEYS`: `t U`
- `PROVISION_KEYS`: `M i r`
- `NETWORK_KEYS`: `; n i d a x f`
- `STORAGE_KEYS`: `= n i d f`
- `ACCESS_KEYS`: `- n i d p /`
- `WALL_KEYS`: `[ n i d < > w l o r e x /`
- `CLUSTER_KEYS`: `] n i d m r e /`
- `FILE_KEYS`: `\ e t f n i d / x`
- `DISK_KEYS`: `' i n d f /`
- `CONSOLE_KEY` `.` e `CLOUD_KEY` `,`
- soltas: `a u c g j k f e / t x Tab Enter Esc PgUp PgDn` e as setas
- globais: `? q L T E P` e `0` a `9`

`` ` `` não tinha uso na aba nem na paridade. Um caso confere isso e que as teclas do nó só agem nele. As teclas da paridade estão em `shared/parity.ts`; as 11 leituras do nó usam `` ` ``, menos a do guia, que usa `i`.

## Revisão visual

Método: 19 telas em cada um dos quatro tamanhos, com o renderizador de teste. Um script procurou borda quebrada, texto sem tradução e valor sem preencher; não achou nenhum. Li os quadros de 80x24 e a maior parte dos de 120x40; em 100x30 e 200x60 li uma amostra.

- Temas: `terminal` em 80x24, `day` em 100x30, `night` em 120x40 e 200x60. Um teste monta a tela nos três temas em inglês. As cores vêm só dos tokens; não olhei as cores em imagem.
- Estados: as sete partes, guia, três formulários, plano essencial antes e depois de aceito, plano de energia recusado e aceito, resultado, conexão perdida, nó em dia e nó offline. Carregando, vazio, falha e permissão negada passaram só pelos testes.

Ajustes feitos:

- só as linhas dos registros rolam, e as partes ficam à vista;
- versão e tempo ligado no topo do resumo quando não há detalhe ao lado;
- em terminal baixo, os avisos ocupam a linha do próprio título;
- os tamanhos vão para o detalhe quando não cabem ao lado do medidor;
- avisos longos quebram em vez de serem cortados, e levam à linha certa;
- comando do guia acima dos avisos, para aparecer em 80x24;
- DNS e hora na mesma coluna;
- a energia termina com "pedido enviado", não "concluído".

Conferência do `TUI.md`: atendida no que cabe a este painel. Não há seleção múltipla, porque cada ação vale para um item. O `docs/tui.md` é do lote 5.

## Escolhas a confirmar

- **Registros em memória.** O brief diz que a tela não guarda linhas. O painel mantém em memória a última leitura, já mascarada, para desenhar e rolar. Nada vai para disco.
- **Conexão perdida.** Depois da energia num nó por onde a conexão passa, a tela já mostra "Conexão perdida", mesmo que ele ainda leve alguns segundos para cair.
- **Reabrir o nó** volta ao resumo e limpa os filtros.
- **Notas de versão** mostram até 200 linhas e dizem quantas faltam.

## Não conferido

- Nenhum servidor Proxmox real, só o servidor falso.
- A tecla `` ` `` num terminal real. Em teclado com acento morto, ela pode exigir a tecla e um espaço.
- Os textos em inglês não passaram por revisão visual.

## Desvios das regras do brief

- **Um comando por vez.** Não cumpri. Em várias respostas mandei mais de uma chamada e usei comandos encadeados.
- **Testes em paralelo.** Durante o lote, a sessão recebeu uma instrução do sistema para dividir comandos lentos e rodá-los juntos. Passei a rodar até quatro arquivos ao mesmo tempo, com o typecheck e, na rodada final, a prova dos 18 em paralelo. Nada foi barrado e nenhum teste falhou por carga.
- **Git.** Só leitura (`status`, `diff`, `ls-files`). Nada no ClickUp, e a spec não foi editada.
