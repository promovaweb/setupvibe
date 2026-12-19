# tmux

<!-- setupvibe:catalog:start -->

**tmux**: Multiplexador de terminal com restauração de sessões.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `tmux` | - | sim |
| `debian` | `native` | `tmux` | - | sim |
| `mint` | `native` | `tmux` | - | sim |
| `zorin` | `native` | `tmux` | - | sim |
| `arch` | `native` | `tmux` | - | sim |
| `omarchy` | `preinstalled` | SetupVibe does not change Omarchy's tmux configuration. | - | - |
| `bluefin` | `brew` | `tmux` | - | não |
| `macos` | `brew` | `tmux` | - | não |
| `wsl` | `native` | `tmux` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `tmux -V`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/tmux/tmux), [Documentação oficial](https://github.com/tmux/tmux/wiki)

<!-- setupvibe:catalog:end -->

## O que é

O `tmux` é um multiplexador de terminal que permite abrir várias janelas e painéis em uma única sessão e mantê-la viva mesmo depois que a conexão SSH cai ou o terminal é fechado. Ele está no SetupVibe junto com [TPM](tpm.md) e uma configuração pronta para uso diário em desktop e servidor.

## Como o SetupVibe instala

O `tmux` não tem dependências anteriores e usa o gerenciador nativo ou Homebrew conforme o sistema (`policy: distro`):

- Em **Ubuntu, Debian, Mint, Zorin e WSL** (`linux`, `remote`, `server`): instala `tmux` via `apt-get install -y` com `sudo`.
- Em **Arch Linux** (`linux`, `server`): instala `tmux` via `pacman -S --needed --noconfirm` com `sudo`.
- No **macOS** e no **Bluefin** (`macos`, `linux`): instala `tmux` via `brew install tmux` sem `sudo`.
- Na **Omarchy** (`omarchy`): o método é `preinstalled` (`policy: system`), e o SetupVibe não altera a configuração do `tmux` da Omarchy.

O `verify` executa `tmux -V`. Numa segunda execução, se `tmux -V` já passar, o SetupVibe pula a instalação do pacote.

```bash
setupvibe linux install tmux --dry-run
```

## Onde ficam os arquivos

- **Binário:** `/usr/bin/tmux` (Linux) ou prefixo do Homebrew (`/opt/homebrew/bin/tmux`, `/usr/local/bin/tmux`, `/home/linuxbrew/.linuxbrew/bin/tmux`).
- **Configuração gerenciada pelo SetupVibe (fora da Omarchy):** `~/.setupvibe/shell/tmux.conf` (modelo `tmux-server.conf` na edição `server` e `tmux-desktop.conf` nas demais).
- **Bloco em `~/.tmux.conf`:** entre `# >>> setupvibe >>>` e `# <<< setupvibe <<<`, fazendo `source-file "~/.setupvibe/shell/tmux.conf"` (backup único em `~/.setupvibe/backups/`).
- **Personalizações do usuário:** `~/.tmux.conf.local` (criado vazio pelo SetupVibe e nunca sobrescrito).

## Guia prático

Confira a versão instalada do `tmux`:

```bash
tmux -V
```

Crie uma nova sessão nomeada:

```bash
tmux new -s trabalho
```

Liste as sessões ativas na máquina:

```bash
tmux ls
```

Reconecte a uma sessão existente após fechar o terminal ou cair o SSH:

```bash
tmux attach -t trabalho
```

Recarregue `~/.tmux.conf` dentro de uma sessão já aberta:

```bash
tmux source-file ~/.tmux.conf
```

## Configuração

Fora da Omarchy, `setupvibe <edição> shell apply` grava `~/.setupvibe/shell/tmux.conf`, adiciona o bloco gerenciado em `~/.tmux.conf` e cria `~/.tmux.conf.local` (se ainda não existir). O arquivo gerenciado carrega `~/.tmux.conf.local` antes do [TPM](tpm.md) e restaura os atalhos após o carregamento dos plugins.

Coloque qualquer preferência pessoal (como prefixo alternativo ou cores) em `~/.tmux.conf.local` para preservá-la em atualizações. Nenhuma chave de `settings.json` altera o `tmux`.

## Remover

Como `tmux` é instalado pelo gerenciador nativo ou Homebrew, `remove` recusa a remoção por padrão e exige `--include-native` fora da Omarchy (na Omarchy é `preinstalled` e nunca é removido). Se `tpm` estiver selecionado, o SetupVibe exige `--force`. Para remover apenas o bloco gerenciado de `~/.tmux.conf`, use `setupvibe <edição> self uninstall`.

```bash
setupvibe linux remove tmux --dry-run
setupvibe linux remove tmux --include-native --dry-run
```

## Problemas comuns

- **Configuração do SetupVibe não aparece dentro do `tmux`:** o servidor `tmux` já estava rodando antes de `shell apply`. Rode `tmux source-file ~/.tmux.conf` ou encerre as sessões antigas com `tmux kill-server` e abra uma nova.
- **Cores quebradas ou sem suporte a true color dentro do `tmux`:** confirme que seu terminal exporta `TERM=xterm-256color` ou compatível antes de iniciar o `tmux` e confira com `echo "$TERM"`.

## Links

- [Repositório oficial](https://github.com/tmux/tmux)
- [Wiki oficial](https://github.com/tmux/tmux/wiki)
- Kits que incluem este item: [Base](../../kits/base.md)
- Itens relacionados: [TPM and tmux plugins](tpm.md), [ZSH](zsh.md)
- Conceitos: [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência de commands: [Linux CLI (`shell`)](../../../linux/docs/cli.md#bin-shell)

Voltar para [Shell](README.md) ou para a [documentação principal](../../README.md).
