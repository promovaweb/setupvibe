# OpenCode

<!-- setupvibe:catalog:start -->

**OpenCode**: Agente de código aberto.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.19.5` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `1.19.5` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `1.19.5` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `1.19.5` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `aqua:sst/opencode@1.19.5` | - | não |
| `debian` | `mise` | `aqua:sst/opencode@1.19.5` | - | não |
| `mint` | `mise` | `aqua:sst/opencode@1.19.5` | - | não |
| `zorin` | `mise` | `aqua:sst/opencode@1.19.5` | - | não |
| `arch` | `mise` | `aqua:sst/opencode@1.19.5` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `aqua:sst/opencode@1.19.5` | - | não |
| `macos` | `mise` | `aqua:sst/opencode@1.19.5` | - | não |
| `wsl` | `mise` | `aqua:sst/opencode@1.19.5` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `opencode --version` (saída esperada: `1.19.5`); (`omarchy`) `opencode --version`
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://opencode.ai/), [Documentação oficial](https://opencode.ai/docs)

<!-- setupvibe:catalog:end -->

## O que é

O OpenCode é um agente de código aberto para o terminal com suporte a múltiplos provedores e modelos de IA, interface TUI e execução não interativa via `opencode run`. Ele vem selecionado por padrão nos perfis `essencial` e `remoto`.

## Como o SetupVibe instala

- **`linux`, `remote`, `macos` e `server`:** instala `aqua:sst/opencode@1.19.5` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo, depois da dependência [Node.js](../languages/node.md).
- **`omarchy`:** marcado como `preinstalled` (`system`).
- **Versão, verificação e idempotência:** versão `1.19.5` fixada (`exact`) fora da Omarchy. O `verify` confere `opencode --version` (esperando `1.19.5` fora da Omarchy). Se já passar, novas execuções pulam o item.

```bash
setupvibe linux install opencode --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/aqua-sst-opencode/1.19.5/` e shim em `~/.local/share/mise/shims/opencode`.
- **Omarchy:** binário gerenciado pela distribuição.
- **Configuração e credenciais do usuário:** `~/.config/opencode/opencode.json`, credenciais em `~/.local/share/opencode/auth.json` e configuração opcional por projeto em `opencode.json`.

## Guia prático

Autentique um provedor de IA (Anthropic, OpenAI, Google, OpenRouter e outros):

```bash
opencode auth login
```

Abra a interface interativa na pasta do repositório:

```bash
opencode
```

Execute um pedido pontual em modo não interativo:

```bash
opencode run "explique o fluxo de inicialização deste projeto"
```

Confira a versão instalada:

```bash
opencode --version
```

## Configuração

Use `opencode auth login` para salvar chaves de API ou OAuth em `~/.local/share/opencode/auth.json`. Preferências globais de modelo, provedores e servidores MCP ficam em `~/.config/opencode/opencode.json` (ou `opencode.json` na raiz do projeto). O SetupVibe não sobrescreve esses arquivos; o bloco de shell pode definir os aliases `oc` e `oco` quando os aliases de agentes estão ligados.

## Remover

```bash
setupvibe linux remove opencode --dry-run
```

Fora da Omarchy, executa `mise unuse --global --yes aqua:sst/opencode`, preservando `~/.config/opencode/` e `~/.local/share/opencode/`. Na Omarchy, o item é `preinstalled` e não é removido.

## Problemas comuns

- **Nenhum modelo disponível ao abrir o OpenCode:** nenhum provedor foi autenticado ainda. Rode `opencode auth login` e configure pelo menos um provedor.
- **Versão diferente da esperada no `check`:** verifique `which -a opencode` e rode `setupvibe linux doctor` para detectar cópias fora do `mise`.

## Links

- [Site oficial do OpenCode](https://opencode.ai/) e [Documentação oficial](https://opencode.ai/docs)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
