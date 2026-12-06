# Seção de command

Uma seção por caminho de command, grupo incluído. O título usa `{{bin}}`, que vira `setupvibe <edição>`; os commands `edition` e `edition set` usam `setupvibe` direto.

````markdown
### `{{bin}} qemu vm create`

Uma frase no imperativo que diz o que o command faz e para quê.

#### Sintaxe

```bash
{{bin}} qemu vm create <name> [options]
```

#### Argumentos e options

##### Argumentos posicionais

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `name` | – | texto | – | sim | O | O que é, com o formato aceito. |

##### Opções

| Nome | Alias | Tipo / valores | Padrão | Obrigatório | Edições | Descrição |
| --- | --- | --- | --- | --- | --- | --- |
| `--cpus` `<count>` | – | inteiro de 1 a 256 | `2` | não | O | CPUs virtuais. |
| `--dry-run` | – | flag | `false` | não | O | Mostra o plano sem gravar nada. |

#### Saída

O que sai em texto e os campos de `data` no envelope `--json`.

#### Efeitos persistentes

Arquivos, pacotes, serviços e contas que o command cria ou altera, com caminho e permissão. `Nenhum.` quando só lê.

#### Permissões

O que exige: root, sudo, UAC, grupo, programa instalado.

#### Recusas e exit codes

Cada recusa com o nome e o número do código: `USAGE` (2), `UNSUPPORTED_SYSTEM` (11). Todo código declarado pelo command aparece aqui.

#### Limites

O que o command não faz, o que depende de máquina real e o que fica para o usuário.

#### Exemplos

```bash
{{bin}} qemu vm create dev --dry-run   # plano com os padrões
```
````

## Regras da seção

- Em inglês os títulos são `Syntax`, `Arguments and options`, `Positional arguments`, `Options`, `Output`, `Persistent effects`, `Permissions`, `Refusals and exit codes`, `Limits` e `Examples`.
- A tabela lista todos os argumentos e todas as options do command naquela edição, na ordem do `--help`. Sem argumentos ou sem options, a subseção diz `Nenhum.` ou `Nenhuma.`.
- `Tipo / valores` diz `flag` para option sem valor, o tipo e a faixa para número, e a lista entre crases para enum.
- `Padrão` traz o valor ou a fonte consultada (variável de ambiente, chave de configuração). `–` quando não há.
- `Edições` usa as letras R, M, W, WS, O, L e S das edições que têm aquele parâmetro.
- Cinco exemplos, um por bloco, todos diferentes, cada um com o comando completo e um comentário curto. Pelo menos um com `--json` e, se o command escreve, um com `--dry-run`.
- Grupo sem ação própria (`config`, `ssh`, `qemu vm`): finalidade, sintaxe, as subseções com `Nenhum.` onde couber, a nota de que sem subcommand ele imprime a ajuda e sai com 2, e cinco exemplos que combinam os subcommands.
- A descrição explica o efeito para quem usa. Não repita o nome da option como descrição.
