# mosh

<!-- setupvibe:catalog:start -->

**mosh**: Shell para conexões instáveis.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | opcional | `remoto` |
| `macos` | `distro` | `distro` | opcional | `remoto` |
| `omarchy` | `distro` | `distro` | opcional | `remoto` |
| `linux` | `distro` | `distro` | opcional | `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `mosh` | - | sim |
| `debian` | `native` | `mosh` | - | sim |
| `mint` | `native` | `mosh` | - | sim |
| `zorin` | `native` | `mosh` | - | sim |
| `arch` | `native` | `mosh` | - | sim |
| `omarchy` | `native` | `mosh` | - | não |
| `bluefin` | `brew` | `mosh` | - | não |
| `macos` | `brew` | `mosh` | - | não |
| `wsl` | `native` | `mosh` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `mosh-server --version`
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://mosh.org/)

<!-- setupvibe:catalog:end -->

## O que é

O `mosh` (mobile shell) mantém sessões remotas de terminal vivas em conexões instáveis, trocas de Wi-Fi e suspensões do notebook, com eco local imediato enquanto você digita. Ele está no SetupVibe no perfil `remoto` e no kit de rede.

## Como o SetupVibe instala

- **Ubuntu, Debian, Mint, Zorin e WSL (`linux`, `remote`):** instala o pacote `mosh` via `apt-get` com sudo.
- **Arch Linux (`linux`, `remote`):** instala `mosh` via `pacman` com sudo.
- **Omarchy (`omarchy`):** instala `mosh` via `omarchy pkg add`, sem sudo.
- **macOS e Bluefin (`macos`, `linux`):** instala a fórmula `mosh` via Homebrew, sem sudo.
- **Versão, verificação e idempotência:** política `distro`. O `verify` confere `mosh-server --version`. Numa segunda execução, se passar, o item é pulado.

```bash
setupvibe linux install mosh --dry-run
```

## Onde ficam os arquivos

- **Linux (APT/pacman/Omarchy):** `/usr/bin/mosh`, `/usr/bin/mosh-client` e `/usr/bin/mosh-server`.
- **macOS e Bluefin (Homebrew):** no prefixo do Homebrew (`/opt/homebrew/bin/mosh` ou equivalente).

## Guia prático

Confira se o servidor `mosh-server` está instalado na máquina:

```bash
mosh-server --version
```

Abra uma sessão remota (o `mosh` precisa estar instalado no cliente e no servidor):

```bash
mosh usuario@servidor
```

Conecte usando uma porta SSH customizada:

```bash
mosh --ssh="ssh -p 2222" usuario@servidor
```

## Configuração

O `mosh` reutiliza a autenticação e o `~/.ssh/config` do SSH; o SetupVibe não grava arquivos extras para ele. Em máquinas com firewall ativo (como UFW), o tráfego UDP usa as portas `60000:61000` por padrão.

## Remover

```bash
setupvibe linux remove mosh --dry-run
```

Por ser pacote nativo ou Homebrew, `remove` exige `--include-native` (na Omarchy, o sistema controla pacotes nativos).

## Problemas comuns

- **Conexão abre no SSH mas trava sem resposta:** o firewall do servidor bloqueia UDP nas portas `60000:61000`. Confira com `sudo ufw status` e libere com `sudo ufw allow 60000:61000/udp`.
- **`mosh-server: command not found` na máquina remota:** o pacote `mosh` precisa estar instalado também no destino. Instale lá com `setupvibe remote install mosh`.
- **Erro de locale UTF-8 ao iniciar `mosh-server`:** defina `LC_ALL=C.UTF-8` ou `en_US.UTF-8` no servidor e teste novamente.

## Links

- [Site oficial do mosh](https://mosh.org/)
- Kit: [Rede](../../kits/network.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [Rede](README.md) ou para a [documentação principal](../../README.md).
