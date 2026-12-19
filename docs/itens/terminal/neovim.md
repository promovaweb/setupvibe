# neovim

<!-- setupvibe:catalog:start -->

**neovim**: Vim moderno.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.12.6` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.12.6` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `0.12.6` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `aqua:neovim/neovim@0.12.6` | - | não |
| `debian` | `mise` | `aqua:neovim/neovim@0.12.6` | - | não |
| `mint` | `mise` | `aqua:neovim/neovim@0.12.6` | - | não |
| `zorin` | `mise` | `aqua:neovim/neovim@0.12.6` | - | não |
| `arch` | `mise` | `aqua:neovim/neovim@0.12.6` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `aqua:neovim/neovim@0.12.6` | - | não |
| `macos` | `mise` | `aqua:neovim/neovim@0.12.6` | - | não |
| `wsl` | `mise` | `aqua:neovim/neovim@0.12.6` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`) `nvim --version` (saída esperada: `0.12.6`); (`omarchy`) `nvim --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://neovim.io/), [Documentação oficial](https://neovim.io/doc/)

<!-- setupvibe:catalog:end -->

## O que é

O Neovim (`nvim`) é um editor de texto de terminal derivado do Vim, com configuração nativa em Lua, cliente LSP embutido e suporte a plugins modernos. Ele integra o kit [Base](../../kits/base.md) para editar código, arquivos de configuração e textos em máquinas locais ou sessões SSH.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o Neovim pelo `mise` usando o backend `aqua` na versão exata `0.12.6` (`aqua:neovim/neovim@0.12.6`), rodando `mise use --global --yes aqua:neovim/neovim@0.12.6` com `MISE_LOCKFILE=false` e sem pedir sudo. O backend `aqua` baixa o binário oficial da release do GitHub em vez do plugin `vfox` padrão. Não há dependências extras declaradas antes dele além do `mise`.

Na edição `omarchy`, o Neovim é marcado como `preinstalled` porque já vem instalado e configurado pela distribuição; o SetupVibe não o reinstala e apenas verifica o binário.

A verificação executa `nvim --version` e confere `0.12.6` nas edições gerenciadas pelo `mise` ou código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install neovim --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** instalação em `~/.local/share/mise/installs/aqua-neovim-neovim/0.12.6/`, shim em `~/.local/share/mise/shims/nvim` e entrada global em `~/.config/mise/config.toml`.
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/nvim`.
- **Configuração e dados do usuário:** `~/.config/nvim/` (`init.lua`), dados em `~/.local/share/nvim/` e estado em `~/.local/state/nvim/`.

## Guia prático

Confira a versão instalada:

```bash
nvim --version
```

Abra um arquivo para edição no terminal:

```bash
nvim notas.txt
```

Abra o navegador de arquivos em uma pasta de projeto:

```bash
nvim .
```

Edite o arquivo de configuração principal em Lua:

```bash
nvim ~/.config/nvim/init.lua
```

Execute o diagnóstico de ambiente do Neovim em modo headless:

```bash
nvim --headless "+checkhealth" +q
```

## Configuração

O SetupVibe não cria nem sobrescreve `~/.config/nvim/init.lua` e não define chaves de configuração próprias para o Neovim. Você pode manter sua configuração manual ou instalar uma distribuição como LazyVim diretamente em `~/.config/nvim/`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove neovim --dry-run
```

Nas edições `linux`, `remote` e `macos`, a remoção executa `mise unuse --global --yes aqua:neovim/neovim`, retirando o Neovim da configuração global do `mise` e removendo o shim. Suas configurações e plugins em `~/.config/nvim/` e `~/.local/share/nvim/` não são apagados. Na `omarchy`, a remoção é recusada porque o pacote pertence à distribuição. Itens adotados exigem `--force`.

## Problemas comuns

- **Outra versão antiga do `nvim` (do APT) responde no `PATH`:** o `setupvibe linux doctor` reporta `other-neovim`. Confirme com `which -a nvim` e remova o pacote antigo ou garanta que `~/.local/share/mise/shims` venha antes no `PATH`.
- **Clipboard do sistema não copia ou cola dentro do Neovim:** verifique com `nvim --headless "+checkhealth provider.clipboard" +q` se `xclip`, `xsel` ou `wl-clipboard` (no Linux) está disponível no ambiente gráfico.
- **Comando `nvim` não encontrado após a instalação:** o bloco do shell ainda não foi recarregado nesta sessão. Rode `exec $SHELL -l` ou abra um novo terminal.

## Links

- [Site oficial do Neovim](https://neovim.io/)
- [Documentação do Neovim](https://neovim.io/doc/)
- [Repositório oficial do Neovim](https://github.com/neovim/neovim)
- Kit: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
