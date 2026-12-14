# Especificação integrada: Detecção do LMDE (Linux Mint Debian Edition) como derivado Debian

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0065 |
| Slug | 0065-lmde-debian-detection |
| Status | Complete |
| Effort | 2 |
| Effort updated at | 2026-12-14 |
| Effort rationale | Funções puras em `shared/system/detect.ts`, testes com o `/etc/os-release` real do LMDE 5, 6 e 7 e uma linha nos manuais de sistemas suportados. |
| ClickUp Task | 17tr6jhhyfw |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A TUI, a web e o `doctor` mostram o nome já calculado pela detecção, sem tela nova. |
| Atualizada em | 2026-12-14 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

No LMDE (Linux Mint Debian Edition), `/etc/os-release` traz `ID=linuxmint`
sem `UBUNTU_CODENAME`, com `ID_LIKE=debian` e `DEBIAN_CODENAME` (`bookworm`
no LMDE 6, `trixie` no LMDE 7). A detecção classificava todo `ID=linuxmint`
como Mint baseado em Ubuntu: os repositórios APT (Docker, Tailscale e os
demais) apontavam para o Ubuntu com um codinome inexistente, e a mínima do
Mint (22) recusava o LMDE 6 e o 7.

Origem: [PR #48](https://github.com/promovaweb/setupvibe/pull/48), de
`ednildo-ferreira`, contra a `main` (v1). A outra parte do PR (binário `trip`
do item `trippy`) já está resolvida na v2: `linux/inventory.json` verifica
`trip --version`.

#### Resultado desejado

A detecção reconhece o LMDE como derivado Debian: sistema `debian`,
repositórios do Debian do codinome base e a versão mínima do Debian, com o
nome "LMDE 7 (Debian trixie)" na TUI, na web e no `doctor`. O Mint baseado em
Ubuntu, o Debian, o Ubuntu e o Zorin seguem iguais.

#### Métricas de sucesso

- `distroInfoFromOsRelease` devolve `{ distro: "debian", codename: "trixie" }`
  para o LMDE 7.
- LMDE 6 e 7 passam pela mínima do Debian (12); LMDE 5 é recusado.
- Linux Mint 22 continua `{ distro: "ubuntu", codename: "noble" }`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: origem e aplicabilidade do PR #48 → `trippy` já verifica
  `trip --version` em `linux/inventory.json`; a detecção ainda tratava todo
  `linuxmint` como Ubuntu.
- **R-002**: `/etc/os-release` publicado pelo LMDE 5 (elsie/bullseye), 6
  (faye/bookworm) e 7 (gigi/trixie): `ID=linuxmint`, `ID_LIKE=debian`,
  `NAME="LMDE"`, `VERSION_CODENAME` com o nome do Mint e `DEBIAN_CODENAME` com
  o codinome do Debian.

#### Fontes e contexto consultados

- [PR #48](https://github.com/promovaweb/setupvibe/pull/48).
- `shared/system/detect.ts`, `shared/tests/system.test.ts`,
  `linux/inventory.json` e `server/inventory.json`.
- Captura `specs/inbox/processed/2026-12-09-153240-pr-48-lmde-debian-detection.md`.

#### Documentação consultada

- `V2.md`, `DEBIAN.md`, `linux/docs/README.md` e `docs/user/01-instalacao-e-primeiro-uso.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. As fixtures de `/etc/os-release` ficam no teste.

#### Dúvidas respondidas

- **Q**: A parte do `trippy` do PR #48 ainda é necessária na v2? → **A**: Não;
  `linux/inventory.json` já usa `trip --version`.
- **Q**: O LMDE entra como `debian` ou como `mint` com mínima própria? →
  **A**: `debian`, com a versão do Debian do codinome base (LMDE 6 → 12,
  LMDE 7 → 13). Decisão do orquestrador em 2026-12-14 (pedido do Luiz: zerar
  pendências).
- **Q**: Qual nome aparece para a pessoa? → **A**: "LMDE 7 (Debian trixie)".

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Detecção do LMDE em `shared/system/detect.ts`: sistema, versão para a
  mínima, nome exibido e distribuição dos repositórios APT.
- Testes em `shared/tests/lmde-detection.test.ts`.
- Linha do LMDE nos manuais de sistemas suportados.

#### Fora de escopo

- Scripts da v1 (`legacy/desktop.sh`, `legacy/server.sh`).
- LMDE dentro do WSL (o WSL só oferece Debian e Ubuntu).

#### Atores

- **Pessoa usuária de LMDE**: roda as edições `linux` ou `server` no
  LMDE 6 ou 7.

### 4. Princípios e restrições do projeto

- **PR-001**: Preservar a detecção do Mint baseado em Ubuntu, Debian, Ubuntu
  e Zorin.

### 5. Histórias de usuário

#### US-001 — Reconhecer o LMDE como derivado Debian (P2)

Como pessoa usuária de LMDE, quero que o SetupVibe 2 use os repositórios do
Debian do meu codinome base e aceite o meu sistema, para instalar Docker,
Tailscale e os demais itens APT sem erro.

**Por que P2**: evita falha de instalação no LMDE sem mudar os outros sistemas.
**Teste independente**: `bun test shared/tests/lmde-detection.test.ts`.
**Requisitos**: FR-001, FR-002, FR-003, NFR-001

### 6. Cenários BDD de aceite

#### AC-001 — LMDE resolve a distribuição e o codinome do Debian

**Cobre**: US-001, FR-001, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-003 @NFR-001 @AC-001
Feature: Detecção do LMDE

  Scenario: LMDE 7 com DEBIAN_CODENAME
    Given um /etc/os-release com ID=linuxmint, ID_LIKE=debian e DEBIAN_CODENAME=trixie
    When o SetupVibe resolve a distribuição dos repositórios
    Then devolve distro "debian" e codename "trixie"
    And o sistema detectado é "debian"
```

#### AC-002 — LMDE passa pela mínima do Debian

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-002
Feature: Versão mínima do LMDE

  Scenario: LMDE 6, 7 e 5
    Given o /etc/os-release do LMDE 6 (bookworm), do LMDE 7 (trixie) e do LMDE 5 (bullseye)
    When o SetupVibe calcula a versão comparada com a mínima
    Then o LMDE 6 vale 12 e o LMDE 7 vale 13 e ambos são aceitos
    And o LMDE 5 vale 11 e é recusado com a mensagem de sistema antigo
```

#### AC-003 — Nome exibido do LMDE

**Cobre**: US-001, FR-002, FR-003, NFR-001

```gherkin
@US-001 @FR-002 @FR-003 @NFR-001 @AC-003
Feature: Nome do LMDE na TUI, na web e no doctor

  Scenario: LMDE 7
    Given o /etc/os-release do LMDE 7
    When o SetupVibe monta o nome do sistema
    Then o nome é "LMDE 7 (Debian trixie)"
    And os outros sistemas mantêm o PRETTY_NAME e o VERSION_ID
```

#### AC-004 — Os outros sistemas não mudam

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @AC-004
Feature: Regressão da detecção

  Scenario: Mint baseado em Ubuntu, Debian, Ubuntu e Zorin
    Given o /etc/os-release do Linux Mint 22, do Debian 13, do Ubuntu 24.04 e do Zorin 18
    When o SetupVibe classifica cada um
    Then o Mint segue "mint" com os repositórios do Ubuntu noble
    And o Mint 21 continua recusado pela mínima do Mint
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `linuxSystemFromOsRelease` e `distroInfoFromOsRelease` tratam
  como LMDE o `ID=linuxmint` sem `UBUNTU_CODENAME` e com `ID_LIKE` contendo
  `debian` (ou `NAME`/`PRETTY_NAME` com "LMDE"), e devolvem o sistema `debian`
  e a distribuição `debian` com `codename = DEBIAN_CODENAME || VERSION_CODENAME`.
- **FR-002**: `linuxVersionFromOsRelease` devolve, no LMDE, o número da versão
  do Debian do codinome base (tabela buster 10, bullseye 11, bookworm 12,
  trixie 13, forky 14) e, para um codinome fora da tabela, o número do LMDE
  mais 6; nos outros sistemas devolve `VERSION_ID`. A mínima do Debian se
  aplica.
- **FR-003**: `linuxNameFromOsRelease` devolve "LMDE N (Debian codinome)" no
  LMDE e o `PRETTY_NAME` nos outros sistemas; `detectSystem` usa esse nome.

#### Não funcionais

- **NFR-001**: preservar os testes existentes de detecção, com casos marcados
  por `SPECSFY:` e `bun run docs:coverage` em 100%. **Verificação**:
  `bun test shared/tests/lmde-detection.test.ts shared/tests/system.test.ts`.

#### Erros e casos-limite

- LMDE sem `DEBIAN_CODENAME` → usa `VERSION_CODENAME`.
- LMDE sem `ID_LIKE` mas com `NAME="LMDE"` → reconhecido.
- Mint baseado em Ubuntu com `ID_LIKE="ubuntu debian"` e `UBUNTU_CODENAME` →
  continua Mint.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- Bun 1.4.5 e TypeScript. `detectSystem(allowed)` lê `/etc/os-release` e
  delega a classificação a funções puras exportadas de `shared/system/detect.ts`.

#### Arquitetura e módulos

- `shared/system/detect.ts`: `isLmdeOsRelease`, `linuxVersionFromOsRelease`,
  `linuxNameFromOsRelease`; `linuxSystemFromOsRelease` e
  `distroInfoFromOsRelease` passam a reconhecer o LMDE; `detectSystem` usa o
  nome e a versão novos.

#### Migrations

- Não aplicável.

#### Models

- `DetectedSystem` sem mudança de campos.

#### Controllers e casos de uso

- `detectSystem` segue com a mesma assinatura para `shared/startup.ts`,
  `shared/commands/system.ts`, `shared/commands/edition.ts`, o serviço e a TUI.

#### Views e experiência

- Não aplicável: a TUI e a web mostram o `name` já calculado.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/<estado>/0065-lmde-debian-detection/spec.md
shared/system/detect.ts
shared/tests/lmde-detection.test.ts
linux/docs/README.md
linux/docs/en/README.md
docs/user/01-instalacao-e-primeiro-uso.md
docs/edicoes.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| `DetectedSystem` | Objeto em memória | `system`, `name`, `version`, `distro` passam a refletir o Debian base no LMDE | Retornado por `detectSystem()` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| `DetectedSystem` | `/etc/os-release` lido | classificação | `debian` no LMDE | Mint com `UBUNTU_CODENAME` continua `mint` |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. Nenhuma tela muda; o nome exibido vem
  da detecção.

#### Stack e convenções de interface

- Não aplicável.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável.

#### Menus e navegação principal

- Não aplicável.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| N/A | N/A | Sem alteração de interface | N/A | N/A | N/A | N/A |

#### Estados e acessibilidade

- Não aplicável.

#### Contrato CRUD

- **Operações**: Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: lógica pura de detecção.

#### APIs expostas

- Funções puras de `shared/system/detect.ts`: `isLmdeOsRelease`,
  `linuxVersionFromOsRelease`, `linuxNameFromOsRelease`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/docs/system-and-state.md`.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: `shared/tests/lmde-detection.test.ts` com o `/etc/os-release`
  real do LMDE 5, 6 e 7, do Mint 21 e 22, do Debian 13, do Ubuntu 24.04 e do
  Zorin 18.
- **Integração/contrato**: `linuxUnsupportedReason` com os sistemas aceitos de
  `linux/inventory.json` e `server/inventory.json`.
- **BDD/aceite**: AC-001 a AC-004 na seção 6.
- **Runner TDD**: `bun test`.
- **E2E**: Não aplicável (não há imagem de contêiner oficial do LMDE).
- **Verificação manual**: leitura dos manuais alterados.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-003, NFR-001, AC-001 | AC-001 | `shared/tests/lmde-detection.test.ts` (LMDE 7, fallback de codinome) | Teste rodado contra o `detect.ts` do commit `2d02893`: exit 1, export `linuxNameFromOsRelease` inexistente | `bun test shared/tests/lmde-detection.test.ts` (10 pass, 0 fail, 37 expect) | `bun run validate` na integração |
| US-001, FR-001, FR-002, NFR-001, AC-002 | AC-002 | LMDE 6 e 7 pela mínima do Debian, LMDE 5 recusado, codinome fora da tabela | mesmo RED (exit 1) | 10 pass, 0 fail | idem |
| US-001, FR-002, FR-003, NFR-001, AC-003 | AC-003 | nome "LMDE N (Debian codinome)" e outros sistemas com `PRETTY_NAME` | mesmo RED (exit 1) | 10 pass, 0 fail | idem |
| US-001, FR-001, FR-002, FR-003, NFR-001, AC-004 | AC-004 | Mint 22, Mint 21, Debian, Ubuntu, Zorin e WSL | mesmo RED (exit 1) | 10 pass, 0 fail | idem |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-004 | Unidade | `shared/tests/lmde-detection.test.ts` | Passed |
| FR-002 | AC-002, AC-003, AC-004 | Unidade | `shared/tests/lmde-detection.test.ts` | Passed |
| FR-003 | AC-001, AC-003, AC-004 | Unidade | `shared/tests/lmde-detection.test.ts` | Passed |
| NFR-001 | AC-001 a AC-004 | Regressão | `bun test`, `bun run docs:coverage` | Passed na validação da integração |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `specsfy gate spec 0065`
- **Achados**: sem erros nem avisos (US=1, FR=3, NFR=1, AC=4, DEC=1).

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `specsfy gate tasks 0065`
- **Achados**: tarefas T001 a T004 validadas; RED observado contra o commit `2d02893`.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `specsfy gate trace 0065` e `specsfy gate acceptance 0065`
- **Achados**: rastreio com 9 de 9 IDs cobertos; `bun test
  shared/tests/lmde-detection.test.ts` com 10 pass e 0 fail; `bun run
  typecheck` sem erros; `bun run docs:coverage` em 100%. Corrigida na
  entrega a tabela dos manuais: o LMDE roda `linux` e `server`, porque a
  `remote` exige `ID` debian ou ubuntu.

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

- [x] T001 [TEST] [TDD] [US-001] Derivar dos AC-001 a AC-004 os casos Bun Test em shared/tests/lmde-detection.test.ts — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003, AC-004 — Depends: none
  - [x] **PREP**: Lidos o Gherkin e o `/etc/os-release` real do LMDE 5, 6 e 7.
  - [x] **EXECUTE**: Dez casos com marcadores `SPECSFY: SPEC-0065`.
  - [x] **VERIFY**: RED contra o `detect.ts` do commit `2d02893` (exit 1).
  - [x] **VISUAL**: Não aplicável: só teste unitário.
  - [x] **EVIDENCE**: RED registrado na seção 11.
  - [x] **IMPROVE**: Incluído o caso do LMDE dentro do WSL, que não existe.

#### Fase 2 — US-001 Detecção do LMDE (P2)

**Objetivo**: reconhecer o LMDE como derivado Debian.
**Teste independente**: `bun test shared/tests/lmde-detection.test.ts`.

- [x] T002 [CODE] [US-001] Implementar isLmdeOsRelease, linuxVersionFromOsRelease e linuxNameFromOsRelease em shared/system/detect.ts — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003, AC-004 — Depends: T001
  - [x] **PREP**: RED confirmado; revisados os usos de `VERSION_ID` e `PRETTY_NAME`.
  - [x] **EXECUTE**: Funções novas e `detectSystem` ligado a elas.
  - [x] **VERIFY**: `bun test shared/tests/lmde-detection.test.ts` (10 pass, 0 fail).
  - [x] **VISUAL**: Não aplicável: lógica pura.
  - [x] **EVIDENCE**: GREEN nas seções 11 e 12.
  - [x] **IMPROVE**: Tabela de codinomes já inclui forky (Debian 14).
  <!-- specsfy:evidence {"task":"T002","refs":["US-001","FR-001","FR-002","FR-003","NFR-001","AC-001","AC-002","AC-003","AC-004"],"files":["shared/system/detect.ts"],"commands":[{"run":"bun test shared/tests/lmde-detection.test.ts","exit":0}]} -->

- [x] T003 [DOC] [US-001] Acrescentar o LMDE aos manuais de sistemas suportados em linux/docs/README.md, linux/docs/en/README.md, docs/user/01-instalacao-e-primeiro-uso.md e docs/edicoes.md — Refs: US-001, FR-001, FR-002, NFR-001 — Depends: T002
  - [x] **PREP**: Localizadas as tabelas de sistemas suportados.
  - [x] **EXECUTE**: Linha do LMDE 6+ nos manuais em pt-BR e en.
  - [x] **VERIFY**: `bun run docs:coverage` em 100%.
  - [x] **VISUAL**: Não aplicável: Markdown.
  - [x] **EVIDENCE**: Saída registrada na seção 13.
  - [x] **IMPROVE**: Mantida a paridade pt-BR e en.

#### Fase final — Qualidade

- [x] T004 [TEST] [US-001] Executar regressão, cobertura de docs e gates Specsfy em shared/tests/lmde-detection.test.ts — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003, AC-004 — Depends: T002, T003
  - [x] **PREP**: Conferido o escopo pelo `git status`.
  - [x] **EXECUTE**: `bun run validate` e gates da spec.
  - [x] **VERIFY**: Zero falhas no escopo.
  - [x] **VISUAL**: Não aplicável.
  - [x] **EVIDENCE**: Seções 11 a 13.
  - [x] **IMPROVE**: Sem melhoria pendente.

### 15. Ordem de execução

- Caminho crítico: T001 → T002 → T003 → T004.
- Tarefas paralelas: nenhuma.
- Estratégia de MVP: US-001 completa.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Nenhuma externa.

#### Riscos

- Um Mint baseado em Ubuntu sem `UBUNTU_CODENAME` seria lido como LMDE. O
  Mint baseado em Ubuntu sempre publica `UBUNTU_CODENAME`, e o teste do Mint
  22 cobre o caso.

#### Suposições

- O LMDE continua publicando `DEBIAN_CODENAME` nas próximas versões.

### 17. Decisões

- **DEC-001**: LMDE vira o sistema `debian`, com a versão do Debian do
  codinome base, em vez de um sistema `lmde` com mínima própria. Assim os
  repositórios, a mínima e os itens do Debian valem sem tabela nova.
  Decisão do orquestrador em 2026-12-14 (pedido do Luiz: zerar pendências).

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
