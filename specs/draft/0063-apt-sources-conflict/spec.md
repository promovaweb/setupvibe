# Especificação integrada: Fontes APT sem duplicidade e reparo de conflitos Signed-By no Doctor

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0063 |
| Slug | 0063-apt-sources-conflict |
| Status | Draft |
| Effort | 4 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Parser de fontes APT (.list e .sources DEB822), proteção em aptRepositorySteps e achado + reparo seguro no Doctor. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega atua no instalador APT e no diagnóstico do Doctor. |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em máquinas Debian/Ubuntu que já tinham Docker ou Tailscale instalados pelos scripts oficiais (`/etc/apt/sources.list.d/docker.sources` ou `tailscale.list`), `aptRepositorySteps()` grava `/etc/apt/sources.list.d/setupvibe-docker.list` e `setupvibe-tailscale.list` com outro caminho de `Signed-By` (`/etc/apt/keyrings/setupvibe-*.gpg`). A partir daí todo `apt-get` falha com `Conflicting values set for option Signed-By`, travando a instalação de qualquer pacote do sistema.

Origem: [Issue #73](https://github.com/promovaweb/setupvibe/issues/73) de `sandrolborges` (Sandro Borges), observada na `2.0.0-dev.77` (edição `remote`, Debian 13, x86_64).

#### Resultado desejado

1. Antes de gravar `setupvibe-<nome>.list`, o SetupVibe inspeciona `/etc/apt/sources.list` e `/etc/apt/sources.list.d/*.{list,sources}` (ignorando comentários, linhas desabilitadas `Enabled: no` e arquivos `.save`); se já houver fonte ativa para a mesma URL e suíte em outro arquivo, reaproveita-a e não cria cópia duplicada (e remove apenas `setupvibe-<nome>.list` se já estiver em conflito).
2. O Doctor detecta conflitos ativos envolvendo `setupvibe-*.list`, reporta achado `apt-conflicts` (`safe: true`, `fix: "setupvibe doctor --fix"`) e `doctor --fix` remove apenas o arquivo gerenciado pelo SetupVibe preservando a fonte do usuário (conforme `DEBIAN.md`).

#### Métricas de sucesso

- `bun test shared/tests/apt-sources.test.ts shared/tests/maintenance.test.ts` passa com 0 falhas.
- Nenhum arquivo de repositório externo ao SetupVibe é removido ou editado.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: leitura de `DEBIAN.md` ("Repositórios APT já configurados") → regra explícita: nunca remover repositórios de terceiros; quando já existe fonte ativa em `.list` ou `.sources` DEB822 para a mesma URL/suíte, pular a criação e, havendo conflito, remover somente o arquivo gerenciado pelo SetupVibe (`setupvibe-*.list`).
- **R-002**: leitura de `shared/install/methods.ts` (`aptRepositorySteps`), `shared/ops/maintenance.ts` (`setupvibeFindings`) e `shared/commands/maintenance.ts` (`doctorRepairPlan`).

#### Fontes e contexto consultados

- [Issue #73](https://github.com/promovaweb/setupvibe/issues/73) (`sandrolborges`).
- `DEBIAN.md`, `shared/install/methods.ts`, `shared/ops/maintenance.ts`, `shared/commands/maintenance.ts`.

#### Documentação consultada

- `DEBIAN.md` e `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: O reparo remove o arquivo do usuário ou o do SetupVibe? → **A**: Remove somente `/etc/apt/sources.list.d/setupvibe-<nome>.list`, preservando o arquivo do usuário ou do instalador oficial (`docker.sources`, `tailscale.list`).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Módulo puro `shared/install/apt.ts` para ler `.list` e `.sources` (DEB822), detectar fonte ativa existente e detectar conflitos `Signed-By`.
- Integração em `aptRepositorySteps()` (`shared/install/methods.ts`).
- Achado `apt-conflicts` em `setupvibeFindings()` (`shared/ops/maintenance.ts`) e reparo automático seguro em `doctorRepairPlan()` (`shared/commands/maintenance.ts`).

#### Fora de escopo

- Alterar ou remover fontes APT que não sejam `setupvibe-*.list`.

#### Atores

- **Pessoa administradora/desenvolvedora em Debian/Ubuntu**: roda `setupvibe install`, `auto` ou `doctor --fix` em máquina que já possui Docker ou Tailscale.

### 4. Princípios e restrições do projeto

- **PR-001**: Preservar sempre arquivos de repositório externos ao SetupVibe (`DEBIAN.md`).

### 5. Histórias de usuário

#### US-001 — Reaproveitar fonte APT já ativa sem gerar conflito Signed-By (P1)

Como pessoa usuária com Docker ou Tailscale já configurados, quero que `aptRepositorySteps` reconheça fontes ativas em `.list` e `.sources` e não crie `setupvibe-*.list` duplicado, para que `apt-get` continue funcionando.

**Por que P1**: trava completamente o gerenciador de pacotes do sistema (#73).
**Teste independente**: `bun test shared/tests/apt-sources.test.ts` passa.
**Requisitos**: FR-001, FR-002

#### US-002 — Detectar e reparar conflito de fontes APT pelo Doctor (P1)

Como pessoa usuária cujo sistema já sofreu o conflito, quero que `setupvibe doctor` acuse o conflito e `setupvibe doctor --fix` remova apenas `setupvibe-*.list` e rode `apt-get update`, para recuperar a máquina sem editar `/etc/apt` à mão.

**Por que P1**: recupera máquinas já afetadas pela `v2.0.0-dev.77` (#73).
**Teste independente**: `bun test shared/tests/apt-sources.test.ts shared/tests/maintenance.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Parser reconhece fontes ativas em .list e .sources DEB822 ignorando comentários e desabilitadas

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Leitura de fontes APT

  Scenario: formatos .list e .sources
    Given arquivos .list com linhas ativas e comentadas, arquivos .sources DEB822 ativos e com Enabled: no, e arquivos .save
    When parseAptSources lê o diretório
    Then retorna apenas entradas ativas com URL normalizada, suítes e Signed-By, ignorando comentários, Enabled: no e .save
```

#### AC-002 — aptRepositorySteps pula escrita quando já existe fonte ativa externa para URL e suíte

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-002
Feature: Proteção contra fontes APT duplicadas

  Scenario: Docker já configurado via docker.sources
    Given /etc/apt/sources.list.d/docker.sources ativo para download.docker.com/linux/debian trixie
    When aptRepositorySteps executa para o repositório docker
    Then não grava setupvibe-docker.list nem setupvibe-docker.gpg e preserva docker.sources intacto
```

#### AC-003 — Doctor detecta conflito Signed-By com setupvibe-*.list e doctor --fix remove apenas a cópia do SetupVibe

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-003
Feature: Diagnóstico e reparo de conflito APT no Doctor

  Scenario: conflito entre docker.sources e setupvibe-docker.list
    Given docker.sources e setupvibe-docker.list ativos para a mesma URL e suíte com chaves diferentes
    When o Doctor gera achados e monta o plano de reparo
    Then reporta o achado apt-conflicts com safe true e planeja remover somente setupvibe-docker.list seguido de apt-get update
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `shared/install/apt.ts` deve parsear `.list` e `.sources` (DEB822), normalizando URLs (barra final) e ignorando comentários, `Enabled: no` e extensões fora de `.list`/`.sources`.
- **FR-002**: `aptRepositorySteps()` deve consultar as fontes APT existentes antes de gravar `setupvibe-<nome>.list`; havendo fonte ativa externa para mesma URL e suíte, pula a gravação (e remove eventual `setupvibe-<nome>.list` duplicado).
- **FR-003**: `setupvibeFindings()` deve emitir o achado `apt-conflicts` quando houver conflito envolvendo `setupvibe-*.list`, e `doctorRepairPlan()` deve remover apenas os arquivos `setupvibe-*.list` conflitantes e rodar `apt-get update`.

#### Não funcionais

- **NFR-001**: Toda a lógica de leitura e detecção deve aceitar diretório de fontes injetável para testes determinísticos sem `sudo`.

## Ato II — Projetar e provar

### 8. Plano técnico

- `shared/install/apt.ts`: `parseAptSources`, `readAptSources`, `findExistingAptSource`, `findAptConflicts`.
- `shared/install/methods.ts`: usar `readAptSources` e `findExistingAptSource` em `aptRepositorySteps`.
- `shared/ops/maintenance.ts` e `shared/commands/maintenance.ts`: achado `apt-conflicts` e reparo em `doctorRepairPlan`.

### 10. Interfaces e contratos

- **Há interface para pessoas**: Não.

### 11. Estratégia TDD

- **Runner TDD**: `bun test`.

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-001] Criar testes TDD em shared/tests/apt-sources.test.ts para AC-001, AC-002 e AC-003 — Refs: AC-001, AC-002, AC-003, US-001, US-002, FR-001, FR-002, FR-003, NFR-001 — Depends: none
- [x] T002 [CODE] [US-001] Implementar shared/install/apt.ts e integrar em shared/install/methods.ts — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-002 — Depends: T001
- [x] T003 [CODE] [US-002] Integrar achado apt-conflicts e reparo em shared/ops/maintenance.ts e shared/commands/maintenance.ts — Refs: US-002, FR-003, NFR-001, AC-003 — Depends: T002
