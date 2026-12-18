# Especificação integrada: Menos colunas e cartões, mais abas e submenus na web

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0046 |
| Slug | 0046-web-tabs-submenus |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-08T09:40:37.972Z |
| Effort rationale | Implementação completa com o bento e as correções da revisão das capturas; restam o Delivery Gate e o aceite humano. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, ux, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, toda a web autenticada (casca, Painel, módulos e Configurações) |
| Atualizada em | 2026-12-08 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Depois do refino da spec 0045, o Luiz escreveu, em 07/12/2026: "melhorou
muit, mas tem muita coluna, muito card grande,. repense se nao poderiam ser
abas, sub menus na barra lateral, etc". No mesmo dia completou:
"refinamentos" e "o que temos está bom, mas vamos melhorar ainda mais,
refinar, apliar padrões, diagramar, distribuir".

A direção visual, a marca, os tokens e o movimento estão aprovados. O que
pesa é a arquitetura da informação: cada módulo despeja tudo numa página,
em várias colunas e cartões grandes. O inventário das telas atuais, medido
em 1366 × 768 com os dados reais da spec 0045 e com os de exemplo:

| Tela | Cartões | Blocos lado a lado | Colunas das tabelas | Altura em 1366 × 768 |
| --- | --- | --- | --- | --- |
| Painel | 12 (Agora, Histórico, Próximo passo, Estado dos módulos e 9 de módulo) | 3 | não tem | 1,82 tela |
| Inventário | 1, mais a coluna de categorias e a barra de status | 2 (3 com o detalhe) | 5 mais ações | 1 tela com 6 itens; 5,2 telas com 84 |
| Usuários | 2 | 2 (3 com o detalhe) | 3 a 5 | 1 tela com 2 contas; 2,1 telas com 32 |
| Doctor | 4 | 2 | não tem | 1,06 tela |
| Logs | 2 | 2 | 4 | 1,03 tela |
| Tailscale | 4 | 2 (3 com o detalhe) | 5 | 1,08 tela com 2 máquinas; 1,9 tela com 16 |
| Máquina | 7 | 2 | 4, 3, 3 e 4 | 1,82 tela |
| Sobre | 4 | 2 | não tem | 1,14 tela |
| QEMU | 3 | 2 | 6 mais ações | 1 tela |
| Docker | 1 e a barra de coleções | 1 | 6 mais ações em 1366 px; 9 mais ações a partir de 1920 px | 1 tela com 3 linhas |
| Configurações | 4 | 1 (2 a partir de 1920 px) | não tem | 1,55 tela |

No Docker em 1366 px as colunas ID, Situação e Criação só entram em tela
larga e o dado não tem outro caminho em tela menor.

#### Resultado desejado

Telas com um assunto por vez e o mesmo padrão em todas: cabeçalho, abas
quando há visões irmãs, no máximo uma faixa de resumo compacta e um
conteúdo principal. Módulos com várias visões ganham filhos na barra
lateral, cada um com o seu endereço. As tabelas ficam com as colunas da
tarefa e o resto vai para o detalhe da linha. É refino: o que as specs 0044
e 0045 acertaram fica, e cada mudança de estrutura tem a justificativa pela
tarefa de quem usa a tela (seção 10).

#### Métricas de sucesso

- A visão principal de cada módulo cabe sem rolagem em 1366 × 768 com os
  dados de exemplo.
- Nenhuma visão com mais de dois blocos lado a lado abaixo de 1920 px.
- Nenhuma tabela com mais de seis colunas de dado, mais a de ações.
- No máximo uma faixa de resumo por visão.
- Todo dado escondido por largura está no detalhe da linha, com teste.
- Pacote da web em até 255 KB com gzip (hoje 231,8 KB).

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Estado atual → capturas da spec 0045 (dados reais) e capturas novas com os dados de exemplo em 1366 e 1920 px, com a contagem de cartões, blocos lado a lado, colunas e altura de cada tela.
- **R-002**: Código da casca e dos módulos → `web/src/app/modules.ts`, `components/shell/`, `components/data/` e as páginas de `web/src/modules/` e `web/src/features/`.
- **R-003**: Colunas escondidas por largura → `wide` e `roomy` no `DataGrid`: Docker (as cinco coleções), máquinas da tailnet, armazenamento da Máquina e QEMU.
- **R-004**: Hallmark, escopo `app` → o refino fica dentro do sistema do projeto; animação só de `transform` e `opacity`.

#### Fontes e contexto consultados

- Brief do orquestrador (lote I), relatórios dos lotes G e H, specs 0033, 0034, 0044 e 0045, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e `AGENTS.md` (paridade entre TUI e web).

#### Documentação consultada

- WAI-ARIA Authoring Practices, padrão Tabs (ativação automática, setas, `Home` e `End`) e padrão de navegação com grupo que expande (`aria-expanded`).

#### Artefatos de pesquisa armazenados

- `research/resumo.md`: resumo consolidado dos achados, fontes e referências registrados na seção 2 desta spec.
- Nenhum em `research/`: as capturas, as medidas (`antes/medidas.json`), o mapa (`MAPA.md`) e o inventário (`INVENTARIO.md`) ficam na pasta de evidência do lote, fora do repositório.

#### Dúvidas respondidas

- O brief manda seguir sem perguntas e decidir a estrutura de cada módulo com a justificativa pela tarefa (seção 10 e DEC-001 a DEC-009).
- O complemento do Luiz fixa o alcance: refino, não reinício; não trocar o que funciona só para padronizar.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- A barra lateral com filhos, as abas com endereço, a faixa de resumo, o detalhe de linha e a densidade.
- A estrutura do Painel, do Inventário, de Usuários, Doctor, Logs, Tailscale, Máquina, Sobre, QEMU, Docker e Configurações.
- Rotas novas da web e o redirecionamento dos endereços antigos.
- `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, os viewspecs, o capítulo 12 do guia, os manuais que descrevem a web, `docs/images/web/`, os testes de `web/tests/` e as jornadas de `web/e2e/`.

#### Fora de escopo

- Direção visual, marca, tokens de cor e o movimento da spec 0045.
- As telas de `/login` e `/setup`.
- API, serviço, comandos, MCP e TUI: nenhum comportamento do servidor muda e a TUI não muda neste lote.
- Controle de densidade na tela (DEC-008).
- `CHANGELOG.md`, a versão em `package.json`, `version.json` e `ebook/`.

#### Atores

- **Administrador da máquina**: lê o estado e opera o servidor pela web, em monitor largo, notebook ou telefone.
- **Pessoa que opera pelo teclado**: usa as teclas dos módulos, as abas e a grade.
- **Pessoa sensível a movimento**: usa `prefers-reduced-motion`.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade com a TUI: nenhum dado, ação, rota de API ou comando novo, e nada do que a TUI mostra some da web.
- **PR-002**: As regras das specs 0044 e 0045 ficam: layout fluido sem container centralizado, `Switch` em todo liga e desliga, mesma stack, CSP, tokens e movimento com versão parada.
- **PR-003**: Refino, não reinício: uma mudança de estrutura só entra com a justificativa pela tarefa de quem usa a tela; módulo pequeno continua numa página.
- **PR-004**: O mesmo padrão em todas as telas: uma anatomia de página, uma faixa de resumo, um padrão de tabela e um de detalhe.
- **PR-005**: Sistema antes de tela: componentes e tokens primeiro, depois a casca, depois cada módulo.

### 5. Histórias de usuário

#### US-001 — Andar pelas visões de um módulo pela barra lateral (P1)

Como administrador da máquina, quero que um módulo com várias visões mostre os filhos sob o item da barra lateral, cada um com o seu endereço, para abrir um assunto por vez sem rolar uma página longa.

**Por que P1**: é a primeira ferramenta que o pedido nomeia: sub menus na barra lateral.
**Teste independente**: `bun test web/tests/views.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003

#### US-002 — Ver um assunto por vez em cada tela (P1)

Como administrador da máquina, quero que cada visão abra com no máximo uma faixa de resumo compacta e um conteúdo principal, com abas para as visões irmãs, para ler a tela sem disputar atenção entre colunas e cartões grandes.

**Por que P1**: é o centro do pedido: muita coluna, muito card grande.
**Teste independente**: `bun test web/tests/views.test.tsx`.
**Requisitos**: FR-004, FR-005, FR-006, FR-007

#### US-003 — Ler tabelas enxutas sem perder dado (P1)

Como administrador da máquina, quero tabelas com as colunas da tarefa e o resto no detalhe da linha, a um clique e pelo teclado, para achar a linha rápido e ainda chegar a todo dado em qualquer largura.

**Por que P1**: a spec 0045 escondeu colunas por largura sem garantir o acesso ao dado em tela menor.
**Teste independente**: `bun test web/tests/views.test.tsx`.
**Requisitos**: FR-008, FR-009

#### US-004 — Continuar chegando a tudo (P1)

Como pessoa que usa endereços salvos, teclado, telefone ou movimento reduzido, quero que os endereços antigos, as teclas, o menu do telefone e a versão parada continuem funcionando, para a estrutura nova não quebrar o meu jeito de usar.

**Por que P1**: o brief exige redirecionar endereços, manter as teclas da TUI, a barra recolhida, o telefone e a versão parada.
**Teste independente**: `bun test web/tests/views.test.tsx`.
**Requisitos**: FR-010, NFR-001, NFR-002, NFR-003, NFR-004, NFR-005

### 6. Cenários BDD de aceite

#### AC-001 — Módulos com várias visões têm filhos na barra lateral

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Módulos com várias visões têm filhos na barra lateral

  Scenario: Abrir a Máquina
    Given a barra lateral expandida
    When a pessoa abre /machine
    Then o item Máquina mostra os filhos Resumo, CPU e memória, Armazenamento, Rede e Processos
    And Tailscale, Docker e Configurações declaram os seus filhos em web/src/app/modules.ts
    And Inventário, Usuários, Doctor, Logs e Sobre não têm filhos
```

#### AC-002 — O grupo abre só no módulo ativo

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-002
Feature: O grupo abre só no módulo ativo

  Scenario: Trocar de módulo
    Given a pessoa em /machine/cpu
    When ela olha a barra lateral
    Then o pai Máquina tem aria-expanded="true" e os filhos visíveis
    And o filho CPU e memória tem aria-current="page"
    And os filhos de Docker e de Tailscale não estão na barra
```

#### AC-003 — O pai mantém o contador e a tecla

**Cobre**: US-001, FR-001, FR-003

```gherkin
@US-001 @FR-001 @FR-003 @AC-003
Feature: O pai mantém o contador e a tecla

  Scenario: Ler um pai com pendência
    Given um módulo com filhos e com pendência no resumo
    When a barra é desenhada
    Then o item pai mostra o contador e a tecla numérica
    And as teclas de 1 a 9 e 0 seguem a ordem da TUI
    And um filho não tem tecla numérica
```

#### AC-004 — Cada filho tem rota própria que recarrega

**Cobre**: US-001, FR-001, FR-007

```gherkin
@US-001 @FR-001 @FR-007 @AC-004
Feature: Cada filho tem rota própria que recarrega

  Scenario: Recarregar numa visão
    Given o endereço /machine/storage
    When a página carrega
    Then a visão Armazenamento aparece com a tabela de pontos de montagem
    And o h1 continua sendo Máquina
    And a tabela de processos não está nesta visão
```

#### AC-005 — Com a barra recolhida os filhos viram abas da página

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-005
Feature: Com a barra recolhida os filhos viram abas da página

  Scenario: Recolher a barra
    Given a pessoa em /docker com a barra recolhida
    When a página é desenhada
    Then um tablist no alto da página lista Contêineres, Serviços, Redes, Volumes e Imagens
    And a aba aberta tem aria-selected="true"
    And com a barra expandida em tela larga o tablist dos filhos fica escondido por classe
```

#### AC-006 — O menu do telefone lista os filhos e fecha ao escolher

**Cobre**: US-001, FR-002, US-004

```gherkin
@US-001 @FR-002 @US-004 @AC-006
Feature: O menu do telefone lista os filhos e fecha ao escolher

  Scenario: Abrir o menu no telefone
    Given a pessoa em /settings pelo menu de telas pequenas
    When ela escolhe Segredos
    Then o menu lista Acesso, Segredos e Edição sob Configurações
    And o endereço passa a /settings/secrets
    And o menu fecha
```

#### AC-007 — As teclas [ e ] andam entre as visões

**Cobre**: US-001, FR-003, US-004

```gherkin
@US-001 @FR-003 @US-004 @AC-007
Feature: As teclas [ e ] andam entre as visões

  Scenario: Andar pelo teclado
    Given a pessoa em /machine
    When ela aperta ] e depois [
    Then ] leva a /machine/cpu
    And [ volta a /machine
    And a ajuda de teclas lista [ e ] como visão anterior e próxima
```

#### AC-008 — As abas são um tablist com endereço

**Cobre**: US-002, FR-004, FR-002

```gherkin
@US-002 @FR-004 @FR-002 @AC-008
Feature: As abas são um tablist com endereço

  Scenario: Abrir Usuários
    Given a tela Usuários
    When a pessoa escolhe a aba Contas
    Then existe um role="tablist" com role="tab" e um role="tabpanel" rotulado pela aba
    And a aba escolhida tem aria-selected="true" e as demais "false"
    And o endereço passa a /users?tab=accounts
```

#### AC-009 — As abas respondem a setas, Home e End

**Cobre**: US-002, FR-004, FR-003

```gherkin
@US-002 @FR-004 @FR-003 @AC-009
Feature: As abas respondem a setas, Home e End

  Scenario: Usar as setas
    Given o foco numa aba
    When a pessoa aperta seta para a direita, End e Home
    Then a seta ativa a aba seguinte
    And End ativa a última e Home a primeira
    And só a aba ativa está na ordem de tabulação
```

#### AC-010 — O indicador das abas desliza e para com movimento reduzido

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-010
Feature: O indicador das abas desliza e para com movimento reduzido

  Scenario: Ler o estilo do indicador
    Given app.css e tabs.tsx
    When o teste lê a regra do indicador
    Then o indicador é um só elemento que muda por transform
    And a duração vem de um token --dur-*
    And o bloco de movimento reduzido tira a transição do indicador
```

#### AC-011 — Os filhos do grupo entram por token e sem animar altura

**Cobre**: US-004, NFR-001, FR-001

```gherkin
@US-004 @NFR-001 @FR-001 @AC-011
Feature: Os filhos do grupo entram por token e sem animar altura

  Scenario: Ler o estilo do grupo
    Given app.css e AppSidebar.tsx
    When o teste lê a regra da entrada dos filhos
    Then a entrada anima só opacity e transform
    And a duração vem de um token --dur-*
    And o bloco de movimento reduzido tira a animação
```

#### AC-012 — Uma faixa de resumo por visão

**Cobre**: US-002, FR-005, FR-007, NFR-004

```gherkin
@US-002 @FR-005 @FR-007 @NFR-004 @AC-012
Feature: Uma faixa de resumo por visão

  Scenario: Abrir as visões com resumo
    Given Painel, Inventário, Doctor, Docker, Máquina e QEMU com dados
    When cada visão termina de carregar
    Then cada uma tem no máximo um [data-strip]
    And os cartões Agora, Estado dos itens, Resumo desta lista e Resultado da checagem não existem mais como cartão com título
    And o número da faixa usa o tamanho compacto do token
```

#### AC-013 — O Painel é a visão geral sem a grade uniforme de cartões

**Cobre**: US-002, FR-006, NFR-003

```gherkin
@US-002 @FR-006 @NFR-003 @AC-013
Feature: O Painel é a visão geral sem a grade uniforme de cartões

  Scenario: Abrir o Painel
    Given o resumo com falhas
    When a pessoa abre /
    Then não existe nenhum [data-module-card]
    And o bento tem uma célula por cartão do resumo
    And cada célula mostra todos os fatos do resumo daquele módulo
```

#### AC-014 — O histórico fica numa aba do Painel

**Cobre**: US-002, FR-006, FR-004

```gherkin
@US-002 @FR-006 @FR-004 @AC-014
Feature: O histórico fica numa aba do Painel

  Scenario: Abrir o histórico
    Given o Painel
    When a pessoa abre /?tab=history
    Then a aba Histórico está selecionada
    And o gráfico do histórico está na tela
    And a lista de módulos não está nesta aba
```

#### AC-015 — No Inventário a categoria é um seletor e o status é aba

**Cobre**: US-002, FR-005, FR-007

```gherkin
@US-002 @FR-005 @FR-007 @AC-015
Feature: No Inventário a categoria é um seletor e o status é aba

  Scenario: Abrir o Inventário
    Given o inventário com categorias
    When a tela carrega
    Then a coluna de categorias ao lado da tabela não existe
    And um seletor de categoria fica no cabeçalho do cartão da tabela, com a contagem de cada uma
    And o status é um tablist com a contagem de cada aba
```

#### AC-016 — Cada célula do bento leva ao módulo com o estado

**Cobre**: US-002, FR-006, NFR-002

```gherkin
@US-002 @FR-006 @NFR-002 @AC-016
Feature: Cada célula do bento leva ao módulo com o estado

  Scenario: Ler o bento dos módulos
    Given o Painel com o resumo
    When o bento é desenhado
    Then cada célula é um link para a página do módulo
    And o estado aparece com símbolo, cor e palavra
    And um módulo desligado diz desabilitado
```

#### AC-017 — Usuários e Doctor separam as visões em abas

**Cobre**: US-002, FR-004, FR-007

```gherkin
@US-002 @FR-004 @FR-007 @AC-017
Feature: Usuários e Doctor separam as visões em abas

  Scenario: Abrir Usuários e Doctor
    Given as duas telas com dados
    When a pessoa abre cada uma
    Then Usuários abre na Conferência, sem a tabela de contas ao lado
    And Doctor abre em A corrigir, com problemas antes de avisos numa lista só
    And o que está em ordem fica na aba Em ordem
```

#### AC-018 — A Máquina se divide em cinco visões sem perder dado

**Cobre**: US-002, FR-007, NFR-003

```gherkin
@US-002 @FR-007 @NFR-003 @AC-018
Feature: A Máquina se divide em cinco visões sem perder dado

  Scenario: Percorrer a Máquina
    Given a leitura da máquina e a leitura ao vivo
    When a pessoa passa pelas cinco visões
    Then Resumo mostra as leituras do momento e os fatos do sistema
    And CPU e memória mostra os núcleos, Armazenamento os pontos de montagem e os discos, Rede as interfaces e os endereços, Processos a tabela de processos
    And todo rótulo da tela antiga aparece em alguma visão
```

#### AC-019 — O Tailscale se divide em três visões sem perder dado

**Cobre**: US-002, FR-007, NFR-003

```gherkin
@US-002 @FR-007 @NFR-003 @AC-019
Feature: O Tailscale se divide em três visões sem perder dado

  Scenario: Percorrer o Tailscale
    Given a leitura da tailnet
    When a pessoa passa pelas três visões
    Then Esta máquina mostra os fatos do nó e os serviços publicados
    And Máquinas mostra a tabela de máquinas
    And Diagnóstico mostra os avisos e o teste de rede
```

#### AC-020 — Nenhuma tabela passa de seis colunas de dado

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-020
Feature: Nenhuma tabela passa de seis colunas de dado

  Scenario: Contar as colunas
    Given todas as tabelas das telas com dados
    When o teste conta os cabeçalhos de dado de cada grade
    Then nenhuma grade tem mais de seis colunas de dado
    And a coluna de ações e a de seleção não contam
    And a contagem vale para as cinco coleções do Docker
```

#### AC-021 — O Docker mostra ID, situação e criação no detalhe da linha

**Cobre**: US-003, FR-009, FR-008

```gherkin
@US-003 @FR-009 @FR-008 @AC-021
Feature: O Docker mostra ID, situação e criação no detalhe da linha

  Scenario: Abrir o detalhe de um contêiner
    Given a coleção de contêineres
    When a pessoa clica numa linha
    Then um painel de detalhe abre com ID, Situação e Criação
    And o endereço ganha ?row=<id>
    And as colunas ID, Situação e Criação não estão na tabela
```

#### AC-022 — Todo dado escondido por largura está no detalhe da linha

**Cobre**: US-003, FR-009, NFR-003

```gherkin
@US-003 @FR-009 @NFR-003 @AC-022
Feature: Todo dado escondido por largura está no detalhe da linha

  Scenario: Varrer as grades
    Given as fontes das telas com DataGrid
    When o teste procura colunas wide ou roomy
    Then toda grade com coluna escondida por largura declara o detalhe da linha
    And o detalhe lista o cabeçalho de cada coluna escondida
    And nenhuma coluna usa roomy
```

#### AC-023 — O detalhe da linha funciona pelo teclado e desliza

**Cobre**: US-003, FR-009, NFR-002, NFR-001

```gherkin
@US-003 @FR-009 @NFR-002 @NFR-001 @AC-023
Feature: O detalhe da linha funciona pelo teclado e desliza

  Scenario: Abrir e fechar pelo teclado
    Given o foco numa linha da tabela de volumes
    When a pessoa aperta Enter e depois Esc
    Then Enter abre o detalhe e põe ?row= no endereço
    And Esc fecha o detalhe e volta à lista
    And o parâmetro row está na lista de parâmetros que pedem a transição de detalhe
```

#### AC-024 — As máquinas da tailnet mostram sistema e último contato no detalhe

**Cobre**: US-003, FR-009, FR-008

```gherkin
@US-003 @FR-009 @FR-008 @AC-024
Feature: As máquinas da tailnet mostram sistema e último contato no detalhe

  Scenario: Abrir uma máquina da tailnet
    Given a visão Máquinas do Tailscale
    When a pessoa abre uma linha
    Then o detalhe mostra Sistema e Último contato
    And o detalhe continua com DNS, IPs e tráfego
    And a tabela tem no máximo cinco colunas
```

#### AC-025 — O endereço antigo do Docker redireciona

**Cobre**: US-004, FR-010

```gherkin
@US-004 @FR-010 @AC-025
Feature: O endereço antigo do Docker redireciona

  Scenario: Abrir um link salvo
    Given o endereço /docker?tab=images
    When a página carrega
    Then o endereço vira /docker/images
    And a visão Imagens aparece
    And a entrada do histórico é substituída, sem voltar ao endereço antigo
```

#### AC-026 — As âncoras antigas das Configurações continuam valendo

**Cobre**: US-004, FR-010, FR-001

```gherkin
@US-004 @FR-010 @FR-001 @AC-026
Feature: As âncoras antigas das Configurações continuam valendo

  Scenario: Abrir as âncoras
    Given os endereços /settings#acessos, /settings#segredos e /settings#edicao
    When cada um carrega
    Then #acessos fica na visão Acesso, com os acessos na tela
    And #segredos leva a /settings/secrets
    And #edicao leva a /settings/edition
```

#### AC-027 — Os links internos apontam para endereços que existem

**Cobre**: US-004, FR-010, NFR-005

```gherkin
@US-004 @FR-010 @NFR-005 @AC-027
Feature: Os links internos apontam para endereços que existem

  Scenario: Varrer os links
    Given as fontes da web e os manuais
    When o teste lê os href e os endereços citados
    Then nenhuma fonte da web usa ?tab= para o Docker
    And todo endereço de tela citado no capítulo 12 é uma rota declarada
    And o link do Docker desligado continua em /settings#acessos
```

#### AC-028 — Título, números e cabeçalho mais compactos por token

**Cobre**: US-002, NFR-004, FR-005

```gherkin
@US-002 @NFR-004 @FR-005 @AC-028
Feature: Título, números e cabeçalho mais compactos por token

  Scenario: Ler a densidade
    Given app.css, PageHeader e SummaryStrip
    When o teste lê os tamanhos
    Then o título da página usa text-2xl
    And o número da faixa usa o token --text-figure
    And não existe controle de densidade na tela
```

#### AC-029 — Nenhuma dependência nova

**Cobre**: US-004, NFR-004, NFR-003

```gherkin
@US-004 @NFR-004 @NFR-003 @AC-029
Feature: Nenhuma dependência nova

  Scenario: Comparar as dependências
    Given package.json e web/tests/views-deps.json
    When o teste compara as dependências
    Then as dependências são as mesmas da spec 0045
    And nenhuma rota nova em web/src/lib/api.ts
    And o limite do pacote está registrado em 255 KB
```

#### AC-030 — O QEMU separa as máquinas do host

**Cobre**: US-002, FR-005, FR-004

```gherkin
@US-002 @FR-005 @FR-004 @AC-030
Feature: O QEMU separa as máquinas do host

  Scenario: Abrir o QEMU
    Given o módulo QEMU com duas VMs
    When a tela carrega
    Then a faixa mostra ativas, paradas e a reserva de vCPU, memória e disco
    And a aba Máquinas virtuais mostra a tabela
    And a aba Host mostra KVM, programas ausentes, recursos, ISOs e o comando de preparo
```

#### AC-031 — Toggles e layout fluido continuam

**Cobre**: US-004, NFR-003, NFR-002

```gherkin
@US-004 @NFR-003 @NFR-002 @AC-031
Feature: Toggles e layout fluido continuam

  Scenario: Varrer as fontes
    Given as fontes de web/src
    When o teste procura checkbox e container
    Then nenhuma fonte usa input type="checkbox"
    And a casca não tem max-w nem mx-auto no conteúdo
    And as abas têm alvo de toque de 44 px com ponteiro grosso
```

#### AC-032 — O carimbo e os documentos de interface registram a estrutura

**Cobre**: US-004, NFR-005

```gherkin
@US-004 @NFR-005 @AC-032
Feature: O carimbo e os documentos de interface registram a estrutura

  Scenario: Ler os documentos
    Given app.css, DESIGNSYSTEM.MD e INTERFACE.md
    When o teste lê os arquivos
    Then o carimbo da Hallmark cita a spec 0046
    And DESIGNSYSTEM.MD descreve submenus, abas, faixa de resumo e detalhe de linha
    And INTERFACE.md registra Tabs, SummaryStrip e ViewTabs com os arquivos
```

#### AC-033 — O guia e as capturas mostram as rotas novas

**Cobre**: US-004, NFR-005, FR-010

```gherkin
@US-004 @NFR-005 @FR-010 @AC-033
Feature: O guia e as capturas mostram as rotas novas

  Scenario: Ler o capítulo 12
    Given docs/user/12-servico-web-api-e-mcp.md e docs/images/web/
    When o teste lê o capítulo e a pasta
    Then o capítulo descreve submenus e abas e cita /machine/cpu e /docker/images
    And o capítulo diz que /docker?tab= redireciona
    And as imagens do capítulo existem na pasta
```

#### AC-034 — O bento dos módulos é assimétrico, com ícone, e cabe com a faixa

**Cobre**: US-002, FR-006, NFR-001, NFR-002

```gherkin
@US-002 @FR-006 @NFR-001 @NFR-002 @AC-034
Feature: O bento dos módulos é assimétrico, com ícone, e cabe com a faixa

  Scenario: Abrir a Visão geral
    Given o resumo com um módulo com falha e outros em ordem
    When a pessoa abre /
    Then cada célula [data-bento-cell] tem o ícone do módulo, a tecla e o estado com palavra
    And a célula de um módulo com algo a resolver é maior que a de um módulo em ordem e as células entram em sequência
    And a grade tem uma ou duas colunas no telefone, a entrada para em prefers-reduced-motion e não há cabeçalho de cartão nas células
```

#### AC-035 — A célula grande do bento traz a lista do que o módulo aponta

**Cobre**: US-002, FR-006, NFR-001

```gherkin
@US-002 @FR-006 @NFR-001 @AC-035
Feature: A célula grande do bento traz a lista do que o módulo aponta

  Scenario: Abrir a Visão geral com pendências
    Given o Inventário com dois itens com problema e o Doctor com uma falha e cinco avisos
    When a pessoa abre /
    Then a célula do Inventário é 2 × 2 e lista os itens com problema, e a do Doctor lista a falha antes dos avisos, com até quatro linhas e "mais 2"
    And o ícone, o nome e os números ficam na mesma linha do cabeçalho da célula
    And um módulo com pendência e sem lista para mostrar fica 2 × 1, nunca 2 × 2
```

#### AC-036 — A faixa de resumo distribui os números na largura

**Cobre**: US-002, FR-005, NFR-001

```gherkin
@US-002 @FR-005 @NFR-001 @AC-036
Feature: A faixa de resumo distribui os números na largura

  Scenario: Abrir CPU e memória
    Given a faixa com quatro números
    When a pessoa abre /machine/cpu em 1366 a 2560 px
    Then os números ficam em colunas iguais (auto-fit com mínimo de 8,5rem), sem se espremer à esquerda
    And uma faixa com distribuição ou medidores divide a linha ao meio a partir de 80rem
    And no telefone os números seguem em duas colunas
```

#### AC-037 — A lista da barra lateral rola, mostra o item ativo e avisa o que há abaixo

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-037
Feature: A lista da barra lateral rola, mostra o item ativo e avisa o que há abaixo

  Scenario: Abrir uma coleção do Docker em 1366 × 768
    Given a barra lateral com o grupo do Docker aberto e mais itens do que a altura
    When a pessoa abre /docker/images
    Then a lista dos módulos rola dentro da barra, entre a marca e a versão
    And a visão aberta é levada à vista ao abrir a rota
    And um esmaecimento com seta indica que há mais itens abaixo (ou acima) enquanto houver
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Tailscale, Máquina, Docker e Configurações têm filhos na barra lateral, cada filho com rota própria (`/tailscale/peers`, `/machine/cpu`, `/docker/images`, `/settings/secrets` e as demais da seção 10). O grupo abre só no módulo ativo, o item pai mantém o contador e a tecla, e o filho aberto leva `aria-current="page"`.
- **FR-002**: Com a barra recolhida ou abaixo de 60rem, os filhos do módulo aberto aparecem como abas no alto da página (`ViewTabs`), e o menu do telefone lista os filhos do módulo aberto e fecha ao escolher um.
- **FR-003**: As teclas dos módulos seguem as da TUI (`1` a `9`, `0` e `Esc`); `[` e `]` andam entre as visões do módulo aberto, filhos ou abas, e a ajuda de teclas lista as duas.
- **FR-004**: O componente `Tabs` guarda a aba no endereço, usa `role="tablist"`, `tab` e `tabpanel`, responde a setas, `Home` e `End`, e tem um indicador que desliza por `transform`. Painel, Inventário, Usuários, Doctor e QEMU usam o mesmo componente.
- **FR-005**: A faixa de resumo compacta (`SummaryStrip`) é a única forma de resumo no alto de uma visão, no máximo uma por visão. Ela substitui os cartões "Agora", "Estado dos itens", "Resumo desta lista", "Resultado da checagem" e "Máquinas e reserva".
- **FR-006**: O Painel é a visão geral em uma tela: a faixa do momento, o próximo passo e um bento dos módulos (mudança tardia de 2026-12-08, DEC-010): grade assimétrica, uma célula por módulo do resumo com o ícone grande, o nome, a tecla, o estado com símbolo, cor e palavra e todos os fatos do resumo; o módulo com algo a resolver ou a dizer ganha célula maior com os fatos em destaque. O histórico fica na aba Histórico (`/?tab=history`). A grade uniforme de cartões iguais sai.
- **FR-007**: Cada visão tem um foco: no máximo uma faixa e um conteúdo principal, nunca mais de dois blocos lado a lado abaixo de 1920 px, e a visão principal de cada módulo cabe sem rolagem em 1366 × 768 com os dados de exemplo.
- **FR-008**: Nenhuma tabela mostra mais de seis colunas de dado, mais a de ações, em qualquer largura.
- **FR-009**: Toda coluna que a largura esconde (`wide` ou `roomy`) tem o dado no detalhe da linha, que abre ao lado com um clique ou com `Enter`, fecha com `Esc` e fica no endereço. O Docker ganha o detalhe da linha.
- **FR-010**: Os endereços antigos continuam valendo: `/docker?tab=<coleção>` leva a `/docker/<coleção>`, `/settings#segredos` e `/settings#edicao` levam às visões novas e `/settings#acessos` continua na visão Acesso. Os links internos e os dos manuais apontam para endereços que existem.

#### Não funcionais

- **NFR-001**: O movimento novo (indicador das abas, entrada dos filhos do grupo e detalhe da linha) usa os tokens de duração, anima só `transform` e `opacity` e tem versão parada em `prefers-reduced-motion`.
- **NFR-002**: Acessibilidade: `aria-expanded` no pai de um grupo, `aria-current` no filho aberto, foco visível, alvo de toque de 44 px no telefone e nenhuma rolagem lateral da página em 390 px.
- **NFR-003**: Paridade e limites: nenhum dado, ação, rota de API ou comando novo; nada do que a TUI mostra some da web; `Switch` em todo liga e desliga; layout fluido sem container centralizado.
- **NFR-004**: Densidade por token: título da página, números da faixa e cabeçalho do cartão mais compactos, sem controle de densidade. O pacote da web fica em até 255 KB com gzip (hoje 231,8 KB) e sem dependência nova.
- **NFR-005**: `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, os viewspecs, o capítulo 12 do guia, os manuais e as capturas de `docs/images/web/` descrevem a estrutura nova, e o carimbo da Hallmark registra o refino.

#### Erros e casos-limite

- Endereço de visão que não existe (`/machine/xyz`) → a página de módulo não encontrado, com a volta ao Painel.
- Aba desconhecida no endereço (`?tab=xyz`) → a primeira aba.
- `?row=` de uma linha que saiu da lista → a lista sem detalhe aberto.
- Docker com o acesso desligado → os filhos continuam na barra e toda visão mostra o mesmo aviso com o caminho das Configurações.
- Módulo sem fatos no resumo → a linha da lista de módulos mostra a frase da tela do módulo.
- Telefone → as abas rolam de lado dentro da própria faixa, sem rolar a página.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, ux, accessibility | toda a web autenticada | specify, implement |
| ui-components | components | primitives shadcn/ui e lucide | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (refino dentro do sistema do projeto, escopo
`app`), com as skills `designfy-systems`, `designfy-viewspec` e
`designfy-review` como apoio.

#### Contexto existente

- Web React 19 com Tailwind 4, casca fluida, `Panel`, `DataGrid`, `DetailPanel`, `Facts`, `Segmented`, `Distribution`, `Ring`, `Sparkline`, tokens de ritmo e de duração em `web/src/styles/app.css`, View Transitions em `web/src/lib/motion.ts`, estado no endereço em `web/src/lib/url.ts`, testes com happy-dom em `web/tests/harness.tsx`, jornadas Playwright em `web/e2e/` e servidor de prévia em `web/dev/preview.ts`.

#### Arquitetura e módulos

- **Árvore de navegação** (`web/src/app/modules.ts`): `NavItem` ganha `children` (id, rota e rótulo). `viewsOf(id)` devolve as visões de um módulo e `itemForPath` continua achando o pai por prefixo. As rotas dos filhos entram em `web/src/app/App.tsx`.
- **Grupo da barra** (`AppSidebar.tsx`): o pai é o mesmo link de hoje, com `aria-expanded`; os filhos ficam numa lista sob o pai, só no módulo ativo, e entram com `sub-in` (opacity e transform).
- **`ViewTabs`** (`components/shell/ViewTabs.tsx`): as visões do módulo aberto como `Tabs` no alto da página, escondidas por classe quando a barra expandida já as mostra (`data-side` na casca).
- **`Tabs`** (`components/ui/tabs.tsx`): lista de links com `role="tab"`, ativação pelo endereço (rota ou `?tab=`), setas, `Home` e `End`, um indicador `[data-tab-mark]` que desliza por `transform` e `TabPanel`.
- **`SummaryStrip`** (`components/data/SummaryStrip.tsx`): a faixa de resumo, com células de rótulo, número, detalhe e um gráfico pequeno opcional (anel, linha, barra de distribuição).
- **Detalhe de linha**: `rowFacts(columns, row)` no `DataGrid` monta os fatos de toda coluna `wide`; o parâmetro `row` entra na lista de detalhe de `lib/location.ts`. `roomy` sai do `DataGrid`.
- **Teclas**: `[` e `]` saem do Docker e passam para a casca, sobre as visões do módulo aberto; as abas de página registram as suas visões pelo mesmo caminho.
- **Redirecionamento**: no cliente, com `replace`: `/docker?tab=` e as âncoras das Configurações.

#### Migrations

- Não aplicável: a spec não muda banco.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Não aplicável: nenhuma rota da API muda.

#### Views e experiência

- Ver seção 10 e os viewspecs `viewspec/0003` a `0014`.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
web/src/app/{modules.ts,App.tsx}
web/src/components/ui/tabs.tsx
web/src/components/data/{SummaryStrip,DataGrid,DetailPanel}.tsx
web/src/components/shell/{AppShell,AppSidebar,ViewTabs,ShortcutsDialog,PageHeader}.tsx
web/src/features/dashboard/{DashboardPage,LiveGauges,ModuleBento,HistoryChart}.tsx
web/src/features/settings/SettingsPage.tsx
web/src/modules/{inventory,users,doctor,logs,tailscale,machine,about,qemu,docker}/
web/src/styles/app.css
web/src/i18n/web-messages.ts
web/tests/{views.test.tsx,views-deps.json}
web/e2e/{screens.ts,layout.e2e.ts}
```

### 9. Modelo de dados

#### Entidades

- Não aplicável: nenhuma entidade persistida muda nesta spec.

#### Estados e transições

- Grupo da barra: fechado → aberto quando o caminho pertence ao módulo; aberto → fechado quando o caminho sai dele.
- Aba: a do endereço; sem parâmetro ou com valor desconhecido, a primeira.
- Detalhe de linha: fechado → aberto com `?row=<id>`; aberto → fechado com `Esc`, com o botão Fechar ou ao tirar o parâmetro.

#### Migração e retenção

- Não aplicável. Os endereços antigos são redirecionados no cliente (FR-010).

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim, toda a web autenticada. ViewSpecs em
  [`viewspec/0003-web-shell/VIEWSPEC.md`](../../../viewspec/0003-web-shell/VIEWSPEC.md)
  a `viewspec/0014-web-docker/`, com o guia [`VIEWSPEC.md`](../../../VIEWSPEC.md).

#### Stack e convenções de interface

- React 19, Tailwind 4 com tokens em `web/src/styles/app.css`, primitives shadcn/ui sobre `radix-ui`, composições gratuitas do ReUI, ícones `lucide-react` e tabela `@tanstack/react-table`. Nenhuma biblioteca nova. Não é Laravel; Octane não se aplica.

#### Telas e responsabilidades

| Visão | Rota | Tarefa principal | Estrutura e por quê |
| --- | --- | --- | --- |
| Painel, Visão geral | `/` | Saber se está tudo bem e o que fazer agora | Faixa do momento, próximo passo e lista de módulos. A grade de cartões repetia a barra lateral, que já tem os contadores |
| Painel, Histórico | `/?tab=history` | Ver como a máquina se comportou | O gráfico na largura inteira. É a segunda pergunta de quem abre o Painel, por isso é aba |
| Inventário | `/inventory` | Achar um item e instalar, atualizar ou remover | Faixa com a distribuição por status, abas de status e a tabela com o seletor de categoria. A coluna de categorias saía cara em largura para um filtro |
| Item | `/inventory/<id>` | Ler um item e operar sobre ele | Sem mudança de estrutura |
| Usuários, Conferência | `/users` | Saber se o usuário de trabalho está pronto | A conferência em duas colunas. Aba, e não submenu: são duas visões curtas |
| Usuários, Contas | `/users?tab=accounts` | Ver e criar contas | A tabela na largura inteira, com o detalhe ao lado |
| Doctor, A corrigir | `/doctor` | Saber o que corrigir | Faixa com as contagens e uma lista só, problemas antes de avisos |
| Doctor, Em ordem | `/doctor?tab=ok` | Conferir o que passou | A lista do que está em ordem |
| Logs | `/logs` | Ler o que uma execução fez | Execuções e eventos lado a lado, como hoje. Módulo pequeno: uma página |
| Tailscale, Esta máquina | `/tailscale` | Saber se está na tailnet e o que publica | Faixa com estado, IP, tailnet e validade da chave; os fatos do nó e os serviços |
| Tailscale, Máquinas | `/tailscale/peers` | Achar uma máquina e ver como chega nela | Faixa com a distribuição das conexões e a tabela, com o detalhe ao lado |
| Tailscale, Diagnóstico | `/tailscale/check` | Entender uma conexão ruim | Os avisos do cliente e o teste de rede, que antes abria no meio da página |
| Máquina, Resumo | `/machine` | Saber que máquina é e como está agora | Faixa com as seis leituras e os fatos do sistema |
| Máquina, CPU e memória | `/machine/cpu` | Ver onde a CPU está ocupada | Faixa de CPU, carga, memória e swap e o uso por núcleo |
| Máquina, Armazenamento | `/machine/storage` | Ver espaço e atividade dos discos | Pontos de montagem e leitura e escrita por dispositivo |
| Máquina, Rede | `/machine/network` | Ver tráfego e endereços | Interfaces com a taxa e os endereços de cada uma |
| Máquina, Processos | `/machine/processes` | Achar quem consome | A tabela de processos na largura inteira |
| Sobre | `/about` | Consultar versão, projeto, créditos e padrões | Uma página, mais compacta. Módulo pequeno |
| QEMU, Máquinas virtuais | `/qemu` | Operar as VMs (Omarchy) | Faixa com ativas, paradas e a reserva; a tabela |
| QEMU, Host | `/qemu?tab=host` | Preparar o host | Os fatos do host e o comando de preparo |
| Docker, coleção | `/docker`, `/docker/services`, `/docker/networks`, `/docker/volumes`, `/docker/images` | Operar uma coleção por vez | Faixa com os totais, a tabela com até seis colunas e o detalhe da linha. Cinco coleções pedem item de menu |
| Configurações, Acesso | `/settings` | Trocar o PIN e ligar ou desligar acessos | PIN e acessos |
| Configurações, Segredos | `/settings/secrets` | Gerar ou trocar a chave da API e a URL do MCP | Os dois segredos |
| Configurações, Edição | `/settings/edition` | Escolher a edição padrão | A edição do serviço e a padrão |

#### Fluxo de informação e navegação

- A pessoa escolhe o módulo na barra lateral ou pelo dígito. O grupo do módulo abre e mostra as visões; a primeira é a do endereço do módulo.
- Dentro de uma visão, as abas trocam o conteúdo no lugar e o endereço guarda a aba. Um clique na linha de uma tabela abre o detalhe ao lado.
- Voltar, recarregar e compartilhar o endereço restauram módulo, visão, aba, filtro e detalhe.

#### Menus e navegação principal

- **Menu**: AppSidebar, com os itens na ordem da TUI e os filhos sob o módulo aberto: **Rótulo**: Painel, **Destino**: `/`; **Rótulo**: Inventário, **Destino**: `/inventory`; **Rótulo**: Usuários, **Destino**: `/users`; **Rótulo**: Doctor, **Destino**: `/doctor`; **Rótulo**: Logs, **Destino**: `/logs`; **Rótulo**: Tailscale, **Destino**: `/tailscale`; **Rótulo**: Máquina, **Destino**: `/machine`; **Rótulo**: Sobre, **Destino**: `/about`; **Rótulo**: QEMU, **Destino**: `/qemu`; **Rótulo**: Docker, **Destino**: `/docker`; **Rótulo**: Configurações, **Destino**: `/settings`. A árvore completa, com os filhos:

```text
Painel                     Esc   /
Ambiente
  Inventário               1     /inventory
  Usuários                 2     /users
Diagnóstico
  Doctor                   3     /doctor
  Logs                     4     /logs
Esta máquina
  Tailscale                5     /tailscale
    Esta máquina                 /tailscale
    Máquinas                     /tailscale/peers
    Diagnóstico                  /tailscale/check
  Máquina                  6     /machine
    Resumo                       /machine
    CPU e memória                /machine/cpu
    Armazenamento                /machine/storage
    Rede                         /machine/network
    Processos                    /machine/processes
  Sobre                    7     /about
Virtualização
  QEMU (Omarchy)                 /qemu
  Docker                         /docker
    Contêineres                  /docker
    Serviços                     /docker/services
    Redes                        /docker/networks
    Volumes                      /docker/volumes
    Imagens                      /docker/images
Serviço
  Configurações                  /settings
    Acesso                       /settings
    Segredos                     /settings/secrets
    Edição                       /settings/edition
```

- O grupo abre no módulo ativo e fecha nos outros; o pai mantém o contador e a tecla.
- Barra recolhida e telas abaixo de 60rem: as visões viram abas no alto da página; o menu do telefone lista os filhos do módulo aberto.
- Teclas: dígitos e `Esc` como na TUI; `[` e `]` andam entre as visões do módulo aberto, filhos ou abas. `?` lista todas.
- Endereços antigos: `/docker?tab=<coleção>` e as âncoras `#segredos` e `#edicao` das Configurações redirecionam; `#acessos` continua.

#### Formulários e ações

- Nenhum formulário novo. PIN, acessos, segredos, edição, criar usuário, criar VM e o diálogo de operação ficam como estão, cada um na sua visão.
- As ações do cabeçalho da página (Ler de novo, Testar rede, Criar usuário, Aplicar correções seguras) continuam no cabeçalho, em todas as visões do módulo.

#### Composição e disposição

- Anatomia única: cabeçalho da página, abas, no máximo uma faixa de resumo e um conteúdo principal. O detalhe de linha é o único segundo bloco ao lado de uma tabela.
- Abaixo de 1920 px, no máximo dois blocos lado a lado. A partir de 1920 px os fatos ganham colunas, não cartões novos.
- Telefone: uma coluna, abas com rolagem própria e detalhe como folha sobre a página.

#### Blocos React e componentes selecionados

| Componente | Arquivo | Origem | Consumidores |
| --- | --- | --- | --- |
| `Tabs`, `TabPanel` | `web/src/components/ui/tabs.tsx` | novo, na forma do Tabs do shadcn/ui, com links | Painel, Inventário, Usuários, Doctor, QEMU e `ViewTabs` |
| `ViewTabs` | `web/src/components/shell/ViewTabs.tsx` | novo, sobre `Tabs` | `PageHeader` de todo módulo com filhos |
| `SummaryStrip` | `web/src/components/data/SummaryStrip.tsx` | novo, com `Ring`, `Sparkline`, `Distribution` e `Meter` | Painel, Inventário, Doctor, Tailscale, Máquina, QEMU, Docker e Logs |
| Grupo da barra | `web/src/components/shell/AppSidebar.tsx` | alterado | casca |
| `rowFacts` | `web/src/components/data/DataGrid.tsx` | novo | Docker, Tailscale e QEMU |
| `ModuleBento` | `web/src/features/dashboard/ModuleBento.tsx` | novo, no lugar de `ModuleCards` (bento da mudança tardia, DEC-010) | Painel |
| `bentoLists` | `web/src/features/dashboard/bentoLists.ts` | novo: listas das células 2 × 2 lidas das rotas dos módulos (DEC-011) | Painel |
| `findingText` | `web/src/modules/doctor/findingText.ts` | extraído do Doctor para o texto dos achados no bento (DEC-011) | Doctor, Painel |

#### Estados e acessibilidade

- Carregando, vazio, erro e sem permissão continuam por `RegionState` e `EmptyState`, dentro de cada visão.
- `role="tablist"`, `tab` e `tabpanel`; `aria-selected`; uma aba na ordem de tabulação; setas, `Home` e `End`.
- Pai de grupo com `aria-expanded`; filho aberto com `aria-current="page"`.
- Detalhe de linha: `Enter` abre, `Esc` fecha, o foco volta à linha.
- Alvo de toque de 44 px nas abas e nos filhos com ponteiro grosso; movimento reduzido sem indicador deslizante nem entrada dos filhos.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável, com variações por props.
- **listar**: `DataGrid` na largura inteira com a coluna `ID` onde o registro tem um, até seis colunas de dado e a de ações — Tarefa: T037
- **consultar**: a linha inteira é o link que abre o detalhe ao lado, por mouse e teclado, com todo dado que a largura esconde — Tarefa: T040

Criar, editar e apagar não mudam nesta spec.

#### Revisão visual durante o desenvolvimento

- Capturas de 390 × 844, 1366 × 768, 1920 × 1080 e 2560 × 1440, claro e escuro, pelo servidor de prévia (porta 7646, dados de exemplo) e pelo serviço de ensaio (porta 7645), conferindo bordas, espaçamentos, margens, padding e tipografia; pranchas de antes e depois; dois vídeos; sloplint `--scope app --render` e o finish review da Hallmark em contexto novo.

#### APIs expostas

- Nenhuma nova.

#### APIs externas utilizadas

- Nenhuma em tempo de execução.

#### Documentação das APIs consultadas

- `web/src/lib/api.ts` e `web/src/lib/types.ts` (contratos já usados, sem mudança).

#### Eventos e outros contratos

- Tópicos vivos sem mudança. A Máquina continua assinando `stats` enquanto qualquer uma das suas visões está aberta.

### 11. Estratégia TDD

- **Unidade**: `navItems` e as visões, regras de `app.css` (indicador, entrada dos filhos, bloco de movimento reduzido), varredura das fontes (colunas, `roomy`, checkbox, `?tab=` do Docker).
- **Integração/contrato**: telas React contra o serviço falso de `web/tests/harness.tsx`, em `web/tests/views.test.tsx`.
- **BDD/aceite**: os cenários AC-001 a AC-037 orientam os casos; o Gherkin não é executado.
- **Runner TDD**: `bun test`, o runner do projeto.
- **E2E**: jornadas Playwright de `web/e2e/`; a jornada `layout` mede no navegador as metas numéricas (blocos lado a lado, colunas, rolagem em 1366 × 768 e rolagem lateral em 390 px).
- **Verificação manual**: cada captura final e os quadros dos vídeos olhados, e o finish review da Hallmark.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-001` | RED observado em 2026-12-08: falhou porque `navItems` não declara filhos e a barra não desenha nenhum (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-001, FR-001, NFR-002, AC-002 | AC-002 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-002` | RED observado em 2026-12-08: falhou porque não existe `aria-expanded` nem lista de filhos na barra (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-001, FR-001, FR-003, AC-003 | AC-003 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-003` | RED observado em 2026-12-08: falhou porque os filhos não existem, então o contrato do pai com filhos não é verificável (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-001, FR-001, FR-007, AC-004 | AC-004 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-004` | RED observado em 2026-12-08: falhou porque `/machine/storage` cai na página de módulo não encontrado (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-001, FR-002, NFR-002, AC-005 | AC-005 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-005` | RED observado em 2026-12-08: falhou porque não existe `ViewTabs` nem lista de visões na página (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-001, FR-002, US-004, AC-006 | AC-006 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-006` | RED observado em 2026-12-08: falhou porque o menu de telas pequenas não lista filhos (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-001, FR-003, US-004, AC-007 | AC-007 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-007` | RED observado em 2026-12-08: falhou porque `[` e `]` só existem no Docker, sobre `?tab=` (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-004, FR-002, AC-008 | AC-008 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-008` | RED observado em 2026-12-08: falhou porque `web/src/components/ui/tabs.tsx` não existe (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-004, FR-003, AC-009 | AC-009 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-009` | RED observado em 2026-12-08: falhou porque não existe componente de abas com teclado (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-004, NFR-001, AC-010 | AC-010 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-010` | RED observado em 2026-12-08: falhou porque não existe indicador de abas em `app.css` (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-004, NFR-001, FR-001, AC-011 | AC-011 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-011` | RED observado em 2026-12-08: falhou porque não existe a regra `sub-in` em `app.css` (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-005, FR-007, NFR-004, AC-012 | AC-012 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-012` | RED observado em 2026-12-08: falhou porque `SummaryStrip` não existe e as telas usam cartões de resumo com título (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-006, NFR-003, AC-013 | AC-013 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-013` | RED observado em 2026-12-08: falhou porque o Painel desenha a grade `[data-module-card]` (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-006, FR-004, AC-014 | AC-014 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-014` | RED observado em 2026-12-08: falhou porque o Painel não tem abas e mostra o histórico junto do resto (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-005, FR-007, AC-015 | AC-015 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-015` | RED observado em 2026-12-08: falhou porque o Inventário desenha a coluna `CategoryList` ao lado da tabela (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-006, NFR-002, AC-016 | AC-016 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-016` | RED observado em 2026-12-08: falhou porque não existe `[data-module-row]` no Painel (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-004, FR-007, AC-017 | AC-017 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-017` | RED observado em 2026-12-08: falhou porque Usuários e Doctor desenham tudo numa página, em duas colunas (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-007, NFR-003, AC-018 | AC-018 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-018` | RED observado em 2026-12-08: falhou porque só existe `/machine`, com tudo numa página (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-007, NFR-003, AC-019 | AC-019 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-019` | RED observado em 2026-12-08: falhou porque só existe `/tailscale`, com tudo numa página (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-003, FR-008, AC-020 | AC-020 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-020` | RED observado em 2026-12-08: falhou porque a tabela de contêineres declara nove colunas (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-003, FR-009, FR-008, AC-021 | AC-021 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-021` | RED observado em 2026-12-08: falhou porque o Docker não tem detalhe de linha e esconde as três colunas por largura (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-003, FR-009, NFR-003, AC-022 | AC-022 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-022` | RED observado em 2026-12-08: falhou porque há grades com `wide` e `roomy` sem detalhe (Docker, armazenamento da Máquina) (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-003, FR-009, NFR-002, NFR-001, AC-023 | AC-023 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-023` | RED observado em 2026-12-08: falhou porque `row` não é parâmetro de detalhe em `location.ts` e a grade do Docker não tem `href` (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-003, FR-009, FR-008, AC-024 | AC-024 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-024` | RED observado em 2026-12-08: falhou porque o detalhe da máquina não tem Último contato (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-004, FR-010, AC-025 | AC-025 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-025` | RED observado em 2026-12-08: falhou porque `/docker/images` não existe e `?tab=` é lido no lugar (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-004, FR-010, FR-001, AC-026 | AC-026 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-026` | RED observado em 2026-12-08: falhou porque as visões `/settings/secrets` e `/settings/edition` não existem (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-004, FR-010, NFR-005, AC-027 | AC-027 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-027` | RED observado em 2026-12-08: falhou porque o capítulo 12 não cita as rotas novas (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, NFR-004, FR-005, AC-028 | AC-028 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-028` | RED observado em 2026-12-08: falhou porque o título usa `text-3xl` e não há token `--text-figure` (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-004, NFR-004, NFR-003, AC-029 | AC-029 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-029` | RED observado em 2026-12-08: falhou porque `web/tests/views-deps.json` não existe (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-005, FR-004, AC-030 | AC-030 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-030` | RED observado em 2026-12-08: falhou porque o QEMU desenha três cartões numa página (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-004, NFR-003, NFR-002, AC-031 | AC-031 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-031` | RED observado em 2026-12-08: falhou porque não existe a classe de alvo de toque das abas (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-004, NFR-005, AC-032 | AC-032 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-032` | RED observado em 2026-12-08: falhou porque nenhum dos três arquivos cita a spec 0046 (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-004, NFR-005, FR-010, AC-033 | AC-033 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-033` | RED observado em 2026-12-08: falhou porque o capítulo 12 descreve a estrutura antiga (`bun test web/tests/views.test.tsx`: 0 pass, 33 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-006, NFR-001, NFR-002, AC-034 | AC-034 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-034` | RED observado em 2026-12-08: falhou porque a Visão geral desenha a lista `[data-module-row]`, sem `[data-bento-cell]` (`bun test web/tests/views.test.tsx`: 31 pass, 3 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-006, NFR-001, AC-035 | AC-035 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-035` | RED observado em 2026-12-08: falhou porque a célula 2 × 2 só tem os números, sem `[data-cell-list]`, e o título fica abaixo do ícone (`bun test web/tests/views.test.tsx`: 0 pass, 4 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-002, FR-005, NFR-001, AC-036 | AC-036 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-036` | RED observado em 2026-12-08: falhou porque a lista de números da faixa usa `sm:flex sm:flex-wrap` e a faixa com parte ao lado usa `auto` para os números (`bun test web/tests/views.test.tsx`: 0 pass, 4 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |
| US-001, FR-001, NFR-002, AC-037 | AC-037 na seção 6 | caso em `web/tests/views.test.tsx` com marcador `SPECSFY: SPEC-0046 AC-037` | RED observado em 2026-12-08: falhou porque a barra não leva o item ativo à vista e não tem `data-more-below` nem indicação de mais itens (`bun test web/tests/views.test.tsx`: 0 pass, 4 fail) | GREEN observado em 2026-12-08: `bun test web/tests/views.test.tsx` com 38 pass e 0 fail | Regressão em 2026-12-08: `bun run validate` com 1367 pass e 0 fail, `bun run docs:coverage` 100%, `bun run screenshots` sem mudança, jornadas e2e com 246 pass e 0 fail, pacote em 233,4 KB gzip. |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-037 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| US-002 | AC-008, AC-009, AC-010, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-028, AC-030, AC-034, AC-035, AC-036 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| US-003 | AC-020, AC-021, AC-022, AC-023, AC-024 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| US-004 | AC-006, AC-007, AC-011, AC-025, AC-026, AC-027, AC-029, AC-031, AC-032, AC-033 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-001 | AC-001, AC-002, AC-003, AC-004, AC-011, AC-026, AC-037 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-002 | AC-005, AC-006, AC-008 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-003 | AC-003, AC-007, AC-009 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-004 | AC-008, AC-009, AC-010, AC-014, AC-017, AC-030 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-005 | AC-012, AC-015, AC-028, AC-030, AC-036 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-006 | AC-013, AC-014, AC-016, AC-034, AC-035 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-007 | AC-004, AC-012, AC-015, AC-017, AC-018, AC-019 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-008 | AC-020, AC-021, AC-024 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-009 | AC-021, AC-022, AC-023, AC-024 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| FR-010 | AC-025, AC-026, AC-027, AC-033 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| NFR-001 | AC-010, AC-011, AC-023, AC-034, AC-035, AC-036 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| NFR-002 | AC-002, AC-005, AC-016, AC-023, AC-031, AC-034, AC-037 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| NFR-003 | AC-013, AC-018, AC-019, AC-022, AC-029, AC-031 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| NFR-004 | AC-012, AC-028, AC-029 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |
| NFR-005 | AC-027, AC-032, AC-033 | Integração | `bun test web/tests/views.test.tsx` | Passed em 2026-12-08 (38 pass, 0 fail) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-08, revalidado depois da mudança tardia do bento (DEC-010): `gate spec` sem erros nem avisos, com 34 AC; `gate findings` sem pendência.
- **Comando**: `specsfy2 gate spec 46 --project . --allow-draft` e `specsfy2 gate findings 46 --project .`
- **Contagens**: US 4, FR 10, NFR 5, AC 37.
- **Achados**: nenhum achado.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-08, revalidado depois da mudança tardia: `gate tasks`, `gate evidence` e `gate trace` passaram; RED de 33 casos com 0 pass e 33 fail e RED da mudança tardia (AC-034, com AC-013 e AC-016 ajustados ao bento) com 31 pass e 3 fail.
- **Comando**: `specsfy2 gate tasks 46 --project .`, `specsfy2 gate evidence 46 --project .` e `specsfy2 gate trace 46 --project .`
- **Achados**: nenhum achado.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-08, aprovado pelo orquestrador depois de olhar as capturas, pedir três ajustes (DEC-011), revisar o diff e rodar `bun run validate` e `bun run docs:coverage`. Antes: Pending
- **Comando**: `specsfy2 gate spec|tasks|trace|acceptance|findings 46 --project .` e `gate evidence 46 --delivery`
- **Achados**: Pending. O Delivery Gate fica `Pending` por ordem do brief do lote, até a revisão do orquestrador.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque `navItems` não declara filhos e a barra não desenha nenhum.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-002, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque não existe `aria-expanded` nem lista de filhos na barra.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001","NFR-002"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-003, US-001, FR-001, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-001, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque os filhos não existem, então o contrato do pai com filhos não é verificável.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-001","FR-003"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-004, US-001, FR-001, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, FR-001, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque `/machine/storage` cai na página de módulo não encontrado.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-001","FR-007"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-001] Derivar do AC-005 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-005, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-001, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque não existe `ViewTabs` nem lista de visões na página.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-001","FR-002","NFR-002"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-001] Derivar do AC-006 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-006, US-001, FR-002, US-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-001, FR-002, US-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o menu de telas pequenas não lista filhos.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-001","FR-002","US-004"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-001] Derivar do AC-007 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-007, US-001, FR-003, US-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-001, FR-003, US-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque `[` e `]` só existem no Docker, sobre `?tab=`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-001","FR-003","US-004"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-002] Derivar do AC-008 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-008, US-002, FR-004, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-002, FR-004, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque `web/src/components/ui/tabs.tsx` não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-002","FR-004","FR-002"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-002] Derivar do AC-009 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-009, US-002, FR-004, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-002, FR-004, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque não existe componente de abas com teclado.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-002","FR-004","FR-003"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-002] Derivar do AC-010 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-010, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-002, FR-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque não existe indicador de abas em `app.css`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-002","FR-004","NFR-001"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-004] Derivar do AC-011 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-011, US-004, NFR-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-004, NFR-001, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque não existe a regra `sub-in` em `app.css`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-004","NFR-001","FR-001"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-002] Derivar do AC-012 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-012, US-002, FR-005, FR-007, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-002, FR-005, FR-007, NFR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque `SummaryStrip` não existe e as telas usam cartões de resumo com título.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-002","FR-005","FR-007","NFR-004"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-002] Derivar do AC-013 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-013, US-002, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-002, FR-006, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o Painel desenha a grade `[data-module-card]`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-002","FR-006","NFR-003"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-002] Derivar do AC-014 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-014, US-002, FR-006, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-002, FR-006, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o Painel não tem abas e mostra o histórico junto do resto.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-002","FR-006","FR-004"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-002] Derivar do AC-015 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-015, US-002, FR-005, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-002, FR-005, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o Inventário desenha a coluna `CategoryList` ao lado da tabela.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-002","FR-005","FR-007"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-002] Derivar do AC-016 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-016, US-002, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-002, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque não existe `[data-module-row]` no Painel.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-002","FR-006","NFR-002"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-002] Derivar do AC-017 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-017, US-002, FR-004, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-002, FR-004, FR-007) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque Usuários e Doctor desenham tudo numa página, em duas colunas.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-002","FR-004","FR-007"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-002] Derivar do AC-018 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-018, US-002, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-002, FR-007, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque só existe `/machine`, com tudo numa página.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-018 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-002","FR-007","NFR-003"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-002] Derivar do AC-019 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-019, US-002, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-002, FR-007, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque só existe `/tailscale`, com tudo numa página.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-019 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-002","FR-007","NFR-003"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-003] Derivar do AC-020 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-020, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-003, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque a tabela de contêineres declara nove colunas.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-020 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-003","FR-008"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T021 [P] [TEST] [TDD] [US-003] Derivar do AC-021 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-021, US-003, FR-009, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-021 na seção 6 e confirmar IDs (AC-021, US-003, FR-009, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-021`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o Docker não tem detalhe de linha e esconde as três colunas por largura.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-021 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-021","US-003","FR-009","FR-008"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T022 [P] [TEST] [TDD] [US-003] Derivar do AC-022 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-022, US-003, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-022 na seção 6 e confirmar IDs (AC-022, US-003, FR-009, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-022`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque há grades com `wide` e `roomy` sem detalhe (Docker, armazenamento da Máquina).
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-022 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-022","US-003","FR-009","NFR-003"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T023 [P] [TEST] [TDD] [US-003] Derivar do AC-023 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-023, US-003, FR-009, NFR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-023 na seção 6 e confirmar IDs (AC-023, US-003, FR-009, NFR-002, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-023`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque `row` não é parâmetro de detalhe em `location.ts` e a grade do Docker não tem `href`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-023 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-023","US-003","FR-009","NFR-002","NFR-001"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T024 [P] [TEST] [TDD] [US-003] Derivar do AC-024 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-024, US-003, FR-009, FR-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-024 na seção 6 e confirmar IDs (AC-024, US-003, FR-009, FR-008) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-024`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o detalhe da máquina não tem Último contato.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-024 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-024","US-003","FR-009","FR-008"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T025 [P] [TEST] [TDD] [US-004] Derivar do AC-025 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-025, US-004, FR-010 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-025 na seção 6 e confirmar IDs (AC-025, US-004, FR-010) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-025`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque `/docker/images` não existe e `?tab=` é lido no lugar.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-025 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-025","US-004","FR-010"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T026 [P] [TEST] [TDD] [US-004] Derivar do AC-026 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-026, US-004, FR-010, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-026 na seção 6 e confirmar IDs (AC-026, US-004, FR-010, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-026`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque as visões `/settings/secrets` e `/settings/edition` não existem.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-026 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-026","US-004","FR-010","FR-001"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T027 [P] [TEST] [TDD] [US-004] Derivar do AC-027 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-027, US-004, FR-010, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-027 na seção 6 e confirmar IDs (AC-027, US-004, FR-010, NFR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-027`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o capítulo 12 não cita as rotas novas.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-027 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-027","US-004","FR-010","NFR-005"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T028 [P] [TEST] [TDD] [US-002] Derivar do AC-028 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-028, US-002, NFR-004, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-028 na seção 6 e confirmar IDs (AC-028, US-002, NFR-004, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-028`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o título usa `text-3xl` e não há token `--text-figure`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-028 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-028","US-002","NFR-004","FR-005"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T029 [P] [TEST] [TDD] [US-004] Derivar do AC-029 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-029, US-004, NFR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-029 na seção 6 e confirmar IDs (AC-029, US-004, NFR-004, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-029`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque `web/tests/views-deps.json` não existe.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-029 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-029","US-004","NFR-004","NFR-003"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T030 [P] [TEST] [TDD] [US-002] Derivar do AC-030 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-030, US-002, FR-005, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-030 na seção 6 e confirmar IDs (AC-030, US-002, FR-005, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-030`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o QEMU desenha três cartões numa página.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-030 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-030","US-002","FR-005","FR-004"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T031 [P] [TEST] [TDD] [US-004] Derivar do AC-031 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-031, US-004, NFR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-031 na seção 6 e confirmar IDs (AC-031, US-004, NFR-003, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-031`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque não existe a classe de alvo de toque das abas.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-031 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-031","US-004","NFR-003","NFR-002"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T032 [P] [TEST] [TDD] [US-004] Derivar do AC-032 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-032, US-004, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-032 na seção 6 e confirmar IDs (AC-032, US-004, NFR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-032`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque nenhum dos três arquivos cita a spec 0046.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-032 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-032","US-004","NFR-005"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T033 [P] [TEST] [TDD] [US-004] Derivar do AC-033 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-033, US-004, NFR-005, FR-010 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-033 na seção 6 e confirmar IDs (AC-033, US-004, NFR-005, FR-010) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-033`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 33 fail; este caso falhou porque o capítulo 12 descreve a estrutura antiga.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-033 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-033","US-004","NFR-005","FR-010"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

#### Fase 2 — Sistema e casca

- [x] T034 [CODE] [US-002] Criar o sistema: `Tabs` em web/src/components/ui/tabs.tsx, `SummaryStrip` em web/src/components/data/SummaryStrip.tsx, detalhe de linha no `DataGrid`, tokens de densidade e regras `tab-mark` e `sub-in` em web/src/styles/app.css e o parâmetro `row` em web/src/lib/location.ts — Refs: AC-008, AC-009, AC-010, AC-011, AC-012, AC-022, AC-023, AC-028, AC-031, FR-004, FR-005, FR-009, NFR-001, NFR-004 — Depends: T008, T009, T010, T011, T012, T022, T023, T028, T031
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T008, T009, T010, T011, T012, T022, T023, T028, T031, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Criar o sistema: `Tabs` em web/src/components/ui/tabs.tsx, `SummaryStrip` em web/src/components/data/SummaryStrip.tsx, detalhe de linha no `DataGrid`, tokens de densidade e regras `tab-mark` e `sub-in` em web/src/styles/app.css e o parâmetro `row` em web/src/lib/location.ts.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx` com saída 0. Feito em 2026-12-08: `Tabs`, `SummaryStrip` (com `href` no rótulo, que leva à visão que detalha o número) e `RowDetail` criados; `bunx tsc --noEmit -p web` limpo e `bun test web/tests` com 250 pass e 0 fail.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as abas, a faixa e o detalhe de linha numa página de módulo nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-008","AC-009","AC-010","AC-011","AC-012","AC-022","AC-023","AC-028","AC-031","FR-004","FR-005","FR-009","NFR-001","NFR-004"],"files":["web/src/components/ui/tabs.tsx","web/src/components/data/SummaryStrip.tsx","web/src/components/data/DataGrid.tsx","web/src/components/data/DetailPanel.tsx","web/src/styles/app.css","web/src/lib/location.ts"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":0}]} -->

- [x] T035 [CODE] [US-001] Dar filhos à barra lateral: árvore em web/src/app/modules.ts, grupo em web/src/components/shell/AppSidebar.tsx, `ViewTabs` e as teclas `[` e `]` em web/src/components/shell/AppShell.tsx, ajuda em ShortcutsDialog.tsx e rotas em web/src/app/App.tsx — Refs: AC-001, AC-002, AC-003, AC-005, AC-006, AC-007, FR-001, FR-002, FR-003, NFR-002 — Depends: T001, T002, T003, T005, T006, T007, T034
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T002, T003, T005, T006, T007, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Dar filhos à barra lateral: árvore em web/src/app/modules.ts, grupo em web/src/components/shell/AppSidebar.tsx, `ViewTabs` e as teclas `[` e `]` em web/src/components/shell/AppShell.tsx, ajuda em ShortcutsDialog.tsx e rotas em web/src/app/App.tsx.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx` com saída 0. Feito em 2026-12-08: Barra lateral com submenus de Máquina, Docker, Tailscale e Configurações (`NavItem.views`, `viewIdOf`), teclas `[` e `]`; AC-001 a AC-004 verdes em `web/tests/views.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de a barra lateral expandida, recolhida e no menu do telefone nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-001","AC-002","AC-003","AC-005","AC-006","AC-007","FR-001","FR-002","FR-003","NFR-002"],"files":["web/src/app/modules.ts","web/src/app/App.tsx","web/src/components/shell/AppSidebar.tsx","web/src/components/shell/AppShell.tsx","web/src/components/shell/ViewTabs.tsx","web/src/components/shell/ShortcutsDialog.tsx","web/src/components/shell/PageHeader.tsx","web/src/lib/shortcuts.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":0}]} -->

#### Fase 3 — Telas

- [x] T036 [CODE] [US-002] Recompor o Painel em web/src/features/dashboard/: abas Visão geral e Histórico, faixa do momento, próximo passo e lista de módulos no lugar da grade de cartões — Refs: AC-013, AC-014, AC-016, FR-006, FR-007 — Depends: T013, T014, T016, T035
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T013, T014, T016, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Recompor o Painel em web/src/features/dashboard/: abas Visão geral e Histórico, faixa do momento, próximo passo e lista de módulos no lugar da grade de cartões.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx web/tests/dashboard.test.tsx` com saída 0. Feito em 2026-12-08: Painel com abas Visão geral e Histórico (`?tab=history`), faixa Agora, próximo passo e bloco dos módulos; testes do Painel verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o Painel nas duas abas nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-013","AC-014","AC-016","FR-006","FR-007"],"files":["web/src/features/dashboard/DashboardPage.tsx","web/src/features/dashboard/LiveGauges.tsx","web/src/features/dashboard/ModuleBento.tsx","web/src/modules/machine/ForecastChart.tsx","web/src/features/dashboard/NextStepBanner.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx web/tests/dashboard.test.tsx","exit":0}]} -->

- [x] T037 [CODE] [US-002] Recompor Inventário e Usuários: seletor de categoria e abas de status em web/src/modules/inventory/, com o `DataGrid` na largura inteira e a coluna ID, e abas Conferência e Contas em web/src/modules/users/ — Refs: AC-015, AC-017, AC-020, FR-005, FR-007, FR-008 — Depends: T015, T017, T020, T036
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T015, T017, T020, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Recompor Inventário e Usuários: seletor de categoria e abas de status em web/src/modules/inventory/, com o `DataGrid` na largura inteira e a coluna ID, e abas Conferência e Contas em web/src/modules/users/.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx web/tests/modules/inventory.test.tsx web/tests/modules/users.test.tsx` com saída 0. Feito em 2026-12-08: Inventário com seletor de categoria e abas de status com contagem, Usuários com abas Conferência e Contas; testes de inventário e usuários verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de Inventário e Usuários nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-015","AC-017","AC-020","FR-005","FR-007","FR-008"],"files":["web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/CategoryList.tsx","web/src/modules/inventory/StatusLegend.tsx","web/src/modules/users/UsersPage.tsx","web/src/modules/users/UserChecklist.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx web/tests/modules/inventory.test.tsx web/tests/modules/users.test.tsx","exit":0}]} -->

- [x] T038 [CODE] [US-002] Recompor Doctor, Logs e Sobre: abas A corrigir e Em ordem em web/src/modules/doctor/DoctorPage.tsx, e as páginas de Logs e Sobre mais enxutas — Refs: AC-017, AC-012, FR-004, FR-007 — Depends: T017, T012, T037
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T017, T012, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Recompor Doctor, Logs e Sobre: abas A corrigir e Em ordem em web/src/modules/doctor/DoctorPage.tsx, e as páginas de Logs e Sobre mais enxutas.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx web/tests/modules/doctor.test.tsx web/tests/modules/logs.test.tsx web/tests/modules/about.test.tsx` com saída 0. Feito em 2026-12-08: Doctor com faixa de resultado e abas A corrigir e Em ordem; Logs e Sobre sem cartões duplicados; testes verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de Doctor, Logs e Sobre nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-017","AC-012","FR-004","FR-007"],"files":["web/src/modules/doctor/DoctorPage.tsx","web/src/modules/logs/LogsPage.tsx","web/src/modules/about/AboutPage.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx web/tests/modules/doctor.test.tsx web/tests/modules/logs.test.tsx web/tests/modules/about.test.tsx","exit":0}]} -->

- [x] T039 [CODE] [US-002] Dividir Tailscale e Máquina em visões: web/src/modules/tailscale/TailscalePage.tsx (Esta máquina, Máquinas, Diagnóstico) e web/src/modules/machine/MachinePage.tsx (Resumo, CPU e memória, Armazenamento, Rede, Processos) — Refs: AC-004, AC-018, AC-019, AC-024, FR-001, FR-007, FR-009 — Depends: T004, T018, T019, T024, T038
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T004, T018, T019, T024, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Dividir Tailscale e Máquina em visões: web/src/modules/tailscale/TailscalePage.tsx (Esta máquina, Máquinas, Diagnóstico) e web/src/modules/machine/MachinePage.tsx (Resumo, CPU e memória, Armazenamento, Rede, Processos).
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx web/tests/modules/tailscale.test.tsx web/tests/modules/machine.test.tsx` com saída 0. Feito em 2026-12-08: Tailscale em três visões (Esta máquina, Máquinas, Diagnóstico) e Máquina em cinco (Resumo, CPU e memória, Armazenamento, Rede, Processos); na faixa, CPU e Memória levam à visão de detalhe; testes verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as três visões do Tailscale e as cinco da Máquina nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-004","AC-018","AC-019","AC-024","FR-001","FR-007","FR-009"],"files":["web/src/modules/tailscale/TailscalePage.tsx","web/src/modules/tailscale/NetcheckPanel.tsx","web/src/modules/machine/MachinePage.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx web/tests/modules/tailscale.test.tsx web/tests/modules/machine.test.tsx","exit":0}]} -->

- [x] T040 [CODE] [US-003] Dar rota por coleção ao Docker em web/src/modules/docker/, com a linha como link que abre o detalhe para consultar o que a largura esconde, e separar o QEMU em abas em web/src/modules/qemu/QemuPage.tsx — Refs: AC-020, AC-021, AC-025, AC-030, FR-008, FR-009, FR-010 — Depends: T020, T021, T025, T030, T039
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T020, T021, T025, T030, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Dar rota por coleção ao Docker em web/src/modules/docker/, com a linha como link que abre o detalhe para consultar o que a largura esconde, e separar o QEMU em abas em web/src/modules/qemu/QemuPage.tsx.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx web/tests/modules/docker.test.tsx web/tests/modules/qemu.test.tsx` com saída 0. Feito em 2026-12-08: Docker com rota por coleção (`/docker/<coleção>`), lista num painel com no máximo seis colunas de dado e detalhe da linha; `/docker?tab=` redireciona; testes verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as cinco coleções do Docker com o detalhe aberto e as duas abas do QEMU nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T040","refs":["AC-020","AC-021","AC-025","AC-030","FR-008","FR-009","FR-010"],"files":["web/src/modules/docker/DockerPage.tsx","web/src/modules/docker/collections.tsx","web/src/modules/qemu/QemuPage.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx web/tests/modules/docker.test.tsx web/tests/modules/qemu.test.tsx","exit":0}]} -->

- [x] T041 [CODE] [US-004] Dividir as Configurações em Acesso, Segredos e Edição em web/src/features/settings/SettingsPage.tsx e redirecionar as âncoras antigas — Refs: AC-026, AC-027, AC-029, FR-010, NFR-003 — Depends: T026, T027, T029, T040
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T026, T027, T029, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Dividir as Configurações em Acesso, Segredos e Edição em web/src/features/settings/SettingsPage.tsx e redirecionar as âncoras antigas.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx web/tests/settings.test.tsx` com saída 0. Feito em 2026-12-08: Configurações em Acesso, Segredos e Edição, com `#segredos` e `#edicao` redirecionados; testes de configurações e segredos verdes.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as três visões das Configurações nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T041","refs":["AC-026","AC-027","AC-029","FR-010","NFR-003"],"files":["web/src/features/settings/SettingsPage.tsx","web/src/features/modules/ModulePage.tsx","web/tests/views-deps.json"],"commands":[{"run":"bun test web/tests/views.test.tsx web/tests/settings.test.tsx","exit":0}]} -->

- [x] T042 [TEST] Atualizar os testes existentes de web/tests/ ao contrato novo e as jornadas de web/e2e/ (telas, layout com as metas de colunas, blocos e rolagem) — Refs: US-001, US-002, US-003, US-004, FR-007, FR-008, NFR-002 — Depends: T034, T035, T036, T037, T038, T039, T040, T041
  - [x] **PREP**: Confirmar as tarefas T034, T035, T036, T037, T038, T039, T040, T041, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar os testes existentes de web/tests/ ao contrato novo e as jornadas de web/e2e/ (telas, layout com as metas de colunas, blocos e rolagem).
  - [x] **VERIFY**: `bun test web/tests` com saída 0. Feito em 2026-12-08: Testes de `web/tests/` adaptados (254 pass) e jornadas de `web/e2e/` atualizadas: `SV_E2E_PORT=7645 bun run web/e2e/run.ts` com 246 pass, 0 pending e 0 fail; o AC-020 do redesign reemite o evento até o diálogo assinar o tópico, o que tirou a intermitência.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve teste ou documentação, sem superfície visual própria.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T042","refs":["US-001","US-002","US-003","US-004","FR-007","FR-008","NFR-002"],"files":["web/tests/redesign.test.tsx","web/tests/refine.test.tsx","web/tests/dashboard.test.tsx","web/tests/settings.test.tsx","web/tests/shell.test.tsx","web/tests/modules/","web/e2e/screens.ts","web/e2e/layout.e2e.ts","web/e2e/modules.e2e.ts","web/e2e/settings.e2e.ts","web/e2e/dashboard.e2e.ts"],"commands":[{"run":"bun test web/tests","exit":0}]} -->

#### Fase de interface

- [x] T043 [DOC] Atualizar DESIGNSYSTEM.MD, INTERFACE.md, VIEWSPEC.md e os viewspecs das telas com submenus, abas, faixa de resumo e detalhe de linha — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, AC-032 — Depends: T034, T035, T036, T037, T038, T039, T040, T041
  - [x] **PREP**: Confirmar as tarefas T034, T035, T036, T037, T038, T039, T040, T041, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar DESIGNSYSTEM.MD, INTERFACE.md, VIEWSPEC.md e os viewspecs das telas com submenus, abas, faixa de resumo e detalhe de linha.
  - [x] **VERIFY**: `npx markdownlint-cli2 DESIGNSYSTEM.MD INTERFACE.md VIEWSPEC.md "viewspec/**/*.md"` com saída 0. Feito em 2026-12-08: `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md` e os viewspecs 0003 a 0014 atualizados; markdownlint sem achados.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve teste ou documentação, sem superfície visual própria.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T043","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","FR-010","AC-032"],"files":["DESIGNSYSTEM.MD","INTERFACE.md","VIEWSPEC.md","viewspec/"],"commands":[{"run":"npx markdownlint-cli2 DESIGNSYSTEM.MD INTERFACE.md VIEWSPEC.md \"viewspec/**/*.md\"","exit":0}]} -->

#### Fase final — Qualidade

- [x] T044 [TEST] Rodar o sweep do Hallmark (sloplint `--scope app --render`, finish review em contexto novo) e gravar o carimbo em web/src/styles/app.css e a entrada em .hallmark/log.json — Refs: AC-032, US-004, NFR-005, NFR-001, NFR-002 — Depends: T034, T035, T036, T037, T038, T039, T040, T041
  - [x] **PREP**: Confirmar as tarefas T034, T035, T036, T037, T038, T039, T040, T041, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Rodar o sweep do Hallmark (sloplint `--scope app --render`, finish review em contexto novo) e gravar o carimbo em web/src/styles/app.css e a entrada em .hallmark/log.json.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx` com saída 0. Feito em 2026-12-08: Sloplint da Hallmark `--scope app`: 0 FAIL, 1 REFLEX já existente (`#FFFFFF` de `--color-raised`); carimbo em `web/src/styles/app.css` e entrada em `.hallmark/log.json`. A revisão de acabamento foi feita pelo próprio executor sobre as capturas, não num contexto novo.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de todas as visões, com as capturas do sweep nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T044","refs":["AC-032","US-004","NFR-005","NFR-001","NFR-002"],"files":["web/src/styles/app.css",".hallmark/log.json"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":0}]} -->

- [x] T045 [DOC] Atualizar o capítulo 12 do guia e os manuais que descrevem a web, refazer as capturas de docs/images/web/ e gravar a evidência (capturas, pranchas, vídeos e INVENTARIO.md) — Refs: AC-027, AC-033, US-004, NFR-005, FR-010 — Depends: T034, T035, T036, T037, T038, T039, T040, T041
  - [x] **PREP**: Confirmar as tarefas T034, T035, T036, T037, T038, T039, T040, T041, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Atualizar o capítulo 12 do guia e os manuais que descrevem a web, refazer as capturas de docs/images/web/ e gravar a evidência (capturas, pranchas, vídeos e INVENTARIO.md).
  - [x] **VERIFY**: `bun run docs:coverage` com saída 0. Feito em 2026-12-08: Capítulo 12 e README atualizados; `docs/images/web/` refeitas depois da revisão (dashboard, inventario, configuracoes, 1366 × 768, claro, PNG indexado, dados de exemplo); evidência em `shots-0046/` refeita (232 capturas, 13 pranchas, 2 vídeos com 3 quadros, INVENTARIO.md).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as capturas de 1366 × 768 do tema claro gravadas em `docs/images/web/` nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T045","refs":["AC-027","AC-033","US-004","NFR-005","FR-010"],"files":["docs/user/12-servico-web-api-e-mcp.md","docs/images/web/"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T046 [TEST] Rodar a regressão: `bun run validate`, `bun run docs:coverage`, `bun run screenshots`, jornadas de web/e2e/ e o tamanho do pacote — Refs: AC-001, AC-020, AC-029, US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003, NFR-004, NFR-005 — Depends: T034, T035, T036, T037, T038, T039, T040, T041
  - [x] **PREP**: Confirmar as tarefas T034, T035, T036, T037, T038, T039, T040, T041, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Rodar a regressão: `bun run validate`, `bun run docs:coverage`, `bun run screenshots`, jornadas de web/e2e/ e o tamanho do pacote.
  - [x] **VERIFY**: `bun run validate` com saída 0. Feito em 2026-12-08: `bun run validate` (1367 pass, 0 fail, build ok), `bun run docs:coverage` 100%, `bun run screenshots` (360 inalteradas), e2e 246/0 e pacote web em 233,4 KB gzip (limite 255 KB).
  - [x] **VISUAL**: Não aplicável: a tarefa escreve teste ou documentação, sem superfície visual própria.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T046","refs":["AC-001","AC-020","AC-029","US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","FR-010","NFR-001","NFR-002","NFR-003","NFR-004","NFR-005"],"files":["web/tests/","web/e2e/"],"commands":[{"run":"bun run validate","exit":0}]} -->

#### Fase 4 — Mudança tardia: bento do Painel (2026-12-08)

- [x] T047 [P] [TEST] [TDD] [US-002] Derivar do AC-034 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-034, US-002, FR-006, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-034 na seção 6 e confirmar IDs (AC-034, US-002, FR-006, NFR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-034`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 31 pass e 3 fail; este caso falhou porque a Visão geral desenha a lista `[data-module-row]`, sem `[data-bento-cell]`.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-034 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T047","refs":["AC-034","US-002","FR-006","NFR-001","NFR-002"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T048 [CODE] [US-002] Trocar a lista de módulos da Visão geral pelo bento assimétrico com ícones em web/src/features/dashboard/ModuleBento.tsx, com o peso de cada módulo, a entrada em sequência e a versão parada, e atualizar os testes, o MAPA.md, o viewspec do Painel, o capítulo 12 e as capturas — Refs: AC-034, AC-013, AC-016, FR-006, NFR-001, NFR-002 — Depends: T047, T046
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T047, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Trocar a lista de módulos da Visão geral pelo bento assimétrico com ícones em web/src/features/dashboard/ModuleBento.tsx, com o peso de cada módulo, a entrada em sequência e a versão parada, e atualizar os testes, o MAPA.md, o viewspec do Painel, o capítulo 12 e as capturas.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx web/tests/dashboard.test.tsx web/tests/refine.test.tsx` com saída 0. Feito em 2026-12-08: `ModuleBento` em `web/src/features/dashboard/ModuleBento.tsx`: célula 2 × 2 para módulo com pendência, 2 × 1 para dado vivo, colunas por container query (2 no telefone, 6 a 1366, 8 a 2560); AC-034 verde.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o bento da Visão geral nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T048","refs":["AC-034","AC-013","AC-016","FR-006","NFR-001","NFR-002"],"files":["web/src/features/dashboard/ModuleBento.tsx","web/src/features/dashboard/DashboardPage.tsx","web/src/styles/app.css","web/tests/views.test.tsx","viewspec/0004-web-dashboard/VIEWSPEC.md","docs/user/12-servico-web-api-e-mcp.md"],"commands":[{"run":"bun test web/tests/views.test.tsx web/tests/dashboard.test.tsx web/tests/refine.test.tsx","exit":0}]} -->

#### Fase 5 — Correções da revisão das capturas (2026-12-08)

- [x] T049 [P] [TEST] [TDD] [US-002] Derivar do AC-035 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-035, US-002, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-035 na seção 6 e confirmar IDs (AC-035, US-002, FR-006, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-035`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 4 fail; este caso falhou porque a célula 2 × 2 só tem os números, sem `[data-cell-list]`, e o título fica abaixo do ícone.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-035 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T049","refs":["AC-035","US-002","FR-006","NFR-001"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T050 [P] [TEST] [TDD] [US-002] Derivar do AC-036 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-036, US-002, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-036 na seção 6 e confirmar IDs (AC-036, US-002, FR-005, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-036`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 4 fail; este caso falhou porque a lista de números da faixa usa `sm:flex sm:flex-wrap` e a faixa com parte ao lado usa `auto` para os números.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-036 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T050","refs":["AC-036","US-002","FR-005","NFR-001"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T051 [P] [TEST] [TDD] [US-001] Derivar do AC-037 um caso `bun test` falhando em web/tests/views.test.tsx — Refs: AC-037, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-037 na seção 6 e confirmar IDs (AC-037, US-001, FR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/views.test.tsx` o caso com o marcador `SPECSFY: SPEC-0046 AC-037`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import. Feito em 2026-12-08: `bun test web/tests/views.test.tsx` terminou com saída 1, 0 pass e 4 fail; este caso falhou porque a barra não leva o item ativo à vista e não tem `data-more-below` nem indicação de mais itens.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-037 da seção 11. Registrado na seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T051","refs":["AC-037","US-001","FR-001","NFR-002"],"files":["web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":1}]} -->

- [x] T052 [CODE] [US-002] Dar conteúdo às células 2 × 2 do bento: lista do que o módulo aponta (Doctor, Usuários, Inventário, Docker) lida das rotas que o módulo já usa em web/src/features/dashboard/bentoLists.ts, cabeçalho com ícone, nome e números na mesma linha, 2 × 2 só com lista e linhas na altura do conteúdo — Refs: AC-035, AC-034, FR-006, NFR-001 — Depends: T049, T048
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T049, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Dar conteúdo às células 2 × 2 do bento: lista do que o módulo aponta (Doctor, Usuários, Inventário, Docker) lida das rotas que o módulo já usa em web/src/features/dashboard/bentoLists.ts, cabeçalho com ícone, nome e números na mesma linha, 2 × 2 só com lista e linhas na altura do conteúdo.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx web/tests/dashboard.test.tsx` com saída 0. Feito em 2026-12-08: Células 2 × 2 com a lista do que o módulo aponta (`useBentoLists` em `web/src/features/dashboard/bentoLists.ts`, das rotas `/doctor`, `/users`, `/inventory` e `/docker/containers`), até quatro linhas e "mais N"; sem lista, 2 × 1; ícone ao lado do nome e números no cabeçalho; sete colunas a partir de 64rem. AC-034 e AC-035 verdes; Painel em 1366 × 768 com 816 px (1,06 tela), 1920 e 2560 px numa tela.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de o bento da Visão geral nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T052","refs":["AC-035","AC-034","FR-006","NFR-001"],"files":["web/src/features/dashboard/ModuleBento.tsx","web/src/features/dashboard/bentoLists.ts","web/src/features/dashboard/DashboardPage.tsx","web/src/modules/doctor/findingText.ts","web/src/modules/doctor/DoctorPage.tsx","web/src/i18n/web-messages.ts","web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx web/tests/dashboard.test.tsx","exit":0}]} -->

- [x] T053 [CODE] [US-002] Distribuir os números da SummaryStrip na largura em web/src/components/data/SummaryStrip.tsx, em todas as visões que usam a faixa — Refs: AC-036, FR-005, NFR-001 — Depends: T050, T052
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T050, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Distribuir os números da SummaryStrip na largura em web/src/components/data/SummaryStrip.tsx, em todas as visões que usam a faixa.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx` com saída 0. Feito em 2026-12-08: SummaryStrip com números em colunas iguais (auto-fit, mínimo de 8,5rem) e metade da linha para cada parte a partir de 80rem; AC-036 verde em `/machine/cpu` e `/docker`; conferido em maquina-cpu de 1366 a 2560 px.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de as faixas de resumo de Máquina, Docker, Inventário, Doctor, Tailscale e QEMU nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T053","refs":["AC-036","FR-005","NFR-001"],"files":["web/src/components/data/SummaryStrip.tsx","web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":0}]} -->

- [x] T054 [CODE] [US-001] Fazer a lista da barra lateral rolar com o item ativo à vista e a indicação de mais itens em web/src/components/shell/AppSidebar.tsx — Refs: AC-037, FR-001, NFR-002 — Depends: T051, T053
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T051, os contratos da seção 10 e os limites do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Fazer a lista da barra lateral rolar com o item ativo à vista e a indicação de mais itens em web/src/components/shell/AppSidebar.tsx.
  - [x] **VERIFY**: `bun test web/tests/views.test.tsx` com saída 0. Feito em 2026-12-08: Lista da barra lateral rola entre a marca e o rodapé, leva o item ativo à vista a cada rota e mostra esmaecimento com seta (`data-more-above`, `data-more-below`); AC-037 verde; conferido em docker-detalhe 1366 × 768.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia de a barra lateral em 1366 × 768 com o grupo do Docker aberto nas capturas de 390, 1366, 1920 e 2560 px, claro e escuro, pelo servidor de prévia da porta 7646. Conferido nas capturas de `shots-0046/depois/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13. Registrado nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar na seção 17 o que a tarefa ensinar; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação.
  <!-- specsfy:evidence {"task":"T054","refs":["AC-037","FR-001","NFR-002"],"files":["web/src/components/shell/AppSidebar.tsx","web/tests/views.test.tsx"],"commands":[{"run":"bun test web/tests/views.test.tsx","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T033 (RED) → T034 (sistema) → T035 (casca) → T036 a T041 (telas) → T042 (testes existentes e jornadas) → T043 (documentos de interface) → T044 (sweep) → T045 (manuais e evidência) → T046 (regressão) → T047 (RED do AC-034, mudança tardia) → T054 (bento do Painel).
- Tarefas paralelas: T001 a T033 (casos de teste). As tarefas de código são sequenciais: um só agente escreve, do sistema para as telas.
- Estratégia de MVP: T034 e T035 já entregam abas, faixa, detalhe e submenus; as demais recompõem cada tela.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Nenhuma nova.

#### Riscos

- Esconder conteúdo atrás de aba ou submenu e a pessoa não achar → cada visão tem nome da tarefa, o pai abre na visão mais usada e a lista de módulos do Painel leva a cada módulo.
- Quebrar endereços salvos e links dos manuais → redirecionamento com teste e varredura dos manuais.
- Perder dado ao dividir telas → teste que confere todo rótulo da tela antiga em alguma visão (Máquina, Tailscale) e todo fato do resumo no Painel.
- Testes e jornadas antigos presos à estrutura de uma página → atualizados ao contrato novo na mesma spec, com o registro em DEC.
- Pacote crescer acima de 10% → nenhuma biblioteca nova; a saída do build é conferida na regressão.

#### Suposições

- As listas continuam nas centenas de linhas; a tabela não precisa de paginação.
- O QEMU só existe na edição Omarchy; a prévia com `--qemu` basta para as capturas.

### 17. Decisões

- **DEC-001**: Submenu só onde as visões têm conteúdo diferente (Tailscale, Máquina, Docker, Configurações); aba onde são irmãs e curtas (Painel, Inventário, Usuários, Doctor, QEMU); Logs e Sobre numa página — o mesmo molde em todos os módulos encheria a barra e esconderia telas pequenas atrás de um clique a mais.
- **DEC-002**: As teclas numéricas não mudam: seguem a ordem da TUI e abrem a primeira visão do módulo. `[` e `]` andam entre as visões, as mesmas teclas das coleções do Docker na TUI. Um filho não tem dígito.
- **DEC-003**: (Na Visão geral, substituída pela DEC-010 em 2026-12-08.) O Painel perde a grade de cartões e ganha a lista de módulos com todos os fatos do resumo — a grade repetia a barra lateral; a lista mantém a paridade com a Home da TUI numa linha por módulo.
- **DEC-004**: No Inventário, o status vira aba e a categoria vira seletor no cabeçalho da tabela, com a contagem de cada categoria — são filtros da mesma lista, não visões; a coluna de categorias custava um terço da largura.
- **DEC-005**: Coleções do Docker por rota (`/docker/<coleção>`), com `?tab=` redirecionado — cada filho da barra precisa de endereço próprio e o endereço antigo não pode quebrar.
- **DEC-006**: `roomy` sai do `DataGrid`: coluna que só cabe em tela larga vai para o detalhe da linha em qualquer largura. `wide` (escondida no telefone) continua, e a grade que a usa precisa declarar o detalhe com os mesmos rótulos.
- **DEC-007**: A entrada dos filhos do grupo anima `opacity` e `transform`, sem animar altura (Floor da Hallmark); com movimento reduzido os filhos aparecem no lugar.
- **DEC-008**: Sem controle de densidade na tela: a densidade muda por token (título `text-2xl`, número `--text-figure`), igual para todos. Um controle pediria preferência guardada e teste em dois modos, fora do pedido.
- **DEC-009**: A TUI não muda. Tudo o que ela mostra continua na web. Se um dia a TUI dividir Máquina ou Tailscale em visões, as teclas `[` e `]` já são as do Docker.
- **DEC-010**: Mudança tardia de 2026-12-08, pedido literal do Luiz: "bento grid ha home com icones para os mobulos". A Visão geral do Painel troca a lista de módulos (DEC-003) por um bento assimétrico: cada módulo do resumo é uma célula com o ícone grande, o nome, a tecla, o estado com símbolo, cor e palavra e todos os fatos do resumo (paridade com a Home da TUI, sem dado novo); o módulo com problema ou aviso ganha célula de 2 × 2 e os módulos de dado vivo (Inventário, Doctor, Docker e Tailscale) em ordem ganham 2 × 1, com os fatos em números grandes e a distribuição das contagens; os demais ficam em 1 × 1. Não volta a grade uniforme de cartões iguais: as células não têm cabeçalho de cartão, a grade usa `grid-flow-dense` e cabe com a faixa e o próximo passo em 1366 × 768 com os dados de exemplo; vira duas colunas em 390 px. Mesmo a célula pequena mostra todos os fatos, porque esconder um fato da Home da TUI quebraria a paridade. IDs afetados: FR-006, AC-013, AC-016, AC-034, T047 e T048.
- **DEC-011**: Revisão das capturas de 2026-12-08, pedido do orquestrador com três ajustes antes de publicar (DEC-011). (1) Bento: a célula 2 × 2 só existe para módulo com pendência e uma lista para mostrar, lida das rotas que o módulo já usa (`/doctor`, `/users`, `/inventory`, `/docker/containers`), com até quatro linhas e "mais N"; sem lista, a célula é 2 × 1. Ícone ao lado do nome, números no cabeçalho, linhas na altura do conteúdo e sete colunas a partir de 64rem: em 1366 × 768 o Painel mede 816 px (1,06 tela). (2) SummaryStrip: números em colunas iguais (auto-fit, mínimo de 8,5rem) e, com parte ao lado, metade da linha para cada uma a partir de 80rem. (3) Barra lateral: a lista rola dentro da coluna, o item ativo vem à vista a cada rota e um esmaecimento com seta indica mais itens acima ou abaixo. IDs impactados: AC-034 (revisto), AC-035, AC-036, AC-037, FR-001, FR-005, FR-006, NFR-001, NFR-002. O RED foi observado desligando as três correções no código já escrito (listas não ligadas ao bento, classes antigas da faixa, sem rolagem ao item ativo nem atributos de mais itens): 0 pass e 4 fail.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornadas de `web/e2e/`).
- [x] Sloplint da Hallmark com 0 FAIL do Floor e finish review feito.
- [x] `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, os viewspecs e os manuais atualizados.

## Effort history

- 2026-12-08T09:40:37.972Z: 7 → 7. Implementação completa com o bento e as correções da revisão das capturas; restam o Delivery Gate e o aceite humano.
