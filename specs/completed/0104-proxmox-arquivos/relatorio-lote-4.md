# Relatório do lote 4 da spec 0104: arquivos do Proxmox na TUI

## RED

| Arquivo | Antes do código | Motivo |
| --- | --- | --- |
| `shared/tests/tui-proxmox-files.test.ts` | 0 passam, 39 falham | Faltavam os textos das telas. Na primeira execução, antes disso, o módulo nem existia |
| `shared/tests/proxmox-files-write.test.ts` | 29 passam, 2 falham | Acertos do núcleo: o nó fora do comando e a recusa de conteúdo mascarado |

Depois do código, corrigi no teste novo alguns textos e tamanhos que ele
supunha errado e o armazenamento padrão das ISOs.

## O que foi entregue

- **Imagens** (`y`): as de disco na lista, filtro por tipo, Enviar e Criar
  modelo. O formulário de baixar aceita disco.
- **Envio**: vai pelo caminho do arquivo, em fluxo, pelo comando registrado.
  A TUI não lê o arquivo. O medidor mostra porcentagem e bytes. `x` pede
  confirmação e o segundo `x` cancela.
- **Criar modelo**: plano com as etapas. Se parar no meio, cada etapa tem
  símbolo, cor e palavra, com o motivo, os comandos que terminam e o que apaga.
- **Arquivos de cloud-init** (`\`): lista, detalhe, novo, atualizar e remover.
  O conteúdo aparece só mascarado, com esse aviso, e não há tecla que o
  revele. Por token, a tela mostra o caminho no nó, e Novo e Atualizar ficam
  desligados com o motivo.
- **Cloud-init da máquina** (`,`): um campo por parte. O plano mostra de onde
  para onde e avisa o que o arquivo troca.
- Arquivo que já existe ou está em uso: plano recusado. Digitar o nome liga
  `--overwrite` ou `--force`.

## Um erro meu, achado e corrigido

A recusa de conteúdo mascarado usava `^\s*` com a flag `m`, de custo
quadrático. Um arquivo de 1 MiB só de linhas vazias prendia o processo: o
`proxmox-files-api` passou de 140 s sem terminar. Agora só olha os espaços da
própria linha, e o mesmo teste leva 1,8 s. Há um caso novo em
`proxmox-files-write` para isso.

## Arquivos

Criados:

- `shared/tui/proxmox-files.ts` e `shared/tui/proxmox-files-forms.ts`
- `shared/tests/tui-proxmox-files.test.ts` (39 casos)
- 16 quadros `shared/tests/tui-frames/proxmox-files-{images,upload,template,snippets}-<tamanho>.txt`

Alterados na TUI: `proxmox.ts`, `proxmox-data.ts`, `proxmox-hardware.ts`,
`proxmox-cloudinit.ts`, `i18n.ts` e `shared/parity.ts` (só as teclas).

Alterados pelos acertos do núcleo: `shared/proxmox/files.ts`,
`shared/commands/proxmox.ts`, `shared/service/api/openapi.ts`,
`shared/mcp/tools.ts`, `shared/tests/proxmox-files-write.test.ts`. Na web:
`ImageTemplateDialog.tsx`, `files.ts`, `files-messages.ts`,
`web/tests/modules/fixtures.ts` e `web/tests/modules/proxmox-files.test.tsx`.

Ajustes pequenos em `shared/proxmox/`, para conferir:

- `connections.ts`: `ProxmoxDeps.uploadOptions` (progresso e cancelamento de
  quem chama). Sem ele, o transporte é o mesmo de antes.
- `files.ts`: `pathHint` exportado.

Fora da lista do brief: `web/src/i18n/messages.gen.json`, gerado a partir de
`i18n.ts`. O diff tem só os três textos que mudei, em pt e en.

## Testes antigos ajustados

- `tui-proxmox-cloudinit.test.ts`: os quatro campos novos entram no percurso
  do formulário e no número de voltas com Shift+Tab. Quatro quadros
  `proxmox-cloudinit-form-*` regravados.
- `tui-proxmox-hardware.test.ts`: o texto do erro de nome, que agora cita os
  finais de disco. Oito quadros `proxmox-images-*` e
  `proxmox-image-download-*` regravados.

## Teclas

Nova na aba: `\`, que estava livre. `e`, `t` e `f` valem só dentro das
imagens, `x` só durante um envio, e `n i d /` dentro da tela nova.

As que já existiam e seguem iguais:

- Máquinas: `S s R z v x h p o c g M i r y b w t U , . ; = - [ ] u / f e a j k l m n d`
- Tarefas: `n i w d r`. Acesso: `n i d p /`. Rede: `n i d a x f`
- Firewall: `n i d < > w l o r e x /`. Cluster: `n i d m r e /`
- Armazenamento: `n i d f`
- Todas: Tab, Esc, Backspace, PgUp, PgDn, setas e Enter
- Globais: `? q L T E P 0-9`

Em `shared/parity.ts`: `e` (destinos e envio), `\` (lista e conteúdo), `n`
(gravar), `t` (criar modelo) e `d` (remover).

## Comandos e resultados

Cada arquivo foi rodado de novo depois da última mudança de código.

| Teste | Passam | Falham |
| --- | --- | --- |
| tui-proxmox-files (em 5 partes) | 39 | 0 |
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
| Os dezesseis juntos, num processo (411 s) | 927 | 0 |
| parity | 3 | 0 |
| tui-virtual | 37 | 0 |
| tui-service | 6 | 0 |
| tui | 13 | 0 |
| proxmox-files | 15 | 0 |
| proxmox-files-api | 21 | 0 |
| proxmox-files-mcp | 14 | 0 |
| proxmox-files-write | 32 | 0 |
| service-api-parity-ops | 12 | 0 |
| web-build | 4 | 0 |
| web: pin-wording | 3 | 0 |
| web: modules/proxmox-files | 20 | 0 |
| web: redesign | 28 | 0 |
| web: refine | 37 | 0 |

`bun run typecheck`: saída 0. Na execução conjunta, o foco da Home não vazou
para a suíte seguinte.

## Revisão visual

Método: um teste temporário, já apagado, abriu cada estado nos temas `night`,
`day` e `terminal`, em 80x24, 100x30, 120x40 e 200x60. Nas 12 combinações ele
conferiu a borda direita de todas as linhas e, em `night` e `day`, contraste de
4,5 ou mais em todo texto. Li os quadros do `night`: todos em 80, parte deles
em 100, 120 e 200. `day` e `terminal` só tiveram a conferência automática. No
`terminal` as cores são as da pessoa, então o contraste não foi medido.

Estados: formulário de envio com nome longo, plano recusado, arquivo que já
existe, pedido de cancelamento, envio cancelado, plano do modelo, modelo
parado no meio (duas páginas), arquivos por token, gravação por token, remoção
em uso, filtro sem resultado, arquivo novo, nenhum armazenamento, lista vazia,
cloud-init com arquivo próprio, formulário e plano.

Ajustes que saíram dela:

- Os campos de arquivo próprio foram para o fim do formulário.
- A ajuda do caminho quebrava no meio de `.vmdk` e foi reescrita.
- O plano recusado passou a dizer o que fazer.
- Sem arquivos no nó, o campo indica a tecla `\`.

Conferência do `TUI.md`: cumprida no que o lote toca. O `docs/tui.md` e os
manuais ficaram de fora, porque o brief não os inclui.

## Desvios do brief

- O brief pede um comando por vez. Uma instrução posterior da sessão mandou
  dividir os testes lentos e rodá-los ao mesmo tempo, então rodei até sete
  processos de teste juntos, com memória livre conferida.
- Encadeei comandos e mandei mais de uma chamada por resposta.
- Parei três execuções minhas para recomeçar com o código corrigido.

## Não conferido

- Proxmox real e terminal real. O mouse só foi exercitado nos cliques que o
  teste novo dá, sem uma conferência própria.
- `bun run validate` e `docs:coverage`, que ficam com o orquestrador.

## Para decidir

- As mensagens do próprio Proxmox (como `no space left`) aparecem em inglês,
  sem tradução.
