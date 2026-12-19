# fastfetch

<!-- setupvibe:catalog:start -->

**fastfetch**: Informações do sistema.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `2.71.0` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `2.71.0` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `2.71.0` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `fastfetch@2.71.0` | - | não |
| `debian` | `mise` | `fastfetch@2.71.0` | - | não |
| `mint` | `mise` | `fastfetch@2.71.0` | - | não |
| `zorin` | `mise` | `fastfetch@2.71.0` | - | não |
| `arch` | `mise` | `fastfetch@2.71.0` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `fastfetch@2.71.0` | - | não |
| `macos` | `mise` | `fastfetch@2.71.0` | - | não |
| `wsl` | `mise` | `fastfetch@2.71.0` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`) `fastfetch --version` (saída esperada: `2.71.0`); (`omarchy`) `fastfetch --version`
- **Kits:** Nenhum.
- **Links oficiais:** [Site oficial](https://github.com/fastfetch-cli/fastfetch), [Documentação oficial](https://github.com/fastfetch-cli/fastfetch/wiki)

<!-- setupvibe:catalog:end -->

## O que é

O `fastfetch` imprime um resumo rápido da máquina no terminal: sistema operacional, kernel, tempo ligado, CPU, GPU, memória, discos, shell e terminal. Escrito em C como sucessor de desempenho do `neofetch`, ajuda a conferir o ambiente local ou remoto em um comando.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `fastfetch` pelo `mise` na versão exata `2.71.0` (`fastfetch@2.71.0`), rodando `mise use --global --yes fastfetch@2.71.0` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras nem passos adicionais.

Na edição `omarchy`, o `fastfetch` é marcado como `preinstalled` porque já vem na distribuição; o SetupVibe apenas verifica sua execução.

A verificação executa `fastfetch --version` e confere `2.71.0` nas edições gerenciadas pelo `mise` ou código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install fastfetch --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** binário em `~/.local/share/mise/installs/fastfetch/2.71.0/`, shim em `~/.local/share/mise/shims/fastfetch` e entrada global em `~/.config/mise/config.toml`.
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/fastfetch`.
- **Configuração opcional do usuário:** `~/.config/fastfetch/config.jsonc`, gerada sob demanda com `fastfetch --gen-config`.

## Guia prático

Confira a versão instalada:

```bash
fastfetch --version
```

Exiba o resumo completo da máquina:

```bash
fastfetch
```

Imprima apenas os dados, sem o logotipo ASCII:

```bash
fastfetch --logo none
```

Mostre somente módulos específicos (por exemplo CPU, memória e disco):

```bash
fastfetch -s cpu:memory:disk
```

Gere o arquivo de configuração padrão para personalizar módulos e layout:

```bash
fastfetch --gen-config
```

## Configuração

O SetupVibe não cria nem altera `~/.config/fastfetch/config.jsonc` e não possui chaves de configuração para o `fastfetch`. Para ajustar quais módulos aparecem por padrão, gere o arquivo com `fastfetch --gen-config` e edite o JSONC.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove fastfetch --dry-run
```

Nas edições `linux`, `remote` e `macos`, a remoção executa `mise unuse --global --yes fastfetch`, retirando o item da configuração global do `mise` e removendo o shim. Configurações em `~/.config/fastfetch/` não são apagadas. Na `omarchy`, a remoção é recusada porque o binário pertence à distribuição. Itens adotados exigem `--force`.

## Problemas comuns

- **Comando `fastfetch` não encontrado após a instalação:** o shell atual ainda não carregou os shims do `mise`. Confirme com `setupvibe linux doctor` e rode `exec $SHELL -l` ou abra um novo terminal.
- **Outro `fastfetch` responde antes no `PATH`:** o `setupvibe linux doctor` reporta `other-fastfetch`. Confirme com `which -a fastfetch` e remova a cópia antiga ou coloque `~/.local/share/mise/shims` primeiro no `PATH`.
- **Erro de sintaxe depois de editar `config.jsonc`:** valide executando `fastfetch --config ~/.config/fastfetch/config.jsonc` ou renomeie o arquivo para testar com o padrão limpo.

## Links

- [Repositório oficial do fastfetch](https://github.com/fastfetch-cli/fastfetch)
- [Wiki oficial do fastfetch](https://github.com/fastfetch-cli/fastfetch/wiki)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
