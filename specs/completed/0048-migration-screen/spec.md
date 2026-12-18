# Especificação integrada: Tela de Migração da v1 para a v2 na TUI e na web

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0048 |
| Slug | 0048-migration-screen |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-08T12:00:00Z |
| Effort rationale | Tela nova nas duas interfaces com paridade, rota de leitura na API, tool no MCP, tecla fora da numeração, testes de TUI por quadro, web e e2e, manuais e capturas. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: tela Migração na TUI (tecla M) e na web (/migrate), item na navegação, faixa de próximo passo da Home e do Painel |
| Atualizada em | 2026-12-08 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 08/12/2026 o Luiz pediu, nas palavras dele: "uma aba somente para
migração quando for possivel da v1 para v2". A captura está em
`specs/inbox/processed/2026-12-08-033000-tela-de-migracao-da-v1-para-a-v2.md` e o item
refinado em `specs/backlog/0001-tela-migracao-v1-v2.md`. A leitura do
orquestrador, já informada ao Luiz: uma tela própria de Migração na
navegação, que só existe enquanto a migração é possível.

Hoje a migração do SetupVibe 1 existe só na CLI (`setupvibe migrate` e
`migrate --dry-run`, SPEC-0012). A TUI e a web mostram uma frase de próximo
passo que manda a pessoa ao Doctor e ao terminal. A web tem a operação
`migrate` no catálogo do serviço, mas nenhuma tela a chama. Além disso, o
próximo passo fala da migração também na edição Omarchy, que não tem o
command `migrate`.

#### Resultado desejado

Quem abre a TUI ou a web numa máquina configurada pelo SetupVibe 1 encontra
a Migração na navegação, entende o que foi encontrado, o que muda e o que é
preservado, vê o plano e migra pela própria tela, com confirmação,
progresso e resultado. Depois de migrar, o item some sem reiniciar, o
próximo passo muda e a execução fica em Logs.

#### Métricas de sucesso

- Um só predicado de visibilidade, coberto por teste nas oito combinações.
- Nenhum caminho de execução fora do command registrado: a web usa
  `POST /api/v1/operations` e a TUI o mesmo binário com `--json`.
- Nenhum valor de segredo na leitura (`GITHUB_TOKEN=****`).
- Teclas `1` a `9` e `0` sem mudança nas duas interfaces.
- `bun run docs:coverage` em 100%.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Detecção e migração atuais → `shared/legacy/v1.ts` (`detectV1`, `migrateSteps`, `addedLines`, `maskSecretLine`) e `shared/commands/migrate.ts` (dry run, `--remove-legacy`, `migratedFromV1` em `config.json`).
- **R-002**: Visibilidade por edição → `EDITION_CAPABILITIES` em `shared/core/app/edition.ts`: `migrate` em remote, macos, windows, linux e server; omarchy e wsl sem.
- **R-003**: Navegação → TUI em `shared/core/tui/index.ts` (teclas `1` a `9` e `0` pelos módulos de `screenIds`, letras com Shift L, T, E, U, S e R), web em `web/src/app/modules.ts` (`navItems`, grupos da spec 0044, visões da spec 0046) e `web/src/lib/shortcuts.ts`.
- **R-004**: Execução pela web → `shared/parity.ts` (operações da tabela), `shared/service/api/operations/catalog.ts` e `web/src/components/operation/OperationDialog.tsx`.
- **R-005**: Próximo passo → `nextStep` em `shared/overview.ts`, lido pela Home da TUI e por `GET /api/v1/overview`.

#### Fontes e contexto consultados

- Brief do orquestrador (lote L), `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, specs 0012, 0033, 0034, 0044, 0046 e 0047, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `/home/luizeof/hub/TUI.md`.

#### Documentação consultada

- Nenhuma documentação externa: a entrega usa só código e contratos do repositório.

#### Artefatos de pesquisa armazenados

- `research/resumo.md`: resumo consolidado dos achados, fontes e referências registrados na seção 2 desta spec.
- Nenhum artefato em `research/`; as capturas de evidência ficam na pasta do lote, fora do repositório (`shots-0048/`).

#### Dúvidas respondidas

- **Q**: Onde fica o item na navegação? → **A**: logo abaixo do Painel, com marca de pendência, fora da numeração (DEC-001).
- **Q**: Qual tecla? → **A**: `M` (Shift+M) nas duas interfaces (DEC-002).
- **Q**: A web pode remover as duplicatas? → **A**: sim, por um `Switch` por duplicata, que vira `--remove-legacy` do mesmo command (DEC-004).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Núcleo: `shared/legacy/migration.ts` com `migrationAvailable`, `migrationReason` e `migrationStatus`; o próximo passo passa a apontar para `migrate` e só quando a migração é possível.
- Serviço: `GET /api/v1/migration`, OpenAPI e a linha `migrate` da tabela de paridade (remote, server e linux).
- MCP: tool `migration_status`, só leitura.
- TUI: tela `migrate` fora da numeração, tecla `M`, dica na barra da Home, faixa de próximo passo e ajuda.
- Web: item Migração abaixo do Painel, rota `/migrate`, página com cabeçalho, faixa de resumo e um conteúdo principal, ação pelo diálogo de operação.
- Documentação: manuais das edições com a capacidade, `docs/comandos.md`, capítulo do guia, manual do MCP, capturas da TUI e da web, `INTERFACE.md`, `VIEWSPEC.md` e o viewspec 0019.

#### Fora de escopo

- O que o `migrate` faz: passos, arquivos, backups e duplicatas não mudam.
- Migração na edição Omarchy e WSL: as edições não têm a capacidade `migrate` (DEC-005).
- `CHANGELOG.md`, versão em `package.json`, `version.json` e `ebook/`.

#### Atores

- **Pessoa que vem do SetupVibe 1**: abre a TUI ou a web e quer passar a máquina para o SetupVibe 2 sem perder configuração.
- **Administrador pela web**: opera o servidor pelo navegador, sem terminal.
- **Agente de IA pelo MCP**: lê o estado antes de propor a migração.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade TUI e web (regra de 06/12/2026): o mesmo dado e a mesma ação nas duas, pelo mesmo command.
- **PR-002**: Nenhum caminho shell paralelo: a web roda só o que a tabela de paridade lista.
- **PR-003**: Anatomia de página da spec 0046, tema escuro Petróleo da spec 0047, `Switch` no lugar de checkbox, layout fluido e movimento por token com versão parada.
- **PR-004**: Testes nunca leem nem gravam o `HOME` real nem `~/.setupvibe`: fixtures de v1 falsa em pasta temporária.

### 5. Histórias de usuário

#### US-001 — Ver a Migração só quando ela é possível (P1)

Como pessoa que vem do SetupVibe 1, quero ver a Migração na navegação da TUI e da web só enquanto ela é possível, para saber que há algo a fazer sem ver uma tela vazia nas outras máquinas.

**Por que P1**: é o pedido literal do Luiz.
**Teste independente**: `bun test shared/tests/migration.test.ts shared/tests/tui-migration.test.ts web/tests/migration.test.tsx`.
**Requisitos**: FR-001, FR-004, FR-006

#### US-002 — Entender o que foi encontrado e o plano antes de migrar (P1)

Como pessoa que vem do SetupVibe 1, quero ver o que foi encontrado, o que a migração faz e preserva e o plano do dry run, para confiar na migração antes de confirmar.

**Por que P1**: sem o plano, a ação é cega.
**Teste independente**: `bun test shared/tests/migration.test.ts shared/tests/tui-migration.test.ts`.
**Requisitos**: FR-002, FR-003, FR-005

#### US-003 — Migrar pela tela com plano, confirmação, progresso e resultado (P1)

Como administrador, quero migrar pela própria tela, com o mesmo fluxo de operação dos outros módulos, para não precisar de terminal.

**Por que P1**: completa o pedido; sem a ação a tela só informa.
**Teste independente**: `bun test shared/tests/tui-migration.test.ts web/tests/migration.test.tsx`.
**Requisitos**: FR-005, FR-006, FR-008

#### US-004 — Ver a máquina já migrada sem reiniciar (P2)

Como pessoa que acabou de migrar, quero que o item suma, o próximo passo mude e a execução fique em Logs, sem reiniciar a TUI nem recarregar a web.

**Por que P2**: acabamento do fluxo; a migração funciona sem ele.
**Teste independente**: `bun test shared/tests/tui-migration.test.ts web/tests/migration.test.tsx`.
**Requisitos**: FR-007

### 6. Cenários BDD de aceite

#### AC-001 — A migração só é possível com a capacidade, o SetupVibe 1 encontrado e sem migração registrada

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-001
Feature: A migração só é possível com a capacidade, o SetupVibe 1 encontrado e sem migração registrada

  Scenario: As oito combinações do predicado
    Given as combinações de capacidade migrate, SetupVibe 1 encontrado e migratedFromV1
    When o teste chama migrationAvailable em cada uma
    Then só a combinação com capacidade, SetupVibe 1 encontrado e sem migratedFromV1 devolve verdadeiro
    And a mesma função é a que a TUI, a API e o resumo leem
```

#### AC-002 — A leitura mostra o que foi encontrado da v1 sem expor segredo

**Cobre**: US-002, FR-002, NFR-001, NFR-002

```gherkin
@US-002 @FR-002 @NFR-001 @NFR-002 @AC-002
Feature: A leitura mostra o que foi encontrado da v1 sem expor segredo

  Scenario: v1 falsa numa pasta temporária
    Given um HOME temporário com o .zshrc e o .tmux.conf do SetupVibe 1, uma linha GITHUB_TOKEN=abc123 no .zshrc e ~/.setupvibe/bin/ssh_copy_id
    When migrationStatus lê esse HOME na edição linux
    Then available é verdadeiro, a edição da v1 é desktop e a edição de destino é linux
    And os arquivos ~/.zshrc, ~/.tmux.conf e ~/.setupvibe/bin/ssh_copy_id aparecem com a ação de cada um
    And a linha do token aparece como GITHUB_TOKEN=**** e o valor abc123 não aparece na resposta
```

#### AC-003 — Sem migração possível a leitura diz o motivo

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-003
Feature: Sem migração possível a leitura diz o motivo

  Scenario: Motivo de cada caso
    Given um HOME sem rastros, um HOME migrado e a edição omarchy sem a capacidade
    When migrationStatus lê cada caso
    Then available é falso e reason é not-found, migrated e no-capability, nessa ordem
    And o caso migrado devolve a data e a edição de migratedFromV1
```

#### AC-004 — A API serve a leitura da Migração

**Cobre**: US-002, FR-002, FR-003, FR-008, NFR-001

```gherkin
@US-002 @FR-002 @FR-003 @FR-008 @NFR-001 @AC-004
Feature: A API serve a leitura da Migração

  Scenario: GET /api/v1/migration
    Given o serviço de teste com a v1 falsa e uma sessão aberta
    When a web lê GET /api/v1/migration
    Then a resposta tem o mesmo status de migrationStatus
    And sem sessão nem chave a resposta é 401
    And o OpenAPI do serviço descreve a rota
```

#### AC-005 — A tool migration_status do MCP devolve a mesma leitura

**Cobre**: US-002, FR-003, FR-008

```gherkin
@US-002 @FR-003 @FR-008 @AC-005
Feature: A tool migration_status do MCP devolve a mesma leitura

  Scenario: Agente lê o estado da migração
    Given o servidor MCP da edição linux
    When o agente lista as tools e chama migration_status
    Then a tool é só leitura e devolve available, reason e o que foi encontrado
    And o manual do MCP descreve a tool
```

#### AC-006 — A paridade registra a Migração e a operação migrate

**Cobre**: US-003, FR-003, FR-006, NFR-001

```gherkin
@US-003 @FR-003 @FR-006 @NFR-001 @AC-006
Feature: A paridade registra a Migração e a operação migrate

  Scenario: Linha da tabela de paridade
    Given a tabela de shared/parity.ts nas edições remote, server e linux
    When o teste procura a linha migrate
    Then ela aponta para a rota /migrate e tem a ação migrate como operação que muda a máquina
    And webCommandAllowed aceita migrate e migrate --remove-legacy go,rbenv e recusa self uninstall
    And a edição omarchy não tem a linha
```

#### AC-007 — Na TUI a tecla M abre a Migração só quando ela é possível

**Cobre**: US-001, FR-004, NFR-003

```gherkin
@US-001 @FR-004 @NFR-003 @AC-007
Feature: Na TUI a tecla M abre a Migração só quando ela é possível

  Scenario: Tecla M com e sem migração possível
    Given a TUI montada com a v1 falsa
    When a pessoa aperta M na Home
    Then a tela Migração abre
    And com a v1 já migrada M não muda a tela
    And as teclas 1 a 9 abrem os mesmos módulos de antes
```

#### AC-008 — A Home da TUI leva à Migração

**Cobre**: US-001, FR-004, FR-007

```gherkin
@US-001 @FR-004 @FR-007 @AC-008
Feature: A Home da TUI leva à Migração

  Scenario: Home com migração possível
    Given a TUI montada com a v1 falsa
    When a Home aparece
    Then a faixa de próximo passo fala da Migração e um clique nela abre a tela
    And a barra de teclas mostra M Migração com a marca de pendência
    And a ajuda lista a tecla M
```

#### AC-009 — A tela da TUI mostra o encontrado, o que faz e preserva e o plano

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-009
Feature: A tela da TUI mostra o encontrado, o que faz e preserva e o plano

  Scenario: Abrir a Migração
    Given a TUI com a v1 falsa e o plano do migrate --dry-run
    When a tela Migração abre
    Then o painel Encontrado lista os rastros e a edição de destino
    And o painel O que muda lista o que a migração faz e o que preserva
    And o painel Plano lista os passos do dry-run e as linhas que mudam de arquivo
```

#### AC-010 — A ação da TUI planeja, confirma, mostra o progresso e o resultado

**Cobre**: US-003, FR-005, NFR-001

```gherkin
@US-003 @FR-005 @NFR-001 @AC-010
Feature: A ação da TUI planeja, confirma, mostra o progresso e o resultado

  Scenario: Migrar pela TUI
    Given a tela Migração com o plano carregado e a duplicata go marcada com espaço
    When a pessoa aperta m
    Then a tela pede m de novo para confirmar
    And no segundo m o command registrado roda com migrate --remove-legacy go
    And a tela mostra o progresso e depois o resultado com o log
    And uma execução com saída 1 mostra a falha com o código e o log
```

#### AC-011 — Depois de migrar a TUI muda sem reiniciar

**Cobre**: US-004, FR-004, FR-007, NFR-002

```gherkin
@US-004 @FR-004 @FR-007 @NFR-002 @AC-011
Feature: Depois de migrar a TUI muda sem reiniciar

  Scenario: Migração concluída
    Given uma execução de migrate que grava migratedFromV1 e o log de execução no HOME temporário
    When a pessoa volta à Home
    Then a faixa de próximo passo já não fala da Migração
    And M não abre a tela
    And o módulo Logs lista a execução migrate
```

#### AC-012 — A tela da TUI cabe nos quatro tamanhos de referência

**Cobre**: US-002, FR-005, NFR-003

```gherkin
@US-002 @FR-005 @NFR-003 @AC-012
Feature: A tela da TUI cabe nos quatro tamanhos de referência

  Scenario: Quadros de referência
    Given a tela Migração nos estados encontrado, plano, em execução, concluído, falha e nada a migrar
    When o teste a desenha em 80x24, 100x30, 130x40 e 200x60
    Then o cabeçalho e a barra de teclas aparecem e nenhum texto fica com marcador de lugar
    And os quadros batem com os versionados em shared/tests/tui-frames/migration-*.txt
```

#### AC-013 — Na web o item Migração fica abaixo do Painel só quando a migração é possível

**Cobre**: US-001, FR-006, NFR-003

```gherkin
@US-001 @FR-006 @NFR-003 @AC-013
Feature: Na web o item Migração fica abaixo do Painel só quando a migração é possível

  Scenario: Barra lateral
    Given a web com GET /api/v1/migration devolvendo available verdadeiro
    When a barra lateral aparece
    Then o item Migração vem logo depois do Painel, com a marca de pendência e a tecla M
    And os módulos numerados mantêm as teclas 1 a 9 e 0
    And com available falso o item não existe
```

#### AC-014 — A rota /migrate sem migração possível mostra nada a migrar

**Cobre**: US-001, FR-001, FR-006

```gherkin
@US-001 @FR-001 @FR-006 @AC-014
Feature: A rota /migrate sem migração possível mostra nada a migrar

  Scenario: Endereço aberto direto
    Given a web com available falso e reason migrated
    When a pessoa abre /migrate
    Then a página mostra o estado nada a migrar com o motivo
    And um link leva de volta ao Painel
    And o botão de migrar não existe
```

#### AC-015 — A página da web mostra o encontrado, o que muda, o plano e as duplicatas

**Cobre**: US-002, FR-006, NFR-003

```gherkin
@US-002 @FR-006 @NFR-003 @AC-015
Feature: A página da web mostra o encontrado, o que muda, o plano e as duplicatas

  Scenario: Página com migração possível
    Given a web com a leitura da v1 falsa e duas duplicatas removíveis
    When a pessoa abre /migrate
    Then o cabeçalho, a faixa de resumo e um conteúdo principal seguem a anatomia da spec 0046
    And a página lista o encontrado, o que a migração faz e preserva e as linhas que mudam
    And cada duplicata removível tem um Switch desligado, sem checkbox
```

#### AC-016 — Migrar pela web usa o diálogo de operação

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-016
Feature: Migrar pela web usa o diálogo de operação

  Scenario: Ação Migrar
    Given a página /migrate com o Switch da duplicata go ligado
    When a pessoa aciona Migrar
    Then o diálogo de operação pede o plano de command migrate com a opção remove-legacy go
    And a execução vai só por POST /api/v1/operations
```

#### AC-017 — Depois de migrar a web muda sem recarregar

**Cobre**: US-004, FR-006, FR-007

```gherkin
@US-004 @FR-006 @FR-007 @AC-017
Feature: Depois de migrar a web muda sem recarregar

  Scenario: Operação concluída
    Given a página /migrate e o diálogo fechando com a operação concluída
    When a leitura da migração passa a devolver available falso
    Then o item Migração some da barra lateral sem recarregar a página
    And a página mostra o resultado com o link para Logs
```

#### AC-018 — O próximo passo aponta para a Migração enquanto ela é possível

**Cobre**: US-004, FR-001, FR-007

```gherkin
@US-004 @FR-001 @FR-007 @AC-018
Feature: O próximo passo aponta para a Migração enquanto ela é possível

  Scenario: Regra do próximo passo
    Given o resumo da máquina com a v1 falsa
    When nextStep e overview leem o estado
    Then o próximo passo é overview.nextMigrate com destino migrate
    And sem a capacidade migrate o próximo passo não fala da Migração
    And depois de migrar o próximo passo segue a regra das outras pendências
```

#### AC-019 — A documentação cobre a tela, a rota, a tool e a tecla

**Cobre**: US-003, FR-008, NFR-003

```gherkin
@US-003 @FR-008 @NFR-003 @AC-019
Feature: A documentação cobre a tela, a rota, a tool e a tecla

  Scenario: Manuais
    Given os manuais das edições, docs/comandos.md, o capítulo do guia e o manual do MCP
    When o teste procura a tela Migração, a tecla M, GET /api/v1/migration e migration_status
    Then cada um aparece nos manuais das edições com a capacidade migrate
    And bun run docs:coverage fica em 100%
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `migrationAvailable({ capable, found, migrated })` em `shared/legacy/migration.ts` é verdadeiro só com a capacidade `migrate` da edição, o SetupVibe 1 encontrado por `detectV1` e sem `migratedFromV1` em `config.json`. `migrationReason` devolve `available`, `no-capability`, `not-found` ou `migrated`, nessa precedência (capacidade, depois migração registrada, depois rastros).
- **FR-002**: `migrationStatus()` devolve `available`, `reason`, `edition` (edição atual), `target` (edição do SetupVibe 2 que assume a v1), `v1` (encontrado, edição da v1 e rastros), `files` (arquivo, ação e quantas linhas mudam de arquivo), `moved` (as linhas mascaradas por `maskSecretLine`), `duplicates` (id, texto e se o SetupVibe remove), `linuxbrew`, `migrated` (data e edição, quando houver) e `command` (a linha de terminal equivalente). Caminhos dentro do `HOME` saem como `~/...`.
- **FR-003**: O serviço expõe `GET /api/v1/migration` (sessão ou chave, como os módulos) com o status; o MCP expõe `migration_status`, só leitura; a tabela de paridade tem a linha `migrate` (web `/migrate`) com a leitura e a operação `migrate` nas edições com web e a capacidade.
- **FR-004**: Na TUI a tela `migrate` fica fora de `screenIds`: a tecla `M` (Shift+M) abre a tela só quando a migração é possível; fora disso a tecla não faz nada. A Home mostra a dica `M Migração` com a marca `●` na barra, a faixa de próximo passo abre a tela e a ajuda lista a tecla.
- **FR-005**: A tela da TUI mostra os painéis Encontrado, O que muda (faz e preserva) e Plano (passos do `migrate --dry-run --json`, linhas que mudam e duplicatas, marcadas com espaço). `m` pede a confirmação e o segundo `m` roda o command, acompanha o log de execução e mostra o resultado (sucesso, falha com código e log, ou sudo necessário); `u` lê de novo.
- **FR-006**: Na web o item Migração (`/migrate`, tecla `M`) entra logo depois do Painel, no grupo Início, com a marca de pendência, sem mudar as teclas dos módulos. A rota responde com "nada a migrar", o motivo e o link para o Painel quando a migração não é possível. A página tem cabeçalho, faixa de resumo e um conteúdo principal com o encontrado, o que muda, as linhas e as duplicatas com `Switch`; Migrar abre o diálogo de operação com `command: ["migrate"]` e `remove-legacy` dos Switches ligados.
- **FR-007**: Depois de migrar, a TUI lê de novo a disponibilidade a cada tecla e a cada volta à Home e a web relê `GET /api/v1/migration` quando o diálogo fecha com mudança e quando o tópico `overview` chega; o item some, o próximo passo segue a regra das outras pendências e a execução aparece em Logs, com o link na página.
- **FR-008**: Os manuais das edições com a capacidade, `docs/comandos.md`, o capítulo do guia, o manual do MCP e o OpenAPI descrevem a tela, a tecla, a rota e a tool; capturas da TUI e da web (1366 × 768, escuro, dados de exemplo) ficam em `docs/images/`.

#### Não funcionais

- **NFR-001**: Segurança: a leitura não devolve valor de segredo; a web executa só pelo catálogo de operações (`webCommandAllowed`), com o sudo do diálogo quando o plano pedir. **Verificação**: `bun test shared/tests/migration.test.ts web/tests/migration.test.tsx`.
- **NFR-002**: Isolamento: todo teste usa `HOME` e `SETUPVIBE_HOME` temporários com a v1 falsa; nenhum toca a máquina real. **Verificação**: `bun test shared/tests/migration.test.ts shared/tests/tui-migration.test.ts`.
- **NFR-003**: Desenho e documentação: TUI nos quatro tamanhos de referência com quadros versionados; web na anatomia da spec 0046, tema Petróleo, Switch, layout fluido de 390 a 1920 px e movimento com versão parada; `docs:coverage` em 100%. **Verificação**: `bun test shared/tests/tui-migration.test.ts web/tests/migration.test.tsx` e `bun run docs:coverage`.

#### Erros e casos-limite

- Rota `/migrate` aberta sem migração possível → "nada a migrar", motivo e link para o Painel.
- Tecla `M` sem migração possível → nada acontece.
- `migrate` com saída 13 (sudo sem terminal) → a TUI mostra o comando para rodar no terminal; a web pede a senha no diálogo.
- Execução com falha (saída 1 ou 10) → resultado com o código e o log; o item continua até uma execução com sucesso gravar `migratedFromV1`.
- Leitura da API falha → a página mostra o erro com "Tentar de novo"; o item da barra fica como estava.
- Só duplicatas sem SetupVibe 1 → a migração não aparece (o `migrate` da CLI continua tratando o caso).
- TUI aberta com `--tab migrate` sem migração possível → a tela mostra "nada a migrar".

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | tela nova na TUI e na web, navegação e estados | specify, implement |
| ui-components | components | Switch, faixa de resumo e diálogo de operação reaproveitados | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (escopo `app`), o `TUI.md` do Hub e as skills
`designfy-systems` e `setupvibe-v2-dev`.

#### Contexto existente

- Bun 1.4.5, OpenTUI 0.9.9 na TUI, React 19 com Tailwind 4, shadcn/ui sobre `radix-ui` e `wouter` na web; serviço HTTP próprio em `shared/service/`.

#### Arquitetura e módulos

- `shared/legacy/migration.ts`: predicado, motivo e leitura, com a sonda de arquivos injetável para os testes.
- `shared/overview.ts`: `v1Pending` passa a ser `migrationAvailable(...)`; `nextStep` aponta para `migrate`.
- `shared/service/api/routes/migration.ts`: `GET /api/v1/migration` registrado em `routes.ts`.
- `shared/mcp/tools.ts`: `migration_status`.
- `shared/parity.ts`: linha `migrate`, `owner: "SPEC-0048"` porque a tela é condicional e fica fora de `availableScreens()`.
- `shared/tui/migrate.ts`: tela; `shared/core/tui/index.ts`: tecla `M`, tela fora da numeração; `shared/core/tui/keys.ts`: dica da barra; `shared/tui/home.ts`: faixa de próximo passo.
- `web/src/app/modules.ts`: `navItems(modules, docker, migration)`; `web/src/lib/migration.ts`: leitura compartilhada pela barra e pela página; `web/src/modules/migrate/MigratePage.tsx`; rota em `web/src/app/App.tsx`; tecla em `web/src/lib/shortcuts.ts`.

#### Migrations

- Não aplicável: `config.json` já guarda `migratedFromV1`.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- `migrationStatus()` é o caso de uso de leitura; a execução é o command `migrate` existente.

#### Views e experiência

- TUI: tela de três painéis com estado em símbolo, cor e palavra. Web: página com a anatomia da spec 0046.

#### Queries e repositórios

- Leitura de `~/.zshrc`, `~/.tmux.conf`, `~/.bashrc`, `~/.setupvibe/` e `config.json`.

#### Jobs e processamento assíncrono

- A execução segue o executor de operações do serviço (spec 0031) e o subprocesso do binário na TUI.

#### Estrutura de arquivos

```text
shared/legacy/migration.ts             predicado, motivo e leitura
shared/service/api/routes/migration.ts GET /api/v1/migration
shared/tui/migrate.ts                  tela Migração da TUI
web/src/lib/migration.ts               leitura da web
web/src/modules/migrate/MigratePage.tsx página /migrate
shared/tests/migration.test.ts         núcleo, API, MCP, paridade e docs
shared/tests/tui-migration.test.ts     TUI por quadro
web/tests/migration.test.tsx           web
web/e2e/migration.e2e.ts               jornada e evidência
viewspec/0019-web-migration/VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Registro de migração | `migratedFromV1` em `config.json` | `at` (ISO 8601) e `edition` (edição da v1 ou `null`), gravado pelo `migrate` com saída 0 ou 10 | lido por `migrationStatus` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Migração | possível | `migrate` termina com 0 ou 10 | migrada | item fora da navegação |
| Migração | possível | `migrate` falha | possível | item continua |

#### Migração e retenção

- Não aplicável: nenhum formato novo.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Guia [`VIEWSPEC.md`](../../../VIEWSPEC.md); viewspec da página [`viewspec/0019-web-migration/VIEWSPEC.md`](../../../viewspec/0019-web-migration/VIEWSPEC.md).

#### Stack e convenções de interface

- TUI: OpenTUI, `panel` do núcleo, tokens de `theme.ts`, ícones de `icons.ts`, textos em `shared/tui/i18n.ts` (pt-BR e en).
- Web: React 19, Tailwind 4 com os tokens Petróleo, `PageHeader`, `SummaryStrip`, `RegionState`, `StatusBadge`, `Switch`, `CopyCommand`, `OperationDialog`; textos em `shared/tui/i18n.ts` e `web/src/i18n/web-messages.ts`.

#### Telas e responsabilidades

- **TUI › Migração** (tecla `M`): a pessoa vê o encontrado, o que muda e o plano, marca duplicatas e migra.
- **Web › Migração** (`/migrate`): a mesma tarefa no navegador, pelo diálogo de operação. Viewspec [`0019-web-migration`](../../../viewspec/0019-web-migration/VIEWSPEC.md).

#### Fluxo de informação e navegação

- A pessoa chega pela faixa de próximo passo da Home ou do Painel, pelo item da navegação ou pela tecla `M`; lê, confirma e acompanha; ao fim, a página mostra o resultado e o link para Logs. `Breadcrumb` da web: máquina › Migração.

#### Menus e navegação principal

- **Menu**: AppSidebar — **Rótulo**: Migração — **Destino**: `/migrate`, logo depois do Painel, grupo Início, com a marca de pendência e a tecla `M`; existe só com a migração possível.
- **Menu**: barra de teclas da Home da TUI — **Rótulo**: `M Migração ●` — **Destino**: tela `migrate`.

#### Formulários e ações

- Um `Switch` por duplicata removível, desligado por padrão; ação principal Migrar, que abre o diálogo de operação (plano, confirmação, sudo quando preciso, progresso e resultado); Ler de novo (`u`).

#### Composição e disposição

- Web: `PageHeader` com Ler de novo e Migrar; `SummaryStrip` com edição de destino, arquivos, linhas e duplicatas; conteúdo principal em grade fluida de duas colunas a partir de `xl` (Encontrado e O que muda; Plano em largura total), uma coluna no telefone.
- TUI: Encontrado e O que muda lado a lado a partir de 100 colunas, empilhados abaixo disso; Plano embaixo, com a linha de estado da ação.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Migração | MigratePage | página, estados e ação | web/src/modules/migrate/MigratePage.tsx | PageHeader, SummaryStrip, RegionState | próprio | novo, compõe blocos existentes |
| Migração | DuplicateSwitches | duplicatas com Switch | web/src/modules/migrate/MigratePage.tsx | Switch | shadcn/ui | reuso |
| Migração | OperationDialog | plano, confirmação, sudo e progresso | web/src/components/operation/OperationDialog.tsx | diálogo de operação | próprio | reuso |
| Barra lateral | AppSidebar | item com marca de pendência | web/src/components/shell/AppSidebar.tsx | item de navegação | próprio | extensão: marca `pending` |

#### Estados e acessibilidade

- Carregando: esqueleto com a forma da página. Erro: aviso com Tentar de novo. Vazio: "nada a migrar" com o motivo e o link para o Painel. Sucesso: resultado com o link para Logs.
- Teclado: `M` abre, `u` relê, `m` migra (TUI); na web, Migrar e os Switches recebem foco na ordem da página e o diálogo prende o foco.
- A marca de pendência tem texto para leitor de tela ("pendente"); estado com símbolo, cor e palavra.

#### Contrato CRUD

- **Operações**: consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **consultar**: página `/migrate` com o estado da migração e a ação pelo diálogo de operação — Tarefa: T024

#### Revisão visual durante o desenvolvimento

- Cada tarefa de interface confere bordas, espaçamentos, margens, padding e tipografia nas capturas de 390, 1366 e 1920 px, escuro e claro, pelo ensaio da porta 7647, e a TUI nos quatro tamanhos; tarefa sem superfície registra `Não aplicável` e o motivo.

#### APIs expostas

- `GET /api/v1/migration`: autenticação por sessão ou chave da API; resposta 200 com o status de FR-002; 401 sem credencial; sem corpo de entrada.
- Tool MCP `migration_status`: entrada `edition` opcional; saída o mesmo status; `readOnlyHint`.
- `POST /api/v1/operations` com `command: ["migrate"]` e `options: { "remove-legacy": "go,rbenv" }`: contrato existente da spec 0031.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- Nenhuma externa.

#### Eventos e outros contratos

- O tópico `overview` do WebSocket (spec 0031) dispara a releitura da migração na web.

### 11. Estratégia TDD

- **Unidade**: predicado, motivo e leitura com a sonda de arquivos; regra do próximo passo.
- **Integração/contrato**: rota da API com o serviço de teste, tool do MCP, tabela de paridade, TUI montada no renderizador de teste, web montada no harness.
- **BDD/aceite**: o Gherkin da seção 6 orienta cada caso; nenhum `.feature` é criado.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: jornada `web/e2e/migration.e2e.ts` com o serviço de ensaio da porta 7647 e `HOME` temporário.
- **Verificação manual**: leitura das capturas de `shots-0048/`, porque hierarquia e acabamento pedem olho.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-002, AC-001 | AC-001 na seção 6 | caso `AC-001` em shared/tests/migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-001` | `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque migrationAvailable não existe em shared/legacy/migration.ts | `bun test shared/tests/migration.test.ts` saída 0, 8 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-002, NFR-001, NFR-002, AC-002 | AC-002 na seção 6 | caso `AC-002` em shared/tests/migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-002` | `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque migrationStatus não existe | `bun test shared/tests/migration.test.ts` saída 0, 8 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-001, FR-002, AC-003 | AC-003 na seção 6 | caso `AC-003` em shared/tests/migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-003` | `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque migrationStatus não existe | `bun test shared/tests/migration.test.ts` saída 0, 8 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-002, FR-003, FR-008, NFR-001, AC-004 | AC-004 na seção 6 | caso `AC-004` em shared/tests/migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-004` | `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque a rota GET /api/v1/migration não existe | `bun test shared/tests/migration.test.ts` saída 0, 8 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-003, FR-008, AC-005 | AC-005 na seção 6 | caso `AC-005` em shared/tests/migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-005` | `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque a tool migration_status não está registrada | `bun test shared/tests/migration.test.ts` saída 0, 8 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-003, FR-006, NFR-001, AC-006 | AC-006 na seção 6 | caso `AC-006` em shared/tests/migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-006` | `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque a tabela de paridade não tem a linha migrate | `bun test shared/tests/migration.test.ts` saída 0, 8 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-004, NFR-003, AC-007 | AC-007 na seção 6 | caso `AC-007` em shared/tests/tui-migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-007` | `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a TUI não trata a tecla M | `bun test shared/tests/tui-migration.test.ts` saída 0, 6 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-004, FR-007, AC-008 | AC-008 na seção 6 | caso `AC-008` em shared/tests/tui-migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-008` | `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a Home não leva à tela migrate | `bun test shared/tests/tui-migration.test.ts` saída 0, 6 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-005, NFR-002, AC-009 | AC-009 na seção 6 | caso `AC-009` em shared/tests/tui-migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-009` | `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a tela migrate não existe | `bun test shared/tests/tui-migration.test.ts` saída 0, 6 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-005, NFR-001, AC-010 | AC-010 na seção 6 | caso `AC-010` em shared/tests/tui-migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-010` | `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a tela migrate não existe | `bun test shared/tests/tui-migration.test.ts` saída 0, 6 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-004, FR-004, FR-007, NFR-002, AC-011 | AC-011 na seção 6 | caso `AC-011` em shared/tests/tui-migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-011` | `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a tela migrate não existe | `bun test shared/tests/tui-migration.test.ts` saída 0, 6 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-005, NFR-003, AC-012 | AC-012 na seção 6 | caso `AC-012` em shared/tests/tui-migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-012` | `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a tela migrate não existe | `bun test shared/tests/tui-migration.test.ts` saída 0, 6 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-006, NFR-003, AC-013 | AC-013 na seção 6 | caso `AC-013` em web/tests/migration.test.tsx com marcador próprio `SPECSFY: SPEC-0048 AC-013` | `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque navItems não aceita a migração | `bun test web/tests/migration.test.tsx` saída 0, 5 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-001, FR-001, FR-006, AC-014 | AC-014 na seção 6 | caso `AC-014` em web/tests/migration.test.tsx com marcador próprio `SPECSFY: SPEC-0048 AC-014` | `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque a página /migrate não existe | `bun test web/tests/migration.test.tsx` saída 0, 5 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-002, FR-006, NFR-003, AC-015 | AC-015 na seção 6 | caso `AC-015` em web/tests/migration.test.tsx com marcador próprio `SPECSFY: SPEC-0048 AC-015` | `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque a página /migrate não existe | `bun test web/tests/migration.test.tsx` saída 0, 5 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-006, NFR-001, AC-016 | AC-016 na seção 6 | caso `AC-016` em web/tests/migration.test.tsx com marcador próprio `SPECSFY: SPEC-0048 AC-016` | `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque a página /migrate não existe | `bun test web/tests/migration.test.tsx` saída 0, 5 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-004, FR-006, FR-007, AC-017 | AC-017 na seção 6 | caso `AC-017` em web/tests/migration.test.tsx com marcador próprio `SPECSFY: SPEC-0048 AC-017` | `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque a página /migrate não existe | `bun test web/tests/migration.test.tsx` saída 0, 5 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-004, FR-001, FR-007, AC-018 | AC-018 na seção 6 | caso `AC-018` em shared/tests/migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-018` | `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque o próximo passo aponta para doctor | `bun test shared/tests/migration.test.ts` saída 0, 8 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |
| US-003, FR-008, NFR-003, AC-019 | AC-019 na seção 6 | caso `AC-019` em shared/tests/migration.test.ts com marcador próprio `SPECSFY: SPEC-0048 AC-019` | `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque os manuais não citam a tela Migração | `bun test shared/tests/migration.test.ts` saída 0, 8 pass e 0 fail em 2026-12-08 | Regressão em `bun run validate` |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-003, AC-007, AC-008, AC-013, AC-014 | Integração | `bun test shared/tests/migration.test.ts` e `bun test shared/tests/tui-migration.test.ts` e `bun test web/tests/migration.test.tsx` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| US-002 | AC-002, AC-004, AC-005, AC-009, AC-012, AC-015 | Integração | `bun test shared/tests/migration.test.ts` e `bun test shared/tests/tui-migration.test.ts` e `bun test web/tests/migration.test.tsx` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| US-003 | AC-006, AC-010, AC-016, AC-019 | Integração | `bun test shared/tests/migration.test.ts` e `bun test shared/tests/tui-migration.test.ts` e `bun test web/tests/migration.test.tsx` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| US-004 | AC-011, AC-017, AC-018 | Integração | `bun test shared/tests/tui-migration.test.ts` e `bun test web/tests/migration.test.tsx` e `bun test shared/tests/migration.test.ts` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| FR-001 | AC-001, AC-003, AC-014, AC-018 | Integração | `bun test shared/tests/migration.test.ts` e `bun test web/tests/migration.test.tsx` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| FR-002 | AC-002, AC-003, AC-004 | Unidade e integração | `bun test shared/tests/migration.test.ts` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| FR-003 | AC-004, AC-005, AC-006 | Unidade e integração | `bun test shared/tests/migration.test.ts` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| FR-004 | AC-007, AC-008, AC-011 | Unidade e integração | `bun test shared/tests/tui-migration.test.ts` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| FR-005 | AC-009, AC-010, AC-012 | Unidade e integração | `bun test shared/tests/tui-migration.test.ts` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| FR-006 | AC-006, AC-013, AC-014, AC-015, AC-016, AC-017 | Integração | `bun test shared/tests/migration.test.ts` e `bun test web/tests/migration.test.tsx` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| FR-007 | AC-008, AC-011, AC-017, AC-018 | Integração | `bun test shared/tests/tui-migration.test.ts` e `bun test web/tests/migration.test.tsx` e `bun test shared/tests/migration.test.ts` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| FR-008 | AC-004, AC-005, AC-019 | Unidade e integração | `bun test shared/tests/migration.test.ts` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| NFR-001 | AC-002, AC-004, AC-006, AC-010, AC-016 | Integração | `bun test shared/tests/migration.test.ts` e `bun test shared/tests/tui-migration.test.ts` e `bun test web/tests/migration.test.tsx` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| NFR-002 | AC-001, AC-002, AC-009, AC-011 | Unidade e integração | `bun test shared/tests/migration.test.ts` e `bun test shared/tests/tui-migration.test.ts` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |
| NFR-003 | AC-007, AC-012, AC-013, AC-015, AC-019 | Integração | `bun test shared/tests/tui-migration.test.ts` e `bun test web/tests/migration.test.tsx` e `bun test shared/tests/migration.test.ts` | Passou: os três arquivos `bun test` com saída 0 (8, 6 e 5 pass, 0 fail) e `bun run validate` com 1407 pass e 0 fail, em 2026-12-08 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed, 2026-12-08: `gate spec` sem erros nem avisos, 19 AC; `gate findings` sem pendência.
- **Comando**: `specsfy gate spec 48 --project . --allow-draft` e `specsfy gate findings 48 --project .`
- **Contagens**: US 4, FR 8, NFR 3, AC 19.
- **Achados**: nenhum achado.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-08: `gate tasks`, `gate evidence` e `gate trace` passaram (34 IDs cobertos, sem marcador órfão); RED de 19 casos: 0 pass e 8 fail em `shared/tests/migration.test.ts`, 0 pass e 6 fail em `shared/tests/tui-migration.test.ts`, 0 pass e 5 fail em `web/tests/migration.test.tsx`.
- **Comando**: `specsfy gate tasks 48 --project .`, `specsfy gate evidence 48 --project .` e `specsfy gate trace 48 --project .`
- **Achados**: nenhum achado.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-08, aprovado pelo orquestrador depois de olhar as capturas da web, revisar o relatório e rodar `bun run validate`, `bun run docs:coverage` e `bun run ebook:verify`. Antes: Pending
- **Comando**: `specsfy gate spec|tasks|trace|acceptance|findings 48 --project .` e `specsfy gate evidence 48 --delivery --project .`
- **Achados**: Pending. O Delivery Gate fica `Pending` por ordem do brief do lote, até a revisão do orquestrador.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em shared/tests/migration.test.ts — Refs: AC-001, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque migrationAvailable não existe em shared/legacy/migration.ts.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001","NFR-002"],"files":["shared/tests/migration.test.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-002] Derivar do AC-002 um caso `bun test` falhando em shared/tests/migration.test.ts — Refs: AC-002, US-002, FR-002, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-002, FR-002, NFR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque migrationStatus não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-002","FR-002","NFR-001","NFR-002"],"files":["shared/tests/migration.test.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em shared/tests/migration.test.ts — Refs: AC-003, US-001, FR-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-001, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque migrationStatus não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-001","FR-002"],"files":["shared/tests/migration.test.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-002] Derivar do AC-004 um caso `bun test` falhando em shared/tests/migration.test.ts — Refs: AC-004, US-002, FR-002, FR-003, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-002, FR-002, FR-003, FR-008, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque a rota GET /api/v1/migration não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-002","FR-002","FR-003","FR-008","NFR-001"],"files":["shared/tests/migration.test.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-002] Derivar do AC-005 um caso `bun test` falhando em shared/tests/migration.test.ts — Refs: AC-005, US-002, FR-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-002, FR-003, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque a tool migration_status não está registrada.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-002","FR-003","FR-008"],"files":["shared/tests/migration.test.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-003] Derivar do AC-006 um caso `bun test` falhando em shared/tests/migration.test.ts — Refs: AC-006, US-003, FR-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-003, FR-003, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque a tabela de paridade não tem a linha migrate.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-003","FR-003","FR-006","NFR-001"],"files":["shared/tests/migration.test.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-001] Derivar do AC-007 um caso `bun test` falhando em shared/tests/tui-migration.test.ts — Refs: AC-007, US-001, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-001, FR-004, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a TUI não trata a tecla M.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-001","FR-004","NFR-003"],"files":["shared/tests/tui-migration.test.ts"],"commands":[{"run":"bun test shared/tests/tui-migration.test.ts","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-001] Derivar do AC-008 um caso `bun test` falhando em shared/tests/tui-migration.test.ts — Refs: AC-008, US-001, FR-004, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-001, FR-004, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a Home não leva à tela migrate.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-001","FR-004","FR-007"],"files":["shared/tests/tui-migration.test.ts"],"commands":[{"run":"bun test shared/tests/tui-migration.test.ts","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-002] Derivar do AC-009 um caso `bun test` falhando em shared/tests/tui-migration.test.ts — Refs: AC-009, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-002, FR-005, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a tela migrate não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-002","FR-005","NFR-002"],"files":["shared/tests/tui-migration.test.ts"],"commands":[{"run":"bun test shared/tests/tui-migration.test.ts","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-003] Derivar do AC-010 um caso `bun test` falhando em shared/tests/tui-migration.test.ts — Refs: AC-010, US-003, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-003, FR-005, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a tela migrate não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-003","FR-005","NFR-001"],"files":["shared/tests/tui-migration.test.ts"],"commands":[{"run":"bun test shared/tests/tui-migration.test.ts","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-004] Derivar do AC-011 um caso `bun test` falhando em shared/tests/tui-migration.test.ts — Refs: AC-011, US-004, FR-004, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-004, FR-004, FR-007, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a tela migrate não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-004","FR-004","FR-007","NFR-002"],"files":["shared/tests/tui-migration.test.ts"],"commands":[{"run":"bun test shared/tests/tui-migration.test.ts","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-002] Derivar do AC-012 um caso `bun test` falhando em shared/tests/tui-migration.test.ts — Refs: AC-012, US-002, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-002, FR-005, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/tui-migration.test.ts` saída 1, 0 pass e 6 fail em 2026-12-08; falha porque a tela migrate não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-002","FR-005","NFR-003"],"files":["shared/tests/tui-migration.test.ts"],"commands":[{"run":"bun test shared/tests/tui-migration.test.ts","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-001] Derivar do AC-013 um caso `bun test` falhando em web/tests/migration.test.tsx — Refs: AC-013, US-001, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-001, FR-006, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/migration.test.tsx` o caso com o marcador `SPECSFY: SPEC-0048 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque navItems não aceita a migração.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-001","FR-006","NFR-003"],"files":["web/tests/migration.test.tsx"],"commands":[{"run":"bun test web/tests/migration.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-001] Derivar do AC-014 um caso `bun test` falhando em web/tests/migration.test.tsx — Refs: AC-014, US-001, FR-001, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-001, FR-001, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/migration.test.tsx` o caso com o marcador `SPECSFY: SPEC-0048 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque a página /migrate não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-001","FR-001","FR-006"],"files":["web/tests/migration.test.tsx"],"commands":[{"run":"bun test web/tests/migration.test.tsx","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-002] Derivar do AC-015 um caso `bun test` falhando em web/tests/migration.test.tsx — Refs: AC-015, US-002, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-002, FR-006, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/migration.test.tsx` o caso com o marcador `SPECSFY: SPEC-0048 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque a página /migrate não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-002","FR-006","NFR-003"],"files":["web/tests/migration.test.tsx"],"commands":[{"run":"bun test web/tests/migration.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-003] Derivar do AC-016 um caso `bun test` falhando em web/tests/migration.test.tsx — Refs: AC-016, US-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-003, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/migration.test.tsx` o caso com o marcador `SPECSFY: SPEC-0048 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque a página /migrate não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-003","FR-006","NFR-001"],"files":["web/tests/migration.test.tsx"],"commands":[{"run":"bun test web/tests/migration.test.tsx","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-004] Derivar do AC-017 um caso `bun test` falhando em web/tests/migration.test.tsx — Refs: AC-017, US-004, FR-006, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-004, FR-006, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/migration.test.tsx` o caso com o marcador `SPECSFY: SPEC-0048 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test web/tests/migration.test.tsx` saída 1, 0 pass e 5 fail em 2026-12-08; falha porque a página /migrate não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-004","FR-006","FR-007"],"files":["web/tests/migration.test.tsx"],"commands":[{"run":"bun test web/tests/migration.test.tsx","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-004] Derivar do AC-018 um caso `bun test` falhando em shared/tests/migration.test.ts — Refs: AC-018, US-004, FR-001, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-004, FR-001, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque o próximo passo aponta para doctor.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-004","FR-001","FR-007"],"files":["shared/tests/migration.test.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-003] Derivar do AC-019 um caso `bun test` falhando em shared/tests/migration.test.ts — Refs: AC-019, US-003, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-003, FR-008, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/migration.test.ts` o caso com o marcador `SPECSFY: SPEC-0048 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito: `bun test shared/tests/migration.test.ts` saída 1, 0 pass e 8 fail em 2026-12-08; falha porque os manuais não citam a tela Migração.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-003","FR-008","NFR-003"],"files":["shared/tests/migration.test.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":1}]} -->

#### Fase 2 — Núcleo, serviço, TUI e web

- [x] T020 [CODE] [US-001] Implementar o predicado e a leitura da Migração em shared/legacy/migration.ts e o próximo passo em shared/overview.ts — Refs: AC-001, AC-002, AC-003, AC-018, FR-001, FR-002, FR-007, NFR-001, NFR-002 — Depends: T001, T002, T003, T018
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Implementar o predicado e a leitura da Migração em shared/legacy/migration.ts e o próximo passo em shared/overview.ts.
  - [x] **VERIFY**: `bun test shared/tests/migration.test.ts` com saída 0. Feito: 8 pass e 0 fail; `bun run validate` com 1407 pass e 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contrato, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a TUI e a web ganham a tela Migração).
  <!-- specsfy:evidence {"task":"T020","refs":["AC-001","AC-002","AC-003","AC-018","FR-001","FR-002","FR-007","NFR-001","NFR-002"],"files":["shared/legacy/migration.ts","shared/overview.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":0}]} -->

- [x] T021 [CODE] [US-002] Expor GET /api/v1/migration, a tool migration_status, o OpenAPI e a linha de paridade em shared/service/api/routes/migration.ts, shared/mcp/tools.ts e shared/parity.ts — Refs: AC-004, AC-005, AC-006, FR-003, FR-008, NFR-001 — Depends: T004, T005, T006, T020
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Expor GET /api/v1/migration, a tool migration_status, o OpenAPI e a linha de paridade em shared/service/api/routes/migration.ts, shared/mcp/tools.ts e shared/parity.ts.
  - [x] **VERIFY**: `bun test shared/tests/migration.test.ts` com saída 0. Feito: `shared/tests/mcp-tools.test.ts` e o snapshot de `mcp-stdio-parity.test.ts` com a tool `migration_status`; guardas `web/tests/redesign-routes.json` e `views-deps.json` atualizadas com `GET /migration`.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contrato, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a TUI e a web ganham a tela Migração).
  <!-- specsfy:evidence {"task":"T021","refs":["AC-004","AC-005","AC-006","FR-003","FR-008","NFR-001"],"files":["shared/service/api/routes/migration.ts","shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/migration.test.ts","exit":0}]} -->

- [x] T022 [CODE] [US-003] Criar a tela Migração da TUI em shared/tui/migrate.ts, a tecla M e a Home em shared/core/tui/index.ts e shared/tui/home.ts — Refs: AC-007, AC-008, AC-009, AC-010, AC-011, FR-004, FR-005, FR-007, NFR-001 — Depends: T007, T008, T009, T010, T011, T020
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar a tela Migração da TUI em shared/tui/migrate.ts, a tecla M e a Home em shared/core/tui/index.ts e shared/tui/home.ts.
  - [x] **VERIFY**: `bun test shared/tests/tui-migration.test.ts` com saída 0. Feito: 6 pass e 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de a tela Migração em 80x24, 100x30, 130x40 e 200x60, temas night e day. Quadros de 80×24 a 200×60 conferidos; a 80×24 a lista de duplicatas é cortada pela altura do painel (limite conhecido).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a TUI e a web ganham a tela Migração).
  <!-- specsfy:evidence {"task":"T022","refs":["AC-007","AC-008","AC-009","AC-010","AC-011","FR-004","FR-005","FR-007","NFR-001"],"files":["shared/tui/migrate.ts","shared/core/tui/index.ts","shared/tui/home.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-migration.test.ts","exit":0}]} -->

- [x] T023 [CODE] [US-002] Versionar os quadros da tela Migração em shared/tests/tui-frames/migration-*.txt e as capturas da TUI com bun run screenshots — Refs: AC-012, FR-005, NFR-003 — Depends: T012, T022
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Versionar os quadros da tela Migração em shared/tests/tui-frames/migration-*.txt e as capturas da TUI com bun run screenshots.
  - [x] **VERIFY**: `bun test shared/tests/tui-migration.test.ts` com saída 0. Feito: 24 quadros versionados e `bun run screenshots` com 20 prints novos e 360 iguais; `screenshots-fresh.test.ts` passa.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de os seis estados nos quatro tamanhos.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a TUI e a web ganham a tela Migração).
  <!-- specsfy:evidence {"task":"T023","refs":["AC-012","FR-005","NFR-003"],"files":["shared/tests/tui-migration.test.ts","shared/tests/tui-frames"],"commands":[{"run":"bun test shared/tests/tui-migration.test.ts","exit":0}]} -->

- [x] T024 [CODE] [US-003] Criar o item, a rota e a tela Migração da web, que consultar mostra como detalhe do estado, em web/src/app/modules.ts e web/src/modules/migrate/MigratePage.tsx — Refs: AC-013, AC-014, AC-015, AC-016, AC-017, FR-006, FR-007, NFR-001, NFR-003 — Depends: T013, T014, T015, T016, T017, T021
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar o item, a rota e a tela Migração da web, que consultar mostra como detalhe do estado, em web/src/app/modules.ts e web/src/modules/migrate/MigratePage.tsx.
  - [x] **VERIFY**: `bun test web/tests/migration.test.tsx` com saída 0. Feito: 5 pass e 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de /migrate em 390, 1366 e 1920 px, escuro e claro. Capturas em 390, 1366 e 1920 px, escuro e claro: sem rolagem horizontal a 390 depois de `grid-cols-[minmax(0,1fr)]`, `min-w-0` e quebra de caminhos.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a TUI e a web ganham a tela Migração).
  <!-- specsfy:evidence {"task":"T024","refs":["AC-013","AC-014","AC-015","AC-016","AC-017","FR-006","FR-007","NFR-001","NFR-003"],"files":["web/src/app/modules.ts","web/src/modules/migrate/MigratePage.tsx","web/src/app/App.tsx","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/migration.test.tsx","exit":0}]} -->

- [x] T025 [CODE] [US-003] Jornada e2e da Migração em web/e2e/migration.e2e.ts e evidência em 390, 1366 e 1920 px — Refs: AC-013, AC-016, AC-017, NFR-003 — Depends: T024
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Jornada e2e da Migração em web/e2e/migration.e2e.ts e evidência em 390, 1366 e 1920 px.
  - [x] **VERIFY**: `bun run web/e2e/run.ts` com saída 0. Feito: `bun run web/e2e/run.ts migration` na porta 7647 com HOME temporário, 27 pass e 0 fail; 36 capturas em shots-0048; o migrate real rodou só no HOME temporário.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de os seis estados em 390, 1366 e 1920 px, escuro e claro. Seis estados (encontrado, plano, em execução, concluído, falha, nada a migrar) nos três tamanhos e dois temas; nome da máquina trocado por `maquina-exemplo`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a TUI e a web ganham a tela Migração).
  <!-- specsfy:evidence {"task":"T025","refs":["AC-013","AC-016","AC-017","NFR-003"],"files":["web/e2e/migration.e2e.ts"],"commands":[{"run":"bun run web/e2e/run.ts","exit":0}]} -->

- [x] T026 [CODE] [US-003] Atualizar os manuais das edições, docs/comandos.md, o capítulo do guia, o manual do MCP e as capturas de docs/images/web/ — Refs: AC-019, FR-008, NFR-003 — Depends: T019, T021, T022, T024
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar os manuais das edições, docs/comandos.md, o capítulo do guia, o manual do MCP e as capturas de docs/images/web/.
  - [x] **VERIFY**: `bun run docs:coverage` com saída 0. Feito: `bun run docs:coverage` em 100% nas sete edições e dois idiomas; 108 testes de documentação passando; markdownlint sem achado em 40 arquivos.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contrato, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a TUI e a web ganham a tela Migração).
  <!-- specsfy:evidence {"task":"T026","refs":["AC-019","FR-008","NFR-003"],"files":["docs/comandos.md","docs/user","docs/images/web"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T027 [CODE] [US-003] Atualizar INTERFACE.md, VIEWSPEC.md, viewspec/0019-web-migration/VIEWSPEC.md e o carimbo da Hallmark depois do sweep — Refs: AC-015, AC-019, NFR-003 — Depends: T015, T019, T013, T024
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar INTERFACE.md, VIEWSPEC.md, viewspec/0019-web-migration/VIEWSPEC.md e o carimbo da Hallmark depois do sweep.
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito: sloplint estático com 0 FAIL, 0 REFLEX e 0 WARN em app.css, MigratePage.tsx e AppSidebar.tsx; carimbo da spec 0048 em `web/src/styles/app.css`. Revisão final em contexto novo pendente (o lote não abre outros agentes).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de /migrate no sweep da Hallmark. Mesmo sistema da spec 0047, sem token novo.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a TUI e a web ganham a tela Migração).
  <!-- specsfy:evidence {"task":"T027","refs":["AC-015","AC-019","NFR-003"],"files":["INTERFACE.md","VIEWSPEC.md","viewspec/0019-web-migration/VIEWSPEC.md"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

- [x] T028 [CODE] [US-004] Regressão e evidência em specs/in-progress/0048-migration-screen/spec.md: validate, docs:coverage, markdownlint, e2e e gates — Refs: AC-001, AC-011, AC-017, AC-019, NFR-001, NFR-002, NFR-003 — Depends: T020, T021, T022, T023, T024, T025, T026, T027
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Regressão e evidência em specs/in-progress/0048-migration-screen/spec.md: validate, docs:coverage, markdownlint, e2e e gates.
  - [x] **VERIFY**: `bun run validate` com saída 0. Feito: validate, docs:coverage, markdownlint, e2e e os gates spec, tasks, trace, acceptance, findings e evidence --delivery. Correção ligada à SPEC-0045: `refine.test.tsx` AC-025 determinístico (leitura imediata do socket em `useOperation.ts`), 20 execuções seguidas e uma sob carga, todas com 37 pass.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (núcleo, contrato, documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (a TUI e a web ganham a tela Migração).
  <!-- specsfy:evidence {"task":"T028","refs":["AC-001","AC-011","AC-017","AC-019","NFR-001","NFR-002","NFR-003"],"files":["specs/completed/0048-migration-screen/spec.md"],"commands":[{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T019 (RED) → T020 (núcleo) → T021 (API, MCP e paridade) → T022 (TUI) → T023 (quadros) → T024 (web) → T025 (e2e) → T026 (manuais) → T027 (documentos de interface e sweep) → T028 (regressão).
- Tarefas paralelas: T001 a T019. As tarefas de código são sequenciais: um só agente escreve.
- Estratégia de MVP: T020 a T022 entregam a Migração na TUI; T024 completa a paridade na web.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Command `migrate` e detecção da SPEC-0012; executor de operações da SPEC-0031; anatomia da SPEC-0046; paleta da SPEC-0047.

#### Riscos

- Ler os arquivos a cada tecla deixa a TUI lenta → a leitura é de poucos arquivos pequenos e fica guardada por 2 s.
- Teste que roda a migração de verdade → a TUI e a web recebem o executor por injeção; nenhum teste chama o `migrate` real fora de `HOME` temporário.
- Item da web preso depois de migrar → releitura no fechamento do diálogo e no tópico `overview`.

#### Suposições

- `migratedFromV1` só é gravado por uma execução com saída 0 ou 10, como hoje.

### 17. Decisões

- **DEC-001**: Lugar na navegação: logo abaixo do Painel, no grupo Início, com marca de pendência, porque é a tarefa mais urgente da máquina enquanto existe e some depois. Fica fora da numeração para não deslocar as teclas `1` a `9` e `0` dos módulos, que as pessoas já decoraram e a ajuda lista.
- **DEC-002**: Tecla `M` (Shift+M) nas duas interfaces: as letras maiúsculas da TUI já são globais (L, T, E) ou de módulo (U, S, R), e `M` não é usada por nenhum módulo. Na web, `M` segue a mesma regra das teclas (fora de campo de texto e de diálogo aberto).
- **DEC-003**: O próximo passo só fala da migração quando ela é possível (inclui a capacidade): antes, a edição Omarchy mandava rodar um command que ela não tem. O destino passa de `doctor` para `migrate`.
- **DEC-004**: Duplicatas pela tela: um `Switch` por duplicata removível (TUI: espaço), desligado por padrão, que vira `--remove-legacy` do mesmo command, como a pergunta de cada duplicata no terminal. Linuxbrew segue só com o comando de desinstalação.
- **DEC-005**: Omarchy e WSL ficam fora: sem a capacidade `migrate`, o command não existe nelas; a rota responde "nada a migrar" com o motivo `no-capability`.
- **DEC-006**: A linha de paridade usa `owner: "SPEC-0048"` porque a tela é condicional e não entra em `availableScreens()`; o teste próprio confere que a tela existe na TUI e a rota na web.
- **DEC-007**: Correção ligada à SPEC-0045 incluída neste lote a pedido do orquestrador: o diálogo de operação lê a mensagem do socket já guardada logo ao assinar o tópico (`web/src/components/operation/useOperation.ts`), em vez de esperar o próximo `follow` de 1 s. O teste `refine.test.tsx` AC-025 deixa de depender da folga do `waitFor` e ganha um caso de regressão com evento anterior à assinatura.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornadas de `web/e2e/`).
