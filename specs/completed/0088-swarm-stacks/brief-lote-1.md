# Brief do lote 1 da spec 0088: testes RED, servidor, CLI e MCP

Você é um subagente. O orquestrador (terminal `t4gh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Nunca rode a suíte inteira com `bun test` puro: ela trava quando o stdin
  não é `/dev/null`. Rode por arquivo, sempre assim:
  `(cd setupvibe && timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Código, nomes e mensagens da CLI e da API em inglês, como o resto do
  SetupVibe. Comentários de documentação no padrão dos arquivos vizinhos.
- Nenhum teste usa rede, o Docker real, o CLI `docker` real nem a pasta
  `~/.setupvibe` real. Use:
  - o socket falso da Engine API que os testes da 0087 já usam
    (`shared/tests/docker-logs.test.ts`, `docker-service-actions.test.ts`);
  - um executor do CLI `docker` injetável (função que recebe argv, env e
    stdin e devolve código, stdout e stderr), substituído nos testes;
  - uma pasta temporária (`mkdtemp`) no lugar da home.
- **Não rode `docker stack deploy`, `docker stack rm` nem nenhuma ação real
  nesta máquina.** Há stacks reais em produção aqui (n8n-v3, postgres e
  redis). Leituras reais (`docker stack ls`, `docker service inspect`) para
  entender o formato podem ser feitas.

## Leia antes

1. `setupvibe/specs/in-progress/0088-swarm-stacks/spec.md` inteira
   (cenários AC-001 a AC-014, requisitos, seções 8 a 10 e 14).
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. `setupvibe/shared/commands/docker.ts` (commands de logs e de serviço da
   0087, padrão de plano, `--dry-run`, `--yes`, permissões e log de operação),
   `setupvibe/shared/docker/logs.ts`, `setupvibe/shared/service/sources/docker.ts`,
   `setupvibe/shared/service/api/routes/docker.ts`,
   `setupvibe/shared/service/api/openapi.ts`, `setupvibe/shared/parity.ts`,
   `setupvibe/shared/mcp/tools.ts` (função `dockerCommand` e o
   `DockerToolMode`), `setupvibe/shared/auto/plan.ts` (stack do Portainer em
   `~/.setupvibe/portainer/stack.yml`) e os testes de Docker e de MCP.

## Tarefas deste lote

T001 a T019 da seção 14:

1. T001 a T014: um teste RED por cenário AC-001 a AC-014, nos arquivos
   citados em cada tarefa. Cada caso traz um comentário `// SPECSFY: AC-0NN`
   com um AC só. Rode e confirme o RED antes do código (anote no relatório).
   Os testes de AC-001 a AC-003 e de AC-011 a AC-013 que dependem da web ou
   da TUI testam só a API, a CLI e o MCP; a interface vem no lote 2.
2. T015 e T016: `setupvibe/shared/docker/stacks.ts` (novo):
   - listar stacks pela Engine API (`GET /services`, `/tasks`, `/networks`,
     `/configs`, `/secrets` com filtro `label=com.docker.stack.namespace`),
     com serviços, réplicas em execução e desejadas, origem do arquivo
     (`setupvibe`, `portainer`, `none`) e data; stack com arquivo e sem
     serviço aparece como parada;
   - detalhe com serviços (ID, nome, modo, réplicas, imagem, portas), redes,
     configs, segredos e o arquivo (`origin`, `yaml`, `size`, `updatedAt`,
     `versions`);
   - pasta `~/.setupvibe/stacks/<nome>/` (home injetável), arquivo
     `stack.yml`, `versions/<AAAAMMDD-HHMMSS>.yml` com no máximo 10, pasta
     `0700`, arquivos `0600`; a stack `portainer` usa
     `~/.setupvibe/portainer/stack.yml`;
   - validação do nome `^[a-z0-9][a-z0-9_-]{0,62}$` e do tamanho (512 KiB);
   - validação do YAML com `docker stack config -c <arquivo temporário 0600>`;
   - `exportStackYaml`: YAML Compose gerado dos serviços em execução (imagem
     sem o `@sha256:` digest, comando, argumentos, variáveis, rótulos sem os
     `com.docker.stack.*`, portas, montagens, redes, configs, segredos e
     `deploy` com modo, réplicas, posicionamento, recursos, reinício e
     atualização); redes, configs e segredos da stack entram no topo com
     `external` quando não forem da stack; devolve `warnings` para o que não
     dá para representar;
   - plano de deploy (comparar os serviços do arquivo com os em execução:
     criar, atualizar e, com `prune`, remover) e de remoção (serviços, redes,
     configs e segredos);
   - execução do CLI com `DOCKER_HOST=unix://<socket do serviço>`, timeout de
     120 s, e erro claro quando o CLI não existe.
   Para ler o YAML, use a biblioteca YAML que o projeto já tem no
   `package.json` (confira antes; se não houver, use `Bun.YAML` quando a
   versão do Bun tiver, e registre a escolha no relatório). Não adicione
   dependência sem explicar no relatório.
3. T017: commands em `setupvibe/shared/commands/docker.ts`:
   `docker stacks`; `docker stack show <name> [--yaml]`;
   `docker stack export <name> [--save] [--yes]`;
   `docker stack save <name> --file <path|->` com `--dry-run` (só valida);
   `docker stack deploy <name> [--prune] [--dry-run] [--yes]`;
   `docker stack remove <name> [--delete-file] [--dry-run] [--yes]`.
   Mesmas permissões, códigos de saída, exemplos e log de operação das ações
   da 0087. Deploy e remoção da stack `portainer` trazem no plano o aviso de
   que ela é gerida pelo item portainer. Deploy de stack sem arquivo é
   recusado com a sugestão de `docker stack export <name> --save`.
4. T018: rotas `GET /api/v1/docker/stacks`, `GET /api/v1/docker/stacks/:name`,
   `GET /api/v1/docker/stacks/:name/export` e
   `PUT /api/v1/docker/stacks/:name/file` (`{ yaml, dryRun }`, chama o command
   `docker stack save` com o YAML pela entrada padrão), com os erros da
   seção 10 da spec; OpenAPI; e em `shared/parity.ts` a leitura `stacks` e as
   operações `deploy stack` e `remove stack` (com `--yes` obrigatório) e
   `save stack`, para que o `POST /api/v1/operations` aceite deploy e remoção.
5. T019: seis tools no MCP: `docker_stacks`, `docker_stack_show`,
   `docker_stack_export`, `docker_stack_save` (name, yaml, dry_run),
   `docker_stack_deploy` (name, prune, dry_run, confirm) e
   `docker_stack_remove` (name, delete_file, dry_run, confirm), no padrão das
   tools de ação da 0087 (`dry_run` verdadeiro por padrão, `confirm: true`
   para executar, `destructiveHint` em deploy e remove). As seis entram também
   no modo `actions` do HTTP: o HTTP não tem outra tool de stack. Atualize o
   teste de paridade (`docker-mcp-parity.test.ts`) e o snapshot do catálogo do
   MCP, se houver.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/docker/stacks.ts` (novo)
- `setupvibe/shared/commands/docker.ts`
- `setupvibe/shared/service/sources/docker.ts` (só se o cliente precisar de
  rota nova)
- `setupvibe/shared/service/api/routes/docker.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/parity.ts`
- `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/docker-stacks.test.ts` (novo)
- `setupvibe/shared/tests/docker-stacks-export.test.ts` (novo)
- `setupvibe/shared/tests/docker-stacks-api.test.ts` (novo)
- `setupvibe/shared/tests/docker-mcp-parity.test.ts`
- testes existentes e snapshots que quebrarem por causa das mudanças
  (contagem de tools do MCP, rotas da OpenAPI, ajuda da CLI, parity): ajuste
  a expectativa e liste cada um no relatório
- o relatório (abaixo)

Não toque em TUI, web, docs, inventários nem na spec. Se `shared/parity.ts`
exigir uma tecla ou tela da TUI que ainda não existe e um teste de paridade
TUI e web quebrar, anote no relatório e deixe o teste como está: o lote 2
liga a TUI. Se precisar de outro arquivo, pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && timeout 300 bun test shared/tests/docker-stacks.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-stacks-export.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-stacks-api.test.ts < /dev/null)
(cd setupvibe && timeout 300 bun test shared/tests/docker-mcp-parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo `timeout ... < /dev/null`, os testes
existentes de Docker, MCP (`mcp-stdio-parity`, `service-mcp-http`,
`service-mcp-tools`, `mcp-tools`, `mcp-editions`), OpenAPI, parity e ajuda da
CLI (`cli-contracts`, `help-examples-edition`).

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0088-swarm-stacks/relatorio-lote-1.md`
com: arquivos alterados, o RED observado por arquivo, os comandos rodados com
o resultado, testes antigos ajustados e o motivo, decisões tomadas (biblioteca
YAML, formato do plano) e o que ficou pendente.

Ao terminar, avise o orquestrador:

```bash
hc send t4gh 'Lote 1 da 0088 pronto: <resumo de uma linha>. Relatório em setupvibe/specs/in-progress/0088-swarm-stacks/relatorio-lote-1.md'
```
