# markdownlint-cli

<!-- setupvibe:catalog:start -->

**markdownlint-cli**: Linter de linha de comando para arquivos Markdown (`markdownlint`).

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.50.1` | `exact` | opcional | - |
| `macos` | `0.50.1` | `exact` | opcional | - |
| `omarchy` | `0.50.1` | `exact` | opcional | - |
| `linux` | `0.50.1` | `exact` | opcional | - |
| `server` | `0.50.1` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:markdownlint-cli@0.50.1` | - | não |
| `debian` | `mise` | `npm:markdownlint-cli@0.50.1` | - | não |
| `mint` | `mise` | `npm:markdownlint-cli@0.50.1` | - | não |
| `zorin` | `mise` | `npm:markdownlint-cli@0.50.1` | - | não |
| `arch` | `mise` | `npm:markdownlint-cli@0.50.1` | - | não |
| `omarchy` | `mise` | `npm:markdownlint-cli@0.50.1` | - | não |
| `bluefin` | `mise` | `npm:markdownlint-cli@0.50.1` | - | não |
| `macos` | `mise` | `npm:markdownlint-cli@0.50.1` | - | não |
| `wsl` | `mise` | `npm:markdownlint-cli@0.50.1` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** `markdownlint --version` (saída esperada: `0.50.1`)
- **Kits:** [Documentos](../../kits/documents.md)
- **Links oficiais:** [Site oficial](https://github.com/igorshubovych/markdownlint-cli)

<!-- setupvibe:catalog:end -->

## O que é

O `markdownlint-cli` fornece o comando `markdownlint` para validar formatação, títulos, listas e blocos de código em arquivos Markdown pelo terminal ou no CI. Ele integra o kit `documents` do SetupVibe.

## Como o SetupVibe instala

O SetupVibe instala `npm:markdownlint-cli` na versão exata `0.50.1` pelo `mise` em `linux`, `remote`, `macos`, `omarchy` e `server`, sem exigir `sudo`.

- **Dependências:** `node` é instalado antes.
- **Na Omarchy:** instala em `~/.setupvibe/omarchy/mise` e cria o link `~/.local/bin/markdownlint`.
- **Verificação:** executa `markdownlint --version` e espera `0.50.1`.
- **Idempotência:** repetir o comando mantém a versão instalada.

```bash
setupvibe linux install markdownlint-cli --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote, macOS e Server:** `~/.local/share/mise/installs/npm-markdownlint-cli/0.50.1/` com shim em `~/.local/share/mise/shims/markdownlint`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/npm-markdownlint-cli/0.50.1/` com link em `~/.local/bin/markdownlint`.

## Guia prático

Valide todos os arquivos Markdown de uma pasta:

```bash
markdownlint "docs/**/*.md"
```

Aplique correções automáticas seguras onde a regra suporta:

```bash
markdownlint --fix README.md
```

Use um arquivo de regras explícito:

```bash
markdownlint --config .markdownlint.json "docs/**/*.md"
```

## Configuração

O SetupVibe não cria arquivo global de regras do `markdownlint`. Cada repositório pode definir `.markdownlint.json` ou `.markdownlint.yaml` na raiz.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove markdownlint-cli --dry-run
setupvibe linux remove markdownlint-cli
```

A remoção apaga o pacote instalado pelo `mise` (e o link na Omarchy), sem alterar configurações de projetos.

## Problemas comuns

- **`markdownlint: command not found`:** recarregue o shell (`exec zsh`) e confirme com `which markdownlint`.
- **Regra disparando em arquivos de terceiros:** adicione os caminhos ignorados em `.markdownlintignore` na raiz do projeto.

## Links

- [Repositório oficial do markdownlint-cli](https://github.com/igorshubovych/markdownlint-cli)
- [Kit Documentos](../../kits/documents.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para Ferramentas de terminal](README.md) e [Documentação do SetupVibe](../../README.md)
