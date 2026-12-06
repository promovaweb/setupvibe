# Especificação integrada: Compatibilidade e migração a partir do SetupVibe 1

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0012 |
| Slug | 0012-setupvibe1-migration |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:18:02.749Z |
| Effort rationale | Retroativo: detecção do SetupVibe 1, migrate com linhas pessoais e segredos mascarados, bloco da Omarchy e Portainer; 9 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é CLI, MCP e arquivos do shell; o aviso na Home da TUI pertence à spec 0007. |
| Spec retroativa | Sim. Converte `specs/0012-setupvibe1-migration.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Quem já tinha uma máquina preparada pelo SetupVibe 1 ficava com o `.zshrc` e o
`.tmux.conf` antigos, com linhas pessoais misturadas às do script, e com cópias
duplicadas de ferramentas (Go em `~/.local/go`, rbenv, npm global, NodeSource) e
um Portainer antigo que o SetupVibe 2 não reconhecia.

#### Resultado desejado

`system`, `doctor` e a Home detectam o SetupVibe 1. `migrate` converte os arquivos,
leva só as linhas pessoais para os arquivos `.local` com modo 0600, mascara os
segredos no plano, mantém `ssh_copy_id` como atalho de `ssh copy-id` e remove as
duplicatas confirmadas. O Portainer antigo é trocado pela stack nova, com os dados
copiados enquanto a pasta nova está vazia. Os scripts do SetupVibe 1 ficam em
`legacy/`, com o aviso.

#### Métricas de sucesso

- `setupvibe linux migrate --dry-run` num HOME limpo informa que não há nada a migrar.
- Os testes de `shared/tests/legacy.test.ts` e os casos de migração de `shared/tests/commands.test.ts`, `shared/tests/auto.test.ts` e `shared/tests/mcp-tools.test.ts` passam com 0 falhas.
- Os três scripts de `legacy/` imprimem o aviso do SetupVibe 2 e `install-server.sh` passa no `sh -n`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0012 entregou → detecção do SetupVibe 1, command `migrate`, conversão em `auto`, `install` e `shell apply`, scripts em `legacy/` com `install-server.sh` e Portainer migrado; entregue em `v2.0.0-dev.15`, `v2.0.0-dev.17` e `v2.0.0-dev.27` (`CHANGELOG.md`).
- **R-002**: edições com `migrate` → a spec antiga citava Desktop, Server e Remote; hoje o `migrate` existe nas edições `remote`, `macos`, `windows`, `linux` e `server` (`EDITION_CAPABILITIES` em `shared/core/app/edition.ts`), depois das specs 0023 e 0026. A Omarchy continua sem `migrate`, e o `v2EditionOf` leva o `desktop.sh` antigo para `macos` no Mac e `linux` nos demais.
- **R-003**: conversão antes do bloco novo → `shared/auto/plan.ts`, `shared/commands/shell.ts` e o `doctor --fix` chamam `migrateSteps` antes de `shellSteps`. Nenhum teste de hoje exercita essa ligação no plano do `auto` ou no `shell apply`; os casos provam `migrateSteps` e o command `migrate`. Registrado em DEC-003.
- **R-004**: provas manuais da spec antiga (contêiner Debian 13 sobre uma pegada do SetupVibe 1 e `migrate --dry-run` numa máquina real, dev.15) → não foram repetidas nesta conversão.

#### Fontes e contexto consultados

- `specs/0012-setupvibe1-migration.md`, `CHANGELOG.md`, `CLISPEC.md`, `V2.md` e `shared/docs/migration.md`.
- Código: `shared/legacy/v1.ts`, `shared/legacy/ssh_copy_id.sh`, `shared/commands/migrate.ts`, `shared/ops/maintenance.ts`, `shared/auto/plan.ts`, `legacy/`, `install-server.sh`.
- Testes: `shared/tests/legacy.test.ts`, `shared/tests/commands.test.ts`, `shared/tests/maintenance.test.ts`, `shared/tests/mcp-tools.test.ts`, `shared/tests/auto.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `CLISPEC.md` e `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec cita a edição Desktop? → **A**: não; descreve as edições atuais com `migrate`, conferidas em `EDITION_CAPABILITIES` em 2026-12-06.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Detecção do SetupVibe 1 em `system`, `doctor` e na Home: zshrc, tmux.conf, bloco da Omarchy, `ssh_copy_id`, Portainer e estado do Windows.
- Command `migrate` (`--remove-legacy <ids>`, `--dry-run`), com `data` `{ v1, moved, removeLegacy, keptLegacy }`, e a tool `migrate` do MCP.
- Conversão dos arquivos antigos antes do bloco novo em `auto`, `shell apply` e `doctor --fix`.
- Scripts do SetupVibe 1 em `legacy/` com o aviso e `install-server.sh`.
- Portainer do SetupVibe 1 migrado para a stack nova.

#### Fora de escopo

- Bloco gerenciado do shell em si (spec 0009).
- Outros achados do doctor (spec 0010).
- URLs da branch `v2` e a varredura que proíbe `main` no código da v2 (spec 0001).

#### Atores

- **Pessoa usuária com SetupVibe 1**: migra a máquina sem perder as próprias linhas.
- **Script ou agente**: chama `migrate --dry-run` ou a tool `migrate` do MCP com `confirm`.

### 4. Princípios e restrições do projeto

- **PR-001**: nenhuma linha escrita pela pessoa é perdida; segredos não aparecem em plano nem em arquivo legível por outros (`V2.md`).
- **PR-002**: toda mudança com efeito tem `--dry-run`, e a remoção pede confirmação (`CLISPEC.md`).
- **PR-003**: a Omarchy é preservada: o SetupVibe só acrescenta (`AGENTS.md`).

### 5. Histórias de usuário

#### US-001 — Ver que a máquina tem o SetupVibe 1 (P1)

Como pessoa usuária, quero que `system`, `doctor` e a Home digam que a máquina tem
o SetupVibe 1 e de qual edição, para saber que preciso migrar.

**Por que P1**: sem a detecção, o SetupVibe 2 grava por cima dos arquivos antigos.
**Teste independente**: `bun test shared/tests/legacy.test.ts shared/tests/maintenance.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Migrar sem perder linhas pessoais (P1)

Como pessoa usuária, quero que o `migrate` leve só as linhas que escrevi para os
arquivos `.local`, mascare os segredos no plano e remova as duplicatas que eu
confirmar, para passar ao SetupVibe 2 sem perder nada.

**Por que P1**: é o caminho de quem já usa o SetupVibe 1.
**Teste independente**: `bun test shared/tests/legacy.test.ts shared/tests/commands.test.ts shared/tests/mcp-tools.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Trocar o bloco da Omarchy e o Portainer antigos (P2)

Como pessoa usuária, quero que o bloco antigo da Omarchy saia sem tocar o resto do
`.bashrc` e que o Portainer antigo vire a stack nova com os meus dados, para não
ter duas versões rodando.

**Por que P2**: completa a migração das partes fora do shell.
**Teste independente**: `bun test shared/tests/legacy.test.ts shared/tests/auto.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Máquina limpa não tem SetupVibe 1

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Detecção do SetupVibe 1

  Scenario: HOME limpo
    Given um HOME sem arquivos do SetupVibe 1
    When o SetupVibe detecta e a pessoa roda migrate
    Then nada é encontrado e o migrate informa que não há o que migrar
```

#### AC-002 — Arquivos, atalho, Portainer e edição encontrados

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Detecção do SetupVibe 1

  Scenario: pegada do SetupVibe 1
    Given os arquivos do desktop.sh, o ssh_copy_id, o Portainer, o zshrc do servidor, o bloco da Omarchy ou o estado do Windows
    When o SetupVibe detecta e o doctor confere a máquina
    Then cada vestígio é encontrado, a edição antiga é escolhida e o doctor lista as sobras
```

#### AC-003 — Arquivos já migrados e o atalho novo não contam

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Detecção do SetupVibe 1

  Scenario: falso positivo
    Given arquivos já migrados, um tmux.conf mais antigo e o atalho ssh_copy_id do SetupVibe 2
    When o SetupVibe detecta
    Then os migrados e o atalho novo não são tomados por SetupVibe 1 e o tmux.conf antigo é reconhecido
```

#### AC-004 — Só as linhas da pessoa vão no plano, com segredos mascarados

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-004
Feature: Migrate

  Scenario: plano do migrate
    Given um .zshrc do SetupVibe 1 com um alias pessoal e um token
    When a pessoa roda migrate --dry-run
    Then o plano lista só as linhas acrescentadas, com o token mascarado, e as duplicatas a remover
```

#### AC-005 — Migração real com cópia, .local 0600 e atalho

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-005
Feature: Migrate

  Scenario: migrate real
    Given um HOME com .zshrc, .tmux.conf e ssh_copy_id do SetupVibe 1
    When o migrate roda de verdade
    Then copia os arquivos, move as linhas para os .local com modo 0600, troca o arquivo por rename e mantém ssh_copy_id como atalho que repassa as options a ssh copy-id
```

#### AC-006 — Remoção das duplicatas confirmada

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Migrate

  Scenario: --remove-legacy
    Given duplicatas go, rbenv, npm-global e nodesource e um pedido de linuxbrew
    When a pessoa passa --remove-legacy ou a tool migrate do MCP
    Then só os ids conhecidos ou all são aceitos, o Linuxbrew nunca é removido e o MCP exige confirm true
```

#### AC-007 — Bloco da Omarchy removido, resto do .bashrc mantido

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-007
Feature: Partes fora do shell

  Scenario: bloco antigo da Omarchy
    Given um .bashrc com o bloco do SetupVibe 1 e linhas da pessoa
    When o SetupVibe tira o bloco antigo
    Then só o bloco sai e o resto do .bashrc fica
```

#### AC-008 — Portainer antigo trocado, Portainer novo mantido

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Partes fora do shell

  Scenario: contêiner portainer
    Given nenhum contêiner, o contêiner do SetupVibe 2 ou o do SetupVibe 1
    When o auto roda a troca do Portainer
    Then sem contêiner nada muda, o do SetupVibe 2 fica e o do SetupVibe 1 é parado, removido e tem os dados copiados
```

#### AC-009 — Dados já na pasta nova nunca são sobrescritos

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Partes fora do shell

  Scenario: pasta nova com dados
    Given a pasta nova do Portainer já com dados
    When o auto roda a troca do Portainer
    Then os dados novos ficam e nada é copiado por cima
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve detectar o SetupVibe 1 (zshrc de desktop e de servidor, tmux.conf, bloco da Omarchy, `ssh_copy_id`, Portainer e estado do Windows), escolher a edição antiga e mostrar o resultado em `system`, no `doctor` e na Home, sem tomar por SetupVibe 1 os arquivos já migrados nem o atalho `ssh_copy_id` do SetupVibe 2.
- **FR-002**: O sistema deve oferecer `migrate` (`--remove-legacy <ids>`, `--dry-run`) e a tool `migrate` do MCP, que copiam os arquivos antigos, levam só as linhas acrescentadas pela pessoa para os `.local` com modo 0600, mascaram os segredos no plano, gravam o bloco novo por arquivo temporário e `rename`, mantêm `ssh_copy_id` como atalho de `ssh copy-id` e removem só as duplicatas confirmadas (`go`, `rbenv`, `npm-global`, `nodesource` ou `all`), nunca o Linuxbrew.
- **FR-003**: O sistema deve converter os arquivos antigos antes de gravar o bloco novo no `auto`, no `shell apply` e no `doctor --fix`, tirar o bloco antigo da Omarchy sem tocar o resto do `.bashrc`, trocar o contêiner do Portainer do SetupVibe 1 pela stack nova copiando os dados só para a pasta nova vazia, e manter os scripts do SetupVibe 1 em `legacy/` com o aviso e `install-server.sh` para o endereço antigo do servidor.

#### Não funcionais

- **NFR-001**: Nenhuma linha pessoal se perde na migração, os arquivos `.local` que recebem linhas movidas têm modo 0600 e os segredos aparecem mascarados no plano. **Verificação**: casos de migração em `bun test shared/tests/legacy.test.ts` e o plano em `shared/tests/commands.test.ts`.

#### Erros e casos-limite

- HOME limpo → nada a migrar.
- `--remove-legacy` com id desconhecido ou `linuxbrew` → exit code 2 (`USAGE`).
- Tool `migrate` do MCP sem `confirm: true` → só o plano, sem mudança.
- Pasta nova do Portainer com dados → nada é copiado.
- Parada no meio da conversão → o arquivo antigo é trocado de uma vez por `rename`, nunca fica vazio.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy; a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript e o núcleo do Termfy (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `shared/legacy/v1.ts`: detecção, linhas acrescentadas, máscara, conversão e remoção das duplicatas, com os arquivos originais da 0.41.21 em `shared/legacy/v1/`.
- `shared/commands/migrate.ts`: command `migrate`; `shared/mcp/` expõe a tool.
- `shared/auto/plan.ts`: conversão no `auto` e troca do Portainer (`PORTAINER_TAKEOVER`).
- `legacy/` e `install-server.sh`: scripts do SetupVibe 1 e instalador do endereço antigo.

#### Migrations

- Não aplicável: não há banco. A migração é a dos arquivos do shell do SetupVibe 1 para o bloco do SetupVibe 2, com cópia em `~/.setupvibe/backups/`.

#### Models

- Tipos `V1Probe`, `V1Detection` e `V1Edition` em `shared/legacy/v1.ts`.

#### Controllers e casos de uso

- `migrateCommand` em `shared/commands/migrate.ts`, a tool `migrate` do MCP e os passos de `migrateSteps` usados por `auto`, `shell apply` e `doctor --fix`.

#### Views e experiência

- Plano em texto com as linhas movidas mascaradas e o envelope `{ v1, moved, removeLegacy, keptLegacy }`.

#### Queries e repositórios

- Leitura de `~/.zshrc`, `~/.tmux.conf`, `~/.bashrc`, `~/.setupvibe/bin/ssh_copy_id` e das pastas do Portainer.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0012-setupvibe1-migration/
  spec.md
shared/
  legacy/v1.ts  legacy/v1/  legacy/ssh_copy_id.sh  commands/migrate.ts  auto/plan.ts
legacy/  install-server.sh
shared/tests/legacy.test.ts  (e os demais da seção 14)
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Detecção do SetupVibe 1 | HOME da pessoa | zshrc, tmux, bloco da Omarchy, `ssh_copy_id`, Portainer, Windows e a edição antiga | uma por execução |
| Arquivo `.local` | `~/.zshrc.local` ou `~/.tmux.conf.local` | modo 0600 quando recebe linhas movidas, com a nota da data | um por arquivo convertido |
| Duplicata | id `go`, `rbenv`, `npm-global` ou `nodesource` | removida só com confirmação | várias por máquina |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Arquivo do shell | do SetupVibe 1 | `migrate` ou o passo de conversão | bloco do SetupVibe 2 | linhas pessoais no `.local` |
| Portainer | contêiner do SetupVibe 1 | auto | stack do SetupVibe 2 | dados copiados só para pasta vazia |

#### Migração e retenção

- As cópias dos arquivos antigos ficam em `~/.setupvibe/backups/`; os dados antigos do Portainer não são apagados.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o CLI, a tool do MCP e os arquivos do shell; o aviso na Home da TUI fica na spec 0007.

#### Stack e convenções de interface

- Não aplicável nesta spec: nenhuma tela é criada ou alterada.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe <edição> migrate` diretamente ou recebe a conversão pelo `auto`.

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

- CLI: `migrate [--remove-legacy <ids>] [--dry-run]`.
- MCP: tool `migrate`, com `confirm` e `remove_legacy`.
- `ssh_copy_id` como atalho de `ssh copy-id`.

#### APIs externas utilizadas

- `docker` para a troca do Portainer.

#### Documentação das APIs consultadas

- `shared/docs/migration.md` e `shared/legacy/v1.ts`.

#### Eventos e outros contratos

- `data` do migrate: `{ v1, moved, removeLegacy, keptLegacy }`.

### 11. Estratégia TDD

- **Unidade**: detecção, linhas acrescentadas, máscara, conversão, atalho, remoção das duplicatas e troca do Portainer.
- **Integração/contrato**: `migrate` pelo command num HOME temporário e a tool do MCP.
- **E2E**: o contêiner Debian 13 sobre uma pegada do SetupVibe 1 (dev.15) não foi repetido nesta conversão.
- **Verificação manual**: nenhuma nesta conversão; a da dev.15 numa máquina real está no `CHANGELOG.md`.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/legacy.test.ts` e `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/legacy.test.ts shared/tests/commands.test.ts -t "a clean machine has no SetupVibe 1\|nothing to migrate on a clean home"`: 2 pass, 0 fail | T013 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/legacy.test.ts` e `shared/tests/maintenance.test.ts` | Não observado (retroativo) | `bun test shared/tests/legacy.test.ts shared/tests/maintenance.test.ts -t "the desktop files, ssh_copy_id and Portainer are found\|the server zshrc, the Omarchy block and the Windows state choose the edition\|SetupVibe 1 leftovers are reported"`: 3 pass, 0 fail | T013 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/legacy.test.ts` | Não observado (retroativo) | `bun test shared/tests/legacy.test.ts -t "files already migrated, and an older tmux\.conf, are told apart\|the ssh_copy_id shortcut of SetupVibe 2 is not taken"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-004 | AC-004 | `shared/tests/legacy.test.ts` e `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/legacy.test.ts shared/tests/commands.test.ts -t "only the lines the person added move, and secrets are masked in the plan\|a SetupVibe 1 home gets a plan with the moved lines"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/legacy.test.ts` | Não observado (retroativo) | `bun test shared/tests/legacy.test.ts -t "migrate backs up, moves the personal lines and writes the shortcut\|the ssh_copy_id shortcut passes the SetupVibe 1 options"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/legacy.test.ts` e `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/legacy.test.ts shared/tests/mcp-tools.test.ts -t "--remove-legacy accepts the known ids or all\|Linuxbrew is never removed by SetupVibe\|a real migrate needs confirm: true"`: 3 pass, 0 fail | T013 |
| US-003, FR-003, NFR-001, AC-007 | AC-007 | `shared/tests/legacy.test.ts` | Não observado (retroativo) | `bun test shared/tests/legacy.test.ts -t "the Omarchy block is removed and the rest of \.bashrc stays"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts -t "without a portainer container, nothing is touched\|the SetupVibe 2 container is kept\|the SetupVibe 1 container is replaced and its data copied"`: 3 pass, 0 fail | T013 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/auto.test.ts -t "data already in the new folder is never overwritten"`: 1 pass, 0 fail | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade e integração | `shared/tests/legacy.test.ts`, `shared/tests/commands.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/legacy.test.ts`, `shared/tests/maintenance.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Unidade | `shared/tests/legacy.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-004 | Unidade e integração | `shared/tests/legacy.test.ts`, `shared/tests/commands.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-005 | Unidade | `shared/tests/legacy.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Unidade | `shared/tests/legacy.test.ts`, `shared/tests/mcp-tools.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-007 | Unidade | `shared/tests/legacy.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/auto.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/auto.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0012` (antes com `--allow-draft`) e `specsfy gate findings 0012`
- **Achados**: nenhum erro; US 3, FR 3, NFR 1, AC 9, DEC 3; cada US, FR e NFR com três AC ou mais; 0 findings.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0012` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 16 de 16 IDs cobertos. As 9 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0012`, `specsfy gate acceptance 0012`, `specsfy gate evidence 0012 --delivery` e `specsfy verify --spec 0012`
- **Achados**:
  - `gate trace`: aprovado, 16 de 16 IDs cobertos em 5 arquivos de teste, com 19 linhas de marcador `// SPECSFY: SPEC-0012 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T013): `bun test shared/tests/auto.test.ts shared/tests/commands.test.ts shared/tests/legacy.test.ts shared/tests/maintenance.test.ts shared/tests/mcp-tools.test.ts`. A primeira execução, com `HOME` no `/tmp` (tmpfs com 3,2 GB livres), deu 128 pass, 3 fail: os casos que chamam `auto` ou `security apply` pararam no preflight de disco (`DISK_SPACE`, exit 14, que pede 10 GB livres na pasta pessoal), sem relação com o código da spec. Repetida com `HOME` e `TMPDIR` no disco: 131 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0012`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.15`, `v2.0.0-dev.17` e `v2.0.0-dev.27`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/legacy.test.ts e shared/tests/commands.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "a clean machine has no SetupVibe 1", "nothing to migrate on a clean home".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/legacy.test.ts e shared/tests/maintenance.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the desktop files, ssh_copy_id and Portainer are found", "the server zshrc, the Omarchy block and the Windows state choose the edition", "SetupVibe 1 leftovers are reported".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/legacy.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "files already migrated, and an older tmux.conf, are told apart", "the ssh_copy_id shortcut of SetupVibe 2 is not taken".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/legacy.test.ts e shared/tests/commands.test.ts — Refs: AC-004, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "only the lines the person added move, and secrets are masked in the plan", "a SetupVibe 1 home gets a plan with the moved lines".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/legacy.test.ts — Refs: AC-005, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "migrate backs up, moves the personal lines and writes the shortcut", "the ssh_copy_id shortcut passes the SetupVibe 1 options".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/legacy.test.ts e shared/tests/mcp-tools.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "--remove-legacy accepts the known ids or all", "Linuxbrew is never removed by SetupVibe", "a real migrate needs confirm: true".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T007 [TEST] [TDD] [US-003] Registrar o caso de AC-007 em shared/tests/legacy.test.ts — Refs: AC-007, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "the Omarchy block is removed and the rest of .bashrc stays".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/auto.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "without a portainer container, nothing is touched", "the SetupVibe 2 container is kept", "the SetupVibe 1 container is replaced and its data copied".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T009 [TEST] [TDD] [US-003] Registrar o caso de AC-009 em shared/tests/auto.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "data already in the new folder is never overwritten".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

#### Fase 2 — US-001 Ver que a máquina tem o SetupVibe 1 (P1)

**Objetivo**: detecção do SetupVibe 1.
**Teste independente**: `bun test shared/tests/legacy.test.ts -t "detection"`.

- [x] T010 [CODE] [US-001] Implementar a detecção do SetupVibe 1 em shared/legacy/v1.ts e shared/ops/maintenance.ts — Refs: US-001, FR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.15`.
  - [x] **EXECUTE**: Código existente: `detectV1`, `detectV1Here`, `isV1Zshrc`, `isV1Tmux`, `similarity`, `v2EditionOf` e `legacyFindings`.
  - [x] **VERIFY**: Commands da linha AC-001 da seção 11: 2 pass, 0 fail; linha AC-002 da seção 11: 3 pass, 0 fail; linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","AC-001","AC-002","AC-003"],"files":["shared/legacy/v1.ts","shared/ops/maintenance.ts"],"commands":[{"run":"bun test shared/tests/legacy.test.ts shared/tests/commands.test.ts -t \"a clean machine has no SetupVibe 1|nothing to migrate on a clean home\"","exit":0},{"run":"bun test shared/tests/legacy.test.ts shared/tests/maintenance.test.ts -t \"the desktop files, ssh_copy_id and Portainer are found|the server zshrc, the Omarchy block and the Windows state choose the edition|SetupVibe 1 leftovers are reported\"","exit":0},{"run":"bun test shared/tests/legacy.test.ts -t \"files already migrated, and an older tmux\\.conf, are told apart|the ssh_copy_id shortcut of SetupVibe 2 is not taken\"","exit":0},{"run":"HOME=/tmp/claude-1001/s/411161753136/scratchpad/svhome bun run linux/src/main.ts linux migrate --dry-run","exit":0}]} -->

**Checkpoint**: `migrate --dry-run` num HOME limpo não tem nada a migrar.

#### Fase 3 — US-002 Migrar sem perder linhas pessoais (P1)

**Objetivo**: command `migrate`.
**Teste independente**: `bun test shared/tests/legacy.test.ts -t "migration"`.

- [x] T011 [CODE] [US-002] Implementar o migrate em shared/legacy/v1.ts, shared/commands/migrate.ts e shared/legacy/ssh_copy_id.sh — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006 e o código entregue em `v2.0.0-dev.15` e `v2.0.0-dev.17`.
  - [x] **EXECUTE**: Código existente: `addedLines`, `maskSecretLine`, `movedBlock`, `migrateSteps`, `legacyRemoveStep`, `LEGACY_IDS`, `parseRemoveLegacy` e `migrateCommand`.
  - [x] **VERIFY**: Commands da linha AC-004 da seção 11: 2 pass, 0 fail; linha AC-005 da seção 11: 2 pass, 0 fail; linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/legacy/v1.ts","shared/commands/migrate.ts","shared/legacy/ssh_copy_id.sh"],"commands":[{"run":"bun test shared/tests/legacy.test.ts shared/tests/commands.test.ts -t \"only the lines the person added move, and secrets are masked in the plan|a SetupVibe 1 home gets a plan with the moved lines\"","exit":0},{"run":"bun test shared/tests/legacy.test.ts -t \"migrate backs up, moves the personal lines and writes the shortcut|the ssh_copy_id shortcut passes the SetupVibe 1 options\"","exit":0},{"run":"bun test shared/tests/legacy.test.ts shared/tests/mcp-tools.test.ts -t \"--remove-legacy accepts the known ids or all|Linuxbrew is never removed by SetupVibe|a real migrate needs confirm: true\"","exit":0}]} -->

**Checkpoint**: um alias pessoal vai para `~/.zshrc.local` com modo 0600.

#### Fase 4 — US-003 Bloco da Omarchy e Portainer antigos (P2)

**Objetivo**: bloco da Omarchy, Portainer, scripts de `legacy/` e `install-server.sh`.
**Teste independente**: `bun test shared/tests/auto.test.ts -t "Portainer"`.

- [x] T012 [CODE] [US-003] Implementar a troca do bloco da Omarchy e do Portainer em shared/legacy/v1.ts, shared/auto/plan.ts, install-server.sh e legacy/desktop.sh — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009 e o código entregue em `v2.0.0-dev.15` e `v2.0.0-dev.27`.
  - [x] **EXECUTE**: Código existente: `withoutOmarchyBlock`, `PORTAINER_TAKEOVER`, a conversão antes de `shellSteps` em `autoPlan`, os avisos em `legacy/` e `install-server.sh`.
  - [x] **VERIFY**: Commands da linha AC-007 da seção 11: 1 pass, 0 fail; linha AC-008 da seção 11: 3 pass, 0 fail; linha AC-009 da seção 11: 1 pass, 0 fail; os três scripts de `legacy/` têm o aviso e `sh -n install-server.sh` sai com 0.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/legacy/v1.ts","shared/auto/plan.ts","install-server.sh","legacy/desktop.sh"],"commands":[{"run":"bun test shared/tests/legacy.test.ts -t \"the Omarchy block is removed and the rest of \\.bashrc stays\"","exit":0},{"run":"bun test shared/tests/auto.test.ts -t \"without a portainer container, nothing is touched|the SetupVibe 2 container is kept|the SetupVibe 1 container is replaced and its data copied\"","exit":0},{"run":"bun test shared/tests/auto.test.ts -t \"data already in the new folder is never overwritten\"","exit":0},{"run":"for f in legacy/desktop.sh legacy/server.sh legacy/omarchy.sh; do grep -q 'SetupVibe 1 is legacy' $f || exit 1; done; sh -n install-server.sh","exit":0}]} -->

**Checkpoint**: o contêiner antigo do Portainer é trocado e a pasta nova com dados fica intacta.

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/legacy.test.ts, shared/tests/commands.test.ts, shared/tests/maintenance.test.ts, shared/tests/mcp-tools.test.ts e shared/tests/auto.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/legacy.test.ts shared/tests/commands.test.ts shared/tests/maintenance.test.ts shared/tests/mcp-tools.test.ts shared/tests/auto.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010–T012 → T013.
- Tarefas paralelas: T001 a T009 são independentes; T010 a T012 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, que detectam e migram sem perder linhas.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; `sh` para o caso da troca do Portainer.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0012 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- Os casos de `auto` em `shared/tests/auto.test.ts` medem o espaço livre do HOME (mínimo de 10 GB) → com um HOME num tmpfs pequeno saem com exit code 14 (`DISK_SPACE`); a regressão desta spec rodou com o HOME real da máquina.
- A ligação de `migrateSteps` no plano do `auto` e no `shell apply` não tem teste próprio → uma mudança nessa ordem passaria sem falha; ver DEC-003.
- Os casos de `shared/tests/commands.test.ts`, `shared/tests/maintenance.test.ts`, `shared/tests/mcp-tools.test.ts` e `shared/tests/auto.test.ts` também servem a outras specs → os marcadores dessas linhas precisam do prefixo da spec.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do código e dos testes, sem RED inventado; a alternativa de copiar o texto antigo deixaria a spec falsa onde o código mudou.
- **DEC-002**: descrever as edições atuais com `migrate` (`remote`, `macos`, `windows`, `linux` e `server`) no lugar de Desktop, Server e Remote; as specs 0023 e 0026 mudaram a lista.
- **DEC-003**: registrar a conversão no `auto` e no `shell apply` como requisito sem cenário próprio: o código existe (`shared/auto/plan.ts`, `shared/commands/shell.ts`), mas nenhum teste de hoje a exercita, e esta conversão não cria teste.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:18:02.749Z: 1 → 4. Retroativo: detecção do SetupVibe 1, migrate com linhas pessoais e segredos mascarados, bloco da Omarchy e Portainer; 9 cenários conferidos em testes existentes.
