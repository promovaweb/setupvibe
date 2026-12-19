# Shell e PATH

O SetupVibe gerencia o ambiente de terminal sem sobrescrever suas configurações pessoais. Tudo o que ele gera fica dentro de um bloco delimitado por marcadores, com cópia de segurança do arquivo original antes da primeira alteração e um arquivo `.local` reservado para as suas linhas.

## Marcadores e arquivos gravados

O bloco começa em `# >>> setupvibe >>>` e termina em `# <<< setupvibe <<<`. A cada execução de `shell apply` (ou ao final de `auto`), somente o trecho entre esses marcadores é reescrito.

| Arquivo | O que recebe |
| --- | --- |
| `~/.zshrc` (`linux`, `remote`, `macos`, `server`) | Ordem do `PATH`, `mise activate`, Oh My Zsh com plugins, zoxide, Starship, aliases e carregamento de `~/.zshrc.local`. |
| `~/.bashrc` (`omarchy`) | Ordem do `PATH`, aliases e carregamento de `~/.bashrc.local`, preservando shell, prompt, tmux e Docker da Omarchy. |
| `~/.tmux.conf` (exceto `omarchy`) | Carrega `~/.setupvibe/shell/tmux.conf`, que lê `~/.tmux.conf.local` antes do TPM. |
| `~/.setupvibe/shell/aliases.sh` | Aliases protegidos por guarda (não sobrescrevem comandos, funções ou aliases existentes, com exceção intencional de `df`). |
| `~/.setupvibe/shell/aliases-agents.sh` | Aliases de agentes sem confirmação (`cco`, `cxo`, `oco`, `cx`, `oc`), controlados pela chave `shell.agentAliases`. |
| `~/.zshrc.local`, `~/.bashrc.local`, `~/.tmux.conf.local` | Suas personalizações; criados uma vez e nunca sobrescritos. |
| `~/.setupvibe/backups/` | Backup `.first` e cópia datada do arquivo original antes da primeira edição. |

Na edição `windows`, o command `shell` não existe: o SetupVibe preserva o perfil do PowerShell e adiciona `%LOCALAPPDATA%\Programs\SetupVibe` ao `PATH` do usuário. Na edição `wsl`, o `shell` sai com código 2 e orienta rodar `setupvibe remote shell` dentro da distro.

## Ordem do `PATH`

O bloco coloca `~/.local/bin` e os shims do `mise` (`~/.local/share/mise/shims`) antes dos diretórios padrão do sistema, garantindo que o binário `setupvibe`, os links criados na Omarchy e os runtimes fixados pelo `mise` respondam primeiro.

No modo serviço (`service install`), a unit `/etc/systemd/system/setupvibe.service` também declara `Environment=PATH=` com `~/.local/bin` e os shims do `mise` na frente para que o serviço encontre as ferramentas do usuário.

## Aplicar, conferir e remover

```bash
setupvibe linux shell apply --dry-run
setupvibe linux shell apply
setupvibe linux shell apply --preset tokyo-night
setupvibe linux doctor
setupvibe linux shell remove
```

- `shell apply`: aplica ou atualiza o bloco delimitado. Com `--preset <nome>`, grava o tema do Starship em `~/.setupvibe/shell/starship.toml` sem tocar em `~/.config/starship.toml`.
- `shell remove`: remove apenas o bloco entre os marcadores, mantendo os arquivos `.local`, os backups e os itens instalados.
- `doctor`: aponta bloco ausente, `PATH` incompleto e aliases pulados.

## Onde continuar

- Veja o capítulo completo em [Shell e terminal](../user/05-shell-e-terminal.md).
- Consulte as options de `shell apply` e `shell remove` no [índice de commands](../comandos/README.md#shell).

Voltar para [Conceitos](README.md) ou para a [documentação principal](../README.md).
