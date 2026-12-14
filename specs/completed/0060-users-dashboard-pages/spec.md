# Especificação integrada: Módulo Usuários com dashboard, grade, página do usuário e página de novo usuário

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0060 |
| Slug | 0060-users-dashboard-pages |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-09 |
| Effort rationale | Redesenho do módulo Usuários na web com dashboard de indicadores, grade uniforme de cartões (até 3 colunas), página dedicada do usuário (/users/:login) com todas as ações registradas e página própria de novo usuário (/users/new) em duas colunas (formulário e FAQ), com paridade na TUI (resumo, tela do usuário com ações e novo usuário com ajuda lateral/inferior), testes TDD, viewspec e manuais pt-BR e en. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim: módulo Usuários (/users), página do usuário (/users/:login), página de novo usuário (/users/new) e tela Usuários da TUI |
| Atualizada em | 2026-12-09 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 09/12/2026 o Luiz pediu, nas palavras dele: "Usuários deve ter um Dashboard dos Usuários, listar em grid, criar uma página de detalhes do usuário com todas as ações. A tela de novo usuário deve ter página própria, tela inteira, 2 colunas, uma pro form e outra de FAQ." A captura integral está em `specs/inbox/processed/2026-12-09-150653-users-dashboard-pages.md`.

Hoje o módulo Usuários na web (specs 0034 e 0046) mostra duas abas (Conferência primeiro, Contas depois) sem faixa de resumo operacional no topo, lista contas em uma tabela `DataGrid`, abre a ficha da conta em um painel lateral estreito (`?item=<login>`) com apenas a ação "Conceder sudo", e abre a criação de usuário em um diálogo lateral (`?new=1`) sem FAQ nem explicação das consequências de cada opção. Na TUI (`shared/tui/screens.ts`, `accounts.ts`, `account-details-dialog.ts`, `create-user-dialog.ts`), a tela não exibe barra de resumo de contas e pendências, o detalhe da conta é somente leitura sem ações e o diálogo de novo usuário não oferece ajuda contextual ao lado do formulário.

#### Resultado desejado

Na web, ao abrir `/users`, a pessoa vê um **Dashboard dos Usuários** no topo com os indicadores reais expostos pela API (total de contas, administradores sudo, contas com shell interativo ou grupo docker e pendências da conferência do usuário de trabalho) em algarismos tabulares JetBrains Mono, seguido pelas abas **Contas** (padrão) e **Conferência**. Na aba **Contas**, os usuários aparecem em uma **grade uniforme de cartões iguais** (1 coluna no celular, 2 em telas médias e no máximo 3 nas largas), cada cartão com avatar de iniciais, nome, login, papéis (sudo), estado/informações essenciais e botão **Detalhes** que leva para `/users/<login>`. A página `/users/<login>` (dois níveis no máximo) mostra o cabeçalho com nome, login e estado, todas as informações devolvidas por `GET /api/v1/users/<login>` e **todas as ações registradas** do módulo (conceder sudo com ou sem senha, habilitar sudo sem senha e remover a regra sudo sem senha com confirmação da consequência antes), sempre passando pelo fluxo plano, confirmação, progresso e resultado de `OperationDialog`. A tela de novo usuário vive em `/users/new`, em página inteira com **duas colunas**: formulário completo à esquerda (com validação, ajuda, erro e sucesso) e **FAQ** à direita (perguntas reais sobre sudo, senha, chave SSH, grupo docker, o que o SetupVibe configura e como desfazer, empilhado abaixo do formulário no celular); ao concluir a criação, navega para `/users/<login>`. A TUI oferece paridade com resumo no topo, lista de contas, ficha do usuário com ações de sudo e remoção de `nopasswd`, e tela de novo usuário com formulário e ajuda ao lado (ou abaixo em terminais estreitos).

#### Métricas de sucesso

- Faixa **Dashboard dos Usuários** visível no topo de `/users` com números em JetBrains Mono derivados exclusivamente de `GET /api/v1/users`, sem dados inventados.
- Grade de usuários em `/users` com cartões iguais de 1 coluna (390 px), 2 colunas (telas médias) e no máximo 3 colunas (1366 e 1920 px), cada cartão exibindo avatar de iniciais, nome, login, papel sudo, estado e botão **Detalhes**.
- Página `/users/:login` exibindo todos os dados de `GET /api/v1/users/:login` e todas as ações registradas (`user sudo`, `user nopasswd`, `user nopasswd --remove`) via `OperationDialog`, com confirmação explícita da consequência para ação destrutiva.
- Página `/users/new` em tela inteira com duas colunas no desktop (formulário à esquerda, FAQ à direita) e empilhada no celular, redirecionando para `/users/<login>` após a criação bem-sucedida.
- Paridade na TUI (`shared/tui/screens.ts`, `accounts.ts`, `account-details-dialog.ts`, `create-user-dialog.ts`), `tui-matrix.test.ts` verde, quadros de referência atualizados e `bun run docs:coverage` em 100%.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Quais rotas de API e comandos registrados existem hoje para Usuários → `GET /api/v1/users` devolve `{ accounts, checklist, pending }`, onde cada conta vem de `listAccounts()` (`name`, `uid`, `gid`, `gecos`, `home`, `shell`, podendo incluir `groups` e `sudo` nos contratos/fixtures). `GET /api/v1/users/:name` devolve `accountData(name)` com `primary`, `groups`, `rules`, `passwordStatus`, `changed`, `expires`, `inactive`, `accountExpires`, `minDays`, `maxDays` e `warnDays`. O catálogo de operações (`shared/service/api/operations/catalog.ts`) registra `["user", "create"]`, `["user", "sudo"]` e `["user", "nopasswd"]` (incluindo `--remove`). A API ainda não expõe último acesso (`lastLogin`) nem chaves SSH instaladas (`authorized_keys`); essas ausências ficam registradas no relatório sem inventar números.
- **R-002**: O que `user create`, `user sudo` e `user nopasswd` fazem no sistema → Em `shared/users/create.ts` e `shared/commands/user.ts`, `user create` executa `useradd --create-home --shell /bin/bash`, aplica a senha via `chpasswd` (com rollback `userdel --remove` se falhar), adiciona ao grupo `sudo` (ou `wheel` no Omarchy) quando `--sudo` ou `--nopasswd`, valida e grava a chave pública SSH em `~/.ssh/authorized_keys` via `ssh-keygen -lf -` e `runuser`, e cria `/etc/sudoers.d/90-setupvibe-<nome>` validado com `visudo -cf` quando `--nopasswd`. Não adiciona ao grupo `docker`. `user nopasswd --remove` apaga `/etc/sudoers.d/90-setupvibe-<nome>`.
- **R-003**: Como a TUI desenha o módulo Usuários hoje → `shared/tui/screens.ts` monta `accountPanel` à esquerda e `Checklist` à direita sem barra de resumo no topo; `account-details-dialog.ts` apenas exibe os campos sem atalhos de ação; `create-user-dialog.ts` mostra apenas o formulário estreito sem painel de ajuda/FAQ.

#### Fontes e contexto consultados

- `AGENTS.md`, `V2.md`, `.specsfy/Spec.md`, `DESIGNSYSTEM.MD`, `INTERFACE.md`, `VIEWSPEC.md`, `/home/luizeof/hub/TUI.md`.
- `viewspec/0007-web-users/VIEWSPEC.md`.
- `shared/commands/user.ts`, `shared/users/accounts.ts`, `shared/users/create.ts`, `shared/users/ssh-key.ts`, `shared/service/api/routes/modules.ts`, `shared/service/api/operations/catalog.ts`.
- `web/src/modules/users/` (`UsersPage.tsx`, `AccountsGrid.tsx`, `AccountDetail.tsx`, `CreateUserForm.tsx`, `GrantSudoDialog.tsx`, `UserChecklist.tsx`, `model.ts`), `web/src/app/App.tsx`, `web/src/i18n/web-messages.ts`.
- `shared/tui/screens.ts`, `shared/tui/accounts.ts`, `shared/tui/account-details-dialog.ts`, `shared/tui/create-user-dialog.ts`, `shared/tui/i18n.ts`.

#### Documentação consultada

- Apenas fontes locais do repositório e `/home/luizeof/hub/TUI.md`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: Qual rota usar para o detalhe do usuário e para a criação? → **A**: `/users/:login` para a página de detalhes (máximo de dois níveis) e `/users/new` para a página própria de novo usuário, com redirecionamento com `replace` de `/users?item=<login>` para `/users/<login>` e de `/users?new=1` para `/users/new`.
- **Q**: Pode alterar rotas da API ou `openapi.ts`? → **A**: Não; usar apenas as rotas e comandos registrados existentes e anotar no relatório os campos ainda não expostos pela API (último acesso e chaves SSH).
- **Q**: Como organizar o FAQ de `/users/new`? → **A**: Coluna direita no desktop (`xl:col-span-5`) e abaixo do formulário no celular, com perguntas reais extraídas do código de `shared/users/create.ts` e `shared/commands/user.ts`, sem inventar comportamento.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Dashboard dos Usuários no topo de `/users` (`SummaryStrip` com números em JetBrains Mono derivados da API).
- Grade uniforme de cartões de usuários em `/users` (1/2/3 colunas) com avatar de iniciais, nome, login, papel sudo, estado e botão **Detalhes**, mantendo filtro por texto (`?q=`) e aba **Conferência** (`?tab=check`).
- Página dedicada do usuário em `/users/:login` com cabeçalho, dados completos de `GET /api/v1/users/:login` e todas as ações registradas (`user sudo`, `user nopasswd`, `user nopasswd --remove` com confirmação de consequência).
- Página própria de novo usuário em `/users/new`, tela inteira, duas colunas (formulário à esquerda, FAQ à direita; empilhado no celular), redirecionando para `/users/<login>` após criar.
- Paridade na TUI de usuários: resumo no topo, lista de contas, ficha do usuário com ações (`s` conceder sudo, `r` remover sudo sem senha) e criação de usuário com ajuda/FAQ ao lado (ou abaixo em terminais estreitos).
- Atualização de `viewspec/0007-web-users/VIEWSPEC.md`, quadros de referência da TUI e manuais pt-BR e en.

#### Fora de escopo

- Alterar `shared/service/`, `shared/service/api/openapi.ts`, `shared/parity.ts`, `web/src/app/modules.ts` ou criar novas rotas HTTP ou comandos CLI.
- Alterar outros módulos (`dashboard`, `inventory`, `machine`, `shell`).
- Criar exclusão de conta Linux pela interface (não há comando `user delete` registrado).

#### Atores

- **Administrador da máquina**: consulta o resumo das contas, inspeciona detalhes e permissões sudo de cada conta, ajusta privilégios sudo e cria novas contas Linux com segurança.

### 4. Princípios e restrições do projeto

- **PR-001**: Paridade entre TUI e web: cada dado e ação da tela web existe na TUI, ambos usando os mesmos comandos registrados (`user create`, `user sudo`, `user nopasswd`), sem caminho paralelo de shell.
- **PR-002**: Design pelo sistema do projeto (21 temas por tokens em `web/src/styles/app.css`, Space Grotesk em títulos, Inter no texto, JetBrains Mono nos números) e Hallmark Floor (zero cores literais, sem cartão dentro de cartão, sem `transition: all`, sem rótulo em caixa alta espaçada, sem ponto decorativo, foco visível e fallback `prefers-reduced-motion`).
- **PR-003**: Nenhum dado inventado: toda métrica do Dashboard dos Usuários vem da resposta de `GET /api/v1/users`; campos não expostos pela API não são fabricados.
- **PR-004**: Senha de criação viaja apenas como `stdin_secret` na execução confirmada (`oneTimeSecret`), nunca no plano, na URL, em storage ou em logs.

### 5. Histórias de usuário

#### US-001 — Ver o Dashboard dos Usuários e navegar na grade de contas (P1)

Como administrador da máquina, quero ver um resumo operacional no topo de Usuários e as contas organizadas em uma grade uniforme de cartões com botão Detalhes, para identificar rapidamente quem tem conta e sudo e abrir a ficha completa de cada usuário.

**Por que P1**: É a tela principal do módulo Usuários e substitui a tabela densa com painel lateral estreito.
**Teste independente**: Montar `/users` com fixtures de contas e conferir a faixa de resumo, a grade de até 3 colunas, os cartões com avatar/nome/login/sudo/Detalhes e o filtro `?q=`.
**Requisitos**: FR-001, FR-002, NFR-001

#### US-002 — Inspecionar um usuário e executar suas ações na página dedicada (P1)

Como administrador da máquina, quero abrir `/users/<login>` para ver todas as informações da conta e executar as ações disponíveis (conceder sudo, habilitar ou remover sudo sem senha) com plano, confirmação, progresso e resultado, para administrar permissões sem sair do fluxo seguro.

**Por que P1**: Centraliza os dados e todas as ações do usuário em uma página dedicada de até dois níveis.
**Teste independente**: Montar `/users/ana`, conferir os campos de `GET /api/v1/users/ana`, disparar `user sudo` e `user nopasswd --remove` com confirmação da consequência e verificar as chamadas a `POST /api/v1/operations`.
**Requisitos**: FR-003, FR-004, NFR-002

#### US-003 — Criar novo usuário em página própria com formulário e FAQ (P1)

Como administrador da máquina, quero criar uma conta Linux em `/users/new` com o formulário à esquerda e um FAQ prático à direita, sendo levado à página do usuário após concluir, para preencher a conta sem dúvidas sobre sudo, senha, chave SSH ou desfazer.

**Por que P1**: Tira o cadastro de um diálogo estreito e oferece orientação real durante a criação.
**Teste independente**: Montar `/users/new`, validar campos inválidos no navegador, conferir as perguntas do FAQ, enviar um usuário válido com `stdin_secret` e verificar o redirecionamento para `/users/<login>` após sucesso.
**Requisitos**: FR-005, FR-006, NFR-001, NFR-002

#### US-004 — Paridade completa na TUI de Usuários (P2)

Como administrador no terminal, quero ver o resumo de contas e pendências no topo da tela Usuários da TUI, executar ações de sudo dentro dos detalhes da conta e ver a ajuda ao lado do formulário de criação, para ter a mesma experiência da web.

**Por que P2**: Cumpre a regra obrigatória de paridade TUI/web do projeto.
**Teste independente**: Montar `userScreen`, `accountDetailsDialog` e `createUserDialog` nos testes da TUI e em `tui-matrix.test.ts` (80×24 a 200×60).
**Requisitos**: FR-007, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Dashboard dos Usuários e grade de cartões em `/users`

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-001
Feature: Dashboard e grade de contas em Usuários

  Scenario: Exibir faixa de resumo e cartões iguais com botão Detalhes
    Given que o serviço retorna contas Linux e a conferência do usuário de trabalho em GET /api/v1/users
    When a pessoa abre /users
    Then vê o Dashboard dos Usuários com total de contas, administradores sudo, shells ativos e pendências da conferência em algarismos tabulares
    And vê a grade de usuários com até 3 colunas contendo avatar de iniciais, nome, login, papel sudo e o botão Detalhes
    And clicar em Detalhes abre /users/<login>
```

#### AC-002 — Filtro de contas e aba Conferência preservados em `/users`

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-002
Feature: Filtro e aba Conferência em Usuários

  Scenario: Filtrar contas pela URL e alternar para Conferência
    Given que há múltiplas contas em GET /api/v1/users
    When a pessoa abre /users?q=ana
    Then a grade exibe apenas os cartões que correspondem ao filtro
    When alterna para a aba Conferência
    Then vê o checklist traduzido do usuário de trabalho com progresso e pendências
```

#### AC-003 — Estado vazio e erro de carregamento em `/users`

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: Estados vazio e erro em Usuários

  Scenario: Filtro sem resultado mostra EmptyState com recuperação
    Given que existem contas cadastradas
    When a pessoa filtra por um texto sem correspondência
    Then vê o estado vazio explicando o motivo e o botão Limpar filtro
```

#### AC-004 — Página de detalhes `/users/:login` com todos os dados e ações

**Cobre**: US-002, FR-003, FR-004, NFR-002

```gherkin
@US-002 @FR-003 @FR-004 @NFR-002 @AC-004
Feature: Página dedicada do usuário

  Scenario: Consultar ficha completa e conceder sudo via OperationDialog
    Given que a conta ana existe em GET /api/v1/users/ana
    When a pessoa abre /users/ana
    Then vê cabeçalho com nome, login, UID, estado e botão Voltar
    And vê os dados de identidade, grupos, regras sudo e prazos da senha
    When aciona Conceder sudo com opção Sudo sem senha
    Then abre o diálogo de operação com plano de user sudo ana --nopasswd e executa somente após confirmação
```

#### AC-005 — Ação destrutiva de remover sudo sem senha confirma consequência

**Cobre**: US-002, FR-003, FR-004, NFR-002

```gherkin
@US-002 @FR-003 @FR-004 @NFR-002 @AC-005
Feature: Remoção da regra sudo sem senha

  Scenario: Confirmar consequência antes de rodar user nopasswd --remove
    Given que a pessoa está em /users/luiz
    When aciona Remover sudo sem senha
    Then vê um alertdialog explicando que /etc/sudoers.d/90-setupvibe-luiz será removido e que o sudo voltará a pedir senha
    When confirma e aprova o plano
    Then o serviço recebe POST /api/v1/operations para user nopasswd luiz --remove
```

#### AC-006 — Conta inexistente em `/users/:login` e proteção de `root`

**Cobre**: US-002, FR-003, FR-004, NFR-002

```gherkin
@US-002 @FR-003 @FR-004 @NFR-002 @AC-006
Feature: Limites na página do usuário

  Scenario: Conta ausente retorna estado vazio com volta à lista
    Given que GET /api/v1/users/desconhecido responde 404
    When a pessoa abre /users/desconhecido
    Then vê mensagem informando que a conta não foi encontrada e o link para voltar a /users
```

#### AC-007 — Página `/users/new` em duas colunas com formulário e FAQ

**Cobre**: US-003, FR-005, FR-006, NFR-001, NFR-002

```gherkin
@US-003 @FR-005 @FR-006 @NFR-001 @NFR-002 @AC-007
Feature: Página própria de novo usuário

  Scenario: Criar usuário válido e ir para a página do usuário
    Given que a pessoa abre /users/new
    Then vê a página inteira em duas colunas com o formulário à esquerda e o FAQ real à direita
    When preenche nome, permissão, senha, confirmação e chave SSH válida e confirma o plano
    Then a senha viaja apenas em stdin_secret na execução confirmada
    And ao fechar o resultado bem-sucedido a pessoa é levada para /users/<login>
```

#### AC-008 — Validação de formulário em `/users/new` sem enviar dados inválidos

**Cobre**: US-003, FR-005, FR-006, NFR-002

```gherkin
@US-003 @FR-005 @FR-006 @NFR-002 @AC-008
Feature: Validação local em /users/new

  Scenario: Impedir envio com nome inválido, senha divergente ou chave SSH inválida
    Given que a pessoa está em /users/new
    When envia o formulário com campo inválido
    Then o erro aparece ligado ao campo com aria-invalid e foco no primeiro campo inválido
    And nenhuma requisição é enviada para POST /api/v1/operations
```

#### AC-009 — Redirecionamento de links antigos `?new=1` e `?item=<login>`

**Cobre**: US-003, FR-005, FR-006, NFR-001

```gherkin
@US-003 @FR-005 @FR-006 @NFR-001 @AC-009
Feature: Compatibilidade de endereços antigos de Usuários

  Scenario: Redirecionar ?new=1 e ?item=<login> para as páginas dedicadas
    Given que a pessoa acessa /users?new=1 ou /users?item=ana
    Then o navegador substitui o endereço para /users/new ou /users/ana respectivamente
```

#### AC-010 — Paridade TUI: resumo, ações nos detalhes e ajuda no novo usuário

**Cobre**: US-004, FR-007, NFR-003

```gherkin
@US-004 @FR-007 @NFR-003 @AC-010
Feature: Paridade da TUI no módulo Usuários

  Scenario: Exibir resumo na tela Usuários da TUI
    Given que a tela userScreen é montada na TUI
    Then exibe faixa de resumo com total de contas e pendências da conferência
    And mantém navegação por teclado e mouse sem corte em 80x24 a 200x60
```

#### AC-011 — Ações de sudo e remoção de nopasswd nos detalhes da TUI

**Cobre**: US-004, FR-007, NFR-003

```gherkin
@US-004 @FR-007 @NFR-003 @AC-011
Feature: Ações na ficha da conta na TUI

  Scenario: Acionar concessão de sudo e remoção de nopasswd a partir dos detalhes
    Given que a ficha de uma conta está aberta na TUI
    Then exibe as teclas de ação disponíveis para sudo e remoção de sudo sem senha
    And exige confirmação antes de executar o comando registrado
```

#### AC-012 — Novo usuário na TUI com ajuda ao lado ou abaixo

**Cobre**: US-004, FR-007, NFR-003

```gherkin
@US-004 @FR-007 @NFR-003 @AC-012
Feature: Formulário e ajuda de novo usuário na TUI

  Scenario: Exibir formulário e resumo de ajuda em duas colunas ou empilhado
    Given que a pessoa abre o diálogo de novo usuário na TUI
    Then vê o formulário junto da ajuda contextual sobre sudo, senha, chave SSH e desfazimento
    And em terminais estreitos a ajuda se posiciona abaixo do formulário sem sobreposição
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O módulo `/users` deve exibir no topo o **Dashboard dos Usuários** (`SummaryStrip`) com total de contas, administradores sudo, contas com shell interativo (ou grupo docker quando exposto) e pendências da conferência do usuário de trabalho, em algarismos tabulares JetBrains Mono, derivados exclusivamente de `GET /api/v1/users`.
- **FR-002**: A aba **Contas** de `/users` deve renderizar uma grade uniforme de cartões iguais (1 coluna no celular, 2 em telas médias, no máximo 3 nas largas), cada cartão com avatar de iniciais, nome, login, UID, papel sudo, estado/grupos e botão **Detalhes** apontando para `/users/<login>`, mantendo filtro por `?q=` e a aba **Conferência** (`?tab=check`).
- **FR-003**: A rota `/users/:login` deve renderizar a página dedicada do usuário com cabeçalho (`PageHeader` com nome, login, UID, estado e botão Voltar), todos os dados de `GET /api/v1/users/:login` organizados em seções claras e estados de carregando, 404 (não encontrado) e erro com nova tentativa.
- **FR-004**: A página `/users/:login` deve oferecer todas as ações registradas para contas existentes (`user sudo`, `user nopasswd` e `user nopasswd --remove`), sempre via `OperationDialog` (plano, confirmação, progresso e resultado), exigindo `AlertDialog` com a consequência explícita antes de remover `nopasswd`, e bloqueando mutações em `root` com justificativa clara.
- **FR-005**: A rota `/users/new` deve renderizar uma página inteira em duas colunas no desktop (formulário à esquerda, FAQ à direita) e empilhada no celular (FAQ abaixo do formulário), com redirecionamento com `replace` de `/users?new=1` e `/users?item=<login>`.
- **FR-006**: O formulário de `/users/new` deve validar nome, permissão, senha, confirmação e chave pública SSH localmente antes do plano, enviar a senha apenas em `stdin_secret`, redirecionar para `/users/<login>` após criação concluída, e o FAQ ao lado deve responder perguntas reais (o que é configurado, níveis de sudo, envio de senha, chave SSH, grupo docker e como desfazer) baseadas no código do projeto.
- **FR-007**: A TUI de Usuários (`shared/tui/screens.ts`, `accounts.ts`, `account-details-dialog.ts`, `create-user-dialog.ts`) deve exibir o resumo no topo, permitir ações de sudo e remoção de `nopasswd` na ficha da conta com confirmação, e exibir ajuda/FAQ ao lado (ou abaixo em terminais estreitos) no formulário de novo usuário.

#### Não funcionais

- **NFR-001**: Conformidade visual e responsiva nos viewports 390, 1366 e 1920 px nos modos Marinho escuro e claro, com tokens dos 21 temas, zero cores literais fora do bloco de tokens, zero rolagem horizontal, alvos de 44 px no toque e `sloplint` sem `FAIL`. **Verificação**: capturas em 390/1366/1920 px, `sloplint` e testes de componente.
- **NFR-002**: Segurança e acessibilidade WCAG 2.2 AA: senha nunca em plano/URL/storage/log, `aria-invalid` e `aria-describedby` em erros com foco no primeiro campo inválido, foco visível instantâneo e fallback `prefers-reduced-motion`. **Verificação**: testes em `web/tests/modules/users.test.tsx`.
- **NFR-003**: Paridade de qualidade da TUI e documentação: `shared/tests/tui-matrix.test.ts` verde em 80×24 a 200×60 (pt-BR escuro e en claro), quadros de referência atualizados e `bun run docs:coverage` em 100%, sem travessão nos manuais pt-BR e en. **Verificação**: `bun test shared/tests/tui-matrix.test.ts` e `bun run docs:coverage`.

#### Erros e casos-limite

- `GET /api/v1/users` falha → exibe `ErrorRegion` com causa e botão "Tentar de novo".
- `GET /api/v1/users/:login` retorna 404 → exibe `EmptyState` informando que a conta não existe e link para `/users`.
- `login === "root"` em `/users/:login` → exibe os dados de leitura, mas desabilita mutações sudo explicando que o SetupVibe não altera regras sudo de `root`.
- `accounts` sem `groups`/`sudo` (retorno mínimo de `getent passwd`) → o cartão e o dashboard adaptam-se graciosamente usando shell interativo e os dados presentes, sem inventar contagem.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| designfy-systems | padrão | Telas de sistema com dashboard, grade, detalhe e formulário | specify, tasks, implement, validate |
| designfy-responsive | padrão | Grade 1/2/3 colunas e página 2 colunas em 390/1366/1920 px | implement, validate |
| designfy-accessibility | padrão | Foco em erro, alertdialog destrutivo e teclado | implement, validate |

#### Contexto existente

- Web em React 19 + Tailwind 4 + `wouter` + `lucide-react` em `web/src/modules/users/`.
- Componentes compartilhados já existentes: `PageHeader`, `SummaryStrip`, `Panel`, `PanelHeader`, `Tabs`, `TabPanel`, `FilterBar`, `Facts`, `StatusBadge`, `EmptyState`, `RegionState`, `OperationDialog`, `AlertDialog`, `Field`, `Input`, `Button`.
- TUI em OpenTUI em `shared/tui/` com testes em `shared/tests/tui-states.test.ts` e `shared/tests/tui-matrix.test.ts`.

#### Arquitetura e módulos

- `web/src/modules/users/model.ts`: helpers puros (`validateAccount`, `sudoKey`, `userInitials`, `displayName`, `summarizeUsers`, `isInteractiveShell`, `isSudoAccount`).
- `web/src/modules/users/UsersDashboard.tsx`: `SummaryStrip` no topo de `/users`.
- `web/src/modules/users/UserCardGrid.tsx`: grade uniforme de 1/2/3 colunas com cartões de conta e botão **Detalhes**.
- `web/src/modules/users/UsersPage.tsx`: composição da tela `/users` (Dashboard + abas Contas e Conferência + redirecionamentos `?new=1` e `?item=`).
- `web/src/modules/users/UserDetailPage.tsx`: página `/users/:login` com identidade, permissões/senha e painel de ações (`user sudo`, `user nopasswd`, `user nopasswd --remove`).
- `web/src/modules/users/NewUserPage.tsx` e `UserCreateFaq.tsx`: página `/users/new` em 2 colunas (formulário + FAQ).
- `shared/tui/screens.ts`, `shared/tui/accounts.ts`, `shared/tui/account-details-dialog.ts`, `shared/tui/create-user-dialog.ts`: resumo no topo, ações na ficha e ajuda no novo usuário.

#### Migrations

- Não aplicável (nenhuma tabela ou schema alterado).

#### Models

- `web/src/modules/users/model.ts`: funções puras de validação, resumo de indicadores e formatação de identidade de conta Linux.

#### Controllers e casos de uso

- Nenhum controller ou rota HTTP alterada; todas as ações continuam chamando `POST /api/v1/operations` com `["user", "create"]`, `["user", "sudo"]` e `["user", "nopasswd"]`.

#### Views e experiência

- `/users`: `UsersPage` (loading skeleton, erro com retry, vazio com ação, cheio com Dashboard e grade de cartões).
- `/users/:login`: `UserDetailPage` (loading skeleton, 404 com volta, erro com retry, cheio com dados e ações).
- `/users/new`: `NewUserPage` (formulário validado + FAQ em 2 colunas, redireciona para `/users/<login>` ao concluir).
- TUI `userScreen`: faixa de resumo + contas + checklist; ficha com ações; criação com ajuda lateral/inferior.

#### Queries e repositórios

- Leitura pelas rotas existentes `GET /api/v1/users` e `GET /api/v1/users/:name` via `web/src/lib/api.ts`.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
specs/draft/0060-users-dashboard-pages/
  spec.md
web/src/app/App.tsx
web/src/modules/users/
  model.ts
  UsersDashboard.tsx
  UserCardGrid.tsx
  UsersPage.tsx
  UserDetailPage.tsx
  NewUserPage.tsx
  UserCreateFaq.tsx
  GrantSudoDialog.tsx
  UserChecklist.tsx
web/src/i18n/web-messages.ts
web/src/styles/app.css
web/tests/modules/users.test.tsx
shared/tui/
  screens.ts
  accounts.ts
  account-details-dialog.ts
  create-user-dialog.ts
  i18n.ts
shared/tests/tui-users-parity.test.ts
viewspec/0007-web-users/VIEWSPEC.md
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| LinuxAccount | `name` (login) | `uid`, `gid`, `gecos`, `home`, `shell`, opcionais `groups`, `sudo` | Possui 0..1 `AccountDetails` em `GET /api/v1/users/:name` |
| AccountDetails | `name` (login) | `primary`, `groups`, `rules`, `passwordStatus`, `changed`, `expires`, `inactive`, `accountExpires`, `minDays`, `maxDays`, `warnDays` | Estende `LinuxAccount` |
| ChecklistEntry | `label` | `ok`, `detail`, `group` (`permissions`, `folders`, `setupvibe`) | Pertence ao resumo de `UsersData` |
| NewAccount | `name` | `name` (`^[a-z_][a-z0-9_-]{0,31}$`, `!== "root"`), `permission` (`none`/`sudo`/`nopasswd`), `password`, `repeat`, `sshKey` | Dispara `user create` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Conta Linux | Sem sudo | `user sudo <name>` confirmado | Sudo com senha | Adiciona ao grupo `sudo`/`wheel` e remove regra `nopasswd` |
| Conta Linux | Sudo com senha | `user nopasswd <name>` ou `user sudo <name> --nopasswd` | Sudo sem senha | Cria `/etc/sudoers.d/90-setupvibe-<name>` validado por `visudo` |
| Conta Linux | Sudo sem senha | `user nopasswd <name> --remove` confirmado | Sudo com senha | Remove `/etc/sudoers.d/90-setupvibe-<name>` após confirmar consequência |
| Nova conta | Formulário válido | `user create` concluído | Conta criada em `/users/<login>` | Senha trafega apenas em `stdin_secret` |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim, no console web (`/users`, `/users/:login`, `/users/new`) e na TUI (`userScreen`).

#### Stack e convenções de interface

- React 19, TypeScript, Tailwind 4 (`web/src/styles/app.css`), `wouter`, `lucide-react`, primitives shadcn/ui em `web/src/components/ui/`, testes em Bun com `@testing-library/react` em `web/tests/`.
- TUI em OpenTUI (`@opentui/core`) seguindo `/home/luizeof/hub/TUI.md`.

#### Telas e responsabilidades

- **Usuários (`/users`)**: Dashboard dos Usuários no topo, abas Contas (grade de cartões iguais até 3 colunas com filtro) e Conferência (checklist do usuário de trabalho). ViewSpec: [VIEWSPEC.md](../../../viewspec/0007-web-users/VIEWSPEC.md).
- **Detalhes do usuário (`/users/:login`)**: Ficha completa da conta com identidade, grupos, regras sudo, prazos da senha e todas as ações registradas (`user sudo`, `user nopasswd`, `user nopasswd --remove`). ViewSpec: [VIEWSPEC.md](../../../viewspec/0007-web-users/VIEWSPEC.md).
- **Novo usuário (`/users/new`)**: Página inteira em duas colunas com formulário de criação à esquerda e FAQ real à direita; ao concluir, navega para `/users/<login>`. ViewSpec: [VIEWSPEC.md](../../../viewspec/0007-web-users/VIEWSPEC.md).
- **TUI Usuários (`userScreen`)**: Resumo no topo, lista de contas, checklist, ficha da conta com ações e diálogo de novo usuário com ajuda ao lado/abaixo.

#### Fluxo de informação e navegação

- A pessoa entra em `/users` pelo item **Usuários** da barra lateral (`AppSidebar`, tecla `3` ou equivalente da edição). O `Breadcrumb` da `TopBar` exibe a máquina/edição e o módulo `Usuários` (e o login ou `Criar usuário` nas subpáginas).
- Em `/users`, clica em **Detalhes** no cartão para abrir `/users/<login>` ou em **Criar usuário** (ou tecla `n`) para abrir `/users/new`.
- Em `/users/<login>`, o botão **Voltar** retorna para `/users`; ações abrem confirmação/plano em `OperationDialog` e recarregam a conta ao concluir.
- Em `/users/new`, cancelar ou **Voltar** retorna para `/users`; concluir a criação navega para `/users/<login>`.

#### Menus e navegação principal

- **Menu**: AppSidebar — **Rótulo**: Usuários — **Destino**: `/users` (item já existente em `web/src/app/modules.ts`, sem alteração de `modules.ts`).

#### Formulários e ações

- **Criar usuário (`/users/new`)**: página inteira em 2 colunas (`xl:grid-cols-12`, 7 colunas formulário + 5 colunas FAQ). Campos: Nome (obrigatório), Permissão (rádios: Sem sudo, Sudo com senha, Sudo sem senha), Senha (obrigatório), Confirmação (obrigatório), Chave pública SSH (opcional). Validação no submit com `aria-invalid`, `aria-describedby` e foco no primeiro erro. Ação principal: `Revisar plano` → `OperationDialog`.
- **Ações em `/users/:login`**: `Conceder sudo` (`GrantSudoDialog` → `OperationDialog`), `Habilitar sudo sem senha` (`OperationDialog` com alerta) e `Remover sudo sem senha` (`AlertDialog` de consequência → `OperationDialog`).

#### Composição e disposição

- Layout fluido (`data-layout="fluid"`) com `gap-gutter` (20 px) entre cartões, `PageHeader` reutilizável, `SummaryStrip` única no topo de `/users`, grade de cartões `grid-cols-1 lg:grid-cols-2 xl:grid-cols-3`, `Panel` com `h-full` e sem cartão dentro de cartão.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Usuários | UsersDashboard | Faixa de indicadores do módulo | web/src/modules/users/UsersDashboard.tsx | SummaryStrip | próprio | Reuso de SummaryStrip |
| Usuários | UserCardGrid | Grade uniforme de cartões até 3 colunas | web/src/modules/users/UserCardGrid.tsx | Panel, StatusBadge, Button | shadcn/ui + próprio | Novo bloco para substituir DataGrid em Usuários |
| Usuários | UsersPage | Composição da rota /users e abas | web/src/modules/users/UsersPage.tsx | PageHeader, Tabs, FilterBar, RegionState | próprio | Extensão do existente |
| Detalhe | UserDetailPage | Página /users/:login com dados e ações | web/src/modules/users/UserDetailPage.tsx | PageHeader, Panel, Facts, AlertDialog, OperationDialog | shadcn/ui + próprio | Novo bloco de página dedicada |
| Novo usuário | NewUserPage | Página /users/new em 2 colunas | web/src/modules/users/NewUserPage.tsx | PageHeader, Panel, Field, Input, Button, OperationDialog | shadcn/ui + próprio | Novo bloco substituindo diálogo lateral |
| Novo usuário | UserCreateFaq | Coluna de FAQ real sobre criação de conta | web/src/modules/users/UserCreateFaq.tsx | Panel, PanelHeader | próprio | Novo bloco |

#### Estados e acessibilidade

- Loading com skeletons na forma da página (`aria-busy`), vazio com `EmptyState`, erro com `ErrorNote` e retry, 404 em `/users/:login` com caminho de retorno.
- `Breadcrumb` na `TopBar` preserva o contexto da máquina e marca a tela atual.
- Alvos de toque ≥ 44 px, foco visível instantâneo, atalhos de uma tecla desativados em campos de texto, e `prefers-reduced-motion` respeitado.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar
- Todas as telas de Usuários reutilizam o mesmo `PageHeader` compartilhado.
- **listar**: Substitui o `DataGrid` com `coluna ID` por grade uniforme `UserCardGrid` em `/users` (exceção explícita do Luiz: "listar em grid", mantendo UID como identificador visível em cada cartão) — Tarefa: T014
- **consultar**: Botão **Detalhes** em cada cartão abre `/users/:login` por mouse e teclado — Tarefa: T015
- **criar**: Botão **Criar usuário** no `PageHeader` (e tecla `n`) abre a página `/users/new` em duas colunas — Tarefa: T016
- **editar**: Ações de permissão sudo (`user sudo`, `user nopasswd`, `user nopasswd --remove`) em `/users/:login` via `OperationDialog` e `AlertDialog` — Tarefa: T015

#### Revisão visual durante o desenvolvimento

- Toda tarefa de interface registra no item `VISUAL` a conferência de bordas, espaçamentos, margens, padding, tipografia (Space Grotesk, Inter, JetBrains Mono), contraste e ausência de overflow nos viewports 390, 1366 e 1920 px (Marinho escuro e claro) e `sloplint`.

#### APIs expostas

- Nenhuma nova rota criada; consome `GET /api/v1/users`, `GET /api/v1/users/:name` e `POST /api/v1/operations` já existentes.

#### APIs externas utilizadas

- Nenhuma.

#### Documentação das APIs consultadas

- `shared/service/api/routes/modules.ts` e `shared/service/api/operations/catalog.ts` (fontes locais).

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: funções puras de `web/src/modules/users/model.ts` e componentes React em `web/tests/modules/users.test.tsx`.
- **Integração/contrato**: fluxo completo de `OperationDialog` com `POST /api/v1/operations` (plano, confirmação, `stdin_secret`) e montagem da TUI em `shared/tests/tui-users-parity.test.ts` e `shared/tests/tui-matrix.test.ts`.
- **BDD/aceite**: cenários AC-001 a AC-012 da seção 6 informam diretamente os casos TDD com marcadores `SPECSFY:`.
- **Runner TDD**: `bun test` (runner nativo do projeto).
- **E2E**: capturas visuais em 390, 1366 e 1920 px via `web/dev/preview.ts` + `sloplint`.
- **Verificação manual**: conferência visual das capturas em Marinho escuro e claro.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-001, AC-001 | AC-001 na seção 6 | `web/tests/modules/users.test.tsx` (caso AC-001) | RED observado (`bun test` 14 fail) | GREEN (`11 pass, 0 fail`) | `bun test web/tests/modules/users.test.tsx` verde |
| US-001, FR-001, FR-002, NFR-001, AC-002 | AC-002 na seção 6 | `web/tests/modules/users.test.tsx` (caso AC-002) | RED observado (`bun test` 14 fail) | GREEN (`11 pass, 0 fail`) | `bun test web/tests/modules/users.test.tsx` verde |
| US-001, FR-001, FR-002, NFR-001, AC-003 | AC-003 na seção 6 | `web/tests/modules/users.test.tsx` (caso AC-003) | RED observado (`bun test` 14 fail) | GREEN (`11 pass, 0 fail`) | `bun test web/tests/modules/users.test.tsx` verde |
| US-002, FR-003, FR-004, NFR-002, AC-004 | AC-004 na seção 6 | `web/tests/modules/users.test.tsx` (caso AC-004) | RED observado (`bun test` 14 fail) | GREEN (`11 pass, 0 fail`) | `bun test web/tests/modules/users.test.tsx` verde |
| US-002, FR-003, FR-004, NFR-002, AC-005 | AC-005 na seção 6 | `web/tests/modules/users.test.tsx` (caso AC-005) | RED observado (`bun test` 14 fail) | GREEN (`11 pass, 0 fail`) | `bun test web/tests/modules/users.test.tsx` verde |
| US-002, FR-003, FR-004, NFR-002, AC-006 | AC-006 na seção 6 | `web/tests/modules/users.test.tsx` (caso AC-006) | RED observado (`bun test` 14 fail) | GREEN (`11 pass, 0 fail`) | `bun test web/tests/modules/users.test.tsx` verde |
| US-003, FR-005, FR-006, NFR-001, NFR-002, AC-007 | AC-007 na seção 6 | `web/tests/modules/users.test.tsx` (caso AC-007) | RED observado (`bun test` 14 fail) | GREEN (`11 pass, 0 fail`) | `bun test web/tests/modules/users.test.tsx` verde |
| US-003, FR-005, FR-006, NFR-002, AC-008 | AC-008 na seção 6 | `web/tests/modules/users.test.tsx` (caso AC-008) | RED observado (`bun test` 14 fail) | GREEN (`11 pass, 0 fail`) | `bun test web/tests/modules/users.test.tsx` verde |
| US-003, FR-005, FR-006, NFR-001, AC-009 | AC-009 na seção 6 | `web/tests/modules/users.test.tsx` (caso AC-009) | RED observado (`bun test` 14 fail) | GREEN (`11 pass, 0 fail`) | `bun test web/tests/modules/users.test.tsx` verde |
| US-004, FR-007, NFR-003, AC-010 | AC-010 na seção 6 | `shared/tests/tui-users-parity.test.ts` (caso AC-010) | RED observado (`bun test` 14 fail) | GREEN (`25 pass, 0 fail`) | `tui-matrix.test.ts` e `linux-accounts.test.ts` verdes |
| US-004, FR-007, NFR-003, AC-011 | AC-011 na seção 6 | `shared/tests/tui-users-parity.test.ts` (caso AC-011) | RED observado (`bun test` 14 fail) | GREEN (`25 pass, 0 fail`) | `tui-matrix.test.ts` e `linux-accounts.test.ts` verdes |
| US-004, FR-007, NFR-003, AC-012 | AC-012 na seção 6 | `shared/tests/tui-users-parity.test.ts` (caso AC-012) | RED observado (`bun test` 14 fail) | GREEN (`25 pass, 0 fail`) | `tui-matrix.test.ts` e `linux-accounts.test.ts` verdes |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-001 | AC-001, AC-002, AC-003 | Unidade/Integração | `bun test web/tests/modules/users.test.tsx` | Passed (`bun test web/tests/modules/users.test.tsx`, 11 pass, 0 fail) |
| US-002, FR-003, FR-004, NFR-002 | AC-004, AC-005, AC-006 | Unidade/Integração | `bun test web/tests/modules/users.test.tsx` | Passed (`bun test web/tests/modules/users.test.tsx`, 11 pass, 0 fail) |
| US-003, FR-005, FR-006, NFR-001, NFR-002 | AC-007, AC-008, AC-009 | Unidade/Integração | `bun test web/tests/modules/users.test.tsx` | Passed (`bun test web/tests/modules/users.test.tsx`, 11 pass, 0 fail) |
| US-004, FR-007, NFR-003 | AC-010, AC-011, AC-012 | Unidade/Integração | `bun test shared/tests/tui-users-parity.test.ts shared/tests/tui-matrix.test.ts` | Passed (`bun test shared/tests/tui-users-parity.test.ts shared/tests/tui-states.test.ts` 13 pass, 0 fail; `tui-matrix.test.ts` 5 pass, 0 fail) |

### 13. Validações

#### Gate do Ato I — Definição

- **Estado**: Passed
- **Verificado em**: 2026-12-09
- **Resultado**: Aprovado por `specsfy gate spec 0060`.

#### Gate do Ato II — Plano

- **Estado**: Passed
- **Verificado em**: 2026-12-09
- **Resultado**: Aprovado por `specsfy gate tasks 0060`.

#### Gate do Ato III — Entrega

- **Estado**: Passed
- **Verificado em**: 2026-12-09
- **Resultado**: Web (11/11), TUI (25/25 incluindo `tui-matrix.test.ts`), `tsc` sem erros fora de `assets.gen.ts`, `sloplint` 0 FAIL, `docs:coverage` 100%, 18 capturas 390/1366/1920 px (escuro/claro) revisadas.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Derivar do AC-001 caso TDD falhando em `web/tests/modules/users.test.tsx` — Refs: US-001, FR-001, FR-002, NFR-001, AC-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-001 e `web/tests/modules/users.test.tsx`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para Dashboard e grade de cartões.
  - [x] **VERIFY**: Observar RED válido com `bun test web/tests/modules/users.test.tsx`.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Garantir asserções sem fragilidade.

- [x] T002 [TEST] [TDD] [US-001] Derivar do AC-002 caso TDD falhando em `web/tests/modules/users.test.tsx` — Refs: US-001, FR-001, FR-002, NFR-001, AC-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-002.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para filtro `?q=` e aba Conferência.
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Revisar cobertura de URL state.

- [x] T003 [TEST] [TDD] [US-001] Derivar do AC-003 caso TDD falhando em `web/tests/modules/users.test.tsx` — Refs: US-001, FR-001, FR-002, NFR-001, AC-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-003.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para estado vazio com recuperação.
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Verificar limpeza do filtro.

- [x] T004 [TEST] [TDD] [US-002] Derivar do AC-004 caso TDD falhando em `web/tests/modules/users.test.tsx` — Refs: US-002, FR-003, FR-004, NFR-002, AC-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-004.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para `/users/ana` e `user sudo`.
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Validar payload exato de `POST /api/v1/operations`.

- [x] T005 [TEST] [TDD] [US-002] Derivar do AC-005 caso TDD falhando em `web/tests/modules/users.test.tsx` — Refs: US-002, FR-003, FR-004, NFR-002, AC-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-005.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para confirmação destrutiva de `user nopasswd --remove`.
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Conferir `role="alertdialog"`.

- [x] T006 [TEST] [TDD] [US-002] Derivar do AC-006 caso TDD falhando em `web/tests/modules/users.test.tsx` — Refs: US-002, FR-003, FR-004, NFR-002, AC-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-006.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para 404 em `/users/:login` e proteção de `root`.
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Conferir link de retorno.

- [x] T007 [TEST] [TDD] [US-003] Derivar do AC-007 caso TDD falhando em `web/tests/modules/users.test.tsx` — Refs: US-003, FR-005, FR-006, NFR-001, NFR-002, AC-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-007.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para `/users/new` (2 colunas, FAQ, `stdin_secret`, navegação para `/users/<login>`).
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Conferir ausência de senha em `browserLeftovers()`.

- [x] T008 [TEST] [TDD] [US-003] Derivar do AC-008 caso TDD falhando em `web/tests/modules/users.test.tsx` — Refs: US-003, FR-005, FR-006, NFR-002, AC-008 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-008.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para validação local e foco no primeiro erro em `/users/new`.
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Cobrir nome, senha, repetição e chave SSH.

- [x] T009 [TEST] [TDD] [US-003] Derivar do AC-009 caso TDD falhando em `web/tests/modules/users.test.tsx` — Refs: US-003, FR-005, FR-006, NFR-001, AC-009 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-009.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para redirecionamento de `?new=1` e `?item=<login>`.
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Conferir uso de `replace`.

- [x] T010 [TEST] [TDD] [US-004] Derivar do AC-010 caso TDD falhando em `shared/tests/tui-users-parity.test.ts` — Refs: US-004, FR-007, NFR-003, AC-010 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-010 e `shared/tests/tui-states.test.ts`.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para o resumo no topo de `userScreen`.
  - [x] **VERIFY**: Observar RED válido com `bun test shared/tests/tui-users-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Usar renderer de teste isolado.

- [x] T011 [TEST] [TDD] [US-004] Derivar do AC-011 caso TDD falhando em `shared/tests/tui-users-parity.test.ts` — Refs: US-004, FR-007, NFR-003, AC-011 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-011.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para ações de sudo e remoção de `nopasswd` na ficha da conta na TUI.
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Testar confirmação antes de executar.

- [x] T012 [TEST] [TDD] [US-004] Derivar do AC-012 caso TDD falhando em `shared/tests/tui-users-parity.test.ts` — Refs: US-004, FR-007, NFR-003, AC-012 — Depends: none
  - [x] **PREP**: Ler o Gherkin do AC-012.
  - [x] **EXECUTE**: Escrever o caso TDD com marcador `SPECSFY:` para ajuda lateral/inferior em `createUserDialog`.
  - [x] **VERIFY**: Observar RED válido.
  - [x] **VISUAL**: Não aplicável — tarefa exclusiva de teste automatizado.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na seção 11.
  - [x] **IMPROVE**: Testar largura larga e estreita.

#### Fase 2 — Web: modelo, Dashboard, grade e páginas

- [x] T013 [CODE] [US-001] Implementar helpers em `web/src/modules/users/model.ts`, textos em `web/src/i18n/web-messages.ts`, rotas de usuários em `web/src/app/App.tsx` e bloco `spec 0060` em `web/src/styles/app.css` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-005, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009
  - [x] **PREP**: Revisar rotas de usuários em `App.tsx` e chaves `users.*` em `web-messages.ts`.
  - [x] **EXECUTE**: Implementar helpers de resumo/iniciais, textos pt-BR/en, rotas `/users`, `/users/new`, `/users/:login` e estilos por tokens.
  - [x] **VERIFY**: `bunx tsc --noEmit -p web`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding, tokens de cor, tipografia e `prefers-reduced-motion` no bloco `spec 0060` de `app.css`.
  - [x] **EVIDENCE**: Registrar verificação de tipos e revisão dos tokens.
  - [x] **IMPROVE**: Manter `web-messages.ts` sincronizado em pt-BR e en.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-005","NFR-001"],"files":["web/src/modules/users/model.ts","web/src/i18n/web-messages.ts","web/src/app/App.tsx","web/src/styles/app.css"],"commands":[{"run":"bun test web/tests/modules/users.test.tsx","exit":0}]} -->

- [x] T014 [CODE] [US-001] Implementar `UsersDashboard`, `UserCardGrid` (substituindo `DataGrid` mantendo `coluna ID`/UID visível) e atualizar `UsersPage` em `web/src/modules/users/` — Refs: US-001, FR-001, FR-002, NFR-001, AC-001, AC-002, AC-003 — Depends: T013
  - [x] **PREP**: Conferir `SummaryStrip`, `FilterBar`, `Tabs` e `UserChecklist`.
  - [x] **EXECUTE**: Criar `UsersDashboard` e `UserCardGrid` (1/2/3 colunas) e compor `UsersPage` com redirecionamentos `?new=1` e `?item=`.
  - [x] **VERIFY**: `bun test web/tests/modules/users.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding, tipografia (JetBrains Mono nos números), grade 1/2/3 colunas, avatar de iniciais e ausência de overflow em 390/1366/1920 px.
  - [x] **EVIDENCE**: Registrar saída dos testes e capturas de `/users`.
  - [x] **IMPROVE**: Garantir alinhamento de altura (`h-full`) nos cartões.
  <!-- specsfy:evidence {"task":"T014","refs":["US-001","FR-001","FR-002","NFR-001","AC-001","AC-002","AC-003"],"files":["web/src/modules/users/UsersDashboard.tsx","web/src/modules/users/UserCardGrid.tsx","web/src/modules/users/UsersPage.tsx"],"commands":[{"run":"bun test web/tests/modules/users.test.tsx","exit":0}]} -->

- [x] T015 [CODE] [US-002] Implementar `UserDetailPage` (tela de detalhe com botão Detalhes para consultar e ações para editar permissões sudo) em `web/src/modules/users/UserDetailPage.tsx` com todos os dados e todas as ações registradas — Refs: US-002, FR-003, FR-004, NFR-001, NFR-002, AC-004, AC-005, AC-006 — Depends: T013
  - [x] **PREP**: Conferir `GET /api/v1/users/:name`, `OperationDialog` e `AlertDialog`.
  - [x] **EXECUTE**: Criar `UserDetailPage` com cabeçalho, dados completos, ações `user sudo`, `user nopasswd` e `user nopasswd --remove` com confirmação de consequência, 404 e proteção de `root`.
  - [x] **VERIFY**: `bun test web/tests/modules/users.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding, tipografia e estados em 390/1366/1920 px.
  - [x] **EVIDENCE**: Registrar saída dos testes e capturas de `/users/ana`.
  - [x] **IMPROVE**: Garantir acessibilidade de foco e rótulos nas ações.
  <!-- specsfy:evidence {"task":"T015","refs":["US-002","FR-003","FR-004","NFR-001","NFR-002","AC-004","AC-005","AC-006"],"files":["web/src/modules/users/UserDetailPage.tsx"],"commands":[{"run":"bun test web/tests/modules/users.test.tsx","exit":0}]} -->

- [x] T016 [CODE] [US-003] Implementar `NewUserPage` (formulário de criação de usuário) e `UserCreateFaq` em `web/src/modules/users/` em duas colunas — Refs: US-003, FR-005, FR-006, NFR-001, NFR-002, AC-007, AC-008, AC-009 — Depends: T013
  - [x] **PREP**: Conferir regras de `shared/users/create.ts` e `shared/users/ssh-key.ts` para o FAQ.
  - [x] **EXECUTE**: Criar página `/users/new` em 2 colunas (formulário com validação/foco no erro à esquerda, FAQ real à direita), navegação para `/users/<login>` após criação.
  - [x] **VERIFY**: `bun test web/tests/modules/users.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding, tipografia, 2 colunas no desktop e empilhamento no celular em 390/1366/1920 px.
  - [x] **EVIDENCE**: Registrar saída dos testes e capturas de `/users/new`.
  - [x] **IMPROVE**: Garantir zero vazamento da senha em DOM, URL ou storage.
  <!-- specsfy:evidence {"task":"T016","refs":["US-003","FR-005","FR-006","NFR-001","NFR-002","AC-007","AC-008","AC-009"],"files":["web/src/modules/users/NewUserPage.tsx","web/src/modules/users/UserCreateFaq.tsx"],"commands":[{"run":"bun test web/tests/modules/users.test.tsx","exit":0}]} -->

#### Fase 3 — TUI, capturas e documentação

- [x] T017 [CODE] [US-004] Implementar paridade na TUI de Usuários em `shared/tui/` (`screens.ts`, `accounts.ts`, `account-details-dialog.ts`, `create-user-dialog.ts`, `i18n.ts`) — Refs: US-004, FR-007, NFR-003, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Ler `TUI.md` e `shared/tests/tui-matrix.test.ts`.
  - [x] **EXECUTE**: Adicionar resumo no topo de `userScreen`, ações de sudo e remoção de `nopasswd` em `accountDetailsDialog` e painel de ajuda/FAQ em `createUserDialog`.
  - [x] **VERIFY**: `bun test shared/tests/tui-users-parity.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-states.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos quadros gerados em 80×24 a 200×60 sem corte nem sobreposição.
  - [x] **EVIDENCE**: Registrar testes verdes e quadros atualizados.
  - [x] **IMPROVE**: Manter teclas curtas e compatíveis com `tui-icons.test.ts`.
  <!-- specsfy:evidence {"task":"T017","refs":["US-004","FR-007","NFR-003","AC-010","AC-011","AC-012"],"files":["shared/tui/screens.ts","shared/tui/accounts.ts","shared/tui/account-details-dialog.ts","shared/tui/create-user-dialog.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-users-parity.test.ts shared/tests/tui-matrix.test.ts shared/tests/tui-states.test.ts","exit":0}]} -->

- [x] T018 [TEST] Atualizar `viewspec/0007-web-users/VIEWSPEC.md`, quadros da TUI e manuais pt-BR/en; rodar regressão, `docs:coverage`, `sloplint` e capturas — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012 — Depends: T014, T015, T016, T017
  - [x] **PREP**: Conferir `bun run docs:coverage` e `web/dev/preview.ts`.
  - [x] **EXECUTE**: Atualizar ViewSpec, rodar `bun run screenshots`, atualizar manuais sem travessão, rodar `sloplint` e capturar 390/1366/1920 px (escuro e claro).
  - [x] **VERIFY**: `bun run docs:coverage`, `bunx tsc --noEmit`, `bunx tsc --noEmit -p web`, `sloplint`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de `/users`, `/users/ana` e `/users/new` em 390, 1366 e 1920 px (Marinho escuro e claro).
  - [x] **EVIDENCE**: Registrar todos os resultados e caminhos das capturas.
  - [x] **IMPROVE**: Fechar revisão e atualizar `specs/in-progress/0060-users-dashboard-pages/spec.md`.
  <!-- specsfy:evidence {"task":"T018","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","NFR-003","AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012"],"files":["viewspec/0007-web-users/VIEWSPEC.md"],"commands":[{"run":"bun test web/tests/modules/users.test.tsx shared/tests/tui-users-parity.test.ts shared/tests/tui-states.test.ts","exit":0}]} -->

### 15. Ordem de execução

- **Sequencial**: T001–T012 (RED) → T013 (base compartilhada) → T018 (verificação final e docs).
- **Paralelizável**: T014 (`/users`), T015 (`/users/:login`), T016 (`/users/new`) e T017 (TUI).

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Rotas `GET /api/v1/users`, `GET /api/v1/users/:name` e `POST /api/v1/operations` existentes; comandos `user create`, `user sudo` e `user nopasswd` registrados em `shared/service/api/operations/catalog.ts`.

#### Riscos

- `GET /api/v1/users` não expõe último acesso nem chaves SSH; não alterar `shared/service/` nem `web/src/app/modules.ts` devido a trabalho paralelo de outros agentes.

#### Suposições

- A conta `root` permanece somente leitura para mutações sudo conforme `validateUserOptions`.

### 17. Decisões

- **DEC-001**: Substituir a tabela `DataGrid` pela grade uniforme de até 3 colunas (`UserCardGrid`) em `/users`, conforme pedido explícito do Luiz ("listar em grid"), mantendo o `UID` visível em cada cartão.
- **DEC-002**: Usar `/users/:login` para detalhes do usuário e `/users/new` para novo usuário em tela inteira de duas colunas (formulário + FAQ), redirecionando `?item=` e `?new=1` com `replace`.
- **DEC-003**: Expor todas as ações registradas (`user sudo`, `user nopasswd`, `user nopasswd --remove`) em `/users/:login` sempre pelo `OperationDialog`, com `AlertDialog` de consequência antes da remoção de `nopasswd`.

### 18. Definition of Done

- [x] Testes TDD em `web/tests/modules/users.test.tsx` e `shared/tests/tui-users-parity.test.ts` verdes.
- [x] `bunx tsc --noEmit`, `bunx tsc --noEmit -p web`, `bun test shared/tests/tui-matrix.test.ts` e `bun run docs:coverage` em 100%.
- [x] `sloplint` sem `FAIL` e capturas em 390, 1366 e 1920 px (Marinho escuro e claro) revisadas.
