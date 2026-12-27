# Relatório do lote 3: Proxmox "Acesso" na web

Tarefas T018, T019, T020, T029, T030 e T031 (AC-018, AC-019 e AC-020), com o
mockup e o Storybook. Nenhum comando de escrita do Git e nada no ClickUp.

## Arquivos

Criados em `web/src/modules/proxmox/`:

- `access.ts`: abas, leituras, regras dos campos, comandos, planos e tradução dos avisos do serviço.
- `access-messages.ts`: textos `pve.ac.*` em pt-BR e en, carregados com a página do Proxmox.
- `AccessSection.tsx`, `AccessList.tsx`, `AccessDetail.tsx`: abas, listas e detalhe.
- `AccessDialog.tsx`, `AccessForm.tsx`, `AccessUserForm.tsx`, `AccessTokenForm.tsx`, `AccessRoleForm.tsx` (grupo e papel), `AccessGrantForm.tsx`: formulários.
- `AccessOperation.tsx`, `AccessRemoveDialog.tsx`: plano, confirmação, resultado, segredo do token e remoção.
- `ToggleList.tsx`: saiu de `StorageDialog.tsx`, para servir também a grupos e privilégios.

Criados fora dali: `web/tests/modules/proxmox-access.test.tsx` e as stories
`AccessSection`, `AccessDialog` e `AccessRemoveDialog` em `web/src/components/proxmox/`.

Alterados: `ProxmoxPage.tsx` (seção depois dos armazenamentos),
`StorageDialog.tsx`, `StorageOperation.tsx` (props opcionais `words`, `result`,
`next` e `once`), `web/src/lib/api.ts`, `web/src/lib/types.ts`,
`web/dev/preview.ts`, `web/tests/harness.tsx`, `web/tests/modules/fixtures.ts`,
`web/tests/redesign-routes.json`, `web/tests/pin-wording.test.tsx` (só a linha 15),
`mockup/data/proxmox.ts`, `resources/js/lib/mockup-shell.tsx`,
`resources/js/pages/proxmox.tsx` (comentário) e `INTERFACE.md`.

## RED

Antes de qualquer componente: 0 pass, 19 fail em `proxmox-access.test.tsx`, por
falta da região "Acesso" e do painel de detalhe.

Depois da implementação, duas asserções desse teste novo foram ajustadas. Elas
procuravam `Datastore.AllocateSpace` como texto corrido; a tela agrupa os
privilégios por área (`Datastore` e, ao lado, `AllocateSpace` e `Audit`), e o
teste passou a conferir a linha da área.

## Verificações (última execução)

| Comando | Resultado |
| --- | --- |
| `bun test web/tests/modules/proxmox-access.test.tsx`, cinco vezes seguidas | 19 pass, 0 fail em cada uma, sem oscilação |
| `bun test web/tests/modules` | 327 pass, 0 fail |
| `bun test web/tests` | 803 pass, 0 fail |
| `bun test shared/tests/web-build.test.ts` | 4 pass, 0 fail |
| `bun run typecheck` | saída 0 |

`web/src/i18n/messages.gen.json` não mudou.

## Revisão visual

Método: `web/dev/preview.ts` na porta 4791 com Playwright, em 1440, 1024 e 390 px,
tema noite, em português e com movimento reduzido. 30 capturas por largura em
`~/.cache/tmp/sv101-l3/`.

Estados vistos: as cinco listas, seis detalhes, carregando, vazio, erro,
permissão negada, lista parcial, usuário desligado, validade vencida, erro de
campo, plano, plano recusado (papel em uso), próprio acesso, resultado e segredo
do token. Nenhuma largura teve rolagem horizontal da página ou do diálogo.

Ajustes feitos depois das capturas:

- erro e carregamento ganharam a margem do painel (o erro encostava na borda);
- a sobra de largura foi para Nome, Membros e Comentário, porque o e-mail quebrava no meio;
- abaixo de 90rem, Usuários junta estado e validade e deixa a contagem de tokens
  no detalhe; Permissões não repete caminho e papel, que já estão no ID;
- contagens com palavras saíram da fonte mono;
- os avisos de um plano ficam numa caixa só, e não em três.

Depois do último ajuste, que tocou só `AccessList.tsx`, refiz as capturas de
Usuários (1440 e 1024) e de Permissões (1440).

O console do preview mostra 404 em `/api/v1/migration`, rota que ele não simula e
que não é deste lote.

## Testes antigos ajustados

Nenhum teste antigo precisou de nova expectativa. Mudaram o registro congelado
`redesign-routes.json` (rotas e hashes) e a linha 15 de `pin-wording.test.tsx`.

## Escolhas registradas

- Editar uma permissão muda só o "Propagar": caminho, papel e quem recebe são a
  identidade dela no Proxmox.
- Em Dar permissão, a lista de tokens traz só os de privilégios separados, porque
  a permissão não tem efeito nos outros.
- A senha sai do estado do formulário no envio e espera a confirmação numa ref do
  diálogo; se o formulário volta, ela é pedida de novo.
- A nota `pveum passwd` aparece nos realms `pve` e `pam`; nos demais, a tela diz
  que a senha é trocada no servidor do realm.
- Os avisos do serviço vêm em inglês e são traduzidos por padrão de frase em
  `access.ts`. Se a frase mudar em `shared/proxmox/access.ts`, a tela mostra o
  original em inglês.

## O que não foi conferido

- `bun run validate`, que fica com o orquestrador.
- Storybook e mockup abertos no navegador: as stories e o mockup passaram na
  checagem de tipos e nos testes de `web/tests`, sem captura.
- Temas dia e terminal, e a interface em inglês.
- Captura de "nada mudou", "enviando", falha do Proxmox e "Guardar como conexão"
  concluído: cobertos só pelos testes.
- Um servidor Proxmox real.

## Desvios do processo

- Parte dos comandos foi encadeada ou rodada em paralelo, inclusive um laço para
  as cinco execuções do teste, embora o brief peça um comando simples por vez.
- O script de captura ficou temporariamente em `setupvibe/node_modules/`, para
  resolver o Playwright, e foi apagado. Os previews foram encerrados pelo PID.

Nenhum campo faltou na API.
