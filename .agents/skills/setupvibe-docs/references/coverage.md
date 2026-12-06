# Cobertura

```bash
PATH=$HOME/.bun/bin:$PATH bun run docs:coverage                 # tabela por edição e idioma
PATH=$HOME/.bun/bin:$PATH bun run docs:coverage --edition wsl   # uma edição
PATH=$HOME/.bun/bin:$PATH bun run docs:coverage --json          # itens que faltam, para script
```

O comando sai com 1 quando alguma linha fica abaixo de 100%.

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

## Fechar o que falta

1. Rode com `--json` e agrupe as faltas por arquivo.
2. Para cada falta, leia o código e o `--help` da edição e escreva pelo modelo da skill.
3. Rode de novo até 100% e depois os testes de documentação.

Cobertura mede presença, não qualidade. Uma seção que cita a option sem explicar o efeito conta para o número e não está pronta: releia o que escreveu contra o `--help`.
