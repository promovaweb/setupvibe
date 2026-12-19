# UFW firewall

<!-- setupvibe:catalog:start -->

**UFW firewall**: Firewall que libera só o SSH (e as portas do Swarm, no server).

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `linux` | `distro` | `distro` | opcional | `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `ufw` | - | sim |
| `debian` | `native` | `ufw` | - | sim |
| `mint` | `native` | `ufw` | - | sim |
| `zorin` | `native` | `ufw` | - | sim |
| `arch` | `native` | `ufw` | - | sim |
| `bluefin` | `unsupported` | Fedora uses firewalld, which is active on the image; ufw would need rpm-ostree layering. | - | - |

- **Dependências:** Nenhuma.
- **Verificação:** `ufw status`
- **Kits:** [Segurança](../../kits/security.md)
- **Links oficiais:** [Site oficial](https://github.com/promovaweb/setupvibe), [Documentação oficial](https://help.ubuntu.com/community/UFW)

<!-- setupvibe:catalog:end -->

## O que é

O UFW (*Uncomplicated Firewall*) gerencia regras de firewall no Linux sobre `iptables`/`nftables` com comandos simples. No SetupVibe, ele compõe o módulo de segurança das edições `server` e `linux`, bloqueando entradas por padrão e liberando apenas SSH (e as portas do Docker Swarm na edição `server`).

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint e Zorin (`linux`, `server`):** faz parte do módulo de segurança compartilhado (`shared/security/plan.ts`). O SetupVibe instala `ufw` (junto com `fail2ban`, `unattended-upgrades` e `systemd-timesyncd`) via `apt-get` com sudo e aplica as regras em sequência:
  - `sudo ufw default deny incoming` e `sudo ufw default allow outgoing`;
  - `sudo ufw allow OpenSSH` (opcional) e `sudo ufw allow 22/tcp`;
  - na edição `server` com Swarm ativo (`--manager` ou `--join`), libera também `2377/tcp`, `7946/tcp`, `7946/udp` e `4789/udp`;
  - ativa o firewall sem bloqueio interativo com `sudo ufw --force enable`.
- **`linux` no Arch Linux:** o pacote `ufw` pode ser instalado via `pacman` com sudo; o módulo de segurança completo se aplica à família Debian/Ubuntu.
- **`linux` no Bluefin:** marcado como `unsupported`, pois o Fedora usa `firewalld` na imagem base. O item não faz parte das edições `macos`, `windows`, `wsl`, `omarchy` ou `remote`.
- **Versão, verificação e idempotência:** política `distro`. O `verify` confere `ufw status`. Reexecutar `security apply` ou `auto` reaplica as mesmas regras sem duplicá-las.

```bash
setupvibe server security apply --dry-run
```

## Onde ficam os arquivos

- **Binário:** `/usr/sbin/ufw`.
- **Regras e configuração:** `/etc/ufw/` (`user.rules`, `user6.rules`, `ufw.conf`).

## Guia prático

Confira o estado do firewall e as regras ativas com numeração:

```bash
sudo ufw status verbose
sudo ufw status numbered
```

Libere uma porta específica (por exemplo HTTP e HTTPS num proxy reverso):

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

Remova uma regra pelo número exibido em `ufw status numbered`:

```bash
sudo ufw delete 3
```

## Configuração

O módulo de segurança do SetupVibe (`setupvibe server security apply` ou `setupvibe linux security apply`) configura a política padrão de entrada negada, saída liberada, SSH na porta `22/tcp` e, na edição `server` com Swarm, as portas `2377/tcp`, `7946/tcp`, `7946/udp` e `4789/udp`.

## Remover

```bash
setupvibe server remove ufw --dry-run
```

Por ser pacote nativo do sistema, `remove` exige `--include-native`. Antes de desinstalar, desative o firewall com `sudo ufw disable` se quiser limpar as regras ativas.

## Problemas comuns

- **Contêiner Docker acessível mesmo com UFW bloqueando a porta:** o Docker grava regras próprias no `iptables` que passam antes da cadeia padrão do UFW. Publique portas internas em `127.0.0.1` (`-p 127.0.0.1:PORTA:PORTA`) e confira alertas com `setupvibe server doctor`.
- **`mosh` bloqueado após ligar o UFW:** libere a faixa UDP com `sudo ufw allow 60000:61000/udp`.
- **`ERROR: You need to be root to run this script`:** rode `ufw status` sempre com `sudo`.

## Links

- [Guia oficial do UFW no Ubuntu](https://help.ubuntu.com/community/UFW)
- Kit: [Segurança](../../kits/security.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Server](../../../server/docs/cli.md), [Linux](../../../linux/docs/cli.md)

Voltar para [Segurança](README.md) ou para a [documentação principal](../../README.md).
