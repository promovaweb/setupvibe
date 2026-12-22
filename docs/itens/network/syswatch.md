# syswatch

<!-- setupvibe:catalog:start -->

**syswatch**: Interface de terminal para diagnóstico em tempo real de CPU, memória, processos e sistema.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.14.7` | `exact` | opcional | - |
| `macos` | `0.14.7` | `exact` | opcional | - |
| `omarchy` | `0.14.7` | `exact` | opcional | - |
| `linux` | `0.14.7` | `exact` | opcional | - |
| `server` | `0.14.7` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | não |
| `debian` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | não |
| `mint` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | não |
| `zorin` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | não |
| `arch` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | não |
| `omarchy` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | não |
| `bluefin` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | não |
| `macos` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | não |
| `wsl` | `mise` | `github:matthart1983/syswatch@0.14.7` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `syswatch --version` (saída esperada: `0.14.7`)
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://www.netwatchlabs.com/labs/syswatch), [Documentação oficial](https://github.com/matthart1983/syswatch)

<!-- setupvibe:catalog:end -->

## O que é

O `syswatch` é uma interface de terminal para diagnóstico em tempo real de CPU, memória, processos e métricas do sistema operacional. Ele entra no kit `network` do SetupVibe para acompanhar saúde e carga de estações e servidores.

## Como o SetupVibe instala

O SetupVibe instala o binário oficial da release `0.14.7` de `github:matthart1983/syswatch` pelo `mise` em `linux`, `remote`, `macos`, `omarchy` e `server`, sem exigir `sudo`. No Windows nativo o item fica `unsupported` porque o projeto publica binários oficiais apenas para Linux e macOS.

- **Dependências:** nenhuma obrigatória.
- **Na Omarchy:** instala em `~/.setupvibe/omarchy/mise` e cria o link `~/.local/bin/syswatch`.
- **Verificação:** executa `syswatch --version` e espera `0.14.7`.
- **Idempotência:** repetir o comando mantém a versão instalada sem baixar novamente.

```bash
setupvibe linux install syswatch --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote, macOS e Server:** `~/.local/share/mise/installs/github-matthart1983-syswatch/0.14.7/` com shim em `~/.local/share/mise/shims/syswatch`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-matthart1983-syswatch/0.14.7/` com link em `~/.local/bin/syswatch`.

## Guia prático

Confira a versão instalada:

```bash
syswatch --version
```

Veja as opções de linha de comando:

```bash
syswatch --help
```

Abra o monitor interativo de sistema:

```bash
syswatch
```

## Configuração

O SetupVibe não grava arquivos de configuração para o `syswatch`.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove syswatch --dry-run
setupvibe linux remove syswatch
```

A remoção apaga o binário gerenciado pelo `mise` (e o link na Omarchy).

## Problemas comuns

- **`syswatch: command not found`:** recarregue o shell (`exec zsh`) e confirme com `which syswatch`.
- **Terminal muito estreito corta painéis:** amplie a janela do terminal para pelo menos 100 colunas para visualizar todos os quadros simultaneamente.

## Links

- [Página oficial do syswatch](https://www.netwatchlabs.com/labs/syswatch)
- [Repositório no GitHub](https://github.com/matthart1983/syswatch)
- [Kit Rede](../../kits/network.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para a categoria Rede](README.md) e [Documentação do SetupVibe](../../README.md)
