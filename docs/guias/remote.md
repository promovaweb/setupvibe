# Guia da edição Remote

Este guia leva uma VPS ou uma máquina sem tela com Debian ou Ubuntu até um
ambiente de desenvolvimento pronto para uso por SSH. Cada passo traz o comando
e o link para a seção da [referência da Remote](../../remote/docs/README.md),
onde estão as options, a saída e os exit codes.

## Requisitos

- Debian 12 ou mais recente, ou Ubuntu 24.04 ou mais recente, sem sessão
  gráfica, em x64 ou arm64. Pode ser uma VPS ou um Debian convidado no WSL 2
  ([guia da WSL](wsl.md)) ou no QEMU ([guia da Omarchy](omarchy.md)).
- Acesso por SSH ou pelo console do provedor, como root ou como a conta que
  vai usar a máquina.
- `curl` e `ca-certificates`. Numa imagem mínima, instale os dois pelo APT
  antes do download.

## Instalar o binário

Baixe o instalador da v2 e confira a prévia. `SETUPVIBE_CHANNEL` aceita
`stable` (padrão) e `beta`; `SETUPVIBE_VERSION` fixa uma versão publicada,
como `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition remote
SETUPVIBE_CHANNEL=beta sh install.sh --edition remote
setupvibe --version
```

O instalador confere o SHA-256 e grava o binário em `~/.local/bin` na conta
comum ou em `/usr/local/bin` como root. Se o shell não encontrar `setupvibe`,
use o caminho impresso ou `export PATH="$HOME/.local/bin:$PATH"`.

![Ajuda do CLI Remote com a sintaxe e os comandos da edição](../images/cli/remote-help.png)

## Preparar a máquina

Como root, indique a conta de trabalho com `--user`. Como usuário comum, o
`init` prepara a própria conta. Confira o plano e aplique em um terminal, para
informar a senha de uma conta nova. Uma conta existente conserva a senha e as
regras de sudo.

```bash
setupvibe remote system
setupvibe remote init --user dev --ssh-key ./dev.pub --dry-run
setupvibe remote init --user dev --ssh-key ./dev.pub
```

Em automação, a senha vem por `--password-stdin`; uma conta nova só com chave
e sudo sem senha usa `--nopasswd`.

Referência: [`system`](../../remote/docs/cli.md#system),
[`init`](../../remote/docs/cli.md#init).

## Salvar a edição

Entre como a conta de trabalho e salve a edição. Com ela salva, os comandos
sem prefixo usam a Remote. O prefixo explícito vale só para aquela execução.

```bash
setupvibe edition set remote
setupvibe edition
```

![Escolha de edição aberta com a tecla E, com a edição Remote sugerida](../images/tui/remote-edicao.png)

Referência: [`edition set`](../../remote/docs/cli.md#edition-set),
[como a edição é escolhida](../README.md#como-a-edição-é-escolhida).

## Instalar as ferramentas

Confira o perfil `essencial` e aplique. Para escolher item por item, consulte
a lista, instale e confira a versão. `check` compara o binário encontrado com
a versão fixada no catálogo.

```bash
setupvibe remote auto --profile essencial --dry-run
setupvibe remote auto --profile essencial
setupvibe remote list
setupvibe remote install node php --dry-run
setupvibe remote install node php
setupvibe remote check node php
```

![Lista de ferramentas da edição Remote com versões e estados por categoria](../images/cli/remote-list.png)

![Inventário da edição Remote com um item marcado para instalar](../images/tui/remote-inventario.png)

Referência: [`auto`](../../remote/docs/cli.md#auto),
[`list`](../../remote/docs/cli.md#list),
[`install`](../../remote/docs/cli.md#install),
[`check`](../../remote/docs/cli.md#check).

## Instalar um pacote e ler a ficha de um item

Um pacote junta os itens de um assunto e instala só o que falta. `show`
imprime a ficha de um item: o que ele faz, versões, caminho do binário, links
e dependências.

```bash
setupvibe remote bundle list
setupvibe remote bundle show python
setupvibe remote bundle install python --exclude uv --dry-run
setupvibe remote show jq
```

Referência: [`bundle list`](../../remote/docs/cli.md#bin-bundle-list),
[`bundle show`](../../remote/docs/cli.md#bin-bundle-show),
[`bundle install`](../../remote/docs/cli.md#bin-bundle-install),
[`show`](../../remote/docs/cli.md#bin-show).

## Gerenciar o Tailscale e abrir a interface web

Depois da entrada na tailnet, publique um serviço local com o Serve, abra-o na
internet com o Funnel (`--confirm-public`), mude as preferências do nó e
reconecte. O Painel (`tailscale panel on`) publica o próprio SetupVibe pelo nome da máquina na tailnet, só dentro dela. O serviço entrega a interface web, a API e o MCP por HTTP; a tela
API (`/api-docs`) e `service openapi` mostram todas as rotas.

```bash
setupvibe remote tailscale serve add --port 3000 --dry-run
setupvibe remote tailscale funnel on --listen 443 --confirm-public --dry-run
setupvibe remote tailscale panel on --dry-run
setupvibe remote tailscale set --accept-routes on --dry-run
setupvibe remote service install --dry-run
setupvibe remote service openapi > openapi.json
```

Referência: [`tailscale serve add`](../../remote/docs/cli.md#bin-tailscale-serve-add),
[`tailscale funnel on`](../../remote/docs/cli.md#bin-tailscale-funnel-on),
[`tailscale panel on`](../../remote/docs/cli.md#bin-tailscale-panel-on),
[`tailscale set`](../../remote/docs/cli.md#bin-tailscale-set),
[`service install`](../../remote/docs/cli.md#bin-service-install),
[`service openapi`](../../remote/docs/cli.md#bin-service-openapi).

## Configurar o shell

Confira os arquivos no plano e aplique. Reabra o terminal para carregar o
ambiente. `shell remove --dry-run` mostra os blocos que podem sair.

```bash
setupvibe remote shell apply --dry-run
setupvibe remote shell apply
```

![Categoria Shell do Inventário Remote com as ferramentas e versões disponíveis](../images/tui/remote-shell.png)

Referência: [`shell apply`](../../remote/docs/cli.md#shell-apply),
[`shell remove`](../../remote/docs/cli.md#shell-remove).

## Conectar a máquina à tailnet

Confira a conexão e faça o pareamento em um terminal SSH com TTY. Para
acessar uma aplicação que escuta em `127.0.0.1:3000`, publique uma rota
privada e confira a URL antes de usá-la.

```bash
setupvibe remote tailscale status
setupvibe remote tailscale login
setupvibe remote tailscale serve add --port 3000 --path /app --dry-run
setupvibe remote tailscale serve add --port 3000 --path /app
setupvibe remote tailscale serve list
```

![Máquina local e dispositivo da tailnet com seus endereços Tailscale](../images/tui/remote-tailscale.png)

Referência: [`tailscale status`](../../remote/docs/cli.md#tailscale-status),
[`tailscale login`](../../remote/docs/cli.md#tailscale-login),
[`tailscale serve add`](../../remote/docs/cli.md#tailscale-serve-add),
[`tailscale serve list`](../../remote/docs/cli.md#tailscale-serve-list).

## Administrar contas

Consulte as contas Linux e confira o plano de criação de outra conta. A
criação efetiva pede a senha no terminal.

```bash
setupvibe remote user list
setupvibe remote user create ana --sudo --dry-run
```

![Contas Linux ana e deploy com os UIDs e o checklist de permissões](../images/tui/remote-usuarios.png)

Referência: [`user list`](../../remote/docs/cli.md#user-list),
[`user create`](../../remote/docs/cli.md#user-create).

## Usar a TUI

Em um terminal interativo, a TUI mostra o inventário, as contas, o Doctor, os
logs, a tailnet e os recursos da máquina.

```bash
setupvibe remote tui
setupvibe remote tui --tab inventory
```

![Tela Início da edição Remote com os sete módulos e o próximo passo](../images/tui/remote-inicio.png)

| Conferir o plano | Acompanhar os passos | Conferir o resultado |
| --- | --- | --- |
| ![Plano de instalação com os passos previstos e a tecla de confirmação](../images/tui/remote-plano.png) | ![Instalação em andamento com barra de progresso e o primeiro passo registrado](../images/tui/remote-progresso.png) | ![Instalação concluída com a contagem de passos e os últimos eventos](../images/tui/remote-resultado.png) |

Referência: [`tui`](../../remote/docs/cli.md#tui), [telas e
teclas](../../remote/docs/tui.md).

## Conectar agentes

Configure o servidor MCP nos clientes encontrados e instale as skills do
catálogo para o agente que você usa.

```bash
setupvibe remote mcp install --dry-run
setupvibe remote mcp install
setupvibe remote skill list
setupvibe remote skill install promovaweb --dry-run
```

Referência: [`mcp install`](../../remote/docs/cli.md#mcp-install),
[`skill install`](../../remote/docs/cli.md#skill-install), [tools do
MCP](../../remote/docs/mcp.md).

## Manter a instalação

`update` aplica as versões fixadas do binário atual. `upgrade --check` consulta
o canal; sem `--check`, troca o binário pela versão verificada. Antes de
desinstalar, confira o plano de `self uninstall`.

```bash
setupvibe remote update --dry-run
setupvibe remote upgrade --channel beta --check
setupvibe remote doctor
setupvibe remote report --output setupvibe-report.md
setupvibe remote self uninstall --dry-run
```

![Diagnóstico do CLI com verificações do runtime e do ambiente de trabalho](../images/cli/remote-doctor.png)

![Doctor na edição Remote: problemas, avisos e o comando que corrige cada um](../images/tui/remote-doctor.png)

![Logs na edição Remote: execuções e eventos da selecionada](../images/tui/remote-logs.png)

Referência: [`update`](../../remote/docs/cli.md#update),
[`upgrade`](../../remote/docs/cli.md#upgrade),
[`doctor`](../../remote/docs/cli.md#doctor),
[`report`](../../remote/docs/cli.md#report),
[`self uninstall`](../../remote/docs/cli.md#self-uninstall).

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| Código 11 no `init` | A máquina não é Debian ou Ubuntu sem sessão gráfica, ou está abaixo da versão mínima. Confira com `setupvibe remote system`. |
| Código 12 | Você rodou como root um command que não é o `init`. Entre como a conta de trabalho. |
| Código 15 | Nenhuma edição salva. Rode `setupvibe edition set remote` ou use o prefixo `remote`. |
| `doctor` indica tailnet pendente | Faça `setupvibe remote tailscale login` em um terminal com TTY e aprove o dispositivo no painel do Tailscale. |
| `setupvibe` não encontrado | Inclua `~/.local/bin` no `PATH` ou use o caminho impresso pelo instalador. |

Mais sintomas em [problemas e correções](../../remote/docs/troubleshooting.md)
e todos os códigos em [exit codes](../../remote/docs/exit-codes.md).
