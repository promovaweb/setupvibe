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

#### AC-004 — O mesmo estado em todas as interfaces

**Cobre**: US-002, FR-008, NFR-002

```gherkin
@US-002 @FR-008 @NFR-002 @AC-004
Feature: Paridade do estado do servidor

  Scenario: o mesmo token sem permissão em cada interface
    Given um servidor cujo token entra sem permissão
    When a pessoa roda proxmox connection test, abre a API, o MCP ou a TUI
    Then todas dizem "sem permissão" pelo mesmo módulo
    And trazem o comando com o ID do token, nunca o valor
```

#### AC-005 — Esta máquina fora dos lotes e do MCP

**Cobre**: US-003, FR-009, NFR-003

```gherkin
@US-003 @FR-009 @NFR-003 @AC-005
Feature: Proteção de esta máquina

  Scenario: desligar a VM onde o SetupVibe roda por outro caminho
    Given a VM reconhecida pelo MAC como esta máquina
    When um lote, uma ação no nó ou o MCP pedem para desligá-la
    Then o pedido é recusado com o motivo
    And sozinha, pela web, pela CLI ou pela TUI, ela pede o nome digitado
```

#### AC-006 — Token do root sem separação de privilégios

**Cobre**: US-002, FR-010, NFR-002

```gherkin
@US-002 @FR-010 @NFR-002 @AC-006
Feature: Token com os direitos do usuário

  Scenario: o token root@pam!setupvibe sem separação de privilégios
    Given um token do root sem separação de privilégios
    When o SetupVibe lê as permissões do próprio token
    Then o servidor fica conectado e pode criar e ligar
    And um token sem separação de outro usuário recebe só o comando do usuário
```

#### AC-007 — Certificado sem verificação

**Cobre**: US-001, FR-011, NFR-001

```gherkin
@US-001 @FR-011 @NFR-001 @AC-007
Feature: Verificação do certificado

  Scenario: a verificação desligada num certificado que já vale
    Given um servidor com a verificação desligada
    When o certificado passou numa leitura real com a verificação ligada
    Then o aviso pequeno diz que ele já é válido e oferece "Ligar a verificação"
    And sem essa leitura o aviso não afirma nada sobre o certificado
```

#### AC-008 — Continuar e grupos nos endereços de hoje

**Cobre**: US-001, FR-007, NFR-001

```gherkin
@US-001 @FR-007 @NFR-001 @AC-008
Feature: Página do servidor e VM pausada

  Scenario: abrir os grupos e continuar uma VM pausada
    Given um servidor com uma VM pausada
    When a pessoa abre a página do servidor
    Then vê Máquinas, Armazenamento, Backups, Rede e Avançado em endereços que já existiam
    And a VM pausada oferece "Continuar", que retoma a VM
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
  Backups, Rede e Avançado, cada um no endereço da primeira seção que já
  existia; a VM pausada ou suspensa oferece "Continuar", nunca "Ligar".
- **FR-008**: O estado vem de um módulo só (`shared/proxmox/permission-state.ts`)
  e aparece igual na CLI (`proxmox connection test`), na API
  (`GET /api/v1/proxmox`), no MCP (leitura do mesmo comando) e na TUI.
- **FR-009**: A VM desta máquina é reconhecida pelo MAC das placas, nunca só
  pelo nome. Desligar, parar, reiniciar, suspender, voltar snapshot com ela
  ligada e migrar com parada pedem `--this-machine <nome>`; lotes, ações no
  nó e o MCP recusam.
- **FR-010**: Um token sem separação de privilégios recebe os direitos do
  usuário: a correção dá o papel ao usuário; com separação, ao token e,
  quando falta, também ao usuário.
- **FR-011**: "O certificado do servidor já é válido" só aparece depois de
  uma leitura real de `/version` com a verificação ligada; "Ligar a
  verificação" usa o mesmo `PATCH` do PE1 com `insecure: false`.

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
| specsfy-specialist-interface | screens | três telas da web e a TUI | tasks, implement |
| specsfy-specialist-react | components | componentes React em `web/src/modules/proxmox/simple/` | implement |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- Bun 1.4 e TypeScript; o binário único tem CLI (`shared/commands/proxmox.ts`),
  API do serviço (`shared/service/api/routes/proxmox.ts`), operações
  (`POST /api/v1/operations` roda o mesmo comando), MCP
  (`shared/mcp/tools.ts`, que monta os argumentos do comando) e TUI
  (`shared/tui/proxmox.ts`, `shared/tui/proxmox-data.ts`).
- O transporte já lê `GET /access/permissions` (`shared/proxmox/access.ts`,
  `effectivePermissions`) e as placas da VM (`networksOf` em
  `shared/proxmox/resources.ts`).
- O PE1 (spec 0120) deixou o `PATCH /api/v1/proxmox/connections/:name`, que
  testa antes de salvar, e a página `/proxmox/:connection/connection/edit`.

#### Arquitetura e módulos

- `shared/proxmox/permission-state.ts`: `readTokenAccess` (permissões do
  próprio token e, quando o token pode ler, a separação de privilégios),
  `accessOf`, `stateOf`, `grantCommands`, `permissionText` e
  `ROLE_LEAVES_OUT` (o que o PVEAdmin não tem: Sys.PowerMgmt, Sys.Modify,
  Realm.Allocate, Permissions.Modify).
- `shared/proxmox/this-machine.ts`: `localMachine.macs` (placas desta
  máquina, trocável nos testes), `macsOf`, `matchOf`, `findThisMachine`,
  `markThisMachine`, `thisMachineByVmid`, `requireThisMachine` e
  `THIS_MACHINE_OPTION`.
- CLI: `connection test` diz o estado e o comando; `guests` e `guest show`
  marcam esta máquina; `guest shutdown|stop|reboot|suspend`,
  `snapshot rollback` (VM ligada) e `guest migrate` com reinício pedem
  `--this-machine <nome>`.
- Lotes (`shared/proxmox/groups-write.ts`): `planBulkAction` deixa esta
  máquina de fora com o motivo `this-machine`; `planNodeGuests` recusa parar
  ou migrar com reinício o nó onde ela roda.
- API: `GET /api/v1/proxmox` ganha `state`, `access`, `tls` e, por VM,
  `thisMachine` e `mac`; a página da VM ganha `thisMachine` e `mac`.
- MCP: nenhuma tool nova; as leituras trazem o estado e a marca, e
  `proxmox_guest_action` nunca manda `--this-machine`, então a ação em esta
  máquina é recusada.
- TUI: `connectionState` usa o mesmo módulo ("sem permissão"), o detalhe do
  servidor traz os comandos da correção e os cinco grupos, a linha marca
  "esta máquina" e a ação nela pede o nome digitado.
- Web: `ProxmoxPage` compõe `ProxmoxHome` pelo adaptador `simple/adapt.ts`;
  `ProxmoxServerPage` usa `ServerFacts`, `GroupTabs` e a lista de seções do
  grupo; `GuestDetailPage` mostra `ThisMachineNotice`; `GuestActionDialog`
  leva `--this-machine`.

#### Migrations

- Não aplicável: nada muda no banco do serviço.

#### Models

- `TokenAccess` e `ServerState` (núcleo) e `SimpleServer`, `SimpleGuest` e
  `PermissionGap` (web, `simple/model.ts`).

#### Controllers e casos de uso

- `GET /api/v1/proxmox` (leitura, sessão ou chave de API), `GET
  /api/v1/proxmox/:connection/guests/:vmid` e `POST /api/v1/operations` com
  `--this-machine`.

#### Views e experiência

- `/proxmox`, `/proxmox/:servidor[/:seção]` e `/proxmox/:servidor/guests/:vmid`,
  com os estados da seção 10.

#### Queries e repositórios

- Não aplicável: as leituras vão ao Proxmox pelo transporte de hoje.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
shared/proxmox/permission-state.ts
shared/proxmox/this-machine.ts
shared/tests/proxmox-simple-state.test.ts
shared/tests/tui-proxmox-simple.test.ts
web/src/modules/proxmox/simple/adapt.ts
web/tests/modules/proxmox-simple.test.tsx
mockup/proxmox-simple/
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| TokenAccess | tokenId | checked, privsep, canSee*, canCreate, canPower, missing, userMissing; lido a cada leitura, nunca gravado | 1 por conexão |
| Esta máquina | vmid + MAC | só VM ou container ligado cujo MAC está numa placa desta máquina | 0 ou 1 por conexão |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Servidor | sem permissão | papel dado e "Conferir de novo" | conectado | o valor do token nunca aparece |
| Servidor | conectado | leitura falha | sem resposta | a lista dele sai da tela |

#### Migração e retenção

- Não aplicável.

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
- `/proxmox/:servidor[/:seção]`: fatos, uso e os cinco grupos, cada um no
  endereço da primeira seção que já existia (`/storage`, `/backups`,
  `/network`, `/access`), com as demais seções do grupo numa linha de links
  (`simple/ServerPage.tsx`, `ProxmoxServerPage.tsx`).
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
`mockup/proxmox-simple/serve.ts` (fora de `web/src` desde o PE2), um
endereço por cenário:

| Cenário | Endereço |
| --- | --- |
| Um servidor cheio | `/proxmox` |
| Sem permissão | `/proxmox/estados/sem-permissao` |
| Nenhuma VM | `/proxmox/estados/sem-vms` |
| Sem resposta | `/proxmox/estados/sem-resposta` |
| Vários servidores | `/proxmox/estados/varios` |
| Carregando | `/proxmox/estados/carregando` |
| Servidor, por grupo | `/proxmox/pve-oficina` e `/storage`, `/backups`, `/network`, `/access` |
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

- **Unidade**: `accessOf`, `stateOf`, `grantCommands`, `macsOf`, `matchOf`
  e `requireThisMachine`.
- **Integração/contrato**: CLI em processo com `fetch` falso, API pelo
  `startApiFixture`, MCP pelo `InMemoryTransport`, TUI pelo renderizador de
  teste e web pelo `harness.tsx`.
- **BDD/aceite**: AC-001 a AC-008 da seção 6.
- **Runner TDD**: `bun test --timeout 30000`, o runner do projeto.
- **E2E**: capturas reais da web em 1920, 1280, 768 e 390 px, claro e escuro.
- **Verificação manual**: uma leitura de `proxmox access permissions --json`
  no servidor do Luiz, só para conferir o formato, sem copiar dados.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, FR-003, AC-001 | AC-001 | `web/tests/modules/proxmox-simple.test.tsx` (AC-001) | `estado/briefs/setupvibe-2026-12-29-pe2-red.txt` | Pending | Pending |
| US-002, FR-004, NFR-002, AC-002 | AC-002 | `shared/tests/proxmox-simple-state.test.ts` e `web/tests/modules/proxmox-simple.test.tsx` (AC-002) | `estado/briefs/setupvibe-2026-12-29-pe2-red.txt` | Pending | Pending |
| US-003, FR-005, FR-006, AC-003 | AC-003 | `web/tests/modules/proxmox-simple.test.tsx` (AC-003) | `estado/briefs/setupvibe-2026-12-29-pe2-red.txt` | Pending | Pending |
| US-002, FR-008, AC-004 | AC-004 | `shared/tests/proxmox-simple-state.test.ts` e `shared/tests/tui-proxmox-simple.test.ts` (AC-004) | `estado/briefs/setupvibe-2026-12-29-pe2-red.txt` | Pending | Pending |
| US-003, FR-009, NFR-003, AC-005 | AC-005 | `shared/tests/proxmox-simple-state.test.ts` e `shared/tests/tui-proxmox-simple.test.ts` (AC-005) | `estado/briefs/setupvibe-2026-12-29-pe2-red.txt` | Pending | Pending |
| US-002, FR-010, AC-006 | AC-006 | `shared/tests/proxmox-simple-state.test.ts` (AC-006) | `estado/briefs/setupvibe-2026-12-29-pe2-red.txt` | Pending | Pending |
| US-001, FR-011, AC-007 | AC-007 | `web/tests/modules/proxmox-simple.test.tsx` (AC-007) | `estado/briefs/setupvibe-2026-12-29-pe2-red.txt` | Pending | Pending |
| US-001, FR-007, AC-008 | AC-008 | `web/tests/modules/proxmox-simple.test.tsx` e `shared/tests/tui-proxmox-simple.test.ts` (AC-008) | `estado/briefs/setupvibe-2026-12-29-pe2-red.txt` | Pending | Pending |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, FR-004 | AC-002 | Unidade | `shared/tests/proxmox-simple-state.test.ts` | Pending |
| FR-002, FR-003 | AC-001 | Interface | `web/tests/modules/proxmox-simple.test.tsx` | Pending |
| FR-005, FR-006 | AC-003 | Interface | `web/tests/modules/proxmox-simple.test.tsx` | Pending |
| FR-007 | AC-008 | Interface | `web/tests/modules/proxmox-simple.test.tsx`, `shared/tests/tui-proxmox-simple.test.ts` | Pending |
| FR-008 | AC-004 | Integração | `shared/tests/proxmox-simple-state.test.ts`, `shared/tests/tui-proxmox-simple.test.ts` | Pending |
| FR-009 | AC-005 | Integração | `shared/tests/proxmox-simple-state.test.ts`, `shared/tests/tui-proxmox-simple.test.ts` | Pending |
| FR-010 | AC-006 | Unidade | `shared/tests/proxmox-simple-state.test.ts` | Pending |
| FR-011 | AC-007 | Interface | `web/tests/modules/proxmox-simple.test.tsx` | Pending |
| NFR-001 | AC-001, AC-007, AC-008 | Captura | `~/.cache/tmp/pe2-shots` | Pending |
| NFR-002 | AC-002, AC-004, AC-006 | Integração | `shared/tests/proxmox-simple-state.test.ts` (o valor não aparece) | Pending |
| NFR-003 | AC-003, AC-005 | Integração | `shared/tests/proxmox-simple-state.test.ts` (nenhum pedido de energia sai) | Pending |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Pending
- **Comando**: `node .agents/skills/specsfy-04-validate/scripts/validate_spec.mjs specs/draft/0121-proxmox-tela-simples/spec.md`
- **Achados**: Pending. Os AC-004 a AC-008 e os FR-008 a FR-011 entraram no lote PE2 e pedem a validação do orquestrador.

#### Gate do Ato II — Plano

- **Resultado**: Pending
- **Comando**: `node .agents/skills/specsfy-05-tasks/scripts/validate_tasks.mjs specs/draft/0121-proxmox-tela-simples/spec.md`
- **Achados**: Pending.

#### Gate do Ato III — Entrega

- **Resultado**: Pending
- **Comando**: `node .agents/skills/specsfy-06-implement/scripts/check_traceability.mjs specs/draft/0121-proxmox-tela-simples/spec.md .`
- **Achados**: Pending.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [ ] T001 [TEST] [TDD] [US-002] Derivar do AC-002, AC-004, AC-005 e AC-006 os casos do núcleo, da CLI, da API e do MCP em shared/tests/proxmox-simple-state.test.ts — Refs: US-002, US-003, FR-004, FR-008, FR-009, FR-010, NFR-002, NFR-003, AC-002, AC-004, AC-005, AC-006 — Depends: none
  - [ ] **PREP**: Ler o Gherkin da spec e confirmar regra, IDs e nível de teste.
  - [ ] **EXECUTE**: Escrever os casos com marcador próprio `SPECSFY:`, servidor falso e placas falsas.
  - [ ] **VERIFY**: Observar RED válido.
  - [ ] **VISUAL**: `Não aplicável`: a tarefa só materializa teste.
  - [ ] **EVIDENCE**: Registrar comando e causa do RED.
  - [ ] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [ ] T002 [TEST] [TDD] [US-003] Derivar do AC-004, AC-005 e AC-008 os casos da TUI em shared/tests/tui-proxmox-simple.test.ts — Refs: US-002, US-003, FR-007, FR-008, FR-009, AC-004, AC-005, AC-008 — Depends: none
  - [ ] **PREP**: Ler o Gherkin da spec e confirmar regra, IDs e nível de teste.
  - [ ] **EXECUTE**: Escrever os casos com marcador próprio `SPECSFY:`.
  - [ ] **VERIFY**: Observar RED válido.
  - [ ] **VISUAL**: `Não aplicável`: a tarefa só materializa teste.
  - [ ] **EVIDENCE**: Registrar comando e causa do RED.
  - [ ] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

- [ ] T003 [TEST] [TDD] [US-001] Derivar do AC-001, AC-002, AC-003, AC-007 e AC-008 os casos da web em web/tests/modules/proxmox-simple.test.tsx — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-005, FR-006, FR-007, FR-011, NFR-001, AC-001, AC-002, AC-003, AC-007, AC-008 — Depends: none
  - [ ] **PREP**: Ler o Gherkin da spec e confirmar regra, IDs e nível de teste.
  - [ ] **EXECUTE**: Escrever os casos com marcador próprio `SPECSFY:`.
  - [ ] **VERIFY**: Observar RED válido.
  - [ ] **VISUAL**: `Não aplicável`: a tarefa só materializa teste.
  - [ ] **EVIDENCE**: Registrar comando e causa do RED.
  - [ ] **IMPROVE**: Revisar a cobertura e registrar aprendizado.

#### Fase 2 — Núcleo, CLI, API e MCP (P1)

**Objetivo**: um estado só por servidor e esta máquina protegida em todo caminho.
**Teste independente**: `bun test --timeout 30000 shared/tests/proxmox-simple-state.test.ts`.

- [ ] T004 [CODE] [US-002] Implementar shared/proxmox/permission-state.ts e o estado em connection test e em GET /api/v1/proxmox — Refs: US-002, FR-001, FR-004, FR-008, FR-010, NFR-002, AC-002, AC-004, AC-006 — Depends: T001
  - [ ] **PREP**: Confirmar RED TDD e dependências.
  - [ ] **EXECUTE**: Implementar a menor mudança.
  - [ ] **VERIFY**: Executar testes focais e regressão do Proxmox.
  - [ ] **VISUAL**: `Não aplicável`: núcleo e API sem tela.
  - [ ] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [ ] **IMPROVE**: Aplicar melhoria de processo ou justificar nenhuma.

- [ ] T005 [CODE] [US-003] Implementar shared/proxmox/this-machine.ts, a guarda na CLI, nos lotes, no nó e a marca na API e no MCP — Refs: US-003, FR-005, FR-009, NFR-003, AC-005 — Depends: T001
  - [ ] **PREP**: Confirmar RED TDD e dependências.
  - [ ] **EXECUTE**: Implementar a menor mudança, sem tool nova no MCP.
  - [ ] **VERIFY**: Executar testes focais e regressão do Proxmox.
  - [ ] **VISUAL**: `Não aplicável`: núcleo, CLI e MCP sem tela.
  - [ ] **EVIDENCE**: Registrar GREEN e arquivos alterados.
  - [ ] **IMPROVE**: Aplicar melhoria de processo ou justificar nenhuma.

#### Fase de interface

- [ ] T006 [CODE] [US-001] Ligar ProxmoxHome, ServerCard, PermissionFix e GuestTable em web/src/modules/proxmox/ProxmoxPage.tsx pelo adaptador simple/adapt.ts — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-011, NFR-001, NFR-002, AC-001, AC-002, AC-007 — Depends: T003, T004
  - Especialista: specsfy-specialist-react (components)
  - [ ] **PREP**: Confirmar a seção 10 e o mockup aceito.
  - [ ] **EXECUTE**: Compor os componentes sem redesenhar; registrar em `INTERFACE.md`.
  - [ ] **VERIFY**: Exercitar navegação, menu, permissão, certificado e teclado.
  - [ ] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 1920, 1280, 768 e 390 px, claro e escuro.
  - [ ] **EVIDENCE**: Registrar arquivos, comando e resultado.
  - [ ] **IMPROVE**: Aplicar melhoria de interface ou justificar nenhuma.

- [ ] T007 [CODE] [US-001] Levar os cinco grupos a web/src/modules/proxmox/ProxmoxServerPage.tsx e "Continuar" à VM pausada — Refs: US-001, FR-007, NFR-001, AC-008 — Depends: T003
  - Especialista: specsfy-specialist-react (components)
  - [ ] **PREP**: Confirmar os endereços de hoje de cada seção.
  - [ ] **EXECUTE**: Usar `ServerFacts`, `GroupTabs` e a lista de seções do grupo; no celular, um seletor agrupado.
  - [ ] **VERIFY**: Abrir cada endereço de hoje direto e conferir o grupo ativo.
  - [ ] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos quatro tamanhos.
  - [ ] **EVIDENCE**: Registrar arquivos, comando e resultado.
  - [ ] **IMPROVE**: Aplicar melhoria de interface ou justificar nenhuma.

- [ ] T008 [CODE] [US-003] Marcar esta máquina e pedir o nome em web/src/modules/proxmox/GuestDetailPage.tsx, GuestList.tsx e GuestActionDialog.tsx — Refs: US-003, FR-005, FR-006, NFR-003, AC-003 — Depends: T003, T005
  - Especialista: specsfy-specialist-react (components)
  - [ ] **PREP**: Confirmar a confirmação do mockup (`ShutdownThisMachine`).
  - [ ] **EXECUTE**: Mandar `--this-machine` com o nome digitado.
  - [ ] **VERIFY**: Exercitar a confirmação e o teclado.
  - [ ] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia.
  - [ ] **EVIDENCE**: Registrar arquivos, comando e resultado.
  - [ ] **IMPROVE**: Aplicar melhoria de interface ou justificar nenhuma.

- [ ] T009 [CODE] [US-002] Levar o estado, a correção, esta máquina e os grupos a shared/tui/proxmox.ts e shared/tui/proxmox-data.ts — Refs: US-002, US-003, FR-007, FR-008, FR-009, AC-004, AC-005, AC-008 — Depends: T002, T004, T005
  - [ ] **PREP**: Ler `TUI.md` e as telas atuais.
  - [ ] **EXECUTE**: Implementar a menor mudança.
  - [ ] **VERIFY**: Executar os testes da TUI do Proxmox.
  - [ ] **VISUAL**: Conferir o quadro da TUI em 150 colunas.
  - [ ] **EVIDENCE**: Registrar arquivos, comando e resultado.
  - [ ] **IMPROVE**: Aplicar melhoria ou justificar nenhuma.

#### Fase final — Qualidade

- [ ] T010 [DOC] Atualizar os manuais pt-BR e en de CLI, MCP, TUI e problemas comuns das edições com Proxmox — Refs: FR-008, FR-009, FR-010 — Depends: T004, T005, T009
  - [ ] **PREP**: Seguir a skill `setupvibe-docs`.
  - [ ] **EXECUTE**: Documentar estado, `--this-machine` e a correção do token.
  - [ ] **VERIFY**: `bun run docs:coverage`.
  - [ ] **VISUAL**: `Não aplicável`: documentação.
  - [ ] **EVIDENCE**: Registrar a cobertura.
  - [ ] **IMPROVE**: Registrar melhoria ou justificar nenhuma.

- [ ] T011 [TEST] Executar regressão do Proxmox, testes do módulo web, tsc, docs:coverage e as capturas — Refs: US-001, US-002, US-003, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008 — Depends: T004, T005, T006, T007, T008, T009, T010
  - [ ] **PREP**: Identificar suites, checks e gates.
  - [ ] **EXECUTE**: Executar a regressão pela fila de comandos pesados.
  - [ ] **VERIFY**: Confirmar ausência de gaps.
  - [ ] **VISUAL**: Capturas em `~/.cache/tmp/pe2-shots`.
  - [ ] **EVIDENCE**: Registrar contagens e comandos finais.
  - [ ] **IMPROVE**: Registrar retrospectiva do processo.

### 15. Ordem de execução

- Caminho crítico: T001/T002/T003 → T004/T005 → T006/T007/T008/T009 → T010 → T011.
- Tarefas paralelas: T004 e T005 (arquivos separados); T006, T007 e T008 depois deles.
- Estratégia de MVP: AC-001, AC-002 e AC-003 na web, com o estado e a guarda no núcleo.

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
