# Relatório do lote 2 da spec 0102: API e MCP do firewall do Proxmox

O lote está pronto: a API do serviço e o MCP leem e alteram o firewall do
Proxmox. Os 28 testes novos passam e o typecheck está limpo. A falha que o lote
1 deixou em `proxmox-mcp-parity.test.ts` saiu. Dos arquivos de teste que rodei,
só `docs-cli-reference` e `docs-mcp-reference` falham, pela falta dos manuais,
que são do lote 5.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/service/api/routes/proxmox.ts` | Nove leituras em `firewall/`, com o nível em `node`, `guest` ou `group` |
| `shared/service/api/operations/catalog.ts` | Valores vazios das escritas do firewall |
| `shared/service/api/openapi.ts` | Resumo e descrição das nove rotas e o texto da tag `proxmox` |
| `shared/mcp/tools.ts` | `proxmox_firewall` e `proxmox_firewall_action` |
| `shared/parity.ts` | Os 24 commands, sem `key` da TUI, e o firewall na lista de dados |
| `shared/tests/proxmox-firewall-api.test.ts` | Novo: AC-012 (4 casos), AC-013 (4) e AC-014 (7) |
| `shared/tests/proxmox-firewall-mcp.test.ts` | Novo: AC-015 (4 casos), AC-016 (4) e AC-017 (5) |

`shared/proxmox/firewall.ts` e `shared/commands/proxmox.ts` não mudaram.

## RED observado

| Arquivo | Antes do código |
| --- | --- |
| `proxmox-firewall-api.test.ts` | 0 passaram, 15 falharam (rota `not_found` e operação `command_not_allowed`) |
| `proxmox-firewall-mcp.test.ts` | 0 passaram, 13 falharam (`Tool proxmox_firewall not found`) |

Depois do código, um caso da API falhou por erro do teste, e corrigi o teste: ao
só renomear um grupo, o command não reenvia o comentário. Não conferi num
Proxmox real se o comentário continua no grupo renomeado.

## Verificações

Rodei os dois arquivos do lote pelo comando do brief, por último, e a contagem
é dessa execução. Os demais rodaram um por vez, por um script Node fora do
repositório, com o mesmo `TMPDIR` e o mesmo limite de 300 segundos.

| Comando ou arquivo | Resultado |
| --- | --- |
| `proxmox-firewall-api.test.ts` | 15 passaram, 0 falharam, 2214 verificações |
| `proxmox-firewall-mcp.test.ts` | 13 passaram, 0 falharam, 1323 verificações |
| `bun run typecheck` | Sem erros |
| `proxmox-firewall.test.ts` | 23 passaram |
| `proxmox-firewall-write.test.ts` | 45 passaram |
| `mcp-tools.test.ts` | 20 passaram |
| `mcp-stdio-parity.test.ts` | 6 passaram |
| `proxmox-mcp-parity.test.ts` | 10 passaram |
| `parity.test.ts` | 3 passaram |
| `service-api-openapi.test.ts` | 3 passaram |
| `service-api-parity-ops.test.ts` | 12 passaram |
| `proxmox-create-mcp.test.ts` | 15 passaram |
| `proxmox-hardware-mcp.test.ts` | 15 passaram |
| `proxmox-media-mcp.test.ts` | 14 passaram |
| `proxmox-cloudinit-mcp.test.ts` | 14 passaram |
| `proxmox-console-mcp.test.ts` | 11 passaram |
| `proxmox-api.test.ts` | 15 passaram |

Fora da lista do brief, também passaram sem falha:

- Proxmox no MCP: `network`, `storage`, `access`, `backups`, `lifecycle` e `jobs`.
- Proxmox na API: `access`, `storage` e `network`.
- Serviço: `service-api-parity`, `service-api-openapi-explorer`,
  `service-openapi-cli`, `service-api-operations`, `service-mcp-http` e
  `service-mcp-tools`.
- Demais: `mcp-editions`, `docker-mcp-parity`, `item-api-mcp`, `cli-contracts`,
  `tui-proxmox` e `docs-reference`.

Falharam, como o brief previa:

| Arquivo | Resultado | O que falta |
| --- | --- | --- |
| `docs-cli-reference.test.ts` | 20 passaram, **8 falharam** | `proxmox firewall` nos manuais das quatro edições, em português e inglês |
| `docs-mcp-reference.test.ts` | 6 passaram, **8 falharam** | As duas tools nos mesmos manuais |

## Testes antigos ajustados

| Arquivo | Ajuste |
| --- | --- |
| `mcp-tools.test.ts` | As duas tools na lista e o total de 89 para 91 |
| `__snapshots__/mcp-stdio-parity.test.ts.snap` | Só as duas entradas novas |
| `proxmox-mcp-parity.test.ts` | As duas tools e as chamadas dos 24 commands |
| `proxmox-access-mcp.test.ts` | Ganhou a lista `AFTER`, que não tinha |
| `proxmox-{create,hardware,media,cloudinit,console,network,storage}-mcp.test.ts` | As duas tools em `AFTER` |

## Escolhas que o brief não definia

- **`rule_action` no MCP.** `action` já é a ação da tool, então o que a regra faz
  com o tráfego (`ACCEPT`, `DROP`, `REJECT`) ficou em `rule_action`.
- **`expect` no MCP é opcional**, como na CLI. A descrição manda enviar sempre.
  Sem ele, a execução usa o digest lido na hora, e uma mudança feita entre o
  plano e a execução passa despercebida.
- **Mudança que pede `--allow-lockout` no MCP.** O plano aparece com uma nota de
  que a tool não a executa. A execução é recusada, com a indicação da CLI, da TUI
  ou da web. Enviar `allow_lockout` é recusado pelo esquema, com a mesma
  indicação.
- **Nível que a leitura não tem.** `aliases?node=pve1` ou `summary?group=web` é
  400 com o código `usage`, o das outras rotas para parâmetro desconhecido. Dois
  níveis aceitos juntos são 400 `invalid_argument`.
- **Máquina inexistente** é 404 `guest_not_found`, como nas outras leituras do
  Proxmox. Grupo, conjunto de IP e nó inexistentes são `not_found`.
- **Nó offline** é 502 `unreachable`.

## Desvios das regras do brief

- No começo da sessão usei `cd` para `setupvibe/` e voltei à raiz em seguida.
- Encadeei leituras com `;`, usei pipes para filtrar saídas e enviei vários
  comandos por passo. Os arquivos de teste nunca rodaram ao mesmo tempo.
- As edições repetitivas saíram por scripts Node na pasta temporária da sessão,
  fora do repositório.

## O que não foi conferido

- Nenhum servidor Proxmox real, `pvesh` nem binário compilado foi usado.
- Não rodei `bun run validate`, `docs:coverage`, os testes da web nem os outros
  `tui-proxmox-*.test.ts`.

## Próximos lotes

- **Web:** o `digest` de `firewall/rules` vai em `expect` ao editar, mover e
  remover. O plano traz `needsAllowLockout`, `warning` e `managementCommand` para
  a confirmação a mais. As operações usam `enable` ou `disable` e `no-<opção>`
  como opções separadas. Não encontrei dado que falte nas leituras.
- **TUI:** preencher `key` das linhas do firewall em `shared/parity.ts`.
- **Manuais:** commands, tools e rotas, com os 16 casos que falham hoje.

## Dúvidas

Uma, que não trava os próximos lotes: vale tornar `expect` obrigatório na
execução pelo MCP? Isso fecharia o intervalo entre o plano e a execução, mas
deixaria a tool mais rígida que a CLI.
