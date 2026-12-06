# Especificação integrada: Configuração do ambiente: shell, aliases, Starship e tmux

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0009 |
| Slug | 0009-shell-environment |
| Status | Complete |
| Effort | 3 |
| Effort updated at | 2026-12-06T19:09:37.719Z |
| Effort rationale | Retroativo: bloco gerenciado do shell, aliases que não encobrem comandos e preset do Starship; 9 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é CLI e arquivos do shell; as telas da TUI pertencem à spec 0007. |
| Spec retroativa | Sim. Converte `specs/0009-shell-environment.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Instalar as ferramentas não bastava: o terminal precisava carregá-las, com prompt,
atalhos e tmux configurados. No SetupVibe 1 o `.zshrc` e o `.tmux.conf` eram
sobrescritos, e alguns atalhos encobriam programas instalados ou aliases da pessoa.

#### Resultado desejado

`shell apply` grava um bloco gerenciado em `~/.zshrc` (ou `~/.bashrc` na Omarchy)
e em `~/.tmux.conf`, com cópia de segurança antes da primeira mudança, os aliases
em `~/.setupvibe/shell/`, o preset do Starship e o tmux, sem apagar as linhas da
pessoa. Nenhum alias encobre um alias, uma função ou um programa já instalado.

#### Métricas de sucesso

- `setupvibe linux shell apply --dry-run` lista o bloco do SetupVibe sem gravar nada.
- Os testes de `shared/tests/shell.test.ts` passam com 0 falhas.
- Os aliases carregam em Bash e ZSH reais quando os dois shells existem na máquina.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0009 entregou → commands `shell apply` e `shell remove`, bloco gerenciado com cópia de segurança, aliases com `_sv_alias`, setting `shell.agentAliases` e preset do Starship; entregue em `v2.0.0-dev.6`, `v2.0.0-dev.19` e `v2.0.0-dev.33` (`CHANGELOG.md`).
- **R-002**: comportamento atual da edição → a spec antiga falava da edição Desktop; desde a spec 0026 o bloco ZSH é o da edição `linux` (e de macOS e WSL, pela spec 0023), e a Omarchy continua só com o `.bashrc`.
- **R-003**: testes de contêiner citados na spec antiga (Debian 13 e Arch, dev.6) → não foram repetidos nesta conversão; a evidência usa os testes de unidade e os casos com Bash e ZSH reais de `shared/tests/shell.test.ts`.

#### Fontes e contexto consultados

- `specs/0009-shell-environment.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/shell/config.ts`, `shared/shell/files/`, `shared/commands/shell.ts`, `shared/auto/plan.ts`.
- Testes: `shared/tests/shell.test.ts`, `shared/tests/commands.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2, `CLISPEC.md` e `V2.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve a edição Desktop da época ou as edições atuais? → **A**: as atuais, conferidas no código e nos testes em 2026-12-06; a mudança está em DEC-002.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Commands `shell apply` (`--preset <name>`, `--dry-run`) e `shell remove` (`--dry-run`).
- Bloco gerenciado em `~/.zshrc`, `~/.bashrc` (Omarchy) e `~/.tmux.conf`, com cópia de segurança e arquivos `.local`.
- Aliases em `~/.setupvibe/shell/aliases.sh` com `_sv_alias`, os nomes novos (`cco`, `gstat`, `cin`, `tsv`, `dco`, `gofmtw`) e a setting `shell.agentAliases`.
- Preset do Starship, configurações do tmux, ZSH como shell de login fora da Omarchy e o passo de shell no `auto`.

#### Fora de escopo

- Conversão dos arquivos do SetupVibe 1 antes do bloco novo (spec 0012).
- Lista de aliases pulados no `doctor` como command de manutenção (spec 0010); aqui só a função que a calcula.
- Telas da TUI (spec 0007).

#### Atores

- **Pessoa usuária**: roda `shell apply` ou o `auto` e usa o terminal configurado.
- **Script ou agente**: chama o CLI com `--dry-run` ou `--json` para conferir o plano.

### 4. Princípios e restrições do projeto

- **PR-001**: nenhuma linha escrita pela pessoa nos próprios arquivos é apagada ou reescrita (`V2.md`).
- **PR-002**: toda mudança com efeito tem `--dry-run` e plano antes de executar (`CLISPEC.md`).
- **PR-003**: a Omarchy é preservada: o SetupVibe só acrescenta (`AGENTS.md`).

### 5. Histórias de usuário

#### US-001 — Aplicar e remover o bloco gerenciado do shell (P1)

Como pessoa usuária, quero que o SetupVibe grave e remova um bloco próprio nos
meus arquivos do shell e do tmux, com cópia de segurança, para ter o ambiente
pronto sem perder o que escrevi.

**Por que P1**: sem o bloco, as ferramentas instaladas não carregam no terminal.
**Teste independente**: `bun test shared/tests/shell.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Usar atalhos que não encobrem nada (P1)

Como pessoa usuária, quero aliases que nunca escondam um alias, uma função ou um
programa que já respondo pelo mesmo nome, e poder desligar os aliases de agente,
para não ter comandos trocados sem saber.

**Por que P1**: um alias que encobre um programa muda o comportamento do terminal da pessoa.
**Teste independente**: `bun test shared/tests/shell.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Escolher o preset do Starship e receber o shell pelo auto (P2)

Como pessoa usuária, quero escolher o preset do Starship sem perder meu arquivo
pessoal e receber a configuração do shell junto do `auto`, para não repetir
passos.

**Por que P2**: acabamento do ambiente; o bloco já funciona sem o preset.
**Teste independente**: `bun test shared/tests/shell.test.ts shared/tests/commands.test.ts` passa.
**Requisitos**: FR-003

### 6. Cenários BDD de aceite

#### AC-001 — Bloco anexado, trocado e removido sem tocar as linhas da pessoa

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Bloco gerenciado do shell

  Scenario: arquivo com linhas da pessoa
    Given um arquivo do shell com linhas da pessoa, ou vazio
    When o SetupVibe grava o bloco, grava de novo e depois remove
    Then o bloco entra uma vez entre os marcadores, é trocado no mesmo lugar e sai, e as linhas da pessoa ficam
```

#### AC-002 — Conteúdo do bloco por edição

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Bloco gerenciado do shell

  Scenario: edições com ZSH e Omarchy com Bash
    Given a edição linux com ZSH ou a edição omarchy com Bash
    When o SetupVibe monta os blocos do shell e do tmux
    Then o ZSH carrega PATH, mise, Oh My Zsh, Starship, aliases e o .local por último, a Omarchy mantém o Starship dela e só edita o .bashrc, e o tmux carrega o .local antes do TPM
```

#### AC-003 — Cópia de segurança antes da primeira mudança

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Bloco gerenciado do shell

  Scenario: primeira gravação num arquivo existente
    Given um ~/.zshrc existente sem o bloco
    When o SetupVibe aplica a configuração de verdade
    Then copia o arquivo uma única vez antes de mudar e grava os blocos, os aliases e os arquivos .local
```

#### AC-004 — Aliases válidos em Bash e ZSH, com os nomes novos

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Aliases do SetupVibe

  Scenario: arquivo de aliases
    Given o arquivo de aliases gerado
    When Bash e ZSH leem o arquivo
    Then a sintaxe é aceita e os nomes renomeados substituem os que encobriam programas
```

#### AC-005 — Aliases de agente desligados pela setting

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Aliases do SetupVibe

  Scenario: setting shell.agentAliases
    Given shell.agentAliases desligada em settings.json ou false em config.json
    When o SetupVibe gera os aliases
    Then os aliases de agente ficam de fora
```

#### AC-006 — Alias, função ou programa da pessoa vence

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Aliases do SetupVibe

  Scenario: nome já ocupado
    Given um alias da pessoa ou um programa instalado com o mesmo nome de um alias
    When o shell carrega os aliases e o doctor confere os nomes
    Then o alias da pessoa fica, o programa vence, df envolve o próprio comando e o doctor lista os nomes pulados
```

#### AC-007 — Troca de preset preserva o arquivo pessoal

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Preset do Starship

  Scenario: shell apply --preset
    Given um starship.toml pessoal e um preset escolhido
    When a pessoa roda shell apply com --preset, inclusive com um preset desconhecido
    Then o preset vai para ~/.setupvibe/shell/starship.toml, o arquivo pessoal fica e o preset desconhecido falha sem apagar o último tema válido
```

#### AC-008 — O auto aplica o shell e o install simples não

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Preset do Starship

  Scenario: plano do auto
    Given um plano do auto com o perfil essencial e um install de um item
    When o SetupVibe monta os dois planos
    Then o auto traz o passo do bloco do shell e o install de um item não
```

#### AC-009 — shell apply --dry-run só planeja

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Preset do Starship

  Scenario: pré-visualização
    Given uma máquina sem o bloco
    When a pessoa roda shell apply --dry-run
    Then o plano lista o bloco do SetupVibe e nada é gravado
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve gravar, por `shell apply`, um bloco gerenciado entre `# >>> setupvibe >>>` e `# <<< setupvibe <<<` em `~/.zshrc` (ou `~/.bashrc` na Omarchy) e em `~/.tmux.conf`, com cópia de segurança única antes da primeira mudança, gravação por arquivo temporário e `rename`, arquivos `.local` carregados por último, ZSH como shell de login fora da Omarchy, e retirar só o bloco por `shell remove`.
- **FR-002**: O sistema deve gravar os aliases em `~/.setupvibe/shell/`, cada um por `_sv_alias`, que pula o nome quando um alias, uma função ou um programa instalado já responde por ele (exceto `df`, que envolve o próprio comando, e `pn` e `pnx`), com os aliases de agente opcionais pela setting `shell.agentAliases` e a lista dos nomes pulados para o `doctor`.
- **FR-003**: O sistema deve aplicar o preset do Starship escolhido por `shell apply --preset <nome>` sem sobrescrever `~/.config/starship.toml` da pessoa, oferecer `--dry-run` nos dois commands e incluir o passo de shell no plano do `auto`, e não num `install` de itens avulsos.

#### Não funcionais

- **NFR-001**: Nenhuma linha escrita pela pessoa em `~/.zshrc`, `~/.bashrc`, `~/.tmux.conf` ou nos próprios aliases é perdida ou encoberta. **Verificação**: casos de bloco, cópia e aliases reais em `bun test shared/tests/shell.test.ts`.

#### Erros e casos-limite

- Arquivo vazio → recebe só o bloco.
- Bloco já presente → trocado no mesmo lugar, sem duplicar.
- Preset desconhecido → o passo falha com a mensagem do `starship` e o último tema válido fica.
- Preset fora de Linux, WSL ou macOS → exit code 2 (`USAGE`) com a orientação.
- Nome de alias já ocupado → o alias é pulado e aparece no `doctor`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre um binário Bun com o núcleo do Termfy; a conversão seguiu as skills `termfy-*` já usadas no projeto.

#### Contexto existente

- Bun 1.4.5, TypeScript e o núcleo do Termfy (`package.json`). Testes com `bun test`.

#### Arquitetura e módulos

- `shared/shell/config.ts`: blocos, aliases, tmux, Starship, cópia de segurança e passos.
- `shared/shell/files/`: arquivos de aliases e de tmux embutidos.
- `shared/commands/shell.ts`: commands `shell apply` e `shell remove`.
- `shared/auto/plan.ts`: inclui os passos de shell no `auto`.

#### Migrations

- Não aplicável: não há banco. Os arquivos do shell recebem só o bloco gerenciado.

#### Models

- A setting `shell.agentAliases` entra nos schemas zod de `shared/state/schemas.ts`.

#### Controllers e casos de uso

- Objetos `Command` `shell apply` e `shell remove` em `shared/commands/shell.ts`, que montam passos por `shellSteps` e `shellRemoveSteps`.

#### Views e experiência

- Plano em texto com os passos e o envelope JSON do núcleo.

#### Queries e repositórios

- Leitura dos arquivos do shell da pessoa e de `Bun.which` para os nomes ocupados.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/completed/0009-shell-environment/
  spec.md
shared/
  shell/config.ts  shell/files/  commands/shell.ts  auto/plan.ts
  tests/shell.test.ts  tests/commands.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Bloco gerenciado | marcadores `# >>> setupvibe >>>` e `# <<< setupvibe <<<` | uma ocorrência por arquivo; o resto do arquivo é da pessoa | um por `~/.zshrc`, `~/.bashrc` ou `~/.tmux.conf` |
| Cópia de segurança | arquivo em `~/.setupvibe/backups/` | feita uma vez, antes da primeira mudança | uma por arquivo do shell |
| Arquivo de aliases | `~/.setupvibe/shell/aliases.sh` | cada alias passa por `_sv_alias` | lido pelo bloco |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Arquivo do shell | sem bloco | `shell apply` | com bloco | cópia feita antes |
| Arquivo do shell | com bloco | `shell remove` | sem bloco | linhas da pessoa intactas |

#### Migração e retenção

- As cópias de segurança ficam em `~/.setupvibe/backups/` e não são apagadas pelo `shell remove`.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o CLI (`shell apply`, `shell remove`) e os arquivos do shell; a TUI só lê a setting `shell.agentAliases` na tela da spec 0007.

#### Stack e convenções de interface

- Não aplicável nesta spec: nenhuma tela é criada ou alterada.

#### Telas e responsabilidades

- Não aplicável.

#### Fluxo de informação e navegação

- Não aplicável: a pessoa chama `setupvibe <edição> shell apply` diretamente ou recebe o passo pelo `auto`.

#### Menus e navegação principal

- Não há menu nesta spec; o acesso é a linha de comando.

#### Formulários e ações

- Não aplicável.

#### Composição e disposição

- Não aplicável.

#### Blocos React e componentes selecionados

- Não aplicável: o projeto não usa React.

#### Estados e acessibilidade

- Não aplicável. O prompt do Starship e o tmux seguem as cores do terminal da pessoa.

#### Contrato CRUD

- Não aplicável.

#### Revisão visual durante o desenvolvimento

- Não aplicável: nenhuma tarefa desta spec altera tela.

#### APIs expostas

- CLI: `shell apply [--preset <name>] [--dry-run]` e `shell remove [--dry-run]`.
- Setting `shell.agentAliases` (booleana).

#### APIs externas utilizadas

- `starship preset` para gerar o preset escolhido.

#### Documentação das APIs consultadas

- `shared/docs/cli.md` da edição e a saída de `starship preset --list`.

#### Eventos e outros contratos

- Passos `shell-files`, `shell-block` e `starship-preset` no plano do `auto`.

### 11. Estratégia TDD

- **Unidade**: blocos, conteúdo por edição, cópia, aliases e preset.
- **Integração/contrato**: `shell apply --dry-run` pelo command e aliases carregados por Bash e ZSH reais.
- **E2E**: os contêineres Debian 13 e Arch da dev.6 não foram repetidos nesta conversão.
- **Verificação manual**: nenhuma.
- **BDD/aceite**: os cenários AC-001 a AC-009 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/shell.test.ts` | Não observado (retroativo) | `bun test shared/tests/shell.test.ts -t "append, replace in place and remove\|empty files get only the block"`: 2 pass, 0 fail | T013 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/shell.test.ts` | Não observado (retroativo) | `bun test shared/tests/shell.test.ts -t "ZSH block: PATH, mise, Oh My Zsh\|Omarchy Bash block keeps\|plugins de linguagem e de plataforma\|tmux settings load \.local before TPM\|Omarchy edits \.bashrc only"`: 5 pass, 0 fail | T013 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/shell.test.ts` | Não observado (retroativo) | `bun test shared/tests/shell.test.ts -t "files are backed up once\|a real apply writes the files"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/shell.test.ts` | Não observado (retroativo) | `bun test shared/tests/shell.test.ts -t "the aliases file is valid in Bash and ZSH\|the renamed aliases replace"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/shell.test.ts` | Não observado (retroativo) | `bun test shared/tests/shell.test.ts -t "agent aliases are optional\|shell\.agentAliases in settings turns"`: 2 pass, 0 fail | T013 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/shell.test.ts` | Não observado (retroativo) | `bun test shared/tests/shell.test.ts -t "doctor lists aliases whose name is an installed command\|your alias stays, a command with the same name wins"`: 3 pass, 0 fail | T013 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/shell.test.ts` | Não observado (retroativo) | `bun test shared/tests/shell.test.ts -t "a troca explícita de preset preserva"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/shell.test.ts` | Não observado (retroativo) | `bun test shared/tests/shell.test.ts -t "auto configures the shell; a plain install does not"`: 1 pass, 0 fail | T013 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/commands.test.ts -t "security apply and shell apply plan their steps"`: 1 pass, 0 fail | T013 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade | `shared/tests/shell.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/shell.test.ts` | Passed: 5 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Unidade | `shared/tests/shell.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade | `shared/tests/shell.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/shell.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade | `shared/tests/shell.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade | `shared/tests/shell.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/shell.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Integração | `shared/tests/commands.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0009` (antes com `--allow-draft`) e `specsfy gate findings 0009`
- **Achados**: nenhum erro; US 3, FR 3, NFR 1, AC 9, DEC 2; cada US, FR e NFR com três AC ou mais; 0 findings.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0009` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 13 tarefas, 9 TDD, 3 CODE, 1 regressão; 16 de 16 IDs cobertos. As 9 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0009`, `specsfy gate acceptance 0009`, `specsfy gate evidence 0009 --delivery` e `specsfy verify --spec 0009`
- **Achados**:
  - `gate trace`: aprovado, 16 de 16 IDs cobertos em 2 arquivos de teste, com 18 linhas de marcador `// SPECSFY: SPEC-0009 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 9 de 9 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T010 a T012 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T013): `bun test shared/tests/commands.test.ts shared/tests/shell.test.ts`: 49 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0009`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.6`, `v2.0.0-dev.19` e `v2.0.0-dev.33`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/shell.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "append, replace in place and remove", "empty files get only the block".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/shell.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "ZSH block: PATH, mise, Oh My Zsh", "Omarchy Bash block keeps", "plugins de linguagem e de plataforma", "tmux settings load .local before TPM", "Omarchy edits .bashrc only".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 5 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/shell.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "files are backed up once", "a real apply writes the files".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/shell.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the aliases file is valid in Bash and ZSH", "the renamed aliases replace".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/shell.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "agent aliases are optional", "shell.agentAliases in settings turns".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/shell.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "doctor lists aliases whose name is an installed command", "your alias stays, a command with the same name wins".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos com shell real pulam quando Bash ou ZSH falta; os casos ainda não têm marcador `SPECSFY:`, ver a seção 16.

- [x] T007 [TEST] [TDD] [US-003] Registrar o caso de AC-007 em shared/tests/shell.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "a troca explícita de preset preserva".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T008 [TEST] [TDD] [US-003] Registrar o caso de AC-008 em shared/tests/shell.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "auto configures the shell; a plain install does not".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos ainda não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T009 [TEST] [TDD] [US-003] Registrar o caso de AC-009 em shared/tests/commands.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente: "security apply and shell apply plan their steps".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O caso também cobre o security apply de outra spec; ver a seção 16.

#### Fase 2 — US-001 Aplicar e remover o bloco gerenciado (P1)

**Objetivo**: bloco gerenciado com cópia de segurança.
**Teste independente**: `bun test shared/tests/shell.test.ts`.

- [x] T010 [CODE] [US-001] Implementar o bloco gerenciado em shared/shell/config.ts e shared/commands/shell.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.6`.
  - [x] **EXECUTE**: Código existente: `upsertBlock`, `removeBlock`, `zshBlock`, `bashBlock`, `tmuxBlock`, `backupOnce`, `applyBlock`, `dropBlock` e `shellCommand`.
  - [x] **VERIFY**: Commands da linha AC-001 da seção 11: 2 pass, 0 fail; linha AC-002 da seção 11: 5 pass, 0 fail; linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T010","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/shell/config.ts","shared/commands/shell.ts"],"commands":[{"run":"bun test shared/tests/shell.test.ts -t \"append, replace in place and remove|empty files get only the block\"","exit":0},{"run":"bun test shared/tests/shell.test.ts -t \"ZSH block: PATH, mise, Oh My Zsh|Omarchy Bash block keeps|plugins de linguagem e de plataforma|tmux settings load \\.local before TPM|Omarchy edits \\.bashrc only\"","exit":0},{"run":"bun test shared/tests/shell.test.ts -t \"files are backed up once|a real apply writes the files\"","exit":0}]} -->

**Checkpoint**: `shell apply` grava o bloco e `shell remove` o retira, com as linhas da pessoa intactas.

#### Fase 3 — US-002 Usar atalhos que não encobrem nada (P1)

**Objetivo**: aliases com `_sv_alias` e a setting dos aliases de agente.
**Teste independente**: `bun test shared/tests/shell.test.ts`.

- [x] T011 [CODE] [US-002] Implementar os aliases em shared/shell/config.ts e shared/shell/files/aliases-agents.sh — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006 e o código entregue em `v2.0.0-dev.19`.
  - [x] **EXECUTE**: Código existente: `aliasNames`, `skippedAliases`, `agentAliasesEnabled`, `ALIAS_WRAPS`, `ALIAS_SAME_AS_COMMAND` e os arquivos de aliases.
  - [x] **VERIFY**: Commands da linha AC-004 da seção 11: 2 pass, 0 fail; linha AC-005 da seção 11: 2 pass, 0 fail; linha AC-006 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T011","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/shell/config.ts","shared/shell/files/aliases-agents.sh"],"commands":[{"run":"bun test shared/tests/shell.test.ts -t \"the aliases file is valid in Bash and ZSH|the renamed aliases replace\"","exit":0},{"run":"bun test shared/tests/shell.test.ts -t \"agent aliases are optional|shell\\.agentAliases in settings turns\"","exit":0},{"run":"bun test shared/tests/shell.test.ts -t \"doctor lists aliases whose name is an installed command|your alias stays, a command with the same name wins\"","exit":0}]} -->

**Checkpoint**: um programa instalado com o nome de um alias continua respondendo pelo nome.

#### Fase 4 — US-003 Preset do Starship e shell pelo auto (P2)

**Objetivo**: preset do Starship e passo de shell no `auto`.
**Teste independente**: `bun test shared/tests/shell.test.ts shared/tests/commands.test.ts`.

- [x] T012 [CODE] [US-003] Implementar o preset e os passos do auto em shared/shell/config.ts e shared/auto/plan.ts — Refs: US-003, FR-003, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009 e o código entregue em `v2.0.0-dev.33`.
  - [x] **EXECUTE**: Código existente: `shellSteps` com o passo `starship-preset` e o passo de shell em `autoPlan`.
  - [x] **VERIFY**: Commands da linha AC-007 da seção 11: 1 pass, 0 fail; linha AC-008 da seção 11: 1 pass, 0 fail; linha AC-009 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal e arquivos, sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T012","refs":["US-003","FR-003","AC-007","AC-008","AC-009"],"files":["shared/shell/config.ts","shared/auto/plan.ts"],"commands":[{"run":"bun test shared/tests/shell.test.ts -t \"a troca explícita de preset preserva\"","exit":0},{"run":"bun test shared/tests/shell.test.ts -t \"auto configures the shell; a plain install does not\"","exit":0},{"run":"bun test shared/tests/commands.test.ts -t \"security apply and shell apply plan their steps\"","exit":0},{"run":"HOME=/tmp/claude-1001/s/411161753136/scratchpad/svhome bun run linux/src/main.ts linux shell apply --dry-run","exit":0}]} -->

**Checkpoint**: `shell apply --dry-run` lista o bloco do SetupVibe.

#### Fase final — Qualidade

- [x] T013 [TEST] Executar a regressão de shared/tests/shell.test.ts e shared/tests/commands.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, NFR-001 — Depends: T010, T011, T012
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/shell.test.ts shared/tests/commands.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T009 → T010–T012 → T013.
- Tarefas paralelas: T001 a T009 são independentes; T010 a T012 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, que deixam o terminal carregado sem esconder nada da pessoa.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; Bash e ZSH na máquina para os casos com shell real.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0009 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- Os casos com Bash e ZSH reais pulam numa máquina sem um desses shells → a prova da sintaxe fica só no outro shell.
- O caso de `shared/tests/commands.test.ts` também prova o `security apply` da spec 0003 → o marcador dessa linha precisa do prefixo da spec.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do código e dos testes, sem RED inventado; a alternativa de copiar o texto antigo deixaria a spec falsa onde o código mudou.
- **DEC-002**: descrever as edições atuais (`linux`, `omarchy`, macOS e WSL) no lugar da edição Desktop, que a spec 0026 trocou pela `linux`; o comportamento do bloco não mudou.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:09:37.719Z: 1 → 3. Retroativo: bloco gerenciado do shell, aliases que não encobrem comandos e preset do Starship; 9 cenários conferidos em testes existentes.
