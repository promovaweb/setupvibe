# inboundfy

<!-- setupvibe:catalog:start -->

**inboundfy**: Official inboundfy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.0.0` | `exact` | opcional | - |
| `macos` | `1.0.0` | `exact` | opcional | - |
| `windows` | `1.0.0` | `exact` | opcional | - |
| `omarchy` | `1.0.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | não |
| `debian` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | não |
| `macos` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | não |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `inboundfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.0\.0(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0' -- inboundfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.0\.0(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/inboundfy/1.0.0)

<!-- setupvibe:catalog:end -->

## O que é

O Inboundfy é o CLI do framework de copy, marketing, SEO e operação editorial da Promovaweb: instala e mantém skills, contexto do projeto, acervo bruto, peças por canal e calendário editorial. Integra o kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/inboundfy` automaticamente (passo `inboundfy:link`).
- **`windows`:** usa o método `config` (`npm-global`), instalando o pacote global `@promovaweb/inboundfy@1.0.0` via npm no Windows.
- **Versão, verificação e idempotência:** versão `1.0.0` fixada (`exact`). O `verify` executa `inboundfy --version` e confere a versão `1.0.0` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install inboundfy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-inboundfy/1.0.0/` e shim em `~/.local/share/mise/shims/inboundfy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/inboundfy`.

## Guia prático

Instale o Inboundfy em um projeto e valide o estado da instalação:

```bash
inboundfy install
inboundfy status
```

Execute o diagnóstico completo sem alterar arquivos:

```bash
inboundfy doctor
```

Atualize arquivos gerenciados ou repare divergências no projeto:

```bash
inboundfy update
inboundfy repair
```

Consulte os grupos de operação editorial (`context`, `acervo`, `content`, `calendario`):

```bash
inboundfy --help
```

## Configuração

O Inboundfy atua sobre a pasta do projeto atual (ou `--project <pasta>`). O SetupVibe não grava arquivos de configuração para o Inboundfy.

## Remover

```bash
setupvibe remote remove inboundfy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/inboundfy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/inboundfy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-inboundfy`. Confira `which -a inboundfy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`inboundfy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/inboundfy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install inboundfy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do Inboundfy](https://github.com/promovaweb/inboundfy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/inboundfy/1.0.0)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
