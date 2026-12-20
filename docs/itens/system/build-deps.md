# Build dependencies

<!-- setupvibe:catalog:start -->

**Build dependencies**: Compiladores e bibliotecas de que o mise precisa para compilar linguagens como o Ruby.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `macos` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `omarchy` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `linux` | `distro` | `distro` | padrão | `essencial`, `remoto` |
| `server` | `distro` | `distro` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | sim |
| `debian` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | sim |
| `mint` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | sim |
| `zorin` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | sim |
| `arch` | `native` | `base-devel`, `git`, `curl`, `wget`, `unzip`, `xz`, `file`, `procps-ng`, `ca-certificates`, `gnupg`, `openssl`, `zlib`, `bzip2`, `readline`, `sqlite`, `ncurses`, `libffi`, `libyaml`, `libxml2`, `xmlsec`, `tk`, `autoconf`, `bison`, `llvm` | - | sim |
| `omarchy` | `native` | `base-devel`, `git`, `curl`, `wget`, `unzip`, `openssl`, `zlib`, `readline`, `sqlite`, `libyaml`, `libffi`, `tk` | - | não |
| `bluefin` | `brew` | `gcc`, `make`, `pkgconf`, `autoconf`, `bison`, `openssl@3`, `zlib`, `bzip2`, `readline`, `sqlite`, `ncurses`, `libffi`, `libyaml`, `libxml2`, `xz` | - | não |
| `macos` | `native` | `xcode-command-line-tools` | - | não |
| `wsl` | `native` | `build-essential`, `git`, `curl`, `wget`, `unzip`, `xz-utils`, `file`, `procps`, `ca-certificates`, `gnupg`, `libssl-dev`, `zlib1g-dev`, `libbz2-dev`, `libreadline-dev`, `libsqlite3-dev`, `libncurses-dev`, `libffi-dev`, `liblzma-dev`, `libyaml-dev`, `libxml2-dev`, `libxmlsec1-dev`, `tk-dev`, `autoconf`, `bison`, `llvm` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `git --version`
- **Kits:** [Base](../../kits/base.md), [Laravel Go](../../kits/laravel-go.md), [Laravel Rust](../../kits/laravel-rust.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md)
- **Links oficiais:** [Site oficial](https://mise.jdx.dev/)

<!-- setupvibe:catalog:end -->

## O que é

`build-deps` agrupa compiladores, utilitários de extração, certificados e bibliotecas de desenvolvimento (`C`, OpenSSL, zlib, readline, SQLite, libffi, libyaml, libxml2 e ferramentas de build). Ele está no SetupVibe porque runtimes compilados a partir do código-fonte pelo `mise`, como o Ruby e o PHP, além de pacotes nativos com `cgo` ou extensões em C, dependem desses cabeçalhos e ferramentas. É um item `initOnly`, preparado na etapa `init` antes de qualquer linguagem.

## Como o SetupVibe instala

O SetupVibe instala esse conjunto pelo gerenciador nativo de cada sistema operacional durante `setupvibe <edição> init`, sem fixar versão individual (`policy: distro`):

- Em **Ubuntu, Debian, Linux Mint, Zorin OS e WSL** (`linux`, `remote`, `server`): atualiza o índice do APT (`apt-get update`) e instala os pacotes com `apt-get install -y` usando `sudo`.
- Em **Arch Linux** (`linux`, `server`): executa `pacman -Syu --noconfirm` e instala `base-devel` e as bibliotecas equivalentes com `pacman -S --needed --noconfirm` usando `sudo`.
- Na **Omarchy** (`omarchy`): usa `omarchy pkg add` com o conjunto reduzido de pacotes da distribuição, sem pedir `sudo` ao SetupVibe.
- No **Bluefin / Universal Blue** (`linux`): instala as fórmulas pelo Homebrew (`brew install`) sem `sudo`, evitando camadas `rpm-ostree`.
- No **macOS** (`macos`): instala os Xcode Command Line Tools de forma não interativa via `softwareupdate -i` (com `sudo`), pulando o passo quando `xcode-select -p` já retorna sucesso.

Não há dependências anteriores. O `verify` confere se `git --version` retorna código 0. Numa segunda execução, os gerenciadores nativos mantêm os pacotes já instalados sem reinstalar o que está presente (e o passo de `init` reconhece o pré-requisito concluído).

```bash
setupvibe linux show build-deps
setupvibe linux init --dry-run
```

## Onde ficam os arquivos

Os binários e bibliotecas ficam nos diretórios padrão de cada sistema:

- **Debian, Ubuntu, Mint, Zorin, WSL e Arch/Omarchy:** binários em `/usr/bin`, cabeçalhos em `/usr/include` e bibliotecas em `/usr/lib`.
- **Bluefin:** prefixo do Homebrew (`/home/linuxbrew/.linuxbrew/bin`, `include` e `lib`).
- **macOS:** `/Library/Developer/CommandLineTools/`.

## Guia prático

Esses pacotes são usados em segundo plano por [mise](mise.md), [Ruby](../../itens/languages/ruby.md), [PHP](../../itens/languages/php.md) (junto com [PHP build dependencies](php-build-deps.md)), [Go](../../itens/languages/go.md) (quando usa `cgo`) e [Rust](../../itens/languages/rust.md).

Confira o compilador C e o `make` no Linux:

```bash
gcc --version
make --version
```

Confira os Command Line Tools no macOS:

```bash
xcode-select -p
clang --version
```

Confira as utilidades básicas exigidas pelos instaladores e downloads verificados do SetupVibe:

```bash
git --version
curl --version
unzip -v | head -n 1
```

Confira se o `pkg-config` localiza as bibliotecas de desenvolvimento no Linux:

```bash
pkg-config --modversion openssl zlib libffi
```

## Configuração

O SetupVibe não grava arquivo de configuração próprio para `build-deps`, e nenhuma chave de `settings.json` altera esse item.

## Remover

Como `build-deps` é marcado com `initOnly`, o SetupVibe recusa a remoção pelo `remove` porque o próprio ambiente depende desses pacotes e outros programas do sistema também os usam. Você pode conferir o comportamento com:

```bash
setupvibe linux remove build-deps --dry-run
```

Se precisar remover manualmente algum pacote específico, faça isso pelo gerenciador nativo do sistema (`apt`, `pacman` ou `brew`), sabendo que compilações futuras no `mise` podem falhar.

## Problemas comuns

- **Trava do APT durante `init` em VMs recém-criadas:** aparece erro de lock do `dpkg` ou `apt`. O SetupVibe usa `DPkg::Lock::Timeout=600` e faz até três tentativas; se o processo `unattended-upgrades` travar, confira com `ps aux | grep -E 'apt|dpkg'` e aguarde a conclusão antes de repetir `setupvibe linux init`.
- **Compilação de Ruby ou extensão nativa falha por cabeçalho ausente:** em geral ocorre quando `init` foi pulado ou uma biblioteca foi removida manualmente. Confirme com `setupvibe linux doctor` (achado `init`) e rode `setupvibe linux init` para reinstalar os pacotes faltantes.
- **macOS sem licença aceita ou caminho inválido do Xcode CLT:** comandos como `git` ou `clang` pedem a instalação dos Command Line Tools. Confirme com `xcode-select -p` e rode `sudo xcode-select --install` ou `setupvibe macos init`.

## Links

- [Site oficial do mise](https://mise.jdx.dev/)
- Kits que incluem este item: [Base](../../kits/base.md), [Go](../../kits/go.md), [Rust](../../kits/rust.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`init`)](../../../linux/docs/cli.md#bin-init)

Voltar para [Sistema](README.md) ou para a [documentação principal](../../README.md).
