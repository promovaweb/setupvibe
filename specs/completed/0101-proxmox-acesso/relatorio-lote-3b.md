# Relatório do lote 3b: permissões efetivas na web

A web mostra as permissões efetivas de um usuário e de um token (AC-018), como a
TUI já fazia com a tecla `p`. Nenhum comando de escrita do Git e nada no ClickUp.

## O que a tela faz

- No detalhe de usuário e de token há a área "Permissões efetivas", com o campo
  "Caminho (opcional)", que sugere os caminhos do servidor, e o botão "Ver
  permissões efetivas". Grupo, papel e permissão não têm a área.
- Nada é lido antes do botão. O caminho vai ao Proxmox e não filtra a tela.
- O resultado traz cada caminho com os privilégios por área. "Alcance" diz o que
  vale só naquele caminho.
- Estados: caminho inválido (não chama a API), carregando, nada vale, nada vale no
  caminho, erro com nova tentativa e permissão negada (`Sys.Audit` em `/access`).
- Quando a lista é relida depois de uma mudança, a resposta aberta também é.

## Arquivos

Criados em `web/src/modules/proxmox/`:

- `AccessEffective.tsx`: a área, com o formulário e o resultado.
- `AccessParts.tsx`: `Part` e `PrivilegeFacts`, que saíram de `AccessDetail.tsx`
  para os dois arquivos usarem sem importação circular.

Alterados:

- No módulo: `AccessDetail.tsx`, `AccessSection.tsx`, `access.ts`,
  `access-messages.ts`, `AccessGrantForm.tsx` e `AccessRoleForm.tsx` (os dois
  últimos só no import).
- `web/src/lib/api.ts` (`proxmoxEffective`) e `web/src/lib/types.ts`
  (`ProxmoxEffectiveData`).
- `web/dev/preview.ts`, `resources/js/lib/mockup-shell.tsx`,
  `web/tests/harness.tsx` e `web/tests/modules/fixtures.ts`: a resposta da rota.
- `mockup/data/proxmox.ts`: só o comentário. O mockup calcula as permissões
  efetivas pelos usuários, papéis e permissões que já estavam ali.
- `AccessSection.stories.tsx`: a leitura nova e a variante `OpenToken`.
- `web/tests/redesign-routes.json`: a rota, os dois hashes e a nota.
- `web/tests/modules/proxmox-access.test.tsx`: quatro casos com
  `SPECSFY: SPEC-0101 AC-018`.
- `INTERFACE.md`: os componentes novos e a rota.

`mockup-shell.tsx`, `harness.tsx`, `fixtures.ts` e `INTERFACE.md` não estão na
lista do brief 3b, mas estão na do lote 3. Sem os três primeiros, o mockup e os
testes não respondem à rota.

`shared/parity.ts` não mudou: a linha de `proxmox access permissions` já registra a
rota, no mesmo formato das outras leituras.

## Verificações

RED antes do código: 19 pass, 4 fail (os quatro casos novos, por falta do botão e
do campo). Última execução de cada comando:

| Comando | Resultado |
| --- | --- |
| `bun test web/tests/modules/proxmox-access.test.tsx` | 23 pass, 0 fail |
| `bun test web/tests/modules` | 331 pass, 0 fail |
| `bun test` com os demais arquivos de `web/tests` | 476 pass, 0 fail |
| `bun test shared/tests/web-build.test.ts` | 4 pass, 0 fail |
| `bun test shared/tests/parity.test.ts` | 3 pass, 0 fail |
| `bun run typecheck` | saída 0 |

`web/tests` rodou em duas partes: 807 testes, os 803 do lote 3 mais os quatro novos.
Nenhum teste antigo precisou de nova expectativa.

## Revisão visual

`web/dev/preview.ts` na porta 4793 com Playwright, em 1440 e 390 px, tema noite, em
português e com movimento reduzido. Vinte capturas de estado em
`~/.cache/tmp/sv101-l3b/`: antes de pedir, usuário, `root@pam`, token com caminho,
carregando, nada vale, nada vale no caminho, caminho inválido, erro e permissão
negada. Sem rolagem horizontal da página nem do diálogo. Nenhum ajuste no código
saiu das capturas. O servidor foi encerrado pelo PID.

Em 390 px, o rótulo `Permissions` passa um pouco da coluna dele e entra no espaço
entre as colunas, sem tocar no valor.

## O que não foi conferido

- `bun run validate`, que fica com o orquestrador.
- Storybook e mockup no navegador: passaram só no typecheck e nos testes.
- Temas dia e terminal, e a interface em inglês.
- Um servidor Proxmox real.
- A releitura da resposta aberta depois de uma mudança não tem teste próprio.

## Desvio do processo

Alguns comandos rodaram em paralelo ou encadeados, embora o brief peça um por vez.

## Dúvida

`root@pam` tem todos os privilégios em todos os caminhos, e a lista repete os mesmos
em cada um, o que deixa o painel longo. Dá para juntar caminhos iguais, mas a TUI
também repete, e a mudança teria de valer nas duas.
