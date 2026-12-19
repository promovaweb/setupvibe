# Rust

<!-- setupvibe:catalog:start -->

**Rust**: Toolchain Rust pelo mise (rustc e cargo) com compiladores para ligação nativa.

- **Edições:** `linux`, `remote`, `macos`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Rust](../itens/languages/rust.md) | Linguagens | `linux`, `remote`, `macos` |
| 2 | [Build dependencies](../itens/system/build-deps.md) | Sistema | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `rust` monta o ambiente de compilação Rust com `rustc` e `cargo` gerenciado pelo `mise` junto com os compiladores e bibliotecas nativas (`build-deps`) exigidos pelo linker nativo. Ele prepara a máquina para compilar binários nativos, WebAssembly e crates com dependências em C.

É indicado para desenvolvimento de sistemas de alto desempenho, CLIs e serviços em Rust nas edições `linux`, `remote` e `macos`.

## Antes de começar

- **Edições aceitas:** `linux`, `remote` e `macos`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` para preparar `~/.setupvibe/`, `build-deps` e o `mise`.
- **Permissões e rede:** acesso à internet para baixar a toolchain via `rustup`/`mise`. Em Debian, Ubuntu e Arch, `build-deps` usa `sudo` caso ainda não tenha sido instalado pelo `init`.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque por `remote` ou `macos` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show rust
```

Você verá a descrição do kit, a versão fixada do Rust e o status de `rust` e `build-deps`.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe linux bundle install rust --dry-run
```

O comando exibe o plano de instalação sem alterar a máquina e avisa caso já exista uma cópia anterior de `rustc` ou `cargo` no `PATH` (por exemplo em `~/.cargo/bin`).

### 3. Leia o plano

Confira o que cada item entrega:

- [Rust](../itens/languages/rust.md): instala a toolchain Rust (`rustc` e `cargo`) via `rustup` gerenciada pelo `mise`.
- [Build dependencies](../itens/system/build-deps.md): fornece compiladores e cabeçalhos nativos necessários para o linker ao compilar crates.

### 4. Instale o kit

```bash
setupvibe linux bundle install rust
```

Itens já válidos são pulados automaticamente; se quiser omitir `build-deps` de forma explícita, passe `--exclude build-deps`.

### 5. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Rust** na visão **Pacotes** e pressione `Enter`. Pressione `i` para revisar o plano e confirmar.
- **Na interface web** (`linux` e `remote`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Rust** (`/inventory/kit-rust`) e clique em **Instalar**.

## Conferir

Valide o inventário e o estado do ambiente:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirme as versões e crie um crate de teste curto em `/tmp`:

```bash
rustc --version
cargo --version
cargo new /tmp/teste-rust
cargo check --manifest-path /tmp/teste-rust/Cargo.toml
```

Apague `/tmp/teste-rust` após confirmar que `cargo check` terminou com código `0`.

## Remover

Remova o `rust` conferindo antes com `--dry-run`:

```bash
setupvibe linux remove rust --dry-run
setupvibe linux remove rust
```

O item `build-deps` faz parte do `init` e o SetupVibe não o remove pelo comando `remove` (a tentativa retorna exit code `10` informando que o SetupVibe precisa dele).

**O que fica na máquina:** o cache de crates e binários instalados com `cargo install` em `~/.cargo`, as toolchains salvas em `~/.rustup`, o pacote `build-deps` do `init` e os seus projetos Rust.

## Problemas comuns

- **Erro `linker 'cc' not found` ao rodar `cargo build` ou `cargo check`:** os compiladores nativos de `build-deps` estão ausentes. Confirme com `which cc` e instale com `setupvibe linux install build-deps`.
- **`rustc --version` responde de uma instalação antiga em `~/.cargo/bin`:** a pasta `~/.cargo/bin` está antes dos shims do `mise` no `PATH`. Confirme com `which -a rustc cargo` e ajuste a ordem do `PATH` no seu arquivo `.local`.
- **Binários instalados via `cargo install` não aparecem no terminal:** `~/.cargo/bin` não está no `PATH`. Confirme com `echo "$PATH"` e adicione `export PATH="$HOME/.cargo/bin:$PATH"` ao arquivo `.local` do seu shell.

Veja também [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
