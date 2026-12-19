# astrofy

<!-- setupvibe:catalog:start -->

**astrofy**: Official astrofy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.14.8` | `exact` | opcional | - |
| `macos` | `0.14.8` | `exact` | opcional | - |
| `windows` | `0.14.8` | `exact` | opcional | - |
| `omarchy` | `0.14.8` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | não |
| `debian` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | não |
| `macos` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | não |
| `windows` | `unsupported` | Outside the native Windows kit. Use Remote on Debian. | - | - |
| `wsl` | `mise` | `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `astrofy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.14\.8(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8' -- astrofy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.14\.8(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/astrofy/0.14.8)

<!-- setupvibe:catalog:end -->

## O que é

O Astrofy é o framework e CLI da Promovaweb para criar, auditar, validar tokens, revisar páginas e manter sites em Astro com sitespecs versionadas. Integra o kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/astrofy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/astrofy@0.14.8]@0.14.8` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/astrofy` automaticamente (passo `astrofy:link`).
- **`windows`:** marcado como `unsupported` no kit nativo do Windows; use a edição `remote` dentro do WSL (Debian).
- **Versão, verificação e idempotência:** versão `0.14.8` fixada (`exact`). O `verify` executa `astrofy --version` e confere a versão `0.14.8` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install astrofy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-astrofy/0.14.8/` e shim em `~/.local/share/mise/shims/astrofy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/astrofy`.

## Guia prático

Inspecione a estrutura de um site Astro e confira o status:

```bash
astrofy status
astrofy check
```

Valide tokens visuais e links internos do projeto:

```bash
astrofy tokens check
astrofy links scan
```

Liste as sitespecs ou abra a interface de terminal:

```bash
astrofy sitespec list --json
astrofy tui
```

## Configuração

O Astrofy lê a configuração e as sitespecs (`.sitespec/`) do projeto Astro atual. O SetupVibe não grava arquivos extras para ele.

## Remover

```bash
setupvibe remote remove astrofy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/astrofy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/astrofy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-astrofy`. Confira `which -a astrofy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`astrofy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/astrofy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install astrofy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do Astrofy](https://github.com/promovaweb/astrofy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/astrofy/0.14.8)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
