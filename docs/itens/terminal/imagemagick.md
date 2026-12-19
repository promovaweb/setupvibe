# ImageMagick

<!-- setupvibe:catalog:start -->

**ImageMagick**: Recorte e conversão de imagens.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `conda:imagemagick@7.1.2_31` | - | não |
| `debian` | `mise` | `conda:imagemagick@7.1.2_31` | - | não |
| `mint` | `mise` | `conda:imagemagick@7.1.2_31` | - | não |
| `zorin` | `mise` | `conda:imagemagick@7.1.2_31` | - | não |
| `arch` | `mise` | `conda:imagemagick@7.1.2_31` | - | não |
| `omarchy` | `native` | `imagemagick` | - | não |
| `bluefin` | `brew` | `imagemagick` | - | não |
| `macos` | `brew` | `imagemagick` | - | não |
| `wsl` | `mise` | `conda:imagemagick@7.1.2_31` | - | não |

- **Dependências:** [mise](../system/mise.md)
- **Verificação:** `magick -version`
- **Kits:** [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://imagemagick.org/), [Documentação oficial](https://imagemagick.org/script/command-line-processing.php)

<!-- setupvibe:catalog:end -->

## O que é

O ImageMagick converte, redimensiona, recorta e compõe imagens pela linha de comando usando o utilitário `magick` (ImageMagick 7). Ele integra o kit [Documentos](../../kits/documents.md) e também é dependência de [ffmpeg e ImageMagick](media-tools.md), atendendo a geração de capas, miniaturas e figuras em scripts editoriais.

## Como o SetupVibe instala

O item declara `mise` em `requires` em todas as edições e escolhe o método conforme o sistema operacional para garantir o binário `magick` (versão 7):

- **`linux`, `remote` e `server` (Debian, Ubuntu, Mint, Zorin, WSL e Arch Linux):** instala pelo `mise` via backend Conda na versão `7.1.2_31` (`conda:imagemagick@7.1.2_31`), rodando `mise use --global --yes conda:imagemagick@7.1.2_31` com `MISE_LOCKFILE=false` e sem pedir sudo. O backend Conda garante o ImageMagick 7 mesmo em distribuições cujo APT ainda traz a série 6 (`convert`).
- **`macos` (e edição `linux` no macOS e no Bluefin):** instala a fórmula `imagemagick` pelo Homebrew (`brew install imagemagick`, sem sudo).
- **`omarchy`:** instala o pacote `imagemagick` com `omarchy pkg add imagemagick` (sem sudo).
- **`linux` (Windows):** instala o pacote `ImageMagick.ImageMagick` pelo `winget`.

A verificação executa `magick -version`. Numa segunda execução, se o comando já retorna código 0, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install imagemagick --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL e Arch (`mise`):** instalação em `~/.local/share/mise/installs/conda-imagemagick/7.1.2_31/`, shim em `~/.local/share/mise/shims/magick` e entrada em `~/.config/mise/config.toml`.
- **macOS e Bluefin (`brew`):** binário `magick` no prefixo do Homebrew (`/opt/homebrew/bin`, `/usr/local/bin` ou `/home/linuxbrew/.linuxbrew/bin`).
- **Omarchy (`native`):** binário em `/usr/bin/magick`.
- **Windows (`winget`):** pasta padrão de instalação do ImageMagick registrada no `PATH` do Windows.

## Guia prático

Confira a versão instalada e os delegados habilitados (JPEG, PNG, WebP, SVG):

```bash
magick -version
```

Redimensione uma imagem preservando a proporção (largura de 800 px):

```bash
magick entrada.png -resize 800x saida.png
```

Recorte e centralize uma miniatura quadrada de 400x400:

```bash
magick entrada.png -resize 400x400^ -gravity center -extent 400x400 miniatura.png
```

Converta de PNG para JPG ou WebP:

```bash
magick capa.png capa.jpg
```

Liste todos os formatos de imagem suportados pela instalação:

```bash
magick -list format
```

Redimensione um lote de imagens na pasta atual com `mogrify`:

```bash
magick mogrify -resize 50% *.jpg
```

## Configuração

O SetupVibe não cria arquivo de configuração para o ImageMagick nem define chaves específicas para ele. Caso precise ajustar limites de memória, disco ou políticas de segurança (como leitura de PDF), crie ou edite `policy.xml` no diretório de configuração do ImageMagick indicado por `magick -list policy`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove imagemagick --dry-run
```

Se `media-tools` estiver selecionado no inventário, o SetupVibe avisa que ele depende de `imagemagick` e exige `--force` (ou a remoção prévia de `media-tools`). Em sistemas que usam `mise`, a remoção executa `mise unuse --global --yes conda:imagemagick`. Em sistemas com `brew` ou `winget`, exige `--include-native`. Na `omarchy`, a remoção é recusada porque a distribuição gerencia pacotes do sistema.

## Problemas comuns

- **Erro `magick: command not found` em sistemas que só têm ImageMagick 6 (`convert`):** o ImageMagick 6 do APT não fornece o comando `magick`. Confirme se os shims do `mise` estão no `PATH` com `which magick` e `setupvibe linux doctor`, ou reinstale com `setupvibe linux install imagemagick --force`.
- **Erro de política ao ler PDF ou PS (`attempt to perform an operation not allowed by the security policy`):** algumas compilações restringem PDF em `policy.xml`. Confirme os limites ativos com `magick -list policy` ou use [Poppler](poppler.md) (`pdftoppm` / `pdftocairo`) para rasterizar PDFs.

## Links

- [Site oficial do ImageMagick](https://imagemagick.org/)
- [Documentação de linha de comando](https://imagemagick.org/script/command-line-processing.php)
- [Repositório oficial do ImageMagick](https://github.com/ImageMagick/ImageMagick)
- Kit: [Documentos](../../kits/documents.md)
- Item relacionado: [ffmpeg e ImageMagick](media-tools.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
