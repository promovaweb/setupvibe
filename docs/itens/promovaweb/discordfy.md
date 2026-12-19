# discordfy

<!-- setupvibe:catalog:start -->

**discordfy**: Official discordfy CLI

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.1.5` | `exact` | opcional | - |
| `macos` | `0.1.5` | `exact` | opcional | - |
| `windows` | `0.1.5` | `exact` | opcional | - |
| `omarchy` | `0.1.5` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | não |
| `debian` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | não |
| `omarchy` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | não |
| `macos` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | não |
| `windows` | `config` | `npm-global` | - | - |
| `wsl` | `mise` | `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `windows`) `discordfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.1\.5(?:\s\|$)`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5' -- discordfy --version` (saída esperada: `^(?:[^\r\n]*?[^0-9A-Za-z.+-])?v?0\.1\.5(?:\s\|$)`)
- **Kits:** [Ecossistema Promovaweb](../../kits/promovaweb.md)
- **Links oficiais:** [Site oficial](https://registry.npmjs.org/@promovaweb/discordfy/0.1.5)

<!-- setupvibe:catalog:end -->

## O que é

O Discordfy é o CLI, TUI e servidor MCP stdio da Promovaweb para enviar notificações e embeds ricos no Discord usando webhooks cifrados e nomeados por canal. Integra o kit Ecossistema Promovaweb.

## Como o SetupVibe instala

- **`remote` e `macos`:** instala `npm:@promovaweb/discordfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/discordfy@0.1.5]@0.1.5` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md). As opções `miseOptions` liberam o pacote do escopo `@promovaweb` na política de confiança do backend npm do `mise`.
- **`omarchy`:** instala o mesmo pacote no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` com `mise install --yes` (sem alterar o `~/.config/mise/config.toml` da Omarchy) e cria o link simbólico `~/.local/bin/discordfy` automaticamente (passo `discordfy:link`).
- **`windows`:** usa o método `config` (`npm-global`), instalando o pacote global `@promovaweb/discordfy@0.1.5` via npm no Windows.
- **Versão, verificação e idempotência:** versão `0.1.5` fixada (`exact`). O `verify` executa `discordfy --version` e confere a versão `0.1.5` por expressão regular. Se já passar, novas execuções pulam o item.

```bash
setupvibe remote install discordfy --dry-run
```

## Onde ficam os arquivos

- **`remote` e `macos` (mise):** `~/.local/share/mise/installs/npm-promovaweb-discordfy/0.1.5/` e shim em `~/.local/share/mise/shims/discordfy`.
- **`omarchy` (mise isolado):** `~/.setupvibe/omarchy/mise/installs/` com link simbólico em `~/.local/bin/discordfy`.

## Guia prático

Verifique o ambiente local, as configurações e a leitura do cofre:

```bash
discordfy doctor
```

Liste os webhooks salvos no cofre cifrado:

```bash
discordfy webhooks list
```

Envie uma mensagem para um canal cadastrado pelo nome:

```bash
discordfy send --channel anuncios --title "Deploy concluído" --message "Versão publicada com sucesso."
```

Abra a TUI ou inicie o servidor MCP stdio:

```bash
discordfy
discordfy mcp
```

## Configuração

Webhooks e preferências ficam cifrados em `~/.discordfy/` (`credentials.json` e `settings.json`). O SetupVibe não grava segredos nessa pasta.

## Remover

```bash
setupvibe remote remove discordfy --dry-run
```

Em `remote` e `macos`, a remoção executa `mise unuse --global --yes` para o pacote `npm:@promovaweb/discordfy`. Na `omarchy`, executa `mise uninstall` no diretório isolado e remove apenas o link simbólico gerenciado em `~/.local/bin/discordfy`. Arquivos pessoais e projetos não são apagados.

## Problemas comuns

- **Outra cópia instalada em `~/.npm-global` ou no npm global:** o SetupVibe avisa durante a instalação e o `setupvibe remote doctor` reporta `other-discordfy`. Confira `which -a discordfy` e mantenha `~/.local/share/mise/shims` (ou `~/.local/bin` na Omarchy) antes no `PATH`.
- **`discordfy: command not found` na Omarchy:** o link simbólico em `~/.local/bin/discordfy` não existe ou `~/.local/bin` não está no `PATH`. Rode `setupvibe omarchy install discordfy` e reabra o terminal (ou `exec $SHELL -l`).

## Links

- [Repositório oficial do Discordfy](https://github.com/promovaweb/discordfy) e [Pacote no npm](https://registry.npmjs.org/@promovaweb/discordfy/0.1.5)
- Kit: [Ecossistema Promovaweb](../../kits/promovaweb.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Remote](../../../remote/docs/cli.md), [Omarchy](../../../omarchy/docs/cli.md)

Voltar para [Promovaweb](README.md) ou para a [documentação principal](../../README.md).
