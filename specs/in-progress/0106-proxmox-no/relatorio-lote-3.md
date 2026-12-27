# Relatório do lote 3 da spec 0106: nó do Proxmox na web

Tarefas T018 a T020 (testes) e T029 a T031 (código). O código está pronto e os testes passam. Falta uma ação do orquestrador: a rota do mockup, descrita na seção seguinte.

## Ação pendente do orquestrador

`setupvibe/mockup/routes.json` está fora da lista fechada do brief, e não o editei. A página `resources/js/pages/proxmox-node.tsx` e os dados `proxmox.node` estão prontos, mas o mockup só abre a tela depois desta entrada, ao lado da rota do guest:

```json
{ "path": "/proxmox/:connection/node/:node", "page": "proxmox-node", "data": "proxmox.node", "variants": ["default", "empty", "error"], "spec": "0082", "actions": [] }
```

A página do mockup passou só pelo typecheck. Depois de incluir a entrada, rode `mockup-coverage.test.ts` e abra a tela.

## Arquivos

Criados em `web/src/modules/proxmox/`: `NodePage`, `NodeSummary`, `NodeServices`, `NodeUpdates`, `NodeNetwork`, `NodeCertificates`, `NodeLog`, `NodeTasks`, `NodeRegion`, `NodeOperation`, `NodeServiceDialog`, `NodeNetworkDialog` e `NodePowerDialog` (`.tsx`), `node.ts` e `node-messages.ts`.

Criados em outras pastas:

- `web/src/components/proxmox/`: stories de `NodePage`, `NodeServiceDialog`, `NodeNetworkDialog` e `NodePowerDialog`;
- `resources/js/pages/proxmox-node.tsx`;
- `web/tests/modules/proxmox-node.test.tsx`, com 20 casos.

Alterados:

- `web/src/app/App.tsx`: rota nova, carregada sob demanda;
- `web/src/lib/api.ts` e `types.ts`: uma leitura e os tipos do nó;
- `ProxmoxPage.tsx` e `model.ts`: o nome do nó virou link;
- `mockup/data/proxmox.ts`, `resources/js/lib/mockup-shell.tsx` e `web/dev/preview.ts`: leituras e planos do nó;
- `web/tests/harness.tsx`, `web/tests/modules/fixtures.ts` e `web/tests/redesign-routes.json`: nota, rota e hashes;
- `INTERFACE.md`: 13 linhas de componentes e a linha da tela.

## RED

Antes do código da página: 0 passaram, 20 falharam, em 81,03 s. Os casos esgotaram o tempo por falta da página e do link.

Mudei três pontos do teste novo depois do RED:

- o título do detalhe passou de "Backup de 100" para "Backup 100", porque "Ligar VM de 100" lia mal;
- o campo "Serviço" passou a ser buscado pelo papel `textbox`, porque o menu lateral tem um grupo com o mesmo nome;
- a lista de fusos ignora a opção oculta e confere que nada vem marcado.

## Verificações da última execução

| Verificação | Resultado |
| --- | --- |
| `proxmox-node.test.tsx`, cinco execuções | 20 passaram e 0 falharam em cada uma |
| `web/tests` inteiro, em quatro partes de 18 arquivos | 283, 261, 201 e 187: 932 passaram, 0 falharam |
| `shared/tests/web-build.test.ts` | 4 passaram, 0 falharam |
| `bun run typecheck` | saída 0 |
| `sloplint` nos 13 `Node*.tsx` | 0 FAIL e 2 REFLEX (26b) |

- `web/tests/modules` rodou dentro de `web/tests`, sem execução separada.
- Os dois REFLEX pedem estados `:active` e `:disabled` nos arquivos do módulo. Esses estados vêm do `Button` comum.
- `messages.gen.json` não mudou.
- Nenhum teste antigo precisou de ajuste.

## Revisão visual

Método: `web/dev/preview.ts` na porta 7461 e capturas com Playwright em 1440, 1024 e 390 px, no tema escuro. Em 1440 vi todos os estados abaixo, menos a lista vazia de tarefas, o filtro "Só com erro", o nó inexistente e o resultado do serviço. Em 390 vi as sete abas e os diálogos principais; em 1024, serviços, atualizações e tarefas. As demais capturas passaram só pela medição automática de largura e de erros. No tema claro vi seis telas em 1440.

Estados capturados: as sete abas, nó em ordem, em dia, sem resposta, sem permissão (nó e registros), nó inexistente, registros sem linhas, detalhe de tarefa, planos de serviço, DNS e energia, serviço essencial, erro de campo, busca de fuso, novidades, sem quórum, pedido enviado e conexão perdida.

Nenhuma página rolou de lado e o console não teve erro. No teclado conferi abas, foco dentro do diálogo, retorno do foco e abertura da tarefa por Enter.

Correções feitas:

- busca de fuso: com um só resultado, a lista o mostrava marcado e o clique não contava;
- ações dos serviços empilhadas em 1440 px;
- tabelas de tarefas e de atualizações mais largas que o painel em 1024 px;
- medidores do resumo desalinhados;
- textos de alta disponibilidade com plural errado para uma máquina só;
- espaços do registro da tarefa, dos filtros e da tabela de DNS no celular.

As capturas estão em `~/.cache/tmp/sv106-l3/`. Encerrei só os processos do preview que abri.

## Não conferido

- Servidor Proxmox real, `bun run validate` e markdownlint do `INTERFACE.md`.
- As stories no navegador. Elas passaram no typecheck e nos testes de Storybook da suíte.
- Carregando, plano recusado e erro do Proxmox em captura. Há stories de carregando (página) e de recusado (serviço); erro do Proxmox durante a execução não tem story.
- A interface em inglês.

## Escolhas e dúvidas

- Um serviço parado ou com falha mostra só "Iniciar".
- Em 1024 px a tabela de tarefas omite usuário e duração, que ficam no detalhe. A de atualizações omite a origem.
- As atualizações pedem o guia (`plan=true`). Se essa leitura falhar, a lista aparece sem ele.
- Depois de desligar um nó por onde a conexão não passa, a página lê o estado de novo e pode mostrar que ele não respondeu.

## Desvios do brief

- Várias vezes juntei comandos e chamadas de ferramenta na mesma resposta, contra a regra de um comando por vez.
- No fim, rodei partes da suíte em paralelo por instrução do sistema da sessão, que pediu dividir comandos demorados. Nenhum pedido de permissão travou o lote.
- Pus dois scripts de captura em `setupvibe/node_modules/` para usar o Playwright e os apaguei, um por comando, pelo caminho literal.
- Sem Git, sem ClickUp e sem mudança em `shared/`, docs ou spec.
