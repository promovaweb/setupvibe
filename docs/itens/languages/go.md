# Go

<!-- setupvibe:catalog:start -->

**Go**: Toolchain do Go.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.27.4` | `exact` | opcional | - |
| `macos` | `1.27.4` | `exact` | opcional | - |
| `linux` | `1.27.4` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `go@1.27.4` | - | não |
| `debian` | `mise` | `go@1.27.4` | - | não |
| `mint` | `mise` | `go@1.27.4` | - | não |
| `zorin` | `mise` | `go@1.27.4` | - | não |
| `arch` | `mise` | `go@1.27.4` | - | não |
| `bluefin` | `mise` | `go@1.27.4` | - | não |
| `macos` | `mise` | `go@1.27.4` | - | não |
| `wsl` | `mise` | `go@1.27.4` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `go version` (saída esperada: `go1.27.4`)
- **Kits:** [Go](../../kits/go.md)
- **Links oficiais:** [Site oficial](https://go.dev/), [Documentação oficial](https://go.dev/doc/)

<!-- setupvibe:catalog:end -->

## O que é

Go é uma linguagem compilada voltada para serviços de rede, CLIs e ferramentas de infraestrutura com binários estáticos. Ela está no SetupVibe instalada pelo `mise` na versão exata `1.27.4`, evitando pacotes defasados dos repositórios da distribuição.

## Como o SetupVibe instala

O SetupVibe instala o Go pelo `mise` nas edições `linux`, `remote` e `macos`, sem `sudo` e sem dependências anteriores (para projetos com `cgo`, o kit [Go](../../kits/go.md) inclui também [Build dependencies](../system/build-deps.md)):

- Executa `mise use --global --yes go@1.27.4` com `MISE_LOCKFILE=false`, baixando o tarball oficial do Go para o sistema operacional e arquitetura da máquina.

O `verify` executa `go version` e espera `go1.27.4`. Numa segunda execução, se `go version` já retornar `go1.27.4`, o SetupVibe pula a instalação, salvo quando `--force` é informado.

```bash
setupvibe linux install go --dry-run
```

## Onde ficam os arquivos

- **Toolchain:** `~/.local/share/mise/installs/go/1.27.4/`
- **Shims:** `~/.local/share/mise/shims/go` e `~/.local/share/mise/shims/gofmt`
- **Workspace padrão (`GOPATH`):** `~/go/` (`~/go/bin` para binários instalados via `go install` e `~/go/pkg/mod` para cache de módulos)

## Guia prático

Confira a versão instalada do Go:

```bash
go version
```

Inicialize um módulo Go na pasta do projeto:

```bash
go mod init exemplo
```

Execute todos os testes do módulo atual:

```bash
go test ./...
```

Compile o pacote atual em um binário local:

```bash
go build .
```

Formate o código seguindo o padrão oficial do Go:

```bash
gofmt -w .
```

## Configuração

O Go armazena variáveis de ambiente persistentes em `~/.config/go/env` (editáveis via `go env -w`). O SetupVibe não altera `~/.config/go/env`. Para trocar a versão global do Go pelo `mise`, use `setupvibe <edição> languages set go <versão>`.

## Remover

O `remove` executa `mise unuse --global --yes go`, removendo os shims e a entrada em `~/.config/mise/config.toml`. O cache de módulos em `~/go/pkg/mod` e binários em `~/go/bin` permanecem até serem apagados manualmente.

```bash
setupvibe linux remove go --dry-run
```

## Problemas comuns

- **Cópia antiga do SetupVibe 1 em `~/.local/go`:** o `setupvibe linux doctor` reporta `legacy-go`. Depois de confirmar que o Go pelo `mise` funciona (`go version`), remova o diretório legado com `rm -rf ~/.local/go`.
- **Binários instalados com `go install` não são encontrados no terminal:** `~/go/bin` ainda não está no `PATH`. Adicione `export PATH="$HOME/go/bin:$PATH"` em `~/.zshrc.local` (ou `~/.bashrc.local` na Omarchy).
- **Falha de compilação ao usar pacotes com `cgo`:** falta compilador C. Confirme com `gcc --version` e garanta que `build-deps` esteja instalado via `setupvibe linux init`.

## Links

- [Site oficial](https://go.dev/)
- [Documentação oficial](https://go.dev/doc/)
- Kits que incluem este item: [Go](../../kits/go.md)
- Itens relacionados: [Build dependencies](../system/build-deps.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install), [Linux CLI (`languages`)](../../../linux/docs/cli.md#bin-languages)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
