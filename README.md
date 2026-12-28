<!-- markdownlint-disable MD033 -->
<p align="center">
  <a href="https://promovaweb.com/setupvibe/">
    <picture>
      <source type="image/svg+xml" srcset="brand/logo/icon.svg">
      <img alt="SetupVibe" src="brand/logo/icon.png" width="112" height="112">
    </picture>
  </a>
</p>

<h1 align="center">SetupVibe 2</h1>

<p align="center">
  Prepara ambientes de desenvolvimento e servidores com um único executável, pelo terminal, pela web ou por agentes de IA.
</p>

<p align="center">Um projeto da <a href="https://promovaweb.com">Promovaweb</a></p>

<p align="center">
  <a href="https://github.com/promovaweb/setupvibe/releases"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/promovaweb/setupvibe?include_prereleases&filter=v2.*"></a>
  <a href="#instalação"><img alt="Sistemas: Linux, macOS e Windows" src="https://img.shields.io/badge/sistemas-Linux%20%7C%20macOS%20%7C%20Windows-blue"></a>
  <a href="LICENSE"><img alt="Licença GPL-3.0" src="https://img.shields.io/badge/licen%C3%A7a-GPL--3.0-blue"></a>
</p>

<p align="center">
  <a href="https://promovaweb.com/discord"><img alt="Discord: obter ajuda e conversar com a Comunidade" src="https://img.shields.io/badge/Discord-Obter%20ajuda%20e%20conversar%20com%20a%20Comunidade-5865F2?style=for-the-badge&logo=discord&logoColor=white"></a>
</p>

<p align="center">
  <a href="https://promovaweb.com/setupvibe/">Site do SetupVibe</a> ·
  <a href="https://promovaweb.com/docs/setupvibe/">Documentação</a> ·
  <a href="https://promovaweb.com/harness/">Harness</a> ·
  <a href="https://promovaweb.com/ferramentas/">Ferramentas</a> ·
  <a href="https://promovaweb.com/discord">Discord</a> ·
  <a href="https://promovaweb.com/planos?utm_source=github&utm_medium=readme&utm_campaign=setupvibe">Planos da Promovaweb</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <a href="https://cart.staycloud.com/aff?aff=343&to=vps-cloud&utm_source=afiliado&utm_campaign=promovaweb" rel="sponsored noopener"><img alt="StayCloud, patrocinadora do SetupVibe: feche o notebook, seus agentes continuam no servidor. VPS em São Paulo, com acesso root e disco NVMe." src="brand/sponsors/staycloud.png" width="840"></a>
  <br>
  <sub>Patrocínio da StayCloud. O link é de afiliado: a Promovaweb recebe comissão pelas contratações.</sub>
</p>
<!-- markdownlint-enable MD033 -->

## O que é

O SetupVibe prepara ambientes de desenvolvimento e servidores com um único
executável. Esta branch distribui a v2 em pré-release. Você pode consultar o
plano de instalação pelo CLI, selecionar ferramentas pela TUI ou usar o
servidor MCP. O perfil `essencial` reúne os itens padrão de cada edição.

| Edição | Sistemas |
| --- | --- |
| Remote | desenvolvimento por SSH em Debian ou Ubuntu |
| macOS | macOS |
| Windows | Windows 11 |
| WSL | base do WSL 2 no Windows 11 |
| Omarchy | Omarchy em Arch Linux x64 |
| Linux | Debian, Ubuntu, LMDE, Linux Mint e Zorin com interface gráfica, Arch Linux e derivados com pacman, e Bluefin, Aurora e Bazzite com Homebrew |
| Server | Debian e Ubuntu |

![Tela Início da edição Linux com os sete módulos e o próximo passo](docs/images/tui/linux-inicio.png)

## Instalação

O instalador lê a versão publicada em `version.json`, baixa o binário do seu
sistema na release e confere o `SHA256SUMS` antes de gravar. Com o `cosign`
instalado, ele também exige a assinatura da tag que está sendo instalada.

No Linux, no macOS e no WSL:

```bash
curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh
```

No Windows 11, em um PowerShell:

```powershell
irm https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.ps1 | iex
```

Num servidor Debian ou Ubuntu, já com a edição Server:

```bash
curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install-server.sh | sh
```

## Primeiro uso

Confira o plano antes de alterar a máquina e depois aplique o perfil
`essencial` com a edição do seu sistema. No Mac:

```bash
setupvibe macos auto --profile essencial --dry-run
setupvibe macos auto --profile essencial
setupvibe macos check
```

No Windows 11, em um PowerShell:

```powershell
setupvibe windows auto --profile essencial --dry-run
setupvibe windows auto --profile essencial
setupvibe windows check
```

No Linux com interface gráfica (Debian, Ubuntu, LMDE, Linux Mint e Zorin), no Arch Linux e derivados e no Bluefin, Aurora e Bazzite:

```bash
setupvibe linux auto --profile essencial --dry-run
setupvibe linux auto --profile essencial
setupvibe linux check
```

Use `remote`, `wsl`, `omarchy` ou `server` para as outras edições. Um comando
sem edição usa a preferência salva por `setupvibe edition set <edição>`; sem
ela, o macOS usa a edição `macos`, o Windows usa a `windows` e os outros
sistemas pedem a edição. Abra `setupvibe` em um terminal
interativo para usar a TUI. O [guia de instalação](docs/user/01-instalacao-e-primeiro-uso.md)
detalha os requisitos de cada sistema.

## O que o perfil essencial instala

- Runtimes e gerenciadores: mise, Node, Python com uv, PHP com Composer e PNPM.
- Ferramentas de terminal: bat, eza, zoxide, fzf, ripgrep, fd, lazygit, Neovim e jq.
- Shell: Zsh, Oh My Zsh, Starship com presets, plugins por edição, tmux com TPM
  e Nerd Fonts.
- [Ebooks, PDFs e imagens](docs/user/03-itens-e-versoes.md#ebooks-pdfs-e-imagens):
  Pandoc, WeasyPrint, Playwright com Chromium, Calibre, Poppler e ImageMagick 7.
- Agentes de código: Claude Code, Codex e OpenCode.

A lista completa por sistema sai de `setupvibe <edição> list`, como `setupvibe linux list`.

## Kits e ficha do item

Os kits juntam os itens de um assunto, como `laravel`, `python` ou `docker`, e
instalam só o que falta. No Inventário da web e da TUI, cada kit tem cartão
próprio e uma página em `/inventory/kit-<id>` com a tabela das ferramentas.
`show <item>` mostra a ficha de uma ferramenta: o que ela faz, versões, onde
está o binário, links e dependências.

```bash
setupvibe linux bundle list
setupvibe linux bundle install laravel --dry-run
setupvibe linux show docker
```

## Temas de cor

Vinte e um temas de cor valem para a TUI e para a web, com Marinho como padrão.
Na web, a escolha fica em Configurações › Aparência; na TUI, `P` abre o seletor
em qualquer tela. Ela fica em `tui.palette` no `~/.setupvibe/settings.json` e
vale para a máquina inteira:

```bash
setupvibe linux config set tui.palette oceano
```

## Tailscale

Nas edições Remote, Linux, Omarchy e Server, o SetupVibe também gerencia a
máquina na tailnet: publica serviços com o Serve, abre endereços na internet
com o Funnel (com confirmação), muda as preferências do nó e conecta ou
desconecta, pelo CLI (`setupvibe linux tailscale --help`), pela TUI e pela web.
O Painel (`setupvibe linux tailscale panel on`) publica o próprio SetupVibe
pelo nome da máquina na tailnet, em `https://<máquina>.<tailnet>.ts.net`, só
dentro da tailnet e nunca com o Funnel.

## Migração do SetupVibe 1

Numa máquina preparada pela versão 1, `setupvibe <edição> migrate --dry-run`
mostra o que muda, e a tela Migração (tecla `M` na TUI e na web) roda a
migração com plano e confirmação. O [capítulo 10](docs/user/10-vindo-do-setupvibe-1.md)
conta o caminho.

## Interface web

Nas edições Remote, Linux, Omarchy e Server, você acompanha e opera a máquina
pelo navegador. `setupvibe <edição> service install` instala o serviço no
systemd, com a interface web, a API HTTP em `/api/v1`, o MCP por HTTP e sete
dias de estatísticas. Na primeira execução, você digita o código mostrado no
terminal e escolhe um PIN de 6 dígitos. A web tem os mesmos módulos e as mesmas
teclas da TUI. O serviço não tem TLS próprio: abra-o pelo Painel do Tailscale ou atrás
de um proxy com HTTPS.

A web abre no tema Marinho escuro, com submenus na barra lateral e abas nas
telas. O Painel organiza a máquina em seis seções, de uma a três colunas, e a
página Máquina traz sete visões com histórico minuto a minuto e projeção de
48 h. O módulo Usuários tem painel, grade e páginas de conta e de criação. A
tela **API** (`/api-docs`) traz o Swagger UI com todas as rotas, e
`setupvibe <edição> service openapi` imprime o mesmo documento OpenAPI.

![Painel da interface web com CPU, memória, disco e rede ao vivo, o próximo passo e os módulos em blocos com ícones](docs/images/web/dashboard.png)

O capítulo [Serviço, web, API e MCP por HTTP](docs/user/12-servico-web-api-e-mcp.md)
do guia mostra a instalação, a primeira execução, cada rota da API e o MCP por
HTTP.

## Documentação

A porta de entrada da documentação no GitHub fica em
[docs/README.md](docs/README.md) ([English](docs/en/README.md)), organizada em
pastas com `README.md` na raiz de cada nível:

- [Começar](docs/comecar/README.md) · [Getting started](docs/en/getting-started/README.md): o que é o SetupVibe, como escolher a edição, instalação rápida e primeiro uso
- [Conceitos](docs/conceitos/README.md) · [Concepts](docs/en/concepts/README.md): `mise`, kits, perfis, inventário, canais e versões, métodos de instalação, shell e `PATH`, configuração, serviço web e MCP
- [Edições](docs/edicoes/README.md) · [Editions](docs/en/editions/README.md): instalação e configuração passo a passo de [Remote](docs/edicoes/remote/README.md), [macOS](docs/edicoes/macos/README.md), [Windows](docs/edicoes/windows/README.md), [WSL](docs/edicoes/wsl/README.md), [Omarchy](docs/edicoes/omarchy/README.md), [Linux](docs/edicoes/linux/README.md) e [Server](docs/edicoes/server/README.md)
- [Itens](docs/itens/README.md) · [Items](docs/en/items/README.md): uma página por item do catálogo, com edições, versão, método por sistema, guia prático, remoção e problemas comuns
- [Kits](docs/kits/README.md) · [Kits (en)](docs/en/kits/README.md): tutorial de instalação de cada kit, item a item
- [Comandos](docs/comandos/README.md) · [Commands](docs/en/commands/README.md): índice de todos os commands por edição e mapa geral ([docs/comandos.md](docs/comandos.md) · [docs/en/commands.md](docs/en/commands.md))
- [Guia do usuário](docs/user/README.md) e [edições do guia em PDF e EPUB](ebook/)
- [Tutoriais](docs/tutoriais/README.md) e [tutorials](docs/en/tutorials/README.md): conhecer o sistema, instalar, atualizar e iniciar
- Referência por edição: [Remote](remote/docs/README.md), [macOS](platforms/macos/docs/README.md), [Windows](platforms/windows/docs/README.md), [WSL](platforms/wsl/docs/README.md), [Omarchy](omarchy/docs/README.md), [Linux](linux/docs/README.md) e [Server](server/docs/README.md)
- [Arquitetura da v2](V2.md), construída com [Termfy](https://github.com/promovaweb/termfy)
- [Instaladores e documentação histórica da v1](legacy/README.md)

## Comunidade e contribuição

Consulte o [guia de contribuição](CONTRIBUTING.md), a [licença GPL-3.0](LICENSE)
e o [guia de marca](brand/README.md). A Promovaweb mantém o
[Discord](https://promovaweb.com/discord) e os [planos de formação](https://promovaweb.com/planos).
