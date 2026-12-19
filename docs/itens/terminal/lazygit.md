# lazygit

<!-- setupvibe:catalog:start -->

**lazygit**: Interface de terminal para o Git.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.66.3` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.66.3` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `0.66.3` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `lazygit@0.66.3` | - | não |
| `debian` | `mise` | `lazygit@0.66.3` | - | não |
| `mint` | `mise` | `lazygit@0.66.3` | - | não |
| `zorin` | `mise` | `lazygit@0.66.3` | - | não |
| `arch` | `mise` | `lazygit@0.66.3` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `lazygit@0.66.3` | - | não |
| `macos` | `mise` | `lazygit@0.66.3` | - | não |
| `wsl` | `mise` | `lazygit@0.66.3` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`) `lazygit --version` (saída esperada: `0.66.3`); (`omarchy`) `lazygit --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/jesseduffield/lazygit)

<!-- setupvibe:catalog:end -->

## O que é

O `lazygit` é uma interface de terminal (TUI) para o Git que permite preparar arquivos ou linhas individuais para commit, trocar de branch, fazer rebase interativo, gerenciar stash e resolver conflitos com atalhos de teclado. Ele faz parte do kit [Base](../../kits/base.md) e funciona em qualquer terminal local ou por SSH.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `lazygit` pelo `mise` na versão exata `0.66.3` (`lazygit@0.66.3`), rodando `mise use --global --yes lazygit@0.66.3` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras declaradas no inventário além do `mise`.

Na edição `omarchy`, o `lazygit` é marcado como `preinstalled` porque já acompanha a distribuição; o SetupVibe apenas verifica o binário.

A verificação executa `lazygit --version` e confere `0.66.3` nas edições gerenciadas pelo `mise` ou código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install lazygit --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** binário em `~/.local/share/mise/installs/lazygit/0.66.3/`, shim em `~/.local/share/mise/shims/lazygit` e entrada global em `~/.config/mise/config.toml`.
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/lazygit`.
- **Configuração opcional do usuário:** `~/.config/lazygit/config.yml` (Linux) ou `~/Library/Application Support/lazygit/config.yml` (macOS), criada pelo próprio `lazygit` ao abrir ou editar preferências.

## Guia prático

Confira a versão instalada:

```bash
lazygit --version
```

Abra o `lazygit` no repositório Git da pasta atual (pressione `?` dentro da interface para listar todos os atalhos):

```bash
lazygit
```

Abra o `lazygit` apontando diretamente para outro repositório sem mudar de diretório:

```bash
lazygit -p ~/projetos/meu-app
```

Consulte o caminho do diretório de configuração usado nesta máquina:

```bash
lazygit --print-config-dir
```

## Configuração

O SetupVibe não cria nem altera o `config.yml` do `lazygit` e não define chaves específicas para ele. Para ajustar tema, editor padrão ou comandos personalizados, edite o arquivo dentro do diretório retornado por `lazygit --print-config-dir`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove lazygit --dry-run
```

Nas edições `linux`, `remote` e `macos`, a remoção executa `mise unuse --global --yes lazygit`, retirando o `lazygit` da configuração global do `mise` e removendo o shim. Arquivos de preferência em `~/.config/lazygit/` não são apagados. Na `omarchy`, a remoção é recusada porque o binário pertence à distribuição. Itens adotados exigem `--force`.

## Problemas comuns

- **Mensagem dizendo que a pasta atual não é um repositório Git:** execute `lazygit` dentro de uma pasta com `.git` ou passe o caminho com `lazygit -p <pasta>`.
- **Outra cópia do `lazygit` responde no `PATH`:** o `setupvibe linux doctor` reporta `other-lazygit`. Confirme com `which -a lazygit` e remova a cópia antiga ou coloque `~/.local/share/mise/shims` primeiro no `PATH`.
- **Ícones aparecem quebrados na interface:** selecione uma fonte de [Nerd Fonts](../shell/nerd-fonts.md) no emulador de terminal ou desative ícones no `config.yml`.

## Links

- [Repositório oficial do lazygit](https://github.com/jesseduffield/lazygit)
- Kit: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
