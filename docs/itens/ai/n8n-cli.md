# n8n CLI

<!-- setupvibe:catalog:start -->

**n8n CLI**: CLI oficial (`@n8n/cli`) para gerenciar fluxos, execuções e credenciais do n8n pelo terminal.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.6.1` | `exact` | opcional | - |
| `macos` | `1.6.1` | `exact` | opcional | - |
| `omarchy` | `1.6.1` | `exact` | opcional | - |
| `linux` | `1.6.1` | `exact` | opcional | - |
| `server` | `1.6.1` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:@n8n/cli@1.6.1` | - | não |
| `debian` | `mise` | `npm:@n8n/cli@1.6.1` | - | não |
| `mint` | `mise` | `npm:@n8n/cli@1.6.1` | - | não |
| `zorin` | `mise` | `npm:@n8n/cli@1.6.1` | - | não |
| `arch` | `mise` | `npm:@n8n/cli@1.6.1` | - | não |
| `omarchy` | `mise` | `npm:@n8n/cli@1.6.1` | - | não |
| `bluefin` | `mise` | `npm:@n8n/cli@1.6.1` | - | não |
| `macos` | `mise` | `npm:@n8n/cli@1.6.1` | - | não |
| `wsl` | `mise` | `npm:@n8n/cli@1.6.1` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** `n8n-cli --version` (saída esperada: `1.6.1`)
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://n8n.io), [Documentação oficial](https://docs.n8n.io/)

<!-- setupvibe:catalog:end -->

## O que é

O `n8n-cli` (pacote npm `@n8n/cli`) é o cliente oficial de linha de comando do n8n para gerenciar fluxos, execuções e credenciais direto do terminal. Ele entra no SetupVibe para que você e os seus agentes automatizem operações de instâncias n8n sem depender só da interface web.

## Como o SetupVibe instala

O SetupVibe instala o pacote `npm:@n8n/cli` na versão exata `1.6.1` pelo `mise` em todas as edições que incluem o item (`linux`, `remote`, `macos`, `omarchy` e `server`), sem exigir `sudo`.

- **Dependências:** `node` é instalado antes.
- **Na Omarchy:** o `mise` usa o diretório isolado `~/.setupvibe/omarchy/mise` e cria o link `~/.local/bin/n8n-cli`.
- **Verificação:** executa `n8n-cli --version` e espera `1.6.1`.
- **Idempotência:** uma segunda execução confirma a versão já instalada e não reinstala o pacote.

```bash
setupvibe linux install n8n-cli --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote, macOS e Server:** o pacote fica em `~/.local/share/mise/installs/npm-n8n-cli/1.6.1/` com shim em `~/.local/share/mise/shims/n8n-cli`.
- **Omarchy:** instalação isolada em `~/.setupvibe/omarchy/mise/installs/npm-n8n-cli/1.6.1/` com link simbólico em `~/.local/bin/n8n-cli`.
- **Configuração do usuário:** perfis e credenciais do CLI ficam no diretório de configuração do usuário (`~/.config/`).

## Guia prático

Confira a versão instalada:

```bash
n8n-cli --version
```

Veja os subcomandos disponíveis para fluxos, execuções e credenciais:

```bash
n8n-cli --help
```

Liste as opções do subcomando de fluxos:

```bash
n8n-cli workflows --help
```

## Configuração

O SetupVibe não grava arquivos de configuração nem tokens de API do n8n. A conexão com a sua instância é configurada diretamente pelo `n8n-cli` ou por variáveis de ambiente da sua sessão.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove n8n-cli --dry-run
setupvibe linux remove n8n-cli
```

A remoção apaga o pacote instalado pelo `mise` (e o link em `~/.local/bin/n8n-cli` na Omarchy), preservando configurações locais e instalações feitas fora do SetupVibe.

## Problemas comuns

- **`n8n-cli: command not found`:** o shell ainda não carregou os shims do `mise` ou `~/.local/bin`. Abra um terminal novo ou rode `exec zsh` e confirme com `which n8n-cli`.
- **Erro de autenticação ao consultar a instância:** a URL ou a chave de API do n8n não está configurada. Confira `n8n-cli --help` e verifique as variáveis de ambiente ou o perfil ativo.

## Links

- [Site oficial do n8n](https://n8n.io)
- [Documentação oficial do n8n](https://docs.n8n.io/)
- [Kit IA](../../kits/ai.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para a categoria IA](README.md) e [Documentação do SetupVibe](../../README.md)
