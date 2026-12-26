# Relatório do lote 3 da spec 0095

Imagens, discos e placas do Proxmox na web (T025 a T028, T038 a T040). Sem
Git e sem ClickUp. A spec, `shared/` e os documentos fora de `INTERFACE.md`
não foram editados.

## Entregue

- **Imagens em `/proxmox`**, por servidor, depois do armazenamento: lista,
  Baixar imagem (URL ou catálogo) e Apagar com o volume digitado.
- **Discos no detalhe**: adicionar, remover (o volume fica como disco sem
  uso), apagar com o ID digitado e apagar disco sem uso.
- **Placas no detalhe**: adicionar, editar (envia só o que mudou) e remover.

## Arquivos

Criados em `web/src/modules/proxmox/`: `ImageSection.tsx`,
`ImageDownloadDialog.tsx`, `ImageRemoveDialog.tsx`, `GuestDiskDialog.tsx`,
`GuestNicDialog.tsx` e `useNodeRead.ts` (extraído do `GuestCreateForm`).
Criados também as cinco stories de mesmo nome em
`web/src/components/proxmox/` e o teste
`web/tests/modules/proxmox-hardware.test.tsx`.

Alterados:

- `web/src/modules/proxmox/`: `model.ts`, `RadioCards.tsx` (opção
  desabilitada, lista que rola, nome), `GuestCreateForm.tsx`,
  `GuestDetailPage.tsx` e `ProxmoxPage.tsx`.
- `web/src/lib/api.ts`, `web/src/lib/types.ts` e
  `web/src/i18n/web-messages.ts`.
- `web/src/i18n/messages.gen.json`: gerado pelo teste do build, sem edição à
  mão. Precisa entrar no commit junto com os textos.
- Stories de `ProxmoxPage`, `GuestDetailPage` e `RadioCards`.
- `web/tests/`: `harness.tsx`, `modules/fixtures.ts` e
  `redesign-routes.json` (rota `image-catalog` e os hashes de `api.ts` e
  `types.ts`).
- `mockup/data/proxmox.ts`, `resources/js/lib/mockup-shell.tsx`,
  `resources/js/pages/proxmox.tsx`, `resources/js/pages/proxmox-guest.tsx`,
  `web/dev/preview.ts` e `INTERFACE.md`.

## RED

Antes do código dos componentes: 0 passaram e 20 falharam, de 20 testes. Os
tipos, a função da API e as fixtures já existiam nesse momento. Depois, um
caso do AC-027 foi dividido em dois, porque usava um `unmount` que o harness
não tem. O arquivo ficou com 21 casos: AC-025 com 6, AC-026 com 3, AC-027 com
7 e AC-028 com 5.

## Verificações

Última execução de cada comando, com o código final:

| Comando | Resultado |
| --- | --- |
| `proxmox-hardware.test.tsx`, cinco vezes seguidas | 21 passaram, 0 falharam, em todas |
| `web/tests/modules` | 208 passaram, 0 falharam |
| `web/tests` | 664 passaram, 0 falharam |
| `shared/tests/web-build.test.ts` | 4 passaram, 0 falharam |
| `bun run typecheck` | sem erros |

Duas falhas apareceram no caminho:

- **Teste do build:** reprovou os textos que terminavam em `https://.`, lidos
  como endereço externo. Os textos foram reescritos.
- **AC-008 do Doctor:** estourou o tempo (10 s) em uma das execuções de
  `web/tests/modules`. Passou na repetição, na suíte `web/tests` e sozinho.
  Este lote não altera o Doctor. A causa não foi investigada; a carga da
  máquina estava perto de 9 pouco depois.

## Testes antigos ajustados

- `proxmox-lifecycle.test.tsx` (três buscas) e `proxmox-create.test.tsx`
  (duas buscas): Remover e Editar agora são procurados na região Ações,
  porque as placas têm botões com os mesmos nomes.
- `proxmox-create.test.tsx`, AC-025 de outro nó: a contagem de leituras de
  imagens considera só as do formulário, que levam `kind`. A seção Imagens lê
  a lista inteira.

## Revisão visual

Storybook na porta 6097 e `web/dev/preview.ts` na 6098, os dois encerrados
pelo PID. As capturas estão em `~/.cache/tmp/sv95-l3/`.

- **Tema night, em 1440, 1024 e 390 px:** todas as stories novas, o detalhe
  com discos e placas e a página do Proxmox. Cobre carregando, vazio, erro,
  catálogo vazio, plano, tarefa em andamento, falha e resultado.
- **Temas day e terminal, nas três larguras:** seis telas representativas.
- **Estouro horizontal:** nenhum na página nem nos diálogos.
- **Teclado, na página real:** o foco fica preso no diálogo e o Esc fecha.

Ajustes feitos:

- As ações de cada disco e placa ficam sempre abaixo dos dados. Antes, o
  lugar mudava de uma linha para outra.
- O campo da bridge ficou mais largo, porque cortava o endereço.
- "Com firewall" e "Gateway" saíram da fonte mono.
- O formulário aberto no Catálogo põe o foco no nó.

O ajuste da fonte e os textos reescritos vieram depois das capturas. A fonte
foi conferida pelo estilo calculado na página; os textos, só pelos testes.

## O que não foi conferido

- Nenhum servidor Proxmox real foi usado.
- As telas do mockup (Inertia) passaram no typecheck, mas não foram abertas.
- Campo inválido foi conferido nos testes, sem captura.
- As capturas são em português. O inglês não foi visto na tela.
- `bun run validate` ficou com o orquestrador.

## Pontos para o orquestrador

1. **Foco ao fechar diálogo.** O foco não volta ao botão que abriu. A causa
   aparente está em `web/src/components/ui/dialog.tsx`: `close()` roda no
   `useEffect`, depois que o elemento saiu da página. Vale para todos os
   diálogos que usam esse componente, então não alterei aqui. Sugiro uma
   correção separada, com teste em navegador.
2. **Disco de boot.** A API não informa a ordem de boot. A tela esconde
   Remover no primeiro que existir entre `scsi0`, `virtio0`, `sata0` e `ide0`.
   Numa VM com outra ordem, o botão pode aparecer no disco de boot, e a recusa
   vem do comando. Expor a ordem no detalhe resolve.
3. **Gateway de contêiner.** `nic set` não tem como tirar só o gateway. A tela
   explica que ele sai com DHCP.
4. **Textos antigos.** `pve.cr.noIso` e `pve.cr.noTemplateBody` ainda mandam
   baixar pelo Proxmox. Podem citar Baixar imagem.
5. **Permissões do token.** A ajuda não cita `Datastore.AllocateTemplate` nem
   `Sys.AccessNetwork`, que o download pode exigir. Não confirmei isso num
   servidor.
