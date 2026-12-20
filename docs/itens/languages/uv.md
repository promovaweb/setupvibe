# uv

<!-- setupvibe:catalog:start -->

**uv**: Gerenciador de pacotes e ferramentas Python. Baixa o próprio Python quando precisa.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.13.7` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.13.7` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `0.13.7` | `exact` | padrão | `essencial`, `remoto` |
| `linux` | `0.13.7` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `0.13.7` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `uv@0.13.7` | - | não |
| `debian` | `mise` | `uv@0.13.7` | - | não |
| `mint` | `mise` | `uv@0.13.7` | - | não |
| `zorin` | `mise` | `uv@0.13.7` | - | não |
| `arch` | `mise` | `uv@0.13.7` | - | não |
| `omarchy` | `mise` | `uv@0.13.7` | - | não |
| `bluefin` | `mise` | `uv@0.13.7` | - | não |
| `macos` | `mise` | `uv@0.13.7` | - | não |
| `wsl` | `mise` | `uv@0.13.7` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `uv --version` (saída esperada: `0.13.7`)
- **Kits:** [Python](../../kits/python.md)
- **Links oficiais:** [Site oficial](https://docs.astral.sh/uv/)

<!-- setupvibe:catalog:end -->

## O que é

O `uv` é um gerenciador de projetos, pacotes, ferramentas CLI e ambientes virtuais Python escrito em Rust. Ele está no SetupVibe na versão exata `0.13.7` para substituir `pip`, `pipx` e `venv` com resolução rápida e arquivos de trava reproduzíveis (`uv.lock`), além de servir de base para ferramentas Python gerenciadas pelo `mise`.

## Como o SetupVibe instala

O SetupVibe instala o `uv` pelo `mise` nas edições `linux`, `remote`, `macos`, `omarchy` e `server`, sem `sudo` e sem dependências anteriores:

- Em `linux`, `remote`, `macos` e `server`, executa `mise use --global --yes uv@0.13.7` com `MISE_LOCKFILE=false`, baixando o binário pré-compilado oficial.
- Na `omarchy`, instala `uv@0.13.7` no `mise` isolado em `~/.setupvibe/omarchy/mise` e cria os links `~/.local/bin/uv` e `~/.local/bin/uvx` sem sobrescrever arquivos próprios do usuário.

O `verify` executa `uv --version` e espera `0.13.7`. Numa segunda execução, se `uv --version` já retornar `0.13.7`, o SetupVibe pula a instalação, salvo quando `--force` é informado.

```bash
setupvibe linux install uv --dry-run
```

## Onde ficam os arquivos

- **Binários:** `~/.local/share/mise/installs/uv/0.13.7/` (`uv` e `uvx`, ou `~/.setupvibe/omarchy/mise/installs/uv/0.13.7/` na Omarchy)
- **Shims e links:** `~/.local/share/mise/shims/uv` e `~/.local/share/mise/shims/uvx` (`~/.local/bin/uv` e `~/.local/bin/uvx` na Omarchy)
- **Cache de pacotes:** `~/.cache/uv/`
- **Ferramentas instaladas com `uv tool install`:** `~/.local/share/uv/tools/` e executáveis em `~/.local/bin/`

## Guia prático

Confira a versão instalada do `uv`:

```bash
uv --version
```

Liste as versões de Python disponíveis na máquina e para download:

```bash
uv python list
```

Crie um novo projeto Python com `pyproject.toml` pronto:

```bash
uv init meu-projeto
```

Adicione dependências e execute um script dentro do ambiente do projeto:

```bash
cd meu-projeto
uv add httpx
uv run main.py
```

Execute uma ferramenta CLI Python pontualmente sem instalá-la globalmente:

```bash
uvx ruff --version
```

## Configuração

O `uv` lê configurações opcionais em `~/.config/uv/uv.toml` e `pyproject.toml`. O SetupVibe não grava `uv.toml`, e nenhuma chave de `settings.json` altera esse item.

## Remover

O `remove` executa `mise unuse --global --yes uv`, removendo os shims do `mise` (na Omarchy, desinstala de `~/.setupvibe/omarchy/mise` e remove `~/.local/bin/uv` e `~/.local/bin/uvx` apenas quando apontam para o `mise` isolado do SetupVibe). O cache em `~/.cache/uv/` e ferramentas instaladas manualmente via `uv tool install` permanecem no disco até serem apagados manualmente.

```bash
setupvibe linux remove uv --dry-run
```

## Problemas comuns

- **Outra cópia em `~/.local/bin/uv` ou `~/.cargo/bin/uv` responde antes do `mise`:** o `setupvibe linux doctor` reporta `other-uv`. Remova a cópia antiga ou coloque `~/.local/share/mise/shims` antes no `PATH`.
- **Cache crescendo muito após vários projetos:** limpe o cache local de rodas e arquivos temporários com `uv cache prune` ou `uv cache clean`.

## Links

- [Documentação oficial do uv](https://docs.astral.sh/uv/)
- Kits que incluem este item: [Python](../../kits/python.md)
- Itens relacionados: [Python](python.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
