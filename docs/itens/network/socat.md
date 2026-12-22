# socat

<!-- setupvibe:catalog:start -->

**socat**: Relay bidirecional multipropósito para TCP, UDP, sockets Unix, arquivos e pipes.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | opcional | - |
| `macos` | `distro` | `distro` | opcional | - |
| `omarchy` | `distro` | `distro` | opcional | - |
| `linux` | `distro` | `distro` | opcional | - |
| `server` | `distro` | `distro` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `socat` | - | sim |
| `debian` | `native` | `socat` | - | sim |
| `mint` | `native` | `socat` | - | sim |
| `zorin` | `native` | `socat` | - | sim |
| `arch` | `native` | `socat` | - | sim |
| `omarchy` | `native` | `socat` | - | não |
| `bluefin` | `brew` | `socat` | - | não |
| `macos` | `brew` | `socat` | - | não |
| `wsl` | `native` | `socat` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `socat -V` (saída esperada: `socat version`)
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://repo.or.cz/socat.git), [Documentação oficial](https://www.dest-unreach.org/socat/doc/socat.html)

<!-- setupvibe:catalog:end -->

## O que é

O `socat` é um utilitário de relay bidirecional que conecta dois fluxos de dados independentes, como portas TCP/UDP, sockets Unix, arquivos e pipes. Ele integra o kit `network` do SetupVibe para depuração de rede, túneis locais e encaminhamento de sockets.

## Como o SetupVibe instala

O SetupVibe instala o pacote oficial de cada sistema:

- **Debian, Ubuntu, Mint, Zorin, WSL e Server:** pacote `socat` via `apt-get` (pede `sudo`).
- **Arch Linux:** pacote `socat` via `pacman` (pede `sudo`).
- **Omarchy:** pacote `socat` via `omarchy pkg add`.
- **macOS e Bluefin:** fórmula `socat` via Homebrew.
- **Windows:** `unsupported` (use WSL no Windows).
- **Verificação:** executa `socat -V` e espera `socat version`.
- **Idempotência:** repetir o comando mantém o pacote já instalado.

```bash
setupvibe linux install socat --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Arch e Omarchy:** `/usr/bin/socat`.
- **macOS e Bluefin:** diretório `bin/` do Homebrew.

## Guia prático

Confira a versão e os recursos compilados:

```bash
socat -V
```

Encaminhe uma porta TCP local para um socket Unix (por exemplo, Docker):

```bash
socat TCP-LISTEN:2375,bind=127.0.0.1,reuseaddr,fork UNIX-CONNECT:/var/run/docker.sock
```

Teste uma conexão TCP interativa diretamente pelo terminal:

```bash
socat - TCP:example.com:80
```

## Configuração

O SetupVibe não grava arquivos de configuração nem cria serviços persistentes para o `socat`.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove socat --dry-run
setupvibe linux remove socat
```

A remoção usa o gerenciador do sistema apenas quando o pacote foi instalado pelo SetupVibe.

## Problemas comuns

- **`Address already in use` ao abrir listener:** outra aplicação já ocupa a porta. Acrescente `,reuseaddr` ou escolha outra porta local.
- **Permissão negada em socket Unix:** confirme as permissões do socket de destino ou adicione seu usuário ao grupo correspondente.

## Links

- [Repositório oficial do socat](https://repo.or.cz/socat.git)
- [Manual oficial do socat](https://www.dest-unreach.org/socat/doc/socat.html)
- [Kit Rede](../../kits/network.md)
- [Conceito: métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- [Voltar para a categoria Rede](README.md) e [Documentação do SetupVibe](../../README.md)
