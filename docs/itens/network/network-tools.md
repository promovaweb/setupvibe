# Network and monitoring tools

<!-- setupvibe:catalog:start -->

**Network and monitoring tools**: htop, btop, glances, nmap, mtr, tcpdump, iftop, nload, iotop, sysstat e ferramentas de DNS.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | opcional | - |
| `macos` | `distro` | `distro` | opcional | - |
| `omarchy` | `distro` | `distro` | opcional | - |
| `linux` | `distro` | `distro` | opcional | - |
| `server` | `distro` | `distro` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | sim |
| `debian` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | sim |
| `mint` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | sim |
| `zorin` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | sim |
| `arch` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `bind`, `whois`, `iputils`, `speedtest-cli` | - | sim |
| `omarchy` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `bind`, `whois`, `iputils` | - | não |
| `bluefin` | `brew` | `htop`, `btop`, `glances`, `nmap`, `mtr`, `iftop`, `nload`, `whois`, `speedtest-cli` | - | não |
| `macos` | `brew` | `htop`, `btop`, `glances`, `nmap`, `mtr`, `iftop`, `nload`, `whois`, `speedtest-cli` | - | não |
| `wsl` | `native` | `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping`, `speedtest-cli` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `nmap --version`
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://github.com/promovaweb/setupvibe)

<!-- setupvibe:catalog:end -->

## O que é

`network-tools` é um pacote agrupador do SetupVibe que instala utilitários clássicos de monitoramento de sistema e diagnóstico de rede (`htop`, `btop`, `glances`, `nmap`, `mtr`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `whois` e ferramentas de DNS). Ele existe para preparar uma caixa de diagnóstico completa em um único item.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint, Zorin e WSL (`linux`, `remote`, `server`):** instala via `apt-get install -y` com sudo os pacotes `htop`, `btop`, `glances`, `nmap`, `mtr-tiny`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat`, `rsync`, `net-tools`, `dnsutils`, `whois`, `iputils-ping` e `speedtest-cli`.
- **Arch Linux (`linux`, `remote`, `server`):** instala os equivalentes via `pacman -S --needed --noconfirm` com sudo (`mtr`, `bind`, `iputils` no lugar dos nomes Debian).
- **Omarchy (`omarchy`):** instala o conjunto equivalente via `omarchy pkg add` (sem `speedtest-cli`), sem sudo.
- **macOS e Bluefin (`macos`, `linux`):** instala via Homebrew (`htop`, `btop`, `glances`, `nmap`, `mtr`, `iftop`, `nload`, `whois`, `speedtest-cli`), sem sudo.
- **Versão, verificação e idempotência:** política `distro` (segue a versão dos repositórios do sistema). O `verify` confere `nmap --version`. Reexecutar pula o item se o `verify` passar.

```bash
setupvibe linux install network-tools --dry-run
```

## Onde ficam os arquivos

- **Linux (APT/pacman/Omarchy):** binários em `/usr/bin/` e `/usr/sbin/` (como `/usr/bin/htop`, `/usr/bin/nmap`, `/usr/sbin/iftop`).
- **macOS e Bluefin (Homebrew):** prefixo do Homebrew (`/opt/homebrew/bin/`, `/usr/local/bin/` ou `/home/linuxbrew/.linuxbrew/bin/`).
- **Configurações opcionais do usuário:** `~/.config/htop/` e `~/.config/btop/`.

## Guia prático

Confira os utilitários instalados e monitore CPU, memória e processos:

```bash
nmap --version
htop
```

Inspecione CPU, disco, memória e rede numa única tela com `glances`:

```bash
glances
```

Meça perda de pacotes e latência salto a salto com `mtr`:

```bash
mtr -rw example.com
```

Consulte registros DNS com `dig` (pacote `dnsutils` / `bind`):

```bash
dig +short example.com A
```

Observe conexões em tempo real numa interface (requer sudo):

```bash
sudo iftop
```

## Configuração

O SetupVibe não grava arquivos de configuração para nenhum utilitário deste grupo. Preferências salvas dentro de `htop` ou `btop` ficam na sua pasta `~/.config/`.

## Remover

```bash
setupvibe linux remove network-tools --dry-run
```

Por usar o gerenciador nativo do sistema (ou Homebrew), `remove` exige `--include-native` (na Omarchy, pacotes nativos não são removidos pelo SetupVibe). Com `--include-native`, remove os pacotes listados para o sistema, preservando `~/.config/htop/` e `~/.config/btop/`.

## Problemas comuns

- **`tcpdump`, `iftop` ou `iotop` falham por permissão:** leitura direta de interfaces e E/S do kernel exige privilégio elevado. Rode com `sudo`.
- **`dig` não encontrado no macOS:** no macOS o sistema já fornece `dig` nativamente em `/usr/bin/dig`; o conjunto Homebrew não precisa instalar `dnsutils`.
- **`sar` sem dados históricos:** o serviço de coleta do `sysstat` pode estar desabilitado na distro. Confirme com `systemctl status sysstat`.

## Links

- [Repositório do SetupVibe](https://github.com/promovaweb/setupvibe)
- Kit: [Rede](../../kits/network.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [Kits](../../conceitos/kits.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md)

Voltar para [Rede](README.md) ou para a [documentação principal](../../README.md).
