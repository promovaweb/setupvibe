# designfy

<!-- setupvibe:catalog:start -->

**designfy**: Official designfy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.2.5` | `exact` | opcional | - |
| `macos` | `0.2.5` | `exact` | opcional | - |
| `windows` | `0.2.5` | `exact` | opcional | - |
| `omarchy` | `0.2.5` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | não |
| `debian` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | não |
| `macos` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | não |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `designfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.2\.5(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5' -- designfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.2\.5(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/designfy/0.2.5)

<!-- setupvibe:catalog:end -->

## O que é

O Designfy é o framework visual da Promovaweb para projetos web: organiza o sistema de design, componentes React e Astro com Tailwind, shadcn e motion, viewspecs por tela, paletas e capturas com Playwright em CLI, TUI e servidor MCP. Integra o kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/designfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/designfy@0.2.5]@0.2.5` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/designfy` automaticamente (passo `designfy:link`).
- **`windows`:** usa o método `config` (`npm-global`), instalando o pacote global `@promovaweb/designfy@0.2.5` via npm no Windows.
- **Versão, verificação e idempotência:** versão `0.2.5` fixada (`exact`). O `verify` executa `designfy --version` e confere a versão `0.2.5` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install designfy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-designfy/0.2.5/` e shim em `~/.local/share/mise/shims/designfy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/designfy`.

## Guia prático

Detecte o projeto web e crie `designfy.json` na raiz:

```bash
designfy init
designfy status
```

Liste ou instale as skills de design do catálogo:

```bash
designfy skills list
```

Inspecione o tema Tailwind e valide contraste semântico:

```bash
designfy theme check
```

Valide os viewspecs do projeto ou capture telas no navegador:

```bash
designfy viewspec validate
designfy capture list
```

Abra a interface TUI ou inicie o servidor MCP stdio:

```bash
designfy
designfy mcp
```

## Configuração

O Designfy grava `designfy.json` na raiz de cada projeto e mantém preferências e credenciais cifradas em `~/.designfy/` (`settings.json` e `credentials.json`). O SetupVibe não altera esses arquivos.

## Remover

```bash
setupvibe remote remove designfy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/designfy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/designfy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-designfy`. Confira `which -a designfy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`designfy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/designfy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install designfy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do Designfy](https://github.com/promovaweb/designfy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/designfy/0.2.5)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
