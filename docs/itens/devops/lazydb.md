# LazyDB

<!-- setupvibe:catalog:start -->

**LazyDB**: Interface de terminal para inspecionar e consultar bancos de dados (`lazydb`).

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.3.8` | `exact` | opcional | - |
| `macos` | `0.3.8` | `exact` | opcional | - |
| `omarchy` | `0.3.8` | `exact` | opcional | - |
| `linux` | `0.3.8` | `exact` | opcional | - |
| `server` | `0.3.8` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `github:yelog/lazydb@0.3.8` | - | não |
| `debian` | `mise` | `github:yelog/lazydb@0.3.8` | - | não |
| `mint` | `mise` | `github:yelog/lazydb@0.3.8` | - | não |
| `zorin` | `mise` | `github:yelog/lazydb@0.3.8` | - | não |
| `arch` | `mise` | `github:yelog/lazydb@0.3.8` | - | não |
| `omarchy` | `mise` | `github:yelog/lazydb@0.3.8` | - | não |
| `bluefin` | `mise` | `github:yelog/lazydb@0.3.8` | - | não |
| `macos` | `mise` | `github:yelog/lazydb@0.3.8` | - | não |
| `wsl` | `mise` | `github:yelog/lazydb@0.3.8` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `lazydb --version` (saída esperada: `0.3.8`)
- **Kits:** [Docker e DevOps](../../kits/devops.md)
- **Links oficiais:** [Site oficial](https://github.com/yelog/lazydb)

<!-- setupvibe:catalog:end -->

## O que é

O LazyDB é um cliente de banco de dados em interface de terminal (TUI) focado em navegação rápida de tabelas, execução de consultas SQL e histórico local. Ele entra no kit `devops` do SetupVibe para inspecionar bancos em estações de trabalho e servidores sem abrir cliente gráfico.

## Como o SetupVibe instala

O SetupVibe instala o binário oficial da release `0.3.8` de `github:yelog/lazydb` pelo `mise` em `linux`, `remote`, `macos`, `omarchy` e `server`, sem exigir `sudo`.

- **Dependências:** nenhuma obrigatória.
- **Na Omarchy:** instala em `~/.setupvibe/omarchy/mise` e cria o link `~/.local/bin/lazydb`.
- **Verificação:** executa `lazydb --version` e espera `0.3.8`.
- **Idempotência:** uma segunda execução mantém o binário fixado sem reinstalar.

```bash
setupvibe linux install lazydb --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote, macOS e Server:** `~/.local/share/mise/installs/github-yelog-lazydb/0.3.8/` com shim em `~/.local/share/mise/shims/lazydb`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/github-yelog-lazydb/0.3.8/` com link em `~/.local/bin/lazydb`.
- **Dados do usuário:** histórico de consultas e workspaces criados pelo LazyDB ficam na pasta do usuário.

## Guia prático

Confira a versão instalada:

```bash
lazydb --version
```

Veja as opções de linha de comando:

```bash
lazydb --help
```

Abra a interface interativa no terminal:

```bash
lazydb
```

## Configuração

O SetupVibe não cria conexões nem altera arquivos de workspace do LazyDB. Suas conexões e histórico permanecem sob seu controle.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove lazydb --dry-run
setupvibe linux remove lazydb
```

A remoção apaga o binário gerenciado pelo `mise` (e o link na Omarchy), preservando histórico e conexões salvas.

## Problemas comuns

- **`lazydb: command not found`:** recarregue o shell (`exec zsh`) e confirme com `which lazydb`.
- **Erro de conexão ao banco:** confirme se o serviço do banco está acessível pela rede ou via túnel SSH/Tailscale antes de abrir o LazyDB.

## Links

- [Repositório oficial do LazyDB](https://github.com/yelog/lazydb)
- [Kit Docker e DevOps](../../kits/devops.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para a categoria DevOps](README.md) e [Documentação do SetupVibe](../../README.md)
