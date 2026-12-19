# Oh My Zsh

<!-- setupvibe:catalog:start -->

**Oh My Zsh**: Framework do ZSH, preso a um commit.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `6010fb6260f359e71d99ba25f05f9215809b3ed2` | `commit` | padrão | `essencial`, `remoto` |
| `macos` | `6010fb6260f359e71d99ba25f05f9215809b3ed2` | `commit` | padrão | `essencial`, `remoto` |
| `linux` | `6010fb6260f359e71d99ba25f05f9215809b3ed2` | `commit` | padrão | `essencial`, `remoto` |
| `server` | `6010fb6260f359e71d99ba25f05f9215809b3ed2` | `commit` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | não |
| `debian` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | não |
| `mint` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | não |
| `zorin` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | não |
| `arch` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | não |
| `bluefin` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | não |
| `macos` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | não |
| `wsl` | `git` | `https://github.com/ohmyzsh/ohmyzsh` · -> `~/.oh-my-zsh` | - | não |

- **Dependências:** [ZSH](./zsh.md)
- **Verificação:** `test -d ~/.oh-my-zsh`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://ohmyz.sh/), [Documentação oficial](https://github.com/ohmyzsh/ohmyzsh/wiki)

<!-- setupvibe:catalog:end -->

## O que é

O Oh My Zsh é um framework de configuração e plugins para o ZSH. Ele está no SetupVibe fixado em um commit exato para fornecer completamentos e atalhos para `git`, `docker`, `docker-compose`, `gh`, `ansible`, `fzf`, `zoxide`, `tmux` e linguagens de desenvolvimento, mantendo o prompt sob controle do [Starship](starship.md).

## Como o SetupVibe instala

O Oh My Zsh depende de [ZSH](zsh.md) e é instalado pelo método `git` nas edições `linux`, `remote`, `macos` e `server`, sem `sudo`:

- Clona `https://github.com/ohmyzsh/ohmyzsh` em `~/.oh-my-zsh` (se ainda não existir `.git`), executa `git fetch origin <commit>` e faz `git checkout --detach 6010fb6260f359e71d99ba25f05f9215809b3ed2`.
- A fixação por commit de 40 caracteres garante a mesma versão em todas as máquinas sem depender do script de instalação remoto.

O `verify` confere `test -d ~/.oh-my-zsh`. Numa segunda execução, se a pasta já existir, o SetupVibe pula o passo (com `--force`, refaz o `fetch` e o `checkout` no commit fixado).

```bash
setupvibe linux install oh-my-zsh --dry-run
```

## Onde ficam os arquivos

- **Repositório do Oh My Zsh:** `~/.oh-my-zsh/`
- **Plugins externos instalados pelo SetupVibe:** `~/.oh-my-zsh/custom/plugins/` (`zsh-autosuggestions` e `zsh-syntax-highlighting`)
- **Bloco de ativação:** dentro do bloco `# >>> setupvibe >>>` em `~/.zshrc`

## Guia prático

Confira que a instalação existe e qual commit está ativo:

```bash
test -d ~/.oh-my-zsh && git -C ~/.oh-my-zsh rev-parse --short HEAD
```

Liste os plugins carregados na sessão atual do ZSH:

```bash
echo "$plugins"
```

Recarregue a configuração do ZSH após editar `~/.zshrc.local`:

```bash
source ~/.zshrc
```

Consulte aliases fornecidos pelo plugin `git` do Oh My Zsh:

```bash
alias | grep -E '^g(st|co|aa|cm)='
```

## Configuração

O SetupVibe configura o Oh My Zsh no bloco gerenciado de `~/.zshrc` gerado por `setupvibe <edição> shell apply`:

- define `ZSH="$HOME/.oh-my-zsh"` e `ZSH_THEME=""` (para não conflitar com o [Starship](starship.md));
- carrega apenas os plugins presentes em `$ZSH/plugins/` ou `$ZSH_CUSTOM/plugins/`: `git`, `rsync`, `cp`, `extract`, `zoxide`, `fzf`, `zsh-autosuggestions`, `gh`, `ansible`, `docker`, `docker-compose`, `tmux`, mais `macos` (no macOS) ou `nmap` (no Linux), e os plugins de linguagens (`brew`, `laravel`, `composer`, `rails`, `ruby`, `python`, `pip`, `node`, `npm`, `bun`, `golang`, `rust`) nas edições `linux` e `remote`;
- garante que `zsh-syntax-highlighting` seja sempre o último plugin da lista.

Para adicionar plugins próprios sem perder alterações em atualizações do SetupVibe, acrescente-os em `~/.zshrc.local` (ou defina `plugins+=(meu-plugin)` antes do bloco).

## Remover

O `remove` apaga o diretório `~/.oh-my-zsh` (`rm -rf ~/.oh-my-zsh`). Se [zsh-autosuggestions](zsh-autosuggestions.md) ou [zsh-syntax-highlighting](zsh-syntax-highlighting.md) estiverem selecionados, o SetupVibe bloqueia a remoção sem `--force`. O bloco em `~/.zshrc` detecta a ausência de `~/.oh-my-zsh` com `if [ -d "$HOME/.oh-my-zsh" ]` e não gera erro ao abrir o shell.

```bash
setupvibe linux remove oh-my-zsh --dry-run
```

## Problemas comuns

- **Plugins do Oh My Zsh não carregam ao abrir o terminal:** o bloco do SetupVibe em `~/.zshrc` está ausente ou desatualizado. Confirme com `setupvibe linux doctor` e rode `setupvibe linux shell apply`.
- **Prompt duplicado ou conflito com tema do Oh My Zsh:** um `ZSH_THEME="..."` definido manualmente fora do bloco do SetupVibe conflita com o Starship. Mantenha `ZSH_THEME=""` quando usar Starship.

## Links

- [Site oficial](https://ohmyz.sh/)
- [Wiki oficial](https://github.com/ohmyzsh/ohmyzsh/wiki)
- Kits que incluem este item: [Base](../../kits/base.md)
- Itens relacionados: [ZSH](zsh.md), [zsh-autosuggestions](zsh-autosuggestions.md), [zsh-syntax-highlighting](zsh-syntax-highlighting.md), [Starship](starship.md)
- Conceitos: [Shell e PATH](../../conceitos/shell-e-path.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`shell`)](../../../linux/docs/cli.md#bin-shell)

Voltar para [Shell](README.md) ou para a [documentação principal](../../README.md).
