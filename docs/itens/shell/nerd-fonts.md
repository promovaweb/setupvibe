# Nerd Fonts

<!-- setupvibe:catalog:start -->

**Nerd Fonts**: Nerd Fonts FiraCode e JetBrains Mono. Em máquinas remotas, ficam no computador de onde a pessoa conecta.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `macos` | `3.5.1` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `3.5.1` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `archive` | - | 2 sha256 | não |
| `debian` | `archive` | - | 2 sha256 | não |
| `mint` | `archive` | - | 2 sha256 | não |
| `zorin` | `archive` | - | 2 sha256 | não |
| `arch` | `archive` | - | 2 sha256 | não |
| `omarchy` | `preinstalled` | Omarchy ships JetBrains Mono Nerd Font. | - | - |
| `bluefin` | `archive` | - | 2 sha256 | não |
| `macos` | `archive` | - | 2 sha256 | não |

- **Dependências:** Nenhuma.
- **Verificação:** `fc-list \| grep -i 'Nerd Font'`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://www.nerdfonts.com/), [Documentação oficial](https://github.com/ryanoasis/nerd-fonts)

<!-- setupvibe:catalog:end -->

## O que é

Nerd Fonts são fontes monoespaçadas de programação (`FiraCode` e `JetBrainsMono`) enriquecidas com milhares de ícones de linguagens, Git, arquivos e interface. Elas estão no SetupVibe para que o prompt [Starship](starship.md), a TUI do SetupVibe, o `eza`, o `lazygit` e o `tmux` renderizem ícones corretamente no terminal.

## Como o SetupVibe instala

O item `nerd-fonts` não depende de outros itens e instala as fontes no espaço do usuário sem `sudo`:

- Em **Linux e WSL** (`linux`): usa `method: archive` na versão exata `3.5.1`. Baixa `FiraCode.zip` e `JetBrainsMono.zip` das releases oficiais do GitHub em `~/.setupvibe/tmp/`, confere o SHA-256 fixado de cada arquivo e extrai com `unzip -o -q` em `~/.local/share/fonts`.
- No **macOS** (`macos`): usa o mesmo `method: archive` com verificação SHA-256 e extrai em `~/Library/Fonts`.
- Na **Omarchy** (`omarchy`): o método é `preinstalled` (`policy: system`), pois a Omarchy já traz JetBrains Mono Nerd Font instalada.
- Em **Windows** (quando usado via catálogo `linux` no host): usa `winget` com o pacote `DEVCOM.JetBrainsMonoNerdFont`.

O `verify` executa `fc-list | grep -i 'Nerd Font'`. Numa segunda execução, se o `verify` já encontrar uma Nerd Font registrada no cache de fontes, o SetupVibe pula o download e a extração.

```bash
setupvibe linux install nerd-fonts --dry-run
```

## Onde ficam os arquivos

- **Linux e WSL:** `~/.local/share/fonts/`
- **macOS:** `~/Library/Fonts/`
- **Omarchy:** pasta de fontes do sistema (`/usr/share/fonts/`)

## Guia prático

Confira as famílias Nerd Font reconhecidas pelo sistema:

```bash
fc-list | grep -i 'Nerd Font' | head -n 10
```

Atualize o cache de fontes do Linux caso o terminal ainda não liste as fontes novas:

```bash
fc-cache -fv
```

Liste os arquivos extraídos na pasta de fontes do usuário no Linux:

```bash
ls ~/.local/share/fonts | grep -iE 'FiraCode|JetBrains'
```

Depois de instalar, selecione `JetBrainsMono Nerd Font` ou `FiraCode Nerd Font` nas configurações do seu emulador de terminal (Alacritty, Ghostty, Kitty, WezTerm, Terminal ou Windows Terminal).

## Configuração

O SetupVibe não altera a configuração do seu emulador de terminal. Na TUI do SetupVibe, a chave `tui.icons` em `settings.json` (padrão `true`) ativa os ícones Nerd Font; se você estiver em um terminal sem Nerd Font, troque para símbolos simples com:

```bash
setupvibe linux config set tui.icons false
```

## Remover

Como `nerd-fonts` usa `method: archive` (ou `preinstalled` na Omarchy), o `remove` recusa a remoção automática para não apagar fontes pessoais da pasta de fontes. Para remover manualmente no Linux, apague os arquivos `FiraCode*` e `JetBrainsMono*` em `~/.local/share/fonts/` e rode `fc-cache -fv`.

```bash
setupvibe linux remove nerd-fonts --dry-run
```

## Problemas comuns

- **`fc-list` não mostra as fontes logo após extrair no Linux:** o cache do Fontconfig não foi atualizado ou o pacote `fontconfig` não está instalado. Rode `fc-cache -fv` e repita `fc-list | grep -i 'Nerd Font'`.
- **Ícones continuam quebrados mesmo com as fontes instaladas:** instalar a fonte no sistema não muda a fonte ativa do emulador de terminal (ou do cliente SSH local no macOS/Windows). Configure o terminal local para usar `JetBrainsMono Nerd Font` ou desative ícones na TUI com `setupvibe linux config set tui.icons false`.

## Links

- [Site oficial](https://www.nerdfonts.com/)
- [Repositório oficial](https://github.com/ryanoasis/nerd-fonts)
- Kits que incluem este item: [Base](../../kits/base.md)
- Itens relacionados: [Starship](starship.md)
- Conceitos: [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [Configuração](../../conceitos/configuracao.md)
- Referência de commands: [Linux CLI (`config`)](../../../linux/docs/cli.md#bin-config)

Voltar para [Shell](README.md) ou para a [documentação principal](../../README.md).
