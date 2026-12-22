# Yazi

<!-- setupvibe:catalog:start -->

**Yazi**: Gerenciador de arquivos assíncrono e rápido no terminal, escrito em Rust (`yazi` e `ya`).

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `26.9.1` | `exact` | opcional | - |
| `macos` | `26.9.1` | `exact` | opcional | - |
| `omarchy` | `26.9.1` | `exact` | opcional | - |
| `linux` | `26.9.1` | `exact` | opcional | - |
| `server` | `26.9.1` | `exact` | opcional | - |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `yazi@26.9.1` | - | não |
| `debian` | `mise` | `yazi@26.9.1` | - | não |
| `mint` | `mise` | `yazi@26.9.1` | - | não |
| `zorin` | `mise` | `yazi@26.9.1` | - | não |
| `arch` | `mise` | `yazi@26.9.1` | - | não |
| `omarchy` | `mise` | `yazi@26.9.1` | - | não |
| `bluefin` | `mise` | `yazi@26.9.1` | - | não |
| `macos` | `mise` | `yazi@26.9.1` | - | não |
| `wsl` | `mise` | `yazi@26.9.1` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `yazi --version` (saída esperada: `26.9.1`)
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://yazi-rs.github.io/), [Documentação oficial](https://yazi-rs.github.io/docs/installation)

<!-- setupvibe:catalog:end -->

## O que é

O Yazi é um gerenciador de arquivos no terminal escrito em Rust com E/S assíncrona, pré-visualização rápida, renomeação em lote e gerenciador de plugins (`ya`). Ele integra o kit `base` do SetupVibe para navegar projetos e diretórios remotos sem sair do teclado.

## Como o SetupVibe instala

O SetupVibe instala o `yazi` na versão exata `26.9.1` pelo `mise` em `linux`, `remote`, `macos`, `omarchy` e `server`, sem precisar de `sudo`.

- **Dependências:** nenhuma obrigatória.
- **Na Omarchy:** o binário fica em `~/.setupvibe/omarchy/mise` e o SetupVibe cria os links `~/.local/bin/yazi` e `~/.local/bin/ya`.
- **Verificação:** executa `yazi --version` e espera `26.9.1`.
- **Idempotência:** repetir o comando mantém a versão já instalada sem baixar novamente.

```bash
setupvibe linux install yazi --dry-run
```

## Onde ficam os arquivos

- **Linux, Remote, macOS e Server:** `~/.local/share/mise/installs/yazi/26.9.1/` com shims `yazi` e `ya` em `~/.local/share/mise/shims/`.
- **Omarchy:** `~/.setupvibe/omarchy/mise/installs/yazi/26.9.1/` com links em `~/.local/bin/yazi` e `~/.local/bin/ya`.
- **Configuração do usuário:** `~/.config/yazi/`.

## Guia prático

Abra o Yazi no diretório atual:

```bash
yazi
```

Confira a versão do Yazi e do gerenciador `ya`:

```bash
yazi --version
ya --version
```

Liste os plugins e pacotes gerenciados pelo `ya`:

```bash
ya pkg list
```

## Configuração

O SetupVibe não sobrescreve `~/.config/yazi/`. Você pode criar `yazi.toml`, `keymap.toml` e `theme.toml` nessa pasta conforme a documentação oficial.

## Remover

Simule e remova o item com:

```bash
setupvibe linux remove yazi --dry-run
setupvibe linux remove yazi
```

A remoção apaga a instalação do `mise` e os links gerenciados na Omarchy, mantendo `~/.config/yazi/` e instalações externas intactas.

## Problemas comuns

- **Ícones não aparecem corretamente:** o terminal não está usando uma Nerd Font. Instale `nerd-fonts` pelo kit `base` e selecione a fonte no seu terminal.
- **`yazi` não encontrado após instalar:** recarregue o shell com `exec zsh` e confirme com `which yazi`.

## Links

- [Site oficial do Yazi](https://yazi-rs.github.io/)
- [Documentação de instalação](https://yazi-rs.github.io/docs/installation)
- [Kit Base](../../kits/base.md)
- [Conceito: mise](../../conceitos/mise.md)
- [Voltar para Ferramentas de terminal](README.md) e [Documentação do SetupVibe](../../README.md)
