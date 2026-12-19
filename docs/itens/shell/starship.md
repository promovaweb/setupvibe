# Starship

<!-- setupvibe:catalog:start -->

**Starship**: Prompt para qualquer shell, preset gruvbox-rainbow.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.27.0` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `1.27.0` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `1.27.0` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `1.27.0` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `starship@1.27.0` | - | não |
| `debian` | `mise` | `starship@1.27.0` | - | não |
| `mint` | `mise` | `starship@1.27.0` | - | não |
| `zorin` | `mise` | `starship@1.27.0` | - | não |
| `arch` | `mise` | `starship@1.27.0` | - | não |
| `omarchy` | `preinstalled` | Omarchy owns the Starship configuration. | - | - |
| `bluefin` | `mise` | `starship@1.27.0` | - | não |
| `macos` | `mise` | `starship@1.27.0` | - | não |
| `wsl` | `mise` | `starship@1.27.0` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `starship --version` (saída esperada: `1.27.0`); (`omarchy`) `starship --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://starship.rs/), [Documentação oficial](https://starship.rs/config/)

<!-- setupvibe:catalog:end -->

## O que é

O Starship é um prompt de terminal escrito em Rust que exibe diretório, branch e estado do Git, versões ativas de linguagens e código de saída do último comando. Ele está no SetupVibe na versão exata `1.27.0` como prompt padrão das edições `linux`, `remote`, `macos` e `server`, e pré-instalado na `omarchy`.

## Como o SetupVibe instala

O Starship não depende de outros itens e segue dois caminhos:

- Em **Linux, macOS, WSL e Server** (`linux`, `remote`, `macos`, `server`): usa `mise use --global --yes starship@1.27.0` com `MISE_LOCKFILE=false`, sem `sudo`.
- Na **Omarchy** (`omarchy`): o método é `preinstalled` (`policy: system`), preservando o Starship e a configuração padrão da distribuição.

O `verify` executa `starship --version` (esperando `1.27.0` fora da Omarchy). Numa segunda execução, se `verify` já passar, o SetupVibe pula a instalação.

```bash
setupvibe linux install starship --dry-run
setupvibe linux shell apply --dry-run
```

## Onde ficam os arquivos

- **Binário e shim (`linux`, `remote`, `macos`, `server`):** `~/.local/share/mise/installs/starship/1.27.0/` e `~/.local/share/mise/shims/starship`.
- **Binário na `omarchy`:** gerenciado pela distribuição (`/usr/bin/starship`).
- **Configuração padrão:** `~/.config/starship.toml` (criada pelo SetupVibe apenas se ainda não existir).
- **Preset gerenciado (quando escolhido com `--preset`):** `~/.setupvibe/shell/starship.toml`.

## Guia prático

Confira a versão instalada do Starship:

```bash
starship --version
```

Entenda por que cada módulo do prompt atual foi exibido e quanto tempo levou:

```bash
starship explain
```

Teste a renderização do prompt sem alterar a sessão:

```bash
starship prompt
```

Aplique um preset oficial pelo próprio Starship em `~/.config/starship.toml`:

```bash
starship preset gruvbox-rainbow -o ~/.config/starship.toml
```

Ou aplique um preset pelo SetupVibe sem sobrescrever `~/.config/starship.toml`:

```bash
setupvibe linux shell apply --preset gruvbox-rainbow --dry-run
```

## Configuração

Durante `setupvibe <edição> shell apply`:

- **Sem `--preset` (fora da Omarchy):** gera o preset `gruvbox-rainbow` em `~/.config/starship.toml` apenas se o arquivo ainda não existir (nunca sobrescreve um arquivo pessoal existente). Para `gruvbox-rainbow`, o SetupVibe substitui os cantos arredondados `╭`/`╰` por `┌`/`└` e ajusta os separadores ``/`` para ``/`` fora da edição `server`.
- **Com `--preset <nome>` (inclusive na Omarchy):** grava o preset em `~/.setupvibe/shell/starship.toml` e o bloco gerenciado em `~/.zshrc` (ou `~/.bashrc`) exporta `STARSHIP_CONFIG="$HOME/.setupvibe/shell/starship.toml"` quando `STARSHIP_CONFIG` não foi definido manualmente.

O bloco de shell ativa o prompt com `eval "$(starship init zsh)"`. Nenhuma chave de `settings.json` altera o Starship diretamente.

## Remover

Em `linux`, `remote`, `macos` e `server`, o `remove` executa `mise unuse --global --yes starship`. Na Omarchy (`preinstalled`), o `remove` recusa a remoção. Os arquivos `~/.config/starship.toml` e `~/.setupvibe/shell/starship.toml` permanecem no disco até serem apagados manualmente, e o bloco do shell ignora o Starship quando o binário não está no `PATH`.

```bash
setupvibe linux remove starship --dry-run
```

## Problemas comuns

- **Ícones aparecem como quadrados ou pontos de interrogação no prompt:** o terminal não está usando uma fonte com glifos Nerd Font. Instale [Nerd Fonts](nerd-fonts.md) e selecione `JetBrainsMono Nerd Font` ou `FiraCode Nerd Font` nas preferências do terminal.
- **Mudanças em `~/.config/starship.toml` não aparecem:** `STARSHIP_CONFIG` pode estar apontando para `~/.setupvibe/shell/starship.toml` (criado por `shell apply --preset`). Confirme com `echo "$STARSHIP_CONFIG"` e remova `~/.setupvibe/shell/starship.toml` ou defina `STARSHIP_CONFIG="$HOME/.config/starship.toml"` em `~/.zshrc.local`.

## Links

- [Site oficial](https://starship.rs/)
- [Documentação de configuração](https://starship.rs/config/)
- Kits que incluem este item: [Base](../../kits/base.md)
- Itens relacionados: [ZSH](zsh.md), [Nerd Fonts](nerd-fonts.md)
- Conceitos: [mise](../../conceitos/mise.md), [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência de commands: [Linux CLI (`shell`)](../../../linux/docs/cli.md#bin-shell)

Voltar para [Shell](README.md) ou para a [documentação principal](../../README.md).
