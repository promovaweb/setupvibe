# Brief do lote 2 da spec 0098: API e MCP do console do Proxmox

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

O lote 1 da spec 0098 entregou o núcleo e a CLI do console do Proxmox:
`shared/proxmox/console.ts`, `console` no detalhe do guest e nos nós, e os
commands `proxmox guest console` e `proxmox node console`. Este lote liga a
API do serviço e o MCP. Web, TUI e manuais ficam para os lotes seguintes.

## A regra do segredo (leia duas vezes)

Uma sessão de console é de uma pessoa num terminal e leva um tíquete
(PR-004, NFR-002, DEC-003):

- A API e o MCP **não abrem sessão**, não pedem `termproxy` e não enviam
  teclas. Entregam só o endereço do console e o command de terminal.
- Nenhuma resposta da API e nenhum resultado do MCP traz tíquete, token ou
  usuário. Os testes conferem que nenhuma requisição `termproxy` saiu.
- Os dois commands ficam fora da rota de operações, como `qemu vm console`.

## Leia antes

1. `setupvibe/specs/in-progress/0098-proxmox-console/spec.md`, com atenção a
   AC-010 a AC-015, FR-004, FR-005, NFR-001 a NFR-003 e à seção 17.
2. `setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-1.md`
   inteiro: formato de `console`, escolhas e o que ficou para este lote.
3. `setupvibe/AGENTS.md` e `setupvibe/V2.md`.
4. `setupvibe/shared/proxmox/console.ts` e `resources.ts` (`consoleOf`,
   `nodeConsoleOf`, o campo `console`).
5. `setupvibe/shared/service/api/operations/catalog.ts` (`TERMINAL_ONLY` e
   como `qemu vm console` é recusado), `shared/service/api/routes/proxmox.ts`,
   `shared/service/api/openapi.ts`, `shared/mcp/tools.ts` (as tools
   `proxmox_guest_cloudinit` e `proxmox_guest` como modelo de leitura com
   esquema estrito) e `shared/parity.ts` (a entrada de `qemu vm console`).
6. Os testes `setupvibe/shared/tests/proxmox-cloudinit-api.test.ts` e
   `proxmox-cloudinit-mcp.test.ts`, como modelo de montagem.

## Tarefas deste lote

T010 a T015, T025 e T026 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-console-api.test.ts`
   (AC-010, AC-011, AC-012) e `shared/tests/proxmox-console-mcp.test.ts`
   (AC-013, AC-014, AC-015). Anote o RED no relatório antes do código.
2. T025, API:
   - `console` no esquema do guest (`GET /api/v1/proxmox/:connection/guests/:vmid`)
     e de cada nó (`GET /api/v1/proxmox/:connection` e a leitura geral, onde
     os nós aparecem), com a descrição de cada propriedade no OpenAPI. O
     lote 1 pôs o campo nos esquemas: confira, complete as descrições e os
     exemplos.
   - `proxmox guest console` e `proxmox node console` em `TERMINAL_ONLY`.
     `POST /api/v1/operations` com um deles responde 400 com a mensagem de
     que o command pede um terminal, como `qemu vm console`. Isso vale
     também com `--link`: a leitura do endereço pela API é o detalhe do
     guest e a leitura dos nós.
   - Os estados: máquina desligada, modelo e VM sem porta serial aparecem em
     `console.text` e `console.reason`, sem erro.
   - `shared/parity.ts`: os dois commands, marcados como de terminal no
     mesmo formato de `qemu vm console`, com a leitura do endereço apontando
     para a rota do detalhe do guest e para a leitura dos nós, e sem `key`
     da TUI (o lote 4 preenche).
3. T026, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_console` (`connection`, e um só entre `vmid` e `node`), de
     leitura, com esquema estrito. Com `vmid` devolve
     `{ connection, vmid, name, node, console }`; com `node`,
     `{ connection, node, console }`, no mesmo formato de `--link --json`.
     O resultado traz também um texto curto dizendo que a sessão de terminal
     é aberta por uma pessoa, na CLI ou na TUI, com o command.
   - `vmid` e `node` juntos, ou nenhum dos dois, são recusados com mensagem
     clara. Máquina ou nó inexistente segue o erro das tools vizinhas.
   - O esquema não tem campo para abrir sessão, enviar teclas nem `link`.
   - Atualize a contagem de tools (de 82 para 83), os snapshots e os testes
     de paridade. Os testes antigos que contam as tools do Proxmox têm uma
     lista das tools que vieram depois (`AFTER` em
     `proxmox-create-mcp.test.ts`, e equivalentes em
     `proxmox-hardware-mcp.test.ts`, `proxmox-media-mcp.test.ts` e
     `proxmox-cloudinit-mcp.test.ts`): inclua a nova. A falha deixada pelo
     lote 1 em `proxmox-mcp-parity.test.ts` precisa sair.
   - `shared/docs/coverage.ts` lê os campos de tools com esquema estrito
     (corrigido na spec 0097); não mexa nele.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/mcp/tools.ts` e, se a montagem pedir, os arquivos de
  `shared/mcp/` e `shared/service/mcp-http/` que listam tools
- `setupvibe/shared/parity.ts`
- `setupvibe/shared/tests/proxmox-console-api.test.ts` e
  `proxmox-console-mcp.test.ts` (novos)
- testes e snapshots existentes que contam tools, operações ou rotas: ajuste
  o mínimo e liste cada um no relatório
- `setupvibe/shared/proxmox/console.ts` e `resources.ts`, só para corrigir
  defeito que os testes novos mostrarem; descreva cada mudança

Não toque em TUI, web, docs nem na spec. O teste de cobertura dos manuais
(`docs-cli-reference`, `docs-mcp-reference`, `docs:coverage`) vai reclamar
dos commands e da tool novos: anote, o lote 5 resolve.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-console-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-console-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez e com o mesmo formato:
`shared/tests/proxmox-console.test.ts`, `proxmox-console-attach.test.ts`,
`mcp-tools.test.ts`, `mcp-stdio-parity.test.ts`, `proxmox-mcp-parity.test.ts`,
`parity.test.ts`, `service-api-openapi.test.ts`,
`service-api-parity-ops.test.ts`, `proxmox-create-mcp.test.ts`,
`proxmox-hardware-mcp.test.ts`, `proxmox-media-mcp.test.ts`,
`proxmox-cloudinit-mcp.test.ts` e `proxmox-cloudinit-api.test.ts`. Registre o
resultado de cada um. A máquina está com pouca memória: um comando por vez,
sem laços nem grupos simultâneos.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado por arquivo, cada comando
rodado com o resultado, testes antigos ajustados, o que não foi conferido,
o que ficou para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0098 (Proxmox console na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0098-proxmox-console/relatorio-lote-2.md'
```
