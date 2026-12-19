# stacksfy

<!-- setupvibe:catalog:start -->

**stacksfy**: Official stacksfy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.2.5` | `exact` | opcional | - |
| `macos` | `0.2.5` | `exact` | opcional | - |
| `windows` | `0.2.5` | `exact` | opcional | - |
| `omarchy` | `0.2.5` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | não |
| `debian` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | não |
| `macos` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | não |
| `windows` | `unsupported` | Outside the native Windows kit. Use Remote on Debian. | - | - |
| `wsl` | `mise` | `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `stacksfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.2\.5(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5' -- stacksfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.2\.5(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/stacksfy/0.2.5)

<!-- setupvibe:catalog:end -->

## O que é

O Stacksfy é o CLI e TUI da Promovaweb para gerenciar o catálogo de stacks Docker Swarm: instala skills, provisiona VPS via Ansible, valida `stack.yaml` contra `system.json`, implanta stacks e acompanha a convergência do cluster. Integra o kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/stacksfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/stacksfy@0.2.5]@0.2.5` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/stacksfy` automaticamente (passo `stacksfy:link`).
- **`windows`:** marcado como `unsupported` no kit nativo do Windows; use a edição `remote` dentro do WSL (Debian).
- **Versão, verificação e idempotência:** versão `0.2.5` fixada (`exact`). O `verify` executa `stacksfy --version` e confere a versão `0.2.5` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install stacksfy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-stacksfy/0.2.5/` e shim em `~/.local/share/mise/shims/stacksfy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/stacksfy`.

## Guia prático

Confira a versão instalada e os subcommands disponíveis:

```bash
stacksfy --version
stacksfy --help
```

Valide um arquivo `stack.yaml` contra o banco de referência `system.json` de uma skill:

```bash
stacksfy validate --stack stack.yaml --system stacksfy-postgres-v18
```

Abra a interface interativa do Stacksfy no terminal:

```bash
stacksfy
```

## Configuração

O Stacksfy trabalha sobre as stacks e o inventário do seu projeto ou servidor alvo. O SetupVibe não grava arquivos de configuração para ele.

## Remover

```bash
setupvibe remote remove stacksfy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/stacksfy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/stacksfy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-stacksfy`. Confira `which -a stacksfy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`stacksfy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/stacksfy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install stacksfy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do Stacksfy](https://github.com/promovaweb/stacksfy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/stacksfy/0.2.5)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
