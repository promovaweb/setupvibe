# fzf

<!-- setupvibe:catalog:start -->

**fzf**: Busca aproximada no terminal.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.75.0` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.75.0` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `0.75.0` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `0.75.0` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `fzf@0.75.0` | - | não |
| `debian` | `mise` | `fzf@0.75.0` | - | não |
| `mint` | `mise` | `fzf@0.75.0` | - | não |
| `zorin` | `mise` | `fzf@0.75.0` | - | não |
| `arch` | `mise` | `fzf@0.75.0` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `fzf@0.75.0` | - | não |
| `macos` | `mise` | `fzf@0.75.0` | - | não |
| `wsl` | `mise` | `fzf@0.75.0` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `fzf --version` (saída esperada: `0.75.0`); (`omarchy`) `fzf --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://junegunn.github.io/fzf/), [Documentação oficial](https://github.com/junegunn/fzf)

<!-- setupvibe:catalog:end -->

## O que é

O `fzf` é um filtro difuso interativo para linha de comando: recebe qualquer lista pela entrada padrão (arquivos, histórico do shell, branches do Git, processos) e filtra conforme você digita. Ele faz parte do kit [Base](../../kits/base.md) e se integra ao Zsh do SetupVibe pelo plugin `fzf` do Oh My Zsh, ativando atalhos como `Ctrl+R` para buscar no histórico.

## Como o SetupVibe instala

Nas edições `linux`, `remote`, `macos` e `server`, o SetupVibe instala o `fzf` pelo `mise` na versão exata `0.75.0` (`fzf@0.75.0`), rodando `mise use --global --yes fzf@0.75.0` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências obrigatórias declaradas antes dele além do `mise`.

Na edição `omarchy`, o `fzf` é marcado como `preinstalled` porque já vem na distribuição; o SetupVibe apenas verifica o binário.

A verificação executa `fzf --version` e confere `0.75.0` nas edições gerenciadas pelo `mise` ou código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install fzf --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote`, `macos` e `server`:** binário em `~/.local/share/mise/installs/fzf/0.75.0/`, shim em `~/.local/share/mise/shims/fzf` e entrada global em `~/.config/mise/config.toml`.
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/fzf`.
- **Integração no Zsh:** o bloco gerenciado pelo SetupVibe em `~/.zshrc` (entre `# >>> setupvibe >>>` e `# <<< setupvibe <<<`) inclui `fzf` na lista de plugins do Oh My Zsh.

## Guia prático

Confira a versão instalada:

```bash
fzf --version
```

Escolha um arquivo do projeto combinando `fd` com `fzf`:

```bash
fd | fzf
```

Veja uma prévia colorida do arquivo selecionado usando `bat`:

```bash
fd | fzf --preview 'bat --color=always {}'
```

Filtre branches locais do Git para selecionar uma rapidamente:

```bash
git branch | fzf
```

Selecione múltiplas linhas com `Tab` usando o modo de seleção múltipla:

```bash
fd -e md | fzf --multi
```

## Configuração

Nas edições com Zsh (`linux`, `remote`, `macos` e `server`), o `setupvibe <edição> shell apply` ativa o plugin `fzf` do Oh My Zsh dentro do bloco gerenciado de `~/.zshrc`, habilitando `Ctrl+R` (histórico), `Ctrl+T` (arquivos) e `Alt+C` (diretórios). O SetupVibe não define chaves próprias para o `fzf`. Para personalizar aparência ou comando padrão (`FZF_DEFAULT_COMMAND`, `FZF_DEFAULT_OPTS`), exporte essas variáveis em `~/.zshrc.local`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove fzf --dry-run
```

Nas edições `linux`, `remote`, `macos` e `server`, a remoção executa `mise unuse --global --yes fzf`, retirando o `fzf` da configuração global do `mise` e removendo o shim. O bloco em `~/.zshrc` continua válido (o plugin só ativa atalhos quando encontra o executável). Na `omarchy`, a remoção é recusada porque o binário pertence à distribuição. Itens adotados exigem `--force`.

## Problemas comuns

- **`Ctrl+R` não abre a busca do `fzf` no Zsh:** o bloco do shell não foi aplicado ou o Oh My Zsh não está instalado. Confirme com `setupvibe linux doctor` e rode `setupvibe linux shell apply`, depois recarregue com `exec $SHELL -l`.
- **Outra versão do `fzf` (como a antiga do APT) responde no `PATH`:** o `setupvibe linux doctor` reporta `other-fzf`. Confirme com `which -a fzf` e remova a cópia antiga ou priorize `~/.local/share/mise/shims` no `PATH`.
- **Prévia com `--preview 'bat ...'` falha:** verifique se o `bat` está instalado com `bat --version` ou instale-o com `setupvibe linux install bat`.

## Links

- [Site oficial do fzf](https://junegunn.github.io/fzf/)
- [Repositório oficial do fzf](https://github.com/junegunn/fzf)
- Kit: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
