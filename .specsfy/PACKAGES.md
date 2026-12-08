# Pacotes e bibliotecas

<!-- markdownlint-disable MD025 MD034 -->

<!-- specsfy:documentator:start -->
# Pacotes e bibliotecas

| Gerenciador | Escopo | Pacote | Versão | Finalidade | Fonte |
| --- | --- | --- | --- | --- | --- |
| npm | produção | @modelcontextprotocol/sdk | ^1.32.2 | Model Context Protocol implementation for TypeScript | https://github.com/modelcontextprotocol/typescript-sdk |
| npm | produção | @opentui/core | ^0.9.9 | OpenTUI is a TypeScript library on a native Zig core for building terminal user interfaces (TUIs) | https://github.com/anomalyco/opentui |
| npm | produção | @tanstack/react-table | 8 | Headless UI for building powerful tables & datagrids for React. | https://github.com/TanStack/table |
| npm | produção | class-variance-authority | ^0.7.1 | Class Variance Authority 🧬 | https://github.com/joe-bell/cva |
| npm | produção | clsx | ^2.1.1 | A tiny (239B) utility for constructing className strings conditionally. | lukeed/clsx |
| npm | produção | input-otp | ^1.5.0 | One-time password input component for React. | https://github.com/guilhermerodz/input-otp |
| npm | produção | lucide-react | ^1.88.0 | A Lucide icon library package for React applications. | https://github.com/lucide-icons/lucide |
| npm | produção | motion | ^15.0.1 | An animation library for JavaScript and React. | https://github.com/motiondivision/motion |
| npm | produção | qrcode-generator | ^2.0.4 | QR Code Generator implementation in JavaScript. | https://github.com/kazuhikoarase/qrcode-generator |
| npm | produção | radix-ui | ^1.8.3 | Finalidade não descrita nos metadados locais. | https://github.com/radix-ui/primitives |
| npm | produção | react | 19 | React is a JavaScript library for building user interfaces. | https://github.com/react/react |
| npm | produção | react-dom | 19 | React package for working with the DOM. | https://github.com/react/react |
| npm | produção | swagger-ui-dist | 5 | Swagger UI oficial pronto (bundle e folha), copiado pelo build da web e carregado só na tela API (spec 0050); Apache-2.0 | https://github.com/swagger-api/swagger-ui |
| npm | produção | tailwind-merge | ^3.7.3 | Merge Tailwind CSS classes without style conflicts | https://github.com/dcastil/tailwind-merge |
| npm | produção | tailwindcss | 4 | A utility-first CSS framework for rapidly building custom user interfaces. | https://github.com/tailwindlabs/tailwindcss |
| npm | produção | wouter | ^3.13.0 | Minimalist-friendly ~1.5KB router for React | https://github.com/molefrog/wouter |
| npm | produção | zod | ^4.6.7 | TypeScript-first schema declaration and validation library with static type inference | https://github.com/colinhacks/zod |
| npm | desenvolvimento | @apidevtools/swagger-parser | ^13.1.0 | Valida o documento OpenAPI 3.1 do serviço nos testes (spec 0050) | https://github.com/APIDevTools/swagger-parser |
| npm | desenvolvimento | @happy-dom/global-registrator | 21.0.4 | Use Happy DOM globally in a Node.js environment for testing. | https://github.com/capricorn86/happy-dom |
| npm | desenvolvimento | @testing-library/dom | ^10.4.2 | Simple and complete DOM testing utilities that encourage good testing practices. | https://github.com/testing-library/dom-testing-library |
| npm | desenvolvimento | @testing-library/react | ^16.3.3 | Simple and complete React DOM testing utilities that encourage good testing practices. | https://github.com/testing-library/react-testing-library |
| npm | desenvolvimento | @types/bun | ^1.4.5 | TypeScript definitions for bun | https://github.com/DefinitelyTyped/DefinitelyTyped |
| npm | desenvolvimento | @types/react | 19 | TypeScript definitions for react | https://github.com/DefinitelyTyped/DefinitelyTyped |
| npm | desenvolvimento | @types/react-dom | 19 | TypeScript definitions for react-dom | https://github.com/DefinitelyTyped/DefinitelyTyped |
| npm | desenvolvimento | bun-plugin-tailwind | ^0.1.2 | Bun plugin for Tailwind CSS v4 | https://github.com/tailwindlabs/tailwindcss |
| npm | desenvolvimento | happy-dom | ^21.0.4 | Happy DOM is a JavaScript implementation of a web browser without its graphical user interface. It includes many web standards from WHATWG DOM and HTML. | https://github.com/capricorn86/happy-dom |
| npm | desenvolvimento | playwright | 1.63.0 | A high-level API to automate web browsers | https://github.com/microsoft/playwright |
| npm | desenvolvimento | sharp | 0.34.5 | High performance Node.js image processing, the fastest module to resize JPEG, PNG, WebP, GIF, AVIF and TIFF images | git://github.com/lovell/sharp |
| npm | desenvolvimento | typescript | ^7.0.2 | TypeScript is a language for application scale JavaScript development | https://github.com/microsoft/TypeScript |
<!-- specsfy:documentator:end -->

## Notas do projeto

- `radix-ui` (spec 0040): pacote único do Radix usado pelas primitives
  shadcn/ui da web (`Label`, `Switch`, `Slot`). Não injeta estilo, o que
  respeita `style-src 'self'`.
- `input-otp` (spec 0040): campo de PIN de seis dígitos da primitive
  `InputOTP`. O `<style>` que ele criaria fica recusado pela CSP: a primitive
  marca as regras como presentes e elas vivem em `web/src/styles/app.css`.
- `motion` (spec 0041): só a entrada `motion/react-mini` (`useAnimate` sobre
  Web Animations), usada pelo trilho dos passos do `/setup`. Não cria
  `<style>` nem carrega endereço de fora; sem Web Animations ou com movimento
  reduzido, o estado final entra de uma vez.
  Os laços do painel das telas de entrada (pulsos do mapa, linha de sinal,
  varredura e cursor) não usam o `motion`: são animações CSS que pausam por
  `animation-play-state`.
- `docs/` guarda os manuais do produto e não recebe a projeção do
  documentator; só este arquivo é reconstruído pelo `specsfy docs build`.
