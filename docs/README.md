# Documentação do SetupVibe 2

O SetupVibe 2 é um executável único, `setupvibe`, com sete edições, uma por tipo de máquina. Ele instala e mantém ferramentas de desenvolvimento, shell, segurança e serviços por CLI, TUI, interface web e servidor MCP. Esta página mostra como ler a linha de comando, qual edição usar e onde está cada pasta da documentação.

## Como ler um comando

```text
setupvibe [edição] <command> [subcommand] [argumentos] [options]
```

| Parte | O que é | Exemplo |
| --- | --- | --- |
| `edição` | Primeiro argumento: `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux` ou `server` | `setupvibe remote ...` |
| `command` | A ação ou o grupo de ações | `install`, `doctor`, `qemu` |
| `subcommand` | A ação dentro de um grupo, em um ou mais níveis | `config set`, `qemu vm create`, `ssh key create` |
| `argumentos` | Valores posicionais, como nomes de itens ou de distros | `install node php` |
| `options` | Parâmetros com `--`, em qualquer posição depois do command | `--dry-run`, `--json` |

```bash
setupvibe remote install node php --dry-run
setupvibe omarchy qemu vm create dev --memory 4G --dry-run
setupvibe wsl distro provision Debian --user ana --dry-run
```

A edição vem primeiro porque define a árvore de commands, o catálogo de itens, as telas da TUI e as tools do MCP. As options globais valem em qualquer edição e em qualquer posição: `--help`, `--version`, `--json`, `--skill [topic]`, `--opencli`, `--no-color` e, nas edições com serviço, `--service`. O detalhe está no [índice de commands](comandos/README.md) e no [mapa de commands](comandos.md).

## Como a edição é escolhida

Quando você escreve a edição na linha, ela vale só para aquela execução. Quando a omite, o binário resolve a edição nesta ordem:

1. A edição escrita como primeiro argumento.
2. O nome do executável: chamado como `setupvibe-server`, o link criado pelo instalador para a edição Server, ele usa `server`.
3. A edição salva por `setupvibe edition set <edição>`, gravada em `~/.setupvibe/edition.json` para a sua conta. O CLI avisa em stderr: `Using saved edition: <edição>.`
4. Sem edição salva, no macOS o binário usa `macos` e no Windows usa `windows`. Essa regra vale para commands; a TUI abre a escolha de edição.
5. Nos outros sistemas, sem edição salva, a TUI abre a escolha de edição e os commands saem com o código 15 (`EDITION_REQUIRED`).

Na escolha de edição da TUI, a primeira execução sugere `macos` no macOS, `windows` no Windows, `omarchy` na Omarchy, `linux` no Linux com sessão gráfica, `remote` em Debian ou Ubuntu sem sessão gráfica e `server` nos outros Linux sem sessão gráfica.

Alguns commands funcionam sem edição: `edition`, `edition set`, `mcp` (o servidor, não o `mcp install`), `completion`, `--help` e `--version`. O `setupvibe` sem argumentos abre a TUI em um terminal interativo; fora de um terminal, imprime a ajuda e sai com 2.

```bash
setupvibe edition                 # mostra a edição salva
setupvibe edition set remote      # salva remote para a sua conta
setupvibe doctor                  # usa a edição salva
setupvibe omarchy doctor          # usa omarchy só nesta execução
```

Cada edição confere o sistema antes de agir. Fora do sistema dela, os commands saem com 11 (`UNSUPPORTED_SYSTEM`). `--help`, `--opencli` e `--skill` funcionam em qualquer sistema. Como root, fora do Windows, toda edição que não seja a Server sai com 12 (`ROOT`), exceto `remote init`.

## Qual edição usar

| Edição | Sistema | Para quem | Guia | Referência |
| --- | --- | --- | --- | --- |
| `remote` | Debian 12+ e Ubuntu 24.04+ sem tela, x64 e arm64, inclusive WSL 2 e QEMU | quem desenvolve por SSH numa VPS ou VM | [Remote](edicoes/remote/README.md) | [remote/docs](../remote/docs/README.md) |
| `macos` | macOS 12+, Intel e Apple Silicon | quem desenvolve no próprio Mac | [macOS](edicoes/macos/README.md) | [platforms/macos/docs](../platforms/macos/docs/README.md) |
| `windows` | Windows 11 cliente x64, build 22621+ | quem usa o Windows e quer um kit nativo pequeno | [Windows](edicoes/windows/README.md) | [platforms/windows/docs](../platforms/windows/docs/README.md) |
| `wsl` | o mesmo host Windows da edição `windows` | quem quer um Debian no WSL 2 com a Remote dentro | [WSL](edicoes/wsl/README.md) | [platforms/wsl/docs](../platforms/wsl/docs/README.md) |
| `omarchy` | Omarchy sobre Arch Linux x64 | quem usa o Omarchy e quer o pack da Promovaweb e VMs no QEMU | [Omarchy](edicoes/omarchy/README.md) | [omarchy/docs](../omarchy/docs/README.md) |
| `linux` | Ubuntu 24.04+, Debian 12+, LMDE 6+, Mint 22+, Zorin 18+, família Arch (pacman) e Universal Blue (Bluefin, Aurora, Bazzite) com tela | quem desenvolve no próprio PC com Linux | [Linux](edicoes/linux/README.md) | [linux/docs](../linux/docs/README.md) |
| `server` | Ubuntu 24.04+ e Debian 12+, x64 e arm64 | quem prepara um servidor de aplicações ou nó do Docker Swarm | [Server](edicoes/server/README.md) | [server/docs](../server/docs/README.md) |

Para comparar o que cada edição instala e recusa, leia [Escolher a edição](comecar/escolher-a-edicao.md).

## Mapa da documentação

| Pasta | O que você encontra lá |
| --- | --- |
| [comecar/](comecar/README.md) | O que é o SetupVibe, escolha da edição, instalação rápida e primeiro uso. |
| [conceitos/](conceitos/README.md) | Como funcionam o mise, os kits, os perfis, o inventário, os canais, os métodos de instalação, o shell, a configuração, o serviço web, o MCP e o Proxmox. |
| [edicoes/](edicoes/README.md) | Guias de instalação, configuração e uso diário por edição. |
| [itens/](itens/README.md) | Uma página por item do catálogo, organizada por categoria, com versões, métodos de instalação e guia prático. |
| [kits/](kits/README.md) | Tutoriais de instalação dos 13 kits prontos, item a item. |
| [comandos/](comandos/README.md) | Índice de todos os commands por grupo, com link direto para a seção de cada edição, além do [mapa resumido](comandos.md). |
| [tutoriais/](tutoriais/README.md) | Roteiros passo a passo com a saída esperada de cada comando. |
| [user/](user/README.md) | Guia do usuário em capítulos, da instalação à manutenção e ao serviço web. |
| Referência por edição | Os oito tópicos embutidos no binário (`README.md`, `cli.md`, `tui.md`, `mcp.md`, `configuration.md`, `exit-codes.md`, `troubleshooting.md`, `migration.md`) em cada pasta de edição na tabela acima. |

O binário embute os oito tópicos de referência de cada edição e os imprime sem acesso ao repositório:

```bash
setupvibe remote --skill               # a referência inteira da Remote
setupvibe windows --skill cli          # só o tópico do CLI
setupvibe wsl docs mcp --lang en       # o tópico do MCP em inglês
setupvibe omarchy --skill reference    # a referência gerada do registro de commands
setupvibe macos --opencli              # o contrato completo em JSON
```

## Idioma

Commands, options, chaves, campos do `--json` e mensagens do binário são em inglês. A documentação existe em português do Brasil e em inglês, com a mesma estrutura. `SETUPVIBE_LANG` (`pt-BR` ou `en`) escolhe o idioma da documentação embutida; sem ela, o binário usa português quando `LANG` começa com `pt`. A versão em inglês desta página está em [en/README.md](en/README.md).
