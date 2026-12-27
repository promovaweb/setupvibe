# Relatório do lote 2: cluster e alta disponibilidade na API e no MCP

Tarefas T012 a T017, T027 e T028 da spec 0103. O lote está pronto para
revisão: os testes pedidos no brief passam e o typecheck sai limpo.

## O que passou a existir

**API**

- Oito leituras em `/api/v1/proxmox/:connection/`: `cluster/status`,
  `cluster/options`, `cluster/join-info`, `ha/status`, `ha/resources`,
  `ha/resources/:vmid`, `ha/groups` e `ha/groups/:group`. Cada uma devolve os
  dados do command equivalente.
- Doze operações no catálogo, uma por escrita de `proxmox cluster` e
  `proxmox ha`.
- A entrada num cluster só tem plano. A execução termina como `failed`, com o
  motivo e o `pvecm add`, e nada vai ao Proxmox.
- Não há campo de senha. `password` responde 400 `unknown_option`, sem repetir
  o valor. `http-proxy` com usuário e senha responde 400 `invalid_argument`
  antes de a operação ser gravada, também sem o valor.

**MCP**

- `proxmox_cluster`, de leitura: `status`, `options`, `join_info`,
  `ha_status`, `ha_resources` e `ha_groups`. O campo `name` traz o detalhe nos
  dois últimos.
- `proxmox_cluster_action`: muda as opções do datacenter, as máquinas e os
  grupos da alta disponibilidade. Planeja por padrão e só executa com
  `dry_run: false` e `confirm: true`.
- Criar cluster, entrar num cluster e remover nó são recusados, com o `pvecm`
  a rodar no nó e a indicação de CLI, TUI ou web.
- Totais: 93 tools registradas pelo SetupVibe, 44 delas `proxmox_*`.

## Arquivos

Criados:

- `shared/tests/proxmox-cluster-api.test.ts` (17 casos: AC-012 com 4, AC-013
  com 6 e AC-014 com 7)
- `shared/tests/proxmox-cluster-mcp.test.ts` (14 casos: AC-015 com 4, AC-016
  com 5 e AC-017 com 5)

Alterados:

- `shared/service/api/routes/proxmox.ts`: rotas e schemas
- `shared/service/api/operations/catalog.ts`: textos vazios aceitos, listas em
  `nodes` e a recusa da credencial do proxy
- `shared/service/api/openapi.ts`: descrição da tag, resumos e textos
- `shared/parity.ts`: 8 leituras, 12 operações e 2 dados
- `shared/mcp/tools.ts`: as duas tools

`shared/proxmox/cluster.ts` e `shared/commands/proxmox.ts` ficaram intactos.
`shared/service/mcp-http/` não precisou de mudança.

## RED observado antes do código

| Arquivo | Resultado | Motivo |
| --- | --- | --- |
| `proxmox-cluster-api.test.ts` | 0 pass, 17 fail | rotas 404 e operações `command_not_allowed` |
| `proxmox-cluster-mcp.test.ts` | 0 pass, 14 fail | tools inexistentes |

Depois do RED, um caso do AC-014 na API foi corrigido no teste. O servidor
falso negava com 403 também `/cluster/resources`. Pelo que sei do Proxmox, essa
lista é filtrada pelo que o token vê, em vez de negada; isso não foi conferido
num servidor real. Se um servidor negar essa rota, o 403 de `ha/resources` sai
sem o nome do privilégio.

## Verificações

Formato dos testes:
`(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/<arquivo> < /dev/null)`.
Contagem da última execução de cada um:

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `proxmox-cluster-api.test.ts` | 17 | 0 |
| `proxmox-cluster-mcp.test.ts` | 14 | 0 |
| `proxmox-cluster.test.ts` | 14 | 0 |
| `proxmox-cluster-write.test.ts` | 35 | 0 |
| `mcp-tools.test.ts` | 20 | 0 |
| `mcp-stdio-parity.test.ts` | 6 | 0 |
| `proxmox-mcp-parity.test.ts` | 10 | 0 |
| `parity.test.ts` | 3 | 0 |
| `service-api-openapi.test.ts` | 3 | 0 |
| `service-api-parity-ops.test.ts` | 12 | 0 |
| `proxmox-create-mcp.test.ts` | 15 | 0 |
| `proxmox-hardware-mcp.test.ts` | 15 | 0 |
| `proxmox-media-mcp.test.ts` | 14 | 0 |
| `proxmox-cloudinit-mcp.test.ts` | 14 | 0 |
| `proxmox-console-mcp.test.ts` | 11 | 0 |
| `proxmox-api.test.ts` | 15 | 0 |
| `proxmox-network-mcp.test.ts` (extra) | 17 | 0 |
| `proxmox-storage-mcp.test.ts` (extra) | 13 | 0 |
| `proxmox-access-mcp.test.ts` (extra) | 15 | 0 |
| `proxmox-firewall-mcp.test.ts` (extra) | 13 | 0 |
| `proxmox-firewall-api.test.ts` (extra) | 15 | 0 |

`(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`: saída 0, sem
erros.

## Testes antigos ajustados

- `proxmox-mcp-parity.test.ts`: as duas tools nas listas, uma chamada por
  leitura e por ação, e `proxmox cluster create`, `proxmox cluster join` e
  `proxmox cluster node remove` como exceções, com o motivo. A falha que o
  lote 1 deixou pendente aqui está resolvida.
- `mcp-tools.test.ts`: as duas tools na lista e total de 91 para 93.
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: 8 linhas a mais, das duas
  tools. Conferi a diferença antes de atualizar.
- `proxmox-access-mcp`, `-cloudinit-mcp`, `-console-mcp`, `-create-mcp`,
  `-hardware-mcp`, `-media-mcp`, `-network-mcp` e `-storage-mcp`: as duas tools
  na lista `AFTER`.
- `proxmox-firewall-mcp.test.ts`: ganhou a lista `AFTER`; as contagens dele
  continuam 42 e 91.

## Escolhas para conferir

- Máquina fora da alta disponibilidade em `ha/resources/:vmid` responde 404
  `not_found`, e não `guest_not_found`, porque a máquina pode existir.
- Nome digitado errado ou ausente, nó ligado, nó da conexão e quórum são
  recusados pelo command: a operação termina como `failed`, com o motivo em
  `result.error`.
- `--group` vazio em `ha resource add` é aceito e omitido, como na CLI.

## Para os próximos lotes

- **Web**: a API recusa quebra de linha em `description` das opções do
  datacenter, a mesma regra das outras operações. A CLI e o MCP aceitam. O
  formulário da web precisa de campo de uma linha ou de uma mudança no
  catálogo.
- **Web**: para desligar `restricted` ou `nofailback` num grupo, envie
  `no-restricted` ou `no-nofailback`. O valor `false` é ignorado, como nas
  outras operações.
- **TUI**: as linhas novas de `parity.ts` estão sem tecla; entram com a tela.
- **Manuais**: a cobertura deve reclamar dos commands e das tools novos.

## O que não foi conferido

- Nada foi testado num Proxmox real nem com o `pvesh`.
- `bun run validate`, `docs:coverage`, `docs-cli-reference` e
  `docs-mcp-reference` não foram rodados.
- Os demais testes da suíte, inclusive os da web e da TUI, não foram rodados.

## Desvios das regras do brief

- **Um comando por resposta.** Enviei mais de uma chamada na mesma resposta
  várias vezes, na leitura inicial, na escrita dos testes e nas verificações.
  Uma dessas respostas juntou um teste e o typecheck; outras, dois testes. Não
  confirmei se chegaram a rodar ao mesmo tempo.
- **Encadeamento.** Algumas leituras usaram `;`, e a última execução do
  typecheck também, para mostrar o código de saída.
- **Scripts auxiliares.** As edições saíram por seis scripts Node na pasta
  temporária da sessão, fora do repositório. Eles continuam lá.

Nenhum processo foi encerrado, nenhum arquivo foi apagado e não houve commit,
push nem alteração no ClickUp ou na spec.

## Dúvidas

Nenhuma que impeça o próximo lote.
