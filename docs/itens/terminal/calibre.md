# Calibre

<!-- setupvibe:catalog:start -->

**Calibre**: Conversão para MOBI com ebook-convert.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `calibre` | - | sim |
| `debian` | `native` | `calibre` | - | sim |
| `mint` | `native` | `calibre` | - | sim |
| `zorin` | `native` | `calibre` | - | sim |
| `arch` | `native` | `calibre` | - | sim |
| `omarchy` | `native` | `calibre` | - | não |
| `bluefin` | `unsupported` | Install Calibre from Flathub (com.calibre_ebook.calibre) in Bazaar or the software center; Homebrew casks are macOS only. | - | - |
| `macos` | `brew` | cask `calibre` | - | não |
| `wsl` | `native` | `calibre` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `ebook-convert --version`
- **Kits:** [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://calibre-ebook.com/), [Documentação oficial](https://manual.calibre-ebook.com/)

<!-- setupvibe:catalog:end -->

## O que é

O Calibre gerencia bibliotecas de ebooks e inclui o `ebook-convert`, utilitário de linha de comando que converte EPUB para MOBI, AZW3, PDF e outros formatos. Ele faz parte do kit [Documentos](../../kits/documents.md) para automatizar a conversão de ebooks gerados no fluxo editorial.

## Como o SetupVibe instala

O Calibre segue a versão do gerenciador nativo de cada sistema (`distro`), sem fixação de número exato, e não exige dependências extras antes dele:

- **`linux`, `remote` e `server` (Debian, Ubuntu, Mint, Zorin e WSL):** instala o pacote `calibre` com `apt-get install -y calibre` (pede sudo).
- **`linux` (Arch Linux):** instala o pacote `calibre` com `pacman -S --needed --noconfirm calibre` (pede sudo) e, logo depois, executa o passo extra `calibre:python-wrappers`. Como o pacote do Arch instala executáveis em `/usr/bin` com shebang `#!/usr/bin/env python3`, eles quebram quando o Python do `mise` aparece antes de `/usr/bin` no `PATH`. O SetupVibe grava wrappers gerenciados em `~/.local/bin/<ferramenta>` para os 20 executáveis do Calibre (entre eles `calibre`, `ebook-convert`, `calibredb`, `ebook-meta`, `ebook-polish` e `ebook-viewer`) que invocam `/usr/bin/python3` diretamente, preservando arquivos pré-existentes que não tenham a marca do SetupVibe.
- **`omarchy`:** instala o pacote `calibre` com `omarchy pkg add calibre` (sem sudo).
- **`macos` (e edição `linux` no macOS):** instala o cask `calibre` via Homebrew (`brew install --cask calibre`, sem sudo).
- **`linux` (Windows):** instala o pacote `calibre.calibre` via `winget`.
- **`linux` (Bluefin/Aurora/Bazzite):** marcado como `unsupported` porque casks do Homebrew valem apenas no macOS; o motivo orienta instalar `com.calibre_ebook.calibre` pelo Flathub (Bazaar ou central de aplicativos).

A verificação executa `ebook-convert --version`. Numa segunda execução, se o comando já retorna código 0, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install calibre --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch e Omarchy:** binários instalados pelo sistema em `/usr/bin/` (incluindo `/usr/bin/ebook-convert`) e bibliotecas em `/usr/lib/calibre/`.
- **Arch Linux (wrappers do SetupVibe):** scripts gerenciados em `~/.local/bin/` (como `~/.local/bin/ebook-convert`, `~/.local/bin/calibre` e `~/.local/bin/calibredb`) com o comentário `# Managed by SetupVibe: system-python-wrapper (calibre)` apontando para `/usr/bin/python3`.
- **macOS:** aplicativo em `/Applications/calibre.app` com utilitários de linha de comando vinculados no prefixo do Homebrew.
- **Configuração do usuário:** `~/.config/calibre/` no Linux e `~/Library/Preferences/calibre/` no macOS.

## Guia prático

Confira se o conversor de linha de comando responde:

```bash
ebook-convert --version
```

Converta um arquivo EPUB para MOBI:

```bash
ebook-convert livro.epub livro.mobi
```

Converta um EPUB aplicando uma imagem de capa específica:

```bash
ebook-convert livro.epub livro.mobi --cover capa.jpg
```

Gere um PDF a partir de um EPUB:

```bash
ebook-convert livro.epub livro.pdf
```

Consulte as opções aceitas para um par específico de formatos de entrada e saída:

```bash
ebook-convert livro.epub livro.mobi --help
```

## Configuração

O SetupVibe não edita as configurações internas do Calibre nem expõe chaves de configuração próprias para ele. No Arch Linux, o único arquivo gerenciado pelo SetupVibe são os wrappers em `~/.local/bin` que garantem o uso do Python do sistema (`/usr/bin/python3`) quando o `mise` está ativo no `PATH`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove calibre --dry-run
```

Como o Calibre é instalado pelo gerenciador nativo (`apt-get`, `pacman`, `brew` ou `winget`), o SetupVibe protege o pacote por padrão e exige `--include-native` para removê-lo (`setupvibe linux remove calibre --include-native`). No Arch Linux, essa remoção também apaga os wrappers gerenciados em `~/.local/bin` sem tocar em arquivos que não tenham a marca do SetupVibe. Na `omarchy`, a remoção é recusada porque a distribuição gerencia pacotes do sistema. Bibliotecas de ebooks e arquivos em `~/.config/calibre/` não são apagados.

## Problemas comuns

- **`ModuleNotFoundError` ao rodar `ebook-convert` no Arch Linux com `mise` ativo:** o executável `/usr/bin/ebook-convert` chamou o Python do `mise` em vez do `/usr/bin/python3`. Confirme com `which ebook-convert` e `head -n 2 ~/.local/bin/ebook-convert`. Reaplique os wrappers com `setupvibe linux install calibre --force` e garanta que `~/.local/bin` venha antes dos shims do `mise` no `PATH`.
- **Calibre recusado no Bluefin:** o item é `unsupported` nessa imagem porque casks do Homebrew não rodam no Linux. Instale `com.calibre_ebook.calibre` pelo Flathub.
- **`ebook-convert` não encontrado no macOS após instalar o cask:** verifique se o diretório de binários do Homebrew (`/opt/homebrew/bin` ou `/usr/local/bin`) está no `PATH` e rode `setupvibe macos check`.

## Links

- [Site oficial do Calibre](https://calibre-ebook.com/)
- [Manual oficial do Calibre](https://manual.calibre-ebook.com/)
- Kit: [Documentos](../../kits/documents.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [mise](../../conceitos/mise.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
