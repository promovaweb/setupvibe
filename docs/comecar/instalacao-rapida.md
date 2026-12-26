# Instalação rápida

O SetupVibe 2 é distribuído como binário nativo nas releases do GitHub. Você não precisa de Node.js, Bun, mise ou Python instalados antes. Escolha o instalador do seu sistema, confira o plano com `SETUPVIBE_INSTALL_DRY_RUN=1` e confirme a versão instalada ao final.

## Linux, macOS e Omarchy

Use o instalador Unix ([install.sh](../../install.sh)) em Debian, Ubuntu, LMDE, Linux Mint, Zorin, família Arch, Universal Blue (Bluefin, Aurora, Bazzite), Omarchy, macOS e dentro do Debian convidado no WSL 2 ou no QEMU. Em imagens Debian mínimas, garanta `ca-certificates` e `curl` antes do download.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install-setupvibe.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install-setupvibe.sh
sh install-setupvibe.sh
```

Para instalar a edição Server com o link de compatibilidade `setupvibe-server`, use [install-server.sh](../../install-server.sh):

```bash
curl --proto '=https' --tlsv1.2 -fL -o install-setupvibe-server.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install-server.sh
sh install-setupvibe-server.sh
```

Destino padrão do binário:

- Conta comum: `~/.local/bin/setupvibe` (adicione `export PATH="$HOME/.local/bin:$PATH"` na sessão atual se o diretório ainda não estiver no `PATH`).
- Conta root: `/usr/local/bin/setupvibe`.
- Outro diretório: defina `SETUPVIBE_INSTALL_DIR=/caminho/desejado`.

## Windows e host do WSL

No PowerShell do Windows 11 cliente x64 (build 22621 ou mais recente), use [install.ps1](../../install.ps1):

```powershell
$origem = 'https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1'
$arquivo = Join-Path $PWD 'install-setupvibe.ps1'
Invoke-WebRequest -Uri $origem -OutFile $arquivo
$env:SETUPVIBE_INSTALL_DRY_RUN = '1'; & $arquivo; Remove-Item Env:SETUPVIBE_INSTALL_DRY_RUN
& $arquivo
```

O instalador grava `setupvibe.exe` em `%LOCALAPPDATA%\Programs\SetupVibe` e adiciona essa pasta ao `PATH` do usuário. Abra um novo PowerShell para usar `setupvibe` diretamente, ou chame pelo caminho completo. Windows Server, Windows 32 bits e Windows on ARM são recusados com código 11.

## Canal e versão fixa

O instalador lê `version.json` da branch `v2` para saber qual versão baixar em cada canal (`stable` ou `beta`).

```bash
SETUPVIBE_CHANNEL=beta sh install-setupvibe.sh
SETUPVIBE_VERSION=2.0.0-dev.105 sh install-setupvibe.sh
```

No PowerShell:

```powershell
$env:SETUPVIBE_CHANNEL = 'beta'; & $arquivo
$env:SETUPVIBE_VERSION = '2.0.0-dev.105'; & $arquivo
```

Para entender como os canais e as versões funcionam, leia [Canais e versões](../conceitos/canais-e-versoes.md).

## Verificação de SHA-256 e cosign

Os dois instaladores conferem a integridade do binário antes de gravá-lo no destino:

1. Baixam o binário e o arquivo `SHA256SUMS` da mesma release e comparam o hash SHA-256.
2. Quando `cosign` está instalado na máquina, conferem também o bundle `SHA256SUMS.sigstore.json` (assinatura keyless Sigstore emitida pelo workflow `.github/workflows/v2.yml` na tag exata, disponível a partir de `v2.0.0-dev.13`). Se o bundle faltar numa tag assinada, o instalador falha em vez de cair silenciosamente para o hash sem assinatura.

## Conferir a versão instalada

```bash
setupvibe --version
setupvibe --help
```

A saída de `setupvibe --version` mostra `setupvibe <versão>`. Para conferir uma edição específica sem alterar a máquina, rode `setupvibe <edição> system`.

## Download manual

Se você não puder rodar o script, baixe o binário da sua plataforma (`setupvibe-linux-x64`, `setupvibe-linux-arm64`, `setupvibe-darwin-x64`, `setupvibe-darwin-arm64` ou `setupvibe-windows-x64.exe`) e o arquivo `SHA256SUMS` na página de [releases do SetupVibe](https://github.com/promovaweb/setupvibe/releases). Compare o hash com `sha256sum`, `shasum -a 256` ou `Get-FileHash -Algorithm SHA256`, copie o arquivo para o destino e aplique `chmod 0755` em Unix.

Voltar para [Começar](README.md) ou para a [documentação principal](../README.md).
