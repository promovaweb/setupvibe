# UnZip

<!-- setupvibe:catalog:start -->

**UnZip**: Inspeção do conteúdo do EPUB.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `unzip` | - | sim |
| `debian` | `native` | `unzip` | - | sim |
| `mint` | `native` | `unzip` | - | sim |
| `zorin` | `native` | `unzip` | - | sim |
| `arch` | `native` | `unzip` | - | sim |
| `omarchy` | `native` | `unzip` | - | não |
| `bluefin` | `preinstalled` | Included in the Fedora base image as /usr/bin/unzip. | - | - |
| `macos` | `preinstalled` | Included in macOS as /usr/bin/unzip. | - | - |
| `wsl` | `native` | `unzip` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `unzip -v`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://infozip.sourceforge.net/)

<!-- setupvibe:catalog:end -->

## O que é

O UnZip (`unzip`) lista, testa e extrai arquivos no formato ZIP. Ele integra o kit [Base](../../kits/base.md) porque o próprio SetupVibe usa `unzip -o -q` nos itens instalados pelo método `archive` (como [Nerd Fonts](../shell/nerd-fonts.md)) e porque arquivos EPUB são pacotes ZIP inspecionados em verificações editoriais.

## Como o SetupVibe instala

O UnZip segue a versão do gerenciador do sistema (`distro`), sem dependências extras declaradas antes dele:

- **`linux`, `remote` e `server` (Debian, Ubuntu, Mint, Zorin e WSL):** instala `unzip` com `apt-get install -y unzip` (pede sudo).
- **`linux` (Arch Linux):** instala `unzip` com `pacman -S --needed --noconfirm unzip` (pede sudo).
- **`omarchy`:** instala `unzip` com `omarchy pkg add unzip` (sem sudo).
- **`macos` e `bluefin` (edições `macos` e `linux`):** marcado como `preinstalled`, pois `/usr/bin/unzip` já acompanha o macOS e a imagem base do Fedora.
- **`linux` (Windows):** instala `GnuWin32.UnZip` pelo `winget`.

A verificação executa `unzip -v`. Numa segunda execução, se o comando já retorna código 0, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install unzip --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch, Omarchy, macOS e Bluefin:** binário em `/usr/bin/unzip`.
- **Windows:** pasta instalada pelo `winget` (`GnuWin32.UnZip`) adicionada ao `PATH`.

## Guia prático

Confira a versão e a compilação instalada:

```bash
unzip -v
```

Liste os arquivos dentro de um ZIP ou de um ebook EPUB sem extrair:

```bash
unzip -l livro.epub
```

Extraia todo o conteúdo para uma pasta de destino:

```bash
unzip arquivo.zip -d destino
```

Imprima um arquivo interno direto na saída padrão (útil para inspecionar metadados de EPUB com `xmllint`):

```bash
unzip -p livro.epub META-INF/container.xml
```

Teste a integridade de um arquivo ZIP sem gravar nada em disco:

```bash
unzip -t arquivo.zip
```

## Configuração

O UnZip não usa arquivo de configuração persistente e o SetupVibe não define chaves específicas para ele.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove unzip --dry-run
```

Como o UnZip é instalado pelo gerenciador nativo (`apt-get`, `pacman` ou `winget`), o SetupVibe protege o pacote por padrão e exige `--include-native` (`setupvibe linux remove unzip --include-native`). No `macos`, `bluefin` e `omarchy`, a remoção é recusada porque o binário pertence ao sistema. Tenha atenção antes de remover, pois instalações pelo método `archive` (como `nerd-fonts`) precisam do `unzip`.

## Problemas comuns

- **Falha ao extrair `nerd-fonts` ou outro item `archive` (`unzip: not found`):** o pacote não foi instalado antes. Rode `setupvibe linux install unzip` e repita a instalação do item.
- **Nomes com acento aparecem corrompidos em ZIPs vindos do Windows:** use `-O cp850` ou `-O utf-8` quando a compilação suportar seleção de codificação, ou confira os nomes com `unzip -l`.

## Links

- [Site oficial do Info-ZIP (UnZip)](https://infozip.sourceforge.net/)
- Kit: [Base](../../kits/base.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
