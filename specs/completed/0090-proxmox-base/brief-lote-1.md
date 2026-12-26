# Brief do lote 1 da spec 0090: testes RED, banco, núcleo do Proxmox e CLI

Você é um subagente. O orquestrador (terminal `t5rh`) revisa, valida e cuida
de Git, release e ClickUp. Você não faz `git add`, commit, push, tag nem
nada no ClickUp, e não edita a spec.

## Regras de trabalho

- Pasta de trabalho: `/home/luizeof/hub`, a raiz do Hub. Não troque o
  diretório da sessão. Rode os comandos do SetupVibe em subshell:
  `(cd setupvibe && <comando>)`.
- Só Bun e Node. Nada de Python.
- `/tmp` é memória nesta máquina: use `TMPDIR=$HOME/.cache/tmp` nos
  comandos de teste.
- Nunca rode a suíte inteira com `bun test` puro. Rode por arquivo:
  `(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test <arquivo> < /dev/null)`.
- O `bun run validate` fica com o orquestrador. Você pode rodar
  `(cd setupvibe && timeout 900 bun run typecheck < /dev/null)`.
- Nunca encerre processos por nome (`pkill`, `killall`). Se subir um
  processo, encerre só o PID que você criou.
- Código, nomes, mensagens da CLI e comentários em inglês, no padrão dos
  arquivos vizinhos.
- Nenhum teste usa rede, um servidor Proxmox real, o programa `pvesh`, o
  `service.db` real, o cofre real nem a pasta `~/.setupvibe` real. Use
  transporte falso, `fetch` falso, `run` falso, banco em arquivo temporário e
  pastas `mkdtemp`, como os testes do Docker e do banco do serviço já fazem.
- Nenhum segredo real em teste, fixture ou relatório. Use valores óbvios de
  teste, como `test-secret-0000`.

## O pedido

O Luiz pediu em 23/12/2026 suporte total ao Proxmox, por API e local. A spec
0090 entrega a base: conexões, leitura de nós, VMs, contêineres LXC e
armazenamento, e ações de energia. Este lote faz o núcleo e a CLI. API do
serviço, MCP, web, TUI e manuais ficam para os lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0090-proxmox-base/spec.md` inteira, com
   atenção a AC-001 a AC-016, AC-021 e AC-030, aos requisitos da seção 7 e
   às seções 8, 9 e 14.
2. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
3. O módulo Docker, que é o modelo: `setupvibe/shared/docker/stack-sources.ts`
   (repositório sobre o `service.db` com `Database` injetável),
   `setupvibe/shared/docker/stacks.ts` (runner injetável, plano, ações) e
   `setupvibe/shared/commands/docker.ts` (commands com plano, `--dry-run`,
   confirmação, `--json`, exemplos e códigos de saída).
4. Banco: `setupvibe/shared/service/db.ts` e `setupvibe/migrations/service/`
   (`0006_managed_stacks.ts` e `index.ts`).
5. Cofre: `setupvibe/shared/core/config/credentials.ts` (`setCredential`,
   `getCredential`, `removeCredential`) e os testes dele, para ver como
   isolam a pasta de dados.
6. Edições e capacidades: `setupvibe/shared/core/app/edition.ts` e o registro
   dos commands por edição em `setupvibe/shared/core/cli/commands.ts`.

## Tarefas deste lote

T001 a T016, T035, T044 e T021 a T028 da seção 14.

1. Testes RED primeiro: um caso por cenário, com o comentário
   `// SPECSFY: AC-0NN` (um AC por caso), nos arquivos
   `shared/tests/proxmox-connections.test.ts`,
   `shared/tests/proxmox-transport.test.ts`,
   `shared/tests/proxmox-resources.test.ts` e
   `shared/tests/proxmox-actions.test.ts`. Rode e anote o RED no relatório
   antes do código.
2. T021: migração `migrations/service/0007_proxmox_connections.ts` com a
   tabela da seção 9, registrada em `index.ts`. Aplique num banco temporário
   e registre no relatório a consulta de estado (`PRAGMA
   table_info(proxmox_connections)` e as versões aplicadas). Ajuste testes
   de schema que contem versões ou tabelas.
3. T022: `shared/proxmox/transport.ts`.
   - `interface ProxmoxTransport { request<T>(method: "GET" | "POST", path: string, params?: Record<string, string | number | boolean>): Promise<T> }`,
     que devolve o campo `data` da resposta do Proxmox.
   - `apiTransport({ url, tokenId, secret, tlsVerify, timeoutMs, fetch })`:
     base `<url>/api2/json`, cabeçalho
     `Authorization: PVEAPIToken=<tokenId>=<secret>`, `GET` com query string,
     `POST` com corpo `application/x-www-form-urlencoded`, tempo limite de
     10 s por padrão com `AbortSignal`, TLS sem verificação só quando
     `tlsVerify` é falso (no Bun, `tls: { rejectUnauthorized: false }` na
     chamada do `fetch`).
   - `localTransport({ run, isRoot })`: `pvesh get|create <path> --output-format json`,
     com cada parâmetro como `--<chave> <valor>`, direto quando root e com
     `sudo -n` nos demais casos. Os argumentos vão em lista, sem shell.
   - Erros com classe própria (`ProxmoxError` com `kind`: `unauthorized`,
     `forbidden`, `tls`, `unreachable`, `timeout`, `not-found`,
     `unexpected-response`, `permission`, `task-failed`) e mensagem legível.
     A mensagem nunca traz o segredo nem o cabeçalho.
4. T023: `shared/proxmox/connections.ts`: validação de nome, URL (`https`,
   porta padrão 8006) e identificador do token (`usuário@realm!id`);
   repositório sobre um `Database` injetável (padrão `openServiceDb()`);
   segredo no cofre com o nome `proxmox.<nome>`; `add` (API e local, esta
   exige `pvesh` no PATH por uma função injetável), `list`, `get`, `test`
   (FR-004, grava `tested_at` e `version`), `remove` (apaga linha e
   credencial); escolha da conexão padrão de AC-012 e a função que monta o
   transporte de uma conexão.
5. T024: capacidade `proxmox` nas edições `remote`, `omarchy`, `linux` e
   `server` e os commands `proxmox connection list|add|test|remove` em
   `shared/commands/proxmox.ts`, registrados só nessas edições. O segredo
   entra por `--token-env <VARIÁVEL>`, por `--token-stdin` ou pela credencial
   `proxmox.<nome>` já gravada, nunca por argumento.
6. T025 e T026: `shared/proxmox/resources.ts` (nós, guests com filtros,
   detalhe juntando `status/current` e `config`, armazenamento, tudo
   validado com zod e normalizado em tipos próprios exportados) e os
   commands `proxmox nodes`, `proxmox guests`, `proxmox guest show <vmid>` e
   `proxmox storage`, todos com `--connection <nome>` e `--json`.
7. T027 e T028: `shared/proxmox/actions.ts` (plano, regras de FR-010,
   execução, espera do UPID em `GET /nodes/{node}/tasks/{upid}/status` a cada
   segundo com relógio e `sleep` injetáveis, tempo limite, trava por conexão)
   e os commands `proxmox guest start|shutdown|stop|reboot|suspend|resume <vmid>`
   com `--dry-run`, `--timeout`, `--confirm` e `--yes` no mesmo padrão das
   ações do Docker.

Decisões já tomadas, para você não parar:

- O tipo do guest é `vm` ou `lxc` na saída; na API do Proxmox os caminhos
  usam `qemu` e `lxc`.
- Bytes viram números inteiros na saída `--json`; a saída de texto mostra
  unidades legíveis com o formatador que o projeto já usa.
- Guest de nó offline aparece com estado `unknown`.
- Ação que não muda o estado (ligar o que já roda) termina com código 0 e a
  mensagem, sem `POST`.
- A trava por conexão é em memória, por processo, como fila: a segunda ação
  espera a primeira.

## Arquivos que você pode criar ou alterar

- `setupvibe/migrations/service/0007_proxmox_connections.ts` (novo) e
  `setupvibe/migrations/service/index.ts`
- `setupvibe/shared/proxmox/transport.ts`, `connections.ts`, `resources.ts`
  e `actions.ts` (novos)
- `setupvibe/shared/commands/proxmox.ts` (novo)
- `setupvibe/shared/core/app/edition.ts` e
  `setupvibe/shared/core/cli/commands.ts` (capacidade e registro)
- os quatro arquivos de teste novos citados acima
- testes e snapshots existentes que quebrarem por causa do command novo, da
  capacidade ou da migração (ajuda da CLI, contratos, schema do banco,
  capacidades por edição): ajuste e liste cada um no relatório

Não toque em API do serviço, `shared/parity.ts`, MCP, TUI, web, docs,
inventários nem na spec. Se um teste de paridade ou de cobertura de
documentação reclamar que o command `proxmox` ainda não tem rota, tool, tela
ou manual, anote no relatório: os lotes 2 a 5 ligam essas partes. Se
precisar de outro arquivo, pare e explique no relatório.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-connections.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-transport.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-resources.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-actions.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato, `service-db.test.ts`,
`cli-contracts.test.ts`, `help-examples-edition.test.ts`,
`edition-dispatch.test.ts`, `platform-editions.test.ts`, `parity.test.ts`,
`mcp-editions.test.ts` e `mcp-stdio-parity.test.ts`, e registre o resultado
de cada um.

Conferência real, só leitura e com pasta de dados isolada (descubra como o
projeto isola, por variável de ambiente): rode `proxmox connection list` e
`proxmox nodes` numa edição com Proxmox e confira a lista vazia e a
orientação de `proxmox connection add`. Rode `proxmox --help` numa edição
sem Proxmox (`macos`) e confira que o command não existe.

## Relatório e aviso final

Escreva `setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-1.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, a consulta de estado da migração, testes antigos
ajustados, o que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5rh 'Lote 1 da 0090 (Proxmox núcleo e CLI): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0090-proxmox-base/relatorio-lote-1.md'
```
