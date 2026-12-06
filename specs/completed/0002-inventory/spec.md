# Especificação integrada: Inventário com versões fixadas

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0002 |
| Slug | 0002-inventory |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-06T19:09:41.398Z |
| Effort rationale | Retroativo: inventário de três edições com schema, list, perfis e scripts de manutenção; 12 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. A entrega é o inventário em JSON, o command `list`, scripts de manutenção e resources do MCP; a tela do inventário pertence à spec 0007. |
| Spec retroativa | Sim. Converte `specs/0002-inventory.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe 1 instalava a versão mais recente de cada ferramenta no dia da execução, com a lista espalhada pelos scripts. Duas máquinas preparadas em dias diferentes ficavam diferentes, e mudar uma versão significava editar código de shell.

#### Resultado desejado

Cada edição tem um inventário em JSON, validado por schema e por testes, com a versão fixada, o método por sistema, as dependências e os perfis de cada item. O command `list` mostra o inventário com o status de cada item na máquina, e scripts próprios procuram versões novas, conferem as fontes e geram o SBOM.

#### Métricas de sucesso

- `setupvibe <edição> list --json` devolve `{ system, items[] }` com um status por item.
- Os testes de `shared/tests/inventory.test.ts` e `shared/tests/inventory-ops.test.ts` passam com 0 falhas.
- `bun run inventory:bump` e `bun run inventory:health` rodam sobre o mesmo modelo de `shared/inventory.ts`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0002 entregou → inventário com schema, command `list`, status `other`, `inventory:bump`, `inventory:health`, SBOM, perfil `essencial` com as ferramentas de ebook e os resources `setupvibe://inventory` e `setupvibe://selection`; entregue em `v2.0.0-dev.2`, `dev.4`, `dev.13`, `dev.14` e `dev.32` (`CHANGELOG.md`).
- **R-002**: onde ficam os inventários hoje → `linux/inventory.json`, `server/inventory.json` e `omarchy/inventory.json`. O `desktop/inventory.json` citado na spec antiga virou `linux/inventory.json` quando a spec 0026 trocou a edição `desktop` pela `linux`.
- **R-003**: onde o SBOM é testado → no caso `CycloneDX components for both editions` de `shared/tests/remaining.test.ts`, que esta spec divide com a spec 0006 (release); a conversão deixa o SBOM como evidência da spec 0006 e mantém aqui os scripts de bump e de health.

#### Fontes e contexto consultados

- `specs/0002-inventory.md`, `CHANGELOG.md`, `CLISPEC.md` e `V2.md`.
- Código: `shared/inventory.ts`, `shared/inventory.schema.json`, `shared/commands/inventory.ts`, `shared/ops/other-manager.ts`, `shared/mcp/tools.ts`, `scripts/inventory-bump.ts`, `scripts/inventory-health.ts`, `scripts/sbom.ts`.
- Testes: `shared/tests/inventory.test.ts`, `shared/tests/inventory-ops.test.ts`, `shared/tests/remaining.test.ts`, `shared/tests/commands.test.ts`, `shared/tests/mcp-tools.test.ts`.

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

- Modelo do inventário, JSON Schema e inventários por edição.
- Command `list` com `--category` e `--check`, e os status por item, incluindo `other`.
- Perfis, com o `essencial` igual à seleção padrão de cada edição.
- `inventory:bump`, `inventory:health` e o workflow diário `.github/workflows/v2-health.yml`.
- Resources `setupvibe://inventory` e `setupvibe://selection`.

#### Fora de escopo

- Instalação, remoção, atualização e conferência dos itens (spec 0005).
- Release, assinatura e SBOM publicado com a release (spec 0006).
- Tela do inventário na TUI (spec 0007) e tools do MCP (spec 0008).

#### Atores

- **Pessoa usuária**: consulta o que a edição instala e o status de cada item.
- **Mantenedor**: muda versões no JSON e roda os scripts de bump e health.
- **Script ou agente**: lê `list --json` e os resources do MCP.

### 4. Princípios e restrições do projeto

- **PR-001**: o inventário é a única fonte do que cada edição instala; o código não traz versão fixa fora dele (`V2.md`).
- **PR-002**: toda versão é fixada e verificável: série, mínima, commit ou checksum (`CLISPEC.md`).
- **PR-003**: um único executável entrega CLI, TUI e MCP sobre o mesmo modelo (`CLISPEC.md`).

### 5. Histórias de usuário

#### US-001 — Ter um inventário oficial e verificável por edição (P1)

Como mantenedor, quero um inventário por edição validado por schema e por testes, com versões fixadas, métodos por sistema e dependências, para que duas máquinas preparadas no mesmo dia fiquem iguais.

**Por que P1**: todas as outras specs instalam a partir desse arquivo.
**Teste independente**: `bun test shared/tests/inventory.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Ver o inventário com o status de cada item (P1)

Como pessoa usuária, quero `setupvibe <edição> list` com o status de cada item na máquina, para saber o que já está instalado, o que falta e o que não roda no meu sistema.

**Por que P1**: é a primeira leitura antes de instalar qualquer item.
**Teste independente**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/inventory.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Escolher itens por perfil (P2)

Como pessoa usuária, quero perfis que reúnem itens, com o `essencial` igual ao padrão da edição, para instalar um conjunto conhecido sem listar item por item.

**Por que P2**: o `auto` e o `install` partem dos perfis.
**Teste independente**: `bun test shared/tests/inventory.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Manter as versões e as fontes do inventário (P2)

Como mantenedor, quero scripts que procuram versões novas, atualizam checksums e conferem as fontes, e resources do MCP que expõem o inventário, para que uma atualização de versão seja uma mudança revisável num arquivo.

**Por que P2**: mantém o inventário vivo sem edição manual de cada checksum.
**Teste independente**: `bun test shared/tests/remaining.test.ts shared/tests/mcp-tools.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Inventário de cada edição passa no schema

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Inventário por edição

  Scenario: estrutura do arquivo
    Given os inventários das edições
    When os testes leem cada arquivo
    Then o cabeçalho bate com a edição, os ids são únicos, os campos são conhecidos e categorias, requisitos e repositórios existem sem ciclo
```

#### AC-002 — Versões fixadas e checksums verificáveis

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Inventário por edição

  Scenario: versões e checksums
    Given os itens com versão, checksum e impressão digital
    When os testes conferem os formatos
    Then toda versão fixada é verificável, os checksums e fingerprints são bem formados e um item comum a duas edições fixa a mesma versão
```

#### AC-003 — Método por sistema ou motivo de indisponibilidade

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Inventário por edição

  Scenario: item sem método no sistema
    Given um item e os sistemas suportados pela edição
    When o SetupVibe resolve a entrada de instalação
    Then todo item resolve uma entrada por sistema, a entrada não suportada explica o motivo e variáveis inválidas na entrada são recusadas
```

#### AC-004 — list devolve os itens com status

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Command list

  Scenario: listar e filtrar
    Given uma máquina simulada com estado
    When a pessoa chama list e list --category
    Then recebe todos os itens com status e o filtro mostra só a categoria pedida
```

#### AC-005 — Status por sistema, seleção e headless

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Command list

  Scenario: status do item
    Given o sistema, a seleção gravada e a sessão headless
    When o SetupVibe calcula o status
    Then o item aparece como instalado, desatualizado, disponível, gui ou indisponível conforme o caso
```

#### AC-006 — Inventário embutido na documentação

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Command list

  Scenario: docs inventory
    Given o tópico inventory da documentação embutida
    When a pessoa chama docs inventory nos dois idiomas
    Then cada item aparece uma vez, em português e em inglês
```

#### AC-007 — Perfis apontam para itens existentes

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Perfis

  Scenario: resolução dos perfis
    Given os perfis de cada edição
    When os testes resolvem cada perfil
    Then todo perfil aponta para itens existentes e o essencial é igual à seleção padrão
```

#### AC-008 — Regras de cada edição

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Perfis

  Scenario: padrões por edição
    Given as edições de desenvolvimento e server
    When os testes conferem os padrões
    Then server roda só em Debian e Ubuntu, não tem item gráfico e aplica segurança, e a base de desenvolvimento traz Node, PHP, Python e o perfil remoto
```

#### AC-009 — Requisitos do padrão e serviços marcados

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-009
Feature: Perfis

  Scenario: item padrão com requisito ou porta
    Given os itens padrão e os que abrem portas
    When os testes conferem requisitos e flags
    Then cada requisito é instalado pelo init ou já vem selecionado e todo item que abre porta é marcado como serviço
```

#### AC-010 — Bump de versões do mise

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Manutenção do inventário

  Scenario: versão nova de item do mise
    Given itens exatos e de série do mise
    When o inventory:bump procura versões
    Then consulta só os itens exatos, mantém as séries e atualiza a expectativa da conferência
```

#### AC-011 — Bump de arquivos de release com checksums

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Manutenção do inventário

  Scenario: versão nova de arquivo de release
    Given um item instalado por arquivo de release
    When o inventory:bump encontra versão nova
    Then o repositório e a URL vêm das entradas e todos os checksums de todos os sistemas são trocados
```

#### AC-012 — Health das fontes e resources do MCP

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Manutenção do inventário

  Scenario: fontes e leitura por agentes
    Given repositórios por distribuição e o servidor MCP
    When o inventory:health monta as URLs e um agente lê os resources
    Then as URLs saem por distribuição e setupvibe://inventory e setupvibe://selection devolvem JSON
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve manter um inventário por edição em `linux/inventory.json`, `server/inventory.json` e `omarchy/inventory.json`, validado por `shared/inventory.schema.json` e carregado por `shared/inventory.ts`, com versão fixada, método por sistema, requisitos, repositórios e flags de cada item.
- **FR-002**: O command `list` deve mostrar o inventário por categoria com id, versão fixada e status (`installed`, `outdated`, `failed`, `available`, `gui`, `system`, `init`, `unavailable` e `other`), com `--category` e `--check`, `data` `{ system, items[] }` e exit codes 2 e 11; `docs inventory` imprime o inventário embutido.
- **FR-003**: O sistema deve oferecer perfis que reúnem itens, com o `essencial` igual à seleção padrão de cada edição e as regras de edição (server sem item gráfico, com segurança e só em Debian e Ubuntu).
- **FR-004**: O sistema deve oferecer `inventory:bump` (`--write`, `--pr`), que atualiza versões e checksums, `inventory:health`, que confere chaves, arquivos e instaladores, e os resources `setupvibe://inventory` e `setupvibe://selection`.

#### Não funcionais

- **NFR-001**: Toda versão do inventário é verificável: série, mínima, commit ou checksum e fingerprint bem formados, e nenhuma entrada fica sem método ou sem motivo. **Verificação**: `bun test shared/tests/inventory.test.ts`.

#### Erros e casos-limite

- Item sem entrada no sistema → status `unavailable` com o motivo da entrada não suportada.
- Ferramenta achada fora das pastas do mise → status `other` com o caminho.
- Categoria desconhecida ou option inválida → exit code 2; sistema fora da lista → exit code 11.
- Variável de ambiente fora do padrão numa entrada → recusada pelo schema e pelo código.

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

- `shared/inventory.ts` e `shared/inventory.schema.json`: modelo, schema e resolução do método por sistema.
- `linux/`, `server/` e `omarchy/inventory.json`: os inventários editados à mão.
- `shared/commands/inventory.ts`: command `list` e o cálculo do status, com `shared/ops/other-manager.ts`.
- `scripts/inventory-bump.ts`, `scripts/inventory-health.ts` e `.github/workflows/v2-health.yml`.
- `shared/mcp/tools.ts`: resources `setupvibe://inventory` e `setupvibe://selection`.

#### Migrations

- Não aplicável: não há banco nem mudança de arquivo de estado nesta spec.

#### Models

- Interfaces `Inventory`, `Item`, `InstallEntry`, `Repository` e `Profile` de `shared/inventory.ts`, validadas por `shared/inventory.schema.json`.

#### Controllers e casos de uso

- Objeto `Command` do `list` em `shared/commands/inventory.ts`; resources do MCP em `shared/mcp/tools.ts`.

#### Views e experiência

- Saída em texto por categoria e em JSON no envelope `{ ok, command, data }`.

#### Queries e repositórios

- Leitura do inventário embutido, de `selection.json` e dos caminhos do mise e do sistema para o status `other`.

#### Jobs e processamento assíncrono

- O workflow diário `.github/workflows/v2-health.yml` roda o `inventory:health`; não há processo de fundo no binário.

#### Estrutura de arquivos

```text
specs/completed/0002-inventory/
  spec.md
shared/
  inventory.ts  inventory.schema.json  commands/inventory.ts  ops/other-manager.ts  mcp/tools.ts
linux/inventory.json  server/inventory.json  omarchy/inventory.json
scripts/inventory-bump.ts  scripts/inventory-health.ts
shared/tests/inventory.test.ts  shared/tests/inventory-ops.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Item do inventário | `id` único na edição | versão fixada, política, método por sistema, requisitos, flags | pertence a categorias e perfis |
| Perfil | nome do perfil | lista de itens | `essencial` igual à seleção padrão |
| Seleção da máquina | `selection.json` | itens escolhidos com a versão instalada | um por edição |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Item na máquina | available | instalação com sucesso | installed | versão igual à fixada |
| Item na máquina | installed | versão fixada muda no inventário | outdated | selection guarda a versão antiga |

#### Migração e retenção

- Não aplicável: a spec não muda o formato de arquivo de estado.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não. A entrega é o inventário em JSON, o command `list`, scripts de manutenção e resources do MCP; a tela do inventário pertence à spec 0007.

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

- CLI: `list [--category <id>] [--check] [--json]`, `docs inventory`, `--skill inventory`; exit codes 2 e 11.
- MCP: resources `setupvibe://inventory` e `setupvibe://selection`.
- Scripts: `bun run inventory:bump [--write] [--pr]` e `bun run inventory:health`.

#### APIs externas utilizadas

- APIs de release e índices consultados pelo `inventory:bump` e pelo `inventory:health` (GitHub, repositórios APT e instaladores), só nos scripts de manutenção.

#### Documentação das APIs consultadas

- `scripts/inventory-bump.ts`, `scripts/inventory-health.ts` e `shared/inventory.schema.json`.

#### Eventos e outros contratos

- JSON Schema `shared/inventory.schema.json` do inventário.

### 11. Estratégia TDD

- **Unidade**: schema, versões, perfis, regras de edição, status e scripts de manutenção.
- **Integração/contrato**: `list` em contexto simulado e resources do MCP.
- **BDD/aceite**: os cenários AC-001 a AC-012 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- - **E2E**: não aplicável nesta spec; o `inventory:health` contra as fontes reais roda no workflow diário.
- - **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/inventory.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts -t "header matches the edition\|item ids are unique\|items only use known fields, methods and policies\|categories, requirements and repositories exist\|requirements have no cycles"`: 15 pass, 0 fail | T017 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/inventory.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts -t "pinned versions are verifiable\|checksums and fingerprints are well formed\|mise entries name a tool\|items shared by both editions pin the same version"`: 10 pass, 0 fail | T017 |
| US-001, FR-001, NFR-001, AC-003 | AC-003 | `shared/tests/inventory.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts -t "orders keys from specific to general\|every item resolves an install entry on every supported system\|unsupported entries explain why, and items are installable somewhere\|accepts upper-case names with string values and refuses the rest"`: 8 pass, 0 fail | T017 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts -t "list --json returns every item with a status\|list shows every category and filters by one"`: 2 pass, 0 fail | T017 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/inventory-ops.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory-ops.test.ts -t "per system, selection and headless"`: 1 pass, 0 fail | T017 |
| US-002, FR-002, AC-006 | AC-006 | `shared/tests/inventory.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts -t "every item appears once, in both languages"`: 1 pass, 0 fail | T017 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/inventory.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts -t "profiles reference existing items and resolve\|the essencial profile matches the default selection"`: 6 pass, 0 fail | T017 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/inventory.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts -t "server runs only on Debian and Ubuntu\|server has no GUI items\|server applies the security module by default\|the development base has the remoto profile built on essencial\|the development base defaults include Node, PHP and Python"`: 5 pass, 0 fail | T017 |
| US-003, FR-003, NFR-001, AC-009 | AC-009 | `shared/tests/inventory.test.ts` | Não observado (retroativo) | `bun test shared/tests/inventory.test.ts -t "requirements of default items are installed by init or selected by default\|items that open ports are flagged as services"`: 6 pass, 0 fail | T017 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "queries exact mise items, keeping series lines\|a new version updates the check expectation"`: 2 pass, 0 fail | T017 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/remaining.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts -t "the repository and URL templates come from the archive entries\|a new version replaces every checksum on every system"`: 2 pass, 0 fail | T017 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/remaining.test.ts`, `shared/tests/mcp-tools.test.ts` | Não observado (retroativo) | `bun test shared/tests/remaining.test.ts shared/tests/mcp-tools.test.ts -t "repository URLs are filled per distribution\|logs lists the runs and refuses an unknown one; the resources return JSON"`: 2 pass, 0 fail | T017 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/inventory.test.ts` | Passed: 15 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Unidade | `shared/tests/inventory.test.ts` | Passed: 10 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-003 | Unidade | `shared/tests/inventory.test.ts` | Passed: 8 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Command | `shared/tests/inventory-ops.test.ts`, `shared/tests/commands.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Unidade | `shared/tests/inventory-ops.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-002 | AC-006 | Unidade | `shared/tests/inventory.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade | `shared/tests/inventory.test.ts` | Passed: 6 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/inventory.test.ts` | Passed: 5 pass, 0 fail (2026-12-06) |
| FR-003, NFR-001 | AC-009 | Unidade | `shared/tests/inventory.test.ts` | Passed: 6 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Unidade | `shared/tests/remaining.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | Unidade | `shared/tests/remaining.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Unidade e integração | `shared/tests/remaining.test.ts`, `shared/tests/mcp-tools.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0002` (antes com `--allow-draft`) e `specsfy gate findings 0002`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 12, DEC 3; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0002` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 17 tarefas, 12 TDD, 4 CODE, 1 regressão; 21 de 21 IDs cobertos. As 12 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0002`, `specsfy gate acceptance 0002`, `specsfy gate evidence 0002 --delivery` e `specsfy verify --spec 0002`
- **Achados**:
  - `gate trace`: aprovado, 21 de 21 IDs cobertos em 5 arquivos de teste, com 32 linhas de marcador `// SPECSFY: SPEC-0002 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 12 de 12 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T013 a T016 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T017): `bun test shared/tests/commands.test.ts shared/tests/inventory-ops.test.ts shared/tests/inventory.test.ts shared/tests/mcp-tools.test.ts shared/tests/remaining.test.ts`: 136 pass, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0002`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.2`, `dev.4`, `dev.13`, `dev.14` e `dev.32`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/inventory.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "header matches the edition", "item ids are unique", "items only use known fields, methods and policies", "categories, requirements and repositories exist", "requirements have no cycles".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 15 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/inventory.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "pinned versions are verifiable", "checksums and fingerprints are well formed", "mise entries name a tool", "items shared by both editions pin the same version".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 10 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/inventory.test.ts — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "orders keys from specific to general", "every item resolves an install entry on every supported system", "unsupported entries explain why, and items are installable somewhere", "accepts upper-case names with string values and refuses the rest".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 8 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/inventory-ops.test.ts e shared/tests/commands.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "list --json returns every item with a status", "list shows every category and filters by one".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/inventory-ops.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "per system, selection and headless".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/inventory.test.ts — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "every item appears once, in both languages".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/inventory.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "profiles reference existing items and resolve", "the essencial profile matches the default selection".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 6 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/inventory.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "server runs only on Debian and Ubuntu", "server has no GUI items", "server applies the security module by default", "the development base has the remoto profile built on essencial", "the development base defaults include Node, PHP and Python".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 5 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/inventory.test.ts — Refs: AC-009, US-003, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "requirements of default items are installed by init or selected by default", "items that open ports are flagged as services".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 6 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T010 [TEST] [TDD] [US-004] Registrar os casos de AC-010 em shared/tests/remaining.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "queries exact mise items, keeping series lines", "a new version updates the check expectation".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/remaining.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the repository and URL templates come from the archive entries", "a new version replaces every checksum on every system".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/remaining.test.ts e shared/tests/mcp-tools.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "repository URLs are filled per distribution", "logs lists the runs and refuses an unknown one; the resources return JSON".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

#### Fase 2 — US-001 Ter um inventário oficial e verificável por edição (P1)

**Objetivo**: inventário válido por edição.
**Teste independente**: `bun test shared/tests/inventory.test.ts`: 53 pass, 0 fail.

- [x] T013 [CODE] [US-001] Implementar o modelo em shared/inventory.ts, o schema em shared/inventory.schema.json e os inventários em linux/inventory.json e server/inventory.json — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002, T003 e o código entregue.
  - [x] **EXECUTE**: Código existente: `loadInventory`, `installKeysFor`, a resolução da entrada por sistema e os três inventários.
  - [x] **VERIFY**: `bun test shared/tests/inventory.test.ts`: 53 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/inventory.ts","shared/inventory.schema.json","linux/inventory.json","server/inventory.json","omarchy/inventory.json"],"commands":[{"run":"bun test shared/tests/inventory.test.ts","exit":0}]} -->

**Checkpoint**: os três inventários passam no schema e nos testes.

#### Fase 3 — US-002 Ver o inventário com o status de cada item (P1)

**Objetivo**: command `list` com status.
**Teste independente**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/inventory.test.ts`: 99 pass, 0 fail.

- [x] T014 [CODE] [US-002] Implementar o command list em shared/commands/inventory.ts e o status other em shared/ops/other-manager.ts — Refs: US-002, FR-002, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005, T006 e o código entregue.
  - [x] **EXECUTE**: Código existente: o command `list`, `statusWithOrigin` e `otherManagerPath`.
  - [x] **VERIFY**: `bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/inventory.test.ts`: 99 pass, 0 fail; `HOME=/tmp/claude-1001/s/324436834796/scratchpad/retro-a/svhome bun run linux/src/main.ts linux list --json`: exit 0.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-002","AC-004","AC-005","AC-006"],"files":["shared/commands/inventory.ts","shared/ops/other-manager.ts"],"commands":[{"run":"bun test shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/inventory.test.ts","exit":0},{"run":"HOME=/tmp/claude-1001/s/324436834796/scratchpad/retro-a/svhome bun run linux/src/main.ts linux list --json","exit":0}]} -->

**Checkpoint**: `setupvibe linux list --json` devolve os itens com status.

#### Fase 4 — US-003 Escolher itens por perfil (P2)

**Objetivo**: perfis com o `essencial` igual ao padrão.
**Teste independente**: `bun test shared/tests/inventory.test.ts`: 53 pass, 0 fail.

- [x] T015 [CODE] [US-003] Implementar os perfis e as regras de edição em shared/inventory.ts e server/inventory.json — Refs: US-003, FR-003, NFR-001, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008, T009 e o código entregue.
  - [x] **EXECUTE**: Código existente: os perfis de cada inventário e a resolução de perfis.
  - [x] **VERIFY**: `bun test shared/tests/inventory.test.ts`: 53 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-003","FR-003","NFR-001","AC-007","AC-008","AC-009"],"files":["shared/inventory.ts","server/inventory.json","linux/inventory.json"],"commands":[{"run":"bun test shared/tests/inventory.test.ts","exit":0}]} -->

**Checkpoint**: o perfil `essencial` resolve a seleção padrão.

#### Fase 5 — US-004 Manter as versões e as fontes do inventário (P2)

**Objetivo**: manutenção do inventário.
**Teste independente**: `bun test shared/tests/remaining.test.ts shared/tests/mcp-tools.test.ts`: 37 pass, 0 fail.

- [x] T016 [CODE] [US-004] Implementar o bump em scripts/inventory-bump.ts, o health em scripts/inventory-health.ts e os resources em shared/mcp/tools.ts — Refs: US-004, FR-004, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011, T012 e o código entregue.
  - [x] **EXECUTE**: Código existente: o bump de mise e de arquivos, o health por distribuição e os resources do MCP.
  - [x] **VERIFY**: `bun test shared/tests/remaining.test.ts shared/tests/mcp-tools.test.ts`: 37 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: saída de terminal sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-004","FR-004","AC-010","AC-011","AC-012"],"files":["scripts/inventory-bump.ts","scripts/inventory-health.ts","shared/mcp/tools.ts",".github/workflows/v2-health.yml"],"commands":[{"run":"bun test shared/tests/remaining.test.ts shared/tests/mcp-tools.test.ts","exit":0}]} -->

**Checkpoint**: o bump troca versão e checksums num inventário de teste.

#### Fase final — Qualidade

- [x] T017 [TEST] Executar a regressão de shared/tests/inventory.test.ts, shared/tests/inventory-ops.test.ts, shared/tests/commands.test.ts, shared/tests/remaining.test.ts, shared/tests/mcp-tools.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T013, T014, T015, T016
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/inventory.test.ts shared/tests/inventory-ops.test.ts shared/tests/commands.test.ts shared/tests/remaining.test.ts shared/tests/mcp-tools.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013–T016 → T017.
- Tarefas paralelas: T001 a T012 são independentes; T013 a T016 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, que dão o inventário e a leitura dele.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior; acesso de rede só para os scripts `inventory:bump` e `inventory:health`.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0002 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- O caso `logs lists the runs and refuses an unknown one; the resources return JSON` também prova a tool `logs` da spec 0008 → o arquivo `shared/tests/mcp-tools.test.ts` recebe marcadores das duas specs; os IDs `AC-NNN` se repetem entre specs e precisam do prefixo `SPEC-0002` na linha.
- O `inventory:health` contra as fontes reais não roda no `bun test` → a prova dele é o workflow diário, registrada no `CHANGELOG.md` da dev.13 e não repetida nesta conversão.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto antigo
  deixaria a spec falsa onde o código mudou depois.
- **DEC-002**: descrever os inventários pelos caminhos atuais (`linux/inventory.json`) — a spec 0026 trocou a edição `desktop` pela `linux`; o `desktop/inventory.json` da spec antiga não existe mais.
- **DEC-003**: deixar o SBOM como evidência da spec 0006 — o mesmo caso de teste provaria as duas specs e a release é o lugar dele.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:09:41.398Z: 1 → 4. Retroativo: inventário de três edições com schema, list, perfis e scripts de manutenção; 12 cenários conferidos em testes existentes.
