# Bun

<!-- setupvibe:catalog:start -->

**Bun**: Runtime e conjunto de ferramentas JavaScript.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.4.5` | `exact` | opcional | - |
| `macos` | `1.4.5` | `exact` | opcional | - |
| `linux` | `1.4.5` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `bun@1.4.5` | - | não |
| `debian` | `mise` | `bun@1.4.5` | - | não |
| `mint` | `mise` | `bun@1.4.5` | - | não |
| `zorin` | `mise` | `bun@1.4.5` | - | não |
| `arch` | `mise` | `bun@1.4.5` | - | não |
| `bluefin` | `mise` | `bun@1.4.5` | - | não |
| `macos` | `mise` | `bun@1.4.5` | - | não |
| `wsl` | `mise` | `bun@1.4.5` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `bun --version` (saída esperada: `1.4.5`)
- **Kits:** [Node e JavaScript](../../kits/javascript.md)
- **Links oficiais:** [Site oficial](https://bun.sh/), [Documentação oficial](https://bun.sh/docs)

<!-- setupvibe:catalog:end -->

## O que é

O Bun é um runtime JavaScript e TypeScript com gerenciador de pacotes, bundler e executor de testes embutidos em um único binário. Ele está no SetupVibe na versão exata `1.4.5` para executar projetos modernos em TypeScript e ferramentas da Promovaweb (como o próprio SetupVibe v2).

## Como o SetupVibe instala

O SetupVibe instala o Bun pelo `mise` nas edições `linux`, `remote` e `macos`, sem `sudo` e sem dependências anteriores:

- Executa `mise use --global --yes bun@1.4.5` com `MISE_LOCKFILE=false`, baixando o binário pré-compilado oficial para a arquitetura da máquina.

O `verify` executa `bun --version` e espera `1.4.5`. Numa segunda execução, se `bun --version` já retornar a versão esperada, o SetupVibe pula a instalação, salvo quando `--force` é informado.

```bash
setupvibe linux install bun --dry-run
```

## Onde ficam os arquivos

- **Runtime:** `~/.local/share/mise/installs/bun/1.4.5/`
- **Shims:** `~/.local/share/mise/shims/bun` e `~/.local/share/mise/shims/bunx`
- **Cache de pacotes:** `~/.bun/install/cache/`

## Guia prático

Confira a versão instalada do Bun:

```bash
bun --version
```

Inicie um projeto novo com TypeScript configurado:

```bash
bun init -y
```

Execute um arquivo TypeScript diretamente sem etapa de compilação manual:

```bash
bun index.ts
```

Adicione uma dependência e rode a suíte de testes embutida:

```bash
bun add zod
bun test
```

## Configuração

O Bun lê configurações opcionais em `bunfig.toml` (no projeto ou em `~/.bunfig.toml`). O SetupVibe não grava `bunfig.toml`. Para trocar a versão global pelo `mise`, use `setupvibe <edição> languages set bun <versão>`.

## Remover

O `remove` executa `mise unuse --global --yes bun`, removendo o shim e a entrada em `~/.config/mise/config.toml`. O cache em `~/.bun/install/cache/` permanece até ser apagado manualmente.

```bash
setupvibe linux remove bun --dry-run
```

## Problemas comuns

- **Outra instalação em `~/.bun/bin/bun` aparece antes do `mise`:** se você instalou o Bun pelo script oficial antes do SetupVibe, o `setupvibe linux doctor` reporta `other-bun`. Remova `~/.bun/bin` do `PATH` ou apague o binário antigo para usar a versão fixada pelo `mise`.
- **Erro `Illegal instruction` em CPUs x86_64 muito antigas sem AVX2:** o build padrão do Bun exige AVX2; verifique as flags da CPU com `grep -o avx2 /proc/cpuinfo | head -n 1`.

## Links

- [Site oficial](https://bun.sh/)
- [Documentação oficial](https://bun.sh/docs)
- Kits que incluem este item: [Node e JavaScript](../../kits/javascript.md)
- Itens relacionados: [Node.js](node.md), [pnpm](pnpm.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install), [Linux CLI (`languages`)](../../../linux/docs/cli.md#bin-languages)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
