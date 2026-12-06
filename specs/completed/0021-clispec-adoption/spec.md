# Especificação integrada: Adoção do CLISPEC.md e das specs do Termfy

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0021 |
| Slug | 0021-clispec-adoption |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-06T19:32:50.881Z |
| Effort rationale | Retroativo: CLISPEC.md e skills do Termfy, sem código; 3 cenários em testes de documentação, com AC-003 medido no commit 1b65997 por mudança alheia no worktree. |
| ClickUp Task | <https://app.clickup.com/t/17tr6jhf0bc> |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é documentação de processo: `CLISPEC.md`, specs retroativas e as skills do Termfy, sem mudança de código. |
| Spec retroativa | Sim. Converte `specs/0021-clispec-adoption.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe 2 chegou à `v2.0.0-dev.40` sem `CLISPEC.md` e sem specs: a
especificação vivia num documento do ClickUp e nas tarefas numeradas da lista,
fora do repositório.

#### Resultado desejado

Quem abre o repositório encontra no `CLISPEC.md` os públicos, os limites e as
tabelas de commands, screens, MCP e settings, iguais ao que o binário imprime,
e em `specs/` o que cada entrega fez.

#### Métricas de sucesso

- Cada command de `setupvibe <edição> --opencli` tem linha na tabela Commands
  do `CLISPEC.md`, sem linha a mais.
- As tools, resources e prompts de `mcp --list` e as keys de `config schema`
  são os mesmos das tabelas MCP e Settings.
- Os testes de `shared/tests/docs-cli-reference.test.ts`,
  `shared/tests/docs-mcp-reference.test.ts` e `shared/tests/docs-reference.test.ts`
  passam com 0 falhas no commit `1b65997`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0021 entregou → as skills `termfy-clispec` e
  `termfy-spec` em `.agents/skills/`, o `CLISPEC.md` com Purpose, Audiences,
  Out of scope e a Surface lida do código, as specs retroativas 0001 a 0020,
  specs abertas para a issue #68 e os pull requests #65 e #67, e a regra de
  spec antes do código em `AGENTS.md`, `V2.md`, `CONTRIBUTING.md` e na skill
  `setupvibe-v2-dev`; entregue em `v2.0.0-dev.41` (`CHANGELOG.md`).
- **R-002**: a tabela Commands hoje → o script de conferência do lote c
  compara as linhas da tabela, inclusive as agrupadas, com o `--opencli` das
  sete edições: nenhum command só no código e nenhum só no `CLISPEC.md`. As
  quatro edições e os 53 commands da época foram ampliados para sete edições
  pelas specs 0023 e 0026.
- **R-003**: MCP e settings hoje → `mcp --list` da `remote` mostra 23 tools,
  6 resources e 1 prompt, e o da `linux` 20, 6 e 1, iguais à tabela MCP;
  `config schema` no commit `1b65997` mostra as 9 keys da tabela Settings
  (`output.format`, `output.colors`, `tui.initialTab`, `tui.language`,
  `tui.icons`, `tui.mouse`, `shell.agentAliases`, `tui.theme`,
  `telemetry.enabled`).
- **R-004**: o worktree de 2026-12-06 → `shared/core/config/settings.ts` tem
  uma mudança não commitada de outro trabalho, que acrescenta
  `service.directories`, `service.host` e `service.port`; com ela,
  `config schema` mostra 12 keys e os dois casos de settings de
  `shared/tests/docs-reference.test.ts` falham até os manuais e o
  `CLISPEC.md` serem atualizados. Por isso a evidência de AC-003 roda numa
  cópia do commit `1b65997` (`git archive HEAD`).
- **R-005**: o índice `## Specs` do `CLISPEC.md` → tem 26 linhas para 27
  arquivos `specs/NNNN-*.md`; falta a 0027. É divergência aberta de hoje. O
  registro das specs passou ao Specsfy na spec 0028, que substitui o índice
  como fonte do progresso.

#### Fontes e contexto consultados

- `specs/0021-clispec-adoption.md`, `CHANGELOG.md`, `CLISPEC.md`, `V2.md` e
  `AGENTS.md`.
- Código: `shared/core/cli/opencli.ts`, `shared/core/config/settings.ts`,
  `shared/core/mcp/`.
- Testes: `shared/tests/docs-cli-reference.test.ts`,
  `shared/tests/docs-mcp-reference.test.ts`, `shared/tests/docs-reference.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e a receita de conversão retroativa do
  piloto da spec 0001.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: o teste antigo de "uma linha por arquivo de `specs/` no índice" entra
  como aceite? → **A**: não. Ele falha hoje pela 0027 (R-005) e o progresso
  passou ao Specsfy; fica como divergência aberta na seção 16.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- `CLISPEC.md` com Purpose, Audiences, Out of scope e Surface.
- Tabelas Commands, Screens, MCP e Settings iguais ao binário.
- Skills `termfy-clispec` e `termfy-spec` com os links dos agentes.
- Specs retroativas 0001 a 0020 no formato Termfy.

#### Fora de escopo

- Mudança de código: a entrega não alterou o binário.
- A conversão das specs para o Specsfy (spec 0028).
- A paridade das skills entre agentes (spec 0020).

#### Atores

- **Pessoa mantenedora**: consulta o contrato do CLI e o registro das entregas.
- **Agente de código**: lê o `CLISPEC.md` antes de mudar a superfície.

### 4. Princípios e restrições do projeto

- **PR-001**: a ajuda, o OpenCLI, o `CLISPEC.md` e os manuais saem da mesma
  definição do command (`CLISPEC.md`).
- **PR-002**: toda mudança de command, tool, setting ou exit code atualiza os
  manuais no mesmo trabalho (`AGENTS.md`, skill `setupvibe-docs`).

### 5. Histórias de usuário

#### US-001 — Ler a superfície do binário no repositório (P1)

Como pessoa mantenedora ou agente, quero que o `CLISPEC.md` e os manuais
listem os mesmos commands, tools, resources, prompts e settings que o binário
expõe, para conferir a superfície sem rodar cada edição.

**Por que P1**: o contrato é a base de toda spec seguinte.
**Teste independente**: `bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts` passa no commit `1b65997` e o script de conferência dos commands sai com 0.
**Requisitos**: FR-001

### 6. Cenários BDD de aceite

#### AC-001 — Todo command público aparece documentado

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Superfície no repositório

  Scenario: commands
    Given o OpenCLI de cada edição
    When o teste lê o cli.md de cada edição em português e inglês
    Then cada command público aparece documentado e a tabela Commands do CLISPEC.md tem os mesmos nomes
```

#### AC-002 — Toda tool, resource e prompt aparece documentado

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Superfície no repositório

  Scenario: MCP
    Given o servidor MCP de cada edição
    When o teste lê o mcp.md de cada edição em português e inglês
    Then cada tool, resource e prompt aparece documentado e as contagens batem com a tabela MCP do CLISPEC.md
```

#### AC-003 — Toda setting aparece com tipo, padrão e valores

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Superfície no repositório

  Scenario: settings
    Given o schema de configuração
    When o teste lê os manuais de configuração
    Then cada key aparece com tipo, padrão e valores aceitos e as keys batem com a tabela Settings do CLISPEC.md
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve manter no `CLISPEC.md` e nos manuais de cada
  edição os mesmos commands do `--opencli`, as mesmas tools, resources e
  prompts de `mcp --list` e as mesmas keys de `config schema`, com tipo,
  padrão e valores aceitos.

#### Não funcionais

- **NFR-001**: A documentação não diverge do binário: nenhum command, tool ou
  setting só no código ou só na documentação.
  **Verificação**: os testes da seção 12 e o script de conferência dos
  commands.

#### Erros e casos-limite

- Command novo sem linha → o teste de referência do CLI aponta o command.
- Setting nova sem documentação → os casos de settings falham, como no
  worktree de 2026-12-06 (R-004).
- Spec nova sem linha no índice → divergência, como a 0027 (R-005).

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre documentação de CLI no formato do
Termfy; a conversão seguiu as skills `termfy-clispec` e `termfy-spec`.

#### Contexto existente

- Bun 1.4.5 e TypeScript (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `CLISPEC.md`: Purpose, Audiences, Out of scope, Surface, Specs e Notes.
- `.agents/skills/termfy-clispec/` e `.agents/skills/termfy-spec/`.
- Manuais por edição em `docs/`, conferidos pelos testes `docs-*`.

#### Migrations

- Não aplicável: não há banco nem arquivo de estado novo nesta spec.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Não aplicável: sem mudança de código.

#### Views e experiência

- Não aplicável.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0021-clispec-adoption/
  spec.md
CLISPEC.md
.agents/skills/termfy-clispec/  .agents/skills/termfy-spec/
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Linha de Commands | caminho do command | edição, descrição, `data` | igual ao OpenCLI |
| Linha de Settings | key | tipo, padrão, valores | igual ao `config schema` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| `CLISPEC.md` | igual ao binário | command, tool ou setting nova | atualizado no mesmo trabalho | nenhuma divergência |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é documentação.

#### Stack e convenções de interface

- Não aplicável nesta spec.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa lê os arquivos do repositório diretamente.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a leitura direta dos arquivos.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

- Não aplicável: o projeto não usa React.

#### Estados e acessibilidade

- Não aplicável.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera tela.

#### APIs expostas

- Nenhuma nova; a spec documenta `--opencli`, `mcp --list` e `config schema`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `CLISPEC.md` e os manuais de `docs/`.

#### Eventos e outros contratos

- Formato `CLISPEC.md` do Termfy.

### 11. Estratégia TDD

- **Unidade**: não aplicável.
- **Integração/contrato**: os testes `docs-*` comparam o binário com os
  manuais; o script de conferência compara o `--opencli` com a tabela
  Commands.
- **BDD/aceite**: os cenários AC-001 a AC-003 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável nesta spec.
- **Verificação manual**: as contagens de MCP e settings de R-003, rodadas em
  2026-12-06.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/docs-cli-reference.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-cli-reference.test.ts -t "documents every public command"`: 14 pass | T005 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/docs-mcp-reference.test.ts` | Não observado (retroativo) | `bun test shared/tests/docs-mcp-reference.test.ts -t "documents every tool, resource and prompt"`: 14 pass | T005 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/docs-reference.test.ts` | Não observado (retroativo) | Na cópia do commit `1b65997`: `bun test shared/tests/docs-reference.test.ts -t "every settings key appears\|every settings type, default"`: 2 pass; no worktree, 2 fail pela mudança de R-004 | T005 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Documentação | `shared/tests/docs-cli-reference.test.ts` | Passed: 14 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Documentação | `shared/tests/docs-mcp-reference.test.ts` | Passed: 14 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Documentação | `shared/tests/docs-reference.test.ts` | Passed: 2 pass, 0 fail no commit `1b65997` (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0021` (antes com `--allow-draft`) e `specsfy gate findings 0021`
- **Achados**: nenhum erro; US 1, FR 1, NFR 1, AC 3, DEC 3; cada US, FR e NFR com três AC; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0021` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 5 tarefas, 3 TDD, 1 CODE, 1 regressão; 6 de 6 IDs cobertos. As 3 tarefas TDD fecharam com GREEN rodado em 2026-12-06 (T003 na cópia do commit 1b65997) e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0021`, `specsfy gate acceptance 0021`, `specsfy gate evidence 0021 --delivery` e `specsfy verify --spec 0021`
- **Achados**:
  - `gate trace`: aprovado, 6 de 6 IDs cobertos em 3 arquivos de teste, com 4 linhas de marcador `// SPECSFY: SPEC-0021 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 3 de 3 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T004 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Atualização de 2026-12-06: a spec 0028 trocou o `CLISPEC.md` e as skills `termfy-clispec` e `termfy-spec` pelo Specsfy e removeu os três arquivos. A evidência da T004 passou a apontar para a spec 0028, que registra a troca, e para `legacy/ARCHITECTURE.md`. Os arquivos entregues pela T004 seguem no commit `1b65997` (`v2.0.0-dev.49`).
  - Regressão (T005): `bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts`: 49 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0021`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. A tarefa `[CODE]` registra a
documentação entregue em `v2.0.0-dev.41`, conferida em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/docs-cli-reference.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "${id} cli.md documents every public command (${doc.language})", gerado para as sete edições nos dois idiomas.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 14 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O arquivo também é declarado pelas specs 0020 e 0025; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/docs-mcp-reference.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "${edition.id} mcp.md documents every tool, resource and prompt (${doc.language})", gerado para as sete edições nos dois idiomas.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 14 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre as sete edições.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/docs-reference.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "every settings key appears in the configuration manuals" e "every settings type, default and accepted value is documented".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN na cópia do commit `1b65997`: 2 pass, 0 fail; no worktree, 2 fail pela mudança não commitada de R-004.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: A falha no worktree mostra o teste cumprindo o papel; ver a seção 16.

#### Fase 2 — US-001 Ler a superfície do binário no repositório (P1)

**Objetivo**: `CLISPEC.md` e skills do Termfy.
**Teste independente**: os testes de T001 a T003 e o script de conferência dos commands.

- [x] T004 [CODE] [US-001] Escrever o CLISPEC.md e trazer as skills para .agents/skills/termfy-clispec/ e .agents/skills/termfy-spec/ — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001 a T003 e a documentação entregue em `v2.0.0-dev.41`.
  - [x] **EXECUTE**: Documentação existente: `CLISPEC.md` com Purpose, Audiences, Out of scope, Surface, Specs e Notes, e as duas skills do Termfy com os links dos agentes.
  - [x] **VERIFY**: Script de conferência dos commands: nenhum command só no código ou só no `CLISPEC.md`; `mcp --list` da `remote` 23, 6 e 1 e da `linux` 20, 6 e 1, iguais à tabela; 9 keys de `config schema` no commit `1b65997`, iguais à tabela; testes de T001 a T003 verdes no commit `1b65997`.
  - [x] **VISUAL**: Não aplicável: documentação sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: O índice `## Specs` não tem a 0027 (R-005); ver a seção 16.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["specs/completed/0028-specsfy-adoption-tui-web-parity/spec.md","legacy/ARCHITECTURE.md"],"commands":[{"run":"bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts -t \"documents every public command|documents every tool, resource and prompt\"","exit":0},{"run":"git archive 1b65997 | tar -x -C /tmp/claude-1001/s/613898352429/scratchpad/retro-c/head && cd /tmp/claude-1001/s/613898352429/scratchpad/retro-c/head && bun test shared/tests/docs-cli-reference.test.ts shared/tests/docs-mcp-reference.test.ts shared/tests/docs-reference.test.ts","exit":0},{"run":"node /tmp/claude-1001/s/613898352429/scratchpad/retro-c/clispec-check.mjs . --commands","exit":0}]} -->

#### Fase final — Qualidade

- [x] T005 [TEST] Executar a regressão de shared/tests/docs-cli-reference.test.ts, shared/tests/docs-mcp-reference.test.ts e shared/tests/docs-reference.test.ts — Refs: US-001, FR-001, NFR-001 — Depends: T004
  - [x] **PREP**: Identificar as suítes da spec, a conferência do `CLISPEC.md` e os gates do Ato III.
  - [x] **EXECUTE**: Rodar as três suítes, a conferência e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T003 → T004 → T005.
- Tarefas paralelas: T001 a T003 são independentes.
- Estratégia de MVP: a tabela Commands, base das specs seguintes.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- O binário das sete edições para `--opencli`, `mcp --list` e `config schema`.

#### Riscos

- O índice `## Specs` do `CLISPEC.md` não tem a 0027 (R-005) → divergência
  aberta; a correção é do `CLISPEC.md`, fora deste lote, ou o índice passa a
  apontar para o Specsfy (spec 0028).
- A mudança não commitada de `shared/core/config/settings.ts` (R-004) faz os
  casos de AC-003 falharem no worktree até os manuais e o `CLISPEC.md`
  ganharem as três keys `service.*`.
- Os marcadores `// SPECSFY: SPEC-0021 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/docs-cli-reference.test.ts` também é declarado pelas specs
  0020 e 0025 → como o `gate trace` conta IDs sem o número da spec,
  marcadores de outra spec nesse arquivo contam para esta.
- O script de conferência dos commands é do lote c, não do repositório; não
  há teste automatizado que compare o `CLISPEC.md` com o `--opencli`.

#### Suposições

- O `CLISPEC.md` e os manuais do commit `1b65997` são o estado aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o estado atual da
  documentação e dos testes, sem RED inventado — a alternativa de copiar o
  texto antigo deixaria a spec falsa.
- **DEC-002**: as specs retroativas no formato Termfy e o índice `## Specs`
  foram substituídos pela spec 0028, que traz o Specsfy — o progresso deixa de
  ser lido no índice.
- **DEC-003**: medir AC-003 numa cópia do commit `1b65997` — o worktree tem
  mudança de outro trabalho em andamento, que este lote não pode alterar.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:32:50.881Z: 1 → 3. Retroativo: CLISPEC.md e skills do Termfy, sem código; 3 cenários em testes de documentação, com AC-003 medido no commit 1b65997 por mudança alheia no worktree.
