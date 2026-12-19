# jq

<!-- setupvibe:catalog:start -->

**jq**: Processador de JSON.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `1.8.2` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `1.8.2` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `1.8.2` | `exact` | padrão | `essencial`, `remoto` |
| `server` | `1.8.2` | `exact` | padrão | `essencial` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `jq@1.8.2` | - | não |
| `debian` | `mise` | `jq@1.8.2` | - | não |
| `mint` | `mise` | `jq@1.8.2` | - | não |
| `zorin` | `mise` | `jq@1.8.2` | - | não |
| `arch` | `mise` | `jq@1.8.2` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `jq@1.8.2` | - | não |
| `macos` | `mise` | `jq@1.8.2` | - | não |
| `wsl` | `mise` | `jq@1.8.2` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`, `server`) `jq --version` (saída esperada: `1.8.2`); (`omarchy`) `jq --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://jqlang.org/), [Documentação oficial](https://jqlang.org/manual/)

<!-- setupvibe:catalog:end -->

## O que é

O `jq` lê, formata, filtra e transforma JSON diretamente na linha de comando. Ele integra o kit [Base](../../kits/base.md) e é usado em scripts e no dia a dia para extrair campos de respostas de APIs ou da saída `--json` do próprio `setupvibe`.

## Como o SetupVibe instala

Nas edições `linux`, `remote`, `macos` e `server`, o SetupVibe instala o `jq` pelo `mise` na versão exata `1.8.2` (`jq@1.8.2`), rodando `mise use --global --yes jq@1.8.2` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras nem passos adicionais.

Na edição `omarchy`, o `jq` é marcado como `preinstalled` porque já vem na distribuição; o SetupVibe apenas verifica o binário.

A verificação executa `jq --version` e confere `1.8.2` nas edições gerenciadas pelo `mise` ou código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install jq --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote`, `macos` e `server`:** binário em `~/.local/share/mise/installs/jq/1.8.2/`, shim em `~/.local/share/mise/shims/jq` e entrada global em `~/.config/mise/config.toml`.
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/jq`.
- **Aliases do shell:** `~/.setupvibe/shell/aliases.sh` define o alias `jsonf` apontando para `jq .`.

## Guia prático

Confira a versão instalada:

```bash
jq --version
```

Formate e colorize um arquivo JSON (ou use o alias `jsonf` em pipe):

```bash
jq . package.json
```

Extraia um campo específico sem aspas usando `-r`:

```bash
jq -r '.version' package.json
```

Filtre itens de uma lista com `select`:

```bash
setupvibe linux list --json | jq '.items[] | select(.selected == true) | .id'
```

Gere JSON compacto em uma única linha para enviar a outra ferramenta:

```bash
jq -c . dados.json
```

## Configuração

O `jq` não usa arquivo de configuração persistente e o SetupVibe não define chaves específicas para ele. No bloco gerenciado do shell, `~/.setupvibe/shell/aliases.sh` disponibiliza o alias `jsonf` (`jq .`) para formatar JSON com cores.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove jq --dry-run
```

Nas edições `linux`, `remote`, `macos` e `server`, a remoção executa `mise unuse --global --yes jq`, retirando o `jq` da configuração global do `mise` e removendo o shim. Na `omarchy`, a remoção é recusada porque o binário pertence à distribuição. Itens adotados exigem `--force`.

## Problemas comuns

- **Erro `parse error: Invalid numeric literal`:** a entrada não é JSON válido (comum quando uma API devolve HTML de erro ou texto vazio). Confirme o conteúdo bruto antes do pipe com `curl -s <url> | head`.
- **Outro `jq` aparece antes no `PATH`:** o `setupvibe linux doctor` reporta `other-jq`. Confira com `which -a jq` e remova a cópia antiga ou coloque `~/.local/share/mise/shims` primeiro no `PATH`.
- **Comando `jq` não encontrado após a instalação:** recarregue o shell com `exec $SHELL -l` ou abra um novo terminal.

## Links

- [Site oficial do jq](https://jqlang.org/)
- [Manual oficial do jq](https://jqlang.org/manual/)
- Kit: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Shell e PATH](../../conceitos/shell-e-path.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
