# Stack do sistema

Documente tecnologias estruturais e a evidência executável que confirma cada
uma. Preserve decisões humanas nas seções livres deste arquivo.

## Inventário detectado

<!-- specsfy:stack:start -->
| Camada | Tecnologia | Evidência |
| --- | --- | --- |
| Linguagem | TypeScript | `package.json` (`typescript`) |
| Runtime | Node.js | package.json |
<!-- specsfy:stack:end -->

## Decisões e observações do projeto

O inventário acima é gerado pelo Specsfy, que lê só o `package.json` e por isso
aponta Node.js. O runtime real é o **Bun**:

| Camada | Tecnologia | Evidência |
| --- | --- | --- |
| Runtime e empacotador | Bun, com binário único por `bun build --compile` | `package.json` (scripts `build`, `test`), `scripts/build.ts` |
| Testes | `bun test` | `shared/tests/`, `<edição>/tests/` |
| Base do binário | Termfy Starter Kit (CLI, TUI e MCP no mesmo executável) | `shared/core/` |
| TUI | OpenTUI | `shared/tui/` |
| Validação de dados | zod e JSON Schema | `shared/state/schemas.ts`, `shared/schemas/` |
| Servidor HTTP do serviço (spec 0029) | `Bun.serve`, com WebSocket nativo | `shared/service/server.ts`, `shared/service/router.ts` |
| Banco do serviço (spec 0029) | SQLite pelo `bun:sqlite`, em WAL, com migrations próprias | `shared/service/db.ts`, `migrations/service/` |
| API do Docker Engine (spec 0029) | `fetch` do Bun com a opção `unix` no socket, API 1.43 a 1.47 | `shared/service/sources/docker.ts` |
| Unit do serviço (spec 0029) | systemd, `/etc/systemd/system/setupvibe.service` | `shared/service/systemd.ts` |
| Interface web (spec 0033) | React 19, `wouter`, Tailwind 4 pelo `bun-plugin-tailwind`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`; primitives nativas, sem Radix até a spec 0040 | `web/src/`, `web/index.html`, `package.json` |
| Primitives shadcn/ui e ReUI (spec 0040) | shadcn/ui (`new-york`) por `web/components.json`, código oficial em `web/src/components/ui/`; `radix-ui` 1.8 (Label, Switch, Slot) e `input-otp` 1.5 (PIN); composições gratuitas do ReUI `c-card-12`, `c-field-6`, `c-field-10`. As regras de estilo do `input-otp` ficam em `app.css` por causa de `style-src 'self'` | `web/components.json`, `web/src/components/ui/`, `package.json`, `bun.lock` |
| Movimento das telas de entrada (spec 0041) | `motion` 15 pela entrada `motion/react-mini` (Web Animations) para o estado do formulário; laços e micro-interações em CSS (`transform` e `opacity`) em `app.css`, pausados por `animation-play-state` pelo botão do painel e pela aba oculta (`visibilitychange`, hook `useLoops`) e todos parados com `prefers-reduced-motion`; entrada orquestrada uma vez no carregamento | `web/src/features/setup/SetupForm.tsx`, `web/src/features/auth/useLoops.ts`, `web/src/features/auth/AuthLayout.tsx`, `web/src/styles/app.css`, `package.json`, `bun.lock` |
| Build e embutimento da web (spec 0033) | `Bun.build` com nomes por hash e manifesto `with { type: "file" }`; `bun run build:web` | `scripts/build-web.ts`, `shared/service/web/assets.gen.ts`, `shared/service/web/serve.ts`, `headers.ts` |
| Explorador da API na web (spec 0050) | Swagger UI oficial do `swagger-ui-dist` 5, copiado com hash fora do `Bun.build` e inserido só em `/api-docs`, com tema por tokens; documento OpenAPI 3.1 validado nos testes por `@apidevtools/swagger-parser` | `scripts/build-web.ts`, `web/src/features/api/`, `shared/service/api/openapi.ts`, `package.json`, `bun.lock` |
| Testes de componente da web (spec 0033) | `bun test` com happy-dom e Testing Library | `web/tests/`, `web/tsconfig.json` |
| Tabelas e QR da web (spec 0034) | `@tanstack/react-table` 8 para ordenação e seleção do `DataGrid`; `qrcode-generator` para o QR do login do Tailscale, gerado no navegador | `web/src/components/data/DataGrid.tsx`, `web/src/components/ui/qr.tsx`, `package.json` |
| Jornadas da web no navegador (specs 0033 e 0034) | Biblioteca `playwright` contra o `service run` real, com HOME isolado; `bun run web/e2e/run.ts` | `web/e2e/`, `web/playwright.config.ts` |
| Pré-visualização da web (spec 0033) | Servidor de desenvolvimento com respostas simuladas | `web/dev/preview.ts` |
| Senhas da conta web (spec 0030 em diante) | `Bun.password` | a implementar |
| Interface web (spec 0033 em diante) | React e Tailwind, empacotados pelo Bun | `web/` |

O contrato de runtime Laravel do `.specsfy/Spec.md` não se aplica. Node.js
entra só em scripts auxiliares e nas skills do Specsfy.
