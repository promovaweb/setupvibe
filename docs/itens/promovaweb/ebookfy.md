# ebookfy

<!-- setupvibe:catalog:start -->

**ebookfy**: Official ebookfy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.6.0` | `exact` | opcional | - |
| `macos` | `0.6.0` | `exact` | opcional | - |
| `windows` | `0.6.0` | `exact` | opcional | - |
| `omarchy` | `0.6.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | não |
| `debian` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | não |
| `macos` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | não |
| `windows` | `unsupported` | Outside the native Windows kit. Use Remote on Debian. | - | - |
| `wsl` | `mise` | `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `ebookfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.6\.0(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0' -- ebookfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.6\.0(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/ebookfy/0.6.0)

<!-- setupvibe:catalog:end -->

## O que é

O Ebookfy organiza livros em capítulos Markdown a partir de uma ficha `ebook.toml` e compila PDF, EPUB e MOBI com um comando, acompanhado de skills numeradas, TUI e servidor MCP de leitura. Integra o kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/ebookfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/ebookfy@0.6.0]@0.6.0` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/ebookfy` automaticamente (passo `ebookfy:link`).
- **`windows`:** marcado como `unsupported` no kit nativo do Windows; use a edição `remote` dentro do WSL (Debian).
- **Versão, verificação e idempotência:** versão `0.6.0` fixada (`exact`). O `verify` executa `ebookfy --version` e confere a versão `0.6.0` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install ebookfy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-ebookfy/0.6.0/` e shim em `~/.local/share/mise/shims/ebookfy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/ebookfy`.

## Guia prático

Confira a versão e verifique os conversores disponíveis (Pandoc, WeasyPrint e Calibre):

```bash
ebookfy --version
ebookfy doctor
```

Inicialize um novo livro com o starter kit na pasta atual:

```bash
ebookfy init
```

Veja a ficha e o sumário, ou compile todos os formatos configurados em `ebook.toml`:

```bash
ebookfy info
ebookfy build
```

Abra a interface interativa do terminal:

```bash
ebookfy
```

## Configuração

Cada livro guarda sua configuração em `ebook.toml` na raiz do projeto, e as preferências do usuário ficam em `~/.ebookfy/`. O SetupVibe não grava arquivos nessa pasta.

## Remover

```bash
setupvibe remote remove ebookfy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/ebookfy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/ebookfy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-ebookfy`. Confira `which -a ebookfy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`ebookfy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/ebookfy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install ebookfy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do Ebookfy](https://github.com/promovaweb/ebookfy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/ebookfy/0.6.0)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
