# 0026 Edição `linux` no lugar da `desktop`

Status: done

## Goal

Cada tipo de máquina tem uma edição com nome claro. A `desktop` nasceu genérica (macOS, Linux e Windows) e ficou redundante depois das edições nativas da spec 0023: no macOS e no Windows o binário já escolhe `macos` e `windows`, e o único papel que sobrou para ela é o Linux com interface gráfica. Pedido do Luiz em 06/12/2026: a `desktop` sai e dá lugar à edição `linux`; teremos uma edição por sistema.

## Behavior

- A edição `desktop` deixa de existir. No lugar dela entra `linux`, para Linux com interface gráfica que não é Omarchy: Debian, Ubuntu, Linux Mint e Zorin, os mesmos sistemas que a `desktop` atendia no Linux.
- `setupvibe linux ...` tem a mesma árvore de commands, o mesmo catálogo, as mesmas telas e as mesmas tools que a `desktop` tinha no Linux.
- A `linux` recusa macOS e Windows com `UNSUPPORTED_SYSTEM` (11) e indica `macos` ou `windows`. Na Omarchy indica `omarchy`.
- Ordem das edições: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server`.
- A edição sugerida na primeira execução: `macos` no macOS, `windows` no Windows, `omarchy` na Omarchy, `linux` no Linux com sessão gráfica, `remote` em Debian ou Ubuntu sem interface gráfica e `server` nos outros Linux sem interface gráfica.
- `desktop` não é aceito como edição em nenhum lugar: primeiro argumento, `edition set`, `SETUPVIBE_EDITION`, `--edition` dos instaladores e campo `edition` das tools. A recusa é a de edição desconhecida, com a lista das sete. Não há alias nem migração: a versão 2 ainda não foi lançada.
- Um `edition.json` salvo com `desktop` é tratado como sem edição salva.
- A sugestão de sucessora da `desktop` (`desktopSuccessor`, campo `successor` de `setupvibe edition`) sai.
- A distro é detectada por dentro da edição e aparece em `system`, no `doctor` e na TUI. O catálogo segue organizado por família (`debian-family`, `linux`, `unix`, `all`); família nova (Fedora, por exemplo) entra numa spec própria, com teste de instalação real.

## Design

- `desktop/` vira `linux/` (`git mv`): `src/`, `docs/`, `inventory.json`, `skills/`, `tests/`. O script `desktop` do `package.json` vira `linux`.
- `EDITIONS`, `EDITION_CAPABILITIES`, `editionRefusal`, `platformEdition`, `suggestedEdition`, `shared/startup.ts` e o valor inicial de `active` e de `selectEdition` deixam de citar `desktop`.
- macOS, Windows, WSL e Remote deixam de ser montadas com `...desktop`: a parte comum (catálogo de desenvolvimento e manifesto base) passa a um módulo sem nome de edição, que `linux`, `remote`, `macos`, `windows` e `wsl` usam.
- Instaladores: `install.sh` e `install.ps1` deixam de aceitar `desktop`; o `install.ps1` aceita `windows` e `wsl`.
- CI: os trabalhos que instalam de verdade com `desktop` passam a usar `linux` nos contêineres Debian, Ubuntu e Mint, `macos` no runner de macOS e `windows` no runner de Windows.
- Documentação pela skill `setupvibe-docs`: pasta `linux/docs/`, letras das edições `R, M, W, WS, O, L, S` (a WSL passa de `L` para `WS`, a `linux` fica com `L`), guias `docs/guias/linux.md`, apêndices do ebook vindos de `linux/docs/`, prints `linux-*.png` regenerados.
- Lotes: núcleo e testes; instaladores e CI; documentação e prints, depois do núcleo.

## Surface

- Remove a edição `desktop` e acrescenta a edição `linux`, com os mesmos commands, options, telas, tools e exit codes.
- Altera `edition set <edition>`: valores `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server`.
- Altera `setupvibe edition`: sai o campo `successor`.
- Altera o exit code 15: a mensagem lista as sete edições novas.
- Altera `SETUPVIBE_EDITION` e `--edition` dos instaladores: `desktop` não é mais aceito.

## Tasks

- [x] Núcleo: edição `linux`, recusa de macOS e Windows, base comum sem nome de edição, testes `#termfy-cli`
- [x] Instaladores e workflows do CI `#termfy-cli`
- [x] Manuais em `linux/docs/`, letras das edições, mapa, guias e guia do usuário `#termfy-docs`
- [x] Prints `linux-*` regenerados e apêndices do ebook `#termfy-docs`
- [x] `CLISPEC.md`, `V2.md`, `README.md` e `AGENTS.md`
- [x] Release e bump do Hub

## Tests

- [x] `setupvibe linux system` aceita Debian com sessão gráfica e recusa macOS e Windows com 11
- [x] `setupvibe desktop ...` e `edition set desktop` saem com erro de uso
- [x] `edition.json` com `desktop` vale como sem edição salva
- [x] Nenhuma ocorrência de `desktop` como edição em código, testes, instaladores, workflows e documentação
- [x] `bun run validate`, `bun run docs:coverage` em 100%, `scripts/tui-smoke.ts`
- [x] `scripts/container-test.ts --system debian:13` com a edição `linux`

## Notes

- 2026-12-06: os defeitos que os manuais da spec 0025 levantaram nas edições nativas (telas e tools genéricas que chamam commands inexistentes na WSL e no Windows, elevação não repassada pelo MCP e pela TUI, `self uninstall` sem o caminho do Windows, options do `auto` sem efeito no Mac, exit codes não declarados) ficam para a spec 0027. Esta spec só troca a edição e tira a montagem a partir da `desktop`.
- 2026-12-06: o Luiz considerou edições por distro (`ubuntu`, `debian`, `mint`) e ficou com a `linux` única, com a distro resolvida por dentro.
