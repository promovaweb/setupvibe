# Guia da edição macOS

Este guia prepara um Mac para desenvolvimento, na conta da sessão. Cada passo
traz o comando e o link para a seção da [referência do
macOS](../../platforms/macos/docs/README.md), onde estão as options, a saída e
os exit codes.

## Requisitos

- macOS 12 ou mais recente, em Intel ou Apple Silicon.
- A conta que você usa no dia a dia, com permissão de administrador para as
  etapas que pedem sudo. A edição recusa root.
- Acesso HTTPS ao GitHub e ao Homebrew.

## Instalar o binário

No Terminal, baixe o instalador da v2 e confira a prévia. `SETUPVIBE_CHANNEL`
aceita `stable` (padrão) e `beta`; `SETUPVIBE_VERSION` fixa uma versão
publicada, como `2.0.0-dev.46`.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install.sh --edition macos
SETUPVIBE_CHANNEL=beta sh install.sh --edition macos
setupvibe --version
```

O instalador confere o SHA-256, grava o binário em `~/.local/bin` e retira o
atributo de quarentena. Se o shell não encontrar `setupvibe`, use o caminho
impresso ou `export PATH="$HOME/.local/bin:$PATH"`.

## Salvar a edição

No macOS, um command sem edição usa `macos` quando nenhuma edição está
salva. Salve a escolha mesmo assim, para a TUI abrir direto na edição e para
deixar a preferência registrada.

```bash
setupvibe edition set macos
setupvibe edition
```

![Escolha de edição aberta com a tecla E, com a edição macOS sugerida](../images/tui/macos-edicao.png)

Referência: [`edition set`](../../platforms/macos/docs/cli.md#setupvibe-edition-set),
[como a edição é escolhida](../README.md#como-a-edição-é-escolhida).

## Preparar a conta

O `init` prepara a conta da sessão e adota o que já existe: Command Line
Tools, Git, Zsh, o mise em `~/.local/bin/mise`, Starship, os blocos do
SetupVibe em `.zshenv` e `.zshrc`, Homebrew e o Tailscale. Confira o plano
primeiro. As etapas que pedem sudo só rodam com `--allow-elevation`; sem ela,
as Command Line Tools abrem o diálogo gráfico do `xcode-select --install`.

```bash
setupvibe macos system
setupvibe macos init --dry-run
setupvibe macos init --allow-elevation
```

Referência: [`system`](../../platforms/macos/docs/cli.md#bin-system),
[`init`](../../platforms/macos/docs/cli.md#bin-init).

## Instalar as ferramentas

Confira o perfil `essencial` e aplique. Para escolher item por item, consulte
a lista, instale e confira a versão fixada.

```bash
setupvibe macos auto --profile essencial --dry-run
setupvibe macos auto --profile essencial
setupvibe macos list --category languages
setupvibe macos install go rust --dry-run
setupvibe macos install go rust
setupvibe macos check go rust
```

![Inventário da edição macOS com um item marcado para instalar](../images/tui/macos-inventario.png)

![Plano de instalação na edição macOS: passos do --dry-run antes de confirmar](../images/tui/macos-plano.png)

![Resultado da instalação na edição macOS, concluída](../images/tui/macos-resultado.png)

Referência: [`auto`](../../platforms/macos/docs/cli.md#bin-auto),
[`list`](../../platforms/macos/docs/cli.md#bin-list),
[`install`](../../platforms/macos/docs/cli.md#bin-install),
[`check`](../../platforms/macos/docs/cli.md#bin-check).

## Instalar um pacote e ler a ficha de um item

Um pacote junta os itens de um assunto e instala só o que falta. `show`
imprime a ficha de um item: o que ele faz, versões, caminho do binário, links
e dependências.

```bash
setupvibe macos bundle list
setupvibe macos bundle show python
setupvibe macos bundle install python --exclude uv --dry-run
setupvibe macos show jq
```

Referência: [`bundle list`](../../platforms/macos/docs/cli.md#bin-bundle-list),
[`bundle show`](../../platforms/macos/docs/cli.md#bin-bundle-show),
[`bundle install`](../../platforms/macos/docs/cli.md#bin-bundle-install),
[`show`](../../platforms/macos/docs/cli.md#bin-show).

## Configurar o shell

O `shell apply` grava o bloco do SetupVibe, os aliases, o preset do Starship e
os ajustes do tmux. Confira o plano e reabra o terminal depois de aplicar.

```bash
setupvibe macos shell apply --dry-run
setupvibe macos shell apply
```

![Categoria Shell do Inventário da edição macOS](../images/tui/macos-shell.png)

Referência: [`shell apply`](../../platforms/macos/docs/cli.md#bin-shell-apply),
[`shell remove`](../../platforms/macos/docs/cli.md#bin-shell-remove).

## Acessar servidores por SSH

Crie uma chave Ed25519 com um nome seu, autorize a chave pública no servidor e
teste uma sessão sem senha.

```bash
setupvibe macos ssh key list
setupvibe macos ssh key create --name vps-dev
setupvibe macos ssh copy-id dev@vps --key ~/.ssh/vps-dev.pub
setupvibe macos ssh test dev@vps --key ~/.ssh/vps-dev.pub
```

Para preparar o servidor, instale a Remote nele e siga o [guia da
Remote](remote.md).

Referência: [`ssh key create`](../../platforms/macos/docs/cli.md#bin-ssh-key-create),
[`ssh copy-id`](../../platforms/macos/docs/cli.md#bin-ssh-copy-id),
[`ssh test`](../../platforms/macos/docs/cli.md#bin-ssh-test).

## Usar a TUI

Em um terminal interativo, a TUI mostra o inventário, o Doctor, os logs, a
tailnet e os recursos da máquina.

```bash
setupvibe macos tui
setupvibe macos tui --tab inventory
```

![Início da TUI da edição macOS: cartões dos módulos com o resumo de cada um e o próximo passo](../images/tui/macos-inicio.png)

Referência: [`tui`](../../platforms/macos/docs/cli.md#bin-tui), [telas e
teclas](../../platforms/macos/docs/tui.md).

## Conectar agentes

Configure o servidor MCP nos clientes encontrados e instale as skills do
catálogo para o agente que você usa.

```bash
setupvibe macos mcp install --dry-run
setupvibe macos mcp install
setupvibe macos skill install promovaweb --dry-run
```

Referência: [`mcp install`](../../platforms/macos/docs/cli.md#bin-mcp-install),
[`skill install`](../../platforms/macos/docs/cli.md#bin-skill-install), [tools
do MCP](../../platforms/macos/docs/mcp.md).

## Manter a instalação

O `doctor` inspeciona os executáveis, o ambiente e a conexão do Tailscale;
com `--fix`, aplica os reparos do kit. `upgrade --check` consulta o canal.
Antes de desinstalar, confira o plano de `self uninstall`.

```bash
setupvibe macos doctor
setupvibe macos doctor --fix --allow-elevation
setupvibe macos update --dry-run
setupvibe macos upgrade --check
setupvibe macos self uninstall --dry-run
```

Quem vem do SetupVibe 1 confere a conversão com
`setupvibe macos migrate --dry-run`.

![Doctor na edição macOS: problemas, avisos e o comando que corrige cada um](../images/tui/macos-doctor.png)

![Logs na edição macOS: execuções e eventos da selecionada](../images/tui/macos-logs.png)

Referência: [`doctor`](../../platforms/macos/docs/cli.md#bin-doctor),
[`update`](../../platforms/macos/docs/cli.md#bin-update),
[`upgrade`](../../platforms/macos/docs/cli.md#bin-upgrade),
[`self uninstall`](../../platforms/macos/docs/cli.md#bin-self-uninstall),
[`migrate`](../../platforms/macos/docs/cli.md#bin-migrate).

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| Código 11 | O sistema não é macOS ou está abaixo do 12. Confira com `setupvibe macos system`. |
| Código 12 | Você rodou como root. Use a conta da sessão. |
| Código 13 | Uma etapa precisa de sudo. Repita com `--allow-elevation` em um terminal interativo. |
| O diálogo das Command Line Tools abriu | Conclua a instalação no diálogo e rode `setupvibe macos init` de novo. |
| `setupvibe` não encontrado | Inclua `~/.local/bin` no `PATH` ou use o caminho impresso pelo instalador. |

Mais sintomas em [problemas e
correções](../../platforms/macos/docs/troubleshooting.md) e todos os códigos
em [exit codes](../../platforms/macos/docs/exit-codes.md).
