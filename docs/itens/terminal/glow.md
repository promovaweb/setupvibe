# glow

<!-- setupvibe:catalog:start -->

**glow**: Leitor de Markdown no terminal.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `3.0.0` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `3.0.0` | `exact` | padrão | `essencial`, `remoto` |
| `linux` | `3.0.0` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `glow@3.0.0` | - | não |
| `debian` | `mise` | `glow@3.0.0` | - | não |
| `mint` | `mise` | `glow@3.0.0` | - | não |
| `zorin` | `mise` | `glow@3.0.0` | - | não |
| `arch` | `mise` | `glow@3.0.0` | - | não |
| `bluefin` | `mise` | `glow@3.0.0` | - | não |
| `macos` | `mise` | `glow@3.0.0` | - | não |
| `wsl` | `mise` | `glow@3.0.0` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `glow --version` (saída esperada: `3.0.0`)
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://github.com/charmbracelet/glow)

<!-- setupvibe:catalog:end -->

## O que é

O `glow` renderiza arquivos Markdown diretamente no terminal, com formatação de títulos, listas, tabelas e blocos de código com destaque de sintaxe. Ele aceita um arquivo local, uma pasta inteira (navegação em TUI) ou a entrada padrão via pipe, facilitando a leitura de `README.md`, changelogs e specs sem abrir o navegador.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `glow` pelo `mise` na versão exata `3.0.0` (`glow@3.0.0`), rodando `mise use --global --yes glow@3.0.0` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras nem passos adicionais.

A verificação executa `glow --version` e confere `3.0.0`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install glow --dry-run
```

## Onde ficam os arquivos

- **Instalação e shim (`linux`, `remote` e `macos`):** binário em `~/.local/share/mise/installs/glow/3.0.0/`, shim em `~/.local/share/mise/shims/glow` e entrada global em `~/.config/mise/config.toml`.
- **Configuração opcional do usuário:** `~/.config/glow/glow.yml` (Linux) ou `~/Library/Preferences/glow/glow.yml` (macOS), criada apenas se você rodar `glow config`.

## Guia prático

Confira a versão instalada:

```bash
glow --version
```

Renderize um arquivo Markdown direto no terminal:

```bash
glow README.md
```

Abra o navegador interativo de arquivos Markdown da pasta atual:

```bash
glow .
```

Renderize Markdown vindo de outro comando pela entrada padrão:

```bash
cat CHANGELOG.md | glow -
```

Abra o conteúdo com paginador integrado e estilo escuro explícito:

```bash
glow -p -s dark README.md
```

## Configuração

O SetupVibe não cria arquivo de configuração para o `glow` nem define chaves específicas para ele. Para salvar estilo padrão, largura de quebra de linha ou uso do paginador, rode `glow config` para abrir e editar o `glow.yml`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove glow --dry-run
```

A remoção executa `mise unuse --global --yes glow`, retirando o `glow` da configuração global do `mise` e removendo o shim. O arquivo `glow.yml` do usuário não é apagado. Itens adotados exigem `--force`.

## Problemas comuns

- **Cores ou contraste ficam ruins no tema do terminal:** force o estilo com `glow -s dark <arquivo>` ou `glow -s light <arquivo>`, ou defina `style` no `glow.yml`.
- **Comando `glow` não encontrado após a instalação:** o shell atual ainda não carregou `~/.local/share/mise/shims`. Confirme com `setupvibe linux doctor` e rode `exec $SHELL -l` ou abra um novo terminal.

## Links

- [Repositório oficial do glow](https://github.com/charmbracelet/glow)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
