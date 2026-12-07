---
schemaVersion: "1.0.0"
scope: project
name: SetupVibe (interface web do serviço)
description: Console web do SetupVibe 2 para quem administra um servidor ou uma estação Linux ver a máquina e executar ações com plano e confirmação.
surfaces: [webapp]
frameworks: [react]
tokensFile: web/src/styles/app.css
themes: [light, dark]
createdAt: 2026-12-06T17:30:00-03:00
updatedAt: 2026-12-06T17:30:00-03:00
---

<!-- markdownlint-disable MD013 MD041 -->

## Visão geral

A web é servida pelo próprio binário e mostra o que a TUI mostra, com as
mesmas teclas. O desenho segue a skill Hallmark no escopo de telas de
aplicação e a marca de `brand/`. Quando este guia e `DESIGNSYSTEM.MD`
divergirem da Hallmark em assunto visual, a Hallmark prevalece (spec 0033,
DEC-009). Três palavras: técnica, calma, direta. Densidade média.

- Design pela skill Hallmark, com Claude Fable no papel de design. `@pessoa` {#v001}
- Tom de console de servidor: dado real do serviço, sem número, depoimento ou logo inventado. `@pessoa` {#v002}
- Tudo o que a TUI de uma edição mostra ou faz existe na web, e o contrário. `@pessoa` {#v003}

## Cores

Paleta de `brand/colors/palette.json`. Os papéis ficam no `@theme` de
`web/src/styles/app.css`: `paper`, `paper-2`, `paper-3`, `ink`, `ink-2`,
`muted`, `rule`, `accent`, `accent-ink`, `focus`, `ok`, `warn`, `error`.

- Cores saem dos papéis do tema; nenhum componente leva cor literal. `@agente` {#c001}
- O acento (#075985 no claro, #7DD3FC no escuro) marca só a ação principal, a seleção e a série do gráfico. `@agente` {#c002}
- Estado nunca é só cor: símbolo, cor e palavra juntos. `@agente` {#c003}
- Texto e fundo com contraste de 4.5:1 ou mais, conferido no teste de AC-009. `@agente` {#c004}

## Tipografia

- Manrope no `h1` e na marca; Inter no texto e na interface; mono do sistema em código, chaves e prefixos. `@agente` {#y001}
- Escala fixa de razão 1.125 a partir de 16 px; números em algarismos tabulares (`num`). `@agente` {#y002}
- Um `h1` por tela, no `PageHeader`; níveis sem salto. `@agente` {#y003}

## Layout

- Casca: faixa superior de 56 px e barra lateral de 240 px, recolhível para 64 px; abaixo de 60rem a barra vira painel aberto pelo botão Menu. `@agente` {#l001}
- Conteúdo com largura máxima de 90rem, centralizado; formulários em coluna única de até 420 px. `@agente` {#l002}
- Espaçamento pela escala do Tailwind; controles de 32 a 40 px, com alvo de 44 px no toque. `@agente` {#l003}

## Fundos e profundidade

- Superfícies planas: `paper` no conteúdo, `paper-2` na casca; a separação é a linha `rule`, sem sombra e sem gradiente. `@agente` {#f001}
- Um painel nunca fica dentro de outro painel. `@agente` {#f002}

## Formas

- Raio de 4 px nos controles e de 8 px nos painéis; ícones do `lucide-react`, de 16 a 18 px, sempre com rótulo. `@agente` {#s001}

## Movimento

- Movimento só com função: cor no hover (120 ms), a barra do medidor por `transform` (220 ms), o pulso do esqueleto. `@agente` {#m001}
- Animação só com `transform` e `opacity`; nunca `transition: all`; tudo para em `prefers-reduced-motion`. `@agente` {#m002}

## Voz e conteúdo

- Rótulo de ação é verbo com objeto: "Criar conta", "Trocar senha", "Gerar chave", "Revogar URL". `@agente` {#w001}
- Erro diz o que houve e a saída; credencial errada recebe sempre a mesma frase. `@agente` {#w002}
- Todo texto existe em pt-BR e en: os da TUI vêm de `shared/tui/i18n.ts`, os da web de `web/src/i18n/web-messages.ts`. `@agente` {#w003}
- Segredo aparece uma vez, num diálogo, e não fica em estado, URL, armazenamento ou log. `@agente` {#w004}

## Componentes

- Uma ação principal por tela ou diálogo, com o botão `primary`. `@agente` {#k001}
- Primitives no formato do shadcn/ui em `web/src/components/ui/`, sobre elementos nativos; diálogo é `<dialog>`, sem toast. `@agente` {#k002}
- Ação que desliga, revoga ou troca o que a instalação expõe pede confirmação num `alertdialog`. `@agente` {#k003}
- Gráfico é SVG próprio: uma série no acento, cinco linhas de grade, escala e horas em texto. `@agente` {#k004}

## Padrões de tela

- Toda região que carrega dados tem carregando (esqueleto na forma do conteúdo), vazio (frase com o que vai aparecer), erro (o que falhou e "Tentar de novo") e cheio. `@agente` {#t001}
- O estado que importa mora na URL: período e métrica do gráfico (`?period=7d&metric=mem`), seção das Configurações (`#acessos`). `@agente` {#t002}
- Comando que muda a máquina passa por plano, confirmação, progresso e resultado, pelo command registrado. `@agente` {#t003}

## Responsivo

- Nenhuma tela rola na horizontal entre 320 e 1920 px (`overflow-x: clip` em `html` e `body`). `@agente` {#r001}
- Alvo de toque de 44 por 44 px em ponteiro grosso. `@agente` {#r002}

## Acessibilidade

- WCAG 2.2 AA; foco visível em todo elemento interativo, sem atraso. `@agente` {#a001}
- Atalhos de uma tecla não disparam com o foco em campo de texto. `@agente` {#a002}
- Campo inválido recebe o foco, `aria-invalid` e a mensagem ligada por `aria-describedby`. `@agente` {#a003}

## Faça e não faça

- Use leituras reais do serviço. Sem o dado, a região mostra o vazio, não um exemplo. `@agente` {#d001}
- Não use rótulo em caixa alta espaçada, ponto decorativo de estado, cartão dentro de cartão nem emoji como ícone. `@agente` {#d002}
- Não carregue nada de outra origem: fontes, scripts e estilos saem do binário. `@agente` {#d003}

## Aprendizados

- 2026-12-06 `@pessoa` "use o /hallmark para design" e "use Fable para design". → {#v001}
- 2026-12-06 `@pessoa` Paridade entre TUI e web em toda edição. → {#v003}
- 2026-12-06 `@agente` A política `style-src 'self'` recusa bibliotecas que injetam estilo (Radix com trava de rolagem, Sonner); as primitives são nativas. → {#k002}
- 2026-12-06 `@pessoa` "Vamos melhorar o login, está muito feio": entrada e primeira execução em tela dividida, painel de marca com foto do Unsplash relacionada ao produto e formulário à direita; a foto vem embutida no binário e o véu sobre ela é a única exceção a superfícies planas (spec 0037). → {#f001} {#d003}
- 2026-12-06 `@pessoa` A entrada passa a ser por PIN de 6 dígitos em seis caixas sobre um único campo acessível (spec 0039, desenho na spec 0037). → {#a003} {#w002}
