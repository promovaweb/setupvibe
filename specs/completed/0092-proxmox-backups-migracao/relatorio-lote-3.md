# Relatório do lote 3: web, mockup e Storybook

Tarefas T021 a T023 (testes) e T034 a T038 (código). Os caminhos partem de
`setupvibe/`. Nada foi feito em `shared/`, `docs/`, Git ou ClickUp.

## Resultado

As telas de backup, restauração e migração funcionam em `/proxmox` e no
detalhe da VM ou do contêiner. O teste novo tem 20 casos e passou cinco vezes
seguidas. `web/tests` passou inteiro, com 589 testes, e o typecheck saiu com 0.

## Arquivos

Criados:

- `web/src/modules/proxmox/`: `BackupList.tsx` (com `BackupDetail`),
  `BackupForm.tsx`, `BackupRestoreDialog.tsx`, `BackupRemoveDialog.tsx`,
  `BackupSection.tsx`, `MigrateDialog.tsx` e `RadioCards.tsx`.
- `web/src/components/proxmox/`: uma story por componente (`BackupList`,
  `BackupDetail`, `BackupForm`, `BackupRestoreDialog`, `BackupRemoveDialog`,
  `BackupSection`, `MigrateDialog`, `RadioCards`).
- `web/tests/modules/proxmox-backups.test.tsx`.

Alterados:

- Módulo: `model.ts`, `ProxmoxPage.tsx`, `GuestDetailPage.tsx` e as stories
  das duas páginas.
- Base: `web/src/lib/api.ts` (`proxmoxBackups`), `web/src/lib/types.ts`,
  `web/src/i18n/web-messages.ts` (pt-BR e inglês).
- Mockup e preview: `mockup/data/proxmox.ts`,
  `resources/js/lib/mockup-shell.tsx`, `resources/js/pages/proxmox.tsx`,
  `resources/js/pages/proxmox-guest.tsx`, `web/dev/preview.ts`.
- Testes e registro: `web/tests/harness.tsx`, `web/tests/modules/fixtures.ts`,
  `web/tests/redesign-routes.json`, `INTERFACE.md`.

## RED observado

Com os testes, a fixture, os tipos e a rota do harness prontos, e sem nenhum
componente, `proxmox-backups.test.tsx` deu **0 pass, 19 fail**. Todas as falhas
foram `Unable to find role=...` da tabela, da seção, da lista ou dos botões
novos. O vigésimo caso (tabela a 1024 px) nasceu da revisão visual, junto do
ajuste, e não teve RED próprio.

São 9 casos em AC-021, 6 em AC-022 e 5 em AC-023.

## Comandos

| Comando | Última execução |
| --- | --- |
| `bun test web/tests/modules/proxmox-backups.test.tsx`, 5 vezes | 20 pass, 0 fail em cada uma, sem oscilação |
| `bun test web/tests/modules` | 147 pass, 0 fail, 22 arquivos |
| `bun test web/tests` | 589 pass, 0 fail, 57 arquivos |
| `bun run typecheck` | exit 0 |

O número de `expect()` variou entre 78 e 79 porque `waitFor` repete a
comparação; o resultado foi igual.

## Revisão visual

Método: capturas com Playwright das stories (Storybook na porta 6106) e das
páginas dentro do shell (preview na 6107), com medição de rolagem horizontal.
Larguras de 1440, 1024 e 390 px, mais 1280 px no preview. Os dois servidores
foram encerrados pelo PID.

Estados vistos: carregando, sem backup, erro do servidor, protegido, volume
longo, tipo desconhecido, modo Desligar, Proxmox Backup Server, substituição,
discos locais, nó recusado, sem outro nó online, tarefa rodando e resultado do
backup. O tema claro foi visto a 1440 px, na página e no diálogo de apagar.

Ajustes feitos:

1. A tabela rolava para o lado abaixo de 1440 px e a coluna de ações cobria a
   Proteção. Abaixo de 90rem, guest e proteção passam para baixo do ID, e o
   armazenamento sai da tabela, porque já é o começo do volume e está no
   detalhe. Depois disso, nenhuma largura medida rola.
2. O formulário de backup é mais alto que o diálogo, e o foco inicial caía na
   área de rolagem, com duas linhas verdes. Agora vai para o primeiro campo.

## Testes antigos ajustados

Nenhum caso antigo foi alterado. Mudaram os registros de
`redesign-routes.json`: a rota nova, os hashes de `api.ts` e `types.ts` e a
nota da spec 0092.

## Escolhas a conferir

- **Backup protegido:** o botão Apagar fica desabilitado na lista e no
  detalhe, então o `BackupRemoveDialog` não abre. O motivo aparece por escrito
  no detalhe; na lista ficam o selo "protegido" e a dica do botão.
- **Restauração sem próximo ID:** se a leitura do ID livre falhar, a pessoa
  digita um. A web não envia a restauração sem ID.
- **Detalhe a 1024 px:** o painel abre abaixo da lista, como já acontece nos
  snapshots, e pode ficar fora da primeira tela.
- **Textos do servidor:** a recusa de um nó pelo Proxmox aparece em inglês,
  depois de uma frase traduzida. Os passos do plano também vêm em inglês.
- **`RadioCards`:** peça extraída do desenho do `CloneDialog`, que continua com
  a marcação própria.

## O que não foi conferido

- Nenhum Proxmox real foi usado.
- O mockup Inertia não foi aberto no navegador; passou no typecheck e nos
  testes de cobertura.
- O aviso "restaurado com o ID", com o link, e a execução da restauração e da
  migração foram exercidos só nos testes, sem captura.
- A frase de servidor com um nó só foi conferida em teste. A captura mostra a
  outra variante, "Nenhum outro nó do cluster está online agora".
- O inglês não foi visto em captura.
- O limite de 250 KB do pacote (`refine.test.tsx`, AC-033) lê
  `assets.gen.ts`, que só muda no build. Precisa ser conferido depois do
  `bun run validate`, que fica com o orquestrador, como o
  `bun run screenshots`.

## Revisão do orquestrador

Lote aceito em 25/12/2026. Rodei `bun run typecheck` (sem erros) e a pasta
`web/tests` inteira: 589 passando, 0 falhas. O limite de 250 KB do pacote é
conferido pelo `bun run validate` no fechamento da spec. As escolhas listadas
ficam como estão.
