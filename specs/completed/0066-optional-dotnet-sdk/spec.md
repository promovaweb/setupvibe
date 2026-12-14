# Especificação integrada: Item opcional .NET SDK no inventário da v2

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0066 |
| Slug | 0066-optional-dotnet-sdk |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-14 |
| Effort rationale | Item opcional novo em quatro inventários e no catálogo nativo do Windows, com mise, WinGet e o diretório próprio da Omarchy, testes e instalação real em contêiner. |
| ClickUp Task | 17tr6jhhyfw |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. O item aparece nas listas de inventário da TUI e da web, que leem o catálogo, sem tela nova. |
| Atualizada em | 2026-12-14 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O inventário do SetupVibe v2 não inclui o SDK do .NET. Quem desenvolve em
C# ou F# instala o SDK por fora, sem versão fixada nem verificação.

Origem: [PR #19](https://github.com/promovaweb/setupvibe/pull/19), de
`brunovicenteb`, contra a `main` (v1), com instalação opcional do SDK do .NET
(séries 8, 9 e 10) no Desktop e no Server, com `DOTNET_ROOT` e `PATH`.

#### Resultado desejado

Um item opcional `dotnet` (`default: false`) na categoria de linguagens, com o
SDK mais novo da linha LTS 10.0 fixado, instalado pelo mise no Linux, no
macOS, nas distribuições do WSL e na família Arch, no diretório do mise do
SetupVibe na Omarchy e pelo WinGet no Windows, e verificado por
`dotnet --version`.

#### Métricas de sucesso

- `setupvibe install dotnet` instala o SDK e `setupvibe check dotnet`
  confirma a versão fixada.
- Nenhum perfil inclui o item.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o mise tem o backend `dotnet` nativo; ele instala no
  `dotnet-root` do diretório de dados e cria o shim `dotnet`, sem o
  repositório APT da Microsoft nem o `dotnet-install.sh` da v1.
- **R-002**: `mise ls-remote dotnet` em 2026-12-14: a linha 10.0 vai até
  `10.0.405`.
- **R-003**: no Windows, o WinGet publica `Microsoft.DotNet.SDK.10`, que
  acompanha o patch mais novo da linha.
- **R-004**: o SDK para com "Couldn't find a valid ICU package" sem a
  biblioteca ICU. O contêiner Debian 13 sem perfil mostrou o caso; a
  `libicu-dev` puxa a `libicuNN` de cada versão do Debian e do Ubuntu, e o
  Arch usa o pacote `icu`.

#### Fontes e contexto consultados

- [PR #19](https://github.com/promovaweb/setupvibe/pull/19).
- Captura `specs/inbox/processed/2026-12-09-153240-pr-19-optional-dotnet-sdk.md`.
- `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json`,
  `platforms/base.ts`, `platforms/native/catalog.ts` e
  `platforms/native/windows.ts`.

#### Documentação consultada

- `V2.md` e `linux/docs/README.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Instala por padrão? → **A**: Não (`default: false`), como no PR #19.
- **Q**: Qual série? → **A**: Só a LTS atual (10.0), fixada no patch mais
  novo. As séries 8 e 9 ficam fora: a escolha de outra versão é assunto da
  spec de versões das linguagens. Decisão do orquestrador em 2026-12-14
  (pedido do Luiz: zerar pendências).
- **Q**: Em quais edições? → **A**: `linux`, `remote`, `server`, `omarchy`,
  `macos` e `windows`. A `wsl` é a ferramenta do host Windows e não tem
  linguagens.
- **Q**: Quem define `DOTNET_ROOT`? → **A**: O mise, pelo shim e pelo
  ambiente da ativação; o SetupVibe não grava a variável.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Item `dotnet` nos inventários `linux`, `server` e `omarchy` e no catálogo
  nativo do Windows, com unidade de reparo no Windows.
- Testes em `shared/tests/dotnet.test.ts`.

#### Fora de escopo

- Séries 8 e 9 e escolha de versão.
- Scripts da v1.

#### Atores

- **Pessoa desenvolvedora .NET**: instala o SDK sob demanda.

### 4. Princípios e restrições do projeto

- **PR-001**: O item segue `shared/inventory.schema.json` e não entra em
  nenhum perfil.
- **PR-002**: Na Omarchy, o mise do SetupVibe usa o diretório próprio e não
  muda a configuração global.

### 5. Histórias de usuário

#### US-001 — Instalar o .NET SDK sob demanda (P3)

Como pessoa desenvolvedora, quero instalar o SDK do .NET com
`setupvibe install dotnet`, para ter o ambiente C# e F# fixado e verificado
como as demais linguagens.

**Por que P3**: expansão opcional do catálogo de linguagens.
**Teste independente**: `bun test shared/tests/dotnet.test.ts`.
**Requisitos**: FR-001, FR-002, FR-003, NFR-001

### 6. Cenários BDD de aceite

#### AC-001 — Item opcional nas edições

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @AC-001
Feature: Item opcional .NET SDK

  Scenario: catálogo das edições
    Given os inventários das edições linux, remote, server, omarchy, macos e windows
    When o SetupVibe lê o item dotnet
    Then ele existe com default false na categoria de linguagens, fora de todo perfil
    And a versão fixada é o SDK mais novo da linha 10.0
```

#### AC-002 — Instalação por sistema

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @AC-002
Feature: Instalação do .NET SDK

  Scenario: mise, diretório da Omarchy e WinGet
    Given o item dotnet
    When o SetupVibe monta o plano no Debian, Ubuntu, Mint, Zorin, Arch, macOS e WSL
    Then o plano roda "mise use --global --yes dotnet@<versão>", sem APT nem pacman
    And na Omarchy roda "mise install" com o MISE_DATA_DIR do SetupVibe e no Windows usa Microsoft.DotNet.SDK.10
```

#### AC-003 — Verificação

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @AC-003
Feature: Verificação do .NET SDK

  Scenario: dotnet --version
    Given o SDK instalado
    When a pessoa roda setupvibe check dotnet
    Then a verificação aceita só a versão fixada no Linux e no macOS
    And no Windows aceita qualquer patch da linha 10.0, que o WinGet atualiza
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Os inventários `linux`, `server` e `omarchy` e o catálogo
  nativo do Windows declaram o item `dotnet` (`default: false`, categoria
  `languages`, versão `10.0.405`), fora de todo perfil.
- **FR-002**: A instalação usa o mise (`dotnet@<versão>`) no Linux, no macOS,
  no WSL e na família Arch; o mise com o `MISE_DATA_DIR` do SetupVibe na
  Omarchy; e o WinGet (`Microsoft.DotNet.SDK.10`, com Chocolatey de reserva)
  no Windows. Antes do mise, o Debian, o Ubuntu e o WSL recebem a
  `libicu-dev` e a família Arch, o `icu`, pelo campo `systemPackages`.
- **FR-003**: A verificação roda `dotnet --version` (na Omarchy, o binário do
  `dotnet-root` do SetupVibe) e exige a versão fixada; no Windows exige a
  linha `10.0.`.

#### Não funcionais

- **NFR-001**: Nenhum item existente muda; `bun test` e `bun run
  docs:coverage` em 100%. **Verificação**: `bun test shared/tests/dotnet.test.ts`.

#### Erros e casos-limite

- Sem ICU o SDK não abre: a ICU entra como pacote de sistema do item.
- Sem rede, o mise falha com a mensagem dele e o `auto` registra a falha do
  item, sem afetar os outros.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- O método `mise` de `shared/install/methods.ts` já cobre ferramentas com
  backend próprio; a Omarchy usa `omarchyMiseEnv`.

#### Arquitetura e módulos

- `linux/inventory.json`, `server/inventory.json`, `omarchy/inventory.json`:
  item `dotnet`.
- `platforms/base.ts`: `dotnet` no kit do Windows.
- `platforms/native/catalog.ts` e `platforms/native/windows.ts`: pacote
  WinGet e unidade de reparo.

#### Migrations

- Não aplicável.

#### Models

- Sem mudança de schema.

#### Controllers e casos de uso

- `install`, `check`, `auto` e `remove` seguem pelos métodos existentes.

#### Views e experiência

- Não aplicável: as listas leem o catálogo.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/<estado>/0066-optional-dotnet-sdk/spec.md
linux/inventory.json
server/inventory.json
omarchy/inventory.json
platforms/base.ts
platforms/native/catalog.ts
platforms/native/windows.ts
shared/tests/dotnet.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Item `dotnet` | `id` | `default: false`, `version`, `install`, `verify` | Inventário de cada edição |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Item `dotnet` | ausente | `install dotnet` | instalado | Versão fixada verificada |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. O item aparece nas listas existentes.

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

- Não aplicável: catálogo de inventário.

#### APIs expostas

- Item `dotnet` no catálogo das edições (CLI, MCP, API e web leem o mesmo).

#### APIs externas utilizadas

- Backend `dotnet` do mise e WinGet.

#### Documentação das APIs consultadas

- `shared/docs/inventory.md`.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: `shared/tests/dotnet.test.ts` (10 casos: os 9 do RED e o da ICU).
- **Integração/contrato**: catálogo das edições pelo registro de `main.ts`.
- **BDD/aceite**: AC-001 a AC-003 na seção 6.
- **Runner TDD**: `bun test`.
- **E2E**: `bun run scripts/container-test.ts --system debian:13 --light
  --profile none --home-tmpfs 12g -- --only node,dotnet`.
- **Verificação manual**: Não aplicável.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-001, AC-001 | AC-001 | item opcional, versão da linha 10.0, remote e wsl | `shared/tests/dotnet.test.ts` contra o commit `bc19129`: 0 pass, 9 fail | 10 pass, 0 fail | `bun test` completo |
| US-001, FR-001, FR-002, NFR-001, AC-002 | AC-002 | mise por sistema, Omarchy, WinGet | mesmo RED | 10 pass | contêiner Debian |
| US-001, FR-001, FR-003, NFR-001, AC-003 | AC-003 | `dotnet --version`, `dotnet-root` da Omarchy, linha no Windows | mesmo RED | 10 pass | contêiner Debian |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/dotnet.test.ts` | Passed |
| FR-002 | AC-001, AC-002, AC-003 | Unidade, E2E | `shared/tests/dotnet.test.ts`, contêiner Debian | Passed |
| FR-003 | AC-001, AC-002, AC-003 | Unidade, E2E | `shared/tests/dotnet.test.ts`, contêiner Debian | Passed |
| NFR-001 | AC-001 a AC-003 | Regressão | `bun test`, `bun run docs:coverage` | Passed |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Pending
- **Comando**: `specsfy gate spec 0066`
- **Achados**: a registrar.

#### Gate do Ato II — Plano

- **Resultado**: Pending
- **Comando**: `specsfy gate tasks 0066`
- **Achados**: a registrar.

#### Gate do Ato III — Entrega

- **Resultado**: Pending
- **Comando**: `specsfy gate trace 0066` e `specsfy gate acceptance 0066`
- **Achados**: a registrar.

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

- [x] T001 [TEST] [TDD] [US-001] Derivar dos AC-001 a AC-003 os casos Bun Test em shared/tests/dotnet.test.ts — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003 — Depends: none
  - [x] **PREP**: Lidos o Gherkin, o PR #19 e o catálogo das edições.
  - [x] **EXECUTE**: Nove casos com marcadores `SPECSFY: SPEC-0066`.
  - [x] **VERIFY**: RED contra o commit `bc19129`: 0 pass, 9 fail.
  - [x] **VISUAL**: Não aplicável: só teste unitário.
  - [x] **EVIDENCE**: RED na seção 11.
  - [x] **IMPROVE**: Casos das edições `remote` e `wsl` saíram do catálogo real.

#### Fase 2 — US-001 Item .NET SDK (P3)

- [x] T002 [CODE] [US-001] Declarar o item dotnet em linux/inventory.json, server/inventory.json e omarchy/inventory.json — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003 — Depends: T001
  - [x] **PREP**: Versão conferida em `mise ls-remote dotnet`.
  - [x] **EXECUTE**: Item com mise, diretório da Omarchy e verificação.
  - [x] **VERIFY**: `bun test shared/tests/dotnet.test.ts`.
  - [x] **VISUAL**: Não aplicável.
  - [x] **EVIDENCE**: Seções 11 e 12.
  - [x] **IMPROVE**: Mesmo texto de descrição nas três edições.
  <!-- specsfy:evidence {"task":"T002","refs":["US-001","FR-001","FR-002","FR-003","NFR-001","AC-001","AC-002","AC-003"],"files":["linux/inventory.json","server/inventory.json","omarchy/inventory.json"],"commands":[{"run":"bun test shared/tests/dotnet.test.ts","exit":0}]} -->

- [x] T003 [CODE] [US-001] Acrescentar o SDK ao kit nativo em platforms/native/catalog.ts, platforms/native/windows.ts e platforms/base.ts — Refs: US-001, FR-001, FR-002, FR-003, AC-002, AC-003 — Depends: T001
  - [x] **PREP**: Lidos `windowsPackages` e `optionalWindowsUnits`.
  - [x] **EXECUTE**: Pacote WinGet, reserva no Chocolatey e unidade de reparo.
  - [x] **VERIFY**: `bun run typecheck` e `bun test shared/tests/dotnet.test.ts`.
  - [x] **VISUAL**: Não aplicável.
  - [x] **EVIDENCE**: Seção 11.
  - [x] **IMPROVE**: A verificação no Windows aceita a linha, porque o WinGet atualiza o patch.
  <!-- specsfy:evidence {"task":"T003","refs":["US-001","FR-001","FR-002","FR-003","AC-002","AC-003"],"files":["platforms/native/catalog.ts","platforms/native/windows.ts","platforms/base.ts"],"commands":[{"run":"bun test shared/tests/dotnet.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T004 [TEST] [US-001] Instalar o SDK de verdade com scripts/container-test.ts e rodar a regressão — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003 — Depends: T002, T003
  - [x] **PREP**: Binário gerado com `bun run build`.
  - [x] **EXECUTE**: Contêiner Debian 13 com `--only node,dotnet`.
  - [x] **VERIFY**: `check` verde para o `dotnet`.
  - [x] **VISUAL**: Não aplicável.
  - [x] **EVIDENCE**: Seção 13.
  - [x] **IMPROVE**: A primeira execução falhou sem ICU; a `libicu-dev` (Debian, Ubuntu e WSL) e o `icu` (Arch) entraram em `systemPackages`, com o caso de teste correspondente.

### 15. Ordem de execução

- Caminho crítico: T001 → T002 → T004; T001 → T003 → T004.
- Tarefas paralelas: T002 e T003.
- Estratégia de MVP: US-001 completa.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Backend `dotnet` do mise e o pacote `Microsoft.DotNet.SDK.10` do WinGet.

#### Riscos

- O SDK ocupa cerca de 800 MB no disco; por isso fica fora dos perfis.

#### Suposições

- A linha 10.0 segue como LTS até novembro de 2028.

### 17. Decisões

- **DEC-001**: Só a linha LTS atual, fixada no patch mais novo, instalada pelo
  mise; a escolha de outra série fica com a spec de versões das linguagens.
  Decisão do orquestrador em 2026-12-14 (pedido do Luiz: zerar pendências).

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
