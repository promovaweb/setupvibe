# Segurança

<!-- setupvibe:catalog:start -->

**Segurança**: Proteção básica do servidor: firewall UFW, fail2ban, atualizações automáticas e NTP.

- **Edições:** `linux`, `server`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [UFW firewall](../itens/security/ufw.md) | Segurança | `linux`, `server` |
| 2 | [fail2ban](../itens/security/fail2ban.md) | Segurança | `linux`, `server` |
| 3 | [Automatic security updates](../itens/security/unattended-upgrades.md) | Segurança | `linux`, `server` |
| 4 | [Time zone and time sync](../itens/security/time-sync.md) | Segurança | `linux`, `server` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `security` aplica a camada essencial de proteção em servidores e máquinas Linux: firewall UFW restritivo, bloqueio de tentativas repetidas no SSH com `fail2ban`, atualizações automáticas de segurança (`unattended-upgrades`) e sincronização de fuso horário e relógio via `systemd-timesyncd`.

É indicado para VPS, servidores em nuvem e estações Linux que precisam de endurecimento inicial seguro sem bloquear o acesso SSH.

## Antes de começar

- **Edições aceitas:** `linux` e `server`.
- **Pré-requisito do SetupVibe:** conclua `setupvibe server init` (ou `setupvibe linux init`) antes de instalar o kit.
- **Permissões e confirmação:** todos os itens alteram pacotes e serviços do sistema operacional. Na `server`, o comando roda como `root`; na `linux`, usa `sudo` e pede confirmação explícita em máquinas com sessão gráfica para evitar fechar portas usadas localmente sem aviso.
- **Diferença por edição:** nas duas edições o UFW libera SSH antes de ativar o firewall. Na edição `server`, o UFW também contempla as portas do Docker Swarm quando aplicável.

## Passo a passo

Os exemplos abaixo usam `server`. Em uma estação Linux, troque `server` por `linux`.

### 1. Inspecione o kit

```bash
setupvibe server bundle show security
```

A saída exibe o propósito do kit, os quatro itens na ordem de aplicação e o estado atual de cada serviço.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe server bundle install security --dry-run
```

Você verá os pacotes nativos e as regras de firewall previstas antes de aplicar qualquer mudança na rede ou nos serviços da máquina.

### 3. Leia o plano

Confira especialmente a ordem das regras do UFW (a liberação do SSH precisa aparecer antes de habilitar o firewall) e o papel de cada item:

- [UFW firewall](../itens/security/ufw.md): instala e ativa o firewall liberando SSH (e portas do Swarm na edição `server`) enquanto bloqueia entradas não autorizadas.
- [fail2ban](../itens/security/fail2ban.md): monitora falhas de autenticação no SSH e bloqueia IPs com tentativas repetidas.
- [Automatic security updates](../itens/security/unattended-upgrades.md): configura a instalação automática de correções de segurança do sistema operacional.
- [Time zone and time sync](../itens/security/time-sync.md): ativa a sincronização de relógio e fuso horário com `systemd-timesyncd`.

### 4. Instale o kit (com `--exclude` opcional)

```bash
setupvibe server bundle install security
```

Se a máquina já usa outro firewall ou gerenciamento de atualizações próprio do provedor, omita o item correspondente com `--exclude` (por exemplo `--exclude ufw` ou `--exclude unattended-upgrades`).

### 5. Confirme a conectividade antes de encerrar a sessão

Em servidores remotos, mantenha a sessão SSH atual aberta e teste abrir uma segunda conexão SSH em outro terminal para confirmar que o acesso continua funcionando com o UFW ativo.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Segurança** na visão **Pacotes** e pressione `Enter`. Use `espaço` para desmarcar algum item e pressione `i` para revisar o plano e confirmar.
- **Na interface web** (`linux` e `server`): abra **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Segurança** (`/inventory/kit-security`), ajuste as chaves e clique em **Instalar**.

## Conferir

Valide os itens e o ambiente com o SetupVibe:

```bash
setupvibe server check
setupvibe server doctor
```

Confirme o firewall, a jail do `fail2ban` e o relógio sincronizado:

```bash
sudo ufw status verbose
sudo fail2ban-client status sshd
timedatectl status
```

Na saída de `ufw status verbose`, o estado deve ser `active` com a porta SSH liberada; `timedatectl status` deve mostrar `System clock synchronized: yes`.

## Remover

Como os quatro itens são pacotes nativos do sistema operacional, a remoção é feita item a item com `--include-native`. Confira sempre o plano com `--dry-run` primeiro:

```bash
setupvibe linux remove ufw --include-native --dry-run
setupvibe linux remove fail2ban --include-native --dry-run
```

Sem `--include-native`, o SetupVibe apenas informa que o pacote pertence ao gerenciador nativo e não altera nada.

**O que fica na máquina:** regras personalizadas salvas em `/etc/ufw/`, jails locais criadas em `/etc/fail2ban/jail.local`, logs antigos em `/var/log/unattended-upgrades/` e o fuso horário configurado no sistema.

## Problemas comuns

- **Serviço web ou aplicação na porta 80/443/7373 ficou inacessível após ativar o UFW:** o UFW libera apenas SSH por padrão. Confirme com `sudo ufw status numbered` e libere explicitamente as portas necessárias (por exemplo `sudo ufw allow 443/tcp` ou restrinja pela interface `tailscale0`).
- **`fail2ban-client status sshd` retorna erro dizendo que a jail não está ativa:** o serviço `fail2ban` está parado ou o backend de logs (`systemd`) não encontrou eventos SSH ainda. Confirme com `sudo systemctl status fail2ban` e reinicie com `sudo systemctl restart fail2ban`.
- **`timedatectl status` mostra `System clock synchronized: no`:** a máquina pode estar sem acesso UDP na porta `123` (NTP) ou em um contêiner sem permissão de ajuste de relógio. Confirme com `timedatectl timesync-status` e verifique o bloqueio de saída NTP na rede do provedor.

Veja também [Kits](../conceitos/kits.md) e [Métodos de instalação](../conceitos/metodos-de-instalacao.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
