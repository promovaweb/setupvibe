# Documentação do SetupVibe 2

O SetupVibe 2 é um executável único, `setupvibe`, com sete edições, uma por
tipo de máquina. Esta página mostra como a
linha de comando funciona, qual edição usar e onde está cada parte da
documentação.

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

A edição vem primeiro porque define o resto da linha: a árvore de commands,
o catálogo de itens, as telas da TUI e as tools do MCP. O mesmo command pode
existir em várias edições com efeitos diferentes. `install` instala pelo APT e
pelo mise na Remote, adota o kit nativo no Windows e usa `omarchy pkg add` na
Omarchy. Por isso a referência é escrita por edição.

As options globais valem em qualquer edição e em qualquer posição: `--help`,
`--version`, `--json`, `--skill [topic]`, `--opencli` e `--no-color`. A
descrição de cada uma está no [mapa de commands](comandos.md).

## Como a edição é escolhida

Quando você escreve a edição na linha, ela vale só para aquela execução.
Quando a omite, o binário resolve a edição nesta ordem:

1. A edição escrita como primeiro argumento.
2. O nome do executável: chamado como `setupvibe-server`, o link que o
   instalador cria para a edição Server, ele usa `server`.
3. A edição salva por `setupvibe edition set <edição>`, gravada em
   `~/.setupvibe/edition.json` para a sua conta. O CLI avisa em stderr:
   `Using saved edition: <edição>.`
4. Sem edição salva, no macOS o binário usa `macos` e no Windows usa
   `windows`. Essa regra vale para commands; a TUI abre a escolha de edição.
5. Nos outros sistemas, sem edição salva, a TUI abre a escolha de edição e
   os commands saem com o código 15 (`EDITION_REQUIRED`).

Na escolha de edição da TUI, a primeira execução sugere `macos` no macOS,
`windows` no Windows, `omarchy` na Omarchy, `linux` no Linux com sessão
gráfica, `remote` em Debian ou Ubuntu sem sessão gráfica e `server` nos
outros Linux sem sessão gráfica. A sugestão só marca a opção; a edição vale
depois que você confirma.

Alguns commands funcionam sem edição: `edition`, `edition set`, `mcp` (o
servidor, não o `mcp install`), `completion`, `--help` e `--version`. O
`setupvibe` sem argumentos abre a TUI em um terminal interativo; fora de um
terminal, imprime a ajuda e sai com 2.

```bash
setupvibe edition                 # mostra a edição salva
setupvibe edition set remote      # salva remote para a sua conta
setupvibe doctor                  # usa a edição salva
setupvibe omarchy doctor          # usa omarchy só nesta execução
```

Cada edição confere o sistema antes de agir. Fora do sistema dela, os
commands saem com o código 11 (`UNSUPPORTED_SYSTEM`) e a mensagem diz o que
foi encontrado. `--help`, `--opencli` e `--skill` funcionam em qualquer
sistema, para você consultar uma edição antes de instalar. `edition set`
recusa uma edição incompatível com 11. Como root, fora do Windows, ele recusa
qualquer edição que não seja a Server, com 12 (`ROOT`).

## As sete edições

| Edição | Sistema | Para quem | Primeiro comando | Guia | Referência |
| --- | --- | --- | --- | --- | --- |
| `remote` | Debian 12+ e Ubuntu 24.04+ sem sessão gráfica, x64 e arm64, inclusive convidados do WSL 2 e do QEMU | quem desenvolve por SSH numa VPS ou numa máquina sem tela | `setupvibe remote init --user dev --dry-run` | [Remote](guias/remote.md) | [remote/docs](../remote/docs/README.md) |
| `macos` | macOS 12+, Intel e Apple Silicon | quem desenvolve no próprio Mac | `setupvibe macos init --dry-run` | [macOS](guias/macos.md) | [platforms/macos/docs](../platforms/macos/docs/README.md) |
| `windows` | Windows 11 cliente x64, build 22621+ | quem usa o Windows para acessar servidores e precisa de um kit nativo pequeno | `setupvibe windows init --dry-run` | [Windows](guias/windows.md) | [platforms/windows/docs](../platforms/windows/docs/README.md) |
| `wsl` | o mesmo host Windows da edição `windows` | quem quer um Debian no WSL 2 com o ambiente da Remote | `setupvibe wsl init --dry-run` | [WSL](guias/wsl.md) | [platforms/wsl/docs](../platforms/wsl/docs/README.md) |
| `omarchy` | Omarchy sobre Arch Linux x64 | quem usa o Omarchy e quer as ferramentas do SetupVibe, o pack da Promovaweb e VMs Debian no QEMU | `setupvibe omarchy init --dry-run` | [Omarchy](guias/omarchy.md) | [omarchy/docs](../omarchy/docs/README.md) |
| `linux` | Linux com interface gráfica: Ubuntu 24.04+ e Debian 12+, x64 e arm64; LMDE 6+, Mint 22+, Zorin 18+, a família Arch (pacman) e Bluefin, Aurora e Bazzite (Homebrew), x64 | quem desenvolve no próprio PC com Linux e área de trabalho | `setupvibe linux init --dry-run` | [Linux](guias/linux.md) | [linux/docs](../linux/docs/README.md) |
| `server` | Ubuntu 24.04+ e Debian 12+, x64 e arm64 | quem prepara um servidor de aplicações ou um nó do Docker Swarm | `setupvibe server init --dry-run` | [Server](guias/server.md) | [server/docs](../server/docs/README.md) |

Para comparar as edições e saber o que cada uma recusa, leia
[Edições](edicoes.md).

## Onde está cada informação

A documentação tem cinco camadas. Cada fato mora em uma delas, e as outras
apontam para lá.

| Camada | Onde fica | Responde a | Quando ler |
| --- | --- | --- | --- |
| Referência por edição | `<pasta da edição>/README.md` e os tópicos ao lado, em pt-BR e em `en/` | o que cada command, option, tool do MCP, tela da TUI, chave de configuração e exit code faz naquela edição | quando você precisa do detalhe de um parâmetro, de uma saída ou de uma recusa |
| Mapa entre edições | [comandos.md](comandos.md) | a gramática, as options globais e em quais edições cada command existe | quando você compara edições ou procura um command |
| Guias por edição | [guias/](guias/remote.md) | como chegar à máquina pronta, por tarefas | quando você está instalando |
| Guia do usuário | [user/](user/README.md) | o caminho completo, da instalação à manutenção, em capítulos | quando você está aprendendo o SetupVibe |
| Tutoriais | [tutoriais/](tutoriais/README.md) | roteiros passo a passo, do zero ao resultado, com a saída esperada de cada comando | quando você quer seguir com o terminal aberto |

As pastas da referência:

| Edição | Pasta |
| --- | --- |
| Remote | [remote/docs/](../remote/docs/README.md) |
| macOS | [platforms/macos/docs/](../platforms/macos/docs/README.md) |
| Windows | [platforms/windows/docs/](../platforms/windows/docs/README.md) |
| WSL | [platforms/wsl/docs/](../platforms/wsl/docs/README.md) |
| Omarchy | [omarchy/docs/](../omarchy/docs/README.md) |
| Linux | [linux/docs/](../linux/docs/README.md) |
| Server | [server/docs/](../server/docs/README.md) |

Cada pasta tem oito tópicos: `README.md` (visão geral), `cli.md`, `tui.md`,
`mcp.md`, `configuration.md`, `exit-codes.md`, `troubleshooting.md` e
`migration.md`. O binário embute os oito e os imprime sem acesso ao
repositório:

```bash
setupvibe remote --skill               # a referência inteira da Remote
setupvibe windows --skill cli          # só o tópico do CLI
setupvibe wsl docs mcp --lang en       # o tópico do MCP em inglês
setupvibe omarchy --skill reference    # a referência gerada do registro de commands
setupvibe macos --opencli              # o contrato completo em JSON
```

## Idioma

Commands, options, chaves, campos do `--json` e mensagens do binário são em
inglês. A documentação existe em português do Brasil e em inglês, com a mesma
estrutura. `SETUPVIBE_LANG` (`pt-BR` ou `en`) escolhe o idioma da
documentação embutida; sem ela, o binário usa português quando `LANG` começa
com `pt`. A versão em inglês desta página está em [en/README.md](en/README.md).
