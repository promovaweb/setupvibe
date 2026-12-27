# Brief do lote 2 — spec 0106 (Proxmox: administração do nó, API e MCP)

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0104 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

O lote 1 da spec 0106 entregou o núcleo e a CLI da administração do nó:
`shared/proxmox/node.ts` e vinte commands sob `proxmox node` (`show`,
`service`, `update`, `dns`, `time`, `certificate`, `log`, `task` e
`power`). Este lote liga a API do serviço e o MCP. Web, TUI e manuais
ficam para os lotes seguintes.

## As proteções (leia duas vezes)

- **O MCP não derruba nada** (DEC-004): `proxmox_node_action` age sobre um
  serviço não essencial, atualiza a lista de pacotes e muda DNS e fuso. Não
  existe o recurso `power`, nem os campos `allow_essential`,
  `allow_quorum_loss` e `confirm_name`: uma chamada que os peça, ou que
  aponte um serviço essencial, é recusada com a indicação da CLI, da TUI ou
  da web, sem tocar em nada. Toda escrita tem `dry_run` verdadeiro por
  padrão e pede `confirm: true` para executar. Esquema estrito: campo que
  não vale para a ação é recusado, não ignorado.
- **A API mantém todas as proteções do núcleo**: parar um serviço essencial
  termina recusado com qualquer campo; reiniciar ou recarregar um essencial
  pede `allow-essential`; a energia pede `confirm-name` com o nome do nó e
  `allow-quorum-loss` quando o quórum cai; sem eles a operação termina
  recusada, com o motivo.
- **Registros mascarados e limitados** (NFR-002): as rotas `log` e
  `tasks/detail` e o recurso `log` e `task` do MCP devolvem só as últimas
  linhas, com o limite do núcleo (padrão 100, máximo 5000) e a máscara de
  segredos. Não há fluxo. As linhas de registro não entram no histórico de
  operações.
- **O guia não instala**: `update plan` é leitura em toda superfície (rota
  `updates` com o plano junto, ou um parâmetro; escolha o que ficar mais
  simples e diga no relatório) e nunca vira operação de escrita.

## Leia antes

1. `setupvibe/specs/in-progress/0106-proxmox-no/spec.md`, com atenção a
   AC-012 a AC-017, FR-005, FR-006, NFR-001 a NFR-004 e à seção 17 (com a
   DEC-009).
2. `setupvibe/specs/in-progress/0106-proxmox-no/relatorio-lote-1.md`
   inteiro: o formato de cada leitura, os commands e as opções, as recusas,
   a tabela de privilégios e a seção "Para os próximos lotes".
3. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
4. `setupvibe/shared/proxmox/node.ts` e os commands novos em
   `shared/commands/proxmox.ts`.
5. `setupvibe/shared/service/api/operations/catalog.ts`,
   `shared/service/api/routes/proxmox.ts` (as rotas de discos da spec 0105
   e as de cluster da 0103 como modelo de leitura),
   `shared/service/api/openapi.ts`, `shared/mcp/tools.ts` (as tools
   `proxmox_disks*` e `proxmox_cluster*` como modelo) e `shared/parity.ts`.
6. Os testes `setupvibe/shared/tests/proxmox-disks-api.test.ts` e
   `proxmox-disks-mcp.test.ts`, como modelo de montagem.

## Tarefas deste lote

T012 a T017, T027 e T028 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-node-api.test.ts`
   (AC-012, AC-013, AC-014) e `shared/tests/proxmox-node-mcp.test.ts`
   (AC-015, AC-016, AC-017). Anote o RED no relatório antes do código.
2. T027, API:
   - leituras sob `/api/v1/proxmox/:connection/nodes/:node/`: `status`,
     `services`, `updates`, `updates/changelog` (com `package`), `dns`,
     `time`, `certificates`, `log` (com `lines`, `since` e `service`),
     `tasks` (com `errors`, `type`, `user`, `since`, `limit` e `vmid`) e
     `tasks/detail` (com `upid` e `lines`). Confira que o `:node` não
     colide com rotas que já existem sob `nodes/` (o console da spec 0098);
   - erros no padrão das rotas vizinhas: 400 `invalid_argument`, 401
     `session_required`, 404 `connection_not_found` e `not_found`, 403 da
     permissão com o privilégio que falta e 502 com o tipo da falha;
   - catálogo de operações: `proxmox node service start`, `stop`,
     `restart` e `reload` (com `node` e `allow-essential`),
     `proxmox node update refresh`, `proxmox node dns set` (com `server`
     em lista e `search`), `proxmox node time set` (com `timezone`) e
     `proxmox node power reboot` e `shutdown` (com `confirm-name` e
     `allow-quorum-loss`), todas com `dry_run`. As opções seguem em hífen,
     como as das specs 0104 e 0105;
   - uma operação recusada por plano termina como as outras deste projeto
     (201 com `status: "failed"` e o motivo em `result.error`);
   - OpenAPI: as rotas, os parâmetros e cada campo das leituras;
   - `shared/parity.ts`: os vinte commands. As leituras apontam para as
     rotas novas, as escritas para a rota de operações, sem `key` da TUI (o
     lote 4 preenche).
3. T028, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_node` (`connection`, `node`, `resource` entre `status`,
     `services`, `updates`, `changelog`, `plan`, `dns`, `time`,
     `certificates`, `log`, `tasks` e `task`, e os filtros de cada um em
     `snake_case`). É leitura.
   - `proxmox_node_action` (`connection`, `node`, `resource` entre
     `service`, `updates`, `dns` e `time`, `action` entre `start`, `stop`,
     `restart`, `reload`, `refresh` e `set`, e os campos de cada um), com
     `dry_run` verdadeiro por padrão e `confirm: true` para executar.
     Combinação que não existe é recusada.
   - As de escrita entram no modo `actions` do HTTP como as da spec 0105.
     Atualize a contagem de tools (de 97 para 99), os snapshots e os testes
     de paridade. Os testes antigos que contam as tools do Proxmox têm uma
     lista das tools que vieram depois (`AFTER` em
     `proxmox-create-mcp.test.ts`, e equivalentes em `-hardware-mcp`,
     `-media-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-network-mcp`,
     `-storage-mcp`, `-access-mcp`, `-firewall-mcp`, `-cluster-mcp`,
     `-files-mcp` e `-disks-mcp`): inclua as duas novas. A falha deixada
     pelo lote 1 em `proxmox-mcp-parity.test.ts` precisa sair:
     `node power reboot` e `node power shutdown` ficam na lista de exceções
     com o motivo (o MCP não reinicia nem desliga nó), como o projeto já
     faz para casos iguais.

Decisões já tomadas, para você não parar:

- Se a web ou a TUI precisarem de um dado que a leitura não traz, anote no
  relatório; não invente campo.
- O plano da energia já traz as máquinas ligadas e o quórum: a rota de
  operações com `dry_run` é o caminho da web e da TUI para mostrá-lo; não
  crie rota de leitura só para isso.
- Regra de execução: um comando por vez, de verdade: sem grupos em segundo
  plano, sem laços, sem comandos encadeados com `;` ou `&&`, sem várias
  chamadas de ferramenta na mesma resposta e sem script que rode testes em
  paralelo. O orquestrador não aprova pedido de permissão, e um comando
  assim trava o lote. Não crie arquivos de teste temporários fora da lista
  do brief.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/mcp/tools.ts` e, se a montagem pedir, os arquivos de
  `shared/mcp/` e `shared/service/mcp-http/` que listam tools
- `setupvibe/shared/parity.ts`
- `setupvibe/shared/tests/proxmox-node-api.test.ts` e
  `proxmox-node-mcp.test.ts` (novos)
- testes e snapshots existentes que contam tools, operações ou rotas: ajuste
  o mínimo e liste cada um no relatório
- `setupvibe/shared/proxmox/node.ts` e `shared/commands/proxmox.ts`, só
  para corrigir defeito que os testes novos mostrarem; descreva cada mudança

Não toque em TUI, web, docs nem na spec. O teste de cobertura dos manuais
(`docs-cli-reference`, `docs-mcp-reference`, `docs:coverage`) vai reclamar
dos commands e das tools novos: anote, o lote 5 resolve.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-node-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-node-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato:
`shared/tests/proxmox-node.test.ts`, `proxmox-node-write.test.ts`, `proxmox-disks-mcp.test.ts`,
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
`setupvibe/specs/in-progress/0106-proxmox-no/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido,
o que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0106 (Proxmox nó na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0106-proxmox-no/relatorio-lote-2.md'
```
