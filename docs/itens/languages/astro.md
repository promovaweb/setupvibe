# Astro CLI

<!-- setupvibe:catalog:start -->

**Astro CLI**: CLI global do Astro (`astro dev`, `astro build`, `astro check`) para criar sites focados em conteúdo.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `7.5.2` | `exact` | opcional | - |
| `macos` | `7.5.2` | `exact` | opcional | - |
| `omarchy` | `7.5.2` | `exact` | opcional | - |
| `linux` | `7.5.2` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `npm:astro@7.5.2` | - | não |
| `debian` | `mise` | `npm:astro@7.5.2` | - | não |
| `mint` | `mise` | `npm:astro@7.5.2` | - | não |
| `zorin` | `mise` | `npm:astro@7.5.2` | - | não |
| `arch` | `mise` | `npm:astro@7.5.2` | - | não |
| `omarchy` | `mise` | `npm:astro@7.5.2` | - | não |
| `bluefin` | `mise` | `npm:astro@7.5.2` | - | não |
| `macos` | `mise` | `npm:astro@7.5.2` | - | não |
| `wsl` | `mise` | `npm:astro@7.5.2` | - | não |

- **Dependências:** [Node.js](./node.md)
- **Verificação:** `astro --version` (saída esperada: `7.5.2`)
- **Kits:** [Node e JavaScript](../../kits/javascript.md), [Astro Sites](../../kits/astro-sites.md)
- **Links oficiais:** [Site oficial](https://astro.build/), [Documentação oficial](https://docs.astro.build/en/reference/cli-reference/)

<!-- setupvibe:catalog:end -->

## O que é

O Astro CLI (`astro`) é a linha de comando oficial do framework web Astro para rodar o servidor de desenvolvimento, validar tipos e gerar builds de produção. Ele integra os kits `astro-sites` e `javascript` do SetupVibe.

## Como o SetupVibe instala

O SetupVibe instala `npm:astro` na versão exata `7.5.2` pelo `mise` em `linux`, `remote`, `macos` e `omarchy`, sem exigir `sudo`.

- **Dependências:** `node` é instalado antes.
- **Na Omarchy:** instala em `~/.setupvibe/omarchy/mise` e cria o link `~/.local/bin/astro`.
- **Verificação:** executa `astro --version` e espera `7.5.2`.
- **Idempotência:** repetir o comando mantém a versão instalada.

```bash
setupvibe linux install astro --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote e macOS:** `~/.local/share/mise/installs/npm-astro/7.5.2/` com shim em `~/.local/share/mise/shims/astro`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/npm-astro/7.5.2/` com link em `~/.local/bin/astro`.

## Guia prático

Suba o servidor local de desenvolvimento em um projeto Astro:

```bash
astro dev
```

Valide tipos e componentes `.astro`:

```bash
astro check
```

Gere o build de produção em `dist/`:

```bash
astro build
```

## Configuração

O SetupVibe não grava configuração global do Astro. Cada site define suas opções em `astro.config.mjs` ou `astro.config.ts`.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove astro --dry-run
setupvibe linux remove astro
```

A remoção apaga o pacote global gerenciado pelo `mise` (e o link na Omarchy), sem alterar o `node_modules` dos seus projetos.

## Problemas comuns

- **Diferença de versão entre CLI global e projeto:** dentro de um projeto com `package.json`, prefira `pnpm astro build` quando precisar exatamente da versão declarada no projeto.
- **`astro: command not found`:** recarregue o shell (`exec zsh`) e confirme com `which astro`.

## Links

- [Site oficial do Astro](https://astro.build/)
- [Referência do Astro CLI](https://docs.astro.build/en/reference/cli-reference/)
- [Kit Astro Sites](../../kits/astro-sites.md) e [Kit Node e JavaScript](../../kits/javascript.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para a categoria Linguagens](README.md) e [Documentação do SetupVibe](../../README.md)
