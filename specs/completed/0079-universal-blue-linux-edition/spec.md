# Especificação integrada: Imagens Universal Blue (Bluefin, Aurora, Bazzite) na edição linux com Homebrew

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0079 |
| Slug | 0079-universal-blue-linux-edition |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-14 |
| Effort rationale | Sistema novo na detecção, nas edições e no instalador shell, Homebrew como gerenciador no Linux e entradas `bluefin` em todo o inventário da edição linux, sem gerenciador nativo. |
| ClickUp Task | 17tr6jhhyfw |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A TUI, a web, a CLI e o MCP mostram o sistema detectado, o plano e os motivos de indisponibilidade que já existem, sem tela nova. |
| Atualizada em | 2026-12-14 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O PR [#14](https://github.com/promovaweb/setupvibe/pull/14), contra a `main`
(v1), pede suporte ao Bluefin, imagem imutável do Fedora (rpm-ostree) da
Universal Blue, com Homebrew. Na v2, o Bluefin, o Aurora e o Bazzite eram
recusados por todas as edições com "This operating system is not supported.".
As demais mudanças do PR (os-release, uname, Swarm, PM2, e-mail) já existem
na v2.

#### Resultado desejado

A edição `linux` roda no Bluefin, no Aurora e no Bazzite, em x64, sem nunca
usar `rpm-ostree install`: as ferramentas vêm do Homebrew que a imagem traz,
do mise e do que a imagem já tem. As edições `server`, `remote` e
`omarchy` recusam essas imagens e indicam `setupvibe linux`, no binário e
no `install.sh`.

#### Métricas de sucesso

- `linuxSystemFromOsRelease` devolve `bluefin` para os três ids.
- Nenhum passo do init e do perfil essencial usa apt-get, dpkg, dnf, pacman
  ou rpm-ostree no sistema `bluefin`.
- Debian, Ubuntu, Mint, Zorin, a família Arch e a Omarchy mantêm os comandos.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: PR #14 → no Bluefin, `/etc/os-release` não serve ao
  `lsb_release`, `dpkg` não existe e o Homebrew substitui o gerenciador
  de pacotes da distribuição.
- **R-002**: `/etc/os-release` das imagens Universal Blue: `ID=bluefin`,
  `ID=aurora` e `ID=bazzite`, todos com `ID_LIKE="fedora"` e
  `VARIANT_ID` com o sabor (`bluefin-dx`, `aurora`, `bazzite-gnome`).
- **R-003**: As imagens trazem o Homebrew em `/home/linuxbrew/.linuxbrew`,
  zsh, Tailscale e OpenSSH; o Docker vem nas imagens DX ou depois de
  `ujust devmode`; os aplicativos gráficos vêm do Flathub.

#### Fontes e contexto consultados

- [PR #14](https://github.com/promovaweb/setupvibe/pull/14).
- Captura `specs/inbox/processed/2026-12-09-153241-pr-14-bluefin-rpm-ostree.md`.
- SPEC-0075 (família Arch na edição linux), que fixou o caminho de um sistema
  novo: detecção, edições, instalador, inventário e manuais.

#### Documentação consultada

- `V2.md`, `linux/docs/README.md` e
  `docs/user/01-instalacao-e-primeiro-uso.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. As fixtures de `/etc/os-release` ficam no teste.

#### Dúvidas respondidas

- **Q**: Camadas com `rpm-ostree install`? → **A**: Não. O sistema fica
  intacto; o item sem caminho fica indisponível com motivo. Decisão do
  orquestrador em 2026-12-14 (pedido do Luiz: zerar pendências).
- **Q**: Fedora Workstation e Silverblue comuns? → **A**: Fora de escopo; só
  as imagens Universal Blue, que trazem o Homebrew.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Detecção das imagens e recusa nas edições `server`, `remote` e `omarchy`.
- Homebrew como gerenciador do sistema `bluefin` no install e no remove.
- Entradas `bluefin` no inventário da edição `linux`.
- `install.sh` com a mesma regra de edições.

#### Fora de escopo

- `rpm-ostree install` e a instalação de Flatpaks.
- Fedora sem a imagem Universal Blue e arm64.
- Teste em contêiner: a imagem é bootc e não roda o systemd do teste.

#### Atores

- **Pessoa usuária de Bluefin, Aurora ou Bazzite**: roda a edição `linux`.

### 4. Princípios e restrições do projeto

- **PR-001**: Nenhum comando apt-get, dpkg, dnf, pacman ou rpm-ostree roda no
  sistema `bluefin`.
- **PR-002**: Homebrew sem casks no Linux: o cask é só do macOS.

### 5. Histórias de usuário

#### US-001 — Reconhecer as imagens e indicar a edição linux (P1)

Como pessoa usuária de Bluefin, Aurora ou Bazzite, quero que o SetupVibe
reconheça meu sistema e me leve à edição `linux`, para ter um caminho de
instalação.

**Por que P1**: sem detecção nenhum item instala.
**Teste independente**: `bun test shared/tests/bluefin.test.ts -t detection`.
**Requisitos**: FR-001, FR-002, NFR-001

#### US-002 — Instalar pelo Homebrew sem mexer na imagem (P1)

Como pessoa usuária de uma imagem imutável, quero que os itens venham do
Homebrew e do mise, sem camadas do rpm-ostree, para manter as atualizações
atômicas da imagem.

**Por que P1**: é o valor da edição nessas imagens.
**Teste independente**: `bun test shared/tests/bluefin.test.ts -t Homebrew`.
**Requisitos**: FR-003, FR-004, NFR-001

### 6. Cenários BDD de aceite

#### AC-001 — As imagens são o sistema bluefin da edição linux

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-001
Feature: Detecção das imagens Universal Blue

  Scenario: Bluefin, Aurora e Bazzite em x64
    Given o /etc/os-release do Bluefin, do Aurora e do Bazzite
    When o SetupVibe classifica o sistema
    Then o sistema é "bluefin" e a edição linux aceita sem versão mínima
    And o Fedora comum continua sem suporte
```

#### AC-002 — Outras edições e o instalador recusam

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-002
Feature: Edições nas imagens Universal Blue

  Scenario: server, remote e omarchy no Bazzite
    Given um Bazzite
    When a pessoa escolhe server, remote ou omarchy, no binário ou no install.sh
    Then a edição recusa com código 11 e cita "setupvibe linux"
    And a primeira execução sugere a edição linux
```

#### AC-003 — Homebrew no lugar do gerenciador da distribuição

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-003
Feature: Homebrew no sistema bluefin

  Scenario: init e perfil essencial
    Given o sistema bluefin
    When o SetupVibe monta o init e o perfil essencial
    Then nenhum passo usa apt-get, dpkg, dnf, pacman ou rpm-ostree
    And as fórmulas saem com "brew install" e o remove com "brew uninstall"
```

#### AC-004 — Inventário resolvido nas imagens

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-004
Feature: Inventário nas imagens

  Scenario: todos os itens da edição linux
    Given o inventário da edição linux
    When cada item é resolvido para o sistema bluefin
    Then nenhum item usa o método native nem pacotes de sistema
    And nenhum item usa cask
```

#### AC-005 — O que a imagem já tem

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-005
Feature: Itens da imagem

  Scenario: zsh, Docker, Tailscale e OpenSSH
    Given o sistema bluefin
    When zsh, docker, tailscale e openssh-server são resolvidos
    Then aparecem como já instalados, com a nota de como ativar
    And a nota do Docker cita ujust devmode
```

#### AC-006 — Indisponível com motivo

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-006
Feature: Itens sem caminho nas imagens

  Scenario: ufw, fail2ban, unattended-upgrades e calibre
    Given o sistema bluefin
    When esses itens são resolvidos
    Then ficam indisponíveis com o motivo
    And o motivo do Calibre aponta o Flathub
```

#### AC-007 — Fedora comum e arm64 continuam fora

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-007
Feature: Limites da detecção

  Scenario: Fedora Silverblue e Bluefin em arm64
    Given o /etc/os-release do Fedora Silverblue e de um Bluefin em arm64
    When o SetupVibe classifica o sistema
    Then o Silverblue recebe "This operating system is not supported."
    And o Bluefin em arm64 é recusado pela arquitetura
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `isUniversalBlueOsRelease` reconhece `ID` igual a `bluefin`,
  `aurora` ou `bazzite`; `linuxSystemFromOsRelease` devolve `bluefin`.
- **FR-002**: A edição `linux` aceita o sistema `bluefin` em x64, sem
  versão mínima; `server`, `remote` e `omarchy` recusam com
  `BLUEFIN_ONLY_LINUX`, que cita `setupvibe linux`; `suggestedEdition`
  sugere `linux`; o `install.sh` aplica a mesma regra.
- **FR-003**: No sistema `bluefin`, o install usa `brew install` com
  `HOMEBREW_NO_AUTO_UPDATE` e `NONINTERACTIVE`, o refresh não existe e o
  remove usa `brew uninstall`; as chaves de instalação são `bluefin`,
  `linux`, `unix` e `all`.
- **FR-004**: `linux/inventory.json` tem `bluefin` nos sistemas e uma
  entrada `bluefin` por item com `debian-family`: fórmula do Homebrew,
  `preinstalled` com nota ou `unsupported` com motivo.

#### Não funcionais

- **NFR-001**: Debian, Ubuntu, Mint, Zorin, a família Arch e a Omarchy mantêm
  os comandos; `bun test` e `bun run docs:coverage` em 100%.
  **Verificação**: `bun test shared/tests/bluefin.test.ts
  shared/tests/arch-family.test.ts shared/tests/system.test.ts`.

#### Erros e casos-limite

- `ID=fedora` com `VARIANT_ID=silverblue` não é `bluefin`.
- Imagem sem DX: o Docker aparece como já instalado com a nota de
  `ujust devmode`; o `check` mostra a falta se o comando não existir.
- Playwright: sem `--with-deps`, que só conhece APT; as imagens de desktop
  trazem as bibliotecas do Chromium.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- Bun 1.4.5 e TypeScript. `resolveInstall` escolhe a entrada pela chave do
  sistema; o método `brew` já existe para o macOS.

#### Arquitetura e módulos

- `shared/system/detect.ts`: sistema `bluefin`, `BLUEFIN_ONLY_LINUX`.
- `shared/inventory.ts` e `shared/inventory.schema.json`: sistema `bluefin`.
- `shared/install/methods.ts`: `brew install` como comando nativo.
- `shared/ops/inventory-ops.ts`: remove com `brew uninstall`.
- `shared/commands/edition.ts`: recusas e sugestão.
- `platforms/base.ts`: `LINUX_SYSTEMS` com `bluefin`.
- `install.sh`: imagens Universal Blue.

#### Migrations

- Não aplicável.

#### Models

- `System` ganha `bluefin`.

#### Controllers e casos de uso

- `editionRefusal`, `suggestedEdition`, `initPlan`, `autoPlan`, `removePlan`.

#### Views e experiência

- Não aplicável: a TUI e a web mostram plano e motivos já calculados.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/<estado>/0079-universal-blue-linux-edition/spec.md
shared/system/detect.ts
shared/inventory.ts
shared/inventory.schema.json
shared/install/methods.ts
shared/ops/inventory-ops.ts
shared/commands/edition.ts
platforms/base.ts
linux/inventory.json
install.sh
shared/tests/bluefin.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| `InstallEntry` | chave `bluefin` no item | `brew`, `preinstalled` com nota ou `unsupported` com motivo | Item do inventário |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| `DetectedSystem` | os-release lido | classificação | `bluefin` | Fedora comum continua sem suporte |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. Nenhuma tela muda.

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

- Não aplicável: detecção, plano e inventário.

#### APIs expostas

- `BLUEFIN_ONLY_LINUX`, `UNIVERSAL_BLUE_IDS`, `isUniversalBlueOsRelease`.

#### APIs externas utilizadas

- Homebrew no Linux, que acompanha as imagens.

#### Documentação das APIs consultadas

- `shared/docs/system-and-state.md`.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: `shared/tests/bluefin.test.ts` (13 casos).
- **Integração/contrato**: `install.sh` em modo `SETUPVIBE_INSTALL_DRY_RUN`.
- **BDD/aceite**: AC-001 a AC-007 na seção 6.
- **Runner TDD**: `bun test`.
- **E2E**: não aplicável (DEC-002).
- **Verificação manual**: leitura dos manuais alterados.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-001, AC-001 | AC-001 | detecção das três imagens e do Fedora comum | `git stash` e `bun test shared/tests/bluefin.test.ts`: 10 de 13 casos falhando | 13 pass, 0 fail | `bun test` completo |
| US-001, FR-002, NFR-001, AC-002 | AC-002 | recusas, sugestão e `install.sh` | mesmo RED | 13 pass | idem |
| US-002, FR-003, NFR-001, AC-003 | AC-003 | sem apt, dnf, pacman e rpm-ostree; brew install e uninstall | mesmo RED | 13 pass | idem |
| US-002, FR-003, FR-004, AC-004 | AC-004 | inventário sem native e sem cask | mesmo RED | 13 pass | idem |
| US-002, FR-004, NFR-001, AC-005 | AC-005 | zsh, Docker, Tailscale e OpenSSH já instalados | mesmo RED | 13 pass | idem |
| US-002, FR-004, NFR-001, AC-006 | AC-006 | indisponíveis com motivo, Calibre no Flathub | mesmo RED | 13 pass | idem |
| US-001, FR-001, FR-002, NFR-001, AC-007 | AC-007 | Fedora Silverblue sem suporte e arm64 recusado | mesmo RED | 13 pass | idem |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-007 | Unidade | `shared/tests/bluefin.test.ts` | Passed |
| FR-002 | AC-001, AC-002, AC-007 | Unidade, contrato | `shared/tests/bluefin.test.ts` | Passed |
| FR-003 | AC-003, AC-004, AC-005, AC-006 | Unidade | `shared/tests/bluefin.test.ts` | Passed |
| FR-004 | AC-003, AC-004, AC-005, AC-006 | Unidade | `shared/tests/bluefin.test.ts` | Passed |
| NFR-001 | AC-001 a AC-007 | Regressão | `bun test`, `bun run docs:coverage` | Passed |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `specsfy gate spec 0079`
- **Achados**: sem erros nem avisos (US=2, FR=4, NFR=1, AC=7).

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `specsfy gate tasks 0079`
- **Achados**: tarefas T001 a T012 validadas; RED com 10 de 13 casos falhando no HEAD.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `specsfy gate trace 0079` e `specsfy gate acceptance 0079`
- **Achados**: `bun test shared/tests/bluefin.test.ts` com 13 pass e 0 fail;
  `bun run typecheck` sem erros; `bun run docs:coverage` em 100% nas 7
  edições e nos 2 idiomas. Na suíte completa, só os quatro casos do
  preflight de disco desta máquina falham, igual no HEAD.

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

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 os casos de detecção das três imagens em shared/tests/bluefin.test.ts — Refs: AC-001, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Lido o Gherkin do AC-001.
  - [x] **EXECUTE**: Casos com o marcador `SPECSFY: SPEC-0079 AC-001`.
  - [x] **VERIFY**: RED: 10 de 13 casos falhando no HEAD.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Fixtures de os-release no próprio teste.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 os casos de recusas, sugestão e install.sh em shared/tests/bluefin.test.ts — Refs: AC-002, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Lido o Gherkin do AC-002.
  - [x] **EXECUTE**: Casos com o marcador `SPECSFY: SPEC-0079 AC-002`.
  - [x] **VERIFY**: RED: 10 de 13 casos falhando no HEAD.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Fixtures de os-release no próprio teste.

- [x] T003 [TEST] [TDD] [US-002] Derivar do AC-003 os casos de Homebrew sem apt, dnf, pacman e rpm-ostree em shared/tests/bluefin.test.ts — Refs: AC-003, US-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Lido o Gherkin do AC-003.
  - [x] **EXECUTE**: Casos com o marcador `SPECSFY: SPEC-0079 AC-003`.
  - [x] **VERIFY**: RED: 10 de 13 casos falhando no HEAD.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Fixtures de os-release no próprio teste.

- [x] T004 [TEST] [TDD] [US-002] Derivar do AC-004 os casos de inventário sem native e sem cask em shared/tests/bluefin.test.ts — Refs: AC-004, US-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Lido o Gherkin do AC-004.
  - [x] **EXECUTE**: Casos com o marcador `SPECSFY: SPEC-0079 AC-004`.
  - [x] **VERIFY**: RED: 10 de 13 casos falhando no HEAD.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Fixtures de os-release no próprio teste.

- [x] T005 [TEST] [TDD] [US-002] Derivar do AC-005 os casos de itens que a imagem já tem em shared/tests/bluefin.test.ts — Refs: AC-005, US-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Lido o Gherkin do AC-005.
  - [x] **EXECUTE**: Casos com o marcador `SPECSFY: SPEC-0079 AC-005`.
  - [x] **VERIFY**: RED: 10 de 13 casos falhando no HEAD.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Fixtures de os-release no próprio teste.

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 os casos de itens indisponíveis com motivo em shared/tests/bluefin.test.ts — Refs: AC-006, US-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Lido o Gherkin do AC-006.
  - [x] **EXECUTE**: Casos com o marcador `SPECSFY: SPEC-0079 AC-006`.
  - [x] **VERIFY**: RED: 10 de 13 casos falhando no HEAD.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Fixtures de os-release no próprio teste.

- [x] T007 [TEST] [TDD] [US-001] Derivar do AC-007 os casos de Fedora comum e arm64 fora em shared/tests/bluefin.test.ts — Refs: AC-007, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Lido o Gherkin do AC-007.
  - [x] **EXECUTE**: Casos com o marcador `SPECSFY: SPEC-0079 AC-007`.
  - [x] **VERIFY**: RED: 10 de 13 casos falhando no HEAD.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Fixtures de os-release no próprio teste.

#### Fase 2 — US-001 Detecção e edições (P1)

- [x] T008 [CODE] [US-001] Implementar o sistema bluefin e as recusas em shared/system/detect.ts e shared/commands/edition.ts — Refs: AC-001, AC-002, AC-007, US-001, FR-001, FR-002, NFR-001 — Depends: T001, T002, T007
  - [x] **PREP**: RED confirmado.
  - [x] **EXECUTE**: `bluefin` em `linuxSystemFromOsRelease`, `BLUEFIN_ONLY_LINUX`, recusas, sugestão e `SUPPORTED_ARCHES`.
  - [x] **VERIFY**: `bun test shared/tests/bluefin.test.ts shared/tests/system.test.ts`.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: `platform-editions.test.ts` passou a listar `bluefin`.
  <!-- specsfy:evidence {"task":"T008","refs":["US-001","FR-001","FR-002","NFR-001","AC-001","AC-002","AC-007"],"files":["shared/system/detect.ts","shared/commands/edition.ts","shared/tests/platform-editions.test.ts"],"commands":[{"run":"bun test shared/tests/bluefin.test.ts shared/tests/system.test.ts shared/tests/platform-editions.test.ts","exit":0}]} -->

- [x] T009 [CODE] [US-001] Aplicar a regra das imagens em ./install.sh — Refs: AC-002, US-001, FR-002, NFR-001 — Depends: T008
  - [x] **PREP**: Lida a regra da família Arch.
  - [x] **EXECUTE**: `ID` igual a bluefin, aurora ou bazzite com server, remote ou omarchy sai com 11.
  - [x] **VERIFY**: `sh -n install.sh` e os dois casos do instalador.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Mesmo `SETUPVIBE_OS_RELEASE` dos testes da família Arch.
  <!-- specsfy:evidence {"task":"T009","refs":["US-001","FR-002","NFR-001","AC-002"],"files":["install.sh"],"commands":[{"run":"bun test shared/tests/bluefin.test.ts","exit":0}]} -->

#### Fase 3 — US-002 Homebrew (P1)

- [x] T010 [CODE] [US-002] Implementar brew install e brew uninstall em shared/install/methods.ts e shared/ops/inventory-ops.ts — Refs: AC-003, AC-004, AC-006, US-002, FR-003, FR-004, NFR-001 — Depends: T003, T004, T006
  - [x] **PREP**: Mapeados `nativeInstallCmd`, `nativeRefreshCmd` e o remove.
  - [x] **EXECUTE**: `brew install` no sistema `bluefin`, sem refresh, e `brew uninstall` no remove; `System` e schema com `bluefin`.
  - [x] **VERIFY**: `bun test shared/tests/bluefin.test.ts`.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Chromium do Playwright sem `--with-deps`, com o teste do `auto` atualizado.
  <!-- specsfy:evidence {"task":"T010","refs":["US-002","FR-003","FR-004","NFR-001","AC-003","AC-004","AC-006"],"files":["shared/install/methods.ts","shared/ops/inventory-ops.ts","shared/inventory.ts","shared/inventory.schema.json","shared/tests/auto.test.ts"],"commands":[{"run":"bun test shared/tests/bluefin.test.ts shared/tests/auto.test.ts","exit":0}]} -->

- [x] T011 [CODE] [US-002] Acrescentar as entradas bluefin em linux/inventory.json — Refs: AC-004, AC-005, AC-006, US-002, FR-004, NFR-001 — Depends: T005, T006, T010
  - [x] **PREP**: Listados os 23 itens sem entrada que sirva ao `bluefin`.
  - [x] **EXECUTE**: Fórmulas do Homebrew, itens já instalados com nota e indisponíveis com motivo.
  - [x] **VERIFY**: `bun test shared/tests/bluefin.test.ts`.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: `LINUX_SYSTEMS` com `bluefin` em `platforms/base.ts`.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-004","NFR-001","AC-004","AC-005","AC-006"],"files":["linux/inventory.json","platforms/base.ts"],"commands":[{"run":"bun test shared/tests/bluefin.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T012 [DOC] [US-001] Atualizar os manuais em linux/docs/README.md e docs/user/01-instalacao-e-primeiro-uso.md e rodar a regressão — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007 — Depends: T008, T009, T010, T011
  - [x] **PREP**: Localizadas as linhas da família Arch nos manuais.
  - [x] **EXECUTE**: Imagens Universal Blue nos manuais, nos guias e na variável `SETUPVIBE_OS_RELEASE` das configurações.
  - [x] **VERIFY**: `bun run docs:coverage` em 100% e `bun test`.
  - [x] **VISUAL**: Não aplicável: detecção, plano e inventário, sem superfície visual.
  - [x] **EVIDENCE**: Registrar comando, resultado e IDs nas seções 11 a 13.
  - [x] **IMPROVE**: Paridade pt-BR e en.

### 15. Ordem de execução

- Caminho crítico: T001 a T007 → T008 → T009; T003, T004 → T010 → T011 → T012.
- Tarefas paralelas: T001 a T007; T008 e T010.
- Estratégia de MVP: US-001 e US-002 juntas.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Homebrew em `/home/linuxbrew/.linuxbrew`, presente nas imagens.

#### Riscos

- Uma imagem Universal Blue com outro `ID` não é reconhecida; a recusa
  genérica continua valendo.
- O `brew` precisa estar no `PATH` da sessão, como as imagens configuram.

#### Suposições

- As imagens seguem trazendo o Homebrew, o zsh, o Tailscale e o OpenSSH.

### 17. Decisões

- **DEC-001**: Bluefin, Aurora e Bazzite rodam a edição `linux` com o sistema
  `bluefin`, pelo Homebrew e pelo mise, sem `rpm-ostree install`. Decisão do
  orquestrador em 2026-12-14 (pedido do Luiz: zerar pendências).
- **DEC-002**: Sem teste em contêiner: a imagem bootc não sobe o systemd no
  harness; a cobertura fica nos testes de unidade e do instalador.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
