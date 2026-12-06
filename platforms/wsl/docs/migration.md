# SetupVibe 1 e a edição WSL

A edição WSL não tem `migrate`. Ela administra o WSL 2 e as distros a partir do host; os restos do SetupVibe 1 ficam com a edição que cuida de cada lado.

## Onde fica cada parte

| O que o SetupVibe 1 deixou | Onde | Quem migra |
| --- | --- | --- |
| utilitários, OpenSSH, Python e Node.js do `desktop.ps1` (Beta) e a base do WSL | host Windows | `setupvibe windows migrate` |
| ferramentas, shell e tmux do `desktop.sh` dentro de uma distro | Debian no WSL | `setupvibe remote migrate`, dentro da distro |
| `.wslconfig`, recursos do Windows e regras de firewall | host Windows | ficam como estão; o `init` da WSL não os altera |

## No host Windows

O `{{bin}} system` mostra a linha `SetupVibe 1` quando encontra a instalação antiga e sugere `migrate`, que não existe nesta edição. Rode a migração pela edição Windows:

```powershell
{{bin}} system --json   # data.setupvibe1 diz o que foi encontrado
setupvibe windows migrate --dry-run   # plano da migração do host
setupvibe windows migrate   # migra o host
```

Depois, volte à WSL com `setupvibe wsl` ou salve a edição com `setupvibe edition set wsl`.

## Dentro de uma distro

Uma distro preparada pelo `desktop.sh` do SetupVibe 1 continua registrada no WSL. Para trazê-la ao SetupVibe 2, instale a Remote nela pelo host e rode a migração dentro da distro:

```powershell
{{bin}} distro provision Debian --user ana --dry-run   # plano: binário Linux e Remote
{{bin}} distro provision Debian --user ana   # instala o binário e prepara a Remote
{{bin}} distro shell Debian   # entra na distro
```

Dentro da distro:

```bash
setupvibe remote migrate --dry-run   # plano da migração do Linux
setupvibe remote migrate   # migra
```

## Cópia antes de mudar

Para guardar o estado da distro antes da migração, exporte-a para um arquivo e importe a cópia se precisar voltar:

```powershell
{{bin}} distro export Debian D:\backup\debian-v1.tar   # cópia completa
{{bin}} distro import Debian-v1 D:\backup\debian-v1.tar --dir D:\WSL\Debian-v1   # restaura com outro nome
```

## Limites

A migração do host e a da distro seguem as regras das edições Windows e Remote; os detalhes estão em `setupvibe windows --skill migration` e `setupvibe remote --skill migration`. O comportamento numa máquina que já rodou o SetupVibe 1 só a máquina real confirma.
