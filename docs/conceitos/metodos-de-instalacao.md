# Métodos de instalação

Cada item do inventário declara um método de instalação por sistema no schema `shared/inventory.schema.json`. A implementação fica em `shared/install/methods.ts`. Esta página explica o que cada método executa, onde grava os arquivos, se pede sudo, como o `verify` confere o resultado e como funcionam idempotência, `dry-run` e remoção.

## Os 13 métodos do schema

| Método | O que acontece | Onde vai o arquivo | Pede sudo | Exemplo de item |
| --- | --- | --- | --- | --- |
| `native` | Instala pelo gerenciador nativo do sistema: `apt-get install -y` (Debian, Ubuntu, Mint, Zorin, WSL, com chave APT conferida por fingerprint em `/etc/apt/keyrings/setupvibe-<repo>.gpg` quando há `repository`), `pacman -S --needed --noconfirm` (família Arch), `omarchy pkg add` (Omarchy) ou `brew install` (macOS e Bluefin/Aurora/Bazzite). Pode habilitar units systemd declaradas em `services`. | Pastas padrão do sistema (`/usr/bin`, `/opt` ou prefixo do Homebrew) | Sim em Debian/Ubuntu/Arch (não em Omarchy/Homebrew) | [Docker](../itens/devops/docker.md) |
| `mise` | Instala o runtime ou CLI na versão exata com `mise use --global --yes <tool>@<versão>` (ou `mise install --yes` com `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` na Omarchy). Define `MISE_LOCKFILE=false` durante o passo. | `~/.local/share/mise/installs` e shims em `~/.local/share/mise/shims` (ou `~/.setupvibe/omarchy/mise` + links em `~/.local/bin` na Omarchy) | Não (exceto se o item declarar `systemPackages`) | [PHP](../itens/languages/php.md) |
| `brew` | Instala fórmulas (`brew install`) ou casks (`brew install --cask`) via Homebrew com `HOMEBREW_NO_AUTO_UPDATE=1` e `NONINTERACTIVE=1`. | Prefixo do Homebrew (`/opt/homebrew`, `/usr/local` ou `/home/linuxbrew/.linuxbrew`) | Não | [Pandoc](../itens/terminal/pandoc.md) |
| `winget` | Instala pacotes no Windows com `winget install --exact --id <id> --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`. | Pasta padrão do instalador Windows e registro de `PATH` | UAC quando o instalador exige | [Git](../itens/system/git.md) |
| `installer` | Baixa o binário ou script oficial em `~/.setupvibe/tmp/`, valida SHA-256 (ou SHA-512 por manifesto, como no Antigravity) quando declarado e executa com o interpretador definido (`bash`, `php` ou PowerShell no Windows). | `~/.local/bin` ou destino definido pelo instalador oficial | Não | [mise](../itens/system/mise.md) |
| `archive` | Baixa arquivos listados em `files`, verifica o SHA-256 fixado de cada um e extrai com `unzip -o -q` no diretório `path`. | Diretório declarado em `path` (por exemplo `~/.local/share/fonts`) | Não | [Nerd Fonts](../itens/shell/nerd-fonts.md) |
| `git` | Clona o repositório `repo` e faz `git fetch` e `git checkout --detach <commit>` no commit exato de 40 caracteres, mais eventuais `plugins` fixados por commit. | Diretório declarado em `path` (por exemplo `~/.oh-my-zsh` ou `~/.tmux/plugins/tpm`) | Não | [Oh My Zsh](../itens/shell/oh-my-zsh.md) |
| `composer` | Método previsto no schema para pacotes globais via `composer global require --no-interaction <pacote>:<versão>` (nenhum item do catálogo atual usa esse método; o [Laravel CLI](../itens/languages/laravel-installer.md) usa `mise`). | Diretório global do Composer (`$COMPOSER_HOME/vendor/bin` ou `~/.config/composer/vendor/bin`) | Não | [Composer](../itens/languages/composer.md) |
| `gem` | Instala a gem na versão exata dentro do Ruby gerenciado pelo mise com `mise exec -- gem install <gem> -v <versão> --no-document`. | Pasta de gems da versão ativa do Ruby no mise | Não | [Ruby on Rails](../itens/languages/rails.md) |
| `stack` | Gerenciado por módulo dedicado de Docker Swarm: grava `~/.setupvibe/<item>/stack.yml` e publica a stack com `docker stack deploy` sobre a rede `network_swarm_public`. | `~/.setupvibe/<item>/stack.yml`, volume externo e serviços do Swarm | Sim (`docker stack deploy`) | [Portainer](../itens/devops/portainer.md) |
| `config` | Executado por módulo dedicado de configuração ou ação do sistema (sem pacote próprio em `methods.ts`), como habilitar linger, configurar swap ou preparar o Chromium do Playwright. | Arquivos de sistema ou usuário da ação correspondente | Depende da ação | [Swap](../itens/remote/swap.md) |
| `preinstalled` | Marca que a ferramenta já vem com a distribuição ou imagem naquele sistema; o SetupVibe não tenta reinstalá-la e apenas a confere no `verify`. | Mantido pelo sistema operacional | Não | [mise](../itens/system/mise.md) (na Omarchy) |
| `unsupported` | Declara explicitamente que o item não tem suporte naquele sistema, com o motivo em `reason`. | Nenhum arquivo gravado | Não | [Calibre](../itens/terminal/calibre.md) (em sistemas sem pacote) |

Além do método principal, um item pode declarar `systemPackages` (pacotes nativos instalados antes do método principal, com sudo em Debian/Ubuntu/Arch) e `services` (units habilitadas com `systemctl enable --now`).

## Como o `verify` confere

Depois de instalar ou ao rodar `setupvibe <edição> check`, o SetupVibe executa `verify.command` em um shell com `~/.local/bin`, os shims do `mise` e `MISE_LOCKFILE=false` no ambiente (no Windows, inclui também o `PATH` do registro do Windows). O resultado passa quando o comando sai com código 0 e a saída satisfaz `verify.expect`:

- Texto simples: a saída precisa conter a string esperada.
- Expressão regular começando com `^`: a saída precisa casar com a regex.
- Piso começando com `>=`: a versão encontrada na saída precisa ser maior ou igual ao mínimo.

## Idempotência, `dry-run` e remoção

- **Idempotência:** repetir `init`, `install`, `bundle install` ou `auto` não duplica repositórios APT, não sobrescreve arquivos `.local`, reaproveita fontes APT já configuradas para o mesmo URL/suite e pula passos cuja condição `skipIf` ou `verify` já está satisfeita.
- **Prévia com `--dry-run`:** monta e imprime todos os passos, comandos, variáveis de ambiente e efeitos previstos sem gravar arquivos nem executar comandos mutáveis.
- **Remoção com `remove`:** desfaz a instalação pelo método correspondente (`mise unuse`/`uninstall`, gerenciador nativo, remoção de links em `~/.local/bin` na Omarchy, remoção de diretório clonado) e alerta quando outro item instalado depende do item escolhido. Na edição `windows`, `update` e `remove` saem com código 11 indicando o provedor de origem.

```bash
setupvibe linux install php --dry-run
setupvibe linux check
setupvibe linux remove php --dry-run
```

## Onde continuar

- Consulte `install`, `remove`, `update` e `check` no [índice de commands](../comandos/README.md).
- Veja a página de cada item em [Itens do catálogo](../itens/README.md) para ver a tabela exata de métodos por sistema.

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
