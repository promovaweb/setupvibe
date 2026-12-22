# Documentos

<!-- setupvibe:catalog:start -->

**Documentos**: Conversão de documentos e mídia: Pandoc, WeasyPrint, Poppler, Calibre e ImageMagick.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Pandoc](../itens/terminal/pandoc.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [WeasyPrint](../itens/terminal/weasyprint.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 3 | [Poppler](../itens/terminal/poppler.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 4 | [xmllint](../itens/terminal/xmllint.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 5 | [Fontconfig](../itens/terminal/fontconfig.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 6 | [Calibre](../itens/terminal/calibre.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 7 | [ImageMagick](../itens/terminal/imagemagick.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 8 | [Playwright Chromium](../itens/terminal/playwright-chromium.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 9 | [markdownlint-cli](../itens/terminal/markdownlint-cli.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `documents` monta a cadeia completa de produção, validação e conversão de documentos, relatórios, PDFs estilizados em HTML/CSS, ebooks (EPUB e MOBI) e imagens pela linha de comando. Ele reúne Pandoc, WeasyPrint, Poppler, `xmllint`, Fontconfig, Calibre (`ebook-convert`), ImageMagick e Playwright Chromium headless.

É indicado para quem produz ebooks, apostilas, documentação editorial, PDFs automatizados, capas ou pipelines de mídia.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos`, `omarchy` e `server`.
- **Pré-requisito do SetupVibe:** conclua `setupvibe <edição> init` antes de instalar o kit.
- **Permissões, disco e rede:** vários itens do kit (`pandoc`, `weasyprint`, `poppler`, `xmllint`, `fontconfig`, `calibre`) são pacotes nativos que pedem `sudo` no Linux (`root` na `server`). O `calibre` e o `playwright-chromium` baixam pacotes maiores (centenas de megabytes), então garanta espaço livre em disco e boa conexão.
- **Compatibilidade por sistema:** em sistemas sem pacote nativo suportado para o Calibre, o catálogo marca `calibre` como `unsupported` com o motivo explícito no plano.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque por `remote`, `macos`, `omarchy` ou `server` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show documents
```

A saída exibe o resumo do kit, os oito itens na ordem de instalação e o status atual de cada ferramenta.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe linux bundle install documents --dry-run
```

O comando lista os pacotes nativos, a instalação do ImageMagick pelo `mise` e o download do Chromium do Playwright sem alterar nada na máquina.

### 3. Leia o plano

Confira quais passos usam `sudo` e o papel de cada item:

- **Conversão de texto e ebooks:** [Pandoc](../itens/terminal/pandoc.md) converte entre Markdown, HTML, DOCX, EPUB e PDF; [WeasyPrint](../itens/terminal/weasyprint.md) renderiza HTML e CSS em PDF editorial; [Calibre](../itens/terminal/calibre.md) fornece `ebook-convert` para gerar e validar EPUB e MOBI; [xmllint](../itens/terminal/xmllint.md) valida XML, XHTML e SVGs.
- **Inspeção, fontes e mídia:** [Poppler](../itens/terminal/poppler.md) traz `pdfinfo`, `pdftoppm` e `pdftotext` para inspecionar e rasterizar PDFs; [Fontconfig](../itens/terminal/fontconfig.md) gerencia e atualiza o cache de fontes (`fc-list`, `fc-cache`); [ImageMagick](../itens/terminal/imagemagick.md) processa e converte imagens via `magick`; [Playwright Chromium](../itens/terminal/playwright-chromium.md) disponibiliza o navegador headless para capturas e renderização de páginas.

### 4. Instale o kit (com `--exclude` opcional)

```bash
setupvibe linux bundle install documents
```

Se você precisa apenas gerar PDFs com Pandoc e WeasyPrint e quer evitar o download grande do Calibre ou do Chromium, exclua os itens que não vai usar:

```bash
setupvibe linux bundle install documents --exclude calibre
```

### 5. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` (`magick`) e os binários instalados no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Documentos** na visão **Pacotes** e pressione `Enter`. Use `espaço` para desmarcar itens (como `calibre` ou `playwright-chromium`) e pressione `i` para confirmar.
- **Na interface web** (`linux`, `remote`, `omarchy` e `server`): abra **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Documentos** (`/inventory/kit-documents`), ajuste as chaves e clique em **Instalar**.

## Conferir

Valide os itens e o ambiente com o SetupVibe:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirme as versões e gere um PDF de teste curto em `/tmp`:

```bash
pandoc --version
weasyprint --version
ebook-convert --version
magick --version
printf '<h1>Teste SetupVibe</h1>\n' | weasyprint - /tmp/teste-doc.pdf
pdfinfo /tmp/teste-doc.pdf | head -n 6
```

Remova `/tmp/teste-doc.pdf` ao confirmar que o arquivo foi gerado e lido pelo `pdfinfo`.

## Remover

Remova os itens individualmente, começando pela prévia com `--dry-run`. Para itens instalados pelo `mise` (como `imagemagick`):

```bash
setupvibe linux remove imagemagick --dry-run
setupvibe linux remove imagemagick
```

Para os pacotes nativos do sistema (`pandoc`, `weasyprint`, `poppler`, `xmllint`, `fontconfig`, `calibre`), passe `--include-native`:

```bash
setupvibe linux remove pandoc --include-native --dry-run
```

**O que fica na máquina:** fontes copiadas manualmente em `~/.local/share/fonts`, documentos e PDFs gerados nos seus projetos e o cache do navegador em `~/.cache/ms-playwright` caso não seja removido manualmente.

## Problemas comuns

- **PDF gerado pelo WeasyPrint cai na fonte padrão em vez da fonte esperada:** o cache do Fontconfig não conhece a fonte ou a fonte não está instalada em `~/.local/share/fonts`. Confirme com `fc-list | grep -i <nome-da-fonte>` e atualize o cache com `fc-cache -f`.
- **Erro ao converter PDF com ImageMagick (`not authorized`):** a política padrão do ImageMagick da distribuição bloqueia leitura de PDFs. Confirme com `which -a magick` se você está usando a versão instalada pelo `mise` (que não impõe a política restritiva do pacote antigo da distro).
- **Playwright Chromium falha ao abrir por falta de biblioteca gráfica compartilhada:** faltam bibliotecas nativas de sistema em uma VPS mínima. Confirme com `setupvibe linux doctor` e reinstale o item com `setupvibe linux install playwright-chromium`.

Veja também [Kits](../conceitos/kits.md) e [Métodos de instalação](../conceitos/metodos-de-instalacao.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
