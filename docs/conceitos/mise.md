# mise

O [mise](https://mise.jdx.dev/) é um gerenciador de linguagens e ferramentas CLI no espaço do usuário. O SetupVibe o usa para instalar a maior parte do catálogo (55 itens entre linguagens, utilitários de terminal, agentes de IA, ferramentas DevOps, rede e CLIs da Promovaweb) sem precisar de sudo, sem depender das versões antigas dos repositórios da distro e sem misturar runtimes com o sistema operacional.

## Onde ficam os arquivos em cada edição

| Edição | Binário do mise | Instalações e shims | Configuração global |
| --- | --- | --- | --- |
| `linux`, `remote`, `server`, `macos` | `~/.local/bin/mise` | `~/.local/share/mise/installs` e `~/.local/share/mise/shims` | `~/.config/mise/config.toml` e `~/.config/mise/mise.lock` |
| `omarchy` | `mise` da própria distribuição (`preinstalled`) | Isolado em `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` | Não altera `~/.config/mise/config.toml` da Omarchy |
| `windows` | `%USERPROFILE%\.local\bin\mise.exe` (quando usado) | `%LOCALAPPDATA%\mise\shims` | O kit padrão do Windows usa `winget` e instaladores nativos, não `mise` |
| `wsl` | Não instala no host | Gerenciado pela `remote` dentro da distro Debian | Gerenciado dentro da distro |

Na edição `omarchy`, o SetupVibe define `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` em toda chamada ao `mise` e instala com `mise install --yes <spec>`, sem tocar no `~/.config/mise/config.toml` da distribuição. Para expor os binários no `PATH`, cria links simbólicos em `~/.local/bin`:

- `pnpm` e os CLIs da categoria `promovaweb` recebem sempre o link em `~/.local/bin`.
- `php`, `composer` e `laravel` recebem link em `~/.local/bin` enquanto a chave `omarchy.exposePhp` estiver ligada (padrão `true`). Para preservar outro PHP no `PATH`, rode `setupvibe omarchy config set omarchy.exposePhp false` e reaplique com `setupvibe omarchy install php`.

## Versões fixas e checksums

1. **Binário do próprio `mise`:** no `init`, o SetupVibe baixa o binário da release exata declarada no inventário (`mise-v<versão>-<os>-<arch>`) e confere o SHA-256 contra `shared/install/mise-sha256.json` ou o `SHASUMS256.txt` da release oficial antes de gravar `~/.local/bin/mise`.
2. **Itens instalados pelo `mise`:** cada item declara `tool` (por exemplo `node`, `php`, `github:laravel/cli-releases`, `npm:@promovaweb/specsfy`, `pipx:ansible-core`) e `version`. O SetupVibe monta a especificação exata (`<tool>@<versão>`, com opções de backend entre colchetes quando declaradas em `miseOptions`) e roda `mise use --global --yes <spec>` (ou `mise install --yes <spec>` na Omarchy).
3. **Variáveis de compilação:** quando o item declara `env` no inventário (como `PHP_EXTRA_CONFIGURE_OPTIONS` para extensões do PHP), o SetupVibe passa essas variáveis apenas para aquele passo.

## O `mise.lock`

Durante `install`, `update` e `verify`, o SetupVibe define `MISE_LOCKFILE=false`. O motivo é técnico: um `mise.lock` gerado com várias plataformas faz o `mise` tentar resolver cada ferramenta para todas elas, e ferramentas compiladas do código-fonte (como PHP) não têm build para Windows.

Ao final de `auto`, o passo `mise-lock` gera `~/.config/mise/mise.lock` restrito apenas à plataforma da máquina atual (por exemplo `linux-x64` ou `macos-arm64`), registrando os hashes exatos do que foi instalado.

## Comandos do dia a dia

```bash
mise ls                      # lista ferramentas e versões instaladas
mise ls --current            # mostra as versões ativas na pasta atual
mise use node@24             # fixa uma versão só no projeto atual (mise.toml)
mise exec -- php -v          # executa um comando com o ambiente do mise
mise doctor                  # diagnostica PATH, shims e configuração do mise
```

Para trocar a versão global de uma linguagem já instalada pelo SetupVibe sem editar o inventário na mão, você também pode usar `setupvibe <edição> languages list`, `languages versions <linguagem>` e `languages set <linguagem> <versão>`.

## Quando o SetupVibe pede o `mise` e quando não pede

- **Pede o `mise`:** nas edições `linux`, `remote`, `macos` e `server` para instalar, atualizar ou verificar qualquer item com método `mise` ou `gem` (as gems rodam com `mise exec -- gem`). O `init` instala o `mise` automaticamente antes desses passos. Na `omarchy`, o `mise` já vem com a distribuição.
- **Não pede o `mise`:** para itens de método `native` (APT, pacman, Homebrew), `brew`, `winget`, `installer`, `archive`, `git`, `compose`, `config` ou `preinstalled`, nem para os commands da edição `wsl` e do kit nativo de `windows`.

## Itens instalados pelo mise

A tabela abaixo lista os itens que usam o método `mise` em pelo menos uma edição, agrupados por categoria.

| Categoria | Itens |
| --- | --- |
| Linguagens | [Bun](../itens/languages/bun.md), [.NET SDK](../itens/languages/dotnet.md), [Go](../itens/languages/go.md), [Laravel CLI](../itens/languages/laravel-installer.md), [Node.js](../itens/languages/node.md), [PHP](../itens/languages/php.md), [pnpm](../itens/languages/pnpm.md), [Python](../itens/languages/python.md), [Ruby](../itens/languages/ruby.md), [Rust](../itens/languages/rust.md), [uv](../itens/languages/uv.md) |
| Shell | [Starship](../itens/shell/starship.md) |
| Terminal | [bat](../itens/terminal/bat.md), [cronboard](../itens/terminal/cronboard.md), [duf](../itens/terminal/duf.md), [eza](../itens/terminal/eza.md), [fastfetch](../itens/terminal/fastfetch.md), [fd](../itens/terminal/fd.md), [fzf](../itens/terminal/fzf.md), [glow](../itens/terminal/glow.md), [ImageMagick](../itens/terminal/imagemagick.md), [jq](../itens/terminal/jq.md), [lazygit](../itens/terminal/lazygit.md), [neovim](../itens/terminal/neovim.md), [qrcode](../itens/terminal/qrcode.md), [ripgrep](../itens/terminal/ripgrep.md), [tlrc](../itens/terminal/tlrc.md), [zoxide](../itens/terminal/zoxide.md) |
| IA | [Agentlytics](../itens/ai/agentlytics.md), [Codex](../itens/ai/codex.md), [GitHub Copilot CLI](../itens/ai/copilot.md), [Herdr](../itens/ai/herdr.md), [Kimi Code](../itens/ai/kimi.md), [OpenCode](../itens/ai/opencode.md), [Skills CLI](../itens/ai/skills.md), [Spec Kit](../itens/ai/spec-kit.md) |
| DevOps | [Ansible](../itens/devops/ansible.md), [ctop](../itens/devops/ctop.md), [GitHub CLI](../itens/devops/gh.md), [lazydocker](../itens/devops/lazydocker.md), [PM2](../itens/devops/pm2.md) |
| Rede | [bandwhich](../itens/network/bandwhich.md), [gping](../itens/network/gping.md), [rustscan](../itens/network/rustscan.md), [trippy](../itens/network/trippy.md) |
| Promovaweb | [astrofy](../itens/promovaweb/astrofy.md), [clickupfy](../itens/promovaweb/clickupfy.md), [designfy](../itens/promovaweb/designfy.md), [discordfy](../itens/promovaweb/discordfy.md), [ebookfy](../itens/promovaweb/ebookfy.md), [inboundfy](../itens/promovaweb/inboundfy.md), [mvpfy](../itens/promovaweb/mvpfy.md), [pagespeedfy](../itens/promovaweb/pagespeedfy.md), [specsfy](../itens/promovaweb/specsfy.md), [stacksfy](../itens/promovaweb/stacksfy.md) |

Veja também a página do item [mise](../itens/system/mise.md) e [Métodos de instalação](metodos-de-instalacao.md).

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
