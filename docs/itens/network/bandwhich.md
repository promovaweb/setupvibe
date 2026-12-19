# bandwhich

<!-- setupvibe:catalog:start -->

**bandwhich**: Banda por processo.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.23.1` | `exact` | opcional | - |
| `macos` | `0.23.1` | `exact` | opcional | - |
| `linux` | `0.23.1` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | não |
| `debian` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | não |
| `mint` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | não |
| `zorin` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | não |
| `arch` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | não |
| `bluefin` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | não |
| `macos` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | não |
| `wsl` | `mise` | `github:imsnif/bandwhich@0.23.1` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `bandwhich --version` (saída esperada: `0.23.1`)
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://github.com/imsnif/bandwhich)

<!-- setupvibe:catalog:end -->

## O que é

O `bandwhich` mostra em tempo real qual processo, conexão e endereço remoto está consumindo banda na máquina. Ele está no SetupVibe para investigar picos de tráfego diretamente do terminal.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** instala `github:imsnif/bandwhich@0.23.1` via [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo e sem dependências extras.
- **Versão, verificação e idempotência:** versão `0.23.1` fixada (`exact`). O `verify` roda `bandwhich --version` esperando `0.23.1`. Repetir a execução pula o item se já passar na verificação.

```bash
setupvibe linux install bandwhich --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/github-imsnif-bandwhich/0.23.1/` e shim em `~/.local/share/mise/shims/bandwhich`.

## Guia prático

Inicie a captura de tráfego por processo (requer privilégio de rede):

```bash
sudo "$(which bandwhich)"
```

Filtre por uma interface de rede específica:

```bash
sudo "$(which bandwhich)" -i eth0
```

Imprima a saída em modo bruto para registrar ou redirecionar em script:

```bash
sudo "$(which bandwhich)" -r
```

Na interface interativa, use `q` para encerrar; nenhum serviço fica em execução em segundo plano.

## Configuração

O `bandwhich` não grava arquivos de configuração e o SetupVibe não altera nenhuma chave do sistema para ele.

## Remover

```bash
setupvibe linux remove bandwhich --dry-run
```

A remoção roda `mise unuse --global --yes github:imsnif/bandwhich`. Itens adotados pelo `init` exigem `--force`.

## Problemas comuns

- **`sudo: bandwhich: command not found`:** o `sudo` redefine o `PATH` e não inclui `~/.local/share/mise/shims`. Execute passando o caminho completo com `sudo "$(which bandwhich)"`.
- **Erro de permissão ao abrir captura sem `sudo`:** ler pacotes da interface exige privilégio de root (ou capabilities `cap_sys_ptrace,cap_dac_read_search,cap_net_raw,cap_net_admin` no binário real).

## Links

- [Repositório oficial do bandwhich](https://github.com/imsnif/bandwhich)
- Kit: [Rede](../../kits/network.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [Rede](README.md) ou para a [documentação principal](../../README.md).
