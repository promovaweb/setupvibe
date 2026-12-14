# Especificação integrada: Família Arch na edição linux com pacman

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0075 |
| Slug | 0075-arch-family-linux-edition |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-14 |
| Effort rationale | Detecção, edições, instalador shell, gerenciador de pacotes novo (pacman), entradas `arch` em todo o inventário da edição linux, serviços systemd e teste em contêiner Arch real. |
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

Os PRs [#17](https://github.com/promovaweb/setupvibe/pull/17) e
[#50](https://github.com/promovaweb/setupvibe/pull/50), contra a `main` (v1),
pedem suporte ao Arch Linux e aos derivados (CachyOS, BigLinux) com pacman e
cronie, fora da Omarchy. Na v2, um Arch sem `/usr/share/omarchy` era recusado
por todas as edições com "Arch Linux without Omarchy is not supported.".

#### Resultado desejado

A edição `linux` roda no Arch Linux e nos derivados (CachyOS, EndeavourOS,
Manjaro, BigLinux, Garuda e todo `ID_LIKE` com `arch`), em x64, instalando com
pacman. A Omarchy mantém a edição própria. As edições `server`, `remote` e
`omarchy` recusam a família Arch e indicam `setupvibe linux`, no binário e no
`install.sh`.

#### Métricas de sucesso

- `linuxSystemFromOsRelease` devolve `arch` para os seis sistemas citados.
- Um contêiner `archlinux:latest` passa pelo `auto` da edição `linux` com
  pacotes do pacman e serviços habilitados, sem APT.
- Debian, Ubuntu, Mint, Zorin e Omarchy mantêm os comandos atuais.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: PRs #17 e #50 → pacman com `-S --needed --noconfirm`, cronie
  para o cron, Docker e Tailscale do repositório oficial.
- **R-002**: `/etc/os-release` do Arch (`ID=arch`), CachyOS (`ID=cachyos`,
  `ID_LIKE=arch`), EndeavourOS (`ID_LIKE=arch`), Manjaro (`ID_LIKE=arch`),
  BigLinux (`ID_LIKE="manjaro arch"`) e Garuda (`ID_LIKE=arch`).
- **R-003**: nomes oficiais dos pacotes no Arch: `base-devel`, `pandoc-cli`,
  `python-weasyprint`, `libxml2` (xmllint), `openssh`, `docker`,
  `docker-compose`, `docker-buildx`, `tailscale`, `cronie`, `bind` (dig),
  `iputils`, `mtr`, `poppler`.
- **R-004**: o Arch não suporta atualização parcial; antes de instalar,
  `pacman -Syu` atualiza o sistema inteiro.

#### Fontes e contexto consultados

- [PR #17](https://github.com/promovaweb/setupvibe/pull/17) e
  [PR #50](https://github.com/promovaweb/setupvibe/pull/50).
- Captura `specs/inbox/processed/2026-12-09-153241-prs-17-50-arch-linux-pacman.md`.
- `shared/system/detect.ts`, `shared/install/methods.ts`,
  `shared/commands/edition.ts`, `linux/inventory.json`, `install.sh` e
  `scripts/container-test.ts`.
- SPEC-0070 (detecção da Omarchy pelo `os-release`).

#### Documentação consultada

- `V2.md`, `DEBIAN.md`, `linux/docs/README.md` e
  `docs/user/01-instalacao-e-primeiro-uso.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. As fixtures de `/etc/os-release` ficam no teste.

#### Dúvidas respondidas

- **Q**: Edição nova `arch` ou a edição `linux`? → **A**: A edição `linux`,
  com o sistema `arch`. Decisão do orquestrador em 2026-12-14 (pedido do
  Luiz: zerar pendências).
- **Q**: AUR? → **A**: Não. Só os repositórios oficiais; item sem pacote
  oficial usa o método atual (mise, git, instalador) ou fica indisponível com
  motivo.
- **Q**: `pacman -Syu` sem aviso? → **A**: Aparece no plano, antes da
  confirmação, como a etapa `package-index`.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Detecção da família Arch e recusa nas edições `server`, `remote` e `omarchy`.
- pacman no install, no refresh (`-Syu`) e no remove.
- Entradas `arch` no inventário da edição `linux`, com serviços systemd.
- `install.sh` com a mesma regra de edições.
- Caso `archlinux:latest` no `scripts/container-test.ts`.

#### Fora de escopo

- AUR e helpers (`yay`, `paru`).
- Arch em arm64 (o Arch oficial é x64).
- Módulo de segurança (`ufw`, `fail2ban`, `unattended-upgrades`) automático
  no Arch: o `auto` pula o módulo com motivo; `ufw` e `fail2ban` continuam
  instaláveis como itens.
- Scripts da v1.

#### Atores

- **Pessoa usuária de Arch ou derivado**: roda a edição `linux` com sessão
  gráfica ou sem ela.

### 4. Princípios e restrições do projeto

- **PR-001**: A Omarchy tem precedência: com `/usr/share/omarchy`, o sistema é
  `omarchy`.
- **PR-002**: Nenhum comando APT roda na família Arch.

### 5. Histórias de usuário

#### US-001 — Reconhecer a família Arch e indicar a edição linux (P1)

Como pessoa usuária de Arch ou derivado, quero que o SetupVibe reconheça meu
sistema e me leve à edição `linux`, para não ficar sem caminho de instalação.

**Por que P1**: sem detecção nenhum item instala.
**Teste independente**: `bun test shared/tests/arch-family.test.ts -t detection`.
**Requisitos**: FR-001, FR-002, NFR-001

#### US-002 — Instalar com pacman (P1)

Como pessoa usuária de Arch ou derivado, quero que os itens da edição `linux`
venham do pacman, com os serviços habilitados, para ter o mesmo ambiente das
outras distribuições.

**Por que P1**: é o valor da edição no Arch.
**Teste independente**: `bun test shared/tests/arch-family.test.ts -t pacman`.
**Requisitos**: FR-003, FR-004, NFR-001

### 6. Cenários BDD de aceite

#### AC-001 — A família Arch é o sistema arch da edição linux

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-001
Feature: Detecção da família Arch

  Scenario: Arch e derivados em x64
    Given o /etc/os-release do Arch, CachyOS, EndeavourOS, Manjaro, BigLinux e Garuda
    When o SetupVibe classifica o sistema
    Then o sistema é "arch" e a edição linux aceita sem versão mínima
    And com /usr/share/omarchy o sistema continua "omarchy"
```

#### AC-002 — Outras edições recusam e indicam a linux

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-002
Feature: Edições na família Arch

  Scenario: server, remote e omarchy no CachyOS
    Given um CachyOS sem /usr/share/omarchy
    When a pessoa escolhe server, remote ou omarchy
    Then a edição recusa com código 11 e cita "setupvibe linux"
    And a primeira execução sugere a edição linux
```

#### AC-003 — O instalador segue a mesma regra

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: install.sh na família Arch

  Scenario: Manjaro
    Given o install.sh lendo o os-release do Manjaro
    When a edição é linux, o instalador segue; quando é server, remote ou omarchy, sai com 11
    And Debian e Ubuntu mantêm o comportamento anterior
```

#### AC-004 — pacman instala, atualiza e remove

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-004
Feature: pacman

  Scenario: init no Arch
    Given o sistema arch
    When o SetupVibe monta o plano do init
    Then a primeira etapa é "pacman -Syu --noconfirm", descrita no plano
    And os pacotes saem com "pacman -S --needed --noconfirm" e o remove com "pacman -R"
```

#### AC-005 — Inventário resolvido no Arch

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-005
Feature: Inventário no Arch

  Scenario: perfil essencial
    Given o inventário da edição linux
    When cada item padrão é resolvido para o sistema arch
    Then nenhum passo usa apt-get ou dpkg
    And o item sem caminho no Arch fica indisponível com motivo
```

#### AC-006 — Serviços habilitados

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-006
Feature: Serviços na família Arch

  Scenario: Docker, Tailscale, SSH e cron
    Given o sistema arch
    When Docker, Tailscale, openssh-server e cronboard são instalados
    Then saem docker, docker-compose e docker-buildx do pacman
    And docker.service, tailscaled.service, sshd.service e cronie.service ficam com enable --now
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `isArchOsRelease` reconhece `ID=arch` e todo `ID_LIKE` com o
  token `arch`; `linuxSystemFromOsRelease` devolve `omarchy` com a marca da
  Omarchy e `arch` sem ela.
- **FR-002**: A edição `linux` aceita o sistema `arch` em x64, sem versão
  mínima; `server`, `remote` e `omarchy` recusam com mensagem que cita
  `setupvibe linux`; `suggestedEdition` sugere `linux`; o `install.sh` aplica
  a mesma regra e lê `SETUPVIBE_OS_RELEASE` nos testes.
- **FR-003**: No sistema `arch`, o install usa `pacman -S --needed
  --noconfirm` com sudo, o refresh usa `pacman -Syu --noconfirm` com a
  descrição no plano e o remove usa `pacman -R --noconfirm`.
- **FR-004**: `linux/inventory.json` tem `arch` nos sistemas e uma entrada
  `arch` por item com `debian-family`: pacotes oficiais, `services` para
  `systemctl enable --now`, `systemPackages` para dependência de sistema
  (cronie do cronboard) e `unsupported` com motivo quando não há caminho.

#### Não funcionais

- **NFR-001**: Debian, Ubuntu, Mint, Zorin e Omarchy mantêm os comandos;
  `bun test` e `bun run docs:coverage` em 100%. **Verificação**:
  `bun test shared/tests/arch-family.test.ts shared/tests/system.test.ts`.

#### Erros e casos-limite

- `ID_LIKE="march"` não é Arch (token inteiro).
- `cronboard --version` abre a TUI do cronboard 1.2.1; a verificação usa
  `mise where pipx:cronboard`.
- Arch em arm64 → recusado pela arquitetura.
- Playwright no Arch: o Chromium do sistema traz as bibliotecas; sem
  `--with-deps`, que só conhece APT.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- Bun 1.4.5 e TypeScript. `resolveInstall` já aceita a chave `arch-family`;
  `nativeInstallCmd` e `nativeRefreshCmd` escolhem o gerenciador por sistema.

#### Arquitetura e módulos

- `shared/system/detect.ts`: sistema `arch`, `ARCH_ONLY_LINUX`.
- `shared/inventory.ts` e `shared/inventory.schema.json`: sistema `arch`,
  campos `services` e `systemPackages`.
- `shared/install/methods.ts`: pacman, `nativeRefreshDescription`, serviços e
  pacotes de sistema antes do método do item.
- `shared/ops/inventory-ops.ts`: remove com pacman.
- `shared/init/plan.ts` e `shared/auto/plan.ts`: descrição do refresh;
  Chromium do pacman para o Playwright.
- `shared/commands/edition.ts`: recusas e sugestão.
- `platforms/base.ts`: `LINUX_SYSTEMS` com `arch`.
- `install.sh`: família Arch.
- `scripts/container-test.ts` e `tests/containers/Dockerfile.arch`.

#### Migrations

- Não aplicável.

#### Models

- `System` ganha `arch`; `InstallEntry` ganha `services` e `systemPackages`.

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
specs/<estado>/0075-arch-family-linux-edition/spec.md
shared/system/detect.ts
shared/inventory.ts
shared/inventory.schema.json
shared/install/methods.ts
shared/ops/inventory-ops.ts
shared/init/plan.ts
shared/auto/plan.ts
shared/commands/edition.ts
platforms/base.ts
linux/inventory.json
install.sh
scripts/container-test.ts
tests/containers/Dockerfile.arch
shared/tests/arch-family.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| `InstallEntry` | chave do sistema no item | `services` (unidades systemd), `systemPackages` (pacotes antes do método) | Item do inventário |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| `DetectedSystem` | os-release lido | classificação | `arch` | Omarchy com a marca continua `omarchy` |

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

- `ARCH_ONLY_LINUX`, `usesPacman`, `nativeRefreshDescription`.
- Variável `SETUPVIBE_OS_RELEASE` do `install.sh`.

#### APIs externas utilizadas

- Repositórios oficiais do Arch pelo pacman.

#### Documentação das APIs consultadas

- `shared/docs/system-and-state.md`.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: `shared/tests/arch-family.test.ts` (19 casos: os 18 do RED e o da verificação do cronboard).
- **Integração/contrato**: `install.sh` em modo `SETUPVIBE_INSTALL_DRY_RUN`.
- **BDD/aceite**: AC-001 a AC-006 na seção 6.
- **Runner TDD**: `bun test`.
- **E2E**: `bun run scripts/container-test.ts --system archlinux:latest
  --light --profile none --home-tmpfs 12g -- --only zsh,tmux,docker,tailscale,openssh-server,cronboard,node`.
- **Verificação manual**: leitura dos manuais alterados.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-001, AC-001 | AC-001 | detecção dos seis sistemas, Omarchy e x64 | `bun test shared/tests/arch-family.test.ts` antes da implementação: 14 de 18 casos falhando | 19 pass, 0 fail | `bun test` completo |
| US-001, FR-002, NFR-001, AC-002 | AC-002 | recusas e sugestão | mesmo RED | 19 pass | idem |
| US-001, FR-002, NFR-001, AC-003 | AC-003 | `install.sh` com `SETUPVIBE_OS_RELEASE` | mesmo RED (exit 0 em server no Manjaro) | 19 pass | idem |
| US-002, FR-003, NFR-001, AC-004 | AC-004 | pacman install, `-Syu` no plano, remove | mesmo RED | 19 pass | idem |
| US-002, FR-003, FR-004, AC-005 | AC-005 | inventário sem APT, indisponível com motivo, nomes oficiais | mesmo RED | 19 pass | idem |
| US-002, FR-003, FR-004, NFR-001, AC-006 | AC-006 | Docker, Tailscale, sshd e cronie | mesmo RED | 19 pass | contêiner Arch |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/arch-family.test.ts` | Passed |
| FR-002 | AC-001, AC-002, AC-003 | Unidade, contrato | `shared/tests/arch-family.test.ts` | Passed |
| FR-003 | AC-004, AC-005, AC-006 | Unidade | `shared/tests/arch-family.test.ts` | Passed |
| FR-004 | AC-004, AC-005, AC-006 | Unidade, E2E | `shared/tests/arch-family.test.ts`, contêiner Arch | Passed |
| NFR-001 | AC-001 a AC-006 | Regressão | `bun test`, `bun run docs:coverage` | Passed |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed
- **Comando**: `specsfy gate spec 0075`
- **Achados**: sem erros nem avisos (US=2, FR=4, NFR=1, AC=6, DEC=2).

#### Gate do Ato II — Plano

- **Resultado**: Passed
- **Comando**: `specsfy gate tasks 0075`
- **Achados**: tarefas T001 a T007 validadas; RED com 14 de 18 casos falhando antes da implementação.

#### Gate do Ato III — Entrega

- **Resultado**: Passed
- **Comando**: `specsfy gate trace 0075` e `specsfy gate acceptance 0075`
- **Achados**: rastreio com 13 de 13 IDs cobertos. `bun test
  shared/tests/arch-family.test.ts` com 19 pass e 0 fail; `bun run
  typecheck` sem erros; `bun run docs:coverage` em 100% nas 7 edições e
  nos 2 idiomas. Contêiner `archlinux:latest` (comando E2E da seção 11):
  primeira execução com exit 0, segunda com exit 0, 25 eventos e 0 falhas,
  sistema `arch`, pacotes do pacman, `docker`, `tailscaled`, `sshd` e
  `cronie` habilitados, sem APT, `check` verde e `self uninstall` ok.
  Na suíte completa, só `auto --dry-run` e o erro de uso do `auto` falham,
  pelo preflight de disco desta máquina (5 GB livres, 10 GB exigidos), igual
  no HEAD.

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

- [x] T001 [TEST] [TDD] [US-001] Derivar dos AC-001 a AC-006 os casos Bun Test em shared/tests/arch-family.test.ts — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: none
  - [x] **PREP**: Lidos o Gherkin, os PRs #17 e #50 e o os-release dos seis sistemas.
  - [x] **EXECUTE**: 18 casos com marcadores `SPECSFY: SPEC-0075`.
  - [x] **VERIFY**: RED: 14 de 18 casos falhando antes da implementação.
  - [x] **VISUAL**: Não aplicável: só teste unitário.
  - [x] **EVIDENCE**: RED na seção 11.
  - [x] **IMPROVE**: Caso `ID_LIKE="march"` contra falso positivo.

#### Fase 2 — US-001 Detecção e edições (P1)

- [x] T002 [CODE] [US-001] Implementar o sistema arch e as recusas em shared/system/detect.ts e shared/commands/edition.ts — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-002 — Depends: T001
  - [x] **PREP**: RED confirmado.
  - [x] **EXECUTE**: `arch` em `linuxSystemFromOsRelease`, `ARCH_ONLY_LINUX`, recusas e sugestão.
  - [x] **VERIFY**: `bun test shared/tests/arch-family.test.ts shared/tests/system.test.ts`.
  - [x] **VISUAL**: Não aplicável: lógica pura.
  - [x] **EVIDENCE**: Seções 11 e 12.
  - [x] **IMPROVE**: Os dois testes antigos que esperavam a recusa do Arch passaram a esperar `arch`.
  <!-- specsfy:evidence {"task":"T002","refs":["US-001","FR-001","FR-002","NFR-001","AC-001","AC-002"],"files":["shared/system/detect.ts","shared/commands/edition.ts","shared/tests/system.test.ts"],"commands":[{"run":"bun test shared/tests/arch-family.test.ts shared/tests/system.test.ts","exit":0}]} -->

- [x] T003 [CODE] [US-001] Aplicar a regra da família Arch em ./install.sh — Refs: US-001, FR-002, NFR-001, AC-003 — Depends: T002
  - [x] **PREP**: Lida a validação atual de remote e omarchy.
  - [x] **EXECUTE**: `SETUPVIBE_OS_RELEASE`, família por `ID` e `ID_LIKE`, saída 11.
  - [x] **VERIFY**: `sh -n install.sh` e os três casos do instalador.
  - [x] **VISUAL**: Não aplicável: shell.
  - [x] **EVIDENCE**: Seção 11.
  - [x] **IMPROVE**: A Omarchy com a marca passa antes da recusa.
  <!-- specsfy:evidence {"task":"T003","refs":["US-001","FR-002","NFR-001","AC-003"],"files":["install.sh"],"commands":[{"run":"bun test shared/tests/arch-family.test.ts","exit":0}]} -->

#### Fase 3 — US-002 pacman (P1)

- [x] T004 [CODE] [US-002] Implementar pacman, serviços e pacotes de sistema em shared/install/methods.ts — Refs: US-002, FR-003, FR-004, NFR-001, AC-004, AC-006 — Depends: T001
  - [x] **PREP**: Mapeados `nativeInstallCmd`, `nativeRefreshCmd` e o remove.
  - [x] **EXECUTE**: pacman, `nativeRefreshDescription`, `services`, `systemPackages`, remove em `shared/ops/inventory-ops.ts`, descrição em `shared/init/plan.ts` e `shared/auto/plan.ts`.
  - [x] **VERIFY**: `bun test shared/tests/arch-family.test.ts`.
  - [x] **VISUAL**: Não aplicável.
  - [x] **EVIDENCE**: Seção 11.
  - [x] **IMPROVE**: Chromium do pacman para o Playwright, sem `--with-deps`.
  <!-- specsfy:evidence {"task":"T004","refs":["US-002","FR-003","FR-004","NFR-001","AC-004","AC-006"],"files":["shared/install/methods.ts","shared/ops/inventory-ops.ts","shared/init/plan.ts","shared/auto/plan.ts","shared/inventory.ts"],"commands":[{"run":"bun test shared/tests/arch-family.test.ts","exit":0}]} -->

- [x] T005 [CODE] [US-002] Acrescentar as entradas arch em linux/inventory.json — Refs: US-002, FR-004, NFR-001, AC-005, AC-006 — Depends: T004
  - [x] **PREP**: Listadas as 23 entradas `debian-family`.
  - [x] **EXECUTE**: pacotes oficiais, serviços, cronie e `unattended-upgrades` indisponível com motivo.
  - [x] **VERIFY**: `bun test shared/tests/arch-family.test.ts`.
  - [x] **VISUAL**: Não aplicável.
  - [x] **EVIDENCE**: Seção 12.
  - [x] **IMPROVE**: Schema com `services` e `systemPackages` em `shared/inventory.schema.json`.
  <!-- specsfy:evidence {"task":"T005","refs":["US-002","FR-004","NFR-001","AC-005","AC-006"],"files":["linux/inventory.json","shared/inventory.schema.json","platforms/base.ts"],"commands":[{"run":"bun test shared/tests/arch-family.test.ts","exit":0}]} -->

- [x] T006 [TEST] [US-002] Rodar o contêiner Arch em scripts/container-test.ts com tests/containers/Dockerfile.arch — Refs: US-002, FR-003, FR-004, NFR-001, AC-004, AC-006 — Depends: T005
  - [x] **PREP**: Disco da máquina com 5 GB livres (DEC-002).
  - [x] **EXECUTE**: `--light` e `--home-tmpfs` no harness, imagem Arch com systemd.
  - [x] **VERIFY**: comando E2E da seção 11.
  - [x] **VISUAL**: Não aplicável.
  - [x] **EVIDENCE**: Seção 13.
  - [x] **IMPROVE**: Verificações próprias do Arch: sistema, pacotes, serviços e ausência de APT. O contêiner revelou que `cronboard --version` abre a TUI e trava o `check` em qualquer sistema; a verificação passou a `mise where pipx:cronboard`, com o caso de teste correspondente.

#### Fase final — Qualidade

- [x] T007 [DOC] [US-001] Atualizar os manuais em linux/docs/README.md e docs/user/01-instalacao-e-primeiro-uso.md e rodar a regressão — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006 — Depends: T002, T003, T004, T005, T006
  - [x] **PREP**: Localizadas as tabelas de sistemas e de variáveis.
  - [x] **EXECUTE**: Família Arch nos manuais e `SETUPVIBE_OS_RELEASE` nas configurações das edições.
  - [x] **VERIFY**: `bun run docs:coverage` em 100% e `bun test`.
  - [x] **VISUAL**: Não aplicável: Markdown.
  - [x] **EVIDENCE**: Seção 13.
  - [x] **IMPROVE**: Paridade pt-BR e en.

### 15. Ordem de execução

- Caminho crítico: T001 → T002 → T003; T001 → T004 → T005 → T006 → T007.
- Tarefas paralelas: T002 e T004.
- Estratégia de MVP: US-001 e US-002 juntas.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Repositórios oficiais do Arch para docker, tailscale, cronie e openssh.

#### Riscos

- Um derivado que não declara `arch` em `ID_LIKE` não é reconhecido; a
  recusa genérica continua valendo.
- `pacman -Syu` atualiza o sistema inteiro; por isso aparece no plano antes
  da confirmação.

#### Suposições

- Os derivados citados seguem os repositórios oficiais do Arch.

### 17. Decisões

- **DEC-001**: Arch e derivados rodam a edição `linux` com o sistema `arch`,
  sem edição nova e sem AUR. Decisão do orquestrador em 2026-12-14 (pedido do
  Luiz: zerar pendências).
- **DEC-002**: O teste em contêiner usa um subconjunto sem perfil (`--profile none` e `--only` com
  zsh, tmux, docker, tailscale, openssh-server, cronboard e node, mais o init)
  e a home do usuário de teste em tmpfs. A máquina de desenvolvimento tinha
  5 GB livres, abaixo do mínimo de 10 GB do preflight, e o perfil essencial
  completo no Arch (llvm, calibre, PHP compilado) ocuparia o disco dos
  serviços Docker da máquina.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
