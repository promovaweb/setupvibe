# Fontconfig

<!-- setupvibe:catalog:start -->

**Fontconfig**: Localização de fontes para as capas dos ebooks.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `fontconfig` | - | sim |
| `debian` | `native` | `fontconfig` | - | sim |
| `mint` | `native` | `fontconfig` | - | sim |
| `zorin` | `native` | `fontconfig` | - | sim |
| `arch` | `native` | `fontconfig` | - | sim |
| `omarchy` | `native` | `fontconfig` | - | não |
| `bluefin` | `preinstalled` | Included in the Fedora base image (fc-list, fc-cache). | - | - |
| `macos` | `brew` | `fontconfig` | - | não |
| `wsl` | `native` | `fontconfig` | - | sim |

- **Dependências:** [mise](../system/mise.md)
- **Verificação:** `fc-match --version`
- **Kits:** [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://www.fontconfig.org/)

<!-- setupvibe:catalog:end -->

## O que é

O Fontconfig é a biblioteca e o conjunto de utilitários (`fc-match`, `fc-list`, `fc-cache`) que localizam e indexam as fontes instaladas no sistema por família, peso e estilo. Ele integra o kit [Documentos](../../kits/documents.md) porque geradores de PDF, capas e ferramentas como WeasyPrint e Playwright dependem dele para resolver a fonte correta.

## Como o SetupVibe instala

O Fontconfig segue a versão do gerenciador do sistema (`distro`) na maioria das plataformas, com exceção do Windows:

- **`linux`, `remote` e `server` (Debian, Ubuntu, Mint, Zorin e WSL):** instala o pacote `fontconfig` com `apt-get install -y fontconfig` (pede sudo).
- **`linux` (Arch Linux):** instala `fontconfig` com `pacman -S --needed --noconfirm fontconfig` (pede sudo).
- **`omarchy`:** instala `fontconfig` com `omarchy pkg add fontconfig` (sem sudo).
- **`macos` (e edição `linux` no macOS):** instala a fórmula `fontconfig` pelo Homebrew (`brew install fontconfig`, sem sudo).
- **`linux` (Bluefin/Aurora/Bazzite):** marcado como `preinstalled`, pois já faz parte da imagem base do Fedora (`fc-list`, `fc-cache`).
- **`linux` (Windows):** instala pelo `mise` via backend Conda na versão `2.18.4` (`conda:fontconfig@2.18.4`), motivo pelo qual o item declara `mise` em `requires` em `linux`, `remote` e `macos`.

A verificação executa `fc-match --version`. Numa segunda execução, se o comando já retorna código 0, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install fontconfig --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch, Omarchy e Bluefin:** utilitários em `/usr/bin/fc-match`, `/usr/bin/fc-list` e `/usr/bin/fc-cache`, configuração global em `/etc/fonts/` e cache do usuário em `~/.cache/fontconfig/`.
- **macOS:** binários e arquivos de configuração no prefixo do Homebrew (`/opt/homebrew` ou `/usr/local`).
- **Windows (`linux` via `mise`):** instalação em `%LOCALAPPDATA%\mise\installs` e shims em `%LOCALAPPDATA%\mise\shims`.
- **Fontes do usuário:** `~/.local/share/fonts/` (onde o SetupVibe extrai [Nerd Fonts](../shell/nerd-fonts.md)).

## Guia prático

Confira a versão instalada:

```bash
fc-match --version
```

Veja qual arquivo de fonte o sistema resolve para uma família (usado para conferir se uma fonte está disponível para WeasyPrint e Playwright):

```bash
fc-match "Inter"
```

Liste todas as famílias de fontes registradas sem repetição:

```bash
fc-list : family | sort -u
```

Atualize o cache de fontes do usuário após copiar arquivos `.ttf` ou `.otf` para `~/.local/share/fonts/`:

```bash
fc-cache -f
```

## Configuração

O SetupVibe não altera `/etc/fonts/fonts.conf` nem cria arquivos em `~/.config/fontconfig/` e não define chaves de configuração para o Fontconfig. Caso precise configurar substituições de fonte do usuário, crie `~/.config/fontconfig/fonts.conf`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove fontconfig --dry-run
```

Em sistemas que usam pacote nativo ou Homebrew, o SetupVibe recusa a remoção por padrão e exige `--include-native` (`setupvibe linux remove fontconfig --include-native`), pois vários programas gráficos e de PDF dependem dele. Na `omarchy` e no `bluefin`, a remoção é recusada porque o pacote pertence ao sistema. No Windows (via `mise`), a remoção executa `mise unuse --global --yes conda:fontconfig`. As fontes instaladas em `~/.local/share/fonts/` não são apagadas.

## Problemas comuns

- **Fonte recém-instalada não aparece no PDF ou no `fc-list`:** o cache do Fontconfig está desatualizado. Rode `fc-cache -f` e confirme com `fc-match "<nome da fonte>"`.
- **WeasyPrint ou gerador de capas escolhe uma fonte genérica:** verifique com `fc-match "<nome da fonte>"` qual arquivo está sendo resolvido; se retornar DejaVu ou outra reserva, instale a família desejada em `~/.local/share/fonts/` e atualize o cache.

## Links

- [Site oficial do Fontconfig](https://www.fontconfig.org/)
- [Código-fonte do Fontconfig](https://gitlab.freedesktop.org/fontconfig/fontconfig)
- Kit: [Documentos](../../kits/documents.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [mise](../../conceitos/mise.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
