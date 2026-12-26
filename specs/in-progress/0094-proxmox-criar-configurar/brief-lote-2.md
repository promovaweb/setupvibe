# Brief do lote 2 da spec 0094: testes RED, API do serviço e MCP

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
  `shared/tests/proxmox-*.test.ts` das specs 0090 a 0093 já usam.
- Relate só o que você rodou. Antes de escrever o relatório, rode de novo
  cada arquivo de teste do lote e copie a contagem dessa última execução.
- Não pare para perguntar: as decisões estão abaixo. O que faltar, decida
  pelo padrão dos arquivos vizinhos e registre no relatório.

## O pedido

O lote 1 entregou o núcleo e a CLI da spec 0094: `proxmox image list`,
`proxmox bridges`, `proxmox vm create`, `proxmox ct create`,
`proxmox guest set` e `proxmox guest resize`. Este lote liga a API do
serviço e o MCP. Web, TUI e manuais ficam para os lotes seguintes.

## Leia antes

1. `setupvibe/specs/in-progress/0094-proxmox-criar-configurar/spec.md`:
   AC-019 a AC-024, FR-007, FR-008, NFR-001 a NFR-003 e a seção 10.
2. `setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-1.md`.
3. O que a spec 0093 fez, que é o modelo:
   `setupvibe/shared/service/api/routes/proxmox.ts`,
   `setupvibe/shared/service/api/openapi.ts`,
   `setupvibe/shared/service/api/operations/catalog.ts`,
   `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts` e os testes
   `setupvibe/shared/tests/proxmox-jobs-api.test.ts` e
   `proxmox-jobs-mcp.test.ts`.
4. `setupvibe/shared/proxmox/provision.ts`, `guest-config.ts` e os seis
   commands novos em `setupvibe/shared/commands/proxmox.ts`, do lote 1.

## Tarefas deste lote

T019 a T024, T036 e T037 da seção 14.

1. Testes RED primeiro, um caso por cenário com `// SPECSFY: AC-0NN` (pelo
   menos três casos por AC), em `shared/tests/proxmox-create-api.test.ts`
   (AC-019, AC-020, AC-021) e `shared/tests/proxmox-create-mcp.test.ts`
   (AC-022, AC-023, AC-024). Anote o RED no relatório antes do código.
2. T036, API:
   - `GET /api/v1/proxmox/:connection/images`: a mesma lista de
     `proxmox image list --json`, com `kind`, `storage` e `node` pela
     query. `kind` inválido é 400.
   - `GET /api/v1/proxmox/:connection/bridges`: a mesma saída de
     `proxmox bridges --json`, com `node` pela query. Nó que não existe é
     404.
   - Erros no padrão das rotas vizinhas: 401 `session_required`, 404 para
     conexão que não existe, 502 com o `kind` do erro do Proxmox quando o
     servidor não responde. Use os códigos que as rotas vizinhas já
     devolvem; se o nome divergir da tabela de AC-021, siga o das rotas
     vizinhas e anote no relatório.
   - OpenAPI com as duas rotas e os esquemas de imagem e de bridge.
   - Catálogo de operações: aceitar `proxmox vm create`,
     `proxmox ct create`, `proxmox guest set` e `proxmox guest resize` em
     `POST /api/v1/operations`, com as opções de cada command. Nenhuma
     pede confirmação digitada. Não existe opção de senha: uma opção
     `password` enviada é recusada como qualquer opção desconhecida.
   - `shared/parity.ts`: as duas leituras e as quatro operações.
3. T037, MCP, em stdio e HTTP, só nas edições com a capacidade `proxmox`:
   - `proxmox_images` (connection, kind, storage, node): leitura.
   - `proxmox_bridges` (connection, node): leitura.
   - `proxmox_guest_create` (connection, kind `vm` | `ct`, node, name,
     vmid, cores, memory, storage, disk, bridge, onboot, start,
     description; só VM: iso, ostype, bios, agent; só contêiner: template,
     swap, ip, gateway, ssh_public_key, privileged, nesting; dry_run
     verdadeiro por padrão, confirm). `name` vira `--name` na VM e
     `--hostname` no contêiner. Opção que não vale para o tipo é recusada,
     não ignorada. O schema não tem campo de senha.
   - `proxmox_guest_config` (connection, action `set` | `resize`, vmid;
     `set`: cores, memory, name, description, onboot, swap; `resize`:
     disk, size; dry_run verdadeiro por padrão, confirm). Opção que não
     vale para a ação é recusada.
   As de escrita entram no modo `actions` do HTTP como as da spec 0093.
   Atualize a contagem de tools (de 70 para 74), os snapshots e os testes
   de paridade. Falha deixada pelo lote 1 em `proxmox-mcp-parity.test.ts`
   ou em `parity.test.ts` precisa sair.

## Arquivos que você pode criar ou alterar

- `setupvibe/shared/service/api/routes/proxmox.ts`
- `setupvibe/shared/service/api/openapi.ts`
- `setupvibe/shared/service/api/operations/catalog.ts`
- `setupvibe/shared/parity.ts`, `setupvibe/shared/mcp/tools.ts`
- `setupvibe/shared/tests/proxmox-create-api.test.ts` e
  `proxmox-create-mcp.test.ts` (novos)
- pequenos ajustes em `setupvibe/shared/proxmox/*.ts` e
  `setupvibe/shared/commands/proxmox.ts` quando a rota ou a tool precisar de
  uma função exportada; liste cada um no relatório
- testes e snapshots existentes que quebrarem (contagem de tools, OpenAPI,
  paridade): ajuste e liste cada um no relatório

Não toque em TUI, web, mockup, docs nem na spec. Se um teste de paridade da
TUI ou da web, ou a cobertura de documentação, reclamar das rotas e tools
novas, anote no relatório: os lotes 3 a 5 ligam essas partes. Se precisar
de outro arquivo, explique no relatório.

A máquina está com pouca memória livre: rode um teste por vez e não deixe
processo em segundo plano.

## Verificações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-create-api.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-create-mcp.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run typecheck < /dev/null)
```

Rode também, um por vez, `proxmox-guest-create`, `proxmox-guest-config`,
`proxmox-api`, `proxmox-mcp-parity`, `proxmox-jobs-api`,
`proxmox-jobs-mcp`, `proxmox-lifecycle-api`, `proxmox-lifecycle-mcp`,
`mcp-stdio-parity`, `mcp-editions`, `mcp-tools`, `service-mcp-http`,
`service-mcp-tools`, `service-api-parity-ops`, `service-api-openapi`,
`parity` e `web/tests/modules/proxmox.test.tsx`, e registre o resultado de
cada um.

## Relatório e aviso final

Escreva
`setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-2.md`
com: arquivos criados e alterados, o RED observado, cada comando rodado com
o resultado, testes antigos ajustados, o que não foi conferido, o que ficou
para os próximos lotes e qualquer dúvida.

Ao terminar ou travar, avise o orquestrador com:

```bash
hc send t5zj 'Lote 2 da 0094 (Proxmox criar e configurar na API e no MCP): <resumo em uma linha>. Relatório em setupvibe/specs/in-progress/0094-proxmox-criar-configurar/relatorio-lote-2.md'
```
