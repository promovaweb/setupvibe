# Tipografia do SetupVibe

## Famílias

- **Manrope**: títulos, chamadas e wordmark editável; pesos 500 a 800.
- **Inter**: interface, texto corrido e dados; pesos 400 a 700.
- **JetBrains Mono**: comandos e exemplos de terminal.

As versões latinas de Manrope e Inter estão em `../fonts/`. Todas usam a
SIL Open Font License, preservada nos arquivos `OFL-*.txt`.

## Interface web do serviço

Desde a spec 0047, a web do serviço usa só duas famílias, ambas baixadas do
Google Fonts e servidas pelo próprio binário, sem CDN:

| Família | Uso na web | Arquivos em `../fonts/` | Licença |
| --- | --- | --- | --- |
| Inter | Texto, títulos e marca; pesos 400, 600 e 700 | `inter-latin.woff2`, `inter-latin-ext.woff2` | `OFL-Inter.txt` |
| JetBrains Mono | Números, IDs, versões, teclas e comandos | `jetbrains-mono-latin.woff2`, `jetbrains-mono-latin-ext.woff2` | `OFL-JetBrainsMono.txt` |

Origem: [Inter](https://fonts.google.com/specimen/Inter) e
[JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) no Google
Fonts. A Manrope segue nos arquivos da marca para o logotipo editável e não
entra no binário.

## Escala para interfaces

| Token | Tamanho/linha | Peso | Uso |
| --- | ---: | ---: | --- |
| `display` | 56/64 px | 750 | Aberturas amplas |
| `h1` | 40/48 px | 750 | Título principal |
| `h2` | 32/40 px | 700 | Seções |
| `h3` | 24/32 px | 700 | Subseções e cards |
| `body-lg` | 18/30 px | 400 | Introduções |
| `body` | 16/26 px | 400 | Texto corrente |
| `small` | 14/22 px | 500 | Metadados |
| `code` | 14/22 px | 500 | Código |

Em telas estreitas, use `display` em 44/52 px e `h1` em 36/44 px. Não use
texto corrido abaixo de 16 px.
