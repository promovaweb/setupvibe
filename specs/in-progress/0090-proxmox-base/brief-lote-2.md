# Brief do lote 2 da spec 0090: API do serviço e MCP do Proxmox

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos testes.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Código, nomes, mensagens e comentários em inglês, no padrão dos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, `pvesh`, o `service.db`
  real, o cofre real nem `~/.setupvibe`. Use o transporte falso do lote 1.
- Nenhum segredo real em teste, fixture ou relatório.

## O que já existe

O lote 1 entregou `shared/proxmox/{transport,connections,resources,actions}.ts`,
os commands em `shared/commands/proxmox.ts`, a capacidade `proxmox` nas
edições `remote`, `omarchy`, `linux` e `server` e a migração 0007. Leia o
`relatorio-lote-1.md` da pasta da spec antes de começar.

## Leia antes

1. `setupvibe/specs/in-progress/0090-proxmox-base/spec.md`: AC-017, AC-018,
   AC-022 a AC-025, FR-012, FR-013, NFR-001 a NFR-003 e a seção 10.
2. O que o Docker fez na 0089, que é o modelo:
   `setupvibe/shared/service/api/routes/docker.ts`,
   `setupvibe/shared/service/api/openapi.ts`, `setupvibe/shared/parity.ts`
   (lista de leituras e de operações), `setupvibe/shared/mcp/tools.ts` e os
   testes `docker-stacks-api.test.ts`, `docker-mcp-parity.test.ts`,
   `service-api-parity-ops.test.ts`, `mcp-stdio-parity.test.ts` e
   `service-mcp-http*.test.ts`.
3. Onde o serviço registra as rotas e onde redige cabeçalhos e corpos nos
   logs de requisição.

## Tarefas deste lote

T017, T018, T036 a T039, T029 e T030 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN`, em
   `shared/tests/proxmox-api.test.ts` (AC-017, AC-022, AC-023) e
   `shared/tests/proxmox-mcp-parity.test.ts` (AC-018, AC-024, AC-025). Anote
   o RED no relatório antes do código.
2. T029: `shared/service/api/routes/proxmox.ts`, só nas edições com a
   capacidade `proxmox`:
   - `GET /api/v1/proxmox`: `{ connections: [{ name, mode, url, tokenId, tlsVerify, testedAt, version, nodes, guests, storage, error }] }`.
     Cada conexão é lida em paralelo e uma conexão com erro traz `error`
     (`{ kind, message }`) sem derrubar as outras. O segredo nunca sai.
   - `GET /api/v1/proxmox/:connection/guests/:vmid`: o mesmo objeto de
     `proxmox guest show --json`; 404 para conexão ou vmid inexistente.
   - `POST /api/v1/proxmox/connections`: corpo
     `{ name, mode: "api" | "local", url?, tokenId?, tokenSecret?, insecure? }`;
     validação igual à do command; 201 com a conexão sem o segredo; 409 para
     nome repetido; 422 para campo inválido. O corpo desta rota não entra no
     log de requisições e `tokenSecret` é somente escrita na OpenAPI.
   - Em `shared/parity.ts`: leituras `proxmox connection list`,
     `proxmox nodes`, `proxmox guests`, `proxmox guest show` e
     `proxmox storage`; operações `proxmox connection test`,
     `proxmox connection remove` e as seis ações de energia, com dry run por
     padrão e confirmação, no padrão das operações do Docker.
   - Redação do cabeçalho `Authorization` com `PVEAPIToken` onde o projeto
     redige segredos em log.
   - OpenAPI com as três rotas e os esquemas.
3. T030: nove tools em `shared/mcp/tools.ts`, em stdio e HTTP, só nas edições
   com a capacidade:
   - leitura: `proxmox_connections`, `proxmox_nodes` (connection),
     `proxmox_guests` (connection, node, type, status), `proxmox_guest`
     (connection, vmid), `proxmox_storage` (connection, node);
   - escrita: `proxmox_connection_add` (name, mode, url, token_id, token_env,
     insecure; sem campo para o segredo: aceita `token_env` ou a credencial
     `proxmox.<name>` já gravada), `proxmox_connection_test` (name),
     `proxmox_connection_remove` (name, dry_run, confirm),
     `proxmox_guest_action` (connection, vmid, action, timeout, dry_run
     verdadeiro por padrão, confirm; `stop` exige `confirm_name` igual ao
     vmid).
   As de escrita entram no modo `actions` do HTTP como as do Docker.
   Atualize a contagem de tools, os snapshots e os testes de paridade.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts` (novo) e o arquivo que
  registra as rotas do serviço
- `setupvibe/shared/service/api/openapi.ts`, `setupvibe/shared/parity.ts`,
  `setupvibe/shared/mcp/tools.ts`
- o arquivo de redação de logs do serviço, se preciso (cite no relatório)
- `setupvibe/shared/tests/proxmox-api.test.ts` e
  `setupvibe/shared/tests/proxmox-mcp-parity.test.ts` (novos)
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` e
  `setupvibe/shared/commands/proxmox.ts` quando a rota ou a tool precisar de
  uma função exportada; liste cada um no relatório
- testes e snapshots existentes que quebrarem (contagem de tools, OpenAPI,
  paridade): ajuste e liste cada um no relatório

Não toque em TUI, web, mockup, docs, inventários nem na spec. Se um teste de
paridade TUI ou web, ou a cobertura de documentação, reclamar das rotas e
tools novas, anote no relatório: os lotes 3 a 5 ligam essas partes. Se
precisar de outro arquivo, pare e explique.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-mcp-parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, os quatro testes `proxmox-*` do lote 1 e os testes
de MCP (`mcp-stdio-parity`, `mcp-editions`, `mcp-tools`, `service-mcp-http*`,
`service-mcp-tools`), de API (`service-api-parity*`, OpenAPI) e `parity`, e
registre o resultado de cada um.

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, testes antigos ajustados, o que ficou para os próximos lotes e
qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 2 da 0090 (Proxmox API e MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-2.md'
```
