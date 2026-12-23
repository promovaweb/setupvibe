# Quick install

SetupVibe 2 is distributed as a native binary on GitHub Releases. You do not need Node.js, Bun, mise or Python installed beforehand. Pick the installer for your operating system, preview the download with `SETUPVIBE_INSTALL_DRY_RUN=1` and verify the installed version at the end.

## Linux, macOS and Omarchy

Use the Unix installer ([install.sh](../../../install.sh)) on Debian, Ubuntu, LMDE, Linux Mint, Zorin, the Arch family, Universal Blue (Bluefin, Aurora, Bazzite), Omarchy, macOS and inside a Debian guest in WSL 2 or QEMU. On minimal Debian images, make sure `ca-certificates` and `curl` are installed before downloading.

```bash
curl --proto '=https' --tlsv1.2 -fL -o install-setupvibe.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh
SETUPVIBE_INSTALL_DRY_RUN=1 sh install-setupvibe.sh
sh install-setupvibe.sh
```

To install the Server edition with the `setupvibe-server` compatibility link, use [install-server.sh](../../../install-server.sh):

```bash
curl --proto '=https' --tlsv1.2 -fL -o install-setupvibe-server.sh https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install-server.sh
sh install-setupvibe-server.sh
```

Default binary destination:

- Regular user: `~/.local/bin/setupvibe` (run `export PATH="$HOME/.local/bin:$PATH"` in the current session if the folder is not on `PATH` yet).
- Root account: `/usr/local/bin/setupvibe`.
- Custom folder: set `SETUPVIBE_INSTALL_DIR=/desired/path`.

## Windows and WSL host

In PowerShell on Windows 11 client x64 (build 22621 or later), use [install.ps1](../../../install.ps1):

```powershell
$source = 'https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1'
$file = Join-Path $PWD 'install-setupvibe.ps1'
Invoke-WebRequest -Uri $source -OutFile $file
$env:SETUPVIBE_INSTALL_DRY_RUN = '1'; & $file; Remove-Item Env:SETUPVIBE_INSTALL_DRY_RUN
& $file
```

The installer writes `setupvibe.exe` to `%LOCALAPPDATA%\Programs\SetupVibe` and adds that folder to the user `PATH`. Open a new PowerShell session to run `setupvibe` directly, or call it by full path. Windows Server, 32-bit Windows and Windows on ARM are refused with exit code 11.

## Channel and pinned version

The installer reads `version.json` on the `v2` branch to resolve the version for each channel (`stable` or `beta`).

```bash
SETUPVIBE_CHANNEL=beta sh install-setupvibe.sh
SETUPVIBE_VERSION=2.0.0-dev.102 sh install-setupvibe.sh
```

In PowerShell:

```powershell
$env:SETUPVIBE_CHANNEL = 'beta'; & $file
$env:SETUPVIBE_VERSION = '2.0.0-dev.102'; & $file
```

To see how channels and versions work, read [Channels and versions](../concepts/channels-and-versions.md).

## SHA-256 and cosign verification

Both installers verify binary integrity before writing to the target path:

1. They download the binary and `SHA256SUMS` from the same release and compare the SHA-256 digest.
2. When `cosign` is installed on the machine, they also verify `SHA256SUMS.sigstore.json` (keyless Sigstore signature issued by `.github/workflows/v2.yml` for the exact tag, available since `v2.0.0-dev.13`). If the bundle is missing on a signed tag, the installer fails instead of falling back silently to an unsigned checksum.

## Check the installed version

```bash
setupvibe --version
setupvibe --help
```

`setupvibe --version` prints `setupvibe <version>`. To inspect a specific edition without changing the machine, run `setupvibe <edition> system`.

## Manual download

If you cannot run the script, download the binary for your platform (`setupvibe-linux-x64`, `setupvibe-linux-arm64`, `setupvibe-darwin-x64`, `setupvibe-darwin-arm64` or `setupvibe-windows-x64.exe`) and `SHA256SUMS` from [SetupVibe releases](https://github.com/promovaweb/setupvibe/releases). Verify the hash with `sha256sum`, `shasum -a 256` or `Get-FileHash -Algorithm SHA256`, copy the binary to the destination and run `chmod 0755` on Unix.

Back to [Getting started](README.md) or to the [documentation home](../README.md).
