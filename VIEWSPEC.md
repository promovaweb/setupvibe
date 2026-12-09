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
updatedAt: 2026-12-09T13:30:00-03:00
---

<!-- markdownlint-disable MD013 MD041 -->

## Visão geral

A web é servida pelo próprio binário e mostra o que a TUI mostra, com as
mesmas teclas. O desenho segue a skill Hallmark no escopo de telas de
aplicação e a marca de `brand/`. Quando este guia e `DESIGNSYSTEM.MD`
divergirem da Hallmark em assunto visual, a Hallmark prevalece (spec 0033,
DEC-009). Três palavras: técnica, viva, direta. Densidade média. A web
autenticada foi redesenhada na spec 0044, com o painel web do Specsfy como
referência de estrutura e acabamento; as regras completas estão em
`DESIGNSYSTEM.MD`, seção "Web autenticada".

- Design pela skill Hallmark, com Claude Fable no papel de design. `@pessoa` {#v001}
- Tom de console de servidor: dado real do serviço, sem número, depoimento ou logo inventado. `@pessoa` {#v002}
- Tudo o que a TUI de uma edição mostra ou faz existe na web, e o contrário. `@pessoa` {#v003}
- Layout fluido: o conteúdo vai até a borda da janela, de 1366 a 2560 px, sem contêiner centrado. `@pessoa` {#v004}
- Toggle no lugar de checkbox em toda a web, inclusive na seleção de linhas. `@pessoa` {#v005}
- Tela séria, limpa e com vida: movimento, gráficos, ícones e detalhes em todas as telas. `@pessoa` {#v006}

## Cores

Vinte e um temas de cor oficiais (spec 0055), compartilhados entre a web e a TUI pela
chave `tui.palette` e selecionáveis na web em `/settings/appearance` pelo
`PalettePicker`: **Marinho** (`marinho`, padrão), **Petróleo** (`petroleo`,
preservado da spec 0047 com acento menta `#5AE5CE`), **SetupVibe** (`marca`),
`monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`,
`promovaweb`, `tokyonight`, `indigo`, `ametista`, `carmim`, `brasa`, `farol`,
`fucsia`, `jade` e `linho`. O modo
escuro é o padrão e o principal: Marinho escuro (`#0B1424` / `#111C2F` /
`#C5F23A`, sucesso `#3DD6A3`) fica no `@theme` de `web/src/styles/app.css`,
Marinho claro (`--color-accent: #4D7C0F`, `--color-accent-fill: #C5F23A`,
`--color-accent-ink: #0B1424`, `--color-ok: #0B7A57`) fica em
`:root[data-theme="light"]`, e todos os vinte e um temas são ativados por
`data-palette` de forma independente de `data-theme`. Papéis: `paper`,
`paper-2`, `paper-3`, `raised`, `well`, `ink`, `ink-2`, `muted`, `rule`,
`rule-strong`, `accent`, `accent-fill`, `accent-ink`, `accent-soft`, `focus`,
`ok`, `warn`, `error`, os fundos `*-soft`, as linhas `*-line`, as séries
`chart-*` e as famílias `side-*` e `veil-*`, escuras nos dois modos.

- Cores saem dos papéis do tema; nenhum componente (inclusive `PalettePicker`) leva cor literal. `@agente` {#c001}
- O acento (`#C5F23A` no Marinho escuro e `#4D7C0F` em texto/links no claro; `#5AE5CE` no Petróleo escuro) marca os cinco pontos definidos: botão principal (`--color-accent-fill` com `--color-accent-ink`, mantendo limão com texto marinho no modo claro), foco, item ativo da barra lateral, indicador ao vivo (`ConnectionBadge`) e primeira série do gráfico; sucesso (`ok`) fica separado do destaque. `@agente` {#c002}
- Tema de cores (`data-palette` / `tui.palette`, vinte e uma opções com Marinho padrão, Petróleo preservado e `marca` exibido como SetupVibe) e modo (`data-theme`: escuro, claro, sistema) são estritamente independentes; a escolha na web fica em `PalettePicker` (`/settings/appearance`). `@pessoa` {#c007}
- Quem nunca escolheu um modo abre no escuro (padrão); o seletor (escuro, claro, sistema) guarda a escolha sem alterar o tema de cores. `@pessoa` {#c005}
- Borda de controle em `rule-strong` (3:1); borda de estado em `ok-line`, `warn-line` e `error-line`; gráfico em `chart-*`. `@agente` {#c006}
- Estado nunca é só cor: símbolo, cor e palavra juntos. `@agente` {#c003}
- Texto e fundo com contraste WCAG 2.2 AA (≥ 4,5:1 em texto e ≥ 3:1 em controles e séries de gráfico) nos vinte e um temas e nos dois modos, conferido nos testes automatizados. `@agente` {#c004}

## Tipografia

- Space Grotesk nos títulos (`h1`, `h2`), na marca e no item ativo da sidebar (spec 0056); Inter no texto corrido e controles; JetBrains Mono em números, IDs, versões, chaves e comandos; todas do Google Fonts sob SIL OFL 1.1, embutidas no binário (specs 0047 e 0056). Três pesos: 400, 600 e 700. `@pessoa` {#y001}
- Escala elevada um degrau a partir de corpo 17 px (`--text-base: 1.0625rem`, `--text-sm: 0.9375rem`, `--text-2xl: 1.625rem`, `--text-figure: 1.3125rem`); números em algarismos tabulares (`num`). `@agente` {#y002}
- Um `h1` por tela, no `PageHeader`; níveis sem salto. `@agente` {#y003}

## Layout

- Casca: barra lateral escura e fixa, de altura inteira, recolhível para ícones, e faixa superior de 56 px; abaixo de 64rem a barra vira painel aberto pelo botão Menu. `@agente` {#l001}
- Conteúdo fluido, sem largura máxima: a grade de cada tela (`data-layout="fluid"`) ganha colunas em 80rem, 96rem e 120rem; a medida de leitura fica dentro do cartão (`measure`) e o formulário curto tem 26rem. `@agente` {#l002}
- Grade de 12 colunas a partir de 80rem e um só espaço entre cartões (`gap-gutter`, 20 px); cartões da mesma linha têm a mesma altura e a tabela mora dentro do cartão, com uma coluna que absorve a sobra (spec 0045). Não existe breakpoint `md`. `@agente` {#l004}
- Espaçamento pela escala do Tailwind; controles de 32 a 40 px, com alvo de 44 px no toque. `@agente` {#l003}
- Um foco por visão: no máximo uma faixa de resumo e um conteúdo principal em 1366×768; módulo com vários assuntos vira submenu na barra lateral, com endereço por visão, e assunto que divide uma tela vira abas com o estado na URL; tabela com até seis colunas de dado e o resto no detalhe da linha (spec 0046). `@agente` {#l005}

## Fundos e profundidade

- Três degraus: `paper` na página, `raised` nos cartões (borda `rule` de 1 px, sem sombra) e `well` em cabeçalho de tabela, trilho e hover; `shadow-overlay` só em diálogo, menu e barra de lote; sem gradiente. `@agente` {#f001}
- Um painel nunca fica dentro de outro painel. `@agente` {#f002}

## Formas

- Raio `sm` (6 px) em pílula e chave, `md` (8 px) nos controles e `lg` (12 px) nos cartões; pílula só em selo de estado, toggle e contador; ícones do `lucide-react`, de 16 a 18 px, sempre com rótulo. `@agente` {#s001}
- Todo módulo, ação, estado e cabeçalho de painel leva ícone ao lado do texto. `@agente` {#s002}

## Movimento

- Entrada orquestrada das seções uma vez por tela (`enter-rise`); medidores, anéis, barras e linhas animam quando o dado chega e a cada leitura; linha nova com `row-in`, diálogo com `dialog-in` e saída com `dialog-out`. `@agente` {#m001}
- Troca de módulo por transição de visão, com a barra lateral e a faixa superior paradas; durações e curvas só pelos tokens `--dur-*` e `--ease-*`, nada acima de 400 ms numa interação (spec 0045). `@agente` {#m004}
- Animação só com `transform`, `opacity` e `stroke-dashoffset`; nunca `transition: all`; tudo para em `prefers-reduced-motion`. `@agente` {#m002}
- Nenhum laço que distrai: os únicos são o ponto "Ao vivo" e o indicador de progresso. `@agente` {#m003}

## Voz e conteúdo

- Rótulo de ação é verbo com objeto: "Criar conta", "Trocar senha", "Gerar chave", "Revogar URL". `@agente` {#w001}
- Erro diz o que houve e a saída; credencial errada recebe sempre a mesma frase. `@agente` {#w002}
- Todo texto existe em pt-BR e en: os da TUI vêm de `shared/tui/i18n.ts`, os da web de `web/src/i18n/web-messages.ts`. `@agente` {#w003}
- Segredo aparece uma vez, num diálogo, e não fica em estado, URL, armazenamento ou log. `@agente` {#w004}

## Componentes

- Uma ação principal por tela ou diálogo, com o botão `primary`. `@agente` {#k001}
- Primitives no formato do shadcn/ui em `web/src/components/ui/`, sobre elementos nativos; diálogo é `<dialog>`, sem toast. `@agente` {#k002}
- Ação que desliga, revoga ou troca o que a instalação expõe pede confirmação num `alertdialog`. `@agente` {#k003}
- Gráfico é SVG próprio, sempre com dado da API: histórico com uma série no acento, `Ring` no indicador ao vivo, `Sparkline` das leituras, `Bars` e `Distribution`; o número fica em texto ao lado. `@agente` {#k004}
- Ligado ou desligado é `Switch`; escolha entre poucas opções é `Segmented`; não há checkbox na web. `@agente` {#k005}
- Região vazia usa `EmptyState`: ícone, o que falta, o motivo e a ação. `@agente` {#k006}

## Padrões de tela

- Toda região que carrega dados tem carregando (esqueleto na forma do conteúdo), vazio (`EmptyState` com o motivo e a ação), erro (o que falhou e "Tentar de novo") e cheio. `@agente` {#t001}
- O estado que importa mora na URL: período e métrica do gráfico (`?period=7d&metric=mem`), seção das Configurações (`#acessos`). `@agente` {#t002}
- Comando que muda a máquina passa por plano, confirmação, progresso e resultado, pelo command registrado. `@agente` {#t003}
- Biblioteca de terceiros com tema próprio (o Swagger UI da tela API) entra pelos arquivos do binário, sob demanda, e é vestida só com tokens num arquivo de tema; a barra e a marca dela somem. `@agente` {#t005}
- Tela que só vale enquanto há algo a fazer (a Migração) fica fora da numeração, com item logo abaixo do Painel, marca de pendente e tecla de letra; sem nada a fazer, a rota diz o motivo e leva de volta, e o item some sem recarregar quando a tarefa termina. `@agente` {#t004}

## Responsivo

- Nenhuma tela rola na horizontal entre 320 e 2560 px (`overflow-x: clip` em `html` e `body`). `@agente` {#r001}
- Alvo de toque de 44 por 44 px em ponteiro grosso. `@agente` {#r002}

## Acessibilidade

- WCAG 2.2 AA; foco visível em todo elemento interativo, sem atraso. `@agente` {#a001}
- Atalhos de uma tecla não disparam com o foco em campo de texto. `@agente` {#a002}
- Campo inválido recebe o foco, `aria-invalid` e a mensagem ligada por `aria-describedby`. `@agente` {#a003}

## Faça e não faça

- Use leituras reais do serviço. Sem o dado, a região mostra o vazio, não um exemplo. `@agente` {#d001}
- Não use rótulo em caixa alta espaçada, ponto decorativo de estado, cartão dentro de cartão nem emoji como ícone. O ponto da conexão vale porque vem com a palavra "Ao vivo". `@agente` {#d002}
- Não use contêiner centrado com largura máxima nem `type="checkbox"`. `@agente` {#d004}
- Não repita um dado na mesma tela nem ponha régua sob o título do cartão; um destaque de cor por região e um botão com texto por linha de tabela (spec 0045). `@agente` {#d005}
- Não carregue nada de outra origem: fontes, scripts e estilos saem do binário. `@agente` {#d003}

## Aprendizados

- 2026-12-06 `@pessoa` "use o /hallmark para design" e "use Fable para design". → {#v001}
- 2026-12-06 `@pessoa` Paridade entre TUI e web em toda edição. → {#v003}
- 2026-12-06 `@agente` A política `style-src 'self'` recusa bibliotecas que injetam estilo (Radix com trava de rolagem, Sonner); as primitives são nativas. → {#k002}
- 2026-12-06 `@pessoa` "Vamos melhorar o login, está muito feio": entrada e primeira execução em tela dividida, painel de marca com foto do Unsplash relacionada ao produto e formulário à direita; a foto vem embutida no binário e o véu sobre ela é a única exceção a superfícies planas (spec 0037). → {#f001}
- 2026-12-06 `@pessoa` A entrada passa a ser por PIN de 6 dígitos em seis caixas sobre um único campo acessível (spec 0039, desenho na spec 0037). → {#a003}
- 2026-12-07 `@pessoa` "layout fluido ja pedi isso" e "pedi toggle no lugar dos checkboxes": os dois viram padrão do produto (spec 0044). → {#v004}
- 2026-12-07 `@pessoa` "dar mais vida, mais detalhes para a tela", com movimento, gráficos e ícones, e "veja como as telas do specsfy são bonitas na web": barra lateral escura, cartões sobre fundo claro, anel de progresso, pílulas de estado e estado vazio em caixa tracejada, adaptados ao SetupVibe. → {#v006}
- 2026-12-07 `@agente` Duas faixas `sticky` no mesmo topo falham na varredura da Hallmark: a barra lateral é `fixed` e só a faixa superior é `sticky`. → {#l001}
- 2026-12-07 `@pessoa` "ainda podemos refinar mais toda a interface, mehoras a diagramação, telas limpas, movimento, motion com /hallmark": segunda passada na mesma direção, sem trocar tema, marca nem navegação (spec 0045). → {#l004}
- 2026-12-07 `@agente` A cópia de saída de um diálogo guarda o conteúdo por 240 ms: diálogo que mostra um segredo uma única vez fecha sem cópia (`secret`). → {#m001}
- 2026-12-07 `@agente` `auto-fill` numa grade de nove cartões deixa uma linha com dois; contagem de colunas por breakpoint resolve. → {#l004}
- 2026-12-08 `@pessoa` "melhorou muit, mas tem muita coluna, muito card grande,. repense se nao poderiam ser abas, sub menus na barra lateral, etc": visões como filhas do módulo na barra lateral, abas na página, uma faixa de resumo por visão e tabelas de até seis colunas (spec 0046). → {#l005}
- 2026-12-08 `@pessoa` "ajustar paleta de cores, ajudar design system e tipografia com /hallmark", "usar google fontes" e "quero um design tech, terminal moderno, limpo, escuro": direção C, Petróleo, com o escuro padrão, Inter e JetBrains Mono embutidas e raio 6/8/12 (spec 0047). → {#c002}
- 2026-12-08 `@agente` Um bento de 14 unidades em 8 colunas deixa um buraco ao lado do cartão 2 × 2: o bento lê as colunas da grade e alarga as últimas células pequenas com fatos até fechar a linha (spec 0047, DEC-005). → {#l004}
- 2026-12-08 `@pessoa` "devemos ter um swagger para a API embutiudo no sistema para o usuario explorar": tela API com o Swagger UI oficial embutido, tema por tokens e confirmação antes de toda chamada que escreve (spec 0050, viewspec 0021). → {#t005}
- 2026-12-08 `@pessoa` "uma aba somente para migração quando for possivel da v1 para v2": tela Migração na TUI e na web, visível só enquanto a migração é possível (spec 0048). → {#t004}
- 2026-12-08 `@agente` A casca remonta a página quando o item ativo muda; uma página cujo item some depois da ação mantém a chave da rota para não perder o resultado (spec 0048). → {#t004}
- 2026-12-08 `@pessoa` "o tailscale ser um gerenciador de serviços, proxies configurações etc": Serviços, Funnel e Configurações como visões do Tailscale nas edições com o serviço, com exposição na internet e perda de acesso sempre em alerta que nomeia o efeito (spec 0049). → {#t004}
- 2026-12-08 `@pessoa` pacotes de instalação no Inventário: aba Pacotes padrão com bento de cartões (ícone, nome, descrição, medidor, estado e ação), célula maior com o que falta e detalhe com Switch por item; o bento fecha toda linha alargando a última célula (spec 0051, viewspec 0022). → {#l004}
- 2026-12-08 `@pessoa` "quero exibir mais informações sobre o app num drawer ao clicar no nome da ferramenta no inventario, sem abrir uma nova pagina": ficha do item num drawer à direita, por cima da lista, em `?item=<id>`, com tela cheia no celular; o endereço antigo `/inventory/:id` leva a ele (spec 0052, viewspec 0023). → {#l004}
- 2026-12-08 `@agente` Uma ação que expõe ou corta acesso sem apagar nada usa o papel de alerta e o botão vermelho com "Confirmar" (`OperationAsk.alert`), não o "Confirmar remoção" (spec 0049). → {#k004}
- 2026-12-09 `@pessoa` Vinte e um temas de cor selecionáveis (`data-palette` / `tui.palette`) independentes do modo escuro/claro/sistema, com Marinho (`#0B1424` / `#C5F23A`) padrão, Petróleo (`#5AE5CE`) preservado, `marca` exibido como SetupVibe, `--color-accent-fill` mantendo o botão principal limão com texto marinho no modo claro e `PalettePicker` em `/settings/appearance` (spec 0055, viewspec 0005). → {#c007}
- 2026-12-09 `@pessoa` "Melhorar a sidebar, redesenhar com Hallmark. Não quero esse indicador atual de item ativo, oferecer um outro marcador. Otimizar a tipografia, mais marcante. Aumentar um pouco mais a tipografia.": marcador padrão `icon-badge` (cápsula de ícone preenchida em `side-signal` com tinta `side`) no lugar da barra esquerda fina, Space Grotesk OFL em `--font-display` e escala elevada para corpo 17 px (`1.0625rem`) (spec 0056, viewspec 0003). → {#y001}
