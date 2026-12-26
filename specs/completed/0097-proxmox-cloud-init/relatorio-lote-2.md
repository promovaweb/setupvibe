# Relatório do lote 2 da spec 0097: API e MCP do cloud-init do Proxmox

Entregues T016 a T021, T031 e T032. Os testes do lote e o `typecheck` passam,
e a falha que o lote 1 deixou em `proxmox-mcp-parity` saiu. Só
`docs-cli-reference` continua falhando, à espera dos manuais do lote 5. Nenhum
servidor Proxmox real foi usado.

## Arquivos

Criados:

- `shared/tests/proxmox-cloudinit-api.test.ts` (AC-016 a AC-018, 17 casos)
- `shared/tests/proxmox-cloudinit-mcp.test.ts` (AC-019 a AC-021, 14 casos)

Alterados:

- `shared/service/api/operations/catalog.ts`: listas em `--ssh-key`, `--ip` e
  `--ip6`, valores vazios, `ONE_OF` do `drive`, `upgrade` e a recusa da senha.
- `shared/service/api/operations/index.ts`: só o esquema do corpo no OpenAPI,
  que passa a descrever a lista.
- `shared/service/api/routes/proxmox.ts`: rota `cloudinit-dump` e a descrição
  de cada campo de `cloudInit`.
- `shared/service/api/openapi.ts`: resumo e texto da rota nova e das operações.
- `shared/parity.ts`: os cinco commands, sem `key`.
- `shared/mcp/tools.ts`: as duas tools e a opção `strict` do registro.

Nada mudou em `shared/proxmox/`, em `shared/commands/` nem em `web/`.

## RED observado

| Arquivo | RED antes do código |
| --- | --- |
| `proxmox-cloudinit-api.test.ts` | 15 falhas e 2 casos passando: os do detalhe do guest, que o lote 1 já entregou |
| `proxmox-cloudinit-mcp.test.ts` | 14 falhas |

Uma expectativa mudou depois do RED: o total de 82 conta as tools de
`registerSetupVibeTools`, como em `mcp-tools.test.ts`. O servidor completo tem
mais 6, da base.

## Verificações

Última execução de cada arquivo:

| Comando | Resultado |
| --- | --- |
| `proxmox-cloudinit-api.test.ts` | 17 passam, 0 falham |
| `proxmox-cloudinit-mcp.test.ts` | 14 passam, 0 falham |
| `bun run typecheck` | sem erros |
| `proxmox-cloudinit.test.ts` | 39 passam, 0 falham |
| `proxmox-cloudinit-drive.test.ts` | 24 passam, 0 falham |
| `proxmox-resources.test.ts` | 14 passam, 0 falham |
| `proxmox-api.test.ts` | 15 passam, 0 falham |
| `proxmox-mcp-parity.test.ts` | 10 passam, 0 falham |
| `proxmox-create-mcp.test.ts` | 15 passam, 0 falham |
| `proxmox-hardware-mcp.test.ts` | 15 passam, 0 falham |
| `proxmox-media-api.test.ts` | 14 passam, 0 falham |
| `proxmox-media-mcp.test.ts` | 14 passam, 0 falham |
| `mcp-stdio-parity.test.ts` | 6 passam, 0 falham |
| `mcp-editions.test.ts` | 17 passam, 0 falham |
| `mcp-tools.test.ts` | 20 passam, 0 falham |
| `service-mcp-http.test.ts` | 5 passam, 0 falham |
| `service-mcp-tools.test.ts` | 8 passam, 0 falham |
| `service-api-parity-ops.test.ts` | 12 passam, 0 falham |
| `service-api-operations.test.ts` | 6 passam, 0 falham |
| `service-api-openapi.test.ts` | 3 passam, 0 falham |
| `parity.test.ts` | 3 passam, 0 falham |
| `web/tests/modules/proxmox.test.tsx` | 19 passam, 0 falham |

Fora da lista do brief, também com 0 falhas: `service-api-openapi-explorer`
(6), `service-openapi-cli` (4), `service-api-parity` (4), `tui-proxmox` (38),
`tui-proxmox-media` (55), `tui-proxmox-hardware` (94), `proxmox-create-api`
(14), `proxmox-hardware-api` (14), `proxmox-jobs-mcp` (14),
`proxmox-backups-mcp` (15), `proxmox-lifecycle-mcp` (14) e
`web/tests/modules/proxmox-hardware.test.tsx` (21).

`docs-cli-reference.test.ts`: 20 passam e **8 falham**, as mesmas do lote 1.

## Testes antigos ajustados

- `mcp-tools.test.ts`: as duas tools na lista e o total de 80 para 82.
- `proxmox-create-mcp.test.ts`, `proxmox-hardware-mcp.test.ts` e
  `proxmox-media-mcp.test.ts`: as duas tools em `AFTER` (criado no último).
- `proxmox-mcp-parity.test.ts`: as duas tools, as cinco chamadas novas, o
  auxiliar que aceita um esquema já pronto e a busca pelo command mais longo,
  porque `guest cloudinit` roda sozinho e também tem subcommands.
- `mcp-stdio-parity.test.ts.snap`: só as duas entradas novas.

## Escolhas feitas

- **Senha recusada pelo esquema.** O SDK do MCP descarta em silêncio um campo
  desconhecido. As duas tools usam um esquema estrito, então `password` e
  `cipassword` dão erro com o nome do campo e sem o valor, antes do registro de
  operações. Nas operações, os dois nomes dão 400 `invalid_argument`. Na rota
  `cloudinit-dump`, um parâmetro desconhecido dá 400 `usage`.
- **Chaves na API.** O catálogo já recusava, para qualquer command, um
  `--ssh-key` que não parece chave pública, para nunca receber um caminho do
  servidor. Por isso uma chave privada ou um caminho dá 400
  `invalid_argument`. O plano `failed` com 201 de AC-018 vale para a chave que
  tem a forma certa e o command recusa.
- **Chaves no MCP.** Conferidas no esquema, porque o MCP por HTTP grava as
  opções antes de o command rodar.
- **Listas no MCP.** Vão numa só opção, com quebras de linha: repetida, a opção
  deixaria só o último valor no registro de operações.
- **Texto com quebras de linha na API.** Também é aceito nas três opções
  repetíveis, para que as opções de uma operação gravada possam ser reenviadas.
  Lista vazia é recusada.
- **`upgrade` na API.** Aceita `on`, `off` ou booleano. Sem isso, `false` seria
  descartado em silêncio.

## Não conferido

- Nada foi testado num servidor Proxmox nem com `pvesh` real.
- `bun run validate`, `coverage` e `docs:coverage` não foram rodados.
- As tools por stdio foram testadas com o servidor e o cliente do SDK em
  memória, sem abrir o binário.

## Para os próximos lotes

Leitura da configuração gerada,
`GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump?type=user`:

```json
{ "ok": true, "data": { "connection": "casa", "vmid": 100, "type": "user", "text": "#cloud-config\n..." } }
```

O brief pede `{ type, text }`; `connection` e `vmid` vêm a mais, como em
`snapshots` e no `--json` do command. Os erros são 400 `invalid_argument` (tipo,
contêiner ou vmid inválido), 401 `session_required`, 403, 404
`connection_not_found` ou `guest_not_found` e 502 com o tipo da falha.

O `cloudInit` do detalhe tem `drive` (`id`, `volume`, `storage`, ou nulo),
`user`, `passwordSet`, `sshKeys` (`type`, `comment`, `fingerprint`),
`networks` (`net`, `bridge`, `configured`, `ip`, `gateway`, `ip6`,
`gateway6`), `nameserver`, `searchdomain`, `upgrade`, `type`, `custom`,
`pending` e `warning`.

O texto das chaves gravadas não sai na leitura, só tipo, comentário e
impressão digital. Uma tela que edite a lista precisa receber de novo todas as
chaves, porque o envio troca a lista inteira (DEC-004).

Corpo de uma alteração, com `args: ["100"]`:

```json
{ "ssh-key": ["ssh-ed25519 AAAA... a@b"], "ip": ["net0=dhcp", "net1="], "upgrade": "off", "user": "" }
```

O plano fica em `data.plan.data.plan`:

- `set`: `changes` (`field`, `from`, `to`), `regenerates`, `warning` e
  `params`, com `(1 public key)` no lugar das chaves.
- `drive`: `action` (`create` ou `remove`), `drive`, `storage`, `volume` e
  `warning`.
- `regenerate`: `drive`, `pending` e `warning`.

O resultado da execução fica em `result.data`:

- `set`: `changed`, `regenerated`, `cloudInit` e, quando houve tarefa, `upid`.
- `drive`: `changed`, `drive`, `destroyed` e `tasks`.
- `regenerate`: `changed` e `hadPending`.

Por lote:

- **Web e TUI:** `cloudInit` ainda não está em `web/src/lib/types.ts` (nenhum
  teste exigiu), e as cinco linhas de `shared/parity.ts` esperam a `key`.
- **Lote 5:** manuais, que resolvem `docs-cli-reference`, e a contagem de tools
  onde a documentação a citar.

## Dúvida

DEC-004 diz que a web e a TUI mostram a lista atual de chaves para editar, mas a
leitura não traz o texto delas. As telas pedem a lista inteira de novo, ou a
leitura deve passar a trazer o texto das chaves públicas? Mantive o contrato do
lote 1.
