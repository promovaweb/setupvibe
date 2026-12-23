# Brief do lote 2 da spec 0089: seleção de stacks e mapa na web e na TUI

Você é um subagente. O orquestrador (terminal `t4gh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`. Não troque o diretório da sessão.
  Rode os comandos do SetupVibe em subshell: `(cd setupvibe && <comando>)`.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo ou pasta:
  `(cd setupvibe && timeout 300 bun test <arquivo ou pasta> < /dev/null)`.
- `bun run validate`, `bun run screenshots` e o commit ficam com o
  orquestrador. Rode `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- **Não faça adoção, gravação, deploy nem remoção reais nesta máquina**: há
  stacks de produção (n8n-v3, postgres e redis) e o `service.db` real. Testes
  usam os fakes. Leituras reais (`docker stack candidates`, `docker stack
  graph`) com a pasta de dados isolada podem, para ver dados de verdade.
- Não copie valores de segredo para mockup, fixtures, stories ou relatório:
  nos dados falsos, use valores como `troque-esta-chave`.
- Toda cor da TUI vem dos tokens e slots ANSI existentes; siga `TUI.md` na
  raiz do Hub.
- A web segue `setupvibe/web/src/components/` (ui, data, operation, state,
  shell), Switch no lugar de checkbox, largura fluida, formulário em página
  própria. Textos pelo i18n existente (pt-BR e en). Nenhuma dependência
  nova: o mapa é SVG próprio.

## O que já existe (lote 1, aceito)

Leia `setupvibe/specs/in-progress/0089-swarm-stacks-fonte/relatorio-lote-1.md`:
formatos de `source`, candidatos, plano de adoção, mapa (`nodes`, `edges`,
`diff`), erro de conflito com `currentSha256`, rotas e commands novos, e o
que o lote 1 deixou quebrado na web e na TUI por causa da retirada do export.

## Leia antes

1. `setupvibe/specs/in-progress/0089-swarm-stacks-fonte/spec.md`: AC-001 a
   AC-016, seção 10 inteira e as tarefas T024 a T029.
2. `setupvibe/AGENTS.md`, `setupvibe/V2.md`, `TUI.md` na raiz do Hub.
3. Telas da 0088: `setupvibe/web/src/modules/docker/` (`StacksPage.tsx`,
   `StackEditorPage.tsx`, `stack-dialogs.tsx`, `collections.tsx`,
   `DockerPage.tsx`), `web/src/components/data/code-editor.tsx`,
   `web/src/app/App.tsx`, `web/src/app/modules.ts`, `web/src/lib/api.ts`,
   `web/src/lib/types.ts`, `web/src/i18n/web-messages.ts`,
   `web/src/components/operation/`, o mockup (`setupvibe/mockup/`),
   `shared/tui/docker.ts`, `shared/tui/docker-stacks.ts`,
   `shared/tui/i18n.ts`, `shared/parity.ts` e os testes
   `web/tests/modules/docker*.test.tsx`, `shared/tests/tui-docker.test.ts`,
   `parity`, `mockup-coverage`, `storybook-*`, `web/tests/redesign-routes.json`.
   Veja como o lote 2 da 0088 fez (`specs/completed/0088-swarm-stacks/relatorio-lote-2.md`).

## Tarefas deste lote

1. **Retirada do export na interface**: tire o botão "Gerar YAML a partir dos
   serviços", o aviso de YAML reconstruído, a tecla `g` da TUI e as chamadas à
   rota `/export`. Stack sem fonte: detalhe só leitura com o aviso "Sem
   arquivo fonte" e o botão Selecionar arquivo fonte (leva à seleção com a
   stack já marcada); Editar e Deploy desabilitados com o motivo.
2. **T024, T025, T026 (web)**: tela `/docker/stacks/fontes`,
   `StackSourcesPage.tsx`, conforme a seção 10 (Telas, Fluxo, Formulários,
   Composição, Estados, Contrato CRUD): DataGrid com ID, serviços, réplicas,
   situação e o Switch Gerir; linha expandida com candidatos em rádio e
   Outro caminho; barra "Salvar seleção" que abre o plano com adoções e
   liberações e roda as operações `adopt stack` e `release stack` em
   sequência com progresso por linha; botão "Selecionar stacks do servidor"
   na coleção Stacks e no detalhe. Breadcrumb
   `SetupVibe › Docker › Stacks › Selecionar`.
3. **T027 (web)**: rota `/docker/stacks/:name/mapa` com `StackMapPage.tsx` e o
   componente novo `web/src/components/data/stack-graph.tsx` (SVG em
   camadas: portas à esquerda, serviços no centro, redes, volumes, segredos e
   configs à direita; arestas; externos tracejados; selos de diferença;
   legenda; zoom Aproximar, Afastar e Ajustar; nós focáveis com
   `role="button"` e `aria-label`; Enter ou clique abre o painel do serviço
   com tarefas e o link para `/docker/logs/service/:id`). O detalhe ganha as
   abas Serviços, Mapa e Arquivo fonte. Tabela de diferenças abaixo do mapa.
4. **T028 (web)**: detalhe mostra caminho, sha256 curto, origem, data da
   adoção, último deploy e "arquivo mudou desde o último deploy"; o editor
   carrega de `GET /stacks/:name/source`, manda `baseSha256` no `PUT` e, no
   409, mostra o aviso com Recarregar o arquivo e Copiar o meu texto.
5. **T029 (TUI)**: na coleção Stacks, `f` abre "Selecionar stacks" (lista
   com seleção múltipla por espaço, Enter mostra os candidatos e permite
   digitar outro caminho, `s` salva com plano, confirmação, progresso e
   resultado pelos commands `docker stack adopt` e `release`); no detalhe,
   `m` alterna o painel Mapa (caixas de serviço com réplicas e estado com
   símbolo, cor e palavra, ligadas aos recursos, e a lista de diferenças),
   em `shared/tui/docker-stack-map.ts` (novo); `e` edita o arquivo fonte
   (temporário `0600`, editor do terminal, `docker stack save` com
   `--base-sha256`; conflito oferece recarregar). Barra de teclas e i18n.
6. **Paridade** (`shared/parity.ts`): teclas da TUI para `stack candidates`,
   `stack graph`, `adopt stack`, `release stack`; ajuste os testes que
   contam ações.
7. **Testes**: `web/tests/modules/docker-stack-map.test.tsx` (novo: mapa com
   nós, arestas, externos, diferenças, foco e painel), casos novos em
   `web/tests/modules/docker-stacks.test.tsx` (seleção: Switch, candidatos,
   outro caminho, plano, liberação; sem fonte; conflito no editor) e em
   `shared/tests/tui-docker.test.ts`. Cumpra `mockup-coverage`,
   `storybook-coverage` e `storybook-render` (rotas do mockup com dados
   falsos de n8n-v3, postgres e redis com caminhos em `~/stacks-internos/`,
   uma stack com diferenças e uma sem fonte; story do `stack-graph`).
   Atualize hashes congelados de `redesign-routes.json`/`views-deps.json`
   com a nota da spec 0089. Regere os quadros da TUI que mudarem pelo
   script do repositório e liste-os.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/parity.ts`
- `setupvibe/shared/tui/docker.ts`, `setupvibe/shared/tui/docker-stacks.ts`,
  `setupvibe/shared/tui/docker-stack-map.ts` (novo), `setupvibe/shared/tui/i18n.ts`
- `setupvibe/web/src/modules/docker/` (inclusive `StackSourcesPage.tsx` e
  `StackMapPage.tsx` novos)
- `setupvibe/web/src/components/data/stack-graph.tsx` (novo) e a story ao lado
- `setupvibe/web/src/app/App.tsx`, `web/src/app/modules.ts`,
  `web/src/lib/api.ts`, `web/src/lib/types.ts`, `web/src/lib/icons.ts`, o
  i18n da web e os arquivos do mockup que os testes pedirem
- `setupvibe/scripts/screenshot-capture.ts`, só se as fixtures das capturas
  precisarem dos campos novos
- os testes citados e os de paridade, rotas e quadros que quebrarem (liste
  cada ajuste no relatório)
- o relatório

Não toque em `shared/commands/`, `shared/service/`, `shared/mcp/`,
`shared/docker/`, `migrations/`, docs, inventários nem na spec. Se faltar um
campo na API, pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && timeout 300 bun test shared/tests/tui-docker.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/parity.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test web/tests/modules < /dev/null)
(cd setupvibe && timeout 300 bun test web/tests/mockup-coverage.test.ts web/tests/storybook-coverage.test.ts web/tests/storybook-render.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com `timeout ... < /dev/null`, os testes de
`service-api-parity*`, `tui-*` e dos quadros da TUI.

## Revisão visual

Confira bordas, espaçamentos, margens, padding e tipografia na TUI (tamanhos
de referência) e na web (1440, 1024 e 390 px, temas terminal, night e day),
nos estados carregando, vazio, sem candidatos, sem fonte, conflito, erro e
sem permissão, e o mapa com 1 e com 4 serviços. Registre método e ajustes.

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0089-swarm-stacks-fonte/relatorio-lote-2.md`
com arquivos alterados, comandos e resultados, testes ajustados e o motivo,
a revisão visual e as pendências. Ao terminar:

```bash
hc send t4gh 'Lote 2 da 0089 pronto: <resumo de uma linha>. Relatório em setupvibe/specs/in-progress/0089-swarm-stacks-fonte/relatorio-lote-2.md'
```
