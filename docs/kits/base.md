# Base

<!-- setupvibe:catalog:start -->

**Base**: Terminal produtivo com zsh, Starship, tmux, Neovim, lazygit, mise e busca rápida.

- **Edições:** `linux`, `remote`, `macos`, `omarchy`, `server`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Build dependencies](../itens/system/build-deps.md) | Sistema | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 2 | [mise](../itens/system/mise.md) | Sistema | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 3 | [ZSH](../itens/shell/zsh.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 4 | [Oh My Zsh](../itens/shell/oh-my-zsh.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 5 | [zsh-autosuggestions](../itens/shell/zsh-autosuggestions.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 6 | [zsh-syntax-highlighting](../itens/shell/zsh-syntax-highlighting.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 7 | [Starship](../itens/shell/starship.md) | Shell | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 8 | [tmux](../itens/shell/tmux.md) | Shell | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 9 | [TPM and tmux plugins](../itens/shell/tpm.md) | Shell | `linux`, `remote`, `macos`, `server` |
| 10 | [bat](../itens/terminal/bat.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 11 | [eza](../itens/terminal/eza.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy` |
| 12 | [zoxide](../itens/terminal/zoxide.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 13 | [fzf](../itens/terminal/fzf.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 14 | [ripgrep](../itens/terminal/ripgrep.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy` |
| 15 | [fd](../itens/terminal/fd.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy` |
| 16 | [jq](../itens/terminal/jq.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 17 | [neovim](../itens/terminal/neovim.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy` |
| 18 | [lazygit](../itens/terminal/lazygit.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy` |
| 19 | [UnZip](../itens/terminal/unzip.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 20 | [Nerd Fonts](../itens/shell/nerd-fonts.md) | Shell | `linux`, `macos`, `omarchy` |
| 21 | [Yazi](../itens/terminal/yazi.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 22 | [revdiff](../itens/terminal/revdiff.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |
| 23 | [ShellCheck](../itens/terminal/shellcheck.md) | Ferramentas de terminal | `linux`, `remote`, `macos`, `omarchy`, `server` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `base` monta a fundação diária do terminal para navegar, buscar arquivos, editar código, manter sessões persistentes e instalar linguagens de forma previsível. Ele reúne dependências de compilação do sistema, o gerenciador `mise`, Zsh com Oh My Zsh e plugins, o prompt Starship, tmux com TPM, utilitários modernos de linha de comando, Neovim, lazygit, UnZip e Nerd Fonts nas edições com sessão gráfica.

Use este kit em qualquer estação Linux, macOS, Omarchy, máquina remota ou servidor onde você queira padronizar o shell e as ferramentas básicas antes de adicionar linguagens ou serviços.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos`, `omarchy` e `server`.
- **Pré-requisito do SetupVibe:** conclua o `init` da edição (`setupvibe linux init`, trocando `linux` pela sua edição). O `init` prepara `~/.setupvibe/`, `build-deps` e o `mise` nas edições que usam o gerenciador.
- **Permissões e rede:** acesso à internet para baixar binários, repositórios Git e fontes. Em Debian, Ubuntu e Arch, os itens nativos (`build-deps`, `zsh`, `tmux`, `unzip`) pedem `sudo`. Na `server`, o comando roda como `root`.
- **Diferenças por edição:** `nerd-fonts` entra apenas em `linux`, `macos` e `omarchy` (edições com sessão gráfica). Na `omarchy`, o kit preserva Zsh/shell padrão da distribuição e instala os utilitários sem sobrescrever `~/.config/mise/config.toml`. Na `server`, ficam de fora `eza`, `ripgrep`, `fd`, `neovim`, `lazygit` e `nerd-fonts`.

## Passo a passo

Os comandos abaixo usam a edição `linux` como exemplo. Troque `linux` por `remote`, `macos`, `omarchy` ou `server` conforme a sua máquina.

### 1. Inspecione o kit antes de instalar

```bash
setupvibe linux bundle show base
```

Você verá o resumo do kit, quantos itens já estão instalados na máquina, o que o kit configura e a lista de itens na ordem de instalação, indicando o status de cada um (`init`, instalado ou pendente).

### 2. Gere o plano em modo de simulação

```bash
setupvibe linux bundle install base --dry-run
```

O comando não altera nada na máquina. Ele imprime avisos caso exista outra cópia de alguma ferramenta no `PATH` (por exemplo via Homebrew ou `/usr/local/bin`) e lista cada passo numerado com o comando exato que seria executado.

### 3. Leia o plano

Confira se algum passo usa `sudo`, verifique quais itens já instalados serão pulados e observe os avisos de precedência no `PATH`. Os 20 itens possíveis do kit atuam em três camadas:

- **Sistema e gerenciador:** [Build dependencies](../itens/system/build-deps.md) fornece compiladores e cabeçalhos nativos; [mise](../itens/system/mise.md) gerencia runtimes e CLIs no espaço do usuário.
- **Shell e sessões:** [ZSH](../itens/shell/zsh.md), [Oh My Zsh](../itens/shell/oh-my-zsh.md), [zsh-autosuggestions](../itens/shell/zsh-autosuggestions.md) e [zsh-syntax-highlighting](../itens/shell/zsh-syntax-highlighting.md) estruturam o shell com autocompletar e destaque de sintaxe; [Starship](../itens/shell/starship.md) configura o prompt; [tmux](../itens/shell/tmux.md) e [TPM and tmux plugins](../itens/shell/tpm.md) mantêm sessões persistentes; [Nerd Fonts](../itens/shell/nerd-fonts.md) adiciona os ícones de terminal nas edições gráficas.
- **Ferramentas de terminal:** [bat](../itens/terminal/bat.md) exibe arquivos com destaque; [eza](../itens/terminal/eza.md) lista diretórios; [zoxide](../itens/terminal/zoxide.md) navega rápido entre pastas; [fzf](../itens/terminal/fzf.md) faz busca interativa; [ripgrep](../itens/terminal/ripgrep.md) busca texto em arquivos; [fd](../itens/terminal/fd.md) localiza arquivos; [jq](../itens/terminal/jq.md) processa JSON; [neovim](../itens/terminal/neovim.md) edita código no terminal; [lazygit](../itens/terminal/lazygit.md) opera Git em TUI; [UnZip](../itens/terminal/unzip.md) extrai arquivos `.zip`.

### 4. Instale o kit (com `--exclude` opcional)

```bash
setupvibe linux bundle install base
```

Se você não quiser instalar algum item específico, como o Neovim ou o lazygit, deixe-o de fora com `--exclude` (aceita nomes separados por vírgula ou repetidos):

```bash
setupvibe linux bundle install base --exclude neovim
```

Para pular a confirmação interativa, acrescente `--yes`. O SetupVibe aplica os blocos gerenciados de shell sem sobrescrever arquivos `.local`.

### 5. Abra um shell novo

```bash
exec zsh
```

Em edições ou terminais que continuam em Bash, abra uma nova janela de terminal para carregar `~/.local/bin` e os shims do `mise` no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre no módulo **Inventário** (tecla `1`), que abre na visão **Pacotes**, selecione **Base** e pressione `Enter`. Use `espaço` para desmarcar itens que não deseja instalar e pressione `i` para revisar o plano e confirmar.
- **Na interface web** (`linux`, `remote`, `omarchy` e `server`): abra **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Base** (`/inventory/kit-base`), desative a chave dos itens que quiser excluir e clique em **Instalar** para acompanhar o plano e o progresso.

## Conferir

Valide os itens instalados e a saúde do ambiente com os commands do SetupVibe:

```bash
setupvibe linux check
setupvibe linux doctor
```

Em seguida, faça um teste rápido das ferramentas principais no shell novo:

```bash
mise --version
tmux -V
starship --version
rg --version
fzf --version
```

Todos os comandos devem responder com a versão instalada e exit code `0`.

## Remover

Não existe um comando único para remover um kit inteiro de uma vez. A remoção é feita item a item para evitar apagar ferramentas compartilhadas por outros kits ou pelo seu fluxo diário. Veja o plano de remoção antes de aplicar:

```bash
setupvibe linux remove lazygit --dry-run
setupvibe linux remove lazygit neovim
```

Para itens instalados pelo gerenciador nativo do sistema operacional (`zsh`, `tmux`, `unzip`), o SetupVibe só remove quando você passa `--include-native`:

```bash
setupvibe linux remove tmux --include-native --dry-run
```

Itens do `init` (`build-deps` e `mise`) não são removidos pelo comando `remove`.

**O que fica na máquina:** arquivos pessoais `.local` (`~/.zshrc.local`, `~/.tmux.conf.local`), histórico do shell, repositórios clonados manualmente e os itens do `init` (`build-deps` e `mise`).

## Problemas comuns

- **Comando não encontrado logo após instalar (`command not found`):** o shell atual ainda não releu o `PATH` com `~/.local/bin` e `~/.local/share/mise/shims`. Confirme com `echo "$PATH"` e rode `exec zsh` ou abra um novo terminal. Se o `doctor` apontar bloco ausente, rode `setupvibe linux doctor --fix`.
- **Outra cópia da ferramenta responde antes da instalada pelo SetupVibe:** o aviso `another copy exists at ...` no `--dry-run` indica um binário anterior (por exemplo em `/home/linuxbrew/.linuxbrew/bin` ou `/usr/local/bin`). Confirme com `which -a bat` (ou o binário afetado) e ajuste a ordem do `PATH` no seu arquivo `.local` para que os shims do `mise` venham primeiro.
- **Ícones aparecem como quadrados ou pontos de interrogação:** o terminal gráfico ainda não está configurado para usar uma das Nerd Fonts instaladas. Confirme as fontes disponíveis com `fc-list | grep -i nerd` e selecione a Nerd Font nas preferências do seu emulador de terminal. Em sessões sem fonte compatível, desative os ícones na TUI com `setupvibe linux config set tui.icons false`.
- **Erro `init has not been completed` ao rodar `bundle install`:** o `init` da edição ainda não foi concluído. Confirme com `setupvibe linux doctor` e execute `setupvibe linux init` antes de repetir a instalação do kit.

Veja também o conceito de [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
