# Tailscale

<!-- setupvibe:catalog:start -->

**Tailscale**: Rede privada. Entra sozinho com TAILSCALE_AUTHKEY.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `stable` | `repository` | padrão | `essencial`, `remoto` |
| `macos` | `stable` | `repository` | padrão | `essencial`, `remoto` |
| `windows` | `stable` | `repository` | padrão | `essencial` |
| `omarchy` | `stable` | `repository` | padrão | `essencial`, `remoto` |
| `linux` | `stable` | `repository` | padrão | `essencial`, `remoto` |
| `server` | `stable` | `repository` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `tailscale` · repo `tailscale` | - | sim |
| `debian` | `native` | `tailscale` · repo `tailscale` | - | sim |
| `mint` | `native` | `tailscale` · repo `tailscale` | - | sim |
| `zorin` | `native` | `tailscale` · repo `tailscale` | - | sim |
| `arch` | `native` | `tailscale` · systemd: `tailscaled.service` | - | sim |
| `omarchy` | `native` | `tailscale` | - | não |
| `bluefin` | `preinstalled` | Universal Blue images ship Tailscale; enable it with sudo systemctl enable --now tailscaled. | - | - |
| `macos` | `brew` | cask `tailscale-app` | - | não |
| `windows` | `winget` | `Tailscale.Tailscale` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `tailscale version`
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://tailscale.com/), [Documentação oficial](https://tailscale.com/kb)

<!-- setupvibe:catalog:end -->

## O que é

O Tailscale cria uma rede privada (tailnet) sobre WireGuard entre suas máquinas, servidores e celulares sem precisar abrir portas no roteador ou no firewall. Ele está no SetupVibe como base de acesso remoto seguro (perfil `remoto`, padrão na edição `windows`) e integra diretamente com os commands `setupvibe <edição> tailscale`.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint e Zorin (`linux`, `remote`, `server`):** adiciona o repositório APT oficial `tailscale` com chave conferida em `/etc/apt/keyrings/setupvibe-tailscale.gpg` e instala o pacote `tailscale` com sudo (que também registra e inicia `tailscaled.service`).
- **`linux` no Arch Linux:** instala `tailscale` via `pacman` com sudo e habilita `tailscaled.service`.
- **`omarchy`:** instala `tailscale` via `omarchy pkg add`, sem sudo.
- **`linux` no Bluefin:** marcado como `preinstalled`; habilite o daemon com `sudo systemctl enable --now tailscaled`.
- **macOS (`macos`):** instala o cask `tailscale-app` via Homebrew, sem sudo.
- **Windows (`windows`):** instala `Tailscale.Tailscale` via WinGet.
- **Autenticação e `tailscale up`:** no fluxo `auto`, se você fornecer a variável `TAILSCALE_AUTHKEY` (ou `--tailscale-authkey`), o SetupVibe entra automaticamente na tailnet com `sudo tailscale up --authkey="$TAILSCALE_AUTHKEY"` (e ativa `--ssh` quando pedido, além de `tailscale set --ssh`). Sem authkey, o pacote é instalado e a autenticação fica para depois com `setupvibe <edição> tailscale login` (que mostra QR code ou URL de pareamento) ou `sudo tailscale up`.
- **Versão, verificação e idempotência:** política `repository` (`stable`). O `verify` confere `tailscale version`. Se `tailscale status` já responder com sucesso, o passo `tailscale-up` é pulado.

```bash
setupvibe linux install tailscale --dry-run
```

## Onde ficam os arquivos

- **Binários no Linux:** `/usr/bin/tailscale` e daemon `/usr/sbin/tailscaled`.
- **Serviço systemd:** `tailscaled.service` e socket `/run/tailscale/tailscaled.sock`.
- **Estado da máquina:** `/var/lib/tailscale/tailscaled.state`.
- **macOS:** `/Applications/Tailscale.app`.
- **Windows:** instalado pelo WinGet em `C:\Program Files\Tailscale\`.

## Guia prático

Conecte a máquina na sua tailnet pelo fluxo guiado do SetupVibe (com QR code) ou diretamente pelo cliente:

```bash
setupvibe remote tailscale login
sudo tailscale up
```

Confira os dispositivos conectados e o IP privado da máquina:

```bash
tailscale status
tailscale ip -4
```

Publique uma porta local apenas dentro da sua tailnet com HTTPS automático:

```bash
tailscale serve --bg 3000
tailscale serve status
```

Ative o Tailscale SSH na máquina:

```bash
sudo tailscale set --ssh
```

Teste conectividade e latência com outro nó da tailnet:

```bash
tailscale ping outro-host
```

## Configuração

O serviço `tailscaled` guarda sua configuração em `/var/lib/tailscale/` e `/etc/default/tailscaled`. No SetupVibe, o `auto` aceita `TAILSCALE_AUTHKEY` e a opção de Tailscale SSH; nas edições `remote`, `linux`, `omarchy` e `server`, o grupo `setupvibe <edição> tailscale` gerencia login, rotas `serve`, `funnel` e publicação do painel web.

## Remover

```bash
setupvibe linux remove tailscale --dry-run
```

Por ser pacote nativo (ou Homebrew), `remove` exige `--include-native` (na Omarchy o sistema gerencia pacotes nativos; no Windows, remova pelo provedor WinGet). Antes de remover a máquina definitivamente, desconecte-a com `sudo tailscale logout`.

## Problemas comuns

- **`failed to connect to local tailscaled`:** o daemon `tailscaled` está parado. Confirme com `systemctl status tailscaled` e inicie com `sudo systemctl enable --now tailscaled`.
- **`sudo` pede senha no login via serviço web:** rode `setupvibe remote tailscale login` no terminal interativo para exibir o QR code e concluir o pareamento.
- **`tailscale serve` ou `funnel` recusado:** o recurso precisa estar habilitado na política da sua tailnet (Admin Console do Tailscale). Confira o estado com `tailscale status`.

## Links

- [Site oficial do Tailscale](https://tailscale.com/) e [Base de conhecimento](https://tailscale.com/kb)
- Kit: [Rede](../../kits/network.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [Serviço web e MCP](../../conceitos/servico-web-e-mcp.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md)

Voltar para [Rede](README.md) ou para a [documentação principal](../../README.md).
