# tlrc

<!-- setupvibe:catalog:start -->

**tlrc**: Cliente das páginas tldr.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.13.1` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `1.13.1` | `exact` | padrão | `essencial`, `remoto` |
| `linux` | `1.13.1` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `tlrc@1.13.1` | - | não |
| `debian` | `mise` | `tlrc@1.13.1` | - | não |
| `mint` | `mise` | `tlrc@1.13.1` | - | não |
| `zorin` | `mise` | `tlrc@1.13.1` | - | não |
| `arch` | `mise` | `tlrc@1.13.1` | - | não |
| `bluefin` | `mise` | `tlrc@1.13.1` | - | não |
| `macos` | `mise` | `tlrc@1.13.1` | - | não |
| `wsl` | `mise` | `tlrc@1.13.1` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `tldr --version` (saída esperada: `1.13.1`)
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://github.com/tldr-pages/tlrc)

<!-- setupvibe:catalog:end -->

## O que é

O `tlrc` é o cliente oficial em Rust das páginas `tldr`, chamado pelo comando `tldr`. Ele mostra exemplos curtos e diretos das opções mais usadas de comandos do terminal (como `tar`, `rsync`, `ffmpeg` ou `find`), funcionando como consulta rápida complementar às páginas `man`.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `tlrc` pelo `mise` na versão exata `1.13.1` (`tlrc@1.13.1`), rodando `mise use --global --yes tlrc@1.13.1` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras nem passos adicionais.

A verificação executa `tldr --version` e confere `1.13.1`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install tlrc --dry-run
```

## Onde ficam os arquivos

- **Instalação e shim (`linux`, `remote` e `macos`):** binário em `~/.local/share/mise/installs/tlrc/1.13.1/`, shim em `~/.local/share/mise/shims/tldr` e entrada global em `~/.config/mise/config.toml`.
- **Cache das páginas:** `~/.cache/tlrc/` no Linux e `~/Library/Caches/tlrc/` no macOS (baixado na primeira consulta ou com `tldr --update`).
- **Configuração opcional do usuário:** caminho exibido por `tldr --config-path` (em geral `~/.config/tlrc/config.toml`).

## Guia prático

Confira a versão instalada:

```bash
tldr --version
```

Veja os exemplos práticos de um comando comum:

```bash
tldr tar
```

Baixe ou atualize o cache local das páginas para uso offline:

```bash
tldr --update
```

Consulte a página de um comando específico de outra plataforma (`-p`):

```bash
tldr -p windows diskpart
```

Liste os comandos disponíveis no cache e veja o caminho do arquivo de configuração:

```bash
tldr --list
tldr --config-path
```

## Configuração

O SetupVibe não cria arquivo de configuração para o `tlrc` nem define chaves específicas para ele. Para configurar idioma preferencial (como `pt_BR`) ou atualização automática de cache, gere o arquivo com `tldr --gen-config` e edite o TOML no caminho indicado por `tldr --config-path`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove tlrc --dry-run
```

A remoção executa `mise unuse --global --yes tlrc`, retirando o `tlrc` da configuração global do `mise` e removendo o shim `tldr`. O cache em `~/.cache/tlrc/` e o `config.toml` do usuário não são apagados. Itens adotados exigem `--force`.

## Problemas comuns

- **Primeira consulta falha sem internet (`cache is empty`):** o `tlrc` precisa baixar o índice de páginas pelo menos uma vez. Com conexão ativa, rode `tldr --update`.
- **Outro cliente `tldr` responde antes no `PATH`:** o `setupvibe linux doctor` reporta `other-tlrc`. Confirme com `which -a tldr` e remova a cópia antiga ou coloque `~/.local/share/mise/shims` primeiro no `PATH`.

## Links

- [Repositório oficial do tlrc](https://github.com/tldr-pages/tlrc)
- [Manual do tlrc](https://tldr.sh/tlrc)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
