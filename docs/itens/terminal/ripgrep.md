# ripgrep

<!-- setupvibe:catalog:start -->

**ripgrep**: Busca recursiva rápida (`rg`).

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `15.2.0` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `15.2.0` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `15.2.0` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `ripgrep@15.2.0` | - | não |
| `debian` | `mise` | `ripgrep@15.2.0` | - | não |
| `mint` | `mise` | `ripgrep@15.2.0` | - | não |
| `zorin` | `mise` | `ripgrep@15.2.0` | - | não |
| `arch` | `mise` | `ripgrep@15.2.0` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `ripgrep@15.2.0` | - | não |
| `macos` | `mise` | `ripgrep@15.2.0` | - | não |
| `wsl` | `mise` | `ripgrep@15.2.0` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`) `rg --version` (saída esperada: `15.2.0`); (`omarchy`) `rg --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/BurntSushi/ripgrep), [Documentação oficial](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md)

<!-- setupvibe:catalog:end -->

## O que é

O `ripgrep` (`rg`) faz buscas recursivas de texto e expressões regulares em pastas de código muito mais rápido que o `grep`, respeitando `.gitignore` e pulando arquivos binários e ocultos por padrão. Ele integra o kit [Base](../../kits/base.md) e é usado diretamente por editores e agentes de código para pesquisar repositórios.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `ripgrep` pelo `mise` na versão exata `15.2.0` (`ripgrep@15.2.0`), rodando `mise use --global --yes ripgrep@15.2.0` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras nem passos adicionais.

Na edição `omarchy`, o `ripgrep` é marcado como `preinstalled` porque já vem na distribuição; o SetupVibe apenas verifica o binário.

A verificação executa `rg --version` e confere `15.2.0` nas edições gerenciadas pelo `mise` ou código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install ripgrep --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** binário em `~/.local/share/mise/installs/ripgrep/15.2.0/`, shim em `~/.local/share/mise/shims/rg` e entrada global em `~/.config/mise/config.toml`.
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/rg`.
- **Configuração opcional do usuário:** qualquer arquivo apontado pela variável `RIPGREP_CONFIG_PATH` (por exemplo `~/.ripgreprc`).

## Guia prático

Confira a versão instalada:

```bash
rg --version
```

Procure um termo em todo o repositório, ignorando o que está no `.gitignore`:

```bash
rg "TODO" src/
```

Restrinja a busca a um tipo de arquivo (`-t`):

```bash
rg -t ts "resolveInstall"
```

Liste apenas os caminhos dos arquivos que contêm o termo (`-l`):

```bash
rg -l "console.log"
```

Mostre duas linhas de contexto antes e depois de cada ocorrência (`-C 2`) ignorando maiúsculas e minúsculas (`-i`):

```bash
rg -i -C 2 "timeout"
```

Inclua arquivos ocultos (`--hidden`) e ignorados pelo `.gitignore` (`--no-ignore`):

```bash
rg --hidden --no-ignore "API_KEY"
```

## Configuração

O SetupVibe não grava arquivo de configuração para o `ripgrep` nem define chaves específicas para ele. Se quiser aplicar flags padrão (como `--smart-case`), crie `~/.ripgreprc` e exporte `RIPGREP_CONFIG_PATH="$HOME/.ripgreprc"` em `~/.zshrc.local`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove ripgrep --dry-run
```

Nas edições `linux`, `remote` e `macos`, a remoção executa `mise unuse --global --yes ripgrep`, retirando o item da configuração global do `mise` e removendo o shim `rg`. Na `omarchy`, a remoção é recusada porque o binário pertence à distribuição. Itens adotados exigem `--force`.

## Problemas comuns

- **A busca não encontra um termo dentro de um arquivo oculto ou em `.env`:** o `rg` pula dotfiles e arquivos do `.gitignore` por padrão. Confirme rodando `rg --hidden --no-ignore "<termo>"`.
- **Outro `rg` responde antes no `PATH`:** o `setupvibe linux doctor` reporta `other-ripgrep`. Confira com `which -a rg` e remova a cópia antiga ou coloque `~/.local/share/mise/shims` primeiro no `PATH`.
- **Caracteres especiais de regex falham na busca literal:** passe `-F` (`--fixed-strings`) para buscar o texto exatamente como escrito, por exemplo `rg -F "foo[0]"`.

## Links

- [Repositório oficial do ripgrep](https://github.com/BurntSushi/ripgrep)
- [Guia do usuário do ripgrep](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md)
- Kit: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
