# Codex

<!-- setupvibe:catalog:start -->

**Codex**: Agente de código da OpenAI.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.167.1` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.167.1` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `0.167.1` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `0.167.1` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` (`remote`, `linux`) | `mise` | `npm:@openai/codex@0.167.1` | - | não |
| `ubuntu` (`server`) | `mise` | `npm:@openai/codex@0.167.1` | - | não |
| `debian` (`remote`, `linux`) | `mise` | `npm:@openai/codex@0.167.1` | - | não |
| `debian` (`server`) | `mise` | `npm:@openai/codex@0.167.1` | - | não |
| `mint` | `mise` | `npm:@openai/codex@0.167.1` | - | não |
| `zorin` | `mise` | `npm:@openai/codex@0.167.1` | - | não |
| `arch` | `mise` | `npm:@openai/codex@0.167.1` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `npm:@openai/codex@0.167.1` | - | não |
| `macos` | `mise` | `npm:@openai/codex@0.167.1` | - | não |
| `wsl` | `mise` | `npm:@openai/codex@0.167.1` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `codex --version` (saída esperada: `0.167.1`); (`omarchy`) `codex --version`
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://developers.openai.com/codex)

<!-- setupvibe:catalog:end -->

## O que é

O Codex CLI é o agente de código da OpenAI para o terminal. Ele lê `AGENTS.md`, executa tarefas interativas ou automatizadas (`codex exec`) e opera em modos configuráveis de sandbox e aprovação. Vem selecionado por padrão nos perfis `essencial` e `remoto`.

## Como o SetupVibe instala

- **`linux`, `remote`, `macos` e `server`:** instala `npm:@openai/codex@0.167.1` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md).
- **`omarchy`:** marcado como `preinstalled` (`system`).
- **Versão, verificação e idempotência:** versão `0.167.1` fixada (`exact`) fora da Omarchy. O `verify` confere `codex --version` (esperando `0.167.1` fora da Omarchy). Se já passar, novas execuções pulam o item.

```bash
setupvibe linux install codex --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/npm-openai-codex/0.167.1/` e shim em `~/.local/share/mise/shims/codex`.
- **Omarchy:** binário gerenciado pela distribuição.
- **Configuração e autenticação do usuário:** `~/.codex/config.toml`, `~/.codex/auth.json` e regras de projeto em `AGENTS.md`.

## Guia prático

Autentique sua conta OpenAI ou passe uma chave de API:

```bash
codex login
```

Abra uma sessão interativa no repositório atual:

```bash
codex
```

Execute um pedido único sem modo interativo (útil em scripts e CI):

```bash
codex exec "liste os arquivos que tratam de autenticação"
```

Veja os modos de aprovação e sandbox disponíveis:

```bash
codex --help
```

## Configuração

A autenticação via `codex login` (OAuth ChatGPT ou `OPENAI_API_KEY`) grava credenciais em `~/.codex/auth.json`, e preferências de modelo, esforço e servidores MCP ficam em `~/.codex/config.toml`. O SetupVibe não sobrescreve sua configuração do Codex; o bloco de shell pode definir os aliases `cx` e `cxo` quando os aliases de agentes estão ativos.

## Remover

```bash
setupvibe linux remove codex --dry-run
```

Fora da Omarchy, executa `mise unuse --global --yes npm:@openai/codex`, preservando `~/.codex/`. Na Omarchy, o item é `preinstalled` e não é removido.

## Problemas comuns

- **Outra cópia do `codex` no `~/.npm-global` ou `/usr/local/bin`:** `setupvibe linux doctor` avisa com `other-codex` ou `legacy-npm-global`. Confira `which -a codex` e priorize `~/.local/share/mise/shims` no `PATH`.
- **Erro de autenticação em sessão remota:** rode `codex login --device-auth` (ou exporte `OPENAI_API_KEY`) quando não houver navegador na máquina.

## Links

- [Site oficial do Codex](https://developers.openai.com/codex)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
