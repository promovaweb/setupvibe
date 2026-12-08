# Especificação integrada: Bento dos pacotes sem progresso e Inventário com estatísticas no topo

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0053 |
| Slug | 0053-inventory-bento-stats |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-08T19:00:00Z |
| Effort rationale | Ajuste de apresentação sobre a spec 0051: cartão do bento, grade por conteúdo, faixa de números no topo do Inventário, cartões da TUI, rótulos de ação, quadros de referência, jornada e2e, manuais e capturas; nenhum dado, command ou rota muda. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: aba Pacotes e faixa do topo do Inventário da web (/inventory), visão Pacotes do módulo Inventário da TUI |
| Atualizada em | 2026-12-08 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 08/12/2026 o Luiz pediu, nas palavras dele: "nao falar pra instalar o que
falta, melhor evitar isso. nao exibir o progreso tambem no bento do inventario
. nao exibir Parcial nos cards do bento". A captura está em
`specs/inbox/processed/2026-12-08-133206-bento-dos-pacotes-sem-progresso-sem-parcial-e-sem-instalar-o-que-falta.md`.
No mesmo dia ele acrescentou, para a mesma entrega: "nao ecibit progresso no
inventario no topo, exibir stats".

Hoje cada cartão do bento da spec 0051 mostra um medidor com `feitos/total`, o
selo "Parcial" e, quando falta algo, uma lista dos itens que faltam com o
status de cada um; o botão diz "Instalar o que falta". O tamanho da célula
depende do estado (parcial ou com pendência ocupa o dobro). No topo do
Inventário, a faixa de resumo é uma barra segmentada com a legenda das cores.
A TUI repete o medidor, a contagem, a palavra "parcial", o "Falta:" e o rótulo
"instalar o que falta".

#### Resultado desejado

O bento apresenta os pacotes pelo que eles são (ícone, nome, descrição e as
ferramentas que o compõem) e pela ação, sem medir o quanto falta. O topo do
Inventário dá números legíveis de relance, no padrão das outras telas. O estado
item a item continua no detalhe do pacote, onde a pessoa decide o que instalar.

#### Métricas de sucesso

- Zero ocorrências de "Instalar o que falta" e "install what is missing" nos textos de interface da web e da TUI e nos manuais dos pacotes.
- Zero medidores, contagens `N/M` e selos "Parcial" nos cartões do bento e nos cartões da TUI.
- Zero buracos na grade do bento de 390 a 2560 px, nos dois temas.
- A faixa do topo do Inventário com até seis números e nenhuma barra, em todas as abas.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: O que os commands, a API e o MCP devolvem hoje sobre os pacotes → `bundle list`, `GET /api/v1/bundles` e a tool `bundles` trazem estado, `done`, `total` e `missing`; nada disso muda, só a apresentação.
- **R-002**: Quais componentes de faixa já existem na web → `SummaryStrip` (`web/src/components/data/SummaryStrip.tsx`) com figuras de rótulo pequeno e número em mono, usado em Tailscale e na API; o Inventário usa só a parte livre com `Distribution`.

#### Fontes e contexto consultados

- Spec `specs/completed/0051-inventory-bundles/spec.md`, `web/src/modules/inventory/`, `web/src/components/data/SummaryStrip.tsx`, `shared/tui/bundles.ts`, `shared/tui/i18n.ts`, `web/src/i18n/web-messages.ts`, `web/e2e/bundles.e2e.ts` e os manuais das edições.

#### Documentação consultada

- Nenhuma documentação externa; só fontes do repositório.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: O detalhe do pacote também perde o progresso? → **A**: Não. O detalhe (`?bundle=`) mantém o estado de cada item, o Switch e a contagem "N de M"; só o rótulo do botão muda. Se o Luiz quiser tirar dali também, ele pede (leitura do orquestrador já informada a ele).
- **Q**: Quais números entram no topo? → **A**: Instalados, Desatualizados, Com falha, Disponíveis, Outro gerenciador e Pacotes (quando a edição tem pacotes), nessa ordem; os estados raros (gráfico, do sistema, do init e indisponível) ficam na explicação "O que cada status quer dizer" (DEC-003).
- **Q**: A TUI tem barra de progresso total? → **A**: Sim, no cabeçalho da visão Pacotes (`━━━ 0 de 12 pacotes completos`); ela vira números. A visão de ferramentas já mostra números na linha de status, sem barra total, e fica como está (DEC-005).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Cartão do bento da web sem medidor, contagem, "Parcial" e lista do que falta, com as ferramentas do pacote.
- Grade do bento com tamanho pela quantidade de ferramentas, fechando as linhas.
- Rótulo "Instalar" (e "Atualizar") no bento, no detalhe, na TUI e nos manuais.
- Faixa de números no topo do Inventário da web, em todas as abas.
- Cartões, cabeçalho e painel da visão Pacotes da TUI pela mesma regra; quadros de referência.
- Testes, jornada e2e, capturas e manuais.

#### Fora de escopo

- Dados, commands, rotas e tools: `bundle list` mantém a coluna `missing:` e a API mantém `done`, `total` e `missing`.
- Comportamento da instalação: instalar um pacote continua instalando só o que ainda não está instalado.
- O detalhe do pacote e a tela do pacote da TUI, além do rótulo do botão.
- `CHANGELOG.md`, versão e ebook.

#### Atores

- **Pessoa que usa o SetupVibe**: escolhe e instala pacotes pela web ou pela TUI.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade entre TUI e web (regra de 06/12/2026): o que muda no cartão da web muda no cartão da TUI.
- **PR-002**: Manuais atualizados no mesmo trabalho, com `bun run docs:coverage` em 100%.
- **PR-003**: Estado com símbolo, cor e palavra onde ele aparece (`TUI.md`); movimento com versão parada.

### 5. Histórias de usuário

#### US-001 — Bento dos pacotes sem progresso (P1)

Como pessoa que usa o SetupVibe, quero ver os pacotes pelo que eles contêm e
pela ação, sem medidor nem "o que falta", para escolher um pacote sem ler uma
contabilidade.

**Por que P1**: pedido direto do Luiz.
**Teste independente**: abrir `/inventory` e conferir os cartões.
**Requisitos**: FR-001, FR-002, FR-003

#### US-002 — Números no topo do Inventário (P1)

Como pessoa que usa o SetupVibe, quero ver no topo do Inventário quantos itens
estão instalados, desatualizados, com falha e disponíveis, para entender a
máquina de relance e ir direto ao que importa.

**Por que P1**: acréscimo do Luiz para a mesma entrega.
**Teste independente**: abrir qualquer aba do Inventário e conferir a faixa.
**Requisitos**: FR-004

#### US-003 — Mesma regra no terminal e nos manuais (P1)

Como pessoa que usa a TUI ou lê os manuais, quero a mesma apresentação e os
mesmos rótulos da web, para não aprender duas telas.

**Por que P1**: paridade TUI e web.
**Teste independente**: abrir o Inventário da TUI e ler os manuais.
**Requisitos**: FR-001, FR-005, FR-006

### 6. Cenários BDD de aceite

#### AC-001 — O cartão mostra ícone, nome, descrição, ferramentas e ação, sem medidor nem contagem

**Cobre**: US-001, FR-002, FR-003, NFR-002

```gherkin
@US-001 @FR-002 @FR-003 @NFR-002 @AC-001
Feature: Cartão do bento

  Scenario: cartão de um pacote
    Given a edição tem pacotes com estados variados
    When a pessoa abre /inventory
    Then cada cartão mostra ícone, nome, descrição, os nomes das ferramentas em mono e a ação
    And nenhum cartão tem medidor nem a contagem feitos/total
    And as ferramentas que não cabem viram "mais N"
```

#### AC-002 — O cartão não mostra "Parcial" e mantém os outros selos

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-002
Feature: Selo do cartão

  Scenario: pacote parcial e os demais estados
    Given um pacote parcial, um completo, um não instalado e um que requer atenção
    When a pessoa abre /inventory
    Then o cartão parcial não tem selo
    And os outros mostram "Completo", "Não instalado" e "Requer atenção"
    And nenhum cartão lista itens que faltam com estado
```

#### AC-003 — A ação diz Instalar ou Atualizar e instala só o que falta

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Rótulo da ação

  Scenario: instalar um pacote parcial pelo cartão
    Given o pacote Laravel tem itens instalados e itens por instalar
    When a pessoa clica em Instalar no cartão
    Then o diálogo de operação planeja bundle install laravel
    And nenhum texto da web diz "Instalar o que falta"
```

#### AC-004 — O detalhe do pacote mantém o estado por item e troca só o rótulo

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-004
Feature: Detalhe do pacote

  Scenario: abrir o detalhe
    Given a pessoa abre /inventory?bundle=laravel
    When o detalhe aparece
    Then cada item tem status, os faltantes têm Switch e a contagem "N de M" aparece
    And o botão do rodapé diz "Instalar" e instala sem os itens desligados
```

#### AC-005 — A grade dimensiona pelo conteúdo e fecha as linhas

**Cobre**: US-001, FR-003, NFR-001

```gherkin
@US-001 @FR-003 @NFR-001 @AC-005
Feature: Grade do bento

  Scenario: tamanhos por quantidade de ferramentas
    Given pacotes com uma, poucas e muitas ferramentas, em qualquer estado
    When a grade tem 1, 4, 6 ou 8 colunas
    Then o tamanho de cada célula depende só da quantidade de ferramentas
    And toda linha fecha sem buraco
```

#### AC-006 — O topo do Inventário mostra números, sem barra, em todas as abas

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-006
Feature: Faixa do topo

  Scenario: números no topo
    Given o Inventário de uma edição com pacotes
    When a pessoa abre a aba Pacotes, Todos ou Instalados
    Then a faixa mostra Instalados, Desatualizados, Com falha, Disponíveis, Outro gerenciador e Pacotes
    And não há barra segmentada nem medidor na faixa
    And cada número com destino leva à aba ou ao filtro correspondente
```

#### AC-007 — A explicação dos status e o selo do sistema continuam

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-007
Feature: Explicação dos status

  Scenario: estados raros na explicação
    Given a máquina tem um item do sistema
    When a pessoa abre "O que cada status quer dizer"
    Then a explicação lista os estados, inclusive "do sistema"
    And o selo do sistema detectado continua na faixa
    And a faixa sem pacotes (Windows e WSL) mostra só os cinco números dos itens
```

#### AC-008 — Os cartões da TUI seguem a regra do bento

**Cobre**: US-003, FR-005, FR-001

```gherkin
@US-003 @FR-005 @FR-001 @AC-008
Feature: Cartões da TUI

  Scenario: visão Pacotes
    Given o Inventário da TUI abre na visão Pacotes
    When os cartões aparecem
    Then nenhum cartão tem medidor, contagem N/M, "parcial" ou "Falta:"
    And cada cartão mostra as ferramentas do pacote
    And a tecla i se chama "instalar" na barra e no painel
```

#### AC-009 — O cabeçalho da visão Pacotes da TUI mostra números e cabe nos tamanhos de referência

**Cobre**: US-003, FR-005, FR-006, NFR-001

```gherkin
@US-003 @FR-005 @FR-006 @NFR-001 @AC-009
Feature: Cabeçalho da visão Pacotes

  Scenario: números no lugar da barra
    Given o Inventário da TUI em 80×24, 100×30 e 130×40
    When a visão Pacotes aparece
    Then o cabeçalho mostra o total de pacotes e os completos, sem barra
    And os quadros de referência batem com a tela
```

#### AC-010 — Commands, API e MCP mantêm os dados

**Cobre**: US-003, FR-001, NFR-002

```gherkin
@US-003 @FR-001 @NFR-002 @AC-010
Feature: Dados dos pacotes

  Scenario: leitura pelos agentes
    Given a edição linux com pacotes
    When bundle list e bundle show rodam
    Then a saída mantém estado, feitos/total e a coluna missing
    And as descrições dos commands e das tools não dizem "o que falta"
```

#### AC-011 — Jornada no serviço isolado em quatro larguras e dois temas

**Cobre**: US-001, US-002, FR-002, FR-003, FR-004, FR-006, NFR-001

```gherkin
@US-001 @US-002 @FR-002 @FR-003 @FR-004 @FR-006 @NFR-001 @AC-011
Feature: Jornada dos pacotes

  Scenario: bento e faixa no navegador
    Given o serviço de ensaio na porta 7650 com HOME temporário
    When a jornada abre /inventory em 390, 1366, 1920 e 2560 px, escuro e claro
    Then a grade não tem buraco, nenhum cartão tem medidor nem "Parcial"
    And a faixa do topo tem números e nenhuma barra
    And as capturas do guia são regravadas
```

#### AC-012 — Os manuais descrevem a nova apresentação

**Cobre**: US-003, FR-001, FR-005, FR-006

```gherkin
@US-003 @FR-001 @FR-005 @FR-006 @AC-012
Feature: Manuais

  Scenario: manuais das edições com pacotes
    Given os manuais da TUI, do MCP, da CLI e o guia
    When a pessoa lê a parte dos pacotes
    Then nenhum diz "instala o que falta" nem "install what is missing" para os pacotes
    And o manual da TUI descreve os cartões com as ferramentas e o cabeçalho com números
```

### 7. Requisitos

#### Funcionais

- **FR-001**: A ação de instalar um pacote se chama "Instalar" ("Install"), e a de atualizar "Atualizar" ("Update"), no bento, no detalhe, na TUI e nos manuais; o comportamento de `bundle install` não muda.
- **FR-002**: O cartão do bento mostra ícone, nome, descrição, os nomes das ferramentas do pacote em mono discreto (com "mais N") e a ação; não mostra medidor, contagem, o selo "Parcial" nem a lista do que falta. "Completo", "Não instalado" e "Requer atenção" continuam.
- **FR-003**: O tamanho da célula do bento depende da quantidade de ferramentas do pacote, não do estado, e toda linha fecha sem buraco de 390 a 2560 px.
- **FR-004**: O topo do Inventário da web é uma `SummaryStrip` com Instalados, Desatualizados, Com falha, Disponíveis, Outro gerenciador e, quando a edição tem pacotes, Pacotes; cada número leva à aba ou ao filtro correspondente; sem barra nem medidor; a explicação dos status e o selo do sistema continuam.
- **FR-005**: Os cartões da visão Pacotes da TUI seguem FR-002; o cabeçalho troca a barra por números; o painel do pacote selecionado mostra descrição e ferramentas; a tela do pacote mantém o estado por item.
- **FR-006**: Manuais, guia, quadros de referência da TUI e capturas da web mostram a nova apresentação.

#### Não funcionais

- **NFR-001**: Layout sem buraco nem corte de 390 a 2560 px nos dois temas, e TUI em 80×24, 100×30 e 130×40. **Verificação**: jornada e2e `bundles` e quadros de referência.
- **NFR-002**: Dados e comportamento de commands, API e MCP inalterados. **Verificação**: testes de `bundle list`, `bundle show` e da rota.

#### Erros e casos-limite

- Pacote de uma ferramenta → cartão pequeno com o nome da ferramenta, sem "mais N".
- Pacote completo → ação "Ver o pacote", sem botão de instalar.
- Edição sem pacotes (Windows, WSL) → a faixa mostra os cinco números dos itens e o Inventário abre na lista.
- Número zero → aparece como 0, sem cor de alerta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, accessibility | cartão do bento, faixa do topo e cartões da TUI | specify, implement |
| ui-components | components | SummaryStrip, StateBadge e BundleBento reaproveitados | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (escopo `app`) e as skills `setupvibe-v2-dev` e
`setupvibe-docs`.

#### Contexto existente

- Bun 1.4.5, React 19 com Tailwind 4 e `wouter` na web; OpenTUI 0.9.9 na TUI.

#### Arquitetura e módulos

- `web/src/modules/inventory/bundles.ts`: `bundleSizes` pela quantidade de ferramentas; `toolsOf`.
- `web/src/modules/inventory/BundleBento.tsx`: cartão novo.
- `web/src/modules/inventory/BundleDetail.tsx`: rótulo do botão.
- `web/src/modules/inventory/InventoryPage.tsx` e `model.ts`: figuras da faixa (`stripOf`).
- `web/src/i18n/web-messages.ts`: textos.
- `shared/tui/bundles.ts` e `shared/tui/i18n.ts`: cartões, cabeçalho, painel e rótulos.

#### Migrations

- Não aplicável: nenhum estado novo.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Não aplicável: commands, rotas e tools não mudam.

#### Views e experiência

- Bento, faixa do topo e visão Pacotes da TUI (seção 10).

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
web/src/modules/inventory/{BundleBento,BundleDetail,InventoryPage}.tsx
web/src/modules/inventory/{bundles,model}.ts
web/src/i18n/web-messages.ts
shared/tui/{bundles,i18n}.ts
web/tests/bento-stats.test.tsx
shared/tests/tui-bento-stats.test.ts
shared/tests/bento-stats-docs.test.ts
web/e2e/bundles.e2e.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Bundle (leitura) | id | nome, descrição, ícone, itens, estado, done, total, missing, outdated; sem mudança | itens do inventário |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Bundle | partial | instalar | complete ou attention | o estado continua calculado como na spec 0051; só não aparece como selo no cartão |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Guia [`VIEWSPEC.md`](../../../VIEWSPEC.md); viewspec [`viewspec/0022-web-inventory-bundles/VIEWSPEC.md`](../../../viewspec/0022-web-inventory-bundles/VIEWSPEC.md), atualizado por esta spec.

#### Stack e convenções de interface

- Web: React 19, Tailwind 4 com os tokens Petróleo, `SummaryStrip`, `StateBadge`, `Button`, `Tabs`, textos em `web/src/i18n/web-messages.ts`, ícones lucide.
- TUI: OpenTUI, textos em `shared/tui/i18n.ts` (pt-BR e en).

#### Telas e responsabilidades

- **Inventário da web** (`/inventory`, todas as abas): a faixa de números no topo.
- **Aba Pacotes** (`/inventory`): o bento com o cartão novo.
- **Detalhe do pacote** (`?bundle=<id>`): só o rótulo do botão.
- **TUI › Inventário › Pacotes**: cartões, cabeçalho, painel e rótulos.

#### Fluxo de informação e navegação

- A pessoa abre o Inventário, lê os números do topo (um clique leva ao filtro), escolhe um cartão pelo nome e pelas ferramentas, clica em Instalar (diálogo de operação) ou abre o detalhe para tirar itens.

#### Menus e navegação principal

- **Menu**: nenhum item novo — **Rótulo**: Inventário — **Destino**: `/inventory`; os números da faixa levam a `/inventory?status=installed`, `?status=problems`, `?status=actionable` e `/inventory` (Pacotes).

#### Formulários e ações

- Ações: Instalar (`bundle install <id>`), Atualizar (`update <itens>`) e Ver o pacote, pelo `OperationDialog`.

#### Composição e disposição

- Faixa: figuras em colunas iguais (rótulo pequeno em cima, número grande em mono), à direita o selo do sistema e o botão da explicação.
- Cartão: ícone e nome no topo, selo quando há, descrição em duas linhas, ferramentas em mono pequeno, ação no rodapé.
- Grade: pequeno (2 colunas) até 3 ferramentas, largo (3 colunas) até 8 e grande (4 colunas) acima; uma coluna no celular; a última célula de cada linha aberta cresce.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Inventário | InventoryPage | faixa de números | web/src/modules/inventory/InventoryPage.tsx | SummaryStrip | próprio | reuso |
| Pacotes | BundleBento | cartão sem progresso | web/src/modules/inventory/BundleBento.tsx | StateBadge, Button | próprio | extensão |
| Pacote | BundleDetail | rótulo Instalar | web/src/modules/inventory/BundleDetail.tsx | Button | próprio | extensão |

#### Estados e acessibilidade

- Carregando, erro e edição sem pacotes seguem a spec 0051.
- A lista de ferramentas tem nome acessível (`Ferramentas de <pacote>`); os números da faixa são links com nome visível; o selo usa símbolo, cor e palavra.

#### Contrato CRUD

- **Operações**: consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **consultar**: o detalhe do pacote abre pelo nome do cartão, link que cobre o cartão inteiro, por mouse e teclado, e Fechar volta ao bento — Tarefa: T013

Listar, criar, editar e apagar não mudam nesta spec: as abas de ferramentas seguem com a lista da spec 0046.

#### Revisão visual durante o desenvolvimento

- A tarefa de interface confere bordas, espaçamentos, margens, padding e tipografia nas capturas de 390, 1366, 1920 e 2560 px, escuro e claro, pelo ensaio da porta 7650, e na TUI nos três tamanhos de referência.

#### APIs expostas

- Sem mudança: `GET /api/v1/bundles`, `GET /api/v1/inventory`, `bundle list|show|install` e as tools `bundles` e `bundle_install`.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- Não aplicável.

#### Eventos e outros contratos

- Nenhum.

### 11. Estratégia TDD

- **Unidade**: `bundleSizes` e `stripOf`.
- **Integração/contrato**: componentes da web montados com o harness, visão Pacotes da TUI no renderer de teste, commands e manuais.
- **BDD/aceite**: o Gherkin da seção 6 orienta cada caso; nenhum `.feature` é criado.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: jornada `web/e2e/bundles.e2e.ts` no serviço de ensaio da porta 7650 com `HOME` temporário.
- **Verificação manual**: leitura das capturas de `shots-0053/`.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-002, FR-003, NFR-002, AC-001 | AC-001 na seção 6 | caso `AC-001` em web/tests/bento-stats.test.tsx com marcador próprio `SPECSFY: SPEC-0053 AC-001` | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 1: cartão com `role=meter` (base: meter). | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-002, NFR-002, AC-002 | AC-002 na seção 6 | caso `AC-002` em web/tests/bento-stats.test.tsx com marcador próprio `SPECSFY: SPEC-0053 AC-002` | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 1: cartão parcial com `data-state` e a palavra Parcial. | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-001, NFR-002, AC-003 | AC-003 na seção 6 | caso `AC-003` em web/tests/bento-stats.test.tsx com marcador próprio `SPECSFY: SPEC-0053 AC-003` | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 1: botão "Instalar o que falta" no cartão de Laravel. | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-001, NFR-002, AC-004 | AC-004 na seção 6 | caso `AC-004` em web/tests/bento-stats.test.tsx com marcador próprio `SPECSFY: SPEC-0053 AC-004` | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 1: botão do detalhe "Instalar o que falta", sem "Instalar". | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, FR-003, NFR-001, AC-005 | AC-005 na seção 6 | caso `AC-005` em web/tests/bento-stats.test.tsx com marcador próprio `SPECSFY: SPEC-0053 AC-005` | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 1: `bundleSizes` sem `span` e com tamanho pelo estado. | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-002, FR-004, NFR-001, AC-006 | AC-006 na seção 6 | caso `AC-006` em web/tests/bento-stats.test.tsx com marcador próprio `SPECSFY: SPEC-0053 AC-006` | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 1: faixa do topo sem `data-strip-figure`, só a `Distribution`. | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-002, FR-004, NFR-002, AC-007 | AC-007 na seção 6 | caso `AC-007` em web/tests/bento-stats.test.tsx com marcador próprio `SPECSFY: SPEC-0053 AC-007` | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 1: faixa sem números (cinco ou seis figuras ausentes). | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-003, FR-005, FR-001, AC-008 | AC-008 na seção 6 | caso `AC-008` em shared/tests/tui-bento-stats.test.ts com marcador próprio `SPECSFY: SPEC-0053 AC-008` | Observado em 2026-12-08: `bun test shared/tests/tui-bento-stats.test.ts` saiu com 1: cartões com `N/M`, medidor e "Missing:". | Observado em 2026-12-08: `bun test shared/tests/tui-bento-stats.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-003, FR-005, FR-006, NFR-001, AC-009 | AC-009 na seção 6 | caso `AC-009` em shared/tests/tui-bento-stats.test.ts com marcador próprio `SPECSFY: SPEC-0053 AC-009` | Observado em 2026-12-08: `bun test shared/tests/tui-bento-stats.test.ts` saiu com 1: cabeçalho com a barra `━` em 80x24. | Observado em 2026-12-08: `bun test shared/tests/tui-bento-stats.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-003, FR-001, NFR-002, AC-010 | AC-010 na seção 6 | caso `AC-010` em shared/tests/bento-stats-docs.test.ts com marcador próprio `SPECSFY: SPEC-0053 AC-010` | Observado em 2026-12-08: `bun test shared/tests/bento-stats-docs.test.ts` saiu com 1: texto `bundle.installMissing` "install missing" na TUI. | Observado em 2026-12-08: `bun test shared/tests/bento-stats-docs.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-001, US-002, FR-002, FR-003, FR-004, FR-006, NFR-001, AC-011 | AC-011 na seção 6 | caso `AC-011` em web/tests/bento-stats.test.tsx com marcador próprio `SPECSFY: SPEC-0053 AC-011`, que liga a jornada web/e2e/bundles.e2e.ts | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 1: jornada sem a checagem de "Parcial", `[role="meter"]` e `data-strip-figure`. | Observado em 2026-12-08: `bun test web/tests/bento-stats.test.tsx` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |
| US-003, FR-001, FR-005, FR-006, AC-012 | AC-012 na seção 6 | caso `AC-012` em shared/tests/bento-stats-docs.test.ts com marcador próprio `SPECSFY: SPEC-0053 AC-012` | Observado em 2026-12-08: `bun test shared/tests/bento-stats-docs.test.ts` saiu com 1: manuais com "instala o que falta" e "install what is missing". | Observado em 2026-12-08: `bun test shared/tests/bento-stats-docs.test.ts` saiu com 0. | Passou em 2026-12-08: `bun run validate` (typecheck, bun test e build) sem falhas. |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-004, AC-005, AC-011 | Integração e e2e | `bun test web/tests/bento-stats.test.tsx` e `bun run web/e2e/run.ts bundles` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| US-002 | AC-006, AC-007, AC-011 | Integração e e2e | `bun test web/tests/bento-stats.test.tsx` e `bun run web/e2e/run.ts bundles` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| US-003 | AC-008, AC-009, AC-010, AC-012 | Integração | `bun test shared/tests/tui-bento-stats.test.ts shared/tests/bento-stats-docs.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-001 | AC-003, AC-004, AC-008, AC-010, AC-012 | Integração | `bun test web/tests/bento-stats.test.tsx shared/tests/tui-bento-stats.test.ts shared/tests/bento-stats-docs.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-002 | AC-001, AC-002, AC-011 | Integração e e2e | `bun test web/tests/bento-stats.test.tsx` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-003 | AC-001, AC-005, AC-011 | Unidade e e2e | `bun test web/tests/bento-stats.test.tsx` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-004 | AC-006, AC-007, AC-011 | Integração e e2e | `bun test web/tests/bento-stats.test.tsx` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-005 | AC-008, AC-009, AC-012 | Integração | `bun test shared/tests/tui-bento-stats.test.ts shared/tests/bento-stats-docs.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| FR-006 | AC-009, AC-011, AC-012 | Integração e e2e | `bun test shared/tests/tui-bento-stats.test.ts shared/tests/bento-stats-docs.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| NFR-001 | AC-005, AC-006, AC-009, AC-011 | Integração e e2e | `bun test web/tests/bento-stats.test.tsx shared/tests/tui-bento-stats.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |
| NFR-002 | AC-001, AC-002, AC-003, AC-004, AC-007, AC-010 | Integração | `bun test web/tests/bento-stats.test.tsx shared/tests/bento-stats-docs.test.ts` | Passou em 2026-12-08: casos GREEN, `bun run validate` com 0 falhas e `docs:coverage` em 100%. |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed em 2026-12-08
- **Comando**: `specsfy gate spec 53 --project . --allow-draft` e `specsfy gate findings 53 --project .`
- **Achados**: nenhum aberto; CRUD ajustado para `consultar`.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-08
- **Comando**: `specsfy gate tasks 53 --project .`, `specsfy gate evidence 53 --project .` e `specsfy gate trace 53 --project .`
- **Achados**: nenhum; os três comandos saíram com PASS.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-08, aprovado pelo orquestrador depois de olhar as capturas da aba Pacotes em 1366 e 390 px, revisar o relatório e rodar `bun run validate`, `bun run docs:coverage` e `bun run ebook:verify`. Antes: Pending
- **Comando**: `specsfy gate spec|tasks|trace|acceptance|findings 53 --project .` e `specsfy gate evidence 53 --delivery --project .`
- **Achados**: `gate evidence 53 --delivery` rodado em 2026-12-08; Delivery Gate fica `Pending` até o aceite do orquestrador (brief do lote Q).

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/bento-stats.test.tsx — Refs: AC-001, US-001, FR-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-002, FR-003, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bento-stats.test.tsx` o caso com o marcador `SPECSFY: SPEC-0053 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-002","FR-003","NFR-002"],"files":["web/tests/bento-stats.test.tsx"],"commands":[{"run":"bun test web/tests/bento-stats.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/bento-stats.test.tsx — Refs: AC-002, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bento-stats.test.tsx` o caso com o marcador `SPECSFY: SPEC-0053 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-002","NFR-002"],"files":["web/tests/bento-stats.test.tsx"],"commands":[{"run":"bun test web/tests/bento-stats.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em web/tests/bento-stats.test.tsx — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bento-stats.test.tsx` o caso com o marcador `SPECSFY: SPEC-0053 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-001","NFR-002"],"files":["web/tests/bento-stats.test.tsx"],"commands":[{"run":"bun test web/tests/bento-stats.test.tsx","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em web/tests/bento-stats.test.tsx — Refs: AC-004, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, FR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bento-stats.test.tsx` o caso com o marcador `SPECSFY: SPEC-0053 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-001","NFR-002"],"files":["web/tests/bento-stats.test.tsx"],"commands":[{"run":"bun test web/tests/bento-stats.test.tsx","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-001] Derivar do AC-005 um caso `bun test` falhando em web/tests/bento-stats.test.tsx — Refs: AC-005, US-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-001, FR-003, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bento-stats.test.tsx` o caso com o marcador `SPECSFY: SPEC-0053 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-001","FR-003","NFR-001"],"files":["web/tests/bento-stats.test.tsx"],"commands":[{"run":"bun test web/tests/bento-stats.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-002] Derivar do AC-006 um caso `bun test` falhando em web/tests/bento-stats.test.tsx — Refs: AC-006, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-002, FR-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bento-stats.test.tsx` o caso com o marcador `SPECSFY: SPEC-0053 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-002","FR-004","NFR-001"],"files":["web/tests/bento-stats.test.tsx"],"commands":[{"run":"bun test web/tests/bento-stats.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-002] Derivar do AC-007 um caso `bun test` falhando em web/tests/bento-stats.test.tsx — Refs: AC-007, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-002, FR-004, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bento-stats.test.tsx` o caso com o marcador `SPECSFY: SPEC-0053 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-002","FR-004","NFR-002"],"files":["web/tests/bento-stats.test.tsx"],"commands":[{"run":"bun test web/tests/bento-stats.test.tsx","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-003] Derivar do AC-008 um caso `bun test` falhando em shared/tests/tui-bento-stats.test.ts — Refs: AC-008, US-003, FR-005, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-003, FR-005, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-bento-stats.test.ts` o caso com o marcador `SPECSFY: SPEC-0053 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-003","FR-005","FR-001"],"files":["shared/tests/tui-bento-stats.test.ts"],"commands":[{"run":"bun test shared/tests/tui-bento-stats.test.ts","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-003] Derivar do AC-009 um caso `bun test` falhando em shared/tests/tui-bento-stats.test.ts — Refs: AC-009, US-003, FR-005, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-003, FR-005, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-bento-stats.test.ts` o caso com o marcador `SPECSFY: SPEC-0053 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-003","FR-005","FR-006","NFR-001"],"files":["shared/tests/tui-bento-stats.test.ts"],"commands":[{"run":"bun test shared/tests/tui-bento-stats.test.ts","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-003] Derivar do AC-010 um caso `bun test` falhando em shared/tests/bento-stats-docs.test.ts — Refs: AC-010, US-003, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-003, FR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bento-stats-docs.test.ts` o caso com o marcador `SPECSFY: SPEC-0053 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-003","FR-001","NFR-002"],"files":["shared/tests/bento-stats-docs.test.ts"],"commands":[{"run":"bun test shared/tests/bento-stats-docs.test.ts","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-001] Derivar do AC-011 um caso `bun test` falhando em web/tests/bento-stats.test.tsx — Refs: AC-011, US-001, US-002, FR-002, FR-003, FR-004, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-001, US-002, FR-002, FR-003, FR-004, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/bento-stats.test.tsx` o caso com o marcador `SPECSFY: SPEC-0053 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-001","US-002","FR-002","FR-003","FR-004","FR-006","NFR-001"],"files":["web/tests/bento-stats.test.tsx"],"commands":[{"run":"bun test web/tests/bento-stats.test.tsx","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-003] Derivar do AC-012 um caso `bun test` falhando em shared/tests/bento-stats-docs.test.ts — Refs: AC-012, US-003, FR-001, FR-005, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-003, FR-001, FR-005, FR-006) e nível de teste.
  - [x] **EXECUTE**: Escrever em `shared/tests/bento-stats-docs.test.ts` o caso com o marcador `SPECSFY: SPEC-0053 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-003","FR-001","FR-005","FR-006"],"files":["shared/tests/bento-stats-docs.test.ts"],"commands":[{"run":"bun test shared/tests/bento-stats-docs.test.ts","exit":1}]} -->

#### Fase 2 — Web, TUI, documentação e regressão

- [x] T013 [CODE] [US-001] Redesenhar o cartão e a grade do bento (o nome é o link do cartão que abre o detalhe), trocar o rótulo do botão do detalhe e pôr a faixa de números no topo em web/src/modules/inventory/BundleBento.tsx, bundles.ts, BundleDetail.tsx, InventoryPage.tsx, model.ts e web/src/i18n/web-messages.ts — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Redesenhar o cartão e a grade do bento, trocar o rótulo do detalhe e pôr a faixa de números no topo em web/src/modules/inventory/BundleBento.tsx, bundles.ts, BundleDetail.tsx, InventoryPage.tsx, model.ts e web/src/i18n/web-messages.ts.
  - [x] **VERIFY**: `bun test web/tests/bento-stats.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferido em 2026-12-08 nas capturas de `bun run web/e2e/run.ts bundles` (390, 1366, 1920 e 2560 px, escuro e claro, e o detalhe de Laravel) e nos quadros e prints da TUI (80×24, 100×30, 130×40), com bordas, espaçamentos, margens, padding e tipografia conferidos: sem buraco, sem rótulo cortado, mono `text-xs` em `ink-2`, selo alinhado ao nome. Ajuste aplicado: o limite de ferramentas passou a acompanhar a largura da célula (três por coluna), porque o limite fixo cortava cedo a 1920 e 2560 px.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (os pacotes deixam de mostrar progresso no cartão).
  <!-- specsfy:evidence {"task":"T013","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","US-001","US-002","FR-001","FR-002","FR-003","FR-004","NFR-001","NFR-002"],"files":["web/src/modules/inventory/BundleBento.tsx","web/src/modules/inventory/bundles.ts","web/src/modules/inventory/BundleDetail.tsx","web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/model.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/bento-stats.test.tsx","exit":0}]} -->

- [x] T014 [CODE] [US-003] Aplicar a regra aos cartões, ao cabeçalho, ao painel e aos rótulos da visão Pacotes em shared/tui/bundles.ts e shared/tui/i18n.ts e regravar os quadros de referência em shared/tests/tui-frames/ — Refs: AC-008, AC-009, US-003, FR-005, FR-001, FR-006, NFR-001 — Depends: T008, T009, T010
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Aplicar a regra aos cartões, ao cabeçalho, ao painel e aos rótulos da visão Pacotes em shared/tui/bundles.ts e shared/tui/i18n.ts e regravar os quadros de referência em shared/tests/tui-frames/.
  - [x] **VERIFY**: `bun test shared/tests/tui-bento-stats.test.ts shared/tests/tui-bundles.test.ts` com saída 0.
  - [x] **VISUAL**: Conferido em 2026-12-08 nas capturas de `bun run web/e2e/run.ts bundles` (390, 1366, 1920 e 2560 px, escuro e claro, e o detalhe de Laravel) e nos quadros e prints da TUI (80×24, 100×30, 130×40), com bordas, espaçamentos, margens, padding e tipografia conferidos: sem buraco, sem rótulo cortado, mono `text-xs` em `ink-2`, selo alinhado ao nome. Ajuste aplicado: o limite de ferramentas passou a acompanhar a largura da célula (três por coluna), porque o limite fixo cortava cedo a 1920 e 2560 px.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (os pacotes deixam de mostrar progresso no cartão).
  <!-- specsfy:evidence {"task":"T014","refs":["AC-008","AC-009","US-003","FR-005","FR-001","FR-006","NFR-001"],"files":["shared/tui/bundles.ts","shared/tui/i18n.ts","shared/tests/tui-frames/bundles-80x24.txt","shared/tests/tui-frames/bundles-100x30.txt","shared/tests/tui-frames/bundles-130x40.txt"],"commands":[{"run":"bun test shared/tests/tui-bento-stats.test.ts shared/tests/tui-bundles.test.ts","exit":0}]} -->

- [x] T015 [CODE] [US-001] Atualizar a jornada e2e e regravar as capturas em web/e2e/bundles.e2e.ts e docs/images/web/ — Refs: AC-011, US-001, US-002, FR-002, FR-003, FR-004, FR-006, NFR-001 — Depends: T011, T013
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar a jornada e2e e regravar as capturas em web/e2e/bundles.e2e.ts e docs/images/web/.
  - [x] **VERIFY**: `SV_E2E_PORT=7650 bun run web/e2e/run.ts bundles` com saída 0.
  - [x] **VISUAL**: Conferido em 2026-12-08 nas capturas de `bun run web/e2e/run.ts bundles` (390, 1366, 1920 e 2560 px, escuro e claro, e o detalhe de Laravel) e nos quadros e prints da TUI (80×24, 100×30, 130×40), com bordas, espaçamentos, margens, padding e tipografia conferidos: sem buraco, sem rótulo cortado, mono `text-xs` em `ink-2`, selo alinhado ao nome. Ajuste aplicado: o limite de ferramentas passou a acompanhar a largura da célula (três por coluna), porque o limite fixo cortava cedo a 1920 e 2560 px.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (os pacotes deixam de mostrar progresso no cartão).
  <!-- specsfy:evidence {"task":"T015","refs":["AC-011","US-001","US-002","FR-002","FR-003","FR-004","FR-006","NFR-001"],"files":["web/e2e/bundles.e2e.ts","docs/images/web/inventario-pacotes.png","docs/images/web/inventario-pacote.png"],"commands":[{"run":"SV_E2E_PORT=7650 bun run web/e2e/run.ts bundles","exit":0}]} -->

- [x] T016 [CODE] [US-003] Atualizar os manuais, o guia e os documentos de interface em linux/docs/, server/docs/, omarchy/docs/, remote/docs/, platforms/macos/docs/, docs/user/, INTERFACE.md, PROJECT.md e viewspec/0022-web-inventory-bundles/VIEWSPEC.md — Refs: AC-010, AC-012, US-003, FR-001, FR-005, FR-006, NFR-002 — Depends: T010, T012, T014
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar os manuais, o guia e os documentos de interface em linux/docs/, server/docs/, omarchy/docs/, remote/docs/, platforms/macos/docs/, docs/user/, INTERFACE.md, PROJECT.md e viewspec/0022-web-inventory-bundles/VIEWSPEC.md.
  - [x] **VERIFY**: `bun test shared/tests/bento-stats-docs.test.ts` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (os pacotes deixam de mostrar progresso no cartão).
  <!-- specsfy:evidence {"task":"T016","refs":["AC-010","AC-012","US-003","FR-001","FR-005","FR-006","NFR-002"],"files":["linux/docs/tui.md","linux/docs/mcp.md","PROJECT.md","INTERFACE.md","viewspec/0022-web-inventory-bundles/VIEWSPEC.md"],"commands":[{"run":"bun test shared/tests/bento-stats-docs.test.ts","exit":0}]} -->

- [x] T017 [CODE] [US-001] Rodar a regressão completa e registrar a evidência na spec specs/in-progress/0053-inventory-bento-stats/spec.md — Refs: AC-001, AC-006, AC-008, AC-010, AC-011, AC-012, US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002 — Depends: T013, T014, T015, T016
  - Especialista: specsfy-specialist-interface (ui, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas de que depende, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Rodar a regressão completa e registrar a evidência na spec specs/in-progress/0053-inventory-bento-stats/spec.md.
  - [x] **VERIFY**: `bun run validate` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa não muda superfície visual (documentos ou regressão).
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; revisar `PROJECT.md` (os pacotes deixam de mostrar progresso no cartão).
  <!-- specsfy:evidence {"task":"T017","refs":["AC-001","AC-006","AC-008","AC-010","AC-011","AC-012","US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002"],"files":["specs/in-progress/0053-inventory-bento-stats/spec.md"],"commands":[{"run":"bun run validate","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T012 (RED) → T013 (bento e faixa da web) e T014 (TUI) → T015 (jornada e capturas) → T016 (manuais e documentos de interface) → T017 (regressão).
- Tarefas paralelas: T001 a T012; T013 e T014 tocam arquivos disjuntos. Um só agente executa o lote (lote Q).
- Estratégia de MVP: T013 entrega o pedido na web; T014 a T016 completam a paridade e os manuais.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0051 (pacotes), spec 0046 (faixa de resumo) e spec 0047 (tema Petróleo).

#### Riscos

- Sem o estado no cartão, a pessoa não saber se o pacote já está em parte instalado → o detalhe mantém o estado por item e o selo continua para completo, não instalado e com atenção.
- Grade com buraco por tamanhos novos → `bundleSizes` fecha as linhas e a jornada mede os buracos nas quatro larguras.

#### Suposições

- "Mono discreto" é a família mono do tema em `text-xs` com a cor `ink-2`.

### 17. Decisões

- **DEC-001**: O cartão mostra as ferramentas pelo id (o nome que a pessoa digita no terminal), em mono, sem estado por item; três por coluna que a célula ocupa (quatro no celular), depois "mais N". A primeira versão tinha um limite fixo por tamanho, que cortava cedo nas células largas de 1920 e 2560 px (revisão visual das capturas).
- **DEC-002**: O tamanho da célula vem da quantidade de ferramentas: até 3 é pequeno (2 colunas), até 8 é largo (3 colunas), acima é grande (4 colunas); em 4 colunas o largo ocupa 2. A última célula de cada linha aberta cresce.
- **DEC-003**: A faixa do topo tem, nessa ordem, Instalados, Desatualizados, Com falha, Disponíveis, Outro gerenciador e Pacotes; Instalados leva a `?status=installed`, Desatualizados e Com falha a `?status=problems`, Disponíveis e Outro gerenciador a `?status=actionable` e Pacotes à aba Pacotes. Os números contam o escopo da categoria escolhida, como a barra de antes. Desatualizados e Com falha ganham a cor de alerta só quando passam de zero.
- **DEC-004**: O selo "Parcial" sai só do cartão; a palavra continua no glossário de estados (`bundle list`, detalhe e tela do pacote da TUI).
- **DEC-005**: Na TUI, o cabeçalho da visão Pacotes troca a barra por números (pacotes, completos, com atenção); a visão de ferramentas já mostra números na linha de status e não tem barra total, então fica como está. A linha de status da visão Pacotes deixa de sugerir o "próximo passo, N itens a resolver" e passa a dizer como abrir um pacote.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornada `bundles`).
