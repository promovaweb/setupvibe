# .NET SDK

<!-- setupvibe:catalog:start -->

**.NET SDK**: .NET SDK for C# and F#, LTS line.

| Edition | Version | Policy | Selection | Profiles |
| --- | --- | --- | --- | --- |
| `remote` | `10.0.405` | `exact` | optional | - |
| `macos` | `10.0.405` | `exact` | optional | - |
| `windows` | `10.0.405` | `repository` | optional | - |
| `omarchy` | `10.0.405` | `exact` | optional | - |
| `linux` | `10.0.405` | `exact` | optional | - |
| `server` | `10.0.405` | `exact` | optional | - |

| System | Method | Package, tool or source | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | yes |
| `debian` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | yes |
| `mint` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | yes |
| `zorin` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | yes |
| `arch` | `mise` | `dotnet@10.0.405` · sys: `icu` | - | yes |
| `omarchy` | `mise` | `dotnet@10.0.405` | - | no |
| `bluefin` | `mise` | `dotnet@10.0.405` | - | no |
| `macos` | `mise` | `dotnet@10.0.405` | - | no |
| `windows` | `winget` | `Microsoft.DotNet.SDK.10` | - | no |
| `wsl` | `mise` | `dotnet@10.0.405` · sys: `libicu-dev` | - | yes |

- **Dependencies:** None.
- **Verify:** (`remote`, `macos`, `linux`, `server`) `dotnet --version` (expected output: `10.0.405`); (`windows`) `dotnet --version` (expected output: `10.0.`); (`omarchy`) `"$HOME/.setupvibe/omarchy/mise/dotnet-root/dotnet" --version` (expected output: `10.0.405`)
- **Kits:** None.
- **Official links:** [Official website](https://dotnet.microsoft.com/), [Official documentation](https://learn.microsoft.com/dotnet/)

<!-- setupvibe:catalog:end -->

## What it is

The .NET SDK provides the compiler, runtime and `dotnet` CLI for building, testing and publishing C# and F# applications. It is an optional item in SetupVibe on the `10.0.405` LTS line, available across development and server editions.

## How SetupVibe installs it

The .NET SDK has no catalog dependencies and installs according to the operating system:

- On **Ubuntu, Debian, Mint, Zorin and WSL** (`linux`, `remote`, `server`): installs the native `libicu-dev` package via APT (with `sudo`), then runs `mise use --global --yes dotnet@10.0.405` with `MISE_LOCKFILE=false`.
- On **Arch Linux** (`linux`, `server`): installs `icu` via `pacman` (with `sudo`), then runs `mise use --global --yes dotnet@10.0.405`.
- On **Bluefin** and **macOS** (`linux`, `macos`): runs `mise use --global --yes dotnet@10.0.405` without `sudo`.
- On **Omarchy** (`omarchy`): runs `mise install --yes dotnet@10.0.405` inside `MISE_DATA_DIR=~/.setupvibe/omarchy/mise`, without `sudo`.
- On **Windows** (`windows`): installs `Microsoft.DotNet.SDK.10` through WinGet (or Chocolatey as fallback), requiring `--allow-elevation`.

The `verify` check runs `dotnet --version` expecting `10.0.405` (on Windows it expects the `10.0.` prefix; on Omarchy it checks `"$HOME/.setupvibe/omarchy/mise/dotnet-root/dotnet" --version`). On a second run, SetupVibe skips installation if `verify` already passes.

```bash
setupvibe linux install dotnet --dry-run
```

## Where the files go

- **`linux`, `remote`, `macos` and `server`:** SDK in `~/.local/share/mise/installs/dotnet/10.0.405/` and shim at `~/.local/share/mise/shims/dotnet`.
- **`omarchy`:** isolated installation at `~/.setupvibe/omarchy/mise/dotnet-root/dotnet`.
- **`windows`:** `C:\Program Files\dotnet\dotnet.exe`.
- **NuGet package cache (all systems):** `~/.nuget/packages/` (or `%UserProfile%\.nuget\packages\` on Windows).

## Practical guide

Check the active .NET SDK version and installed runtimes:

```bash
dotnet --version
dotnet --info
```

Create a new C# console project:

```bash
dotnet new console -n MyApp
```

Build and run the project:

```bash
cd MyApp
dotnet run
```

Run tests for a project or solution:

```bash
dotnet test
```

## Configuration

NuGet feed settings live in `~/.nuget/NuGet/NuGet.Config` and per-project SDK versions can be pinned in `global.json`. SetupVibe does not write these files. To change the global version managed by `mise`, use `setupvibe <edition> languages set dotnet <version>`.

## Remove

On `linux`, `remote`, `macos` and `server`, `remove` runs `mise unuse --global --yes dotnet` (native `libicu-dev`/`icu` packages stay on the system). On Omarchy, it uninstalls `dotnet@10.0.405` from `~/.setupvibe/omarchy/mise`. On Windows, `remove` exits with code 11 pointing to the origin provider (`winget uninstall --exact --id Microsoft.DotNet.SDK.10`).

```bash
setupvibe linux remove dotnet --dry-run
```

## Common problems

- **`Couldn't find a valid ICU package installed on the system` on Linux:** the ICU library is missing or was removed. Install `libicu-dev` (Debian/Ubuntu) or `icu` (Arch), or run `setupvibe linux install dotnet --force`.
- **On Omarchy, `dotnet` is not directly on `PATH`:** .NET lives in the isolated directory `~/.setupvibe/omarchy/mise/dotnet-root/dotnet`. Run it by full path or with `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec -- dotnet --version`.

## Links

- [Official website](https://dotnet.microsoft.com/)
- [Official documentation](https://learn.microsoft.com/dotnet/)
- Concepts: [mise](../../concepts/mise.md), [Install methods](../../concepts/install-methods.md)
- Command reference: [Linux CLI (`install`)](../../../../linux/docs/en/cli.md#bin-install), [Windows CLI](../../../../platforms/windows/docs/en/cli.md)

Back to [Languages](README.md) or to the [main documentation](../../README.md).
