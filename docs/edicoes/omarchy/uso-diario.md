# Uso diário da edição Omarchy

Este guia cobre a manutenção contínua na Omarchy: atualizar o binário, os itens e o pack da Promovaweb, verificar links do `mise` isolado, gerenciar VMs Debian no QEMU, remover componentes e resolver problemas comuns.

## Atualizar o binário, os itens e o pack

```bash
setupvibe omarchy upgrade --check
setupvibe omarchy upgrade
setupvibe omarchy update --dry-run
setupvibe omarchy update
setupvibe omarchy pack update promovaweb --dry-run
```

`upgrade` atualiza o executável `setupvibe`, `update` alinha os itens às versões fixadas e `pack update` atualiza os componentes do pack da Promovaweb. Referência: [`upgrade`](../../../omarchy/docs/cli.md#bin-upgrade), [`update`](../../../omarchy/docs/cli.md#bin-update), [`pack update`](../../../omarchy/docs/cli.md#bin-pack-update).

## Verificar o ambiente

```bash
setupvibe omarchy doctor
setupvibe omarchy check
setupvibe omarchy show php
setupvibe omarchy qemu vm list
setupvibe omarchy report --output setupvibe-report.md
```

Referência: [`doctor`](../../../omarchy/docs/cli.md#bin-doctor), [`check`](../../../omarchy/docs/cli.md#bin-check), [`show`](../../../omarchy/docs/cli.md#bin-show), [`qemu vm list`](../../../omarchy/docs/cli.md#bin-qemu-vm-list), [`report`](../../../omarchy/docs/cli.md#bin-report).

## Remover itens, pack, VMs ou o SetupVibe

Sempre rode `--dry-run` antes de remover:

```bash
setupvibe omarchy remove php --dry-run
setupvibe omarchy pack remove promovaweb --dry-run
setupvibe omarchy qemu vm stop dev
setupvibe omarchy qemu vm remove dev --confirm dev --dry-run
setupvibe omarchy shell remove --dry-run
setupvibe omarchy self uninstall --dry-run
```

`pack remove` restaura os backups originais criados com `--backup-existing`. `qemu vm remove` preserva o disco da VM, a menos que você informe `--delete-disk`. Referência: [`remove`](../../../omarchy/docs/cli.md#bin-remove), [`pack remove`](../../../omarchy/docs/cli.md#bin-pack-remove), [`qemu vm remove`](../../../omarchy/docs/cli.md#bin-qemu-vm-remove), [`shell remove`](../../../omarchy/docs/cli.md#bin-shell-remove), [`self uninstall`](../../../omarchy/docs/cli.md#bin-self-uninstall).

## Backup e migração

### Exportar e importar preferências

```bash
setupvibe omarchy config export > setupvibe-omarchy-backup.json
setupvibe omarchy config import setupvibe-omarchy-backup.json --dry-run
```

Ao aplicar o pack sobre arquivos existentes, passe `--backup-existing` em `pack install` para guardar os originais antes da troca. A edição Omarchy não possui comando `migrate`; consulte [migração](../../../omarchy/docs/migration.md). Referência: [`config export`](../../../omarchy/docs/cli.md#bin-config-export), [`config import`](../../../omarchy/docs/cli.md#bin-config-import).

## Problemas comuns

| Sintoma | Comando que confirma | Correção |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) | `setupvibe omarchy system` | O sistema não tem `/usr/share/omarchy` ou não é x64. Em Arch puro, use `setupvibe linux`. |
| Exit code 12 (`ROOT`) | `id -u` | Você rodou como root. Execute na sua conta comum. |
| `qemu doctor` acusa KVM ausente ou sem acesso | `setupvibe omarchy qemu doctor` | Habilite virtualização no firmware e confira a permissão da sua conta em `/dev/kvm`. |
| Conflito de arquivos em `pack install` | `setupvibe omarchy pack install promovaweb --dry-run` | Revise os arquivos no plano e rode com `--backup-existing` para preservar os originais. |
| O PHP do sistema responde no lugar do PHP do SetupVibe | `which php` | Confirme `omarchy.exposePhp` em `config get omarchy.exposePhp` e rode `setupvibe omarchy install php`. Para manter o PHP do sistema, use `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php -- php`. |
| `doctor` acusa `omarchy-path-<id>` ou binário não encontrado | `setupvibe omarchy doctor` | Rode `setupvibe omarchy install <id>` para recriar o link em `~/.local/bin` e confira se `shell apply` foi aplicado. |

Mais sintomas em [problemas e correções](../../../omarchy/docs/troubleshooting.md) e todos os códigos em [exit codes](../../../omarchy/docs/exit-codes.md).

Voltar para [Edição Omarchy](README.md) ou para a [documentação principal](../../README.md).
