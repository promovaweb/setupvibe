# Poppler

<!-- setupvibe:catalog:start -->

**Poppler**: Extração de texto, fontes e imagens das páginas do PDF.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `poppler-utils` | - | sim |
| `debian` | `native` | `poppler-utils` | - | sim |
| `mint` | `native` | `poppler-utils` | - | sim |
| `zorin` | `native` | `poppler-utils` | - | sim |
| `arch` | `native` | `poppler` | - | sim |
| `omarchy` | `native` | `poppler` | - | não |
| `bluefin` | `brew` | `poppler` | - | não |
| `macos` | `brew` | `poppler` | - | não |
| `wsl` | `native` | `poppler-utils` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `pdftocairo -v && pdfunite -v && pdftoppm -v && pdffonts -v` (saída esperada: `^pdftocairo version`)
- **Kits:** [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://poppler.freedesktop.org/)

<!-- setupvibe:catalog:end -->

## O que é

O Poppler é a biblioteca de renderização de PDF acompanhada por utilitários de linha de comando (`pdftocairo`, `pdfunite`, `pdftoppm`, `pdffonts`, `pdftotext` e `pdfinfo`). Ele integra o kit [Documentos](../../kits/documents.md) para converter páginas de PDF em imagens, unir arquivos, extrair texto e conferir fontes embutidas.

## Como o SetupVibe instala

O Poppler segue a versão do gerenciador de pacotes de cada sistema (`distro`), sem fixação de versão exata e sem dependências extras declaradas antes dele:

- **`linux`, `remote` e `server` (Debian, Ubuntu, Mint, Zorin e WSL):** instala `poppler-utils` com `apt-get install -y poppler-utils` (pede sudo).
- **`linux` (Arch Linux):** instala `poppler` com `pacman -S --needed --noconfirm poppler` (pede sudo).
- **`omarchy`:** instala `poppler` com `omarchy pkg add poppler` (sem sudo).
- **`macos` (e edição `linux` no macOS e no Bluefin):** instala a fórmula `poppler` pelo Homebrew (`brew install poppler`, sem sudo).
- **`linux` (Windows):** instala o pacote `oschwartz10612.Poppler` pelo `winget`.

A verificação executa `pdftocairo -v && pdfunite -v && pdftoppm -v && pdffonts -v` e confere a regex `^pdftocairo version` na saída. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install poppler --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch e Omarchy:** utilitários em `/usr/bin/` (`pdftocairo`, `pdfunite`, `pdftoppm`, `pdffonts`, `pdftotext`, `pdfinfo`).
- **macOS e Bluefin:** binários no prefixo do Homebrew (`/opt/homebrew/bin`, `/usr/local/bin` ou `/home/linuxbrew/.linuxbrew/bin`).
- **Windows:** binários da instalação `oschwartz10612.Poppler` via `winget` adicionados ao `PATH`.

## Guia prático

Confira os quatro binários verificados pelo SetupVibe:

```bash
pdftocairo -v && pdfunite -v && pdftoppm -v && pdffonts -v
```

Converta a primeira página de um PDF em imagem PNG (útil para gerar miniaturas e conferir layout):

```bash
pdftoppm -png -f 1 -l 1 arquivo.pdf capa
```

Junte dois ou mais arquivos PDF em um único arquivo:

```bash
pdfunite parte1.pdf parte2.pdf completo.pdf
```

Liste as fontes embutidas e seus tipos em um PDF:

```bash
pdffonts arquivo.pdf
```

Extraia o texto de um PDF direto para a saída padrão:

```bash
pdftotext arquivo.pdf -
```

## Configuração

O Poppler não utiliza arquivo de configuração persistente e o SetupVibe não define chaves específicas para ele.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove poppler --dry-run
```

Como o Poppler é instalado pelo gerenciador nativo (`apt-get`, `pacman`, `brew` ou `winget`), o SetupVibe protege o pacote por padrão e exige `--include-native` (`setupvibe linux remove poppler --include-native`). Na `omarchy`, a remoção é recusada porque a distribuição gerencia pacotes do sistema.

## Problemas comuns

- **Fontes saem substituídas ou serrilhadas ao renderizar páginas com `pdftoppm` ou `pdftocairo`:** a fonte usada no PDF não foi embutida e não existe na máquina. Confirme com `pdffonts arquivo.pdf` (coluna `emb`) e verifique com `fc-match` do [Fontconfig](fontconfig.md).
- **`pdfunite` falha em PDF criptografado ou protegido:** o Poppler recusa mesclar arquivos com senha de proprietário sem a credencial. Confira metadados e criptografia com `pdfinfo arquivo.pdf`.

## Links

- [Site oficial do Poppler](https://poppler.freedesktop.org/)
- Kit: [Documentos](../../kits/documents.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
