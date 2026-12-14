# Especificação integrada: Escolha da versão das linguagens instaladas pelo mise

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0077 |
| Slug | 0077-language-version-choice |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-14 |
| Effort rationale | Nova política de versão no inventário efetivo, comando novo com três subcomandos, rota da API, três tools MCP, tecla na TUI e painel na web, com manuais das cinco edições. |
| ClickUp Task | 17tr6jhhyfw |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim. Tecla `V` na tela do item da TUI e painel Versão na página do item da web. |
| Atualizada em | 2026-12-14 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O inventário fixa uma versão testada de cada linguagem (Node.js, Python, Go,
Ruby, PHP, Rust, .NET e as demais da categoria `languages`). Quem precisa de
outra linha, como o Node.js 22 de um projeto antigo ou o Python 3.12 de uma
biblioteca, não tem como pedir isso ao SetupVibe: o `install` e o `update`
voltam sempre à versão fixada. O PR #1 (nexusjuniorai, base `main`) pedia a
escolha interativa das versões de PHP, Ruby, Go, Node.js e Python na v1.

#### Resultado desejado

Cada linguagem instalada pelo mise aceita quatro escolhas, guardadas por
edição: `recommended` (a versão fixada, padrão), `latest` (a estável mais
nova), uma linha (`line:22`, `line:3.12`) ou uma versão exata
(`exact:3.12.7`). O `install`, o `update`, o `check`, a ficha do item, a TUI
e a web passam a usar a versão efetiva da escolha.

#### Métricas de sucesso

- `languages set node line:22` seguido de `install node --dry-run` planeja
  `node@22.x` e avisa que a versão não tem hash fixado.
- A tecla `V` da TUI e o painel Versão da web rodam o mesmo `languages set`.
- `docs:coverage` em 100% nas sete edições.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: `mise ls-remote node` e `mise ls-remote python` devolvem as
  versões em ordem crescente, com pré-lançamentos (`rc`, `a`, `nightly`).
- **R-002**: `mise latest node --lts` não existe em todas as versões do
  mise; o `latest` do Node.js usa a LTS mais nova lida do índice do mise.
- **R-003**: a spec 0061 já instala versões estáveis do mise para itens sem
  hash; a escolha reaproveita a mesma via de instalação.

#### Fontes e contexto consultados

- `specs/inbox/processed/2026-12-09-153241-pr-1-interactive-language-versions.md`.
- `shared/commands/inventory.ts`, `shared/item-info.ts`, `shared/parity.ts`,
  `shared/mcp/tools.ts`, `shared/service/api/routes/modules.ts`.

#### Documentação consultada

- `V2.md`, `shared/docs/inventory.md`, manuais `cli.md` e `mcp.md` das
  edições e o capítulo 12 do guia.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Onde guardar a escolha? → **A**: Em `settings.json`, na chave
  `languages.<edição>.<item>`, como as demais preferências da conta.
- **Q**: A escolha instala? → **A**: Não. `languages set` só grava e diz o
  `install` ou o `update` que traz a versão.
- **Q**: Windows? → **A**: Fica fora: a edição `windows` instala as
  linguagens pelo WinGet, sem o mise.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Política de escolha e inventário efetivo em `shared/languages.ts`.
- Comando `languages` (`list`, `versions`, `set`) nas edições com mise.
- Rotas `GET /api/v1/languages` e `GET /api/v1/languages/:id`.
- Tools MCP `languages`, `language_versions` e `language_set`.
- Tecla `V` na tela do item da TUI e painel Versão na página do item da web.
- Manuais `cli.md`, `mcp.md`, mapa de comandos e capítulo 12.

#### Fora de escopo

- Edição `windows` e as linguagens instaladas fora do mise.
- Várias versões da mesma linguagem ao mesmo tempo.

#### Atores

- **Pessoa que usa o SetupVibe**: escolhe a versão pela TUI, pela web ou
  pelo CLI.
- **Agente pelo MCP**: lê e grava a escolha pelas tools.

### 4. Princípios e restrições do projeto

- **PR-001**: TUI e web têm os mesmos dados e as mesmas ações, pelos mesmos
  commands registrados.
- **PR-002**: Só a escolha `recommended` mantém a versão testada e fixada;
  as demais são avisadas no plano.

### 5. Histórias de usuário

#### US-001 — Escolher a versão de uma linguagem (P1)

Como pessoa que mantém projetos com versões diferentes, quero escolher a
linha ou a versão de cada linguagem que o SetupVibe instala, para não
reinstalar à mão depois de cada `update`.

**Por que P1**: pedido do PR #1, recorrente entre os alunos.
**Teste independente**: `bun test shared/tests/languages.test.ts`.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001

### 6. Cenários BDD de aceite

#### AC-001 — Formas da escolha

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Escolha de versão

  Scenario: quatro formas aceitas
    Given uma linguagem instalada pelo mise
    When a pessoa escolhe recommended, latest, line:<linha> ou exact:<versão>
    Then a escolha é lida e gravada na mesma forma de texto
    And qualquer outra forma é recusada com código 2
```

#### AC-002 — Resolução pelo mise

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-002
Feature: Resolução

  Scenario: versão estável da escolha
    Given as versões que o mise conhece
    When a escolha é resolvida
    Then recommended não consulta o mise
    And latest e uma linha pegam a estável mais nova, sem pré-lançamento
    And uma versão exata desconhecida é recusada
```

#### AC-003 — Inventário efetivo

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001

```gherkin
@US-001 @FR-003 @FR-006 @NFR-001 @AC-003
Feature: Inventário efetivo

  Scenario: versão e verificação seguem a escolha
    Given uma escolha guardada para a edição
    When o inventário da edição é montado
    Then a versão e o check do item seguem a escolha
    And a ficha do item mostra a escolha, a efetiva e se é fixada
```

#### AC-004 — Comando languages

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001

```gherkin
@US-001 @FR-004 @NFR-001 @AC-004
Feature: languages

  Scenario: set, list e versions
    Given a edição linux
    When a pessoa roda languages set node line:22
    Then settings.json guarda languages.linux.node
    And list mostra a escolha e versions mostra as linhas da mais nova
```

#### AC-005 — Paridade, API e MCP

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001

```gherkin
@US-001 @FR-005 @NFR-001 @AC-005
Feature: Paridade

  Scenario: mesma ação em todas as superfícies
    Given as edições com mise
    When a web, a TUI ou um agente escolhem a versão
    Then todos rodam languages set pelo registro de commands
    And a API serve as linhas e o MCP lista as três tools
```

#### AC-006 — Plano de instalação

**Cobre**: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001

```gherkin
@US-001 @FR-006 @NFR-001 @AC-006
Feature: install

  Scenario: plano com a versão escolhida
    Given a escolha line:22 para node
    When a pessoa roda install node --dry-run
    Then o plano instala node@22.x pelo mise
    And o passo avisa que a versão não tem hash fixado
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Toda linguagem da categoria `languages` instalada pelo mise
  aceita `recommended`, `latest`, `line:<linha>` e `exact:<versão>`.
- **FR-002**: A escolha é resolvida pelo `mise ls-remote`, só com versões
  estáveis; o Node.js e o .NET agrupam linhas pela maior, as demais por
  maior.menor.
- **FR-003**: O inventário efetivo aplica a escolha da edição à versão e ao
  check do item; a ficha do item traz a linha da linguagem.
- **FR-004**: O comando `languages` tem `list`, `versions <item>` e
  `set <item> <choice>`; `set` confere a escolha antes de gravar e
  `recommended` apaga a chave.
- **FR-005**: A TUI (tecla `V`), a web (painel Versão), a API e o MCP usam
  o mesmo `languages set`; a tabela de paridade declara a ação.
- **FR-006**: `install` e `update` planejam a versão escolhida e marcam o
  passo sem hash fixado.

#### Não funcionais

- **NFR-001**: Sem escolha, nada muda: o plano, o check e o mise ficam
  iguais aos da versão anterior, sem consulta à rede. **Verificação**:
  `bun test shared/tests/languages.test.ts` e a suíte completa.

#### Erros e casos-limite

- mise ausente ou sem rede: `NETWORK_OR_API` (5), API 503.
- Item que não é linguagem do mise: `NOT_FOUND` (6), API 404.
- `settings.json` ilegível: a lista mostra `recommended` em todas.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- `shared/commands/inventory.ts` monta o plano de `install` e `update`.
- `shared/parity.ts` declara as ações que a web pode pedir em
  `POST /api/v1/operations`.

#### Arquitetura e módulos

- `shared/languages.ts`: política, resolução e inventário efetivo.
- `shared/commands/languages.ts`: o comando.
- `shared/service/api/routes/modules.ts`: as rotas.
- `shared/mcp/tools.ts`: as tools.
- `shared/tui/screens.ts` e `shared/tui/i18n.ts`: tecla `V` e seleção.
- `web/src/modules/inventory/LanguageVersion.tsx`: painel da web.

#### Migrations

- Não aplicável.

#### Models

- Sem banco: chave `languages` em `settings.json`.

#### Controllers e casos de uso

- `languages set` grava; `install` e `update` resolvem a escolha.

#### Views e experiência

- Tela do item da TUI e página do item da web.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- A web roda `languages set` pelo diálogo de operação existente.

#### Estrutura de arquivos

```text
specs/<estado>/0077-language-version-choice/spec.md
shared/languages.ts
shared/commands/languages.ts
shared/commands/inventory.ts
shared/item-info.ts
shared/parity.ts
shared/mcp/tools.ts
shared/service/api/routes/modules.ts
shared/tui/screens.ts
shared/tui/i18n.ts
web/src/modules/inventory/LanguageVersion.tsx
shared/tests/languages.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Escolha de versão | `languages.<edição>.<item>` | texto `latest`, `line:<v>` ou `exact:<v>`; ausente = `recommended` | Item do inventário |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Escolha | recommended | `languages set <item> <choice>` | latest, linha ou exata | conferida no mise antes de gravar |
| Escolha | linha ou exata | `languages set <item> recommended` | recommended | chave apagada |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim.

#### Stack e convenções de interface

- TUI OpenTUI do SetupVibe; web React com os componentes de
  `web/src/components`.

#### Telas e responsabilidades

- Tela do item (TUI) e página `/inventory/<id>` (web): mostrar a escolha e
  trocá-la.

#### Fluxo de informação e navegação

- `V` ou **Escolher versão** carregam as linhas, a pessoa escolhe e aplica;
  o resultado diz o `install` ou o `update` seguinte.

#### Menus e navegação principal

- Não há menu novo: a ação fica na tela do item, alcançada pelo menu Inventário da TUI (item → `V`) e pela rota `/inventory/<id>` da web (painel Versão → Escolher versão → Aplicar).

#### Formulários e ações

- Seleção da escolha e ação **Aplicar** (`languages set`).

#### Composição e disposição

- Web: painel no topo da coluna lateral; TUI: linha na ficha e lista de
  escolha no lugar das teclas.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Página do item | LanguageVersion | escolha e aplicação | `web/src/modules/inventory/LanguageVersion.tsx` | Panel e OperationDialog | projeto | reuso |

#### Estados e acessibilidade

- Carregando, erro do mise, aviso sem hash fixado; seleção por teclado.

#### Contrato CRUD

- **Operações**: consultar, editar
- As telas incluídas usam o mesmo `PageHeader` reutilizável da página do item, com variações por props.
- **consultar**: a tela `/inventory/:id` mostra o detalhe da escolha no painel Versão, e a ficha da TUI mostra a mesma linha — Tarefa: T003
- **editar**: o botão **Escolher versão** abre a seleção e a ação **Aplicar** altera a escolha pelo diálogo de operação; na TUI, a tecla `V` — Tarefa: T003
- Listar, criar e apagar não se aplicam: a lista vem por `languages list`, e `recommended` apaga a chave.

#### Revisão visual durante o desenvolvimento

- Conferir bordas, espaçamentos, margens, padding e tipografia do painel Versão contra os `Panel` vizinhos da coluna lateral e da linha da ficha da TUI, nos quadros e capturas regenerados por `bun run screenshots`.

#### APIs expostas

- `GET /api/v1/languages`, `GET /api/v1/languages/:id`; operação
  `languages set` em `POST /api/v1/operations`.

#### APIs externas utilizadas

- Índice de versões do mise.

#### Documentação das APIs consultadas

- Capítulo 12 do guia.

#### Eventos e outros contratos

- Tools MCP `languages`, `language_versions`, `language_set`.

### 11. Estratégia TDD

- **Unidade**: `shared/tests/languages.test.ts` (18 casos), com o mise
  trocado por uma resposta falsa.
- **Integração/contrato**: paridade, rotas, catálogo MCP e manuais.
- **BDD/aceite**: AC-001 a AC-006 na seção 6.
- **Runner TDD**: `bun test`.
- **E2E**: Não aplicável.
- **Verificação manual**: `languages list` e `languages versions node` nesta
  máquina.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | formas da escolha | HEAD 5ee6b0e: módulo `../languages` ausente, 0 pass, 1 fail | 18 pass, 0 fail | `bun test` completo |
| US-001, FR-002, NFR-001, AC-002 | AC-002 | resolução com mise falso | mesmo RED | 18 pass | `bun test` completo |
| US-001, FR-003, FR-006, NFR-001, AC-003 | AC-003 | inventário efetivo e ficha | mesmo RED | 18 pass | `item-info.test.ts` |
| US-001, FR-004, NFR-001, AC-004 | AC-004 | comando set, list, versions | mesmo RED | 18 pass | `docs:coverage` 100% |
| US-001, FR-005, NFR-001, AC-005 | AC-005 | paridade, rotas e catálogo | mesmo RED | 18 pass | `mcp-tools.test.ts`, web |
| US-001, FR-006, NFR-001, AC-006 | AC-006 | plano do install | mesmo RED | 18 pass | `bun test` completo |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-004 | Unidade | `shared/tests/languages.test.ts` | Passed |
| FR-002 | AC-001, AC-002, AC-004 | Unidade | `shared/tests/languages.test.ts` | Passed |
| FR-003 | AC-001, AC-003, AC-006 | Unidade | `shared/tests/languages.test.ts` | Passed |
| FR-004 | AC-001, AC-004, AC-005 | Unidade | `shared/tests/languages.test.ts` | Passed |
| FR-005 | AC-004, AC-005, AC-006 | Contrato | `shared/tests/languages.test.ts` | Passed |
| FR-006 | AC-003, AC-005, AC-006 | Unidade | `shared/tests/languages.test.ts` | Passed |
| NFR-001 | AC-001 a AC-006 | Regressão | `bun test` | Passed |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `specsfy gate spec 0077`
- **Achados**: Contrato CRUD ajustado para consultar e editar; sem erros.

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `specsfy gate tasks 0077`
- **Achados**: itens VISUAL de T003 e T005 completados; sem erros.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `specsfy gate trace 0077` e `specsfy gate acceptance 0077`
- **Achados**: `bun test` com 1765 pass; as falhas restantes são do preflight de disco (código 14) e falham igual no HEAD 5ee6b0e. `docs:coverage` em 100%.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Cada tarefa possui exatamente este checklist, atualizado durante a execução:

```markdown
  - [ ] **PREP**: Confirmar escopo, IDs, dependências e baseline.
  - [ ] **EXECUTE**: Produzir a entrega no caminho declarado.
  - [ ] **VERIFY**: Executar a verificação focal adequada.
  - [ ] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema; se não houver interface, registrar `Não aplicável` e o motivo.
  - [ ] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11–13.
  - [ ] **IMPROVE**: Registrar melhoria aplicada ou ausência justificada.
```

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar dos AC-001 a AC-006 os casos Bun Test em shared/tests/languages.test.ts — Refs: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: none
  - [x] **PREP**: Lido o harness de `bundle-cli.test.ts`.
  - [x] **EXECUTE**: 18 casos com marcadores `SPECSFY: SPEC-0077`.
  - [x] **VERIFY**: RED contra o HEAD 5ee6b0e: módulo ausente.
  - [x] **VISUAL**: Não aplicável: só teste.
  - [x] **EVIDENCE**: Seção 11.
  - [x] **IMPROVE**: O mise falso registra as consultas e prova que `recommended` não usa a rede.

#### Fase 2 — US-001

- [x] T002 [CODE] [US-001] Implementar política e comando em shared/languages.ts, shared/commands/languages.ts, shared/commands/inventory.ts e shared/item-info.ts — Refs: US-001, FR-001, FR-002, FR-003, FR-004, FR-006, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-006 — Depends: T001
  - [x] **PREP**: Lida a via de instalação do mise da spec 0061.
  - [x] **EXECUTE**: Inventário efetivo, comando e plano com a escolha.
  - [x] **VERIFY**: `bun test shared/tests/languages.test.ts`.
  - [x] **VISUAL**: Não aplicável: sem tela.
  - [x] **EVIDENCE**: Seções 11 e 12.
  - [x] **IMPROVE**: `languageRows` tolera `settings.json` ilegível.
  <!-- specsfy:evidence {"task":"T002","refs":["US-001","FR-001","FR-002","FR-003","FR-004","FR-006","NFR-001","AC-001","AC-002","AC-003","AC-004","AC-006"],"files":["shared/languages.ts","shared/commands/languages.ts","shared/commands/inventory.ts","shared/item-info.ts"],"commands":[{"run":"bun test shared/tests/languages.test.ts","exit":0}]} -->

- [x] T003 [CODE] [US-001] Ligar API, MCP, paridade, a tela de detalhe para consultar a escolha e o botão e a ação de editar a versão (TUI e web) em shared/service/api/routes/modules.ts, shared/mcp/tools.ts, shared/parity.ts, shared/tui/screens.ts e web/src/modules/inventory/LanguageVersion.tsx — Refs: US-001, FR-005, NFR-001, AC-005 — Depends: T002
  - [x] **PREP**: Lida a tabela de paridade e o diálogo de operação.
  - [x] **EXECUTE**: Rotas, tools, ação `V`, painel Versão e textos pt/en.
  - [x] **VERIFY**: `bun run typecheck` e `bun test`.
  - [x] **VISUAL**: Conferidos bordas, espaçamentos, margens, padding e tipografia do painel Versão contra os `Panel` vizinhos e da linha da ficha da TUI, nos quadros e capturas regenerados.
  - [x] **EVIDENCE**: Seção 12.
  - [x] **IMPROVE**: A TUI e a web chamam o mesmo command registrado.
  <!-- specsfy:evidence {"task":"T003","refs":["US-001","FR-005","NFR-001","AC-005"],"files":["shared/service/api/routes/modules.ts","shared/mcp/tools.ts","shared/parity.ts","shared/tui/screens.ts","web/src/modules/inventory/LanguageVersion.tsx"],"commands":[{"run":"bun test shared/tests/languages.test.ts","exit":0}]} -->

- [x] T004 [DOC] [US-001] Documentar o comando nos cli.md e mcp.md das edições, em docs/comandos.md e em docs/user/12-servico-web-api-e-mcp.md — Refs: US-001, FR-004, FR-005, NFR-001, AC-004, AC-005 — Depends: T003
  - [x] **PREP**: Seções de `bundle` como modelo.
  - [x] **EXECUTE**: Manuais pt-BR e en de cinco edições, mapa e capítulo 12.
  - [x] **VERIFY**: `bun run docs:coverage` em 100%.
  - [x] **VISUAL**: Não aplicável: texto.
  - [x] **EVIDENCE**: Seção 13.
  - [x] **IMPROVE**: Exemplos com `jq` para achar escolhas sem hash fixado.

#### Fase final — Qualidade

- [x] T005 [TEST] [US-001] Rodar a regressão de shared/tests/languages.test.ts com bun test completo e docs:coverage — Refs: US-001, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: T004
  - [x] **PREP**: Snapshots e registros da web atualizados pela rota nova.
  - [x] **EXECUTE**: `bun test`, `bun run typecheck`, `bun run docs:coverage`.
  - [x] **VERIFY**: Só falhas do preflight de disco (código 14), que falham igual no HEAD.
  - [x] **VISUAL**: 5 capturas regeneradas por `bun run screenshots`, conferindo bordas, espaçamentos, margens, padding e tipografia contra as anteriores.
  - [x] **EVIDENCE**: Seção 13.
  - [x] **IMPROVE**: Sem melhoria pendente.

### 15. Ordem de execução

- Caminho crítico: T001 → T002 → T003 → T004 → T005.
- Tarefas paralelas: nenhuma.
- Estratégia de MVP: US-001 completa.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- mise instalado pelo SetupVibe e acesso ao índice de versões.

#### Riscos

- Versão fora da fixada pode falhar na compilação de extensões; o plano
  avisa a ausência de hash fixado.

#### Suposições

- Quem escolhe outra versão aceita a versão sem teste do SetupVibe.

### 17. Decisões

- **DEC-001**: Escolha por edição em `settings.json`; Windows fora.
  Decisão do orquestrador em 2026-12-14 (pedido do Luiz: zerar pendências).
- **DEC-002**: `languages set` não instala; a instalação segue pelo
  `install` ou `update`, com plano e confirmação.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
