# WeasyPrint

<!-- setupvibe:catalog:start -->

**WeasyPrint**: Geração de PDF a partir de HTML e CSS.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `weasyprint` | - | sim |
| `debian` | `native` | `weasyprint` | - | sim |
| `mint` | `native` | `weasyprint` | - | sim |
| `zorin` | `native` | `weasyprint` | - | sim |
| `arch` | `native` | `python-weasyprint` | - | sim |
| `omarchy` | `native` | `python-weasyprint` | - | não |
| `bluefin` | `brew` | `weasyprint` | - | não |
| `macos` | `brew` | `weasyprint` | - | não |
| `wsl` | `native` | `weasyprint` | - | sim |

- **Dependências:** [mise](../system/mise.md)
- **Verificação:** `weasyprint --version`
- **Kits:** [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://weasyprint.org/), [Documentação oficial](https://doc.courtbouillon.org/weasyprint/stable/)

<!-- setupvibe:catalog:end -->

## O que é

O WeasyPrint converte páginas HTML e folhas de estilo CSS em arquivos PDF paginados, com suporte a `@page`, margens, cabeçalhos, rodapés e fontes do sistema. Ele integra o kit [Documentos](../../kits/documents.md) para gerar PDFs finais de ebooks e apostilas.

## Como o SetupVibe instala

O WeasyPrint acompanha a versão do gerenciador de pacotes de cada sistema (`distro`) no Linux e macOS, e usa Conda via `mise` no Windows:

- **`linux`, `remote` e `server` (Debian, Ubuntu, Mint, Zorin e WSL):** instala `weasyprint` com `apt-get install -y weasyprint` (pede sudo).
- **`linux` (Arch Linux):** instala `python-weasyprint` com `pacman -S --needed --noconfirm python-weasyprint` (pede sudo).
- **`omarchy`:** instala `python-weasyprint` com `omarchy pkg add python-weasyprint` (sem sudo).
- **`macos` (e edição `linux` no macOS e no Bluefin):** instala a fórmula `weasyprint` pelo Homebrew (`brew install weasyprint`, sem sudo).
- **`linux` (Windows):** instala pelo `mise` via backend Conda na versão `69.0` (`conda:weasyprint@69.0`), motivo pelo qual o item declara `mise` em `requires` em `linux`, `remote` e `macos`.

A verificação executa `weasyprint --version`. Numa segunda execução, se o comando já retorna código 0, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install weasyprint --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch e Omarchy:** executável em `/usr/bin/weasyprint` e módulos Python no diretório `site-packages` do sistema.
- **macOS e Bluefin:** executável no prefixo do Homebrew (`/opt/homebrew/bin/weasyprint`, `/usr/local/bin/weasyprint` ou `/home/linuxbrew/.linuxbrew/bin/weasyprint`).
- **Windows (`linux` via `mise`):** instalação em `%LOCALAPPDATA%\mise\installs` e shim em `%LOCALAPPDATA%\mise\shims`.

## Guia prático

Confira a versão instalada:

```bash
weasyprint --version
```

Gere um PDF a partir de um arquivo HTML local:

```bash
weasyprint pagina.html pagina.pdf
```

Aplique uma folha de estilo CSS extra na renderização:

```bash
weasyprint -s estilo.css pagina.html pagina.pdf
```

Force o tipo de mídia `print` para aplicar regras `@media print`:

```bash
weasyprint -m print pagina.html pagina.pdf
```

Gere um PDF em conformidade com PDF/A-3B para arquivamento:

```bash
weasyprint --pdf-variant pdf/a-3b pagina.html pagina.pdf
```

## Configuração

O WeasyPrint não usa arquivo de configuração persistente e o SetupVibe não define chaves específicas para ele. A resolução de fontes depende do [Fontconfig](fontconfig.md) instalado no sistema.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove weasyprint --dry-run
```

Em sistemas que usam pacote nativo ou Homebrew, o SetupVibe protege o pacote por padrão e exige `--include-native` (`setupvibe linux remove weasyprint --include-native`). Na `omarchy`, a remoção é recusada porque a distribuição gerencia pacotes do sistema. No Windows (via `mise`), a remoção executa `mise unuse --global --yes conda:weasyprint`.

## Problemas comuns

- **Fontes personalizadas não aparecem no PDF gerado:** o WeasyPrint consulta o cache do [Fontconfig](fontconfig.md). Confirme se a fonte está registrada com `fc-match "<nome da fonte>"` e atualize o cache com `fc-cache -f`.
- **Erro de biblioteca Pango/Cairo/GObject no macOS ou Linux:** garanta que o pacote completo foi instalado pelo método oficial do SetupVibe rodando `setupvibe linux install weasyprint --force` e confira o resultado com `weasyprint --info`.

## Links

- [Site oficial do WeasyPrint](https://weasyprint.org/)
- [Documentação do WeasyPrint](https://doc.courtbouillon.org/weasyprint/stable/)
- Kit: [Documentos](../../kits/documents.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [mise](../../conceitos/mise.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
