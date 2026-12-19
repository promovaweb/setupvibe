# ZSH

<!-- setupvibe:catalog:start -->

**ZSH**: Shell interativo padrão, menos no Omarchy (Bash) e no Windows.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `zsh` | - | sim |
| `debian` | `native` | `zsh` | - | sim |
| `mint` | `native` | `zsh` | - | sim |
| `zorin` | `native` | `zsh` | - | sim |
| `arch` | `native` | `zsh` | - | sim |
| `bluefin` | `preinstalled` | Universal Blue images include zsh; SetupVibe never layers packages with rpm-ostree. | - | - |
| `macos` | `preinstalled` | - | - | - |
| `wsl` | `native` | `zsh` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `zsh --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://www.zsh.org/), [Documentação oficial](https://zsh.sourceforge.io/Doc/)

<!-- setupvibe:catalog:end -->

## O que é

O ZSH é o shell interativo padrão das edições `linux`, `remote`, `macos` e `server` do SetupVibe. Ele entrega completamento avançado, histórico compartilhado e suporte a plugins do Oh My Zsh, além de carregar o `mise`, o `zoxide`, o `starship` e os aliases gerenciados do SetupVibe.

## Como o SetupVibe instala

O ZSH não depende de outros itens e segue o gerenciador nativo ou o pacote pré-instalado de cada sistema (`policy: distro`):

- Em **Ubuntu, Debian, Mint, Zorin e WSL** (`linux`, `remote`, `server`): instala `zsh` com `apt-get install -y` usando `sudo`.
- Em **Arch Linux** (`linux`, `server`): instala `zsh` com `pacman -S --needed --noconfirm` usando `sudo`.
- No **macOS** e no **Bluefin** (`macos`, `linux`): o método é `preinstalled`, pois o ZSH já vem com o sistema operacional.
- Na **Omarchy**: o item `zsh` não entra no catálogo (a Omarchy mantém o Bash como shell padrão, com bloco do SetupVibe em `~/.bashrc`).

Ao rodar `setupvibe <edição> shell apply` (ou durante `auto`), o SetupVibe também grava o bloco gerenciado em `~/.zshrc` e, no Linux fora da Omarchy, altera o shell de login do usuário com `chsh -s "$(command -v zsh)" <usuário>` usando `sudo` (passo pulado se `getent passwd` já apontar para `zsh`).

O `verify` executa `zsh --version`. Numa segunda execução, se `zsh --version` já passar, o SetupVibe pula a instalação do pacote.

```bash
setupvibe linux install zsh --dry-run
setupvibe linux shell apply --dry-run
```

## Onde ficam os arquivos

- **Binário:** `/usr/bin/zsh` (Linux) ou `/bin/zsh` (macOS).
- **Bloco gerenciado:** entre `# >>> setupvibe >>>` e `# <<< setupvibe <<<` em `~/.zshrc` (backup único da versão anterior em `~/.setupvibe/backups/`).
- **Aliases gerenciados:** `~/.setupvibe/shell/aliases.sh` e `~/.setupvibe/shell/aliases-agents.sh`.
- **Personalizações do usuário:** `~/.zshrc.local` (criado vazio pelo SetupVibe e nunca sobrescrito).

## Guia prático

Confira a versão instalada do ZSH e qual é o seu shell atual:

```bash
zsh --version
echo "$SHELL"
```

Recarregue `~/.zshrc` em uma sessão limpa do ZSH:

```bash
exec zsh -l
```

Inicie uma subshell ZSH interativa para testar configurações:

```bash
zsh
```

Defina o ZSH manualmente como shell de login (se ainda não estiver ativo):

```bash
chsh -s "$(command -v zsh)"
```

## Configuração

Quando você executa `setupvibe <edição> shell apply` (ou `auto`), o SetupVibe escreve o bloco entre `# >>> setupvibe >>>` e `# <<< setupvibe <<<` em `~/.zshrc`, que:

- adiciona `~/.local/bin` ao `PATH` e ativa o `mise` (`mise activate zsh`);
- carrega o [Oh My Zsh](oh-my-zsh.md) com `ZSH_THEME=""` e os plugins instalados (mantendo `zsh-syntax-highlighting` por último);
- inicializa o `zoxide`, define `STARSHIP_CONFIG` quando há preset gerenciado em `~/.setupvibe/shell/starship.toml` e ativa o `starship`;
- ativa o completamento do `setupvibe`, carrega `aliases.sh` e `aliases-agents.sh` e por fim faz `source ~/.zshrc.local`.

A chave `shell.agentAliases` em `settings.json` (padrão `true`) controla se `~/.setupvibe/shell/aliases-agents.sh` (aliases `cco`, `cxo`, `oco`, `cx`, `oc`) é gravado. Após alterá-la, rode `setupvibe <edição> shell apply`.

## Remover

Como `zsh` é instalado pelo gerenciador nativo no Linux, `remove` recusa a remoção por padrão e exige `--include-native` (no macOS e no Bluefin é `preinstalled` e nunca é removido). Se `oh-my-zsh` estiver selecionado, o SetupVibe exige `--force`. Para remover apenas o bloco do SetupVibe de `~/.zshrc`, use `setupvibe <edição> self uninstall`.

```bash
setupvibe linux remove zsh --dry-run
setupvibe linux remove zsh --include-native --dry-run
```

## Problemas comuns

- **Novo terminal ainda abre no Bash em vez do ZSH:** o shell de login só entra em vigor após novo login da sessão (ou se `chsh` foi pulado). Confirme com `getent passwd "$USER"` e rode `setupvibe linux shell apply` ou `chsh -s "$(command -v zsh)"`.
- **`setupvibe linux doctor` reporta `shell` (bloco ausente) ou `path` (`~/.local/bin` fora do `PATH`):** rode `setupvibe linux shell apply` (ou `setupvibe linux doctor --fix`) e abra um novo terminal com `exec $SHELL -l`.
- **`doctor` reporta `aliases-skipped`:** algum comando instalado no sistema tem o mesmo nome de um alias do SetupVibe, que o pula automaticamente para não sobrescrevê-lo. Defina seu próprio alias com outro nome em `~/.zshrc.local`.

## Links

- [Site oficial](https://www.zsh.org/)
- [Documentação oficial](https://zsh.sourceforge.io/Doc/)
- Kits que incluem este item: [Base](../../kits/base.md)
- Itens relacionados: [Oh My Zsh](oh-my-zsh.md), [Starship](starship.md)
- Conceitos: [Shell e PATH](../../conceitos/shell-e-path.md), [Configuração](../../conceitos/configuracao.md)
- Referência de commands: [Linux CLI (`shell`)](../../../linux/docs/cli.md#bin-shell)

Voltar para [Shell](README.md) ou para a [documentação principal](../../README.md).
