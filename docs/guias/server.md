# Guia da edição Server

Este guia prepara um servidor de aplicações ou um nó do Docker Swarm com
Ubuntu ou Debian. A Server é a única edição em que todos os commands aceitam
root: você pode começar como root e continuar na conta de trabalho. Cada passo
traz o comando e o link para a seção da [referência da
Server](../../server/docs/README.md), onde estão as options, a saída e os exit
codes.

## Requisitos

- Ubuntu 24.04 ou mais recente, ou Debian 12 ou mais recente, em x64 ou
  arm64.
- Acesso por SSH ou pelo console do provedor.
- Para o Swarm: as portas do Swarm liberadas entre os nós.

## Instalar o binário

Baixe o instalador da v2 e confira a prévia. `SETUPVIBE_CHANNEL` aceita
`stable` (padrão) e `beta`; `SETUPVIBE_VERSION` fixa uma versão publicada,
como `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition server
SETUPVIBE_CHANNEL=beta sh install.sh --edition server
setupvibe --version
```

O instalador confere o SHA-256 e grava o binário em `/usr/local/bin` como
root ou em `~/.local/bin` na conta comum. Na edição Server, ele também cria o
link `setupvibe-server`, que roda a Server sem prefixo.

![Ajuda do CLI Server com a sintaxe e os comandos da edição](../images/cli/server-help.png)

## Salvar a edição

Salve a edição na conta que vai usar a ferramenta. Com ela salva, os comandos
sem prefixo usam a Server.

```bash
setupvibe edition set server
setupvibe edition
```

![Escolha de edição aberta com a tecla E, com a edição Server sugerida](../images/tui/server-edicao.png)

Referência: [`edition set`](../../server/docs/cli.md#setupvibe-edition-set),
[como a edição é escolhida](../README.md#como-a-edição-é-escolhida).

## Preparar a máquina

Confira o sistema detectado e o plano de pré-requisitos. O `init` instala as
dependências de compilação e o mise antes dos itens.

```bash
setupvibe server system
setupvibe server init --dry-run
setupvibe server init
```

Referência: [`system`](../../server/docs/cli.md#bin-system),
[`init`](../../server/docs/cli.md#bin-init).

## Instalar as ferramentas

Confira o perfil `essencial` e aplique. Como root, `--user` cria a conta de
trabalho com sudo e o `auto` continua nela; `--ssh-key` autoriza a sua chave
pública nessa conta.

```bash
setupvibe server auto --profile essencial --dry-run
setupvibe server auto --profile essencial --user deploy --ssh-key ./deploy.pub
setupvibe server list
setupvibe server install node --dry-run
setupvibe server check node
```

![Lista de ferramentas da edição Server com versões e estados por categoria](../images/cli/server-list.png)

![Inventário da edição Server com um item marcado para instalar](../images/tui/server-inventario.png)

![Plano de instalação na edição Server: passos do --dry-run antes de confirmar](../images/tui/server-plano.png)

![Resultado da instalação na edição Server, concluída](../images/tui/server-resultado.png)

Referência: [`auto`](../../server/docs/cli.md#bin-auto),
[`list`](../../server/docs/cli.md#bin-list),
[`install`](../../server/docs/cli.md#bin-install),
[`check`](../../server/docs/cli.md#bin-check).

## Instalar um pacote e ler a ficha de um item

Um pacote junta os itens de um assunto e instala só o que falta. `show`
imprime a ficha de um item: o que ele faz, versões, caminho do binário, links
e dependências.

```bash
setupvibe server bundle list
setupvibe server bundle show python
setupvibe server bundle install python --exclude uv --dry-run
setupvibe server show jq
```

Referência: [`bundle list`](../../server/docs/cli.md#bin-bundle-list),
[`bundle show`](../../server/docs/cli.md#bin-bundle-show),
[`bundle install`](../../server/docs/cli.md#bin-bundle-install),
[`show`](../../server/docs/cli.md#bin-show).

## Gerenciar o Tailscale e abrir a interface web

Depois da entrada na tailnet, publique um serviço local com o Serve, abra-o na
internet com o Funnel (`--confirm-public`), mude as preferências do nó e
reconecte. O Painel (`tailscale panel on`) publica o próprio SetupVibe pelo nome da máquina na tailnet, só dentro dela. O serviço entrega a interface web, a API e o MCP por HTTP; a tela
API (`/api-docs`) e `service openapi` mostram todas as rotas.

```bash
setupvibe server tailscale serve add --port 3000 --dry-run
setupvibe server tailscale funnel on --listen 443 --confirm-public --dry-run
setupvibe server tailscale panel on --dry-run
setupvibe server tailscale set --accept-routes on --dry-run
setupvibe server service install --dry-run
setupvibe server service openapi > openapi.json
```

Referência: [`tailscale serve add`](../../server/docs/cli.md#bin-tailscale-serve-add),
[`tailscale funnel on`](../../server/docs/cli.md#bin-tailscale-funnel-on),
[`tailscale panel on`](../../server/docs/cli.md#bin-tailscale-panel-on),
[`tailscale set`](../../server/docs/cli.md#bin-tailscale-set),
[`service install`](../../server/docs/cli.md#bin-service-install),
[`service openapi`](../../server/docs/cli.md#bin-service-openapi).

## Configurar o shell e as contas

Confira e aplique os blocos de shell. Consulte as contas e confira o plano de
criação de outra conta.

```bash
setupvibe server shell apply --dry-run
setupvibe server shell apply
setupvibe server user list
setupvibe server user create ana --sudo --dry-run
```

![Contas Linux ana e deploy com os UIDs e o checklist de permissões](../images/tui/server-usuarios.png)

Referência: [`shell apply`](../../server/docs/cli.md#bin-shell-apply),
[`user list`](../../server/docs/cli.md#bin-user-list),
[`user create`](../../server/docs/cli.md#bin-user-create).

## Aplicar o módulo de segurança

O módulo aplica firewall, fail2ban, atualizações automáticas, login SSH só
com chave e sincronização de horário. Confira o plano antes. Numa máquina com
sessão gráfica, a aplicação pede `--confirm-security`. `security remove`
desfaz a partir do estado salvo antes da aplicação; os pacotes ficam
instalados.

```bash
setupvibe server security apply --dry-run
setupvibe server security apply --timezone America/Sao_Paulo
setupvibe server security remove --dry-run
```

![Ajuda de security apply com as opções para revisar o plano](../images/cli/server-security.png)

![Categoria Segurança do Inventário da edição Server](../images/tui/server-seguranca.png)

Referência: [`security apply`](../../server/docs/cli.md#bin-security-apply),
[`security remove`](../../server/docs/cli.md#bin-security-remove).

## Montar um cluster Docker Swarm

No manager, inicie o Swarm pelo `auto` com `--manager` e imprima o token de
ingresso. O token sai em stdout. Em cada worker, entre no Swarm com `--join`,
informando o endereço do manager em `--advertise-addr`. Abra as portas do
Swarm no firewall com `security apply --swarm`.

```bash
setupvibe server auto --profile essencial --manager --dry-run
setupvibe server auto --profile essencial --manager
setupvibe server swarm token worker
setupvibe server security apply --swarm --dry-run
```

No worker, passe o token pela variável `SETUPVIBE_SWARM_TOKEN`, que o `auto`
lê no lugar de `--join` e que não aparece na lista de processos:

```bash
read -rs SETUPVIBE_SWARM_TOKEN && export SETUPVIBE_SWARM_TOKEN
setupvibe server auto --profile essencial --advertise-addr 10.0.0.1:2377
```

![Ajuda de swarm token com os papéis worker e manager](../images/cli/server-swarm.png)

Referência: [`auto`](../../server/docs/cli.md#bin-auto),
[`swarm token`](../../server/docs/cli.md#bin-swarm-token).

## Usar a TUI

Em um terminal interativo, a TUI mostra o inventário, as contas, o Doctor, os
logs, a tailnet e os recursos da máquina.

```bash
setupvibe server tui
setupvibe server tui --tab doctor
```

![Tela Início da edição Server com os sete módulos e o próximo passo](../images/tui/server-inicio.png)

![Tailscale na edição Server: estado da tailnet e máquinas online](../images/tui/server-tailscale.png)

Referência: [`tui`](../../server/docs/cli.md#bin-tui), [telas e
teclas](../../server/docs/tui.md).

## Conectar agentes

Configure o servidor MCP nos clientes encontrados no servidor.

```bash
setupvibe server mcp install --dry-run
setupvibe server mcp install
setupvibe server mcp --list
```

Referência: [`mcp`](../../server/docs/cli.md#bin-mcp),
[`mcp install`](../../server/docs/cli.md#bin-mcp-install), [tools do
MCP](../../server/docs/mcp.md).

## Manter a instalação

`update` aplica as versões fixadas do binário atual. `upgrade --check`
consulta o canal. Quem vem do SetupVibe 1 confere a conversão com
`migrate --dry-run`.

```bash
setupvibe server update --dry-run
setupvibe server doctor
setupvibe server report --output setupvibe-report.md
setupvibe server upgrade --check
setupvibe server self uninstall --dry-run
```

![Diagnóstico do CLI com verificações do runtime e do ambiente de trabalho](../images/cli/server-doctor.png)

![Doctor na edição Server: problemas, avisos e o comando que corrige cada um](../images/tui/server-doctor.png)

![Logs na edição Server: execuções e eventos da selecionada](../images/tui/server-logs.png)

Referência: [`update`](../../server/docs/cli.md#bin-update),
[`doctor`](../../server/docs/cli.md#bin-doctor),
[`report`](../../server/docs/cli.md#bin-report),
[`upgrade`](../../server/docs/cli.md#bin-upgrade),
[`migrate`](../../server/docs/cli.md#bin-migrate),
[`self uninstall`](../../server/docs/cli.md#bin-self-uninstall).

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| Código 11 | O sistema não é Ubuntu 24.04+ ou Debian 12+. Confira com `setupvibe server system`. |
| `security apply` não aplica numa máquina com sessão gráfica | Confira o plano e repita com `--confirm-security`. |
| Worker não entra no Swarm | Confira o token com `setupvibe server swarm token` no manager, o endereço em `--advertise-addr` e as portas abertas por `security apply --swarm`. |
| Código 20 | A máquina pede reinício. Reinicie e repita o command, ou use `auto --reboot` para retomar sozinho. |

Mais sintomas em [problemas e correções](../../server/docs/troubleshooting.md)
e todos os códigos em [exit codes](../../server/docs/exit-codes.md).
