# gping

<!-- setupvibe:catalog:start -->

**gping**: Ping com gráfico.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.21.0` | `exact` | opcional | - |
| `macos` | `1.21.0` | `exact` | opcional | - |
| `linux` | `1.21.0` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `gping@1.21.0` | - | não |
| `debian` | `mise` | `gping@1.21.0` | - | não |
| `mint` | `mise` | `gping@1.21.0` | - | não |
| `zorin` | `mise` | `gping@1.21.0` | - | não |
| `arch` | `mise` | `gping@1.21.0` | - | não |
| `bluefin` | `mise` | `gping@1.21.0` | - | não |
| `macos` | `mise` | `gping@1.21.0` | - | não |
| `wsl` | `mise` | `gping@1.21.0` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `gping --version` (saída esperada: `1.21.0`)
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://github.com/orf/gping)

<!-- setupvibe:catalog:end -->

## O que é

O `gping` executa `ping` com gráfico de latência em tempo real no terminal e também mede o tempo de execução de comandos arbitrários. Ele está no SetupVibe para diagnosticar oscilações de rede de forma visual sem sair do shell.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** instala `gping@1.21.0` via [mise](../../conceitos/mise.md) com `mise use --global --yes gping@1.21.0`, sem sudo e sem dependências extras.
- **Versão, verificação e idempotência:** versão `1.21.0` fixada (`exact`). O `verify` executa `gping --version` esperando `1.21.0`. Se já estiver instalado nessa versão, novas execuções pulam o item.

```bash
setupvibe linux install gping --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/gping/1.21.0/` e shim em `~/.local/share/mise/shims/gping`.

## Guia prático

Desenhe o gráfico de latência para um destino:

```bash
gping 1.1.1.1
```

Compare dois destinos lado a lado na mesma tela:

```bash
gping 1.1.1.1 8.8.8.8
```

Aumente a janela do gráfico para 120 segundos com intervalo de meio segundo:

```bash
gping -b 120 -n 0.5 1.1.1.1
```

Meça o tempo de execução de um comando em vez de ICMP:

```bash
gping --cmd "curl -fsS -o /dev/null https://example.com"
```

## Configuração

O `gping` não usa arquivo de configuração e o SetupVibe não grava nenhuma chave específica para ele.

## Remover

```bash
setupvibe linux remove gping --dry-run
```

A remoção roda `mise unuse --global --yes gping`. Se o item foi adotado pelo `init`, use `--force`.

## Problemas comuns

- **Erro de permissão ao enviar ICMP em contêineres ou ambientes restritos:** alguns kernels bloqueiam ICMP para usuários comuns. Teste `ping -c 1 1.1.1.1` para confirmar se o problema é da política do kernel ou use `gping --cmd`.
- **`gping: command not found`:** os shims do `mise` não estão no `PATH` atual. Rode `exec $SHELL -l` e confira com `setupvibe linux doctor`.

## Links

- [Repositório oficial do gping](https://github.com/orf/gping)
- Kit: [Rede](../../kits/network.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [Rede](README.md) ou para a [documentação principal](../../README.md).
