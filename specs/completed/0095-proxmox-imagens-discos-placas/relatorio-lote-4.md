# Relatório do lote 4 da spec 0095

Imagens, discos e placas do Proxmox na TUI (T029, T030, T031 e T041). Sem Git
e sem ClickUp. A spec não foi editada.

## Entregue

- **Imagens (`y`)**: painel do servidor com ISOs e templates, detalhe ao lado a
  partir de 110 colunas, Baixar imagem (`n`, por URL ou catálogo) e Apagar
  (`d`, com o volume digitado).
- **Discos (`b`)**: Adicionar ou Remover. Ao remover, o volume fica como disco
  sem uso; apagar os dados pede confirmação digitada.
- **Placas (`w`)**: Adicionar, Alterar ou Remover, com aviso de perda de rede.
- As três partes têm plano, confirmação, progresso, resultado e falha que
  devolve o formulário preenchido. A execução passa por `runProxmox`.
- **`bootDisk`** no detalhe da máquina, com regra única em `bootDiskOf`
  (`shared/proxmox/resources.ts`) e no schema da API. É `null` em contêiner.

## Arquivos

Criados:

- `shared/tui/proxmox-hardware.ts`
- `shared/tests/tui-proxmox-hardware.test.ts`
- 24 quadros em `shared/tests/tui-frames/`: `proxmox-images`,
  `proxmox-image-download`, `proxmox-disk-add`, `proxmox-disk-remove`,
  `proxmox-nic-add` e `proxmox-nic-set`, em 80x24, 100x30, 120x40 e 200x60.

Alterados na TUI: `shared/tui/proxmox.ts`, `proxmox-data.ts`,
`proxmox-form.ts` (campo novo `list`, escolha única em lista que rola),
`proxmox-create.ts` (só exportações), `i18n.ts` e `shared/parity.ts` (só teclas).

Ajustes em `shared/proxmox/`:

- `resources.ts`: `bootDiskOf` e o campo `bootDisk`.
- `guest-hardware.ts`: usa `bootDiskOf` no lugar da regra própria e exporta
  `mountPathOf`.
- `images.ts`: exporta `IMAGE_FILENAME`, `imageKindOf` e `urlFilename`,
  extraídos sem mudança de comportamento.

Na API, `shared/service/api/routes/proxmox.ts` ganhou só a linha `bootDisk`.

## Escolhas a conferir

- **Teclas minúsculas.** Comecei com `I`, `D` e `N`, mas o shell
  (`shared/core/tui/index.ts`, fora do lote) só repassa uma lista fechada de
  maiúsculas. Usei `y`, `b` e `w`, que estavam livres.
- **`[r] Disco` virou `[r] Aumentar disco`** (na barra, `aumentar disco`), para
  não se confundir com `[b] Discos`. É um texto da 0094.
- `proxmox image list` passou de `M` para `y` na paridade. `proxmox bridges`
  continua em `M`.
- O painel de imagens não entra no ciclo do Tab: Tab volta aos servidores.

## RED

Antes do código, `tui-proxmox-hardware.test.ts` deu **0 pass, 93 fail**
(195,19 s). Durante a implementação corrigi quatro casos do próprio teste
(recorte do formulário, URL longa que mostra só o final, espera da leitura e
servidor falso que criava o arquivo mesmo na falha) e acrescentei um caso de
nome já existente. Total atual: 94.

## Verificações

Última execução, uma por vez, sem a variável que regrava os quadros:

| Comando | Resultado |
| --- | --- |
| `tui-proxmox-hardware` | 94 pass, 0 fail |
| `tui-proxmox-create` | 74 pass, 0 fail |
| `tui-proxmox-jobs` | 71 pass, 0 fail |
| `tui-proxmox-backups` | 44 pass, 0 fail |
| `tui-proxmox-lifecycle` | 38 pass, 0 fail |
| `tui-proxmox` | 38 pass, 0 fail |
| Os seis acima com `core/tui`, no mesmo processo | 362 pass, 0 fail |
| `parity` | 3 pass, 0 fail |
| `tui-virtual` | 37 pass, 0 fail |
| `tui-service` | 6 pass, 0 fail |
| `tui` | 13 pass, 0 fail |
| `proxmox-hardware-mcp` | 15 pass, 0 fail |
| `service-api-parity-ops` | 12 pass, 0 fail |
| `proxmox-resources` | 14 pass, 0 fail |
| `proxmox-hardware-api` | 14 pass, 0 fail |
| `proxmox-guest-hardware` | 45 pass, 0 fail |
| `proxmox-images` | 41 pass, 0 fail |
| `proxmox-api` | 15 pass, 0 fail |
| `service-api-openapi` | 3 pass, 0 fail |
| `bun run typecheck` | saída 0 |

## Testes antigos ajustados

- `tui-proxmox-create.test.ts`: tecla de `proxmox image list` e o rótulo
  `Aumentar disco`.
- `proxmox-resources.test.ts` e `proxmox-hardware-api.test.ts`: conferência de
  `bootDisk` acrescentada (`scsi0` na VM, `null` no contêiner, campo no schema).
- 14 quadros regravados, pelos botões novos no detalhe: `proxmox-*` (4),
  `proxmox-backups-*` (2), `proxmox-snapshots-*` (2), `proxmox-create-ct-*` (3) e
  `proxmox-create-vm-*` (3).

## Revisão visual

Método: leitura dos quadros em texto do renderizador de teste, tema `night`.

- Quadros novos: li parte deles em cada um dos quatro tamanhos, não os 24.
- Outros estados, em 80x24 e 120x40, por uma captura temporária já apagada:
  catálogo cheio e vazio, erros do formulário, escolha de disco e de placa,
  planos, resultados e detalhes do servidor e da máquina. Em 120x40 li a
  maioria, não todos.
- Ajustes: nome longo do catálogo termina em `…`, rótulo `Aumentar disco` e
  `Tab campo` na dica quando a escolha tem dois campos.
- Em 80x24 o formulário compacto mostra a ajuda só do campo ativo, e o plano
  rola dentro do painel.

Lista do `TUI.md`: a aba usa o cabeçalho, a Home e os tokens já existentes.
Plano, confirmação, resultado, vazio, erro, leitura em andamento, mouse, `?` e
`q` têm casos no teste do lote. Não há seleção múltipla nas imagens.

## Não conferido

- Cores: os temas `day` e `terminal` só passaram pelos testes de texto e teclas.
  Não vi nenhum tema num terminal real.
- Servidor Proxmox real e `bun run validate`, que é do orquestrador.
- `docs/tui.md`, fora do lote: faltam as teclas `y`, `b` e `w` e o novo rótulo.

## Para o orquestrador

- `web/src/components/ui/dialog.tsx` e `web/tests/dialog-focus.test.tsx`
  apareceram alterados na árvore e não são deste lote.
- `web/src/modules/proxmox/model.ts` ainda tem regra própria de disco de boot;
  já pode ler `bootDisk` da API.
- Se preferir teclas maiúsculas, é preciso ampliar a lista em
  `shared/core/tui/index.ts`.
