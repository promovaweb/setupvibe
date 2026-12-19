# zoxide

<!-- setupvibe:catalog:start -->

**zoxide**: cd mais esperto.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.10.0` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.10.0` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `0.10.0` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `0.10.0` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `zoxide@0.10.0` | - | não |
| `debian` | `mise` | `zoxide@0.10.0` | - | não |
| `mint` | `mise` | `zoxide@0.10.0` | - | não |
| `zorin` | `mise` | `zoxide@0.10.0` | - | não |
| `arch` | `mise` | `zoxide@0.10.0` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `zoxide@0.10.0` | - | não |
| `macos` | `mise` | `zoxide@0.10.0` | - | não |
| `wsl` | `mise` | `zoxide@0.10.0` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `zoxide --version` (saída esperada: `0.10.0`); (`omarchy`) `zoxide --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/ajeetdsouza/zoxide)

<!-- setupvibe:catalog:end -->

## O que é

O `zoxide` é um comando `cd` inteligente que registra automaticamente as pastas visitadas e permite saltar diretamente para qualquer uma delas digitando apenas parte do nome com `z`. Ele ranqueia os destinos por frequência e uso recente, integra o kit [Base](../../kits/base.md) e funciona integrado ao Zsh e ao `fzf` (via `zi`).

## Como o SetupVibe instala

Nas edições `linux`, `remote`, `macos` e `server`, o SetupVibe instala o `zoxide` pelo `mise` na versão exata `0.10.0` (`zoxide@0.10.0`), rodando `mise use --global --yes zoxide@0.10.0` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras declaradas antes dele além do `mise`.

Na edição `omarchy`, o `zoxide` é marcado como `preinstalled` porque já vem instalado e ativado pela distribuição; o SetupVibe apenas verifica o binário.

A verificação executa `zoxide --version` e confere `0.10.0` nas edições gerenciadas pelo `mise` ou código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install zoxide --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote`, `macos` e `server`:** binário em `~/.local/share/mise/installs/zoxide/0.10.0/`, shim em `~/.local/share/mise/shims/zoxide` e entrada global em `~/.config/mise/config.toml`.
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/zoxide`.
- **Banco de diretórios visitados:** `~/.local/share/zoxide/db.zo` (Linux) ou `~/Library/Application Support/zoxide/db.zo` (macOS).
- **Integração no Zsh:** o bloco gerenciado pelo SetupVibe em `~/.zshrc` inclui `zoxide` em `ZSH_PLUGINS` e executa `command -v zoxide >/dev/null && eval "$(zoxide init zsh)"`.

## Guia prático

Confira a versão instalada:

```bash
zoxide --version
```

Salte para uma pasta já visitada usando parte do nome:

```bash
z setupvibe
```

Abra a seleção interativa de pastas (usa `fzf` quando instalado):

```bash
zi
```

Adicione manualmente um diretório ao banco do `zoxide`:

```bash
zoxide add ~/hub
```

Liste os diretórios armazenados em ordem de pontuação:

```bash
zoxide query -l
```

## Configuração

Nas edições com Zsh (`linux`, `remote`, `macos` e `server`), o `setupvibe <edição> shell apply` grava no bloco gerenciado de `~/.zshrc` o plugin `zoxide` e a inicialização `eval "$(zoxide init zsh)"`, disponibilizando os comandos `z` e `zi` automaticamente. O SetupVibe não define chaves próprias para o `zoxide`. Variáveis como `_ZO_EXCLUDE_DIRS` ou `_ZO_MAXAGE` podem ser exportadas em `~/.zshrc.local`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove zoxide --dry-run
```

Nas edições `linux`, `remote`, `macos` e `server`, a remoção executa `mise unuse --global --yes zoxide`, retirando o `zoxide` da configuração global do `mise` e removendo o shim. O banco de histórico `~/.local/share/zoxide/db.zo` não é apagado e o bloco de `~/.zshrc` continua seguro porque testa `command -v zoxide` antes de inicializar. Na `omarchy`, a remoção é recusada porque o binário pertence à distribuição. Itens adotados exigem `--force`.

## Problemas comuns

- **Comando `z` não encontrado mesmo com `zoxide --version` funcionando:** o hook `eval "$(zoxide init zsh)"` ainda não foi carregado no shell atual. Confirme com `setupvibe linux doctor`, rode `setupvibe linux shell apply` e recarregue com `exec $SHELL -l`.
- **`zi` retorna erro pedindo `fzf`:** a busca interativa depende do `fzf`. Instale-o com `setupvibe linux install fzf`.
- **`z <nome>` diz que nenhuma pasta foi encontrada:** o `zoxide` só conhece diretórios visitados depois de ativado. Entre na pasta uma vez com `cd` ou registre-a com `zoxide add <caminho>`.

## Links

- [Repositório oficial do zoxide](https://github.com/ajeetdsouza/zoxide)
- Kit: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
