# mvpfy

<!-- setupvibe:catalog:start -->

**mvpfy**: Official mvpfy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.7.6` | `exact` | opcional | - |
| `macos` | `0.7.6` | `exact` | opcional | - |
| `windows` | `0.7.6` | `exact` | opcional | - |
| `omarchy` | `0.7.6` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | não |
| `debian` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | não |
| `macos` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | não |
| `windows` | `unsupported` | Outside the native Windows kit. Use Remote on Debian. | - | - |
| `wsl` | `mise` | `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `mvpfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.7\.6(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6' -- mvpfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.7\.6(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/mvpfy/0.7.6)

<!-- setupvibe:catalog:end -->

## O que é

O MVPFy planeja e acompanha o progresso de um MVP SaaS pelo terminal, instalando e atualizando as skills da metodologia no projeto e oferecendo acompanhamento em CLI e TUI. Integra o kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/mvpfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/mvpfy@0.7.6]@0.7.6` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/mvpfy` automaticamente (passo `mvpfy:link`).
- **`windows`:** marcado como `unsupported` no kit nativo do Windows; use a edição `remote` dentro do WSL (Debian).
- **Versão, verificação e idempotência:** versão `0.7.6` fixada (`exact`). O `verify` executa `mvpfy --version` e confere a versão `0.7.6` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install mvpfy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-mvpfy/0.7.6/` e shim em `~/.local/share/mise/shims/mvpfy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/mvpfy`.

## Guia prático

Instale as skills e prepare o projeto consumidor:

```bash
mvpfy install
```

Verifique o projeto e a integração com o CLI `skills`:

```bash
mvpfy doctor
```

Acompanhe o progresso das áreas do MVP no terminal ou abra a TUI:

```bash
mvpfy progress
mvpfy tui
```

Atualize as skills do MVPFy no projeto:

```bash
mvpfy update
```

## Configuração

O MVPFy atua na raiz do projeto (ou `--project <caminho>`). O SetupVibe não grava arquivos de configuração para ele.

## Remover

```bash
setupvibe remote remove mvpfy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/mvpfy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/mvpfy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-mvpfy`. Confira `which -a mvpfy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`mvpfy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/mvpfy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install mvpfy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do MVPFy](https://github.com/promovaweb/mvpfy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/mvpfy/0.7.6)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
