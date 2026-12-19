# Automatic security updates

<!-- setupvibe:catalog:start -->

**Automatic security updates**: Instala as atualizações de segurança sozinho.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `linux` | `distro` | `distro` | opcional | `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `unattended-upgrades` | - | sim |
| `debian` | `native` | `unattended-upgrades` | - | sim |
| `mint` | `native` | `unattended-upgrades` | - | sim |
| `zorin` | `native` | `unattended-upgrades` | - | sim |
| `arch` | `unsupported` | Arch updates the whole system with pacman -Syu; unattended-upgrades is a Debian and Ubuntu tool. | - | - |
| `bluefin` | `unsupported` | The image updates itself and swaps atomically on reboot; unattended-upgrades is a Debian and Ubuntu tool. | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `systemctl is-enabled unattended-upgrades`
- **Kits:** [Segurança](../../kits/security.md)
- **Links oficiais:** [Site oficial](https://github.com/promovaweb/setupvibe), [Documentação oficial](https://wiki.debian.org/UnattendedUpgrades)

<!-- setupvibe:catalog:end -->

## O que é

O `unattended-upgrades` baixa e aplica automaticamente atualizações de segurança do APT em segundo plano, mantendo Debian, Ubuntu, Mint e Zorin protegidos contra falhas críticas sem intervenção manual. Ele faz parte do módulo de segurança das edições `server` e `linux`.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint e Zorin (`linux`, `server`):** instalado pelo módulo de segurança compartilhado (`shared/security/plan.ts`) via `apt-get` com sudo. Depois da instalação, o SetupVibe grava `/etc/apt/apt.conf.d/20auto-upgrades` habilitando a atualização diária do índice e a aplicação automática de atualizações, e ativa o serviço com `systemctl enable --now unattended-upgrades`.
- **Arch, Bluefin, WSL, macOS e Windows:** marcado como `unsupported` (apenas distribuições baseadas em APT usam `unattended-upgrades`).
- **Versão, verificação e idempotência:** política `distro`. O `verify` confere `systemctl is-enabled unattended-upgrades`. Reexecutar reaplica `20auto-upgrades` de forma idempotente.

```bash
setupvibe server security apply --dry-run
```

## Onde ficam os arquivos

- **Configuração periódica gravada pelo SetupVibe:** `/etc/apt/apt.conf.d/20auto-upgrades`.
- **Regras de origens e reinício:** `/etc/apt/apt.conf.d/50unattended-upgrades`.
- **Logs de execução:** `/var/log/unattended-upgrades/unattended-upgrades.log`.

## Guia prático

Confirme que o serviço está habilitado e inspecione a configuração periódica:

```bash
systemctl is-enabled unattended-upgrades
cat /etc/apt/apt.conf.d/20auto-upgrades
```

Simule uma execução em modo `--dry-run` com saída detalhada para ver o que seria atualizado:

```bash
sudo unattended-upgrade --dry-run -d
```

Leia as últimas atualizações aplicadas no log:

```bash
sudo tail -n 20 /var/log/unattended-upgrades/unattended-upgrades.log
```

## Configuração

O módulo de segurança do SetupVibe grava `/etc/apt/apt.conf.d/20auto-upgrades` com:

```text
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
```

As origens permitidas (repositórios de segurança da distro) continuam no arquivo padrão `/etc/apt/apt.conf.d/50unattended-upgrades`.

## Remover

```bash
setupvibe server remove unattended-upgrades --dry-run
```

Por ser pacote nativo, `remove` exige `--include-native`. Remova também `/etc/apt/apt.conf.d/20auto-upgrades` se quiser desligar completamente as execuções periódicas.

## Problemas comuns

- **`apt-get` aguarda lock logo após o boot do servidor:** o `unattended-upgrades` está rodando em segundo plano. O SetupVibe já configura `DPkg::Lock::Timeout=600` nas chamadas APT; em comandos manuais, aguarde alguns instantes ou confira `systemctl status unattended-upgrades`.
- **Aviso de reinício pendente no `setupvibe server doctor`:** atualizações de kernel ou `libc` exigem reiniciar a máquina (`/var/run/reboot-required`). Reinicie quando puder e confira novamente.

## Links

- [Documentação do UnattendedUpgrades no Debian Wiki](https://wiki.debian.org/UnattendedUpgrades)
- Kit: [Segurança](../../kits/security.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Server](../../../server/docs/cli.md), [Linux](../../../linux/docs/cli.md)

Voltar para [Segurança](README.md) ou para a [documentação principal](../../README.md).
