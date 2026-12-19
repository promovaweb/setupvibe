# Kimi Code

<!-- setupvibe:catalog:start -->

**Kimi Code**: Agente de código da Moonshot AI.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2.5.3` | `exact` | opcional | - |
| `macos` | `2.5.3` | `exact` | opcional | - |
| `linux` | `2.5.3` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | não |
| `debian` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | não |
| `mint` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | não |
| `zorin` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | não |
| `arch` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | não |
| `bluefin` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | não |
| `macos` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | não |
| `wsl` | `mise` | `npm:@moonshot-ai/kimi-code@2.5.3` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** `kimi --version` (saída esperada: `2.5.3`)
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://github.com/MoonshotAI/kimi-code)

<!-- setupvibe:catalog:end -->

## O que é

O Kimi Code (`kimi`) é o agente de código da Moonshot AI para o terminal, pensado para leitura de projetos, geração e refatoração de código diretamente no shell. Ele faz parte do kit de IA do SetupVibe nas edições `linux`, `remote` e `macos`.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** instala `npm:@moonshot-ai/kimi-code@2.5.3` via [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md).
- **Versão, verificação e idempotência:** versão `2.5.3` fixada (`exact`). O `verify` executa `kimi --version` esperando `2.5.3`. Se já estiver instalado nessa versão, novas execuções pulam o item.

```bash
setupvibe linux install kimi --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/npm-moonshot-ai-kimi-code/2.5.3/` e shim em `~/.local/share/mise/shims/kimi`.
- **Configuração do usuário:** `~/.kimi/` (credenciais, histórico e preferências gravadas no primeiro login).

## Guia prático

Confira a versão instalada:

```bash
kimi --version
```

Abra o agente na raiz do projeto (o primeiro uso pede a configuração de login/chave da Moonshot AI):

```bash
kimi
```

Veja os subcommands e opções disponíveis:

```bash
kimi --help
```

## Configuração

O login e a chave da API da Moonshot AI são configurados na primeira execução interativa de `kimi` (ou via variáveis de ambiente documentadas no repositório oficial) e salvos em `~/.kimi/`. O SetupVibe não grava credenciais nem arquivos nessa pasta.

## Remover

```bash
setupvibe linux remove kimi --dry-run
```

A remoção roda `mise unuse --global --yes npm:@moonshot-ai/kimi-code`, mantendo `~/.kimi/`.

## Problemas comuns

- **`kimi: command not found`:** os shims do `mise` não estão no `PATH`. Rode `exec $SHELL -l` e confirme com `setupvibe linux doctor`.
- **Erro de autenticação ao enviar o primeiro prompt:** valide sua chave ou refaça o login interativo no `kimi`.

## Links

- [Repositório oficial do Kimi Code](https://github.com/MoonshotAI/kimi-code)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
