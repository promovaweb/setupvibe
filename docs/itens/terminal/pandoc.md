# Pandoc

<!-- setupvibe:catalog:start -->

**Pandoc**: Conversão de Markdown para HTML e EPUB.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `pandoc` | - | sim |
| `debian` | `native` | `pandoc` | - | sim |
| `mint` | `native` | `pandoc` | - | sim |
| `zorin` | `native` | `pandoc` | - | sim |
| `arch` | `native` | `pandoc-cli` | - | sim |
| `omarchy` | `native` | `pandoc-cli` | - | não |
| `bluefin` | `brew` | `pandoc` | - | não |
| `macos` | `brew` | `pandoc` | - | não |
| `wsl` | `native` | `pandoc` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `pandoc --version`
- **Kits:** [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://pandoc.org/), [Documentação oficial](https://pandoc.org/MANUAL.html)

<!-- setupvibe:catalog:end -->

## O que é

O Pandoc é um conversor universal de documentos na linha de comando que transforma Markdown em HTML, EPUB, DOCX, LaTeX e dezenas de outros formatos. Ele faz parte do kit [Documentos](../../kits/documents.md) como base da geração de ebooks, apostilas e manuais.

## Como o SetupVibe instala

O Pandoc segue a versão do gerenciador de pacotes do sistema (`distro`), sem fixação de versão exata e sem dependências extras declaradas antes dele:

- **`linux`, `remote` e `server` (Debian, Ubuntu, Mint, Zorin e WSL):** instala o pacote `pandoc` com `apt-get install -y pandoc` (pede sudo).
- **`linux` (Arch Linux):** instala o pacote `pandoc-cli` com `pacman -S --needed --noconfirm pandoc-cli` (pede sudo).
- **`omarchy`:** instala `pandoc-cli` com `omarchy pkg add pandoc-cli` (sem sudo).
- **`macos` (e edição `linux` no macOS e no Bluefin):** instala a fórmula `pandoc` pelo Homebrew (`brew install pandoc`, sem sudo).
- **`linux` (Windows):** instala o pacote `JohnMacFarlane.Pandoc` pelo `winget`.

A verificação executa `pandoc --version`. Numa segunda execução, se o comando já retorna código 0, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install pandoc --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch e Omarchy:** binário em `/usr/bin/pandoc` e dados padrão em `/usr/share/pandoc/`.
- **macOS e Bluefin:** binário no prefixo do Homebrew (`/opt/homebrew/bin/pandoc`, `/usr/local/bin/pandoc` ou `/home/linuxbrew/.linuxbrew/bin/pandoc`).
- **Windows:** pasta instalada pelo `winget` (`JohnMacFarlane.Pandoc`) adicionada ao `PATH`.
- **Templates e filtros do usuário:** `~/.local/share/pandoc/`, criada apenas se você adicionar templates ou filtros Lua próprios.

## Guia prático

Confira a versão instalada:

```bash
pandoc --version
```

Converta um arquivo Markdown para HTML:

```bash
pandoc livro.md -o livro.html
```

Gere um ebook EPUB a partir de Markdown:

```bash
pandoc livro.md -o livro.epub
```

Converta Markdown para Word (DOCX):

```bash
pandoc livro.md -o livro.docx
```

Aplique um template HTML próprio durante a conversão:

```bash
pandoc livro.md --template=modelo.html -o livro.html
```

Liste os formatos de entrada e saída suportados:

```bash
pandoc --list-input-formats
pandoc --list-output-formats | head
```

## Configuração

O SetupVibe não grava arquivo de configuração para o Pandoc nem define chaves específicas para ele. Templates, filtros Lua e arquivos `defaults` podem ser colocados em `~/.local/share/pandoc/` ou informados por flags (`--defaults`, `--template`).

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove pandoc --dry-run
```

Como o Pandoc é instalado pelo gerenciador nativo (`apt-get`, `pacman`, `brew` ou `winget`), o SetupVibe protege o pacote por padrão e exige `--include-native` (`setupvibe linux remove pandoc --include-native`). Na `omarchy`, a remoção é recusada porque a distribuição gerencia pacotes do sistema. Arquivos pessoais em `~/.local/share/pandoc/` não são apagados.

## Problemas comuns

- **Erro ao gerar PDF diretamente (`pdflatex not found`):** o Pandoc usa LaTeX por padrão para saída `.pdf`, mas o kit [Documentos](../../kits/documents.md) gera PDFs com HTML/CSS via [WeasyPrint](weasyprint.md). Passe `--pdf-engine=weasyprint` (por exemplo `pandoc livro.md --pdf-engine=weasyprint -o livro.pdf`) ou converta para HTML e passe ao `weasyprint`.
- **Diferença de flags entre a versão do APT e a documentação mais recente:** distribuições LTS podem trazer uma versão anterior do Pandoc. Confira a versão instalada com `pandoc --version` e as opções suportadas com `pandoc --help`.

## Links

- [Site oficial do Pandoc](https://pandoc.org/)
- [Manual oficial do Pandoc](https://pandoc.org/MANUAL.html)
- Kit: [Documentos](../../kits/documents.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
