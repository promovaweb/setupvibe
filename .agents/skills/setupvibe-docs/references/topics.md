# Os outros tópicos

## `README.md` (visão geral)

Para quem é a edição, os sistemas onde ela roda, o que ela instala ou administra, o primeiro comando e os links para os outros sete tópicos. Diga o que a edição recusa (sistema fora do suporte, código 11) e qual edição usar no lugar.

## `tui.md`

Como abrir (`{{bin}} tui`, `--tab`), a Home com os cartões, uma seção por tela disponível na edição com os painéis, as ações e as teclas, a barra de teclas global, os temas e o mouse. Toda tela de `availableScreens()` da edição e toda tecla da barra aparecem.

## `mcp.md`

Como iniciar o servidor (`{{bin}} mcp`), a tabela de tools, resources e prompts registrados na edição e uma seção por tool com: finalidade, cada campo de entrada (nome, tipo, padrão, obrigatório), a saída, as recusas e exemplos de chamada. Tool de escrita explica `dry_run`, `confirm` e `confirm_name`.

## `configuration.md`

Onde o arquivo fica, a precedência (linha de comando, ambiente, arquivo), a tabela de todas as chaves com tipo, padrão, valores aceitos e efeito, as variáveis de ambiente `SETUPVIBE_*` com o que cada uma faz, e cinco exemplos distintos de `config set`, `config get` e `config unset`.

## `exit-codes.md`

A tabela de todos os códigos com número, nome, significado e o que fazer. Para os códigos que a edição usa de forma própria, um exemplo de situação.

## `troubleshooting.md`

Por sintoma: o que a pessoa vê, a causa provável, o comando que confirma e a correção. Comece por `{{bin}} doctor` e `{{bin}} system`.

## `migration.md`

Como chegar a esta edição vindo do SetupVibe 1 ou de outra edição do 2, e o que muda. Edição sem caminho de migração diz isso em uma frase e aponta a instalação.

## Mapa (`docs/comandos.md`)

Gramática, options globais com as edições de cada uma, tabela de disponibilidade com uma coluna por edição na ordem R, M, W, WS, O, L, S, e uma entrada curta por command com o link para a seção na referência de cada edição. Sem tabela de options por command.

## Guias (`docs/guias/<edição>.md`)

Por tarefas, na ordem de quem instala: requisitos, instalação do binário, escolha da edição, `init`, instalação dos itens, TUI, manutenção, problemas comuns. Cada passo traz o comando e o link para a seção da referência.

## Guia do usuário (`docs/user/`)

Capítulos numerados que viram o ebook. Texto corrido, com os commands em contexto. Quando um capítulo cita um command, o nome e as options batem com a referência.
