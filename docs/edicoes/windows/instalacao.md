# Instalação da edição Windows

Este passo a passo leva um Windows 11 cliente x64 limpo até o kit nativo pronto no PowerShell. Cada passo traz o comando, o que conferir e o link para a [referência do Windows](../../../platforms/windows/docs/README.md).

## 1. Conferir os requisitos

Garanta que a máquina atende aos requisitos:

- Windows 11 cliente x64, build 22621 ou mais recente (Windows Server, 32 bits e ARM são recusados).
- PowerShell aberto na sua conta de usuário.
- Um PowerShell elevado (Executar como Administrador) da mesma conta para as etapas com `--allow-elevation`. O WinGet também pode exibir pedidos do UAC em sessão interativa.

Consulte os requisitos completos na [visão geral do Windows](../../../platforms/windows/docs/README.md).

## 2. Instalar o binário e conferir a assinatura

No PowerShell, baixe [install.ps1](../../../install.ps1), confira a prévia com `SETUPVIBE_INSTALL_DRY_RUN=1` e execute. O instalador baixa `setupvibe-windows-x64.exe`, confere `SHA256SUMS` e a assinatura Sigstore quando `cosign` está disponível, grava o executável em `%LOCALAPPDATA%\Programs\SetupVibe` e inclui essa pasta no `PATH` do usuário.

```powershell
$origem = 'https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1'
$arquivo = Join-Path $PWD 'install-setupvibe.ps1'
Invoke-WebRequest -Uri $origem -OutFile $arquivo
$env:SETUPVIBE_INSTALL_DRY_RUN = '1'; & $arquivo; Remove-Item Env:SETUPVIBE_INSTALL_DRY_RUN
& $arquivo
setupvibe --version
```

Você deve ver `setupvibe <versão>` ao abrir um novo PowerShell ou chamar o caminho completo. Veja também [Instalação rápida](../../comecar/instalacao-rapida.md).

## 3. Escolher e gravar a edição

No Windows, commands sem prefixo já assumem `windows` quando nenhuma edição está salva. Salve a escolha para que a TUI abra direto na edição.

```powershell
setupvibe edition set windows
setupvibe edition
```

Você deve ver `windows` gravado em `%USERPROFILE%\.setupvibe\edition.json`. Referência: [`edition set`](../../../platforms/windows/docs/cli.md#setupvibe-edition-set).

## 4. Executar o `init`

Confira o sistema detectado e revise o plano do `init`. Depois, em um PowerShell elevado da mesma conta, aplique com `--allow-elevation`.

```powershell
setupvibe windows system
setupvibe windows init --dry-run
setupvibe windows init --allow-elevation
```

Você deve ver o Windows 11 cliente x64 reconhecido em `system` e os componentes base verificados em `init`. Se o Windows pedir reinício, o command sai com código 20: reinicie e repita na mesma conta. Referência: [`system`](../../../platforms/windows/docs/cli.md#bin-system), [`init`](../../../platforms/windows/docs/cli.md#bin-init).

## 5. Escolher perfil ou itens do kit nativo

A edição Windows não usa o grupo `bundle`; o perfil `essencial` instala o kit nativo completo (PowerShell, OpenSSH Client, Git, Node.js, TypeScript, Tailscale e WSL) via WinGet (ou Chocolatey quando o WinGet falta) e npm. As CLIs da Promovaweb ficam na categoria `promovaweb` e entram por `--only` ou por `install`.

```powershell
setupvibe windows list
setupvibe windows list --category promovaweb
setupvibe windows show git
```

Você deve ver os 17 itens com o estado de cada um na máquina. Referência: [`list`](../../../platforms/windows/docs/cli.md#bin-list), [`show`](../../../platforms/windows/docs/cli.md#bin-show).

## 6. Rodar `auto` ou `install` com `--dry-run` primeiro

Revise o plano antes de aplicar. Você pode salvar o plano em arquivo (`--plan`) ou instalar itens isolados com `install`.

```powershell
setupvibe windows auto --dry-run
setupvibe windows auto --allow-elevation
setupvibe windows install node typescript --dry-run
setupvibe windows install node typescript
setupvibe windows auto --only clickupfy --plan plan.json
```

No `--dry-run`, nada é instalado. Na execução real em Windows 11, os pacotes do WinGet e os pacotes globais do npm são instalados e conferidos. Referência: [`auto`](../../../platforms/windows/docs/cli.md#bin-auto), [`install`](../../../platforms/windows/docs/cli.md#bin-install).

### Criar chave SSH para servidores Linux (opcional)

```powershell
setupvibe windows ssh key create --name vps-dev
setupvibe windows ssh copy-id dev@vps --key $HOME\.ssh\vps-dev.pub
setupvibe windows ssh test dev@vps --key $HOME\.ssh\vps-dev.pub
```

Referência: [`ssh key create`](../../../platforms/windows/docs/cli.md#bin-ssh-key-create), [`ssh copy-id`](../../../platforms/windows/docs/cli.md#bin-ssh-copy-id), [`ssh test`](../../../platforms/windows/docs/cli.md#bin-ssh-test).

## 7. Abrir a TUI

Abra a TUI no Windows Terminal ou PowerShell. A TUI da edição `windows` inclui o inventário nativo, Doctor, logs, Tailscale, recursos da máquina e a tela de distros WSL.

```powershell
setupvibe windows tui
setupvibe windows tui --tab wsl
```

Você deve ver a tela Início com os cartões de módulos e a barra de teclas (`?` para ajuda e `q` para sair). Referência: [`tui`](../../../platforms/windows/docs/cli.md#bin-tui), [telas e teclas](../../../platforms/windows/docs/tui.md).

## 8. Rodar o `doctor`

Verifique executáveis, WinGet, ambiente, saúde do componente do Windows e Tailscale.

```powershell
setupvibe windows doctor
setupvibe windows check
```

Você deve ver cada verificação aprovada ou o comando sugerido para correção. Referência: [`doctor`](../../../platforms/windows/docs/cli.md#bin-doctor), [`check`](../../../platforms/windows/docs/cli.md#bin-check).

## 9. Abrir um PowerShell novo e conferir o `PATH`

Abra uma nova janela do PowerShell e confirme que `%LOCALAPPDATA%\Programs\SetupVibe`, `git` e `node` estão acessíveis no `PATH`.

```powershell
$env:PATH -split ';' | Select-String 'SetupVibe'
Get-Command setupvibe, git, node
```

Você deve ver o caminho de cada executável sem erro. Para preparar também um ambiente Linux completo no WSL 2, siga o [guia da edição WSL](../wsl/instalacao.md).

Voltar para [Edição Windows](README.md) ou para a [documentação principal](../../README.md).
