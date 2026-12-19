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

<!-- escrever -->

## Como o SetupVibe instala

<!-- escrever -->

## Onde ficam os arquivos

<!-- escrever -->

## Guia prático

<!-- escrever -->

## Configuração

<!-- escrever -->

## Remover

<!-- escrever -->

## Problemas comuns

<!-- escrever -->

## Links

<!-- escrever -->
