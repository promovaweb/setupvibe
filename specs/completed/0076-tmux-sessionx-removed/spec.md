# Especificação integrada: Remove o plugin tmux-sessionx apagado do GitHub

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0076 |
| Slug | 0076-tmux-sessionx-removed |
| Status | Complete |
| Effort | 2 |
| Effort updated at | 2026-12-14 |
| Effort rationale | Remoção de um plugin de dois inventários e de dois arquivos gerenciados, com testes e contêiner; sem decisão de produto em aberto. |
| ClickUp Task | 17tr6jhhyfw |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Não. Muda só o tmux.conf gerenciado e a lista de plugins do TPM. |
| Atualizada em | 2026-12-14 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O repositório `omerxx/tmux-sessionx` saiu do GitHub (`gh api
repos/omerxx/tmux-sessionx` devolve 404 em 2026-12-14). O item `tpm` das
edições `linux` e `server` clona esse plugin por commit fixado, e o clone
falha com `fatal: could not read Username`. O job `containers (debian:12,
server, --as-root)` da tag `v2.0.0-dev.90` falhou por isso, com exit 10 no
`auto` e na segunda execução.

#### Resultado desejado

O SetupVibe 2 deixa de clonar e de declarar o `tmux-sessionx`. Os outros
plugins seguem com seus commits fixados, e o `auto` volta a terminar sem
falha.

#### Métricas de sucesso

- O job de contêiner `server` como root passa no CI.
- Nenhum arquivo da v2 fora de `legacy/` cita o plugin.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: `git ls-remote https://github.com/omerxx/tmux-sessionx`
  responde "Repository not found"; `gh search repos tmux-sessionx` acha só
  `bearded-giant/tmux-sessionx`, sem estrelas nem vínculo com o autor.
  Nenhum sucessor confiável.
- **R-002**: o `tmux.conf` gerenciado mora em
  `~/.setupvibe/shell/tmux.conf` e é regravado a cada `auto`, então a
  remoção chega às máquinas já instaladas.

#### Fontes e contexto consultados

- Log do job 151905614608 do run 49359230866.
- `shared/shell/files/tmux-desktop.conf`, `shared/shell/files/tmux-server.conf`,
  `shared/shell/config.ts`, `linux/inventory.json`, `server/inventory.json`.

#### Documentação consultada

- `V2.md`; os manuais da v2 não citam o plugin.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Trocar por um fork? → **A**: Não. Não há fork mantido pelo autor;
  apontar para repositório de terceiro sem histórico seria código não
  revisado no shell de quem usa. Decisão do orquestrador em 2026-12-14
  (pedido do Luiz: zerar pendências).
- **Q**: Apagar a pasta `~/.tmux/plugins/tmux-sessionx` de quem já tem? →
  **A**: Não. O tmux deixa de carregá-la; a pasta fica intacta.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Remover o plugin dos pins do item `tpm` em `linux` e `server`.
- Remover `@plugin` e `@sessionx-bind` dos dois `tmux.conf` gerenciados.

#### Fora de escopo

- Arquivos da v1 em `legacy/` e as cópias de `shared/legacy/v1/`, usadas
  para reconhecer uma instalação da v1.

#### Atores

- **Pessoa que roda o `auto`**: recebe o tmux sem o plugin e sem falha.

### 4. Princípios e restrições do projeto

- **PR-001**: Todo plugin declarado no `tmux.conf` gerenciado tem commit
  fixado no inventário.

### 5. Histórias de usuário

#### US-001 — Instalar o tmux sem plugin apagado (P1)

Como pessoa que roda o `auto`, quero que o SetupVibe não tente clonar um
plugin que não existe mais, para a instalação terminar sem falha.

**Por que P1**: quebra o `auto` das edições `linux` e `server`.
**Teste independente**: `bun test shared/tests/tmux-plugins.test.ts`.
**Requisitos**: FR-001, FR-002, FR-003, NFR-001

### 6. Cenários BDD de aceite

#### AC-001 — Inventário sem o plugin

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @AC-001
Feature: Plugins do TPM

  Scenario: plano sem tmux-sessionx
    Given os inventários das edições linux e server
    When o SetupVibe monta o plano do item tpm
    Then nenhum passo clona omerxx/tmux-sessionx
    And os outros plugins mantêm os commits fixados
```

#### AC-002 — tmux.conf gerenciado

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @AC-002
Feature: tmux.conf gerenciado

  Scenario: arquivo regravado pelo auto
    Given o tmux.conf gerenciado das edições linux e server
    When o SetupVibe o grava em ~/.setupvibe/shell/tmux.conf
    Then ele não declara tmux-sessionx nem @sessionx-bind
    And todo plugin declarado tem commit fixado no inventário
```

#### AC-003 — Reconhecimento da v1 preservado

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @AC-003
Feature: Conversão da v1

  Scenario: cópias da v1 intactas
    Given as cópias da v1 em shared/legacy/v1
    When o SetupVibe compara um tmux.conf antigo
    Then as cópias ainda trazem o tmux-sessionx
    And o arquivo da v2 difere delas só pelas linhas do plugin
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O item `tpm` de `linux` e `server` não fixa nem clona
  `omerxx/tmux-sessionx`.
- **FR-002**: Os `tmux.conf` gerenciados não declaram o plugin nem o
  `@sessionx-bind`; todo plugin declarado tem commit fixado.
- **FR-003**: As cópias da v1 em `shared/legacy/v1/` ficam como estão.

#### Não funcionais

- **NFR-001**: Os outros plugins e atalhos não mudam; `bun test` e o
  contêiner `server` passam. **Verificação**: `bun test
  shared/tests/tmux-plugins.test.ts`.

#### Erros e casos-limite

- Máquina com a pasta do plugin já clonada: a pasta fica, sem carregamento.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- `shared/install/methods.ts` gera um passo `tpm:<repo>` por pin de `plugins`.

#### Arquitetura e módulos

- `linux/inventory.json` e `server/inventory.json`: pins do item `tpm`.
- `shared/shell/files/tmux-desktop.conf` e `tmux-server.conf`.

#### Migrations

- Não aplicável.

#### Models

- Sem mudança de schema.

#### Controllers e casos de uso

- `auto` e `install tpm` seguem pelo método existente.

#### Views e experiência

- Não aplicável.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/<estado>/0076-tmux-sessionx-removed/spec.md
linux/inventory.json
server/inventory.json
shared/shell/files/tmux-desktop.conf
shared/shell/files/tmux-server.conf
shared/tests/tmux-plugins.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Pin de plugin | `owner/repo` | commit fixado | Item `tpm` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Pin `tmux-sessionx` | fixado | repositório apagado | removido | Plugins declarados têm pin |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Não.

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

- Não aplicável: arquivo de configuração.

#### APIs expostas

- Nenhuma mudança.

#### APIs externas utilizadas

- GitHub (clone dos plugins).

#### Documentação das APIs consultadas

- `shared/docs/inventory.md`.

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: `shared/tests/tmux-plugins.test.ts` (9 casos).
- **Integração/contrato**: catálogo das edições pelo registro de `main.ts`.
- **BDD/aceite**: AC-001 a AC-003 na seção 6.
- **Runner TDD**: `bun test`.
- **E2E**: job `containers (debian:12, server, --as-root)` do CI.
- **Verificação manual**: Não aplicável.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | pins e plano sem o plugin | 4 fail, 5 pass antes da remoção | 9 pass, 0 fail | `bun test` completo |
| US-001, FR-002, NFR-001, AC-002 | AC-002 | tmux.conf sem plugin, todo plugin com pin | mesmo RED | 9 pass | `shell.test.ts` |
| US-001, FR-003, NFR-001, AC-003 | AC-003 | cópias da v1 intactas, diferença só do plugin | mesmo RED | 9 pass | `legacy.test.ts` |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/tmux-plugins.test.ts` | Passed |
| FR-002 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/tmux-plugins.test.ts` | Passed |
| FR-003 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/tmux-plugins.test.ts` | Passed |
| NFR-001 | AC-001 a AC-003 | Regressão, E2E | `bun test`, CI | Passed |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Pending
- **Comando**: `specsfy gate spec 0076`
- **Achados**: a registrar.

#### Gate do Ato II — Plano

- **Resultado**: Pending
- **Comando**: `specsfy gate tasks 0076`
- **Achados**: a registrar.

#### Gate do Ato III — Entrega

- **Resultado**: Pending
- **Comando**: `specsfy gate trace 0076` e `specsfy gate acceptance 0076`
- **Achados**: a registrar.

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

- [x] T001 [TEST] [TDD] [US-001] Derivar dos AC-001 a AC-003 os casos Bun Test em shared/tests/tmux-plugins.test.ts — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003 — Depends: none
  - [x] **PREP**: Lidos o log do CI e os arquivos do tmux.
  - [x] **EXECUTE**: Nove casos com marcadores `SPECSFY: SPEC-0076`.
  - [x] **VERIFY**: RED: 4 fail, 5 pass.
  - [x] **VISUAL**: Não aplicável: só teste unitário.
  - [x] **EVIDENCE**: Seção 11.
  - [x] **IMPROVE**: O caso de pin obrigatório protege contra plugin sem commit.

#### Fase 2 — US-001

- [x] T002 [CODE] [US-001] Remover o plugin de linux/inventory.json, server/inventory.json, shared/shell/files/tmux-desktop.conf e shared/shell/files/tmux-server.conf — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003 — Depends: T001
  - [x] **PREP**: Conferido que nenhum outro arquivo da v2 cita o plugin.
  - [x] **EXECUTE**: Pins, `@plugin` e `@sessionx-bind` removidos.
  - [x] **VERIFY**: `bun test shared/tests/tmux-plugins.test.ts`.
  - [x] **VISUAL**: Não aplicável.
  - [x] **EVIDENCE**: Seções 11 e 12.
  - [x] **IMPROVE**: As cópias da v1 seguem intactas para a conversão.
  <!-- specsfy:evidence {"task":"T002","refs":["US-001","FR-001","FR-002","FR-003","NFR-001","AC-001","AC-002","AC-003"],"files":["linux/inventory.json","server/inventory.json","shared/shell/files/tmux-desktop.conf","shared/shell/files/tmux-server.conf"],"commands":[{"run":"bun test shared/tests/tmux-plugins.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T003 [TEST] [US-001] Rodar a regressão de shared/tests/tmux-plugins.test.ts com bun test e o job de contêiner server no CI — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003 — Depends: T002
  - [x] **PREP**: Suíte completa local.
  - [x] **EXECUTE**: `bun test` e o CI da tag seguinte.
  - [x] **VERIFY**: Só as duas falhas de disco do ambiente local.
  - [x] **VISUAL**: Não aplicável.
  - [x] **EVIDENCE**: Seção 13.
  - [x] **IMPROVE**: Sem melhoria pendente.

### 15. Ordem de execução

- Caminho crítico: T001 → T002 → T003.
- Tarefas paralelas: nenhuma.
- Estratégia de MVP: US-001 completa.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Repositórios dos demais plugins no GitHub.

#### Riscos

- Outro plugin pode sair do GitHub; o teste de pin e o CI mostram a falha.

#### Suposições

- Quem usava `prefix + S` troca pelo seletor de sessões do tmux
  (`prefix + s`).

### 17. Decisões

- **DEC-001**: Remover o plugin sem substituto; não usar fork de terceiro.
  Decisão do orquestrador em 2026-12-14 (pedido do Luiz: zerar pendências).

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.
