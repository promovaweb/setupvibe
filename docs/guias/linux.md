# Guia da edição Linux

A edição `linux` prepara uma máquina de desenvolvimento com Linux e interface
gráfica: Debian, Ubuntu, Linux Mint e Zorin. A Remote, a Omarchy e a Server
também rodam em Linux, cada uma para outro tipo de máquina; confira a sua em
[Escolher a edição](../comecar/escolher-a-edicao.md#qual-edição-usar). Cada passo traz o comando e o link
para a seção da [referência da Linux](../../linux/docs/README.md), onde estão
as options, a saída e os exit codes.

## Requisitos

- Ubuntu 24.04+ ou Debian 12+, x64 ou arm64; LMDE 6+, Linux Mint 22+, Zorin 18+ ou a família Arch
  (Arch, CachyOS, EndeavourOS, Manjaro, BigLinux, Garuda) ou Bluefin, Aurora e Bazzite, x64.
- Uma sessão gráfica. Numa máquina sem tela, use a `remote` (Debian ou Ubuntu)
  ou a `server`.
- Uma conta comum. A edição recusa root.

No macOS, no Windows, no WSL e na Omarchy, a edição sai com o código 11 e
indica a edição do sistema: `macos`, `windows`, `remote` dentro da distro do
WSL ou `omarchy`.

## Instalar o binário

Use o instalador `sh`. `SETUPVIBE_CHANNEL` aceita `stable` (padrão) e `beta`;
`SETUPVIBE_VERSION` fixa uma versão publicada, como `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_CHANNEL=beta sh install.sh --edition linux
setupvibe --version
```

O instalador confere o SHA-256 e grava o binário em `~/.local/bin`.

![Ajuda do CLI Linux com a sintaxe e os comandos da edição](../images/cli/linux-help.png)

## Salvar a edição

Salve a edição na conta que vai usar a ferramenta. Depois disso, os commands
sem o prefixo usam a `linux`.

```bash
setupvibe edition set linux
setupvibe edition
```

![Escolha de edição aberta com a tecla E, com a edição Linux sugerida](../images/tui/linux-edicao.png)

Referência: [`edition`](../../linux/docs/cli.md#setupvibe-edition),
[`edition set`](../../linux/docs/cli.md#setupvibe-edition-set),
[como a edição é escolhida](../README.md#como-a-edição-é-escolhida).

## Preparar a máquina

Confira o sistema detectado e o plano de pré-requisitos. O `init` instala as
dependências de compilação e o mise antes dos itens.

```bash
setupvibe linux system
setupvibe linux init --dry-run
setupvibe linux init
```

Referência: [`system`](../../linux/docs/cli.md#bin-system),
[`init`](../../linux/docs/cli.md#bin-init).

## Instalar as ferramentas

Confira o perfil `essencial` e aplique. Para escolher item por item, consulte
a lista, instale e confira a versão fixada.

```bash
setupvibe linux auto --profile essencial --dry-run
setupvibe linux auto --profile essencial
setupvibe linux list
setupvibe linux install node --dry-run
setupvibe linux install node
setupvibe linux check node
```

![Lista de ferramentas da edição Linux com versões e estados por categoria](../images/cli/linux-list.png)

![Inventário da edição Linux com um item marcado para instalar](../images/tui/linux-inventario.png)

![Plano de instalação na edição Linux: passos do --dry-run antes de confirmar](../images/tui/linux-plano.png)

![Resultado da instalação na edição Linux, concluída](../images/tui/linux-resultado.png)

Referência: [`auto`](../../linux/docs/cli.md#bin-auto),
[`list`](../../linux/docs/cli.md#bin-list),
[`install`](../../linux/docs/cli.md#bin-install),
[`check`](../../linux/docs/cli.md#bin-check).

## Instalar um pacote e ler a ficha de um item

Um pacote junta os itens de um assunto e instala só o que falta. `show`
imprime a ficha de um item: o que ele faz, versões, caminho do binário, links
e dependências.

```bash
setupvibe linux bundle list
setupvibe linux bundle show python
setupvibe linux bundle install python --exclude uv --dry-run
setupvibe linux show jq
```

Referência: [`bundle list`](../../linux/docs/cli.md#bin-bundle-list),
[`bundle show`](../../linux/docs/cli.md#bin-bundle-show),
[`bundle install`](../../linux/docs/cli.md#bin-bundle-install),
[`show`](../../linux/docs/cli.md#bin-show).

## Gerenciar o Tailscale e abrir a interface web

Depois da entrada na tailnet, publique um serviço local com o Serve, abra-o na
internet com o Funnel (`--confirm-public`), mude as preferências do nó e
reconecte. O Painel (`tailscale panel on`) publica o próprio SetupVibe pelo nome da máquina na tailnet, só dentro dela. O serviço entrega a interface web, a API e o MCP por HTTP; a tela
API (`/api-docs`) e `service openapi` mostram todas as rotas.

```bash
setupvibe linux tailscale serve add --port 3000 --dry-run
setupvibe linux tailscale funnel on --listen 443 --confirm-public --dry-run
setupvibe linux tailscale panel on --dry-run
setupvibe linux tailscale set --accept-routes on --dry-run
setupvibe linux service install --dry-run
setupvibe linux service openapi > openapi.json
```

Referência: [`tailscale serve add`](../../linux/docs/cli.md#bin-tailscale-serve-add),
[`tailscale funnel on`](../../linux/docs/cli.md#bin-tailscale-funnel-on),
[`tailscale panel on`](../../linux/docs/cli.md#bin-tailscale-panel-on),
[`tailscale set`](../../linux/docs/cli.md#bin-tailscale-set),
[`service install`](../../linux/docs/cli.md#bin-service-install),
[`service openapi`](../../linux/docs/cli.md#bin-service-openapi).

## Configurar o shell

Confira os arquivos no plano e aplique. Reabra o terminal para carregar o
ambiente. `shell remove --dry-run` mostra os blocos que podem sair.

```bash
setupvibe linux shell apply --dry-run
setupvibe linux shell apply
```

![Categoria Shell do Inventário Linux com as ferramentas e versões disponíveis](../images/tui/linux-shell.png)

Referência: [`shell apply`](../../linux/docs/cli.md#bin-shell-apply),
[`shell remove`](../../linux/docs/cli.md#bin-shell-remove).

## Administrar contas

Consulte as contas e confira o plano de criação de outra conta. A criação
efetiva pede a senha no terminal.

```bash
setupvibe linux user list
setupvibe linux user create dev --dry-run
```

![Contas Linux ana e deploy com os UIDs e o checklist de permissões](../images/tui/linux-usuarios.png)

Referência: [`user list`](../../linux/docs/cli.md#bin-user-list),
[`user create`](../../linux/docs/cli.md#bin-user-create).

## Conferir o módulo de segurança

Leia o plano antes de aplicar mudanças de firewall ou de SSH. Para desfazer,
confira o plano de remoção, montado a partir do estado salvo antes da
aplicação.

```bash
setupvibe linux security apply --dry-run
setupvibe linux security apply
setupvibe linux security remove --dry-run
```

![Ajuda de security apply com as opções para revisar o plano](../images/cli/linux-security.png)

![Categoria Segurança do Inventário da edição Linux](../images/tui/linux-seguranca.png)

Referência: [`security apply`](../../linux/docs/cli.md#bin-security-apply),
[`security remove`](../../linux/docs/cli.md#bin-security-remove).

## Usar a TUI

Em um terminal interativo, a TUI mostra o inventário, as contas, o Doctor, os
logs, a tailnet e os recursos da máquina.

```bash
setupvibe linux tui
setupvibe linux tui --tab inventory
```

![Tela Início da edição Linux com os sete módulos e o próximo passo](../images/tui/linux-inicio.png)

![Logs da edição Linux num terminal de 80x24 colunas](../images/tui/linux-80x24.png)

Referência: [`tui`](../../linux/docs/cli.md#bin-tui), [telas e
teclas](../../linux/docs/tui.md).

## Conectar agentes

Configure o servidor MCP nos clientes encontrados. O `skill` executa o CLI de
skills da Vercel fixado no catálogo, com os argumentos dele depois de `--`.

```bash
setupvibe linux mcp install --dry-run
setupvibe linux mcp install
setupvibe linux skill -- list
```

Referência: [`mcp install`](../../linux/docs/cli.md#bin-mcp-install),
[`skill`](../../linux/docs/cli.md#bin-skill), [tools do
MCP](../../linux/docs/mcp.md).

## Manter a instalação

`update` aplica as versões fixadas do binário atual. `upgrade --check`
consulta o canal. Quem vem do SetupVibe 1 confere a conversão com
`migrate --dry-run`.

```bash
setupvibe linux update --dry-run
setupvibe linux doctor
setupvibe linux migrate --dry-run
setupvibe linux upgrade --check
setupvibe linux self uninstall --dry-run
```

![Diagnóstico do CLI com verificações do runtime e do ambiente de trabalho](../images/cli/linux-doctor.png)

![Doctor na edição Linux: problemas, avisos e o comando que corrige cada um](../images/tui/linux-doctor.png)

![Logs na edição Linux: execuções e eventos da selecionada](../images/tui/linux-logs.png)

Referência: [`update`](../../linux/docs/cli.md#bin-update),
[`doctor`](../../linux/docs/cli.md#bin-doctor),
[`migrate`](../../linux/docs/cli.md#bin-migrate),
[`upgrade`](../../linux/docs/cli.md#bin-upgrade),
[`self uninstall`](../../linux/docs/cli.md#bin-self-uninstall).

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| Código 11 no macOS ou no Windows | Use a edição nativa: `setupvibe macos` ou `setupvibe windows`. |
| Código 11 na Omarchy | Use a edição própria: `setupvibe edition set omarchy`. |
| Código 11 no WSL | Rode `setupvibe remote` dentro da distro. No host Windows, a `wsl` prepara a distro. |
| Código 11 em outro Linux | O sistema, a versão ou a arquitetura está fora dos requisitos. Confira com `setupvibe linux system`. |
| Código 12 | Você rodou como root. Use a sua conta comum. |
| Código 15 | Nenhuma edição foi escrita nem salva. Rode `setupvibe edition set linux`. |

Mais sintomas em [problemas e correções](../../linux/docs/troubleshooting.md)
e todos os códigos em [exit codes](../../linux/docs/exit-codes.md).
