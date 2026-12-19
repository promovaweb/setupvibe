# zsh-syntax-highlighting

<!-- setupvibe:catalog:start -->

**zsh-syntax-highlighting**: Plugin zsh-syntax-highlighting do Oh My Zsh.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `e6683f20e5c38d3e5447f45845d04ddda75d0f23` | `commit` | padrão | `essencial`, `remoto` |
| `macos` | `e6683f20e5c38d3e5447f45845d04ddda75d0f23` | `commit` | padrão | `essencial`, `remoto` |
| `linux` | `e6683f20e5c38d3e5447f45845d04ddda75d0f23` | `commit` | padrão | `essencial`, `remoto` |
| `server` | `e6683f20e5c38d3e5447f45845d04ddda75d0f23` | `commit` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | não |
| `debian` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | não |
| `mint` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | não |
| `zorin` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | não |
| `arch` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | não |
| `bluefin` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | não |
| `macos` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | não |
| `wsl` | `git` | `https://github.com/zsh-users/zsh-syntax-highlighting` · -> `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` | - | não |

- **Dependências:** [Oh My Zsh](./oh-my-zsh.md)
- **Verificação:** `test -d ~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/zsh-users/zsh-syntax-highlighting)

<!-- setupvibe:catalog:end -->

## O que é

O `zsh-syntax-highlighting` colore a linha de comando do ZSH em tempo real enquanto você digita, destacando comandos válidos, erros de digitação, caminhos existentes e strings entre aspas antes mesmo de pressionar Enter.

## Como o SetupVibe instala

O item depende de [Oh My Zsh](oh-my-zsh.md) e é instalado pelo método `git` nas edições `linux`, `remote`, `macos` e `server`, sem `sudo`:

- Clona `https://github.com/zsh-users/zsh-syntax-highlighting` em `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` e faz `git checkout --detach e6683f20e5c38d3e5447f45845d04ddda75d0f23`.

O `verify` confere `test -d ~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting`. Numa segunda execução, se a pasta já existir, o SetupVibe pula a etapa.

```bash
setupvibe linux install zsh-syntax-highlighting --dry-run
```

## Onde ficam os arquivos

- **Plugin:** `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting/`

## Guia prático

Confirme que o diretório do plugin existe:

```bash
test -d ~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting && echo ok
```

Confirme que `zsh-syntax-highlighting` é o último item da lista `$plugins`:

```bash
echo "$plugins" | awk '{print $NF}'
```

Recarregue o ZSH para ativar o destaque na sessão atual:

```bash
exec zsh
```

Teste digitando um comando inexistente (como `gut status`, que aparece em vermelho) e um comando válido (como `git status`, que aparece em verde).

## Configuração

O bloco gerenciado do SetupVibe em `~/.zshrc` (gravado por `setupvibe <edição> shell apply`) remove qualquer posição anterior de `zsh-syntax-highlighting` em `plugins` e o reinsere sempre no final da lista, conforme exigido pelo plugin. Para personalizar cores, defina estilos em `ZSH_HIGHLIGHT_STYLES` dentro de `~/.zshrc.local`. Nenhuma chave de `settings.json` altera esse item.

## Remover

O `remove` apaga `~/.oh-my-zsh/custom/plugins/zsh-syntax-highlighting` com `rm -rf`. Na próxima sessão do ZSH, o bloco do SetupVibe ignora o plugin automaticamente ao verificar que a pasta não existe.

```bash
setupvibe linux remove zsh-syntax-highlighting --dry-run
```

## Problemas comuns

- **Os comandos não mudam de cor ao digitar:** o plugin precisa estar por último na lista `plugins` do Oh My Zsh, e o bloco do SetupVibe precisa estar carregado. Confirme com `echo "$plugins"` e rode `setupvibe linux shell apply && exec zsh`.
- **Lentidão ao colar blocos gigantes de texto no terminal:** o destaque reavalia cada caractere colado. Para desativar em linhas muito longas, defina `ZSH_HIGHLIGHT_MAXLENGTH=512` em `~/.zshrc.local`.

## Links

- [Repositório oficial](https://github.com/zsh-users/zsh-syntax-highlighting)
- Kits que incluem este item: [Base](../../kits/base.md)
- Itens relacionados: [ZSH](zsh.md), [Oh My Zsh](oh-my-zsh.md), [zsh-autosuggestions](zsh-autosuggestions.md)
- Conceitos: [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência de commands: [Linux CLI (`shell`)](../../../linux/docs/cli.md#bin-shell)

Voltar para [Shell](README.md) ou para a [documentação principal](../../README.md).
