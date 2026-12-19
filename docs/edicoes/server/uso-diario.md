# Uso diário da edição Server

Este guia cobre a manutenção contínua de servidores preparados com a edição Server: atualizar binário e ferramentas, verificar o ambiente e o Swarm, remover componentes, exportar configurações, migrar do SetupVibe 1 e resolver problemas comuns.

## Atualizar o binário e as ferramentas

```bash
setupvibe server upgrade --check
setupvibe server upgrade
setupvibe server update --dry-run
setupvibe server update
```

`upgrade` valida SHA-256 e assinatura Sigstore antes de substituir o executável; `update` aplica as versões fixadas da nova release. Referência: [`upgrade`](../../../server/docs/cli.md#bin-upgrade), [`update`](../../../server/docs/cli.md#bin-update).

## Verificar o servidor

```bash
setupvibe server doctor
setupvibe server check
setupvibe server show docker
setupvibe server service status
setupvibe server report --output setupvibe-report.md
```

Referência: [`doctor`](../../../server/docs/cli.md#bin-doctor), [`check`](../../../server/docs/cli.md#bin-check), [`show`](../../../server/docs/cli.md#bin-show), [`service status`](../../../server/docs/cli.md#bin-service-status), [`report`](../../../server/docs/cli.md#bin-report).

## Remover itens, segurança, shell ou o SetupVibe

Sempre rode `--dry-run` antes de remover:

```bash
setupvibe server remove node --dry-run
setupvibe server security remove --dry-run
setupvibe server shell remove --dry-run
setupvibe server self uninstall --dry-run
```

`security remove` desfaz as regras usando o estado salvo antes de `security apply` e mantém os pacotes instalados. Referência: [`remove`](../../../server/docs/cli.md#bin-remove), [`security remove`](../../../server/docs/cli.md#bin-security-remove), [`shell remove`](../../../server/docs/cli.md#bin-shell-remove), [`self uninstall`](../../../server/docs/cli.md#bin-self-uninstall).

## Backup e migração

### Exportar e importar preferências

```bash
setupvibe server config export > setupvibe-server-backup.json
setupvibe server config import setupvibe-server-backup.json --dry-run
```

Os arquivos originais de shell antes da primeira alteração ficam preservados em `~/.setupvibe/backups/`. Referência: [`config export`](../../../server/docs/cli.md#bin-config-export), [`config import`](../../../server/docs/cli.md#bin-config-import).

### Migrar do SetupVibe 1

Se o servidor usava `server.sh` do SetupVibe 1, revise o plano de conversão com `migrate --dry-run` antes de aplicar:

```bash
setupvibe server migrate --dry-run
setupvibe server migrate
```

Referência: [`migrate`](../../../server/docs/cli.md#bin-migrate), [guia de migração](../../../server/docs/migration.md).

## Problemas comuns

| Sintoma | Comando que confirma | Correção |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) | `setupvibe server system` | O servidor não é Ubuntu 24.04+ ou Debian 12+ em x64 ou arm64. |
| `security apply` recusa aplicar em máquina com sessão gráfica | `setupvibe server security apply --dry-run` | Revise o plano e repita com `--confirm-security`. |
| Worker não consegue entrar no Docker Swarm | `setupvibe server swarm token worker` (no manager) | Confirme o token no manager, o endereço `--advertise-addr` e se as portas foram liberadas com `setupvibe server security apply --swarm`. |
| Exit code 20 | `setupvibe server doctor` | Há reinício pendente (por exemplo após atualização de kernel). Reinicie e repita o command, ou use `auto --reboot`. |
| `install` ou `update` falha com exit code 3 | `setupvibe server doctor` | O `init` ainda não preparou o `mise`. Rode `setupvibe server init`. |

Mais sintomas em [problemas e correções](../../../server/docs/troubleshooting.md) e todos os códigos em [exit codes](../../../server/docs/exit-codes.md).

Voltar para [Edição Server](README.md) ou para a [documentação principal](../../README.md).
