# Uso diário da edição Linux

Este guia cobre a rotina de manutenção na estação Linux: atualizar binário e ferramentas, verificar o ambiente, remover itens, exportar preferências, migrar do SetupVibe 1 e resolver problemas comuns.

## Atualizar o binário e as ferramentas

```bash
setupvibe linux upgrade --check
setupvibe linux upgrade
setupvibe linux update --dry-run
setupvibe linux update
```

`upgrade` substitui o executável após validar SHA-256 e assinatura Sigstore; `update` atualiza os itens instalados para as versões fixadas da nova release. Referência: [`upgrade`](../../../linux/docs/cli.md#bin-upgrade), [`update`](../../../linux/docs/cli.md#bin-update).

## Verificar o ambiente

```bash
setupvibe linux doctor
setupvibe linux check
setupvibe linux show node
setupvibe linux report --output setupvibe-report.md
```

Referência: [`doctor`](../../../linux/docs/cli.md#bin-doctor), [`check`](../../../linux/docs/cli.md#bin-check), [`show`](../../../linux/docs/cli.md#bin-show), [`report`](../../../linux/docs/cli.md#bin-report).

## Remover itens, segurança, shell ou o SetupVibe

Sempre rode `--dry-run` antes de remover:

```bash
setupvibe linux remove node --dry-run
setupvibe linux security remove --dry-run
setupvibe linux shell remove --dry-run
setupvibe linux self uninstall --dry-run
```

`security remove` desfaz as regras aplicadas a partir do estado salvo antes de `security apply`. Referência: [`remove`](../../../linux/docs/cli.md#bin-remove), [`security remove`](../../../linux/docs/cli.md#bin-security-remove), [`shell remove`](../../../linux/docs/cli.md#bin-shell-remove), [`self uninstall`](../../../linux/docs/cli.md#bin-self-uninstall).

## Backup e migração

### Exportar e importar preferências

```bash
setupvibe linux config export > setupvibe-linux-backup.json
setupvibe linux config import setupvibe-linux-backup.json --dry-run
```

Os arquivos originais de shell antes da primeira alteração ficam em `~/.setupvibe/backups/`. Referência: [`config export`](../../../linux/docs/cli.md#bin-config-export), [`config import`](../../../linux/docs/cli.md#bin-config-import).

### Migrar do SetupVibe 1

Se a estação usava o `desktop.sh` do SetupVibe 1, revise o plano com `migrate --dry-run` antes de aplicar:

```bash
setupvibe linux migrate --dry-run
setupvibe linux migrate
```

Referência: [`migrate`](../../../linux/docs/cli.md#bin-migrate), [guia de migração](../../../linux/docs/migration.md).

## Problemas comuns

| Sintoma | Comando que confirma | Correção |
| --- | --- | --- |
| Exit code 11 no macOS, Windows, WSL ou Omarchy | `setupvibe linux system` | Use a edição do sistema: `setupvibe macos`, `setupvibe windows`, `setupvibe remote` (no WSL) ou `setupvibe omarchy`. |
| Exit code 11 em servidor Linux sem tela | `setupvibe linux system` | Use `setupvibe remote` (desenvolvimento por SSH) ou `setupvibe server` (aplicações e Docker Swarm). |
| Exit code 12 (`ROOT`) | `id -u` | Você rodou como root. Use sua conta comum. |
| Exit code 15 (`EDITION_REQUIRED`) | `setupvibe edition` | Salve a edição com `setupvibe edition set linux` ou passe o prefixo `linux`. |
| `install` ou `update` sai com exit code 3 | `setupvibe linux doctor` | O `init` ainda não preparou o `mise`. Rode `setupvibe linux init`. |

Mais sintomas em [problemas e correções](../../../linux/docs/troubleshooting.md) e todos os códigos em [exit codes](../../../linux/docs/exit-codes.md).

Voltar para [Edição Linux](README.md) ou para a [documentação principal](../../README.md).
