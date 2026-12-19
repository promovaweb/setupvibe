# .NET SDK

<!-- setupvibe:catalog:start -->

**.NET SDK**: SDK do .NET para C# e F#, linha LTS.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `10.0.405` | `exact` | opcional | - |
| `macos` | `10.0.405` | `exact` | opcional | - |
| `windows` | `10.0.405` | `repository` | opcional | - |
| `omarchy` | `10.0.405` | `exact` | opcional | - |
| `linux` | `10.0.405` | `exact` | opcional | - |
| `server` | `10.0.405` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | sim |
| `debian` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | sim |
| `mint` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | sim |
| `zorin` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | sim |
| `arch` | `mise` | `dotnet@10.0.405` · sys: `icu` | - | sim |
| `omarchy` | `mise` | `dotnet@10.0.405` | - | não |
| `bluefin` | `mise` | `dotnet@10.0.405` | - | não |
| `macos` | `mise` | `dotnet@10.0.405` | - | não |
| `windows` | `winget` | `Microsoft.DotNet.SDK.10` | - | não |
| `wsl` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `dotnet --version` (saída esperada: `10.0.405`); (`windows`) `dotnet --version` (saída esperada: `10.0.`); (`omarchy`) `"$HOME/.setupvibe/omarchy/mise/dotnet-root/dotnet" --version` (saída esperada: `10.0.405`)
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://dotnet.microsoft.com/), [Documentação oficial](https://learn.microsoft.com/dotnet/)

<!-- setupvibe:catalog:end -->

## O que é

O .NET SDK fornece o compilador, o runtime e a CLI `dotnet` para desenvolver, testar e publicar aplicações em C# e F#. Ele é um item opcional no SetupVibe na linha LTS `10.0.405`, disponível em todas as edições de desenvolvimento e servidor.

## Como o SetupVibe instala

O .NET SDK não tem dependências de outros itens do catálogo e é instalado conforme o sistema operacional:

- Em **Ubuntu, Debian, Mint, Zorin e WSL** (`linux`, `remote`, `server`): instala primeiro o pacote nativo `libicu-dev` via APT (com `sudo`) e depois roda `mise use --global --yes dotnet@10.0.405` com `MISE_LOCKFILE=false`.
- Em **Arch Linux** (`linux`, `server`): instala primeiro `icu` via `pacman` (com `sudo`) e depois roda `mise use --global --yes dotnet@10.0.405`.
- No **Bluefin** e no **macOS** (`linux`, `macos`): roda `mise use --global --yes dotnet@10.0.405` sem `sudo`.
- Na **Omarchy** (`omarchy`): roda `mise install --yes dotnet@10.0.405` no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise`, sem `sudo`.
- No **Windows** (`windows`): instala `Microsoft.DotNet.SDK.10` pelo WinGet (ou Chocolatey como alternativa), exigindo `--allow-elevation`.

O `verify` executa `dotnet --version` esperando `10.0.405` (no Windows espera o prefixo `10.0.`; na Omarchy verifica `"$HOME/.setupvibe/omarchy/mise/dotnet-root/dotnet" --version`). Numa segunda execução, se o `verify` já passar, o SetupVibe pula a instalação.

```bash
setupvibe linux install dotnet --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote`, `macos` e `server`:** SDK em `~/.local/share/mise/installs/dotnet/10.0.405/` e shim em `~/.local/share/mise/shims/dotnet`.
- **`omarchy`:** instalação isolada em `~/.setupvibe/omarchy/mise/dotnet-root/dotnet`.
- **`windows`:** `C:\Program Files\dotnet\dotnet.exe`.
- **Cache de pacotes NuGet (todos os sistemas):** `~/.nuget/packages/` (ou `%UserProfile%\.nuget\packages\` no Windows).

## Guia prático

Confira a versão ativa do .NET SDK e os runtimes instalados:

```bash
dotnet --version
dotnet --info
```

Crie um novo projeto console em C#:

```bash
dotnet new console -n MinhaApp
```

Compile e execute o projeto:

```bash
cd MinhaApp
dotnet run
```

Execute os testes de uma solução ou projeto:

```bash
dotnet test
```

## Configuração

Configurações de fontes NuGet ficam em `~/.nuget/NuGet/NuGet.Config` e versões por projeto podem ser fixadas em `global.json`. O SetupVibe não grava esses arquivos. Para trocar a versão global pelo `mise`, use `setupvibe <edição> languages set dotnet <versão>`.

## Remover

Em `linux`, `remote`, `macos` e `server`, o `remove` executa `mise unuse --global --yes dotnet` (os pacotes nativos `libicu-dev`/`icu` permanecem no sistema). Na Omarchy, remove `dotnet@10.0.405` de `~/.setupvibe/omarchy/mise`. No Windows, `remove` sai com código 11 indicando o provedor de origem (`winget uninstall --exact --id Microsoft.DotNet.SDK.10`).

```bash
setupvibe linux remove dotnet --dry-run
```

## Problemas comuns

- **Erro `Couldn't find a valid ICU package installed on the system` no Linux:** a biblioteca ICU não está instalada ou foi removida. Instale `libicu-dev` (Debian/Ubuntu) ou `icu` (Arch) ou rode `setupvibe linux install dotnet --force`.
- **Na Omarchy, `dotnet` não está no `PATH` diretamente:** o .NET fica isolado em `~/.setupvibe/omarchy/mise/dotnet-root/dotnet`. Invoque pelo caminho completo ou com `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec -- dotnet --version`.

## Links

- [Site oficial](https://dotnet.microsoft.com/)
- [Documentação oficial](https://learn.microsoft.com/dotnet/)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install), [Windows CLI](../../../platforms/windows/docs/cli.md)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
