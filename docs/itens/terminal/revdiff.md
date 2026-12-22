# revdiff

<!-- setupvibe:catalog:start -->

**revdiff**: Interface de terminal para revisar diffs do Git, arquivos e documentos com anotações inline.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.15.0` | `exact` | opcional | - |
| `macos` | `1.15.0` | `exact` | opcional | - |
| `omarchy` | `1.15.0` | `exact` | opcional | - |
| `linux` | `1.15.0` | `exact` | opcional | - |
| `server` | `1.15.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:umputun/revdiff@1.15.0` | - | não |
| `debian` | `mise` | `github:umputun/revdiff@1.15.0` | - | não |
| `mint` | `mise` | `github:umputun/revdiff@1.15.0` | - | não |
| `zorin` | `mise` | `github:umputun/revdiff@1.15.0` | - | não |
| `arch` | `mise` | `github:umputun/revdiff@1.15.0` | - | não |
| `omarchy` | `mise` | `github:umputun/revdiff@1.15.0` | - | não |
| `bluefin` | `mise` | `github:umputun/revdiff@1.15.0` | - | não |
| `macos` | `mise` | `github:umputun/revdiff@1.15.0` | - | não |
| `wsl` | `mise` | `github:umputun/revdiff@1.15.0` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `revdiff --version` (saída esperada: `1.15.0`)
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/umputun/revdiff)

<!-- setupvibe:catalog:end -->

## O que é

O `revdiff` é uma interface de terminal para revisar diffs do Git, arquivos e documentos com anotações inline. Ele entra no kit `base` do SetupVibe para revisar alterações de código feitas por pessoas ou agentes antes do commit.

## Como o SetupVibe instala

O SetupVibe instala o binário oficial da release `1.15.0` de `github:umputun/revdiff` pelo `mise` em `linux`, `remote`, `macos`, `omarchy` e `server`, sem exigir `sudo`. No Windows nativo o item fica `unsupported` porque o projeto publica arquivos oficiais apenas para Linux e macOS.

- **Dependências:** nenhuma obrigatória.
- **Na Omarchy:** instala em `~/.setupvibe/omarchy/mise` e cria o link `~/.local/bin/revdiff`.
- **Verificação:** executa `revdiff --version` e espera `1.15.0`.
- **Idempotência:** repetir o comando mantém a versão instalada sem baixar novamente.

```bash
setupvibe linux install revdiff --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote, macOS e Server:** `~/.local/share/mise/installs/github-umputun-revdiff/1.15.0/` com shim em `~/.local/share/mise/shims/revdiff`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-umputun-revdiff/1.15.0/` com link em `~/.local/bin/revdiff`.

## Guia prático

Confira a versão instalada:

```bash
revdiff --version
```

Revise o diff atual do repositório Git:

```bash
revdiff
```

Veja todas as opções e atalhos suportados:

```bash
revdiff --help
```

## Configuração

O SetupVibe não grava arquivos de configuração para o `revdiff`.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove revdiff --dry-run
setupvibe linux remove revdiff
```

A remoção apaga o binário gerenciado pelo `mise` (e o link na Omarchy), sem tocar em arquivos fora do SetupVibe.

## Problemas comuns

- **`revdiff: command not found`:** recarregue o shell (`exec zsh`) e confirme com `which revdiff`.
- **Nenhum diff aparece ao abrir:** rode o comando dentro de um repositório Git com alterações pendentes ou informe arquivos específicos conforme `revdiff --help`.

## Links

- [Repositório oficial do revdiff](https://github.com/umputun/revdiff)
- [Kit Base](../../kits/base.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para Ferramentas de terminal](README.md) e [Documentação do SetupVibe](../../README.md)
