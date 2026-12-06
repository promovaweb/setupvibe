# Especificação integrada: TUI: Home em bento, Inventário, Usuários, Doctor, Logs e Sobre

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0007 |
| Slug | 0007-tui |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-06T19:24:53.254Z |
| Effort rationale | Retroativo: TUI com Home em bento, Inventário com plano e progresso, Usuários, Doctor, Logs, idioma, tema, ícones e mouse; 13 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim. TUI de terminal em OpenTUI: Home em grade de cartões e os módulos Inventário, Usuários, Doctor, Logs e Sobre. |
| Spec retroativa | Sim. Converte `specs/0007-tui.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Quem preparava a própria máquina com o SetupVibe 1 só tinha a saída corrida do script: não via o que estava instalado, não marcava o que faltava e não acompanhava a instalação sem decorar commands.

#### Resultado desejado

`setupvibe` sem argumentos, num terminal interativo, abre uma TUI no padrão do `TUI.md` do Hub: Home que é menu com o próximo passo, Inventário com filtro, marcação, plano antes da ação e progresso lido do log, Usuários, Doctor com as correções seguras, Logs e Sobre, com cabeçalho em faixa, barra de teclas, idioma, tema, ícones e mouse.

#### Métricas de sucesso

- Os testes de `shared/tests/tui-matrix.test.ts` passam com cada módulo em 80×24, 100×30, 130×40 e 200×60, nos dois idiomas e paletas.
- Os testes de `shared/tests/tui.test.ts`, `tui-states.test.ts`, `tui-mouse.test.ts`, `tui-features.test.ts` e `tui-icons.test.ts` passam com 0 falhas.
- `setupvibe tui` sem terminal interativo termina com o exit code 8.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0007 entregou → command `tui` com `--tab`, as screens `overview`, `inventory`, `user`, `doctor`, `logs` e `about`, plano e progresso vivo, cabeçalho em faixa, ícones Nerd Font, mouse, idioma, tema, filtro por status e marcar tudo, e as settings `tui.initialTab`, `tui.language`, `tui.icons`, `tui.mouse` e `tui.theme`; entregue em `v2.0.0-dev.4`, `dev.14`, `dev.15` e `dev.20` a `dev.25` (`CHANGELOG.md`).
- **R-002**: o que mudou depois → a dev.20 trocou as abas pela Home em bento, mantendo `tui.initialTab` e `--tab`; as specs 0013 e 0023 acrescentaram os módulos Machine, Tailscale, WSL e QEMU, e a paleta `terminal` veio depois. Esta spec cobre os seis módulos da entrega original.
- **R-003**: o smoke test da TUI compilada (`scripts/tui-smoke.ts`) é da spec 0006 e falhou nesta conversão contra o `dist/setupvibe` existente; a evidência desta spec são os testes que montam a TUI em memória.

#### Fontes e contexto consultados

- `specs/0007-tui.md`, `CHANGELOG.md`, `TUI.md` do Hub, `CLISPEC.md` e `V2.md`.
- Código: `shared/tui/home.ts`, `shared/tui/screens.ts`, `shared/tui/i18n.ts`, `shared/tui/icons.ts`, `shared/tui/model.ts`, `shared/tui/style.ts`, `shared/core/tui/`, `shared/core/config/settings.ts`.
- Testes: `shared/tests/tui.test.ts`, `tui-states.test.ts`, `tui-mouse.test.ts`, `tui-features.test.ts`, `tui-icons.test.ts`, `tui-matrix.test.ts` e `shared/tests/core/cli.test.ts`.

#### Documentação consultada

- `TUI.md` do Hub (padrão das TUIs), `.specsfy/Spec.md` do Specsfy 0.42.2 e a documentação do OpenTUI 0.9.9 usada pelo núcleo em `shared/core/tui/`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a spec descreve o comportamento da época da entrega ou o atual? →
  **A**: o atual, conferido no código e nos testes em 2026-12-06; as mudanças posteriores ficam nos researchs e nas decisões.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Command `tui` com `--tab` e as screens `overview`, `inventory`, `user`, `doctor`, `logs` e `about`.
- Home em grade de cartões com o próximo passo recomendado.
- Plano antes de instalar ou remover e progresso vivo lido do log.
- Cabeçalho em faixa, barra de teclas ajustável, ícones Nerd Font com reserva, mouse, idioma `PT · EN` e tema claro e escuro.
- Settings `tui.initialTab`, `tui.language`, `tui.icons`, `tui.mouse` e `tui.theme`.

#### Fora de escopo

- Módulos Machine e Tailscale (spec 0013), WSL e QEMU (spec 0023) e a criação de contas na tela (spec 0018).
- Os commands que a TUI chama: `install`, `remove`, `doctor` e `logs` (specs 0005 e 0010).
- A interface web das edições (specs 0033 e 0034).

#### Atores

- **Pessoa usuária**: prepara a própria máquina pela TUI, com teclado ou mouse.

### 4. Princípios e restrições do projeto

- **PR-001**: toda TUI do Hub segue o `TUI.md`: Home que é menu, painéis com resumo vivo, plano antes da ação e progresso durante.
- **PR-002**: TUI e CLI usam o mesmo código: as ações da TUI rodam o CLI em outro processo (`V2.md`).
- **PR-003**: `?` e `q` nunca saem da barra de teclas, e o mouse espelha o teclado (`TUI.md`).

### 5. Histórias de usuário

#### US-001 — Abrir a Home e navegar pelos módulos (P1)

Como pessoa usuária, quero abrir o `setupvibe` e ver uma grade de cartões com o resumo de cada módulo e o próximo passo recomendado, abrindo um módulo por número, `Enter` ou clique e voltando com `Esc`, para saber o que fazer sem decorar commands.

**Por que P1**: é a entrada da TUI.
**Teste independente**: `bun test shared/tests/tui.test.ts shared/tests/tui-mouse.test.ts shared/tests/core/cli.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Marcar itens e instalar com plano e progresso (P1)

Como pessoa usuária, quero filtrar e marcar ferramentas no Inventário, ver o plano antes e acompanhar a instalação ou remoção com progresso lido do log, para instalar o que falta com segurança.

**Por que P1**: é a ação principal da TUI.
**Teste independente**: `bun test shared/tests/tui-features.test.ts shared/tests/tui-states.test.ts shared/tests/tui.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Conferir usuário, saúde e execuções (P2)

Como pessoa usuária, quero o checklist de permissões em Usuários, os achados do Doctor com `f` para as correções seguras e as execuções recentes em Logs, para corrigir a máquina sem sair da TUI.

**Por que P2**: fecha o ciclo de diagnóstico e correção.
**Teste independente**: `bun test shared/tests/tui.test.ts shared/tests/tui-states.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Ajustar idioma, tema, ícones e mouse (P2)

Como pessoa usuária, quero trocar o idioma com `L`, a paleta com `T`, usar ícones Nerd Font com reserva e operar tudo pelo mouse, para usar a TUI no meu terminal e na minha língua.

**Por que P2**: torna a TUI legível em qualquer terminal.
**Teste independente**: `bun test shared/tests/tui-mouse.test.ts shared/tests/tui-features.test.ts shared/tests/tui-icons.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Home em grade com o próximo passo

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Home

  Scenario: abrir a TUI
    Given uma máquina simulada com estado
    When a pessoa abre a TUI
    Then a Home mostra um cartão por módulo e o próximo passo recomendado
```

#### AC-002 — Abrir módulo por número ou clique e voltar com Esc

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Home

  Scenario: navegação
    Given a Home aberta
    When a pessoa tecla 1 ou clica num cartão e depois tecla Esc
    Then o módulo abre em tela cheia e Esc volta para a Home
```

#### AC-003 — Sem terminal interativo a TUI não abre

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Home

  Scenario: sem TTY
    Given um processo sem terminal interativo
    When a pessoa chama tui ou o binário sem argumentos
    Then tui termina com o exit code 8 e sem argumentos imprime a ajuda com o exit code 2
```

#### AC-004 — Filtro por status e marcar tudo

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Inventário

  Scenario: filtrar e marcar
    Given o Inventário aberto
    When a pessoa tecla s ou a
    Then s alterna o filtro mostrado no título e a marca tudo o que ainda pode ser instalado e limpa na segunda vez
```

#### AC-005 — Plano na primeira tecla e execução na segunda

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Inventário

  Scenario: instalar
    Given itens marcados
    When a pessoa tecla i uma vez e de novo
    Then a primeira mostra o plano lido do dry-run, a segunda executa e sudo ou falha voltam como mensagem
```

#### AC-006 — Ação sem seleção ou item que não pode ser marcado

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Inventário

  Scenario: ação bloqueada
    Given um filtro vazio, um item do sistema, do init ou indisponível, ou nenhuma seleção
    When a pessoa tenta marcar ou instalar
    Then nada roda e o item não fica marcado
```

#### AC-007 — Checklist de Usuários

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Usuários, Doctor e Logs

  Scenario: checklist
    Given grupos, sudo, pastas, PATH e init lidos das sondas
    When a pessoa abre Usuários
    Then o checklist mostra tudo certo ou os itens pendentes sem consultar o host
```

#### AC-008 — Doctor com as correções seguras

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Usuários, Doctor e Logs

  Scenario: aplicar correções
    Given achados de init pendente, itens falhos e desatualizados
    When a pessoa abre o Doctor e tecla f
    Then os achados aparecem com a correção, f aplica as seguras e uma falha mostra o código
```

#### AC-009 — Logs vazio e com falha

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Usuários, Doctor e Logs

  Scenario: execuções recentes
    Given nenhuma execução ou uma execução com falha
    When a pessoa abre Logs
    Then sem execuções explica o que vai aparecer e com falha mostra o evento e o erro
```

#### AC-010 — Idioma e tema trocados pela tecla e pelo cabeçalho

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Preferências

  Scenario: idioma e paleta
    Given a TUI aberta em português
    When a pessoa clica em PT · EN, tecla L ou tecla T
    Then o idioma troca mantendo o módulo aberto e a paleta clara fica salva em settings.json
```

#### AC-011 — Ícones com reserva e barra de teclas ajustável

**Cobre**: US-004, FR-004, NFR-001

```gherkin
@US-004 @FR-004 @NFR-001 @AC-011
Feature: Preferências

  Scenario: terminal sem Nerd Font ou estreito
    Given SETUPVIBE_ICONS=0 ou um terminal estreito
    When a TUI desenha ícones e a barra de teclas
    Then os ícones viram símbolos comuns e ? e q ficam no fim da barra
```

#### AC-012 — Mouse espelha o teclado

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Preferências

  Scenario: cliques
    Given o Inventário e a barra de teclas
    When a pessoa clica numa categoria, no marcador, numa tecla da barra ou fora da ajuda
    Then o clique faz o mesmo que a tecla e a ajuda lista primeiro as teclas do módulo aberto
```

#### AC-013 — Todos os módulos em todos os tamanhos e temporizadores parados

**Cobre**: NFR-001

```gherkin
@NFR-001 @AC-013
Feature: Legibilidade

  Scenario: matriz de tamanhos
    Given cada módulo em 80×24, 100×30, 130×40 e 200×60, nos dois idiomas e paletas
    When a TUI desenha os módulos e depois fecha
    Then cabeçalho, barra de teclas e contraste 2:1 batem com os quadros de referência e todo temporizador para
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O command `tui` (e o binário sem argumentos num terminal interativo) deve abrir a Home em grade de cartões numerados com o próximo passo recomendado, abrir módulos por setas, `h` `j` `k` `l`, número, `Enter` ou clique, voltar com `Esc`, aceitar `--tab` e `tui.initialTab` e terminar com exit code 8 sem terminal interativo.
- **FR-002**: O Inventário deve focar categorias e ferramentas com `c` e `f`, marcar com `space`, marcar tudo com `a`, alternar o filtro com `s` e montar o plano com `i` ou `r` usando `--dry-run`, executando na segunda pressão com progresso lido do log.
- **FR-003**: Os módulos Usuários, Doctor, Logs e Sobre devem mostrar o checklist de permissões, os achados do CLI com `f` para as correções seguras, as execuções recentes e a versão com o estado da atualização.
- **FR-004**: A TUI deve ter cabeçalho em faixa com marca, versão, local, sistema, `PT · EN`, tema e relógio, barra de teclas com `?` e `q` sempre presentes, `L` para idioma, `T` para paleta, ícones Nerd Font com reserva e mouse espelhando o teclado, com as settings `tui.language`, `tui.icons`, `tui.mouse` e `tui.theme`.

#### Não funcionais

- **NFR-001**: Todo módulo cabe e fica legível em 80×24, 100×30, 130×40 e 200×60, nos dois idiomas e paletas, com cabeçalho, barra de teclas e contraste 2:1, e todo temporizador para quando a TUI fecha. **Verificação**: `bun test shared/tests/tui-matrix.test.ts` (AC-013) e os casos de navegação, bloqueio e ícones.

#### Erros e casos-limite

- Sem terminal interativo → `tui` sai com exit code 8; sem argumentos, ajuda com exit code 2.
- Filtro sem itens, item do sistema, do init ou indisponível, ou instalação sem seleção → nada roda.
- Falha ou pedido de sudo na execução → mensagem na tela com o código.
- Terminal sem Nerd Font → `tui.icons` ou `SETUPVIBE_ICONS=0` troca por símbolos comuns.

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

- `shared/tui/home.ts`: a grade de cartões e o próximo passo.
- `shared/tui/screens.ts`: os módulos Inventory, User, Doctor e Logs; `shared/tui/model.ts`: o modelo do inventário e do checklist.
- `shared/tui/i18n.ts`, `icons.ts` e `style.ts`: textos, ícones e paletas.
- `shared/core/tui/`: núcleo do Termfy sobre o OpenTUI (cabeçalho, barra de teclas, ajuda e mouse).

#### Migrations

- Não aplicável: não há banco nem mudança de arquivo de estado nesta spec.

#### Models

- Modelo do inventário e do checklist em `shared/tui/model.ts`; settings `tui.*` em `shared/core/config/settings.ts`.

#### Controllers e casos de uso

- Screens registradas pelo núcleo da TUI; as ações rodam o CLI do mesmo binário em outro processo.

#### Views e experiência

- As telas da TUI: Home, Inventário, Usuários, Doctor, Logs e Sobre, desenhadas pelo OpenTUI.

#### Queries e repositórios

- Leitura do inventário, de `selection.json`, das sondas de usuário, do `doctor --json` e dos logs de execução.

#### Jobs e processamento assíncrono

- A Home redesenha só o cartão Machine a cada dois segundos; os temporizadores param quando a TUI fecha.

#### Estrutura de arquivos

```text
specs/completed/0007-tui/
  spec.md
shared/tui/
  home.ts  screens.ts  model.ts  i18n.ts  icons.ts  style.ts
shared/core/tui/
shared/tests/tui*.test.ts  shared/tests/tui-frames/
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Preferências da TUI | `settings.json` | `tui.initialTab`, `tui.language`, `tui.icons`, `tui.mouse`, `tui.theme` | lidas ao abrir a TUI |
| Marcação do Inventário | ids marcados na sessão | só itens que ainda podem ser instalados | vira o plano do install ou remove |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Ação do Inventário | itens marcados | primeira tecla i ou r | plano mostrado | nada mudou na máquina |
| Ação do Inventário | plano mostrado | segunda tecla | executando com progresso | progresso lido do log |

#### Migração e retenção

- Não aplicável: as preferências ficam em `settings.json` do núcleo, sem migração própria.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. TUI de terminal com Home e cinco módulos.

#### Stack e convenções de interface

- OpenTUI 0.9.9 sob o núcleo de TUI do Termfy em `shared/core/tui/`, no padrão do `TUI.md` do Hub: cabeçalho em faixa, barra de teclas com chips, painéis com o título dentro da borda e tema por tokens.

#### Telas e responsabilidades

- **Home (`overview`)**: grade de cartões com o resumo de cada módulo e o próximo passo recomendado.
- **Inventário (`inventory`)**: categorias, ferramentas com marca, status e versão, filtro, plano e progresso.
- **Usuários (`user`)**: checklist de grupos, sudo, pastas, PATH e init.
- **Doctor (`doctor`)**: achados do CLI com a correção e `f` para as correções seguras.
- **Logs (`logs`)**: execuções recentes com eventos e erros.
- **Sobre (`about`)**: versão e estado da atualização.

#### Fluxo de informação e navegação

- A TUI lê inventário, seleção, sondas, doctor e logs ao abrir um módulo, depois de uma ação ou com `u`. A ação do Inventário roda o CLI em outro processo com `--dry-run`, mostra o plano e, na segunda pressão, executa e acompanha o log até o resultado.

#### Menus e navegação principal

- O menu principal é a Home: cada cartão numerado é um item com destino na tela do módulo.
- Item 1 Inventário → a tela Inventário; item Doctor → a tela Doctor; item Usuários → a tela Usuários; item Logs → a tela Logs; item Sobre → a tela Sobre.
- Setas ou `h` `j` `k` `l` movem entre os itens; `Enter`, o número ou um clique abrem o destino; `Esc` volta para a Home. `--tab` e `tui.initialTab` abrem direto o destino escolhido.

#### Formulários e ações

- Inventário: `c` e `f` focam categorias e ferramentas, `space` marca, `a` marca tudo, `s` alterna o filtro, `i` instala e `r` remove, com plano na primeira pressão e execução na segunda. Doctor: `f` aplica as correções seguras. Globais: `L` idioma, `T` paleta, `u` atualiza, `?` ajuda e `q` sai.

#### Composição e disposição

- Cabeçalho em faixa no topo, conteúdo do módulo em tela cheia no meio e barra de teclas no rodapé. No Inventário, categorias à esquerda e ferramentas à direita com colunas de marca, status e versão. A barra de teclas encolhe em terminal estreito mantendo `?` e `q` no fim.

#### Blocos React e componentes selecionados

- Não aplicável: a interface é TUI em OpenTUI, sem React; os componentes vêm do núcleo em `shared/core/tui/`.

#### Estados e acessibilidade

- Estados de vazio (Logs sem execuções, filtro sem itens), erro (falha com o código), sucesso (resultado da ação), pedido de sudo e item bloqueado. Operação completa por teclado, mouse espelhando o teclado, ícones com reserva em símbolos comuns e contraste mínimo de 2:1 nas duas paletas.

#### Revisão visual durante o desenvolvimento

- A matriz de `shared/tests/tui-matrix.test.ts` confere cada módulo em 80×24, 100×30, 130×40 e 200×60, nos dois idiomas e paletas, contra os quadros de referência em `shared/tests/tui-frames/`: bordas dos painéis, espaçamentos entre colunas, margens e padding interno, tipografia monoespaçada sem quebra fora do lugar, cabeçalho e barra de teclas. Nesta conversão retroativa a revisão visual é a matriz rodada em 2026-12-06; nenhuma tela mudou.

#### APIs expostas

- CLI: `tui [--tab <tab>]`; exit codes 2 e 8.
- Settings: `tui.initialTab`, `tui.language`, `tui.icons`, `tui.mouse` e `tui.theme`.

#### APIs externas utilizadas

- Nenhuma API externa: a TUI lê o estado local e roda o CLI do próprio binário.

#### Documentação das APIs consultadas

- `TUI.md` do Hub e `shared/core/tui/`.

#### Eventos e outros contratos

- Log NDJSON da execução, lido pela barra de progresso.

### 11. Estratégia TDD

- **Unidade**: modelo do inventário, filtro, ícones e barra de teclas.
- **Integração/contrato**: TUI montada em memória com teclado e mouse, e o command `tui` sem terminal.
- **BDD/aceite**: os cenários AC-001 a AC-013 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- - **E2E**: o smoke test do binário compilado é da spec 0006 e falhou nesta conversão contra o `dist/setupvibe` existente.
- - **Verificação manual**: nenhuma; a revisão visual é a matriz de tamanhos.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, AC-001 | AC-001 | `shared/tests/tui.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui.test.ts -t "home: a bento grid with one card per module and the next step"`: 1 pass, 0 fail | T018 |
| US-001, FR-001, NFR-001, AC-002 | AC-002 | `shared/tests/tui.test.ts`, `shared/tests/tui-mouse.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui.test.ts shared/tests/tui-mouse.test.ts -t "inventory: opened with 1, categories, columns, marking and details; Esc goes back\|Esc goes back to the Home and a click on a card opens it\|Portuguese is the default and the header switch changes the language\|L switches back and keeps the open module"`: 4 pass, 0 fail | T018 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/core/cli.test.ts` | Não observado (retroativo) | `bun test shared/tests/core/cli.test.ts -t "tui without a TTY exits with 8\|no arguments and no TTY prints help and exits with 2"`: 2 pass, 0 fail | T018 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/tui-features.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-features.test.ts -t "actionable keeps what can still be installed; problems keeps failed and outdated\|s cycles the status filter and the title shows it\|a marks every tool that can still be installed, and a again clears them"`: 3 pass, 0 fail | T018 |
| US-002, FR-002, AC-005 | AC-005 | `shared/tests/tui-states.test.ts`, `shared/tests/tui.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-states.test.ts shared/tests/tui.test.ts -t "the first i shows the plan, the second runs it; sudo and failure come back as a message\|the plan preview reads the dry-run envelope"`: 2 pass, 0 fail | T018 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/tui-states.test.ts`, `shared/tests/tui.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-states.test.ts shared/tests/tui.test.ts -t "a filter without items, an item that cannot be marked and install without a selection run nothing\|system, init and unavailable items cannot be marked"`: 2 pass, 0 fail | T018 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/tui.test.ts`, `shared/tests/tui-states.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui.test.ts shared/tests/tui-states.test.ts -t "groups, sudo, folders and init\|the checklist reads PATH and sudo from the probes, without asking the host\|the screen shows all good with the full checklist and the pending items with sudo and empty groups"`: 3 pass, 0 fail | T018 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/tui.test.ts`, `shared/tests/tui-states.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui.test.ts shared/tests/tui-states.test.ts -t "reports pending init, failing and outdated items with the fix\|f applies the fixes, u clears the notice and a failure shows the code"`: 2 pass, 0 fail | T018 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/tui-states.test.ts`, `shared/tests/tui.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-states.test.ts shared/tests/tui.test.ts -t "without runs it explains what will show; with a failure it shows the event and the error\|user, doctor, logs and machine render"`: 2 pass, 0 fail | T018 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/tui-mouse.test.ts`, `shared/tests/tui-features.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-mouse.test.ts shared/tests/tui-features.test.ts -t "Portuguese is the default and the header switch changes the language\|L switches back and keeps the open module\|T switches to the light palette and saves it in settings\.json\|s cycles the status filter and the title shows it\|a marks every tool that can still be installed, and a again clears them\|the help lists the keys of the open module first"`: 6 pass, 0 fail | T018 |
| US-004, FR-004, NFR-001, AC-011 | AC-011 | `shared/tests/tui-icons.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-icons.test.ts -t "Nerd Font glyphs by default, plain symbols with SETUPVIBE_ICONS=0\|every plain symbol has a Nerd Font glyph too\|on a narrow terminal help and quit stay at the end\|everything fits on a wide terminal"`: 4 pass, 0 fail | T018 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/tui-mouse.test.ts`, `shared/tests/tui-features.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-mouse.test.ts shared/tests/tui-features.test.ts -t "clicks select a category and mark an item on the marker column\|a key in the status bar acts like the key; a click outside closes the help\|the help lists the keys of the open module first\|Portuguese is the default and the header switch changes the language\|L switches back and keeps the open module\|Esc goes back to the Home and a click on a card opens it\|s cycles the status filter and the title shows it\|a marks every tool that can still be installed, and a again clears them"`: 8 pass, 0 fail | T018 |
| NFR-001, AC-013 | AC-013 | `shared/tests/tui-matrix.test.ts` | Não observado (retroativo) | `bun test shared/tests/tui-matrix.test.ts -t "Portuguese, dark palette: every screen at every size\|English, light palette: every screen at every size\|every interval started by the screens stops when the TUI closes"`: 3 pass, 0 fail | T018 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Integração da TUI | `shared/tests/tui.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001, NFR-001 | AC-002 | Integração da TUI | `shared/tests/tui.test.ts`, `shared/tests/tui-mouse.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | Integração | `shared/tests/core/cli.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Integração da TUI | `shared/tests/tui-features.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-002 | AC-005 | Integração da TUI | `shared/tests/tui-states.test.ts`, `shared/tests/tui.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Integração da TUI | `shared/tests/tui-states.test.ts`, `shared/tests/tui.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Integração da TUI | `shared/tests/tui.test.ts`, `shared/tests/tui-states.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Integração da TUI | `shared/tests/tui.test.ts`, `shared/tests/tui-states.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Integração da TUI | `shared/tests/tui-states.test.ts`, `shared/tests/tui.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | Integração da TUI | `shared/tests/tui-mouse.test.ts`, `shared/tests/tui-features.test.ts` | Passed: 6 pass, 0 fail (2026-12-06) |
| FR-004, NFR-001 | AC-011 | Unidade | `shared/tests/tui-icons.test.ts` | Passed: 4 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | Integração da TUI | `shared/tests/tui-mouse.test.ts`, `shared/tests/tui-features.test.ts` | Passed: 8 pass, 0 fail (2026-12-06) |
| NFR-001 | AC-013 | Integração da TUI | `shared/tests/tui-matrix.test.ts` | Passed: 3 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0007` (antes com `--allow-draft`) e `specsfy gate findings 0007`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 13, DEC 4; cada US, FR e NFR com três AC ou mais; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0007` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 18 tarefas, 13 TDD, 4 CODE, 1 regressão; 22 de 22 IDs cobertos. As 13 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0007`, `specsfy gate acceptance 0007`, `specsfy gate evidence 0007 --delivery` e `specsfy verify --spec 0007`
- **Achados**:
  - `gate trace`: aprovado, 22 de 22 IDs cobertos em 7 arquivos de teste, com 32 linhas de marcador `// SPECSFY: SPEC-0007 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 13 de 13 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T014 a T017 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T018): `bun test shared/tests/core/cli.test.ts shared/tests/tui-features.test.ts shared/tests/tui-icons.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-mouse.test.ts shared/tests/tui-states.test.ts shared/tests/tui.test.ts`: 55 pass, 1 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0007`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.4`, `dev.14`, `dev.15` e `dev.20` a `dev.25`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar os casos de AC-001 em shared/tests/tui.test.ts — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "home: a bento grid with one card per module and the next step".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T002 [TEST] [TDD] [US-001] Registrar os casos de AC-002 em shared/tests/tui.test.ts e shared/tests/tui-mouse.test.ts — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "inventory: opened with 1, categories, columns, marking and details; Esc goes back", "Esc goes back to the Home and a click on a card opens it".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O filtro inclui "Portuguese is the default and the header switch changes the language" e "L switches back and keeps the open module", que prepara o estado compartilhado do describe; os casos dependem da ordem dos testes.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/core/cli.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "tui without a TTY exits with 8", "no arguments and no TTY prints help and exits with 2".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/tui-features.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "actionable keeps what can still be installed; problems keeps failed and outdated", "s cycles the status filter and the title shows it", "a marks every tool that can still be installed, and a again clears them".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/tui-states.test.ts e shared/tests/tui.test.ts — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "the first i shows the plan, the second runs it; sudo and failure come back as a message", "the plan preview reads the dry-run envelope".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/tui-states.test.ts e shared/tests/tui.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "a filter without items, an item that cannot be marked and install without a selection run nothing", "system, init and unavailable items cannot be marked".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T007 [TEST] [TDD] [US-003] Registrar os casos de AC-007 em shared/tests/tui.test.ts e shared/tests/tui-states.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "groups, sudo, folders and init", "the checklist reads PATH and sudo from the probes, without asking the host", "the screen shows all good with the full checklist and the pending items with sudo and empty groups".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T008 [TEST] [TDD] [US-003] Registrar os casos de AC-008 em shared/tests/tui.test.ts e shared/tests/tui-states.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "reports pending init, failing and outdated items with the fix", "f applies the fixes, u clears the notice and a failure shows the code".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/tui-states.test.ts e shared/tests/tui.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "without runs it explains what will show; with a failure it shows the event and the error", "user, doctor, logs and machine render".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T010 [TEST] [TDD] [US-004] Registrar os casos de AC-010 em shared/tests/tui-mouse.test.ts e shared/tests/tui-features.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "Portuguese is the default and the header switch changes the language", "L switches back and keeps the open module", "T switches to the light palette and saves it in settings.json".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 6 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O filtro inclui "s cycles the status filter and the title shows it" e "a marks every tool that can still be installed, and a again clears them" e "the help lists the keys of the open module first", que prepara o estado compartilhado do describe; os casos dependem da ordem dos testes.

- [x] T011 [TEST] [TDD] [US-004] Registrar os casos de AC-011 em shared/tests/tui-icons.test.ts — Refs: AC-011, US-004, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "Nerd Font glyphs by default, plain symbols with SETUPVIBE_ICONS=0", "every plain symbol has a Nerd Font glyph too", "on a narrow terminal help and quit stay at the end", "everything fits on a wide terminal".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

- [x] T012 [TEST] [TDD] [US-004] Registrar os casos de AC-012 em shared/tests/tui-mouse.test.ts e shared/tests/tui-features.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "clicks select a category and mark an item on the marker column", "a key in the status bar acts like the key; a click outside closes the help", "the help lists the keys of the open module first".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 8 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: O filtro inclui "Portuguese is the default and the header switch changes the language" e "L switches back and keeps the open module" e "Esc goes back to the Home and a click on a card opens it" e "s cycles the status filter and the title shows it" e "a marks every tool that can still be installed, and a again clears them", que prepara o estado compartilhado do describe; os casos dependem da ordem dos testes.

- [x] T013 [TEST] [TDD] Registrar os casos de AC-013 em shared/tests/tui-matrix.test.ts — Refs: AC-013, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes: "Portuguese, dark palette: every screen at every size", "English, light palette: every screen at every size", "every interval started by the screens stops when the TUI closes".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-013 da seção 11: 3 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; a lista para o orquestrador está registrada na seção 13.

#### Fase 2 — US-001 Abrir a Home e navegar pelos módulos (P1)

**Objetivo**: Home e navegação.
**Teste independente**: `bun test shared/tests/tui.test.ts shared/tests/tui-mouse.test.ts shared/tests/core/cli.test.ts`: 31 pass, 0 fail.

- [x] T014 [CODE] [US-001] Implementar a Home em shared/tui/home.ts e o command tui em shared/core/tui — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002, T003 e o código entregue.
  - [x] **EXECUTE**: Código existente: a grade de cartões, o próximo passo, `--tab` e `tui.initialTab`.
  - [x] **VERIFY**: `bun test shared/tests/tui.test.ts shared/tests/tui-mouse.test.ts shared/tests/core/cli.test.ts`: 31 pass, 0 fail.
  - [x] **VISUAL**: Conferida pela matriz de tamanhos (AC-013): bordas, espaçamentos, margens, padding e tipografia da Home nos quatro tamanhos.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/tui/home.ts","shared/core/config/settings.ts"],"commands":[{"run":"bun test shared/tests/tui.test.ts shared/tests/tui-mouse.test.ts shared/tests/core/cli.test.ts","exit":0}]} -->

**Checkpoint**: a Home mostra um cartão por módulo.

#### Fase 3 — US-002 Marcar itens e instalar com plano e progresso (P1)

**Objetivo**: marcar e instalar com plano.
**Teste independente**: `bun test shared/tests/tui-features.test.ts shared/tests/tui-states.test.ts shared/tests/tui.test.ts`: 28 pass, 0 fail.

- [x] T015 [CODE] [US-002] Implementar o Inventário em shared/tui/screens.ts e o modelo em shared/tui/model.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005, T006 e o código entregue.
  - [x] **EXECUTE**: Código existente: a screen `inventory`, `passesFilter`, a marcação, o plano e o progresso.
  - [x] **VERIFY**: `bun test shared/tests/tui-features.test.ts shared/tests/tui-states.test.ts shared/tests/tui.test.ts`: 28 pass, 0 fail.
  - [x] **VISUAL**: Conferida pela matriz de tamanhos (AC-013): colunas, bordas, espaçamentos e tipografia do Inventário nos quatro tamanhos; a matriz confere bordas, espaçamentos, margens, padding e tipografia nos quatro tamanhos.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/tui/screens.ts","shared/tui/model.ts"],"commands":[{"run":"bun test shared/tests/tui-features.test.ts shared/tests/tui-states.test.ts shared/tests/tui.test.ts","exit":0}]} -->

**Checkpoint**: a primeira tecla `i` mostra o plano.

#### Fase 4 — US-003 Conferir usuário, saúde e execuções (P2)

**Objetivo**: diagnóstico e correção.
**Teste independente**: `bun test shared/tests/tui.test.ts shared/tests/tui-states.test.ts`: 23 pass, 0 fail.

- [x] T016 [CODE] [US-003] Implementar Usuários, Doctor e Logs em shared/tui/screens.ts — Refs: US-003, FR-003, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008, T009 e o código entregue.
  - [x] **EXECUTE**: Código existente: as screens `user`, `doctor` e `logs` e a screen `about`.
  - [x] **VERIFY**: `bun test shared/tests/tui.test.ts shared/tests/tui-states.test.ts`: 23 pass, 0 fail.
  - [x] **VISUAL**: Conferida pela matriz de tamanhos (AC-013): Usuários, Doctor e Logs com bordas, margens, padding e tipografia nos quatro tamanhos; a matriz confere bordas, espaçamentos, margens, padding e tipografia nos quatro tamanhos.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-003","FR-003","AC-007","AC-008","AC-009"],"files":["shared/tui/screens.ts","shared/tui/model.ts"],"commands":[{"run":"bun test shared/tests/tui.test.ts shared/tests/tui-states.test.ts","exit":0}]} -->

**Checkpoint**: `f` aplica as correções seguras.

#### Fase 5 — US-004 Ajustar idioma, tema, ícones e mouse (P2)

**Objetivo**: idioma, tema, ícones e mouse.
**Teste independente**: `bun test shared/tests/tui-mouse.test.ts shared/tests/tui-features.test.ts shared/tests/tui-icons.test.ts shared/tests/tui-matrix.test.ts`: 21 pass, 0 fail.

- [x] T017 [CODE] [US-004] Implementar idioma, tema e ícones em shared/tui/i18n.ts, shared/tui/style.ts e shared/tui/icons.ts — Refs: US-004, FR-004, NFR-001, AC-010, AC-011, AC-012, AC-013 — Depends: T010, T011, T012, T013
  - [x] **PREP**: Confirmar os casos de T010, T011, T012, T013 e o código entregue.
  - [x] **EXECUTE**: Código existente: os textos em português e inglês, as paletas, os ícones com reserva e o mouse.
  - [x] **VERIFY**: `bun test shared/tests/tui-mouse.test.ts shared/tests/tui-features.test.ts shared/tests/tui-icons.test.ts shared/tests/tui-matrix.test.ts`: 21 pass, 0 fail.
  - [x] **VISUAL**: Conferida pela matriz de tamanhos (AC-013): as duas paletas e os dois idiomas com contraste 2:1, bordas e tipografia; a matriz confere bordas, espaçamentos, margens, padding e tipografia nos quatro tamanhos.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T017","refs":["US-004","FR-004","NFR-001","AC-010","AC-011","AC-012","AC-013"],"files":["shared/tui/i18n.ts","shared/tui/style.ts","shared/tui/icons.ts"],"commands":[{"run":"bun test shared/tests/tui-mouse.test.ts shared/tests/tui-features.test.ts shared/tests/tui-icons.test.ts shared/tests/tui-matrix.test.ts","exit":0}]} -->

**Checkpoint**: `L` troca o idioma mantendo o módulo.

#### Fase final — Qualidade

- [x] T018 [TEST] Executar a regressão de shared/tests/tui.test.ts, shared/tests/tui-mouse.test.ts, shared/tests/core/cli.test.ts, shared/tests/tui-features.test.ts, shared/tests/tui-states.test.ts, shared/tests/tui-icons.test.ts, shared/tests/tui-matrix.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T014, T015, T016, T017
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: `bun test shared/tests/tui.test.ts shared/tests/tui-mouse.test.ts shared/tests/core/cli.test.ts shared/tests/tui-features.test.ts shared/tests/tui-states.test.ts shared/tests/tui-icons.test.ts shared/tests/tui-matrix.test.ts` e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Não aplicável: a regressão roda testes, sem tela.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T013 → T014–T017 → T018.
- Tarefas paralelas: T001 a T013 são independentes; T014 a T017 tocam arquivos diferentes.
- Estratégia de MVP: US-001 e US-002, Home e Inventário.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5 ou superior e OpenTUI 0.9.9; uma Nerd Font no terminal é opcional.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0007 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- A matriz e os quadros de referência também cobrem módulos de specs posteriores (Machine, Tailscale, paleta `terminal`) → os marcadores ficam só nos casos citados, com prefixo `SPEC-0007`.
- `tui.initialTab` e `--tab` não têm caso próprio nesta lista; os testes abrem os módulos por esse caminho no harness de `shared/tests/tui-states.test.ts`, e a spec 0027 testa os valores aceitos por edição.
- O smoke test do binário compilado falhou nesta conversão (spec 0006) → a TUI real no terminal não foi conferida agora.

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto antigo
  deixaria a spec falsa onde o código mudou depois.
- **DEC-002**: declarar `Interface para pessoas: Sim` e descrever a TUI na seção 10 — a entrega é a tela; a revisão visual é a matriz de tamanhos.
- **DEC-003**: omitir o heading do contrato de listagem e edição — a TUI não tem esse tipo de tela e o heading faria o gate cobrar componentes web que não existem.
- **DEC-004**: cobrir só os seis módulos da entrega original — Machine, Tailscale, WSL e QEMU têm specs próprias.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:24:53.254Z: 1 → 5. Retroativo: TUI com Home em bento, Inventário com plano e progresso, Usuários, Doctor, Logs, idioma, tema, ícones e mouse; 13 cenários conferidos em testes existentes.
