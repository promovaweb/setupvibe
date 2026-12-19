# zsh-autosuggestions

<!-- setupvibe:catalog:start -->

**zsh-autosuggestions**: Plugin zsh-autosuggestions do Oh My Zsh.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5` | `commit` | padrão | `essencial`, `remoto` |
| `macos` | `85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5` | `commit` | padrão | `essencial`, `remoto` |
| `linux` | `85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5` | `commit` | padrão | `essencial`, `remoto` |
| `server` | `85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5` | `commit` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | não |
| `debian` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | não |
| `mint` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | não |
| `zorin` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | não |
| `arch` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | não |
| `bluefin` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | não |
| `macos` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | não |
| `wsl` | `git` | `https://github.com/zsh-users/zsh-autosuggestions` · -> `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` | - | não |

- **Dependências:** [Oh My Zsh](./oh-my-zsh.md)
- **Verificação:** `test -d ~/.oh-my-zsh/custom/plugins/zsh-autosuggestions`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/zsh-users/zsh-autosuggestions)

<!-- setupvibe:catalog:end -->

## O que é

O `zsh-autosuggestions` sugere comandos em cinza enquanto você digita no ZSH, com base no seu histórico e nas completações anteriores. Ele está no SetupVibe para acelerar a repetição de comandos longos no terminal sem precisar buscar manualmente no histórico.

## Como o SetupVibe instala

O item depende de [Oh My Zsh](oh-my-zsh.md) e é instalado pelo método `git` nas edições `linux`, `remote`, `macos` e `server`, sem `sudo`:

- Clona `https://github.com/zsh-users/zsh-autosuggestions` em `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` e faz `git checkout --detach 85919cd1ffa7d2d5412f6d3fe437ebdbeeec4fc5`.

O `verify` confere `test -d ~/.oh-my-zsh/custom/plugins/zsh-autosuggestions`. Numa segunda execução, se a pasta já existir, o SetupVibe pula a etapa.

```bash
setupvibe linux install zsh-autosuggestions --dry-run
```

## Onde ficam os arquivos

- **Plugin:** `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions/`

## Guia prático

Confirme que o diretório do plugin existe:

```bash
test -d ~/.oh-my-zsh/custom/plugins/zsh-autosuggestions && echo ok
```

Confirme que o plugin está listado em `$plugins` na sessão atual:

```bash
echo "$plugins" | tr ' ' '\n' | grep zsh-autosuggestions
```

Recarregue o ZSH após instalar o plugin pela primeira vez:

```bash
exec zsh
```

No uso diário, comece a digitar um comando já usado (por exemplo `git st`) e pressione a seta para a direita (`→`) ou `End` para aceitar a sugestão inteira.

## Configuração

O bloco gerenciado do SetupVibe em `~/.zshrc` (aplicado por `setupvibe <edição> shell apply`) adiciona `zsh-autosuggestions` automaticamente quando o diretório existe em `~/.oh-my-zsh/custom/plugins/`. Para ajustar a cor ou estratégia da sugestão, adicione variáveis como `ZSH_AUTOSUGGEST_STRATEGY=(history completion)` em `~/.zshrc.local`. Nenhuma chave de `settings.json` altera esse item.

## Remover

O `remove` apaga o diretório `~/.oh-my-zsh/custom/plugins/zsh-autosuggestions` com `rm -rf`. Na próxima abertura do ZSH, o bloco do SetupVibe ignora o plugin automaticamente porque verifica se a pasta existe antes de incluí-lo.

```bash
setupvibe linux remove zsh-autosuggestions --dry-run
```

## Problemas comuns

- **As sugestões não aparecem enquanto você digita:** o bloco do SetupVibe em `~/.zshrc` não foi aplicado ou a sessão atual é anterior à instalação. Rode `setupvibe linux shell apply` e reinicie o shell com `exec zsh`.
- **A sugestão fica quase invisível no tema do terminal:** o padrão `fg=8` pode ter baixo contraste em alguns esquemas de cor. Defina `ZSH_AUTOSUGGEST_HIGHLIGHT_STYLE='fg=244'` em `~/.zshrc.local`.

## Links

- [Repositório oficial](https://github.com/zsh-users/zsh-autosuggestions)
- Kits que incluem este item: [Base](../../kits/base.md)
- Itens relacionados: [ZSH](zsh.md), [Oh My Zsh](oh-my-zsh.md), [zsh-syntax-highlighting](zsh-syntax-highlighting.md)
- Conceitos: [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência de commands: [Linux CLI (`shell`)](../../../linux/docs/cli.md#bin-shell)

Voltar para [Shell](README.md) ou para a [documentação principal](../../README.md).
