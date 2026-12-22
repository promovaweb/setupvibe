# Rede

<!-- setupvibe:catalog:start -->

**Rede**: Acesso remoto e diagnóstico de rede: Tailscale, OpenSSH, mosh, gping e trippy.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Tailscale](../itens/network/tailscale.md) | Rede e monitoramento | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [OpenSSH server](../itens/network/openssh-server.md) | Rede e monitoramento | `linux`, `remote`, `omarchy`, `server` |
| 3 | [mosh](../itens/network/mosh.md) | Rede e monitoramento | `linux`, `remote`, `macos`, `omarchy` |
| 4 | [Network and monitoring tools](../itens/network/network-tools.md) | Rede e monitoramento | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 5 | [gping](../itens/network/gping.md) | Rede e monitoramento | `linux`, `remote`, `macos` |
| 6 | [bandwhich](../itens/network/bandwhich.md) | Rede e monitoramento | `linux`, `remote`, `macos` |
| 7 | [trippy](../itens/network/trippy.md) | Rede e monitoramento | `linux`, `remote`, `macos` |
| 8 | [rustscan](../itens/network/rustscan.md) | Rede e monitoramento | `linux`, `remote`, `macos` |
| 9 | [diskwatch](../itens/network/diskwatch.md) | Rede e monitoramento | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 10 | [syswatch](../itens/network/syswatch.md) | Rede e monitoramento | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 11 | [swaptop](../itens/network/swaptop.md) | Rede e monitoramento | `linux`, `remote`, `omarchy`, `server` |
| 12 | [socat](../itens/network/socat.md) | Rede e monitoramento | `linux`, `remote`, `macos`, `omarchy`, `server` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `network` fornece acesso remoto confiável por rede privada (Tailscale), SSH e `mosh`, junto com um conjunto completo de ferramentas de inspeção de tráfego, latência, rotas, DNS e portas (`network-tools`, `gping`, `bandwhich`, `trippy` e `rustscan`).

É indicado para quem administra servidores remotos, conecta máquinas em uma tailnet privada ou investiga problemas de latência, banda e conectividade.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos`, `omarchy` e `server`.
- **Pré-requisito do SetupVibe:** conclua `setupvibe <edição> init` antes de instalar o kit.
- **Permissões e rede:** no Linux, `tailscale`, `openssh-server`, `mosh` e `network-tools` instalam pacotes nativos e habilitam serviços com `sudo` (na `server`, como `root`). Se você exportar `TAILSCALE_AUTHKEY` antes de rodar a instalação, o ingresso na tailnet pode ser automatizado; caso contrário, o login fica para depois.
- **Diferenças por edição:** `linux` e `remote` incluem os oito itens. `macos` omite `openssh-server`. `omarchy` inclui `tailscale`, `openssh-server`, `mosh` e `network-tools`. `server` inclui `tailscale`, `openssh-server` e `network-tools`.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque por `remote`, `macos`, `omarchy` ou `server` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show network
```

Você verá a descrição do kit, os itens presentes na edição ativa e o estado de cada ferramenta.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe linux bundle install network --dry-run
```

O comando lista os pacotes nativos (com repositório oficial do Tailscale), os passos via `mise` (`gping`, `bandwhich`, `trippy`, `rustscan`) e as units de serviço sem modificar a máquina.

### 3. Leia o plano

Confira quais passos usam `sudo` e a função de cada item do kit:

- **Acesso remoto:** [Tailscale](../itens/network/tailscale.md) conecta a máquina à sua tailnet privada e alimenta o módulo Tailscale da TUI e da web; [OpenSSH server](../itens/network/openssh-server.md) habilita acesso SSH sem ligar autenticação por senha; [mosh](../itens/network/mosh.md) mantém sessões remotas resilientes a quedas de conexão.
- **Diagnóstico e monitoramento:** [Network and monitoring tools](../itens/network/network-tools.md) instala o pacote base (`htop`, `btop`, `glances`, `nmap`, `mtr`, `tcpdump`, `iftop`, `nload`, `iotop`, `sysstat` e utilitários DNS); [gping](../itens/network/gping.md) exibe ping em gráfico no terminal; [bandwhich](../itens/network/bandwhich.md) mostra uso de banda por processo; [trippy](../itens/network/trippy.md) (`trip`) combina traceroute e ping interativo; [rustscan](../itens/network/rustscan.md) faz varredura rápida de portas.

### 4. Instale o kit (com `--exclude` opcional)

```bash
setupvibe linux bundle install network
```

Se você não precisa de varredura de portas na máquina, deixe o `rustscan` de fora:

```bash
setupvibe linux bundle install network --exclude rustscan
```

### 5. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Rede** na visão **Pacotes** e pressione `Enter`. Use `espaço` para desmarcar itens e pressione `i` para confirmar. Depois da instalação, o módulo **Tailscale** (`5`) passa a mostrar esta máquina, a tailnet e o diagnóstico de rede.
- **Na interface web** (`linux`, `remote`, `omarchy` e `server`): abra **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Rede** (`/inventory/kit-network`), ajuste as chaves e clique em **Instalar**.

## Conferir

Valide os itens e o ambiente com o SetupVibe:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirme o Tailscale, o SSH e faça um teste rápido de latência e rota:

```bash
tailscale status
gping --version
trip --version
gping 1.1.1.1
```

Se a máquina ainda não entrou na tailnet, conecte com `sudo tailscale up` (ou use o módulo Tailscale da TUI ou da web).

## Remover

Remova os itens individualmente, conferindo antes com `--dry-run`:

```bash
setupvibe linux remove gping --dry-run
setupvibe linux remove gping bandwhich trippy rustscan
```

Para itens instalados pelo gerenciador nativo (`tailscale`, `openssh-server`, `mosh`, `network-tools`), passe `--include-native` (evite remover `openssh-server` ou `tailscale` em uma sessão remota se esse for o seu único canal de acesso):

```bash
setupvibe linux remove mosh --include-native --dry-run
```

**O que fica na máquina:** chaves SSH em `~/.ssh`, configuração do daemon em `/etc/ssh/sshd_config`, registro da máquina no painel admin do Tailscale (remova pelo painel ou rode `sudo tailscale logout` antes) e capturas ou logs salvos manualmente.

## Problemas comuns

- **`bandwhich` ou `trip` falha com permissão negada ao abrir raw sockets:** ferramentas de captura de pacotes exigem privilégio elevado ou capability `cap_net_raw`. Confirme rodando `sudo bandwhich` ou `sudo trip 1.1.1.1`.
- **`tailscale status` informa `Tailscale is stopped` ou `Logged out`:** o cliente está instalado, mas a máquina ainda não foi autenticada na tailnet. Confirme com `systemctl status tailscaled` e conecte com `sudo tailscale up`.
- **Conexão com `mosh` trava após autenticar via SSH:** o `mosh` usa portas UDP `60000:61000` depois do handshake SSH. Confirme as regras do firewall com `sudo ufw status` e libere o intervalo UDP se precisar usar `mosh` por fora da tailnet.

Veja também [Kits](../conceitos/kits.md) e [Métodos de instalação](../conceitos/metodos-de-instalacao.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
