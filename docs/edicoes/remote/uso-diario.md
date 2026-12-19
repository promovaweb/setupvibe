# Uso diário da edição Remote

Este guia cobre a manutenção contínua de uma máquina Remote: atualizar o binário e as ferramentas, conferir o ambiente, remover itens, exportar configurações, migrar do SetupVibe 1 e resolver problemas comuns.

## Atualizar o binário e as ferramentas

O SetupVibe separa a atualização do próprio executável (`upgrade`) da atualização das ferramentas fixadas no catálogo (`update`):

```bash
setupvibe remote upgrade --check
setupvibe remote upgrade
setupvibe remote update --dry-run
setupvibe remote update
```

`upgrade` baixa a nova release, confere SHA-256 e assinatura Sigstore e substitui o binário. Em seguida, `update` alinha as ferramentas instaladas às versões fixadas da nova release. Referência: [`upgrade`](../../../remote/docs/cli.md#upgrade), [`update`](../../../remote/docs/cli.md#update).

## Verificar o ambiente

Use `doctor` para diagnosticar runtime, shell, `mise`, serviço e Tailscale; use `check` para validar versões dos itens instalados e `show` para consultar caminhos, dependências e links de um item.

```bash
setupvibe remote doctor
setupvibe remote check
setupvibe remote check node php
setupvibe remote show node
setupvibe remote report --output setupvibe-report.md
```

Referência: [`doctor`](../../../remote/docs/cli.md#doctor), [`check`](../../../remote/docs/cli.md#check), [`show`](../../../remote/docs/cli.md#show), [`report`](../../../remote/docs/cli.md#report).

## Remover itens, blocos de shell ou o próprio SetupVibe

Sempre rode `--dry-run` antes de remover para conferir o que sai e se há dependentes:

```bash
setupvibe remote remove node --dry-run
setupvibe remote remove node
setupvibe remote shell remove --dry-run
setupvibe remote self uninstall --dry-run
```

`shell remove` retira apenas os blocos gerenciados pelo SetupVibe sem apagar suas configurações fora do bloco. `self uninstall` mostra o plano de remoção do binário e dos arquivos de estado. Referência: [`remove`](../../../remote/docs/cli.md#remove), [`shell remove`](../../../remote/docs/cli.md#shell-remove), [`self uninstall`](../../../remote/docs/cli.md#self-uninstall).

## Backup e migração

### Exportar e importar preferências

Exporte `settings.json` e a seleção para replicar em outra VPS (o cofre de credenciais cifrado não sai em texto puro):

```bash
setupvibe remote config export > setupvibe-backup.json
setupvibe remote config import setupvibe-backup.json --dry-run
```

Os arquivos originais de shell antes da primeira alteração ficam preservados em `~/.setupvibe/backups/`. Referência: [`config export`](../../../remote/docs/cli.md#config-export), [`config import`](../../../remote/docs/cli.md#config-import).

### Migrar do SetupVibe 1

Se a máquina tinha o SetupVibe 1 instalado, confira o plano de conversão com `migrate --dry-run` antes de aplicar:

```bash
setupvibe remote migrate --dry-run
setupvibe remote migrate
```

Referência: [`migrate`](../../../remote/docs/cli.md#migrate), [guia de migração](../../../remote/docs/migration.md).

## Problemas comuns

| Sintoma | Comando que confirma | Correção |
| --- | --- | --- |
| Exit code 11 (`UNSUPPORTED_SYSTEM`) no `init` ou `auto` | `setupvibe remote system` | Confirme que o sistema é Debian 12+ ou Ubuntu 24.04+ sem sessão gráfica. Em Linux com tela, use `setupvibe linux`. |
| Exit code 12 (`ROOT`) | `id -u` | Você rodou como root um command que não é `remote init`. Entre na conta de trabalho (por exemplo `su - dev` ou novo SSH). |
| Exit code 15 (`EDITION_REQUIRED`) | `setupvibe edition` | Nenhuma edição salva. Rode `setupvibe edition set remote` ou passe o prefixo `remote`. |
| `setupvibe` não encontrado no shell | `echo "$PATH"` | Inclua `~/.local/bin` no `PATH` (`export PATH="$HOME/.local/bin:$PATH"`) ou rode `setupvibe remote shell apply`. |
| `doctor` aponta tailnet pendente ou offline | `setupvibe remote tailscale status` | Rode `setupvibe remote tailscale login` em um terminal SSH com TTY e aprove o dispositivo no painel do Tailscale. |
| `install` ou `update` falha com exit code 3 | `setupvibe remote doctor` | O `init` ainda não preparou a conta ou o `mise` falta. Rode `setupvibe remote init`. |

Mais sintomas em [problemas e correções](../../../remote/docs/troubleshooting.md) e todos os códigos em [exit codes](../../../remote/docs/exit-codes.md).

Voltar para [Edição Remote](README.md) ou para a [documentação principal](../../README.md).
