# Especificação integrada: Instalação do mise estável na CI da v2

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0024 |
| Slug | 0024-mise-install-ci |
| Status | Complete |
| Effort | 2 |
| Effort updated at | 2026-12-06T19:13:50.241Z |
| Effort rationale | Retroativo: hashes embutidos do mise, lista da versão e repetição de download; 3 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é a conferência do binário do mise no `init` e o diagnóstico do teste em contêiner. |
| Spec retroativa | Sim. Converte `specs/0024-mise-install-ci.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A instalação do mise falhava de forma intermitente na CI da `v2`: a
conferência do binário dependia de baixar a lista de checksums da release a
cada execução, e uma falha de rede derrubava o passo. Uma execução anterior
perdeu o detalhe da falha porque o stderr ficou só no contêiner descartado.

#### Resultado desejado

O `init` confere o binário do mise 2026.11.6 contra os seis SHA-256 oficiais
embutidos em `shared/install/mise-sha256.json`, um por alvo. Para uma versão
sem hash embutido, a conferência usa a `SHASUMS256.txt` da própria versão. Os
downloads repetem falhas transitórias, e o teste em contêiner imprime o stderr
do passo que falha.

#### Métricas de sucesso

- Os seis alvos (Linux, macOS e Windows, x64 e arm64) têm hash embutido.
- `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts` passa com 0 falhas.
- Nenhum binário do mise é gravado sem conferência do digest.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0024 entregou → seis hashes do mise
  2026.11.6, conferência pela lista da versão quando falta o hash e stderr do
  passo que falha em `scripts/container-test.ts`; entregue em
  `v2.0.0-dev.43`, por merge do pull request #67 (`CHANGELOG.md`).
- **R-002**: os seis hashes embutidos foram conferidos contra a
  `SHASUMS256.txt` oficial da release v2026.11.6 do mise em 2026-12-05 (nota
  da spec antiga).
- **R-003**: o stderr do teste em contêiner → `sh()` em
  `scripts/container-test.ts` escreve stdout e stderr quando o command falha.
  Não há teste automatizado desse comportamento, e o brief da conversão
  proíbe compilar o binário para rodar o contêiner; o item fica registrado
  sem evidência automatizada (seção 16).

#### Fontes e contexto consultados

- `specs/0024-mise-install-ci.md`, `CHANGELOG.md` e `V2.md`.
- Código: `shared/install/methods.ts`, `shared/install/mise-sha256.json`,
  `scripts/container-test.ts`.
- Testes: `shared/tests/init-security.test.ts`,
  `shared/tests/edition-install-methods.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o atual, conferido no código e nos testes em 2026-12-06.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Seis hashes oficiais do mise 2026.11.6 em `shared/install/mise-sha256.json`.
- Conferência pela `SHASUMS256.txt` da versão quando o hash não está embutido.
- Download com repetição (`fetchWithRetries`).
- Stderr do passo que falha no teste de contêiner (sem teste automatizado; ver R-003).

#### Fora de escopo

- O item `mise` e o método de instalação em si (spec 0015).
- A matriz da CI e os contêineres (spec 0006).

#### Atores

- **Pessoa usuária**: roda `init` e recebe um mise conferido.
- **CI**: roda o teste de instalação em contêiner e lê o diagnóstico.

### 4. Princípios e restrições do projeto

- **PR-001**: todo binário baixado é conferido por digest antes de ser
  gravado (`CLISPEC.md`).
- **PR-002**: toda URL do SetupVibe aponta para a branch `v2` (`V2.md`).

### 5. Histórias de usuário

#### US-001 — Receber um mise conferido sem depender da rede (P1)

Como pessoa usuária ou CI, quero que o `init` confira o binário do mise pelo
hash embutido da versão fixada e, quando ele faltar, pela lista da própria
versão, com repetição nas falhas de rede, para que a instalação não falhe de
forma intermitente nem grave um binário adulterado.

**Por que P1**: a falha intermitente derrubava a CI da `v2`.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts` passa.
**Requisitos**: FR-001

### 6. Cenários BDD de aceite

#### AC-001 — A versão fixada tem hash embutido nos seis alvos

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Conferência do mise

  Scenario: versão do inventário
    Given o item mise na versão 2026.11.6
    When o SetupVibe monta o passo para Debian, macOS e Windows em x64 e arm64
    Then o passo confere o binário com um SHA-256 embutido e o nome do asset segue a release
```

#### AC-002 — Versão sem hash embutido usa a lista da própria release

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Conferência do mise

  Scenario: outra versão
    Given uma versão do mise sem hash embutido
    When o SetupVibe baixa o binário
    Then confere com a SHASUMS256.txt da versão, recusa quando o binário não está na lista e só grava com o digest certo
```

#### AC-003 — Falha de rede é repetida e erro definitivo para

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Conferência do mise

  Scenario: download instável
    Given um servidor que falha no transporte, responde 503, 404 ou 502
    When o SetupVibe baixa o binário ou a lista
    Then repete o transporte e o 503 até o conteúdo, para no 404 e mantém o status 502 depois da última tentativa
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O passo do mise deve conferir o binário com o SHA-256 embutido
  em `shared/install/mise-sha256.json` para a versão e o alvo; sem hash
  embutido, deve conferir pela `SHASUMS256.txt` da versão; downloads do
  binário e da lista devem usar `fetchWithRetries`.

#### Não funcionais

- **NFR-001**: Nenhum binário do mise é gravado sem digest conferido, e falha
  transitória de rede não derruba o passo. **Verificação**: casos de AC-001,
  AC-002 e AC-003.

#### Erros e casos-limite

- Binário ausente da lista da versão → erro `<asset> is not in <lista>`, nada gravado.
- HTTP 404 → para na primeira tentativa.
- HTTP 502 depois da última tentativa → erro com o status.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre o método de instalação do SetupVibe.

#### Contexto existente

- Bun 1.4.5 e TypeScript (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `shared/install/methods.ts`: `miseAsset`, `miseSteps`, `downloadVerified` e
  `fetchWithRetries`.
- `shared/install/mise-sha256.json`: os seis hashes, com a versão no nome.
- `scripts/container-test.ts`: `sh()` escreve stdout e stderr na falha.

#### Migrations

- Não aplicável: não há banco.

#### Models

- Mapa `nome do asset → SHA-256` em `shared/install/mise-sha256.json`.

#### Controllers e casos de uso

- Passo `mise` do plano do `init` e do `install`.

#### Views e experiência

- Descrição do passo: `verify it with <hash> and write <destino>`.

#### Queries e repositórios

- Leitura do JSON embutido e da `SHASUMS256.txt` remota.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0024-mise-install-ci/
  spec.md
shared/install/methods.ts  shared/install/mise-sha256.json  scripts/container-test.ts
shared/tests/init-security.test.ts  shared/tests/edition-install-methods.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Hash embutido | nome do asset com a versão | SHA-256 de 64 dígitos hexadecimais | um por alvo da versão fixada |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Binário do mise | baixado | digest confere | gravado com modo 755 | digest diferente não grava |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é um passo do plano do `init`.

#### Stack e convenções de interface

- Não aplicável.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: o passo roda dentro de `setupvibe <edição> init`.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a linha de comando.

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

- Nenhuma mudança de superfície.

#### APIs externas utilizadas

- Releases do mise no GitHub: o asset e a `SHASUMS256.txt` da versão.

#### Documentação das APIs consultadas

- `shared/install/methods.ts`.

#### Eventos e outros contratos

- Nenhum.

### 11. Estratégia TDD

- **Unidade**: hashes dos seis alvos, nome do asset, lista da versão e repetição.
- **Integração/contrato**: download simulado com transporte falso.
- **BDD/aceite**: os cenários AC-001 a AC-003 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: o contêiner Debian 13 da época, não refeito nesta conversão.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "tem SHA-256 local nos seis alvos\|mise asset names match the release"`: 2 pass, 0 fail | T005 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/init-security.test.ts`, `shared/tests/edition-install-methods.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts -t "uma versão sem hash local usa a lista\|mise without an embedded hash needs the binary name"`: 2 pass, 0 fail | T005 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/edition-install-methods.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-install-methods.test.ts -t "the download retries a transport error\|HTTP 404 ends at once"`: 2 pass, 0 fail | T005 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Unidade | `shared/tests/init-security.test.ts`, `shared/tests/edition-install-methods.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Unidade | `shared/tests/edition-install-methods.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0024` (antes com `--allow-draft`) e `specsfy gate findings 0024`
- **Achados**: nenhum erro; US 1, FR 1, NFR 1, AC 3, DEC 2; cada US, FR e NFR com três AC ou mais; `gate findings` sem finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0024` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 5 tarefas, 3 TDD, 1 CODE, 1 regressão; 6 de 6 IDs cobertos. As 3 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0024`, `specsfy gate acceptance 0024`, `specsfy gate evidence 0024 --delivery` e `specsfy verify --spec 0024`
- **Achados**:
  - `gate trace`: aprovado, 6 de 6 IDs cobertos em 2 arquivos de teste, com 6 linhas de marcador `// SPECSFY: SPEC-0024 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 3 de 3 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T004 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T005): `bun test shared/tests/edition-install-methods.test.ts shared/tests/init-security.test.ts`: 92 pass, 1 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0024`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. A tarefa `[CODE]` registra o código
entregue em `v2.0.0-dev.43`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/init-security.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "a versão do inventário tem SHA-256 local nos seis alvos" e "mise asset names match the release".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os seis alvos.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/init-security.test.ts e shared/tests/edition-install-methods.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "uma versão sem hash local usa a lista da própria release" e "mise without an embedded hash needs the binary name and digest in the release list".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem a lista e a recusa.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/edition-install-methods.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the download retries a transport error and HTTP 503 before returning the content" e "HTTP 404 ends at once and HTTP 502 keeps the status after the last attempt".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O stderr do teste em contêiner segue sem teste automatizado; registrado na seção 16.

#### Fase 2 — US-001 Receber um mise conferido sem depender da rede (P1)

**Objetivo**: hashes embutidos, lista da versão e repetição.
**Teste independente**: `bun test shared/tests/edition-install-methods.test.ts`: 30 pass, 0 fail.

- [x] T004 [CODE] [US-001] Implementar a conferência do mise em shared/install/methods.ts com os hashes de shared/install/mise-sha256.json — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.43`.
  - [x] **EXECUTE**: Código existente: `miseAsset`, `miseSteps`, `downloadVerified`, `fetchWithRetries` e o JSON dos seis hashes; `sh()` em `scripts/container-test.ts`.
  - [x] **VERIFY**: `bun test shared/tests/init-security.test.ts`: 62 pass, 1 skip, 0 fail; `bun test shared/tests/edition-install-methods.test.ts`: 30 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: passo de instalação sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/install/methods.ts","shared/install/mise-sha256.json","scripts/container-test.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts","exit":0},{"run":"bun test shared/tests/edition-install-methods.test.ts","exit":0}]} -->

**Checkpoint**: o passo `mise` do Debian x64 descreve `verify it with <hash> and write`.

#### Fase final — Qualidade

- [x] T005 [TEST] Executar a regressão de shared/tests/init-security.test.ts e shared/tests/edition-install-methods.test.ts — Refs: US-001, FR-001, NFR-001 — Depends: T004
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/init-security.test.ts shared/tests/edition-install-methods.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T003 → T004 → T005.
- Tarefas paralelas: T001 a T003 são independentes.
- Estratégia de MVP: a própria US-001.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Releases do mise no GitHub com a `SHASUMS256.txt` de cada versão.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0024 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/init-security.test.ts` também prova a spec 0022 → os IDs
  `AC-001` a `AC-003` se repetem; o marcador leva o número da spec.
- O stderr do passo que falha em `scripts/container-test.ts` não tem teste
  automatizado nem foi exercitado nesta conversão; a matriz verde do pull
  request #67 em 2026-12-01 é a comprovação da época.
- Trocar a versão do mise no inventário sem atualizar o JSON faz o passo cair
  na lista remota, com dependência de rede.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado nem evidência do contêiner refeita.
- **DEC-002**: os hashes ficam num JSON com a versão no nome de cada entrada,
  para que uma versão nova sem hash caia na lista da própria release.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:13:50.241Z: 1 → 2. Retroativo: hashes embutidos do mise, lista da versão e repetição de download; 3 cenários conferidos em testes existentes.
