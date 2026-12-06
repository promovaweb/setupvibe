# SetupVibe 1 no Windows

No SetupVibe 1, o Windows era atendido pelo `desktop.ps1` (Windows Edition
Beta). No SetupVibe 2, a edição `windows` prepara um kit nativo menor e
gerencia o WSL pelo módulo WSL. Este guia mostra o que muda e como passar de
um para o outro.

## O que muda

| SetupVibe 1 (`desktop.ps1`) | SetupVibe 2 (`windows`) |
| --- | --- |
| utilitários do Windows, Python 3.14, Node.js 24 LTS, Claude Code, Codex CLI e Antigravity CLI | PowerShell, OpenSSH Client, Git, Node.js LTS, TypeScript e Tailscale, mais CLIs Promovaweb opcionais |
| Python e Node.js baixados de `python.org` e `nodejs.org` | Git, Node.js e Tailscale pelo WinGet ou, sem ele, pelo Chocolatey |
| OpenSSH pelo MSI assinado do `PowerShell/Win32-OpenSSH` | OpenSSH pela capability `OpenSSH.Client` do Windows |
| WSL configurado no `.wslconfig` pelo script | WSL pelo módulo WSL e pela edição `wsl` |
| `-Uninstall` remove o que o script instalou | `remove` e `update` recusam; cada item sai pelo provedor de origem |
| estado em `%ProgramData%\SetupVibe\` | estado em `~/.setupvibe/` |

## Antes de migrar

Confira o que o SetupVibe 2 encontra:

```powershell
{{bin}} system
{{bin}} migrate --dry-run
{{bin}} doctor
```

O `migrate` procura os arquivos de estado do `desktop.ps1` em
`%ProgramData%\SetupVibe\` (`wsl-feature-state.json`,
`wsl-firewall-inbound.txt`, `openssh-firewall-state.json`,
`windows-runtime-paths.json`, `windows-ai-cli-paths.json`,
`windows-package-paths.json`) e em `~/.setupvibe/windows-utilities.json`, e
os lista em `data.v1.windowsState`.

## Migrar

```powershell
{{bin}} migrate
{{bin}} init --allow-elevation
{{bin}} check
```

O `migrate` grava `migratedFromV1` em `config.json`. Os arquivos do
`desktop.ps1` ficam onde estão: o SetupVibe 2 não converte esse estado. O
`init` sonda as unidades do kit e adota o que já passa na conferência, como o
Git e um Node.js LTS instalados antes; o que já existia entra em
`selection.json` com `adopted`.

## Remover o SetupVibe 1

Para remover o que o `desktop.ps1` instalou, use o modo de remoção do próprio
script, num PowerShell elevado:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\desktop.ps1 -Uninstall
```

Ele restaura o estado anterior do WSL e do firewall do OpenSSH e preserva os
dados das distros, as credenciais dos CLIs de IA e os logs. Rode
`{{bin}} doctor` depois: uma unidade que dependia de algo removido volta a
ficar pendente e o `init` repara.

O `--remove-legacy` do `migrate` trata duplicatas do SetupVibe 1 no Linux
(`go`, `rbenv`, `npm-global`, `nodesource`) e não remove nada do
`desktop.ps1`.

## Edição salva

Uma versão anterior do SetupVibe 2 tinha a edição `desktop`. Ela não existe
mais: um `edition.json` com `desktop` vale como nenhuma edição salva, e no
Windows os commands sem prefixo usam a edição `windows`. Para gravar a escolha:

```powershell
setupvibe edition set windows
```

As distros do WSL ficam com a edição `wsl`, usada pelo módulo WSL.

## Limites

Esta passagem só se confirma num Windows 11 real: a adoção dos executáveis
instalados pelo `desktop.ps1`, a capability do OpenSSH ao lado do MSI antigo,
o WinGet, o UAC e o WSL real.
