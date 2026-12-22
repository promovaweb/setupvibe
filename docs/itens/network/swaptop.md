# swaptop

<!-- setupvibe:catalog:start -->

**swaptop**: Interface de terminal para monitorar o uso de swap por processo em tempo real.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.0.6` | `exact` | opcional | - |
| `omarchy` | `1.0.6` | `exact` | opcional | - |
| `linux` | `1.0.6` | `exact` | opcional | - |
| `server` | `1.0.6` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | não |
| `debian` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | não |
| `mint` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | não |
| `zorin` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | não |
| `arch` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | não |
| `omarchy` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | não |
| `bluefin` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | não |
| `wsl` | `mise` | `github:luis-ota/swaptop@1.0.6` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `command -v swaptop`
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://github.com/luis-ota/swaptop)

<!-- setupvibe:catalog:end -->

## O que é

O `swaptop` é uma interface de terminal que lista os processos pelo consumo de memória swap em tempo real. Ele entra no kit `network` do SetupVibe para diagnosticar pressão de memória em máquinas Linux e servidores.

## Como o SetupVibe instala

O SetupVibe instala o binário oficial da release `1.0.6` de `github:luis-ota/swaptop` pelo `mise` em `linux`, `remote`, `omarchy` e `server` (e no Windows via `mise`), sem exigir `sudo`. No macOS o item fica `unsupported` porque o `swaptop` oferece suporte apenas a Linux e Windows.

- **Dependências:** nenhuma obrigatória.
- **Na Omarchy:** instala em `~/.setupvibe/omarchy/mise` e cria o link `~/.local/bin/swaptop`.
- **Verificação:** executa `command -v swaptop` porque o binário abre a TUI diretamente e não implementa flag `--version`.
- **Idempotência:** repetir o comando mantém a versão instalada sem baixar novamente.

```bash
setupvibe linux install swaptop --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote e Server:** `~/.local/share/mise/installs/github-luis-ota-swaptop/1.0.6/` com shim em `~/.local/share/mise/shims/swaptop`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-luis-ota-swaptop/1.0.6/` com link em `~/.local/bin/swaptop`.

## Guia prático

Confirme o caminho do executável:

```bash
command -v swaptop
```

Abra o monitor interativo de swap (pressione `q` para sair):

```bash
swaptop
```

Para inspecionar o swap de processos de outros usuários no Linux, execute com `sudo`:

```bash
sudo "$(command -v swaptop)"
```

## Configuração

O SetupVibe não grava arquivos de configuração para o `swaptop`.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove swaptop --dry-run
setupvibe linux remove swaptop
```

A remoção apaga o binário gerenciado pelo `mise` (e o link na Omarchy).

## Problemas comuns

- **Processos de outros usuários aparecem zerados:** o Linux restringe a leitura de `/proc/<pid>/smaps` a processos do próprio usuário. Execute com `sudo "$(command -v swaptop)"` para ver todos os processos.
- **`swaptop` indisponível no macOS:** o projeto oficial só publica binários para Linux e Windows.

## Links

- [Repositório oficial do swaptop](https://github.com/luis-ota/swaptop)
- [Kit Rede](../../kits/network.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para a categoria Rede](README.md) e [Documentação do SetupVibe](../../README.md)
