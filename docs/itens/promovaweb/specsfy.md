# specsfy

<!-- setupvibe:catalog:start -->

**specsfy**: Official specsfy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.41.4` | `exact` | opcional | - |
| `macos` | `0.41.4` | `exact` | opcional | - |
| `windows` | `0.41.4` | `exact` | opcional | - |
| `omarchy` | `0.41.4` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | não |
| `debian` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | não |
| `macos` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | não |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `specsfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.41\.4(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4' -- specsfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.41\.4(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/specsfy/0.41.4)

<!-- setupvibe:catalog:end -->

## O que é

O Specsfy é o sistema de desenvolvimento orientado a especificações da Promovaweb: gerencia specs, tarefas, inbox, backlog, gates de qualidade, TUI e servidor MCP para agentes de código. Integra o kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/specsfy` automaticamente (passo `specsfy:link`).
- **`windows`:** usa o método `config` (`npm-global`), instalando o pacote global `@promovaweb/specsfy@0.41.4` via npm no Windows.
- **Versão, verificação e idempotência:** versão `0.41.4` fixada (`exact`). O `verify` executa `specsfy --version` e confere a versão `0.41.4` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install specsfy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-specsfy/0.41.4/` e shim em `~/.local/share/mise/shims/specsfy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/specsfy`.

## Guia prático

Instale o Specsfy na raiz de um projeto:

```bash
specsfy install
```

Veja o resumo de specs por estado, progresso, gates e backlog:

```bash
specsfy status
specsfy specs list
```

Consulte a próxima tarefa e rode a verificação de política:

```bash
specsfy tasks next
specsfy verify
```

Abra a interface de terminal ou inicie o servidor MCP stdio:

```bash
specsfy
specsfy mcp
```

## Configuração

O Specsfy mantém `.specsfy/` e `specs/` dentro de cada projeto, além de blocos gerenciados em `AGENTS.md` e `CLAUDE.md`. O SetupVibe não altera arquivos de projetos.

## Remover

```bash
setupvibe remote remove specsfy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/specsfy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/specsfy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-specsfy`. Confira `which -a specsfy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`specsfy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/specsfy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install specsfy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do Specsfy](https://github.com/promovaweb/specsfy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/specsfy/0.41.4)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
