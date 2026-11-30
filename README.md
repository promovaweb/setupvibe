<p align="center">
  <a href="https://promovaweb.com/setupvibe/">
    <picture>
      <source type="image/svg+xml" srcset="brand/logo/icon.svg">
      <img alt="SetupVibe" src="brand/logo/icon.png" width="112" height="112">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://promovaweb.com/setupvibe/">Project website</a> ·
  <a href="https://promovaweb.com/docs/setupvibe/">Documentation</a> ·
  <a href="https://promovaweb.com/harness/">Harness</a> ·
  <a href="https://promovaweb.com/ferramentas/">Tools</a>
</p>

# SetupVibe 2

Na VPS, o SetupVibe prepara a conta Linux, o SSH, o shell e o mise com um único executável. Depois do primeiro login como usuário de trabalho, você escolhe as linguagens e verifica o ambiente com `setupvibe remote doctor`. O mesmo binário oferece CLI, TUI e servidor MCP.

| Edição | Comando | Ambiente |
| --- | --- | --- |
| Remote | `setupvibe remote init` | VPS Debian ou Ubuntu, inclusive o Debian convidado no WSL ou QEMU |
| macOS | `setupvibe macos init` | Mac Intel ou Apple Silicon, com a conta da sessão |
| Windows | `setupvibe windows init` | Windows cliente x64, com PowerShell, SSH, Git, Node e Tailscale |
| WSL | `setupvibe wsl init` | Host Windows que administra o Debian convidado |
| Omarchy | `setupvibe omarchy init` | Desktop Omarchy com packs opcionais e gerenciador de QEMU |

A edição Remote está no candidato v2.0.0-dev.35. As outras quatro edições são desenvolvidas nesta branch. Os prefixos `desktop` e `server` continuam disponíveis para instalações existentes. Consulte a [primeira instalação](docs/primeira-instalacao-edicoes.md) e o [roteiro por plataforma](docs/edicoes.md).

## Instalação

O instalador lê a versão publicada em `version.json`, baixa o binário do seu
sistema na release e confere o `SHA256SUMS` antes de gravar. Com o `cosign`
instalado, ele também confere a assinatura.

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
`essencial`:

```bash
setupvibe desktop auto --profile essencial --dry-run
setupvibe desktop auto --profile essencial
setupvibe desktop check
```

Use `server` ou `omarchy` no lugar de `desktop` para outra edição. No Windows e
no macOS, um comando sem edição usa a Desktop. Abra `setupvibe` em um terminal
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

A lista completa por sistema sai de `setupvibe desktop list`.

## Documentação

- [Guia do usuário](docs/user/README.md) e [edições do guia em PDF e EPUB](ebook/)
- [Shell, presets do Starship e plugins](docs/user/05-shell-e-terminal.md)
- Manuais do CLI para [Desktop](desktop/docs/cli.md), [Server](server/docs/cli.md) e [Omarchy](omarchy/docs/cli.md)
- [Arquitetura da v2](V2.md), construída com [Termfy](https://github.com/promovaweb/termfy)
- [Instaladores e documentação histórica da v1](legacy/README.md)

## Comunidade e contribuição

Consulte o [guia de contribuição](CONTRIBUTING.md), a [licença GPL-3.0](LICENSE)
e o [guia de marca](brand/README.md). A Promovaweb mantém o
[Discord](https://promovaweb.com/discord) e os [planos de formação](https://promovaweb.com/planos).
