# Relatório do lote 5 da spec 0097: manuais e guias do cloud-init

Sem commit, push, ClickUp, edição da spec nem de código.

## Resultado

O cloud-init do Proxmox está documentado em português e inglês nas edições
`remote`, `omarchy`, `linux` e `server`, nas páginas de conceito, no índice de
commands e no guia do usuário (só em português: `docs/en/user` não existe).

**Pendência de código:** `bun run docs:coverage` e o teste
`docs-coverage.test.ts` falham por um defeito em `shared/`, fora do alcance
deste lote. Com o defeito corrigido só em memória, a cobertura fica em 100%.

## Defeito que quebra a cobertura

`shared/mcp/tools.ts:226` registra as tools `strict` (as duas do cloud-init) com
`z.strictObject(input)`. O medidor, em `mcpFacts` de `shared/docs/coverage.ts`,
espera o objeto simples de campos e para em
`TypeError: undefined is not an object (evaluating 'current._zod.def')` (linha
200, chamada pela 227 e pela 259).

Correção sugerida, no `registerTool` de `mcpFacts`: guardar
`config.inputSchema?._zod?.def?.shape ?? config.inputSchema`, com o tipo ajustado.

## Arquivos

São 44 arquivos alterados, todos `.md`:

- `docs/comandos.md`, `docs/en/commands.md` e os dois índices de commands, estes
  só pelo `docs:catalog`;
- `docs/conceitos/proxmox.md`, `docs/en/concepts/proxmox.md` e os dois `README.md`
  das pastas de conceito: seção Cloud-init, com passo a passo a partir de um
  modelo, tabela de problemas e privilégios;
- `docs/user/`: capítulos 04, 08, 11 e 12;
- `cli.md`, `mcp.md`, `tui.md` e `troubleshooting.md` das quatro edições, nos dois
  idiomas.

Contagem de tools, medida com `mcp --list`: 88 na Linux e na Server, 91 na Omarchy
e na Remote, 33 do Proxmox. O guia passou para 68 tools por HTTP na Linux sem Docker.

## Verificações

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog --check` | OK, 114 itens e 16 kits |
| `bun run docs:coverage` | **falha**, `TypeError` descrito acima |
| `bun test shared/tests/docs-coverage.test.ts` | **falha**, 6 passam e 14 falham; os erros lidos são o mesmo `TypeError` |
| a mesma cobertura, com a correção em memória | 100% em todas as edições e idiomas |
| o mesmo teste, com a correção em memória | 20 passam |
| `docs-cli-reference`, `docs-mcp-reference`, `remote-docs` e `service-docs-chapter` | 71 passam |
| `npx markdownlint-cli2` em `docs/` e nos manuais das quatro edições | 473 arquivos, 0 problemas |

A correção em memória é um preload do Bun em `~/.cache/tmp/sv97-l5/preload.ts`, fora
do repositório. Depois de corrigir o código, rode de novo os dois comandos oficiais.

## Privilégios

Conferi a tabela do lote 1 nos fontes públicos do Proxmox (`pve-access-control` e
`qemu-server`, branch `master`), sem divergência. `PVEVMUser` com `PVEAuditor` cobre a
leitura, os campos, a imagem e a unidade. A unidade não exige
`Datastore.AllocateSpace`; só apagar um volume que sobrou como `unusedN` pede esse
privilégio e `VM.Config.Disk`.

## Dicas das telas para rever

- `shared/tui/i18n.ts:1948` (inglês em `:3886`): pede `PVEVMAdmin` e, para a unidade,
  `PVEDatastoreUser`. É mais do que o necessário: bastam `PVEVMUser` e `PVEAuditor`.
- `web/src/i18n/web-messages.ts:1224` (inglês em `:3159`): os papéis citados bastam
  para o cloud-init, mas o texto não o menciona.

## Não conferido

- Nada foi testado num servidor Proxmox real. O comportamento descrito vem da ajuda do
  binário, do código, dos testes e dos fontes do Proxmox.
- `bun run validate`, `screenshots` e `screenshots-fresh` não foram rodados.
- Os exemplos de `curl` não foram enviados a um serviço.

## Observações

- A senha oculta sai como `password: (oculta)` também em inglês. O manual em inglês
  explica a palavra.
- Os exemplos leem a chave com `"$(cat ~/.ssh/id_ed25519.pub)"`, como os de
  `proxmox ct create`, então nenhuma chave aparece escrita.
- O passo a passo da página de conceito usa também a VM `110`, clonada do modelo `100`.
- Desvio do brief: encadeei comandos e usei laços em consultas, e as últimas
  verificações rodaram em paralelo (até quatro processos curtos), não uma por vez.
