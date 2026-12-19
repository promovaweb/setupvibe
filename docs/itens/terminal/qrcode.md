# qrcode

<!-- setupvibe:catalog:start -->

**qrcode**: Comando `qr` para gerar QR codes no terminal.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `8.2` | `exact` | opcional | - |
| `macos` | `8.2` | `exact` | opcional | - |
| `linux` | `8.2` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:qrcode@8.2` | - | não |
| `debian` | `mise` | `pipx:qrcode@8.2` | - | não |
| `mint` | `mise` | `pipx:qrcode@8.2` | - | não |
| `zorin` | `mise` | `pipx:qrcode@8.2` | - | não |
| `arch` | `mise` | `pipx:qrcode@8.2` | - | não |
| `bluefin` | `mise` | `pipx:qrcode@8.2` | - | não |
| `macos` | `mise` | `pipx:qrcode@8.2` | - | não |
| `wsl` | `mise` | `pipx:qrcode@8.2` | - | não |

- **Dependências:** [uv](../languages/uv.md)
- **Verificação:** `qr --help`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://github.com/lincolnloop/python-qrcode)

<!-- setupvibe:catalog:end -->

## O que é

O pacote `qrcode` (`python-qrcode`) fornece o comando `qr`, que gera QR codes diretamente no terminal ou exporta imagens em PNG e SVG a partir de qualquer texto ou URL. Ele serve para transferir links da máquina para o celular ou gerar códigos em scripts sem depender de serviços externos.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `qrcode` pelo `mise` usando o backend `pipx` na versão exata `8.2` (`pipx:qrcode@8.2`), rodando `mise use --global --yes pipx:qrcode@8.2` com `MISE_LOCKFILE=false` e sem pedir sudo. O item declara `uv` em `requires`, então o `uv` é instalado antes para provisionar o ambiente Python isolado da ferramenta.

A verificação executa `qr --help` e confere o código de saída 0. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install qrcode --dry-run
```

## Onde ficam os arquivos

- **Instalação e shim (`linux`, `remote` e `macos`):** ambiente isolado em `~/.local/share/mise/installs/pipx-qrcode/8.2/`, shim em `~/.local/share/mise/shims/qr` e entrada global em `~/.config/mise/config.toml`.

## Guia prático

Confira as opções aceitas pelo comando `qr`:

```bash
qr --help
```

Imprima um QR code direto no terminal para escanear com o celular:

```bash
qr "https://promovaweb.com"
```

Salve o QR code em formato SVG (não depende de Pillow):

```bash
qr "https://promovaweb.com" --factory=svg --output=site.svg
```

Gere um QR code com nível máximo de correção de erro (`H`):

```bash
qr "https://promovaweb.com" --error-correction=H --factory=svg --output=site-h.svg
```

## Configuração

O `qrcode` não usa arquivo de configuração persistente e o SetupVibe não define chaves específicas para ele. Todas as opções são passadas diretamente como argumentos do comando `qr`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove qrcode --dry-run
```

A remoção executa `mise unuse --global --yes pipx:qrcode`, retirando a ferramenta e o shim `qr` do `mise`. Itens adotados de instalações anteriores exigem `--force`.

## Problemas comuns

- **Erro ao exportar PNG (`ModuleNotFoundError: No module named 'PIL'`):** o pacote base `qrcode` gera ASCII no terminal e SVG sem dependências extras; para gravar PNG é necessário o extra `pil` (Pillow). Use `--factory=svg --output=code.svg` e, se precisar de PNG, converta com `magick code.svg code.png` do [ImageMagick](imagemagick.md).
- **QR code no terminal aparece distorcido:** o tamanho da fonte ou a largura da janela do terminal está muito pequena para o texto codificado. Aumente a janela ou gere um arquivo SVG com `--factory=svg`.
- **Falha na instalação por ausência do `uv`:** confirme com `uv --version` e instale o `uv` primeiro com `setupvibe linux install uv`.

## Links

- [Repositório oficial do python-qrcode](https://github.com/lincolnloop/python-qrcode)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
