---
schemaVersion: "1.0.0"
scope: view
id: "0021"
slug: web-api-explorer
title: Explorador da API
summary: Nas edições com o serviço, a pessoa explora as rotas da API da edição e experimenta cada uma com a sessão do navegador, no Swagger UI oficial embutido no binário e vestido com o tema Petróleo.
status: in_progress
kind: detail
surface: webapp
framework: react
route: /api-docs
createdAt: 2026-12-08T09:00:00-03:00
updatedAt: 2026-12-08T11:30:00-03:00
skills: [designfy-systems, designfy-components, designfy-responsive, designfy-accessibility, designfy-motion, designfy-review]
components: [PageHeader, SummaryStrip, Skeleton, ErrorNote, AppSidebar]
relatedFiles:
  - web/src/features/api/ApiPage.tsx
  - web/src/features/api/swagger.ts
  - web/src/features/api/swagger-theme.css
  - web/src/app/modules.ts
  - web/src/app/App.tsx
  - web/src/components/shell/AppSidebar.tsx
  - scripts/build-web.ts
  - shared/service/api/openapi.ts
  - web/tests/api-explorer.test.tsx
  - web/e2e/api.e2e.ts
guideRules: [t001, t003, d003, d004, a001]
priority: medium
trackedBy:
  - system: specsfy
    id: "0050"
    path: specs/in-progress/0050-api-swagger-explorer/spec.md
source: spec 0050 do Specsfy, pedido do Luiz em 2026-12-08 ("devemos ter um swagger para a API embutido no sistema para o usuario explorar"), com design pela skill Hallmark
---

<!-- markdownlint-disable MD013 MD041 -->

## Objetivo

A pessoa descobre o que a API da máquina oferece e testa uma rota sem sair da web: lê a rota, os parâmetros e as respostas, roda "Try it out" com a própria sessão e vê a resposta real, sabendo antes quais chamadas alteram a máquina.

## Conteúdo

- Leitura: `GET /api/v1/openapi.json` (documento da edição, atrás da mesma guarda das outras rotas) e a versão de `GET /api/v1/system`, já lida pelo shell.
- Arquivos: `swagger-ui-bundle.js` e `swagger-ui.css` do `swagger-ui-dist` 5.36.0 (Apache-2.0), copiados com hash pelo build e inseridos só nesta tela.
- Textos: `api.*` e `nav.api` de `web/src/i18n/web-messages.ts`; o documento OpenAPI fica em inglês, como o resto do contrato da API.

## Estrutura

1. Item **API** na barra lateral, último do grupo Serviço, depois de Configurações, com ícone `Braces` e sem tecla numérica (a coluna da tecla fica vazia para alinhar).
2. `PageHeader` com o título "API" e a frase do que a tela faz.
3. `SummaryStrip` "Acesso à API": Versão da API, Endereço base `/api/v1` e, ao lado, "Baixar openapi.json" e as duas frases de autenticação (sessão do navegador; Authorize com `svk_...` só nesta visita).
4. Swagger UI ocupando a área de conteúdo, fluido, sem contêiner de largura máxima: descrição da API, servidor e Authorize, grupos por tag com a descrição, operações com o método em chip colorido.

## Estados

- Carregando: esqueleto na forma da lista de rotas enquanto o bundle chega.
- Erro: `ErrorNote` "Não foi possível abrir o explorador da API" com "Tentar de novo", que insere os arquivos de novo.
- Pronto: lista de rotas; uma rota aberta mostra parâmetros, corpo, respostas e "Try it out".
- Escrita: POST, PATCH e DELETE pedem confirmação ("altera esta máquina de verdade"); recusar não envia nada.
- Sem sessão: a rota leva ao login com `next=/api-docs`, sem carregar o Swagger nem pedir o documento.

## Composição visual

- Tema Petróleo por tokens (`swagger-theme.css`): superfícies `raised` e `well`, bordas `rule`, texto `ink` e `ink-2`, código em JetBrains Mono, raio `sm` e `md`. A barra verde e o logo do Swagger somem, e o título do bloco de informação também, porque o cabeçalho e a faixa já dizem isso.
- Métodos: GET em `accent` sobre `accent-soft`, POST e PUT em `ok`, PATCH em `warn` e DELETE em `error`, cada um sobre o fundo suave do mesmo tom; a borda da operação de escrita segue a linha do tom.
- Botão Execute e Authorize no acento; Cancel no erro; foco com o anel `focus`.

## Responsivo

- 390 px: a tag e a descrição empilham; métodos e caminhos quebram sem rolagem horizontal.
- 1366 e 1920 px: a lista usa toda a largura da área de conteúdo.

## Acessibilidade

- Contraste AA dos pares de `SWAGGER_CONTRAST_PAIRS` nos temas escuro e claro, conferido em teste.
- Faixa com `aria-label`, explorador numa região nomeada, foco visível nos botões e campos do Swagger.

## Movimento

- Entrada da página pelo `enter-rise` do cabeçalho, da faixa e do explorador; com movimento reduzido, as transições do Swagger são desligadas.

## Checklist

- [x] designfy-systems: tokens no tema, nenhum hex fora de `app.css`.
- [x] designfy-components: `PageHeader`, `SummaryStrip`, `Skeleton` e `ErrorNote` reaproveitados.
- [x] designfy-responsive: capturas em 390, 1366 e 1920 px, escuro e claro.
- [x] designfy-accessibility: AA nos pares do tema e foco visível.
- [x] designfy-motion: entrada e movimento reduzido.
- [ ] designfy-review: revisão da pessoa responsável.
