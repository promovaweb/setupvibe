# Brief do lote 2 da spec 0104 (Proxmox: enviar arquivos, modelo de imagem de nuvem e arquivos de cloud-init, API e MCP)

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0103 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

O lote 1 da spec 0104 entregou o núcleo e a CLI: `shared/proxmox/files.ts`,
o envio em fluxo no transporte, sete commands novos (`image targets`,
`image upload`, `image template`, `snippet list|show|write|remove`),
`--kind disk` em `image list` e `image download`, e as quatro opções de
`cicustom` em `guest cloudinit set`. Este lote liga a API do serviço e o
MCP. Web, TUI e manuais ficam para os lotes seguintes.

## As proteções (leia duas vezes)

- **Envio em fluxo de ponta a ponta**: `POST
  /api/v1/proxmox/:connection/images/upload` recebe o arquivo no corpo da
  requisição (não multipart: o corpo é o arquivo, e `node`, `storage`,
  `filename`, `kind`, `checksum`, `checksum_algorithm`, `overwrite` e
  `dry_run` vêm na consulta; o tamanho vem do `Content-Length`, que é
  obrigatório, porque o Proxmox o exige). O serviço repassa o fluxo ao
  núcleo sem `arrayBuffer()`, sem `text()`, sem `formData()` e sem gravar
  em disco. Um teste confere isso com um corpo em pedaços e um transporte
  falso que conta os pedaços. Com `dry_run`, o corpo não é lido e a
  resposta é o plano. A resposta do envio é a operação, com o progresso
  pelos bytes repassados nos eventos, como as outras operações longas.
  Cliente que fecha a conexão no meio: o envio ao Proxmox é cancelado e a
  operação termina como cancelada.
- **Conteúdo de snippet é segredo possível** (DEC-004): não passa pela rota
  de operações. `GET /snippets/content?volume=` devolve o conteúdo
  mascarado, só com sessão (chave de API: 403 `session_required`), e numa
  conexão por token responde 409 com o caminho no nó. `PUT
  /snippets/content` grava (corpo JSON com `name`, `storage`, `node`,
  `content`, `overwrite` e `dry_run`), só com sessão; o conteúdo não entra
  no histórico de operações, no registro nem em mensagem de erro, e passa
  de 1 MiB vira 413 `too_large`. Um teste procura o valor em tudo o que foi
  gravado. Não há `reveal` na API.
- **No MCP não há conteúdo de arquivo**: `proxmox_files_action` envia uma
  imagem e grava um snippet a partir de um caminho na máquina onde o
  SetupVibe roda (`path`), nunca de um campo de conteúdo; a tool não lê o
  conteúdo de um snippet (o recurso `snippets` lista). Não existem
  `overwrite`, `force` nem `reveal` no MCP: o que os pede é recusado com a
  indicação da CLI, da TUI ou da web. Toda escrita tem `dry_run` verdadeiro
  por padrão e pede `confirm: true` para executar. `image remove` pelo MCP
  segue a regra que as outras imagens já usam nele.

## Leia antes

1. `setupvibe/specs/in-progress/0104-proxmox-arquivos/spec.md`, com atenção
   a AC-012 a AC-017, FR-005, FR-006, NFR-001 a NFR-004 e à seção 17 (com a
   DEC-009).
2. `setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-1.md`
   inteiro: o formato de cada leitura, os commands e as opções, as recusas
   por tipo de conexão, `runImageUpload` e o `onProgress`, a tabela de
   privilégios e a seção "Para os próximos lotes" (o campo `custom`: na
   API, mantenha o que já existe e acrescente o objeto por parte num campo
   novo, sem quebrar quem lê o texto).
3. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
4. `setupvibe/shared/proxmox/files.ts`, `images.ts`, `cloudinit.ts` e os
   commands novos em `shared/commands/proxmox.ts`.
5. `setupvibe/shared/service/api/operations/catalog.ts`,
   `shared/service/api/routes/proxmox.ts` (as rotas de imagens que já
   existem, as do cluster da spec 0103 como modelo de leitura, e as rotas
   próprias com sessão das specs 0100 e 0101 como modelo de segredo),
   `shared/service/api/openapi.ts`, `shared/mcp/tools.ts` (as tools
   `proxmox_cluster` e `proxmox_cluster_action` como modelo) e
   `shared/parity.ts`.
6. Os testes `setupvibe/shared/tests/proxmox-cluster-api.test.ts`,
   `proxmox-cluster-mcp.test.ts` e `proxmox-access-api.test.ts` (segredo
   fora do histórico), como modelo de montagem.

## Tarefas deste lote

T012 a T017, T027 e T028 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-files-api.test.ts`
   (AC-012, AC-013, AC-014) e `shared/tests/proxmox-files-mcp.test.ts`
   (AC-015, AC-016, AC-017). Anote o RED no relatório antes do código.
2. T027, API:
   - leituras sob `/api/v1/proxmox/:connection/`: `images` (já existe:
     acrescente o tipo `disk` e o filtro), `image-targets`, `snippets` (com
     `storage` e `node`) e `snippets/content`;
   - as duas rotas de escrita próprias descritas acima;
   - erros no padrão das rotas vizinhas: 400 `invalid_argument`, 401
     `session_required`, 404 `connection_not_found` e `not_found`, 403 da
     permissão, 409 do conteúdo por token, 411 sem `Content-Length`, 413
     `too_large` e 502 com o tipo da falha;
   - catálogo de operações: `image download` com `kind` `disk`,
     `image template`, `image remove` (já existe: confira que vale para
     disco), `snippet remove` (com `force`) e as quatro opções de
     `cicustom` em `guest cloudinit set`; `image upload` e `snippet write`
     não entram na rota de operações (400 com a indicação da rota própria);
   - uma operação recusada por plano termina como as outras deste projeto
     (201 com `status: "failed"` e o motivo em `result.error`);
   - OpenAPI: as rotas, os parâmetros, o corpo binário do envio e cada
     campo das leituras;
   - `shared/parity.ts`: os commands novos. As leituras apontam para as
     rotas novas, as escritas para a rota de operações com `--yes` ou para
     a rota própria, sem `key` da TUI (o lote 4 preenche).
3. T028, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_files` (`connection`, `resource` entre `images`, `targets` e
     `snippets`, e os filtros `kind`, `storage` e `node`). É leitura.
   - `proxmox_files_action` (`connection`, `resource` entre `image`,
     `template`, `snippet` e `cloudinit`, `action` entre `upload`,
     `download`, `create`, `write`, `remove` e `set`, conforme o recurso, e
     os campos de cada um em `snake_case`), com `dry_run` verdadeiro por
     padrão e `confirm: true` para executar. Combinação que não existe é
     recusada. Campo que não vale para a ação é recusado, não ignorado.
     Esquema estrito, sem campo de conteúdo.
   - As de escrita entram no modo `actions` do HTTP como as da spec 0103.
     Atualize a contagem de tools (de 93 para 95), os snapshots e os testes
     de paridade. Os testes antigos que contam as tools do Proxmox têm uma
     lista das tools que vieram depois (`AFTER` em
     `proxmox-create-mcp.test.ts`, e equivalentes em `-hardware-mcp`,
     `-media-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-network-mcp`,
     `-storage-mcp`, `-access-mcp`, `-firewall-mcp` e `-cluster-mcp`):
     inclua as duas novas. A falha deixada pelo lote 1 em
     `proxmox-mcp-parity.test.ts` precisa sair: `snippet show` fica numa
     lista de exceções com o motivo (o MCP não lê conteúdo), ou atrás da
     tool de leitura que o recusa, como o projeto já fizer para casos
     iguais.

Decisões já tomadas, para você não parar:

- Se a web ou a TUI precisarem de um dado que a leitura não traz, anote no
  relatório; não invente campo.
- O envio pela API não tem limite de tamanho próprio: o limite é o espaço
  livre do armazenamento, conferido no plano. Se o servidor HTTP do serviço
  tiver um limite de corpo padrão, levante-o só nessa rota e registre.
- Regra de execução: um comando por vez, de verdade: sem grupos em segundo
  plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
  chamadas de ferramenta na mesma resposta e sem script que rode testes em
  paralelo. O orquestrador não aprova pedido de permissão, e um comando
  assim trava o lote. Não crie arquivos de teste temporários fora da lista
  do brief.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts` e, se a rota de envio em fluxo pedir, o servidor HTTP do serviço em `shared/service/` (só o necessário para o corpo em fluxo; liste cada mudança)
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/mcp/tools.ts` e, se a montagem pedir, os arquivos de
  `shared/mcp/` e `shared/service/mcp-http/` que listam tools
- `setupvibe/shared/parity.ts`
- `setupvibe/shared/tests/proxmox-files-api.test.ts` e
  `proxmox-files-mcp.test.ts` (novos)
- testes e snapshots existentes que contam tools, operações ou rotas: ajuste
  o mínimo e liste cada um no relatório
- `setupvibe/shared/proxmox/files.ts`, `images.ts`, `cloudinit.ts`, `transport.ts` e `shared/commands/proxmox.ts`, só
  para corrigir defeito que os testes novos mostrarem; descreva cada mudança

Não toque em TUI, web, docs nem na spec. O teste de cobertura dos manuais
(`docs-cli-reference`, `docs-mcp-reference`, `docs:coverage`) vai reclamar
dos commands e das tools novos: anote, o lote 5 resolve.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-files-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-files-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato:
`shared/tests/proxmox-files.test.ts`, `proxmox-files-write.test.ts`,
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
`setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido,
o que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0104 (Proxmox arquivos na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0104-proxmox-arquivos/relatorio-lote-2.md'
```
