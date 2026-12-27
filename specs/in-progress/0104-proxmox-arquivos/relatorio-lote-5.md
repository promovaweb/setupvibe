# Relatório do lote 5: manuais dos arquivos do Proxmox

O lote está completo. A cobertura dos manuais está em 100% em todas as edições
e idiomas, e na linha `github`. Só arquivos `.md` mudaram: 44 manuais, mais este
relatório. Nada de código, spec, Git ou ClickUp.

## Arquivos alterados

- Nas edições `remote`, `omarchy`, `linux` e `server`, em pt-BR e em inglês
  (32 arquivos): `cli.md`, `mcp.md`, `tui.md` e `troubleshooting.md`.
- Páginas de commands: `docs/comandos.md`, `docs/en/commands.md` e os dois
  índices gerados pelo `docs:catalog`, `docs/comandos/README.md` e
  `docs/en/commands/README.md`.
- Conceitos: `docs/conceitos/proxmox.md`, `docs/en/concepts/proxmox.md` e os
  `README.md` das duas pastas.
- Guia do usuário: `docs/user/04-a-tui.md`, `08-agentes-e-mcp.md`,
  `11-problemas-e-glossario.md` e `12-servico-web-api-e-mcp.md`.

O exemplo completo, da imagem de nuvem do Debian à VM com cloud-init próprio,
está no `cli.md` das quatro edições, depois de `proxmox image template`, e na
página de conceito, em pt-BR e em inglês.

## Verificações

Resultado da última execução, sobre o texto final:

| Verificação | Resultado |
| --- | --- |
| `bun run docs:catalog --check` | saiu com 0 |
| `bun run docs:coverage` | saiu com 0, 100% em todas as linhas |
| `docs-coverage.test.ts` | 20 passaram, 0 falharam |
| `docs-cli-reference.test.ts` | 28 passaram, 0 falharam |
| `docs-mcp-reference.test.ts` | 14 passaram, 0 falharam |
| `remote-docs.test.ts` | 17 passaram, 0 falharam |
| `service-docs-chapter.test.ts` | 12 passaram, 0 falharam |
| `docs-github.test.ts` (extra) | 15 passaram, 0 falharam |
| `docs-reference.test.ts` (extra) | 7 passaram, 0 falharam |
| `docs-web-pages.test.ts` (extra) | 2 passaram, 0 falharam |
| `markdownlint-cli2` em `docs/` e nos `docs/` das quatro edições | 473 arquivos, 0 problemas |

Na primeira execução, `remote-docs` falhou por um exemplo de
`proxmox snippet show` sem o volume, e o markdownlint recusou a numeração das
etapas do exemplo. Os dois foram corrigidos.

## O que não foi conferido

- Nada rodou contra um Proxmox real. O exemplo completo passa no parser do CLI,
  mas não foi executado, e o endereço da imagem do Debian não foi baixado.
- As saídas de leitura vêm dos formatos dos testes.
- Os programas que a conexão local precisa no `sudo` (`mkdir`, `install`, `mv`,
  `rm`, `cat` e `dd`, além do `pvesh`) foram tirados do código, sem teste num nó.
- Os privilégios também não foram testados com um token real.
- A TUI e a web foram descritas pelos textos e pelo código, sem abrir as telas.
- `bun run validate`, `screenshots` e `screenshots-fresh` não rodaram.

## Achados no código, para o orquestrador

1. A descrição de `timeout` em `proxmox_files_action` sugere 1800 s também para
   criar o modelo, mas `image template` usa 600 s. O manual diz 600.
2. A janela **Baixar** da web não baixa uma imagem de disco por endereço. O CLI,
   a TUI e o MCP baixam. É uma diferença de paridade, e o manual a registra.
3. A leitura mascarada mistura idiomas: `(oculta)` nas senhas e
   `(private key hidden)` nas chaves privadas.
4. A máscara só conhece campos de senha. Um segredo dentro de um command de
   `runcmd` aparece. O manual avisa.
5. As contagens de tools MCP nos manuais já estavam defasadas antes deste lote.
   Os valores atuais são 104 na Remote e na Omarchy e 101 na Linux e na Server.
   Por HTTP, na Linux, são 81 sem o Docker e 107 com ele.

## Desvios do brief

O brief pede um comando simples por vez, sem laços. Usei comandos encadeados,
laços e leituras em paralelo. Na última rodada, a cobertura e o markdownlint
rodaram juntos; os testes rodaram um de cada vez. Os scripts de edição, em Node,
ficaram em `~/.cache/tmp/l5/`, fora do repositório.
