# TPM and tmux plugins

<!-- setupvibe:catalog:start -->

**TPM and tmux plugins**: Gerenciador de plugins do tmux e o conjunto de plugins do SetupVibe, cada um preso a um commit.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `e261deb1b47614eed3400089ce7197dc68acc4eb` | `commit` | padrão | `essencial`, `remoto` |
| `macos` | `e261deb1b47614eed3400089ce7197dc68acc4eb` | `commit` | padrão | `essencial`, `remoto` |
| `linux` | `e261deb1b47614eed3400089ce7197dc68acc4eb` | `commit` | padrão | `essencial`, `remoto` |
| `server` | `e261deb1b47614eed3400089ce7197dc68acc4eb` | `commit` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | não |
| `debian` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | não |
| `mint` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | não |
| `zorin` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | não |
| `arch` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | não |
| `bluefin` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | não |
| `macos` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | não |
| `wsl` | `git` | `https://github.com/tmux-plugins/tpm` · -> `~/.tmux/plugins/tpm` | - | não |

- **Dependências:** [tmux](./tmux.md)
- **Verificação:** `test -x ~/.tmux/plugins/tpm/tpm`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/tmux-plugins/tpm)

<!-- setupvibe:catalog:end -->

## O que é

O TPM (Tmux Plugin Manager) gerencia e inicializa plugins do `tmux`. No SetupVibe, o item `tpm` instala o próprio TPM e o conjunto completo de 18 plugins fixados por commit de 40 caracteres (navegação entre painéis, cópia para área de transferência, salvamento automático de sessões com `tmux-resurrect` e `tmux-continuum`, busca com `fzf`, menus e barra de status `tmux2k`).

## Como o SetupVibe instala

O `tpm` depende de [tmux](tmux.md) e é instalado pelo método `git` nas edições `linux`, `remote`, `macos` e `server`, sem `sudo`:

- Clona `https://github.com/tmux-plugins/tpm` em `~/.tmux/plugins/tpm` e faz `git checkout --detach e261deb1b47614eed3400089ce7197dc68acc4eb`.
- Na sequência, clona e fixa por commit exato cada um dos 18 plugins em `~/.tmux/plugins/`: `tmux-sensible`, `tmux-pain-control`, `vim-tmux-navigator`, `tmux-better-mouse-mode`, `tmux-yank`, `tmux-copy-toolkit`, `tmux-fastcopy`, `tmux-open`, `tmux-fzf-url`, `tmux-resurrect`, `tmux-continuum`, `tmux-fzf`, `tmux-digit`, `tmux-ip-address`, `tmux-prefix-highlight`, `tmux-which-key`, `tmux-menus` e `tmux2k`.

O `verify` confere `test -d ~/.tmux/plugins/tpm`. Numa segunda execução, se o diretório já existir, o SetupVibe pula a etapa (com `--force`, refaz o `fetch` e o `checkout` do TPM e dos 18 plugins).

```bash
setupvibe linux install tpm --dry-run
```

## Onde ficam os arquivos

- **TPM:** `~/.tmux/plugins/tpm/`
- **Plugins fixados:** `~/.tmux/plugins/<nome-do-plugin>/`
- **Carregamento:** configurado em `~/.setupvibe/shell/tmux.conf`, incluído a partir do bloco gerenciado de `~/.tmux.conf`

## Guia prático

Confira que o TPM e os plugins estão presentes no disco:

```bash
ls ~/.tmux/plugins
```

Inicie ou recarregue uma sessão `tmux` para carregar os plugins configurados:

```bash
tmux source-file ~/.tmux.conf
```

Dentro do `tmux`, se adicionar um plugin próprio em `~/.tmux.conf.local`, instale-o sem sair da sessão usando o atalho do TPM (`prefix + I`) ou executando o script diretamente:

```bash
~/.tmux/plugins/tpm/bin/install_plugins
```

## Configuração

O SetupVibe carrega o TPM e declara os plugins em `~/.setupvibe/shell/tmux.conf` (gravado por `setupvibe <edição> shell apply` e referenciado pelo bloco `# >>> setupvibe >>>` em `~/.tmux.conf`). Para adicionar plugins extras ou ajustar opções de um plugin sem perdê-las em atualizações, coloque suas linhas `set -g @plugin ...` ou `set -g @...` em `~/.tmux.conf.local`. Nenhuma chave de `settings.json` altera o `tpm`.

## Remover

O `remove` apaga `~/.tmux/plugins/tpm` e os diretórios de todos os 18 plugins fixados pelo SetupVibe (`rm -rf`), mantendo o próprio `tmux` e eventuais plugins extras que você instalou manualmente fora dessa lista.

```bash
setupvibe linux remove tpm --dry-run
```

## Problemas comuns

- **Os plugins do `tmux` não aparecem após instalar `tpm`:** o bloco do SetupVibe em `~/.tmux.conf` ainda não foi aplicado ou a sessão `tmux` estava aberta antes. Rode `setupvibe linux shell apply` e depois `tmux source-file ~/.tmux.conf`.
- **Um dos 18 plugins faltou por falha de rede no clone:** o `verify` checa apenas `~/.tmux/plugins/tpm`. Se notar um plugin faltando em `ls ~/.tmux/plugins`, rode `setupvibe linux install tpm --force` para baixar e fixar todos os commits novamente.

## Links

- [Repositório oficial do TPM](https://github.com/tmux-plugins/tpm)
- Kits que incluem este item: [Base](../../kits/base.md)
- Itens relacionados: [tmux](tmux.md)
- Conceitos: [Shell e PATH](../../conceitos/shell-e-path.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`shell`)](../../../linux/docs/cli.md#bin-shell)

Voltar para [Shell](README.md) ou para a [documentação principal](../../README.md).
