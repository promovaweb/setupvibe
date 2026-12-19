---
name: setupvibe-docs
description: Mantém a documentação oficial do SetupVibe 2 no padrão e com cobertura de 100%. Use ao criar, alterar ou remover command, argumento, option, item do catálogo, kit, tool do MCP, tela ou tecla da TUI, chave de configuração, exit code ou variável de ambiente; ao escrever ou revisar manuais em `<edição>/docs/`, `platforms/<edição>/docs/`, `docs/comecar/`, `docs/conceitos/`, `docs/edicoes/`, `docs/itens/`, `docs/kits/`, `docs/comandos/`, `docs/comandos.md`, `docs/user/` e espelhos em `docs/en/`; e antes de publicar uma versão.
---

# SetupVibe Docs

A documentação do SetupVibe 2 é parte do produto: sai embutida no binário, alimenta os agentes por `--skill` e é a referência oficial de quem usa. Esta skill diz onde cada informação mora, como cada página é escrita e como provar que nada ficou de fora.

Funciona em Claude Code, Codex e Antigravity. A fonte fica em `.agents/skills/setupvibe-docs/`, com links em `.claude/skills/` e `.codex/skills/`.

## Leitura prévia

| Tarefa | Referência |
| --- | --- |
| Saber onde uma informação mora e como as camadas se ligam | [references/architecture.md](references/architecture.md) |
| Escrever ou revisar a seção de um command | [references/command-section.md](references/command-section.md) |
| Escrever os outros tópicos (visão geral, TUI, MCP, configuração, exit codes, problemas, migração, guias) | [references/topics.md](references/topics.md) |
| Tom, vocabulário, tabelas, exemplos e paridade entre idiomas | [references/style.md](references/style.md) |
| Gerar, inserir e manter os prints da TUI | [references/screenshots.md](references/screenshots.md) |
| Medir a cobertura e fechar o que falta | [references/coverage.md](references/coverage.md) |

## Regras

1. **O código é a fonte.** Antes de escrever, leia o command no registro (`shared/core/cli/commands.ts` e o arquivo que o define), rode `./dist/setupvibe <edição> <command> --help` e, para o contrato completo, `./dist/setupvibe <edição> --opencli`. Nome, tipo, padrão, valores aceitos e exit codes saem do código, nunca da memória nem de outra edição.
2. **A edição vem primeiro.** Toda página responde por uma edição. Um command que existe em várias é documentado no manual de cada uma, com o que muda ali: itens do catálogo, permissões, recusas e exemplos. Não copie o texto de outra edição sem conferir cada linha contra o `--help` da edição.
3. **Cada fato em um lugar.** A referência por edição explica o command. O mapa (`docs/comandos.md`) e o índice (`docs/comandos/README.md`) apontam onde ele existe. Os guias por edição (`docs/edicoes/`), as páginas de item (`docs/itens/`), os tutoriais de kit (`docs/kits/`) e os conceitos (`docs/conceitos/`) organizam a leitura no GitHub e apontam para a referência. O guia do usuário (`docs/user/`) conta o caminho completo. Não repita tabela de options fora da referência.
4. **Seção de command completa.** Finalidade, Sintaxe, Argumentos e options, Saída, Efeitos persistentes, Permissões, Recusas e exit codes, Limites e cinco exemplos distintos. Todo argumento e toda option aparecem na tabela, com tipo, padrão e obrigatoriedade. Todo exit code declarado pelo command aparece em Recusas com o motivo.
5. **Exemplo que roda.** Cada exemplo passa no parser da edição. Use `--dry-run` quando o command escreve. Não invente saída: copie de uma execução real ou descreva os campos.
6. **Dois idiomas, mesma estrutura.** pt-BR e inglês têm os mesmos títulos, as mesmas tabelas e os mesmos exemplos. Commands, options, caminhos, variáveis e nomes de campo não são traduzidos.
7. **Mudou o produto, mudou a documentação no mesmo trabalho.** Uma alteração de command, option, item do catálogo, kit, tool, tela, tecla, chave, exit code ou variável só está pronta com a referência das edições afetadas, o mapa, os guias e as páginas do GitHub atualizados, e com a cobertura em 100%. Todo item novo ou kit novo ganha página própria em `docs/itens/` ou `docs/kits/` (e espelho em `docs/en/items/` ou `docs/en/kits/`) no mesmo trabalho, com o bloco gerado por `bun run docs:catalog` em dia.
8. **Blocos gerados em dia.** Os blocos entre `<!-- setupvibe:catalog:start -->` e `<!-- setupvibe:catalog:end -->` nas páginas de item, de kit e no índice `docs/comandos/README.md` (`docs/en/commands/README.md`) são gerados por `bun run docs:catalog`. Nunca edite manualmente dentro desses marcadores; rode o gerador e valide com `bun run docs:catalog --check`.
9. **Print gerado e em dia.** As telas da TUI aparecem na documentação por prints de `bun run screenshots`. Tela, texto, tema ou dado de exemplo alterado pede print regenerado no mesmo trabalho; o teste de frescor acusa o que ficou velho.
10. **TUI e web juntas.** Tudo o que a TUI de uma edição mostra ou faz existe na interface web dessa edição, e o inverso. Uma tela, ação ou dado novo é documentado nas duas no mesmo trabalho, com o print de cada uma.
11. **Nada fora do que existe.** Não documente command planejado, comportamento de outra versão nem detalhe de laboratório. O que só máquina real confirma é dito assim, em Limites.

## Passos

### 1. Levantar o que mudou

Liste as edições afetadas e os caminhos de command. Para uma mudança de código, compare o `--opencli` de cada edição antes e depois. Para uma revisão ampla, comece pela cobertura:

```bash
PATH=$HOME/.bun/bin:$PATH bun run docs:coverage
```

### 2. Atualizar a referência da edição

Edite `cli.md` na pasta da edição (tabela em [references/architecture.md](references/architecture.md)), na seção do command, cujo título é o caminho com `{{bin}}` na frente, pelo modelo de [references/command-section.md](references/command-section.md). Tools do MCP vão em `mcp.md`, telas e teclas em `tui.md`, chaves em `configuration.md`, códigos em `exit-codes.md`, sintomas e correções em `troubleshooting.md`.

### 3. Espelhar no inglês

Aplique a mesma mudança em `en/`, com os mesmos títulos e exemplos.

### 4. Atualizar o catálogo, o mapa e as camadas do GitHub

Quando um item, kit ou command muda, rode `bun run docs:catalog` para atualizar os blocos gerados em `docs/itens/`, `docs/kits/`, `docs/comandos/README.md` e nos espelhos em `docs/en/`. Escreva ou ajuste o texto abaixo do bloco gerado em cada página afetada (sem deixar `<!-- escrever -->`).

Em `docs/comandos.md` e `docs/en/commands.md`, ajuste a linha do command na tabela de disponibilidade e a entrada dele. Quando a mudança altera um caminho de uso ou conceito, ajuste `docs/comecar/`, `docs/conceitos/`, `docs/edicoes/<edição>/` (e seus espelhos em `docs/en/`) e o capítulo correspondente de `docs/user/`.

### 5. Conferir

```bash
PATH=$HOME/.bun/bin:$PATH bun run docs:catalog --check
PATH=$HOME/.bun/bin:$PATH bun run docs:coverage --github
PATH=$HOME/.bun/bin:$PATH bun test shared/tests/docs-coverage.test.ts shared/tests/docs-cli-reference.test.ts shared/tests/docs-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-github.test.ts shared/tests/remote-docs.test.ts
npx --yes markdownlint-cli2 '<arquivos alterados>'
PATH=$HOME/.bun/bin:$PATH bun run ebook
```

A cobertura precisa sair em 100% nas sete edições e na linha `github`, nos dois idiomas.

## Marcos

- Edições e caminhos afetados listados a partir do código.
- Referência atualizada em pt-BR e em inglês, com a mesma estrutura.
- Mapa, guias e guia do usuário coerentes com a referência.
- `bun run docs:coverage` em 100% e testes de documentação passando.

## Saída

Informe as edições e os arquivos alterados, a cobertura antes e depois, os testes rodados e o que ficou dependendo de máquina real.
