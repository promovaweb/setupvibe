# Especificação integrada: Edições nativas, gestão de WSL e QEMU, packs e catálogo Promovaweb

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0023 |
| Slug | 0023-native-editions-wsl-qemu-catalog |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-06T19:26:39.567Z |
| Effort rationale | Retroativo: sete edições, assinatura pela tag, catálogo e pack, WSL e QEMU com telas, hosts nativos e tools do MCP; 18 cenários conferidos; homologação em máquina real pendente. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim. A entrega cria as telas `wsl` e `qemu` da TUI e o cartão da edição na Home. |
| Spec retroativa | Sim. Converte `specs/0023-native-editions-wsl-qemu-catalog.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O roteiro de 30/11/2026 define edições pelo lugar em que o programa roda, mas
o binário registrava só Remote, Desktop, Server e Omarchy. O código das
edições nativas nasceu na branch `feat/edicoes-nativas` (pull request #65), que
partiu de `v2.0.0-dev.35` e não recebeu nada da `v2`: um merge direto
conflitava em 37 arquivos e quebrava a compilação.

#### Resultado desejado

O binário reconhece as edições `remote`, `macos`, `windows`, `wsl` e
`omarchy` ao lado das existentes, com as operações escolhidas pela edição e
pelo sistema hospedeiro. O Windows tem kit nativo e administra o WSL 2 pelo
mesmo executável; a Omarchy administra máquinas QEMU e um pack visual
removível; o catálogo distribui CLIs e skills por versão; seis tools do MCP
conferem edição, alvo e confirmação. O trabalho entrou na `v2` em lotes, sem
merge, do `v2.0.0-dev.44` ao `v2.0.0-dev.46`.

#### Métricas de sucesso

- `setupvibe <edição> --help` responde nas sete edições.
- Os testes de assinatura, edições, catálogo, pack, virtualização, telas, hosts nativos e MCP passam com 0 falhas.
- Toda escrita de WSL, QEMU, pack, skill e catálogo tem prévia (`--dry-run` ou `dry_run: true`) que não muda nada.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0023 entregou → lote 1 (assinatura pela tag
  exata nos instaladores e no `upgrade`, runner, Tailscale) em
  `v2.0.0-dev.44`; lotes 2, 3 e 4a (registro das edições, catálogo e skills,
  pack da Omarchy, commands de WSL e QEMU) em `v2.0.0-dev.45`; lotes 4b, 5 e 6
  (telas `wsl` e `qemu`, hosts nativos, tools do MCP) em `v2.0.0-dev.46`
  (`CHANGELOG.md`).
- **R-002**: a spec antiga mantinha `desktop` e `server` e criava a sugestão
  de sucessora da Desktop; a spec 0026 trocou a `desktop` pela `linux` e
  tirou a sucessora (substituído pela spec 0026). Os testes de hoje mostram a
  ordem `remote`, `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server`.
- **R-003**: defeitos herdados que esta entrega deixou nas edições nativas
  (tools genéricas que chamavam commands inexistentes na WSL, elevação não
  repassada, options sem efeito no macOS) foram corrigidos pela spec 0027.
- **R-004**: a spec antiga ficou `in_progress` à espera de homologação em
  Windows 11 com WSL 2 e em Omarchy com KVM, do workflow `v2-edicoes.yml` no
  Windows Server e do fechamento do pull request #65. Nada disso foi feito
  nesta conversão; está registrado na seção 16.

#### Fontes e contexto consultados

- `specs/0023-native-editions-wsl-qemu-catalog.md`, `CHANGELOG.md`, `CLISPEC.md`,
  `V2.md`, `TUI.md` e `docs/edicoes.md`.
- Código: `install.sh`, `install.ps1`, `shared/commands/maintenance.ts`,
  `shared/core/app/edition.ts`, `shared/commands/edition.ts`,
  `platforms/editions.ts`, `platforms/wsl-commands.ts`, `shared/ecosystem/`,
  `shared/commands/ecosystem.ts`, `shared/commands/omarchy-pack.ts`,
  `omarchy/packs/`, `shared/virtualization/`, `shared/commands/virtualization.ts`,
  `shared/tui/virtual.ts`, `shared/tui/home.ts`, `platforms/native/`,
  `shared/system/private-access.ts`, `shared/mcp/edition-operations.ts`.
- Testes: `shared/tests/installer-signature.test.ts`,
  `shared/tests/upgrade-sigstore.test.ts`, `shared/tests/platform-editions.test.ts`,
  `shared/tests/ecosystem.test.ts`, `shared/tests/omarchy-pack.test.ts`,
  `shared/tests/virtualization.test.ts`, `shared/tests/tui-virtual.test.ts`,
  `shared/tests/native-hosts.test.ts`, `shared/tests/mcp-editions.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `TUI.md` e os manuais das edições.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o que a entrega fez, conferido pelos testes de hoje; onde specs
  posteriores mudaram o comportamento, a mudança fica em Decisões.
- **Q**: Desktop e Server precisavam de migração? → **A**: não; "ainda não
  lançamos" (Luiz, 2026-12-06).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Lote 1: assinatura pela tag exata nos instaladores e no `upgrade`.
- Lote 2: registro das edições com capabilities, recusa no Windows Server e
  estado separado da WSL.
- Lote 3: catálogo de CLIs `@promovaweb/*`, skills por agente e escopo, pack
  visual da Omarchy.
- Lote 4: commands `distro` e `qemu`, telas `wsl` e `qemu`, cartão na Home.
- Lote 5: hosts nativos macOS e Windows, `ssh key` e `ssh test`.
- Lote 6: seis tools do MCP por edição.

#### Fora de escopo

- Troca da `desktop` pela `linux` (spec 0026) e defeitos herdados (spec 0027).
- Manuais completos de macOS, Windows e WSL (spec 0025).
- Homologação em máquina real (seção 16).

#### Atores

- **Pessoa no Windows**: usa o kit nativo e administra distros do WSL 2.
- **Pessoa na Omarchy**: administra VMs QEMU e o pack visual.
- **Pessoa no macOS**: usa o kit nativo e as chaves SSH.
- **Agente pelo MCP**: chama as tools da edição com prévia e confirmação.

### 4. Princípios e restrições do projeto

- **PR-001**: todo command novo declara `exitCodes` e options obrigatórias
  (spec 0019).
- **PR-002**: toda escrita parte da prévia; aplicar exige confirmação
  (`CLISPEC.md`).
- **PR-003**: TUI e MCP chamam o mesmo executor do CLI.
- **PR-004**: toda TUI segue o padrão de `TUI.md`.

### 5. Histórias de usuário

#### US-001 — Instalar e atualizar com assinatura pela tag exata (P1)

Como pessoa usuária, quero que os instaladores e o `upgrade` confiram a
assinatura cosign da tag exata e do emissor, para não instalar um binário de
outra release.

**Por que P1**: protege a instalação de todas as edições.
**Teste independente**: `bun test shared/tests/installer-signature.test.ts shared/tests/upgrade-sigstore.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Usar a edição do lugar em que o programa roda (P1)

Como pessoa usuária, quero edições registradas com as suas capabilities e
recusadas fora do sistema certo, com o estado da WSL separado, para que cada
máquina veja só os seus commands.

**Por que P1**: é a base de todos os outros lotes.
**Teste independente**: `bun test shared/tests/platform-editions.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Instalar CLIs e skills do catálogo e o pack da Omarchy (P2)

Como pessoa usuária, quero instalar CLIs `@promovaweb/*` e skills por versão
exata e aplicar ou remover o pack visual da Omarchy sem perder o que eu mudei.

**Por que P2**: amplia o ambiente, sem mexer no núcleo.
**Teste independente**: `bun test shared/tests/ecosystem.test.ts shared/tests/mcp-editions.test.ts shared/tests/omarchy-pack.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Administrar distros do WSL 2 e VMs QEMU (P1)

Como pessoa no Windows ou na Omarchy, quero administrar distros e VMs pelo
CLI e pelas telas `wsl` e `qemu`, com prévia, confirmação e mídia conferida.

**Por que P1**: é a capacidade nova das edições `wsl` e `omarchy`.
**Teste independente**: `bun test shared/tests/virtualization.test.ts shared/tests/tui-virtual.test.ts` passa.
**Requisitos**: FR-004

#### US-005 — Preparar macOS e Windows com o kit nativo (P2)

Como pessoa no macOS ou no Windows, quero `init` e `doctor` que preparem a
conta com o kit nativo e chaves SSH Ed25519, sem relatar sucesso falso.

**Por que P2**: as edições nativas usavam a Desktop até o lote 5.
**Teste independente**: `bun test shared/tests/native-hosts.test.ts` passa.
**Requisitos**: FR-005

#### US-006 — Chamar as operações da edição pelo MCP (P2)

Como agente, quero seis tools por edição que partem da prévia, exigem
confirmação e recusam alvo ou edição inválidos antes do CLI.

**Por que P2**: leva os lotes 3 a 5 ao MCP.
**Teste independente**: `bun test shared/tests/mcp-editions.test.ts` passa.
**Requisitos**: FR-006

### 6. Cenários BDD de aceite

#### AC-001 — cosign confere a tag exata e o emissor

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-001
Feature: Assinatura pela tag exata

  Scenario: versão assinada
    Given uma release assinada pelo workflow da tag
    When o instalador ou o upgrade conferem o binário
    Then o cosign confere a tag exata e o emissor antes de mover o executável
```

#### AC-002 — As doze pré-releases antigas seguem sem bundle

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Assinatura pela tag exata

  Scenario: lista fechada
    Given as tags dev.1 a dev.12
    When o instalador ou o upgrade instalam uma delas
    Then seguem sem bundle conferindo o hash, e os dois instaladores e o upgrade usam a mesma lista fechada
```

#### AC-003 — Assinatura de outra tag ou bundle ausente param a instalação

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Assinatura pela tag exata

  Scenario: assinatura inválida
    Given uma assinatura de outra tag ou emissor, ou uma versão assinada sem bundle
    When o instalador confere o binário
    Then recusa antes de instalar, sem cair para o checksum
```

#### AC-004 — Edições registradas com capabilities e árvore de commands

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Edições nativas

  Scenario: registro
    Given o registro das edições
    When o binário monta a árvore de commands de cada edição
    Then as edições aparecem na ordem com as capabilities e cada árvore segue as capabilities
```

#### AC-005 — Estado da WSL separado e pilha Linux dentro da distro

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Edições nativas

  Scenario: edição wsl
    Given pedidos concorrentes de edições diferentes e a edição wsl
    When MCP, schemas e commands leem a edição e a pessoa pede um command da pilha Linux
    Then cada pedido usa a sua edição, o estado da WSL fica à parte e o command indica setupvibe remote dentro da distro
```

#### AC-006 — Edição incompatível é recusada antes de mudar a escolha

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Edições nativas

  Scenario: sistema errado
    Given as edições windows e wsl num host que não é Windows x64 cliente, e outra edição incompatível
    When a pessoa chama um command
    Then o CLI recusa com o host informado antes de tocar a escolha salva
```

#### AC-007 — Skills e CLIs do catálogo com prévia e geração gerenciada

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Catálogo e pack

  Scenario: listar, prever, instalar, atualizar e remover
    Given o catálogo de skills fixadas por commit e SHA-256
    When a pessoa lista, prevê e instala, reaproveita, atualiza e remove
    Then a prévia identifica revisão, agente e destino sem gravar e só a geração gerenciada muda
```

#### AC-008 — Catálogo nas edições certas e pack com cinco verbos

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Catálogo e pack

  Scenario: distribuição
    Given as edições e o pack Promovaweb da Omarchy
    When o binário registra o catálogo e o pack
    Then o catálogo entra na Remote, no macOS, na Omarchy e no kit do Windows, e o pack expõe cinco verbos com os arquivos do manifesto
```

#### AC-009 — Entrada inválida e falha de grupo preservam cópias

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Catálogo e pack

  Scenario: recusas
    Given host, options ou ID fora do catálogo, e um grupo que falha no meio
    When a pessoa instala
    Then o pedido é recusado com a explicação e as cópias externas ou alteradas ficam intactas
```

#### AC-010 — Commands de WSL e QEMU com prévia que não muda nada

**Cobre**: US-004, FR-004, NFR-001

```gherkin
@US-004 @FR-004 @NFR-001 @AC-010
Feature: WSL e QEMU

  Scenario: prévia
    Given os commands distro e qemu
    When a pessoa roda init, distro e vm com --dry-run
    Then cada command declara exit codes e options e a prévia mostra o plano sem instalar, gravar nem travar
```

#### AC-011 — Telas wsl e qemu por edição com plano e confirmação

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: WSL e QEMU

  Scenario: telas da TUI
    Given as edições windows, wsl e omarchy
    When a pessoa abre a TUI, pede --tab ou cria uma VM
    Then a tela existe só onde há a edição, --tab e tui.initialTab aceitam wsl e qemu ali e a VM só roda depois da prévia e da confirmação
```

#### AC-012 — Entrada inválida, mídia adulterada e binário sem conferência são recusados

**Cobre**: US-004, FR-004, NFR-002

```gherkin
@US-004 @FR-004 @NFR-002 @AC-012
Feature: WSL e QEMU

  Scenario: recusas
    Given nomes e recursos inválidos, ação interativa sem TTY, host errado, mídia adulterada e um SHA256SUMS inválido do binário do convidado
    When a pessoa pede a operação
    Then o parser e as guardas recusam e o host recusa o binário sem conferência
```

#### AC-013 — Kit nativo do Windows converge com WinGet e Chocolatey

**Cobre**: US-005, FR-005

```gherkin
@US-005 @FR-005 @AC-013
Feature: Hosts nativos

  Scenario: Windows
    Given o catálogo do Windows e WinGet ou Chocolatey simulados
    When a pessoa roda init duas vezes
    Then só o kit nativo é publicado, a elevação é pedida e a segunda rodada converge
```

#### AC-014 — macOS adota mise e Git e prepara o perfil

**Cobre**: US-005, FR-005

```gherkin
@US-005 @FR-005 @AC-014
Feature: Hosts nativos

  Scenario: macOS
    Given executáveis simulados no macOS
    When a pessoa roda init duas vezes
    Then Starship, mise, Git e o perfil ficam prontos e a segunda rodada não muda nada
```

#### AC-015 — Cópia quebrada não relata sucesso e edição incompatível é recusada

**Cobre**: US-005, FR-005

```gherkin
@US-005 @FR-005 @AC-015
Feature: Hosts nativos

  Scenario: falhas
    Given uma cópia quebrada, um instalador sem efeito e uma edição incompatível
    When o kit roda
    Then não relata sucesso, recusa antes de criar estado e cada command declara os exit codes
```

#### AC-016 — Cada edição recebe só as suas tools

**Cobre**: US-006, FR-006

```gherkin
@US-006 @FR-006 @AC-016
Feature: Tools por edição

  Scenario: registro
    Given as seis tools de edição
    When o MCP registra as tools de cada edição
    Then nenhuma entra na linux nem na server e cada edição recebe só as suas
```

#### AC-017 — Escrita parte da prévia e exige confirmação

**Cobre**: US-006, FR-006, NFR-001

```gherkin
@US-006 @FR-006 @NFR-001 @AC-017
Feature: Tools por edição

  Scenario: aplicar e remover
    Given uma escrita pela tool wsl_distro
    When o agente chama sem confirm, com confirm e para remover
    Then a escrita parte do --dry-run real, aplicar exige confirm e remover exige confirm_name igual ao nome
```

#### AC-018 — Alvo, chave ou edição inválidos são recusados antes do CLI

**Cobre**: US-006, FR-006

```gherkin
@US-006 @FR-006 @AC-018
Feature: Tools por edição

  Scenario: recusas
    Given nomes inválidos, chaves desconhecidas, edição fora da tool e um Windows Server
    When o agente chama a tool
    Then a tool recusa antes do CLI, com 11 no Windows Server
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `install.sh`, `install.ps1` e `upgrade` devem conferir com
  cosign a assinatura da tag exata e do emissor do workflow de release;
  `2.0.0-dev.1` a `2.0.0-dev.12` seguem sem bundle conferindo o hash; toda outra
  tag exige o bundle.
- **FR-002**: O binário deve registrar as edições com `capabilities`, montar a
  árvore de commands de cada uma por elas, recusar com exit code 11 a edição
  fora do sistema (incluindo Windows e WSL fora de Windows x64 cliente),
  separar o estado da WSL e enviar os commands da pilha Linux da `wsl` para
  `setupvibe remote` dentro da distro.
- **FR-003**: O binário deve oferecer `skill list|install|update|remove` por
  `--agent` e `--scope`, `list --category promovaweb` e `install` de CLIs do
  catálogo por versão exata, e `pack list|show|install|update|remove` na
  Omarchy com recibo e backup, preservando alteração local.
- **FR-004**: O binário deve oferecer `distro` na `wsl` e `qemu doctor|init|iso|vm`
  na Omarchy com `--dry-run` em toda escrita, mídia Debian conferida e o
  binário do convidado conferido no host, e as telas `wsl` e `qemu` com o
  cartão na Home.
- **FR-005**: As edições `macos` e `windows` devem ter `init` e `doctor` do kit
  nativo, `install`, `list`, `auto` e `check` do catálogo do Windows e `ssh key
  list|create`, `ssh copy-id` e `ssh test`.
- **FR-006**: O MCP deve registrar `remote_tailscale`, `wsl_distro`,
  `omarchy_qemu`, `omarchy_pack`, `edition_skills` e `edition_ecosystem` só nas
  edições de cada uma, com `dry_run: true` por padrão, `confirm` para aplicar e
  `confirm_name` para remover.

#### Não funcionais

- **NFR-001**: Toda escrita de catálogo, WSL, QEMU, pack e tool parte de uma
  prévia que não muda nada. **Verificação**: casos de AC-007, AC-010 e AC-017.
- **NFR-002**: Nenhum binário, mídia ou release é aceito sem assinatura ou
  digest conferido. **Verificação**: casos de AC-001, AC-003 e AC-012.

#### Erros e casos-limite

- Edição fora do sistema ou Windows Server → exit code 11.
- WSL com reinício pendente → exit code 20.
- Assinatura de outra tag → recusa antes de instalar.
- Remover VM em execução → recusa; o disco fica por padrão.
- Comando da pilha Linux na `wsl` → exit code 2 indicando `setupvibe remote <cmd>`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com OpenTUI; a entrega
seguiu as skills `termfy-*` e o padrão de `TUI.md`.

#### Contexto existente

- Bun 1.4.5, TypeScript, OpenTUI 0.9.9, zod 4 e o SDK do MCP. Testes com `bun test`.

#### Arquitetura e módulos

| Área | Arquivos |
| --- | --- |
| Assinatura | `install.sh`, `install.ps1`, `shared/commands/maintenance.ts` |
| Edições | `shared/core/app/edition.ts`, `shared/commands/edition.ts`, `platforms/editions.ts`, `platforms/wsl-commands.ts` |
| Catálogo e pack | `shared/ecosystem/`, `shared/commands/ecosystem.ts`, `shared/commands/omarchy-pack.ts`, `omarchy/packs/` |
| WSL e QEMU | `shared/virtualization/`, `shared/commands/virtualization.ts`, `shared/tui/virtual.ts`, `shared/tui/home.ts` |
| Hosts nativos | `platforms/native/`, `shared/system/private-access.ts` |
| MCP | `shared/mcp/edition-operations.ts`, `shared/mcp/tools.ts` |

#### Migrations

- Não aplicável: não há banco. Arquivos de estado novos em
  `~/.setupvibe/editions/wsl/`, `~/.setupvibe/virtualization/`,
  `~/.setupvibe/ecosystem/skills/` e `~/.setupvibe/omarchy/packs/promovaweb/`;
  a trava de virtualização usa `bun:sqlite`.

#### Models

- Recibos de WSL, definições de VM, mídias, recibo do pack e campo
  `nativeHost` do `config.json`, com schemas em `shared/state/schemas.ts`.

#### Controllers e casos de uso

- Commands `edition`, `system`, `skill`, `list`, `install`, `pack`, `distro`,
  `qemu`, `init`, `doctor` e `ssh` por edição; seis tools do MCP.

#### Views e experiência

- Telas `wsl` e `qemu`, cartão na Home e saída texto ou JSON dos commands.

#### Queries e repositórios

- `wsl.exe` em UTF-16LE, QMP por socket Unix, catálogo online e estado local.

#### Jobs e processamento assíncrono

- Processos do QEMU e downloads de ISO com repetição; a trava de
  virtualização impede duas escritas simultâneas.

#### Estrutura de arquivos

```text
specs/completed/0023-native-editions-wsl-qemu-catalog/
  spec.md
platforms/  editions.ts  wsl-commands.ts  native/
shared/  virtualization/  ecosystem/  mcp/edition-operations.ts  tui/virtual.ts
omarchy/packs/  install.sh  install.ps1
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Distro WSL | nome | estado, versão WSL, recibo de adoção | uma por registro do host |
| VM QEMU | nome | CPU, memória, disco, mídia, identidade SSH fixada | uma por definição |
| Mídia Debian | arquivo ISO | assinatura da chave Debian CD fixada e SHA-256 | várias por host |
| Skill instalada | agente, escopo e ID | commit e SHA-256, geração gerenciada | uma por destino |
| Recibo do pack | componente | hashes instalados e backup original | um por componente |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| VM QEMU | parada | `vm start` | em execução | processo identificado |
| VM QEMU | em execução | `vm remove` | recusada | disco mantido por padrão |
| Componente do pack | instalado | `pack remove` | removido | alteração local preservada |

#### Migração e retenção

- O backup original do pack é mantido em `update`; recibos incompatíveis bloqueiam a remoção.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Telas `wsl` (edições `windows` e `wsl`)
  e `qemu` (edição `omarchy`) e o cartão da edição na primeira linha da Home.

#### Stack e convenções de interface

- OpenTUI 0.9.9 sobre o núcleo de `shared/core/tui/`, tema por tokens
  (`terminal`, `night`, `day`) e i18n em `shared/tui/i18n.ts`, no padrão de
  `TUI.md`. Não há navegador nem React.

#### Telas e responsabilidades

- `wsl`: listar as distros do host, ver detalhes, escolher uma ação, ver o
  plano real da prévia, confirmar, acompanhar o progresso e ler o resultado.
- `qemu`: a mesma tela para as VMs da Omarchy, com mídia, KVM e usuário nos detalhes.
- Home: o cartão `wsl` ou `qemu` na primeira linha, com o resumo vivo das instâncias.

#### Fluxo de informação e navegação

- A tela lê as instâncias pelo mesmo executor do CLI; `Tab` alterna o painel
  esquerdo entre instâncias e ações; uma ação de escrita pede os campos, mostra
  o plano vindo do `--dry-run` real, executa só depois de `s` (pt) ou `y` (en)
  e relê a lista no fim. Leituras rodam na hora; shell e console suspendem a TUI.

#### Menus e navegação principal

- Menu da Home com os cartões numerados; o item `wsl` ou `qemu` fica na
  primeira linha, destino: a tela `wsl` ou `qemu`, aberta com `Enter` (na
  Omarchy, o cartão QEMU é o módulo 8).
- `tui --tab wsl|qemu` e a setting `tui.initialTab` abrem a tela direto, só
  nas edições em que ela existe.
- Dentro da tela, o painel de ações é o menu: cada item é uma ação de
  `VIRTUAL_ACTIONS`, com destino no plano da ação.

#### Formulários e ações

- Ações de escrita com campos editáveis (nome, recursos da VM, arquivo de
  exportação); remover distro ou VM separa a remoção do disco e pede o nome.
- Confirmação por `s` ou `y`; `Esc` ou `n` cancela; prévia recusada mostra o
  motivo e a tecla de confirmação não executa nada.

#### Composição e disposição

- Linha de estado com host, máquina, seleção e aviso; painel esquerdo com a
  lista de instâncias ou de ações; painel direito com detalhes, plano,
  progresso ou resultado. Títulos dentro da borda e destaque no painel ativo.

#### Blocos React e componentes selecionados

- Não aplicável: o projeto não usa React; os componentes são `BoxRenderable`,
  `ScrollBoxRenderable`, `InputRenderable` e `TextRenderable` do OpenTUI.

#### Estados e acessibilidade

- Estados com símbolo, cor e palavra: carregando, vazio, erro com a mensagem,
  permissão, progresso com tempo decorrido, resultado parcial e sucesso.
- Teclado: `Tab`, `Enter`, `u`, `/`, setas, `j` `k`, `PgUp` `PgDn` e `?`; o
  mouse espelha o teclado. Resposta atrasada não troca o detalhe selecionado.

#### Revisão visual durante o desenvolvimento

- Conferida na entrega pelos quadros de referência versionados
  (`reference frame · wsl|qemu · 80×24 e 100×30` em
  `shared/tests/tui-virtual.test.ts`) e pela paleta `terminal` em 80×24 e
  200×60, que fixam bordas, espaçamentos, margens, padding e a tipografia do
  terminal (peso e quebra de texto nos títulos e nas linhas). Nesta conversão
  não houve inspeção visual nova; os quadros seguem verdes em 2026-12-06.

#### APIs expostas

- Commands da tabela de `specs/0023-native-editions-wsl-qemu-catalog.md`,
  com exit codes declarados; `tui.initialTab` aceita `wsl` e `qemu`.
- Tools `remote_tailscale`, `wsl_distro`, `omarchy_qemu`, `omarchy_pack`,
  `edition_skills` e `edition_ecosystem`.

#### APIs externas utilizadas

- `wsl.exe`, QEMU e QMP, WinGet, Chocolatey, npx, cosign, mídia Debian
  assinada e o catálogo online de distros.

#### Documentação das APIs consultadas

- `docs/edicoes.md` e os manuais das edições.

#### Eventos e outros contratos

- Plano no formato comum (`steps`) devolvido pelas prévias do CLI e das tools.

### 11. Estratégia TDD

- **Unidade**: assinatura, registro, catálogo, pack, parser, guardas, ISO,
  QMP, kit nativo e tools.
- **Integração/contrato**: instaladores por processo com executáveis
  simulados, telas com renderizador de teste, MCP com executor injetado.
- **BDD/aceite**: os cenários AC-001 a AC-018 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: QEMU real sob TCG quando o host tem os binários; homologação em
  Windows 11 e Omarchy pendente.
- **Verificação manual**: pendente em máquina real (seção 16).

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-002, AC-001 | AC-001 | `shared/tests/installer-signature.test.ts`, `shared/tests/upgrade-sigstore.test.ts` | Não observado (retroativo) | `bun test shared/tests/installer-signature.test.ts shared/tests/upgrade-sigstore.test.ts -t "cosign checks the exact tag and the issuer\|the cosign command pins the release workflow at the exact tag"`: 2 pass, 0 fail | T025 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/installer-signature.test.ts`, `shared/tests/upgrade-sigstore.test.ts` | Não observado (retroativo) | `bun test shared/tests/installer-signature.test.ts shared/tests/upgrade-sigstore.test.ts -t "tags dev\.1 to dev\.12 proceed without a bundle\|both installers share the closed legacy list\|recognizes the twelve older pre-releases"`: 3 pass, 0 fail | T025 |
| US-001, FR-001, NFR-002, AC-003 | AC-003 | `shared/tests/installer-signature.test.ts` | Não observado (retroativo) | `bun test shared/tests/installer-signature.test.ts -t "a signature for another tag or issuer is refused\|a missing bundle for a signed version fails"`: 2 pass, 0 fail | T025 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/platform-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/platform-editions.test.ts -t "the seven editions are registered in order\|the command tree follows the capabilities"`: 2 pass, 0 fail | T025 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/platform-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/platform-editions.test.ts -t "with WSL state apart\|the WSL edition sends the Linux stack commands"`: 2 pass, 0 fail | T025 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/platform-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/platform-editions.test.ts -t "Windows and WSL require a Windows x64 client\|the CLI refuses an incompatible edition before touching"`: 2 pass, 0 fail | T025 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/ecosystem.test.ts` | Não observado (retroativo) | `bun test shared/tests/ecosystem.test.ts -t "list and dry-run identify revision\|install, reuse, update and remove only the managed generation"`: 2 pass, 0 fail | T025 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/platform-editions.test.ts`, `shared/tests/omarchy-pack.test.ts` | Não observado (retroativo) | `bun test shared/tests/platform-editions.test.ts shared/tests/omarchy-pack.test.ts -t "the Promovaweb catalog enters Remote, macOS, Omarchy\|registry exposes five verbs\|palette, widget manifest and image attribution"`: 3 pass, 0 fail | T025 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/ecosystem.test.ts` | Não observado (retroativo) | `bun test shared/tests/ecosystem.test.ts -t "validate host, options and catalog IDs\|group failures preserve external and modified copies"`: 2 pass, 0 fail | T025 |
| US-004, FR-004, NFR-001, AC-010 | AC-010 | `shared/tests/virtualization.test.ts` | Não observado (retroativo) | `bun test shared/tests/virtualization.test.ts -t "every command declares exit codes, required options and --dry-run\|WSL init --dry-run shows the plan\|QEMU vm --dry-run follows the plan"`: 3 pass, 0 fail | T025 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/tui-virtual.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-virtual.test.ts -t "the registry offers the screen per edition\|tui --tab and tui\.initialTab accept wsl and qemu\|VM takes editable parameters"`: 3 pass, 0 fail | T025 |
| US-004, FR-004, NFR-002, AC-012 | AC-012 | `shared/tests/virtualization.test.ts` | Não observado (retroativo) | `bun test shared/tests/virtualization.test.ts -t "parser and guards reject invalid input\|rejects names, collisions, invalid resources and tampered media\|SHA256SUMS of the guest binary is verified on the host"`: 3 pass, 0 fail | T025 |
| US-005, FR-005, AC-013 | AC-013 | `shared/tests/native-hosts.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-hosts.test.ts -t "the Windows catalog publishes only the native kit\|convergence, elevation and a second run"`: 3 pass, 0 fail | T025 |
| US-005, FR-005, AC-014 | AC-014 | `shared/tests/native-hosts.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-hosts.test.ts -t "macOS adopts mise and Git\|the macOS policy prepares Starship"`: 2 pass, 0 fail | T025 |
| US-005, FR-005, AC-015 | AC-015 | `shared/tests/native-hosts.test.ts` | Não observado (retroativo) | `bun test shared/tests/native-hosts.test.ts -t "a broken copy and an installer without effect never report success\|the adapter refuses the incompatible edition before creating state\|every native command declares its exit codes"`: 3 pass, 0 fail | T025 |
| US-006, FR-006, AC-016 | AC-016 | `shared/tests/mcp-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-editions.test.ts -t "none of the six with Linux or Server"`: 1 pass, 0 fail | T025 |
| US-006, FR-006, NFR-001, AC-017 | AC-017 | `shared/tests/mcp-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-editions.test.ts -t "writes start from the real --dry-run\|applying needs confirm, and removing needs confirm_name"`: 2 pass, 0 fail | T025 |
| US-006, FR-006, AC-018 | AC-018 | `shared/tests/mcp-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-editions.test.ts -t "invalid names, unknown keys and an edition outside the tool are refused\|a host refusal, such as Windows Server"`: 2 pass, 0 fail | T025 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-002 | AC-001 | Integração | `shared/tests/installer-signature.test.ts`, `shared/tests/upgrade-sigstore.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Integração | `shared/tests/installer-signature.test.ts`, `shared/tests/upgrade-sigstore.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001, NFR-002 | AC-003 | Integração | `shared/tests/installer-signature.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/platform-editions.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Integração | `shared/tests/platform-editions.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Integração | `shared/tests/platform-editions.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Integração | `shared/tests/ecosystem.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/platform-editions.test.ts`, `shared/tests/omarchy-pack.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/ecosystem.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004, NFR-001 | AC-010 | Unidade | `shared/tests/virtualization.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | Integração (TUI) | `shared/tests/tui-virtual.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-004, NFR-002 | AC-012 | Unidade | `shared/tests/virtualization.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-005 | AC-013 | Integração | `shared/tests/native-hosts.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-005 | AC-014 | Integração | `shared/tests/native-hosts.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-005 | AC-015 | Unidade | `shared/tests/native-hosts.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-006 | AC-016 | Unidade | `shared/tests/mcp-editions.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-006, NFR-001 | AC-017 | Integração | `shared/tests/mcp-editions.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-006 | AC-018 | Integração | `shared/tests/mcp-editions.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0023` (antes com `--allow-draft`) e `specsfy gate findings 0023`
- **Achados**: nenhum erro; US 6, FR 6, NFR 2, AC 18, DEC 5; cada US, FR e NFR com três AC ou mais; `gate findings` sem finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0023` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 25 tarefas, 18 TDD, 6 CODE, 1 regressão; 32 de 32 IDs cobertos. As 18 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0023`, `specsfy gate acceptance 0023`, `specsfy gate evidence 0023 --delivery` e `specsfy verify --spec 0023`
- **Achados**:
  - `gate trace`: aprovado, 32 de 32 IDs cobertos em 9 arquivos de teste, com 41 linhas de marcador `// SPECSFY: SPEC-0023 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 18 de 18 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T019 a T024 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T025): `bun test shared/tests/ecosystem.test.ts shared/tests/installer-signature.test.ts shared/tests/mcp-editions.test.ts shared/tests/native-hosts.test.ts shared/tests/omarchy-pack.test.ts shared/tests/platform-editions.test.ts shared/tests/tui-virtual.test.ts shared/tests/upgrade-sigstore.test.ts shared/tests/virtualization.test.ts`: 143 pass, 5 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0023`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue de `v2.0.0-dev.44` a `v2.0.0-dev.46`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/installer-signature.test.ts e shared/tests/upgrade-sigstore.test.ts — Refs: AC-001, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "cosign checks the exact tag and the issuer before moving the executable" e "the cosign command pins the release workflow at the exact tag".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos com `pwsh` real pulam nesta máquina; registrado na seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/installer-signature.test.ts e shared/tests/upgrade-sigstore.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes das tags dev.1 a dev.12, da lista fechada dos dois instaladores e das doze pré-releases do `upgrade`.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem os três caminhos.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/installer-signature.test.ts — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "a signature for another tag or issuer is refused before installing" e "a missing bundle for a signed version fails without falling back to the checksum".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as duas recusas.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/platform-editions.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the seven editions are registered in order, with the core capabilities" e "the command tree follows the capabilities of each edition".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O primeiro caso reflete a ordem com `linux` da spec 0026; registrado em R-002.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/platform-editions.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "MCP, schemas and commands share the edition of each concurrent request, with WSL state apart" e "the WSL edition sends the Linux stack commands to setupvibe remote inside the distribution".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o estado e o encaminhamento.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/platform-editions.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "Windows and WSL require a Windows x64 client even when the guest is Debian" e "the CLI refuses an incompatible edition before touching the saved choice and reports the host".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as duas recusas.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/ecosystem.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "list and dry-run identify revision, agent and destination without writes" e "install, reuse, update and remove only the managed generation".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Rodado sozinho, o arquivo falha em dois casos fora desta lista que dependem de outro arquivo registrar as edições; registrado na seção 16.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/platform-editions.test.ts e shared/tests/omarchy-pack.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the Promovaweb catalog enters Remote, macOS, Omarchy and the Windows kit only", "registry exposes five verbs and embeds manifest files" e "palette, widget manifest and image attribution match installed assets".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos de preservação do pack usam o envoltório `linux(...)`, que o script de marcadores não reconhece; registrado na seção 16.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/ecosystem.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "validate host, options and catalog IDs and explain guest execution" e "group failures preserve external and modified copies".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as recusas e a preservação.

- [x] T010 [TEST] [TDD] [US-004] Registrar os casos de AC-010 em shared/tests/virtualization.test.ts — Refs: AC-010, US-004, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes da declaração dos commands, de `WSL init --dry-run` e de `QEMU vm --dry-run`.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem WSL e QEMU.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/tui-virtual.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes do registro da tela por edição, de `tui --tab` e `tui.initialTab` e da criação de VM com prévia e confirmação.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste; os quadros de referência das telas ficam na tarefa T022.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem registro, abas e confirmação.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/virtualization.test.ts — Refs: AC-012, US-004, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes do parser e das guardas, dos recursos e mídias do QEMU e do `SHA256SUMS` do binário do convidado.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem entrada, mídia e binário.

- [x] T013 [TEST] [TDD] [US-005] Registrar os casos de AC-013 em shared/tests/native-hosts.test.ts — Refs: AC-013, US-005, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the Windows catalog publishes only the native kit and the selection pulls the dependencies" e "convergence, elevation and a second run with %s" (WinGet e Chocolatey).
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-013 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: WinGet e Chocolatey reais só num Windows; registrado na seção 16.

- [x] T014 [TEST] [TDD] [US-005] Registrar os casos de AC-014 em shared/tests/native-hosts.test.ts — Refs: AC-014, US-005, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the macOS policy prepares Starship and the profile with simulated executables on any runner" e "macOS adopts mise and Git, prepares the profile and keeps the second run unchanged".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-014 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as duas rodadas.

- [x] T015 [TEST] [TDD] [US-005] Registrar os casos de AC-015 em shared/tests/native-hosts.test.ts — Refs: AC-015, US-005, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes da cópia quebrada, da recusa de edição incompatível e da declaração de exit codes dos commands nativos.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-015 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as três falhas.

- [x] T016 [TEST] [TDD] [US-006] Registrar o caso de AC-016 em shared/tests/mcp-editions.test.ts — Refs: AC-016, US-006, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "none of the six with Linux or Server; each edition gets only its own".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-016 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O caso cita `linux`, da spec 0026; na entrega o par era `desktop` e `server`.

- [x] T017 [TEST] [TDD] [US-006] Registrar os casos de AC-017 em shared/tests/mcp-editions.test.ts — Refs: AC-017, US-006, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "writes start from the real --dry-run of the WSL edition, also from the Windows edition" e "applying needs confirm, and removing needs confirm_name equal to the name".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-017 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem prévia e confirmação.

- [x] T018 [TEST] [TDD] [US-006] Registrar os casos de AC-018 em shared/tests/mcp-editions.test.ts — Refs: AC-018, US-006, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "invalid names, unknown keys and an edition outside the tool are refused before the CLI" e "a host refusal, such as Windows Server, comes out with 11 before the CLI".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-018 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem as recusas.

#### Fase 2 — US-001 Instalar e atualizar com assinatura pela tag exata (P1)

**Objetivo**: lote 1.
**Teste independente**: `bun test shared/tests/installer-signature.test.ts shared/tests/upgrade-sigstore.test.ts`.

- [x] T019 [CODE] [US-001] Implementar a assinatura pela tag exata em install.sh, install.ps1 e shared/commands/maintenance.ts — Refs: US-001, FR-001, NFR-002, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.44`.
  - [x] **EXECUTE**: Código existente: identidade e emissor fixados no cosign, lista fechada das doze pré-releases e recusa sem bundle.
  - [x] **VERIFY**: `bun test shared/tests/installer-signature.test.ts`: 7 pass, 3 skip (casos que exigem `pwsh`), 0 fail; `bun test shared/tests/upgrade-sigstore.test.ts`: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: instaladores sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T019","refs":["US-001","FR-001","NFR-002","AC-001","AC-002","AC-003"],"files":["install.sh","install.ps1","shared/commands/maintenance.ts"],"commands":[{"run":"bun test shared/tests/installer-signature.test.ts","exit":0},{"run":"bun test shared/tests/upgrade-sigstore.test.ts","exit":0}]} -->

#### Fase 3 — US-002 Usar a edição do lugar em que o programa roda (P1)

**Objetivo**: lote 2.
**Teste independente**: `bun test shared/tests/platform-editions.test.ts`: 12 pass, 0 fail.

- [x] T020 [CODE] [US-002] Implementar o registro das edições em shared/core/app/edition.ts, shared/commands/edition.ts, platforms/editions.ts e platforms/wsl-commands.ts — Refs: US-002, FR-002, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006 e o código entregue em `v2.0.0-dev.45`.
  - [x] **EXECUTE**: Código existente: `EDITION_CAPABILITIES`, recusa por sistema, estado da WSL e encaminhamento para `setupvibe remote`.
  - [x] **VERIFY**: `bun test shared/tests/platform-editions.test.ts`: 12 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: registro sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T020","refs":["US-002","FR-002","AC-004","AC-005","AC-006"],"files":["shared/core/app/edition.ts","shared/commands/edition.ts","platforms/editions.ts","platforms/wsl-commands.ts"],"commands":[{"run":"bun test shared/tests/platform-editions.test.ts","exit":0}]} -->

#### Fase 4 — US-003 Instalar CLIs e skills do catálogo e o pack da Omarchy (P2)

**Objetivo**: lote 3.
**Teste independente**: `bun test shared/tests/ecosystem.test.ts shared/tests/mcp-editions.test.ts shared/tests/omarchy-pack.test.ts`.

- [x] T021 [CODE] [US-003] Implementar o catálogo em shared/ecosystem/catalog.ts, shared/ecosystem/skills.ts e shared/commands/ecosystem.ts e o pack em shared/commands/omarchy-pack.ts e omarchy/packs/operation.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009 e o código entregue em `v2.0.0-dev.45`.
  - [x] **EXECUTE**: Código existente: catálogo por versão exata, skills por commit e SHA-256, pack com recibo e backup.
  - [x] **VERIFY**: `bun test shared/tests/ecosystem.test.ts shared/tests/mcp-editions.test.ts`: 30 pass, 0 fail; `bun test shared/tests/omarchy-pack.test.ts`: 17 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: catálogo e pack sem tela da TUI.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: `shared/tests/ecosystem.test.ts` não roda sozinho (dois casos dependem do registro de edições feito por outro arquivo); registrado na seção 16.
  <!-- specsfy:evidence {"task":"T021","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/ecosystem/catalog.ts","shared/ecosystem/skills.ts","shared/commands/ecosystem.ts","shared/commands/omarchy-pack.ts","omarchy/packs/operation.ts"],"commands":[{"run":"bun test shared/tests/ecosystem.test.ts shared/tests/mcp-editions.test.ts","exit":0},{"run":"bun test shared/tests/omarchy-pack.test.ts","exit":0}]} -->

#### Fase 5 — US-004 Administrar distros do WSL 2 e VMs QEMU (P1)

**Objetivo**: lotes 4a e 4b.
**Teste independente**: `bun test shared/tests/virtualization.test.ts shared/tests/tui-virtual.test.ts`.

- [x] T022 [CODE] [US-004] Implementar WSL e QEMU em shared/virtualization/wsl.ts, shared/virtualization/qemu.ts e shared/commands/virtualization.ts e as telas em shared/tui/virtual.ts e shared/tui/home.ts — Refs: US-004, FR-004, NFR-001, NFR-002, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011 e T012 e o código entregue em `v2.0.0-dev.45` e `v2.0.0-dev.46`.
  - [x] **EXECUTE**: Código existente: commands `distro` e `qemu`, mídia conferida, binário do convidado conferido no host, telas `wsl` e `qemu` e o cartão na Home.
  - [x] **VERIFY**: `bun test shared/tests/virtualization.test.ts`: 21 pass, 1 skip (QEMU real ausente nesta máquina), 0 fail; `bun test shared/tests/tui-virtual.test.ts`: 37 pass, 0 fail.
  - [x] **VISUAL**: Quadros de referência `wsl` e `qemu` em 80×24 e 100×30 e paleta `terminal` em 80×24 e 200×60 conferem bordas, espaçamentos, margens, padding e tipografia do terminal; verdes em 2026-12-06, sem inspeção visual nova.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Lista das telas sem o terceiro sinal de seleção do `TUI.md` (fundo tingido); pendência da entrega.
  <!-- specsfy:evidence {"task":"T022","refs":["US-004","FR-004","NFR-001","NFR-002","AC-010","AC-011","AC-012"],"files":["shared/virtualization/wsl.ts","shared/virtualization/qemu.ts","shared/commands/virtualization.ts","shared/tui/virtual.ts","shared/tui/home.ts"],"commands":[{"run":"bun test shared/tests/virtualization.test.ts","exit":0},{"run":"bun test shared/tests/tui-virtual.test.ts","exit":0}]} -->

#### Fase 6 — US-005 Preparar macOS e Windows com o kit nativo (P2)

**Objetivo**: lote 5.
**Teste independente**: `bun test shared/tests/native-hosts.test.ts`: 16 pass, 1 skip, 0 fail.

- [x] T023 [CODE] [US-005] Implementar os hosts nativos em platforms/native/windows.ts, platforms/native/macos.ts, platforms/native/ssh.ts e shared/system/private-access.ts — Refs: US-005, FR-005, AC-013, AC-014, AC-015 — Depends: T013, T014, T015
  - [x] **PREP**: Confirmar os casos de T013, T014 e T015 e o código entregue em `v2.0.0-dev.46`.
  - [x] **EXECUTE**: Código existente: kit nativo por unidades `inspect` e `repair`, chaves Ed25519, teste de conexão e ACL.
  - [x] **VERIFY**: `bun test shared/tests/native-hosts.test.ts`: 16 pass, 1 skip (caso só de macOS ou Windows), 0 fail.
  - [x] **VISUAL**: Não aplicável: kit nativo sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T023","refs":["US-005","FR-005","AC-013","AC-014","AC-015"],"files":["platforms/native/windows.ts","platforms/native/macos.ts","platforms/native/ssh.ts","shared/system/private-access.ts"],"commands":[{"run":"bun test shared/tests/native-hosts.test.ts","exit":0}]} -->

#### Fase 7 — US-006 Chamar as operações da edição pelo MCP (P2)

**Objetivo**: lote 6.
**Teste independente**: `bun test shared/tests/mcp-editions.test.ts`: 17 pass, 0 fail.

- [x] T024 [CODE] [US-006] Implementar as seis tools em shared/mcp/edition-operations.ts e shared/mcp/tools.ts — Refs: US-006, FR-006, NFR-001, AC-016, AC-017, AC-018 — Depends: T016, T017, T018
  - [x] **PREP**: Confirmar os casos de T016, T017 e T018 e o código entregue em `v2.0.0-dev.46`.
  - [x] **EXECUTE**: Código existente: tools que chamam o mesmo CLI não interativo, com prévia, `confirm` e `confirm_name`.
  - [x] **VERIFY**: `bun test shared/tests/mcp-editions.test.ts`: 17 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: servidor MCP sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T024","refs":["US-006","FR-006","NFR-001","AC-016","AC-017","AC-018"],"files":["shared/mcp/edition-operations.ts","shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/mcp-editions.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T025 [TEST] Executar a regressão de shared/tests/installer-signature.test.ts, shared/tests/upgrade-sigstore.test.ts, shared/tests/platform-editions.test.ts, shared/tests/ecosystem.test.ts, shared/tests/omarchy-pack.test.ts, shared/tests/virtualization.test.ts, shared/tests/tui-virtual.test.ts, shared/tests/native-hosts.test.ts e shared/tests/mcp-editions.test.ts — Refs: US-001, US-002, US-003, US-004, US-005, US-006, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002 — Depends: T019, T020, T021, T022, T023, T024
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: Os nove arquivos de teste num só `bun test` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Quadros de referência das telas `wsl` e `qemu` incluídos na regressão, conferindo bordas, espaçamentos, margens, padding e tipografia do terminal.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T018 → T019–T024 → T025.
- Tarefas paralelas: T001 a T018 são independentes; os lotes 3 e 4 correram
  em paralelo na entrega.
- Estratégia de MVP: US-001 e US-002, base dos outros lotes.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0019 (contrato do CLI), 0022 (`env` no inventário) e 0024 (hashes do mise).

#### Riscos

- Homologação pendente: Windows 11 com WSL 2 (WinGet e Chocolatey reais, UAC,
  OpenSSH com reinício pendente, `doctor --repair-windows`, ACL, WSL real) e
  Omarchy com KVM (console do QEMU, pack aplicado no Hyprland); workflow
  `v2-edicoes.yml` no Windows Server e fechamento do pull request #65.
- Pendências apontadas na entrega: falha de rede no `qemu iso fetch` sai com 3
  e não com 5; chave Debian CD expirada (`EXPKEYSIG`) é aceita; não há command
  para trocar a chave de host fixada de uma VM.
- Os marcadores `// SPECSFY: SPEC-0023 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec. Os casos `linux(...)` de `shared/tests/omarchy-pack.test.ts` não têm marcador; a cobertura do arquivo vem dos casos `test(...)`.
- `shared/tests/ecosystem.test.ts` rodado sozinho falha em "listing includes
  only public distributions and skill libraries" e "catalog wrappers preserve
  explicit external installs" (edição `remote` não registrada); com
  `shared/tests/mcp-editions.test.ts` e na suíte completa passa.
- `shared/tests/platform-editions.test.ts`, `shared/tests/mcp-editions.test.ts`
  e `shared/tests/tui-virtual.test.ts` também provam as specs 0026 e 0027 → os
  marcadores levam o número da spec.

#### Suposições

- O comportamento provado pelos testes de hoje é o que a entrega fez, salvo
  onde as specs 0026 e 0027 mudaram (seção 17).

### 17. Decisões

- **DEC-001**: converter a spec retroativamente pelos testes de hoje, sem RED
  inventado; o que specs posteriores mudaram fica dito aqui.
- **DEC-002**: trazer a branch em lotes, sem merge; nos pontos de divergência
  vale o lado da `v2` (contas, options e exit codes declarados, `doctor
  --dry-run`, paridade de agentes, PHP com GD, hashes do mise).
- **DEC-003**: a edição `desktop` e a sugestão de sucessora desta entrega
  foram substituídas pela spec 0026 (edição `linux`, sem sucessora).
- **DEC-004**: os defeitos herdados da Desktop nas edições nativas foram
  corrigidos pela spec 0027.
- **DEC-005**: textos de ajuda dos commands novos em inglês; kit do Windows
  com WinGet e Chocolatey; Antigravity como agente nomeado no catálogo de
  skills (respostas do Luiz em 2026-12-06).

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:26:39.567Z: 1 → 8. Retroativo: sete edições, assinatura pela tag, catálogo e pack, WSL e QEMU com telas, hosts nativos e tools do MCP; 18 cenários conferidos; homologação em máquina real pendente.
