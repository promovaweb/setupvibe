# Uso diário da edição WSL

Este guia cobre a rotina no host Windows com distros Debian no WSL 2: atualizar o executável, verificar o host, iniciar, parar, exportar, importar e remover distros, além dos problemas comuns.

## Atualizar o binário e o stack interno

No host Windows, use `upgrade` para atualizar o executável `setupvibe.exe`:

```powershell
setupvibe wsl upgrade --check
setupvibe wsl upgrade
```

Dentro do Debian, a atualização das ferramentas Linux é feita pela edição Remote (`setupvibe remote upgrade` e `setupvibe remote update`), como descrito no [uso diário da Remote](../remote/uso-diario.md). Referência: [`upgrade`](../../../platforms/wsl/docs/cli.md#bin-upgrade).

## Verificar o host e as distros

```powershell
setupvibe wsl doctor
setupvibe wsl check
setupvibe wsl distro list
setupvibe wsl distro status Debian
setupvibe wsl report --output setupvibe-report.md
```

Referência: [`doctor`](../../../platforms/wsl/docs/cli.md#bin-doctor), [`check`](../../../platforms/wsl/docs/cli.md#bin-check), [`distro list`](../../../platforms/wsl/docs/cli.md#bin-distro-list), [`distro status`](../../../platforms/wsl/docs/cli.md#bin-distro-status), [`report`](../../../platforms/wsl/docs/cli.md#bin-report).

## Iniciar, parar e remover distros

A remoção de uma distro apaga todos os arquivos dela. Sempre confira o plano com `--dry-run` e repita o nome exato em `--confirm`:

```powershell
setupvibe wsl distro start Debian
setupvibe wsl distro stop Debian
setupvibe wsl distro remove DebianCopia --confirm DebianCopia --dry-run
setupvibe wsl distro remove DebianCopia --confirm DebianCopia
```

Referência: [`distro start`](../../../platforms/wsl/docs/cli.md#bin-distro-start), [`distro stop`](../../../platforms/wsl/docs/cli.md#bin-distro-stop), [`distro remove`](../../../platforms/wsl/docs/cli.md#bin-distro-remove).

## Backup e migração de distros

Use `distro export` para gerar um arquivo `.tar` de backup e `distro import` para clonar ou restaurar a distro em outro diretório ou disco:

```powershell
setupvibe wsl distro export Debian D:\backup\debian.tar
setupvibe wsl distro import DebianCopia D:\backup\debian.tar --dir D:\wsl\DebianCopia --dry-run
setupvibe wsl distro import DebianCopia D:\backup\debian.tar --dir D:\wsl\DebianCopia
```

A edição `wsl` não tem caminho de migração do SetupVibe 1 no host; veja detalhes em [migração](../../../platforms/wsl/docs/migration.md). Referência: [`distro export`](../../../platforms/wsl/docs/cli.md#bin-distro-export), [`distro import`](../../../platforms/wsl/docs/cli.md#bin-distro-import).

## Problemas comuns

| Sintoma | Comando que confirma | Correção |
| --- | --- | --- |
| Exit code 10 no `check` | `setupvibe wsl doctor` | O Windows ainda não está pronto para o WSL 2. Siga os itens listados por `doctor` e rode `setupvibe wsl init` em PowerShell elevado. |
| Exit code 7 no `init` | `setupvibe wsl doctor` | Falta permissão de administrador. Abra um PowerShell elevado na mesma conta e repita `init`. |
| Exit code 20 | `setupvibe wsl doctor` | O Windows pede reinício após habilitar o WSL 2. Reinicie e rode o mesmo command na mesma conta. |
| Exit code 2 (`USAGE`) ao rodar `auto`, `install` ou `shell` | `setupvibe wsl --help` | Esses commands pertencem ao stack Linux. Entre no Debian com `setupvibe wsl distro shell Debian` e use `setupvibe remote`. |
| Exit code 11 no `distro provision` | `setupvibe wsl distro status Debian` | O convidado não é Debian 12 ou 13 em x64 ou arm64. Crie um Debian com `setupvibe wsl distro install`. |

Mais sintomas em [problemas e correções](../../../platforms/wsl/docs/troubleshooting.md) e todos os códigos em [exit codes](../../../platforms/wsl/docs/exit-codes.md).

Voltar para [Edição WSL](README.md) ou para a [documentação principal](../../README.md).
