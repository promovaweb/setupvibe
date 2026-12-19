# clickupfy

<!-- setupvibe:catalog:start -->

**clickupfy**: Official clickupfy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.2.0` | `exact` | opcional | - |
| `macos` | `1.2.0` | `exact` | opcional | - |
| `windows` | `1.2.0` | `exact` | opcional | - |
| `omarchy` | `1.2.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | não |
| `debian` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | não |
| `macos` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | não |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `clickupfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.2\.0(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0' -- clickupfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.2\.0(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/clickupfy/1.2.0)

<!-- setupvibe:catalog:end -->

## O que é

O ClickUpfy é o CLI, TUI e servidor MCP stdio da Promovaweb para gerenciar tarefas, subtarefas, checklists, comentários, Docs, Sprints e registro de horas no ClickUp diretamente do terminal. Ele faz parte do kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/clickupfy` automaticamente (passo `clickupfy:link`).
- **`windows`:** usa o método `config` (`npm-global`), instalando o pacote global `@promovaweb/clickupfy@1.2.0` via npm no Windows.
- **Versão, verificação e idempotência:** versão `1.2.0` fixada (`exact`). O `verify` executa `clickupfy --version` e confere a versão `1.2.0` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install clickupfy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-clickupfy/1.2.0/` e shim em `~/.local/share/mise/shims/clickupfy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/clickupfy`.

## Guia prático

Configure seu perfil com a chave da API do ClickUp e vincule o workspace:

```bash
clickupfy setup
```

Valide a autenticação e confira o perfil ativo:

```bash
clickupfy whoami
clickupfy status
```

Liste tarefas ou consulte uma tarefa específica com sua fila de execução:

```bash
clickupfy task list
clickupfy task get <task-id>
```

Inicie e pare o cronômetro de horas numa tarefa:

```bash
clickupfy time start <task-id>
clickupfy time stop
```

Abra a interface de terminal ou inicie o servidor MCP stdio:

```bash
clickupfy
clickupfy mcp
```

## Configuração

As preferências e perfis cifrados (AES-256-GCM) do ClickUpfy ficam em `~/.clickupfy/` (`settings.json` e `credentials.json`). O SetupVibe não grava chaves nessa pasta.

## Remover

```bash
setupvibe remote remove clickupfy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/clickupfy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/clickupfy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-clickupfy`. Confira `which -a clickupfy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`clickupfy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/clickupfy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install clickupfy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do ClickUpfy](https://github.com/promovaweb/clickupfy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/clickupfy/1.2.0)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
