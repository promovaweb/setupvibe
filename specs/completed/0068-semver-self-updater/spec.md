# Especificação integrada: Atualizador pelo arquivo SEMVER da raiz

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0068 |
| Slug | 0068-semver-self-updater |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Envolve arquivo SEMVER na raiz, verificação em shared/state/update.ts, upgrade com --dry-run e validação de checksum, paridade web/TUI/MCP, correção do estado offline na barra lateral do serviço e manuais das sete edições. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Sim |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Hoje a verificação de atualização do SetupVibe 2 lê apenas `version.json`, que mantém canais separados (`stable` ainda em `2.0.0-dev.34`), enquanto a versão mais recente da branch `v2` precisa de uma fonte direta e simples na raiz do repositório. Além disso, o aviso de atualização na web e na TUI apenas exibe um comando de terminal para copiar em vez de oferecer a ação direta "Atualizar agora" pelo comando registrado `upgrade`, o MCP não expõe uma tool equivalente para `upgrade`, e o serviço web pode ficar preso em "Versão não conferida" (`source: "offline"`) por seis horas quando a primeira tentativa de rede falha ou quando `GET /api/v1/system` roda antes do cache estar pronto.

#### Resultado desejado

Um arquivo `SEMVER` na raiz da branch `v2` indica a versão mais recente publicada do SetupVibe 2. `checkForUpdate` lê `SEMVER` primeiro, valida o SemVer e compara com o binário em execução, mantendo `version.json` para `minimum`, `changelog` e reserva. O comando `upgrade` baixa o asset da GitHub Release `v<SEMVER>`, confere o checksum `SHA256SUMS` antes da substituição atômica, suporta `--check` e `--dry-run`, e é acionável com paridade na web ("Atualizar agora" com plano, confirmação, progresso e resultado), na TUI (Home e tela Sobre) e no MCP (`upgrade`). O serviço web corrige o travamento em "Versão não conferida" reagendando tentativas curtas quando offline e relendo o cache atualizado.

#### Métricas de sucesso

- `SEMVER`, `package.json` e o canal `beta` de `version.json` mantêm exatamente a mesma versão verificada por teste automatizado.
- `checkForUpdate` resolve `SEMVER` primeiro e nunca marca texto inválido como atualização disponível (AC-002 e AC-003).
- `upgrade` recusa checksum divergente e execução a partir do código-fonte sem tocar o binário em disco (AC-006 e AC-007).
- Web, TUI e MCP executam o mesmo comando registrado `upgrade` com plano e confirmação (AC-009 a AC-012).
- `bun run docs:coverage` em 100% nas sete edições e `bun run validate` sem falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Como o código atual verifica e aplica atualizações? → `shared/state/update.ts` lê `VERSION_MANIFEST_URL` (`version.json`) com cache de 6 horas em `state/update-check.json` e timeout de 2 s; `shared/commands/maintenance.ts` (`upgradeCommand`) usa `upgradeAsset` de `shared/ops/maintenance.ts`, baixa `<asset>` e `SHA256SUMS` de `RELEASES_BASE/v<latest>`, valida Sigstore quando `cosign` existe e SHA-256 via `findInChecksumList` + `verify`, e faz troca atômica (`writeFileSync` + `renameSync`). Impacto: estender `shared/repo.ts`, `shared/state/update.ts` e `upgradeCommand` (`--dry-run` e eventos NDJSON) preservando compatibilidade com os testes existentes.
- **R-002**: Por que a barra lateral da web mostra "Versão não conferida" no serviço (`http://100.118.167.113:7373`)? → Em `shared/service/api/routes/system.ts` e `shared/service/api/routes.ts`, `loadUpdate()` fixa `update` em `source: "offline"` na primeira leitura se não houver cache válido e retorna cedo (`if (update) return;`) mesmo quando o cache em disco é atualizado depois; além disso, se `refreshUpdate()` falhar no boot (timeout de 2 s ou rede indisponível), o timer de `UPDATE_CHECK_MS` só tenta novamente após 6 horas e sem `force: true`. Impacto: reler o cache quando `update.source === "offline"`, reagendar nova tentativa em intervalo curto (`OFFLINE_RETRY_MS`) após falha de rede e usar `force: true` na renovação periódica.
- **R-003**: Como web, TUI e MCP compartilham ações mutáveis? → `shared/parity.ts` declara as ações permitidas para `POST /api/v1/operations` (`operation: true`), `shared/service/api/operations/catalog.ts` deriva o catálogo e `MACHINE_COMMANDS`, a web usa `OperationDialog` (`web/src/components/operation/OperationDialog.tsx`) para plano → confirmação → progresso → resultado, a TUI usa o mesmo ciclo em telas como `service.ts`, e `shared/mcp/tools.ts` registra tools que chamam o CLI com `--json`. Impacto: adicionar `upgrade` em `shared/parity.ts`, `MACHINE_COMMANDS`, `UpdateBanner.tsx`, `AboutPage.tsx`, tela `about` da TUI e `shared/mcp/tools.ts`.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, `specs/completed/0038-web-update-notice/spec.md`.
- `shared/repo.ts`, `shared/state/update.ts`, `shared/commands/maintenance.ts`, `shared/ops/maintenance.ts`, `scripts/checksums.ts`.
- `shared/parity.ts`, `shared/service/api/routes.ts`, `shared/service/api/routes/system.ts`, `shared/service/api/operations/catalog.ts`, `shared/service/api/operations/index.ts`.
- `shared/mcp/tools.ts`, `shared/tui/home.ts`, `shared/core/tui/screens/about.ts`, `shared/tui/service.ts`, `shared/tui/i18n.ts`.
- `web/src/components/update/UpdateBanner.tsx`, `web/src/lib/update.ts`, `web/src/components/shell/AppSidebar.tsx`, `web/src/modules/about/AboutPage.tsx`, `web/src/components/operation/OperationDialog.tsx`.

#### Documentação consultada

- Nenhuma fonte externa: toda a especificação baseia-se no pedido do Luiz de 2026-12-09 e no código do repositório.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Qual branch serve o arquivo `SEMVER`? → **A**: branch `v2` (`https://raw.githubusercontent.com/promovaweb/setupvibe/v2/SEMVER`), conforme pedido explícito do Luiz em 2026-12-09.
- **Q**: `version.json` deixa de existir? → **A**: não; continua lido para `minimum`, `changelog` e como reserva quando `SEMVER` falhar ou contiver texto inválido.
- **Q**: O fluxo de atualização na web e na TUI pode executar shell paralelo? → **A**: não; pela regra de paridade de `AGENTS.md`, ambos executam o mesmo comando registrado `upgrade` com plano, confirmação, progresso e resultado.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Arquivo `SEMVER` na raiz do repositório contendo `2.0.0-dev.80\n` e teste de sincronia com `package.json` e canal `beta` de `version.json`.
- `SEMVER_URL` em `shared/repo.ts` apontando para a branch `v2`.
- Validação estrita `parseSemverFile` e leitura prioritária de `SEMVER` com reserva em `version.json` em `shared/state/update.ts`.
- Suporte a `--dry-run` e eventos de progresso no comando `upgrade` (`shared/commands/maintenance.ts`), mantendo `--check`, verificação de `SHA256SUMS` (e Sigstore quando `cosign` existir), troca atômica e recusa em código-fonte.
- Correção do estado "Versão não conferida" no serviço (`shared/service/api/routes/system.ts` e `shared/service/api/routes.ts`).
- Paridade completa em `shared/parity.ts`, `shared/service/api/operations/catalog.ts`, `UpdateBanner.tsx`, `AboutPage.tsx`, TUI (`home.ts` e tela `about`) e MCP (`shared/mcp/tools.ts`).
- Manuais atualizados das sete edições (pt-BR e en) e `docs/user/`, com `bun run docs:coverage` em 100%.

#### Fora de escopo

- Alterar `CHANGELOG.md`, `package.json`, `version.json` ou `ebook/`.
- Publicar release, criar tag ou executar build do site.
- Reiniciar automaticamente o serviço após a troca do binário (continua exibindo a faixa de reinício da spec 0038).

#### Atores

- **Pessoa usuária (CLI, TUI e web)**: consulta se há versão nova e aciona a atualização do binário com plano e confirmação.
- **Agente de IA (MCP)**: verifica e, mediante confirmação, aciona a atualização pela tool `upgrade`.
- **Serviço SetupVibe**: mantém o estado de atualização atualizado sem travar em `offline` e executa `upgrade` via `POST /api/v1/operations`.

### 4. Princípios e restrições do projeto

- **PR-001**: Todas as URLs de arquivos do SetupVibe 2 apontam para a branch `v2` por meio de `shared/repo.ts`, nunca para `main`.
- **PR-002**: Paridade TUI, web e MCP: a ação "Atualizar agora" usa exclusivamente o comando registrado `upgrade` (plano, confirmação, progresso, resultado), sem caminho shell paralelo.
- **PR-003**: Nunca substituir o executável sem validar SemVer e conferir `SHA256SUMS` antes do `renameSync` atômico; recusar execução a partir do código-fonte.
- **PR-004**: `GET /api/v1/system` nunca bloqueia aguardando rede nem cria subprocessos.

### 5. Histórias de usuário

#### US-001 — Verificar versão mais recente pelo arquivo SEMVER (P1)

Como pessoa usuária do SetupVibe 2, quero que a verificação de atualização consulte primeiro o arquivo `SEMVER` na raiz da branch `v2` no GitHub, para saber com precisão e rapidez quando há uma versão mais nova publicada.

**Por que P1**: pedido direto do Luiz em 2026-12-09 e base de todo o self-updater.
**Teste independente**: `checkForUpdate` com resposta simulada de `SEMVER` e `version.json`, validando prioridade, texto inválido, cache de 6h e modo offline.
**Requisitos**: FR-001, FR-002

#### US-002 — Atualizar o binário com segurança a partir da release v<SEMVER> (P1)

Como pessoa usuária do SetupVibe 2, quero executar `upgrade` (com `--check` e `--dry-run`) para baixar o binário da release `v<SEMVER>`, validar o `SHA256SUMS` e trocar o executável atomicamente sem risco de corrupção.

**Por que P1**: garante atualização confiável do binário sem sobrescrever com artefato inválido nem quebrar execução em desenvolvimento.
**Teste independente**: execução de `upgradeCommand` contra servidor HTTP simulado testando `--check`, `--dry-run`, sucesso atômico, checksum inválido e execução em código-fonte.
**Requisitos**: FR-003

#### US-003 — Atualizar pela web, TUI e MCP com aviso confiável na barra lateral (P1)

Como pessoa usuária ou agente, quero ver a versão atual e a versão do `SEMVER` na web e na TUI com o botão "Atualizar agora" (e a tool equivalente no MCP), sem que a barra lateral fique presa em "Versão não conferida".

**Por que P1**: cumpre a regra de paridade TUI/web/MCP e corrige o defeito observado no serviço real.
**Teste independente**: testes de API (`/api/v1/system` e `/api/v1/operations`), testes de componente React (`UpdateBanner`, `AboutPage`), testes da TUI (`home`, `about`) e teste da tool MCP `upgrade`.
**Requisitos**: FR-004, FR-005

### 6. Cenários BDD de aceite

#### AC-001 — Arquivo SEMVER na raiz sincronizado e URL na branch v2

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-001
Feature: arquivo SEMVER na raiz da branch v2

  Scenario: sincronia e endereço canônico
    Given o arquivo SEMVER na raiz do repositório
    When lemos SEMVER, package.json, version.json e SEMVER_URL
    Then SEMVER contém uma única linha SemVer terminada em quebra de linha igual a package.json e ao canal beta de version.json
    And SEMVER_URL é https://raw.githubusercontent.com/promovaweb/setupvibe/v2/SEMVER
```

#### AC-002 — Verificação prioriza SEMVER e combina metadados de version.json

**Cobre**: US-001, FR-001, FR-002, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @NFR-002 @AC-002
Feature: verificação de atualização pelo SEMVER

  Scenario: SEMVER mais novo que o binário atual
    Given SEMVER responde 2.0.0-dev.90 e version.json responde minimum 2.0.0-dev.2 e changelog
    When checkForUpdate compara contra a versão atual 2.0.0-dev.80
    Then latest é 2.0.0-dev.90, updateAvailable é true, minimum e changelog vêm de version.json e source é network
```

#### AC-003 — Conteúdo inválido em SEMVER não gera atualização falsa e usa reserva

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: validação estrita do arquivo SEMVER

  Scenario: texto inválido em SEMVER
    Given SEMVER responde HTML ou texto que não é SemVer válido
    When version.json está indisponível
    Then checkForUpdate retorna updateAvailable false e source offline
    When version.json está disponível com versão válida
    Then checkForUpdate usa version.json como reserva
```

#### AC-004 — Cache de seis horas e continuidade sem rede

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-004
Feature: cache e modo offline

  Scenario: leitura em cache e falha de rede
    Given checkForUpdate obteve 2.0.0-dev.90 pelo SEMVER e gravou o cache
    When uma segunda chamada ocorre dentro de seis horas sem rede
    Then retorna latest 2.0.0-dev.90 com source cache
    When o cache expira e a rede falha
    Then retorna updateAvailable false e source offline sem lançar exceção
```

#### AC-005 — upgrade --check e upgrade --dry-run não alteram o binário

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-005
Feature: prévia e consulta do upgrade

  Scenario: consulta e plano sem alteração
    Given SEMVER aponta 99.0.0 e o binário atual está em 2.0.0-dev.80
    When o usuário executa upgrade --check ou upgrade --dry-run
    Then a saída informa a versão atual, a versão 99.0.0 e os passos do plano
    And o arquivo do binário em disco permanece inalterado
```

#### AC-006 — upgrade valida SHA256SUMS e substitui o binário atomicamente

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-006
Feature: atualização atômica do binário

  Scenario: download e troca com checksum válido
    Given SEMVER aponta 99.0.0 e a release v99.0.0 publica o asset da plataforma e SHA256SUMS válido
    When o usuário executa upgrade em um binário compilado
    Then o asset é baixado de releases/download/v99.0.0, o SHA-256 é conferido e o binário é substituído atomicamente
    And nenhum arquivo temporário resta no diretório do executável
```

#### AC-007 — upgrade recusa checksum divergente e execução a partir do código-fonte

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-007
Feature: proteções do upgrade

  Scenario: checksum inválido ou execução em código-fonte
    Given SHA256SUMS não corresponde ao conteúdo baixado do asset
    When o usuário executa upgrade
    Then o comando falha sem alterar o binário original
    Given o SetupVibe está rodando a partir do código-fonte
    When o usuário executa upgrade
    Then o comando recusa com código USAGE e não baixa nem altera arquivos
```

#### AC-008 — Serviço corrige "Versão não conferida" ao recuperar de falha offline

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-008
Feature: recuperação do estado de atualização no serviço

  Scenario: falha inicial seguida de cache ou nova tentativa
    Given o serviço iniciou sem rede e registrou update.source offline
    When um cache válido fica disponível em disco ou a nova tentativa curta de rede sucede
    Then GET /api/v1/system passa a retornar source cache ou network com a versão do SEMVER
    And GET /api/v1/system não executa requisições de rede bloqueantes
```

#### AC-009 — Paridade e catálogo de operações aceitam upgrade com plano e confirmação

**Cobre**: US-003, FR-004, FR-005, NFR-003

```gherkin
@US-003 @FR-004 @FR-005 @NFR-003 @AC-009
Feature: operação upgrade na API do serviço

  Scenario: planejamento e confirmação via POST /api/v1/operations
    Given a tabela de paridade e o catálogo de operações de uma edição com serviço
    When o cliente envia POST /api/v1/operations com command ["upgrade"] sem confirm
    Then a API aceita a operação e retorna o plano de upgrade --dry-run
    And rejeita execução real sem plan_id confirmado
```

#### AC-010 — Web exibe versão atual e SEMVER e abre diálogo de operação em "Atualizar agora"

**Cobre**: US-003, FR-004, FR-005, NFR-003

```gherkin
@US-003 @FR-004 @FR-005 @NFR-003 @AC-010
Feature: atualização pela interface web

  Scenario: faixa de atualização e página Sobre
    Given GET /api/v1/system informa versão atual 2.0.0-dev.80 e latest 2.0.0-dev.90 com updateAvailable true
    When a pessoa visualiza o banner ou a página Sobre
    Then vê a versão atual e a nova versão 2.0.0-dev.90 e o botão Atualizar agora
    And ao acionar Atualizar agora abre o OperationDialog para o comando ["upgrade"]
```

#### AC-011 — TUI exibe versão atual e SEMVER e executa upgrade com plano e confirmação

**Cobre**: US-003, FR-004, NFR-003

```gherkin
@US-003 @FR-004 @NFR-003 @AC-011
Feature: atualização pela TUI

  Scenario: Home e tela Sobre
    Given a verificação pelo SEMVER informa versão 2.0.0-dev.90 disponível sobre 2.0.0-dev.80
    When a pessoa abre a Home ou a tela Sobre da TUI e aciona a tecla U
    Then a tela mostra a versão atual e a versão 2.0.0-dev.90, exibe o plano de upgrade --dry-run e só executa após confirmação
```

#### AC-012 — Tool MCP upgrade expõe verificação e atualização confirmada

**Cobre**: US-003, FR-004, NFR-002, NFR-003

```gherkin
@US-003 @FR-004 @NFR-002 @NFR-003 @AC-012
Feature: tool MCP upgrade

  Scenario: dry-run padrão e recusa sem confirmação
    Given um cliente MCP conectado ao SetupVibe
    When chama a tool upgrade sem parâmetros
    Then executa o CLI em modo dry-run e retorna o plano sem alterar o binário
    When chama upgrade com dry_run false sem confirm true
    Then recusa pedindo confirmação explícita
    When chama upgrade com dry_run false e confirm true
    Then executa upgrade --json no CLI
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Criar o arquivo `SEMVER` na raiz do repositório contendo apenas a versão atual (`2.0.0-dev.80\n`), manter teste que garanta igualdade entre `SEMVER`, `package.json` e `version.json` (canal `beta`), e exportar `SEMVER_URL = rawUrl("SEMVER")` em `shared/repo.ts` apontando para a branch `v2`.
- **FR-002**: Atualizar `shared/state/update.ts` com `parseSemverFile(text)` (validação estrita SemVer) e fazer `checkForUpdate` consultar `SEMVER_URL` primeiro (em paralelo com `VERSION_MANIFEST_URL` dentro do timeout curto e cache de 6h), usando `version.json` para `minimum`, `changelog` e reserva quando `SEMVER` falhar ou tiver conteúdo inválido.
- **FR-003**: Estender `upgradeCommand` em `shared/commands/maintenance.ts` com `DRY_RUN_OPTION` (`--dry-run`) retornando plano estruturado, emitir eventos de progresso via `openRunLog` em `--json`, baixar o asset de `RELEASES_BASE/v<SEMVER>` via `upgradeAsset`, conferir `SHA256SUMS` (e Sigstore quando `cosign` existir) antes da troca atômica, manter `--check` somente leitura e recusar execução a partir do código-fonte.
- **FR-004**: Adicionar `upgrade` à tabela de paridade (`shared/parity.ts`) e a `MACHINE_COMMANDS` (`shared/service/api/operations/catalog.ts`), adicionar botão "Atualizar agora" com `OperationDialog` em `UpdateBanner.tsx` e `AboutPage.tsx` mostrando versão atual e `SEMVER`, adicionar o fluxo equivalente (`U`: plano → confirmação → progresso → resultado) na tela Sobre da TUI e versão atual → `SEMVER` na Home, e registrar a tool MCP `upgrade` em `shared/mcp/tools.ts`.
- **FR-005**: Corrigir em `shared/service/api/routes/system.ts` e `shared/service/api/routes.ts` o travamento em "Versão não conferida": quando `update.source === "offline"`, `loadUpdate()` relê o cache em disco (sem rede) e o timer de fundo agenda nova tentativa em intervalo curto (`OFFLINE_RETRY_MS`) até obter resposta válida, usando `force: true` na renovação de 6 horas.

#### Não funcionais

- **NFR-001**: Segurança e integridade — texto inválido em `SEMVER` nunca é aceito como versão; `SHA256SUMS` é obrigatório antes do `renameSync` atômico; falha de checksum ou execução em código-fonte preserva o arquivo intacto. **Verificação**: AC-003, AC-005, AC-006 e AC-007.
- **NFR-002**: Resiliência e latência — `checkForUpdate` respeita timeout curto e cache de 6h; `GET /api/v1/system` nunca aguarda rede; sem rede o sistema segue normalmente. **Verificação**: AC-002, AC-004, AC-008 e AC-012.
- **NFR-003**: Paridade, acessibilidade e documentação — mesmo comando registrado em CLI, TUI, web e MCP; elementos web com tokens existentes e nomes acessíveis; manuais das 7 edições (pt-BR e en) e `docs/user/` com `bun run docs:coverage` em 100%. **Verificação**: AC-001, AC-009, AC-010, AC-011, AC-012 e `bun run docs:coverage`.

#### Erros e casos-limite

- `SEMVER` com HTML 404, espaço extra, múltiplas linhas inválidas ou texto arbitrário → `parseSemverFile` retorna `undefined`; usa `version.json` se válido ou retorna `offline` sem `updateAvailable`.
- `SEMVER` válido com `version.json` indisponível → `latest` vem de `SEMVER`, `changelog` usa a URL padrão do `CHANGELOG.md` na branch `v2` e `updateRequired` é `false`.
- `upgrade` executado a partir do código-fonte (`bun main.ts ...`) → retorna `ExitCode.USAGE` sem baixar nem alterar arquivos.
- Checksum divergente ou asset ausente em `SHA256SUMS` → falha antes de criar ou mover o binário final.
- Permissão negada ao gravar no diretório do executável → remove arquivo temporário se existir e retorna `ExitCode.PERMISSION`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado. Nenhum especialista externo foi necessário: o trabalho usa a stack e os componentes já presentes no repositório.

#### Contexto existente

- Bun 1.4.5, TypeScript, `bun test`, OpenTUI 0.9.9, React 19 + Tailwind 4 + Testing Library em happy-dom.
- `shared/state/update.ts`, `shared/repo.ts`, `shared/commands/maintenance.ts`, `shared/parity.ts`, `shared/service/api/`, `shared/mcp/tools.ts`, `shared/tui/` e `web/src/`.

#### Arquitetura e módulos

- `SEMVER`: arquivo de uma linha na raiz com a versão atual (`2.0.0-dev.80\n`).
- `shared/repo.ts`: `SEMVER_URL` e `CHANGELOG_URL` na branch `v2`.
- `shared/state/update.ts`: `parseSemverFile`, `checkForUpdate` lendo `SEMVER_URL` primeiro (com `VERSION_MANIFEST_URL` para `minimum`, `changelog` e fallback), cache compatível com `semver` + `manifest`.
- `shared/commands/maintenance.ts`: `upgradeCommand` com `--dry-run`, plano estruturado, eventos `openRunLog` em `--json`, verificação de `SHA256SUMS` + Sigstore e substituição atômica.
- `shared/service/api/routes/system.ts` e `shared/service/api/routes.ts`: `OFFLINE_RETRY_MS`, releitura de cache quando `offline` em `loadUpdate`, `force: true` na renovação periódica e atualização de `installed` após conclusão de operação `upgrade`.
- `shared/parity.ts` e `shared/service/api/operations/catalog.ts`: `upgrade` na linha `about` e em `MACHINE_COMMANDS`.
- `web/src/lib/update.ts`, `web/src/components/update/UpdateBanner.tsx`, `web/src/modules/about/AboutPage.tsx`: exibição de `current` → `latest` e botão "Atualizar agora" abrindo `OperationDialog`.
- `shared/tui/home.ts`, `shared/core/tui/screens/about.ts`, `shared/tui/i18n.ts`: exibição de `current` → `latest`, chaves `upd.*` e fluxo de plano/confirmação/progresso/resultado na tela Sobre (tecla `U`).
- `shared/mcp/tools.ts`: tool `upgrade` (`dry_run` padrão `true`, `confirm: true` obrigatório para `dry_run: false`, `channel` opcional).

#### Migrations

- Não aplicável: nenhuma tabela de `service.db` muda.

#### Models

- `UpdateStatus` e `CacheFile` em `shared/state/update.ts`.

#### Controllers e casos de uso

- `upgradeCommand` em `shared/commands/maintenance.ts`.
- `GET /api/v1/system` em `shared/service/api/routes/system.ts`.
- `POST /api/v1/operations` em `shared/service/api/operations/index.ts`.
- Tool MCP `upgrade` em `shared/mcp/tools.ts`.

#### Views e experiência

- Web: `UpdateBanner.tsx` (faixa superior nas telas autenticadas) e `AboutPage.tsx` com botão "Atualizar agora" que abre `OperationDialog`.
- TUI: card Sobre em `shared/tui/home.ts` e tela Sobre em `shared/core/tui/screens/about.ts` com painel de atualização (tecla `U`).

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Timer de verificação de atualização em `shared/service/api/routes.ts` com retry curto (`OFFLINE_RETRY_MS`) quando a última tentativa resultar em `offline`.

#### Estrutura de arquivos

```text
SEMVER
shared/repo.ts
shared/state/update.ts
shared/commands/maintenance.ts
shared/parity.ts
shared/service/api/operations/catalog.ts
shared/service/api/operations/index.ts
shared/service/api/routes/system.ts
shared/service/api/routes.ts
shared/mcp/tools.ts
shared/tui/home.ts
shared/core/tui/screens/about.ts
shared/tui/i18n.ts
web/src/lib/update.ts
web/src/components/update/UpdateBanner.tsx
web/src/modules/about/AboutPage.tsx
shared/tests/semver-updater.test.ts
web/tests/semver-updater.test.tsx
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Arquivo SEMVER | caminho `SEMVER` na raiz | uma linha com SemVer válido terminada em `\n` | sincronizado com `package.json` e `version.json` (`beta`) |
| Cache de atualização | `~/.setupvibe/state/update-check.json` | `fetchedAt`, `semver` opcional (SemVer válido), `manifest` opcional (`VersionManifest`) | TTL de 6 horas |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Estado de atualização do serviço | `unknown` ou `offline` | cache válido ou retry curto com rede | `cache` ou `network` | `GET /api/v1/system` nunca bloqueia na rede |
| Operação `upgrade` | `planned` | confirmação com `plan_id` | `running` → `succeeded` ou `failed` | binário só muda após `SHA256SUMS` válido |

#### Migração e retenção

- Não aplicável: o cache `update-check.json` aceita o formato anterior (`manifest` sem `semver`) e o novo (`semver` + `manifest`).

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. A faixa de atualização e a página Sobre da web e a Home e a tela Sobre da TUI exibem a versão atual e a do `SEMVER` e oferecem a ação "Atualizar agora".

#### Stack e convenções de interface

- Web: React 19, Tailwind 4 com os tokens de `web/src/styles/app.css`, componentes próprios (`Button`, `CopyCommand`, `OperationDialog`), ícones `lucide-react`, testes com Testing Library em happy-dom.
- TUI: OpenTUI 0.9.9, painéis de `shared/core/tui/components.ts` e traduções em `shared/tui/i18n.ts`.

#### Telas e responsabilidades

- Faixa global `UpdateBanner` (todas as rotas autenticadas) e página Sobre (`/about`): mostrar versão atual e versão do `SEMVER` e iniciar o `OperationDialog` de `["upgrade"]` ao clicar em "Atualizar agora". Reusa o ViewSpec existente [`viewspec/0016-web-update-notice/VIEWSPEC.md`](../../../viewspec/0016-web-update-notice/VIEWSPEC.md).
- TUI Home (`overview`) e tela Sobre (`about`): mostrar versão atual e versão do `SEMVER`; na tela Sobre, a tecla `U` mostra o plano de `upgrade --dry-run` e pede confirmação `s` antes de executar `upgrade --json`.

#### Fluxo de informação e navegação

- `GET /api/v1/system` → `UpdateBanner` / `AboutPage` → clique em "Atualizar agora" → `OperationDialog` (`POST /api/v1/operations` plano → confirmação → progresso → resultado) → atualização do estado `/system` (exibindo faixa de reinício quando o binário em disco avançar). Breadcrumb preservado da tela atual.

#### Menus e navegação principal

- Sem menu novo: o acesso permanece no banner global das telas autenticadas e no item já existente **Menu**: AppSidebar — **Rótulo**: Sobre — **Destino**: `/about`.

#### Formulários e ações

- Sem formulário. Ação principal na web: botão "Atualizar agora" (abre `OperationDialog` modal com plano, confirmação, progresso e resultado), mantendo o comando de terminal para copiar, link do changelog e "Dispensar aviso". Na TUI: tecla `U` na tela Sobre com o mesmo ciclo plano → confirmação (`s`) → progresso → resultado.

#### Composição e disposição

- Banner em largura total no topo de `main` com o botão primário "Atualizar agora" junto às ações do banner; página Sobre com o botão no painel do binário quando houver atualização disponível; tela Sobre da TUI com linha de atualização e painel de ação sob demanda.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Casca | UpdateBanner | faixa de atualização e gatilho do upgrade | web/src/components/update/UpdateBanner.tsx | Button, CopyCommand, OperationDialog | próprio | extensão de componente existente |
| Sobre | AboutPage | resumo do binário e gatilho do upgrade | web/src/modules/about/AboutPage.tsx | Panel, StatusBadge, Button, OperationDialog | próprio | extensão de página existente |

#### Estados e acessibilidade

- Estados: verificando, atualizado, atualização disponível (`current` → `latest`), executando upgrade (no diálogo/painel), reinício necessário, recarga, offline.
- `role="status"` e `aria-live="polite"` no banner; botões com rótulo acessível e foco visível; teclado (`U`, `s`, `Esc`, `Enter`) na TUI.

#### Contrato CRUD

- **Operações**: consultar
- As telas web afetadas compartilham o `PageHeader` reutilizável em `AboutPage.tsx`.
- **consultar**: botão e ação para consultar o detalhe do estado de atualização na faixa global, na página Sobre (`/about`) e na tela Sobre da TUI — Tarefa: T016.

#### Revisão visual durante o desenvolvimento

- Conferir bordas, espaçamentos, margens, padding e tipografia do `UpdateBanner`, `AboutPage` e tela Sobre da TUI nos testes de renderização e nos quadros da TUI; tarefas puramente de backend/testes registram `Não aplicável`.

#### APIs expostas

- `GET /api/v1/system`: contrato existente de `update`, agora populado com prioridade pelo `SEMVER` e sem travar em `offline`.
- `POST /api/v1/operations`: aceita `command: ["upgrade"]` (plano via `upgrade --dry-run --json`, execução confirmada via `upgrade --json`).

#### APIs externas utilizadas

- GitHub Raw (`https://raw.githubusercontent.com/promovaweb/setupvibe/v2/SEMVER` e `version.json`): HTTPS GET sem autenticação, timeout curto (2 s padrão), cache de 6h e fallback em `version.json`.
- GitHub Releases (`https://github.com/promovaweb/setupvibe/releases/download/v<SEMVER>/<asset>` e `SHA256SUMS`): HTTPS GET com retries via `fetchWithRetries`.

#### Documentação das APIs consultadas

- Nenhuma documentação externa adicional.

#### Eventos e outros contratos

- Eventos NDJSON emitidos por `upgrade --json` via `openRunLog("upgrade", { json: ctx.json })`, consumidos por `POST /api/v1/operations` e exibidos em tempo real no `OperationDialog`.

### 11. Estratégia TDD

- **Unidade**: `parseSemverFile`, `checkForUpdate` (SEMVER primeiro, fallback, inválido, cache, offline), sincronia do arquivo `SEMVER`, `upgrade` (`--check`, `--dry-run`, checksum válido/inválido, fonte).
- **Integração/contrato**: `GET /api/v1/system` (recuperação de offline), `POST /api/v1/operations` (`["upgrade"]`), MCP tool `upgrade`, tela Sobre/Home da TUI, `UpdateBanner` e `AboutPage` no harness React.
- **BDD/aceite**: cenários AC-001 a AC-012 da seção 6 como contrato de referência.
- **Runner TDD**: `bun test`.
- **E2E**: validação completa com `bun run validate` e `bun run docs:coverage`.
- **Verificação manual**: conferência do serviço real e relatório final.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-003, AC-001 | AC-001 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-001` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou (0 pass, 11 fail): arquivo SEMVER ausente | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-001, FR-001, FR-002, NFR-002, AC-002 | AC-002 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-002` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: SEMVER_URL ausente | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-001, FR-001, FR-002, NFR-001, AC-003 | AC-003 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-003` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: parseSemverFile ausente | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-001, FR-002, NFR-002, AC-004 | AC-004 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-004` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: checkForUpdate não lê SEMVER | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-002, FR-003, NFR-001, AC-005 | AC-005 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-005` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: upgradeCommand sem --dry-run | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-002, FR-003, NFR-001, AC-006 | AC-006 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-006` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: upgrade retornou 5 sem SEMVER | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-002, FR-003, NFR-001, AC-007 | AC-007 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-007` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: upgrade não leu SEMVER | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-003, FR-005, NFR-002, AC-008 | AC-008 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-008` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: loadUpdate permaneceu offline | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-003, FR-004, FR-005, NFR-003, AC-009 | AC-009 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-009` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: upgrade fora de parity.ts | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-003, FR-004, FR-005, NFR-003, AC-010 | AC-010 na seção 6 | caso em web/tests/semver-updater.test.tsx com marcador `SPECSFY: SPEC-0068 AC-010` | 2026-12-09: `bun test web/tests/semver-updater.test.tsx` falhou: banner sem versão atual e sem Atualizar agora | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-003, FR-004, NFR-003, AC-011 | AC-011 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-011` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: aboutScreen sem tecla U | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |
| US-003, FR-004, NFR-002, NFR-003, AC-012 | AC-012 na seção 6 | caso em shared/tests/semver-updater.test.ts com marcador `SPECSFY: SPEC-0068 AC-012` | 2026-12-09: `bun test shared/tests/semver-updater.test.ts` falhou: tool MCP upgrade ausente | 2026-12-09: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx` → 12 pass, 0 fail | 2026-12-09: `bun run validate` → 1644 pass, 9 skip, 0 fail, build dist/setupvibe OK; `bun run docs:coverage` 100% |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-001 | AC-002 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-001 | AC-003 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-002 | AC-002 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-002 | AC-003 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-002 | AC-004 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-003 | AC-005 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-003 | AC-006 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-003 | AC-007 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-004 | AC-009 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-004 | AC-010 | Componente | web/tests/semver-updater.test.tsx | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-004 | AC-011 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-004 | AC-012 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-005 | AC-008 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-005 | AC-009 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| FR-005 | AC-010 | Componente | web/tests/semver-updater.test.tsx | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-001 | AC-003 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-001 | AC-005 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-001 | AC-006 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-001 | AC-007 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-002 | AC-002 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-002 | AC-004 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-002 | AC-008 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-002 | AC-012 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-003 | AC-001 | Unidade | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-003 | AC-009 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-003 | AC-010 | Componente | web/tests/semver-updater.test.tsx | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-003 | AC-011 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |
| NFR-003 | AC-012 | Integração | shared/tests/semver-updater.test.ts | Passed: `bun test` (12 pass, 0 fail) e `bun run validate` (1644 pass, 0 fail) em 2026-12-09 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed em 2026-12-09
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate spec 0068 --project .`
- **Achados**: 0 erros, 0 avisos (US 3, FR 5, NFR 3, AC 12, DEC 3).

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-09
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate tasks 0068 --project .`
- **Achados**: 17 tarefas (12 [TEST] [TDD], 4 [CODE], 1 [TEST]), 23/23 IDs cobertos, RED observado antes da implementação.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-09
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy verify --spec 0068 --project .`
- **Achados**: `bun run validate` (typecheck + 1644 pass, 9 skip, 0 fail + build dist/setupvibe), `bun run docs:coverage` em 100% nas 7 edições (pt-BR e en), `bun run screenshots` atualizado (390 screenshots).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-001, FR-001, NFR-003, AC-001 — Depends: none
  - [x] **PREP**: Ler AC-001 e confirmar ausência de SEMVER e SEMVER_URL.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-001 US-001 FR-001 NFR-003`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-001, FR-001, FR-002, NFR-002, AC-002 — Depends: none
  - [x] **PREP**: Ler AC-002 e confirmar comportamento atual de checkForUpdate.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-002 US-001 FR-001 FR-002 NFR-002`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-001, FR-001, FR-002, NFR-001, AC-003 — Depends: none
  - [x] **PREP**: Ler AC-003 e confirmar ausência de parseSemverFile.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-003 US-001 FR-001 FR-002 NFR-001`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-001, FR-002, NFR-002, AC-004 — Depends: none
  - [x] **PREP**: Ler AC-004 e confirmar formato de cache.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-004 US-001 FR-002 NFR-002`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T005 [TEST] [TDD] [US-002] Derivar do AC-005 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-002, FR-003, NFR-001, AC-005 — Depends: none
  - [x] **PREP**: Ler AC-005 e confirmar ausência de --dry-run em upgradeCommand.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-005 US-002 FR-003 NFR-001`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-002, FR-003, NFR-001, AC-006 — Depends: none
  - [x] **PREP**: Ler AC-006 e confirmar fluxo de download de v<SEMVER>.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-006 US-002 FR-003 NFR-001`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T007 [TEST] [TDD] [US-002] Derivar do AC-007 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-002, FR-003, NFR-001, AC-007 — Depends: none
  - [x] **PREP**: Ler AC-007 e confirmar proteções de checksum e código-fonte.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-007 US-002 FR-003 NFR-001`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T008 [TEST] [TDD] [US-003] Derivar do AC-008 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-003, FR-005, NFR-002, AC-008 — Depends: none
  - [x] **PREP**: Ler AC-008 e confirmar comportamento atual de loadUpdate em system.ts.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-008 US-003 FR-005 NFR-002`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T009 [TEST] [TDD] [US-003] Derivar do AC-009 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-003, FR-004, FR-005, NFR-003, AC-009 — Depends: none
  - [x] **PREP**: Ler AC-009 e confirmar ausência de upgrade em shared/parity.ts.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-009 US-003 FR-004 FR-005 NFR-003`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T010 [TEST] [TDD] [US-003] Derivar do AC-010 caso falhando em web/tests/semver-updater.test.tsx — Refs: US-003, FR-004, FR-005, NFR-003, AC-010 — Depends: none
  - [x] **PREP**: Ler AC-010 e confirmar ausência do botão Atualizar agora em UpdateBanner e AboutPage.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-010 US-003 FR-004 FR-005 NFR-003`.
  - [x] **VERIFY**: Observar RED válido em `bun test web/tests/semver-updater.test.tsx`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T011 [TEST] [TDD] [US-003] Derivar do AC-011 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-003, FR-004, NFR-003, AC-011 — Depends: none
  - [x] **PREP**: Ler AC-011 e confirmar ausência da ação de atualização na tela Sobre da TUI.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-011 US-003 FR-004 NFR-003`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

- [x] T012 [TEST] [TDD] [US-003] Derivar do AC-012 caso falhando em shared/tests/semver-updater.test.ts — Refs: US-003, FR-004, NFR-002, NFR-003, AC-012 — Depends: none
  - [x] **PREP**: Ler AC-012 e confirmar ausência da tool MCP upgrade.
  - [x] **EXECUTE**: Escrever teste com marcador `SPECSFY: SPEC-0068 AC-012 US-003 FR-004 NFR-002 NFR-003`.
  - [x] **VERIFY**: Observar RED válido em `bun test shared/tests/semver-updater.test.ts`.
  - [x] **VISUAL**: Não aplicável porque a tarefa apenas materializa teste.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura e registrar aprendizado.

#### Fase 2 — US-001 Arquivo SEMVER e verificação

**Objetivo**: Criar `SEMVER` na raiz, `SEMVER_URL` em `shared/repo.ts` e leitura prioritária com validação estrita em `shared/state/update.ts`.
**Teste independente**: `bun test shared/tests/semver-updater.test.ts shared/tests/state.test.ts shared/tests/repo.test.ts`.

- [x] T013 [CODE] [US-001] Criar SEMVER na raiz e atualizar shared/repo.ts e shared/state/update.ts — Refs: US-001, FR-001, FR-002, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004 — Depends: T001, T002, T003, T004
  - [x] **PREP**: Confirmar RED de T001 a T004.
  - [x] **EXECUTE**: Criar `SEMVER`, exportar `SEMVER_URL` em `shared/repo.ts`, implementar `parseSemverFile` e prioridade de `SEMVER` com reserva em `version.json` em `shared/state/update.ts`.
  - [x] **VERIFY**: Rodar testes focais de update, state e repo.
  - [x] **VISUAL**: Não aplicável porque a tarefa altera apenas arquivo de versão e lógica de verificação.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Revisar cobertura e compatibilidade com testes existentes.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","FR-002","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-004"],"files":["SEMVER","shared/repo.ts","shared/state/update.ts"],"commands":[{"run":"bun test shared/tests/semver-updater.test.ts","exit":0}]} -->

#### Fase 3 — US-002 Comando upgrade com --dry-run e validação

**Objetivo**: Atualizar `upgradeCommand` com `--dry-run`, eventos NDJSON e download validado pela tag `v<SEMVER>`.
**Teste independente**: `bun test shared/tests/semver-updater.test.ts shared/tests/maintenance.test.ts`.

- [x] T014 [CODE] [US-002] Atualizar upgradeCommand em shared/commands/maintenance.ts — Refs: US-002, FR-003, NFR-001, AC-005, AC-006, AC-007 — Depends: T005, T006, T007, T013
  - [x] **PREP**: Confirmar RED de T005 a T007.
  - [x] **EXECUTE**: Adicionar `--dry-run` e eventos `openRunLog` em `upgradeCommand`, preservando `--check`, verificação de `SHA256SUMS`/Sigstore, troca atômica e recusa em código-fonte.
  - [x] **VERIFY**: Rodar testes focais de upgrade e maintenance.
  - [x] **VISUAL**: Não aplicável porque a tarefa altera apenas o comando CLI.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Revisar clareza das mensagens e códigos de saída.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-003","NFR-001","AC-005","AC-006","AC-007"],"files":["shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/semver-updater.test.ts","exit":0}]} -->

#### Fase 4 — US-003 Paridade serviço, web, TUI e MCP

**Objetivo**: Corrigir estado offline no serviço, habilitar `upgrade` na paridade/operações/MCP e adicionar "Atualizar agora" na web e na TUI.
**Teste independente**: `bun test shared/tests/semver-updater.test.ts web/tests/semver-updater.test.tsx shared/tests/parity.test.ts`.

- [x] T015 [CODE] [US-003] Corrigir atualização no serviço e registrar upgrade em paridade, operações e MCP em shared/service/api/routes/system.ts, shared/service/api/routes.ts, shared/parity.ts, shared/service/api/operations/catalog.ts, shared/service/api/operations/index.ts e shared/mcp/tools.ts — Refs: US-003, FR-004, FR-005, NFR-002, NFR-003, AC-008, AC-009, AC-012 — Depends: T008, T009, T012, T014
  - [x] **PREP**: Confirmar RED de T008, T009 e T012.
  - [x] **EXECUTE**: Implementar recuperação de `offline` e retry curto em `system.ts`/`routes.ts`, adicionar `upgrade` em `parity.ts`, `catalog.ts` e `tools.ts`, e atualizar `installed` após conclusão de `upgrade`.
  - [x] **VERIFY**: Rodar testes de serviço, paridade e MCP.
  - [x] **VISUAL**: Não aplicável porque a tarefa altera API, paridade e MCP.
  - [x] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [x] **IMPROVE**: Conferir ausência de regressões em `parity.test.ts` e `mcp-tools.test.ts`.
  <!-- specsfy:evidence {"task":"T015","refs":["US-003","FR-004","FR-005","NFR-002","NFR-003","AC-008","AC-009","AC-012"],"files":["shared/service/api/routes/system.ts","shared/service/api/routes.ts","shared/parity.ts","shared/service/api/operations/catalog.ts","shared/service/api/operations/index.ts","shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/semver-updater.test.ts","exit":0}]} -->

- [x] T016 [CODE] [US-003] Implementar botão e ação para consultar detalhe da atualização e atualizar na web e na TUI em web/src/lib/update.ts, web/src/components/update/UpdateBanner.tsx, web/src/modules/about/AboutPage.tsx, shared/tui/home.ts, shared/core/tui/screens/about.ts e shared/tui/i18n.ts — Refs: US-003, FR-004, FR-005, NFR-003, AC-010, AC-011 — Depends: T010, T011, T015
  - [x] **PREP**: Confirmar RED de T010 e T011.
  - [x] **EXECUTE**: Adicionar chaves i18n, exibir versão atual e `SEMVER`, ligar `OperationDialog` em `UpdateBanner` e `AboutPage`, e implementar o fluxo de plano/confirmação/progresso/resultado na tela Sobre da TUI.
  - [x] **VERIFY**: Rodar testes web e TUI (`semver-updater`, `update-notice`, `tui-matrix`).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em `UpdateBanner`, `AboutPage` e tela Sobre da TUI.
  - [x] **EVIDENCE**: Registrar GREEN, revisão visual e arquivos alterados.
  - [x] **IMPROVE**: Conferir paridade visual e de atalhos entre TUI e web.
  <!-- specsfy:evidence {"task":"T016","refs":["US-003","FR-004","FR-005","NFR-003","AC-010","AC-011"],"files":["web/src/lib/update.ts","web/src/components/update/UpdateBanner.tsx","web/src/modules/about/AboutPage.tsx","shared/tui/home.ts","shared/core/tui/screens/about.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test web/tests/semver-updater.test.tsx shared/tests/semver-updater.test.ts","exit":0}]} -->

#### Fase final — Documentação e qualidade

- [x] T017 [TEST] Atualizar manuais das sete edições e docs/user/ e executar regressão, docs:coverage e bun run validate — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, NFR-003, AC-001, AC-005, AC-009, AC-010, AC-011, AC-012 — Depends: T016
  - [x] **PREP**: Rodar `bun run docs:coverage` para mapear todas as entradas faltantes.
  - [x] **EXECUTE**: Atualizar `cli.md`, `tui.md`, `mcp.md`, `configuration.md` (quando couber) em pt-BR e `en/` das sete edições, `docs/comandos.md`, `docs/en/commands.md` e `docs/user/`.
  - [x] **VERIFY**: Confirmar `bun run docs:coverage` em 100%, `bun run validate` verde e todos os gates do Specsfy aprovados.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia na revisão final e rodar `bun run screenshots` se quadros da TUI mudarem.
  - [x] **EVIDENCE**: Registrar contagens finais na seção 13 e gerar relatório do brief.
  - [x] **IMPROVE**: Registrar recomendação de atualização do `SEMVER` no fluxo de release.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013 → T014 → T015 → T016 → T017.
- Tarefas paralelas: T001 a T012 são independentes entre si.
- Estratégia de MVP: US-001 + US-002 + US-003 entregam o self-updater completo com paridade CLI, TUI, web e MCP.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Fluxo de release (`.github/workflows/v2.yml` e checklist de publicação) deverá atualizar `SEMVER` junto com `package.json` e `version.json` ao cortar uma nova versão (registrado no relatório final).

#### Riscos

- Testes existentes (`shared/tests/state.test.ts` e `shared/tests/maintenance.test.ts`) simulam apenas `version.json` → mitigar mantendo fallback automático para `version.json` quando `SEMVER` falhar ou retornar conteúdo não-SemVer.
- Mudança no arquivo `shared/service/web/assets.gen.ts` durante build → restaurar com `git checkout shared/service/web/assets.gen.ts` conforme o brief.

#### Suposições

- O formato de `SEMVER` é uma única linha com SemVer válido (ex. `2.0.0-dev.80`) terminada em quebra de linha.

### 17. Decisões

- **DEC-001**: Consultar `SEMVER` e `version.json` em paralelo dentro de `checkForUpdate` — mantém a latência em um único RTT, prioriza `SEMVER` para `latest` e reaproveita `minimum` e `changelog` de `version.json`, com fallback limpo.
- **DEC-002**: Adicionar `--dry-run` em `upgradeCommand` — permite que `POST /api/v1/operations`, `OperationDialog`, TUI e MCP apresentem um plano real antes da confirmação, mantendo `--check` para consulta rápida no terminal.
- **DEC-003**: Reagendar `refreshUpdate` com intervalo curto (`OFFLINE_RETRY_MS`) quando offline e reler o cache em `loadUpdate` — resolve o travamento em "Versão não conferida" sem bloquear `GET /api/v1/system`.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
