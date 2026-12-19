# pagespeedfy

<!-- setupvibe:catalog:start -->

**pagespeedfy**: Official pagespeedfy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.0.3` | `exact` | opcional | - |
| `macos` | `1.0.3` | `exact` | opcional | - |
| `windows` | `1.0.3` | `exact` | opcional | - |
| `omarchy` | `1.0.3` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | não |
| `debian` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | não |
| `macos` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | não |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `pagespeedfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.0\.3(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3' -- pagespeedfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?1\.0\.3(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/pagespeedfy/1.0.3)

<!-- setupvibe:catalog:end -->

## O que é

O Pagespeedfy consulta a API do PageSpeed Insights para uma página por vez, salva relatórios estruturados e compara resultados antes e depois de otimizações. Integra o kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/pagespeedfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/pagespeedfy@1.0.3]@1.0.3` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/pagespeedfy` automaticamente (passo `pagespeedfy:link`).
- **`windows`:** usa o método `config` (`npm-global`), instalando o pacote global `@promovaweb/pagespeedfy@1.0.3` via npm no Windows.
- **Versão, verificação e idempotência:** versão `1.0.3` fixada (`exact`). O `verify` executa `pagespeedfy --version` e confere a versão `1.0.3` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install pagespeedfy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-pagespeedfy/1.0.3/` e shim em `~/.local/share/mise/shims/pagespeedfy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/pagespeedfy`.

## Guia prático

Configure a API key do Google PageSpeed Insights:

```bash
pagespeedfy auth --help
```

Execute uma medição completa para uma URL publicada:

```bash
pagespeedfy run https://exemplo.com/
```

Reimprima um relatório salvo anteriormente:

```bash
pagespeedfy report <caminho-da-execucao>
```

Compare duas execuções da mesma página (antes e depois):

```bash
pagespeedfy compare <antes> <depois>
```

## Configuração

A chave da API fica salva em `~/.pagespeedfy/credentials`. O SetupVibe não grava credenciais nessa pasta.

## Remover

```bash
setupvibe remote remove pagespeedfy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/pagespeedfy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/pagespeedfy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-pagespeedfy`. Confira `which -a pagespeedfy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`pagespeedfy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/pagespeedfy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install pagespeedfy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do Pagespeedfy](https://github.com/promovaweb/pagespeedfy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/pagespeedfy/1.0.3)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
