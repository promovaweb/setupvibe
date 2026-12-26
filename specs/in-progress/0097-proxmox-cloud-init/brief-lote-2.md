# Brief do lote 2 da spec 0097: API e MCP do cloud-init do Proxmox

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0096 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

O lote 1 entregou o núcleo e a CLI da spec 0097: `proxmox guest cloudinit`
(leitura), `cloudinit set`, `cloudinit drive`, `cloudinit regenerate` e
`cloudinit dump`. Este lote liga a API do serviço e o MCP. Web, TUI e
manuais ficam para os lotes seguintes.

## A regra da senha (leia duas vezes)

A senha do cloud-init não passa por nenhuma superfície (PR-004, NFR-002,
DEC-003). Nenhuma rota, operação ou tool tem campo `password` nem
`cipassword`; um pedido com esse campo é recusado sem repetir o valor na
resposta, no registro de operações nem no erro. A leitura traz só
`passwordSet`, e a configuração gerada sai por `maskSecrets`. Os testes
usam valores falsos evidentes e conferem que eles não aparecem em lugar
nenhum da resposta.

## Leia antes

1. `setupvibe/specs/in-progress/0097-proxmox-cloud-init/spec.md`: AC-016 a
   AC-021, FR-005, FR-006, NFR-001 a NFR-003 e a seção 10.
2. `setupvibe/specs/in-progress/0097-proxmox-cloud-init/relatorio-lote-1.md`.
3. O que a spec 0096 fez, que é o modelo:
   `setupvibe/shared/service/api/routes/proxmox.ts` (a rota
   `image-catalog` é o modelo de leitura com parâmetro de consulta),
   `setupvibe/shared/service/api/openapi.ts`,
   `setupvibe/shared/service/api/operations/catalog.ts` (`ONE_OF`,
   `EMPTY_OPTIONS`), `setupvibe/shared/parity.ts`,
   `setupvibe/shared/mcp/tools.ts` (`proxmox_guest_media`,
   `proxmox_guest_boot`, `proxmox_guest_disk`) e os testes
   `setupvibe/shared/tests/proxmox-media-api.test.ts` e
   `proxmox-media-mcp.test.ts`.
4. `setupvibe/shared/proxmox/cloudinit.ts` e os cinco commands novos em
   `setupvibe/shared/commands/proxmox.ts`, do lote 1. As opções
   `--ssh-key`, `--ip` e `--ip6` são repetíveis: o parser entrega os
   valores unidos por quebra de linha.

## Tarefas deste lote

T016 a T021, T031 e T032 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-cloudinit-api.test.ts`
   (AC-016, AC-017, AC-018) e `shared/tests/proxmox-cloudinit-mcp.test.ts`
   (AC-019, AC-020, AC-021). Anote o RED no relatório antes do código.
2. T031, API:
   - Catálogo de operações: aceitar `proxmox guest cloudinit set`,
     `proxmox guest cloudinit drive` e `proxmox guest cloudinit regenerate`
     em `POST /api/v1/operations`, com as opções de cada command. A leitura
     e o `dump` não são operações. Opção que o command não tem é recusada;
     `password` e `cipassword` são recusados com 400 `invalid_argument`,
     sem o valor na resposta. `--user`, `--nameserver` e `--searchdomain`
     aceitam valor vazio (tira o campo): entram em `EMPTY_OPTIONS`.
     `drive` exige uma só entre `--storage` e `--remove` (`ONE_OF`).
   - Opções repetíveis pela API: o corpo aceita, em `--ssh-key`, `--ip` e
     `--ip6`, um texto ou uma lista de textos; a lista vira os valores
     unidos por quebra de linha, que é como o command os recebe. Outras
     opções continuam recusando lista. Confira que o registro de operações
     não grava nada além do que já grava para os outros commands (as
     chaves são públicas; o plano traz `(2 public keys)` no lugar do texto).
   - `cloudInit` no esquema do guest e no OpenAPI (o lote 1 pôs o campo;
     confira a descrição de cada propriedade).
   - Rota nova `GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump`
     com `type` (`user`, `network` ou `meta`; padrão `user`), que chama
     `dumpCloudInit` e devolve `{ type, text }`. Erros no padrão das rotas
     vizinhas: 400 `invalid_argument` (tipo inválido, contêiner), 401
     `session_required`, 404 `connection_not_found` e 404 do guest.
   - `shared/parity.ts`: os cinco commands. A leitura aponta para o detalhe
     do guest, o `dump` para a rota nova, e as três escritas para a rota de
     operações, com `--yes`, sem `key` (o lote 4 preenche).
3. T032, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_guest_cloudinit` (connection, vmid, dump): sem `dump` devolve
     a leitura; com `dump` (`user`, `network` ou `meta`) devolve a
     configuração gerada. É leitura: não pede confirmação.
   - `proxmox_guest_cloudinit_action` (connection, vmid, action entre
     `set`, `drive` e `regenerate`; para `set`: user, ssh_keys (lista),
     no_ssh_keys, ip e ip6 (listas de `<placa>=<valor>`), nameserver,
     searchdomain, upgrade (booleano), clear_password, no_regenerate; para
     `drive`: storage, drive, remove), com `dry_run` verdadeiro por padrão.
   Execução com `dry_run` falso pede `confirm: true`, como nas outras
   tools. Opção que não vale para a ação é recusada, não ignorada. O
   esquema não tem `password` nem `cipassword`, e uma chamada com um deles
   é recusada sem repetir o valor. As de escrita entram no modo `actions`
   do HTTP como as da spec 0096. Atualize a contagem de tools (de 80 para
   82), os snapshots e os testes de paridade. Os testes antigos que contam
   as tools do Proxmox têm uma lista das tools que vieram depois
   (`AFTER` em `proxmox-create-mcp.test.ts`, e equivalentes em
   `proxmox-hardware-mcp.test.ts` e `proxmox-media-mcp.test.ts`): inclua
   as duas novas. A falha deixada pelo lote 1 em
   `proxmox-mcp-parity.test.ts` precisa sair.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/service/api/operations/catalog.ts` e, só se a lista
  nas opções repetíveis exigir, `shared/service/api/operations/index.ts`
- `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/proxmox-cloudinit-api.test.ts` e
  `proxmox-cloudinit-mcp.test.ts` (novos)
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` e
  `setupvibe/shared/commands/proxmox.ts` quando a rota ou a tool precisar de
  uma função exportada ou de um campo; liste cada um no relatório
- `setupvibe/web/src/lib/types.ts` e `web/tests/redesign-routes.json`, só
  se um teste de tipos do guest exigir o campo novo; liste no relatório
- testes e snapshots existentes que quebrarem (contagem de tools, OpenAPI,
  paridade, formato do guest): ajuste e liste cada um no relatório

Não toque em TUI, no resto da web, mockup, docs nem na spec. Se um teste de
paridade da TUI ou da web, ou a cobertura de documentação, reclamar das
operações e tools novas, anote no relatório: os lotes 3 a 5 ligam essas
partes.

A máquina está com pouca memória livre: rode um comando por vez, sem laços
nem grupos simultâneos, e não deixe processo em segundo plano.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-cloudinit-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-cloudinit-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, `proxmox-cloudinit`, `proxmox-cloudinit-drive`,
`proxmox-resources`, `proxmox-api`, `proxmox-mcp-parity`,
`proxmox-create-mcp`, `proxmox-hardware-mcp`, `proxmox-media-api`,
`proxmox-media-mcp`, `mcp-stdio-parity`, `mcp-editions`, `mcp-tools`,
`service-mcp-http`, `service-mcp-tools`, `service-api-parity-ops`,
`service-api-operations`, `service-api-openapi`, `parity` e
`web/tests/modules/proxmox.test.tsx`, e registre o resultado de cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0097-proxmox-cloud-init/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, testes antigos ajustados, o que não foi conferido, o que ficou
para os próximos lotes (formato exato das respostas, para a web e a TUI) e
qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0097 (Proxmox cloud-init na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0097-proxmox-cloud-init/relatorio-lote-2.md'
```
