# Conhecer o sistema

Este tutorial mostra o que o SetupVibe 2 faz, qual edição combina com a sua
máquina e como as peças se ligam. No fim, você sabe onde ficam o estado e a
configuração, o que a lista de itens controla e qual tutorial abrir para
instalar, atualizar ou usar a máquina.

## O que você vai conseguir

- explicar em uma frase o que o binário faz;
- escolher a edição da sua máquina;
- distinguir a TUI, o CLI, o MCP e o serviço web;
- localizar `~/.setupvibe/`;
- entender as versões fixadas;
- seguir o mapa dos tutoriais e do guia.

## Antes de começar

Você precisa de um terminal e do binário instalado para rodar as consultas
deste tutorial. Se ele ainda não está na máquina, faça o tutorial
[01-instalar](01-instalar.md) primeiro e volte aqui. Nenhum comando desta
página instala, remove ou altera a máquina.

## 1. Veja o que o SetupVibe faz

O SetupVibe 2 prepara uma máquina de desenvolvimento com um binário único,
`setupvibe`. Ele lê a lista de itens da edição escolhida, instala as versões
fixadas nessa lista, grava o que fez em `~/.setupvibe/` e confere depois se a
máquina continua com o que foi combinado.

As listas viajam dentro do binário. A máquina que executa não precisa de
acesso ao repositório para saber o que instalar, e o binário e as listas têm a
mesma versão. Um binário `2.0.0-dev.103` instala exatamente o que aquela versão
conhece.

Confira a versão instalada:

```bash
setupvibe --version
```

```text
setupvibe 2.0.0-dev.103
```

A versão acompanha o release que você instalou. O número do exemplo é o desta
máquina.

## 2. Escolha a edição

A edição é o primeiro argumento da linha de comando. Ela define os commands,
a lista de itens, as telas da TUI e as tools do MCP daquela execução.

| Edição | Onde roda | Use quando |
| --- | --- | --- |
| `remote` | Debian 12+ e Ubuntu 24.04+ sem sessão gráfica, inclusive WSL 2 e QEMU | você acessa uma VPS ou uma máquina sem tela por SSH |
| `macos` | macOS 12+, Intel e Apple Silicon | você desenvolve no próprio Mac |
| `windows` | Windows 11 cliente x64, build 22621+ | você quer o kit nativo no Windows |
| `wsl` | o mesmo host Windows, administrando o WSL 2 | você quer um Debian no WSL 2 com o ambiente da Remote |
| `omarchy` | Omarchy sobre Arch Linux x64 | você usa o Omarchy e quer a camada do SetupVibe |
| `linux` | Linux com interface gráfica: Ubuntu, Debian, Mint, LMDE, Zorin, Arch Linux e derivados, e Bluefin, Aurora e Bazzite | você desenvolve no próprio PC com Linux |
| `server` | Ubuntu 24.04+ e Debian 12+ | você prepara um servidor de aplicações ou um nó do Docker Swarm |

A edição escrita no comando vale só para aquela execução. Sem ela, o binário
usa a preferência salva. No Linux, sem edição no comando e sem preferência, o
CLI sai com 15, `EDITION_REQUIRED`, e a TUI abre a escolha.

```bash
setupvibe edition                # mostra a edição salva
setupvibe edition set linux      # grava a edição desta conta
```

Numa conta sem preferência, `setupvibe edition` responde:

```text
No edition saved. Choose an edition: setupvibe <remote|macos|windows|wsl|omarchy|linux|server> <command>, or run setupvibe edition set <edition>.
```

## 3. Conheça os três modos e o serviço

O mesmo executável atende quatro usos, sem uma segunda implementação:

| Modo | Como abrir | Para quê |
| --- | --- | --- |
| TUI | `setupvibe` num terminal interativo | consultar o estado, marcar itens e acompanhar o progresso pelo teclado |
| CLI | `setupvibe <edição> <command> [options]` | executar um command direto, em script ou com `--json` |
| MCP | `setupvibe <edição> mcp` | um agente de IA operar a máquina pelo protocolo, via stdio |
| Serviço | `setupvibe <edição> service run` | abrir a interface web, a API HTTP e o MCP por HTTP |

O serviço existe nas edições Remote, Linux, Omarchy e Server. Ele mantém um
servidor HTTP, mede o sistema a cada minuto e guarda sete dias de histórico em
`~/.setupvibe/service.db`. Nas edições macOS, Windows e WSL, a TUI, o CLI e o
MCP por stdio continuam disponíveis.

Os quatro usos leem a mesma identidade, a mesma configuração e o mesmo cofre
de credenciais. Um command novo entra no mesmo registro e chega ao `--help`,
ao `--json`, à descrição OpenCLI e à referência gerada.

## 4. Localize o estado e a configuração

A pasta `~/.setupvibe/` guarda o estado da conta e as preferências. Estes
arquivos explicam quase todo comportamento que surpreende numa primeira
sessão:

| Arquivo ou pasta | O que guarda |
| --- | --- |
| `edition.json` | a edição escolhida pela conta atual |
| `config.json` | a edição, o sistema detectado, o registro do `init` e a identidade do Git |
| `selection.json` | os itens escolhidos, a versão instalada e o status do último `check` |
| `settings.json` | as preferências alteradas pelos comandos de configuração |
| `credentials.json` e `master.key` | o cofre cifrado e a chave que o abre |
| `logs/` | um log por execução, com um evento por linha |
| `service.db` | o histórico e a conta do serviço, quando ele roda |
| `backups/` | a cópia do arquivo de shell anterior à primeira alteração |

O comando abaixo mostra os caminhos da sua conta:

```bash
setupvibe linux config path
```

```text
  Directory         ~/.setupvibe
  settings.json     ~/.setupvibe/settings.json
  credentials.json  ~/.setupvibe/credentials.json
  master.key        ~/.setupvibe/master.key
```

O binário imprime o caminho absoluto da sua pasta pessoal. Aqui ele aparece
como `~`. A pasta é criada com permissão `0700` e os arquivos que o binário
grava ficam com `0600`, porque a pasta guarda o cofre.

## 5. Entenda a lista de itens com versões fixadas

Cada item da lista carrega uma versão, ou uma política de versão. Uma
linguagem instalada pelo mise fica na versão exata, como `node@24.22.3`. Uma
CLI que se atualiza sozinha fica com versão mínima. Um pacote do sistema segue
a distribuição.

Veja uma categoria da lista:

```bash
setupvibe linux list --category languages
```

```text
Languages

  ● node                   24.22.3       installed
  ◐ python                 3.14.10       other (/usr/bin/python)
  ○ uv                     0.13.7        available
  …
```

A coluna do meio é a versão que este binário instala, não a versão que está na
máquina. O símbolo à esquerda resume o estado:

| Símbolo | Estado | Significado |
| --- | --- | --- |
| `●` | `installed` | selecionado e conferido com a versão fixada |
| `◐` | `other` | existe fora das pastas do SetupVibe, e a linha mostra o caminho |
| `○` | `available` | instala neste sistema e ainda não foi instalado |

`check` compara a máquina com a versão fixada. `update` troca só o item cuja
versão fixada mudou entre o binário que você tem e o novo. `install` grava o
item e a versão em `selection.json`.

## 6. Veja como as peças se ligam

```mermaid
flowchart LR
  Lists["Listas de itens por edição"] --> Binary["Binário setupvibe"]
  Binary --> TUI["TUI"]
  Binary --> CLI["CLI"]
  Binary --> MCP["MCP stdio"]
  Binary --> Service["Serviço HTTP"]
  TUI --> State["~/.setupvibe/"]
  CLI --> State
  MCP --> State
  Service --> State
```

As listas entram no binário na compilação. A TUI, o CLI, o MCP e o serviço
chamam os mesmos commands e gravam o resultado na mesma pasta de estado. O
serviço acrescenta a interface web, a API e o MCP por HTTP, sem um caminho
paralelo: toda ação que muda a máquina passa pelo command registrado.

## 7. Use o mapa dos tutoriais e do guia

Os tutoriais são roteiros para seguir com o terminal aberto. Cada um traz o
resultado esperado, os passos com o comando exato, a conferência e os
problemas comuns.

| Tutorial | O que você faz |
| --- | --- |
| [00-conhecer-o-sistema](00-conhecer-o-sistema.md) | esta leitura |
| [01-instalar](01-instalar.md) | baixar e conferir o binário, preparar a máquina e instalar os primeiros itens |
| [02-atualizar](02-atualizar.md) | atualizar o binário e os itens, conferir e voltar atrás |
| [03-iniciar](03-iniciar.md) | abrir a TUI, rodar o CLI, ligar o MCP e subir o serviço web |

Para aprender por capítulos, o [guia do usuário](../user/README.md) começa na
[visão geral](../user/00-visao-geral.md) e segue até a manutenção. As
[edições](../comecar/escolher-a-edicao.md) comparam o que cada uma aceita, e o
[mapa de commands](../comandos.md) mostra em quais edições cada command
existe. Os guias por edição ficam em [edicoes/](../edicoes/README.md).

## Como conferir que deu certo

Rode as três consultas:

```bash
setupvibe --version
setupvibe linux system
setupvibe linux config path
```

Você deve ver a versão do binário, o sistema com `Supported yes` e os quatro
caminhos de `~/.setupvibe/`. A saída de `system` muda com a máquina. Numa
máquina Debian sem tela, ela começa assim:

```text
System

  Edition       linux (inventory, shell, user, migrate, security, tailscale-serve)
  System        debian
  …
  Supported     yes
```

## Problemas comuns

| Saída | Causa | O que fazer |
| --- | --- | --- |
| `setupvibe: command not found` | `~/.local/bin` não está no `PATH` | abra um terminal novo ou acrescente a pasta ao `PATH` |
| `No edition saved. Choose an edition: …` | nenhuma preferência gravada | passe a edição no comando ou rode `setupvibe edition set <edição>` |
| exit code 15, `EDITION_REQUIRED` | comando sem edição no Linux | repita com o prefixo da edição |
| exit code 11, `UNSUPPORTED_SYSTEM` | a edição não roda neste sistema | confira a tabela de edições e use a edição da máquina |
| exit code 2 fora de um terminal | o binário sem argumentos exige TTY | abra um terminal interativo ou use um command do CLI |

## Para onde ir depois

O próximo passo prático é [01-instalar](01-instalar.md), que baixa o binário,
confere a assinatura, prepara a máquina e instala os primeiros itens. Se você
já tem o SetupVibe instalado, siga para [03-iniciar](03-iniciar.md) e veja o
uso diário da TUI, do CLI, do MCP e do serviço.

Para ler antes de instalar, consulte o capítulo
[Instalação e primeiro uso](../user/01-instalacao-e-primeiro-uso.md) ou o
[guia da sua edição](../edicoes/remote/README.md).
