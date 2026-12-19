# bat

<!-- setupvibe:catalog:start -->

**bat**: cat com destaque de sintaxe.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.26.1` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.26.1` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `0.26.1` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `0.26.1` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `bat@0.26.1` | - | não |
| `debian` | `mise` | `bat@0.26.1` | - | não |
| `mint` | `mise` | `bat@0.26.1` | - | não |
| `zorin` | `mise` | `bat@0.26.1` | - | não |
| `arch` | `mise` | `bat@0.26.1` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `bat@0.26.1` | - | não |
| `macos` | `mise` | `bat@0.26.1` | - | não |
| `wsl` | `mise` | `bat@0.26.1` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `bat --version` (saída esperada: `0.26.1`); (`omarchy`) `bat --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/sharkdp/bat)

<!-- setupvibe:catalog:end -->

## O que é

O `bat` exibe arquivos no terminal como o `cat`, com destaque de sintaxe por linguagem, numeração de linhas e indicação de alterações do Git na margem. Quando o arquivo ultrapassa a altura da tela, ele pagina o conteúdo automaticamente; em pipe, entrega o texto puro sem formatação extra. Ele faz parte do kit [Base](../../kits/base.md) para facilitar a leitura de código, logs e arquivos de configuração direto no terminal.

## Como o SetupVibe instala

Nas edições `linux`, `remote`, `macos` e `server`, o SetupVibe instala o `bat` pelo `mise` na versão exata `0.26.1` (`bat@0.26.1`), rodando `mise use --global --yes bat@0.26.1` com `MISE_LOCKFILE=false` e sem pedir sudo. Nenhuma dependência adicional precisa ser instalada antes além do próprio `mise` preparado no `init`.

Na edição `omarchy`, o `bat` é marcado como `preinstalled` porque já vem na distribuição; o SetupVibe não tenta reinstalá-lo e apenas confere sua presença.

A verificação executa `bat --version` (com `~/.local/bin` e os shims do `mise` no `PATH`) e confere a versão `0.26.1` nas edições gerenciadas pelo `mise` ou o código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente (idempotência), salvo com `--force`.

```bash
setupvibe linux install bat --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote`, `macos` e `server`:** binário em `~/.local/share/mise/installs/bat/0.26.1/`, shim em `~/.local/share/mise/shims/bat` e registro global em `~/.config/mise/config.toml` (com checksum gravado em `~/.config/mise/mise.lock` ao final de `auto`).
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/bat`.
- **Configuração opcional do usuário:** `~/.config/bat/config`, criada apenas se você personalizar o programa.

## Guia prático

Confira a versão instalada:

```bash
bat --version
```

Leia um arquivo com destaque de sintaxe, numeração e paginação:

```bash
bat README.md
```

Imprima apenas o texto puro, sem cabeçalho, números de linha nem paginação (útil em scripts e cópias):

```bash
bat -pp package.json
```

Mostre somente as linhas alteradas em relação ao último commit do Git, com contexto ao redor:

```bash
bat --diff src/index.ts
```

Force o destaque de sintaxe para um arquivo sem extensão reconhecida:

```bash
bat -l json dados
```

Liste os temas de cores disponíveis e teste um deles na hora:

```bash
bat --list-themes
bat --theme=Dracula README.md
```

## Configuração

O SetupVibe não grava arquivo de configuração próprio para o `bat` nem define chaves específicas para ele. Se quiser fixar um tema ou opções padrão (como `--style=plain`), crie `~/.config/bat/config` (ou gere o caminho com `bat --config-file`) com uma opção por linha.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove bat --dry-run
```

Nas edições `linux`, `remote`, `macos` e `server`, a remoção executa `mise unuse --global --yes bat`, retirando o `bat` da configuração global do `mise` e removendo o shim. Arquivos de configuração pessoal em `~/.config/bat/` não são apagados. Na `omarchy`, o SetupVibe recusa a remoção porque o binário pertence à distribuição. Se o `bat` foi adotado de uma instalação prévia na máquina, o SetupVibe só remove com `--force`.

## Problemas comuns

- **Outro `bat` aparece antes no `PATH`:** o `setupvibe linux doctor` reporta `other-bat` indicando um binário fora do `mise` (por exemplo em `/usr/bin` ou Homebrew). Confirme com `which -a bat` e remova a cópia antiga ou garanta que `~/.local/share/mise/shims` venha antes no `PATH`.
- **Comando `bat` não encontrado após a instalação:** o bloco do shell ainda não foi carregado nesta sessão. Confirme com `setupvibe linux doctor` e abra um novo terminal ou rode `exec $SHELL -l`.
- **Saída sem cores ao redirecionar para outro comando:** é o comportamento padrão do `bat` em pipes. Para manter as cores (por exemplo numa prévia do `fzf`), passe `--color=always`.

## Links

- [Repositório oficial do bat](https://github.com/sharkdp/bat)
- Kit: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
