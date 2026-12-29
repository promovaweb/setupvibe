# Especificação integrada: Web com endereços limpos e páginas completas

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0111 |
| Slug | 0111-web-enderecos-sem-query |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-28 |
| Effort rationale | Muda o endereço de 35 telas em oito módulos e troca painéis laterais por páginas inteiras. |
| ClickUp Task | 17tr6jhn1ec |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (web) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A web guarda aba, filtro e item aberto em parâmetros do endereço, como
`?host=` e `?tab=`, e abre muitos detalhes num painel ao lado. O Luiz pediu
em 28/12/2026: "nunca usar query string ou parametros nas url, criar paginas
completas".

#### Resultado desejado

Cada lugar da web tem um caminho curto e legível e abre como página inteira.
Nenhum endereço de página leva parâmetro.

#### Métricas de sucesso

- Nenhum endereço de página com `?`, conferido por teste sobre o código.
- Voltar, recarregar e abrir o endereço direto levam à mesma tela.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura de `web/src` em 28/12/2026: 35 arquivos leem ou gravam parâmetros,
  pelo `useUrlState` ou direto da query string.

#### Fontes e contexto consultados

- `web/src/lib/url.ts`, `web/src/lib/location.ts`, `web/src/app/App.tsx` e
  `web/src/modules/`.

#### Documentação consultada

- History API (`history.state`), que guarda estado por entrada do histórico.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`.

#### Dúvidas respondidas

- Alcance: endereços de página da web (pedido do Luiz em 28/12/2026).

#### Dúvidas abertas

Nenhuma que impeça a entrega.

### 3. Escopo e atores

#### Incluído

- Todas as telas da web, o login e os textos que citam endereços.

#### Fora de escopo

- Endereços da API HTTP: são contrato de programa, com filtros em parâmetro,
  e não páginas.
- Mudança de comportamento das ações, da TUI, da CLI e do MCP: a TUI não tem
  endereço, e os dados e as ações continuam os mesmos.

#### Atores

- Operador: Luiz, pelo computador, tablet e celular.

### 4. Princípios e restrições do projeto

- PR-001: nenhum dado ou ação some ao trocar o painel pela página.
- PR-002: caminhos em inglês, em minúsculas, como os que já existem.
- PR-003: o navegador só guarda as chaves já liberadas; o estado da tela fica
  no histórico, sem segredo.
- PR-004: textos pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Endereços limpos (P1)

Como operador, quero endereços sem parâmetros, para ler, guardar e
compartilhar o caminho de uma tela.

**Por que P1**: é o pedido literal.
**Teste independente**: percorrer a web e não ver `?` na barra.
**Requisitos**: FR-001, FR-002, FR-003, NFR-001, NFR-002

#### US-002 — Páginas completas (P1)

Como operador, quero abrir um item em página inteira, para ter espaço no
celular e no tablet.

**Por que P1**: é a segunda metade do pedido.
**Teste independente**: abrir um disco do Proxmox pelo endereço direto.
**Requisitos**: FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002

### 6. Cenários BDD de aceite

#### AC-001 — Nenhum endereço com parâmetro

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Nenhum endereço com parâmetro

  Scenario: código
    Then nenhuma tela monta endereço de página com ? nem lê a query string

  Scenario: endereço antigo
    Then um endereço de página com ? abre a mesma página, sem o parâmetro na barra
```

#### AC-002 — Entrar volta para onde estava

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-002
Feature: Entrar volta para onde estava

  Scenario: sem sessão
    Then sem sessão, a pessoa vai para /login sem parâmetro e, ao entrar, volta para a página pedida

  Scenario: destino externo
    Then um destino fora da web é ignorado e leva ao Painel
```

#### AC-003 — Controle da tela fora do endereço

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: Controle da tela fora do endereço

  Scenario: busca e período
    Then busca, filtro e período mudam a tela sem mudar o endereço

  Scenario: voltar e recarregar
    Then voltar e recarregar trazem os mesmos controles
```

#### AC-004 — Inventário por caminho

**Cobre**: US-001, FR-002, FR-003, NFR-002

```gherkin
@US-001 @FR-002 @FR-003 @NFR-002 @AC-004
Feature: Inventário por caminho

  Scenario: listas
    Then cada aba e cada categoria do Inventário tem caminho próprio

  Scenario: voltar
    Then o detalhe de um item volta para a lista de onde a pessoa veio
```

#### AC-005 — Detalhes em página inteira nos módulos

**Cobre**: US-001, US-002, FR-002, FR-003, NFR-002

```gherkin
@US-001 @US-002 @FR-002 @FR-003 @NFR-002 @AC-005
Feature: Detalhes em página inteira nos módulos

  Scenario: páginas
    Then execução dos Logs, máquina virtual do QEMU, dispositivo e serviço do Tailscale e aba do Diagnóstico e de Usuários têm página ou caminho próprio

  Scenario: não existe
    Then um caminho de item que não existe explica e leva à lista
```

#### AC-006 — Docker por caminho

**Cobre**: US-002, FR-003, FR-004

```gherkin
@US-002 @FR-003 @FR-004 @AC-006
Feature: Docker por caminho

  Scenario: detalhe
    Then container, imagem, volume e rede abrem em página inteira

  Scenario: stack
    Then arquivo da stack e escolha do arquivo têm caminho próprio
```

#### AC-007 — Logs do container sem nome no endereço

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-007
Feature: Logs do container sem nome no endereço

  Scenario: nome
    Then o nome vem da leitura do Docker, inclusive ao abrir o endereço direto
```

#### AC-008 — Docker: estados da página

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-008
Feature: Docker: estados da página

  Scenario: estados
    Then carregando, erro e item removido têm texto e ação
```

#### AC-009 — Servidor Proxmox em página

**Cobre**: US-002, FR-003, FR-005

```gherkin
@US-002 @FR-003 @FR-005 @AC-009
Feature: Servidor Proxmox em página

  Scenario: servidor
    Then cada servidor tem página, com uma página por seção

  Scenario: item
    Then armazenamento, disco, rede, regra, tarefa, backup, conta e arquivo abrem em página inteira
```

#### AC-010 — Proxmox: nó e máquina

**Cobre**: US-002, FR-005, NFR-002

```gherkin
@US-002 @FR-005 @NFR-002 @AC-010
Feature: Proxmox: nó e máquina

  Scenario: abas
    Then cada aba do nó e da máquina tem caminho próprio
```

#### AC-011 — Proxmox: celular e estados

**Cobre**: US-002, FR-005, NFR-001

```gherkin
@US-002 @FR-005 @NFR-001 @AC-011
Feature: Proxmox: celular e estados

  Scenario: celular
    Then em 390 px a troca de seção continua à mão e nada rola para o lado
```

#### AC-012 — Projeto do Ansible por caminho

**Cobre**: US-002, FR-003, FR-006

```gherkin
@US-002 @FR-003 @FR-006 @AC-012
Feature: Projeto do Ansible por caminho

  Scenario: ambiente e aba
    Then o ambiente e a aba ficam no caminho

  Scenario: detalhe
    Then máquina e segredo abrem em página inteira, sem mostrar valor de segredo
```

#### AC-013 — Ansible: trocar de ambiente

**Cobre**: US-002, FR-006, NFR-002

```gherkin
@US-002 @FR-006 @NFR-002 @AC-013
Feature: Ansible: trocar de ambiente

  Scenario: troca
    Then trocar de ambiente mantém a aba
```

#### AC-014 — Ansible: ambiente ou item que não existe

**Cobre**: US-002, FR-006, NFR-001

```gherkin
@US-002 @FR-006 @NFR-001 @AC-014
Feature: Ansible: ambiente ou item que não existe

  Scenario: não existe
    Then a página explica e leva ao projeto
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Nenhuma página da web deve ter query string no endereço, nem no login.
- **FR-002**: Busca, filtro, ordenação e período devem ficar no estado do histórico do navegador, fora do endereço.
- **FR-003**: Todo lugar que a pessoa abre (lista, aba, seção, item) deve ter caminho próprio, e o detalhe de um item deve ser uma página inteira.
- **FR-004**: O módulo Docker deve ter página para cada recurso, para o arquivo da stack e para os logs.
- **FR-005**: O módulo Proxmox deve ter página para cada servidor, seção e item.
- **FR-006**: O módulo Ansible deve ter o ambiente, a aba e o item no caminho.

#### Não funcionais

- **NFR-001**: toda página nova tem carregando, vazio, erro e não encontrado, funciona em 390, 1024 e 1440 px e por teclado.
- **NFR-002**: voltar, recarregar e abrir o endereço direto levam à mesma tela, e o caminho nunca leva valor de segredo.

#### Erros e casos-limite

- Identificador com barra, dois-pontos ou espaço: codificado no caminho, e
  aberto direto sem erro.
- Item com o mesmo nome de uma página fixa: a página fixa tem um segmento
  próprio, para não haver conflito.
- Endereço antigo com parâmetro: abre a página do caminho, sem o parâmetro.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente por lote, com revisão do orquestrador.

#### Contexto existente

`useUrlState` concentra a maior parte dos usos, e as rotas ficam em
`MODULE_ROUTES`. Usuários, kits e nós do Proxmox já têm página própria e são
o modelo.

#### Arquitetura e módulos

- `web/src/lib/url.ts`: `useScreenState`, com a mesma forma de uso, gravando
  no `history.state` da entrada atual.
- `web/src/app/App.tsx`: rotas novas e a limpeza de endereço com parâmetro.

#### Migrations

Nenhuma.

#### Models

Nenhum.

#### Controllers e casos de uso

Nenhuma rota de API muda. O servidor já entrega a web em qualquer caminho.

#### Views e experiência

Mapa da seção 10.

#### Queries e repositórios

Nenhuma.

#### Jobs e processamento assíncrono

Nenhum.

#### Estrutura de arquivos

```text
web/src/lib/{url,location}.ts
web/src/app/{App,state}.tsx
web/src/modules/*/
web/tests/page-addresses*.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma entidade muda.

#### Estados e transições

O estado da tela acompanha a entrada do histórico: nasce vazio ao abrir uma
página e volta com a navegação.

#### Migração e retenção

Nenhuma.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a web inteira.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, wouter, componentes de
`web/src/components`).

#### Telas e responsabilidades

| Hoje | Passa a ser |
| --- | --- |
| `/login?next=` | `/login`, com o destino no histórico |
| `/inventory?status=` e `?category=` | `/inventory/list/:status` e `/inventory/category/:category` |
| `/users?tab=check` | `/users/check` |
| `/doctor?tab=` | `/doctor/:tab` |
| `/logs?run=` | `/logs/:run` |
| `/qemu?vm=` e `?tab=` | `/qemu/vms/:vm` e `/qemu/:tab` |
| `/tailscale/...?peer=` e `?service=` | `/tailscale/peers/:peer` e `/tailscale/services/:service` |
| `/docker/:view?row=` | `/docker/:view/:id` |
| `/docker/stacks/:name?tab=source` | `/docker/stacks/:name/source` |
| `/docker/stacks/fontes?stack=` | `/docker/stacks/:name/source/select` |
| `/docker/logs/:kind/:ref?name=` | `/docker/logs/:kind/:ref` |
| `/proxmox?conn=` | `/proxmox/:connection` |
| `/proxmox?conn=&storage=` e as outras seções | `/proxmox/:connection/:section/:item` |
| `/proxmox/:connection/node/:node?tab=` | `/proxmox/:connection/node/:node/:tab` |
| `/ansible/:project?env=&tab=` | `/ansible/:project/:environment/:tab` |
| `/ansible/:project?host=` e `?secret=` | `/ansible/:project/:environment/machines/:host` e `/secrets/:secret` |
| busca, filtro, ordenação e período | estado do histórico, fora do endereço |

#### Fluxo de informação e navegação

Lista → linha → página do item, com o caminho de volta no cabeçalho → voltar
devolve a lista com a busca e a posição.

#### Menus e navegação principal

- **Menu**: barra lateral — **Rótulo**: os atuais — **Destino**: os mesmos
  caminhos, sem parâmetro.

#### Formulários e ações

Nenhum formulário muda. As ações do painel lateral passam para a página do
item.

#### Composição e disposição

A página do item usa o `PageHeader` com a faixa do grupo, as ações abaixo da
faixa, e os dados em duas colunas no celular. Seções com muitas partes usam
uma faixa de abas em que cada aba é um link.

#### Blocos React e componentes selecionados

`PageHeader`, `DataGrid`, `SummaryStrip`, `RegionState` e as abas atuais.

#### Estados e acessibilidade

Carregando, vazio, erro com tentar de novo e não encontrado com o caminho de
volta. O foco vai para o título ao abrir a página.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID — Tarefa: T016
- **consultar**: a linha inteira é link por mouse e teclado para a página do item — Tarefa: T016

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos dois temas, em
  390, 1024 e 1440 px.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Nenhuma nova.

#### APIs externas utilizadas

Nenhuma.

#### Documentação das APIs consultadas

Não se aplica.

#### Eventos e outros contratos

Nenhum.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do código.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Componente | `web/tests/page-addresses.test.tsx` | Passed em 2026-12-29: 1048 testes da web, 0 falhas, e visita num navegador a 263 páginas de 175 tipos, em 1440 e 390 px, sem query string nem rolagem lateral (74815875) |
| FR-002 | AC-003, AC-004, AC-005 | Componente | `web/tests/page-addresses.test.tsx` | Passed em 2026-12-29: 1048 testes da web, 0 falhas, e visita num navegador a 263 páginas de 175 tipos, em 1440 e 390 px, sem query string nem rolagem lateral (74815875) |
| FR-003 | AC-004, AC-005, AC-006, AC-009, AC-012 | Componente | `web/tests/page-addresses-modules.test.tsx` | Passed em 2026-12-29: 1048 testes da web, 0 falhas, e visita num navegador a 263 páginas de 175 tipos, em 1440 e 390 px, sem query string nem rolagem lateral (74815875) |
| FR-004 | AC-006, AC-007, AC-008 | Componente | `web/tests/page-addresses-docker.test.tsx` | Passed em 2026-12-29: 1048 testes da web, 0 falhas, e visita num navegador a 263 páginas de 175 tipos, em 1440 e 390 px, sem query string nem rolagem lateral (74815875) |
| FR-005 | AC-009, AC-010, AC-011 | Componente | `web/tests/page-addresses-proxmox.test.tsx` | Passed em 2026-12-29: 1048 testes da web, 0 falhas, e visita num navegador a 263 páginas de 175 tipos, em 1440 e 390 px, sem query string nem rolagem lateral (74815875) |
| FR-006 | AC-012, AC-013, AC-014 | Componente | `web/tests/page-addresses-ansible.test.tsx` | Passed em 2026-12-29: 1048 testes da web, 0 falhas, e visita num navegador a 263 páginas de 175 tipos, em 1440 e 390 px, sem query string nem rolagem lateral (74815875) |
| NFR-001 | AC-001, AC-003, AC-008, AC-011, AC-014 | Componente | `web/tests/page-addresses.test.tsx` | Passed em 2026-12-29: 1048 testes da web, 0 falhas, e visita num navegador a 263 páginas de 175 tipos, em 1440 e 390 px, sem query string nem rolagem lateral (74815875) |
| NFR-002 | AC-002, AC-004, AC-005, AC-007, AC-010, AC-013 | Componente | `web/tests/page-addresses-modules.test.tsx` | Passed em 2026-12-29: 1048 testes da web, 0 falhas, e visita num navegador a 263 páginas de 175 tipos, em 1440 e 390 px, sem query string nem rolagem lateral (74815875) |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun test --parallel=2 web/tests/page-addresses.test.tsx web/tests/page-addresses-modules.test.tsx web/tests/page-addresses-docker.test.tsx web/tests/page-addresses-proxmox.test.tsx web/tests/page-addresses-ansible.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (Nenhum endereço com parâmetro) em `web/tests/page-addresses.test.tsx`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (Entrar volta para onde estava) em `web/tests/page-addresses.test.tsx`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (Controle da tela fora do endereço) em `web/tests/page-addresses.test.tsx`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (Inventário por caminho) em `web/tests/page-addresses-modules.test.tsx`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-modules.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (Detalhes em página inteira nos módulos) em `web/tests/page-addresses-modules.test.tsx`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, US-002, FR-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-modules.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (Docker por caminho) em `web/tests/page-addresses-docker.test.tsx`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-docker.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (Logs do container sem nome no endereço) em `web/tests/page-addresses-docker.test.tsx`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-docker.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (Docker: estados da página) em `web/tests/page-addresses-docker.test.tsx`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-docker.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (Servidor Proxmox em página) em `web/tests/page-addresses-proxmox.test.tsx`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-proxmox.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (Proxmox: nó e máquina) em `web/tests/page-addresses-proxmox.test.tsx`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-proxmox.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (Proxmox: celular e estados) em `web/tests/page-addresses-proxmox.test.tsx`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-proxmox.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-002] Escrever o teste RED de AC-012 (Projeto do Ansible por caminho) em `web/tests/page-addresses-ansible.test.tsx`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-002, FR-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-ansible.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-002] Escrever o teste RED de AC-013 (Ansible: trocar de ambiente) em `web/tests/page-addresses-ansible.test.tsx`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-002, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-ansible.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-002] Escrever o teste RED de AC-014 (Ansible: ambiente ou item que não existe) em `web/tests/page-addresses-ansible.test.tsx`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-002, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-ansible.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T015 [CODE] [US-001] Trocar o estado do endereço pelo estado do histórico em `web/src/lib/url.ts` e `web/src/lib/location.ts`, com o login em `web/src/app/App.tsx` e `web/src/app/state.tsx` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-008, AC-011, AC-014, US-001, FR-001, FR-002, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-008","AC-011","AC-014","US-001","FR-001","FR-002","NFR-001"],"files":["web/src/lib/url.ts","web/src/lib/location.ts","web/src/app/App.tsx","web/src/app/state.tsx"],"commands":[{"run":"bun test ./web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T016 [CODE] [US-001] Dar caminho próprio às telas de `web/src/modules/inventory/`, `users/`, `doctor/`, `logs/`, `qemu/`, `tailscale/` e `machine/`, com a listagem em `DataGrid` em largura total com a coluna ID e a linha inteira como link que abre a tela de detalhe em página inteira — Refs: AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-009, AC-010, AC-012, AC-013, US-001, FR-002, FR-003, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-modules.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-009","AC-010","AC-012","AC-013","US-001","FR-002","FR-003","NFR-002"],"files":["web/src/modules/inventory/BundleBento.tsx","web/src/modules/inventory/BundlePage.tsx","web/src/modules/inventory/CategoryList.tsx","web/src/modules/users/CreateUserForm.tsx","web/src/modules/users/GrantSudoDialog.tsx","web/src/modules/users/NewUserPage.tsx","web/src/modules/doctor/DoctorPage.tsx","web/src/modules/doctor/findingText.ts","web/src/modules/logs/LogRunPage.tsx","web/src/modules/logs/LogsPage.tsx","web/src/modules/logs/model.ts","web/src/modules/qemu/QemuPage.tsx","web/src/modules/qemu/QemuVmPage.tsx","web/src/modules/qemu/VmForm.tsx","web/src/modules/tailscale/FunnelView.tsx","web/src/modules/tailscale/NetcheckPanel.tsx","web/src/modules/tailscale/PanelView.tsx","web/src/modules/machine/ForecastChart.tsx","web/src/modules/machine/MachinePage.tsx"],"commands":[{"run":"bun test ./web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T017 [CODE] [US-002] Dar página a cada recurso em `web/src/modules/docker/` — Refs: AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-012, US-002, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T016
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-docker.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-012","US-002","FR-003","FR-004"],"files":["web/src/modules/docker/DockerPage.tsx","web/src/modules/docker/DockerResourcePage.tsx","web/src/modules/docker/LogsPage.tsx"],"commands":[{"run":"bun test ./web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T018 [CODE] [US-002] Dar página a cada servidor, seção e item em `web/src/modules/proxmox/` — Refs: AC-004, AC-005, AC-006, AC-009, AC-010, AC-011, AC-012, US-002, FR-003, FR-005 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T017
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-proxmox.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-004","AC-005","AC-006","AC-009","AC-010","AC-011","AC-012","US-002","FR-003","FR-005"],"files":["web/src/modules/proxmox/AccessDetail.tsx","web/src/modules/proxmox/AccessDetailPage.tsx","web/src/modules/proxmox/AccessDialog.tsx"],"commands":[{"run":"bun test ./web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T019 [CODE] [US-002] Pôr ambiente, aba e item no caminho em `web/src/modules/ansible/` — Refs: AC-004, AC-005, AC-006, AC-009, AC-012, AC-013, AC-014, US-002, FR-003, FR-006 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T018
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/page-addresses-ansible.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-004","AC-005","AC-006","AC-009","AC-012","AC-013","AC-014","US-002","FR-003","FR-006"],"files":["web/src/modules/ansible/AnsibleOperation.tsx","web/src/modules/ansible/AnsiblePage.tsx","web/src/modules/ansible/ConnectionDialog.tsx"],"commands":[{"run":"bun test ./web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T020 [DOC] [US-002] Atualizar os endereços em `docs/user/12-servico-web-api-e-mcp.md`, `INTERFACE.md`, `DESIGNSYSTEM.MD` e nos viewspecs citados — Refs: AC-004, AC-005, AC-006, AC-009, AC-012, US-002, FR-003 — Depends: T015, T016, T017, T018, T019
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-004","AC-005","AC-006","AC-009","AC-012","US-002","FR-003"],"files":["docs/user/12-servico-web-api-e-mcp.md","INTERFACE.md","DESIGNSYSTEM.MD"],"commands":[{"run":"bun test --parallel=4 --timeout 60000","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run build","exit":0}]} -->

- [x] T021 [TEST] [US-002] Rodar a validação completa e a regressão em `web/tests/page-addresses.test.tsx` pelo orquestrador, com captura das páginas no navegador, e registrar a evidência na seção 12 — Refs: AC-001, AC-003, AC-008, AC-011, AC-014, US-002, NFR-001 — Depends: T020
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-001","AC-003","AC-008","AC-011","AC-014","US-002","NFR-001"],"files":["web/tests/page-addresses.test.tsx"],"commands":[{"run":"bun test --parallel=4 --timeout 60000","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run build","exit":0}]} -->

### 15. Ordem de execução

1. Lote U1 (base e módulos menores): AC-001 a AC-005, T015 e T016.
2. Lote U2 (Docker): AC-006 a AC-008, T017.
3. Lote U3 (Proxmox): AC-009 a AC-011, T018.
4. Lote U4 (Ansible): AC-012 a AC-014, T019, antes das telas da spec 0110.
5. T020 acompanha cada lote; a última tarefa fica com o orquestrador.

O teste de AC-001 sobre o código inteiro lista os módulos que ainda faltam e
só fica sem exceção no último lote.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

Nenhuma externa.

#### Riscos

- Perder uma ação ao tirar o painel lateral → os testes atuais das ações
  continuam valendo, com o endereço novo.
- Conflito entre item e página fixa → segmento próprio para cada um.

#### Suposições

- "Parâmetros" no pedido são os da query string; o identificador no caminho é
  o que permite uma página por item.

### 17. Decisões

- **DEC-001**: controle de tela no `history.state`, que sobrevive a voltar e
  recarregar sem aparecer no endereço.
- **DEC-002**: a API HTTP mantém os filtros em parâmetro.
- **DEC-003**: endereço antigo com parâmetro perde o parâmetro, sem mapa de
  conversão: a v2 ainda é prévia.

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
| 2026-12-28 | 8 | Estimativa inicial: muda o endereço de 35 telas em oito módulos e troca painéis laterais por páginas inteiras. |
