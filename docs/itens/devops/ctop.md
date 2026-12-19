# ctop

<!-- setupvibe:catalog:start -->

**ctop**: Visão dos containers no estilo top.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.7.7` | `exact` | opcional | - |
| `macos` | `0.7.7` | `exact` | opcional | - |
| `linux` | `0.7.7` | `exact` | opcional | - |
| `server` | `0.7.7` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `ctop@0.7.7` | - | não |
| `debian` | `mise` | `ctop@0.7.7` | - | não |
| `mint` | `mise` | `ctop@0.7.7` | - | não |
| `zorin` | `mise` | `ctop@0.7.7` | - | não |
| `arch` | `mise` | `ctop@0.7.7` | - | não |
| `bluefin` | `mise` | `ctop@0.7.7` | - | não |
| `macos` | `mise` | `ctop@0.7.7` | - | não |
| `wsl` | `mise` | `ctop@0.7.7` | - | não |

- **Dependências:** [Docker](./docker.md)
- **Verificação:** `ctop -v` (saída esperada: `0.7.7`)
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://ctop.sh/)

<!-- setupvibe:catalog:end -->

## O que é

O `ctop` exibe métricas em tempo real dos contêineres Docker no terminal, no estilo do `top`, com CPU, memória, rede, disco e acesso rápido a logs e shell. Ele está no SetupVibe como complemento leve ao [Docker](./docker.md) em máquinas de desenvolvimento e servidores.

## Como o SetupVibe instala

- **Edições `linux`, `remote`, `macos` e `server`:** instala `ctop@0.7.7` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes ctop@0.7.7`, sem sudo, depois de garantir a dependência [Docker](./docker.md).
- **Versão, verificação e idempotência:** versão `0.7.7` fixada (`exact`). O `verify` roda `ctop -v` esperando `0.7.7`. Se já passar, novas execuções pulam o item.

```bash
setupvibe linux install ctop --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/ctop/0.7.7/` e shim em `~/.local/share/mise/shims/ctop`.
- **Configuração:** o `ctop` não requer arquivo de configuração; lê `DOCKER_HOST` do ambiente quando definido.

## Guia prático

Confira a versão instalada:

```bash
ctop -v
```

Abra a lista completa de contêineres:

```bash
ctop
```

Mostre apenas contêineres em execução:

```bash
ctop -a
```

Ordene por uso de CPU ou memória usando `-s`:

```bash
ctop -s mem
```

Dentro da interface, pressione `Enter` num contêiner para abrir logs, inspeção ou shell, e `q` para sair sem parar nenhum contêiner.

## Configuração

O SetupVibe não grava arquivos de configuração para o `ctop`.

## Remover

```bash
setupvibe linux remove ctop --dry-run
```

A remoção executa `mise unuse --global --yes ctop`. Se o `ctop` foi adotado pelo `init`, use `--force`.

## Problemas comuns

- **Lista vazia ou erro ao conectar ao Docker:** falta permissão no `/var/run/docker.sock` ou o daemon está parado. Confirme com `docker ps`; se der `permission denied`, faça um novo login para carregar o grupo `docker`.
- **`ctop: command not found`:** os shims do `mise` não estão no `PATH` da sessão. Rode `exec $SHELL -l` ou confira com `setupvibe linux doctor`.

## Links

- [Site oficial do ctop](https://ctop.sh/)
- Kit: [Docker e DevOps](../../kits/devops.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Server](../../../server/docs/cli.md)

Voltar para [DevOps](README.md) ou para a [documentação principal](../../README.md).
