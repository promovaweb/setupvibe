# Relatório do lote 5: manuais do console do Proxmox

Só documentação. Nenhum código, spec, commit ou registro no ClickUp foi
alterado. A cobertura saiu de 41 itens faltando em `remote` e `omarchy` em
português para 100% em todas as edições e idiomas.

## Arquivos alterados

Nenhum manual novo; este relatório é o único arquivo criado.

- `remote`, `omarchy`, `linux` e `server`, em `docs/` e `docs/en/`:
  - `cli.md`: seções `proxmox node`, `proxmox node console` e
    `proxmox guest console`; campo `console` em `proxmox nodes` e
    `proxmox guest show`; a frase dos commands que ficam só no terminal agora
    cita os dois do Proxmox;
  - `mcp.md`: tool `proxmox_console`, campo `console` em `proxmox_nodes` e
    `proxmox_guest` e contagens (89 em `linux` e `server`, 92 em `omarchy`);
  - `tui.md`: tecla `.`, aviso antes da sessão e volta à tela;
  - `troubleshooting.md`: sete problemas do console, privilégios
    `VM.Console` e `Sys.Console`. Na `remote`, o texto entrou nas linhas que
    já existiam, por causa do limite de linhas do guia.
- `docs/comandos.md` e `docs/en/commands.md`: três commands na tabela e nas
  entradas.
- `docs/comandos/README.md` e `docs/en/commands/README.md`: gerados pelo
  `docs:catalog`.
- `docs/conceitos/proxmox.md` e `docs/en/concepts/proxmox.md`: seção Console
  (roteiros, versão, conexão local, motivo da sessão só no terminal e
  problemas), privilégios, papéis prontos e "O que fica para depois", que
  mantém o console dentro da web.
- `docs/conceitos/README.md` e `docs/en/concepts/README.md`: descrição da
  página.
- `docs/user/04-a-tui.md`, `08-agentes-e-mcp.md`,
  `11-problemas-e-glossario.md` e `12-servico-web-api-e-mcp.md`.

## Verificações

Rodadas depois da última edição dos manuais:

| Comando | Resultado |
| --- | --- |
| `bun run docs:catalog` | 2 arquivos atualizados |
| `bun run docs:catalog --check` | OK, 114 itens |
| `bun run docs:coverage` | 100% em todas as edições e idiomas |
| `bun test shared/tests/docs-coverage.test.ts` | 20 passam, 0 falham |
| `bun test shared/tests/docs-cli-reference.test.ts` | 28 passam, 0 falham |
| `bun test shared/tests/docs-mcp-reference.test.ts` | 14 passam, 0 falham |
| `bun test shared/tests/remote-docs.test.ts` | 17 passam, 0 falham |
| `bun test shared/tests/service-docs-chapter.test.ts` | 12 passam, 0 falham |
| `bun test shared/tests/docs-reference.test.ts` (extra) | 7 passam, 0 falham |
| `bun test shared/tests/docs-github.test.ts` (extra) | 15 passam, 0 falham |
| `markdownlint-cli2` em `docs/`, nos manuais das quatro edições e neste relatório | 0 problemas |

O `docs:catalog` com escrita rodou antes das últimas edições de texto; o
`--check` do fim confirma que os blocos gerados estão em dia.

Nenhum manual citava o 403 antigo do `qemu vm console`. O capítulo 12 agora
diz que os três commands de terminal recebem `400 not_in_catalog`.

## Dicas de permissão das telas

As dicas de `VM.Console` e `Sys.Console` em `shared/tui/i18n.ts` (linhas 1905,
1907, 3898 e 3900) batem com o código público do Proxmox e com a tabela do
lote 1.

## Achados no código, para o orquestrador

1. **Contêiner novo sem senha.** O SetupVibe não define senha, e o console de
   um contêiner no modo padrão (`tty`) pede login. Sem uma senha, a pessoa abre
   o console e não entra. CLI, TUI e web não avisam: na TUI, `px.co.login` só
   existe para o nó. O roteiro dos manuais abre o shell do nó, roda
   `pct enter 200` e `passwd` e só depois abre o console do contêiner. Isso pede
   acesso root ao nó. Sugiro um aviso no console do contêiner.
2. **Tecla de saída com `cmode: shell`.** Numa conexão local, um contêiner com
   esse modo abre por `lxc-attach`, e `Ctrl+A` e `q` não saem: sai-se com
   `exit`. `LOCAL_CONSOLE`, em `shared/proxmox/console.ts`, e `px.co.leaveLxc`,
   na TUI, mostram sempre a primeira tecla. Os manuais não citam esse modo.

## O que não foi conferido

- Nada foi testado num Proxmox real. O login do contêiner, o `cmode`, os
  papéis e as versões mínimas vêm do código e dos changelogs públicos do
  Proxmox.
- Os comandos `pveum` do papel `SetupVibeShell`, da página de conceito, não
  foram rodados. O código do Proxmox mostra que o papel num caminho mais
  específico substitui o herdado, e por isso o texto manda repetir os
  privilégios `Sys.*`.
- `bun run screenshots` e `screenshots-fresh` ficaram com o orquestrador.

## Desvios do brief

- Durante a leitura e a edição, rodei comandos encadeados e com laços do shell,
  contra a regra de um comando simples por vez. Os testes foram rodados um por
  vez.
- As edições repetidas nas quatro edições saíram por scripts Node fora do
  repositório, em `~/.cache/tmp/sv98-l5/`. Também deixei em `~/.cache/tmp/` a
  pasta `pve98/` (fontes públicas do Proxmox) e três arquivos `px-*.md`.
- `apoio/evid98.mjs`, sem registro no Git, já estava lá e não é deste lote.
