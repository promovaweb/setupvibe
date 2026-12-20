# Python

<!-- setupvibe:catalog:start -->

**Python**: Python com binários pré-compilados, independente do Python do sistema.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `3.14.10` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `3.14.10` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `3.14.10` | `exact` | padrão | `essencial`, `remoto` |
| `linux` | `3.14.10` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `3.14.10` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `python@3.14.10` | - | não |
| `debian` | `mise` | `python@3.14.10` | - | não |
| `mint` | `mise` | `python@3.14.10` | - | não |
| `zorin` | `mise` | `python@3.14.10` | - | não |
| `arch` | `mise` | `python@3.14.10` | - | não |
| `omarchy` | `mise` | `python@3.14.10` | - | não |
| `bluefin` | `mise` | `python@3.14.10` | - | não |
| `macos` | `mise` | `python@3.14.10` | - | não |
| `wsl` | `mise` | `python@3.14.10` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `python --version` (saída esperada: `3.14.10`)
- **Kits:** [Python](../../kits/python.md)
- **Links oficiais:** [Site oficial](https://www.python.org/), [Documentação oficial](https://docs.python.org/3/)

<!-- setupvibe:catalog:end -->

## O que é

O Python é a linguagem usada em automações, ciência de dados, scripts de infraestrutura e ferramentas de linha de comando. Ele está no SetupVibe instalado pelo `mise` na versão exata `3.14.10`, isolado do Python do sistema operacional para que pacotes de projeto nunca quebrem ferramentas da distribuição.

## Como o SetupVibe instala

O SetupVibe instala o Python pelo `mise` nas edições `linux`, `remote`, `macos`, `omarchy` e `server`, sem `sudo` e sem dependências anteriores:

- Em `linux`, `remote`, `macos` e `server`, executa `mise use --global --yes python@3.14.10` com `MISE_LOCKFILE=false`, usando builds pré-compilados compatíveis quando disponíveis ou compilando com as bibliotecas do `build-deps`.
- Na `omarchy`, instala `python@3.14.10` no `mise` isolado em `~/.setupvibe/omarchy/mise` e cria os links `~/.local/bin/python`, `~/.local/bin/python3`, `~/.local/bin/pip` e `~/.local/bin/pip3` sem sobrescrever arquivos próprios do usuário.

O `verify` executa `python --version` e espera `3.14.10`. Numa segunda execução, se `python --version` já retornar `3.14.10`, o SetupVibe pula a instalação, salvo quando `--force` é informado.

```bash
setupvibe linux install python --dry-run
```

## Onde ficam os arquivos

- **Runtime:** `~/.local/share/mise/installs/python/3.14.10/` (ou `~/.setupvibe/omarchy/mise/installs/python/3.14.10/` na Omarchy)
- **Shims e links:** `~/.local/share/mise/shims/python`, `~/.local/share/mise/shims/python3` e `~/.local/share/mise/shims/pip` (`~/.local/bin/python`, `~/.local/bin/python3`, `~/.local/bin/pip` e `~/.local/bin/pip3` na Omarchy)

## Guia prático

Confira a versão ativa do Python:

```bash
python --version
```

Crie um ambiente virtual isolado para um projeto:

```bash
python -m venv .venv
```

Ative o ambiente virtual na sessão atual do shell:

```bash
source .venv/bin/activate
```

Instale dependências dentro do ambiente virtual ativo:

```bash
python -m pip install -r requirements.txt
```

## Configuração

O SetupVibe não grava arquivo de configuração próprio para o Python. Para trocar a versão global gerenciada pelo `mise`, use `setupvibe <edição> languages set python <versão>`. Para gerenciar projetos e versões por pasta com mais velocidade, combine o Python com o [uv](uv.md).

## Remover

O `remove` executa `mise unuse --global --yes python`, removendo os shims do `mise` sem tocar no `/usr/bin/python3` da distribuição (na Omarchy, desinstala de `~/.setupvibe/omarchy/mise` e remove `~/.local/bin/python`, `python3`, `pip` e `pip3` apenas quando apontam para o `mise` isolado do SetupVibe). Ambientes virtuais `.venv` já criados dentro de projetos continuam no disco.

```bash
setupvibe linux remove python --dry-run
```

## Problemas comuns

- **`/usr/bin/python3` responde em vez do Python `3.14.10` do `mise`:** o `setupvibe linux doctor` reporta `other-python`. Confira se o bloco do shell está ativo (`exec $SHELL -l`) e se `~/.local/share/mise/shims` aparece antes de `/usr/bin` no `PATH`.
- **Erro `externally-managed-environment` ao rodar `pip install`:** você está executando o `pip` do sistema operacional ou fora de um ambiente virtual. Crie um ambiente virtual com `python -m venv .venv` ou use `uv`.

## Links

- [Site oficial](https://www.python.org/)
- [Documentação oficial](https://docs.python.org/3/)
- Kits que incluem este item: [Python](../../kits/python.md)
- Itens relacionados: [uv](uv.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [Linux CLI (`install`)](../../../linux/docs/cli.md#bin-install), [Linux CLI (`languages`)](../../../linux/docs/cli.md#bin-languages)

Voltar para [Linguagens](README.md) ou para a [documentação principal](../../README.md).
