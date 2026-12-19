# GitHub CLI

<!-- setupvibe:catalog:start -->

**GitHub CLI**: GitHub pelo terminal.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2.103.3` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `2.103.3` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `2.103.3` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `2.103.3` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `gh@2.103.3` | - | não |
| `debian` | `mise` | `gh@2.103.3` | - | não |
| `mint` | `mise` | `gh@2.103.3` | - | não |
| `zorin` | `mise` | `gh@2.103.3` | - | não |
| `arch` | `mise` | `gh@2.103.3` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `gh@2.103.3` | - | não |
| `macos` | `mise` | `gh@2.103.3` | - | não |
| `wsl` | `mise` | `gh@2.103.3` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `gh --version` (saída esperada: `2.103.3`); (`omarchy`) `gh --version`
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://cli.github.com/), [Documentação oficial](https://cli.github.com/manual/)

<!-- setupvibe:catalog:end -->

## O que é

O GitHub CLI (`gh`) leva pull requests, issues, releases, workflows do Actions e chamadas autenticadas à API do GitHub para o terminal. Ele vem selecionado por padrão nos perfis `essencial` e `remoto` das edições Linux, macOS, Omarchy, Remote e Server.

## Como o SetupVibe instala

- **`linux`, `remote`, `macos` e `server`:** instala `gh@2.103.3` via [mise](../../conceitos/mise.md) com `mise use --global --yes gh@2.103.3`, sem sudo e sem dependências extras.
- **`omarchy`:** marcado como `preinstalled` (`system`); o SetupVibe apenas valida o binário já entregue pela distribuição.
- **Versão, verificação e idempotência:** a versão `2.103.3` fica fixada (`exact`) fora da Omarchy. O `verify` executa `gh --version` e confere `2.103.3` (na Omarchy, apenas `gh --version`). Se a verificação já passar, uma segunda execução pula o item.

```bash
setupvibe linux install gh --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/gh/2.103.3/` e shim em `~/.local/share/mise/shims/gh`.
- **Omarchy:** binário do sistema em `/usr/bin/gh`.
- **Configuração e credenciais do usuário:** `~/.config/gh/config.yml` e `~/.config/gh/hosts.yml`.

## Guia prático

Autentique sua conta do GitHub no terminal:

```bash
gh auth login
```

Confira o status da sessão e os escopos do token:

```bash
gh auth status
```

Veja detalhes do repositório atual e liste pull requests abertos:

```bash
gh repo view
gh pr list
```

Crie um pull request a partir da branch atual:

```bash
gh pr create --fill
```

Acompanhe o resumo de issues, PRs e notificações pendentes:

```bash
gh status
```

## Configuração

O SetupVibe não grava arquivos em `~/.config/gh/`. A autenticação (`gh auth login`) e preferências como protocolo Git (`ssh` ou `https`) ficam sob seu controle.

## Remover

```bash
setupvibe linux remove gh --dry-run
```

Fora da Omarchy, o comando roda `mise unuse --global --yes gh`, preservando `~/.config/gh/`. Na Omarchy, o item é `preinstalled` e o SetupVibe recusa removê-lo.

## Problemas comuns

- **`gh` em outro caminho antes do mise:** `setupvibe linux doctor` mostra o aviso `other-gh`. Confira com `which -a gh` e mantenha `~/.local/share/mise/shims` antes de `/usr/bin` no `PATH`.
- **`To get started with GitHub CLI, please run: gh auth login`:** a ferramenta está instalada, mas ainda sem token salvo. Rode `gh auth login` e escolha navegador ou token.
- **Erro ao detectar o repositório:** `gh pr list` e `gh repo view` precisam de um remoto do GitHub na pasta atual; confirme com `git remote -v`.

## Links

- [Site oficial do GitHub CLI](https://cli.github.com/) e [Manual oficial](https://cli.github.com/manual/)
- Kit: [Docker e DevOps](../../kits/devops.md)
- Conceitos: [mise](../../conceitos/mise.md), [Perfis e inventário](../../conceitos/perfis-e-inventario.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [DevOps](README.md) ou para a [documentação principal](../../README.md).
