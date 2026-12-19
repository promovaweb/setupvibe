# lazydocker

<!-- setupvibe:catalog:start -->

**lazydocker**: Interface de terminal para o Docker.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.25.2` | `exact` | opcional | - |
| `macos` | `0.25.2` | `exact` | opcional | - |
| `omarchy` | `system` | `system` | opcional | - |
| `linux` | `0.25.2` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `lazydocker@0.25.2` | - | não |
| `debian` | `mise` | `lazydocker@0.25.2` | - | não |
| `mint` | `mise` | `lazydocker@0.25.2` | - | não |
| `zorin` | `mise` | `lazydocker@0.25.2` | - | não |
| `arch` | `mise` | `lazydocker@0.25.2` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `lazydocker@0.25.2` | - | não |
| `macos` | `mise` | `lazydocker@0.25.2` | - | não |
| `wsl` | `mise` | `lazydocker@0.25.2` | - | não |

- **Dependências:** [Docker](./docker.md)
- **Verificação:** (`remote`, `macos`, `linux`) `lazydocker --version` (saída esperada: `0.25.2`); (`omarchy`) `lazydocker --version`
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://github.com/jesseduffield/lazydocker)

<!-- setupvibe:catalog:end -->

## O que é

O `lazydocker` é uma interface interativa de terminal (TUI) para operar Docker e Docker Compose: mostra contêineres, serviços, imagens, volumes, redes e logs em painéis lado a lado com atalhos de teclado. Ele está no SetupVibe para agilizar o dia a dia com [Docker](./docker.md).

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** instala `lazydocker@0.25.2` via [mise](../../conceitos/mise.md) com `mise use --global --yes lazydocker@0.25.2`, sem sudo, depois da dependência [Docker](./docker.md).
- **Edição `omarchy`:** marcado como `preinstalled` (`system`); já vem na distribuição.
- **Versão, verificação e idempotência:** versão `0.25.2` fixada (`exact`) fora da Omarchy. O `verify` roda `lazydocker --version` (conferindo `0.25.2` fora da Omarchy). Numa segunda execução, se passar na verificação, o item é pulado.

```bash
setupvibe linux install lazydocker --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/lazydocker/0.25.2/` e shim em `~/.local/share/mise/shims/lazydocker`.
- **Omarchy:** binário do sistema em `/usr/bin/lazydocker`.
- **Configuração do usuário:** `~/.config/lazydocker/config.yml` (Linux) ou `~/Library/Application Support/jesseduffield/lazydocker/config.yml` (macOS).

## Guia prático

Confira a versão instalada:

```bash
lazydocker --version
```

Abra o painel na pasta de um projeto com `compose.yml` (ou em qualquer diretório para ver todos os contêineres):

```bash
lazydocker
```

Aponte o `lazydocker` para um daemon remoto via `DOCKER_HOST`:

```bash
DOCKER_HOST=ssh://usuario@servidor lazydocker
```

Dentro da tela, use `?` para listar os atalhos do painel ativo, as setas para alternar entre contêineres, imagens e volumes, e `q` para sair.

## Configuração

O SetupVibe não cria nem altera `~/.config/lazydocker/config.yml`.

## Remover

```bash
setupvibe linux remove lazydocker --dry-run
```

Fora da Omarchy, executa `mise unuse --global --yes lazydocker` e mantém `~/.config/lazydocker/`. Na Omarchy, o item é `preinstalled` e não é removido pelo SetupVibe.

## Problemas comuns

- **Erro de permissão no socket Docker ao abrir:** o usuário ainda não recarregou o grupo `docker`. Confirme com `docker ps` e faça logout e login novamente (ou `newgrp docker`).
- **`lazydocker: command not found`:** os shims do `mise` não estão no `PATH`. Rode `exec $SHELL -l` e confirme com `setupvibe linux doctor`.

## Links

- [Repositório oficial do lazydocker](https://github.com/jesseduffield/lazydocker)
- Kit: [Docker e DevOps](../../kits/devops.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [DevOps](README.md) ou para a [documentação principal](../../README.md).
