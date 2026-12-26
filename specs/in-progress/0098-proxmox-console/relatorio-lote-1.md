# Relatório do lote 1 da spec 0098: núcleo e CLI do console do Proxmox

Data: 2026-12-26. Tarefas T001 a T009 e T022 a T024. Sem Git, sem ClickUp e
sem edição da spec.

## Resultado

`proxmox guest console <vmid>` e `proxmox node console <nó>` funcionam, com
`--link`, `--link --json` e a sessão no terminal. O detalhe do guest e a
leitura de nós trazem `console`. Os dois arquivos de teste do lote passam e o
typecheck também. Três arquivos de teste antigos falham porque a tool e os
manuais dos commands novos ainda não existem (lotes 2 e 5).

O ponto que pede a sua atenção está em "Divergências da spec", item 1: com
token de API, o Proxmox VE 8 deve recusar a sessão.

## Arquivos

Criados:

- `shared/proxmox/console.ts`
- `shared/tests/proxmox-console.test.ts` (9 casos, AC-001 a AC-003)
- `shared/tests/proxmox-console-attach.test.ts` (20 casos, AC-004 a AC-009)

Alterados:

- `shared/proxmox/transport.ts`: `apiHeaders`, `apiTls` e `networkFailure`
  saíram de dentro de `apiTransport` e foram exportados, sem mudar o
  comportamento. `PROXMOX_PORT` guarda a porta 8006. **Acréscimo além de
  exportar**: a interface `ConnectionOrigin` e o campo opcional `origin` em
  `ProxmoxTransport`.
- `shared/proxmox/connections.ts`: `apiAccess` (endereço, token, segredo e
  regra de certificado) saiu de `openTransport` e foi exportado.
  `openTransport` preenche `origin` com nome, endereço e se a conexão é a
  única. `DEFAULT_PROXMOX_PORT` usa `PROXMOX_PORT`.
- `shared/proxmox/resources.ts`: `console` no guest e nos nós, e
  `listNodeAddresses` (`/cluster/status`).
- `shared/commands/proxmox.ts`: os dois commands e a linha `Console` em
  `guest show`.
- `shared/service/api/routes/proxmox.ts`: só o campo `console` nos esquemas
  do guest e do nó.
- `shared/tests/proxmox-resources.test.ts`: teste antigo ajustado. O caso
  AC-008 compara os nós por inteiro e ganhou o campo `console`.

O campo `origin` existe porque `getGuest` e `listNodes` são chamados pela TUI
e pela rota da API, que este lote não podia alterar. Com a origem no
transporte, as duas superfícies já recebem `console` sem mudança.

`catalog.ts`, `web/src/lib/types.ts` e `redesign-routes.json` ficaram como
estavam: nenhum teste exigiu a mudança.

## RED observado

Antes do código, com os commands inexistentes:

| Arquivo | Resultado |
| --- | --- |
| `proxmox-console.test.ts` | 0 pass, 9 fail |
| `proxmox-console-attach.test.ts` | 0 pass, 20 fail |

As causas foram `Unknown subcommand for "guest": "console"`,
`Unknown subcommand for "proxmox": "node"` e as asserções que dependem deles.

## Testes rodados

Última execução, cada arquivo em separado e em sequência:

| Comando | Resultado |
| --- | --- |
| `bun test shared/tests/proxmox-console.test.ts` | 9 pass, 0 fail, 68 expect |
| `bun test shared/tests/proxmox-console-attach.test.ts` | 20 pass, 0 fail, 151 expect |
| `bun run typecheck` | sem erros |

Demais `shared/tests/proxmox-*.test.ts` (pass / fail):

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `proxmox-actions` | 13 | 0 |
| `proxmox-api` | 15 | 0 |
| `proxmox-backup-jobs` | 54 | 0 |
| `proxmox-backup-update` | 14 | 0 |
| `proxmox-backups` | 46 | 0 |
| `proxmox-backups-api` | 13 | 0 |
| `proxmox-backups-mcp` | 15 | 0 |
| `proxmox-cloudinit` | 39 | 0 |
| `proxmox-cloudinit-api` | 17 | 0 |
| `proxmox-cloudinit-drive` | 24 | 0 |
| `proxmox-cloudinit-mcp` | 14 | 0 |
| `proxmox-connections` | 12 | 0 |
| `proxmox-create-api` | 14 | 0 |
| `proxmox-create-mcp` | 15 | 0 |
| `proxmox-disk-move` | 13 | 0 |
| `proxmox-guest-config` | 22 | 0 |
| `proxmox-guest-create` | 44 | 0 |
| `proxmox-guest-hardware` | 45 | 0 |
| `proxmox-guest-media` | 29 | 0 |
| `proxmox-hardware-api` | 14 | 0 |
| `proxmox-hardware-mcp` | 15 | 0 |
| `proxmox-images` | 41 | 0 |
| `proxmox-job-run` | 23 | 0 |
| `proxmox-jobs-api` | 13 | 0 |
| `proxmox-jobs-mcp` | 14 | 0 |
| `proxmox-lifecycle` | 21 | 0 |
| `proxmox-lifecycle-api` | 10 | 0 |
| `proxmox-lifecycle-mcp` | 14 | 0 |
| `proxmox-mcp-parity` | 9 | 1 |
| `proxmox-media-api` | 14 | 0 |
| `proxmox-media-mcp` | 14 | 0 |
| `proxmox-migrate` | 16 | 0 |
| `proxmox-resources` (depois do ajuste) | 14 | 0 |
| `proxmox-snapshots` | 27 | 0 |
| `proxmox-transport` | 14 | 0 |

Outros arquivos pedidos no brief:

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `cli-contracts` | 4 | 0 |
| `help-examples-edition` | 3 | 0 |
| `parity` | 3 | 0 |
| `service-api-openapi` | 3 | 0 |
| `service-api-parity-ops` | 12 | 0 |
| `tui-proxmox` | 38 | 0 |
| `web/tests/modules/proxmox.test.tsx` | 19 | 0 |

Rodados por conta própria, por citarem o Proxmox ou a ajuda:

| Arquivo | Pass | Fail |
| --- | --- | --- |
| `core/cli` | 12 | 0 |
| `mcp-tools` | 20 | 0 |
| `platform-editions` | 12 | 0 |
| `remote-docs` | 17 | 0 |
| `tui-proxmox-backups` | 44 | 0 |
| `tui-proxmox-cloudinit` | 67 | 0 |
| `tui-proxmox-create` | 74 | 0 |
| `tui-proxmox-hardware` | 94 | 0 |
| `tui-proxmox-jobs` | 71 | 0 |
| `tui-proxmox-lifecycle` | 38 | 0 |
| `tui-proxmox-media` | 55 | 0 |
| `docs-cli-reference` | 20 | 8 |
| `docs-coverage` | 12 | 8 |

### Falhas que ficam para os próximos lotes

- `proxmox-mcp-parity`, caso AC-018: `proxmox guest console` e
  `proxmox node console` ainda não têm tool (lote 2).
- `docs-cli-reference` e `docs-coverage`: os commands novos não estão nos
  manuais das quatro edições, nos dois idiomas (lote 5).

Enquanto isso, o `bun run validate` não fecha verde.

## Prova com WebSocket real

Além dos testes, rodei a CLI num pseudoterminal contra um servidor TLS falso
em `127.0.0.1`, escrito a partir do código do `pve-http-server`, com pasta de
dados temporária. Nada disso entrou no repositório.

- A sessão abriu, autenticou, enviou o tamanho e repassou as teclas,
  inclusive Ctrl+C.
- A saída por Ctrl+] e o fechamento pelo servidor terminaram com código 0, e
  `stty` mostrou o terminal em modo normal antes e depois.
- O `WebSocket` do Bun 1.4.5 aceita `headers` e
  `tls: { rejectUnauthorized }`. Sem a opção, ele recusa o certificado
  próprio. Não há limitação de certificado a registrar.
- **A mensagem de erro do Bun traz o endereço inteiro, com o tíquete.** O
  módulo retira esse trecho e ainda passa a máscara; há teste com esse texto.

## Conferido nos fontes do Proxmox

Lidos no ramo `master` dos espelhos em `github.com/proxmox`, em 26/12/2026:

| Assunto | Fonte | Resultado |
| --- | --- | --- |
| Parâmetros e resposta de `termproxy` | `Nodes.pm`, `Qemu.pm`, `LXC.pm` | `serial` só na VM; devolve `user`, `ticket`, `port`, `upid` |
| `vncwebsocket` | os mesmos | `port` (5900 a 5999) e `vncticket`; confere o tíquete com o usuário da requisição |
| Token no WebSocket | `AnyEvent.pm`, `HTTPServer.pm` | o cabeçalho `PVEAPIToken` vale também no upgrade |
| Protocolo | `pve-xtermjs` (`main.js`, `main.rs`) | `<user>:<ticket>\n`, `OK`, `0:`, `1:`, `2`, como na spec |
| Endereço da interface | `pve-manager` (`Utils.js`, `pveproxy.pm`) | `console`, `novnc`, `xtermjs`, `vmid`, `vmname`, `node`, `resize`, `cmd` |
| Teclas de saída locais | `qm.pm`, `pct.pm` | Ctrl+O em `qm terminal`; prefixo Ctrl+A em `pct console` |
| Endereço dos nós | `Cluster.pm` | `/cluster/status` traz `ip` e `local` por nó |

Privilégios, para o lote dos manuais:

| Operação | Privilégio | Caminho |
| --- | --- | --- |
| Console de VM ou contêiner (`termproxy` e `vncwebsocket`) | `VM.Console` | `/vms/<vmid>` |
| Shell do nó (`termproxy` e `vncwebsocket`) | `Sys.Console` | `/nodes/<nó>` |
| `/cluster/status` (só na conexão local, como root) | `Sys.Audit` | `/` |

## Divergências da spec

1. **Token de API e versão do Proxmox.** A spec supõe Proxmox VE 8 ou
   superior. O changelog do `pve-manager` 9.0.13 diz que `termproxy` e
   `vncwebsocket` do nó passaram a aceitar token nessa versão, e o do
   `libpve-access-control` 9.0.4 libera o tíquete de console que pertence a
   um token. Concluo que versões anteriores recusam a sessão por token, mas
   não testei num servidor. O command explica isso e indica `--link`.
2. **Shell do nó com token pede login.** O Proxmox só entra direto como root
   quando o usuário é exatamente `root@pam`. Com token, ele roda
   `/bin/login`. A ajuda do command diz isso; o manual deve dizer também.
3. **Queda da rede e fim normal são iguais.** O servidor encerra o TCP sem
   quadro de fechamento, e o Bun informa o código 1006 nos dois casos. A
   mensagem cita as duas possibilidades e sai com 0. Um evento de erro
   explícito do WebSocket sai com 5.

## Escolhas feitas

- A máquina desligada sem porta serial tem `reason: "stopped"`. A ordem é
  modelo, desligada e sem porta serial. VM pausada também conta como
  `stopped`, e a mensagem do command mostra o estado real.
- `attachNodeConsole` devolve `ended: "not-needed"` quando a conexão local já
  está no nó, com saída 0. O resultado também tem `message` no erro e
  `exitCode` na conexão local.
- `qm` e `pct` usam `sudo` sem `-n` quando o SetupVibe não é root, porque há
  uma pessoa no terminal para digitar a senha.
- As teclas vão em quadros binários, com os bytes como chegaram, para um
  caractere cortado entre duas leituras seguir correto.
- Os dados de `--link --json` são `{ connection, vmid, name, node, console }`
  e `{ connection, node, console }`, com `console` no formato da API.
- Entrada sem terminal, máquina desligada, modelo e VM sem porta serial saem
  com código 2. Nó offline sai com 5, e nó ou máquina inexistente com 6.
- Numa conexão local, `listNodes` e `getGuest` fazem uma leitura a mais de
  `/cluster/status` por chamada, em paralelo e sem falhar quando ela falha.

## Não conferido

- Nenhum servidor Proxmox real, nem `qm`, `pct` ou `pvesh` reais.
- A devolução do terminal quando o processo recebe um sinal externo, como
  SIGTERM.
- `bun run validate`, que fica com o orquestrador.

## Para os próximos lotes

- Lote 2: a tool `proxmox_console`, `shared/parity.ts` e os dois commands em
  `TERMINAL_ONLY`. Os esquemas da API já têm `console`.
- Lote 3: `console` em `web/src/lib/types.ts`, com o sha256 em
  `redesign-routes.json`.
- Lote 4: a TUI usa `attachGuestConsole` e `attachNodeConsole`, que já
  escrevem o aviso com a tecla de saída e recusam sem abrir sessão.
- Lote 5: os manuais, com os privilégios e os itens 1 e 2 das divergências.

## Dúvida

O item 1 das divergências muda o requisito da spec, de Proxmox VE 8 para uma
versão 9 atualizada, só para a sessão por token. O endereço de `--link` e a
conexão local não dependem disso.
