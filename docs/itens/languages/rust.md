# Rust

<!-- setupvibe:catalog:start -->

**Rust**: Toolchain do Rust pelo rustup, gerenciada pelo mise.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.99.1` | `exact` | opcional | - |
| `macos` | `1.99.1` | `exact` | opcional | - |
| `linux` | `1.99.1` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `rust@1.99.1` | - | não |
| `debian` | `mise` | `rust@1.99.1` | - | não |
| `mint` | `mise` | `rust@1.99.1` | - | não |
| `zorin` | `mise` | `rust@1.99.1` | - | não |
| `arch` | `mise` | `rust@1.99.1` | - | não |
| `bluefin` | `mise` | `rust@1.99.1` | - | não |
| `macos` | `mise` | `rust@1.99.1` | - | não |
| `wsl` | `mise` | `rust@1.99.1` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `rustc --version` (saída esperada: `1.99.1`)
- **Kits:** [Laravel Rust](../../kits/laravel-rust.md), [Rust](../../kits/rust.md)
- **Links oficiais:** [Site oficial](https://www.rust-lang.org/), [Documentação oficial](https://doc.rust-lang.org/book/)

<!-- setupvibe:catalog:end -->

## O que é

Rust é uma linguagem compilada focada em desempenho e segurança de memória, acompanhada pelo compilador `rustc` e pelo gerenciador de pacotes e build `cargo`. Ela está no SetupVibe na versão exata `1.99.1` via `mise`, pronta para compilar projetos Rust e ferramentas nativas do ecossistema.

## Como o SetupVibe instala

O SetupVibe instala o Rust pelo `mise` nas edições `linux`, `remote` e `macos`, sem `sudo` e sem dependências anteriores (o kit [Rust](../../kits/rust.md) inclui também [Build dependencies](../system/build-deps.md) para linkagem C):

- Executa `mise use --global --yes rust@1.99.1` com `MISE_LOCKFILE=false`, baixando a toolchain oficial (`rustc`, `cargo`, `rustfmt` e `clippy`).

O `verify` executa `rustc --version` esperando `1.99.1`. Numa segunda execução, se `rustc --version` já retornar `1.99.1`, o SetupVibe pula a instalação, salvo quando `--force` é informado.

```bash
setupvibe linux install rust --dry-run
```

## Onde ficam os arquivos

- **Toolchain:** `~/.local/share/mise/installs/rust/1.99.1/` (e dados do `rustup`/`cargo` em `~/.rustup/` e `~/.cargo/` quando usados).
- **Shims:** `~/.local/share/mise/shims/rustc` e `~/.local/share/mise/shims/cargo`.

## Guia prático

Confira as versões instaladas de `rustc` e `cargo`:

```bash
rustc --version
cargo --version
```

Crie um novo projeto binário em Rust:

```bash
cargo new ola
```

Compile e execute o projeto:

```bash
cd ola
cargo run
```

Execute os testes unitários e de integração do projeto:

```bash
cargo test
```

Verifique as toolchains ativas (quando `rustup` está presente):

```bash
rustup show
```

## Configuração

Configurações globais do Cargo ficam em `~/.cargo/config.toml`. O SetupVibe não altera `~/.cargo/config.toml`. Para trocar a versão global do Rust pelo `mise`, use `setupvibe <edição> languages set rust <versão>`.

## Remover

O `remove` executa `mise unuse --global --yes rust`, removendo os shims e a entrada em `~/.config/mise/config.toml`. O cache de crates em `~/.cargo/` permanece até ser apagado manualmente.

```bash
setupvibe linux remove rust --dry-run
```

## Problemas comuns

- **Erro `linker 'cc' not found` ao rodar `cargo build`:** falta o compilador C e o linker do sistema. Confirme com `cc --version` e rode `setupvibe linux init` para instalar `build-deps`.
- **Outra instalação em `~/.cargo/bin/rustc` tem prioridade sobre o `mise`:** o `setupvibe linux doctor` reporta `other-rust`. Ajuste o `PATH` para que `~/.local/share/mise/shims` venha antes de `~/.cargo/bin` ou remova a cópia duplicada.

## Links

- [Site oficial](https://www.rust-lang.org/)
- [Livro oficial (The Rust Programming Language)](https://doc.rust-lang.org/book/)
- Kits que incluem este item: [Rust](../../kits/rust.md)
- Itens relacionados: [Build dependencies](../system/build-deps.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install), [Linux CLI (`languages`)](../../../linux/docs/cli.md#bin-languages)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
