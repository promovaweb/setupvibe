# Brand spec: SetupVibe

Registro da marca para a skill Hallmark (`references/brand-truth.md`). A
fonte é a pasta `brand/` deste repositório; nada aqui foi inferido de fora.

| Papel | Claro | Escuro | Fonte |
| --- | --- | --- | --- |
| paper | #F2F8F9 | #001117 | `brand/colors/palette.json`, neutros |
| paper-2 | #E4EBEE | #03212A | neutros |
| paper-3 | #C9D6DC | #0C2E3A | neutros |
| ink | #001117 | #F2F8F9 | `brand/tokens.json`, text |
| ink-2 | #2D4C58 | #B2C6CE | `brand/tokens.json`, muted |
| rule | #C9D6DC | #2D4C58 | `brand/tokens.json`, border |
| accent | #075985 | #7DD3FC | `brand/tokens.json`, accent |
| focus | #15626A | #5EEDE1 | `brand/tokens.json`, focus |
| ok | #047857 | #6EE7B7 | `brand/tokens.json`, success |
| warn | #92400E | #FCD34D | `brand/tokens.json`, warning |
| error | #B91C1C | #FCA5A5 | `brand/tokens.json`, error |

- Faces: Manrope (títulos e marca) e Inter (texto), de `brand/fonts/`, servidas pelo próprio binário.
- Marca na interface: o nome "SetupVibe" em Manrope 800. Nenhum logo de terceiro.
- Tom: técnico e utilitário, de console de servidor. Material: o produto com dados reais do serviço.
- Contraste: pares conferidos pelo teste de AC-009 em `web/tests/shell.test.tsx` e por `brand/accessibility.md`.
- Uso: os tokens ficam no `@theme` de `web/src/styles/app.css`.
