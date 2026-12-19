# Cobertura

```bash
PATH=$HOME/.bun/bin:$PATH bun run docs:catalog --check           # confere blocos gerados de itens, kits e índice
PATH=$HOME/.bun/bin:$PATH bun run docs:coverage                  # tabela por edição, linha github e idioma
PATH=$HOME/.bun/bin:$PATH bun run docs:coverage --edition wsl --github  # uma edição e a linha github
PATH=$HOME/.bun/bin:$PATH bun run docs:coverage --edition wsl    # uma edição
PATH=$HOME/.bun/bin:$PATH bun run docs:coverage --json           # itens que faltam, para script
```

O comando sai com 1 quando alguma linha das edições fica abaixo de 100%, e também quando a linha `github` fica abaixo de 100%. Com `--edition`, a linha `github` só conta com `--github` ou `SETUPVIBE_DOCS_GITHUB=strict`.

## O que entra na conta

| Item | Onde precisa aparecer |
| --- | --- |
| Caminho de command | seção `###` em `cli.md` e linha no mapa |
| Argumento posicional e option | tabela da seção do command |
| Exit code declarado pelo command | `Recusas e exit codes` da seção |
| Subseções obrigatórias e cinco exemplos distintos | seção do command |
| Option global e tópico de `--skill` | parte inicial de `cli.md` |
| Chave de configuração, tipo, padrão e valores | `configuration.md` |
| Variável de ambiente `SETUPVIBE_*` | `configuration.md` |
| Exit code do núcleo | `exit-codes.md` |
| Tool, cada campo de entrada, resource e prompt | `mcp.md` |
| Tela e tecla da TUI | `tui.md` |
| Título e exemplo presentes em pt-BR | mesmo título e exemplo em `en/` |
| Item do catálogo | página em `docs/itens/<categoria>/<item>.md` e `docs/en/items/<category>/<item>.md` com bloco gerado em dia e seções preenchidas |
| Kit em `shared/bundles.json` | tutorial em `docs/kits/<kit>.md` e `docs/en/kits/<kit>.md` com bloco gerado em dia e seções preenchidas |
| Pasta de edição e páginas de conceito | `docs/edicoes/<edição>/` (`README.md`, `instalacao.md`, `configuracao.md`), `docs/conceitos/` e espelhos em `docs/en/` |
| Índice de commands | `docs/comandos/README.md` e `docs/en/commands/README.md` com bloco gerado em dia e todos os commands de todas as edições |
| Navegação e texto em dia | `README.md` em toda pasta de `docs/`, links relativos válidos com âncora existente e ausência de texto desatualizado (como `laravel-installer` pelo Composer) |

## Fechar o que falta

1. Rode `bun run docs:catalog` se houver bloco gerado desatualizado (`github-catalog-block` ou `github-commands-index`).
2. Rode `bun run docs:coverage --json` e agrupe as faltas por arquivo.
3. Para cada falta, leia o código e o `--help` da edição e escreva pelo modelo da skill.
4. Rode de novo até 100% em todas as linhas (incluindo `github` em pt-BR e en) e depois os testes de documentação (`shared/tests/docs-*.test.ts`).

Cobertura mede presença, não qualidade. Uma seção que cita a option sem explicar o efeito conta para o número e não está pronta: releia o que escreveu contra o `--help`.
