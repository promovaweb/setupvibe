# Especificação integrada: Opções de confiança do backend npm do mise e diagnóstico de falhas (issue #76)

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0069 |
| Slug | 0069-mise-npm-trust-options |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Envolve schema e modelo de inventário (`miseOptions`), helper canônico `miseToolSpec` para install/check/upgrade/where/uninstall com ponto de extensão para spec 0061, catálogo `@promovaweb/*`, extração de causa/orientação do `mise`/`aube` em `failureOutput` e atualização dos manuais pt-BR/en e `docs/user/`. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Ao instalar itens `npm:` do kit Ecossistema Promovaweb (`inboundfy`, `specsfy`, `designfy`, `discordfy`, `pagespeedfy`, `astrofy`, `clickupfy`, `ebookfy`, `mvpfy`, `stacksfy`) pelo `mise` (`mise 2026.11.6`, backend `aube`), o comando `mise use --global --yes npm:@promovaweb/<pacote>@<versão>` falha por dois bloqueios do `aube`:

1. **Poucos downloads semanais**: pacotes abaixo de 1000 downloads/semana são recusados com `aube install failed: refusing to add @promovaweb/<pkg>: only N weekly downloads (threshold: 1000)`, exigindo `allow_low_downloads=true`.
2. **Queda de evidência de origem (`trustPolicy=no-downgrade`)**: versões anteriores de pacotes como `specsfy` e `inboundfy` tinham atestado de proveniência/trusted publisher e versões mais recentes foram publicadas sem atestado, exigindo `trust_policy_excludes=@promovaweb/<pkg>@<versão>`.

Além disso, quando o pacote é instalado com opções do backend e uma execução posterior de `install`, `check`, `where`, `update` ou `remove` usa a especificação sem opções, o `mise` passa a mostrar o item como `missing` porque a pasta/chave de instalação inclui o sufixo dependente das opções. Por fim, quando o `mise` falha, `failureOutput` em `shared/exec/runner.ts` só procura por `configure: error|fatal error|error:|not met|not found` e acaba exibindo apenas as 3 últimas linhas genéricas (`Investigation guide...`, `Version:`, `Run with --verbose`), ocultando a causa real no log, na TUI e no painel web.

#### Resultado desejado

Itens `mise` no inventário podem declarar `miseOptions` (como `allow_low_downloads` e `trust_policy_excludes` com interpolação de `{version}`). Um gerador canônico (`miseToolSpec`) produz a mesma especificação com opções para install (`mise use` / `mise install`), upgrade (`update`), check (`mise exec` no Omarchy e `mise where`) e uninstall (`mise unuse` / `mise uninstall`), com ponto de extensão claro para versões resolvidas dinamicamente ou sem fixar (spec reservada 0061). Todos os itens `@promovaweb/*` do catálogo usam essas opções. E quando o `mise` falhar, `failureOutput` e `runSteps` extraem a causa real (`refusing to add ...`, `trust downgrade for ...`, `aube install failed: ...`) acompanhada da orientação, propagando-a automaticamente para CLI, log, TUI e painel web.

#### Métricas de sucesso

- Todos os 10 itens `@promovaweb/*` de `withEcosystemInventory` emitem especificações com `allow_low_downloads=true` e `trust_policy_excludes=@promovaweb/<id>@<versão>` de forma idêntica em install, update, check/where e remove.
- Teste real com `mise 2026.11.6` em `MISE_DATA_DIR`/`MISE_CONFIG_DIR` temporários instala, lista sem `missing`, consulta com `mise where` e remove com `mise unuse` sem erro.
- `failureOutput` exibe causa real e orientação para as saídas reais da issue #76 (poucos downloads e trust downgrade).
- `bun run docs:coverage` em 100% nas sete edições (pt-BR e en) e `bun run validate` sem falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Onde vivem os itens `@promovaweb/*` em todos os inventários? → Em `shared/ecosystem/catalog.ts` (`toolCatalog` + `withEcosystemInventory`), que injeta os 10 CLIs em `remote`, `macos`, `omarchy` (via `platforms/editions.ts`) e no kit nativo `windows` (via `platforms/native/catalog.ts`, onde Windows usa `npm-global`). `linux/inventory.json`, `server/inventory.json` e `omarchy/inventory.json` não declaram pacotes `npm:@promovaweb/*` diretamente. Impacto: adicionar `miseOptions` ao schema/modelo de inventário (`shared/inventory.ts`, `shared/inventory.schema.json`) e aplicá-lo a todos os itens gerados por `withEcosystemInventory`.
- **R-002**: Como o `mise 2026.11.6` real se comporta com opções `[allow_low_downloads=true,trust_policy_excludes=...]` em `use`, `ls`, `where` e `unuse`? → Testado em diretório temporário isolado (`MISE_DATA_DIR`, `MISE_CONFIG_DIR`, `MISE_GLOBAL_CONFIG_FILE`): `mise use --global --yes "npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]@1.0.0"` instala com sucesso, grava a tabela no `config.toml`, `mise ls` não marca `missing`, `mise where` resolve o caminho e `mise unuse --global --yes "npm:@promovaweb/inboundfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/inboundfy@1.0.0]"` remove tanto do `config.toml` quanto do disco. Sem opções, `mise` imprime `caused by: trust downgrade for ...` antes de um bloco de explicação e do rodapé `Investigation guide...` / `Version:` / `Run with --verbose`.
- **R-003**: Como erros de passos chegam ao log, à TUI e ao painel web? → Todos consomem `StepResult.message` gerado por `runSteps` -> `failureOutput` em `shared/exec/runner.ts` (`shared/commands/execute.ts`, `shared/tui/screens.ts`, `web/src/components/operation/OperationDialog.tsx` e `web/src/modules/logs/LogsPage.tsx`). Impacto: melhorar `failureOutput` e passar `[r.stderr, r.stdout].filter(Boolean).join("\n")` em `runSteps` corrige simultaneamente CLI, log, TUI e web com paridade total.

#### Fontes e contexto consultados

- Issue GitHub `promovaweb/setupvibe#76` (relato de Sandro Borges em `setupvibe 2.0.0-dev.80`, edição `remote`, Debian 13, `mise 2026.11.6`).
- Captura de inbox `specs/inbox/processed/2026-12-09-182005-kit-promovaweb-barrado-pela-politica-de-confianca-do-mise-aube-issue-76.md`.
- `AGENTS.md`, `V2.md`, `DEBIAN.md`, `.specsfy/Spec.md`.
- `shared/inventory.ts`, `shared/inventory.schema.json`, `shared/ecosystem/catalog.ts`, `shared/install/methods.ts`, `shared/install/items.ts`, `shared/ops/inventory-ops.ts`, `shared/exec/runner.ts`, `scripts/inventory-bump.ts`.
- `platforms/editions.ts`, `platforms/native/catalog.ts`, `shared/tui/screens.ts`, `web/src/components/operation/OperationDialog.tsx`, `web/src/modules/logs/LogsPage.tsx`.

#### Documentação consultada

- Nenhuma fonte externa além do relato da issue #76 e da saída local do `mise 2026.11.6`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Como preservar compatibilidade com a spec reservada 0061 (versões do mise sem fixar)? → **A**: `miseToolSpec(entry, item, { version?, includeVersion? })` aceita uma versão resolvida externa e, quando a versão for `"latest"` ou vazia, reduz `@pkg@{version}` em `trust_policy_excludes` para `@pkg` (sintaxe documentada pelo próprio `mise`/`aube`), mantendo um único ponto de extensão para 0061.
- **Q**: Precisa alterar componentes visuais da TUI ou da web? → **A**: Não; ambos já exibem integralmente `StepResult.message` produzido por `runSteps`/`failureOutput`.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Campo `miseOptions?: Record<string, string | boolean>` em `InstallEntry` (`shared/inventory.ts`), validação `miseOptionsProblems` e definição correspondente em `shared/inventory.schema.json`.
- Helper canônico `miseToolSpec` em `shared/install/methods.ts` usado em `itemSteps` (install/upgrade), `resolveMiseInstallDir` (`mise where`), `removePlan` (`mise unuse` / `mise uninstall`) e `withEcosystemInventory` (`verify.command` do Omarchy).
- Aplicação de `miseOptions` (`allow_low_downloads: true` e `trust_policy_excludes: "@promovaweb/<id>@{version}"`) a todos os itens `@promovaweb/*` gerados por `withEcosystemInventory`.
- Compatibilidade de `bumpTool` (`scripts/inventory-bump.ts`) com itens que tenham `miseOptions` ou opções inline.
- Aprimoramento de `failureOutput` e `runSteps` em `shared/exec/runner.ts` para buscar causa real (`refusing to add ...`, `trust downgrade for ...`, `aube install failed: ...`) e orientação (`help: ...` ou instrução de `trust_policy_excludes`) na saída combinada (`stderr` + `stdout`).
- Atualização dos manuais das edições afetadas (pt-BR e `en/`) e `docs/user/`, mantendo `bun run docs:coverage` em 100%.

#### Fora de escopo

- Alterar `CHANGELOG.md`, `package.json`, `version.json`, `SEMVER`, `ebook/` ou `shared/service/web/assets.gen.ts`.
- Implementar a spec reservada 0061 (versões do mise sem fixar); apenas deixar o ponto de extensão claro em `miseToolSpec`.
- Republicar pacotes `@promovaweb/*` no registro npm com atestado do GitHub Actions.

#### Atores

- **Pessoa usuária (CLI, TUI e web)**: instala, verifica, atualiza e remove ferramentas do inventário (incluindo o kit Promovaweb) e lê mensagens de erro claras em caso de falha do `mise`.
- **Mantenedor do inventário**: declara `miseOptions` em itens `npm:` no inventário ou catálogo sem duplicar regras entre comandos.

### 4. Princípios e restrições do projeto

- **PR-001**: Uma única função canônica (`miseToolSpec`) constrói a especificação com opções para todas as operações do `mise` (install, update, check/exec, where, uninstall/unuse), evitando divergência de sufixo (`missing`).
- **PR-002**: Paridade entre CLI, log, TUI e web: todos exibem a causa real e a orientação extraídas por `failureOutput`/`runSteps` sem caminhos paralelos.
- **PR-003**: Retrocompatibilidade estrita: itens `mise` sem `miseOptions` continuam gerando exatamente as mesmas strings de comando e argumentos anteriores.
- **PR-004**: Documentação atualizada no mesmo trabalho (pt-BR e en) com `bun run docs:coverage` em 100%.

### 5. Histórias de usuário

#### US-001 — Instalar, verificar, atualizar e remover itens `@promovaweb/*` com opções do backend npm do mise (P1)

Como pessoa usuária do SetupVibe 2, quero que os pacotes `@promovaweb/*` (e qualquer item `npm:` que declare `miseOptions`) sejam instalados, verificados, atualizados e removidos com a mesma especificação de opções do `mise`, para que o `aube` não bloqueie a instalação nem deixe itens como `missing` no `mise ls`.

**Por que P1**: bloqueia completamente a instalação do kit Promovaweb na v2 (issue #76).
**Teste independente**: testes unitários de `miseToolSpec`, `miseOptionsProblems`, `withEcosystemInventory`, `itemSteps`, `removePlan` e `bumpTool`, além de prova real com `mise 2026.11.6` em diretório temporário.
**Requisitos**: FR-001, FR-002

#### US-002 — Exibir a causa real e a orientação nas falhas do `mise`/`aube` (P1)

Como pessoa usuária do SetupVibe 2 (no CLI, na TUI ou no painel web), quero ver no log e no painel a causa real informada pelo `mise`/`aube` (`refusing to add ...`, `trust downgrade for ...`, `aube install failed: ...`) junto da orientação, para diagnosticar falhas sem precisar rodar `MISE_VERBOSE=1` manualmente.

**Por que P1**: sem a causa real no painel e no log, falhas do `aube` exibiam apenas o link genérico do rodapé (issue #76).
**Teste independente**: testes unitários de `failureOutput` e `runSteps` com saídas reais copiadas da issue #76.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Construção canônica da especificação mise com `miseOptions`

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Opções do backend npm do mise

  Scenario: Gerar especificação com opções para install, Omarchy e uninstall
    Given um item mise com tool "npm:@promovaweb/specsfy", version "0.41.4" e miseOptions allow_low_downloads=true e trust_policy_excludes="@promovaweb/specsfy@{version}"
    When a especificação é gerada por miseToolSpec e aplicada em itemSteps e removePlan
    Then o comando de install usa "npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4"
    And o comando de unuse global usa "npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]"
    And o comando de uninstall no Omarchy usa a especificação completa com opções e versão
```

#### AC-002 — Ponto de extensão para versão resolvida ou sem fixar (spec 0061) e retrocompatibilidade

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Opções do backend npm do mise

  Scenario: Resolver versão dinâmica ou não fixada sem quebrar itens sem opções
    Given um item mise com miseOptions contendo "{version}" e um item mise sem miseOptions
    When miseToolSpec é chamado com version "0.42.0", com version "latest" e para o item sem miseOptions
    Then com version "0.42.0" o valor de trust_policy_excludes resolve para "@promovaweb/specsfy@0.42.0" e o sufixo final é "@0.42.0"
    And com version "latest" o valor de trust_policy_excludes remove "@{version}" deixando "@promovaweb/specsfy" e o sufixo final é "@latest"
    And o item sem miseOptions mantém exatamente o formato "npm:@openai/codex@0.167.1"
```

#### AC-003 — Validação de `miseOptions` no modelo e schema do inventário

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Validação de miseOptions no inventário

  Scenario: Rejeitar chaves ou tipos inválidos em miseOptions
    Given uma entrada de inventário com miseOptions válidas e outra com chave inválida ou valor numérico
    When miseOptionsProblems valida ambas as entradas
    Then a entrada válida não retorna problemas
    And a entrada inválida retorna mensagens descrevendo a chave ou tipo inválido
```

#### AC-004 — Aplicação de `miseOptions` em todos os itens `@promovaweb/*` do catálogo

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-004
Feature: Catálogo Ecossistema Promovaweb

  Scenario: Todos os pacotes @promovaweb/* declaram allow_low_downloads e trust_policy_excludes
    Given o inventário enriquecido por withEcosystemInventory nas edições remote, macos e omarchy
    When cada item da categoria promovaweb é inspecionado
    Then todos os 10 itens declaram allow_low_downloads=true e trust_policy_excludes="@promovaweb/<id>@{version}"
    And na edição omarchy o verify.command chama mise exec com a mesma especificação com opções entre aspas simples
```

#### AC-005 — Consistência entre install, update, where e remove para `@promovaweb/*`

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-005
Feature: Consistência de especificação mise

  Scenario: Operações de ciclo de vida usam a mesma especificação com opções
    Given um item @promovaweb/specsfy no inventário da edição remote e da edição omarchy
    When os planos de install, removePlan e resolução de where são gerados
    Then todas as operações incluem exatamente os mesmos parâmetros [allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]
```

#### AC-006 — Compatibilidade do `bumpTool` com `miseOptions`

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-006
Feature: Atualização de versões do inventário

  Scenario: bumpTool extrai o identificador base sem opções nem versão
    Given um item mise com tool "npm:@promovaweb/specsfy" ou "npm:@promovaweb/specsfy[allow_low_downloads=true]@0.41.4" e miseOptions
    When bumpTool é chamado para o item
    Then retorna "npm:@promovaweb/specsfy" sem bloco de opções nem sufixo de versão
```

#### AC-007 — Extração de causa e orientação em falha de poucos downloads do `aube`

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-007
Feature: Diagnóstico de falhas do mise/aube

  Scenario: Falha por poucos downloads exibe refusing to add e linha help
    Given a saída real do mise/aube da issue #76 contendo "aube install failed: refusing to add @promovaweb/specsfy: only 845 weekly downloads (threshold: 1000)" seguida de "help: after verifying the package, set `allow_low_downloads = true` on `npm:@promovaweb/specsfy` to approve it" e o rodapé genérico do mise
    When failureOutput processa a saída
    Then o texto retornado começa com a causa "refusing to add @promovaweb/specsfy"
    And inclui a orientação "help: after verifying the package, set `allow_low_downloads = true`"
```

#### AC-008 — Extração de causa e orientação em falha de `trust downgrade` do `aube`

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-008
Feature: Diagnóstico de falhas do mise/aube

  Scenario: Falha por trustPolicy=no-downgrade exibe trust downgrade e orientação de trust_policy_excludes
    Given a saída real do mise/aube da issue #76 contendo "caused by: trust downgrade for @promovaweb/inboundfy@1.0.0 (trustPolicy=no-downgrade): earlier published version 0.6.0 had trusted publisher but this version has no trust evidence", o parágrafo de orientação com "trust_policy_excludes" e o rodapé "Investigation guide..." / "Version:" / "Run with --verbose"
    When failureOutput processa a saída
    Then o texto retornado inclui a linha "trust downgrade for @promovaweb/inboundfy@1.0.0"
    And inclui a orientação mencionando "trust_policy_excludes"
```

#### AC-009 — Combinação de `stderr` e `stdout` no `runSteps` para log, TUI e web

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-009
Feature: Propagação de erro do runner para log, TUI e web

  Scenario: Causa escrita em stdout e rodapé em stderr aparecem juntos em StepResult.message
    Given um passo cujo comando retorna código 1 com "aube install failed: refusing to add @promovaweb/specsfy: only 845 weekly downloads (threshold: 1000)" em stdout e o rodapé genérico do mise em stderr
    When runSteps executa o passo
    Then o StepResult tem status "fail" e message contendo "refusing to add @promovaweb/specsfy"
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `InstallEntry` (`shared/inventory.ts`) e `shared/inventory.schema.json` devem aceitar `miseOptions?: Record<string, string | boolean>` com validação de chaves (`^[a-z][a-z0-9_]*$`) e tipos; `miseToolSpec` (`shared/install/methods.ts`) deve formatar `[k=v,...]` em ordem determinística com interpolação de `{version}` (e suporte explícito a versão resolvida ou `"latest"` para a spec 0061), sendo reutilizado em `itemSteps`, `resolveMiseInstallDir` (`mise where`) e `removePlan` (`mise unuse` / `mise uninstall`).
- **FR-002**: `withEcosystemInventory` (`shared/ecosystem/catalog.ts`) deve aplicar `miseOptions: { allow_low_downloads: true, trust_policy_excludes: "@promovaweb/<id>@{version}" }` a todos os itens `@promovaweb/*` e usar a mesma especificação com opções (entre aspas simples) no `verify.command` do Omarchy, preservando `bumpTool` em `scripts/inventory-bump.ts`.
- **FR-003**: `failureOutput` e `runSteps` (`shared/exec/runner.ts`) devem inspecionar toda a saída combinada (`stderr` + `stdout`) de comandos que falham e priorizar linhas de causa real (`refusing to add ...`, `trust downgrade for ...`, `aube install failed: ...`, além das causas anteriores) acompanhadas da linha de orientação (`help: ...` ou instrução de `trust_policy_excludes`), propagando a mensagem para CLI, log, TUI e painel web.

#### Não funcionais

- **NFR-001**: Retrocompatibilidade de itens sem `miseOptions`, documentação atualizada nas edições afetadas (pt-BR, `en/` e `docs/user/`) com `bun run docs:coverage` em 100%, e validação completa via `bun run validate` sem falhas. **Verificação**: `bun test`, `bun run docs:coverage`, `bun run validate` e prova real com `mise 2026.11.6` em diretório temporário.

#### Erros e casos-limite

- `miseOptions` vazio (`{}`) ou `undefined` → nenhum bloco `[...]` é emitido; a especificação permanece idêntica à anterior.
- `entry.tool` já contendo `@versão` ou `@{version}` → o sufixo de versão é separado antes de inserir `[...]` e recolocado no final para não gerar `@versão[...]` inválido.
- `version` igual a `"latest"` ou vazio em `miseToolSpec` → `@{version}` dentro de `trust_policy_excludes` é removido para produzir o nome de pacote sem versão (`@promovaweb/<id>`), compatível com `aube`.
- Saída de erro sem linhas de causa conhecidas → mantém o comportamento existente das 3 últimas linhas.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- Bun + TypeScript, binário unificado `setupvibe` com sete edições (`remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server`), testes em `bun test`.
- `shared/inventory.ts` e `shared/inventory.schema.json` definem `InstallEntry`.
- `shared/ecosystem/catalog.ts` gera os 10 itens `@promovaweb/*` para `remote`, `macos`, `omarchy` e `windows`.
- `shared/install/methods.ts` monta os passos `mise use` / `mise install`; `shared/ops/inventory-ops.ts` monta `mise unuse` / `mise uninstall`; `shared/install/items.ts` consulta `mise where`.
- `shared/exec/runner.ts` executa comandos e resume falhas via `failureOutput`, consumido por CLI, log (`openRunLog`), TUI (`shared/tui/screens.ts`) e painel web (`OperationDialog.tsx`, `LogsPage.tsx`).

#### Arquitetura e módulos

- `shared/inventory.ts` + `shared/inventory.schema.json`: adicionar `miseOptions?: Record<string, string | boolean>`, `MISE_OPTION_NAME` e `miseOptionsProblems(entry)`.
- `shared/install/methods.ts`: exportar `miseToolSpec(entry, item, opts?)` e `formatMiseOptions(options, version?)` com ponto de extensão claro para a spec 0061 (versão dinâmica ou `latest`).
- `shared/ecosystem/catalog.ts`: declarar `miseOptions` em todos os 10 itens `@promovaweb/*` e gerar `verify.command` do Omarchy com `miseToolSpec` entre aspas simples.
- `shared/ops/inventory-ops.ts`: usar `miseToolSpec` em `removePlan` (`includeVersion: true` no Omarchy para `mise uninstall`; `includeVersion: false` nos demais para `mise unuse --global --yes`).
- `shared/install/items.ts`: aceitar especificação com opções em `resolveMiseInstallDir` quando necessário (já repassa `spec` para `mise where`).
- `scripts/inventory-bump.ts`: garantir que `bumpTool` remova `[...]` caso apareça em `entry.tool` além do sufixo `@versão`.
- `shared/exec/runner.ts`: aprimorar `failureOutput` para localizar causa (`refusing to add`, `trust downgrade for`, `aube install failed:` e padrões anteriores) + orientação (`help:` ou instrução de `trust_policy_excludes`) e combinar `stderr` + `stdout` em `runSteps`.

#### Migrations

- Não aplicável: nenhuma tabela ou schema SQLite é alterado.

#### Models

- `InstallEntry` em `shared/inventory.ts`: ganha campo opcional `miseOptions?: Record<string, string | boolean>` e validador `miseOptionsProblems`.

#### Controllers e casos de uso

- `itemSteps` (`shared/install/methods.ts`), `removePlan` (`shared/ops/inventory-ops.ts`), `withEcosystemInventory` (`shared/ecosystem/catalog.ts`), `runSteps`/`failureOutput` (`shared/exec/runner.ts`).

#### Views e experiência

- Nenhuma alteração visual ou de layout: TUI (`shared/tui/screens.ts`) e painel web (`OperationDialog.tsx`, `LogsPage.tsx`) já renderizam `StepResult.message`.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/draft/0069-mise-npm-trust-options/
  spec.md
shared/
  inventory.ts
  inventory.schema.json
  ecosystem/catalog.ts
  install/methods.ts
  ops/inventory-ops.ts
  exec/runner.ts
  tests/mise-npm-trust.test.ts
  tests/inventory.test.ts
  tests/ecosystem.test.ts
scripts/
  inventory-bump.ts
remote/docs/ (pt-BR e en/)
omarchy/docs/ (pt-BR e en/)
platforms/macos/docs/ (pt-BR e en/)
docs/user/
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| `InstallEntry` | chave em `Item.install` | `miseOptions?: Record<string, string \| boolean>`, chaves `^[a-z][a-z0-9_]*$`, valores string (com suporte a `{version}`) ou boolean | Pertence a um `Item` do `Inventory` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Item `@promovaweb/*` no `mise` | Não instalado | `mise use --global --yes "<spec-com-opções>"` | Instalado (sem `missing`) | `config.toml` e pasta de instalação usam as mesmas opções |
| Item `@promovaweb/*` no `mise` | Instalado | `mise unuse --global --yes "<tool-com-opções>"` | Removido | Remoção usa a mesma chave com opções |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não — a mudança atua no modelo de inventário, na construção de comandos do `mise` e na extração de mensagens de erro em `failureOutput`/`runSteps`. A TUI e o painel web já renderizam `StepResult.message` sem alterações de tela, layout ou componentes.

#### Stack e convenções de interface

- Não aplicável (`Interface para pessoas: Não`).

#### Telas e responsabilidades

- Não aplicável (`Interface para pessoas: Não`).

#### Fluxo de informação e navegação

- Não aplicável (`Interface para pessoas: Não`).

#### Menus e navegação principal

- Não aplicável (`Interface para pessoas: Não`).

#### Formulários e ações

- Não aplicável (`Interface para pessoas: Não`).

#### Composição e disposição

- Não aplicável (`Interface para pessoas: Não`).

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Não aplicável | Não aplicável | Não há alteração de tela React | Não aplicável | Não aplicável | Não aplicável | Não aplicável |

#### Estados e acessibilidade

- Não aplicável (`Interface para pessoas: Não`).

#### Contrato CRUD

- **Operações**: Não aplicável (`Interface para pessoas: Não`).

#### Revisão visual durante o desenvolvimento

- Não aplicável (`Interface para pessoas: Não`): sem alterações visuais ou de layout; `StepResult.message` é exibido nos espaços já existentes da TUI e da web.

#### APIs expostas

- Sem novas rotas HTTP ou tools MCP; o contrato existente de `StepResult.message` nos eventos NDJSON/log e respostas das operações passa a carregar a causa real e a orientação do `mise`/`aube`.

#### APIs externas utilizadas

- CLI local `mise` (`use`, `install`, `exec`, `where`, `unuse`, `uninstall`, `ls`) e registro npm via backend `aube`.

#### Documentação das APIs consultadas

- Saída local do `mise 2026.11.6` e relato da issue `promovaweb/setupvibe#76`.

#### Eventos e outros contratos

- `StepResult.message` em `shared/exec/runner.ts` e eventos de log em `shared/commands/execute.ts`.

### 11. Estratégia TDD

- **Unidade**: `shared/tests/mise-npm-trust.test.ts` com 9 casos TDD (um por AC, cada um com marcador `SPECSFY:` próprio) cobrindo `miseToolSpec`, `miseOptionsProblems`, `withEcosystemInventory`, `itemSteps`, `removePlan`, `bumpTool`, `failureOutput` e `runSteps`.
- **Integração/contrato**: prova real com `mise 2026.11.6` em `MISE_DATA_DIR`/`MISE_CONFIG_DIR` temporários e `bun run validate` + `bun run docs:coverage`.
- **BDD/aceite**: cenários AC-001 a AC-009 na seção 6 como contrato de referência.
- **Runner TDD**: `bun test` (`PATH=$HOME/.bun/bin:$PATH bun test shared/tests/mise-npm-trust.test.ts`), runner padrão do projeto SetupVibe 2.
- **E2E**: execução real do comando gerado com `mise 2026.11.6` em diretório temporário no scratchpad.
- **Verificação manual**: conferência visual da saída do `mise ls` e `mise where` no diretório temporário.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 na seção 6 | `shared/tests/mise-npm-trust.test.ts` (caso AC-001 com `SPECSFY:`) | RED observado (`bun test shared/tests/mise-npm-trust.test.ts`: `miseToolSpec` undefined) | GREEN (`bun test shared/tests/mise-npm-trust.test.ts`: 9 pass, 0 fail) | `bun run validate` (1655 pass, 0 fail) |
| US-001, FR-001, NFR-001, AC-002 | AC-002 na seção 6 | `shared/tests/mise-npm-trust.test.ts` (caso AC-002 com `SPECSFY:`) | RED observado (`bun test shared/tests/mise-npm-trust.test.ts`: `miseToolSpec` undefined) | GREEN (`bun test shared/tests/mise-npm-trust.test.ts`: 9 pass, 0 fail) | `bun run validate` (1655 pass, 0 fail) |
| US-001, FR-001, NFR-001, AC-003 | AC-003 na seção 6 | `shared/tests/mise-npm-trust.test.ts` (caso AC-003 com `SPECSFY:`) | RED observado (`bun test shared/tests/mise-npm-trust.test.ts`: `miseOptionsProblems` undefined) | GREEN (`bun test shared/tests/mise-npm-trust.test.ts`: 9 pass, 0 fail) | `bun run validate` (1655 pass, 0 fail) |
| US-001, FR-002, NFR-001, AC-004 | AC-004 na seção 6 | `shared/tests/mise-npm-trust.test.ts` (caso AC-004 com `SPECSFY:`) | RED observado (`bun test shared/tests/mise-npm-trust.test.ts`: `entry.miseOptions` undefined) | GREEN (`bun test shared/tests/mise-npm-trust.test.ts`: 9 pass, 0 fail) | `bun run validate` + `bun run docs:coverage` (100%) |
| US-001, FR-002, NFR-001, AC-005 | AC-005 na seção 6 | `shared/tests/mise-npm-trust.test.ts` (caso AC-005 com `SPECSFY:`) | RED observado (`bun test shared/tests/mise-npm-trust.test.ts`: spec sem opções `npm:@promovaweb/specsfy@0.41.4`) | GREEN (`bun test shared/tests/mise-npm-trust.test.ts`: 9 pass, 0 fail) | Prova real `mise 2026.11.6` (sem `missing`) |
| US-001, FR-002, NFR-001, AC-006 | AC-006 na seção 6 | `shared/tests/mise-npm-trust.test.ts` (caso AC-006 com `SPECSFY:`) | RED observado (`bun test shared/tests/mise-npm-trust.test.ts`: `bumpTool` retornou `npm:@promovaweb/specsfy@0.41.4`) | GREEN (`bun test shared/tests/mise-npm-trust.test.ts`: 9 pass, 0 fail) | `bun run validate` (1655 pass, 0 fail) |
| US-002, FR-003, NFR-001, AC-007 | AC-007 na seção 6 | `shared/tests/mise-npm-trust.test.ts` (caso AC-007 com `SPECSFY:`) | RED observado (`bun test shared/tests/mise-npm-trust.test.ts`: `failureOutput` retornou apenas rodapé genérico) | GREEN (`bun test shared/tests/mise-npm-trust.test.ts`: 9 pass, 0 fail) | `bun run validate` (1655 pass, 0 fail) |
| US-002, FR-003, NFR-001, AC-008 | AC-008 na seção 6 | `shared/tests/mise-npm-trust.test.ts` (caso AC-008 com `SPECSFY:`) | RED observado (`bun test shared/tests/mise-npm-trust.test.ts`: `failureOutput` retornou apenas rodapé genérico) | GREEN (`bun test shared/tests/mise-npm-trust.test.ts`: 9 pass, 0 fail) | `bun run validate` (1655 pass, 0 fail) |
| US-002, FR-003, NFR-001, AC-009 | AC-009 na seção 6 | `shared/tests/mise-npm-trust.test.ts` (caso AC-009 com `SPECSFY:`) | RED observado (`bun test shared/tests/mise-npm-trust.test.ts`: `runSteps` ignorou stdout quando stderr tinha rodapé) | GREEN (`bun test shared/tests/mise-npm-trust.test.ts`: 9 pass, 0 fail) | `bun run validate` (1655 pass, 0 fail) |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/mise-npm-trust.test.ts` | Passed — `bun test shared/tests/mise-npm-trust.test.ts` (9 pass, 0 fail) |
| FR-001 | AC-002 | Unidade | `shared/tests/mise-npm-trust.test.ts` | Passed — `bun test shared/tests/mise-npm-trust.test.ts` (9 pass, 0 fail) |
| FR-001 | AC-003 | Unidade | `shared/tests/mise-npm-trust.test.ts` | Passed — `bun test shared/tests/mise-npm-trust.test.ts` (9 pass, 0 fail) |
| FR-002 | AC-004 | Unidade | `shared/tests/mise-npm-trust.test.ts` | Passed — `bun test shared/tests/mise-npm-trust.test.ts` (9 pass, 0 fail) |
| FR-002 | AC-005 | Unidade | `shared/tests/mise-npm-trust.test.ts` | Passed — `bun test shared/tests/mise-npm-trust.test.ts` + prova `mise 2026.11.6` |
| FR-002 | AC-006 | Unidade | `shared/tests/mise-npm-trust.test.ts` | Passed — `bun test shared/tests/mise-npm-trust.test.ts` (9 pass, 0 fail) |
| FR-003 | AC-007 | Unidade | `shared/tests/mise-npm-trust.test.ts` | Passed — `bun test shared/tests/mise-npm-trust.test.ts` (9 pass, 0 fail) |
| FR-003 | AC-008 | Unidade | `shared/tests/mise-npm-trust.test.ts` | Passed — `bun test shared/tests/mise-npm-trust.test.ts` (9 pass, 0 fail) |
| FR-003 | AC-009 | Unidade | `shared/tests/mise-npm-trust.test.ts` | Passed — `bun test shared/tests/mise-npm-trust.test.ts` (9 pass, 0 fail) |
| NFR-001 | AC-001 | Regressão | `bun run validate` | Passed — `bun run validate` (1655 pass, 0 fail) |
| NFR-001 | AC-002 | Regressão | `bun run validate` | Passed — `bun run validate` (1655 pass, 0 fail) |
| NFR-001 | AC-003 | Regressão | `bun run validate` | Passed — `bun run validate` (1655 pass, 0 fail) |
| NFR-001 | AC-004 | Regressão | `bun run docs:coverage` | Passed — `bun run docs:coverage` (100% em 7 edições × 2 idiomas) |
| NFR-001 | AC-005 | Regressão | `bun run validate` | Passed — `bun run validate` (1655 pass, 0 fail) |
| NFR-001 | AC-006 | Regressão | `bun run validate` | Passed — `bun run validate` (1655 pass, 0 fail) |
| NFR-001 | AC-007 | Regressão | `bun run validate` | Passed — `bun run validate` (1655 pass, 0 fail) |
| NFR-001 | AC-008 | Regressão | `bun run validate` | Passed — `bun run validate` (1655 pass, 0 fail) |
| NFR-001 | AC-009 | Regressão | `bun run validate` | Passed — `bun run validate` (1655 pass, 0 fail) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate spec 0069 --project .`
- **Achados**: 0 erros, 0 avisos (2 US, 3 FR, 1 NFR, 9 AC, 2 DEC; todos os requisitos com >= 3 ACs distintos).

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate tasks 0069 --project .`
- **Achados**: 0 erros, 0 avisos; 9 casos TDD em `shared/tests/mise-npm-trust.test.ts` com RED válido observado (0 pass, 9 fail).

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `/home/luizeof/hub/specsfy-cli/dist/specsfy gate trace 0069 --project . && /home/luizeof/hub/specsfy-cli/dist/specsfy gate acceptance 0069 --project .`
- **Achados**: 1655 testes passaram (0 falhas), `bun run docs:coverage` em 100%, prova real com `mise 2026.11.6` em diretório temporário concluída sem `missing`.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 caso TDD falhando em shared/tests/mise-npm-trust.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-001 na seção 6 e confirmar assinaturas esperadas de `miseToolSpec`, `itemSteps` e `removePlan`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0069 AC-001 US-001 FR-001 NFR-001` em `shared/tests/mise-npm-trust.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mise-npm-trust.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário sem superfície visual.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts` falhou em AC-001 (`miseToolSpec` undefined).
  - [x] **IMPROVE**: Asserções cobrem `miseToolSpec`, `itemSteps` (Debian e Omarchy) e `removePlan`.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 caso TDD falhando em shared/tests/mise-npm-trust.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-002 na seção 6 e confirmar comportamento para versão resolvida, `latest` e retrocompatibilidade.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0069 AC-002 US-001 FR-001 NFR-001` em `shared/tests/mise-npm-trust.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mise-npm-trust.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário sem superfície visual.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts` falhou em AC-002 (`miseToolSpec` undefined).
  - [x] **IMPROVE**: Ponto de extensão para spec 0061 explicitamente coberto.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 caso TDD falhando em shared/tests/mise-npm-trust.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-003 na seção 6 e confirmar regras de validação de `miseOptionsProblems`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0069 AC-003 US-001 FR-001 NFR-001` em `shared/tests/mise-npm-trust.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mise-npm-trust.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário sem superfície visual.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts` falhou em AC-003 (`miseOptionsProblems` undefined).
  - [x] **IMPROVE**: Validação cobre chave maiúscula e tipo numérico inválido.

- [x] T004 [TEST] [TDD] [US-001] Derivar do AC-004 caso TDD falhando em shared/tests/mise-npm-trust.test.ts — Refs: AC-004, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-004 na seção 6 e confirmar lista completa dos 10 itens `@promovaweb/*`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0069 AC-004 US-001 FR-002 NFR-001` em `shared/tests/mise-npm-trust.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mise-npm-trust.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário sem superfície visual.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts` falhou em AC-004 (`entry.miseOptions` undefined).
  - [x] **IMPROVE**: Checagem inclui `remote`, `macos` e `omarchy` com `verify.command` entre aspas simples.

- [x] T005 [TEST] [TDD] [US-001] Derivar do AC-005 caso TDD falhando em shared/tests/mise-npm-trust.test.ts — Refs: AC-005, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-005 na seção 6 e confirmar consistência entre install, removePlan e Omarchy verify.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0069 AC-005 US-001 FR-002 NFR-001` em `shared/tests/mise-npm-trust.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mise-npm-trust.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário sem superfície visual.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts` falhou em AC-005 (spec sem opções).
  - [x] **IMPROVE**: Compara exatamente os parâmetros `[allow_low_downloads=true,trust_policy_excludes=...]`.

- [x] T006 [TEST] [TDD] [US-001] Derivar do AC-006 caso TDD falhando em shared/tests/mise-npm-trust.test.ts — Refs: AC-006, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-006 na seção 6 e confirmar comportamento de `bumpTool` em `scripts/inventory-bump.ts`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0069 AC-006 US-001 FR-002 NFR-001` em `shared/tests/mise-npm-trust.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mise-npm-trust.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário sem superfície visual.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts` falhou em AC-006 (`bumpTool` retornou versão no sufixo).
  - [x] **IMPROVE**: Cobre `entry.tool` com opções inline e com `miseOptions`.

- [x] T007 [TEST] [TDD] [US-002] Derivar do AC-007 caso TDD falhando em shared/tests/mise-npm-trust.test.ts — Refs: AC-007, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-007 na seção 6 e copiar a saída real de poucos downloads da issue #76.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0069 AC-007 US-002 FR-003 NFR-001` em `shared/tests/mise-npm-trust.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mise-npm-trust.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário sem superfície visual.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts` falhou em AC-007 (`failureOutput` retornou apenas rodapé).
  - [x] **IMPROVE**: Verifica remoção de ANSI e ordem antes do rodapé.

- [x] T008 [TEST] [TDD] [US-002] Derivar do AC-008 caso TDD falhando em shared/tests/mise-npm-trust.test.ts — Refs: AC-008, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-008 na seção 6 e copiar a saída real de trust downgrade da issue #76 e do `mise 2026.11.6`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0069 AC-008 US-002 FR-003 NFR-001` em `shared/tests/mise-npm-trust.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mise-npm-trust.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário sem superfície visual.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts` falhou em AC-008 (`failureOutput` retornou apenas rodapé).
  - [x] **IMPROVE**: Verifica presença da causa e da orientação de `trust_policy_excludes`.

- [x] T009 [TEST] [TDD] [US-002] Derivar do AC-009 caso TDD falhando em shared/tests/mise-npm-trust.test.ts — Refs: AC-009, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler AC-009 na seção 6 e confirmar combinação de `stderr` e `stdout` em `runSteps`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY: SPEC-0069 AC-009 US-002 FR-003 NFR-001` em `shared/tests/mise-npm-trust.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/mise-npm-trust.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa materializa apenas teste unitário sem superfície visual.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts` falhou em AC-009 (`runSteps` ignorou stdout).
  - [x] **IMPROVE**: Confirma compatibilidade quando a saída do comando divide causa e rodapé entre stdout e stderr.

#### Fase 2 — US-001 Opções do backend npm do mise e catálogo `@promovaweb/*` (P1)

**Objetivo**: Permitir `miseOptions` no inventário, gerar a especificação canônica em todas as operações `mise` e aplicá-la a todos os itens `@promovaweb/*`.
**Teste independente**: `PATH=$HOME/.bun/bin:$PATH bun test shared/tests/mise-npm-trust.test.ts shared/tests/inventory.test.ts shared/tests/ecosystem.test.ts shared/tests/inventory-ops.test.ts`.

- [x] T010 [CODE] [US-001] Adicionar `miseOptions` e `miseOptionsProblems` em shared/inventory.ts e implementar `miseToolSpec` em shared/install/methods.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar RED em T001–T003 e revisar `shared/inventory.ts` e `shared/install/methods.ts`.
  - [x] **EXECUTE**: Implementar `miseOptions`, `miseOptionsProblems`, a definição no contrato JSON do inventário e `miseToolSpec` com suporte a versão resolvida/`latest`, usando-o em `itemSteps`.
  - [x] **VERIFY**: Rodar testes focais (`mise-npm-trust.test.ts`, `inventory.test.ts`, `init-security.test.ts`) e confirmar GREEN de AC-001 a AC-003.
  - [x] **VISUAL**: Não aplicável — alterações restritas ao modelo de inventário e geração de comandos CLI.
  - [x] **EVIDENCE**: `bun test shared/tests/mise-npm-trust.test.ts shared/tests/inventory.test.ts` em GREEN; `shared/inventory.ts`, `shared/inventory.schema.json` e `shared/install/methods.ts` atualizados.
  - [x] **IMPROVE**: Ponto de extensão para spec 0061 (`opts.version`, remoção de `@{version}` em `latest`) documentado em `formatMiseOptions` e `miseToolSpec`.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/inventory.ts","shared/inventory.schema.json","shared/install/methods.ts"],"commands":[{"run":"PATH=$HOME/.bun/bin:$PATH bun test shared/tests/mise-npm-trust.test.ts shared/tests/inventory.test.ts","exit":0}]} -->

- [x] T011 [CODE] [US-001] Aplicar `miseOptions` nos itens `@promovaweb/*` em shared/ecosystem/catalog.ts, unificar `removePlan` em shared/ops/inventory-ops.ts e ajustar `bumpTool` em scripts/inventory-bump.ts — Refs: US-001, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006, T010
  - [x] **PREP**: Confirmar RED em T004–T006 e revisar `shared/ecosystem/catalog.ts`, `shared/ops/inventory-ops.ts` e `scripts/inventory-bump.ts`.
  - [x] **EXECUTE**: Configurar `miseOptions` em `withEcosystemInventory`, atualizar `verify.command` do Omarchy, usar `miseToolSpec` em `removePlan` e ajustar `bumpTool` e `shared/tests/ecosystem.test.ts`.
  - [x] **VERIFY**: Rodar testes focais (`mise-npm-trust.test.ts`, `ecosystem.test.ts`, `inventory-ops.test.ts`, `remaining.test.ts`) e confirmar GREEN de AC-004 a AC-006.
  - [x] **VISUAL**: Não aplicável — alterações restritas ao catálogo, plano de remoção e script de bump.
  - [x] **EVIDENCE**: Todos os 10 itens `@promovaweb/*` emitem as mesmas opções em install, verify (Omarchy) e removePlan; `bumpTool` retorna o identificador base limpo.
  - [x] **IMPROVE**: Aspas simples em `mise exec '<spec>'` no Omarchy previnem expansão de `[...]` pelo shell.
  <!-- specsfy:evidence {"task":"T011","refs":["US-001","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/ecosystem/catalog.ts","shared/ops/inventory-ops.ts","scripts/inventory-bump.ts","shared/tests/ecosystem.test.ts"],"commands":[{"run":"PATH=$HOME/.bun/bin:$PATH bun test shared/tests/mise-npm-trust.test.ts shared/tests/inventory-ops.test.ts","exit":0}]} -->

**Checkpoint**: Todos os testes de US-001 (AC-001 a AC-006) e os testes existentes de inventário/ecossistema passam.

#### Fase 3 — US-002 Diagnóstico de falhas do `mise`/`aube` (P1)

**Objetivo**: Exibir a causa real e a orientação nas falhas do `mise`/`aube` no log, TUI e painel web.
**Teste independente**: `PATH=$HOME/.bun/bin:$PATH bun test shared/tests/mise-npm-trust.test.ts shared/tests/init-security.test.ts`.

- [x] T012 [CODE] [US-002] Extrair causa real e orientação do `mise`/`aube` em `failureOutput` e combinar `stderr`/`stdout` em `runSteps` em shared/exec/runner.ts — Refs: US-002, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar RED em T007–T009 e revisar `failureOutput` e `runSteps` em `shared/exec/runner.ts`.
  - [x] **EXECUTE**: Atualizar `failureOutput` para priorizar `refusing to add ...`, `trust downgrade for ...`, `aube install failed: ...` e orientação (`help:` / `trust_policy_excludes`), e combinar `stderr` + `stdout` em `runSteps`.
  - [x] **VERIFY**: Rodar `mise-npm-trust.test.ts` e `init-security.test.ts` e confirmar GREEN de AC-007 a AC-009.
  - [x] **VISUAL**: Não aplicável — TUI e painel web já exibem `StepResult.message` sem alteração visual.
  - [x] **EVIDENCE**: `failureOutput` e `runSteps` aprovados em AC-007, AC-008, AC-009 e nos testes existentes de `init-security.test.ts`.
  - [x] **IMPROVE**: Prioridade explícita de `refusing to add` / `trust downgrade for` evita que `aube install failed: failed to resolve dependencies` mascare a causa raiz.
  <!-- specsfy:evidence {"task":"T012","refs":["US-002","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/exec/runner.ts"],"commands":[{"run":"PATH=$HOME/.bun/bin:$PATH bun test shared/tests/mise-npm-trust.test.ts shared/tests/init-security.test.ts","exit":0}]} -->

**Checkpoint**: Todos os 9 cenários TDD (AC-001 a AC-009) em GREEN.

#### Fase final — Documentação e qualidade

- [x] T013 [DOC] [US-001] Atualizar manuais das edições (pt-BR e en) e `docs/user/` para opções do backend npm do mise e diagnóstico do `aube` — Refs: US-001, US-002, FR-001, FR-002, FR-003, NFR-001 — Depends: T011, T012
  - [x] **PREP**: Identificar seções de itens `npm:`/`mise` e problemas comuns (`troubleshooting.md`, `cli.md`, `docs/user/`).
  - [x] **EXECUTE**: Atualizar documentação em pt-BR e `en/` nas edições com catálogo Promovaweb/mise (`remote`, `omarchy`, `platforms/macos`, `linux`) e `docs/user/`.
  - [x] **VERIFY**: Executar `PATH=$HOME/.bun/bin:$PATH bun run docs:coverage` e confirmar 100% em todas as edições e idiomas.
  - [x] **VISUAL**: Não aplicável — alteração apenas em arquivos Markdown de documentação.
  - [x] **EVIDENCE**: `bun run docs:coverage` retornou 100.0% nas 7 edições e 2 idiomas; `remote-docs.test.ts` 17/17 pass.
  - [x] **IMPROVE**: Texto enxuto em `remote/docs/troubleshooting.md` preservou o limite de 260 linhas por tópico.

- [x] T014 [TEST] Executar regressão completa (`bun run validate`), rastreabilidade Specsfy em shared/tests/mise-npm-trust.test.ts e prova real com `mise 2026.11.6` em diretório temporário — Refs: US-001, US-002, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009 — Depends: T013
  - [x] **PREP**: Confirmar que todos os testes unitários e a documentação estão atualizados e que `assets.gen.ts` foi restaurado.
  - [x] **EXECUTE**: Rodar `bun run validate`, `bun run screenshots`, `bun run docs:coverage` e prova real com `mise 2026.11.6` em `MISE_DATA_DIR`/`MISE_CONFIG_DIR` temporários no scratchpad.
  - [x] **VERIFY**: `bun run validate` passou (1655 pass, 0 fail, build `dist/setupvibe` ok), `docs:coverage` 100%, prova real instalou `specsfy@0.41.4` e `inboundfy@1.0.0`, listou sem `missing`, resolveu `mise where`, executou `--version` e removeu com `mise unuse`.
  - [x] **VISUAL**: Não aplicável — sem alteração de telas; screenshots regenerados para `screenshots-fresh.test.ts`.
  - [x] **EVIDENCE**: Todos os gates, validações e prova real registrados nas seções 11–13 e em `/tmp/claude-1001/s/553913721093/scratchpad/briefs/34-relatorio.md`.
  - [x] **IMPROVE**: `PROJECT.md` revisado sem impacto material (correção de integração do método `mise` e diagnósticos dentro do escopo já descrito).

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010 → T011 → T013 → T014 (em paralelo com T012 após T007–T009).
- Tarefas paralelas: T001–T009 (escrita dos casos TDD); T010/T011 e T012 (módulos disjuntos: inventário/mise vs runner).
- Estratégia de MVP: entregar US-001 + US-002 juntos para resolver completamente a issue #76.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Binário local `mise 2026.11.6` para a prova real em diretório temporário isolado.
- CLI local do Specsfy (`/home/luizeof/hub/specsfy-cli/dist/specsfy`) para gates e transições.

#### Riscos

- Divergência entre a especificação gravada no `config.toml` do `mise` e a usada em `remove`/`where`/`exec` → mitigada pelo uso exclusivo de `miseToolSpec` em todas as operações.
- Quebra futura na spec 0061 (versões do `mise` sem fixar) → mitigada pelo parâmetro explícito `version` em `miseToolSpec` e tratamento de `"latest"` em `trust_policy_excludes`.

#### Suposições

- Pacotes `@promovaweb/*` podem permanecer abaixo de 1000 downloads semanais ou sem atestado de proveniência enquanto a publicação manual continuar; por isso todos os 10 itens do catálogo recebem `allow_low_downloads: true` e `trust_policy_excludes: "@promovaweb/<id>@{version}"`.

### 17. Decisões

- **DEC-001**: Declarar opções de backend do `mise` em `InstallEntry.miseOptions` em vez de embuti-las em `entry.tool` — mantém `entry.tool` limpo para exibição (`show`, TUI, SBOM) e `inventory:bump`, enquanto `miseToolSpec` gera a especificação canônica com opções em ordem determinística.
- **DEC-002**: Centralizar a extração de erro do `mise`/`aube` em `failureOutput` + combinação de `stderr`/`stdout` em `runSteps` — entrega paridade automática no CLI, no log de execução, na TUI e no painel web sem duplicar lógica de parsing.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
