# Relatório do lote 2 da spec 0099: API e MCP das redes do nó

Tarefas T012 a T017, T027 e T028 feitas. Os dois arquivos de teste novos
passam (17 e 15 casos), o typecheck sai limpo e a falha que o lote 1 deixou em
`proxmox-mcp-parity.test.ts` saiu. Seguem falhando só os testes que cobram os
manuais, que são do lote 5.

## Para decidir ou saber antes de aceitar

1. **Dois códigos de erro diferem do texto do AC-014.** Segui as rotas
   vizinhas, como o brief pede:
   - conexão inexistente responde 404 `connection_not_found`, não `not_found`;
   - opção que o command não tem responde 400 `unknown_option`, não
     `invalid_argument`.

   Nó e interface inexistentes respondem 404 `not_found`, com os que existem.
2. **`apply` e `revert` pela API e pelo MCP não comparam a diferença com a do
   plano.** Se alguém gravar outra mudança no nó entre o plano e a execução,
   ela entra junto. A comparação do lote 1 só vale na pergunta do terminal. A
   trava da gerência é refeita na execução e continua valendo. Não mudei:
   pediria um campo novo no contrato. Vale decidir antes do lote da web.
3. **Gerência sem permissão, na API:** `remove` é recusado já no plano (201,
   `failed`). Em `set` e `apply`, o plano sai com o aviso (201, `planned`) e a
   execução termina `failed`, com o motivo em `result.error`. Nos dois casos
   nada é enviado ao Proxmox.
4. **Opção falsa na API conta como não enviada**, como nas outras operações.
   Para desligar, o cliente envia `no-autostart` ou `no-vlan-aware`
   verdadeiro. Está no OpenAPI. No MCP, `autostart: false` e
   `vlan_aware: false` desligam.
5. **Texto desatualizado fora da minha lista de arquivos:**
   `shared/service/api/operations/index.ts:351` diz que a lista só vale para
   `ssh-key`, `ip` e `ip6`. Falta citar `ports` e `members`. O contrato aceita
   as listas; só a descrição ficou incompleta.

## Escolhas feitas pelo padrão dos vizinhos

- Sem `node` numa conexão com vários nós, a rota de uma interface responde 400
  `invalid_argument`, com `details.field` igual a `node` e os nós na mensagem.
- `ports: []` equivale a `ports` vazio, na API e no MCP: tira as portas.
  `members` vazio é recusado.
- Item de lista com vírgula é recusado, e `ports: true` também.
- `create` aceita os mesmos valores vazios que `set`, e o command os trata
  como não informados.
- No MCP, `type` junto de `iface` na leitura é recusado, porque
  `network show` não filtra por tipo.
- No MCP, `allow_management` em `create`, `remove` e `revert` é recusado, mesmo
  falso. Na API, `remove` aceita a opção oculta do lote 1 e recusa a remoção
  com o motivo.
- `mtu` no MCP é número ou texto vazio. O comentário tem uma linha só, como na
  API.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/service/api/routes/proxmox.ts` | duas rotas, esquemas e descrição de cada campo |
| `shared/service/api/operations/catalog.ts` | valores vazios e listas que viram texto com vírgulas |
| `shared/service/api/openapi.ts` | resumo e descrição das duas rotas |
| `shared/mcp/tools.ts` | `proxmox_network` e `proxmox_network_action` |
| `shared/parity.ts` | os sete commands, sem `key` da TUI, e o dado das redes |
| `shared/tests/proxmox-network-api.test.ts` | novo, AC-012 a AC-014 |
| `shared/tests/proxmox-network-mcp.test.ts` | novo, AC-015 a AC-017 |

`shared/proxmox/network.ts` e `shared/commands/proxmox.ts` não mudaram. As
operações saem da tabela de paridade; a lista do MCP por HTTP também.

### Testes antigos ajustados

- `mcp-tools.test.ts`: duas tools na lista e total de 83 para 85.
- `proxmox-mcp-parity.test.ts`: as duas tools nas listas e as sete chamadas.
- `proxmox-create-mcp`, `proxmox-hardware-mcp`, `proxmox-media-mcp` e
  `proxmox-cloudinit-mcp`: as duas tools em `AFTER`.
- `proxmox-console-mcp.test.ts`: não tinha `AFTER`; ganhou, e as contagens
  34 e 83 passaram a descontar as duas tools.
- `__snapshots__/mcp-stdio-parity.test.ts.snap`: só as duas entradas novas.

## RED observado

| Arquivo | Antes do código |
| --- | --- |
| `proxmox-network-api.test.ts` | 0 pass, 17 fail (rota 404 e `command_not_allowed`) |
| `proxmox-network-mcp.test.ts` | 0 pass, 15 fail (tools inexistentes) |

Na primeira execução com o código, a API teve 15 pass e 2 fail:

- o filtro do teste do catálogo pegava também `docker network remove`;
  corrigi o teste;
- `ports: true` era aceito; corrigi o código.

## Comandos rodados

Testes com `TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo>`, um
arquivo por comando. Vale a última execução de cada um.

| Comando ou arquivo | Resultado |
| --- | --- |
| `bun run typecheck` | sem erros |
| `proxmox-network-api.test.ts` | 17 pass, 0 fail |
| `proxmox-network-mcp.test.ts` | 15 pass, 0 fail |
| `proxmox-network.test.ts` | 22 pass |
| `proxmox-network-write.test.ts` | 42 pass |
| `mcp-tools.test.ts` | 20 pass |
| `mcp-stdio-parity.test.ts` | 6 pass |
| `proxmox-mcp-parity.test.ts` | 10 pass |
| `parity.test.ts` | 3 pass |
| `service-api-openapi.test.ts` | 3 pass |
| `service-api-parity-ops.test.ts` | 12 pass |
| `proxmox-create-mcp.test.ts` | 15 pass |
| `proxmox-hardware-mcp.test.ts` | 15 pass |
| `proxmox-media-mcp.test.ts` | 14 pass |
| `proxmox-cloudinit-mcp.test.ts` | 14 pass |
| `proxmox-console-mcp.test.ts` | 11 pass |
| `proxmox-api.test.ts` | 15 pass |

Fora da lista do brief:

| Arquivo | Resultado |
| --- | --- |
| `service-api-parity.test.ts` | 4 pass |
| `service-api-openapi-explorer.test.ts` | 6 pass |
| `service-openapi-cli.test.ts` | 4 pass |
| `service-mcp-tools.test.ts` | 8 pass |
| `mcp-editions.test.ts` | 17 pass |
| `tui-proxmox.test.ts` | 38 pass |
| `proxmox-backups-api.test.ts` | 13 pass |
| `proxmox-cloudinit-api.test.ts` | 17 pass |
| `proxmox-console-api.test.ts` | 10 pass |
| `proxmox-create-api.test.ts` | 14 pass |
| `proxmox-hardware-api.test.ts` | 14 pass |
| `proxmox-jobs-api.test.ts` | 13 pass |
| `proxmox-lifecycle-api.test.ts` | 10 pass |
| `proxmox-media-api.test.ts` | 14 pass |
| `proxmox-backups-mcp.test.ts` | 15 pass |
| `proxmox-jobs-mcp.test.ts` | 14 pass |
| `proxmox-lifecycle-mcp.test.ts` | 14 pass |
| `docs-cli-reference.test.ts` | 20 pass, **8 fail** (manuais, lote 5) |
| `docs-mcp-reference.test.ts` | 6 pass, **8 fail** (manuais, lote 5) |
| `docs-coverage.test.ts` | 12 pass, **8 fail** (manuais, lote 5) |
| `service-docs-chapter.test.ts` | 10 pass, **2 fail** (rotas fora do capítulo 12, lote 5) |

## Não conferido

- Nenhum servidor Proxmox real foi usado.
- No teste por HTTP do MCP, o executor é falso: ele prova o esquema, o argv e
  o registro da operação, não a resposta do command.
- `bun run validate`, `coverage`, `bun run docs:coverage` e os testes da pasta
  `web/` não foram rodados.

## Para os próximos lotes

- **Lote 3 (web):** o item 2 acima, e `pendingKnown: false`, que não significa
  "sem pendências".
- **Lote 4 (TUI):** preencher `key` nas sete linhas novas de `parity.ts`.
- **Lote 5 (manuais):** commands, tools e, no capítulo 12
  (`docs/user/12-servico-web-api-e-mcp.md`), as duas rotas.

## Complemento

Pedido do orquestrador depois da primeira entrega. Os itens 2 e 5 do começo
deste relatório estão resolvidos aqui, e as contagens dos arquivos repetidos
abaixo substituem as da tabela anterior.

### A. Trava da diferença em `apply` e `revert`

- **Plano:** traz `pendingDigest`, o SHA-256 em hexadecimal da diferença
  pendente, ou nulo quando não há nada pendente. O texto do `--dry-run` ganhou
  a linha `Digest`.
- **CLI:** `--expect <digest>` é opcional. Na execução, com outra diferença, ou
  quando ela já não existe, o command recusa antes de enviar e manda ler o
  plano de novo. A conferência se repete dentro da trava da conexão, logo antes
  do envio. Valor que não tem 64 dígitos hexadecimais minúsculos é recusado.
- **`--dry-run` com `--expect`:** mostra sempre o que está pendente agora, sem
  recusar.
- **API:** a operação aceita `expect`, que continua opcional.
- **MCP:** `expect` só vale em `apply` e `revert`. Com `dry_run` falso, as duas
  ações exigem o campo; sem ele, a tool recusa e manda rodar o plano antes.
- **Paridade:** nada mudou em `parity.ts`.

**Para o lote da web:** a API exige as mesmas opções no plano e na execução.
Para usar `expect`, são dois planos: o primeiro dá o `pendingDigest`; o segundo
leva `expect` com ele, e é esse que se confirma. Enviar `expect` só na execução
dá 409 `plan_mismatch`. Está descrito no OpenAPI. Aceitar só na execução
pediria mudar a lógica de `operations/index.ts`, fora do pedido.

### B. Descrição das listas

`shared/service/api/operations/index.ts` agora cita também `ports` e
`members`. Só o texto mudou.

### Arquivos do complemento

`shared/proxmox/network.ts`, `shared/commands/proxmox.ts`,
`shared/mcp/tools.ts`, `shared/service/api/openapi.ts`,
`shared/service/api/operations/index.ts` e os testes
`proxmox-network-write`, `proxmox-network-api` e `proxmox-network-mcp`.

### RED do complemento

| Arquivo | Antes do código |
| --- | --- |
| `proxmox-network-write.test.ts` | 42 pass, 4 fail |
| `proxmox-network-api.test.ts` | 15 pass, 4 fail |
| `proxmox-network-mcp.test.ts` | 10 pass, 7 fail |

São oito casos novos: quatro com AC-009, dois com AC-013 e dois com AC-016. As
demais falhas são casos deste lote que ajustei para o contrato novo.

### Comandos do complemento

| Comando ou arquivo | Resultado |
| --- | --- |
| `bun run typecheck` | sem erros |
| `proxmox-network-write.test.ts` | 46 pass, 0 fail |
| `proxmox-network-api.test.ts` | 19 pass, 0 fail |
| `proxmox-network-mcp.test.ts` | 17 pass, 0 fail |
| `proxmox-network.test.ts` | 22 pass |
| `proxmox-mcp-parity.test.ts` | 10 pass |
| `mcp-tools.test.ts` | 20 pass |
| `mcp-stdio-parity.test.ts` | 6 pass |
| `parity.test.ts` | 3 pass |
| `service-api-openapi.test.ts` | 3 pass |
| `service-api-parity-ops.test.ts` | 12 pass |
| `proxmox-cloudinit-api.test.ts` | 17 pass |
| `cli-contracts.test.ts` | 4 pass |
| `help-examples-edition.test.ts` | 3 pass |

Os testes de manuais não foram rodados de novo. O lote 5 passa a documentar
também `--expect`, `expect` e `pendingDigest`.
