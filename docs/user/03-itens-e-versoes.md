# Itens e versões fixadas

O SetupVibe não instala o que estiver na versão mais nova do repositório de cada
fornecedor. Ele instala o que está na lista embutida no binário, com a versão
que aquela lista fixa e confere depois. Cada edição tem a sua, compilada dentro
do executável:

| Edição | Lista |
| --- | --- |
| `remote` | `desktop/inventory.json` filtrado para Debian, Ubuntu e WSL, sem itens gráficos e sem o módulo de segurança |
| `macos` | `desktop/inventory.json` filtrado para o macOS |
| `windows` | o kit nativo do Windows, descrito no capítulo [Windows e WSL](09-windows-e-wsl.md) |
| `wsl` | nenhuma: a edição administra distros, e os itens entram com `setupvibe remote` dentro delas |
| `omarchy` | `omarchy/inventory.json` |
| `desktop` | `desktop/inventory.json` inteiro |
| `server` | `server/inventory.json` |

Os exemplos deste capítulo usam a Remote. No macOS e no Omarchy, troque o
prefixo: os commands e as options são os mesmos.

Cada item dessa lista declara o id, o nome, a categoria, a versão, a política de
versão, as dependências, o método de instalação por sistema e o comando que
verifica o resultado. Quando você instala `node`, o binário não procura a
última versão: ele usa a entrada de `node` na lista, instala pelo método
daquele sistema e confere com o comando de verificação que a entrada declara.

## O que a versão de um item significa

A política de versão decide como o item é instalado e conferido.

| Política | Como funciona | Exemplo |
| --- | --- | --- |
| `exact` | versão fixada, instalada e conferida exatamente | Node 24.22.3 |
| `series` | pacote nativo preso em `major.minor` | nenhum item usa hoje |
| `minimum` | ferramenta que se atualiza sozinha; a verificação exige o piso | Claude Code |
| `commit` | fonte Git presa a um commit | ferramenta instalada por clone |
| `repository` | última estável de um repositório preso por impressão digital da chave | pacote de repositório APT |
| `distro` | pacote que vem do sistema | `build-essential` |
| `managed` | o instalador do fornecedor escolhe a versão | instalador oficial |
| `system` | configuração sem versão | bloco de configuração do WSL |

O `list` mostra a versão fixada, não a versão que está instalada. Para comparar
com a máquina, use `check`.

## Instalar

`setupvibe remote install <itens>` instala os itens citados e as dependências deles, na
ordem que a lista define. Um item que já passa na verificação é pulado e o
motivo aparece na saída.

![Inventário da edição Desktop com um item marcado para instalar](../images/tui/desktop-inventario.png)

```bash
setupvibe remote install docker
```

Numa máquina que vai receber dois runtimes e as ferramentas de terminal, o
`--dry-run` mostra as dependências que entram junto e o que já está pronto:

```bash
setupvibe remote install node php bat eza jq --dry-run
```

O plano mostra o método de cada item. Em Debian e Ubuntu, um pacote nativo passa
pelo APT com a chave do repositório conferida contra a impressão digital da
lista. Uma ferramenta de versão fixa passa pelo mise. Um release binário é
baixado, conferido contra o SHA-256 e extraído. A ordem de resolução do método
é o sistema, a família (`debian-family` ou `arch-family`), `linux`, `unix` e
`all`.

Quando o item já está instalado por outro gerenciador, o comando avisa o caminho
e instala a cópia do SetupVibe numa pasta própria. As duas convivem e o `PATH`
decide qual responde. Para substituir a instalação existente por completo,
remova a outra cópia depois de conferir a versão que ficou ativa.

`--force` reinstala um item que já passa na verificação. É o caminho para
reparar uma instalação quebrada sem mexer no resto da seleção:

```bash
setupvibe remote install node --force
```

## Remover

`remove` tira o que foi instalado no espaço do usuário e atualiza a seleção.
Para incluir pacotes do sistema, informe `--include-native`. A remoção de
itens adotados pelo `init` exige `--force`.

```bash
setupvibe remote remove go
setupvibe remote remove docker --include-native --dry-run
```

Antes de remover, o comando verifica as dependências dos itens selecionados e
recusa a remoção de uma dependência ainda necessária, salvo com `--force`.
Sem terminal, confirme com `--yes`. Uma resposta negativa ou um `Ctrl+C`
encerra o comando com 130 sem remover itens.

O que o SetupVibe não instalou fica. Item que veio do sistema, item do módulo de
segurança e item marcado como `initOnly` não são removidos por `remove`. O
motivo aparece no texto. Para desfazer a preparação inteira, existe
`self uninstall`, no capítulo de manutenção.

## Atualizar

`update` não consulta a internet. Ele compara a seleção com a lista do binário
que está rodando e reinstala só os itens cuja versão fixada mudou. Isso amarra a
atualização à versão do binário: binário antigo conhece versões antigas.

```bash
setupvibe remote update --dry-run
```

O plano lista cada item com a versão de origem e a de destino. Depois de
`setupvibe remote upgrade`, o `update` seguinte aplica o que a versão nova do binário
trouxe:

```bash
setupvibe remote upgrade
setupvibe remote update
```

Item instalado com `--external` não entra no `update`. Ele é atualizado pela
própria ferramenta ou por um novo `install --external`.

## Conferir

`check` roda o comando de verificação de cada item selecionado. A saída é uma
linha por item, com `✓` ou `✗`, a saída do comando e a versão esperada.

```bash
setupvibe remote check
setupvibe remote check node php --json
```

Sem argumentos, ele verifica a seleção ou, se ela estiver vazia, o perfil
`essencial`. Itens
`initOnly`, do módulo de segurança e sem instalação possível neste sistema não
entram na verificação. O exit code é 0 quando tudo confere e 10 quando algum
item falha, o que permite usar o comando num pipeline sem interpretar texto:

```bash
setupvibe remote check --json | jq '.data.results[] | select(.status=="fail")'
setupvibe remote check node || echo "rode: setupvibe remote install node"
```

`list --check` junta as duas leituras: a lista completa, com o resultado da
verificação ao lado de cada item selecionado. É útil para ver o que está fora da
versão sem rodar `check` duas vezes.

![Inventário da edição Desktop com o filtro de status em para instalar](../images/tui/desktop-inventario-filtro.png)

## Ferramenta fora da lista

Uma ferramenta que não está na lista entra pelo mise, com a versão resolvida na
hora e gravada em `~/.setupvibe/external.json`. Sem versão no argumento, o
binário pergunta ao mise a última e fixa o que ele devolveu.

```bash
setupvibe remote install --external terraform
setupvibe remote install --external terraform@1.13.4
```

Uma ferramenta que o mise não conhece termina com 6, `NOT_FOUND`. Para remover,
use o mesmo caminho:

```bash
setupvibe remote remove --external terraform
```

## Ebooks, PDFs e imagens

O perfil `essencial` das edições Remote, macOS, Omarchy e Desktop instala as
ferramentas que geram e conferem ebooks e recortam fotos. Com elas, você gera PDF, EPUB e MOBI a
partir de Markdown e prepara capas sem instalar nada à parte.

| Uso | Item | Comando conferido |
| --- | --- | --- |
| Markdown para HTML e EPUB | `pandoc` | `pandoc --version` |
| HTML e CSS para PDF | `weasyprint` | `weasyprint --version` |
| Capas e PDFs renderizados no navegador | `playwright-chromium` | abre o Chromium e gera um PDF de teste |
| EPUB para MOBI | `calibre` | `ebook-convert --version` |
| Texto, fontes e páginas do PDF | `poppler` | `pdftocairo`, `pdfunite`, `pdftoppm` e `pdffonts` |
| Fontes instaladas | `fontconfig` | `fc-match --version` |
| XML do EPUB | `xmllint` | `xmllint --version` |
| Conteúdo do EPUB | `unzip` | `unzip -v` |
| Recorte e conversão de imagens | `imagemagick` | `magick -version` |

O método muda por sistema. Debian, Ubuntu, Mint e Zorin usam pacotes do APT, e
o ImageMagick 7 vem pelo mise, porque o Ubuntu 24.04 e o Debian 12 ainda
entregam o 6, sem o comando `magick`. No macOS, as ferramentas vêm pelo Homebrew, e o `xmllint` e o
`unzip` já fazem parte do sistema. No Omarchy, tudo passa pelo gerenciador de
pacotes da distribuição. Na edição Desktop no Windows, o WinGet instala Pandoc,
Poppler, Calibre, ImageMagick e UnZip, e o mise instala WeasyPrint, Fontconfig
e `xmllint`. O kit nativo da edição `windows` não traz esse grupo: para ele,
use a Remote numa distro do WSL.

O Playwright fica fixado na versão 1.63.0, numa pasta própria em
`~/.setupvibe/playwright`. A versão do pacote escolhe a revisão do Chromium, e
a pasta separada evita que um `npm install` de projeto troque essa revisão.
No Debian e no Ubuntu, o SetupVibe instala também as bibliotecas de sistema
que o Chromium precisa. Para usar o pacote num script Node:

```js
const { chromium } = require(`${require("os").homedir()}/.setupvibe/playwright/node_modules/playwright`);
```

Para recortar uma foto nos dois formatos de capa do blog:

```bash
magick foto.jpg -resize 1200x800^ -gravity center -extent 1200x800 capa.jpg
magick foto.jpg -resize 1200x500^ -gravity center -extent 1200x500 miniatura.jpg
```

Na edição Desktop no Windows, o Git for Windows traz um `pdftotext` do Xpdf em
`C:\Program Files\Git\mingw64\bin`. Quando essa pasta está no `PATH` antes do
Poppler, o `pdftotext` que responde é o do Xpdf. O `check` confere o Poppler
pelo `pdftocairo` e pelo `pdfunite`, que o Xpdf não tem. Se um script precisar
do `pdftotext` do Poppler, rode `where pdftotext` e deixe a pasta do Poppler
primeiro no `PATH`.

Para conferir só esse grupo:

```bash
setupvibe remote check pandoc weasyprint playwright-chromium calibre poppler fontconfig xmllint unzip imagemagick
```

## CLIs da Promovaweb

A categoria `promovaweb` traz os CLIs oficiais da Promovaweb, cada um com a
versão exata do pacote `@promovaweb/<id>` no npm. Ela existe nas edições
Remote, macOS, Windows e Omarchy. A lista também nomeia os projetos que saem só
como skills e avisa que distribuições privadas ficam fora do catálogo público.

```bash
setupvibe remote list --category promovaweb
setupvibe remote install clickupfy --dry-run
setupvibe remote check clickupfy
```

Na Remote, no macOS e no Omarchy, o CLI entra pelo mise com a versão fixada e
depende do item `node`. No Windows, entram só os CLIs com versão para Windows
(`clickupfy`, `designfy`, `discordfy`, `inboundfy`, `pagespeedfy` e
`specsfy`), pelo npm da sessão. Os outros aparecem como `unsupported`, com a
indicação de usar a Remote numa distro Debian.

## Flags que mudam o comportamento por máquina

Três flags da lista explicam diferenças que aparecem na prática:

- `gui`: o item depende de interface gráfica e fica de fora em máquina sem
  display, como um VPS ou um container.
- `service`: precisa de systemd ou de `linger` para rodar sem sessão aberta.
- `port`: publica uma porta. Nas variantes remotas, o `auto` grava a entrada de
  compose com a porta presa a `127.0.0.1`, para o serviço não ficar exposto.

Uma flag pode valer só para um sistema. O `list` e a tabela do tópico
`inventory` mostram a diferença por linha.

## Próximo passo

A lista está conferida e as versões estão no lugar. O capítulo [A TUI](04-a-tui.md)
mostra como operar a mesma lista pela interface, com filtro, seleção e
progresso ao vivo.
