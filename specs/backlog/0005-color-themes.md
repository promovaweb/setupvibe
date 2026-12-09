# Backlog: Temas de cor selecionáveis com Marinho padrão na web e na TUI

| Metainformação | Valor |
| --- | --- |
| ID | BACKLOG-0005 |
| Status | Promoted |
| Produto | SetupVibe 2 |
| Épico | Design system e paridade TUI/web |
| Funcionalidade | Temas de cor selecionáveis |
| Tipo | Funcionalidade |
| Prioridade | P1 |
| Milestones | |
| Criado em | 2026-12-09 |
| Spec promovida | specs/completed/0055-color-themes/spec.md |

## Ideia original

Onze temas de cor selecionáveis em Configurações com Marinho padrão, Petróleo preservado como opção, independência entre tema de cor e modo escuro/claro/sistema, paridade truecolor na TUI e na web via chave de máquina em settings.json e API do serviço, contraste WCAG AA testado em todos os temas e modos.

## Problema percebido

A web hoje tem apenas a paleta fixa Petróleo (spec 0047) e a TUI usa paletas fixas Tokyo Night/Day sem ligação com a web. Quem administra a máquina não consegue escolher a família de cores nem manter a mesma paleta entre TUI e web.

## Pessoa afetada ou beneficiada

Administrador da máquina na web e na TUI, pessoa que já prefere a paleta Petróleo e pessoa com baixa visão ou monitor de baixo contraste.

## Resultado ou valor esperado

Onze temas de cor selecionáveis na configuração da máquina (`tui.palette`), com Marinho como padrão, independentes do modo escuro/claro/sistema, sincronizados entre TUI truecolor e web, com todo valor de cor por token (Hallmark) e contraste AA conferido por teste.

## Contexto

Evolui a spec 0047 (paleta Petróleo fixa só na web) para um catálogo de onze temas de cor compartilhado entre TUI e web, persistido em `settings.json` (`tui.palette`) e lido/gravado pela API do serviço (`GET`/`PATCH /api/v1/settings` e `GET /api/v1/system`).

## Referências relacionadas

- `specs/inbox/processed/2026-12-09-124622-temas-de-cor-selecionaveis-com-marinho-padrao-na-web-e-na-tui.md` — captura original na fila ativa.
- `specs/completed/0047-web-palette-petroleo/spec.md` — spec relacionada: paleta Petróleo atual, estrutura de tokens em `web/src/styles/app.css`, contraste WCAG AA e carimbo Hallmark.
- `specs/completed/0033-web-interface-shell-dashboard/spec.md` — spec relacionada: tela Configurações (`/settings`), módulo Serviço da TUI e preferência de modo.
- `specs/completed/0046-web-tabs-submenus/spec.md` — spec relacionada: visões filhas de Configurações na barra lateral (`/settings`, `/settings/secrets`, `/settings/edition`).
- `viewspec/0005-web-settings/VIEWSPEC.md` — documentação relacionada: ViewSpec da tela Configurações.
- `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` — documentação relacionada: design system, componentes e regras Hallmark.
- `docs/user/04-a-tui.md`, `docs/user/12-servico-web-api-e-mcp.md` — documentação relacionada: TUI e interface web/API.

## Comportamento esperado

1. **Catálogo de onze temas de cor** com IDs em português sem acento: `marinho` (padrão), `petroleo`, `marca`, `monocromo`, `ambar`, `fosforo`, `floresta`, `oceano`, `ameixa`, `vinho`, `cobre`, cada um com versão escura e versão clara baseadas nos valores de `temas.json`.
2. **Persistência na máquina**: nova chave `tui.palette` (enum, padrão `marinho`) em `settings.json` (`SETTINGS_SCHEMA`), válida para CLI (`config get/set/unset tui.palette`), TUI e serviço web, igual para todos os usuários da máquina.
3. **API do serviço**: `GET /api/v1/settings` e `GET /api/v1/system` (`tui.palette`) retornam a paleta ativa; `PATCH /api/v1/settings` aceita `{ palette }` (auth `session`), valida os 11 IDs, grava em `settings.json` e registra `settings_changed` na auditoria; `openapi.ts` documenta o campo e o enum.
4. **Web — tokens e Configurações**: `@theme` de `web/src/styles/app.css` passa a declarar **Marinho escuro**; `:root[data-theme="light"]` declara Marinho claro; os outros 10 temas ganham blocos `:root[data-palette="<id>"]` e `:root[data-palette="<id>"][data-theme="light"]`. A tela Configurações ganha a visão **Aparência** (`/settings/appearance`, com redirecionamento de `/settings#aparencia`) com grupo de rádios visual dos 11 temas, usando só tokens (nenhum hex literal nos `.tsx`). No Marinho: limão `#C5F23A` restrito ao botão principal (`--color-accent-fill` com texto marinho `--color-accent-ink`), foco, item ativo do menu, indicador ao vivo e série 1 dos gráficos; sucesso em verde-água `#3DD6A3`; no modo claro, textos e links em oliva `#4D7C0F` enquanto o botão mantém o limão com texto marinho.
5. **Independência entre tema e modo**: trocar o tema de cores (`data-palette` / `tui.palette`) nunca altera o modo escuro/claro/sistema (`data-theme` / `sv.theme` / `tui.theme`), e trocar o modo nunca altera o tema de cores.
6. **Paridade TUI em truecolor**: `shared/core/tui/theme.ts` constrói `night` (escuro) e `day` (claro) em truecolor a partir do tema salvo em `tui.palette` (padrão `marinho`), mantendo `terminal` com slots ANSI. A TUI expõe o tema ativo e permite escolher entre os 11 temas na tela de serviço/configurações (`shared/tui/service.ts`, tecla `c`) e pelo seletor global de paleta (`P`, acessível em todas as sete edições), com prévia em truecolor via `shared/tui/style.ts`, gravando em `tui.palette` e redesenhando sem reiniciar. Mudar na web reflete na TUI ao ler `settings.json`, e mudar na TUI reflete na web via `/api/v1/system` e `/api/v1/settings`.
7. **Contraste WCAG 2.2 AA**: texto normal ≥ 4,5:1 e controles/foco/bordas de controle/séries de gráfico ≥ 3:1 em todos os 11 temas nos modos escuro e claro, verificado por teste automatizado.

## Regras de negócio

- **RN-01**: `marinho` é o padrão quando `tui.palette` está ausente, vazio ou com valor desconhecido.
- **RN-02**: `petroleo` preserva as cores do tema Petróleo da spec 0047 como segunda opção do catálogo.
- **RN-03**: No Marinho, o limão (`#C5F23A`) só aparece no botão principal, foco, item ativo do menu, indicador ao vivo e primeira série dos gráficos; sucesso usa verde-água (`#3DD6A3` no escuro), distinto do limão. No modo claro, textos e links usam oliva (`#4D7C0F`) e o botão principal mantém limão (`#C5F23A`) com texto marinho (`#0B1424`).
- **RN-04**: Tema de cores (`tui.palette`) e modo (`tui.theme` / `sv.theme`) são independentes.
- **RN-05**: A escolha do tema de cores pertence à configuração da máquina (`settings.json`), única para todos os usuários; a escrita via HTTP exige sessão autenticada (`auth: "session"`), sem expor dados da máquina antes do login (`/login` e `/setup` continuam sem consultar a configuração antes da sessão).
- **RN-06**: Hallmark — nenhuma cor literal em componentes `.tsx`, `.ts` de telas ou CSS fora dos blocos de token.
- **RN-07**: Contraste mínimo de 4,5:1 para texto normal e 3:1 para controles, foco, borda de controle e séries de gráfico em todos os 11 temas e nos dois modos (com calibração mínima na mesma matiz onde um valor bruto de `temas.json` ficar abaixo do piso AA).

## Critérios de aceitação

- Dado `settings.json` sem `tui.palette`, quando a TUI ou a web abrem, o tema ativo é `marinho` (escuro por padrão).
- Dado uma sessão autenticada, quando a pessoa escolhe qualquer um dos 11 temas em Configurações (`/settings/appearance`), `PATCH /api/v1/settings` grava `tui.palette` em `settings.json`, o documento aplica `data-palette="<id>"` sem alterar `data-theme`, e a TUI passa a abrir com o mesmo tema em truecolor.
- Dado a TUI aberta, quando a pessoa escolhe um dos 11 temas (por `c` em Serviço ou `P` globalmente), `tui.palette` é gravado em `settings.json`, a TUI redesenha em truecolor sem mudar `tui.theme`, e `GET /api/v1/settings` / `GET /api/v1/system` passam a devolver o novo tema para a web.
- Dado `web/src/styles/app.css` e `shared/core/tui/theme.ts`, quando os testes medem contraste WCAG 2.2 AA dos 11 temas nos modos escuro e claro, todos os pares de texto passam ≥ 4,5:1 e controles/foco/gráficos passam ≥ 3:1.
- Dado todos os arquivos de componente em `web/src/`, quando a varredura procura cores literais fora dos blocos de token de `app.css`, encontra zero ocorrências.

## Qualidades e operação

- **Segurança**: `GET`/`PATCH /api/v1/settings` mantêm `auth: "session"` (nunca chave de API); `PATCH` valida enum fechado dos 11 IDs e grava evento `settings_changed` na auditoria sem segredos; `/login` e `/setup` não consultam configuração da máquina antes do login.
- **Privacidade**: nenhum dado pessoal nem requisição externa (CSP intacta).
- **Desempenho e volume**: troca de paleta é troca de atributo CSS (`data-palette`) e uma escrita JSON pequena em `settings.json` (< 1 KB); sem re-download de fontes ou assets.
- **Auditoria e observabilidade**: `PATCH /api/v1/settings` registra `{ field: "palette", from, to }` em `auth_events`.
- **Especialistas previstos**: `interface (ui, accessibility)`, `ui-components (components)`.

## Dependências

- Spec 0047 (estrutura de tokens de `app.css` e testes de contraste).
- Spec 0046 (submenus de Configurações na barra lateral e `ViewTabs`).
- Spec 0033 / 0030 (`GET`/`PATCH /api/v1/settings`, `GET /api/v1/system`, `shared/tui/service.ts`).
- `shared/docs/coverage.ts` (`bun run docs:coverage` em 100% nas sete edições e dois idiomas).

## Situações de erro

- `PATCH /api/v1/settings` com `palette` de tipo errado (número, booleano, null) → `400` com `error.fields.palette = "invalid_type"`.
- `PATCH /api/v1/settings` com `palette` fora dos 11 IDs → `400` com `error.fields.palette = "invalid_value"`.
- `config set tui.palette <invalido>` na CLI → exit `3` (`CONFIG`) listando os 11 valores aceitos.
- `settings.json` com valor desconhecido em `tui.palette` (editado manualmente) → fallback seguro para `marinho` sem quebrar TUI nem API.
- Falha de rede ou 400/500 ao salvar tema na web → reverte `data-palette` para o valor anterior e exibe erro acessível (`role="alert"`) junto do seletor.
- `settings.json` somente leitura na TUI → aplica o tema na sessão atual sem encerrar o programa e preserva o restante da interface.
- Modo `terminal` ativo na TUI ao escolher paleta → grava `tui.palette` sem mudar `tui.theme` e informa que o modo `terminal` herda slots ANSI (tecla `T` alterna para escuro/claro truecolor).

## Escopo

- **Dentro**:
  - Catálogo compartilhado dos 11 temas (`shared/palettes.ts`), chave `tui.palette` em `SETTINGS_SCHEMA`, `GET`/`PATCH /api/v1/settings`, `GET /api/v1/system`, OpenAPI e `shared/parity.ts` (Lote A).
  - Tokens dos 11 temas em `web/src/styles/app.css` (`@theme` = Marinho escuro, `data-palette` e `data-theme`, `--color-accent-fill`), `web/src/lib/theme.ts`, visão Configurações → Aparência (`/settings/appearance`, `PalettePicker`), live dot em acento, testes da web (Lote B).
  - Truecolor dos 11 temas na TUI (`shared/core/tui/theme.ts`, `shared/tui/style.ts`), seletor de tema na tela de serviço (`shared/tui/service.ts`, tecla `c`) e global (`shared/core/tui/index.ts`, tecla `P`), `shared/tui/i18n.ts` e testes da TUI (Lote C).
  - Documentação nas sete edições (pt-BR e en), guia do usuário, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `bun run docs:coverage` em 100% (Lote D).
- **Fora**:
  - Editor livre de cores personalizadas (somente os 11 temas fechados).
  - Troca de fontes, escala tipográfica, raios ou layout de outros módulos além de Configurações e do ponto "Ao vivo".
  - Preferência de paleta por usuário/navegador separada da máquina (a escolha é única da máquina).
  - `CHANGELOG.md`, `package.json`, `version.json`, `ebook/` e publicações/commits.

## Dúvidas, decisões e riscos

- **Decisões confirmadas pelo Luiz (2026-12-09)**: onze temas com os IDs e cores de `temas.json`; Marinho como padrão e Petróleo mantido; regras de contenção do limão e oliva no modo claro; independência entre tema de cor e modo; paridade TUI truecolor e web; persistência na configuração da máquina lida e gravada pela API; teste de contraste AA (≥ 4,5:1 texto, ≥ 3:1 controles); Hallmark 100% por token com `@theme` em Marinho escuro e seletores `data-palette` + `data-theme`.
- **Achado de contraste medido em `temas.json`**: `marinho.light.ok` (`#0E8A63`) mede 4,01:1 sobre `#F4F6FA` e 4,34:1 sobre `#FFFFFF` (abaixo de 4,5:1); `chumbo` escuro em vários temas e `chart[1]`/`chart[2]` claros medem abaixo de 3:1 sobre `raised`. Decisão técnica documentada na spec: preservar os hex exatos de `temas.json` em todos os pares que já passam AA e calibrar minimamente na mesma matiz OKLCH apenas os tokens que precisam passar 4,5:1 (`marinho.light.ok` → `#0B7A57`, 4,94:1 sobre `paper` e 5,34:1 sobre `raised`) ou 3:1 (`rule-strong` e séries `chart-2`/`chart-3`).
- **Risco**: testes antigos da spec 0047 (`web/tests/palette.test.tsx`) esperam Petróleo no `@theme` e precisam ser atualizados no Lote B para conferir Marinho no `@theme` e Petróleo em `:root[data-palette="petroleo"]`.
- **Lacunas abertas**: nenhuma lacuna aplicável.

## Pronto para desenvolvimento

- [x] O problema e a pessoa beneficiada estão claros.
- [x] O evento inicial e o resultado esperado estão claros.
- [x] Permissões, regras e exceções relevantes estão claras.
- [x] O resultado pode ser verificado objetivamente.
- [x] Segurança, privacidade e desempenho foram avaliados conforme o risco.
- [x] Fora de escopo, dependências e decisões pendentes estão registrados.

## Próximo passo

Transição automática para `specsfy-03-specify` para consolidar `specs/draft/0055-color-themes/spec.md`.
