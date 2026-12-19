# fd

<!-- setupvibe:catalog:start -->

**fd**: Localizador de arquivos rápido.

| Edição | Versão | Política | Seleção | Perfis |
| --- | --- | --- | --- | --- |
| `remote` | `10.5.2` | `exact` | padrão | `essencial`, `remoto` |
| `macos` | `10.5.2` | `exact` | padrão | `essencial`, `remoto` |
| `omarchy` | `system` | `system` | padrão | `essencial`, `remoto` |
| `linux` | `10.5.2` | `exact` | padrão | `essencial`, `remoto` |

| Sistema | Método | Pacote, ferramenta ou origem | Checksum | Sudo |
| --- | --- | --- | --- | --- |
| `ubuntu` | `mise` | `fd@10.5.2` | - | não |
| `debian` | `mise` | `fd@10.5.2` | - | não |
| `mint` | `mise` | `fd@10.5.2` | - | não |
| `zorin` | `mise` | `fd@10.5.2` | - | não |
| `arch` | `mise` | `fd@10.5.2` | - | não |
| `omarchy` | `preinstalled` | - | - | - |
| `bluefin` | `mise` | `fd@10.5.2` | - | não |
| `macos` | `mise` | `fd@10.5.2` | - | não |
| `wsl` | `mise` | `fd@10.5.2` | - | não |

- **Dependências:** Nenhuma.
- **Verificação:** (`remote`, `macos`, `linux`) `fd --version` (saída esperada: `10.5.2`); (`omarchy`) `fd --version`
- **Kits:** [Base](../../kits/base.md)
- **Links oficiais:** [Site oficial](https://github.com/sharkdp/fd)

<!-- setupvibe:catalog:end -->

## O que é

O `fd` encontra arquivos e pastas pelo nome com uma sintaxe mais curta que a do `find`, saída colorida e busca paralela. Por padrão ele respeita `.gitignore` e pula arquivos ocultos, o que evita ruído de `node_modules` e `.git`. Ele faz parte do kit [Base](../../kits/base.md) e funciona muito bem combinado com `fzf` e `bat`.

## Como o SetupVibe instala

Nas edições `linux`, `remote` e `macos`, o SetupVibe instala o `fd` pelo `mise` na versão exata `10.5.2` (`fd@10.5.2`), rodando `mise use --global --yes fd@10.5.2` com `MISE_LOCKFILE=false` e sem pedir sudo. Não há dependências extras nem passos adicionais.

Na edição `omarchy`, o `fd` é marcado como `preinstalled` porque já vem na distribuição; o SetupVibe apenas verifica o binário.

A verificação executa `fd --version` e confere `10.5.2` nas edições gerenciadas pelo `mise` ou código de saída 0 na `omarchy`. Numa segunda execução, se a verificação já passa, o passo é pulado automaticamente, salvo com `--force`.

```bash
setupvibe linux install fd --dry-run
```

## Onde ficam os arquivos

- **`linux`, `remote` e `macos`:** binário em `~/.local/share/mise/installs/fd/10.5.2/`, shim em `~/.local/share/mise/shims/fd` e entrada global em `~/.config/mise/config.toml`.
- **`omarchy`:** binário mantido pela distribuição em `/usr/bin/fd`.
- **Regras globais de exclusão opcionais:** `~/.config/fd/ignore`, criada apenas se você quiser ignorar padrões extras em todas as buscas.

## Guia prático

Confira a versão instalada:

```bash
fd --version
```

Encontre arquivos que contenham um termo no nome (sem entrar em pastas ignoradas pelo `.gitignore`):

```bash
fd README
```

Filtre por extensão dentro de uma pasta específica:

```bash
fd -e ts src/
```

Inclua arquivos ocultos (`-H`) e arquivos ignorados pelo `.gitignore` (`-I`):

```bash
fd -H -I env
```

Liste apenas diretórios (`-t d`) com caminhos absolutos (`-a`):

```bash
fd -t d -a
```

Execute um comando para cada resultado encontrado (use `-X` para passar todos de uma vez):

```bash
fd -e md -x wc -l
```

## Configuração

O SetupVibe não grava arquivo de configuração para o `fd` nem define chaves específicas para ele. Se precisar ignorar diretórios globalmente em toda busca, crie `~/.config/fd/ignore` no formato do `.gitignore`.

## Remover

Simule a remoção antes de aplicar:

```bash
setupvibe linux remove fd --dry-run
```

Nas edições `linux`, `remote` e `macos`, a remoção executa `mise unuse --global --yes fd`, retirando o item da configuração global do `mise` e removendo o shim. Arquivos pessoais em `~/.config/fd/` permanecem. Na `omarchy`, a remoção é recusada porque o binário pertence à distribuição. Itens adotados exigem `--force`.

## Problemas comuns

- **Um arquivo existente não aparece nos resultados:** o `fd` oculta arquivos que começam com ponto e tudo o que está no `.gitignore`. Confirme rodando `fd -H -I <nome>`.
- **No Debian/Ubuntu o pacote nativo usa `fdfind`, não `fd`:** o SetupVibe evita esse conflito instalando pelo `mise` diretamente como `fd`. Se `which fd` não encontrar nada, rode `setupvibe linux doctor` e recarregue o shell com `exec $SHELL -l`.
- **Outra cópia do `fd` aparece antes no `PATH`:** o `setupvibe linux doctor` reporta `other-fd`. Confira com `which -a fd` e remova a cópia antiga ou priorize `~/.local/share/mise/shims` no `PATH`.

## Links

- [Repositório oficial do fd](https://github.com/sharkdp/fd)
- Kit: [Base](../../kits/base.md)
- Conceitos: [mise](../../conceitos/mise.md), [Métodos de instalação](../../conceitos/metodos-de-instalacao.md)
- Referência de commands: [`install` (Linux)](../../../linux/docs/cli.md#bin-install), [`remove` (Linux)](../../../linux/docs/cli.md#bin-remove)

Voltar para [Ferramentas de terminal](README.md) ou para a [documentação principal](../../README.md).
