# Brief do lote 1 da spec 0089: testes RED, banco, servidor, CLI e MCP

Você é um subagente. O orquestrador (terminal `t4gh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Código, nomes e mensagens da CLI e da API em inglês. Comentários de
  documentação no padrão dos arquivos vizinhos.
- Nenhum teste usa rede, o Docker real, o CLI `docker` real, o
  `service.db` real nem a pasta `~/.setupvibe` real: use o socket falso da
  Engine API dos testes da 0087/0088, o runner injetável do CLI
  (`setStackCliRunner`), banco em arquivo temporário e pastas `mkdtemp`.
- **Não rode `docker stack deploy`, `docker stack rm` nem nenhuma ação real
  nesta máquina.** As stacks `n8n-v3`, `postgres` e `redis` estão em
  produção. Leituras reais (`docker stack ls`, `docker service inspect`,
  `cat ~/stacks-internos/redis/redis.yaml`) para entender o formato podem.
- Não copie valores de segredo (por exemplo `N8N_ENCRYPTION_KEY`) para
  testes, fixtures, relatórios ou docs.

## O pedido

O Luiz pediu em 23/12/2026: "precisamos ver visualmente a stack, crie uma
tela adicional para as stacks e permita o que o usuario selecione as stacks
do servidor e guarde isso no banco, vamos editar as stacks atraves do
arquivo fonte dela e nao por adivinhação". Este lote faz a base: a tabela,
a adoção com o arquivo fonte, a edição no lugar, o mapa e a retirada da
reconstrução de YAML da 0088.

## Leia antes

1. `setupvibe/specs/in-progress/0089-swarm-stacks-fonte/spec.md` inteira
   (AC-001 a AC-016, requisitos, seções 8 a 10 e 14).
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. Código da 0088: `setupvibe/shared/docker/stacks.ts`,
   `setupvibe/shared/commands/docker.ts`,
   `setupvibe/shared/service/api/routes/docker.ts`,
   `setupvibe/shared/service/api/openapi.ts`, `setupvibe/shared/parity.ts`,
   `setupvibe/shared/mcp/tools.ts` e os testes `docker-stacks*.test.ts` e
   `docker-mcp-parity.test.ts`.
4. Banco: `setupvibe/shared/service/db.ts` e `setupvibe/migrations/service/`
   (0001 a 0005 e `index.ts`).
5. Exemplos reais de arquivo fonte: `~/stacks-internos/redis/redis.yaml`,
   `~/stacks-internos/postgres/postgres.yaml`,
   `~/stacks-internos/n8n-v3/n8n.yaml` (só leitura).

## Tarefas deste lote

T001 a T023 da seção 14.

1. T001 a T016: um teste RED por cenário, nos arquivos citados em cada
   tarefa, com o comentário `// SPECSFY: AC-0NN` (um AC por caso). Rode e
   anote o RED no relatório antes do código. Os testes da 0088 que cobrem a
   reconstrução (`docker-stacks-export.test.ts`, casos de export no MCP e na
   API) devem ser apagados ou trocados pelo teste de AC-010, que prova que
   command, rota e tool não existem mais.
2. T017 `[MIGRATION]`: `migrations/service/0006_managed_stacks.ts` com a
   tabela `managed_stacks` da seção 9 (`name` PK, `source_path` NOT NULL
   UNIQUE, `source_sha256`, `origin` em `adopted|setupvibe|portainer`,
   `adopted_at`, `updated_at`, `deployed_at`, `deployed_sha256`), registrada
   em `index.ts`. Teste a aplicação num banco temporário e registre a
   consulta de estado (`SELECT * FROM schema_migrations`, `PRAGMA
   table_info(managed_stacks)`) no relatório. Atualize testes de schema que
   contem versões ou tabelas.
3. T018: `shared/docker/stack-sources.ts` (novo):
   - repositório: listar, ler, adotar, liberar, gravar sha256 e deploy, sobre
     um `Database` injetável (padrão `openServiceDb()`);
   - registro preguiçoso na primeira leitura das pastas de
     `~/.setupvibe/stacks/*/stack.yml` (origin `setupvibe`) e de
     `~/.setupvibe/portainer/stack.yml` (origin `portainer`), sem duplicar;
   - busca de candidatos (FR-002): pastas da configuração
     `docker.stackSearchPaths` (ache onde o SetupVibe guarda configurações
     do serviço e da edição e siga o padrão; padrão `~/stacks*`,
     `~/stacks-internos`, `/opt/stacks`, `/srv`, `~`), até 3 níveis, ignora
     `node_modules`, `.git` e pastas ocultas, `*.yml`/`*.yaml` até 512 KiB com
     `services:`, `Bun.YAML.parse`, nota por serviços em comum (nome do
     serviço do Swarm sem o prefixo `<stack>_`) e imagens iguais sem o
     digest, até 5 por stack, tempo limite de 5 s com `partial: true`;
   - comparação arquivo × serviços para o plano da adoção (em comum, só no
     arquivo, só no Swarm, imagens diferentes);
   - recusas de FR-003 e do caso "duas stacks com o mesmo arquivo"; caminho
     guardado absoluto e real (`realpath`).
4. T019: `shared/docker/stacks.ts`:
   - lista e detalhe trazem `source` (`path`, `sha256`, `origin`, `missing`,
     `adoptedAt`, `deployedAt`, `deployedSha256`, `drift`);
   - o runner do CLI aceita `cwd` e `stdin`; validação roda
     `docker stack config -c -` com o YAML pela entrada padrão e
     `cwd` = pasta do arquivo fonte (stack nova: a pasta
     `~/.setupvibe/stacks/<nome>/`);
   - gravar (FR-006): stack gerida exige `baseSha256`; sha256 atual diferente
     → erro de conflito com `currentSha256` (sem gravar); cópia do conteúdo
     atual para `~/.setupvibe/stacks/<nome>/versions/<AAAAMMDD-HHMMSS>.yml`
     (`0600`, pasta `0700`, até 10); escrita por arquivo temporário na pasta
     do arquivo fonte e `rename`, preservando modo (e dono quando possível);
     atualiza `source_sha256`; stack nova cria
     `~/.setupvibe/stacks/<nome>/stack.yml` e registra com origin
     `setupvibe`; stack existente no Swarm e não gerida → recusa com a
     orientação de selecionar o arquivo fonte;
   - deploy (FR-007) com `-c <source_path>`, `cwd` na pasta dele, grava
     `deployed_at` e `deployed_sha256`; stack não gerida ou fonte ausente →
     recusa;
   - remover: `--delete-file` só apaga quando origin é `setupvibe`; para
     `adopted`, o arquivo fonte nunca é apagado (avise no plano) e a linha do
     banco sai;
   - retire `exportStackYaml`, `RECONSTRUCTED_WARNING` e o código só usado
     por eles.
5. T020: `shared/docker/stack-graph.ts` (novo): mapa da seção FR-008 e
   FR-009, a partir do YAML (ignorando chaves `x-`) e do Swarm (serviços,
   tarefas, redes, volumes das montagens, segredos, configs, portas):
   `{ stack, source, nodes: [{ id, kind: service|network|volume|secret|config|port, label, external?, image?, replicas?: {running, desired}, state?, status?: ok|so-no-arquivo|so-no-swarm|diferente, diff? }], edges: [{ from, to, kind }], diff: [...] }`.
   Stack sem fonte: mapa só do Swarm, `source: null`.
6. T021: commands em `shared/commands/docker.ts`:
   `docker stack candidates [<name>]`,
   `docker stack adopt <name> --file <path> [--dry-run] [--yes]`,
   `docker stack release <name> [--dry-run] [--yes]`,
   `docker stack graph <name>`; `docker stack save` ganha
   `--base-sha256 <hex>`; `docker stack show` mostra a fonte; retire
   `docker stack export`. Mesmo padrão de plano, permissões, códigos de saída,
   exemplos e log de operação das ações da 0088.
7. T022: rotas da seção 10 (API-001 a API-006): `GET /stacks` com `source`,
   `GET /stacks/candidates?name=`, `GET /stacks/:name/graph`,
   `GET /stacks/:name/source`, `PUT /stacks/:name/file` com `baseSha256`
   (409 com `currentSha256`); retire `GET /stacks/:name/export`; OpenAPI;
   em `shared/parity.ts`, leituras `stack candidates` e `stack graph` e as
   operações `adopt stack` e `release stack` (com `--yes`), retirando o que
   for do export.
8. T023: MCP em `shared/mcp/tools.ts`: `docker_stack_candidates` (name
   opcional), `docker_stack_adopt` (name, file, dry_run, confirm),
   `docker_stack_release` (name, dry_run, confirm), `docker_stack_graph`
   (name); `docker_stack_save` ganha `base_sha256`; retire
   `docker_stack_export`. As novas entram no modo `actions` do HTTP como as
   da 0088. Atualize o teste de paridade, a contagem de tools e o snapshot
   do stdio.

## Arquivos que você pode criar ou alterar

- `setupvibe/migrations/service/0006_managed_stacks.ts` (novo) e
  `setupvibe/migrations/service/index.ts`
- `setupvibe/shared/docker/stack-sources.ts` (novo),
  `setupvibe/shared/docker/stack-graph.ts` (novo),
  `setupvibe/shared/docker/stacks.ts`
- `setupvibe/shared/commands/docker.ts`
- o arquivo de configurações onde ficam as chaves do Docker ou do serviço,
  para `docker.stackSearchPaths` (cite qual no relatório)
- `setupvibe/shared/service/api/routes/docker.ts`,
  `setupvibe/shared/service/api/openapi.ts`, `setupvibe/shared/parity.ts`,
  `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/docker-stack-sources.test.ts` (novo),
  `setupvibe/shared/tests/docker-stack-graph.test.ts` (novo),
  `setupvibe/shared/tests/docker-stacks.test.ts`,
  `setupvibe/shared/tests/docker-stacks-api.test.ts`,
  `setupvibe/shared/tests/docker-mcp-parity.test.ts`; apagar
  `setupvibe/shared/tests/docker-stacks-export.test.ts`
- testes e snapshots existentes que quebrarem (contagem de tools, OpenAPI,
  ajuda da CLI, parity, schema do banco): ajuste e liste cada um no relatório
- o relatório

Não toque em TUI, web, docs, inventários nem na spec. Se um teste de
paridade TUI × web quebrar porque a TUI ainda não tem a tecla nova, anote no
relatório: o lote 2 liga a interface. Hoje a web e a TUI chamam a rota e o
command de export: se o typecheck da web ou da TUI quebrar só por isso,
anote e deixe para o lote 2. Se precisar de outro arquivo, pare e explique.

## Verificações

```bash
(cd setupvibe && timeout 300 bun test shared/tests/docker-stack-sources.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-stack-graph.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-stacks.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-stacks-api.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-mcp-parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo `timeout ... < /dev/null`, os testes de
Docker, MCP (`mcp-stdio-parity`, `service-mcp-http`, `service-mcp-tools`,
`mcp-tools`, `mcp-editions`), banco do serviço (`service-db*`), OpenAPI,
parity e ajuda da CLI (`cli-contracts`, `help-examples-edition`).

Conferência real, só leitura: depois do código, rode
`(cd setupvibe && SETUPVIBE_HOME=$(mktemp -d) bun run main.ts server docker stack candidates < /dev/null)`
(ou o jeito que o projeto usa para isolar a pasta de dados; descubra e use)
e confira se `~/stacks-internos/redis/redis.yaml`,
`~/stacks-internos/postgres/postgres.yaml` e
`~/stacks-internos/n8n-v3/n8n.yaml` vêm em primeiro lugar nas três stacks.
Registre a saída resumida (sem conteúdo dos arquivos) no relatório.

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0089-swarm-stacks-fonte/relatorio-lote-1.md`
com: arquivos alterados, o RED observado por arquivo, os comandos rodados com
o resultado, a consulta de estado da migração, testes antigos ajustados e o
motivo, a conferência real dos candidatos, decisões tomadas e pendências.

Ao terminar, avise o orquestrador:

```bash
hc send t4gh 'Lote 1 da 0089 pronto: <resumo de uma linha>. Relatório em setupvibe/specs/in-progress/0089-swarm-stacks-fonte/relatorio-lote-1.md'
```
