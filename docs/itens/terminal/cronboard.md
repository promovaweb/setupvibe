# cronboard

<!-- setupvibe:catalog:start -->

**cronboard**: Interface de terminal para tarefas do cron.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.2.1` | `exact` | opcional | - |
| `macos` | `1.2.1` | `exact` | opcional | - |
| `linux` | `1.2.1` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `pipx:cronboard@1.2.1` | - | não |
| `debian` | `mise` | `pipx:cronboard@1.2.1` | - | não |
| `mint` | `mise` | `pipx:cronboard@1.2.1` | - | não |
| `zorin` | `mise` | `pipx:cronboard@1.2.1` | - | não |
| `arch` | `mise` | `pipx:cronboard@1.2.1` · sys: `cronie` · systemd: `cronie.service` | - | sim |
| `bluefin` | `mise` | `pipx:cronboard@1.2.1` | - | não |
| `macos` | `mise` | `pipx:cronboard@1.2.1` | - | não |
| `wsl` | `mise` | `pipx:cronboard@1.2.1` | - | não |

- **Dependências:** [uv](../languages/uv.md)
- **Verificação:** `mise where pipx:cronboard` (saída esperada: `1.2.1`)
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://github.com/antoniorodr/cronboard)

<!-- setupvibe:catalog:end -->

## O que é

O `cronboard` é uma interface de terminal (TUI) para visualizar, criar, editar e remover tarefas do `cron`, tanto na máquina local quanto em servidores acessados por SSH. Ele evita editar o `crontab` na mão e valida expressões de agendamento antes de salvar.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `cronboard` pelo `mise` usando o backend `pipx` na versão exata `1.2.1` (`pipx:cronboard@1.2.1`), via `mise use --global --yes pipx:cronboard@1.2.1` com `MISE_LOCKFILE=false`. O item declara `uv` em `requires`, então o `uv` é instalado antes para acelerar e isolar a instalação Python.

- **Debian, Ubuntu, Mint, Zorin, WSL, Bluefin e macOS:** roda apenas o passo do `mise`, sem pedir sudo.
- **Arch Linux (`linux`):** antes do passo do `mise`, o SetupVibe instala o pacote nativo `cronie` com `pacman -S --needed --noconfirm cronie` (pede sudo) e habilita o serviço `cronie.service` com `systemctl enable --now cronie.service`, porque o Arch não traz daemon de cron por padrão.
- **Windows (`linux`):** marcado como `unsupported` porque `cron` não existe no Windows.

A verificação executa `mise where pipx:cronboard` (com `MISE_LOCKFILE=false`) e confere se o caminho retornado contém `1.2.1`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install cronboard --dry-run
```

## Onde ficam os arquivos

- **Instalação e shim (`linux`, `remote` e `macos`):** ambiente isolado em `~/.local/share/mise/installs/pipx-cronboard/1.2.1/`, shim em `~/.local/share/mise/shims/cronboard` e registro em `~/.config/mise/config.toml`.
- **Serviço de cron no Arch Linux:** pacote `cronie` e unit systemd `cronie.service` em `/usr/lib/systemd/system/cronie.service`.
- **Aliases do shell:** o SetupVibe inclui o alias `cronb` apontando para `cronboard` em `~/.setupvibe/shell/aliases.sh`.

## Guia prático

Confira a versão instalada:

```bash
cronboard --version
```

Abra a interface interativa para inspecionar ou criar tarefas agendadas (ou use o alias `cronb`):

```bash
cronboard
```

Confira no terminal o `crontab` gravado para o usuário atual após editar na interface:

```bash
crontab -l
```

Verifique se o serviço de cron está ativo no sistema (no Debian/Ubuntu use `cron`; no Arch use `cronie`):

```bash
systemctl status cron
```

## Configuração

O SetupVibe não cria arquivo de configuração próprio do `cronboard` nem define chaves específicas para ele. No bloco gerenciado do shell, `~/.setupvibe/shell/aliases.sh` define os aliases `cronb` (`cronboard`), `cronl` (`crontab -l`), `crone` (`crontab -e`) e `cronr` (`crontab -r`).

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove cronboard --dry-run
```

A remoção executa `mise unuse --global --yes pipx:cronboard`, retirando a ferramenta e seu shim do `mise`. As tarefas já gravadas no `crontab` do usuário e o serviço `cronie` (no Arch) não são removidos. Itens adotados de instalações anteriores exigem `--force`.

## Problemas comuns

- **Erro ao listar ou salvar tarefas no Arch Linux (`crontab: command not found`):** o pacote `cronie` não foi instalado ou o serviço está parado. Confirme com `systemctl status cronie` e rode `setupvibe linux install cronboard --force` para instalar o pacote e habilitar `cronie.service`.
- **`mise where pipx:cronboard` falha após gerar `mise.lock`:** em versões antigas do `mise` ou sem `MISE_LOCKFILE=false`, o lockfile multiplataforma pode interferir na consulta. Confirme com `MISE_LOCKFILE=false mise where pipx:cronboard` e rode `setupvibe linux check`.
- **Falha ao instalar por falta do `uv`:** confirme com `uv --version`; se ausente, instale primeiro com `setupvibe linux install uv`.

## Links

- [Repositório oficial do cronboard](https://github.com/antoniorodr/cronboard)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md), [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
