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

O OpenSSH Server (`sshd`) permite acesso remoto criptografado por terminal e transferência de arquivos via `scp` e `sftp`. Ele está no SetupVibe no perfil `remoto` e no kit de rede, com proteção para nunca ligar autenticação por senha nem trancar você fora da máquina.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint e Zorin (`linux`, `remote`, `server`):** instala `openssh-server` e `openssh-client` via `apt-get` com sudo.
- **Arch Linux (`linux`, `remote`, `server`):** instala `openssh` via `pacman` com sudo e habilita `sshd.service`.
- **Omarchy (`omarchy`):** instala `openssh` via `omarchy pkg add`, sem sudo.
- **Bluefin:** marcado como `preinstalled`; habilite o daemon com `sudo systemctl enable --now sshd`.
- **Serviço e módulo de segurança (`server` e `linux`):** após instalar, o SetupVibe garante o serviço ativo com `systemctl enable --now ssh` (ou `sshd`). Quando o módulo de segurança roda (na `server` e em máquinas expostas da `linux`), o SetupVibe grava `/etc/ssh/sshd_config.d/10-setupvibe.conf` desativando login por senha e login de root com senha, mas **somente** se o usuário já tiver pelo menos uma chave autorizada em `~/.ssh/authorized_keys`; antes de recarregar o serviço, valida o arquivo com `sshd -t`.
- **Versão, verificação e idempotência:** política `distro`. O `verify` checa `command -v sshd` e se `ssh` ou `sshd` está ativo no `systemd`.

```bash
setupvibe linux install openssh-server --dry-run
```

## Onde ficam os arquivos

- **Daemon e cliente:** `/usr/sbin/sshd` e `/usr/bin/ssh`.
- **Configuração principal:** `/etc/ssh/sshd_config`.
- **Drop-in gerenciado pelo módulo de segurança:** `/etc/ssh/sshd_config.d/10-setupvibe.conf`.
- **Chaves autorizadas do usuário:** `~/.ssh/authorized_keys`.

## Guia prático

Confira o estado do serviço SSH:

```bash
systemctl status ssh || systemctl status sshd
```

Gere um par de chaves Ed25519 na sua máquina local:

```bash
ssh-keygen -t ed25519
```

Envie a chave pública para o servidor (também disponível em `setupvibe <edição> ssh copy-id`):

```bash
ssh-copy-id usuario@servidor
```

Valide a sintaxe do `sshd` antes de recarregar após qualquer ajuste manual:

```bash
sudo sshd -t && sudo systemctl reload ssh
```

## Configuração

Quando o módulo de segurança é aplicado na `server` ou na `linux` (com chave SSH já autorizada), o SetupVibe grava `/etc/ssh/sshd_config.d/10-setupvibe.conf` com:

```text
# Managed by SetupVibe
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
```

Se o usuário não possuir chave autorizada, esse passo é pulado com aviso no resumo para evitar perda de acesso.

## Remover

```bash
setupvibe linux remove openssh-server --dry-run
```

Por ser pacote nativo, `remove` exige `--include-native` (na Omarchy o SetupVibe não remove pacotes nativos). Remova apenas se você tiver acesso físico, console do provedor ou Tailscale SSH ativo, para não perder acesso remoto à máquina.

## Problemas comuns

- **Acesso recusado com `Permission denied (publickey)`:** o servidor só aceita chave e a sua chave pública não está em `~/.ssh/authorized_keys`, ou as permissões estão abertas demais. Confira `chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys`.
- **Módulo de segurança pulou `ssh-hardening`:** o usuário ainda não tinha chave em `~/.ssh/authorized_keys`. Copie sua chave com `ssh-copy-id` e rode `setupvibe <edição> security apply`.
- **Serviço `ssh` não sobe após edição manual:** rode `sudo sshd -t` para ver a linha exata com erro em `/etc/ssh/sshd_config` ou `/etc/ssh/sshd_config.d/`.

## Links

- [Site oficial do OpenSSH](https://www.openssh.com/) e [Manual oficial](https://www.openssh.com/manual.html)
- Kit: [Rede](../../kits/network.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md)

Voltar para [Rede](README.md) ou para a [documentação principal](../../README.md).
