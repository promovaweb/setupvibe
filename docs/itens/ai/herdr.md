# Herdr

<!-- setupvibe:catalog:start -->

**Herdr**: Multiplexador de terminal para agentes de código.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.9.5` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.9.5` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `0.9.5` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `0.9.5` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `herdr@0.9.5` | - | não |
| `debian` | `mise` | `herdr@0.9.5` | - | não |
| `mint` | `mise` | `herdr@0.9.5` | - | não |
| `zorin` | `mise` | `herdr@0.9.5` | - | não |
| `arch` | `mise` | `herdr@0.9.5` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `herdr@0.9.5` | - | não |
| `macos` | `mise` | `herdr@0.9.5` | - | não |
| `wsl` | `mise` | `herdr@0.9.5` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `herdr --version` (saída esperada: `0.9.5`); (`omarchy`) `herdr --version`
- **Kits:** [IA](../../kits/ai.md)
- **Links oficiais:** [Site oficial](https://herdr.dev/)

<!-- setupvibe:catalog:end -->

## O que é

O Herdr é um multiplexador de terminal projetado para organizar sessões, workspaces, abas e painéis de agentes de código, com CLI e API local para orquestração. Ele vem selecionado por padrão nos perfis `essencial` e `remoto` das edições Linux, macOS, Omarchy, Remote e Server.

## Como o SetupVibe instala

- **`linux`, `remote`, `macos` e `server`:** instala `herdr@0.9.5` via [mise](../../conceitos/mise.md) com `mise use --global --yes herdr@0.9.5`, sem sudo e sem dependências extras.
- **`omarchy`:** marcado como `preinstalled` (`system`).
- **Versão, verificação e idempotência:** versão `0.9.5` fixada (`exact`) fora da Omarchy. O `verify` confere `herdr --version` (esperando `0.9.5` fora da Omarchy). Se já passar, novas execuções pulam o item.

```bash
setupvibe linux install herdr --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/herdr/0.9.5/` e shim em `~/.local/share/mise/shims/herdr`.
- **Omarchy:** binário gerenciado pela distribuição.
- **Configuração do usuário:** `~/.config/herdr/config.toml`.

## Guia prático

Confira a versão instalada:

```bash
herdr --version
```

Abra uma sessão interativa (ou uma sessão nomeada para separar projetos):

```bash
herdr
herdr --session meu-projeto
```

Consulte o estado dos workspaces e a API local:

```bash
herdr status
herdr api
```

Recarregue o arquivo de configuração sem encerrar as sessões abertas:

```bash
herdr server reload-config
```

## Configuração

As preferências do Herdr ficam em `~/.config/herdr/config.toml`. O SetupVibe não sobrescreve esse arquivo. Em máquinas Linux remotas, combinar o Herdr com o item [User lingering](../remote/linger.md) mantém as sessões ativas após desconectar do SSH.

## Remover

```bash
setupvibe linux remove herdr --dry-run
```

Fora da Omarchy, executa `mise unuse --global --yes herdr`, mantendo `~/.config/herdr/`. Na Omarchy, o item é `preinstalled` e não é removido.

## Problemas comuns

- **Sessões do Herdr encerram ao fechar o SSH:** o lingering do usuário está desligado no `systemd`. Confira com `loginctl show-user "$USER" --property=Linger` e habilite o item [linger](../remote/linger.md).
- **`herdr: command not found`:** os shims do `mise` não estão no `PATH`. Rode `exec $SHELL -l` e confira com `setupvibe linux doctor`.

## Links

- [Site oficial do Herdr](https://herdr.dev/)
- Kit: [IA](../../kits/ai.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [IA](README.md) ou para a [documentação principal](../../README.md).
