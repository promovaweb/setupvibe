# Relatório do Lote 2 — Spec 0089 (`0089-swarm-stacks-fonte`, T024 a T029)

## Resumo

Entregues a retirada completa do fluxo de geração/export de YAML na interface
(web e TUI) e as novas telas e fluxos da spec 0089:

- **Seleção de stacks do servidor (web, T024–T026)**: `/docker/stacks/fontes`
  (`StackSourcesPage.tsx`) com `DataGrid` de largura total (`ID`, `Serviços`,
  `Réplicas`, `Situação` e `Switch` `Gerir`), candidatos ranqueados em rádio
  em 2 colunas (1 coluna em telas estreitas), campo `Outro caminho` com
  validação, ação independente `Deixar de gerir` com confirmação e barra fixa
  `Salvar seleção` que abre o plano e executa `adopt stack` e `release stack`
  em sequência com progresso por linha.
- **Mapa visual da stack (web, T027)**: `/docker/stacks/:name/mapa`
  (`StackMapPage.tsx`) e o componente SVG próprio sem dependências
  `web/src/components/data/stack-graph.tsx` (portas à esquerda, serviços no
  centro, redes/volumes/segredos/configs à direita, externos tracejados,
  selos de diferença, legenda, controles Aproximar/Afastar/Ajustar, nós
  focáveis com `role="button"` e `aria-label`, painel de detalhes do serviço
  com link para `/docker/logs/service/:id` e tabela de diferenças abaixo).
- **Detalhe e editor pelo arquivo fonte (web, T028)**: `StacksPage.tsx` com
  abas `Serviços`, `Mapa` e `Arquivo fonte`, metadados da fonte (caminho,
  SHA-256 curto, origem, data da adoção, último deploy e aviso de drift
  `Arquivo mudou desde o último deploy`), estado só leitura sem fonte com
  botões Editar e Deploy desabilitados e CTA `Selecionar arquivo fonte`;
  `StackEditorPage.tsx` carregando de `GET /stacks/:name/source`, enviando
  `baseSha256` no `PUT` e tratando conflito `409` com `Recarregar o arquivo`
  e `Copiar o meu texto`.
- **TUI (T029)**: `f` na coleção `Stacks` abre `Selecionar stacks` (seleção
  múltipla com `Espaço`, `Enter` escolhe candidato ou `o` digita outro
  caminho, `s` mostra o plano e confirma executando `docker stack adopt` e
  `release`); `m` no detalhe alterna o painel Mapa (`shared/tui/docker-stack-map.ts`)
  com caixas de serviço, estado (símbolo, cor e palavra), recursos ligados
  (marcando `externo`) e lista de diferenças; `e` edita o arquivo fonte com
  `--base-sha256` e oferece recarregar no conflito; tecla `g` e chamadas a
  `export` removidas.
- **Paridade, mockup, Storybook e testes**: teclas da TUI em `shared/parity.ts`,
  rotas e páginas do mockup com dados falsos de `n8n-v3`, `postgres` e `redis`
  em `~/stacks-internos/`, story do `StackGraph`, hashes atualizados em
  `redesign-routes.json`/`views-deps.json` e testes novos e atualizados.

## Arquivos criados e alterados

### Criados

- `setupvibe/web/src/components/data/stack-graph.tsx` — componente SVG em
  camadas para o mapa topológico da stack (sem biblioteca externa).
- `setupvibe/web/src/components/data/stack-graph.stories.tsx` — stories
  `Default` (1 serviço), `MultiServiceWithDiffs` (4 serviços com diferenças)
  e `Empty`.
- `setupvibe/web/src/modules/docker/StackSourcesPage.tsx` — tela
  `/docker/stacks/fontes` (T024–T026).
- `setupvibe/web/src/modules/docker/StackMapPage.tsx` — tela
  `/docker/stacks/:name/mapa` (T027).
- `setupvibe/shared/tui/docker-stack-map.ts` — renderizador TUI do painel
  Mapa com tokens do tema, caixas de serviço, ligações e diferenças (T029).
- `setupvibe/resources/js/pages/docker-stack-sources.tsx` — página Inertia
  do mockup para `/docker/stacks/fontes`.
- `setupvibe/resources/js/pages/docker-stack-map.tsx` — página Inertia do
  mockup para `/docker/stacks/:name/mapa`.
- `setupvibe/web/tests/modules/docker-stack-map.test.tsx` — testes de
  `StackMapPage` e `StackGraph` (nós, arestas, externos, diferenças, zoom,
  foco por teclado, painel de serviço com link de logs e stack sem fonte).

### Alterados

- `setupvibe/shared/parity.ts` — atribuída a tecla `"s"` na TUI para
  `adopt stack` e `release stack` (junto de `"f"` em `stack candidates` e
  `"m"` em `stack graph`).
- `setupvibe/shared/tui/docker-stacks.ts` — removidos `ExportStackResult` e
  `extractStackExport`; adicionados `extractStackCandidates` e
  `extractStackGraph`.
- `setupvibe/shared/tui/docker.ts` — removida a tecla `g` e todo fluxo de
  `export`; adicionados `f` (`Selecionar stacks`), `m` (painel Mapa no
  detalhe), metadados da fonte/drift no detalhe e `--base-sha256` + recarga
  em conflito no `e`.
- `setupvibe/shared/tui/i18n.ts` — removidas chaves de `generate`/YAML
  reconstruído; adicionadas traduções pt-BR e en de seleção, mapa, origem
  `adopted`, fonte ausente, drift e conflito.
- `setupvibe/web/src/lib/types.ts` — adicionados `DockerStackManagedOrigin`,
  `DockerStackSourceSummary`, `DockerStackSourceFile`,
  `DockerStackCandidate`, `DockerStackCandidatesEntry`,
  `DockerStackCandidatesResult`, `DockerStackGraph*`; removido
  `DockerStackExport`.
- `setupvibe/web/src/lib/api.ts` — removida `dockerStackExport`; adicionadas
  `dockerStackCandidates`, `dockerStackGraph`, `dockerStackSource` e
  `baseSha256` em `dockerStackSaveFile`.
- `setupvibe/web/src/i18n/web-messages.ts` — removidas mensagens de geração
  de YAML reconstruído; adicionadas todas as mensagens pt-BR e en das telas
  de seleção, mapa, detalhe com fonte/drift e conflito no editor.
- `setupvibe/web/src/app/App.tsx` — registradas as rotas
  `/docker/stacks/fontes` e `/docker/stacks/:name/mapa`.
- `setupvibe/web/src/modules/docker/DockerPage.tsx` — adicionado o botão
  `Selecionar stacks do servidor` na coleção `Stacks`.
- `setupvibe/web/src/modules/docker/collections.tsx` — restringidas as ações
  da linha de stacks sem fonte ou com fonte ausente para `Abrir` e `Remover`.
- `setupvibe/web/src/modules/docker/StacksPage.tsx` — removida geração de
  YAML; adicionadas abas `Serviços`, `Mapa` e `Arquivo fonte`, metadados da
  fonte, aviso de drift, botão `Selecionar stacks do servidor`, estado só
  leitura sem fonte com Editar/Deploy desabilitados e CTA `Selecionar arquivo fonte`.
- `setupvibe/web/src/modules/docker/StackEditorPage.tsx` — removidos
  `?generate=1`, `dockerStackExport` e aviso de reconstrução; leitura via
  `GET /stacks/:name/source`, envio de `baseSha256`, tela de bloqueio para
  stack sem fonte/fonte ausente e tratamento de conflito `409` com
  `Recarregar o arquivo` e `Copiar o meu texto`.
- `setupvibe/mockup/routes.json`, `setupvibe/mockup/data/docker.ts`,
  `setupvibe/resources/js/pages/docker-stack-editor.tsx` — adicionadas as
  rotas `/docker/stacks/fontes` e `/docker/stacks/:name/mapa` (variantes
  `default`, `empty` e `error`) com dados falsos de `n8n-v3`, `postgres` e
  `redis` em `~/stacks-internos/` e senha falsa `troque-esta-chave`.
- `setupvibe/web/tests/harness.tsx` e `setupvibe/web/tests/modules/fixtures.ts` —
  substituído `/export` por `/candidates`, `/graph` e `/source`, e incluídas
  fixtures `stackCandidates()` e `stackGraphs()`.
- `setupvibe/web/tests/modules/docker-stacks.test.tsx` — atualizados testes
  do detalhe e editor para a 0089 e adicionados casos de `StackSourcesPage`,
  stack sem fonte e conflito `409`.
- `setupvibe/shared/tests/tui-docker.test.ts` — substituído o caso de `g`/export
  pelos casos de `f` (seleção/candidatos/adoção), `m` (painel Mapa) e `e`
  (recusa sem fonte, `--base-sha256` e recarga em conflito).
- `setupvibe/web/tests/redesign-routes.json` e
  `setupvibe/web/tests/views-deps.json` — atualizados hashes congelados de
  `lib/api.ts` e `lib/types.ts`, lista de rotas `/docker/stacks*` e nota da
  spec 0089.

## Comandos executados e resultados

Todos os comandos rodados a partir de `/home/luizeof/hub` em subshell
`(cd setupvibe && ...)` com `timeout ... < /dev/null`:

| Comando | Resultado |
| --- | --- |
| `(cd setupvibe && timeout 300 bun test shared/tests/tui-docker.test.ts < /dev/null)` | **8 pass, 0 fail** (111 expects) |
| `(cd setupvibe && timeout 300 bun test shared/tests/parity.test.ts shared/tests/service-api-parity.test.ts shared/tests/service-api-parity-ops.test.ts < /dev/null)` | **19 pass, 0 fail** (409 expects) |
| `(cd setupvibe && timeout 300 bun test web/tests/modules < /dev/null)` | **91 pass, 0 fail** (613 expects em 19 arquivos) |
| `(cd setupvibe && timeout 300 bun test web/tests/mockup-coverage.test.ts web/tests/mockup-render.test.tsx web/tests/storybook-coverage.test.ts web/tests/storybook-render.test.tsx web/tests/redesign.test.tsx web/tests/views.test.tsx < /dev/null)` | **187 pass, 0 fail** (2752 expects em 6 arquivos) |
| `(cd setupvibe && timeout 300 bun test shared/tests/tui-matrix.test.ts shared/tests/tui-states.test.ts shared/tests/tui-palettes.test.ts < /dev/null)` | **21 pass, 0 fail** (1872 expects) |
| `(cd setupvibe && timeout 300 bun test shared/tests/tui.test.ts shared/tests/tui-icons.test.ts shared/tests/tui-semantic-icons.test.ts shared/tests/tui-features.test.ts < /dev/null)` | **32 pass, 0 fail** (271 expects) |
| `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)` | **0 erros** (`tsc --noEmit` na raiz e em `web`) |

## Testes e quadros ajustados e motivo

1. `setupvibe/web/tests/modules/docker-stacks.test.tsx`: removidas asserções
   do botão `Gerar YAML a partir dos serviços` e de `?generate=1` (retirados
   pela DEC-002); adicionados testes para `StackSourcesPage` (Switch,
   candidatos, outro caminho, plano e liberação), detalhe com metadados/drift
   e stack sem fonte, e editor com `baseSha256` e conflito `409`.
2. `setupvibe/shared/tests/tui-docker.test.ts`: removido o stub e o teste da
   tecla `g`/`docker stack export`; adicionados stubs de `candidates` e
   `graph` e o teste completo de T029 (`f`, `m`, recusa sem fonte,
   `--base-sha256` e recarga em conflito).
3. `setupvibe/web/tests/redesign-routes.json` e `setupvibe/web/tests/views-deps.json`:
   atualizados hashes de `lib/api.ts` e `lib/types.ts` e a contagem de rotas
   `GET /docker/stacks/` com a nota da spec 0089.
4. Quadros de referência da TUI (`shared/tests/tui-frames/docker-100x30.txt`
   e `docker-80x24.txt`): **não precisaram ser alterados** porque a tela
   inicial do módulo Docker (aba Containers) manteve o mesmo desenho e passou
   integralmente em `tui-docker.test.ts`.

## Revisão visual

- **TUI**: verificada pelo renderizador de teste em `tui-matrix.test.ts`,
  `tui-palettes.test.ts` e `tui-docker.test.ts` nos quatro tamanhos de
  referência (`80x24`, `100x30`, `130x40`, `200x60`) e nos temas `terminal`,
  `night` e `day` em pt-BR e en. Todas as cores em `docker-stack-map.ts` e
  `docker.ts` usam apenas tokens `theme.*`, com símbolo + cor + palavra nos
  estados (`●`, `◐`, `○`) e diferenças (`!`, `+`, `−`), sem corte nem
  sobreposição.
- **Web**: verificada por `redesign.test.tsx`, `views.test.tsx`,
  `storybook-render.test.tsx` (incluindo `StackGraph` com 1 serviço, 4
  serviços com diferenças e vazio) e `mockup-render.test.tsx` (variantes
  `default`, `empty` e `error` de `/docker/stacks/fontes`,
  `/docker/stacks/:name`, `/docker/stacks/:name/mapa` e
  `/docker/stacks/:name/edit`). Conferidos largura fluida (`data-layout="fluid"`),
  quebra responsiva (`grid-cols-1 md:grid-cols-2`, `flex-col lg:flex-row`,
  `flex-wrap`) para 1440, 1024 e 390 px, `Switch` no lugar de checkbox,
  bordas `border-rule`, tokens de tema compatíveis com `terminal`, `night` e
  `day` e estados carregando, vazio, sem candidatos, sem fonte, fonte
  ausente, conflito, erro e sem permissão.
- **Ajustes feitos durante a revisão e testes**:
  1. `StackSourcesPage` e `StackMapPage`: trocado `tone="accent"` (fora do
     tipo `Tone` de `StatusBadge`) por `tone="ok"`/`"warn"`/`"error"`,
     alinhado ao vocabulário de estado dos temas.
  2. `StacksPage`: trocado `variant: "default"` (inexistente em
     `buttonVariants`) por `variant: "outline"` nas abas inativas.
  3. `StackEditorPage`: corrigida a verificação `err instanceof ApiError` ao
     extrair `details.path` no erro `source_missing`.

## Pendências

- Nenhuma pendência no escopo do lote 2.
- `bun run validate`, `bun run screenshots`, `docs:coverage`, lote 3 (T030),
  Git, release e ClickUp ficam com o orquestrador (`t4gh`).
