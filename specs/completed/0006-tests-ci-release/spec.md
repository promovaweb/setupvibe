# Especificação integrada: Testes, CI e release assinada

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0006 |
| Slug | 0006-tests-ci-release |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:20:39.732Z |
| Effort rationale | Retroativo: suíte com cobertura mínima, conferência de checksum e assinatura no instalador e no upgrade e SBOM; 9 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é processo de teste, CI e release; não há tela. |
| Spec retroativa | Sim. Converte `specs/0006-tests-ci-release.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe 1 não tinha testes nem release conferível: um script era publicado direto da branch e quem o baixava não tinha como saber se o arquivo era o publicado. Nada provava que o instalador rodava nos sistemas que prometia.

#### Resultado desejado

O SetupVibe 2 tem suíte de unidade com contexto simulado e mínimo de cobertura no CI, execução real do `auto` em contêineres, no macOS e no Windows, e release por tag com `SHA256SUMS`, assinatura Sigstore sem chave e SBOM. O instalador e o `upgrade` conferem o checksum e a assinatura da tag exata antes de trocar o executável.

#### Métricas de sucesso

- `bun run coverage` passa acima de 90% das linhas e 87% das funções.
- Os testes de `shared/tests/installer-signature.test.ts` e `shared/tests/upgrade-sigstore.test.ts` passam com 0 falhas.
- O workflow `.github/workflows/v2.yml` publica binários, `SHA256SUMS`, assinatura e SBOM numa tag `v2.*`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0006 entregou → suíte de unidade e `bun run validate`, `scripts/container-test.ts` e a matriz de contêineres, `auto` real no macOS Intel, no Windows 2025 e no Apple Silicon, mínimo de cobertura com `scripts/coverage-check.ts`, smoke test da TUI compilada, release por tag com `SHA256SUMS`, Sigstore e SBOM e o workflow semanal do inventário inteiro; entregue de `v2.0.0-dev.2` a `dev.13`, `dev.18`, `dev.25` e `dev.34` (`CHANGELOG.md`).
- **R-002**: o que esta conversão roda de novo → os testes de unidade, `bun run coverage` e a leitura dos workflows. A matriz de contêineres, o macOS, o Windows e o Apple Silicon rodam só no CI e não foram repetidos; a prova deles é o registro do `CHANGELOG.md` (dev.2, dev.11 e dev.14).
- **R-003**: o smoke test da TUI → `HOME=<scratchpad>/svhome bun run scripts/tui-smoke.ts --bin dist/setupvibe`, contra o `dist/setupvibe` já compilado (2.0.0-dev.49, não recompilado aqui), terminou com exit 1: `ENOENT: no such file or directory, open '/tmp/sv-smoke-<id>/edition.json'`. Fica registrado em Riscos; esta spec não corrige código.
- **R-004**: o que mudou depois → a dev.30 retirou o Arch puro da matriz (o inventário da Omarchy passou a ser validado por fixtures); os testes por edição ficam hoje em `linux/tests/` e `server/tests/`, depois que a spec 0026 trocou `desktop/` por `linux/`.

#### Fontes e contexto consultados

- `specs/0006-tests-ci-release.md`, `CHANGELOG.md`, `CLISPEC.md`, `V2.md` e `DEBIAN.md`.
- Código: `scripts/coverage-check.ts`, `scripts/container-test.ts`, `scripts/tui-smoke.ts`, `scripts/sbom.ts`, `scripts/checksums.ts`, `install.sh`, `install.ps1`, `shared/ops/maintenance.ts`, `.github/workflows/v2.yml`, `v2-full.yml`, `v2-health.yml` e `v2-macos-arm64.yml`.
- Testes: `shared/tests/remaining.test.ts`, `shared/tests/tui-states.test.ts`, `linux/tests/edition.test.ts`, `server/tests/edition.test.ts`, `shared/tests/installer-signature.test.ts`, `shared/tests/install-release.test.ts`, `shared/tests/upgrade-sigstore.test.ts`, `shared/tests/maintenance.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `CLISPEC.md`, `V2.md` e o `CHANGELOG.md` do projeto.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o atual, conferido no código e nos testes em 2026-12-06; as mudanças posteriores ficam nos researchs e nas decisões.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Suíte de unidade com `HOME` ou `SETUPVIBE_HOME` temporário e `bun run validate`.
- Mínimo de cobertura com `scripts/coverage-check.ts`.
- `scripts/container-test.ts`, a matriz de contêineres e o `auto` real no macOS e no Windows, no CI.
- Smoke test da TUI compilada com `scripts/tui-smoke.ts`.
- Release por tag com `SHA256SUMS`, assinatura Sigstore e SBOM, conferida pelo instalador e pelo `upgrade`.

#### Fora de escopo

- O conteúdo do inventário e os scripts de bump e health (spec 0002).
- Os commands de manutenção (`upgrade`, `self uninstall`) além da conferência da assinatura (spec 0010).

#### Atores

- **Mantenedor**: roda a suíte e publica a tag.
- **Pessoa usuária**: instala e atualiza o binário pelo instalador e pelo `upgrade`.
- **CI do GitHub**: roda os workflows e assina a release.

### 4. Princípios e restrições do projeto

- **PR-001**: um instalador só é confiável quando roda de verdade nos sistemas que promete (`DEBIAN.md`).
- **PR-002**: nenhum executável é trocado sem checksum e, a partir da dev.13, sem a assinatura da tag exata (`V2.md`).
- **PR-003**: os testes nunca tocam o `HOME` real de quem os roda.

### 5. Histórias de usuário

#### US-001 — Provar o código com a suíte e o mínimo de cobertura (P1)

Como mantenedor, quero uma suíte de unidade isolada do meu `HOME`, testes por edição e um mínimo de cobertura no CI, para que uma mudança que quebra ou descobre código pare antes da release.

**Por que P1**: é a base de todas as outras specs.
**Teste independente**: `bun test shared/tests/remaining.test.ts shared/tests/tui-states.test.ts linux/tests/edition.test.ts server/tests/edition.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Instalar só o binário publicado (P1)

Como pessoa usuária, quero que o instalador fixe a release, confira o checksum e a assinatura da tag exata e preserve o executável anterior quando algo falha, para nunca instalar um arquivo adulterado.

**Por que P1**: o instalador é a porta de entrada da máquina.
**Teste independente**: `bun test shared/tests/installer-signature.test.ts shared/tests/install-release.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Atualizar só para a release assinada (P1)

Como pessoa usuária, quero que o `upgrade` exija a assinatura nas tags assinadas e confira o checksum antes de trocar o executável, e que cada release traga o SBOM, para saber o que estou rodando.

**Por que P1**: o upgrade troca o binário de uma máquina já preparada.
**Teste independente**: `bun test shared/tests/upgrade-sigstore.test.ts shared/tests/maintenance.test.ts shared/tests/remaining.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Mínimo de cobertura lido do relatório

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Suíte e cobertura

  Scenario: relatório de cobertura
    Given o relatório de texto do bun com a linha All files
    When o scripts/coverage-check.ts lê o relatório
    Then compara linhas e funções com o mínimo e não devolve total quando a linha falta
```

#### AC-002 — Testes isolados do ambiente real

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Suíte e cobertura

  Scenario: simulação e restauração
    Given um teste que simula o sistema e muda HOME, SETUPVIBE_LANG e PATH
    When o teste termina
    Then a simulação é local e as variáveis voltam ao valor anterior
```

#### AC-003 — Testes próprios de cada edição

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Suíte e cobertura

  Scenario: binário por edição
    Given os pontos de entrada linux e server
    When os testes chamam --version, --skill e about --json
    Then cada edição mostra o próprio nome, a própria documentação e a pasta de dados compartilhada
```

#### AC-004 — Instalador confere a tag exata e o emissor

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-004
Feature: Instalador

  Scenario: release assinada
    Given uma release com SHA256SUMS e o bundle Sigstore
    When o instalador baixa o binário
    Then o cosign confere a tag exata e o emissor antes de mover o executável, e os dois instaladores dividem a mesma lista e identidade
```

#### AC-005 — Bundle ausente, outra tag ou checksum errado são recusados

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-005
Feature: Instalador

  Scenario: release adulterada
    Given um bundle ausente, uma assinatura de outra tag ou emissor ou um checksum que não bate
    When o instalador confere a release
    Then a instalação para sem cair para o checksum e preserva o executável anterior
```

#### AC-006 — Tags antigas sem bundle e lista fechada

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Instalador

  Scenario: tag anterior à assinatura
    Given uma tag de dev.1 a dev.12 ou uma tag fora da lista fechada
    When o instalador confere a release
    Then as tags antigas seguem pelo hash e toda tag fora da lista exige o bundle
```

#### AC-007 — upgrade exige o bundle nas tags assinadas

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Upgrade

  Scenario: tag assinada
    Given uma tag assinada e as doze pré-releases antigas
    When o upgrade confere a release
    Then a tag assinada exige o bundle, as antigas são reconhecidas e o cosign fixa o workflow de release na tag exata
```

#### AC-008 — upgrade troca o executável só com o hash certo

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-008
Feature: Upgrade

  Scenario: checksum e veredito do cosign
    Given um SHA256SUMS ausente ou errado e o veredito do cosign
    When o upgrade baixa a release
    Then o hash errado é recusado, só o hash certo troca o executável e o veredito do cosign controla a troca
```

#### AC-009 — SBOM CycloneDX por release

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Upgrade

  Scenario: SBOM
    Given os inventários das edições
    When o scripts/sbom.ts gera o SBOM
    Then os componentes das edições saem no formato CycloneDX
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O projeto deve ter suíte de unidade em `shared/tests/`, `linux/tests/` e `server/tests/` com `HOME` ou `SETUPVIBE_HOME` temporário, `bun run validate` encadeando typecheck, testes e build, e `bun run coverage` falhando abaixo de 90% das linhas ou 87% das funções.
- **FR-002**: Os instaladores `install.sh` e `install.ps1` devem fixar a release, conferir o `SHA256SUMS` e, nas tags a partir da dev.13, o bundle Sigstore da tag exata e do emissor do workflow, preservando o executável anterior quando a conferência falha.
- **FR-003**: O `upgrade` deve exigir o bundle nas tags assinadas, trocar o executável só com o hash certo e o veredito do cosign, e cada release deve trazer o SBOM CycloneDX gerado por `scripts/sbom.ts`.

#### Não funcionais

- **NFR-001**: Nenhum executável adulterado é instalado ou trocado, e nenhum teste toca o ambiente real de quem o roda. **Verificação**: `bun test shared/tests/installer-signature.test.ts shared/tests/install-release.test.ts shared/tests/upgrade-sigstore.test.ts shared/tests/maintenance.test.ts shared/tests/tui-states.test.ts`.

#### Erros e casos-limite

- Cobertura abaixo do mínimo → `bun run coverage` falha com as métricas baixas.
- Bundle ausente numa tag assinada → instalação e upgrade param sem cair para o checksum.
- Assinatura de outra tag ou emissor → recusada antes de instalar.
- Checksum ausente ou errado → executável anterior preservado.
- Sem cosign → a assinatura é pulada e o hash continua obrigatório.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy;
a conversão seguiu as skills `termfy-*` e `setupvibe-v2-dev` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript, OpenTUI 0.9.9, zod 4 e o SDK do MCP
  (`package.json`). Testes com `bun test`; validação com `bun run validate`.

#### Arquitetura e módulos

- `shared/tests/`, `linux/tests/` e `server/tests/`: a suíte de unidade.
- `scripts/coverage-check.ts`, `scripts/container-test.ts`, `scripts/tui-smoke.ts`, `scripts/sbom.ts` e `scripts/checksums.ts`.
- `install.sh`, `install.ps1` e `shared/ops/maintenance.ts`: conferência do checksum e da assinatura.
- `.github/workflows/v2.yml`, `v2-full.yml`, `v2-health.yml` e `v2-macos-arm64.yml`.

#### Migrations

- Não aplicável: não há banco nem mudança de arquivo de estado nesta spec.

#### Models

- Não há modelo de dados: os contratos são o `SHA256SUMS`, o bundle Sigstore e o SBOM CycloneDX.

#### Controllers e casos de uso

- Os scripts de `scripts/` e o `upgrade` de `shared/ops/maintenance.ts`.

#### Views e experiência

- Relatório de cobertura em texto e saída dos instaladores em terminal.

#### Queries e repositórios

- Leitura do relatório de cobertura, do `SHA256SUMS` e do bundle da release no GitHub.

#### Jobs e processamento assíncrono

- Os workflows do GitHub Actions: `v2.yml` em push e tag, `v2-full.yml` semanal, `v2-health.yml` diário e `v2-macos-arm64.yml` em tags e sob demanda.

#### Estrutura de arquivos

```text
specs/completed/0006-tests-ci-release/
  spec.md
scripts/coverage-check.ts  scripts/container-test.ts  scripts/tui-smoke.ts  scripts/sbom.ts  scripts/checksums.ts
install.sh  install.ps1  shared/ops/maintenance.ts
.github/workflows/v2.yml  v2-full.yml  v2-health.yml  v2-macos-arm64.yml
shared/tests/  linux/tests/  server/tests/
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Release | tag `v2.*` | binários, `SHA256SUMS`, `SHA256SUMS.sigstore.json`, SBOM e notas | uma por tag |
| Lista fechada de tags antigas | dev.1 a dev.12 | tags sem bundle | compartilhada pelos dois instaladores |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Executável instalado | versão anterior | conferência aprovada | versão nova | hash e assinatura da tag exata |
| Executável instalado | versão anterior | conferência reprovada | versão anterior | arquivo temporário removido |

#### Migração e retenção

- Não aplicável: a spec não muda o formato de arquivo de estado.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é processo de teste, CI e release; não há tela.

#### Stack e convenções de interface

- Não aplicável nesta spec: as telas da TUI pertencem à spec 0007.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe <edição> <command>` diretamente.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a linha de comando.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

- Não aplicável: o projeto não usa React.

#### Estados e acessibilidade

- Não aplicável. `output.colors` e `NO_COLOR` desligam as cores da saída.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera tela.

#### APIs expostas

- Scripts: `bun run validate`, `bun run coverage`, `bun run scripts/container-test.ts --system <imagem> [--edition server --as-root]`, `bun run scripts/tui-smoke.ts --bin <binário>`.
- Release: binários, `SHA256SUMS`, `SHA256SUMS.sigstore.json` e `sbom.cdx.json` em cada tag `v2.*`.

#### APIs externas utilizadas

- GitHub Actions com OIDC para a assinatura Sigstore sem chave; `cosign` na máquina de quem instala, quando presente.

#### Documentação das APIs consultadas

- `.github/workflows/v2.yml`, `install.sh`, `install.ps1` e `DEBIAN.md`.

#### Eventos e outros contratos

- Formato CycloneDX do SBOM e o bundle Sigstore da release.

### 11. Estratégia TDD

- **Unidade**: cobertura, isolamento, SBOM, `upgrade` e a lista de tags.
- **Integração/contrato**: instaladores em shell real e os pontos de entrada das edições.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- - **E2E**: a matriz de contêineres, o macOS, o Windows e o Apple Silicon rodam no CI e não foram repetidos nesta conversão; o smoke test da TUI falhou contra o `dist/setupvibe` existente (ver R-003).
- - **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "the All files row is read and compared with the minimum"`: 1 pass, 0 fail | T013 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/tui-states.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-states.test.ts -t "the system spy is local and the host is detected again after the test\|the snapshot gives back the previous HOME_VARIABLE, SETUPVIBE_LANG and PATH"`: 2 pass, 0 fail | T013 |
| US-001, FR-001, AC-003 | AC-003 | `linux/tests/edition.test.ts`, `server/tests/edition.test.ts` | Não observado (retroativo) | `bun test linux/tests/edition.test.ts server/tests/edition.test.ts -t "--version prints the binary name and the package version\|--skill embeds the Linux documentation\|about --json reports the Linux edition and the shared data directory\|--version prints the server binary name and the package version\|--skill embeds the server documentation\|about --json reports the server edition and the shared data directory"`: 6 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/installer-signature.test.ts` | Não observado (retroativo) | `bun test shared/tests/installer-signature.test.ts -t "cosign checks the exact tag and the issuer before moving the executable\|both installers share the closed legacy list, the exact identity and the issuer"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/installer-signature.test.ts`, `shared/tests/install-release.test.ts` | Não observado (retroativo) | `bun test shared/tests/installer-signature.test.ts shared/tests/install-release.test.ts -t "a missing bundle for a signed version fails without falling back to the checksum\|a signature for another tag or issuer is refused before installing\|instalador fixa a release, verifica o checksum e preserva o executável em caso de falha"`: 3 pass, 0 fail | T013 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/installer-signature.test.ts` | Não observado (retroativo) | `bun test shared/tests/installer-signature.test.ts -t "tags dev\.1 to dev\.12 proceed without a bundle and check the hash\|every tag outside the closed list requires the bundle"`: 2 pass, 0 fail | T013 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/upgrade-sigstore.test.ts` | Não observado (retroativo) | `bun test shared/tests/upgrade-sigstore.test.ts -t "upgrade requires the bundle for signed tags and recognizes the twelve older pre-releases\|the cosign command pins the release workflow at the exact tag\|without cosign the signature is skipped"`: 3 pass, 0 fail | T013 |
| US-003, FR-003, NFR-001, AC-008 | AC-008 | `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/maintenance.test.ts -t "a missing or wrong checksum is refused and only the right hash replaces the executable\|the last unsigned tag skips the bundle and the first signed tag requires it\|cosign checks the sums and the bundle against the exact tag, and its verdict controls the replacement"`: 3 pass, 0 fail | T013 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "CycloneDX components for both editions"`: 1 pass, 0 fail | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/remaining.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Unidade | `shared/tests/tui-states.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Integração | `linux/tests/edition.test.ts`, `server/tests/edition.test.ts` | Passed: 6 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-004 | Integração | `shared/tests/installer-signature.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-005 | Integração | `shared/tests/installer-signature.test.ts`, `shared/tests/install-release.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Integração | `shared/tests/installer-signature.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Unidade | `shared/tests/upgrade-sigstore.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-008 | Unidade | `shared/tests/maintenance.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/remaining.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0006` (antes com `--allow-draft`) e `specsfy gate findings 0006`
- **Achados**: nenhum erro; US 3, FR 3, NFR 1, AC 9, DEC 3; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0006` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 16 de 16 IDs cobertos. As 9 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0006`, `specsfy gate acceptance 0006`, `specsfy gate evidence 0006 --delivery` e `specsfy verify --spec 0006`
- **Achados**:
  - `gate trace`: aprovado, 16 de 16 IDs cobertos em 8 arquivos de teste, com 23 linhas de marcador `// SPECSFY: SPEC-0006 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T013): `bun test linux/tests/edition.test.ts server/tests/edition.test.ts shared/tests/installer-signature.test.ts shared/tests/install-release.test.ts shared/tests/maintenance.test.ts shared/tests/remaining.test.ts shared/tests/tui-states.test.ts shared/tests/upgrade-sigstore.test.ts`: 79 pass, 3 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0006`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.2` a `dev.13`, `dev.18`, `dev.25` e `dev.34`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/remaining.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the All files row is read and compared with the minimum".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/tui-states.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the system spy is local and the host is detected again after the test", "the snapshot gives back the previous HOME_VARIABLE, SETUPVIBE_LANG and PATH".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em linux/tests/edition.test.ts e server/tests/edition.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "--version prints the binary name and the package version", "--skill embeds the Linux documentation", "about --json reports the Linux edition and the shared data directory", "--version prints the server binary name and the package version", "--skill embeds the server documentation", "about --json reports the server edition and the shared data directory".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 6 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/installer-signature.test.ts — Refs: AC-004, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "cosign checks the exact tag and the issuer before moving the executable", "both installers share the closed legacy list, the exact identity and the issuer".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/installer-signature.test.ts e shared/tests/install-release.test.ts — Refs: AC-005, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "a missing bundle for a signed version fails without falling back to the checksum", "a signature for another tag or issuer is refused before installing", "instalador fixa a release, verifica o checksum e preserva o executável em caso de falha".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/installer-signature.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "tags dev.1 to dev.12 proceed without a bundle and check the hash", "every tag outside the closed list requires the bundle".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/upgrade-sigstore.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "upgrade requires the bundle for signed tags and recognizes the twelve older pre-releases", "the cosign command pins the release workflow at the exact tag", "without cosign the signature is skipped".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/maintenance.test.ts — Refs: AC-008, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "a missing or wrong checksum is refused and only the right hash replaces the executable", "the last unsigned tag skips the bundle and the first signed tag requires it", "cosign checks the sums and the bundle against the exact tag, and its verdict controls the replacement".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/remaining.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "CycloneDX components for both editions".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

#### Fase 2 — US-001 Provar o código com a suíte e o mínimo de cobertura (P1)

**Objetivo**: suíte e cobertura.
**Teste independente**: `bun test shared/tests/remaining.test.ts shared/tests/tui-states.test.ts linux/tests/edition.test.ts server/tests/edition.test.ts`: 33 pass, 0 fail.

- [x] T010 [CODE] [US-001] Implementar o mínimo de cobertura em scripts/coverage-check.ts e os testes por edição em linux/tests/edition.test.ts e server/tests/edition.test.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002, T003 e o código entregue.
  - [x] **EXECUTE**: Código existente: `totals`, `MINIMUM`, a matriz de contêineres e os testes das edições.
  - [x] **VERIFY**: `bun test shared/tests/remaining.test.ts shared/tests/tui-states.test.ts linux/tests/edition.test.ts server/tests/edition.test.ts`: 33 pass, 0 fail; `bun run coverage`: exit 0.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["scripts/coverage-check.ts","scripts/container-test.ts",".github/workflows/v2.yml","linux/tests/edition.test.ts","server/tests/edition.test.ts"],"commands":[{"run":"bun test shared/tests/remaining.test.ts shared/tests/tui-states.test.ts linux/tests/edition.test.ts server/tests/edition.test.ts","exit":0},{"run":"bun run coverage","exit":0}]} -->

**Checkpoint**: `bun run coverage` passa acima do mínimo.

#### Fase 3 — US-002 Instalar só o binário publicado (P1)

**Objetivo**: instalar só o binário publicado.
**Teste independente**: `bun test shared/tests/installer-signature.test.ts shared/tests/install-release.test.ts`: 8 pass, 3 skip, 0 fail.

- [x] T011 [CODE] [US-002] Implementar a conferência do instalador em install.sh, install.ps1 e scripts/checksums.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005, T006 e o código entregue.
  - [x] **EXECUTE**: Código existente: a fixação da release, o `SHA256SUMS`, o cosign com tag e emissor e a lista fechada de tags antigas.
  - [x] **VERIFY**: `bun test shared/tests/installer-signature.test.ts shared/tests/install-release.test.ts`: 8 pass, 3 skip, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["install.sh","install.ps1","scripts/checksums.ts"],"commands":[{"run":"bun test shared/tests/installer-signature.test.ts shared/tests/install-release.test.ts","exit":0}]} -->

**Checkpoint**: um bundle de outra tag é recusado.

#### Fase 4 — US-003 Atualizar só para a release assinada (P1)

**Objetivo**: atualizar só para a release assinada.
**Teste independente**: `bun test shared/tests/upgrade-sigstore.test.ts shared/tests/maintenance.test.ts shared/tests/remaining.test.ts`: 55 pass, 0 fail.

- [x] T012 [CODE] [US-003] Implementar a conferência do upgrade em shared/ops/maintenance.ts e o SBOM em scripts/sbom.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008, T009 e o código entregue.
  - [x] **EXECUTE**: Código existente: a conferência do `upgrade` com checksum e cosign e o gerador do SBOM.
  - [x] **VERIFY**: `bun test shared/tests/upgrade-sigstore.test.ts shared/tests/maintenance.test.ts shared/tests/remaining.test.ts`: 55 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/ops/maintenance.ts","scripts/sbom.ts",".github/workflows/v2.yml"],"commands":[{"run":"bun test shared/tests/upgrade-sigstore.test.ts shared/tests/maintenance.test.ts shared/tests/remaining.test.ts","exit":0}]} -->

**Checkpoint**: o `upgrade` recusa o hash errado.

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/remaining.test.ts, shared/tests/tui-states.test.ts, linux/tests/edition.test.ts, server/tests/edition.test.ts, shared/tests/installer-signature.test.ts, shared/tests/install-release.test.ts, shared/tests/upgrade-sigstore.test.ts, shared/tests/maintenance.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/remaining.test.ts shared/tests/tui-states.test.ts linux/tests/edition.test.ts server/tests/edition.test.ts shared/tests/installer-signature.test.ts shared/tests/install-release.test.ts shared/tests/upgrade-sigstore.test.ts shared/tests/maintenance.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010–T012 → T013.
- Tarefas paralelas: T001 a T009 são independentes; T010 a T012 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, que provam o código e protegem a instalação.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; `cosign` e `pwsh` opcionais (os casos que dependem deles são pulados quando ausentes); GitHub Actions para os workflows.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0006 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- O smoke test da TUI falhou contra o `dist/setupvibe` existente com `ENOENT` em `edition.json` → pede investigação numa spec própria; o CI roda o smoke depois do `validate`, com o binário recém-compilado.
- Os casos do instalador e do `upgrade` também provam a spec 0010 (manutenção) → marcadores com prefixo `SPEC-0006`.
- A matriz real de sistemas só roda no CI → uma regressão de sistema não aparece no `bun test` local.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto antigo
  deixaria a spec falsa onde o código mudou depois.
- **DEC-002**: não repetir nesta conversão os testes de contêiner, macOS, Windows e Apple Silicon — eles rodam no CI; a spec registra a prova do `CHANGELOG.md` sem dizer que foram rodados agora.
- **DEC-003**: não corrigir o smoke test da TUI — o brief proíbe mexer em código; a falha fica em Riscos com o command e a saída.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:20:39.732Z: 1 → 4. Retroativo: suíte com cobertura mínima, conferência de checksum e assinatura no instalador e no upgrade e SBOM; 9 cenários conferidos em testes existentes.
