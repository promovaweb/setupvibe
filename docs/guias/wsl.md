# Guia da edição WSL

Este guia cria um Debian no WSL 2 e prepara dentro dele o mesmo ambiente da
edição Remote. Os commands da edição `wsl` rodam no host Windows e administram
as distros. Cada passo traz o comando e o link para a seção da [referência da
WSL](../../platforms/wsl/docs/README.md), onde estão as options, a saída e os
exit codes.

## Como o trabalho se divide

| Onde | Edição | O que faz |
| --- | --- | --- |
| Host Windows, PowerShell | `wsl` | Habilita o WSL 2, cria ou adota o Debian, inicia, para, exporta, importa e remove distros, e prepara a Remote dentro do Debian |
| Host Windows, PowerShell | `windows` | Kit nativo do Windows, explicado no [guia do Windows](windows.md) |
| Dentro do Debian | `remote` | Runtimes, shell, ferramentas de terminal, Tailscale e contas Linux, explicados no [guia da Remote](remote.md) |

O stack Linux é preparado com `setupvibe remote` dentro da distro. Na edição
`wsl`, os commands desse stack (`auto`, `install`, `update`, `remove`,
`skill`, `shell` e `user`) saem com 2 (`USAGE`) e a mensagem indica o
`setupvibe remote <command>` correspondente. A edição `wsl` guarda o próprio
estado em `~/.setupvibe/editions/wsl/`, separado do estado das outras
edições.

## Requisitos

- Windows 11 cliente x64, build 22621 ou mais recente, com virtualização
  habilitada no firmware.
- Um PowerShell elevado da mesma conta para habilitar o WSL 2.
- Acesso HTTPS ao GitHub, para o Debian baixar o binário do SetupVibe.

## Instalar o binário

O binário é o mesmo da edição `windows`. Se ele ainda não estiver instalado,
use o instalador para PowerShell e confira a versão.

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
setupvibe --version
```

Para encaminhar um command da edição `wsl` logo depois da instalação, use a
forma de scriptblock:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1))) --edition wsl doctor
```

## Escolher a edição

No Windows, um command sem edição usa `windows` quando nenhuma edição está
salva. Para administrar distros, escreva o prefixo `wsl` em cada command ou
salve `wsl` como edição padrão da sua conta.

```powershell
setupvibe wsl doctor
setupvibe edition set wsl
```

![Escolha de edição aberta com a tecla E, com a edição WSL sugerida](../images/tui/wsl-edicao.png)

Referência: [`edition set`](../../platforms/wsl/docs/cli.md#setupvibe-edition-set),
[como a edição é escolhida](../README.md#como-a-edição-é-escolhida).

## Conferir o host

O `doctor` verifica o Windows, a virtualização, o backend do WSL e os
reinícios pendentes. O `check` faz a mesma conferência e sai com 10 quando o
Windows ainda não está pronto, para uso em scripts.

```powershell
setupvibe wsl doctor
setupvibe wsl check
setupvibe wsl list --available
```

Referência: [`doctor`](../../platforms/wsl/docs/cli.md#bin-doctor),
[`check`](../../platforms/wsl/docs/cli.md#bin-check),
[`list`](../../platforms/wsl/docs/cli.md#bin-list).

## Habilitar o WSL 2 e criar o Debian

O `init` habilita o WSL 2 e cria ou adota a distro Debian. O nome padrão é
`Debian`. Confira o plano e aplique em um PowerShell elevado. Se o Windows
pedir reinício, o command sai com 20: reinicie e rode o mesmo command de novo,
na mesma conta.

```powershell
setupvibe wsl init --dry-run
setupvibe wsl init
setupvibe wsl distro status Debian
```

Para outra distro Debian com nome próprio, use `distro install`:

```powershell
setupvibe wsl distro install DebianDev --dry-run
setupvibe wsl distro install DebianDev
```

![Plano do --dry-run de uma ação na tela WSL da edição WSL, antes de confirmar](../images/tui/wsl-wsl-plano.png)

Referência: [`init`](../../platforms/wsl/docs/cli.md#bin-init),
[`distro install`](../../platforms/wsl/docs/cli.md#bin-distro-install),
[`distro status`](../../platforms/wsl/docs/cli.md#bin-distro-status).

## Preparar a Remote dentro do Debian

O `distro provision` confere que o convidado roda Debian 12 ou 13 em x64 ou
arm64, instala `/usr/local/bin/setupvibe` na mesma versão do host, conferido
pelo SHA-256 da release, e executa `setupvibe remote init` para a conta
indicada em `--user`. `--ssh-key` autoriza uma chave pública na conta, e
`--nopasswd` concede sudo sem senha durante o preparo.

```powershell
setupvibe wsl distro provision Debian --user ana --dry-run
setupvibe wsl distro provision Debian --user ana --ssh-key $HOME\.ssh\id_ed25519.pub
```

Referência: [`distro provision`](../../platforms/wsl/docs/cli.md#bin-distro-provision).

## Instalar o stack dentro da distro

Abra um terminal no Debian. A partir daí, você está na edição Remote: salve a
edição e instale as ferramentas.

```powershell
setupvibe wsl distro shell Debian
```

```bash
setupvibe edition set remote
setupvibe remote auto --profile essencial --dry-run
setupvibe remote auto --profile essencial
setupvibe remote shell apply
```

O resto do caminho, com Tailscale, contas e manutenção do stack, está no
[guia da Remote](remote.md).

Referência: [`distro shell`](../../platforms/wsl/docs/cli.md#bin-distro-shell),
[`remote auto`](../../remote/docs/cli.md#auto).

## Administrar as distros

Inicie e pare uma distro, exporte para um arquivo e importe como distro nova.
A remoção apaga os dados da distro: confira o plano e repita o nome exato em
`--confirm`.

```powershell
setupvibe wsl distro list
setupvibe wsl distro start Debian
setupvibe wsl distro stop Debian
setupvibe wsl distro export Debian D:\backup\debian.tar
setupvibe wsl distro import DebianCopia D:\backup\debian.tar --dir D:\wsl\DebianCopia --dry-run
setupvibe wsl distro remove DebianCopia --confirm DebianCopia --dry-run
```

![Tela WSL da edição WSL: lista à esquerda e detalhes da instância selecionada](../images/tui/wsl-wsl.png)

![Ações da instância parada na tela WSL da edição WSL](../images/tui/wsl-wsl-acoes.png)

![Confirmação da remoção na tela WSL da edição WSL, com o aviso e --confirm](../images/tui/wsl-wsl-confirmacao.png)

Referência: [`distro list`](../../platforms/wsl/docs/cli.md#bin-distro-list),
[`distro start`](../../platforms/wsl/docs/cli.md#bin-distro-start),
[`distro stop`](../../platforms/wsl/docs/cli.md#bin-distro-stop),
[`distro export`](../../platforms/wsl/docs/cli.md#bin-distro-export),
[`distro import`](../../platforms/wsl/docs/cli.md#bin-distro-import),
[`distro remove`](../../platforms/wsl/docs/cli.md#bin-distro-remove).

## Usar a TUI

Em um terminal interativo, a tela WSL lista as distros com o estado de cada
uma. As edições `windows` e `wsl` mostram a mesma tela.

```powershell
setupvibe wsl tui --tab wsl
```

![Início da TUI da edição WSL: cartões dos módulos com o resumo de cada um e o próximo passo](../images/tui/wsl-inicio.png)

![Inventário da edição WSL com um item marcado para instalar](../images/tui/wsl-inventario.png)

![Plano de instalação na edição WSL: passos do --dry-run antes de confirmar](../images/tui/wsl-plano.png)

![Resultado da instalação na edição WSL, concluída](../images/tui/wsl-resultado.png)

Referência: [`tui`](../../platforms/wsl/docs/cli.md#bin-tui), [telas e
teclas](../../platforms/wsl/docs/tui.md).

## Manter a instalação

Configure o servidor MCP nos clientes do host, consulte o canal de releases e
gere um relatório do host.

```powershell
setupvibe wsl mcp install --dry-run
setupvibe wsl upgrade --check
setupvibe wsl report --output setupvibe-report.md
```

![Doctor na edição WSL: problemas, avisos e o comando que corrige cada um](../images/tui/wsl-doctor.png)

![Logs na edição WSL: execuções e eventos da selecionada](../images/tui/wsl-logs.png)

Dentro do Debian, a manutenção do stack é feita pela Remote, com
`setupvibe remote update` e `setupvibe remote doctor`.

Referência: [`mcp install`](../../platforms/wsl/docs/cli.md#bin-mcp-install),
[`upgrade`](../../platforms/wsl/docs/cli.md#bin-upgrade),
[`report`](../../platforms/wsl/docs/cli.md#bin-report), [tools do
MCP](../../platforms/wsl/docs/mcp.md).

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| Código 10 no `check` | O Windows ainda não está pronto para o WSL 2. Rode `setupvibe wsl doctor` para ver o que falta. |
| Código 7 no `init` | Falta permissão de administrador. Abra um PowerShell elevado da mesma conta e rode `init` de novo. |
| Código 20 | O Windows pede reinício. Reinicie e repita o command na mesma conta. |
| Código 2 com `auto`, `install` ou `shell` | Esses commands são do stack Linux. Entre na distro com `setupvibe wsl distro shell Debian` e use `setupvibe remote`. |
| Código 11 no `distro provision` | O convidado não é Debian 12 ou 13 em x64 ou arm64. Confira com `setupvibe wsl distro status Debian`. |

Mais sintomas em [problemas e
correções](../../platforms/wsl/docs/troubleshooting.md) e todos os códigos em
[exit codes](../../platforms/wsl/docs/exit-codes.md).
