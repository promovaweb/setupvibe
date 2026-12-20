# Laravel Rust

<!-- setupvibe:catalog:start -->

**Laravel Rust**: Stack Laravel for Rust com Rust, dependências de compilação, Laravel CLI oficial, Node.js e pnpm.

- **Edições:** `linux`, `remote`, `macos`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Rust](../itens/languages/rust.md) | Linguagens | `linux`, `remote`, `macos` |
| 2 | [Build dependencies](../itens/system/build-deps.md) | Sistema | `linux`, `remote`, `macos` |
| 3 | [Laravel CLI](../itens/languages/laravel-installer.md) | Linguagens | `linux`, `remote`, `macos` |
| 4 | [Node.js](../itens/languages/node.md) | Linguagens | `linux`, `remote`, `macos` |
| 5 | [pnpm](../itens/languages/pnpm.md) | Linguagens | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `laravel-rust` prepara o ambiente para criar, compilar e rodar aplicações Laravel for Rust (`laravel-rust`) com front-end Inertia e Vite, sem instalar PHP nem Composer. Ele instala a toolchain Rust (`rustc` e `cargo`) pelo `mise`, as dependências nativas de compilação (`build-deps`) para ligação de crates, o Laravel CLI oficial (`laravel new --rust`), o Node.js LTS e o pnpm.

É indicado para quem desenvolve aplicações web, APIs e serviços com Laravel for Rust nas edições `linux`, `remote` ou `macos`.

## Antes de começar

- **Edições aceitas:** `linux`, `remote` e `macos`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` antes de instalar o kit para garantir o `mise` e o diretório `~/.setupvibe/`.
- **Versão do Rust:** o esqueleto `laravel/rust` exige o `rust-version` declarado no `Cargo.toml`; o inventário do SetupVibe fixa a toolchain `1.99.1` pelo `mise`.
- **Permissões:** `build-deps` instala compiladores e linker nativos com `sudo` em Debian, Ubuntu e Arch.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque `linux` por `remote` ou `macos` conforme a sua máquina.

### 1. Inspecione o kit e simule a instalação

```bash
setupvibe linux bundle show laravel-rust
setupvibe linux bundle install laravel-rust --dry-run
```

O plano lista os cinco itens na ordem de instalação (`rust`, `build-deps`, `laravel-installer`, `node` e `pnpm`) sem incluir PHP nem Composer.

### 2. Instale o kit

```bash
setupvibe linux bundle install laravel-rust
```

Se preferir usar `npm` ou `bun` no front-end, omita o `pnpm` com `--exclude`:

```bash
setupvibe linux bundle install laravel-rust --exclude pnpm
```

### 3. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` no `PATH`.

### 4. Crie o primeiro projeto Laravel Rust e rode a aplicação

O Laravel CLI `0.5.5` traz a opção `--rust` para gerar o projeto sem perguntas:

```bash
laravel new --rust meu-app
cd meu-app
pnpm install
cargo run
```

Para rodar a suíte de testes do projeto:

```bash
cargo test
```

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), escolha o cartão **Laravel Rust** e pressione `Enter`. Pressione `i` para revisar o plano e confirmar.
- **Na interface web** (`linux` e `remote`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Laravel Rust** (`/inventory/kit-laravel-rust`) e clique em **Instalar**.

## Conferir

Confirme o estado do inventário e as versões das ferramentas:

```bash
setupvibe linux check
setupvibe linux doctor
rustc --version
cargo --version
laravel --version
pnpm -v
```

## Remover

Remova os itens que não precisar mais, começando pela prévia com `--dry-run`:

```bash
setupvibe linux remove laravel-installer rust pnpm --dry-run
setupvibe linux remove laravel-installer rust pnpm
```

`build-deps` e `node` permanecem na máquina por padrão se forem usados por outros kits ou pelo perfil `essencial`.

## Problemas comuns

- **Erro de linker (`cc` não encontrado) ao rodar `cargo run`:** faltam os compiladores nativos do sistema. Rode `setupvibe linux install build-deps` e tente novamente.
- **`laravel new --rust` não reconhece a opção `--rust`:** um binário antigo do `laravel/installer` do Composer está à frente no `PATH`. Confirme com `which -a laravel`, remova o pacote legado com `composer global remove laravel/installer` e valide `laravel --version` (esperado: `Laravel CLI 0.5.5`).
- **Compilação falha por versão mínima do Rust:** confirme `rustc --version` e `which -a rustc` para garantir que o shim do `mise` está à frente de qualquer `rustc` do sistema.

Veja também [Laravel PHP](laravel-php.md), [Laravel Go](laravel-go.md), [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
