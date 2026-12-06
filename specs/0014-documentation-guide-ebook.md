# 0014 Documentação embutida, guia do usuário, ebook e prints

Status: done

## Goal

Um agente precisa da referência exata de cada command dentro do binário, e uma pessoa precisa de um guia que vá da primeira instalação ao servidor. As duas documentações não podem se afastar do código.

## Behavior

`setupvibe <edição> --skill [topic]` e `docs [topic]` imprimem a documentação embutida em português ou inglês (`SETUPVIBE_LANG`, depois `LANG`, ou `docs --lang`), com os tópicos `cli`, `tui`, `mcp`, `config`, `exit-codes`, `troubleshooting`, `migration`, `inventory` e `reference`. O manual do CLI traz, para cada command, propósito, sintaxe, argumentos e options, saída, efeitos, permissões, recusas com exit codes, limites e cinco exemplos.

O guia do usuário fica em `docs/user/` e sai em PDF e EPUB por `bun run ebook`. `docs/comandos.md` é o mapa de todos os commands das quatro edições, e `docs/guias/` tem um guia por edição. A documentação mostra 63 quadros da TUI e 21 saídas do CLI em `docs/images/`, regerados por `bun run screenshots`.

## Design

Os manuais ficam em `{desktop,server,omarchy,remote}/docs/`, com a cópia em `en/`, e são embutidos no binário. Os apêndices do ebook saem das referências do CLI, da configuração, dos exit codes e do MCP. `scripts/screenshots.ts` usa o renderizador de teste do OpenTUI com dados fixos e gera SVG e PNG de paleta indexada. Os testes de documentação percorrem a árvore pública de cada edição.

## Surface

- Altera o command `docs` e a option global `--skill`: acrescentam os tópicos `troubleshooting`, `migration` e `inventory`, e `docs` ganha `--lang`.

## Tasks

- [x] Documentação embutida em português e inglês, com `docs --lang` `#termfy-docs`
- [x] Manual do CLI com uma seção por command e cinco exemplos `#termfy-docs`
- [x] Tópicos `troubleshooting`, `migration` e `inventory` no command `docs` e em `--skill` `#termfy-docs`
- [x] Guia do usuário em `docs/user/` e ebook em PDF e EPUB `#termfy-docs`
- [x] Mapa de commands e guias por edição `#termfy-docs`
- [x] Prints determinísticos das telas com `bun run screenshots` `#termfy-docs`

## Tests

- [x] `bun test shared/tests/docs-cli-reference.test.ts`: falha quando um command ou option registrado fica sem documentação em alguma edição ou idioma
- [x] `bun test shared/tests/docs-mcp-reference.test.ts` e `docs-reference.test.ts`: tools, resources, prompts, keys, exit codes e links
- [x] `bun run ebook:verify`: manifesto, hashes, links e fontes do ebook
- [x] Teste que confere se cada imagem citada em `docs/` existe e se o manifesto lista os PNGs da pasta (dev.38)

## Notes

- 2026-12-01: entregue em v2.0.0-dev.13, dev.25, dev.26, dev.37 e dev.38.
- 2026-12-05: ClickUp: [Referência de todos os comandos e guias por edição](https://app.clickup.com/t/17tr6jhe085) e [Prints das telas na documentação](https://app.clickup.com/t/17tr6jhe086).
- 2026-12-05: spec escrita de forma retroativa a partir do `CHANGELOG.md`, do código e das tarefas do ClickUp. Os testes de unidade foram conferidos com `bun run validate` nessa data (527 aprovados); os itens de contêiner, de macOS, de Windows e de CI foram marcados pelo registro de validação do `CHANGELOG.md`, sem nova execução.
