# Cloudflare CLI

<!-- setupvibe:catalog:start -->

**Cloudflare CLI**: CLI oficial da Cloudflare (`cf`, pacote npm `cf`) para Workers, Pages, DNS e operações da conta.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.2.0` | `exact` | opcional | - |
| `macos` | `1.2.0` | `exact` | opcional | - |
| `omarchy` | `1.2.0` | `exact` | opcional | - |
| `linux` | `1.2.0` | `exact` | opcional | - |
| `server` | `1.2.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:cf@1.2.0` | - | não |
| `debian` | `mise` | `npm:cf@1.2.0` | - | não |
| `mint` | `mise` | `npm:cf@1.2.0` | - | não |
| `zorin` | `mise` | `npm:cf@1.2.0` | - | não |
| `arch` | `mise` | `npm:cf@1.2.0` | - | não |
| `omarchy` | `mise` | `npm:cf@1.2.0` | - | não |
| `bluefin` | `mise` | `npm:cf@1.2.0` | - | não |
| `macos` | `mise` | `npm:cf@1.2.0` | - | não |
| `wsl` | `mise` | `npm:cf@1.2.0` | - | não |

- **Dependências:** [Node.js](../languages/node.md)
- **Verificação:** `cf --version` (saída esperada: `1.2.0`)
- **Kits:** [Astro Sites](../../kits/astro-sites.md), [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://github.com/cloudflare/cf), [Documentação oficial](https://developers.cloudflare.com/)

<!-- setupvibe:catalog:end -->

## O que é

O Cloudflare CLI (`cf`, pacote oficial `cf` no npm) é a interface de linha de comando da Cloudflare para gerenciar contas, DNS, Workers e deploys de sites. Ele integra os kits `astro-sites` e `devops` do SetupVibe.

## Como o SetupVibe instala

O SetupVibe instala `npm:cf` na versão exata `1.2.0` pelo `mise` em `linux`, `remote`, `macos`, `omarchy` e `server`, sem exigir `sudo`.

- **Dependências:** `node` é instalado antes.
- **Na Omarchy:** instala em `~/.setupvibe/omarchy/mise` e cria os links `~/.local/bin/cf` e `~/.local/bin/cloudflare`.
- **Verificação:** executa `cf --version` e espera `1.2.0`.
- **Idempotência:** repetir o comando mantém a versão instalada.

```bash
setupvibe linux install cloudflare-cli --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote, macOS e Server:** `~/.local/share/mise/installs/npm-cf/1.2.0/` com shims `cf` e `cloudflare` em `~/.local/share/mise/shims/`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/npm-cf/1.2.0/` com links em `~/.local/bin/cf` e `~/.local/bin/cloudflare`.

## Guia prático

Confira a versão instalada:

```bash
cf --version
```

Autentique a sua conta Cloudflare:

```bash
cf login
```

Veja os comandos disponíveis para Pages, Workers e DNS:

```bash
cf --help
```

## Configuração

O SetupVibe não grava credenciais nem tokens da Cloudflare. A autenticação é feita sob demanda pelo próprio `cf` ou pelas variáveis de ambiente da Cloudflare.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove cloudflare-cli --dry-run
setupvibe linux remove cloudflare-cli
```

A remoção apaga o pacote gerenciado pelo `mise` (e os links na Omarchy), preservando arquivos de autenticação locais.

## Problemas comuns

- **`cf: command not found`:** recarregue o shell (`exec zsh`) e confirme com `which cf`.
- **Erro de autenticação ao publicar:** rode `cf login` ou confira se `CLOUDFLARE_API_TOKEN` está definido e válido.

## Links

- [Repositório oficial do Cloudflare CLI](https://github.com/cloudflare/cf)
- [Documentação da Cloudflare](https://developers.cloudflare.com/)
- [Kit Astro Sites](../../kits/astro-sites.md) e [Kit Docker e DevOps](../../kits/devops.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para a categoria DevOps](README.md) e [Documentação do SetupVibe](../../README.md)
