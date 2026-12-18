# Pesquisa consolidada — 0047-web-palette-petroleo

Fonte: `spec.md` (Especificação integrada: Paleta Petróleo, tipografia e design system da web), seção 2.

#### Researchs executados

- **R-001**: Estado atual de cor, letra e sistema → `shots-0047/AUDITORIA.md` do lote J: 26 tokens, 23 pares medidos, uso de cada token contado em `web/src/`.
- **R-002**: Três direções com tokens em OKLCH e contraste medido nos dois temas → `shots-0047/DIRECOES.md`; a C · Petróleo passa todos os pares (mínimo 5,99:1 no escuro e 4,94:1 no claro).
- **R-003**: Melhorias do design system por prioridade → `shots-0047/SISTEMA.md`.
- **R-004**: Fontes do Google Fonts → Inter (variável 400 a 700) e JetBrains Mono (variável 400 a 600), subconjuntos latin e latin-ext, baixados de `fonts.googleapis.com/css2` com os woff2 de `fonts.gstatic.com`, SIL Open Font License 1.1.
- **R-005**: Código do tema → `web/src/lib/theme.ts` (`initialTheme`, `applyTheme`), `web/src/app/state.tsx`, `web/src/styles/app.css`, `scripts/build-web.ts` (cópia das fontes) e `shared/service/web/headers.ts` (CSP `font-src 'self'`).

#### Fontes e contexto consultados

- Brief do orquestrador (lote K), relatório do lote J (`RESUMO.md`, `DIRECOES.md`, `SISTEMA.md`, `AUDITORIA.md`, `petroleo/tokens.css` e prévias), specs 0033, 0037, 0040, 0041, 0044, 0045 e 0046, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `AGENTS.md`.

#### Documentação consultada

- WCAG 2.2, critérios 1.4.3 (contraste de texto) e 1.4.11 (contraste de elemento gráfico e borda de controle), fórmula de luminância relativa.
- Google Fonts, `css2` API: `unicode-range` dos subconjuntos latin e latin-ext.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo em `research/`: as fontes baixadas entram no repositório em `brand/fonts/`, com a licença OFL ao lado; as medidas e as prévias ficam na pasta de evidência do lote, fora do repositório.

#### Dúvidas respondidas

- **Q**: Qual direção aplicar? → **A**: a C · Petróleo, escolhida pelo Luiz (DEC-001).
- **Q**: Embutir as fontes ou carregar do CDN do Google? → **A**: embutir, sem abrir a CSP; o serviço roda em máquinas sem saída e não deve mandar o IP de quem acessa para fora (DEC-003).
- **Q**: O claro continua? → **A**: sim, secundário, derivado e com AA; o seletor escuro, claro e sistema continua (DEC-002).

#### Dúvidas abertas

- Nenhuma.
