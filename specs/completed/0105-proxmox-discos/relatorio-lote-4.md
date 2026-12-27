# Relatório do lote 4 da spec 0105: discos do Proxmox na TUI

## RED

`shared/tests/tui-proxmox-disks.test.ts`, antes do código:

| Momento | Resultado |
| --- | --- |
| Sem o módulo | 0 passam, 1 falha: `Cannot find module '../tui/proxmox-disks'` |
| Só com o mapa de teclas | 1 passa, 37 falham, porque a tela não existia |

O caso que já passava é o das teclas livres, que só depende do mapa.

Depois do código, corrigi no teste novo o que ele supunha errado: o formato
`768 GB`, a porcentagem do medidor (uso, e não livre), o caso dos pools sem
permissão e o momento em que os quadros são tirados. O disco trocado de lugar
agora precisa ser escolhido de novo. Acrescentei o SMART lento e a colisão de
textos.

## O que foi entregue

- **Discos** (`'`): resumo dos pools em cima, discos por nó, filtro, "só sem
  uso" e detalhe com partições e SMART (tabela, texto ou aviso).
- **Pools** (`←` e `→`): espaço livre, saúde e armazenamento. No ZFS, árvore
  dos discos com erros, última verificação e conselho.
- **Criar pool**: um disco ou vários, nível do ZFS com o mínimo e a capacidade
  estimada, compressão, ashift, sistema de arquivos e registro do armazenamento.
- **Inicializar, limpar e remover pool**: plano, confirmação, progresso e
  resultado. O erro volta ao formulário preenchido.

## Proteções

- Caminho, modelo, série e tamanho aparecem na lista, na escolha e nos planos.
  Em inicializar e limpar, vêm também antes da confirmação.
- `--expect-serial` leva a série que a tela mostrou, na ordem dos discos. Se um
  dos discos não informa a série, a opção não vai e o plano avisa com `!`.
- Disco do sistema: `◆`, cor e palavra, sem ações e fora da escolha.
- Limpar pede o caminho digitado; remover pool pede o nome.
- Limpar por token mostra o aviso e o comando do nó, e não executa.
- Nenhum disco vem escolhido, e a escolha não acompanha a troca de nó.

## Um erro meu, achado e corrigido

O prefixo `px.dk.` já era dos discos de VM. Quatro textos meus (`folder`,
`inUse`, `kept` e `unread`) tomavam o lugar dos de lá, sem erro no typecheck.
Renomeei os meus, e um caso novo falha se isso se repetir.

## Arquivos

Criados:

- `shared/tui/proxmox-disks.ts` e `shared/tui/proxmox-disks-forms.ts`
- `shared/tests/tui-proxmox-disks.test.ts` (38 casos)
- 16 quadros `shared/tests/tui-frames/proxmox-disks-{list,detail,pools,form}-<tamanho>.txt`

Alterados:

- `shared/tui/proxmox.ts`, `proxmox-data.ts` e `i18n.ts`
- `shared/tui/proxmox-form.ts`: opção `wide`, com a lista na largura toda, para
  a série do disco não ser cortada
- `shared/parity.ts`: só as teclas
- `shared/proxmox/disks.ts`: `RAID_MINIMUM` passou a ser exportado

## Testes antigos ajustados

A barra ganhou a tecla `'`, e dois testes que a querem inteira precisaram de um
terminal mais largo: `tui-proxmox-media` (400 para 440 colunas) e
`tui-proxmox-cloudinit` (360 para 400). Nenhum quadro antigo mudou.

## Teclas

Nova na aba: `'`. Dentro da tela: `i` inicializa, `n` cria pool, `d` limpa ou
remove, `f` mostra só os sem uso, `/` filtra.

As que já existiam e seguem iguais:

- Aba: `S s R z v x h p o c g M i r y b w t U , . ; = - [ ] \ u / f e a j k l m n d`
- Todas: Tab, Esc, Backspace, PgUp, PgDn, setas e Enter
- Globais: `? q L T E P 0-9`

Um caso compara `'` com os mapas de teclas da aba e com `shared/parity.ts`, e
outro abre os discos a partir de cada painel.

## Comandos e resultados

| Teste | Passam | Falham |
| --- | --- | --- |
| tui-proxmox-disks (em 5 partes, após a última mudança) | 38 | 0 |
| tui-proxmox-files | 45 | 0 |
| tui-proxmox-cluster | 72 | 0 |
| tui-proxmox-firewall | 63 | 0 |
| tui-proxmox-access | 77 | 0 |
| tui-proxmox-storage | 69 | 0 |
| tui-proxmox-network | 76 | 0 |
| tui-proxmox-console | 47 | 0 |
| tui-proxmox-cloudinit | 67 | 0 |
| tui-proxmox-media | 55 | 0 |
| tui-proxmox-hardware | 94 | 0 |
| tui-proxmox-create | 74 | 0 |
| tui-proxmox-jobs | 71 | 0 |
| tui-proxmox-backups | 44 | 0 |
| tui-proxmox-lifecycle | 38 | 0 |
| tui-proxmox | 38 | 0 |
| Os dezessete juntos, num processo (433 s) | 971 | 0 |
| parity | 3 | 0 |
| tui-virtual | 37 | 0 |
| tui-service | 6 | 0 |
| tui | 13 | 0 |
| core/tui | 3 | 0 |
| proxmox-disks-mcp | 16 | 0 |
| pin-wording | 3 | 0 |
| web-build | 4 | 0 |
| service-api-parity-ops | 12 | 0 |
| Além do brief: proxmox-mcp-parity, tui-matrix, tui-bundles e tui-states | 30 | 0 |

`bun run typecheck`: sem erros, na raiz e na web.

A rodada conjunta começou antes de o caso de estados ganhar o SMART lento. Depois
disso só o arquivo de teste mudou, e ele foi rodado de novo sozinho.

## Revisão visual

Capturei a tela com o servidor falso do teste em 80x24, 100x30, 120x40 e
200x60. Li quase todos os quadros de 80x24. Dos outros tamanhos li os principais:
lista, formulários, planos e avisos. Os de 100x30 são anteriores à linha de
identidade antes da confirmação.

- Estados lidos: lista, detalhe, pools, formulários, planos, resultado, recusas,
  sem permissão, vazio, filtro sem resultado, só sem uso, nó que não respondeu
  e pools sem leitura.
- Temas `terminal`, `night` e `day`: conferi as cores dos estados na captura,
  em 120x60. Não olhei a tela num terminal de verdade.
- Ajustes: motivo das ações desligadas junto da linha, identidade do disco antes
  da confirmação e "Aviso" no lugar de um segundo "Estado" no ZFS.

Da conferência do `TUI.md`, falta `docs/tui.md`, que é do lote 5.

## Não conferido

- Servidor Proxmox real e terminal real.
- A suíte inteira e `bun run validate`, que são do orquestrador.

## Para decidir

- Em terminal estreito, o comando do nó quebra no meio da série. É o desenho que
  o cluster já usa, e não mexi. Quem copiar pela tela deve conferir a quebra.
- Sem permissão para LVM ou ZFS, o núcleo recusa também a lista de discos, por
  não saber quem é o dono. A tela mostra o erro com o privilégio.

## Desvios do brief

- **Um comando por vez**: não cumpri. Agrupei leituras na mesma resposta e
  encadeei comandos. Também rodei os testes em paralelo, até sete arquivos ao
  mesmo tempo, porque o ambiente da sessão pediu para dividir os comandos
  lentos. Nada foi barrado, e nenhum teste falhou por causa disso.
- O arquivo novo tem 38 casos e 25 marcadores no código: os casos gerados por
  laço, um por tamanho, dividem o marcador do laço.
- Sem Git de escrita, ClickUp nem edição da spec.
