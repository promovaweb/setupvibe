# Uso diário da edição macOS

Este guia cobre a rotina de manutenção no Mac: atualizar o binário e as ferramentas, verificar o ambiente, remover itens, exportar preferências, migrar do SetupVibe 1 e resolver problemas comuns.

## Atualizar o binário e as ferramentas

```bash
setupvibe macos upgrade --check
setupvibe macos upgrade
setupvibe macos update --dry-run
setupvibe macos update
```

`upgrade` verifica e substitui o binário `setupvibe`. Em seguida, `update` alinha as ferramentas instaladas às versões fixadas da nova release. Referência: [`upgrade`](../../../platforms/macos/docs/cli.md#bin-upgrade), [`update`](../../../platforms/macos/docs/cli.md#bin-update).

## Verificar o ambiente

```bash
setupvibe macos doctor
setupvibe macos doctor --fix --allow-elevation
setupvibe macos check
setupvibe macos show go
setupvibe macos report --output setupvibe-report.md
```

Referência: [`doctor`](../../../platforms/macos/docs/cli.md#bin-doctor), [`check`](../../../platforms/macos/docs/cli.md#bin-check), [`show`](../../../platforms/macos/docs/cli.md#bin-show), [`report`](../../../platforms/macos/docs/cli.md#bin-report).

## Remover itens, blocos de shell ou o SetupVibe

Sempre rode `--dry-run` antes de remover:

```bash
setupvibe macos remove go --dry-run
setupvibe macos remove go
setupvibe macos shell remove --dry-run
setupvibe macos self uninstall --dry-run
```

`shell remove` retira apenas os blocos gerenciados pelo SetupVibe em `.zshenv` e `.zshrc`. Referência: [`remove`](../../../platforms/macos/docs/cli.md#bin-remove), [`shell remove`](../../../platforms/macos/docs/cli.md#bin-shell-remove), [`self uninstall`](../../../platforms/macos/docs/cli.md#bin-self-uninstall).

## Backup e migração

### Exportar e importar preferências

```bash
setupvibe macos config export > setupvibe-macos-backup.json
setupvibe macos config import setupvibe-macos-backup.json --dry-run
```

Os arquivos originais de shell antes da primeira alteração ficam salvos em `~/.setupvibe/backups/`. Referência: [`config export`](../../../platforms/macos/docs/cli.md#bin-config-export), [`config import`](../../../platforms/macos/docs/cli.md#bin-config-import).

### Migrar do SetupVibe 1

Se o Mac usava o SetupVibe 1 (`desktop.sh`), revise o plano com `migrate --dry-run` antes de aplicar:

```bash
setupvibe macos migrate --dry-run
setupvibe macos migrate
```

Referência: [`migrate`](../../../platforms/macos/docs/cli.md#bin-migrate), [guia de migração](../../../platforms/macos/docs/migration.md).

## Problemas comuns

| Sintoma | Comando que confirma | Correção |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) | `setupvibe macos system` | O sistema não é macOS 12+. Use a edição correspondente ao sistema operacional. |
| Exit code 12 (`ROOT`) | `id -u` | Você rodou como root. Execute na sua conta comum do macOS. |
| Exit code 13 | `setupvibe macos doctor` | Uma etapa precisa de `sudo`. Repita o command com `--allow-elevation` em um terminal interativo. |
| Diálogo das Command Line Tools abriu durante o `init` | `xcode-select -p` | Conclua a instalação no diálogo gráfico e rode `setupvibe macos init --allow-elevation` novamente. |
| `setupvibe` não encontrado no Terminal | `echo "$PATH"` | Inclua `~/.local/bin` no `PATH` ou rode `setupvibe macos shell apply` e abra um novo Terminal. |

Mais sintomas em [problemas e correções](../../../platforms/macos/docs/troubleshooting.md) e todos os códigos em [exit codes](../../../platforms/macos/docs/exit-codes.md).

Voltar para [Edição macOS](README.md) ou para a [documentação principal](../../README.md).
