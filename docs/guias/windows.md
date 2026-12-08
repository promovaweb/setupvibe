# Guia da edição Windows

Este guia prepara o Windows 11 com o kit nativo do SetupVibe: as ferramentas
para trabalhar no próprio Windows e acessar servidores por SSH. Cada passo
traz o comando e o link para a seção da [referência do
Windows](../../platforms/windows/docs/README.md), onde estão as options, a
saída e os exit codes.

## Windows e WSL no mesmo host

O executável do Windows atende duas edições, que convivem no mesmo PC:

| Edição | Para quê | Onde age |
| --- | --- | --- |
| `windows` | Kit nativo: PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript, Tailscale e as CLIs da Promovaweb com versão para Windows | no Windows |
| `wsl` | WSL 2 e distros: habilitar, criar ou adotar o Debian, iniciar, parar, exportar e preparar a Remote dentro dele | no Windows, sobre as distros |

![Tela WSL da edição Windows: lista à esquerda e detalhes da instância selecionada](../images/tui/windows-wsl.png)

O stack Linux (runtimes, shell, ferramentas de terminal) não é instalado pela
`windows`. Ele fica dentro da distro, preparado pela `remote`. Para isso, siga
o [guia da WSL](wsl.md). A TUI da edição `windows` também tem a tela de
distros, a mesma da edição `wsl`.

## Requisitos

- Windows 11 cliente x64, build 22621 ou mais recente. Windows Server,
  Windows 32 bits e Windows on ARM ficam de fora.
- PowerShell na conta que vai usar as ferramentas.
- Um PowerShell elevado da mesma conta para as etapas que pedem
  administrador. O WinGet pode abrir o próprio pedido do UAC numa sessão
  interativa.

## Instalar o binário

O instalador lê a versão do canal, baixa `setupvibe-windows-x64.exe`, confere
o `SHA256SUMS`, grava o executável em `%LOCALAPPDATA%\Programs\SetupVibe` e
acrescenta a pasta ao `PATH` do usuário.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
setupvibe --version
```

Para passar argumentos ao binário logo depois da instalação, use a forma de
scriptblock. `SETUPVIBE_CHANNEL` (`stable` ou `beta`) e `SETUPVIBE_VERSION`
valem como no Linux.

```powershell
$env:SETUPVIBE_CHANNEL = 'beta'
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) windows init --dry-run
```

## Salvar a edição

No Windows, um command sem edição usa `windows` quando nenhuma edição está
salva. Salve a escolha para a TUI abrir direto na edição.

```powershell
setupvibe edition set windows
setupvibe edition
```

![Escolha de edição aberta com a tecla E, com a edição Windows sugerida](../images/tui/windows-edicao.png)

Referência: [`edition set`](../../platforms/windows/docs/cli.md#setupvibe-edition-set),
[como a edição é escolhida](../README.md#como-a-edição-é-escolhida).

## Preparar a conta

O `init` prepara a conta atual e confere os componentes do kit nativo.
Confira o plano primeiro. Em um PowerShell elevado da mesma conta, aplique com
`--allow-elevation`.

```powershell
setupvibe windows system
setupvibe windows init --dry-run
setupvibe windows init --allow-elevation
```

Referência: [`system`](../../platforms/windows/docs/cli.md#bin-system),
[`init`](../../platforms/windows/docs/cli.md#bin-init).

## Instalar o kit e as CLIs

O perfil `essencial` traz o kit inteiro. As CLIs da Promovaweb ficam na
categoria `promovaweb` e entram por `--only` ou por `install`. Git, Node.js e
Tailscale vêm do WinGet, ou do Chocolatey quando o WinGet falta; TypeScript e
as CLIs vêm do npm da sessão.

```powershell
setupvibe windows auto --dry-run
setupvibe windows auto --only clickupfy --plan plan.json
setupvibe windows auto --allow-elevation
setupvibe windows list --category promovaweb
setupvibe windows install node typescript --dry-run
setupvibe windows check
```

`update` e `remove` ainda não existem para o catálogo do Windows. Eles saem
com 11 e indicam o provedor de onde o item veio (WinGet, Chocolatey,
capability do Windows ou npm).

![Inventário da edição Windows com um item marcado para instalar](../images/tui/windows-inventario.png)

![Plano de instalação na edição Windows: passos do --dry-run antes de confirmar](../images/tui/windows-plano.png)

![Resultado da instalação na edição Windows, concluída](../images/tui/windows-resultado.png)

Referência: [`auto`](../../platforms/windows/docs/cli.md#bin-auto),
[`list`](../../platforms/windows/docs/cli.md#bin-list),
[`install`](../../platforms/windows/docs/cli.md#bin-install),
[`check`](../../platforms/windows/docs/cli.md#bin-check),
[`update`](../../platforms/windows/docs/cli.md#bin-update),
[`remove`](../../platforms/windows/docs/cli.md#bin-remove).

## Ler a ficha de um item

`show` imprime a ficha de um item: o que ele faz, versões, caminho do
binário, links e dependências.

```powershell
setupvibe windows show git
setupvibe windows show git --json
```

Referência: [`show`](../../platforms/windows/docs/cli.md#bin-show).

## Acessar servidores por SSH

Crie uma chave Ed25519 com um nome seu, autorize a chave pública no servidor e
teste uma sessão sem senha. Só a chave pública sai da máquina.

```powershell
setupvibe windows ssh key list
setupvibe windows ssh key create --name vps-dev
setupvibe windows ssh copy-id dev@vps --key $HOME\.ssh\vps-dev.pub
setupvibe windows ssh test dev@vps --key $HOME\.ssh\vps-dev.pub
```

Para preparar o servidor, instale a Remote nele e siga o [guia da
Remote](remote.md).

Referência: [`ssh key create`](../../platforms/windows/docs/cli.md#bin-ssh-key-create),
[`ssh copy-id`](../../platforms/windows/docs/cli.md#bin-ssh-copy-id),
[`ssh test`](../../platforms/windows/docs/cli.md#bin-ssh-test).

## Usar a TUI

Em um terminal interativo, a TUI mostra o inventário, o Doctor, os logs, a
tailnet, os recursos da máquina e a tela de distros do WSL.

```powershell
setupvibe windows tui
setupvibe windows tui --tab wsl
```

![Início da TUI da edição Windows: cartões dos módulos com o resumo de cada um e o próximo passo](../images/tui/windows-inicio.png)

Referência: [`tui`](../../platforms/windows/docs/cli.md#bin-tui), [telas e
teclas](../../platforms/windows/docs/tui.md).

## Conectar agentes

Configure o servidor MCP nos clientes encontrados e instale as skills do
catálogo para o agente que você usa.

```powershell
setupvibe windows mcp install --dry-run
setupvibe windows mcp install
setupvibe windows skill install promovaweb --dry-run
```

Referência: [`mcp install`](../../platforms/windows/docs/cli.md#bin-mcp-install),
[`skill install`](../../platforms/windows/docs/cli.md#bin-skill-install),
[tools do MCP](../../platforms/windows/docs/mcp.md).

## Manter a instalação

O `doctor` inspeciona os executáveis, o ambiente e a conexão do Tailscale.
Com `--fix`, aplica os reparos do kit; com `--repair-windows`, repara os
componentes do Windows com DISM e SFC na sessão elevada.

```powershell
setupvibe windows doctor
setupvibe windows doctor --fix --allow-elevation
setupvibe windows doctor --repair-windows --dry-run
setupvibe windows upgrade --check
setupvibe windows self uninstall --dry-run
```

![Doctor na edição Windows: problemas, avisos e o comando que corrige cada um](../images/tui/windows-doctor.png)

![Logs na edição Windows: execuções e eventos da selecionada](../images/tui/windows-logs.png)

Referência: [`doctor`](../../platforms/windows/docs/cli.md#bin-doctor),
[`upgrade`](../../platforms/windows/docs/cli.md#bin-upgrade),
[`self uninstall`](../../platforms/windows/docs/cli.md#bin-self-uninstall).

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| Código 11 | O Windows é Server, não é x64 ou tem build anterior à 22621. Confira com `setupvibe windows system`. |
| Código 11 em `update` ou `remove` | A operação ainda não existe no catálogo do Windows. Use o provedor indicado na mensagem e confira com `setupvibe windows check`. |
| Código 13 | A etapa precisa de administrador. Abra um PowerShell elevado da mesma conta e repita com `--allow-elevation`. |
| Código 20 | O Windows pede reinício. Reinicie e rode o mesmo command de novo, na mesma conta. |
| Código 2 com `auto` ou `install` na edição `wsl` | Esses commands são do stack Linux. Use `setupvibe windows` para o kit nativo ou `setupvibe remote` dentro da distro. |

Mais sintomas em [problemas e
correções](../../platforms/windows/docs/troubleshooting.md) e todos os códigos
em [exit codes](../../platforms/windows/docs/exit-codes.md).
