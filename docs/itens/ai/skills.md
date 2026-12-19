# Skills CLI

<!-- setupvibe:catalog:start -->

**Skills CLI**: Instala skills de agentes; usado pelo `setupvibe skill`.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.8.1` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `1.8.1` | `exact` | padrão | `essencial`, `remoto` |
| `linux` | `1.8.1` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `1.8.1` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:skills@1.8.1` | - | não |
| `debian` | `mise` | `npm:skills@1.8.1` | - | não |
| `mint` | `mise` | `npm:skills@1.8.1` | - | não |
| `zorin` | `mise` | `npm:skills@1.8.1` | - | não |
| `arch` | `mise` | `npm:skills@1.8.1` | - | não |
| `bluefin` | `mise` | `npm:skills@1.8.1` | - | não |
| `macos` | `mise` | `npm:skills@1.8.1` | - | não |
| `wsl` | `mise` | `npm:skills@1.8.1` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** `skills --version` (saída esperada: `1.8.1`)
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://github.com/vercel-labs/skills)

<!-- setupvibe:catalog:end -->

## O que é

O Skills CLI (`skills`, da Vercel Labs) busca, instala, atualiza e sincroniza skills de agentes (`.agents/skills/`, `.claude/skills/`, `.codex/skills/`) com controle em `skills-lock.json`. Ele vem por padrão nos perfis `essencial` e `remoto` e é usado internamente pelo command `setupvibe <edição> skill`.

## Como o SetupVibe instala

- **Edições `linux`, `remote`, `macos` e `server`:** instala `npm:skills@1.8.1` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md).
- **Versão, verificação e idempotência:** versão `1.8.1` fixada (`exact`). O `verify` executa `skills --version` esperando `1.8.1`. Se já estiver instalado nessa versão, novas execuções pulam o item.

```bash
setupvibe linux install skills --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/npm-skills/1.8.1/` e shim em `~/.local/share/mise/shims/skills`.
- **Skills globais do usuário:** `~/.agents/skills/` (com links nos diretórios de cada agente).
- **Skills por projeto:** `.agents/skills/` e manifesto `skills-lock.json` na raiz do repositório.

## Guia prático

Procure skills no catálogo público:

```bash
skills find git
```

Instale skills de um repositório GitHub no projeto atual:

```bash
skills add vercel-labs/agent-skills
```

Instale globalmente para todos os agentes configurados (`-g`):

```bash
skills add promovaweb/herdrfy --skill herdrfy -g
```

Liste as skills instaladas e restaure a partir do `skills-lock.json`:

```bash
skills list
skills install
```

## Configuração

O Skills CLI grava origem e hash de cada skill no `skills-lock.json` do projeto. O SetupVibe não escreve arquivo de configuração próprio para o `skills`, mas o chama diretamente quando você executa `setupvibe <edição> skill install`.

## Remover

```bash
setupvibe linux remove skills --dry-run
```

A remoção roda `mise unuse --global --yes npm:skills`, preservando as skills já instaladas em `~/.agents/skills/` e nos projetos.

## Problemas comuns

- **Skill instalada não aparece em um agente específico:** passe a flag `-a` com os agentes desejados (por exemplo `-a claude-code -a codex -a opencode`) ao rodar `skills add`.
- **Erro de rede ou rate limit do GitHub ao buscar skills:** configure o `gh auth login` ou exporte `GITHUB_TOKEN` antes de rodar `skills add`.

## Links

- [Repositório oficial do Skills CLI](https://github.com/vercel-labs/skills)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
