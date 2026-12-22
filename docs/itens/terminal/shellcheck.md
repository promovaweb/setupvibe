# ShellCheck

<!-- setupvibe:catalog:start -->

**ShellCheck**: Ferramenta de análise estática e lint para scripts sh e bash.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `distro` | `distro` | opcional | - |
| `macos` | `distro` | `distro` | opcional | - |
| `omarchy` | `distro` | `distro` | opcional | - |
| `linux` | `distro` | `distro` | opcional | - |
| `server` | `distro` | `distro` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `native` | `shellcheck` | - | sim |
| `debian` | `native` | `shellcheck` | - | sim |
| `mint` | `native` | `shellcheck` | - | sim |
| `zorin` | `native` | `shellcheck` | - | sim |
| `arch` | `native` | `shellcheck` | - | sim |
| `omarchy` | `native` | `shellcheck` | - | não |
| `bluefin` | `brew` | `shellcheck` | - | não |
| `macos` | `brew` | `shellcheck` | - | não |
| `wsl` | `native` | `shellcheck` | - | sim |

- **Dependências:** Nenhuma.
- **Verificação:** `shellcheck --version` (saída esperada: `ShellCheck`)
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://www.shellcheck.net/), [Documentação oficial](https://github.com/koalaman/shellcheck)

<!-- setupvibe:catalog:end -->

## O que é

O ShellCheck é a ferramenta de análise estática e lint para scripts `sh` e `bash`. Ele identifica problemas de aspas, expansões inseguras e erros de portabilidade antes da execução e integra o kit `base` do SetupVibe.

## Como o SetupVibe instala

O SetupVibe usa o gerenciador nativo oficial de cada sistema:

- **Debian, Ubuntu, Mint, Zorin, WSL e Server:** pacote `shellcheck` via `apt-get` (pede `sudo`).
- **Arch Linux:** pacote `shellcheck` via `pacman` (pede `sudo`).
- **Omarchy:** pacote `shellcheck` via `omarchy pkg add`.
- **macOS e Bluefin:** fórmula `shellcheck` via Homebrew.
- **Windows:** pacote `koalaman.shellcheck` via WinGet.
- **Verificação:** executa `shellcheck --version` e espera `ShellCheck`.
- **Idempotência:** uma segunda execução confirma o pacote já instalado.

```bash
setupvibe linux install shellcheck --dry-run
```

## Onde ficam os arquivos

- **Debian, Ubuntu, Arch e Omarchy:** `/usr/bin/shellcheck`.
- **macOS e Bluefin:** diretório `bin/` do Homebrew (`/opt/homebrew/bin/shellcheck` ou `/home/linuxbrew/.linuxbrew/bin/shellcheck`).
- **Configuração opcional do usuário:** `~/.shellcheckrc`.

## Guia prático

Analise um script shell:

```bash
shellcheck deploy.sh
```

Defina o nível mínimo de severidade para erros:

```bash
shellcheck --severity=error scripts/*.sh
```

Confira a versão instalada:

```bash
shellcheck --version
```

## Configuração

O SetupVibe não cria nem altera `~/.shellcheckrc`. Você pode definir diretivas globais ou por arquivo com comentários `# shellcheck disable=SCXXXX`.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove shellcheck --dry-run
setupvibe linux remove shellcheck
```

A remoção usa o gerenciador de pacotes do sistema apenas se o item tiver sido instalado pelo SetupVibe, preservando `~/.shellcheckrc`.

## Problemas comuns

- **Aviso sobre código dinâmico em `source`:** use `# shellcheck source=./caminho.sh` acima do comando `source` ou rode com `-x`.
- **Versão diferente entre máquinas:** como a política é `distro`, cada distribuição fornece a versão do seu repositório oficial.

## Links

- [Site oficial do ShellCheck](https://www.shellcheck.net/)
- [Repositório e wiki de regras](https://github.com/koalaman/shellcheck)
- [Kit Base](../../kits/base.md)
- [Conceito: métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- [Voltar para Ferramentas de terminal](README.md) e [Documentação do SetupVibe](../../README.md)
