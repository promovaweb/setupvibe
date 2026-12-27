# Relatório do lote 2 da spec 0101: API e MCP do acesso do Proxmox

O lote está pronto: a API do serviço e o MCP leem e alteram o acesso do
Proxmox. Os 35 testes novos passam e o typecheck está limpo. A falha que o lote
1 deixou em `proxmox-mcp-parity.test.ts` saiu. Só `docs-cli-reference` e
`docs-mcp-reference` falham, pela falta dos manuais, que são do lote 5.

## Arquivos

| Arquivo | Mudança |
| --- | --- |
| `shared/service/api/routes/proxmox.ts` | Nove leituras em `access/` e as rotas `POST access/users` e `POST access/tokens` |
| `shared/service/api/operations/catalog.ts` | Valores vazios e listas das 13 escritas; recusa de senha, de `token create` e de segredo colado |
| `shared/service/api/openapi.ts` | Resumo e descrição das 11 rotas; resposta 200 do plano nas duas rotas próprias |
| `shared/mcp/tools.ts` | `proxmox_access` e `proxmox_access_action` |
| `shared/parity.ts` | Os 22 commands, sem `key` da TUI |
| `shared/proxmox/access.ts` | Só a função nova `carriesAccessSecret` |
| `shared/tests/proxmox-access-api.test.ts` | Novo: AC-012 a AC-014, 20 casos |
| `shared/tests/proxmox-access-mcp.test.ts` | Novo: AC-015 a AC-017, 15 casos |

`shared/commands/proxmox.ts` não mudou.

## RED observado

| Arquivo | Antes do código |
| --- | --- |
| `proxmox-access-api.test.ts` | 0 passaram, 20 falharam |
| `proxmox-access-mcp.test.ts` | Não carregava, por falta de `mcpProxmoxDeps`; com esse objeto vazio exportado, 0 passaram e 15 falharam |

Depois do código, dois casos do MCP falharam por erro do teste, e corrigi o
teste: o nome do exit code era `NETWORK_OR_API`, e o serviço HTTP da fixture usa
outra pasta, sem a credencial da conexão. Dois casos da API mostraram um erro do
código: o campo da senha saía como `password-stdin`, e agora sai como `password`.

## Verificações

Cada arquivo rodou sozinho, em sequência, no formato `TMPDIR=$HOME/.cache/tmp
timeout 300 bun test <arquivo>`. Usei um script Node fora do repositório para
rodar um arquivo depois do outro. As contagens dos dois arquivos do lote são da
última execução, feita pelo comando do brief.

| Comando ou arquivo | Resultado |
| --- | --- |
| `proxmox-access-api.test.ts` | 20 passaram, 0 falharam, 1239 verificações |
| `proxmox-access-mcp.test.ts` | 15 passaram, 0 falharam, 1014 verificações |
| `bun run typecheck` | Sem erros, saída 0 |
| `proxmox-access.test.ts` | 18 passaram |
| `proxmox-access-write.test.ts` | 47 passaram |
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

- Proxmox na API: `storage`, `network`, `cloudinit`, `media`, `create`,
  `hardware`, `jobs`, `backups`, `lifecycle` e `console`.
- Proxmox no MCP: `storage`, `network`, `lifecycle`, `backups` e `jobs`.
- Serviço: `service-api-parity`, `service-api-openapi-explorer`,
  `service-openapi-cli`, `service-api-operations`, `service-mcp-http`,
  `service-mcp-token` e `service-mcp-tools`.
- Demais: `mcp-editions`, `docker-mcp-parity`, `item-api-mcp`,
  `bundle-api-mcp`, `tui-proxmox`, `cli-contracts` e `docs-reference`.

Falharam, como o brief previa:

| Arquivo | Resultado | O que falta |
| --- | --- | --- |
| `docs-cli-reference.test.ts` | 20 passaram, **8 falharam** | `proxmox access` nos manuais das quatro edições, em português e inglês |
| `docs-mcp-reference.test.ts` | 6 passaram, **8 falharam** | As duas tools nos mesmos manuais |

## Testes antigos ajustados

| Arquivo | Ajuste |
| --- | --- |
| `mcp-tools.test.ts` | As duas tools na lista e o total de 87 para 89 |
| `__snapshots__/mcp-stdio-parity.test.ts.snap` | Só as duas entradas novas |
| `proxmox-mcp-parity.test.ts` | As duas tools e as chamadas de 21 commands; `token create` fica fora de propósito |
| `proxmox-storage-mcp.test.ts` | Ganhou a lista `AFTER`, que não tinha |
| `proxmox-{create,hardware,media,cloudinit,console,network}-mcp.test.ts` | As duas tools em `AFTER` |

## Escolhas que o brief não definia

- **`realms` no MCP é lido no próprio processo.** As tools rodam a CLI, e nenhum
  command lista realms. A leitura usa `listRealms`, e os erros têm o mesmo
  formato dos commands. Os testes trocam a conexão por `mcpProxmoxDeps`. Um
  command `access realm list` deixaria a tool igual às outras, mas aumentaria o
  escopo da CLI.
- **Segredo colado no lugar errado.** A rota de operações e o MCP recusam
  `password=...` e `id=<segredo do token>` em qualquer campo de texto, antes de
  gravar. Por isso `carriesAccessSecret` entrou em `access.ts`: não corrige
  defeito do lote 1, serve às duas superfícies.
- **Mudança que pede `--allow-self` no MCP.** O plano é mostrado, com uma nota de
  que a tool não a executa. A execução é recusada, e a nota indica CLI, TUI ou
  web.
- **Criar usuário sem senha aceita chave de API**, como a criação de
  armazenamento da spec 0100. Com senha, exige sessão. O token exige sessão
  também no plano.
- **`password` em `user set`** é recusada com a indicação de `pveum passwd`,
  porque não existe rota de troca (DEC-008).
- **Nomes do corpo.** As duas rotas usam `userid`, `name`, `privsep`,
  `save_connection` e `dry_run`. A resposta do token traz `plan`, `tokenid`,
  `secret`, `savedConnection` e `hint`.
- **`token` no MCP** é só o nome em `resource: token`, e `user@realm!token` em
  `acl`. A forma trocada é recusada com a explicação.

## O que não foi conferido

- Nenhum servidor Proxmox real, `pvesh` nem binário compilado foi usado.
- A falha do cofre depois de o token ser criado não tem teste pela rota; não
  conferi que status a API responde nesse caso.
- Não rodei `bun run validate`, `docs:coverage`, os testes da web nem os outros
  `tui-proxmox-*.test.ts`.

## Próximos lotes

- **Web:** `GET access/realms` diz em `storesPassword` se o campo de senha
  aparece. O plano traz `needsAllowSelf` para a confirmação a mais. Não
  encontrei dado que falte nas leituras.
- **TUI:** preencher `key` das linhas de acesso em `shared/parity.ts`.
- **Manuais:** commands, tools e rotas, com os 16 casos que falham hoje.

## Dúvidas

Nenhuma que trave os próximos lotes.
