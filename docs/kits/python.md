# Python

<!-- setupvibe:catalog:start -->

**Python**: Ambiente Python moderno com mise e uv para pacotes e ambientes virtuais rápidos.

- **Edições:** `linux`, `remote`, `macos`, `server`

| Ordem | Item | Categoria | Edições |
| --- | --- | --- | --- |
| 1 | [Python](../itens/languages/python.md) | Linguagens | `linux`, `remote`, `macos`, `server` |
| 2 | [uv](../itens/languages/uv.md) | Linguagens | `linux`, `remote`, `macos`, `server` |
| 3 | [pipx](../itens/languages/pipx.md) | Linguagens | `linux`, `remote`, `macos`, `server` |

<!-- setupvibe:catalog:end -->

## Para quem é

O kit `python` entrega um ambiente Python isolado do interpretador do sistema operacional, com resolução rápida de pacotes e ambientes virtuais reproduzíveis. Ele combina binários pré-compilados de Python gerenciados pelo `mise` com o gerenciador `uv`, que cria virtualenvs, instala dependências e baixa versões adicionais de Python sob demanda.

É indicado para scripts de automação, APIs, ciência de dados e ferramentas CLI em Python sem alterar `/usr/bin/python3`.

## Antes de começar

- **Edições aceitas:** `linux`, `remote`, `macos` e `server`.
- **Pré-requisito do SetupVibe:** execute `setupvibe <edição> init` para garantir o `mise` e `~/.setupvibe/`.
- **Permissões e rede:** acesso à internet para baixar os binários pré-compilados pelo `mise`. Nenhum item deste kit pede `sudo`.
- **Diferenças por edição:** na `server`, o kit instala apenas `uv` (que também consegue baixar e gerenciar versões de Python por projeto). Em `linux`, `remote` e `macos`, entram `python` e `uv`.

## Passo a passo

Os exemplos abaixo usam `linux`. Troque por `remote`, `macos` ou `server` conforme a sua máquina.

### 1. Inspecione o kit

```bash
setupvibe linux bundle show python
```

Você verá a descrição do kit, os itens aplicáveis à edição ativa, as versões fixadas e o estado atual de cada item.

### 2. Simule a instalação com `--dry-run`

```bash
setupvibe linux bundle install python --dry-run
```

O comando imprime os passos do `mise` sem alterar o sistema e avisa se já existe outra cópia de `python` ou `uv` no `PATH`.

### 3. Leia o plano

Verifique a ordem dos passos e o papel de cada item:

- [Python](../itens/languages/python.md): instala o interpretador Python pré-compilado pelo `mise` no espaço do usuário, separado de `/usr/bin/python3`.
- [uv](../itens/languages/uv.md): instala o gerenciador rápido de pacotes, projetos e ambientes virtuais Python.

### 4. Instale o kit

```bash
setupvibe linux bundle install python
```

Se você quer usar apenas o `uv` para baixar interpretadores por projeto e deixar o Python global do `mise` de fora, use `--exclude`:

```bash
setupvibe linux bundle install python --exclude python
```

### 5. Abra um shell novo

Abra uma nova janela de terminal ou rode `exec zsh` para carregar os shims do `mise` no `PATH`.

### Pela TUI e pela interface web

- **Na TUI:** abra `setupvibe`, entre em **Inventário** (`1`), selecione **Python** na visão **Pacotes** e pressione `Enter`. Use `espaço` para ajustar os itens e pressione `i` para confirmar o plano.
- **Na interface web** (`linux`, `remote` e `server`): acesse **Inventário** (`/inventory`) na aba **Kits**, clique em **Detalhes** no cartão **Python** (`/inventory/kit-python`), ajuste as chaves e clique em **Instalar**.

## Conferir

Valide o estado dos itens e do ambiente:

```bash
setupvibe linux check
setupvibe linux doctor
```

Confirme as versões e inicialize um projeto curto em `/tmp`:

```bash
python --version
uv --version
uv init /tmp/teste-python
uv --directory /tmp/teste-python run python --version
```

Remova `/tmp/teste-python` ao concluir o teste.

## Remover

A remoção é feita item a item. Veja o plano antes de aplicar:

```bash
setupvibe linux remove uv --dry-run
setupvibe linux remove uv python
```

**O que fica na máquina:** ambientes virtuais `.venv` dentro dos seus projetos, caches de pacotes em `~/.cache/uv` e o `/usr/bin/python3` do sistema operacional (nunca tocado pelo SetupVibe).

## Problemas comuns

- **`python --version` ainda aponta para `/usr/bin/python3`:** o shell atual não carregou os shims do `mise` antes de `/usr/bin`. Confirme com `which -a python python3`, abra um shell novo ou rode `setupvibe linux doctor --fix`.
- **Erro `externally-managed-environment` ao tentar rodar `pip install`:** você está chamando o `pip` do sistema operacional em vez de um ambiente virtual. Confirme com `which pip` e crie um ambiente isolado com `uv venv` ou `uv add <pacote>`.
- **Precisa de outra versão do Python em um projeto específico:** mantenha o global do SetupVibe e fixe a versão na pasta do projeto com `uv python pin 3.13` ou `mise use python@3.13`.

Veja também [Kits](../conceitos/kits.md) e [mise](../conceitos/mise.md). Voltar para o [índice de kits](README.md) ou para a [documentação principal](../README.md).
