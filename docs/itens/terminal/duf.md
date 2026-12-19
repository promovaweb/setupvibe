# duf

<!-- setupvibe:catalog:start -->

**duf**: Visão do uso de disco.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `0.9.1` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `0.9.1` | `exact` | padrão | `essencial`, `remoto` |
| `linux` | `0.9.1` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `duf@0.9.1` | - | não |
| `debian` | `mise` | `duf@0.9.1` | - | não |
| `mint` | `mise` | `duf@0.9.1` | - | não |
| `zorin` | `mise` | `duf@0.9.1` | - | não |
| `arch` | `mise` | `duf@0.9.1` | - | não |
| `bluefin` | `mise` | `duf@0.9.1` | - | não |
| `macos` | `mise` | `duf@0.9.1` | - | não |
| `wsl` | `mise` | `duf@0.9.1` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** `duf --version` (saída esperada: `0.9.1`)
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://github.com/muesli/duf)

<!-- setupvibe:catalog:end -->

## O que é

O `duf` exibe discos, partições e pontos de montagem da máquina em tabelas coloridas, separando dispositivos locais, virtuais e de rede com barras de uso. Ele substitui o `df` tradicional quando você precisa ler espaço livre e ocupado rapidamente no terminal.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `duf` pelo `mise` na versão exata `0.9.1` (`duf@0.9.1`), rodando `mise use --global --yes duf@0.9.1` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras nem passos adicionais além do `mise`.

A verificação executa `duf --version` e confere a versão `0.9.1`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install duf --dry-run
```

## Onde ficam os arquivos

- **Instalação e shim (`linux`, `remote` e `macos`):** binário em `~/.local/share/mise/installs/duf/0.9.1/`, shim em `~/.local/share/mise/shims/duf` e entrada global em `~/.config/mise/config.toml` (com checksum em `~/.config/mise/mise.lock` ao final de `auto`).

## Guia prático

Confira a versão instalada:

```bash
duf --version
```

Veja todos os discos e pontos de montagem agrupados por categoria:

```bash
duf
```

Inspecione apenas o sistema de arquivos que contém um caminho específico:

```bash
duf /home
```

Mostre somente dispositivos locais e ordene pelo percentual de uso:

```bash
duf --only local --sort usage
```

Exporte a leitura em JSON para uso em scripts ou pipelines com `jq`:

```bash
duf --json
```

## Configuração

O `duf` não usa arquivo de configuração persistente e o SetupVibe não define chaves específicas para ele. Se quiser fixar opções como `--only local`, crie um alias pessoal em `~/.zshrc.local`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove duf --dry-run
```

A remoção executa `mise unuse --global --yes duf`, retirando o `duf` da configuração global do `mise` e removendo o shim. Nenhum arquivo de usuário é apagado. Se o `duf` foi adotado de uma instalação prévia na máquina, a remoção exige `--force`.

## Problemas comuns

- **Comando `duf` não encontrado após a instalação:** a sessão atual do shell ainda não carregou `~/.local/share/mise/shims`. Confirme com `setupvibe linux doctor` e abra um novo terminal ou rode `exec $SHELL -l`.
- **Outra versão do `duf` responde no `PATH`:** o `setupvibe linux doctor` sinaliza `other-duf` quando encontra um binário fora do `mise`. Verifique com `which -a duf` e remova a cópia externa ou ajuste a ordem do `PATH`.

## Links

- [Repositório oficial do duf](https://github.com/muesli/duf)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
