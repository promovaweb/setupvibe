# SetupVibe

Ao preparar uma máquina de desenvolvimento, você instala runtimes, acrescenta
CLIs e ajusta o `.zshrc`. Se essas alterações ficam sem registro, comparar a
máquina com outro ambiente exige conferir as versões instaladas e descobrir a
origem de cada alteração no shell.

O SetupVibe 2 trata esse preparo como parte do projeto. Um binário único lê a
lista de itens da edição escolhida, com versões fixadas, instala o que você
marcar, registra o que fez em `~/.setupvibe/` e confere depois se a máquina
continua com o que foi combinado. As listas vêm embutidas no binário e servem a
uma VPS Debian, a um Mac, a um PC com Windows e ao Omarchy.

## Um binário, três modos

O mesmo executável atende três públicos, sem três bases de código.

| Modo | Como entrar | Uso |
| --- | --- | --- |
| TUI | `setupvibe` sem argumentos em um terminal interativo | consultar o estado e agir pelo teclado |
| CLI | `setupvibe <edição> <command> [options]`, com saída em texto ou `--json` | executar comandos diretamente ou por scripts e agentes |
| MCP | `setupvibe <edição> mcp`, servidor Model Context Protocol via stdio | agentes de IA que operam a máquina |

Nas edições Remote, Linux, Omarchy e Server, o binário também roda como
serviço, com interface web, API HTTP e MCP por HTTP. O capítulo
[Serviço, web, API e MCP por HTTP](12-servico-web-api-e-mcp.md) mostra esse uso.

Os três leem a mesma identidade, a mesma configuração, o mesmo cofre de
credenciais e a mesma tabela de exit codes. Um comando novo entra no mesmo
registro e chega ao `--help`, ao `--json`, à descrição OpenCLI e à referência
gerada, sem uma segunda implementação.

## Edições

O primeiro argumento do binário é a edição. Ela define os commands, a lista de
itens, os módulos da TUI e as tools do MCP daquela execução.

| Edição | Comando | Onde roda |
| --- | --- | --- |
| Remote | `setupvibe remote` | Debian 12 ou 13 e Ubuntu 24.04, inclusive o Debian convidado do WSL 2 e do QEMU |
| macOS | `setupvibe macos` | macOS 12 ou mais recente, Intel e Apple Silicon |
| Windows | `setupvibe windows` | Windows cliente x64, build 22621 ou mais recente |
| WSL | `setupvibe wsl` | o mesmo Windows, administrando o WSL 2 e as distros |
| Omarchy | `setupvibe omarchy` | Omarchy x64, como camada complementar |
| Linux | `setupvibe linux` | Linux com interface gráfica: Ubuntu, Debian, Mint, LMDE, Zorin, Arch Linux e derivados, e Bluefin, Aurora e Bazzite |
| Server | `setupvibe server` | servidor de aplicações em Ubuntu e Debian, com Docker Swarm |

A TUI sugere uma edição no primeiro uso e grava a escolha em
`~/.setupvibe/edition.json` para a conta atual. Para ver ou trocar a
preferência, use `setupvibe edition` e `setupvibe edition set <edição>`. Um
comando com a edição explícita usa a lista dela naquela execução. Sem edição no
comando, o CLI usa a preferência salva e avisa em stderr. Sem preferência, o
Windows usa a edição `windows`, o macOS usa a `macos` e o Linux sai com 15,
`EDITION_REQUIRED`.

## Versões fixadas, não versões do dia

Cada item da lista carrega a versão, ou a política de versão, que o SetupVibe
instala. `setupvibe remote check` compara o que está na máquina com essa versão e
devolve o exit code correspondente. `setupvibe remote update` troca só os itens
cuja versão fixada mudou desde o binário que você tem. Ferramentas fora da lista
entram pelo mise com `install --external`, também com versão fixada.

## Como ler este guia

O guia tem três partes. Se é a sua primeira vez com o SetupVibe, leia a Parte 1
na ordem e siga a Parte 2 como consulta operacional. A Parte 3 é referência,
para quando você precisa da lista exata de uma opção, de um arquivo de estado
ou de um exit code.

### Parte 1. Primeiro uso

Os primeiros capítulos explicam o produto e acompanham a preparação da máquina
até a instalação das ferramentas que você selecionou.

| Capítulo | Pergunta que responde |
| --- | --- |
| [Visão geral](00-visao-geral.md) | De que peças o SetupVibe é feito e o que cada uma guarda? |
| [Instalação e primeiro uso](01-instalacao-e-primeiro-uso.md) | Como instalar o binário, preparar a máquina e instalar os primeiros itens? |
| [Instalação automática](02-instalacao-automatica.md) | Como preparar uma máquina sem perguntas, com perfil, respostas e plano? |
| [Itens e versões fixadas](03-itens-e-versoes.md) | O que a lista controla e como instalar, remover, atualizar e conferir? |

### Parte 2. Operação

Consulte estes capítulos para operar a máquina depois da instalação ou adaptar
o procedimento ao servidor, ao Windows e à migração da versão anterior.

| Capítulo | O que você aprende |
| --- | --- |
| [A TUI](04-a-tui.md) | os módulos de cada edição, as telas WSL e QEMU, as teclas, o mouse, o idioma e o tema |
| [Shell e terminal](05-shell-e-terminal.md) | o que muda no `.zshrc`, no Starship e no tmux, onde ficam as suas linhas, e o pack e as VMs do Omarchy |
| [Manutenção](06-manutencao.md) | `doctor`, `upgrade`, `report`, `config export`, SSH de saída, skills e os logs |
| [Servidor e segurança](07-servidor-e-seguranca.md) | `setupvibe server`, usuário de trabalho, UFW, fail2ban e Swarm |
| [Agentes de IA e MCP](08-agentes-e-mcp.md) | como um agente lê o estado e executa o SetupVibe por MCP, com as tools de cada edição |
| [Serviço, web, API e MCP por HTTP](12-servico-web-api-e-mcp.md) | o serviço com systemd, a primeira execução com código e PIN, a interface web, a API em `/api/v1`, o MCP por HTTP e a segurança do acesso |
| [Windows e WSL](09-windows-e-wsl.md) | o kit nativo do Windows, o SSH de saída, o WSL 2 e a Remote dentro da distro |
| [Vindo do SetupVibe 1](10-vindo-do-setupvibe-1.md) | o que o `migrate` converte, o que ele pergunta e o que conferir |
| [Problemas comuns e glossário](11-problemas-e-glossario.md) | sintoma, causa, comando e exit code, termo por termo |

### Parte 3. Referência

Os apêndices são gerados na compilação a partir da documentação embutida no
binário, que outros agentes mantêm. No repositório, a coluna da direita leva à
fonte.

| Apêndice | Conteúdo | Fonte |
| --- | --- | --- |
| CLI | convenções, opções globais, saída em texto e JSON, referência de cada command | [linux/docs/cli.md](../../linux/docs/cli.md) |
| Configuração e estado | `settings.json`, arquivos de estado, cofre, master key e variáveis | [linux/docs/configuration.md](../../linux/docs/configuration.md) |
| Códigos de saída | a tabela completa e como tratar cada classe de falha | [linux/docs/exit-codes.md](../../linux/docs/exit-codes.md) |
| MCP | tools, resources, prompts e configuração nos clientes | [linux/docs/mcp.md](../../linux/docs/mcp.md) |

## A máquina de exemplo

Os comandos do guia vêm de um host Debian 13 x64, com 20 GB de RAM e 74 GB
livres, que já tinha passado pelo SetupVibe 1. Isso permite mostrar o mesmo
comando em dois estados: com o item ausente e com o item já instalado na
máquina por outro gerenciador.

Essa máquina foi preparada com a edição Linux, e as saídas copiadas dela
mostram `setupvibe linux`. Numa máquina nova, use o prefixo da sua edição:
`list`, `install`, `remove`, `update`, `check`, `auto`, `init` e
`doctor` têm o mesmo nome em `remote`, `macos` e `omarchy`. O Windows e o
WSL têm commands próprios, no capítulo [Windows e WSL](09-windows-e-wsl.md).

Os blocos `text` foram copiados de execuções reais do binário com dois ajustes:
a pasta pessoal aparece como `~` e as listas longas são abreviadas com `…`.
Cada bloco identifica a máquina de origem, pois os números de memória, disco
e versão variam entre ambientes.

Commands, opções, keys e campos do `--json` ficam em inglês, como o binário
escreve. O texto em volta é em português do Brasil.

## O que este guia não ensina

O guia não substitui a documentação do mise, do Docker Swarm, do Model Context
Protocol nem do Git. Ele mostra o que o SetupVibe faz com essas ferramentas e
aponta a fonte oficial quando o assunto fica fora do escopo do produto. Também
não ensina a especificação interna: o código de `shared/` e o documento da
especificação ficam no repositório e orientam a manutenção do SetupVibe.

## Documentação relacionada

- [Documentação no GitHub](../README.md) ([English](../en/README.md)): entrada única para [Começar](../comecar/README.md), [Conceitos](../conceitos/README.md), [Edições](../edicoes/README.md), [Itens](../itens/README.md), [Kits](../kits/README.md) e [Comandos](../comandos/README.md)
- [Referência de comandos](../comandos.md) · [Command map](../en/commands.md)
- Guias por edição: [Remote](../edicoes/remote/README.md), [macOS](../edicoes/macos/README.md), [Windows](../edicoes/windows/README.md), [WSL](../edicoes/wsl/README.md), [Omarchy](../edicoes/omarchy/README.md), [Linux](../edicoes/linux/README.md), [Server](../edicoes/server/README.md)
- Edition guides: [Remote](../en/editions/remote/README.md), [macOS](../en/editions/macos/README.md), [Windows](../en/editions/windows/README.md), [WSL](../en/editions/wsl/README.md), [Omarchy](../en/editions/omarchy/README.md), [Linux](../en/editions/linux/README.md), [Server](../en/editions/server/README.md)
- Referência completa de cada edição, command por command, nas pastas
  `remote/docs/`, `platforms/macos/docs/`, `platforms/windows/docs/`,
  `platforms/wsl/docs/`, `omarchy/docs/`, `linux/docs/` e `server/docs/`,
  com a cópia em inglês em `en/`.

- `setupvibe <edição> --skill` imprime a documentação embutida no binário,
  escrita para agentes lerem sem o repositório. `setupvibe <edição> docs`
  aceita os mesmos tópicos, inclusive `inventory`, gerado da lista embutida.
- [Repositório](https://github.com/promovaweb/setupvibe): código, releases,
  changelog e os installers.
- [Site](https://setupvibe.dev): apresentação, edições e downloads.

## Próximo passo

A [visão geral](00-visao-geral.md) mostra as peças e o vocabulário que o resto
do guia usa. O capítulo seguinte instala o binário e prepara a primeira
máquina.
