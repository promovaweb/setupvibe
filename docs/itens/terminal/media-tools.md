# ffmpeg and ImageMagick

<!-- setupvibe:catalog:start -->

**ffmpeg and ImageMagick**: Conversão de áudio, vídeo e imagem.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | opcional | - |
| `macos` | `distro` | `distro` | opcional | - |
| `omarchy` | `distro` | `distro` | opcional | - |
| `linux` | `distro` | `distro` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `ffmpeg` | - | sim |
| `debian` | `native` | `ffmpeg` | - | sim |
| `mint` | `native` | `ffmpeg` | - | sim |
| `zorin` | `native` | `ffmpeg` | - | sim |
| `arch` | `native` | `ffmpeg` | - | sim |
| `omarchy` | `native` | `ffmpeg` | - | não |
| `bluefin` | `brew` | `ffmpeg` | - | não |
| `macos` | `brew` | `ffmpeg` | - | não |
| `wsl` | `native` | `ffmpeg` | - | sim |

- **Dependências:** [ImageMagick](./imagemagick.md)
- **Verificação:** `ffmpeg -version`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://ffmpeg.org/), [Documentação oficial](https://ffmpeg.org/documentation.html)

<!-- setupvibe:catalog:end -->

## O que é

O item `media-tools` é um grupo que reúne as duas ferramentas principais de processamento de mídia na linha de comando:

- **`ffmpeg`:** converte, recorta, redimensiona, extrai faixas e transcodifica áudio e vídeo (instalado diretamente por este item, junto com `ffprobe`).
- **[ImageMagick](imagemagick.md) (`magick`):** converte, recorta e redimensiona imagens (puxado automaticamente pela dependência `requires: ["imagemagick"]`).

Juntos, cobrem conversões de vídeo, áudio e imagem sem abrir programas gráficos.

## Como o SetupVibe instala

Antes de instalar o `ffmpeg`, o SetupVibe resolve a dependência `imagemagick` (que por sua vez exige `mise` onde aplicável). Em seguida instala o `ffmpeg` na versão do gerenciador nativo de cada sistema (`distro`):

- **`linux` e `remote` (Debian, Ubuntu, Mint, Zorin e WSL):** instala `ffmpeg` com `apt-get install -y ffmpeg` (pede sudo).
- **`linux` (Arch Linux):** instala `ffmpeg` com `pacman -S --needed --noconfirm ffmpeg` (pede sudo).
- **`omarchy`:** instala `ffmpeg` com `omarchy pkg add ffmpeg` (sem sudo).
- **`macos` (e edição `linux` no macOS e no Bluefin):** instala a fórmula `ffmpeg` pelo Homebrew (`brew install ffmpeg`, sem sudo).
- **`linux` (Windows):** instala o pacote `Gyan.FFmpeg` pelo `winget`.

A verificação deste item executa `ffmpeg -version` (o ImageMagick tem sua própria verificação `magick -version` no item `imagemagick`). Numa segunda execução, se o comando já retorna código 0, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install media-tools --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch e Omarchy:** binários `ffmpeg` e `ffprobe` em `/usr/bin/`.
- **macOS e Bluefin:** binários no prefixo do Homebrew (`/opt/homebrew/bin`, `/usr/local/bin` ou `/home/linuxbrew/.linuxbrew/bin`).
- **Windows:** pasta instalada pelo `winget` (`Gyan.FFmpeg`) adicionada ao `PATH`.
- **ImageMagick:** segue os caminhos descritos na página [ImageMagick](imagemagick.md).

## Guia prático

Confira as versões das duas ferramentas do grupo:

```bash
ffmpeg -version
magick -version
```

Converta um vídeo MOV para MP4 mantendo compatibilidade ampla:

```bash
ffmpeg -i entrada.mov saida.mp4
```

Extraia apenas a trilha de áudio de um vídeo:

```bash
ffmpeg -i video.mp4 -vn audio.m4a
```

Redimensione uma foto para largura máxima de 1200 px usando o ImageMagick:

```bash
magick foto.jpg -resize 1200x foto-1200.jpg
```

Converta uma imagem PNG para WebP:

```bash
magick foto.png foto.webp
```

Liste os formatos suportados pelo `ffmpeg`:

```bash
ffmpeg -formats
```

## Configuração

O SetupVibe não grava arquivo de configuração para o `ffmpeg` nem para o `media-tools` e não define chaves específicas para ele.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove media-tools --dry-run
```

Como o `ffmpeg` é instalado pelo gerenciador nativo (`apt-get`, `pacman`, `brew` ou `winget`), o SetupVibe protege o pacote por padrão e exige `--include-native` (`setupvibe linux remove media-tools --include-native`). Na `omarchy`, a remoção é recusada porque a distribuição gerencia pacotes do sistema. Remover `media-tools` remove apenas o `ffmpeg`; o `imagemagick` permanece instalado até você removê-lo separadamente com `setupvibe linux remove imagemagick`.

## Problemas comuns

- **Codec ausente ao converter vídeo (`Unknown encoder`):** a compilação da distro pode omitir encoders proprietários. Confirme os codecs disponíveis com `ffmpeg -encoders | grep <codec>` ou escolha um codec aberto suportado (como `libx264` ou `libvpx-vp9`).
- **`magick` não encontrado mesmo com `ffmpeg` funcionando:** o item `imagemagick` falhou ou os shims do `mise` não estão no `PATH`. Rode `setupvibe linux check` e `setupvibe linux install imagemagick`.

## Links

- [Site oficial do ffmpeg](https://ffmpeg.org/)
- [Documentação do ffmpeg](https://ffmpeg.org/documentation.html)
- [Site oficial do ImageMagick](https://imagemagick.org/)
- Item incluído por dependência: [ImageMagick](imagemagick.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
