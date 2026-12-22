# diskwatch

<!-- setupvibe:catalog:start -->

**diskwatch**: Interface de terminal multiplataforma para diagnóstico de discos, partições e E/S.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.7.3` | `exact` | opcional | - |
| `macos` | `0.7.3` | `exact` | opcional | - |
| `omarchy` | `0.7.3` | `exact` | opcional | - |
| `linux` | `0.7.3` | `exact` | opcional | - |
| `server` | `0.7.3` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | não |
| `debian` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | não |
| `mint` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | não |
| `zorin` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | não |
| `arch` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | não |
| `omarchy` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | não |
| `bluefin` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | não |
| `macos` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | não |
| `wsl` | `mise` | `github:matthart1983/diskwatch@0.7.3` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `diskwatch --version` (saída esperada: `0.7.3`)
- **Kits:** [Rede](../../kits/network.md)
- **Links oficiais:** [Site oficial](https://www.netwatchlabs.com/labs/diskwatch), [Documentação oficial](https://github.com/matthart1983/diskwatch)

<!-- setupvibe:catalog:end -->

## O que é

O `diskwatch` é uma interface de terminal multiplataforma para diagnosticar discos, partições, pontos de montagem e E/S em tempo real. Ele faz parte do kit `network` do SetupVibe para investigar gargalos de armazenamento em desktops e servidores.

## Como o SetupVibe instala

O SetupVibe instala o binário oficial da release `0.7.3` de `github:matthart1983/diskwatch` pelo `mise` em `linux`, `remote`, `macos`, `omarchy` e `server`, sem exigir `sudo`.

- **Dependências:** nenhuma obrigatória.
- **Na Omarchy:** instala em `~/.setupvibe/omarchy/mise` e cria o link `~/.local/bin/diskwatch`.
- **Verificação:** executa `diskwatch --version` e espera `0.7.3`.
- **Idempotência:** repetir o comando mantém a versão instalada sem baixar novamente.

```bash
setupvibe linux install diskwatch --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote, macOS e Server:** `~/.local/share/mise/installs/github-matthart1983-diskwatch/0.7.3/` com shim em `~/.local/share/mise/shims/diskwatch`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-matthart1983-diskwatch/0.7.3/` com link em `~/.local/bin/diskwatch`.

## Guia prático

Confira a versão instalada:

```bash
diskwatch --version
```

Execute o diagnóstico em modo texto sem abrir a TUI:

```bash
diskwatch --diag
```

Abra o monitor interativo de discos:

```bash
diskwatch
```

## Configuração

O SetupVibe não grava arquivos de configuração para o `diskwatch`.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove diskwatch --dry-run
setupvibe linux remove diskwatch
```

A remoção apaga o binário gerenciado pelo `mise` (e o link na Omarchy).

## Problemas comuns

- **Dados SMART indisponíveis sem privilégios:** algumas métricas de hardware exigem leitura direta do dispositivo de bloco. Rode com `sudo` apenas quando precisar desses contadores.
- **`diskwatch: command not found`:** recarregue o shell (`exec zsh`) e confirme com `which diskwatch`.

## Links

- [Página oficial do diskwatch](https://www.netwatchlabs.com/labs/diskwatch)
- [Repositório no GitHub](https://github.com/matthart1983/diskwatch)
- [Kit Rede](../../kits/network.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para a categoria Rede](README.md) e [Documentação do SetupVibe](../../README.md)
