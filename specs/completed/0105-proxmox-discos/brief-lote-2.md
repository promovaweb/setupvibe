# Brief do lote 2 da spec 0105 (Proxmox: discos do nó, SMART e pools de armazenamento, API e MCP)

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

O lote 1 da spec 0105 entregou o núcleo e a CLI dos discos do nó:
`shared/proxmox/disks.ts` e oito commands (`proxmox disk list`, `show`,
`init`, `wipe`, e `proxmox disk pool list`, `show`, `create`, `remove`).
Este lote liga a API do serviço e o MCP. Web, TUI e manuais ficam para os
lotes seguintes.

## As proteções (leia duas vezes)

- **O MCP não apaga dados** (DEC-004): `proxmox_disks_action` inicializa um
  disco vazio e cria um pool. Não existe ação de limpar disco nem de
  remover pool, nem os campos `confirm`, `confirm_name`, `cleanup_disks` e
  `cleanup_config` com esse sentido: uma chamada que os peça é recusada com
  a indicação da CLI, da TUI ou da web, sem tocar em nada. Toda escrita tem
  `dry_run` verdadeiro por padrão e pede `confirm: true` para executar.
  Esquema estrito: campo que não vale para a ação é recusado, não ignorado.
- **A API mantém todas as proteções do núcleo**: disco do sistema, disco em
  uso, pool com disco de máquina e pool do sistema recusam com qualquer
  campo. `proxmox disk wipe` pela rota de operações pede `confirm` com o
  caminho do disco, e `proxmox disk pool remove` pede `confirm_name` com o
  nome; sem eles a operação termina recusada, com o motivo.
- **O plano aceito vai junto**: as funções `run*` do núcleo recebem o plano
  mostrado (`shown`) para comparar o número de série e o tamanho do disco
  antes de escrever (relatório do lote 1, "Para os próximos lotes"). A rota
  de operações e a tool passam esse plano: quem executa primeiro planeja no
  mesmo pedido e compara, como o command faz. Um teste cobre o disco que
  mudou entre o plano e a execução.
- **Limpar só pela conexão local** (DEC-009): por token a operação de
  limpar termina recusada com o comando do nó.

## Leia antes

1. `setupvibe/specs/in-progress/0105-proxmox-discos/spec.md`, com atenção a
   AC-012 a AC-017, FR-005, FR-006, NFR-001 a NFR-004 e à seção 17 (com a
   DEC-009).
2. `setupvibe/specs/in-progress/0105-proxmox-discos/relatorio-lote-1.md`
   inteiro: o formato de cada leitura, os commands e as opções, as recusas,
   a tabela de privilégios e a seção "Para os próximos lotes".
3. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
4. `setupvibe/shared/proxmox/disks.ts` e os commands novos em
   `shared/commands/proxmox.ts`.
5. `setupvibe/shared/service/api/operations/catalog.ts`,
   `shared/service/api/routes/proxmox.ts` (as rotas do cluster da spec 0103
   e as de arquivos da 0104 como modelo de leitura),
   `shared/service/api/openapi.ts`, `shared/mcp/tools.ts` (as tools
   `proxmox_cluster*` e `proxmox_files*` como modelo) e `shared/parity.ts`.
6. Os testes `setupvibe/shared/tests/proxmox-cluster-api.test.ts`,
   `proxmox-cluster-mcp.test.ts` e `proxmox-files-mcp.test.ts`, como modelo
   de montagem.

## Tarefas deste lote

T012 a T017, T027 e T028 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-disks-api.test.ts`
   (AC-012, AC-013, AC-014) e `shared/tests/proxmox-disks-mcp.test.ts`
   (AC-015, AC-016, AC-017). Anote o RED no relatório antes do código.
2. T027, API:
   - leituras sob `/api/v1/proxmox/:connection/`: `disks` (com `node` e
     `unused`), `disks/detail` (com `node` e `disk`), `disk-pools` (com
     `node` e `kind`) e `disk-pools/detail` (com `node`, `kind` e `name`);
   - erros no padrão das rotas vizinhas: 400 `invalid_argument`, 401
     `session_required`, 404 `connection_not_found` e `not_found`, 403 da
     permissão com o privilégio que falta e 502 com o tipo da falha;
   - catálogo de operações: `proxmox disk init`, `disk wipe` (com
     `confirm`), `disk pool create` (com `kind`, `device` em lista,
     `no_storage`, `raid`, `ashift`, `compression`, `filesystem`) e
     `disk pool remove` (com `kind`, `confirm_name`, `cleanup_config`,
     `cleanup_disks`, `volume_group`), todas com `node` e `dry_run`;
   - uma operação recusada por plano termina como as outras deste projeto
     (201 com `status: "failed"` e o motivo em `result.error`);
   - OpenAPI: as rotas, os parâmetros e cada campo das leituras;
   - `shared/parity.ts`: os oito commands. As leituras apontam para as
     rotas novas, as escritas para a rota de operações, sem `key` da TUI (o
     lote 4 preenche).
3. T028, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_disks` (`connection`, `resource` entre `disks`, `disk`,
     `pools` e `pool`, e os filtros `node`, `unused`, `disk`, `kind` e
     `name`). É leitura.
   - `proxmox_disks_action` (`connection`, `node`, `resource` entre `disk`
     e `pool`, `action` entre `init` e `create`, e os campos de cada um em
     `snake_case`), com `dry_run` verdadeiro por padrão e `confirm: true`
     para executar. Combinação que não existe é recusada.
   - As de escrita entram no modo `actions` do HTTP como as da spec 0104.
     Atualize a contagem de tools (de 95 para 97), os snapshots e os testes
     de paridade. Os testes antigos que contam as tools do Proxmox têm uma
     lista das tools que vieram depois (`AFTER` em
     `proxmox-create-mcp.test.ts`, e equivalentes em `-hardware-mcp`,
     `-media-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-network-mcp`,
     `-storage-mcp`, `-access-mcp`, `-firewall-mcp`, `-cluster-mcp` e
     `-files-mcp`): inclua as duas novas. A falha deixada pelo lote 1 em
     `proxmox-mcp-parity.test.ts` precisa sair: `disk wipe` e
     `disk pool remove` ficam na lista de exceções com o motivo (o MCP não
     apaga dados), como o projeto já faz para casos iguais.

Decisões já tomadas, para você não parar:

- Se a web ou a TUI precisarem de um dado que a leitura não traz, anote no
  relatório; não invente campo.
- A leitura de discos com SMART pode demorar: siga o limite e o aviso que o
  núcleo já tem.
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
- `setupvibe/shared/tests/proxmox-disks-api.test.ts` e
  `proxmox-disks-mcp.test.ts` (novos)
- testes e snapshots existentes que contam tools, operações ou rotas: ajuste
  o mínimo e liste cada um no relatório
- `setupvibe/shared/proxmox/disks.ts` e `shared/commands/proxmox.ts`, só
  para corrigir defeito que os testes novos mostrarem; descreva cada mudança

Não toque em TUI, web, docs nem na spec. O teste de cobertura dos manuais
(`docs-cli-reference`, `docs-mcp-reference`, `docs:coverage`) vai reclamar
dos commands e das tools novos: anote, o lote 5 resolve.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-disks-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-disks-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato:
`shared/tests/proxmox-disks.test.ts`, `proxmox-disks-write.test.ts`,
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
`setupvibe/specs/in-progress/0105-proxmox-discos/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido,
o que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0105 (Proxmox discos na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0105-proxmox-discos/relatorio-lote-2.md'
```
