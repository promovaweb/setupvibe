# Especificação integrada: Binário único com edições e inventário próprio da Omarchy

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0016 |
| Slug | 0016-unified-binary-editions |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-06T19:12:41.736Z |
| Effort rationale | Retroativo: escolha e despacho das edições, Omarchy aditiva, confirmação de segurança e edição no MCP; 15 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é CLI, estado e MCP; o seletor de edição da TUI pertence às telas da spec 0007 e não tem caso automatizado (R-004). |
| Spec retroativa | Sim. Converte `specs/0016-unified-binary-editions.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Havia dois binários, `setupvibe` e `setupvibe-server`, e a Omarchy dividia o
inventário do desktop. Instalar, atualizar e documentar dois executáveis
duplicava o trabalho, e a Omarchy recebia pacotes que a distribuição já
entrega.

#### Resultado desejado

Um executável `setupvibe` traz todas as edições. A pessoa escolhe a edição de
uma execução com `setupvibe <edição> <command>` ou salva um padrão com
`setupvibe edition set <edição>`. A Omarchy tem inventário aditivo próprio, o
Server pede confirmação antes de mexer na segurança de uma máquina com sessão
gráfica e as tools do MCP aceitam `edition`.

#### Métricas de sucesso

- `setupvibe edition set linux` grava `~/.setupvibe/edition.json` e a execução
  seguinte sem prefixo usa a edição salva.
- Sem edição salva no Linux, um command que precisa de edição sai com 15
  (`EDITION_REQUIRED`).
- Os testes de `shared/tests/edition-dispatch.test.ts`,
  `shared/tests/mcp-tools.test.ts` e `shared/tests/mcp-editions.test.ts`
  passam com 0 falhas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0016 entregou → entrada única em `main.ts`,
  commands `edition` e `edition set`, exit code 15, sugestão de edição na TUI,
  inventário aditivo da Omarchy, confirmação de segurança no Server gráfico,
  campo `edition` nas tools e o link `setupvibe-server`; entregue em
  `v2.0.0-dev.30` e `v2.0.0-dev.34` (`CHANGELOG.md`).
- **R-002**: a edição `desktop` ainda existe → não. A spec 0026 trocou a
  `desktop` pela `linux` e a spec 0023 trouxe as edições nativas `macos`,
  `windows` e `wsl`. Hoje `edition set` aceita sete valores (`remote`,
  `macos`, `windows`, `wsl`, `omarchy`, `linux`, `server`), recusa `desktop`
  com exit code 2, e um `edition.json` antigo com `desktop` conta como edição
  ausente. A spec descreve o comportamento atual.
- **R-003**: o link `setupvibe-server` → o `install-server.sh` de hoje chama o
  `install.sh` com `--edition server`; o binário reconhece o nome
  `setupvibe-server` por `legacyServerInvocation` em `shared/core/run.ts` e
  escolhe a edição `server`. Windows e macOS sem edição salva usam a edição
  nativa (`platformEdition`, spec 0023); a sugestão da TUI escolhe `remote`
  em Linux headless, `linux` com sessão gráfica e `omarchy` pelo marcador.
- **R-004**: a tecla `E` e o seletor de edição da TUI → o código existe em
  `shared/tui/` (rótulos `edition.keys` em `shared/tui/i18n.ts`), mas nenhum
  teste automatizado percorre o seletor. A spec antiga citava
  `scripts/tui-smoke.ts`, que exige um terminal real e não foi rodado nesta
  conversão. Fica fora das AC desta spec e registrado na seção 16.

#### Fontes e contexto consultados

- `specs/0016-unified-binary-editions.md`, `CHANGELOG.md`, `CLISPEC.md`,
  `V2.md` e `install-server.sh`.
- Código: `main.ts`, `shared/core/app/edition.ts`, `shared/commands/edition.ts`,
  `shared/core/run.ts`, `shared/commands/security.ts`, `shared/mcp/tools.ts`,
  `omarchy/src/edition.ts`, `linux/src/edition.ts`, `server/src/edition.ts`.
- Testes: `shared/tests/edition-dispatch.test.ts`, `server/tests/edition.test.ts`,
  `shared/tests/auto.test.ts`, `shared/tests/mcp-tools.test.ts`,
  `shared/tests/mcp-editions.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e a receita de conversão retroativa do
  piloto da spec 0001.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve a edição `desktop` da época ou o comportamento atual?
  → **A**: o atual; a troca pela `linux` fica registrada em DEC-002.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Entrada única em `main.ts` com o registro de edições.
- Commands `edition` e `edition set`, o arquivo `edition.json` e o exit code 15.
- Sugestão da edição por sistema e escolha da edição nativa no Windows e no macOS.
- Nome `setupvibe-server` escolhendo a edição `server`.
- Inventário aditivo da Omarchy e recusa de sistema sem Omarchy.
- Confirmação do módulo de segurança no Server com sessão gráfica, com `--confirm-security`.
- Campo `edition` nas tools do MCP.

#### Fora de escopo

- Detecção do sistema e recusa de root (spec 0001).
- Telas da TUI, inclusive o seletor de edição (spec 0007).
- Edição Remote (spec 0017), edições nativas (spec 0023) e troca da `desktop`
  pela `linux` (spec 0026).

#### Atores

- **Pessoa usuária**: escolhe a edição de uma execução ou salva o padrão.
- **Script ou agente**: chama o CLI ou o MCP com a edição explícita ou salva.

### 4. Princípios e restrições do projeto

- **PR-001**: um único executável entrega todas as edições, com a mesma
  identidade, configuração, cofre e tabela de exit codes (`CLISPEC.md`).
- **PR-002**: nada muda na máquina antes da checagem da edição, do sistema e
  da confirmação de segurança.
- **PR-003**: a Omarchy preserva o que a distribuição entrega (`AGENTS.md`).

### 5. Histórias de usuário

#### US-001 — Escolher a edição por execução e salvar o padrão (P1)

Como pessoa usuária, quero escolher a edição de uma execução pelo prefixo ou
salvar um padrão com `edition set`, para usar o mesmo binário em máquinas
diferentes.

**Por que P1**: toda execução depende da edição resolvida.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Receber a edição certa sem configurar (P1)

Como pessoa usuária, quero que o binário sugira a edição pelo sistema, use a
edição nativa no Windows e no macOS e escolha o Server quando chamado como
`setupvibe-server`, para começar sem decorar os nomes.

**Por que P1**: a primeira execução não pode exigir configuração prévia.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts server/tests/edition.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Instalar na Omarchy só o que falta (P1)

Como pessoa usuária da Omarchy, quero um inventário que acrescente apenas o
que a distribuição não entrega, para não substituir a configuração dela.

**Por que P1**: um inventário que sobrescreve a Omarchy quebra a máquina.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts shared/tests/auto.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Confirmar a segurança do Server numa máquina gráfica (P2)

Como pessoa usuária, quero que o Server peça confirmação antes de mexer em
UFW, fail2ban e SSH numa máquina com sessão gráfica, para não perder o acesso
a um computador de trabalho.

**Por que P2**: protege máquinas que não são servidores.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts shared/tests/auto.test.ts` passa.
**Requisitos**: FR-004

#### US-005 — Escolher a edição em cada chamada do MCP (P2)

Como agente, quero que as tools do MCP usem a edição salva e aceitem `edition`
por chamada, para operar outra edição sem reiniciar o servidor.

**Por que P2**: agentes atendem várias edições no mesmo servidor.
**Teste independente**: `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts` passa.
**Requisitos**: FR-005

### 6. Cenários BDD de aceite

#### AC-001 — Edição salva usada sem mudar nas execuções explícitas

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Escolha da edição

  Scenario: padrão salvo e prefixo explícito
    Given a edição linux salva com edition set
    When a pessoa roda system sem prefixo e server system com prefixo
    Then a primeira usa linux com o aviso da edição salva e a segunda usa server sem mudar o padrão
```

#### AC-002 — Valor fora das sete edições é recusado

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Escolha da edição

  Scenario: edition set com desktop
    Given as sete edições remote, macos, windows, wsl, omarchy, linux e server
    When a pessoa roda edition set desktop ou desktop system com outra edição salva
    Then o exit code é 2 com a lista aceita e o edition.json não é criado
```

#### AC-003 — Sem edição no Linux o command sai com 15

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Escolha da edição

  Scenario: nenhuma edição salva
    Given um Linux sem edition.json ou com um edition.json antigo de desktop
    When a pessoa roda system sem prefixo
    Then o exit code é 15 com EDITION_REQUIRED e a lista das sete edições
```

#### AC-004 — Edição sugerida pelo sistema

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Edição sem configuração

  Scenario: sugestão
    Given um Linux headless, um Linux com sessão gráfica e uma Omarchy
    When o SetupVibe sugere a edição
    Then sugere remote, linux e omarchy
```

#### AC-005 — Windows e macOS usam a edição nativa

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Edição sem configuração

  Scenario: plataforma nativa
    Given nenhuma edição salva
    When o binário roda no Windows, no macOS ou no Linux
    Then escolhe windows, macos ou nenhuma edição
```

#### AC-006 — O nome setupvibe-server escolhe o Server

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Edição sem configuração

  Scenario: nome do executável
    Given o binário chamado como setupvibe-server ou como setupvibe
    When o SetupVibe resolve a edição pelo nome
    Then setupvibe-server escolhe server e a entrada do Server responde com a documentação e o about próprios
```

#### AC-007 — Plano da Omarchy só com pacotes aditivos

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Inventário da Omarchy

  Scenario: plano do auto
    Given o inventário da edição omarchy
    When o SetupVibe monta o plano
    Then o plano não traz mise global, Docker, shell de login, tmux, Starship, Node nem Ruby que a Omarchy já entrega
```

#### AC-008 — Sistema sem Omarchy é recusado

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-008
Feature: Inventário da Omarchy

  Scenario: Arch sem Omarchy
    Given uma máquina sem /usr/share/omarchy
    When a pessoa roda omarchy check
    Then o exit code é 11 com o marcador ausente e nenhum log é criado
```

#### AC-009 — PHP isolado e dependências pelo gerenciador da Omarchy

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Inventário da Omarchy

  Scenario: PHP na Omarchy
    Given o plano da edição omarchy
    When o SetupVibe planeja o PHP
    Then o PHP é instalado pelo mise com MISE_DATA_DIR próprio e as dependências saem de omarchy pkg add
```

#### AC-010 — Server gráfico pede confirmação antes da segurança

**Cobre**: US-004, FR-004, NFR-001

```gherkin
@US-004 @FR-004 @NFR-001 @AC-010
Feature: Segurança do Server

  Scenario: máquina com sessão gráfica
    Given uma sessão gráfica ativa
    When a pessoa roda server security apply ou server auto sem --confirm-security
    Then o exit code é 2 com securityConfirmation e nenhum log é criado
```

#### AC-011 — A simulação segue sem confirmação

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Segurança do Server

  Scenario: --dry-run
    Given uma sessão gráfica ativa
    When a pessoa roda server security apply --dry-run ou server auto --dry-run
    Then o exit code é 0 e o plano aparece sem aplicar nada
```

#### AC-012 — O módulo de segurança sempre entra no Server

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Segurança do Server

  Scenario: seleção do módulo
    Given as edições server, linux exposta e linux local
    When o SetupVibe monta a seleção
    Then o Server sempre inclui a segurança, a linux exposta também e a linux local só quando selecionada
```

#### AC-013 — O MCP usa a edição salva

**Cobre**: US-005, FR-005

```gherkin
@US-005 @FR-005 @AC-013
Feature: Edição no MCP

  Scenario: servidor sem edição no início
    Given o MCP iniciado sem edição
    When um agente chama list sem edition no Linux e about depois de salvar linux
    Then a primeira sai com 15 e a segunda devolve a edição linux
```

#### AC-014 — Edição por chamada sem mudar o padrão

**Cobre**: US-005, FR-005

```gherkin
@US-005 @FR-005 @AC-014
Feature: Edição no MCP

  Scenario: chamadas simultâneas
    Given a edição linux salva
    When um agente chama about com e sem edition omarchy ao mesmo tempo
    Then cada chamada devolve a própria edição e check fora da Omarchy sai com 11
```

#### AC-015 — O campo edition descreve a edição nativa e cada edição lista suas tools

**Cobre**: US-005, FR-005

```gherkin
@US-005 @FR-005 @AC-015
Feature: Edição no MCP

  Scenario: descrição e registro
    Given o registro principal das tools
    When o servidor registra as tools da Omarchy e da WSL
    Then o campo edition cita a edição nativa e cada edição lista as próprias tools junto das comuns
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve aceitar `setupvibe <edição> <command>` para uma
  execução, salvar o padrão com `edition set <edição>` em
  `~/.setupvibe/edition.json`, mostrar o salvo com `edition`, aceitar só as
  sete edições e sair com 15 (`EDITION_REQUIRED`) quando um command precisa
  de edição e nenhuma foi resolvida.
- **FR-002**: O sistema deve sugerir a edição pelo sistema detectado, usar a
  edição nativa no Windows e no macOS sem edição salva e escolher a `server`
  quando o executável é chamado como `setupvibe-server`.
- **FR-003**: O sistema deve ter na Omarchy um inventário aditivo, sem o que a
  distribuição já entrega, com PHP isolado e dependências por `omarchy pkg add`,
  e recusar com 11 a máquina sem `/usr/share/omarchy`.
- **FR-004**: O sistema deve pedir confirmação no Server antes de aplicar UFW,
  fail2ban e SSH numa máquina com sessão gráfica, aceitar `--confirm-security`
  em `auto`, `install`, `update` e `security apply` depois da leitura do plano
  e deixar `--dry-run` seguir sem confirmação.
- **FR-005**: O sistema deve fazer as tools do MCP usarem a edição salva e
  aceitarem `edition` por chamada, sem mudar o padrão.

#### Não funcionais

- **NFR-001**: Recusa de edição, de sistema ou de confirmação acontece antes de
  gravar estado ou log. **Verificação**: `bun test shared/tests/edition-dispatch.test.ts`
  (o `edition.json` e a pasta `logs` não existem depois das recusas).

#### Erros e casos-limite

- Edição fora da lista → exit code 2 com a lista aceita.
- Nenhuma edição resolvida no Linux → exit code 15.
- `edition.json` com `desktop` → conta como edição ausente.
- Omarchy sem marcador → exit code 11.
- Server gráfico sem `--confirm-security` → exit code 2 com `securityConfirmation`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy;
a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript, OpenTUI 0.9.9, zod 4 e o SDK do MCP
  (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `main.ts`: entrada única que registra as edições.
- `shared/core/app/edition.ts`: registro das edições e resolução da edição ativa
  para CLI, TUI e MCP.
- `shared/commands/edition.ts`: commands `edition` e `edition set`,
  `suggestedEdition`, `platformEdition` e `editionRefusal`.
- `shared/core/run.ts`: despacho e `legacyServerInvocation`.
- `omarchy/src/edition.ts`, `linux/src/edition.ts`, `server/src/edition.ts`:
  definição de cada edição.
- `shared/commands/security.ts`: confirmação do módulo de segurança.

#### Migrations

- Não aplicável: não há banco. O arquivo `edition.json` tem `schemaVersion` e
  schema zod em `shared/state/schemas.ts`.

#### Models

- Schema zod de `edition.json` em `shared/state/schemas.ts` e o JSON Schema
  publicado em `shared/schemas/`.

#### Controllers e casos de uso

- Objetos `Command` `edition` e `edition set` em `shared/commands/edition.ts` e
  a option `--confirm-security` em `shared/commands/security.ts`.

#### Views e experiência

- Saída em texto e no envelope JSON; o aviso `Using saved edition: <edição>.`
  sai em stderr.

#### Queries e repositórios

- Leitura de `~/.setupvibe/edition.json` e do marcador `/usr/share/omarchy`.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0016-unified-binary-editions/
  spec.md
main.ts
shared/core/app/edition.ts  shared/commands/edition.ts  shared/core/run.ts
shared/commands/security.ts  shared/mcp/tools.ts
omarchy/src/edition.ts  linux/src/edition.ts  server/src/edition.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Edição salva | `~/.setupvibe/edition.json` | `schemaVersion` e `edition` entre as sete | uma por usuário, compartilhada pelas edições |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Edição salva | ausente | `edition set <edição>` | salva | só valores das sete edições |
| Edição salva | `desktop` antigo | leitura | tratada como ausente | o arquivo não é reescrito |

#### Migração e retenção

- Não há migração: o valor `desktop` é lido como ausente.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o CLI, o estado e o MCP; o
  seletor de edição da TUI pertence à spec 0007.

#### Stack e convenções de interface

- Não aplicável nesta spec.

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

- Não aplicável.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera tela.

#### APIs expostas

- CLI: `edition`, `edition set <edition>`, o prefixo `<edição>` em todo command
  e `--confirm-security` em `auto`, `install`, `update` e `security apply`.
- MCP: o campo `edition` nas tools quando o servidor inicia sem edição.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/core/app/edition.ts` e `shared/mcp/tools.ts`.

#### Eventos e outros contratos

- JSON Schema de `edition.json` em `shared/schemas/`.

### 11. Estratégia TDD

- **Unidade**: sugestão, plataforma, recusas, nome do executável e plano da Omarchy.
- **Integração/contrato**: despacho do CLI e MCP stdio com a edição salva.
- **BDD/aceite**: os cenários AC-001 a AC-015 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável nesta spec.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "uses the saved edition"`: 1 pass | T021 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "desktop is not an edition\|does not turn desktop"`: 2 pass | T021 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "uses the saved edition\|desktop is not an edition"`: 2 pass | T021 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "root guards"`: 1 pass | T021 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "edição nativa"`: 1 pass | T021 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/edition-dispatch.test.ts` e `server/tests/edition.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts server/tests/edition.test.ts -t "root guards\|server binary name\|server edition"`: 3 pass | T021 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/edition-dispatch.test.ts` e `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts shared/tests/auto.test.ts -t "additive packages\|Omarchy skips what it already ships"`: 2 pass | T021 |
| US-003, FR-003, NFR-001, AC-008 | AC-008 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "root guards\|Omarchy refuses"`: 2 pass | T021 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "additive packages"`: 1 pass | T021 |
| US-004, FR-004, NFR-001, AC-010 | AC-010 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "Omarchy refuses"`: 1 pass | T021 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/edition-dispatch.test.ts` | Não observado (retroativo) | `bun test shared/tests/edition-dispatch.test.ts -t "Omarchy refuses"`: 1 pass | T021 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts -t "security module: always on the server\|the server plan applies security"`: 2 pass | T021 |
| US-005, FR-005, AC-013 | AC-013 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "unified MCP reads the saved edition"`: 1 pass | T021 |
| US-005, FR-005, AC-014 | AC-014 | `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-tools.test.ts -t "unified MCP reads the saved edition"`: 1 pass | T021 |
| US-005, FR-005, AC-015 | AC-015 | `shared/tests/mcp-editions.test.ts` | Não observado (retroativo) | `bun test shared/tests/mcp-editions.test.ts -t "no longer names Desktop\|Omarchy and WSL list"`: 2 pass | T021 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração | `shared/tests/edition-dispatch.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Integração | `shared/tests/edition-dispatch.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Integração | `shared/tests/edition-dispatch.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/edition-dispatch.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/edition-dispatch.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Unidade e processo | `shared/tests/edition-dispatch.test.ts`, `server/tests/edition.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade | `shared/tests/edition-dispatch.test.ts`, `shared/tests/auto.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-008 | Unidade e integração | `shared/tests/edition-dispatch.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/edition-dispatch.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004, NFR-001 | AC-010 | Integração | `shared/tests/edition-dispatch.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | Integração | `shared/tests/edition-dispatch.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Unidade | `shared/tests/auto.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-005 | AC-013 | Integração | `shared/tests/mcp-tools.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-005 | AC-014 | Integração | `shared/tests/mcp-tools.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-005 | AC-015 | Unidade | `shared/tests/mcp-editions.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0016` (antes com `--allow-draft`) e `specsfy gate findings 0016`
- **Achados**: nenhum erro; US 5, FR 5, NFR 1, AC 15, DEC 2; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0016` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 21 tarefas, 15 TDD, 5 CODE, 1 regressão; 26 de 26 IDs cobertos. As 15 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0016`, `specsfy gate acceptance 0016`, `specsfy gate evidence 0016 --delivery` e `specsfy verify --spec 0016`
- **Achados**:
  - `gate trace`: aprovado, 26 de 26 IDs cobertos em 5 arquivos de teste, com 15 linhas de marcador `// SPECSFY: SPEC-0016 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 15 de 15 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T016 a T020 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T021): `bun test server/tests/edition.test.ts shared/tests/auto.test.ts shared/tests/edition-dispatch.test.ts shared/tests/mcp-editions.test.ts shared/tests/mcp-tools.test.ts`. A primeira execução, com `HOME` no `/tmp` (tmpfs com 3,2 GB livres), deu 77 pass, 4 fail: os casos que chamam `auto` ou `security apply` pararam no preflight de disco (`DISK_SPACE`, exit 14, que pede 10 GB livres na pasta pessoal), sem relação com o código da spec. Repetida com `HOME` e `TMPDIR` no disco: 81 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0016`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.30` e `v2.0.0-dev.34` e ajustado pelas specs 0023 e
0026, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar o caso de AC-001 em shared/tests/edition-dispatch.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "uses the saved edition without changing it during explicit runs".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/edition-dispatch.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "desktop is not an edition: edition set refuses it and a saved desktop counts as no edition" e "a saved edition does not turn desktop into a command".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos vêm da spec 0026, que trocou a `desktop` pela `linux`; registrado em R-002.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/edition-dispatch.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "uses the saved edition without changing it during explicit runs" e "desktop is not an edition: edition set refuses it and a saved desktop counts as no edition", que conferem o exit code 15.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o arquivo ausente e o valor antigo.

- [x] T004 [TEST] [TDD] [US-002] Registrar o caso de AC-004 em shared/tests/edition-dispatch.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "suggestions and platform and root guards", nas linhas de `suggestedEdition`.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O caso é compartilhado com a spec 0001 (recusa de root); ver a seção 16.

- [x] T005 [TEST] [TDD] [US-002] Registrar o caso de AC-005 em shared/tests/edition-dispatch.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "Windows e macOS usam a edição nativa quando nenhuma edição foi salva".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O comportamento veio da spec 0023; registrado em R-003.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/edition-dispatch.test.ts e server/tests/edition.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "suggestions and platform and root guards" (`legacyServerInvocation`), "--version prints the server binary name and the package version" e "about --json reports the server edition and the shared data directory".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o nome e a entrada do Server.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/edition-dispatch.test.ts e shared/tests/auto.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "Omarchy plans only additive packages, isolated PHP and Bash integration" e "Omarchy skips what it already ships".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o plano e a seleção.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/edition-dispatch.test.ts — Refs: AC-008, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "suggestions and platform and root guards" (`editionRefusal` da Omarchy) e "Omarchy refuses a non-Omarchy system and a graphical Server run seeks confirmation before changes".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem a recusa e a ausência de log.

- [x] T009 [TEST] [TDD] [US-003] Registrar o caso de AC-009 em shared/tests/edition-dispatch.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "Omarchy plans only additive packages, isolated PHP and Bash integration", nos passos `php` e `php-build-deps`.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre o PHP isolado.

- [x] T010 [TEST] [TDD] [US-004] Registrar o caso de AC-010 em shared/tests/edition-dispatch.test.ts — Refs: AC-010, US-004, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "Omarchy refuses a non-Omarchy system and a graphical Server run seeks confirmation before changes", nas chamadas sem `--dry-run`.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O caso precisa de espaço livre: com `HOME` num tmpfs pequeno o `auto --dry-run` sai com 14; ver a seção 16.

- [x] T011 [TEST] [TDD] [US-004] Registrar o caso de AC-011 em shared/tests/edition-dispatch.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "Omarchy refuses a non-Omarchy system and a graphical Server run seeks confirmation before changes", nas chamadas com `--dry-run`.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre as duas simulações.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/auto.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar o caso que o prova.
  - [x] **EXECUTE**: Casos existentes "security module: always on the server, on exposed Linux machines, or when selected" e "the server plan applies security and opens the Swarm ports for a manager".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O segundo caso entrou na conversão para que US-004 e FR-004 tenham três casos com marcador.

- [x] T013 [TEST] [TDD] [US-005] Registrar o caso de AC-013 em shared/tests/mcp-tools.test.ts — Refs: AC-013, US-005, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "unified MCP reads the saved edition and keeps per-request overrides independent", na chamada sem edição e na leitura da salva.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-013 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso roda o MCP por stdio.

- [x] T014 [TEST] [TDD] [US-005] Registrar o caso de AC-014 em shared/tests/mcp-tools.test.ts — Refs: AC-014, US-005, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "unified MCP reads the saved edition and keeps per-request overrides independent", nas chamadas simultâneas.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-014 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: AC-013 e AC-014 dividem o mesmo caso; ver a seção 16.

- [x] T015 [TEST] [TDD] [US-005] Registrar os casos de AC-015 em shared/tests/mcp-editions.test.ts — Refs: AC-015, US-005, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "the edition field no longer names Desktop as the Windows and macOS default" e "Omarchy and WSL list their edition tools next to the common ones".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-015 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos vêm da spec 0023; o arquivo também é declarado por ela.

#### Fase 2 — US-001 Escolher a edição por execução e salvar o padrão (P1)

**Objetivo**: commands `edition` e `edition set` e exit code 15.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts`: 7 pass, 0 fail.

- [x] T016 [CODE] [US-001] Implementar a escolha da edição em shared/core/app/edition.ts e shared/commands/edition.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.30`.
  - [x] **EXECUTE**: Código existente: `selectEdition`, `edition`, os commands `edition` e `edition set` e o exit code 15.
  - [x] **VERIFY**: `bun test shared/tests/edition-dispatch.test.ts`: 7 pass, 0 fail; `bun run main.ts edition --json` com `HOME` isolado: exit 0.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/core/app/edition.ts","shared/commands/edition.ts","main.ts"],"commands":[{"run":"bun test shared/tests/edition-dispatch.test.ts","exit":0},{"run":"bun run main.ts edition --json","exit":0}]} -->

**Checkpoint**: `setupvibe edition set linux` grava o padrão e `setupvibe edition` o mostra.

#### Fase 3 — US-002 Receber a edição certa sem configurar (P1)

**Objetivo**: sugestão, edição nativa e nome `setupvibe-server`.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts server/tests/edition.test.ts`: 10 pass, 0 fail.

- [x] T017 [CODE] [US-002] Implementar a sugestão e o nome do executável em shared/commands/edition.ts e shared/core/run.ts — Refs: US-002, FR-002, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006.
  - [x] **EXECUTE**: Código existente: `suggestedEdition`, `platformEdition` e `legacyServerInvocation`.
  - [x] **VERIFY**: `bun test shared/tests/edition-dispatch.test.ts server/tests/edition.test.ts`: 10 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T017","refs":["US-002","FR-002","AC-004","AC-005","AC-006"],"files":["shared/commands/edition.ts","shared/core/run.ts","server/src/edition.ts"],"commands":[{"run":"bun test shared/tests/edition-dispatch.test.ts server/tests/edition.test.ts","exit":0}]} -->

#### Fase 4 — US-003 Instalar na Omarchy só o que falta (P1)

**Objetivo**: inventário aditivo da Omarchy.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts shared/tests/auto.test.ts`.

- [x] T018 [CODE] [US-003] Implementar o inventário aditivo em omarchy/src/edition.ts — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009.
  - [x] **EXECUTE**: Código existente: a edição `omarchy` com inventário próprio e a recusa por `editionRefusal`.
  - [x] **VERIFY**: Command do comentário abaixo, que junta as linhas AC-007, AC-008 e AC-009 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: plano de instalação sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T018","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["omarchy/src/edition.ts","shared/commands/edition.ts"],"commands":[{"run":"bun test shared/tests/edition-dispatch.test.ts shared/tests/auto.test.ts -t \"additive packages|Omarchy skips what it already ships|root guards|Omarchy refuses\"","exit":0}]} -->

#### Fase 5 — US-004 Confirmar a segurança do Server numa máquina gráfica (P2)

**Objetivo**: confirmação do módulo de segurança.
**Teste independente**: `bun test shared/tests/edition-dispatch.test.ts shared/tests/auto.test.ts`.

- [x] T019 [CODE] [US-004] Implementar a confirmação de segurança em shared/commands/security.ts e shared/commands/auto.ts — Refs: US-004, FR-004, NFR-001, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011 e T012.
  - [x] **EXECUTE**: Código existente: a option `--confirm-security` e a resposta `securityConfirmation`.
  - [x] **VERIFY**: Command do comentário abaixo, que junta as linhas AC-010 e AC-012 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T019","refs":["US-004","FR-004","NFR-001","AC-010","AC-011","AC-012"],"files":["shared/commands/security.ts","shared/commands/auto.ts"],"commands":[{"run":"bun test shared/tests/edition-dispatch.test.ts shared/tests/auto.test.ts -t \"Omarchy refuses|security module: always on the server|the server plan applies security\"","exit":0}]} -->

#### Fase 6 — US-005 Escolher a edição em cada chamada do MCP (P2)

**Objetivo**: campo `edition` nas tools.
**Teste independente**: `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts`.

- [x] T020 [CODE] [US-005] Implementar o campo edition em shared/mcp/tools.ts — Refs: US-005, FR-005, AC-013, AC-014, AC-015 — Depends: T013, T014, T015
  - [x] **PREP**: Confirmar os casos de T013, T014 e T015.
  - [x] **EXECUTE**: Código existente: `editionInput` e `registerSetupVibeTools`.
  - [x] **VERIFY**: `bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts`: 37 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: protocolo MCP sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T020","refs":["US-005","FR-005","AC-013","AC-014","AC-015"],"files":["shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/mcp-tools.test.ts shared/tests/mcp-editions.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T021 [TEST] Executar a regressão de shared/tests/edition-dispatch.test.ts, server/tests/edition.test.ts, shared/tests/auto.test.ts, shared/tests/mcp-tools.test.ts e shared/tests/mcp-editions.test.ts — Refs: US-001, US-002, US-003, US-004, US-005, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001 — Depends: T016, T017, T018, T019, T020
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: Rodar as cinco suítes e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: nenhuma tarefa desta spec altera tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T015 → T016–T020 → T021.
- Tarefas paralelas: T001 a T015 são independentes; T016 a T020 tocam
  arquivos diferentes, salvo `shared/commands/edition.ts` em T016, T017 e T018.
- Estratégia de MVP: US-001 e US-002, que resolvem a edição.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior e o registro de edições de `shared/core/app/edition.ts`.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0016 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/edition-dispatch.test.ts` também é declarado pela spec 0001 e
  `shared/tests/mcp-editions.test.ts` pela spec 0023 → como o `gate trace`
  conta IDs sem o número da spec, um marcador `AC-004` de outra spec no mesmo
  arquivo conta para esta.
- O seletor de edição da TUI e a tecla `E` não têm caso automatizado (R-004).
- Com `HOME` num tmpfs com pouco espaço, `server auto --dry-run` sai com 14
  (`DISK_SPACE`) e o caso de AC-010 e AC-011 falha; com o `HOME` real ele passa.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto
  antigo deixaria a spec falsa.
- **DEC-002**: a edição `desktop` desta entrega foi substituída pela `linux` na
  spec 0026, e as edições nativas vieram da spec 0023 — as AC usam os testes
  de hoje que ainda cobrem a escolha da edição; a `desktop` não ganha
  evidência própria.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:12:41.736Z: 1 → 5. Retroativo: escolha e despacho das edições, Omarchy aditiva, confirmação de segurança e edição no MCP; 15 cenários conferidos em testes existentes.
