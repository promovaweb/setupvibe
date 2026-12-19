# OpenSSH server

<!-- setupvibe:catalog:start -->

**OpenSSH server**: Servidor SSH, sem que o SetupVibe ligue a autenticação por senha.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | opcional | `remoto` |
| `omarchy` | `distro` | `distro` | opcional | `remoto` |
| `linux` | `distro` | `distro` | opcional | `remoto` |
| `server` | `distro` | `distro` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `openssh-server`, `openssh-client` | - | sim |
| `debian` | `native` | `openssh-server`, `openssh-client` | - | sim |
| `mint` | `native` | `openssh-server`, `openssh-client` | - | sim |
| `zorin` | `native` | `openssh-server`, `openssh-client` | - | sim |
| `arch` | `native` | `openssh` · systemd: `sshd.service` | - | sim |
| `omarchy` | `native` | `openssh` | - | não |
| `bluefin` | `preinstalled` | Fedora atomic images ship OpenSSH; enable the server with sudo systemctl enable --now sshd. | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `command -v sshd >/dev/null && { systemctl is-active --quiet ssh \|\| systemctl is-active --quiet sshd; }`
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://www.openssh.com/), [Documentação oficial](https://www.openssh.com/manual.html)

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
