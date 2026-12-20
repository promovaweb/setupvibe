# Laravel Go

<!-- setupvibe:catalog:start -->

**Laravel Go**: Stack Laravel for Go com Go 1.27, dependências de compilação, Laravel CLI oficial, Node.js e pnpm.

- **Edições:** `linux`, `remote`, `macos`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Go](../itens/languages/go.md) | Linguagens | `linux`, `remote`, `macos` |
| 2 | [Build dependencies](../itens/system/build-deps.md) | Sistema | `linux`, `remote`, `macos` |
| 3 | [Laravel CLI](../itens/languages/laravel-installer.md) | Linguagens | `linux`, `remote`, `macos` |
| 4 | [Node.js](../itens/languages/node.md) | Linguagens | `linux`, `remote`, `macos` |
| 5 | [pnpm](../itens/languages/pnpm.md) | Linguagens | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `laravel-go` prepara o ambiente para criar, compilar e rodar aplicações Laravel for Go (`go.laravel.com`) com front-end Inertia e Vite, sem instalar PHP nem Composer. Ele reúne a toolchain Go 1.27 gerenciada pelo `mise`, as dependências nativas de compilação (`build-deps`) para cgo, o Laravel CLI oficial (`laravel new --go`), o Node.js LTS e o pnpm.

É indicado para quem desenvolve aplicações web, APIs e serviços com Laravel for Go nas edições `linux`, `remote` ou `macos`.

## Antes de começar

- **Edições aceitas:** `linux`, `remote` e `macos`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` antes de instalar o kit para garantir o `mise` e o diretório `~/.setupvibe/`.
- **Versão do Go:** o Laravel for Go exige Go 1.27; o inventário do SetupVibe fixa a versão `1.27.4` pelo `mise`.
- **Permissões:** `build-deps` instala compiladores e cabeçalhos nativos com `sudo` em Debian, Ubuntu e Arch.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque `linux` por `remote` ou `macos` conforme a sua máquina.

### 1. Inspecione o kit e simule a instalação

```bash
setupvibe linux bundle show laravel-go
setupvibe linux bundle install laravel-go --dry-run
```

O plano lista os cinco itens na ordem de instalação (`go`, `build-deps`, `laravel-installer`, `node` e `pnpm`) sem incluir PHP nem Composer.

### 2. Instale o kit

```bash
setupvibe linux bundle install laravel-go
```

Se preferir usar `npm` ou `bun` no front-end, omita o `pnpm` com `--exclude`:

```bash
setupvibe linux bundle install laravel-go --exclude pnpm
```

### 3. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` no `PATH`.

### 4. Crie o projeto e confira o `go.mod`

```bash
laravel new --go meu-app
cd meu-app
```

Antes do primeiro comando `go`, abra o `go.mod` e garanta a linha `toolchain go1.27.0` (ou a versão instalada pelo `mise`, como `go1.27.4`), porque o esqueleto gerado por `laravel new --go` pode gravar apenas `go 1.27` e fazer uma toolchain mais antiga tentar baixar `go1.27`:

```text
go 1.27
toolchain go1.27.0
```

### 5. Instale as dependências do front-end e rode a aplicação

```bash
pnpm install
go run .
```

Para validar os testes de feature do projeto:

```bash
go test ./...
```

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), escolha o cartão **Laravel Go** e pressione `Enter`. Pressione `i` para revisar o plano e confirmar.
- **Na interface web** (`linux` e `remote`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Laravel Go** (`/inventory/kit-laravel-go`) e clique em **Instalar**.

## Conferir

Confirme o estado do inventário e as versões das ferramentas:

```bash
setupvibe linux check
setupvibe linux doctor
go version
laravel --version
pnpm -v
```

## Remover

Remova os itens que não precisar mais, começando pela prévia com `--dry-run`:

```bash
setupvibe linux remove laravel-installer go pnpm --dry-run
setupvibe linux remove laravel-installer go pnpm
```

`build-deps` e `node` permanecem na máquina por padrão se forem usados por outros kits ou pelo perfil `essencial`.

## Problemas comuns

- **Erro de versão do Go ao rodar `go run .` ou `go test ./...`:** o `go.mod` trouxe apenas `go 1.27` sem `toolchain`, ou outro `go` do sistema está à frente do `mise` no `PATH`. Confirme com `which -a go` e `go version`, adicione `toolchain go1.27.0` ao `go.mod` e garanta `~/.local/share/mise/shims` no início do `PATH`.
- **Falha de compilação com cgo:** faltam compiladores ou cabeçalhos nativos. Rode `setupvibe linux install build-deps` e tente novamente.
- **`laravel new --go` não reconhece a opção `--go`:** um binário antigo do `laravel/installer` do Composer está à frente no `PATH`. Confirme com `which -a laravel` e remova o pacote antigo com `composer global remove laravel/installer`.

Veja também [Laravel PHP](laravel-php.md), [Laravel Rust](laravel-rust.md), [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
