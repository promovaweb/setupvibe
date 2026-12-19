# Go

<!-- setupvibe:catalog:start -->

**Go**: Toolchain Go gerenciado pelo mise com dependências de compilação para cgo.

- **Edições:** `linux`, `remote`, `macos`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Go](../itens/languages/go.md) | Linguagens | `linux`, `remote`, `macos` |
| 2 | [Build dependencies](../itens/system/build-deps.md) | Sistema | `linux`, `remote`, `macos` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `go` prepara a máquina para compilar, testar e distribuir serviços, CLIs e bibliotecas em Go, inclusive projetos que usam `cgo`. Ele instala a toolchain oficial do Go pelo `mise` junto com os compiladores e bibliotecas nativas de `build-deps` necessários para ligação com código C.

É voltado para desenvolvimento back-end, engenharia de infraestrutura e criação de ferramentas de linha de comando em Go.

## Antes de começar

- **Edições aceitas:** `linux`, `remote` e `macos`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` para preparar `~/.setupvibe/`, `build-deps` e o `mise`.
- **Permissões e rede:** acesso à internet para baixar a toolchain Go. Em Debian, Ubuntu e Arch, `build-deps` usa `sudo` quando ainda não estiver instalado (em geral o `init` já o instala).

## Passo a passo

Os exemplos abaixo usam `linux`. Troque por `remote` ou `macos` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show go
```

A saída exibe o resumo do kit, a versão fixada do Go e o status de `go` e `build-deps`.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe linux bundle install go --dry-run
```

Você verá os passos previstos sem modificar a máquina. Se `build-deps` já tiver sido concluído no `init`, o plano mostra apenas a instalação do Go pelo `mise`.

### 3. Leia o plano

Confira o papel de cada item do kit:

- [Go](../itens/languages/go.md): instala a toolchain oficial (`go build`, `go test`, `go mod`) pelo `mise`, sem precisar descompactar tarballs manualmente em `/usr/local/go`.
- [Build dependencies](../itens/system/build-deps.md): garante compiladores e cabeçalhos C do sistema para projetos que compilam com `cgo`.

### 4. Instale o kit

```bash
setupvibe linux bundle install go
```

Se `build-deps` já estiver instalado e você quiser garantir a instalação apenas do `go`, o SetupVibe pula `build-deps` automaticamente; caso queira omiti-lo explicitamente, use `--exclude build-deps`.

### 5. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Go** na visão **Pacotes** e pressione `Enter`. Pressione `i` para revisar o plano e confirmar.
- **Na interface web** (`linux` e `remote`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Go** (`/inventory/kit-go`) e clique em **Instalar**.

## Conferir

Valide o inventário e a saúde do ambiente:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirme a toolchain e inicialize um módulo de teste em `/tmp`:

```bash
go version
go env GOVERSION CGO_ENABLED
mkdir -p /tmp/teste-go && cd /tmp/teste-go && go mod init exemplo.com/teste
```

Remova `/tmp/teste-go` depois de confirmar que `go.mod` foi criado sem erro.

## Remover

Remova o `go` conferindo antes com `--dry-run`:

```bash
setupvibe linux remove go --dry-run
setupvibe linux remove go
```

O item `build-deps` faz parte do `init` e o SetupVibe não o remove pelo comando `remove` (a tentativa retorna exit code `10` informando que o SetupVibe precisa dele).

**O que fica na máquina:** o cache de módulos e binários instalados com `go install` em `~/go` (`GOPATH`), o pacote `build-deps` do `init` e os repositórios Go existentes.

## Problemas comuns

- **`go version` ainda mostra uma versão antiga em `/usr/local/go/bin`:** uma instalação manual anterior precede os shims do `mise` no `PATH`. Confirme com `which -a go` e remova `/usr/local/go/bin` do seu `.zshrc.local` ou `.bashrc.local`.
- **Binários instalados com `go install` não são encontrados no terminal:** `$(go env GOPATH)/bin` ainda não está no `PATH`. Confirme com `go env GOPATH` e adicione `export PATH="$(go env GOPATH)/bin:$PATH"` ao arquivo `.local` do seu shell.
- **Falha de compilação em biblioteca que exige `cgo`:** o compilador C não está disponível ou `CGO_ENABLED` está `0`. Confirme com `gcc --version` e `go env CGO_ENABLED`; se faltar o compilador, rode `setupvibe linux install build-deps`.

Veja também [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
