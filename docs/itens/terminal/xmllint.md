# xmllint

<!-- setupvibe:catalog:start -->

**xmllint**: Validação dos arquivos XML do EPUB.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `libxml2-utils` | - | sim |
| `debian` | `native` | `libxml2-utils` | - | sim |
| `mint` | `native` | `libxml2-utils` | - | sim |
| `zorin` | `native` | `libxml2-utils` | - | sim |
| `arch` | `native` | `libxml2` | - | sim |
| `omarchy` | `native` | `libxml2` | - | não |
| `bluefin` | `preinstalled` | Included in the Fedora base image as /usr/bin/xmllint. | - | - |
| `macos` | `preinstalled` | Included in macOS as /usr/bin/xmllint. | - | - |
| `wsl` | `native` | `libxml2-utils` | - | sim |

- **Dependências:** [mise](../system/mise.md)
- **Verificação:** `xmllint --version`
- **Kits:** [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://gitlab.gnome.org/GNOME/libxml2)

<!-- setupvibe:catalog:end -->

## O que é

O `xmllint`, distribuído como parte da biblioteca `libxml2`, verifica se arquivos XML e XHTML estão bem formados, formata a indentação e valida documentos contra esquemas XSD ou DTD. Ele integra o kit [Documentos](../../kits/documents.md) para validar os arquivos internos de pacotes EPUB (`META-INF/container.xml`, `content.opf` e capítulos XHTML).

## Como o SetupVibe instala

O `xmllint` acompanha o pacote nativo ou pré-instalado do sistema (`distro`) no Linux e macOS, e usa Conda via `mise` no Windows:

- **`linux`, `remote` e `server` (Debian, Ubuntu, Mint, Zorin e WSL):** instala `libxml2-utils` com `apt-get install -y libxml2-utils` (pede sudo).
- **`linux` (Arch Linux):** instala `libxml2` com `pacman -S --needed --noconfirm libxml2` (pede sudo).
- **`omarchy`:** instala `libxml2` com `omarchy pkg add libxml2` (sem sudo).
- **`macos` e `bluefin` (edições `macos` e `linux`):** marcado como `preinstalled`, pois `/usr/bin/xmllint` já acompanha o macOS e a imagem base do Fedora.
- **`linux` (Windows):** instala pelo `mise` via backend Conda na versão `2.13.9` (`conda:libxml2@2.13.9`), motivo pelo qual o item declara `mise` em `requires` em `linux`, `remote` e `macos`.

A verificação executa `xmllint --version`. Numa segunda execução, se o comando já retorna código 0, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install xmllint --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Mint, Zorin, WSL, Arch, Omarchy, macOS e Bluefin:** binário em `/usr/bin/xmllint`.
- **Windows (`linux` via `mise`):** instalação em `%LOCALAPPDATA%\mise\installs` e shim em `%LOCALAPPDATA%\mise\shims`.

## Guia prático

Confira a versão da `libxml2` vinculada ao `xmllint`:

```bash
xmllint --version
```

Valide se um arquivo XML está bem formado sem imprimir o conteúdo (`--noout`):

```bash
xmllint --noout arquivo.xml
```

Formate e indente um arquivo XML para leitura:

```bash
xmllint --format arquivo.xml
```

Inspecione e formate o manifesto interno de um ebook EPUB combinado com `unzip`:

```bash
unzip -p livro.epub META-INF/container.xml | xmllint --format -
```

Valide um XML contra um esquema XSD:

```bash
xmllint --noout --schema esquema.xsd arquivo.xml
```

## Configuração

O `xmllint` não usa arquivo de configuração persistente e o SetupVibe não define chaves específicas para ele. O estilo de indentação do `--format` pode ser ajustado pela variável de ambiente `XMLLINT_INDENT`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove xmllint --dry-run
```

Em sistemas que usam pacote nativo (`apt-get` ou `pacman`), o SetupVibe protege o pacote por padrão e exige `--include-native` (`setupvibe linux remove xmllint --include-native`). No Arch, evite remover `libxml2` porque vários programas do sistema dependem da biblioteca. No `macos`, `bluefin` e `omarchy`, a remoção é recusada porque o binário pertence ao sistema. No Windows (via `mise`), a remoção executa `mise unuse --global --yes conda:libxml2`.

## Problemas comuns

- **Erro ao baixar DTD ou entidade externa durante validação:** por segurança, o `xmllint` bloqueia acesso à rede quando `--nonet` é usado ou em ambientes offline. Use `--noout` para checar apenas boa formação sem buscar DTDs remotos.
- **Saída inteira do XML polui o terminal ao validar:** passe `--noout` para imprimir apenas os erros encontrados e sair com código diferente de zero em caso de falha.

## Links

- [Repositório oficial da libxml2](https://gitlab.gnome.org/GNOME/libxml2)
- Kit: [Documentos](../../kits/documents.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [mise](../../conceitos/mise.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
