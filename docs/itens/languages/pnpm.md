# pnpm

<!-- setupvibe:catalog:start -->

**pnpm**: Gerenciador de pacotes Node.js rápido.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `12.18.0` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `12.18.0` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `12.18.0` | `exact` | padrão | `essencial`, `remoto` |
| `linux` | `12.18.0` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pnpm@12.18.0` | - | não |
| `debian` | `mise` | `pnpm@12.18.0` | - | não |
| `mint` | `mise` | `pnpm@12.18.0` | - | não |
| `zorin` | `mise` | `pnpm@12.18.0` | - | não |
| `arch` | `mise` | `pnpm@12.18.0` | - | não |
| `omarchy` | `mise` | `pnpm@12.18.0` | - | não |
| `bluefin` | `mise` | `pnpm@12.18.0` | - | não |
| `macos` | `mise` | `pnpm@12.18.0` | - | não |
| `wsl` | `mise` | `pnpm@12.18.0` | - | não |

- **Dependências:** [Node.js](./node.md)
- **Verificação:** (`remote`, `macos`, `linux`) `pnpm --version` (saída esperada: `12.18.0`); (`omarchy`) `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'pnpm@12.18.0' -- pnpm --version` (saída esperada: `12.18.0`)
- **Kits:** [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Node e JavaScript](../../kits/javascript.md), [Astro Sites](../../kits/astro-sites.md)
- **Links oficiais:** [Site oficial](https://pnpm.io/), [Documentação oficial](https://pnpm.io/motivation)

<!-- setupvibe:catalog:end -->

## O que é

O `pnpm` é um gerenciador de pacotes JavaScript que armazena dependências em um cache único por conteúdo no disco e cria hard links para cada projeto, economizando espaço e acelerando instalações. Ele está no SetupVibe como padrão para projetos Node.js, monorepos e front-end de projetos Laravel.

## Como o SetupVibe instala

O `pnpm` depende de [Node.js](node.md) e é instalado pelo `mise` na versão exata `12.18.0`, sem `sudo`:

- Em **Linux, macOS e WSL** (`linux`, `remote`, `macos`): executa `mise use --global --yes pnpm@12.18.0` com `MISE_LOCKFILE=false`.
- Na **Omarchy** (`omarchy`): executa `mise install --yes pnpm@12.18.0` no diretório isolado `MISE_DATA_DIR=~/.setupvibe/omarchy/mise` e cria sempre o link simbólico `~/.local/bin/pnpm` (`pnpm:link`).

O `verify` executa `pnpm --version` (ou via `mise exec` no diretório isolado na Omarchy) esperando `12.18.0`. Numa segunda execução, se o `verify` já passar, o SetupVibe pula a instalação.

```bash
setupvibe linux install pnpm --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** binário em `~/.local/share/mise/installs/pnpm/12.18.0/`, shim em `~/.local/share/mise/shims/pnpm` e store global em `~/.local/share/pnpm/store/`.
- **`omarchy`:** binário em `~/.setupvibe/omarchy/mise/installs/pnpm/12.18.0/` e link simbólico em `~/.local/bin/pnpm`.

## Guia prático

Confira a versão instalada do `pnpm`:

```bash
pnpm --version
```

Instale as dependências de um projeto respeitando `pnpm-lock.yaml`:

```bash
pnpm install
```

Adicione um pacote ao projeto atual:

```bash
pnpm add zod
```

Execute um script definido em `package.json`:

```bash
pnpm run dev
```

Limpe pacotes não referenciados do store global:

```bash
pnpm store prune
```

## Configuração

O `pnpm` lê opções globais em `~/.config/pnpm/rc` (ou `~/.npmrc`). O SetupVibe não grava arquivo de configuração próprio para o `pnpm`, e nenhuma chave de `settings.json` altera esse item. Os aliases `pn` e `pnx` já vêm com o próprio `pnpm` e o SetupVibe os ignora silenciosamente no bloco de aliases.

## Remover

O `remove` executa `mise unuse --global --yes pnpm` fora da Omarchy. Na Omarchy, remove `pnpm@12.18.0` de `~/.setupvibe/omarchy/mise` e apaga o link `~/.local/bin/pnpm` que aponta para esse diretório. O store global de pacotes em `~/.local/share/pnpm/store/` permanece até ser apagado manualmente.

```bash
setupvibe linux remove pnpm --dry-run
```

## Problemas comuns

- **Na Omarchy, `pnpm` não aparece no `PATH`:** o `setupvibe omarchy doctor` reporta `omarchy-path-pnpm`. Rode `setupvibe omarchy install pnpm` para recriar o link em `~/.local/bin/pnpm` e garanta que `~/.local/bin` esteja no `PATH`.
- **Conflito com Corepack ou `pnpm` instalado via `npm -g`:** o `doctor` pode apontar `other-pnpm`. Remova a cópia global do `npm` (`npm uninstall -g pnpm`) ou desative o shim do Corepack para usar a versão fixada pelo `mise`.

## Links

- [Site oficial](https://pnpm.io/)
- [Documentação oficial](https://pnpm.io/motivation)
- Kits que incluem este item: [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Node e JavaScript](../../kits/javascript.md)
- Itens relacionados: [Node.js](node.md), [Bun](bun.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
