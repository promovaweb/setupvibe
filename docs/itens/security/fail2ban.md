# fail2ban

<!-- setupvibe:catalog:start -->

**fail2ban**: Bloqueia tentativas repetidas de login no SSH.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `linux` | `distro` | `distro` | opcional | `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `fail2ban` | - | sim |
| `debian` | `native` | `fail2ban` | - | sim |
| `mint` | `native` | `fail2ban` | - | sim |
| `zorin` | `native` | `fail2ban` | - | sim |
| `arch` | `native` | `fail2ban` | - | sim |
| `bluefin` | `unsupported` | fail2ban would need rpm-ostree layering; SetupVibe never layers packages on Universal Blue images. | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `fail2ban-client ping`
- **Kits:** [Segurança](../../kits/security.md)
- **Links oficiais:** [Site oficial](https://github.com/promovaweb/setupvibe), [Documentação oficial](https://github.com/fail2ban/fail2ban)

<!-- setupvibe:catalog:end -->

## O que é

O `fail2ban` monitora logs de autenticação (como o do `sshd`) e bloqueia temporariamente no firewall endereços IP com múltiplas falhas seguidas de login. No SetupVibe, ele integra o módulo de segurança das edições `server` e `linux`.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint e Zorin (`linux`, `server`):** instalado pelo módulo de segurança compartilhado (`shared/security/plan.ts`) via `apt-get` com sudo. Logo em seguida, o SetupVibe grava `/etc/fail2ban/jail.d/setupvibe.local` habilitando a jail `sshd` com `maxretry = 5` e `bantime = 1h`, ativa o serviço com `systemctl enable --now fail2ban` e reinicia o daemon.
- **Arch Linux:** instala `fail2ban` via `pacman` com sudo; a configuração automática do módulo de segurança aplica-se à família Debian/Ubuntu.
- **Bluefin, WSL, macOS e Windows:** marcado como `unsupported`.
- **Versão, verificação e idempotência:** política `distro`. O `verify` executa `fail2ban-client ping`. Reexecutar reescreve o drop-in `setupvibe.local` sem alterar `jail.conf`.

```bash
setupvibe server security apply --dry-run
```

## Onde ficam os arquivos

- **Binários:** `/usr/bin/fail2ban-client` e `/usr/bin/fail2ban-server`.
- **Jail gerenciada pelo SetupVibe:** `/etc/fail2ban/jail.d/setupvibe.local`.
- **Logs e estado:** `/var/log/fail2ban.log` e `/var/lib/fail2ban/`.

## Guia prático

Confirme que o daemon responde e liste as jails ativas:

```bash
sudo fail2ban-client ping
sudo fail2ban-client status
```

Veja IPs banidos e falhas recentes na jail `sshd`:

```bash
sudo fail2ban-client status sshd
```

Consulte o tempo de banimento configurado:

```bash
sudo fail2ban-client get sshd bantime
```

Desbloqueie um IP específico caso você tenha se bloqueado por engano:

```bash
sudo fail2ban-client set sshd unbanip 203.0.113.10
```

## Configuração

O módulo de segurança do SetupVibe grava `/etc/fail2ban/jail.d/setupvibe.local` com:

```text
# Managed by SetupVibe
[sshd]
enabled = true
maxretry = 5
bantime = 1h
```

Se quiser customizar limites ou adicionar outras jails sem conflitar com o SetupVibe, crie outro arquivo `.local` em `/etc/fail2ban/jail.d/`.

## Remover

```bash
setupvibe server remove fail2ban --dry-run
```

Por ser pacote nativo, `remove` exige `--include-native`. O arquivo `/etc/fail2ban/jail.d/setupvibe.local` pode ser removido manualmente se você não for reutilizar o serviço.

## Problemas comuns

- **`Failed to access socket path: /var/run/fail2ban/fail2ban.sock`:** o serviço está parado ou o comando foi rodado sem `sudo`. Confirme com `systemctl status fail2ban` e rode `sudo fail2ban-client ping`.
- **Jail `sshd` falha ao iniciar em Debian 12+ sem `rsyslog`:** o Debian recente usa `systemd-journald`; confirme se `backend = systemd` está ativo no `jail.d/` caso o serviço acuse ausência de `/var/log/auth.log`.

## Links

- [Repositório oficial do fail2ban](https://github.com/fail2ban/fail2ban)
- Kit: [Segurança](../../kits/security.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Server](../../../server/docs/cli.md), [Linux](../../../linux/docs/cli.md)

Voltar para [Segurança](README.md) ou para a [documentação principal](../../README.md).
