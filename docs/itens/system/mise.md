# mise

<!-- setupvibe:catalog:start -->

**mise**: Gerenciador de linguagens e ferramentas que instala e fixa a maior parte do inventário.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2026.11.6` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `2026.11.6` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `2026.11.6` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `2026.11.6` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | não |
| `debian` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | não |
| `mint` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | não |
| `zorin` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | não |
| `arch` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | não |
| `macos` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | não |
| `wsl` | `installer` | `https://github.com/jdx/mise/releases/download/v2026.11.6/mise-v2026.11.6-{os}-{arch}` | `release-sha256sums` | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `mise --version` (saída esperada: `2026.11.6`); (`omarchy`) `mise --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://mise.jdx.dev/), [Documentação oficial](https://mise.jdx.dev/getting-started.html)

<!-- setupvibe:catalog:end -->

## O que é

O `mise` é um gerenciador de linguagens e ferramentas CLI no espaço do usuário. Ele está no SetupVibe como motor central para instalar e fixar versões exatas de mais de cinquenta itens do catálogo (linguagens, utilitários de terminal, agentes de IA, DevOps, rede e CLIs da Promovaweb) sem precisar de `sudo` nem depender de pacotes antigos da distribuição.

## Como o SetupVibe instala

O `mise` é um item `initOnly`, instalado durante `setupvibe <edição> init` nas edições `linux`, `remote`, `macos` e `server`, e pré-instalado na `omarchy`:

- Em **Ubuntu, Debian, Mint, Zorin, Arch, Bluefin, macOS e WSL** (`linux`, `remote`, `macos`, `server`): o SetupVibe baixa o binário exato `mise-v2026.11.6-{os}-{arch}` da release oficial no GitHub, confere o SHA-256 contra `shared/install/mise-sha256.json` ou `SHASUMS256.txt` da release e grava o executável em `~/.local/bin/mise` com permissão `0755`, sem `sudo`.
- Na **Omarchy** (`omarchy`): o método é `preinstalled`. O SetupVibe usa o `mise` da própria distribuição, mas isola os itens que instala em `MISE_DATA_DIR=~/.setupvibe/omarchy/mise`, rodando `mise install --yes <spec>` sem alterar o `~/.config/mise/config.toml` da Omarchy.

Não há dependências anteriores. O `verify` executa `mise --version` (esperando `2026.11.6` fora da Omarchy). Numa segunda execução do `init`, o passo é pulado pelo `skipIf` quando `~/.local/bin/mise --version` já começa com a versão fixada.

```bash
setupvibe linux show mise
setupvibe linux init --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote`, `macos` e `server`:** binário em `~/.local/bin/mise`, ferramentas instaladas em `~/.local/share/mise/installs/`, shims em `~/.local/share/mise/shims/`, configuração global em `~/.config/mise/config.toml` e lockfile em `~/.config/mise/mise.lock`.
- **`omarchy`:** binário fornecido pelo sistema (`/usr/bin/mise`), diretório isolado do SetupVibe em `~/.setupvibe/omarchy/mise/` e links simbólicos de ferramentas expostas (como `pnpm`, CLIs Promovaweb e, quando `omarchy.exposePhp` está ativo, `php`, `composer` e `laravel`) em `~/.local/bin/`.

## Guia prático

Liste as ferramentas e versões instaladas pelo `mise`:

```bash
mise ls
```

Mostre quais versões estão ativas no diretório atual:

```bash
mise ls --current
```

Fixe uma versão específica apenas para o projeto atual (grava `mise.toml` na pasta):

```bash
mise use node@24
```

Execute um comando usando o ambiente e o `PATH` resolvidos pelo `mise`:

```bash
mise exec -- node -v
```

Execute o diagnóstico interno do `mise` para conferir shims, ativação e `PATH`:

```bash
mise doctor
```

Na Omarchy, consulte as ferramentas gerenciadas no diretório isolado do SetupVibe:

```bash
MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise ls
```

## Configuração

Fora da Omarchy, o SetupVibe ativa o `mise` no bloco gerenciado de `~/.zshrc` (`eval "$("$HOME/.local/bin/mise" activate zsh)"`) durante `shell apply` e escreve `~/.config/mise/config.toml` ao instalar itens com `mise use --global --yes`. Durante `install`, `update` e `verify`, o SetupVibe define `MISE_LOCKFILE=false` e, ao final de `auto`, gera `~/.config/mise/mise.lock` restrito à plataforma atual.

Na Omarchy, o SetupVibe não altera `~/.config/mise/config.toml`; a chave `omarchy.exposePhp` em `settings.json` (padrão `true`) controla se `php`, `composer` e `laravel` instalados no diretório isolado recebem links em `~/.local/bin`.

## Remover

Como `mise` é `initOnly` fora da Omarchy e `preinstalled` na Omarchy, o `remove` recusa a remoção para não quebrar os demais itens gerenciados:

```bash
setupvibe linux remove mise --dry-run
```

Para remover o SetupVibe e o bloco de shell associado, use `setupvibe <edição> self uninstall`. Os arquivos em `~/.local/share/mise` e `~/.config/mise` permanecem até serem apagados manualmente.

## Problemas comuns

- **Ferramenta instalada pelo `mise` não aparece no `PATH`:** acontece quando o bloco do shell ainda não foi carregado na sessão atual. Confirme com `setupvibe linux doctor` (achados `shell` e `path`) e abra um novo terminal ou rode `exec $SHELL -l`.
- **Outro gerenciador (`rbenv`, `nvm`, `/usr/bin`) tem prioridade sobre o `mise`:** o `setupvibe linux doctor` reporta `other-<id>` indicando o caminho que venceu no `PATH`. Remova a cópia antiga ou coloque `~/.local/share/mise/shims` antes no `PATH`.
- **Erro de lockfile multiplataforma ao rodar `mise` manualmente:** se um `mise.lock` antigo listar outra plataforma, o `mise` pode tentar resolver builds inexistentes (como PHP no Windows). Rode `MISE_LOCKFILE=false mise ls` ou regere o lockfile na máquina atual.
- **Na Omarchy, `php`, `composer` ou `laravel` não estão no `PATH`:** o `setupvibe omarchy doctor` mostra `omarchy-path-<id>`. Ative `setupvibe omarchy config set omarchy.exposePhp true` e rode `setupvibe omarchy install php` (ou use `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" mise exec -- <comando>`).

## Links

- [Site oficial](https://mise.jdx.dev/)
- [Documentação oficial](https://mise.jdx.dev/getting-started.html)
- Kits que incluem este item: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência de commands: [Linux CLI (`init`)](../../../linux/docs/cli.md#bin-init)

Voltar para [Sistema](README.md) ou para a [documentação principal](../../README.md).
