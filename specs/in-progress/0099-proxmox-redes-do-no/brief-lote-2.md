# Brief do lote 2 da spec 0099: API e MCP das redes do nó do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0098 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

O lote 1 da spec 0099 entregou o núcleo e a CLI das redes do nó do Proxmox:
`shared/proxmox/network.ts` e os commands `proxmox network list`, `show`,
`create`, `set`, `remove`, `apply` e `revert`. Este lote liga a API do
serviço e o MCP. Web, TUI e manuais ficam para os lotes seguintes.

## A regra da segurança (leia duas vezes)

Uma mudança de rede errada tira o nó da rede (NFR-002, DEC-003, DEC-004):

- Criar, alterar e remover só gravam a mudança pendente. Nenhuma rota e
  nenhuma tool aplica por conta própria: aplicar é uma operação separada,
  pedida por quem chama.
- A proteção da interface de gerência do lote 1 vale igual pela API e pelo
  MCP: a remoção é sempre recusada, e alterar ou aplicar o que a toca pede
  `--allow-management` (`allow_management` no MCP). Não crie atalho.
- No MCP, toda escrita tem `dry_run` verdadeiro por padrão e pede
  `confirm: true` para executar.

## Leia antes

1. `setupvibe/specs/in-progress/0099-proxmox-redes-do-no/spec.md`, com
   atenção a AC-012 a AC-017, FR-004, FR-005, NFR-001 a NFR-003 e à seção 17.
2. `setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-1.md`
   inteiro: o formato da leitura (`{ interfaces, nodes, offlineNodes }`, com
   `pending`, `pendingKnown` e `management` por nó, e `rawType`, `method` e
   `method6` por interface), as escolhas e o que ficou para este lote.
3. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
4. `setupvibe/shared/proxmox/network.ts` e os commands de rede em
   `shared/commands/proxmox.ts`.
5. `setupvibe/shared/service/api/operations/catalog.ts` (`EMPTY_OPTIONS`,
   `ONE_OF`, como o catálogo deriva da paridade),
   `shared/service/api/routes/proxmox.ts` (as rotas de imagens e bridges e a
   rota `cloudinit-dump` como modelo de leitura com parâmetros),
   `shared/service/api/openapi.ts`, `shared/mcp/tools.ts` (as tools
   `proxmox_guest_cloudinit` e `proxmox_guest_cloudinit_action` como modelo
   de leitura e de ação com esquema estrito) e `shared/parity.ts`.
6. Os testes `setupvibe/shared/tests/proxmox-cloudinit-api.test.ts` e
   `proxmox-cloudinit-mcp.test.ts`, como modelo de montagem.

## Tarefas deste lote

T012 a T017, T027 e T028 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-network-api.test.ts`
   (AC-012, AC-013, AC-014) e `shared/tests/proxmox-network-mcp.test.ts`
   (AC-015, AC-016, AC-017). Anote o RED no relatório antes do código.
2. T027, API:
   - `GET /api/v1/proxmox/:connection/network` com `node` e `type`
     opcionais: devolve a leitura do lote 1 (`interfaces`, `nodes` com
     `pending`, `pendingKnown` e `management`, e `offlineNodes`).
   - `GET /api/v1/proxmox/:connection/network/:iface` com `node` (opcional
     quando a conexão tem um só nó): devolve o detalhe com `usedBy`.
   - Erros no padrão das rotas vizinhas: 400 `invalid_argument` (tipo
     inválido), 401 `session_required`, 404 `not_found` (conexão, nó ou
     interface, com os que existem), 403 da permissão e 502 com o tipo da
     falha.
   - Catálogo de operações: `proxmox network create`, `set`, `remove`,
     `apply` e `revert` em `POST /api/v1/operations`, com as opções de cada
     command. Opção que o command não tem é recusada. `--address`,
     `--gateway`, `--address6`, `--gateway6`, `--comment`, `--mtu`,
     `--ports` e `--bond-primary` aceitam valor vazio (`EMPTY_OPTIONS`).
     `--ports` e `--members` aceitam texto com vírgulas ou lista de textos,
     que vira o texto com vírgulas.
   - Uma operação recusada pela proteção da gerência termina como as outras
     recusas de plano deste projeto (201 com `status: "failed"`, o motivo em
     `result.error` e nada enviado ao Proxmox). Confira como as specs 0096 e
     0097 fazem e siga igual.
   - OpenAPI: as duas rotas, os parâmetros e cada campo da leitura.
   - `shared/parity.ts`: os sete commands. As leituras apontam para as rotas
     novas, as escritas para a rota de operações com `--yes`, sem `key` da
     TUI (o lote 4 preenche).
3. T028, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_network` (`connection`, `node`, `type`, `iface`): sem `iface`
     devolve a leitura; com `iface`, o detalhe. É leitura.
   - `proxmox_network_action` (`connection`, `node`, `action` entre
     `create`, `set`, `remove`, `apply` e `revert`; para `create`: `type`,
     `name` e os campos; para `set` e `remove`: `iface`; campos: `ports` e
     `members` (listas), `vlan_aware`, `bond_mode`, `bond_primary`,
     `vlan_device`, `vlan_id`, `address`, `gateway`, `address6`, `gateway6`,
     `mtu`, `autostart`, `comment`; `allow_management` em `set` e `apply`),
     com `dry_run` verdadeiro por padrão e `confirm: true` para executar.
     Campo que não vale para a ação é recusado, não ignorado. Texto vazio
     num campo de endereço, gateway, MTU ou comentário tira o campo, como na
     CLI. Esquema estrito: campo desconhecido é recusado.
   - As de escrita entram no modo `actions` do HTTP como as das specs 0096 e
     0097. Atualize a contagem de tools (de 83 para 85), os snapshots e os
     testes de paridade. Os testes antigos que contam as tools do Proxmox têm
     uma lista das tools que vieram depois (`AFTER` em
     `proxmox-create-mcp.test.ts`, e equivalentes em
     `proxmox-hardware-mcp.test.ts`, `proxmox-media-mcp.test.ts`,
     `proxmox-cloudinit-mcp.test.ts` e `proxmox-console-mcp.test.ts`):
     inclua as duas novas. A falha deixada pelo lote 1 em
     `proxmox-mcp-parity.test.ts` precisa sair.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/mcp/tools.ts` e, se a montagem pedir, os arquivos de
  `shared/mcp/` e `shared/service/mcp-http/` que listam tools
- `setupvibe/shared/parity.ts`
- `setupvibe/shared/tests/proxmox-network-api.test.ts` e
  `proxmox-network-mcp.test.ts` (novos)
- testes e snapshots existentes que contam tools, operações ou rotas: ajuste
  o mínimo e liste cada um no relatório
- `setupvibe/shared/proxmox/network.ts` e `shared/commands/proxmox.ts`, só
  para corrigir defeito que os testes novos mostrarem; descreva cada mudança

Não toque em TUI, web, docs nem na spec. O teste de cobertura dos manuais
(`docs-cli-reference`, `docs-mcp-reference`, `docs:coverage`) vai reclamar
dos commands e das tools novos: anote, o lote 5 resolve.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-network-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-network-mcp.test.ts < /dev/null)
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
`setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido,
o que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0099 (Proxmox redes do nó na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0099-proxmox-redes-do-no/relatorio-lote-2.md'
```
