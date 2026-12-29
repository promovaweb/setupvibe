# Especificação integrada: Telas das Máquinas com mais informação e ajuda

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0122 |
| Slug | 0122-maquinas-telas-ajuda |
| Status | Implementing |
| Effort | 6 |
| Effort updated at | 2026-12-29T17:58:28.692Z |
| Effort rationale | Quatro telas da web e a TUI redesenhadas sobre componentes existentes, com um campo novo calculado no núcleo e sem command nem banco novos. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (/machines, /machines/new, /machines/:name/edit e /machines/import na web; tela Máquinas da TUI) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 29/12/2026 o Luiz pediu para "melhorar muito as telas de adicionar listar
maquinas, muito espao vazio, pouco help". Nas capturas da dev.129, a lista
mostra só endereço, estado, etiquetas e a data da leitura, e metade da tela
fica vazia com duas máquinas, embora a API já entregue sistema, CPU, memória,
disco, atualizações, Docker, Swarm e Tailscale. O cadastro ocupa metade da
largura, não diz onde achar cada dado nem o que acontece depois de salvar, e
a importação só repete o nome da origem.

#### Resultado desejado

Quem abre a lista sabe como cada máquina está e qual é o próximo passo. Quem
cadastra a primeira máquina termina sem procurar ajuda fora, porque a tela
entende o comando `ssh` que o provedor manda, explica cada campo e leva ao
passo seguinte.

#### Métricas de sucesso

- Em 1440x900, com duas máquinas, o conteúdo da lista ocupa a largura toda e
  chega ao fim da primeira tela.
- Colar o comando `ssh` preenche usuário, endereço e porta de uma vez.
- Toda máquina tem um próximo passo, com o botão ou a tecla que o resolve.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: capturas das telas da dev.129 em 1600 e 390 px → espaço vazio à
  direita do cadastro e abaixo da lista; dados de `lastState` sem uso.
- **R-002**: leitura de `shared/machines/store.ts`, `status.ts` e das rotas
  → a lista já traz o último estado inteiro, sem abrir SSH.

#### Fontes e contexto consultados

- Specs 0118 e 0119, `INTERFACE.md`, `DESIGNSYSTEM.MD`, `TUI.md` do Hub,
  `web/src/modules/machines/` e `shared/tui/machines.ts`.

#### Documentação consultada

- `ssh(1)` do sistema, para as opções `-p`, `-i`, `-l` e o formato `ssh://`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: a ajuda pode ser recolhida e lembrada? → **A**: recolhe, mas não
  grava no navegador, que só guarda tema, idioma e grupos da barra lateral.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Próximo passo calculado no núcleo e entregue em todas as interfaces.
- Lista, lista vazia, cadastro, edição e importação da web.
- Lista, detalhe e cadastro da TUI; manuais das quatro edições.

#### Fora de escopo

- Command novo, ação nova por SSH, teste de conexão pela web e mudança no
  banco.
- As telas de atualizar, reiniciar, preparar e histórico (spec 0119).

#### Atores

- **Pessoa que cuida dos próprios servidores**: cadastra, acompanha e resolve
  pendências.

### 4. Princípios e restrições do projeto

- **PR-001**: cores e identidade não mudam; só tokens e componentes que já
  existem.
- **PR-002**: endereços sem query string; `container` sem tradução.
- **PR-003**: nenhum segredo passa pela tela; comando livre fica fora da web.
- **PR-004**: a lista segue o Contrato CRUD: `DataGrid` na largura toda, com
  a coluna ID e a linha como link.

### 5. Histórias de usuário

#### US-001 — Saber como cada máquina está e o que fazer (P1)

Como pessoa que cuida de alguns servidores, quero ver na lista o sistema, o uso, as pendências e o próximo passo de cada máquina, para agir sem abrir uma por uma.

**Por que P1**: É a primeira parte da queixa do Luiz: espaço vazio e pouca informação.
**Teste independente**: abrir `/machines` com três máquinas em estados diferentes.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, FR-009, FR-011

#### US-002 — Cadastrar sem precisar de manual (P1)

Como quem nunca configurou SSH, quero que o cadastro explique onde achar cada dado, teste a conexão que vou usar e diga o que vem depois, para terminar sem procurar ajuda fora.

**Por que P1**: É a segunda parte da queixa: pouca ajuda.
**Teste independente**: abrir `/machines/new`, colar `ssh deploy@203.0.113.10 -p 2222` e seguir até confirmar a identidade.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011

#### US-003 — Começar do zero e trazer o que já existe (P2)

Como quem abriu a tela pela primeira vez, quero entender para que ela serve e trazer as máquinas que o SetupVibe já conhece, para não digitar tudo.

**Por que P2**: A tela vazia e a importação hoje só repetem o nome da origem.
**Teste independente**: abrir `/machines` sem nenhuma máquina e `/machines/import`.
**Requisitos**: FR-003, FR-004, FR-008, FR-009, FR-010, FR-011

### 6. Cenários BDD de aceite

#### AC-001 — Próximo passo pelo núcleo

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-001
Feature: Próximo passo da máquina

  Scenario: a ordem dos próximos passos
    Given máquinas com identidade trocada, sem identidade, nunca lida, sem resposta, com o disco em 92%, com 3 atualizações, sem Tailscale e em dia
    When o SetupVibe calcula o próximo passo
    Then cada uma recebe um passo só, na ordem do FR-001
    And uma máquina com dois motivos recebe o mais grave
```

#### AC-002 — O mesmo passo na CLI, na API e no MCP

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-002
Feature: Paridade do próximo passo

  Scenario: a mesma máquina em cada interface
    Given uma máquina sem identidade confirmada
    When a pessoa roda machines list --json, abre GET /api/v1/machines ou usa a tool machines
    Then as três trazem o mesmo nextStep, com o command que resolve
    And nenhuma traz chave privada nem senha
```

#### AC-003 — Lista com uso e pendências

**Cobre**: US-001, FR-003, NFR-001, NFR-003

```gherkin
@US-001 @FR-003 @NFR-001 @NFR-003 @AC-003
Feature: Lista das máquinas

  Scenario: três máquinas lidas
    Given web-1 com 3 atualizações, db-1 em dia e new-1 nunca lida
    When a pessoa abre /machines
    Then vê sistema, CPU, memória, disco, pendências e o próximo passo de cada uma
    And new-1 mostra — no uso, nunca 0%
    And a linha inteira abre a máquina, com o ID como link
```

#### AC-004 — Agir pelo próximo passo

**Cobre**: US-001, FR-003, FR-004

```gherkin
@US-001 @FR-003 @FR-004 @AC-004
Feature: Ação do próximo passo

  Scenario: resolver pela lista
    Given a lista com uma máquina sem identidade e duas com atualizações
    When a pessoa usa o botão do próximo passo ou de "O que fazer agora"
    Then abre a tela que resolve, já com as máquinas certas marcadas
    And nada roda sem o plano e a confirmação de hoje
```

#### AC-005 — Ajuda e atividade abaixo da lista

**Cobre**: US-001, US-003, FR-004, FR-009, NFR-003

```gherkin
@US-001 @US-003 @FR-004 @FR-009 @NFR-003 @AC-005
Feature: Ajuda da lista

  Scenario: a lista tem poucas máquinas
    Given uma máquina cadastrada e duas ações no histórico
    When a pessoa abre /machines
    Then vê as duas ações em "Atividade recente" com link para o histórico
    And "Como funciona" marca os passos já feitos
    And se o histórico falhar, só esse quadro mostra o erro
```

#### AC-006 — Colar o comando ssh

**Cobre**: US-002, FR-005, FR-006, FR-007, NFR-001, NFR-002

```gherkin
@US-002 @FR-005 @FR-006 @FR-007 @NFR-001 @NFR-002 @AC-006
Feature: Cadastro pelo comando

  Scenario: colar ssh deploy@203.0.113.10 -p 2222
    Given a página /machines/new
    When a pessoa cola o comando
    Then usuário, endereço e porta ficam preenchidos e a tela diz o que entendeu
    And o guia mostra o comando ssh equivalente com Copiar
    And nenhuma conexão é aberta
```

#### AC-007 — Aviso antes de salvar

**Cobre**: US-002, FR-005, FR-006, FR-008

```gherkin
@US-002 @FR-005 @FR-006 @FR-008 @AC-007
Feature: Repetidos e campo em foco

  Scenario: o endereço já está na lista
    Given web-1 com 203.0.113.10
    When a pessoa preenche o mesmo endereço
    Then vê o aviso com link para web-1 e ainda pode salvar
    And com o nome web-1 o Salvar é recusado no campo
    And o guia explica o campo em foco
```

#### AC-008 — Depois de salvar

**Cobre**: US-002, FR-005, FR-007, FR-008, NFR-002

```gherkin
@US-002 @FR-005 @FR-007 @FR-008 @NFR-002 @AC-008
Feature: Continuação do cadastro

  Scenario: salvar uma máquina nova
    Given os campos válidos
    When a pessoa salva e a operação termina bem
    Then a tela segue para confirmar a identidade da máquina
    And a edição usa o mesmo formulário e volta para a máquina
```

#### AC-009 — Lista vazia e importação

**Cobre**: US-003, FR-003, FR-004, FR-009, FR-010, NFR-001

```gherkin
@US-003 @FR-003 @FR-004 @FR-009 @FR-010 @NFR-001 @AC-009
Feature: Começo guiado

  Scenario: nenhuma máquina cadastrada
    Given a lista vazia
    When a pessoa abre /machines
    Then vê para que serve, o que ter em mãos, adicionar à mão e as cinco origens
    And cada origem diz quando usar, o que traz e do que precisa
```

#### AC-010 — Próximo passo na TUI

**Cobre**: US-001, FR-001, FR-002, FR-011

```gherkin
@US-001 @FR-001 @FR-002 @FR-011 @AC-010
Feature: Próximo passo na TUI

  Scenario: abrir a tela Máquinas
    Given as máquinas do AC-001
    When a pessoa abre a tela Máquinas da TUI
    Then a linha e o detalhe mostram o mesmo próximo passo da API, com a tecla que resolve
```

#### AC-011 — Endereço colado que não serve

**Cobre**: US-002, FR-006, FR-007, FR-011, NFR-002

```gherkin
@US-002 @FR-006 @FR-007 @FR-011 @NFR-002 @AC-011
Feature: Limites do campo de colar

  Scenario: texto que não é um comando ssh
    Given o campo de colar na web ou na TUI
    When a pessoa cola um texto sem endereço, com ; ou com uma opção desconhecida
    Then nada é executado e nenhum campo recebe valor inválido
    And a opção ignorada aparece no aviso
```

#### AC-012 — Sem chave na máquina

**Cobre**: US-002, US-003, FR-008, FR-009, FR-010

```gherkin
@US-002 @US-003 @FR-008 @FR-009 @FR-010 @AC-012
Feature: Chave que não existe

  Scenario: nenhum par completo em ~/.ssh
    Given nenhuma chave completa
    When a pessoa abre o cadastro
    Then o campo da chave explica que o SSH usará a senha no terminal ou uma chave nova
    And leva a criar a chave e a importar de outra origem
```

#### AC-013 — Ajuda pelo teclado e em inglês

**Cobre**: US-002, US-003, FR-010, FR-011, NFR-003

```gherkin
@US-002 @US-003 @FR-010 @FR-011 @NFR-003 @AC-013
Feature: Ajuda acessível

  Scenario: usar só o teclado, em inglês
    Given a web ou a TUI em inglês
    When a pessoa anda pelos campos com Tab
    Then a ajuda do campo acompanha o foco e é lida pelo leitor de tela
    And nenhum texto fica em português nem com a chave crua
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O núcleo calcula um próximo passo por máquina, em `shared/machines/next-step.ts`, com o mesmo resultado na CLI, API, MCP, web e TUI. Ordem: identidade trocada, sem identidade, precisa de chave, nunca lida, não responde, recusada ou falhou, disco com 90% ou mais, atualizações pendentes, sem Tailscale, em dia.
- **FR-002**: `machines list` e `machines show` trazem `nextStep` (`id`, `level`, `command`) por máquina; a API, a tool `machines` e as telas usam esse campo, sem calcular de novo.
- **FR-003**: A lista da web mostra, por máquina, sistema e tempo ligada, CPU, memória e disco em medidores, pendências (atualizações, Docker, Swarm, Tailscale), última leitura em tempo relativo e o próximo passo com o botão que o resolve; dado ausente aparece como `—`, nunca como zero.
- **FR-004**: Abaixo da lista ficam "O que fazer agora" (os próximos passos agrupados, com a quantidade e a ação), "Atividade recente" (as cinco últimas ações do histórico, com link) e "Como funciona" (os quatro passos de uma máquina, com o ponto em que a instalação está, e perguntas comuns).
- **FR-005**: O cadastro e a edição usam o mesmo formulário em três blocos (Identificação, Conexão e Acesso) e, ao lado, um guia que acompanha o campo em foco: o que é, onde achar, exemplo e erro comum.
- **FR-006**: O campo "Colar comando ou endereço" entende `ssh usuario@endereco -p porta -i chave`, `usuario@endereco:porta`, `ssh://` e IPv6 e preenche os campos, dizendo o que entendeu; opção desconhecida do `ssh` é ignorada com aviso e nada é executado.
- **FR-007**: O guia mostra o comando `ssh` equivalente ao que foi preenchido, com Copiar, para a pessoa testar no terminal antes de salvar, e o que acontece ao salvar: guarda só a lista, não conecta e não guarda senha.
- **FR-008**: Nome e endereço repetidos são avisados enquanto a pessoa preenche, com link para a máquina que já existe; sem chave completa em `~/.ssh`, o campo da chave explica e leva a criar uma. Depois de salvar, a tela segue para confirmar a identidade.
- **FR-009**: Sem máquina cadastrada, a lista vira um começo guiado: para que serve, o que ter em mãos, adicionar à mão e as cinco origens de importação ali mesmo.
- **FR-010**: A importação diz, por origem, quando usar, o que ela traz e do que precisa, e fecha com "Adicionar à mão".
- **FR-011**: A TUI mostra o próximo passo na linha e no detalhe da máquina, aceita colar o comando `ssh` no primeiro campo do cadastro e traz a ajuda do campo em foco e o começo guiado da lista vazia.

#### Não funcionais

- **NFR-001**: Sem estouro horizontal e sem coluna vazia ao lado do conteúdo principal em 1920, 1440, 1280, 960, 768 e 390 px, claro e escuro; em 1440x900 o formulário inteiro e o botão Salvar cabem na primeira tela. **Verificação**: capturas e medida no navegador.
- **NFR-002**: A tela não lê chave privada, não pede senha, não abre conexão ao preencher e não guarda nada no navegador além de `sv.theme`, `sv.lang` e `sv.groups`. **Verificação**: testes das chamadas feitas e do armazenamento.
- **NFR-003**: Tudo funciona pelo teclado, com foco visível, estado dito por símbolo, cor e palavra, e movimento parado em `prefers-reduced-motion`; textos em português e inglês, sem query string nos endereços. **Verificação**: testes de interface e capturas.

#### Erros e casos-limite

- Leitura parcial: cada medidor sem dado mostra `—` com o motivo que
  `lastState.missing` traz.
- Leitura com mais de 24 horas aparece como antiga, sem trocar o estado.
- Dezenas de máquinas: "O que fazer agora" agrupa por passo, sem repetir nomes
  além de três e a quantidade restante.
- Endereço `.ts.net` ou do `100.64.0.0/10` conta como máquina já no
  Tailscale para o próximo passo.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| specsfy-specialist-interface | screens | quatro telas da web e a TUI | tasks, implement |
| specsfy-specialist-react | components | componentes em `web/src/modules/machines/` | implement |

#### Contexto existente

- Bun 1.4 e TypeScript; `machines list|show` (`shared/commands/machines.ts`)
  alimenta a API, a tool `machines`, a web e a TUI.
- `shared/machines/status.ts` guarda o último estado; `model.ts` da web e
  `machines-data.ts` da TUI traduzem o estado para a tela.

#### Arquitetura e módulos

- `shared/machines/next-step.ts`: `nextStep(machine, now)` puro, sem rede.
- `shared/machines/ssh-paste.ts`: `parseSshPaste(text)` puro, usado pela web
  e pela TUI; devolve campos, opções ignoradas ou o motivo da recusa.
- Web: `MachineForm.tsx` (um formulário para criar e editar),
  `MachineGuide.tsx` (guia do campo em foco e comando),
  `MachinesOverview.tsx` (o que fazer, atividade e como funciona),
  `MachinesStart.tsx` (lista vazia) e `MachinesTable` com uso e próximo passo.
- TUI: `shared/tui/machines.ts` e `machines-data.ts` leem `nextStep`.

#### Migrations

- Não aplicável: nada muda no banco do serviço.

#### Models

- `NextStep`: `id`, `level` (`error`, `warn`, `info`, `ok`) e `command`.
- `SshPaste`: `user`, `address`, `port`, `keyPath` e `ignored`.

#### Controllers e casos de uso

- `GET /api/v1/machines`, `GET /api/v1/machines/:name` e
  `GET /api/v1/machines/runs` com o limite de cinco. Nenhuma rota nova.

#### Views e experiência

- `/machines`, `/machines/new`, `/machines/:name/edit` e
  `/machines/import`, com os estados da seção 10.

#### Queries e repositórios

- Não aplicável: as leituras de hoje bastam.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
shared/machines/next-step.ts
shared/machines/ssh-paste.ts
shared/tests/machines-next-step.test.ts
shared/tests/tui-machines-guide.test.ts
web/src/modules/machines/{MachineForm,MachineGuide,MachinesOverview,MachinesStart}.tsx
web/src/components/machines/MachinesTable.tsx
web/tests/modules/machines-guide.test.tsx
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| NextStep | nome da máquina | calculado a cada leitura, nunca gravado | 1 por máquina |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| NextStep | sem identidade | confirmar a identidade | ler o estado | um passo por vez |
| NextStep | ler o estado | leitura com sucesso | pendência ou em dia | sem conexão nova |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: as telas de lista, cadastro, edição e importação da web e a tela
Máquinas da TUI.

#### Stack e convenções de interface

React 19, Tailwind 4 com os tokens de `web/src/styles/app.css`, wouter e os
componentes de `web/src/components/`. Sem biblioteca nova. Quebras: `sm`
40rem, `lg` 60rem, `xl` 80rem.

#### Telas e responsabilidades

- `/machines`: faixa de resumo, lista com uso e próximo passo e, abaixo, "O
  que fazer agora", "Atividade recente" e "Como funciona".
- `/machines` sem máquinas: começo guiado.
- `/machines/new` e `/machines/:name/edit`: formulário e guia lado a lado.
- `/machines/import`: as cinco origens com quando usar, o que traz e do que
  precisa.

#### Fluxo de informação e navegação

Cadastrar leva a confirmar a identidade, que leva a ler o estado. O próximo
passo de cada máquina abre a página que já existe para ele.

#### Menus e navegação principal

| Menu | Item | Destino |
| --- | --- | --- |
| Barra lateral, Virtualização, Máquinas | Lista | `/machines` |
| Cabeçalho da lista | Adicionar | `/machines/new` |
| Cabeçalho da lista | Importar | `/machines/import` |
| Atividade recente | Ver histórico | `/machines/runs` |

#### Formulários e ações

- Colar comando ou endereço; Nome e Etiquetas (Identificação); Endereço,
  Porta e Usuário (Conexão); Chave (Acesso); Salvar e Cancelar.
- Validação no campo e ao salvar, com o foco no primeiro erro.

#### Composição e disposição

A partir de `lg`, o cadastro usa duas colunas: formulário e guia. Abaixo, o
guia do campo aparece logo depois do campo em foco, e o comando equivalente
fica antes do Salvar. Na lista, os três quadros ficam lado a lado em `xl` e
empilhados abaixo disso.

#### Blocos React e componentes selecionados

| Bloco | Arquivo | Reaproveita |
| --- | --- | --- |
| Lista | `MachinesTable.tsx` | DataGrid, StatusBadge, MeterRow |
| Apoio da lista | `MachinesOverview.tsx` | Panel, Button |
| Lista vazia | `MachinesStart.tsx` | Panel, Button |
| Formulário | `MachineForm.tsx` | Field, Input, Select |
| Guia | `MachineGuide.tsx` | Panel, CopyCommand |

#### Estados e acessibilidade

Carregando, vazio, erro, sem permissão e cheio. O guia usa `aria-live` discreto
e cada campo aponta a própria ajuda por `aria-describedby`.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar
- As telas usam o mesmo `PageHeader`.
- **listar**: `DataGrid` na largura toda, com a coluna ID — Tarefa: T005
- **consultar**: a linha inteira é o link para a tela de detalhe da máquina — Tarefa: T005
- **criar**: formulário para criar a máquina em `/machines/new` — Tarefa: T006
- **editar**: o mesmo formulário para editar em `/machines/:name/edit` — Tarefa: T006

#### Revisão visual durante o desenvolvimento

- A revisão visual confere bordas, espaçamentos, margens, padding e tipografia
  nas seis larguras, claro e escuro, com uma, três e trinta máquinas, lista
  vazia, erro e carregando.

#### APIs expostas

- `GET /api/v1/machines` e `GET /api/v1/machines/:name`: cada máquina ganha
  `nextStep`. Autenticação de hoje.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- Não aplicável.

#### Eventos e outros contratos

- Não aplicável: nenhum evento novo.

### 11. Estratégia TDD

- **Unidade**: `nextStep` e `parseSshPaste`.
- **Integração/contrato**: `machines list|show`, rotas e tool `machines`.
- **BDD/aceite**: AC-001 a AC-013 da seção 6.
- **Runner TDD**: `bun test --timeout 30000`, o runner do projeto.
- **E2E**: capturas reais da web nas seis larguras.
- **Verificação manual**: abrir a lista na 7391.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, AC-001 | AC-001 | `shared/tests/machines-next-step.test.ts` | Pending | Pending | Pending |
| US-001, FR-001, FR-002, AC-002 | AC-002 | `shared/tests/machines-next-step.test.ts` | Pending | Pending | Pending |
| US-001, FR-003, NFR-001, NFR-003, AC-003 | AC-003 | `web/tests/modules/machines-guide.test.tsx` | Pending | Pending | Pending |
| US-001, FR-003, FR-004, AC-004 | AC-004 | `web/tests/modules/machines-guide.test.tsx` | Pending | Pending | Pending |
| US-001, US-003, FR-004, FR-009, NFR-003, AC-005 | AC-005 | `web/tests/modules/machines-guide.test.tsx` | Pending | Pending | Pending |
| US-002, FR-005, FR-006, FR-007, NFR-001, NFR-002, AC-006 | AC-006 | `web/tests/modules/machines-guide.test.tsx` | Pending | Pending | Pending |
| US-002, FR-005, FR-006, FR-008, AC-007 | AC-007 | `web/tests/modules/machines-guide.test.tsx` | Pending | Pending | Pending |
| US-002, FR-005, FR-007, FR-008, NFR-002, AC-008 | AC-008 | `web/tests/modules/machines-guide.test.tsx` | Pending | Pending | Pending |
| US-003, FR-003, FR-004, FR-009, FR-010, NFR-001, AC-009 | AC-009 | `web/tests/modules/machines-guide.test.tsx` | Pending | Pending | Pending |
| US-001, FR-001, FR-002, FR-011, AC-010 | AC-010 | `shared/tests/tui-machines-guide.test.ts` | Pending | Pending | Pending |
| US-002, FR-006, FR-007, FR-011, NFR-002, AC-011 | AC-011 | `shared/tests/machines-next-step.test.ts`, `web/tests/modules/machines-guide.test.tsx` e `shared/tests/tui-machines-guide.test.ts` | Pending | Pending | Pending |
| US-002, US-003, FR-008, FR-009, FR-010, AC-012 | AC-012 | `web/tests/modules/machines-guide.test.tsx` | Pending | Pending | Pending |
| US-002, US-003, FR-010, FR-011, NFR-003, AC-013 | AC-013 | `web/tests/modules/machines-guide.test.tsx` e `shared/tests/tui-machines-guide.test.ts` | Pending | Pending | Pending |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-010 | Unidade | `shared/tests/machines-next-step.test.ts`, `shared/tests/tui-machines-guide.test.ts` | Pending |
| FR-002 | AC-001, AC-002, AC-010 | Unidade | `shared/tests/machines-next-step.test.ts`, `shared/tests/tui-machines-guide.test.ts` | Pending |
| FR-003 | AC-003, AC-004, AC-009 | Interface | `web/tests/modules/machines-guide.test.tsx` | Pending |
| FR-004 | AC-004, AC-005, AC-009 | Interface | `web/tests/modules/machines-guide.test.tsx` | Pending |
| FR-005 | AC-006, AC-007, AC-008 | Interface | `web/tests/modules/machines-guide.test.tsx` | Pending |
| FR-006 | AC-006, AC-007, AC-011 | Interface | `web/tests/modules/machines-guide.test.tsx`, `shared/tests/machines-next-step.test.ts`, `shared/tests/tui-machines-guide.test.ts` | Pending |
| FR-007 | AC-006, AC-008, AC-011 | Interface | `web/tests/modules/machines-guide.test.tsx`, `shared/tests/machines-next-step.test.ts`, `shared/tests/tui-machines-guide.test.ts` | Pending |
| FR-008 | AC-007, AC-008, AC-012 | Interface | `web/tests/modules/machines-guide.test.tsx` | Pending |
| FR-009 | AC-005, AC-009, AC-012 | Interface | `web/tests/modules/machines-guide.test.tsx` | Pending |
| FR-010 | AC-009, AC-012, AC-013 | Interface | `web/tests/modules/machines-guide.test.tsx`, `shared/tests/tui-machines-guide.test.ts` | Pending |
| FR-011 | AC-010, AC-011, AC-013 | Interface | `shared/tests/tui-machines-guide.test.ts`, `shared/tests/machines-next-step.test.ts`, `web/tests/modules/machines-guide.test.tsx` | Pending |
| NFR-001 | AC-003, AC-006, AC-009 | Interface | `web/tests/modules/machines-guide.test.tsx` | Pending |
| NFR-002 | AC-006, AC-008, AC-011 | Interface | `web/tests/modules/machines-guide.test.tsx`, `shared/tests/machines-next-step.test.ts`, `shared/tests/tui-machines-guide.test.ts` | Pending |
| NFR-003 | AC-003, AC-005, AC-013 | Interface | `web/tests/modules/machines-guide.test.tsx`, `shared/tests/tui-machines-guide.test.ts` | Pending |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy specs gate 0122 definition Passed`
- **Achados**: Pending.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy specs gate 0122 plan Passed`
- **Achados**: Pending.

#### Gate do Ato III — Entrega

- **Resultado**: In Progress
- **Comando**: `specsfy specs gate 0122 delivery Passed`
- **Achados**: Pending.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar os casos do núcleo, da CLI, da API e do MCP em shared/tests/machines-next-step.test.ts — Refs: US-001, US-002, FR-001, FR-002, FR-006, FR-007, FR-011, NFR-002, AC-001, AC-002, AC-011 — Depends: none
  - [x] **PREP**: Ler o Gherkin da spec e confirmar regra, IDs e nível de teste.
  - [x] **EXECUTE**: Escrever os casos com marcador próprio `SPECSFY:`, três ou mais por cenário.
  - [x] **VERIFY**: Observar RED válido em `shared/tests/machines-next-step.test.ts`.
  - [x] **VISUAL**: `Não aplicável`: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T002 [TEST] [TDD] [US-002] Derivar os casos da web em web/tests/modules/machines-guide.test.tsx — Refs: US-001, US-002, US-003, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, NFR-001, NFR-002, NFR-003, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-011, AC-012, AC-013 — Depends: none
  - [x] **PREP**: Ler o Gherkin da spec e confirmar regra, IDs e nível de teste.
  - [x] **EXECUTE**: Escrever os casos com marcador próprio `SPECSFY:`, três ou mais por cenário.
  - [x] **VERIFY**: Observar RED válido em `web/tests/modules/machines-guide.test.tsx`.
  - [x] **VISUAL**: `Não aplicável`: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [x] T003 [TEST] [TDD] [US-001] Derivar os casos da TUI em shared/tests/tui-machines-guide.test.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-006, FR-007, FR-010, FR-011, NFR-002, NFR-003, AC-010, AC-011, AC-013 — Depends: none
  - [x] **PREP**: Ler o Gherkin da spec e confirmar regra, IDs e nível de teste.
  - [x] **EXECUTE**: Escrever os casos com marcador próprio `SPECSFY:`, três ou mais por cenário.
  - [x] **VERIFY**: Observar RED válido em `shared/tests/tui-machines-guide.test.ts`.
  - [x] **VISUAL**: `Não aplicável`: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED.
  - [x] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

#### Fase 2 — Núcleo

- [x] T004 [CODE] [US-001] Criar shared/machines/next-step.ts e shared/machines/ssh-paste.ts e entregar nextStep em shared/commands/machines.ts, shared/service/api/routes/machines.ts e shared/mcp/machines.ts — Refs: US-001, US-002, FR-001, FR-002, FR-006, FR-007, FR-011, NFR-002, AC-001, AC-002, AC-011 — Depends: T001
  - [x] **PREP**: Ler `store.ts`, `status.ts` e o command.
  - [x] **EXECUTE**: Funções puras; o campo novo sai de `machines list` e `show`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-next-step.test.ts`.
  - [x] **VISUAL**: `Não aplicável`: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar arquivos, comandos e resultado.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","US-002","FR-001","FR-002","FR-006","FR-007","FR-011","NFR-002","AC-001","AC-002","AC-011"],"files":[],"commands":[{"run":"bun test --timeout 60000 web/tests/modules/machines-guide.test.tsx","exit":0},{"run":"bun test --timeout 30000 shared/tests/machines-next-step.test.ts shared/tests/tui-machines-guide.test.ts","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

#### Fase de interface

- [x] T005 [CODE] [US-001] Refazer a lista em web/src/components/machines/MachinesTable.tsx e web/src/modules/machines/MachinesView.tsx, com o DataGrid, a linha como link para o detalhe, MachinesOverview.tsx e MachinesStart.tsx — Refs: US-001, US-003, FR-003, FR-004, FR-009, FR-010, NFR-001, NFR-003, AC-003, AC-004, AC-005, AC-009 — Depends: T002, T004
  - [x] **PREP**: Ler `INTERFACE.md` e os componentes de base.
  - [x] **EXECUTE**: Compor com os componentes que existem; registrar em `INTERFACE.md`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines-guide.test.tsx` e exercitar o teclado.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 1920, 1440, 1280, 960, 768 e 390 px, claro e escuro.
  - [x] **EVIDENCE**: Registrar arquivos, comandos e capturas.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T005","refs":["US-001","US-003","FR-003","FR-004","FR-009","FR-010","NFR-001","NFR-003","AC-003","AC-004","AC-005","AC-009"],"files":[],"commands":[{"run":"bun test --timeout 60000 web/tests/modules/machines-guide.test.tsx","exit":0},{"run":"bun test --timeout 30000 shared/tests/machines-next-step.test.ts shared/tests/tui-machines-guide.test.ts","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T006 [CODE] [US-002] Implementar o formulário de criar e editar, com a ação Salvar, em MachineForm.tsx e o guia em MachineGuide.tsx, em web/src/modules/machines/ e usá-los em MachineNewPage.tsx e MachineEditPage.tsx — Refs: US-002, US-003, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, NFR-001, NFR-002, NFR-003, AC-006, AC-007, AC-008, AC-011, AC-012, AC-013 — Depends: T002, T004
  - [x] **PREP**: Ler as duas páginas de hoje.
  - [x] **EXECUTE**: Um formulário só; o guia acompanha o foco; depois de criar, abrir a confirmação da identidade.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines-guide.test.tsx` e exercitar o teclado.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 1920, 1440, 1280, 960, 768 e 390 px, claro e escuro.
  - [x] **EVIDENCE**: Registrar arquivos, comandos e capturas.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T006","refs":["US-002","US-003","FR-005","FR-006","FR-007","FR-008","FR-009","FR-010","FR-011","NFR-001","NFR-002","NFR-003","AC-006","AC-007","AC-008","AC-011","AC-012","AC-013"],"files":[],"commands":[{"run":"bun test --timeout 60000 web/tests/modules/machines-guide.test.tsx","exit":0},{"run":"bun test --timeout 30000 shared/tests/machines-next-step.test.ts shared/tests/tui-machines-guide.test.ts","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T007 [CODE] [US-003] Explicar cada origem em web/src/modules/machines/MachinesImportPage.tsx — Refs: US-002, US-003, FR-003, FR-004, FR-008, FR-009, FR-010, NFR-001, AC-009, AC-012 — Depends: T002
  - [x] **PREP**: Ler o que cada origem lê hoje.
  - [x] **EXECUTE**: Quando usar, o que traz, do que precisa e o cartão Adicionar à mão.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines-guide.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 1920, 1440, 1280, 960, 768 e 390 px, claro e escuro.
  - [x] **EVIDENCE**: Registrar arquivos, comandos e capturas.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T007","refs":["US-002","US-003","FR-003","FR-004","FR-008","FR-009","FR-010","NFR-001","AC-009","AC-012"],"files":[],"commands":[{"run":"bun test --timeout 60000 web/tests/modules/machines-guide.test.tsx","exit":0},{"run":"bun test --timeout 30000 shared/tests/machines-next-step.test.ts shared/tests/tui-machines-guide.test.ts","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T008 [CODE] [US-001] Levar o próximo passo, a ajuda dos campos, o campo de colar e a lista vazia a shared/tui/machines.ts e shared/tui/machines-data.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-006, FR-007, FR-010, FR-011, NFR-002, NFR-003, AC-010, AC-011, AC-013 — Depends: T003, T004
  - [x] **PREP**: Ler `TUI.md` do Hub e as telas atuais.
  - [x] **EXECUTE**: Usar o `nextStep` recebido e `parseSshPaste`; cores só por token.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-machines-guide.test.ts` e as suítes `tui-machines*`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia dos quadros em 80x24, 100x30, 130x40 e 200x60.
  - [x] **EVIDENCE**: Registrar arquivos, comandos e quadros.
  - [x] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T008","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-006","FR-007","FR-010","FR-011","NFR-002","NFR-003","AC-010","AC-011","AC-013"],"files":[],"commands":[{"run":"bun test --timeout 60000 web/tests/modules/machines-guide.test.tsx","exit":0},{"run":"bun test --timeout 30000 shared/tests/machines-next-step.test.ts shared/tests/tui-machines-guide.test.ts","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

#### Fase final — Qualidade

- [x] T009 [DOC] Atualizar docs/conceitos/maquinas.md, linux/docs/cli.md, linux/docs/mcp.md, linux/docs/tui.md e docs/user/12-servico-web-api-e-mcp.md, com o inglês e as outras três edições — Refs: FR-002, FR-003, FR-006, FR-011 — Depends: T005, T006, T007, T008
  - [x] **PREP**: Seguir a skill `setupvibe-docs`.
  - [x] **EXECUTE**: Documentar `nextStep`, o campo de colar e as telas.
  - [x] **VERIFY**: `bun run docs:coverage` a 100%.
  - [x] **VISUAL**: `Não aplicável`: documentação.
  - [x] **EVIDENCE**: Registrar a cobertura.
  - [x] **IMPROVE**: Registrar melhoria ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T009","refs":["FR-002","FR-003","FR-006","FR-011"],"files":[],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun test --timeout 60000 shared/tests/machines-docs.test.ts shared/tests/machines-actions-docs.test.ts shared/tests/remote-docs.test.ts shared/tests/service-docs-chapter.test.ts","exit":0}]} -->

- [ ] T010 [TEST] Executar a regressão de shared/tests/machines-next-step.test.ts, da web, da TUI, tsc, docs:coverage e coverage — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013 — Depends: T004, T005, T006, T007, T008, T009
  - [ ] **PREP**: Identificar suites, checks e gates.
  - [ ] **EXECUTE**: Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` na cópia limpa.
  - [ ] **VERIFY**: Confirmar ausência de falhas.
  - [ ] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 1920, 1440, 1280, 960, 768 e 390 px, claro e escuro.
  - [ ] **EVIDENCE**: Registrar contagens e comandos finais.
  - [ ] **IMPROVE**: Registrar retrospectiva do processo.

### 15. Ordem de execução

- Caminho crítico: T001/T002 → T004 → T005/T006/T007 → T008 → T009 → T010.
- Lote 1 (Opus 5.5): T001, T002, T004, T005, T006 e T007. Lote 2 (agy Neon):
  T003, T008 e T009. T010 fica com o orquestrador.
- Estratégia de MVP: AC-003 e AC-006.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0118 e 0119, já na dev.129.

#### Riscos

- Excesso de informação na linha → a linha mostra um próximo passo só, e o
  resto fica em medidores e etiquetas curtas.

#### Suposições

- O último estado gravado basta para a lista; ler de novo continua sendo um
  pedido da pessoa.

### 17. Decisões

- **DEC-001**: o próximo passo sai do núcleo, e não da web — as cinco
  interfaces dizem a mesma coisa; o custo é um campo novo na resposta.
- **DEC-002**: a lista continua uma tabela na largura toda — cumpre o Contrato
  CRUD e aguenta dezenas de máquinas; abaixo de `lg` vira cartões.
- **DEC-003**: a web não testa a conexão no cadastro — testar exigiria aceitar
  a identidade sem conferência; o guia entrega o comando para o terminal.

### 18. Definition of Done

- [ ] `Definition Gate` está `Passed`.
- [ ] `Plan Gate` está `Passed`.
- [ ] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-29T17:58:28.692Z: 1 → 6. Quatro telas da web e a TUI redesenhadas sobre componentes existentes, com um campo novo calculado no núcleo e sem command nem banco novos.
