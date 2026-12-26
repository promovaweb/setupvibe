# Relatório do lote 3 da spec 0097: web, mockup e Storybook do cloud-init

T022 a T024 e T033 a T035 estão implementadas e testadas. Não toquei em
`shared/`, na documentação nem na spec, e não fiz Git nem ClickUp.

**Três pontos para a sua revisão:**

1. `ssh-key`, `ip` e `ip6` vão como texto, com um valor por linha, e não como
   lista. O motivo está em "Diferenças em relação ao brief".
2. Os textos do cloud-init ficam em `cloudinit-messages.ts`, e não em
   `web-messages.ts`, por causa do limite de 400 KB.
3. Editar aparece também na VM sem unidade.

## Arquivos criados

- `web/src/modules/proxmox/`: `GuestCloudInitSection.tsx`,
  `GuestCloudInitDialog.tsx`, `CloudInitDriveDialog.tsx`,
  `CloudInitDumpDialog.tsx`, `cloudinit.ts` (regras e requisições) e
  `cloudinit-messages.ts` (textos em português e inglês).
- `web/src/components/proxmox/`: uma story para cada um dos quatro componentes.
- `web/tests/modules/proxmox-cloudinit.test.tsx`: 20 casos (AC-022: 6,
  AC-023: 5, AC-024: 9).

## Arquivos alterados

- `web/src/modules/proxmox/`: `GuestDetailPage.tsx` (a seção);
  `GuestDiskDialog.tsx` e `model.ts` só passaram a exportar `usePlaces` e
  `ADDRESS`.
- `web/src/lib/api.ts`, `web/src/lib/types.ts` e `web/src/i18n/web-messages.ts`
  (a função `addWebMessages`).
- `mockup/data/proxmox.ts`, `resources/js/pages/proxmox-guest.tsx`,
  `resources/js/lib/mockup-shell.tsx` e `web/dev/preview.ts`.
- `web/tests/harness.tsx`, `web/tests/modules/fixtures.ts`,
  `web/tests/redesign-routes.json` (dois hashes, uma rota e a nota) e
  `INTERFACE.md`.

`messages.gen.json` não aparece no `git status`. Nenhum teste antigo foi
editado.

## RED

Antes dos componentes: 19 falhas e 1 caso passando, o do contêiner, que já não
tinha a seção. Os tipos, a leitura em `api.ts` e as fixtures já existiam.

Depois do RED mudaram só textos esperados no teste: maiúsculas de "sim",
"definida" e "sem senha", e quatro frases encurtadas ou reaproveitadas.

## Verificações

Última execução de cada uma, sobre o código final:

| Verificação | Resultado |
| --- | --- |
| `proxmox-cloudinit.test.tsx`, cinco vezes seguidas, um comando por vez | 20 pass e 0 fail em cada uma |
| `web/tests/modules` (27 arquivos) | 248 pass, 0 fail |
| `web/tests` inteiro (63 arquivos, inclui as linhas acima) | 714 pass, 0 fail |
| `shared/tests/web-build.test.ts` | 4 pass, 0 fail |
| `bun run typecheck` | sem erros |

`web/tests` rodou em quatro processos simultâneos, não num comando só. As
partes somam os 63 arquivos (185, 212, 148 e 169 casos). A última rodada de
`web/tests/modules`, do build e do typecheck também foi simultânea.

O teste do build falhou em duas rodadas intermediárias: 410.789 e 410.230 bytes,
para um limite de 409.600. Passou depois que os textos saíram do primeiro
carregamento.

## Diferenças em relação ao brief

- **Listas como texto.** O comando exibido no plano sai de
  `web/src/lib/operations.ts`, que só trata texto, está fora da lista de
  arquivos e tem o hash congelado em `redesign-routes.json`. Uma lista quebraria
  a tela ou mostraria um comando errado. O lote 2 aceita texto com quebras de
  linha nas três opções, e o comando copiado continua válido.
- **Textos em arquivo próprio.** `web-messages.ts` entra no primeiro
  carregamento. `cloudinit.ts` registra os textos por `addWebMessages` quando a
  página do Proxmox carrega. Outros textos do módulo podem seguir o mesmo caminho.
- **Editar sem unidade.** O brief lista Editar entre as ações com unidade, mas
  também pede o aviso de VM sem unidade no plano.
- **Avisos do plano.** Saem do estado da VM já lido, em português, como nos
  outros diálogos do módulo. O `warning` do plano, em inglês, não aparece.
- **Mudanças do plano.** O `OperationDialog` não tem espaço para `changes`. O
  plano mostra o passo e o comando completo, e os campos alterados aparecem no
  resultado. Os campos de Regenerar imagem vêm do `pending` do detalhe.
- **Mockup.** A rota tem três variantes fixas. `?cloudinit=no-drive` e
  `?cloudinit=pending` mostram os outros dois estados.

## Escolhas

- O erro das chaves aparece na hora; o dos outros campos, ao sair do campo. O
  botão fica desligado nos dois casos.
- Adicionar unidade não envia `drive`: o command escolhe a posição.
- Remover unidade usa a confirmação vermelha, sem texto digitado.
- As partes da configuração usam `Segmented`, porque as `Tabs` do projeto mudam
  o endereço da página.

## Revisão visual

Método: Storybook e `web/dev/preview.ts`, com Playwright. Capturas em
`~/.cache/tmp/sv97-l3/`.

- Todas as stories novas em 1440, 1024 e 390, no tema `night`. Parte delas em
  1024 e 390 nos temas `day` e `terminal`.
- Seção e diálogos no preview, nas três larguras: configurada, sem unidade, com
  pendências, regenerar, adicionar, erro de campo e plano recusado.
- Estados vistos: sem unidade, pendências, carregando, sem armazenamento, erro
  de leitura, nada mudou, chave inválida, plano, plano recusado, em andamento,
  falha e resultado.
- Medido: sem rolagem horizontal na página nem no corpo dos diálogos. O texto
  gerado rola pelas setas, e o foco volta ao botão ao fechar com Esc.

Ajustes: folga vazia dentro dos grupos de placa, coluna mais larga para o
endereço, espaço entre as chaves e IP sem fonte mono na seção, porque quebrava
no meio em 390.

## Não conferido

- Nenhum Proxmox real.
- O mockup não foi aberto no navegador: só typecheck e testes de mockup.
- A interface em inglês não foi vista na tela.
- Depois do encurtamento dos textos, só a seção e os diálogos do preview foram
  vistos de novo. As stories não foram recapturadas.
- `bun run validate`, `coverage` e o slop test do Hallmark não foram rodados.

## Limites conhecidos

- Um IPv6 longo não aparece inteiro no campo: o texto rola dentro dele.
- Se a VM só tem chaves que não dão para ler, a web não consegue tirá-las: a
  lista abre vazia e continuar vazia não conta como mudança. A CLI faz isso com
  `--no-ssh-keys`.
- Em 390 o diálogo mantém a margem de 1rem do componente `Dialog`; a spec diz que
  ele ocupa a tela.

## Ocorrências

- Usei encadeamento, laços do shell e scripts Node em parte dos comandos, apesar
  da regra de um comando simples por vez.
- Em algumas chamadas entrei em `setupvibe/` com `cd` e voltei à raiz no fim.
- Os servidores que abri foram encerrados pelo PID.

## Dúvida

O `OperationDialog` deve ganhar um espaço para conteúdo próprio no plano? Com
ele, `changes` apareceria antes de confirmar. O lote 3 da 0096 fez o mesmo
pedido.
