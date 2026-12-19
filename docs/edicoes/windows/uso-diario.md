# Uso diário da edição Windows

Este guia cobre a manutenção no Windows 11: atualizar o executável, verificar e reparar o sistema, entender os limites de `update` e `remove`, exportar preferências e resolver problemas comuns.

## Atualizar o binário e as ferramentas

Use `upgrade` para atualizar o executável `setupvibe.exe`:

```powershell
setupvibe windows upgrade --check
setupvibe windows upgrade
```

`update` ainda não existe para o catálogo do Windows: ele sai com exit code 11 e indica o provedor de cada item (WinGet, Chocolatey, capability do Windows ou npm). Atualize os pacotes diretamente pelo provedor indicado e confirme o resultado com `setupvibe windows check`. Referência: [`upgrade`](../../../platforms/windows/docs/cli.md#bin-upgrade), [`update`](../../../platforms/windows/docs/cli.md#bin-update).

## Verificar o ambiente e reparar o Windows

O `doctor` inspeciona executáveis, WinGet, ambiente e Tailscale. Com `--fix`, aplica os reparos do kit; com `--repair-windows`, executa DISM e SFC em uma sessão elevada para corrigir o repositório de componentes do Windows.

```powershell
setupvibe windows doctor
setupvibe windows doctor --fix --allow-elevation
setupvibe windows doctor --repair-windows --dry-run
setupvibe windows check
setupvibe windows report --output setupvibe-report.md
```

Referência: [`doctor`](../../../platforms/windows/docs/cli.md#bin-doctor), [`check`](../../../platforms/windows/docs/cli.md#bin-check), [`report`](../../../platforms/windows/docs/cli.md#bin-report).

## Remover itens ou o próprio SetupVibe

Assim como `update`, `remove` ainda não existe para o catálogo do Windows e sai com exit code 11 indicando o provedor de origem (WinGet, Chocolatey ou npm). Para remover o próprio binário e os arquivos de estado do SetupVibe, revise primeiro o plano de `self uninstall`:

```powershell
setupvibe windows self uninstall --dry-run
```

Referência: [`remove`](../../../platforms/windows/docs/cli.md#bin-remove), [`self uninstall`](../../../platforms/windows/docs/cli.md#bin-self-uninstall).

## Backup e migração

### Exportar e importar preferências

```powershell
setupvibe windows config export > setupvibe-windows-backup.json
setupvibe windows config import setupvibe-windows-backup.json --dry-run
```

Referência: [`config export`](../../../platforms/windows/docs/cli.md#bin-config-export), [`config import`](../../../platforms/windows/docs/cli.md#bin-config-import).

### Migrar do SetupVibe 1

Se o computador usou `desktop.ps1` do SetupVibe 1, consulte o plano com `migrate --dry-run` e leia o guia de migração:

```powershell
setupvibe windows migrate --dry-run
```

Referência: [`migrate`](../../../platforms/windows/docs/cli.md#bin-migrate), [guia de migração](../../../platforms/windows/docs/migration.md).

## Problemas comuns

| Sintoma | Comando que confirma | Correção |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) | `setupvibe windows system` | O sistema é Windows Server, 32 bits, ARM ou build anterior à 22621. A edição exige Windows 11 cliente x64 22621+. |
| Exit code 11 em `update` ou `remove` | `setupvibe windows show <item>` | A operação ainda não existe no catálogo do Windows. Use o provedor indicado na mensagem (WinGet, Chocolatey ou npm) e confira com `setupvibe windows check`. |
| Exit code 13 | `setupvibe windows doctor` | A etapa precisa de administrador. Abra um PowerShell elevado na mesma conta e repita com `--allow-elevation`. |
| Exit code 20 | `setupvibe windows doctor` | O Windows pede reinício pendente. Reinicie a máquina e rode o command de novo na mesma conta. |
| `setupvibe` não encontrado após `install.ps1` | `$env:PATH -split ';'` | Abra uma nova janela do PowerShell para recarregar o `PATH` do usuário ou rode `%LOCALAPPDATA%\Programs\SetupVibe\setupvibe.exe`. |

Mais sintomas em [problemas e correções](../../../platforms/windows/docs/troubleshooting.md) e todos os códigos em [exit codes](../../../platforms/windows/docs/exit-codes.md).

Voltar para [Edição Windows](README.md) ou para a [documentação principal](../../README.md).
