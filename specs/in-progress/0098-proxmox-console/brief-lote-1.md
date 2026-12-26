# Brief do lote 1 da spec 0098: núcleo e CLI do console do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0097 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

As specs 0090 a 0097 entregaram o Proxmox com leitura, energia, snapshots,
clone, backups, migração, criação, recursos, imagens, discos, placas,
mídia, ordem de boot e cloud-init. A spec 0098 acrescenta o console: o
endereço do console na interface do Proxmox e a sessão de texto no
terminal, pela API (WebSocket) e no próprio nó. Este lote faz o núcleo e a
CLI. API do serviço, MCP, web, TUI e manuais ficam para os lotes seguintes.

## A regra do segredo (leia duas vezes)

O tíquete que o Proxmox devolve em `termproxy` e a credencial da conexão
são segredos (PR-004, NFR-002):

- O tíquete vive só na memória da sessão. Não vai para a saída, para o
  registro, para o histórico de operações, para mensagem de erro nem para
  `--json`.
- Toda mensagem de erro da sessão passa por uma máscara que tira o tíquete,
  o valor de `vncticket` do endereço e a credencial.
- O endereço do console (`--link`) não leva tíquete, token nem usuário.
- A sessão não tem modo `--json`, e é recusada quando a entrada não é um
  terminal interativo.
- Os testes usam valores falsos evidentes (`PVEVNC:falso-123`) e conferem
  que eles não aparecem em lugar nenhum.

## Leia antes

1. `setupvibe/specs/in-progress/0098-proxmox-console/spec.md` inteira, com
   atenção a AC-001 a AC-009, aos requisitos FR-001 a FR-003, NFR-001 e
   NFR-002 e às seções 2, 7, 8, 14 e 17.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo que você amplia: `setupvibe/shared/proxmox/transport.ts` (como
   a API monta endereço, cabeçalho do token, verificação do certificado e
   prazo, e como o modo local usa o `pvesh` com o executor injetado),
   `connections.ts` (endereço, modo e credencial da conexão),
   `resources.ts` (`getGuest`, `listNodes` ou equivalente, `guestPath`, o
   que `getGuest` já lê da configuração) e `cloudinit.ts` (`maskSecrets` e
   o tratamento de erro, como modelo de máscara).
4. `setupvibe/shared/commands/proxmox.ts`: como um command de leitura é
   registrado, e `shared/commands/` do `qemu vm console` (procure
   `qemu vm console`), que é o precedente de command que pede terminal.
5. Os testes `setupvibe/shared/tests/proxmox-cloudinit.test.ts` e
   `proxmox-transport.test.ts`, para reaproveitar o transporte falso.

## Tarefas deste lote

T001 a T009 e T022 a T024 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso, e pelo menos três casos por AC), em
   `shared/tests/proxmox-console.test.ts` (AC-001 a AC-003) e
   `shared/tests/proxmox-console-attach.test.ts` (AC-004 a AC-009). Rode e
   anote o RED no relatório antes do código.
2. T022: `shared/proxmox/console.ts` e `console` em `resources.ts`.
   - `consoleOf(connection, guest)`: devolve
     `{ kind, text, reason, url, command }`. `kind` é `"container"` no
     contêiner, `"serial"` na VM com `serial0` do tipo `socket` e
     `"graphical"` na VM sem porta serial. `text` diz se há sessão de texto
     possível agora: verdadeiro só com a máquina ligada, que não é modelo,
     e `kind` diferente de `"graphical"`. `reason` é `null` ou um de
     `"stopped"`, `"template"`, `"no-serial"`. `url` é o endereço na
     interface do Proxmox ou `null`. `command` é o texto
     `setupvibe proxmox guest console <vmid>` com `--connection <nome>`
     quando a conexão não é a única, ou `null` quando `text` é falso por
     `no-serial` (os outros motivos mantêm o command, que vai explicar).
   - Endereço: base `https://<host>:<porta>/` da conexão (mantendo
     colchetes de IPv6 e a porta), com
     `?console=kvm&novnc=1&vmid=<id>&vmname=<nome>&node=<nó>&resize=off`
     na VM, `?console=lxc&xtermjs=1&vmid=<id>&vmname=<nome>&node=<nó>` no
     contêiner e `?console=shell&xtermjs=1&node=<nó>` no nó, com os valores
     codificados. Conexão local: use o endereço que o Proxmox informa do nó
     (a leitura de `/cluster/status` traz `ip` de cada nó; se o módulo já
     lê isso, reaproveite) na porta 8006; sem endereço, `url` é `null`.
   - `nodeConsoleOf(connection, node)`: `{ url, command, online }`.
   - Em `resources.ts`: o detalhe do guest ganha `console` e cada nó da
     leitura de nós ganha `console`, sem requisição a mais por guest.
3. T023, no mesmo módulo, com tudo injetável para teste (`openSocket`,
   `terminal` com `isTTY`, `setRawMode`, `onData`, `write`, `columns`,
   `rows`, `onResize`; `runProgram` para o modo local; relógio):
   - `attachGuestConsole` e `attachNodeConsole`. Antes de qualquer
     requisição: terminal interativo (senão, erro de uso que indica
     `--link`), máquina existe, ligada, não é modelo, tem console de texto
     (VM sem porta serial: erro que explica como criar a porta,
     `qm set <vmid> --serial0 socket` e o parâmetro `console=ttyS0` no
     sistema da VM, e mostra o endereço do console gráfico); nó existe e
     está online.
   - Pela API: `POST <guestPath>/termproxy` (VM: com `serial=serial0`) ou
     `POST /nodes/<nó>/termproxy`; a resposta traz `port`, `ticket`, `user`.
     Abre `wss://<host>:<porta>/api2/json/<mesmo caminho base>/vncwebsocket?port=<port>&vncticket=<ticket codificado>`
     com o cabeçalho de autorização do token e a mesma regra de
     certificado da conexão, com prazo de 10 s para abrir. Envia
     `<user>:<ticket>\n`, espera os bytes `OK` (prazo de 10 s), envia o
     tamanho atual (`1:<colunas>:<linhas>:`), põe o terminal em modo bruto
     e repassa: entrada como `0:<tamanho em bytes UTF-8>:<dados>`, saída
     sem alteração, mudança de janela como `1:c:l:`, e `2` a cada 30 s.
     Ctrl+] (byte 0x1d) fecha a sessão e não é enviado. Em todo caminho de
     saída (tecla, fechamento pelo Proxmox, erro, exceção): tira os
     ouvintes, para o relógio, devolve o modo normal e fecha o WebSocket.
     Resultado: `{ ended: "escape" | "closed" | "error" }`.
   - Antes de entrar, escreve uma linha com a máquina e a tecla de saída.
   - Conexão local: `qm terminal <vmid>` (VM) ou `pct console <vmid>`
     (contêiner) pelo executor injetado, com a entrada e a saída herdadas
     do terminal, depois de mostrar a tecla de saída do programa (Ctrl+O em
     `qm terminal`, Ctrl+A seguido de q em `pct console`); termina com o
     código do programa. Máquina em outro nó do cluster: recusa, diz o nó e
     mostra o endereço. `attachNodeConsole` na conexão local: diz que o
     terminal já está no nó (quando o nó pedido é o da conexão) ou recusa
     dizendo que o shell de outro nó pede uma conexão por API.
   - `maskSession(text, secrets)`: tira o tíquete, `vncticket=...` e a
     credencial de qualquer texto. Use em todo erro da sessão.
4. T024: commands em `shared/commands/proxmox.ts`:
   `proxmox guest console <vmid>` e `proxmox node console <nó>`, com
   `--connection` e `--link` (mostra `kind`, `text`, o motivo e o endereço,
   em texto ou com `--json`; sem `--link`, `--json` é recusado e indica
   `--link --json`). Sem `--link`, abrem a sessão. Não têm `--dry-run` nem
   `--yes`. `proxmox guest show` em texto ganha a linha do console (tipo e
   se há console de texto).

Decisões já tomadas, para você não parar:

- A sessão não entra no histórico de operações nem em registro com corpo.
- Os códigos de saída seguem os dos commands das specs 0091 a 0097; a
  sessão que termina pela tecla ou pelo fechamento sai com 0.
- Erro do Proxmox chega inteiro ao operador, depois da máscara.
- Não instale dependência: o Bun tem `WebSocket` com cabeçalhos e opção de
  TLS. Se o `WebSocket` do Bun não aceitar a opção de certificado que a
  conexão usa, registre no relatório como fez e o que ficou limitado.
- Confira na documentação e nos fontes públicos do Proxmox, pela rede
  (`pve-manager`: `PVE/API2/Nodes.pm`; `qemu-server`: `PVE/API2/Qemu.pm`;
  `pve-container`: `PVE/API2/LXC.pm`; `pve-xtermjs`; `pve-http-server`;
  e o JavaScript do console em `pve-manager/www`): os parâmetros e a
  resposta de `termproxy`, o caminho e os parâmetros de `vncwebsocket`, se
  o WebSocket aceita token de API, o protocolo do terminal (autenticação,
  `0:`, `1:`, `2`), os parâmetros de endereço da interface (`console`,
  `novnc`, `xtermjs`, `vmid`, `vmname`, `node`, `resize`, `cmd`) e os
  privilégios (`VM.Console`, `Sys.Console`). Se divergirem do que a spec
  descreve, siga a fonte e registre a diferença no relatório, com o
  privilégio de cada operação para o lote dos manuais. Os testes não usam
  rede.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/proxmox/console.ts` (novo)
- `setupvibe/shared/proxmox/resources.ts`
- `setupvibe/shared/proxmox/transport.ts` e `connections.ts`, só para
  exportar o que já existe (endereço, cabeçalho, regra de certificado);
  liste cada mudança
- `setupvibe/shared/commands/proxmox.ts`
- `setupvibe/shared/tests/proxmox-console.test.ts` e
  `proxmox-console-attach.test.ts` (novos)
- `setupvibe/shared/service/api/routes/proxmox.ts`, só o campo `console`
  nos esquemas do guest e do nó
- `setupvibe/shared/service/api/operations/catalog.ts`, só a inclusão dos
  dois commands em `TERMINAL_ONLY`, se um teste de contrato existente
  exigir que todo command esteja no catálogo ou nessa lista
- `setupvibe/web/src/lib/types.ts` e `web/tests/redesign-routes.json`, só
  se um teste de tipos exigir o campo novo (o segundo guarda o sha256 do
  primeiro)
- testes e snapshots existentes que quebrarem (formato do guest e dos nós,
  ajuda da CLI, contratos): ajuste o mínimo e liste cada um no relatório

Não toque no resto da API do serviço, em `shared/parity.ts`, MCP, TUI, web,
docs nem na spec. Se um teste de paridade ou de cobertura de documentação
reclamar que os commands novos ainda não têm tool, tela ou manual, anote no
relatório: os lotes 2 a 5 ligam essas partes.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-console.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-console-attach.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, os outros arquivos
`shared/tests/proxmox-*.test.ts`, `cli-contracts.test.ts`,
`help-examples-edition.test.ts`, `parity.test.ts`,
`service-api-openapi.test.ts`, `service-api-parity-ops.test.ts`,
`tui-proxmox.test.ts` e `web/tests/modules/proxmox.test.tsx`, e registre o
resultado de cada um. A máquina está com pouca memória: um comando por
vez, sem laços nem grupos simultâneos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que foi conferido nos
fontes do Proxmox (com os privilégios), o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 1 da 0098 (Proxmox console na CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-1.md'
```
