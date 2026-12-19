# GitHub Copilot CLI

<!-- setupvibe:catalog:start -->

**GitHub Copilot CLI**: GitHub Copilot no terminal.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.0.109` | `exact` | opcional | - |
| `macos` | `1.0.109` | `exact` | opcional | - |
| `omarchy` | `system` | `system` | opcional | - |
| `linux` | `1.0.109` | `exact` | opcional | - |
| `server` | `1.0.109` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@github/copilot@1.0.109` | - | não |
| `debian` | `mise` | `npm:@github/copilot@1.0.109` | - | não |
| `mint` | `mise` | `npm:@github/copilot@1.0.109` | - | não |
| `zorin` | `mise` | `npm:@github/copilot@1.0.109` | - | não |
| `arch` | `mise` | `npm:@github/copilot@1.0.109` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `npm:@github/copilot@1.0.109` | - | não |
| `macos` | `mise` | `npm:@github/copilot@1.0.109` | - | não |
| `wsl` | `mise` | `npm:@github/copilot@1.0.109` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `copilot --version` (saída esperada: `1.0.109`); (`omarchy`) `copilot --version`
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://github.com/features/copilot/cli)

<!-- setupvibe:catalog:end -->

## O que é

O GitHub Copilot CLI (`copilot`) traz o agente do GitHub Copilot diretamente para o terminal, com acesso ao contexto do repositório, issues, pull requests e execução assistida de tarefas. Ele integra o kit de IA do SetupVibe como opção para assinantes do GitHub Copilot.

## Como o SetupVibe instala

- **`linux`, `remote`, `macos` e `server`:** instala `npm:@github/copilot@1.0.109` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, após a dependência [Node.js](../languages/node.md).
- **`omarchy`:** marcado como `preinstalled` (`system`).
- **Versão, verificação e idempotência:** versão `1.0.109` fixada (`exact`) fora da Omarchy. O `verify` confere `copilot --version` (esperando `1.0.109` fora da Omarchy). Repetir a execução pula o item se já passar.

```bash
setupvibe linux install copilot --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/npm-github-copilot/1.0.109/` e shim em `~/.local/share/mise/shims/copilot`.
- **Omarchy:** binário gerenciado pela distribuição.
- **Configuração e autenticação do usuário:** `~/.copilot/` (preferências, MCP e estado da sessão).

## Guia prático

Confira a versão instalada:

```bash
copilot --version
```

Abra a sessão interativa na raiz de um repositório (use `/login` dentro da sessão para autenticar sua conta GitHub):

```bash
copilot
```

Veja as opções de linha de comando disponíveis:

```bash
copilot --help
```

Ative recursos experimentais durante a sessão:

```bash
copilot --experimental
```

## Configuração

O login é feito dentro do próprio agente com `/login` (fluxo OAuth do GitHub) ou definindo um token pessoal com permissão *Copilot Requests* na variável de ambiente `GH_TOKEN` (ou `GITHUB_TOKEN`). As configurações ficam em `~/.copilot/` e o SetupVibe não grava credenciais nem altera essa pasta.

## Remover

```bash
setupvibe linux remove copilot --dry-run
```

Fora da Omarchy, executa `mise unuse --global --yes npm:@github/copilot` e preserva `~/.copilot/`. Na Omarchy, o item é `preinstalled` e não é removido.

## Problemas comuns

- **Pedido recusado por falta de licença:** o agente exige assinatura ativa do GitHub Copilot na conta autenticada. Confira o login com `/login` ou valide o escopo do `GH_TOKEN`.
- **Agente não encontra issues ou PRs do projeto:** execute `copilot` dentro de um clone Git com remoto do GitHub configurado (`git remote -v`).

## Links

- [Site oficial do GitHub Copilot CLI](https://github.com/features/copilot/cli)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
