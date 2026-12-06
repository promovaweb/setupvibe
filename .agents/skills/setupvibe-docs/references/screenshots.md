# Prints da TUI

Os prints da documentação são gerados, nunca tirados à mão. `bun run screenshots` monta cada tela com dados fixos por edição, grava o quadro em SVG e converte em PNG em `docs/images/tui/` (e as saídas de CLI em `docs/images/cli/`). `docs/images/tui/manifest.json` lista cada imagem com a edição, a tela, o estado, o tamanho e o hash do quadro que a gerou.

## Onde entram

| Documento | Prints |
| --- | --- |
| `tui.md` de cada edição | a Home e cada tela da edição, no estado principal, e o fluxo de uma ação (plano, confirmação, progresso, resultado) |
| `docs/guias/<edição>.md` | a Home e as telas dos passos que o guia percorre |
| `docs/user/` | as telas citadas em cada capítulo |

Cada imagem tem texto alternativo que descreve o que a tela mostra, na língua do arquivo. O caminho é relativo ao arquivo. O binário não imprime as linhas de imagem em `--skill` e `docs`.

## Quando regenerar

Sempre que uma tela, um texto da TUI, um tema, um ícone ou os dados de exemplo mudarem:

```bash
PATH=$HOME/.bun/bin:$PATH bun run screenshots
PATH=$HOME/.bun/bin:$PATH bun test shared/tests/documentation-images.test.ts shared/tests/screenshots-fresh.test.ts
```

O teste de frescor monta os quadros de novo e compara com o hash do manifesto: tela alterada sem print regenerado faz o teste falhar. Tela nova entra no roteiro de captura (`scripts/screenshot-capture.ts`) e ganha o print nos documentos da tabela acima no mesmo trabalho.

## Regras

- Dados de exemplo fixos e sem informação pessoal: nomes como `ana` e `deploy`, máquinas como `dev` e `lab`.
- Tamanho de referência 100x30, no tema `night`, em pt-BR para os documentos em português e em inglês para os de `en/`.
- Nome do arquivo: `<edição>-<tela>[-<estado>].png`, em minúsculas.
- Imagem que nenhum documento cita sai da pasta e do manifesto.
