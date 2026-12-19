# rustscan

<!-- setupvibe:catalog:start -->

**rustscan**: Varredor de portas rápido.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2.4.1` | `exact` | opcional | - |
| `macos` | `2.4.1` | `exact` | opcional | - |
| `linux` | `2.4.1` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:bee-san/RustScan@2.4.1` | - | não |
| `debian` | `mise` | `github:bee-san/RustScan@2.4.1` | - | não |
| `mint` | `mise` | `github:bee-san/RustScan@2.4.1` | - | não |
| `zorin` | `mise` | `github:bee-san/RustScan@2.4.1` | - | não |
| `arch` | `mise` | `github:bee-san/RustScan@2.4.1` | - | não |
| `bluefin` | `mise` | `github:bee-san/RustScan@2.4.1` | - | não |
| `macos` | `mise` | `github:bee-san/RustScan@2.4.1` | - | não |
| `wsl` | `mise` | `github:bee-san/RustScan@2.4.1` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `rustscan --version` (saída esperada: `2.4.1`)
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://github.com/bee-san/RustScan), [Documentação oficial](https://github.com/bee-san/RustScan/wiki)

<!-- setupvibe:catalog:end -->

## O que é

O `rustscan` é um varredor rápido de portas TCP capaz de descobrir portas abertas em segundos e, opcionalmente, repassar o resultado ao `nmap` para identificar serviços. Ele está no SetupVibe para auditoria de portas em máquinas que você administra.

## Como o SetupVibe instala

- **Edições `linux`, `remote` e `macos`:** instala `github:bee-san/RustScan@2.4.1` pelo [mise](../../conceitos/mise.md) com `mise use --global --yes`, sem sudo.
- **Passo extra (`rustscan:extract`):** os pacotes de release do RustScan vêm como um `.tar.gz` dentro de um `.zip`. Depois do `mise`, o SetupVibe detecta se o arquivo extraído ainda é um gzip, descompacta o binário real `rustscan` com `tar -xzf`, aplica permissão executável e cria o link simbólico `~/.local/bin/rustscan`.
- **Versão, verificação e idempotência:** versão `2.4.1` fixada (`exact`). O `verify` executa `rustscan --version` esperando `2.4.1`. Numa segunda execução, se passar na verificação, o item é pulado.

```bash
setupvibe linux install rustscan --dry-run
```

## Onde ficam os arquivos

- **Instalação pelo mise:** `~/.local/share/mise/installs/github-bee-san-rust-scan/2.4.1/rustscan`.
- **Link no `PATH`:** `~/.local/bin/rustscan` (e shim do mise em `~/.local/share/mise/shims/`).
- **Configuração opcional do usuário:** `~/.rustscan.toml`.

## Guia prático

Confira a versão instalada:

```bash
rustscan --version
```

Varra apenas portas locais da própria máquina em modo greppable (`-g`):

```bash
rustscan -a 127.0.0.1 -g
```

Verifique portas específicas de um servidor que você administra:

```bash
rustscan -a 127.0.0.1 -p 22,80,443,9443 -g
```

Combine com detecção de serviço do `nmap` (requer `network-tools` ou `nmap` instalado):

```bash
rustscan -a 127.0.0.1 -p 22,80,443 -- -sV
```

Use varreduras apenas em hosts que você administra ou tem autorização explícita para testar.

## Configuração

O SetupVibe não grava `~/.rustscan.toml`.

## Remover

```bash
setupvibe linux remove rustscan --dry-run
```

A remoção roda `mise unuse --global --yes github:bee-san/RustScan`. Se quiser remover também o link simbólico em `~/.local/bin/rustscan`, apague-o manualmente com `rm -f ~/.local/bin/rustscan`.

## Problemas comuns

- **`Exec format error` ao chamar `rustscan`:** o arquivo não foi descompactado do `.tar.gz` interno. Rode `setupvibe linux install rustscan --force` para reaplicar o passo `rustscan:extract`.
- **Falha ao repassar argumentos para o `nmap`:** o `nmap` não está instalado. Instale o item [network-tools](./network-tools.md) ou use `-g` para listar apenas portas abertas.

## Links

- [Repositório oficial do RustScan](https://github.com/bee-san/RustScan) e [Wiki oficial](https://github.com/bee-san/RustScan/wiki)
- Kit: [Rede](../../kits/network.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência CLI: [Linux](../../../linux/docs/cli.md), [Remote](../../../remote/docs/cli.md)

Voltar para [Rede](README.md) ou para a [documentação principal](../../README.md).
