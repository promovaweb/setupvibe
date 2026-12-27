# Brief do lote 2 da spec 0100: API e MCP dos armazenamentos do Proxmox

Você é um subagente. O orquestrador (terminal `t5zj`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Rode um comando simples por vez, sem laços nem arrays do shell.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos
  comandos de teste.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Nunca use `rm` com variável ou curinga (`rm $X/*`, `rm -rf "$DIR"`): a
  guarda da máquina barra e abre um diálogo que ninguém vai responder.
  Apague por caminho literal, um arquivo por comando. Se algum comando for
  barrado, não insista: siga por outro caminho e anote no relatório.
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o programa `pvesh`, o
  `service.db` real, o cofre real nem a pasta `~/.setupvibe` real. Use o
  transporte falso e os bancos temporários que os testes
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0099 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

O lote 1 da spec 0100 entregou o núcleo e a CLI dos armazenamentos do
Proxmox: `shared/proxmox/storage.ts` e os commands `proxmox storage list`,
`show`, `create`, `set` e `remove`. Este lote liga a API do serviço e o MCP.
Web, TUI e manuais ficam para os lotes seguintes.

## A regra do segredo (leia duas vezes)

A senha de um armazenamento não passa por operação nem por agente (NFR-002,
DEC-003):

- `POST /api/v1/operations` não aceita `password`, `password-stdin` nem
  `password-env` nos três commands: a resposta é 400 e o valor não é
  repetido. Criar armazenamento CIFS ou Proxmox Backup Server pela rota de
  operações é recusado com a indicação da rota própria.
- A senha entra só por duas rotas próprias, com sessão, no modelo de
  `POST /api/v1/proxmox/connections` (leia como ela recebe o segredo do
  token e chama o command com o segredo pela entrada, sem gravar o corpo):
  `POST /api/v1/proxmox/:connection/storages` (cria, com ou sem senha) e
  `PUT /api/v1/proxmox/:connection/storages/:storage/secret` (troca a
  senha). O corpo dessas rotas não entra no histórico de operações, no
  registro nem em mensagem de erro; a resposta diz só que a senha foi
  definida.
- No MCP não existe campo de senha nem de chave. `proxmox_storage_action`
  recusa criar `cifs` (com usuário) e `pbs` e recusa qualquer campo de
  segredo, sem repetir o valor, indicando a CLI, a TUI ou a web.
- As proteções do lote 1 (armazenamento do sistema, discos de máquinas,
  `--force`) valem iguais pela API e pelo MCP. No MCP, toda escrita tem
  `dry_run` verdadeiro por padrão e pede `confirm: true` para executar.

## Leia antes

1. `setupvibe/specs/in-progress/0100-proxmox-armazenamentos/spec.md`, com
   atenção a AC-012 a AC-017, FR-003, FR-004, NFR-001 a NFR-004 e à seção
   17.
2. `setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-1.md`
   inteiro: o formato da leitura, as escolhas (conexão local não aceita
   senha; `hasPassword` inferido; `system` só para `local`; quando `--force`
   é pedido) e o que ficou para este lote.
3. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
4. `setupvibe/shared/proxmox/storage.ts` e os commands de armazenamento em
   `shared/commands/proxmox.ts`.
5. `setupvibe/shared/service/api/operations/catalog.ts` (`EMPTY_OPTIONS`,
   `ONE_OF`, `TERMINAL_ONLY`, como o catálogo deriva da paridade),
   `shared/service/api/routes/proxmox.ts` (a rota de conexões com segredo e
   as rotas de rede da spec 0099 como modelo de leitura),
   `shared/service/api/openapi.ts`, `shared/mcp/tools.ts` (as tools
   `proxmox_network` e `proxmox_network_action` como modelo, e
   `proxmox_connection_add`, que não recebe o segredo) e `shared/parity.ts`.
6. Os testes `setupvibe/shared/tests/proxmox-network-api.test.ts` e
   `proxmox-network-mcp.test.ts`, como modelo de montagem.

## Tarefas deste lote

T012 a T017, T027 e T028 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-storage-api.test.ts`
   (AC-012, AC-013, AC-014) e `shared/tests/proxmox-storage-mcp.test.ts`
   (AC-015, AC-016, AC-017). Em cada superfície, pelo menos um caso procura
   o valor da senha em toda a saída, no histórico de operações e no registro
   e não acha. Anote o RED no relatório antes do código.
2. T027, API:
   - `GET /api/v1/proxmox/:connection/storages` com `type`, `content` e
     `node` opcionais: devolve a leitura do lote 1.
   - `GET /api/v1/proxmox/:connection/storages/:storage`: o detalhe com
     `usedBy`.
   - `POST /api/v1/proxmox/:connection/storages`: corpo com `name`, `type`,
     os campos do tipo e `password` opcional; `dry_run` devolve o plano.
     Valida como o command, responde 409 `conflict` para nome repetido e
     422 `invalid_field` com `details.field`, como a rota de conexões.
   - `PUT /api/v1/proxmox/:connection/storages/:storage/secret`: corpo com
     `password`.
   - Erros no padrão das rotas vizinhas: 400 `invalid_argument`, 401
     `session_required`, 404 `connection_not_found` e `not_found` (com os
     que existem), 403 da permissão e 502 com o tipo da falha.
   - Catálogo de operações: `proxmox storage create`, `set` e `remove`, com
     as opções de cada command menos as de senha. `--nodes`,
     `--mount-options`, `--namespace`, `--prune-backups` e `--comment` (se o
     command tiver) aceitam valor vazio. `--content` e `--nodes` aceitam
     texto com vírgulas ou lista de textos.
   - Uma operação recusada por plano termina como as outras deste projeto
     (201 com `status: "failed"` e o motivo em `result.error`).
   - OpenAPI: as quatro rotas, os parâmetros, cada campo da leitura, e a
     nota de que o corpo com senha não é gravado.
   - `shared/parity.ts`: os cinco commands. As leituras apontam para as
     rotas novas, `create` para `POST /storages`, `set` e `remove` para a
     rota de operações com `--yes`, sem `key` da TUI (o lote 4 preenche).
3. T028, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_storage_config` (`connection`, `storage`, `type`, `content`,
     `node`): sem `storage` devolve a lista; com `storage`, o detalhe. É
     leitura. A tool `proxmox_storage` segue como está.
   - `proxmox_storage_action` (`connection`, `action` entre `create`, `set`
     e `remove`, `storage`, e os campos: `type`, `content` e `nodes`
     (listas), `enabled`, `force`, `path`, `server`, `export`,
     `mount_options`, `share`, `username`, `domain`, `smb_version`,
     `datastore`, `namespace`, `fingerprint`, `vgname`, `thinpool`, `pool`,
     `prune_backups`), com `dry_run` verdadeiro por padrão e `confirm: true`
     para executar. Campo que não vale para a ação é recusado, não
     ignorado. Esquema estrito: campo desconhecido é recusado.
   - As de escrita entram no modo `actions` do HTTP como as da spec 0099.
     Atualize a contagem de tools (de 85 para 87), os snapshots e os testes
     de paridade. Os testes antigos que contam as tools do Proxmox têm uma
     lista das tools que vieram depois (`AFTER` em
     `proxmox-create-mcp.test.ts`, e equivalentes em `-hardware-mcp`,
     `-media-mcp`, `-cloudinit-mcp`, `-console-mcp` e `-network-mcp`):
     inclua as duas novas. A falha deixada pelo lote 1 em
     `proxmox-mcp-parity.test.ts` precisa sair.

Decisões já tomadas, para você não parar:

- Conexão local: como o lote 1 decidiu, criar com senha é recusado antes da
  escrita, também nas rotas novas.
- Se a web ou a TUI precisarem de um dado que a leitura não traz, anote no
  relatório; não invente campo.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/mcp/tools.ts` e, se a montagem pedir, os arquivos de
  `shared/mcp/` e `shared/service/mcp-http/` que listam tools
- `setupvibe/shared/parity.ts`
- `setupvibe/shared/tests/proxmox-storage-api.test.ts` e
  `proxmox-storage-mcp.test.ts` (novos)
- testes e snapshots existentes que contam tools, operações ou rotas: ajuste
  o mínimo e liste cada um no relatório
- `setupvibe/shared/proxmox/storage.ts` e `shared/commands/proxmox.ts`, só
  para corrigir defeito que os testes novos mostrarem; descreva cada mudança

Não toque em TUI, web, docs nem na spec. O teste de cobertura dos manuais
(`docs-cli-reference`, `docs-mcp-reference`, `docs:coverage`) vai reclamar
dos commands e das tools novos: anote, o lote 5 resolve.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-storage-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-storage-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato:
`shared/tests/proxmox-network.test.ts`, `proxmox-network-write.test.ts`,
`mcp-tools.test.ts`, `mcp-stdio-parity.test.ts`, `proxmox-mcp-parity.test.ts`,
`parity.test.ts`, `service-api-openapi.test.ts`,
`service-api-parity-ops.test.ts`, `proxmox-create-mcp.test.ts`,
`proxmox-hardware-mcp.test.ts`, `proxmox-media-mcp.test.ts`,
`proxmox-cloudinit-mcp.test.ts`, `proxmox-console-mcp.test.ts` e
`proxmox-api.test.ts`. Registre o resultado de cada um. A máquina está com
pouca memória e carregada: um comando por vez, sem laços nem grupos
simultâneos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido,
o que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0100 (Proxmox armazenamentos na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0100-proxmox-armazenamentos/relatorio-lote-2.md'
```
