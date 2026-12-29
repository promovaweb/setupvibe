# Especificação integrada: Telas do Proxmox mais simples

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0121 |
| Slug | 0121-proxmox-tela-simples |
| Status | Draft |
| Effort | 6 |
| Effort updated at | 2026-12-29T11:55:42.349Z |
| Effort rationale | Três telas redesenhadas sobre componentes que já existem; a leitura das permissões do token, o reconhecimento pelo MAC e a paridade em CLI, API, MCP e TUI vêm no lote de ligação. Este lote entrega só o mockup e as stories. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (/proxmox, página do servidor e página da VM na web; mockup do lote PE2a) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O Luiz abriu a `/proxmox` em 29/12/2026 e achou "confuso demais". Ele tem
um servidor Proxmox de um nó só. A tela mostrava "conectado" em verde, 0/0
VMs e 0 armazenamentos, quase certamente porque o token não tinha
permissão, e não dizia isso. O mesmo nome aparecia em três blocos (resumo,
servidor e nós). A página do servidor tinha treze seções numa faixa, e a
página da VM não punha primeiro o que a pessoa vem fazer: ligar, desligar,
abrir a tela e ver o uso.

#### Resultado desejado

Quem abre a `/proxmox`, mesmo sem conhecer o Proxmox, entende o estado de
cada servidor numa frase e acha as VMs logo abaixo do cartão. Quando falta
permissão, a página diz o que falta e dá o comando pronto. A VM onde o
SetupVibe roda aparece marcada como "Esta máquina", e desligá-la pede o
nome digitado.

#### Métricas de sucesso

- Um servidor de um nó ocupa um cartão só, sem faixa de resumo nem bloco
  "Nós", conferido nas capturas de 1920 e 390 px.
- Token sem permissão nunca aparece como "conectado" com zero VMs: o estado
  é "Sem permissão" e o primeiro bloco da página traz o comando com o ID do
  token.
- A página do servidor tem cinco grupos, cada um com endereço próprio, sem
  query string.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: como o servidor real se apresenta → 1 nó (12 núcleos, 31 GB,
  disco raiz 100 GB), 2 armazenamentos, 7 VMs com 1 ligada, token
  `root@pam!setupvibe`, conferência do certificado desligada com
  certificado já válido; leituras em cerca de 1 s, discos e backups em 5 a
  6 s (brief PE2, acréscimo de 29/12).

#### Fontes e contexto consultados

- `estado/briefs/setupvibe-2026-12-29-pe2-opus-proxmox-tela-simples.md` e
  `estado/briefs/setupvibe-2026-12-29-pe2a-opus-proxmox-mockup.md` (Hub).
- `web/src/modules/proxmox/ProxmoxPage.tsx`, `ConnectionCard.tsx`,
  `ProxmoxServerPage.tsx`, `GuestDetailPage.tsx` e `routes.ts`.
- `INTERFACE.md`, `DESIGNSYSTEM.MD` e os componentes de
  `web/src/components/`.

#### Documentação consultada

- Nenhuma documentação externa neste lote. A rota de permissões do token
  (`/access/permissions`) e o reconhecimento pelo MAC ficam para o lote de
  ligação (PE2b), que confere a documentação oficial do Proxmox.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: o lote PE2a liga as telas ao sistema? → **A**: não; só o desenho,
  com dados falsos, para o Luiz ver logo. A ligação vem depois.

#### Dúvidas abertas

- Aprovação do mockup pelo Luiz.

### 3. Escopo e atores

#### Incluído

- `/proxmox` com um estado só por servidor, o bloco de permissão, um
  cartão por servidor e as VMs e containers logo abaixo.
- Página do servidor com cinco grupos: Máquinas, Armazenamento, Backups,
  Rede e Avançado.
- Página da VM com ligar ou desligar, abrir a tela, uso e endereço de rede
  primeiro, e a marca "Esta máquina" com a confirmação por nome.
- Mockup com dados falsos e Storybook dos componentes novos.

#### Fora de escopo

- A leitura real das permissões, o reconhecimento pelo MAC e a paridade na
  CLI, API, MCP e TUI (lote PE2b, pelo brief PE2).
- A edição da conexão (spec 0120).

#### Atores

- **Pessoa que administra o Proxmox pelo SetupVibe**: vê o estado, liga e
  desliga VMs e corrige a permissão do token.

### 4. Princípios e restrições do projeto

- **PR-001**: cores e identidade não mudam; só tokens e componentes que já
  existem.
- **PR-002**: endereços sem query string (spec 0111); os endereços atuais
  das seções continuam valendo.
- **PR-003**: textos em português e inglês, simples; "container" sem
  tradução; o valor do token nunca aparece.

### 5. Histórias de usuário

#### US-001 — Entender o servidor de relance (P1)

Como pessoa que administra um Proxmox, quero ver num cartão só o estado, o
uso e quantas VMs estão ligadas, para saber se está tudo bem sem ler três
blocos.

**Por que P1**: é a queixa do Luiz.
**Teste independente**: abrir `/proxmox` com um servidor de um nó.
**Requisitos**: FR-001, FR-002, FR-003

#### US-002 — Corrigir um token sem permissão (P1)

Como quem cadastrou o servidor, quero saber que falta permissão e qual
comando rodar, para ver as VMs sem procurar na documentação.

**Por que P1**: o caso real mostrava zero VMs sem explicação.
**Teste independente**: abrir `/proxmox` com o token sem permissão.
**Requisitos**: FR-004

#### US-003 — Não derrubar o próprio painel (P1)

Como quem usa o SetupVibe dentro de uma VM do Proxmox, quero ver essa VM
marcada e ter de digitar o nome para desligá-la, para não perder o painel
sem querer.

**Por que P1**: desligar essa VM tira o SetupVibe do ar.
**Teste independente**: abrir a página da VM "Esta máquina" e desligar.
**Requisitos**: FR-005, FR-006

### 6. Cenários BDD de aceite

#### AC-001 — Servidor de um nó num cartão só

**Cobre**: US-001, FR-001, FR-002, FR-003, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @FR-003 @NFR-001 @AC-001
Feature: Servidor Proxmox de relance

  Scenario: um servidor de um nó com sete VMs
    Given um servidor conectado com um nó e sete VMs, uma ligada
    When a pessoa abre /proxmox
    Then vê um cartão com CPU, memória, disco e "1 de 7" VMs ligadas
    And não vê a faixa de resumo nem o bloco "Nós"
    And a lista de VMs e containers vem logo abaixo do cartão
```

#### AC-002 — Token sem permissão

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-002
Feature: Permissão do token

  Scenario: o token entra sem nenhuma permissão
    Given um servidor cujo token painel@pve!setupvibe não tem permissão
    When a pessoa abre /proxmox
    Then o primeiro bloco diz que o SetupVibe conecta mas não vê as VMs
    And oferece "Só ver" e "Ver e gerenciar" com o comando pronto e Copiar
    And o cartão mostra "Sem permissão" e não oferece "Nova VM"
```

#### AC-003 — Desligar esta máquina

**Cobre**: US-003, FR-005, FR-006, NFR-003

```gherkin
@US-003 @FR-005 @FR-006 @NFR-003 @AC-003
Feature: Esta máquina

  Scenario: desligar a VM onde o SetupVibe roda
    Given a VM srv-painel reconhecida como esta máquina
    When a pessoa escolhe Desligar na página da VM
    Then a confirmação explica que o painel cai e só volta pelo Proxmox
    And o botão só age depois de digitar srv-painel
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Cada servidor tem um estado só: conectado, sem permissão ou
  sem resposta.
- **FR-002**: Servidor de um nó é um cartão único; com vários servidores ou
  cluster, a faixa de resumo volta e os nós ficam dentro do cartão.
- **FR-003**: O cartão tem "Abrir servidor" e um menu com editar, testar,
  shell e remover; a verificação desligada é um aviso pequeno com "Ligar a
  verificação" quando o certificado já é válido.
- **FR-004**: Sem permissão, o primeiro bloco traz o passo exato, pelo
  shell e pelo painel do Proxmox, com o ID do token e, quando falta, o
  usuário dono; "Nova VM" e "Novo container" somem sem permissão de criar.
- **FR-005**: A VM desta máquina leva "Esta máquina" na lista e na página.
- **FR-006**: Desligar esta máquina pede o nome digitado e explica a
  consequência.
- **FR-007**: A página do servidor tem os grupos Máquinas, Armazenamento,
  Backups, Rede e Avançado, cada um com endereço próprio.

#### Não funcionais

- **NFR-001**: sem estouro horizontal em 390 e 1920 px, claro e escuro.
  **Verificação**: capturas em `~/.cache/tmp/pe2-shots`.
- **NFR-002**: o valor do token nunca chega à web. **Verificação**:
  inspeção do componente (só `tokenId`).
- **NFR-003**: todo movimento tem versão parada em `prefers-reduced-motion`.
  **Verificação**: capturas com movimento reduzido.

#### Erros e casos-limite

- Servidor sem resposta → cartão com o motivo, o que conferir e "Tentar de
  novo"; as VMs dele saem da lista.
- Servidor vazio com permissão → "Nenhuma VM ou container neste servidor"
  com as ações de criar.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- [Stack, arquitetura e convenções encontradas no repositório.]

#### Arquitetura e módulos

- [Componentes, responsabilidades, persistência e pontos de extensão.]

#### Migrations

- [Mudança de schema, ordem, rollback e compatibilidade ou “Não aplicável”.]

#### Models

- [Model, responsabilidade, invariantes e arquivo.]

#### Controllers e casos de uso

- [Controller/handler/use case, entrada, saída, autorização e arquivo.]

#### Views e experiência

- [Tela/componente, estados loading/empty/error/success, acessibilidade e arquivo.]

#### Queries e repositórios

- [Query/repository, filtros, paginação, índices, consistência e arquivo.]

#### Jobs e processamento assíncrono

- [Job/event consumer, retry, idempotência e dead-letter ou “Não aplicável”.]

#### Estrutura de arquivos

```text
specs/draft/0121-proxmox-tela-simples/
  spec.md
  research/
src/
tests/
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| [Entidade] | [chave] | [campos, validações] | [cardinalidade] |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| [Entidade] | [estado] | [evento] | [estado] | [regra] |

#### Migração e retenção

- [Estratégia ou “Não aplicável”.]

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: `/proxmox`, a página do servidor e a página da VM na web. A TUI ganha
o mesmo agrupamento no lote de ligação.

#### Stack e convenções de interface

React 19, Tailwind 4 com os tokens de `web/src/styles/app.css`, wouter e os
componentes de `web/src/components/` (PageHeader, Panel, StateBadge,
MeterRow, SummaryStrip, Tabs, DropdownMenu, CopyCommand, Segmented, Dialog,
Field, Input, Button). Sem biblioteca nova. O projeto não tem o ponto de
quebra `md`: `sm` 40rem, `lg` 60rem, `xl` 80rem.

#### Telas e responsabilidades

- `/proxmox`: estado dos servidores e as VMs e containers
  (`simple/ProxmoxHome.tsx`, `ServerCard.tsx`, `PermissionFix.tsx`,
  `GuestTable.tsx`).
- `/proxmox/:servidor[/armazenamento|/backups|/rede|/avancado]`: facts,
  uso e os cinco grupos (`simple/ServerPage.tsx`).
- `/proxmox/:servidor/guests/:vmid`: ligar e desligar, tela, uso, endereço
  e os demais grupos (`simple/GuestPage.tsx`,
  `simple/ShutdownThisMachine.tsx`).

#### Fluxo de informação e navegação

O nome do servidor e "Abrir servidor" levam à página do servidor; o nome da
VM leva à página da VM. Cada parte dos grupos leva ao endereço que já existe
hoje (`/proxmox/:servidor/storage` e os demais).

#### Menus e navegação principal

O item Proxmox da barra lateral não muda. Os grupos da página do servidor
são abas com endereço próprio.

#### Formulários e ações

- Cartão: "Abrir servidor" e o menu Ações (editar, testar, shell, remover).
- Bloco de permissão: escolha entre "Só ver" e "Ver e gerenciar", comandos
  com Copiar e "Conferir de novo".
- Linha da VM: Ligar ou Desligar.
- Página da VM: Desligar, Reiniciar e Abrir a tela (ligada) ou Ligar
  (desligada).
- Confirmação de esta máquina: campo com o nome e "Desligar esta máquina".

#### Composição e disposição

Mockup do lote PE2a, servido por
`web/src/modules/proxmox/simple/mockup/serve.ts`, um endereço por cenário:

| Cenário | Endereço |
| --- | --- |
| Um servidor cheio | `/proxmox` |
| Sem permissão | `/proxmox/estados/sem-permissao` |
| Nenhuma VM | `/proxmox/estados/sem-vms` |
| Sem resposta | `/proxmox/estados/sem-resposta` |
| Vários servidores | `/proxmox/estados/varios` |
| Carregando | `/proxmox/estados/carregando` |
| Servidor, por grupo | `/proxmox/pve-oficina` e `/armazenamento`, `/backups`, `/rede`, `/avancado` |
| VM ligada | `/proxmox/pve-galpao/guests/201` |
| VM desligada | `/proxmox/pve-oficina/guests/101` |
| Esta máquina | `/proxmox/pve-oficina/guests/100` |
| Confirmação de desligar | `/proxmox/pve-oficina/guests/100/desligar` |

Com vários servidores, os de um nó ficam lado a lado e o cluster ocupa a
linha inteira depois deles. No celular, a linha da VM empilha nome, estado e
uso, com a ação à direita; as ações secundárias do cabeçalho ficam só com o
ícone.

#### Blocos React e componentes selecionados

| Bloco | Arquivo | Reaproveita |
| --- | --- | --- |
| Estados | `simple/Badges.tsx` | StatusBadge |
| Cartão do servidor | `simple/ServerCard.tsx` | MeterRow, DropdownMenu |
| Permissão | `simple/PermissionFix.tsx` | Segmented, CopyCommand |
| Lista de VMs | `simple/GuestTable.tsx` | Button |
| `/proxmox` | `simple/ProxmoxHome.tsx` | PageHeader, SummaryStrip, Panel, EmptyNote |
| Servidor | `simple/ServerPage.tsx` | Tabs, Panel |
| VM | `simple/GuestPage.tsx` | PageHeader, CopyCommand |
| Confirmação | `simple/ShutdownThisMachine.tsx` | Dialog, Field |

#### Estados e acessibilidade

Conectado, sem permissão, sem resposta, nenhuma VM, vários servidores e
carregando, cada um com símbolo, cor e palavra. Lista com `role="table"`,
ações com nome acessível, confirmação em `alertdialog`, foco visível dos
componentes de base.

#### Contrato CRUD

- **Operações**: [Escolha entre listar, consultar, criar, editar, apagar e
  escreva os itens incluídos em uma única linha.]
- [As telas incluídas compartilham o mesmo `PageHeader` reutilizável.]
- [Escreva uma entrada em uma única linha para cada operação declarada,
  com o controle de interface e o ID da tarefa `[CODE]` da seção 14.
  O Definition Gate confere a reserva dos IDs. No planejamento, resolva
  cada ID em uma tarefa que implemente a operação e seu controle.]
- [Formato da entrada: `- **listar**: DataGrid com a coluna ID visível — Tarefa: T005`.]
- [Para consulta, descreva o acesso ao detalhe. Quando também houver
  listagem, a linha abre o detalhe por mouse e teclado.]
- [Para criar ou editar, descreva o formulário ou a ação que o abre. Para
  apagar, descreva a ação independente, a permissão e a confirmação.]
- [Registre em `INTERFACE.md` os componentes reaproveitados e os novos, com
  seus consumidores, estados e regra de extensão.]

#### Revisão visual durante o desenvolvimento

- [A revisão visual ocorre durante a implementação, mesmo sem pedido da
  pessoa, e confere bordas, espaçamentos, margens, padding e tipografia do
  sistema nos estados e viewports relevantes.]
- [Registre método, viewport, estados, achados e ajustes na tarefa. Para uma
  tarefa sem interface, registre `Não aplicável` e o motivo concreto.]

#### APIs expostas

- [Método/rota ou evento, autenticação, request, response, erros e versionamento.]

#### APIs externas utilizadas

- [Serviço, operação, versão, autenticação, timeout, retry e fallback ou “Nenhuma”.]

#### Documentação das APIs consultadas

- [Título, versão/data, URL ou caminho local e decisões extraídas.]

#### Eventos e outros contratos

- [Schema, produtor, consumidor, compatibilidade ou “Não aplicável”.]

### 11. Estratégia TDD

- **Unidade**: [regras e componentes].
- **Integração/contrato**: [fronteiras].
- **BDD/aceite**: [Gherkin de referência que orienta o entendimento e o desenho dos testes TDD].
- **Runner TDD**: [PHP = Pest; Node = decisão confirmada com o usuário e
  materializada em `test:tdd`; outra stack = runner existente ou decisão explícita].
- **E2E**: [jornadas essenciais ou “Não aplicável”.]
- **Verificação manual**: [somente o inevitável, com motivo].

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | [AC-001 na seção 6] | [caso 1 em tests/Feature/RecursoTest.php com marcador próprio `SPECSFY:`] | Pending | Pending | Pending |
| US-001, FR-001, NFR-001, AC-002 | [AC-002 na seção 6] | [caso 2 em tests/Feature/RecursoTest.php com marcador próprio `SPECSFY:`] | Pending | Pending | Pending |
| US-001, FR-001, NFR-001, AC-003 | [AC-003 na seção 6] | [caso 3 em tests/Feature/RecursoTest.php com marcador próprio `SPECSFY:`] | Pending | Pending | Pending |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | [tests/arquivo] | Pending |
| FR-001 | AC-002 | [nível] | [tests/arquivo] | Pending |
| FR-001 | AC-003 | [nível] | [tests/arquivo] | Pending |
| NFR-001 | AC-001 | [nível] | [comando] | Pending |
| NFR-001 | AC-002 | [nível] | [comando] | Pending |
| NFR-001 | AC-003 | [nível] | [comando] | Pending |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Pending
- **Comando**: `node .agents/skills/specsfy-04-validate/scripts/validate_spec.mjs specs/draft/0121-proxmox-tela-simples/spec.md`
- **Achados**: [Pending.]
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Pending
- **Comando**: `node .agents/skills/specsfy-05-tasks/scripts/validate_tasks.mjs specs/draft/0121-proxmox-tela-simples/spec.md`
- **Achados**: [Pending.]

#### Gate do Ato III — Entrega

- **Resultado**: Pending
- **Comando**: `node .agents/skills/specsfy-06-implement/scripts/check_traceability.mjs specs/draft/0121-proxmox-tela-simples/spec.md .`
- **Achados**: [Pending.]

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Quando aplicável, inclua logo abaixo da linha da tarefa um item sem checkbox
`Especialista: specsfy-specialist-<nome> (<modo>)` para cada especialista.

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

- [ ] T001 [TEST] [TDD] [US-001] Derivar do AC-001 um caso Pest falhando em tests/Feature/RecursoTest.php — Refs: US-001, FR-001, NFR-001, AC-001 — Depends: none
  - [ ] **PREP**: Ler o Gherkin da spec e confirmar regra, IDs e nível de teste.
  - [ ] **EXECUTE**: Escrever o caso TDD com marcador próprio `SPECSFY:`, sem criar ou executar `.feature`.
  - [ ] **VERIFY**: Observar RED válido.
  - [ ] **VISUAL**: Conferir a interface afetada ou registrar `Não aplicável` porque a tarefa só materializa teste.
  - [ ] **EVIDENCE**: Registrar comando e causa do RED.
  - [ ] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [ ] T002 [TEST] [TDD] [US-001] Derivar do AC-002 um caso Pest falhando em tests/Feature/RecursoTest.php — Refs: US-001, FR-001, NFR-001, AC-002 — Depends: none
  - [ ] **PREP**: Ler o Gherkin da spec e confirmar regra, IDs e nível de teste.
  - [ ] **EXECUTE**: Escrever o caso TDD com marcador próprio `SPECSFY:`, sem criar ou executar `.feature`.
  - [ ] **VERIFY**: Observar RED válido.
  - [ ] **VISUAL**: Conferir a interface afetada ou registrar `Não aplicável` porque a tarefa só materializa teste.
  - [ ] **EVIDENCE**: Registrar comando e causa do RED.
  - [ ] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [ ] T003 [TEST] [TDD] [US-001] Derivar do AC-003 um caso Pest falhando em tests/Feature/RecursoTest.php — Refs: US-001, FR-001, NFR-001, AC-003 — Depends: none
  - [ ] **PREP**: Ler o Gherkin da spec e confirmar regra, IDs e nível de teste.
  - [ ] **EXECUTE**: Escrever o caso TDD com marcador próprio `SPECSFY:`, sem criar ou executar `.feature`.
  - [ ] **VERIFY**: Observar RED válido.
  - [ ] **VISUAL**: Conferir a interface afetada ou registrar `Não aplicável` porque a tarefa só materializa teste.
  - [ ] **EVIDENCE**: Registrar comando e causa do RED.
  - [ ] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

#### Fase 2 — US-001 [título] (P1)

**Objetivo**: [valor entregue].
**Teste independente**: [comando e resultado].

- [ ] T004 [CODE] [US-001] Implementar comportamento em app/Services/RecursoService.php — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [ ] **PREP**: Confirmar RED TDD e dependências.
  - [ ] **EXECUTE**: Implementar a menor mudança.
  - [ ] **VERIFY**: Executar testes focais e regressão.
  - [ ] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia do sistema na interface afetada; registrar `Não aplicável` com motivo quando não houver superfície visual.
  - [ ] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [ ] **IMPROVE**: Aplicar melhoria de processo ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T004","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["app/Services/RecursoService.php"],"commands":[{"run":"comando focal","exit":0}]} -->

**Checkpoint**: [como demonstrar a história isoladamente].

#### Fase de interface

- [ ] T005 [CODE] [US-001] Implementar a tela de [responsabilidade] com DataGrid e coluna ID em src/features/recurso/ListaRecurso.tsx — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - Especialista: specsfy-specialist-ui-components (components)
  - [ ] **PREP**: Confirmar stack, tela atual, fluxo, formulário e estados definidos na seção 10.
  - [ ] **EXECUTE**: Implementar os blocos React, tela, ações e formulário conforme a composição acordada; registrar cada bloco e componente em `INTERFACE.md`.
  - [ ] **VERIFY**: Exercitar Breadcrumb, navegação, validações, feedback e teclado.
  - [ ] **VISUAL**: Conferir PageHeader reutilizado, DataGrid em largura total, coluna `ID`, bordas, espaçamentos, margens, padding e tipografia. Conforme `Operações:` no Contrato CRUD, confira link de linha para `consultar`, ação de edição para `editar` e exclusão para `apagar`.
  - [ ] **EVIDENCE**: Registrar arquivos, comando e resultado da interação.
  - [ ] **IMPROVE**: Aplicar melhoria de interface ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T005","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["src/features/recurso/ListaRecurso.tsx"],"commands":[{"run":"comando focal","exit":0}]} -->

#### Fase final — Qualidade

- [ ] T006 [TEST] Executar regressão e rastreabilidade em tests/Feature/RecursoTest.php — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T004, T005
  - [ ] **PREP**: Identificar suites, checks e gates.
  - [ ] **EXECUTE**: Executar regressão e rastreabilidade.
  - [ ] **VERIFY**: Confirmar ausência de gaps.
  - [ ] **VISUAL**: Repassar a conferência visual final ou registrar `Não aplicável` com motivo concreto.
  - [ ] **EVIDENCE**: Registrar contagens e comandos finais.
  - [ ] **IMPROVE**: Registrar retrospectiva do processo.

### 15. Ordem de execução

- Caminho crítico: T001/T002/T003 → T004 → T005 → T006.
- Tarefas paralelas: [IDs e motivo, ou “Nenhuma”.]
- Estratégia de MVP: [menor conjunto de histórias entregável].

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- [Dependência ou “Nenhuma”.]

#### Riscos

- [Risco] → [mitigação].

#### Suposições

- [Default assumido.]

### 17. Decisões

- **DEC-001**: [decisão] — [razão, alternativas e trade-off].

### 18. Definition of Done

- [ ] `Definition Gate` está `Passed`.
- [ ] `Plan Gate` está `Passed`.
- [ ] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-29T11:55:42.349Z: 1 → 6. Três telas redesenhadas sobre componentes que já existem; a leitura das permissões do token, o reconhecimento pelo MAC e a paridade em CLI, API, MCP e TUI vêm no lote de ligação. Este lote entrega só o mockup e as stories.
