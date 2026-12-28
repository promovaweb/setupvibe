# Instalação da edição WSL

Este passo a passo habilita o WSL 2 no Windows 11, cria ou adota o Debian, provisiona a edição Remote dentro da distro e verifica o ambiente. Cada passo traz o comando, o que conferir e o link para a [referência da WSL](../../../platforms/wsl/docs/README.md).

## 1. Conferir os requisitos

Garanta que o host Windows atende aos requisitos:

- Windows 11 cliente x64, build 22621 ou mais recente, com virtualização habilitada no firmware (BIOS/UEFI).
- PowerShell elevado (Executar como Administrador) da mesma conta para habilitar o WSL 2.
- Acesso HTTPS ao GitHub para baixar o executável no Windows e dentro do Debian.

Consulte os requisitos completos na [visão geral da WSL](../../../platforms/wsl/docs/README.md).

## 2. Instalar o binário e conferir a assinatura

O executável é o mesmo da edição Windows. Baixe [install.ps1](../../../install.ps1), confira a prévia e execute. O instalador verifica `SHA256SUMS` e a assinatura Sigstore (quando `cosign` está presente), grava `setupvibe.exe` em `%LOCALAPPDATA%\Programs\SetupVibe` e adiciona a pasta ao `PATH` do usuário.

```powershell
$origem = 'https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1'
$arquivo = Join-Path $PWD 'install-setupvibe.ps1'
Invoke-WebRequest -Uri $origem -OutFile $arquivo
$env:SETUPVIBE_INSTALL_DRY_RUN = '1'; & $arquivo; Remove-Item Env:SETUPVIBE_INSTALL_DRY_RUN
& $arquivo
setupvibe --version
```

Você deve ver `setupvibe <versão>` ao abrir um novo PowerShell. Veja também [Instalação rápida](../../comecar/instalacao-rapida.md).

## 3. Escolher e gravar a edição

No Windows, commands sem prefixo assumem `windows` quando nenhuma edição está salva. Use o prefixo `wsl` ou salve `wsl` como edição padrão.

```powershell
setupvibe edition set wsl
setupvibe edition
```

Você deve ver `wsl` salvo em `%USERPROFILE%\.setupvibe\edition.json`. Referência: [`edition set`](../../../platforms/wsl/docs/cli.md#setupvibe-edition-set).

## 4. Executar o `init` para habilitar o WSL 2 e criar o Debian

Confira o host com `system`, revise o plano de `init` e aplique em um PowerShell elevado da mesma conta. O `init` habilita o WSL 2 e cria ou adota a distro `Debian`. Se o Windows pedir reinício, o command sai com código 20: reinicie e repita na mesma conta.

```powershell
setupvibe wsl system
setupvibe wsl init --dry-run
setupvibe wsl init
setupvibe wsl distro status Debian
```

Você deve ver o WSL 2 habilitado e a distro `Debian` listada em `distro status`. Para criar uma segunda distro com nome próprio, use `setupvibe wsl distro install DebianDev --dry-run`. Referência: [`system`](../../../platforms/wsl/docs/cli.md#bin-system), [`init`](../../../platforms/wsl/docs/cli.md#bin-init), [`distro install`](../../../platforms/wsl/docs/cli.md#bin-distro-install), [`distro status`](../../../platforms/wsl/docs/cli.md#bin-distro-status).

## 5. Escolher a distro e provisionar a Remote dentro dela

A edição `wsl` não instala perfis nem kits no host Windows. Em vez disso, o próximo passo é conferir as distros disponíveis e provisionar a edição Remote dentro do Debian. O `distro provision` instala `/usr/local/bin/setupvibe` na mesma versão do host (verificado por SHA-256) e executa `setupvibe remote init` para a conta indicada em `--user`.

```powershell
setupvibe wsl list --available
setupvibe wsl distro list
setupvibe wsl distro provision Debian --user ana --dry-run
setupvibe wsl distro provision Debian --user ana --ssh-key $HOME\.ssh\id_ed25519.pub
```

Você deve ver no `--dry-run` os passos de verificação do Debian 12/13, instalação do binário e preparo da conta `ana`. Referência: [`list`](../../../platforms/wsl/docs/cli.md#bin-list), [`distro list`](../../../platforms/wsl/docs/cli.md#bin-distro-list), [`distro provision`](../../../platforms/wsl/docs/cli.md#bin-distro-provision).

## 6. Instalar o stack dentro do Debian com `--dry-run` primeiro

Abra um shell dentro do Debian a partir do PowerShell e instale o perfil ou os kits usando `setupvibe remote`:

```powershell
setupvibe wsl distro shell Debian
```

Dentro do Debian:

```bash
setupvibe edition set remote
setupvibe remote auto --profile essencial --dry-run
setupvibe remote auto --profile essencial
```

Você deve ver o plano no `--dry-run` e, na aplicação, o stack Linux completo instalado dentro do Debian. Para mais detalhes da etapa interna, siga a [instalação da Remote](../remote/instalacao.md). Referência: [`distro shell`](../../../platforms/wsl/docs/cli.md#bin-distro-shell), [`remote auto`](../../../remote/docs/cli.md#auto).

## 7. Abrir a TUI

No PowerShell do host Windows, abra a TUI na tela WSL para inspecionar e controlar suas distros (a TUI da `wsl` tem seis módulos: Logs, Tailscale, Sistema, Sobre, WSL e Ansible).

```powershell
setupvibe wsl tui
setupvibe wsl tui --tab wsl
```

Você deve ver a lista de distros à esquerda e os detalhes da instância selecionada à direita (`?` abre a ajuda e `q` encerra). Referência: [`tui`](../../../platforms/wsl/docs/cli.md#bin-tui), [telas e teclas](../../../platforms/wsl/docs/tui.md).

## 8. Rodar o `doctor`

No host Windows, confirme virtualização, backend do WSL e pendências de reinício. Dentro do Debian, rode `setupvibe remote doctor`.

```powershell
setupvibe wsl doctor
setupvibe wsl check
```

Você deve ver `doctor` sem erros e `check` saindo com 0 (código 10 indica que o host ainda precisa de ajustes). Referência: [`doctor`](../../../platforms/wsl/docs/cli.md#bin-doctor), [`check`](../../../platforms/wsl/docs/cli.md#bin-check).

## 9. Abrir um shell novo e conferir o `PATH`

No PowerShell novo do Windows, confirme `setupvibe`. Dentro de um novo shell do Debian (`setupvibe wsl distro shell Debian`), confirme que `/usr/local/bin`, `~/.local/bin` e os shims do `mise` estão no `PATH`.

```powershell
Get-Command setupvibe
setupvibe wsl distro shell Debian
```

```bash
echo "$PATH"
which setupvibe mise
```

Você deve ver o binário acessível tanto no host Windows quanto dentro da distro Debian.

Voltar para [Edição WSL](README.md) ou para a [documentação principal](../../README.md).
