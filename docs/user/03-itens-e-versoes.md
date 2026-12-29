# Itens e versões fixadas

O SetupVibe não instala o que estiver na versão mais nova do repositório de cada
fornecedor. Ele instala o que está na lista embutida no binário, com a versão
que aquela lista fixa e confere depois. Cada edição tem a sua, compilada dentro
do executável:

| Edição | Lista |
| --- | --- |
| `remote` | `linux/inventory.json` filtrado para Debian, Ubuntu e WSL, sem itens gráficos e sem o módulo de segurança |
| `macos` | `linux/inventory.json` filtrado para o macOS |
| `windows` | o kit nativo do Windows, descrito no capítulo [Windows e WSL](09-windows-e-wsl.md) |
| `wsl` | nenhuma: a edição administra distros, e os itens entram com `setupvibe remote` dentro delas |
| `omarchy` | `omarchy/inventory.json` |
| `linux` | `linux/inventory.json` filtrado para Debian, Ubuntu, Mint e Zorin, com os itens gráficos e o módulo de segurança |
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

![Inventário da edição Linux com um item marcado para instalar](../images/tui/linux-inventario.png)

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

## Pacotes de instalação

Um pacote junta os itens de um assunto, como Laravel ou IA, para instalar tudo
de uma vez. O Inventário da TUI e da web abre na visão Pacotes: cada pacote
mostra a descrição, as ferramentas que o compõem, o selo quando está Completo,
Não instalado ou Requer atenção, e a ação Instalar. Ao abrir um pacote, você
vê o estado de cada item e tira os que não quer antes de instalar; instalar um
pacote instala só o que ainda não está na máquina.

![Aba Kits do Inventário na web, com um cartão com capa por kit](../images/web/inventario-pacotes.png)

![Visão Pacotes do Inventário na TUI da edição Linux](../images/tui/linux-inventario-pacotes.png)

```bash
setupvibe linux bundle list                              # os pacotes e o progresso
setupvibe linux bundle show laravel                      # os itens de um pacote
setupvibe linux bundle install laravel --dry-run         # o plano do que falta
setupvibe linux bundle install ai --exclude kimi,hermes  # instala sem dois itens
```

Cada edição mostra só os pacotes e os itens que ela instala. Windows e WSL não
têm pacotes. Os itens desatualizados de um pacote ficam para `update`. Veja a
visão geral em [Kits](../conceitos/kits.md) e o catálogo completo de
[Itens](../itens/README.md).

| Id | Pacote | O que traz | Itens | Edições |
| --- | --- | --- | --- | --- |
| `base` | [Base](../kits/base.md) | O essencial do terminal: zsh com Oh My Zsh e plugins, Starship, tmux, busca e navegação rápidas, Neovim, lazygit, yazi, revdiff, shellcheck, mise e as ferramentas de compilação. | 23 | R, M, O, L, S |
| `laravel-php` | [Laravel PHP](../kits/laravel-php.md) | PHP compilado pelo mise com as extensões do Laravel, Composer, Laravel CLI, Node.js, pnpm e Carbon CLI para o front com Vite e datas no terminal. O nome antigo `laravel` continua aceito. | 7 | R, M, O, L |
| `laravel-go` | [Laravel Go](../kits/laravel-go.md) | Go 1.27 pelo mise, `build-deps`, Laravel CLI (`laravel new --go`), Node.js e pnpm. | 5 | R, M, L |
| `laravel-rust` | [Laravel Rust](../kits/laravel-rust.md) | Rust pelo mise, `build-deps`, Laravel CLI (`laravel new --rust`), Node.js e pnpm. | 5 | R, M, L |
| `javascript` | [Node e JavaScript](../kits/javascript.md) | Node.js LTS, Bun, pnpm, PM2 e Astro CLI para criar, rodar e manter aplicações JavaScript e TypeScript. | 5 | R, M, O, L, S |
| `astro-sites` | [Astro Sites](../kits/astro-sites.md) | Node.js, pnpm, Astro CLI, Cloudflare CLI e o Chromium do Playwright para criar, testar e publicar sites em Astro na Cloudflare. | 5 | R, M, O, L |
| `python` | [Python](../kits/python.md) | Python pelo mise, uv e pipx para criar ambientes, instalar pacotes e rodar ferramentas isoladas. | 3 | R, M, L, S |
| `go` | [Go](../kits/go.md) | Go pelo mise, com as ferramentas de compilação para o cgo. | 2 | R, M, L |
| `rust` | [Rust](../kits/rust.md) | Rust pelo mise (rustc e cargo), com as ferramentas de compilação que o cargo usa para ligar binários. | 2 | R, M, L |
| `ruby` | [Ruby e Rails](../kits/ruby.md) | Ruby pelo mise, Bundler e Rails. | 3 | R, M, O, L |
| `ai` | [IA](../kits/ai.md) | Agentes de código no terminal (Claude Code, Codex, OpenCode, Copilot, Kimi, Antigravity, Hermes, Muse Code), skills, Herdr, Agentlytics, Spec Kit e n8n CLI. | 13 | R, M, O, L, S |
| `devops` | [Docker e DevOps](../kits/devops.md) | Docker com lazydocker, ctop e Portainer, Ansible, GitHub CLI, lazydb e Cloudflare CLI. | 8 | R, M, O, L, S |
| `network` | [Rede](../kits/network.md) | Tailscale, servidor SSH, mosh, socat e as ferramentas de diagnóstico e monitoramento (gping, bandwhich, trippy, rustscan, diskwatch, syswatch, swaptop). | 12 | R, M, O, L, S |
| `security` | [Segurança](../kits/security.md) | Firewall UFW, fail2ban, atualizações automáticas de segurança e sincronia do relógio. | 4 | L, S |
| `documents` | [Documentos](../kits/documents.md) | Conversão, conferência e geração de documentos: Pandoc, WeasyPrint, Poppler, xmllint, fontconfig, Calibre, ImageMagick, Chromium do Playwright e markdownlint-cli. | 9 | R, M, O, L, S |
| `promovaweb` | [Ecossistema Promovaweb](../kits/promovaweb.md) | Os CLIs da Promovaweb: Specsfy, ClickUpfy, Designfy, Discordfy, Inboundfy, PageSpeedfy, Astrofy, Ebookfy, MVPfy e Stacksfy. | 10 | R, M, O |

As letras das edições: R (Remote), M (macOS), O (Omarchy), L (Linux) e S (Server).

Na Omarchy, o pacote `laravel` tem os sete itens e um texto próprio da edição:
`php-build-deps`, `php` (8.6.0 compilado pelo mise no diretório do SetupVibe),
`composer` (vem com esse PHP), `laravel-installer` (Laravel CLI pelo mise do
SetupVibe), `node` (do sistema, gerenciado pela Omarchy), `pnpm` (pelo mise do
SetupVibe) e `carbon` (Carbon CLI pelo Composer).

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

![Inventário da edição Linux com o filtro de status em para instalar](../images/tui/linux-inventario-filtro.png)

## Ficha de um item

`show` mostra tudo o que o SetupVibe sabe de um item: a descrição longa, as
versões fixada e instalada, quando ele foi instalado, o método, o caminho do
programa, o site, a documentação, do que ele depende, o que depende dele, os
pacotes que o trazem e o comando do terminal.

```bash
setupvibe remote show composer
setupvibe remote show docker --json | jq .data.item.binary
```

A mesma ficha aparece no `Enter` sobre um item no Inventário da TUI, na página
própria `/inventory/<id>` ao clicar no nome da ferramenta no Inventário da web e
na tool `item` do MCP, acompanhada do guia bilíngue embutido (para que serve, o
que faz, como usar, guia rápido de primeiro uso, dicas e links). O método
mostra a versão resolvida do item, como `mise php@8.6.0`, e itens que vêm do
sistema (`preinstalled`), como o `node` da Omarchy, mostram o programa
encontrado no `PATH`. A data de instalação vem de `selection.json` ou, para
itens instalados antes desse registro, do último evento do item nos logs; sem
os dois, a ficha diz que ela não foi registrada.

![Página de detalhes do item no Inventário da web, com a descrição, o guia de uso, as versões, a data de instalação, o programa e os links](../images/web/inventario-drawer.png)

## Itens com passo extra depois da instalação

Quatro itens ganham um passo próprio depois que o método principal termina, para o comando responder no terminal e a verificação conferir o que foi instalado:

| Item | O que o passo faz |
| --- | --- |
| `ansible` | Instala `docker[ssh]` e `requests` no ambiente do Ansible e cria os links de `ansible*` em `~/.local/bin`. |
| `rustscan` | Extrai o `.tar.gz` que fica dentro do arquivo da release e cria o link `~/.local/bin/rustscan`. |
| `agentlytics` | Garante o módulo nativo `better_sqlite3.node` do `better-sqlite3`, que o painel usa para ler o histórico local. |
| `antigravity` | Resolve `{os}` e `{arch}` no endereço do manifesto, confere o SHA-512 do pacote e instala `~/.local/bin/agy`. |

O `check` confere o `agentlytics` pelo `package.json` instalado, sem abrir o painel; `ansible`, `rustscan` e `antigravity` continuam conferidos pelo comando do próprio item.

Na Omarchy, os itens instalados pelo mise ganham um passo de link em
`~/.local/bin`: os CLIs da categoria `promovaweb` e o `pnpm` sempre; `php` e
`composer` (da pasta do PHP do SetupVibe) e `laravel` (do Laravel CLI no mise
isolado do SetupVibe, substituindo eventual link antigo do Composer)
quando `omarchy.exposePhp` está ligada (padrão `true`). O bloco do `~/.bashrc`
põe `~/.local/bin` na frente do `PATH`, um arquivo comum já existente nunca é
sobrescrito (o passo avisa e mantém o arquivo) e o `remove` apaga o link que
aponta para a pasta do SetupVibe (`~/.setupvibe/omarchy/mise`). Para preservar
outro PHP, rode `setupvibe omarchy config set omarchy.exposePhp false` e refaça
os links com `setupvibe omarchy install php` e
`setupvibe omarchy install laravel-installer`; o PHP do SetupVibe continua por
`MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec php@8.6.0 -- php --version`.
Se um item passa no `check` mas o comando não está no `PATH`, o `doctor` aponta
o achado `omarchy-path-<id>`.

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

O perfil `essencial` das edições Remote, macOS, Omarchy e Linux instala as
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
pacotes da distribuição. O kit nativo da edição `windows` não traz esse grupo: para ele,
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
depende do item `node`. Para que o instalador `aube` do mise não bloqueie
pacotes com poucos downloads semanais nem versões recentes sem atestado de
origem, os itens `@promovaweb/*` declaram as opções do backend
`allow_low_downloads=true` e `trust_policy_excludes=@promovaweb/<id>@<versão>`
na mesma especificação usada no `install`, no `update`, no `check` e no
`remove`, evitando que `mise ls` marque o item como `missing`. No Windows,
entram só os CLIs com versão para Windows (`clickupfy`, `designfy`,
`discordfy`, `inboundfy`, `pagespeedfy` e `specsfy`), pelo npm da sessão. Os
outros aparecem como `unsupported`, com a indicação de usar a Remote numa distro
Debian.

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
