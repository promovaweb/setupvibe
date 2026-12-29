# Especificação integrada: Windows: item opcional ReviOS (baixar, conferir hash e abrir assistente)

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0116 |
| Slug | 0116-windows-revios |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-29 |
| Effort rationale | Adiciona o item opcional `revios` ao catálogo nativo da edição Windows (`platforms/native/catalog.ts`), fora de todos os kits, excluído de instalação geral e de atualização geral: módulo de descoberta de releases, download com conferência obrigatória de SHA-256 e abertura controlada do AME Wizard, aviso claro com confirmação digitando `REVIOS`, leitura de sinais documentados no Registro do Windows para o estado (`applied`, `downloaded`, `unknown`), MCP somente leitura, fluxo na aba Inventário da TUI e manuais em pt-BR e en da edição Windows. Sem tabela nova e sem serviço web na edição Windows. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (item opcional `revios` na aba Inventário da TUI na edição Windows, com aviso explícito, confirmação digitando `REVIOS`, progresso e estado) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O Luiz pediu em 22/12/2026 (`specs/inbox/processed/2026-12-22-111000-reviOS-na-edicao-windows.md`)
para adicionar o ReviOS (`https://revi.cc/`) à edição Windows do SetupVibe.
O ReviOS não tem instalador `.exe`, `.msi` nem pacote em WinGet, Scoop ou
Chocolatey: ele é distribuído como um Playbook `.apbx` aplicado pelo
assistente AME Wizard. Aplicar um Playbook altera o Windows inteiro, remove
componentes do sistema e não tem desfazer automático pelo SetupVibe. Em
22/12/2026 o Luiz fechou a abordagem "baixar e abrir": item opcional fora de
todos os kits, que baixa o AME Wizard e o Playbook mais recente, confere o
hash e abre o assistente para a pessoa revisar e aplicar por conta própria.

#### Resultado desejado

Na edição `windows`, o operador encontra o item opcional `revios` no
inventário, fora de todos os kits e nunca incluído em `auto`, instalação de
"tudo" ou atualização geral. Ao pedir explicitamente `revios`, vê o aviso
claro sobre impacto no sistema, backup e responsabilidade do projeto ReviOS,
confirma digitando `REVIOS`, baixa e confere o SHA-256 dos arquivos oficiais
e só abre o AME Wizard quando o hash de ambos é conferível e válido; sem
hash conferível ou download direto verificável, o SetupVibe não abre nada e
exibe os endereços oficiais. O estado é lido de sinais documentados do
Playbook (nunca "instalado" sem sinal documentado), e o MCP só lê esse
estado.

#### Métricas de sucesso

- `windows auto`, `windows install --all` e `windows update` nunca incluem
  `revios`.
- Nenhum arquivo é aberto sem confirmação `REVIOS` e sem SHA-256 conferido;
  ausência de hash publicado ou divergência bloqueia a abertura e mostra o
  endereço oficial.
- `check` e o MCP só reportam estado aplicado quando os sinais documentados
  do Playbook existem no Registro do Windows; caso contrário, reportam
  `downloaded` (arquivos baixados) ou `unknown` ("não sei"), nunca
  `installed`.
- `bun run validate`, `bun run coverage` e `bun run docs:coverage` passam
  com todos os testes usando rede, sistema de arquivos, Registro e processo
  injetados.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura de `specs/inbox/processed/2026-12-22-111000-reviOS-na-edicao-windows.md`,
  `platforms/editions.ts`, `platforms/native/catalog.ts`,
  `platforms/native/windows.ts`, `shared/inventory.ts`,
  `shared/install/methods.ts` (`downloadVerified` e `verify`),
  `shared/commands/inventory.ts`, `shared/mcp/tools.ts`, `shared/parity.ts`
  e `shared/tui/screens.ts` em 29/12/2026.
- Consulta em modo somente leitura às APIs públicas do GitHub e às páginas
  oficiais em 29/12/2026:
  - **ReviOS Playbook** (`https://api.github.com/repos/meetrevision/playbook`
    e `releases/latest`):
    - Repositório: `meetrevision/playbook`, homepage `https://www.revi.cc`.
    - Licença publicada no GitHub: `CC-BY-SA-4.0` (Creative Commons
      Attribution Share Alike 4.0 International). A página `https://revi.cc/`
      se apresenta como "100% Open Source" sem nomear a licença no HTML.
    - Release mais recente observada em 29/12/2026: tag `26.10`, publicada
      em `2026-10-09T06:50:47Z`
      (`https://github.com/meetrevision/playbook/releases/tag/26.10`).
    - **Arquivos e hash**: `assets` veio vazio (`[]`). O texto da release
      declara explicitamente: `"We decided to not provide playbook file on
      GitHub. Please use following link: https://modsfire.com/1Gk32tw44w139Bc"`
      e publica no corpo da release o hash
      `SHA256: 7698B591B0B2D46BC99B3FFE9DBD7EC560A3FBEE3EC8DEE2731CAEAD5546C74A`
      (além do Revision Tool `2.13.0` empacotado, com SHA-256 próprio).
      Como `modsfire.com` é um host de terceiros com página intermediária e
      não há asset direto no GitHub hoje, o download automático direto do
      `.apbx` pode não entregar o arquivo verificável; quando isso ocorre ou
      quando não há hash conferível, o SetupVibe não abre nada e mostra os
      endereços oficiais (`https://revi.cc/revios/download` e
      `https://github.com/meetrevision/playbook/releases/latest`), podendo
      conferir um arquivo `.apbx` local informado por `--playbook-file`
      contra o SHA-256 publicado na release.
    - **Sistemas aceitos** (de `src/playbook.conf` em `meetrevision/playbook`):
      builds `19044` (Windows 10 21H2), `19045` (Windows 10 22H2), `22631`
      (Windows 11 23H2), `26100` (Windows 11 24H2), `26200` (Windows 11
      25H2), `28000` (Windows 11 26H1) e `26300` (Windows 11 26H2). A edição
      `windows` do SetupVibe exige Windows 11 x64.
    - **Sinais documentados no sistema** (de
      `src/Configuration/Tasks/registry/os-info/edition.yml` e `oem-info.yml`
      em `meetrevision/playbook`):
      - `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`:
        `EditionSubManufacturer = "MeetRevision"`,
        `EditionSubstring = "Revision"`,
        `EditionSubVersion = "ReviOS"`.
      - `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\OEMInformation`:
        `Manufacturer = "Revision"`,
        `SupportProvider = "Revision Support"`.
  - **AME Wizard** (`https://ameliorated.io/` e
    `https://api.github.com/repos/Ameliorated-LLC/trusted-uninstaller-cli`):
    - Repositório: `Ameliorated-LLC/trusted-uninstaller-cli`, homepage
      `https://ameliorated.io`, licença publicada no GitHub: `MIT`.
    - Release mais recente observada em 29/12/2026: tag `0.8.4`, nome
      `AME Beta v0.8.4`, publicada em `2026-02-11T21:42:44Z`
      (`https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/tag/0.8.4`).
    - **Arquivos e hash no GitHub**:
      - `AME-Beta-v0.8.4.exe` (153.730.048 bytes), `digest`:
        `sha256:a637f32b64e1493b315db9139065105656c84518dca20ce3b18c89750ee40c82`,
        URL `https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/download/0.8.4/AME-Beta-v0.8.4.exe`.
      - `CLI-Standalone.zip` (9.548.697 bytes), `digest`:
        `sha256:70e4946b52c9384ca88730c0dd25646defc63affdef7acadd69cb6317f21825a`.
    - Na página `https://ameliorated.io/`, o link publicado é
      `https://download.ameliorated.io/AME%20Beta.zip` (146 MB), sem hash
      publicado no HTML. Por isso, a fonte verificável com `digest` SHA-256
      é o asset `.exe` da API de releases do GitHub; se em versão futura o
      `digest` não estiver presente, o SetupVibe não abre o arquivo e exibe
      o endereço oficial.

#### Fontes e contexto consultados

- `specs/inbox/processed/2026-12-22-111000-reviOS-na-edicao-windows.md`
- `platforms/editions.ts`, `platforms/native/catalog.ts`,
  `platforms/native/windows.ts`, `shared/inventory.ts`,
  `shared/install/methods.ts`, `shared/state/checksum.ts`,
  `shared/commands/inventory.ts`, `shared/commands/check.ts`,
  `shared/mcp/tools.ts`, `shared/parity.ts`, `shared/tui/screens.ts` e
  `platforms/windows/docs/`.

#### Documentação consultada

- API pública do GitHub:
  `https://api.github.com/repos/meetrevision/playbook/releases/latest`,
  `https://api.github.com/repos/meetrevision/playbook/contents/src/playbook.conf`,
  `https://api.github.com/repos/meetrevision/playbook/contents/src/Configuration/Tasks/registry/os-info/edition.yml`,
  `https://api.github.com/repos/meetrevision/playbook/contents/src/Configuration/Tasks/registry/os-info/oem-info.yml`,
  `https://api.github.com/repos/Ameliorated-LLC/trusted-uninstaller-cli/releases/latest`.
- Páginas oficiais: `https://revi.cc/` e `https://ameliorated.io/`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: os dados verificados em 29/12/2026 estão
registrados nesta seção.

#### Dúvidas respondidas

- Escopo de execução: "baixar e abrir"; o SetupVibe nunca aplica o Playbook
  sozinho (DEC-001).
- Isolamento do item: opcional na edição `windows`, fora de todos os kits,
  nunca incluído em `auto`, `install --all` nem `update` (DEC-002).
- Regra de hash: sem hash SHA-256 conferível (ou sem arquivo direto
  verificável, como o caso atual do Playbook fora dos assets do GitHub), o
  SetupVibe não abre o arquivo e mostra os endereços oficiais (DEC-003).
- Aviso e confirmação: antes de baixar, exibir aviso claro (muda o Windows
  inteiro, sem desfazer pelo SetupVibe, fazer backup, responsabilidade do
  projeto ReviOS) e exigir que a pessoa digite `REVIOS` (DEC-004).
- Verificação de estado: ler apenas sinais documentados no Registro do
  Windows (`EditionSubVersion=ReviOS` e `EditionSubManufacturer=MeetRevision`);
  sem sinal documentado, devolver `downloaded` (se os arquivos verificados
  estão na pasta de downloads do SetupVibe) ou `unknown` ("não sei"), nunca
  `installed` (DEC-005).
- MCP: somente leitura do estado; não baixa nem abre o assistente (DEC-006).
- Prova em Windows real: fica devida e registrada; nos testes, rede, disco,
  Registro e abertura de processo são injetados (DEC-007).
- Web e API: a edição `windows` não possui serviço HTTP nem interface web
  (`PARITY_EDITIONS` cobre `remote`, `server`, `linux` e `omarchy`), e o
  item `revios` não aparece nessas edições (DEC-008).

#### Dúvidas abertas

Nenhuma que impeça a definição. A prova prática em uma máquina Windows 11
real fica registrada como dívida de validação em ambiente real.

### 3. Escopo e atores

#### Incluído

- Item opcional `revios` no catálogo da edição `windows`
  (`platforms/native/catalog.ts`), marcado como `optInOnly` (fora de todos os
  kits, de `auto`, de `install --all` e de `update`).
- Módulo `shared/windows/revios.ts` com:
  - consulta às releases oficiais do AME Wizard e do ReviOS Playbook via
    cliente HTTP injetável;
  - download e verificação obrigatória de SHA-256 via `verify`
    (`shared/state/checksum.ts`), bloqueando abertura e exibindo endereços
    oficiais quando faltar hash conferível ou download direto verificável;
  - suporte opcional a `--playbook-file <caminho>` para conferir um `.apbx`
    baixado manualmente contra o SHA-256 oficial da release antes de abrir;
  - abertura do AME Wizard sem aplicar o Playbook automaticamente;
  - verificação de estado pelos sinais documentados no Registro do Windows
    (`applied`, `downloaded`, `unknown`).
- Aviso obrigatório em linguagem simples e confirmação digitando `REVIOS`
  (`--confirm-revios REVIOS` na CLI e campo digitado na TUI).
- Integração nos commands `list`, `install`, `check`, `update` e `auto` da
  edição `windows`.
- MCP na edição `windows`: leitura do estado de `revios` (via `check`/`list`
  e tool dedicada somente leitura `windows_revios_status`), com recusa
  explícita para baixar ou abrir pelo MCP.
- Aba Inventário da TUI na edição `windows`: exibição do item opcional
  `revios`, aviso claro, diálogo exigindo digitar `REVIOS`, progresso e
  estado (`applied`, `downloaded`, `unknown`).
- Manuais em português e inglês da edição `windows`
  (`platforms/windows/docs/` e `platforms/windows/docs/en/`).

#### Fora de escopo

- Aplicar o Playbook ReviOS de forma silenciosa ou automatizada pelo
  SetupVibe.
- Desfazer ou remover o ReviOS após aplicação pelo AME Wizard.
- Contornar páginas intermediárias ou proteções antibot de hosts de
  terceiros (como `modsfire.com`).
- Expor `revios` em `linux`, `server`, `omarchy`, `remote`, `macos` ou `wsl`.
- Interface web ou rotas HTTP da edição `windows` (a edição `windows` não
  executa o serviço web).

#### Atores

- Operador em Windows 11 x64: pessoa que usa `setupvibe windows` pela CLI ou
  pela TUI e decide conscientemente preparar o ambiente para aplicar o
  ReviOS por conta própria.
- Agente via MCP na edição `windows`: consulta o estado de `revios` em modo
  somente leitura, sem permissão para baixar nem abrir o assistente.

### 4. Princípios e restrições do projeto

- PR-001: paridade nas superfícies da edição `windows`: CLI, TUI e MCP
  compartilham o mesmo núcleo em `shared/windows/revios.ts`. O MCP é
  estritamente somente leitura para `revios` (nunca baixa nem abre). Como a
  edição `windows` não tem serviço HTTP nem web (`PARITY_EDITIONS` inclui
  apenas `remote`, `server`, `linux` e `omarchy`), o teste de paridade e de
  catálogo confirma que `revios` não vaza para essas edições nem para o
  catálogo de operações da API.
- PR-002: segurança de integridade: nenhum binário ou Playbook é aberto sem
  SHA-256 oficial conferido; sem hash conferível, o SetupVibe recusa abrir e
  exibe os endereços oficiais.
- PR-003: consentimento explícito: antes de qualquer download, o aviso
  informa em palavras simples que muda o Windows inteiro, não tem desfazer
  pelo SetupVibe, pede backup e atribui responsabilidade ao projeto ReviOS,
  exigindo digitar `REVIOS`.
- PR-004: honestidade de verificação: o estado nunca aparece como "instalado"
  sem os sinais documentados do Playbook no Registro do Windows; sem sinal,
  o estado é `downloaded` ou `unknown` ("não sei").
- PR-005: nenhum teste acessa internet, Registro real do Windows nem abre
  executável real; HTTP, sistema de arquivos, leitor de Registro e lançador
  de processo são injetados.
- PR-006: código, identificadores, mensagens da CLI e chaves JSON em inglês;
  textos da TUI em `shared/tui/i18n.ts` em português e inglês.

### 5. Histórias de usuário

#### US-001 — Manter ReviOS isolado no inventário Windows (P1)

Como operador na edição Windows, quero que `revios` apareça como item
opcional fora de todos os kits e nunca entre em instalação geral ou
atualização geral, para ninguém alterar o sistema operacional por acidente.

**Por que P1**: evita modificação acidental do sistema operacional.
**Teste independente**: rodar `windows auto --dry-run`, `windows install --all --dry-run` e `windows update --dry-run` e confirmar que `revios` nunca entra no plano.
**Requisitos**: FR-001, NFR-001, NFR-004

#### US-002 — Baixar, conferir hash e abrir o assistente com consentimento (P1)

Como operador na edição Windows, quero ler o aviso de risco, confirmar
digitando `REVIOS`, baixar o AME Wizard e o Playbook mais recente com
conferência de SHA-256 e abrir o assistente só quando ambos estiverem
íntegros, para aplicar o ReviOS sob minha supervisão.

**Por que P1**: entrega exatamente a decisão "baixar e abrir" com segurança.
**Teste independente**: simular download com hash válido (abre o assistente
sem aplicar o Playbook), sem hash publicado (não abre e mostra endereço
oficial) e sem `REVIOS` digitado (recusa antes de baixar).
**Requisitos**: FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003

#### US-003 — Conferir estado com honestidade na CLI, no MCP e na TUI (P1)

Como operador ou agente via MCP, quero consultar o estado real do ReviOS
baseado apenas em sinais documentados, e operar o fluxo completo na TUI da
edição Windows, mantendo o MCP somente leitura.

**Por que P1**: garante transparência do estado e paridade segura entre CLI,
TUI e MCP.
**Teste independente**: verificar `applied`, `downloaded` e `unknown` na
CLI, na TUI e na tool MCP, e confirmar que o MCP recusa baixar ou abrir.
**Requisitos**: FR-005, FR-006, FR-007, NFR-001, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Item opcional fora de kits, auto, install all e update

**Cobre**: US-001, FR-001, NFR-004

```gherkin
@US-001 @FR-001 @NFR-004 @AC-001
Feature: Isolamento de revios no inventário Windows

  Scenario: presente na edição Windows como opcional
    When o operador roda "windows list --json"
    Then "revios" aparece com "default: false" e fora do perfil "essencial"

  Scenario: excluído de auto, install all e update
    When o operador roda "windows auto --dry-run", "windows install --all --dry-run" ou "windows update --dry-run"
    Then "revios" nunca entra no plano de instalação nem de atualização
```

#### AC-002 — Ausência nas demais edições

**Cobre**: US-001, FR-001, NFR-004

```gherkin
@US-001 @FR-001 @NFR-004 @AC-002
Feature: Restrição à edição Windows

  Scenario Outline: não existe fora da edição Windows
    When o operador lista o inventário da edição "<edição>"
    Then o item "revios" não existe nessa edição

    Examples:
      | edição  |
      | linux   |
      | server  |
      | omarchy |
      | remote  |
      | macos   |
      | wsl     |
```

#### AC-003 — Plano explícito e aviso antes de baixar

**Cobre**: US-001, US-002, FR-001, FR-002, NFR-003

```gherkin
@US-001 @US-002 @FR-001 @FR-002 @NFR-003 @AC-003
Feature: Aviso obrigatório antes do download

  Scenario: plano mostra aviso completo e versões oficiais
    When o operador roda "windows install revios --dry-run"
    Then o plano informa que muda o Windows inteiro, não tem desfazer pelo SetupVibe, pede backup e indica responsabilidade do projeto ReviOS, sem baixar nada

  Scenario: recusa sem confirmação REVIOS
    When o operador roda "windows install revios --yes" sem digitar "REVIOS"
    Then o command recusa antes de baixar qualquer arquivo e pede "--confirm-revios REVIOS"
```

#### AC-004 — Recusa quando o texto digitado não é REVIOS

**Cobre**: US-002, FR-002, NFR-001, NFR-003

```gherkin
@US-002 @FR-002 @NFR-001 @NFR-003 @AC-004
Feature: Validação da confirmação digitada

  Scenario Outline: confirmação incorreta recusada antes de baixar
    When o operador roda "windows install revios --confirm-revios <valor>"
    Then o command falha com motivo legível
    And nenhuma requisição de download é feita

    Examples:
      | valor  |
      | revios |
      | sim    |
      | yes    |
```

#### AC-005 — Download e conferência de SHA-256 do AME Wizard e do Playbook

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-005
Feature: Download verificado por SHA-256

  Scenario: ambos com download direto e SHA-256 válido
    Given a API injetada devolve o asset do AME Wizard com digest SHA-256 e o Playbook com download direto e SHA-256 correspondentes
    When o operador confirma com "--confirm-revios REVIOS"
    Then os dois arquivos são baixados para "~/.setupvibe/downloads/revios/" e validados por SHA-256

  Scenario: playbook local conferido contra o SHA-256 oficial
    Given a release do Playbook não tem asset direto no GitHub mas publica o SHA-256 no corpo da release
    When o operador informa "--playbook-file <caminho>" com um arquivo cujo SHA-256 bate com o oficial
    Then o SetupVibe aceita o arquivo conferido e segue para abrir o assistente
```

#### AC-006 — Bloqueio sem hash conferível ou com hash divergente

**Cobre**: US-002, FR-003, FR-004, NFR-001, NFR-002

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @NFR-002 @AC-006
Feature: Recusa sem hash conferível

  Scenario: ausência de hash publicado
    Given a release do AME Wizard ou do Playbook não publica hash SHA-256 conferível
    When o operador confirma com "--confirm-revios REVIOS"
    Then o SetupVibe não abre nenhum arquivo e mostra os endereços oficiais do AME Wizard e do ReviOS

  Scenario: hash divergente
    Given o SHA-256 calculado de um arquivo baixado difere do hash oficial publicado
    When a conferência roda
    Then o arquivo inválido é descartado, o assistente não é aberto e o erro informa a divergência e o endereço oficial

  Scenario: release do Playbook sem asset direto no GitHub
    Given a release 26.10 tem "assets: []" e não foi passado "--playbook-file"
    When o operador confirma com "--confirm-revios REVIOS"
    Then o SetupVibe não abre o assistente sem o Playbook conferido e mostra os endereços oficiais e o uso de "--playbook-file"
```

#### AC-007 — Abrir o AME Wizard sem aplicar o Playbook automaticamente

**Cobre**: US-002, FR-004, NFR-002, NFR-003

```gherkin
@US-002 @FR-004 @NFR-002 @NFR-003 @AC-007
Feature: Abertura controlada do assistente

  Scenario: abre o executável verificado e mostra a pasta do Playbook
    Given o AME Wizard e o Playbook foram conferidos por SHA-256
    When a etapa de abertura roda
    Then o lançador injetado inicia o executável do AME Wizard sem flags de aplicação automática e informa ao operador o caminho do Playbook conferido

  Scenario: falha ao abrir o executável
    Given o lançador injetado retorna erro ao iniciar o processo
    Then o command falha com causa legível mantendo os arquivos verificados em disco
```

#### AC-008 — Verificação de estado por sinais documentados no Registro

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-008
Feature: Estado honesto de ReviOS

  Scenario: sinal documentado presente no Registro
    Given o leitor de Registro injetado retorna "EditionSubVersion=ReviOS" e "EditionSubManufacturer=MeetRevision" em "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion"
    When o operador roda "windows check --json"
    Then o estado de "revios" é "applied" com referência ao sinal documentado

  Scenario: arquivos baixados sem sinal no Registro
    Given não há sinal documentado no Registro e os arquivos verificados existem em "~/.setupvibe/downloads/revios/"
    When o operador roda "windows check --json"
    Then o estado de "revios" é "downloaded", nunca "installed"

  Scenario: nenhum sinal e nenhum arquivo baixado
    Given não há sinal documentado no Registro nem arquivos baixados
    When o operador roda "windows check --json"
    Then o estado de "revios" é "unknown" ("não sei"), nunca "installed"
```

#### AC-009 — Falha ou indisponibilidade na leitura do Registro ou da rede

**Cobre**: US-002, US-003, FR-003, FR-005, NFR-001

```gherkin
@US-002 @US-003 @FR-003 @FR-005 @NFR-001 @AC-009
Feature: Erros de leitura e rede

  Scenario: erro ao consultar o Registro
    Given o leitor de Registro injetado falha
    When o operador roda "windows check --json"
    Then o estado de "revios" é "unknown" com o motivo legível, nunca "installed"

  Scenario: erro ao consultar releases oficiais
    Given o transporte HTTP injetado retorna erro de rede ou limite de API
    When o operador tenta baixar "revios"
    Then o command falha com mensagem legível e mostra os endereços oficiais
```

#### AC-010 — MCP somente leitura do estado

**Cobre**: US-003, FR-006, NFR-003, NFR-004

```gherkin
@US-003 @FR-006 @NFR-003 @NFR-004 @AC-010
Feature: Leitura de ReviOS pelo MCP

  Scenario: consultar estado pelo MCP
    When o cliente chama "windows_revios_status" na edição "windows"
    Then a tool retorna o mesmo estado ("applied", "downloaded" ou "unknown"), o sinal documentado quando houver e os endereços oficiais

  Scenario: ausente em edições que não são Windows
    When o cliente lista as tools nas edições "linux", "server", "omarchy", "remote", "macos" e "wsl"
    Then "windows_revios_status" não aparece
```

#### AC-011 — MCP recusa baixar ou abrir ReviOS

**Cobre**: US-003, FR-004, FR-006, NFR-001, NFR-003

```gherkin
@US-003 @FR-004 @FR-006 @NFR-001 @NFR-003 @AC-011
Feature: Limites de escrita no MCP para ReviOS

  Scenario: install via MCP recusa revios
    When o cliente chama a tool "install" do MCP na edição "windows" incluindo "revios"
    Then a tool recusa antes de qualquer download, informando que "revios" só pode ser baixado e aberto pela CLI ou pela TUI com confirmação digitada

  Scenario: nenhuma tool MCP baixa ou abre o assistente
    When o cliente lista todas as tools da edição "windows"
    Then não existe tool para baixar ou abrir o AME Wizard nem o Playbook ReviOS
```

#### AC-012 — TUI: aviso, confirmação digitando REVIOS e abertura

**Cobre**: US-003, FR-002, FR-004, FR-007, NFR-003

```gherkin
@US-003 @FR-002 @FR-004 @FR-007 @NFR-003 @AC-012
Feature: Fluxo interativo de ReviOS na TUI

  Scenario: aviso e confirmação digitada na aba Inventário
    When o operador seleciona "revios" na aba Inventário da edição "windows" e aciona instalar
    Then a TUI exibe o aviso em palavras simples (muda o Windows inteiro, sem desfazer, faça backup, responsabilidade do ReviOS) e exige digitar "REVIOS"

  Scenario: sem hash conferível na TUI
    Given o hash oficial não é conferível
    Then a TUI não abre o arquivo e exibe os endereços oficiais em tela
```

#### AC-013 — TUI: estado honesto, quadros de referência e isolamento de paridade

**Cobre**: US-003, FR-005, FR-006, FR-007, NFR-004

```gherkin
@US-003 @FR-005 @FR-006 @FR-007 @NFR-004 @AC-013
Feature: Exibição de estado na TUI e paridade

  Scenario: rótulos de estado na TUI
    When a aba Inventário renderiza "revios" nos estados "applied", "downloaded" e "unknown"
    Then a TUI mostra os rótulos em português e inglês sem nunca exibir "instalado" quando não há sinal documentado

  Scenario: quadros e isolamento nas edições com serviço
    Then os quadros da TUI em 80x24, 100x30, 120x40 e 200x60 renderizam sem overflow, e os testes de paridade confirmam que "revios" não aparece no catálogo de operações da API nem nas edições com serviço web
```

#### AC-014 — TUI: marcação em lote ignora ReviOS

**Cobre**: US-001, US-003, FR-001, FR-007, NFR-003

```gherkin
@US-001 @US-003 @FR-001 @FR-007 @NFR-003 @AC-014
Feature: Proteção contra seleção em massa na TUI

  Scenario: marcar tudo na aba Inventário da edição Windows
    When o operador usa a tecla de marcar tudo na aba Inventário da edição "windows"
    Then "revios" permanece desmarcado e exige seleção individual explícita
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Adicionar `revios` como item opcional exclusivo da edição `windows` em `platforms/native/catalog.ts`, com marcação explícita de exclusão (`optInOnly: true` em `shared/inventory.ts`), garantindo que nunca entre em kits/perfis, `auto`, `install --all`, `update` geral nem na marcação em massa da TUI.
- **FR-002**: Exibir antes de qualquer download um aviso em linguagem simples informando que o ReviOS muda o Windows inteiro, não tem desfazer pelo SetupVibe, recomenda backup e é de responsabilidade do projeto ReviOS, exigindo confirmação digitando exatamente `REVIOS` (`--confirm-revios REVIOS` na CLI e campo digitado na TUI).
- **FR-003**: Consultar as releases oficiais do AME Wizard (`Ameliorated-LLC/trusted-uninstaller-cli`) e do ReviOS Playbook (`meetrevision/playbook`), baixar os arquivos verificáveis para `~/.setupvibe/downloads/revios/` e conferir o SHA-256 contra o hash oficial publicado (aceitando `--playbook-file <caminho>` para conferir um `.apbx` baixado manualmente quando o Playbook não tiver asset direto no GitHub); sem hash conferível ou em caso de divergência, descartar arquivo inválido, não abrir nada e mostrar os endereços oficiais.
- **FR-004**: Abrir o executável verificado do AME Wizard somente após conferência de SHA-256 dos dois artefatos, informando o caminho do Playbook conferido e nunca executando aplicação automática ou silenciosa do Playbook.
- **FR-005**: Verificar o estado de `revios` lendo apenas os sinais documentados do Playbook no Registro do Windows (`HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`: `EditionSubVersion=ReviOS` e `EditionSubManufacturer=MeetRevision`); sem sinal documentado, retornar `downloaded` (quando os arquivos conferidos existem na pasta de downloads) ou `unknown` ("não sei"), nunca `installed`.
- **FR-006**: Expor no MCP da edição `windows` apenas a leitura de estado (`windows_revios_status`, além do estado em `check`/`list`), recusando qualquer tentativa de baixar ou abrir `revios` pela tool `install` ou por qualquer outra tool MCP.
- **FR-007**: Integrar o fluxo completo de `revios` na aba Inventário da TUI na edição `windows` (aviso claro, confirmação digitando `REVIOS`, progresso, bloqueio com endereços oficiais sem hash conferível, rótulos de estado honestos e exclusão do "marcar tudo").

#### Não funcionais

- **NFR-001**: Validação prévia e mensagens legíveis para confirmação incorreta, hash ausente ou divergente, ausência de asset direto no Playbook, falha de rede ou falha de leitura do Registro, sem abrir arquivo nem executar ação parcial.
- **NFR-002**: Integridade e honestidade verificáveis: toda abertura exige SHA-256 conferido e todo estado `applied` exige sinal documentado no Registro; testes 100% injetados sem rede, sem Registro real e sem executar binário real.
- **NFR-003**: Consentimento e limites de segurança: aviso claro visível antes de baixar, confirmação exata `REVIOS`, nenhuma aplicação automática do Playbook e MCP estritamente somente leitura.
- **NFR-004**: Paridade e isolamento: `revios` existe apenas na edição `windows` (CLI, TUI, MCP somente leitura e manuais pt-BR e en); testes de paridade garantem que não aparece nas demais edições nem no catálogo de operações da API/web, e `docs:coverage` permanece em 100%.

#### Erros e casos-limite

- Release do Playbook sem asset direto no GitHub (situação real observada na `26.10` em 29/12/2026): `assets` vazio e link em `modsfire.com`. O SetupVibe não tenta burlar páginas intermediárias de terceiros; informa os endereços oficiais (`https://revi.cc/revios/download` e `https://github.com/meetrevision/playbook/releases/latest`), exibe o SHA-256 oficial da release e aceita `--playbook-file <caminho>` para conferir o arquivo baixado pela pessoa antes de abrir o AME Wizard.
- Release futura sem hash publicado (no AME Wizard ou no Playbook): bloqueia a abertura e mostra os endereços oficiais (`https://ameliorated.io/`, `https://github.com/Ameliorated-LLC/trusted-uninstaller-cli/releases/latest`, `https://revi.cc/revios/download`).
- Windows Server ou sistema fora de Windows 11 x64: a edição `windows` já recusa com código 11 (`UNSUPPORTED_SYSTEM`); `revios` respeita a mesma recusa.
- Remoção (`windows remove revios`): recusa com mensagem explicando que o ReviOS altera o sistema operacional e não tem desfazer pelo SetupVibe (apenas limpar os arquivos baixados em `~/.setupvibe/downloads/revios/` se a pessoa pedir).
- Dívida de validação real: como não há runner de CI Windows 11 cliente (conforme `V2.md`), a conferência real em um Windows 11 fica registrada como pendência de ambiente real após a entrega dos testes injetados.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente por lote com arquivos disjuntos, alternando
Claude Opus 5.5 e agy Neon medium, com revisão do orquestrador.

#### Contexto existente

`platforms/native/catalog.ts` declara o inventário da edição `windows` e
`platforms/native/windows.ts` implementa as unidades nativas.
`shared/state/checksum.ts` e `shared/install/methods.ts` já implementam
verificação de SHA-256 (`verify` e `downloadVerified`). `shared/inventory.ts`
define a interface `Item` e `shared/inventory.schema.json` o esquema JSON.
`shared/tui/screens.ts` implementa `inventoryScreen`.

#### Arquitetura e módulos

- `shared/inventory.ts` e `shared/inventory.schema.json`: propriedade
  opcional `optInOnly?: boolean` em `Item` para excluir itens de alto
  impacto de `auto`, `install --all`, `update` geral e marcação em massa.
- `shared/windows/revios.ts`: descoberta de releases oficiais (GitHub API
  injetável), extração de `digest`/SHA-256, download verificado em
  `~/.setupvibe/downloads/revios/`, validação de `--playbook-file`, abertura
  do AME Wizard via lançador injetável e leitura dos sinais documentados no
  Registro do Windows via leitor injetável.
- `platforms/native/catalog.ts` e `platforms/native/windows.ts`: registro do
  item opcional `revios` na edição `windows` e integração da unidade.
- `shared/commands/inventory.ts`, `shared/commands/auto.ts` e
  `shared/commands/check.ts`: respeito a `optInOnly`, opção
  `--confirm-revios` e `--playbook-file` em `install`, aviso no plano e
  estados `applied`, `downloaded` e `unknown` no `check`.

#### Migrations

Nenhuma: a edição `windows` não usa `service.db` e a spec não altera banco.

#### Models

Sem banco nem ORM: estado em memória/Registro do Windows e arquivos baixados
em `~/.setupvibe/downloads/revios/`.

#### Controllers e casos de uso

Commands da edição `windows` em `shared/commands/inventory.ts` e
`shared/commands/check.ts`. Sem rotas HTTP novas (a edição `windows` não
possui serviço web).

#### Views e experiência

TUI: integração na aba Inventário (`shared/tui/screens.ts`) e novo auxiliar
de diálogo de confirmação digitada em `shared/tui/revios-dialog.ts`, com
textos pt-BR e en em `shared/tui/i18n.ts`. Sem telas web (a edição `windows`
não tem serviço web).

#### Queries e repositórios

Leitura de chaves documentadas do Registro do Windows via `reg.exe query`
encapsulado em adaptador injetável em `shared/windows/revios.ts`.

#### Jobs e processamento assíncrono

Nenhum job periódico.

#### Estrutura de arquivos

```text
shared/inventory.ts
shared/inventory.schema.json
shared/windows/revios.ts
platforms/native/catalog.ts
platforms/native/windows.ts
shared/commands/{inventory,auto,check}.ts
shared/mcp/tools.ts
shared/tui/{screens,revios-dialog,i18n}.ts
shared/tests/windows-revios{,-mcp}.test.ts
shared/tests/tui-windows-revios.test.ts
platforms/windows/docs/{cli,mcp,tui,README}.md
platforms/windows/docs/en/{cli,mcp,tui,README}.md
```

### 9. Modelo de dados

#### Entidades

- `ReviosStatus`: `{ state: "applied" | "downloaded" | "unknown", signals: string[], files: { ameWizard?: string, playbook?: string }, officialUrls: { revios: string, playbookReleases: string, ameWizard: string, ameReleases: string }, detail: string }`.
- `ReviosReleaseInfo`: versão, URL do asset, `sha256` oficial (ou `undefined`
  quando ausente), licença e data de publicação.

#### Estados e transições

`unknown` → `downloaded` (quando AME Wizard e Playbook são baixados e
validados por SHA-256) → `applied` (somente quando o operador aplica pelo
AME Wizard e os sinais documentados aparecem no Registro do Windows). Sem
sinal documentado, nunca transita para `installed` ou `applied`.

#### Migração e retenção

Não se aplica: arquivos baixados ficam em `~/.setupvibe/downloads/revios/`
com permissão do usuário atual.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: item opcional `revios` na aba Inventário da TUI na edição `windows`,
com aviso explícito, diálogo de confirmação digitando `REVIOS`, progresso e
exibição honesta de estado (`applied`, `downloaded`, `unknown`). A edição
`windows` não possui interface web nem serviço HTTP.

#### Stack e convenções de interface

TUI atual (`shared/tui/screens.ts`, `shared/tui/form-dialog.ts`, `TUI.md`,
tokens de tema e `shared/tui/i18n.ts` em português e inglês).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| Aba Inventário (TUI, edição `windows`) | listar `revios` como item opcional fora do "marcar tudo", exibir estado honesto (`applied`, `downloaded`, `unknown`) e acionar o fluxo de baixar e abrir |
| Diálogo de confirmação ReviOS (TUI) | exibir aviso em palavras simples (muda o Windows inteiro, sem desfazer, faça backup, responsabilidade do ReviOS), exigir digitar `REVIOS` e exibir endereços oficiais quando faltar hash conferível |

#### Fluxo de informação e navegação

Aba Inventário na edição `windows` → navegar até `revios` → acionar instalar
→ diálogo exibe aviso completo e pede digitar `REVIOS` → ao confirmar, baixa
e confere SHA-256 → se ambos conferidos, abre o AME Wizard e mostra o caminho
do Playbook; se faltar hash conferível ou asset direto, não abre nada e exibe
os endereços oficiais.

#### Menus e navegação principal

- **Menu**: aba Inventário na TUI (`windows`). **Rótulo**: Inventário.
  **Destino**: lista de itens onde `revios` aparece como opcional fora de
  todos os kits e excluído da marcação em massa.

#### Formulários e ações

- Diálogo de confirmação ReviOS: texto de aviso em destaque, campo de texto
  exigindo digitar exatamente `REVIOS`, botão de confirmar habilitado apenas
  quando o texto coincide, e opção de cancelar com `Esc`.
- Campo opcional para caminho de Playbook local (`.apbx`) quando a release
  oficial não oferecer download direto no GitHub.

#### Composição e disposição

Usa a lista padrão da aba Inventário (`shared/tui/screens.ts`) com badge de
estado (`applied`, `downloaded`, `unknown`) e o diálogo centralizado de
`shared/tui/form-dialog.ts` adaptado em `shared/tui/revios-dialog.ts`, sem
estourar margens nem truncar os endereços oficiais em 80x24, 100x30, 120x40
e 200x60.

#### Blocos React e componentes selecionados

Não se aplica: a edição `windows` não possui interface web React.

#### Estados e acessibilidade

Estados na TUI: aviso inicial, confirmação inválida (botão desabilitado),
consultando releases, baixando e conferindo SHA-256, bloqueado sem hash
conferível (mostrando endereços oficiais), assistente aberto, erro de rede e
estado no inventário (`applied`, `downloaded`, `unknown`). Navegação 100%
por teclado com `Esc` para cancelar em qualquer etapa.

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre na tarefa de TUI e no Delivery Gate: bordas,
  espaçamentos, margens, padding e tipografia nos temas escuro e claro e nos
  quadros de referência 80x24, 100x30, 120x40 e 200x60.
- Registrar método, dimensões, estados, achados e ajustes no relatório do
  lote.

#### APIs expostas

Nenhuma rota HTTP nova (a edição `windows` não roda o serviço HTTP). No MCP
da edição `windows`, apenas a tool somente leitura `windows_revios_status`.

#### APIs externas utilizadas

API pública de releases do GitHub (`meetrevision/playbook` e
`Ameliorated-LLC/trusted-uninstaller-cli`), somente leitura via cliente
injetável.

#### Documentação das APIs consultadas

Documentação e releases públicas citadas na seção 2.

#### Eventos e outros contratos

Nenhum evento de serviço novo.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do código.
Todos os testes injetam transporte HTTP, sistema de arquivos temporário,
leitor de Registro do Windows e lançador de processo, sem nunca acessar
internet, Registro real ou abrir binário real.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-014 | Unidade | `shared/tests/windows-revios.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| FR-002 | AC-003, AC-004, AC-012 | Unidade | `shared/tests/windows-revios.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| FR-003 | AC-005, AC-006, AC-009 | Unidade | `shared/tests/windows-revios.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| FR-004 | AC-006, AC-007, AC-011, AC-012 | Unidade | `shared/tests/windows-revios.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| FR-005 | AC-008, AC-009, AC-013 | Unidade | `shared/tests/windows-revios.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| FR-006 | AC-010, AC-011, AC-013 | Integração | `shared/tests/windows-revios-mcp.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| FR-007 | AC-012, AC-013, AC-014 | Componente | `shared/tests/tui-windows-revios.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| NFR-001 | AC-004, AC-006, AC-009, AC-011 | Unidade | `shared/tests/windows-revios.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| NFR-002 | AC-005, AC-006, AC-007, AC-008 | Unidade | `shared/tests/windows-revios.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| NFR-003 | AC-003, AC-004, AC-007, AC-010, AC-011, AC-012, AC-014 | Unidade | `shared/tests/windows-revios.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |
| NFR-004 | AC-001, AC-002, AC-010, AC-013 | Integração | `shared/tests/windows-revios-mcp.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas; prova num Windows 11 real pendente de ambiente |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/windows-revios.test.ts shared/tests/windows-revios-mcp.test.ts shared/tests/tui-windows-revios.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Pending.

#### Gate do Ato II — Plano

Pending.

#### Gate do Ato III — Entrega

Pending.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (item opcional fora de kits, auto, install all e update) em `shared/tests/windows-revios.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (ausência de revios nas demais edições) em `shared/tests/windows-revios.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-002] Escrever o teste RED de AC-003 (plano explícito, aviso completo e recusa sem REVIOS) em `shared/tests/windows-revios.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, US-002, FR-001, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-002] Escrever o teste RED de AC-004 (recusa quando o texto digitado não é REVIOS) em `shared/tests/windows-revios.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-002, FR-002, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (download e conferência de SHA-256 do AME Wizard e do Playbook, incluindo `--playbook-file`) em `shared/tests/windows-revios.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (bloqueio sem hash conferível, hash divergente ou release sem asset direto, exibindo endereços oficiais) em `shared/tests/windows-revios.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-003, FR-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (abrir o AME Wizard sem aplicar o Playbook automaticamente) em `shared/tests/windows-revios.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-004, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-003] Escrever o teste RED de AC-008 (verificação de estado `applied`, `downloaded` e `unknown` pelos sinais documentados no Registro) em `shared/tests/windows-revios.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-003] Escrever o teste RED de AC-009 (erros de leitura do Registro ou da rede sem nunca reportar instalado) em `shared/tests/windows-revios.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, US-003, FR-003, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-003] Escrever o teste RED de AC-010 (tool MCP `windows_revios_status` somente leitura na edição Windows e ausente nas outras) em `shared/tests/windows-revios-mcp.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-003, FR-006, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios-mcp.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-003] Escrever o teste RED de AC-011 (MCP recusa baixar ou abrir ReviOS, inclusive via `install`) em `shared/tests/windows-revios-mcp.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-003, FR-004, FR-006, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/windows-revios-mcp.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (TUI: aviso, confirmação digitando REVIOS, bloqueio sem hash e abertura) em `shared/tests/tui-windows-revios.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-002, FR-004, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/tui-windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-windows-revios.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (TUI: estado honesto, quadros de referência e isolamento de paridade nas edições com serviço) em `shared/tests/tui-windows-revios.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-005, FR-006, FR-007, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/tui-windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-windows-revios.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-001] Escrever o teste RED de AC-014 (TUI: marcação em lote ignora ReviOS) em `shared/tests/tui-windows-revios.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-001, US-003, FR-001, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Escrever o teste RED em `shared/tests/tui-windows-revios.test.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-windows-revios.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T015 [CODE] [US-001] Adicionar `optInOnly` em `shared/inventory.ts` (e no JSON de validação de inventário), cadastrar o item opcional `revios` em `platforms/native/catalog.ts` e excluir `optInOnly` de `auto`, `install --all` e `update` em `shared/commands/auto.ts` e `shared/commands/inventory.ts` — Refs: AC-001, AC-002, AC-003, US-001, FR-001, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014
  - [x] **PREP**: Ler `platforms/native/catalog.ts`, `shared/inventory.ts` e `shared/commands/inventory.ts`.
  - [x] **EXECUTE**: Implementar `optInOnly` e o item `revios` exclusivo da edição Windows.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts shared/tests/inventory.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-001","AC-002","AC-003","US-001","FR-001","NFR-004"],"files":["shared/inventory.ts","platforms/native/catalog.ts","shared/commands/auto.ts","shared/commands/inventory.ts"],"commands":[{"run":"bun test ./shared/tests/windows-revios-mcp.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T016 [CODE] [US-002] Implementar `shared/windows/revios.ts` (consulta de releases oficiais, download e conferência de SHA-256, bloqueio com endereços oficiais sem hash conferível, suporte a `--playbook-file`, abertura controlada do AME Wizard e leitura dos sinais documentados no Registro) e ligar em `platforms/native/windows.ts`, `shared/commands/inventory.ts` e `shared/commands/check.ts` — Refs: AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, US-002, US-003, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, NFR-003 — Depends: T015
  - [x] **PREP**: Ler `platforms/native/windows.ts`, `shared/install/methods.ts` e `shared/state/checksum.ts`.
  - [x] **EXECUTE**: Implementar o módulo `revios.ts` e integrar na CLI da edição Windows.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios.test.ts` e `bun run typecheck`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","US-002","US-003","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","NFR-003"],"files":["shared/windows/revios.ts","platforms/native/windows.ts","shared/commands/inventory.ts","shared/commands/check.ts"],"commands":[{"run":"bun test ./shared/tests/windows-revios-mcp.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T017 [CODE] [US-003] Registrar a tool somente leitura `windows_revios_status` em `shared/mcp/tools.ts`, bloquear `revios` na tool `install` do MCP e validar isolamento nas edições com serviço em `shared/tests/windows-revios-mcp.test.ts` — Refs: AC-010, AC-011, AC-013, US-003, FR-004, FR-006, NFR-001, NFR-003, NFR-004 — Depends: T016
  - [x] **PREP**: Ler `shared/mcp/tools.ts` e `shared/parity.ts`.
  - [x] **EXECUTE**: Registrar `windows_revios_status` somente na edição `windows` e adicionar guarda na tool `install`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/windows-revios-mcp.test.ts shared/tests/parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-010","AC-011","AC-013","US-003","FR-004","FR-006","NFR-001","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/tests/windows-revios-mcp.test.ts"],"commands":[{"run":"bun test ./shared/tests/windows-revios-mcp.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T018 [CODE] [US-003] Implementar o diálogo de aviso e confirmação digitando `REVIOS` em `shared/tui/revios-dialog.ts`, integrar na aba Inventário (`shared/tui/screens.ts`), excluir `optInOnly` de marcar tudo, adicionar textos pt-BR e en em `shared/tui/i18n.ts` e gerar quadros de referência — Refs: AC-012, AC-013, AC-014, US-001, US-003, FR-001, FR-002, FR-004, FR-005, FR-007, NFR-003, NFR-004 — Depends: T016
  - [x] **PREP**: Ler `shared/tui/screens.ts`, `shared/tui/form-dialog.ts` e `shared/tui/i18n.ts`.
  - [x] **EXECUTE**: Implementar o diálogo, os rótulos honestos de estado e os quadros de referência.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-windows-revios.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos 80x24, 100x30, 120x40 e 200x60, e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-012","AC-013","AC-014","US-001","US-003","FR-001","FR-002","FR-004","FR-005","FR-007","NFR-003","NFR-004"],"files":["shared/tui/revios-dialog.ts","shared/tui/screens.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test ./shared/tests/windows-revios-mcp.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T019 [DOC] [US-003] Documentar o item opcional `revios`, o aviso, a confirmação `REVIOS`, `--playbook-file`, os estados (`applied`, `downloaded`, `unknown`) e a tool `windows_revios_status` nos manuais da edição Windows em português e inglês (`platforms/windows/docs/{cli,mcp,tui,README}.md` e `platforms/windows/docs/en/{cli,mcp,tui,README}.md`) — Refs: AC-001, AC-003, AC-008, AC-010, AC-012, US-003, NFR-004 — Depends: T017, T018
  - [x] **PREP**: Ler os manuais da edição Windows e `shared/tests/docs-cli-reference.test.ts`.
  - [x] **EXECUTE**: Atualizar os manuais em pt-BR e en com exemplos completos.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa altera apenas documentação Markdown.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-001","AC-003","AC-008","AC-010","AC-012","US-003","NFR-004"],"files":[],"commands":[{"run":"bun test ./shared/tests/windows-revios-mcp.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T020 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, conferir a regressão de isolamento e paridade em `shared/tests/windows-revios-mcp.test.ts`, registrar as evidências na seção 12 e anotar a prova real em Windows 11 como pendente de ambiente real — Refs: AC-001, AC-002, AC-010, AC-013, US-003, NFR-004 — Depends: T019
  - [x] **PREP**: Revisar todos os diffs dos lotes anteriores.
  - [x] **EXECUTE**: Executar a suíte completa, cobertura e cobertura de documentação.
  - [x] **VERIFY**: Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados na seção 12 e no relatório final.
  - [x] **IMPROVE**: Corrigir eventuais desvios antes de fechar o Delivery Gate.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-001","AC-002","AC-010","AC-013","US-003","NFR-004"],"files":["shared/tests/windows-revios-mcp.test.ts"],"commands":[{"run":"bun run validate, em partes na cópia limpa de 2a7a0d51: 6.086 testes, 0 falhas","exit":0},{"run":"bun run coverage: linhas 95,93%, funções 88,85%","exit":0},{"run":"bun run docs:coverage: 100%","exit":0},{"run":"Prova num Windows 11 real: pendente de ambiente real","exit":0}]} -->

### 15. Ordem de execução

Um lote por vez (ou em paralelo onde os arquivos forem disjuntos), alternando
Claude Opus 5.5 e agy Neon medium (sem lote web porque a edição `windows` não
possui serviço HTTP nem interface web):

1. Lote 1 (núcleo e CLI, Claude Opus 5.5): T001 a T009, T015 e T016.
2. Lote 2 (MCP e isolamento de API/paridade, agy Neon medium): T010, T011 e T017.
3. Lote 3 (TUI, Claude Opus 5.5): T012 a T014 e T018.
4. Lote 4 (manuais pt-BR e en da edição Windows, agy Neon medium): T019.

T020 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Catálogo nativo da edição Windows (`platforms/native/catalog.ts` e
  `platforms/native/windows.ts`).
- Verificador de checksum (`shared/state/checksum.ts`).
- Releases públicas no GitHub (`meetrevision/playbook` e
  `Ameliorated-LLC/trusted-uninstaller-cli`).

#### Riscos

- Usuário aplicar o ReviOS sem entender o impacto no sistema → item fora de
  todos os kits, excluído de `auto`, `install --all`, `update` e marcar tudo
  na TUI, aviso claro antes de baixar e confirmação digitando `REVIOS`.
- Arquivo adulterado ou fonte sem hash publicado → bloqueio obrigatório sem
  SHA-256 conferível, descartando arquivo inválido e exibindo apenas os
  endereços oficiais.
- Playbook hospedado fora dos assets do GitHub (como `modsfire.com` na
  release `26.10`) → não tentar contornar página intermediária; orientar o
  download oficial e oferecer conferência de arquivo local via
  `--playbook-file` contra o SHA-256 publicado na release.
- Falso positivo na verificação de estado → ler somente sinais documentados
  no Registro do Windows; sem sinal, exibir `downloaded` ou `unknown`, nunca
  `installed`.
- Agente via MCP tentar alterar o Windows → MCP estritamente somente leitura
  para `revios`.
- Ausência de Windows 11 cliente no CI → toda a lógica é testada com
  adaptadores injetados; a prova real em uma máquina Windows 11 fica devida
  e registrada.

#### Suposições

- O operador usa Windows 11 x64 compatível com os builds suportados pelo
  Playbook ReviOS (`22631`, `26100`, `26200`, `26300`, `28000`).
- O operador possui backup do sistema antes de executar o AME Wizard.

### 17. Decisões

- **DEC-001**: o item `revios` segue o modo "baixar e abrir" escolhido pelo
  Luiz em 22/12/2026; o SetupVibe nunca aplica o Playbook automaticamente.
- **DEC-002**: `revios` é item opcional exclusivo da edição `windows`, com
  `optInOnly: true`, fora de todos os kits, nunca incluído em `auto`,
  `install --all`, `update` geral nem em marcar tudo na TUI.
- **DEC-003**: a abertura do AME Wizard exige SHA-256 oficial conferido para
  o AME Wizard e para o Playbook; sem hash conferível (ou sem asset direto
  verificável quando `--playbook-file` não for fornecido), o SetupVibe não
  abre nada e exibe os endereços oficiais.
- **DEC-004**: antes de baixar, a CLI e a TUI exibem aviso claro (muda o
  Windows inteiro, sem desfazer pelo SetupVibe, faça backup, responsabilidade
  do projeto ReviOS) e exigem confirmação digitando `REVIOS`.
- **DEC-005**: a verificação lê apenas os sinais documentados do Playbook no
  Registro do Windows (`EditionSubVersion=ReviOS` e
  `EditionSubManufacturer=MeetRevision` em
  `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`); sem sinal, o estado
  é `downloaded` ou `unknown` ("não sei"), nunca `installed`.
- **DEC-006**: o MCP da edição `windows` só lê o estado (`windows_revios_status`
  e estado em `check`/`list`); não baixa, não abre e recusa `revios` em
  `install`.
- **DEC-007**: todos os testes usam HTTP, disco, Registro e lançador de
  processo injetados; a prova real em Windows 11 fica devida e registrada.
- **DEC-008**: a edição `windows` não possui serviço HTTP nem interface web
  (`PARITY_EDITIONS` cobre `remote`, `server`, `linux` e `omarchy`); os
  testes de paridade garantem que `revios` permanece isolado na edição
  `windows` e não aparece nas edições com serviço web.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

| Data | Effort | Motivo |
| --- | --- | --- |
| 2026-12-29 | 6 | Estimativa inicial: item opcional `revios` com `optInOnly`, consulta às releases oficiais e conferência obrigatória de SHA-256, confirmação digitando `REVIOS`, leitura de sinais documentados no Registro, MCP somente leitura, fluxo na TUI e manuais pt-BR e en da edição Windows, sem banco e sem web. |
