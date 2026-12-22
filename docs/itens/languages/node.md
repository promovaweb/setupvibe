# Node.js

<!-- setupvibe:catalog:start -->

**Node.js**: Runtime JavaScript, linha LTS.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `24.22.3` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `24.22.3` | `exact` | padrão | `essencial`, `remoto` |
| `windows` | `LTS` | `repository` | padrão | `essencial` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `24.22.3` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `24.22.3` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `node@24.22.3` | - | não |
| `debian` | `mise` | `node@24.22.3` | - | não |
| `mint` | `mise` | `node@24.22.3` | - | não |
| `zorin` | `mise` | `node@24.22.3` | - | não |
| `arch` | `mise` | `node@24.22.3` | - | não |
| `omarchy` | `preinstalled` | Omarchy manages Node through mise. | - | - |
| `bluefin` | `mise` | `node@24.22.3` | - | não |
| `macos` | `mise` | `node@24.22.3` | - | não |
| `windows` | `winget` | `OpenJS.NodeJS.LTS` | - | não |
| `wsl` | `mise` | `node@24.22.3` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `node --version` (saída esperada: `v24.22.3`); (`windows`, `omarchy`) `node --version`
- **Kits:** [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Node e JavaScript](../../kits/javascript.md), [Astro Sites](../../kits/astro-sites.md)
- **Links oficiais:** [Site oficial](https://nodejs.org/), [Documentação oficial](https://nodejs.org/docs/latest/api/)

<!-- setupvibe:catalog:end -->

## O que é

O Node.js é o runtime JavaScript de servidor que acompanha `npm` e `npx`. Ele está no SetupVibe como base da pilha JavaScript, de build de front-end (como Vite em projetos Laravel), de agentes de IA e de vários CLIs distribuídos via npm.

## Como o SetupVibe instala

O Node.js tem instalação adaptada por edição, sem dependências anteriores:

- Em **Linux, macOS, WSL e Server** (`linux`, `remote`, `macos`, `server`): usa `mise use --global --yes node@24.22.3` com `MISE_LOCKFILE=false`, sem `sudo`, fixando a versão exata `24.22.3`.
- Na **Omarchy** (`omarchy`): o método é `preinstalled` (`policy: system`), porque a própria Omarchy gerencia o Node.js pelo `mise`.
- No **Windows** (`windows`): instala o pacote `OpenJS.NodeJS.LTS` pelo WinGet (ou `nodejs-lts` pelo Chocolatey se o WinGet não estiver disponível), exigindo `--allow-elevation`. A inspeção do kit nativo valida que a instalação é uma linha LTS (`process.release.lts`) e que `npm` e `npx` respondem.

O `verify` executa `node --version` (esperando `v24.22.3` nas edições gerenciadas pelo `mise`). Numa segunda execução, se o `verify` já passar, o SetupVibe pula a instalação.

```bash
setupvibe linux install node --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote`, `macos` e `server`:** runtime em `~/.local/share/mise/installs/node/24.22.3/` e shims (`node`, `npm`, `npx`) em `~/.local/share/mise/shims/`.
- **`omarchy`:** gerenciado pelo `mise` da distribuição.
- **`windows`:** `C:\Program Files\nodejs\` e pacotes globais do usuário em `%AppData%\npm\`.

## Guia prático

Confira as versões ativas de `node` e `npm`:

```bash
node --version
npm --version
```

Execute uma expressão JavaScript direto no terminal:

```bash
node -e "console.log(process.version, process.platform)"
```

Instale as dependências de um projeto a partir do `package-lock.json`:

```bash
npm ci
```

Execute um script definido em `package.json`:

```bash
npm run build
```

## Configuração

O `npm` lê configurações do usuário em `~/.npmrc`. O SetupVibe não grava `~/.npmrc`. Para trocar a versão global do Node.js gerenciada pelo `mise`, use `setupvibe <edição> languages set node <versão>`.

## Remover

Em `linux`, `remote`, `macos` e `server`, o `remove` executa `mise unuse --global --yes node`. Se algum item selecionado depender de `node` (como `pnpm`), o SetupVibe exige `--force`. Na Omarchy (`preinstalled`), o SetupVibe recusa a remoção; no Windows, `remove` sai com código 11 indicando o provedor de origem (`winget uninstall --exact --id OpenJS.NodeJS.LTS`).

```bash
setupvibe linux remove node --dry-run
```

## Problemas comuns

- **Outro Node (`nvm`, `/usr/bin/node` ou NodeSource do SetupVibe 1) responde no `PATH`:** o `setupvibe linux doctor` reporta `other-node` ou `legacy-nodesource`. Remova o gerenciador antigo ou coloque `~/.local/share/mise/shims` à frente no `PATH`.
- **Pacotes globais antigos do SetupVibe 1 em `~/.npm-global`:** o `doctor` avisa com `legacy-npm-global`. No SetupVibe 2, os CLIs de IA são instalados pelo `mise`; limpe `~/.npm-global` depois de migrar.
- **No Windows, `doctor` pede Node.js LTS:** acontece quando uma versão não-LTS (ímpar) está instalada. Troque pela linha LTS pelo WinGet (`winget install --exact --id OpenJS.NodeJS.LTS`).

## Links

- [Site oficial](https://nodejs.org/)
- [Documentação oficial](https://nodejs.org/docs/latest/api/)
- Kits que incluem este item: [Laravel PHP](../../kits/laravel-php.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Node e JavaScript](../../kits/javascript.md)
- Itens relacionados: [pnpm](pnpm.md), [Bun](bun.md), [TypeScript](typescript.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install), [Linux CLI (`languages`)](../../../linux/docs/cli.md#bin-languages)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
