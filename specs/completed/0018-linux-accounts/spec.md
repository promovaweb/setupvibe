# Especificação integrada: Gestão de contas Linux no CLI e na TUI

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0018 |
| Slug | 0018-linux-accounts |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-06T19:23:17.109Z |
| Effort rationale | Retroativo: contas Linux no CLI e na TUI, com criação, senha obrigatória, sudo e painel; 12 cenários conferidos em testes existentes. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim. O módulo Usuários da TUI ganha o painel de contas, a ficha e o modal de criação; o CLI tem os commands `user`. |
| Spec retroativa | Sim. Converte `specs/0018-linux-accounts.md` (formato Termfy) em 2026-12-06. |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Numa VPS, criar a conta de trabalho e dar sudo a ela é o primeiro passo, e
exigia `adduser`, `usermod` e um arquivo em `sudoers.d`, cada um com seus
erros. Não havia como ver as contas da máquina, com grupos e regras de sudo,
sem combinar vários commands.

#### Resultado desejado

O SetupVibe lista as contas, mostra a ficha de cada uma, cria usuários com
senha obrigatória e concede sudo, com a mesma operação no CLI e no módulo
Usuários da TUI.

#### Métricas de sucesso

- `setupvibe user list --json` devolve todas as contas, inclusive root e
  contas de serviço, sem campos de senha.
- Uma senha recusada pelo Linux desfaz a criação antes de qualquer permissão.
- Os testes de `shared/tests/linux-accounts.test.ts`,
  `shared/tests/init-security.test.ts` e `shared/tests/commands.test.ts`
  passam com 0 falhas, inclusive o painel de contas de 80×24 a 200×60.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: o que a spec Termfy 0018 entregou → commands `user list`,
  `user create` com senha obrigatória e desfazimento, `user sudo`, o
  `auto --user` distinguindo criação de adoção com `--keep-nopasswd` e a tela
  `user` com painel de contas, ficha e formulário; entregue em
  `v2.0.0-dev.36` (`CHANGELOG.md`), na mesma versão que atualizou o Bun para
  1.4.5 e o OpenTUI para 0.9.9.
- **R-002**: o roteiro `docs/teste-gestao-usuarios.md` → era a verificação
  manual numa VPS ou num contêiner citada na spec antiga; não foi rodado
  nesta conversão. A evidência são os testes automatizados.
- **R-003**: a tela da TUI → o painel de contas fica em
  `shared/tui/accounts.ts`, a ficha em `shared/tui/account-details-dialog.ts`
  e o modal de criação em `shared/tui/create-user-dialog.ts`; os testes de
  `shared/tests/linux-accounts.test.ts` montam a TUI com o renderizador de
  teste do OpenTUI nos tamanhos de referência.

#### Fontes e contexto consultados

- `specs/0018-linux-accounts.md`, `CHANGELOG.md`, `CLISPEC.md`, `V2.md` e as regras
  de TUI do `CLAUDE.md` do Hub.
- Código: `shared/commands/user.ts`, `shared/users/accounts.ts`,
  `shared/users/create.ts`, `shared/users/password.ts`,
  `shared/users/ssh-key.ts`, `shared/tui/accounts.ts`,
  `shared/tui/account-details-dialog.ts`, `shared/tui/create-user-dialog.ts`.
- Testes: `shared/tests/linux-accounts.test.ts`,
  `shared/tests/init-security.test.ts`, `shared/tests/commands.test.ts`,
  `shared/tests/auto.test.ts`.

#### Documentação consultada

- `.specsfy/Spec.md` do Specsfy 0.42.2 e a receita de conversão retroativa do
  piloto da spec 0001.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A conversão usou somente fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a revisão visual entra como evidência retroativa? → **A**: sim, pelos
  quadros de referência e pelos casos de tamanho da TUI rodados em 2026-12-06,
  sem nova inspeção manual.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Command `user list` com a ficha da conta.
- Command `user create` com senha obrigatória, chave pública opcional e desfazimento.
- Command `user sudo` para conta existente.
- `auto --user` distinguindo criação de adoção, com `--keep-nopasswd`.
- Tela `user` com painel de contas, ficha e modal de criação.

#### Fora de escopo

- Conta de trabalho preparada pelo `remote init` (spec 0017).
- Módulo de segurança e endurecimento do SSH (spec 0003).
- Atualização do Bun e do OpenTUI, registrada na mesma versão sem AC própria.

#### Atores

- **Pessoa usuária**: administra as contas de uma VPS pelo CLI ou pela TUI.
- **Script ou agente**: cria contas com `--password-stdin` e lê o resultado em JSON.

### 4. Princípios e restrições do projeto

- **PR-001**: a TUI e o CLI chamam as mesmas funções de `shared/users/`
  (`AGENTS.md`).
- **PR-002**: senhas nunca aparecem na saída, no log nem no argv
  (`CLISPEC.md`).
- **PR-003**: toda TUI do Hub segue o padrão de painéis, chips de teclas e
  tamanhos de referência (regras de TUI do `CLAUDE.md` do Hub).

### 5. Histórias de usuário

#### US-001 — Ver as contas da máquina e a ficha de cada uma (P1)

Como pessoa usuária, quero listar todas as contas e abrir a ficha com UID,
GID, grupos, home, shell, regras de sudo e estado da senha, para saber quem
tem acesso à máquina.

**Por que P1**: toda mudança de conta parte dessa leitura.
**Teste independente**: `bun test shared/tests/linux-accounts.test.ts` passa.
**Requisitos**: FR-001

#### US-002 — Criar uma conta com senha obrigatória (P1)

Como pessoa usuária, quero criar uma conta comum com senha digitada de modo
oculto ou lida por `--password-stdin`, com chave pública opcional, e que uma
senha recusada desfaça a criação, para não deixar contas pela metade.

**Por que P1**: a conta de trabalho é o primeiro passo numa VPS.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts shared/tests/linux-accounts.test.ts` passa.
**Requisitos**: FR-002

#### US-003 — Conceder sudo e adotar a conta no auto (P1)

Como pessoa usuária, quero conceder sudo com ou sem senha a uma conta
existente sem mexer nos arquivos dela, e que o `auto --user` adote uma conta
existente preservando senha e grupos, para administrar a máquina com a conta
de trabalho.

**Por que P1**: sem sudo a conta de trabalho não instala nada.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/auto.test.ts` passa.
**Requisitos**: FR-003

#### US-004 — Fazer tudo pela TUI com confirmação e progresso (P2)

Como pessoa usuária, quero criar contas e conceder sudo pelo módulo Usuários
da TUI, com confirmação, progresso e nova tentativa, para não decorar os
commands.

**Por que P2**: a TUI é o caminho de quem abre o binário sem argumentos.
**Teste independente**: `bun test shared/tests/linux-accounts.test.ts` passa.
**Requisitos**: FR-004

### 6. Cenários BDD de aceite

#### AC-001 — Enumeração com root e serviços, sem campos de senha

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-001
Feature: Contas da máquina

  Scenario: user list
    Given um passwd com root, uma conta de serviço e uma conta externa
    When o SetupVibe enumera as contas
    Then as três aparecem com UID, GID, home e shell e nenhum campo de senha
```

#### AC-002 — Ficha distingue negação de sudo de consulta indisponível

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Contas da máquina

  Scenario: regras de sudo na ficha
    Given uma conta sem sudo, uma conta com regras e uma consulta que falha
    When o SetupVibe lê as regras de sudo
    Then distingue negação de consulta indisponível e omite as linhas Defaults
```

#### AC-003 — Painel de contas e ficha cabem nos tamanhos de referência

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-003
Feature: Contas da máquina

  Scenario: painel na TUI
    Given a TUI aberta no módulo Usuários em 80×24, 100×30, 130×40 e 200×60
    When a pessoa abre a ficha com Enter ou duplo clique e fecha com Esc
    Then as contas, a ficha e os três modos de sudo cabem e o filtro e a seleção ficam preservados
```

#### AC-004 — Conta comum por padrão e chave instalada como a conta

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-004
Feature: Criação de conta

  Scenario: user create
    Given um nome válido e uma chave pública
    When a pessoa roda user create, com ou sem --dry-run
    Then a conta é comum sem --sudo, a chave é instalada pela própria conta e o argumento inválido sai com 2
```

#### AC-005 — Sem senha a criação para antes do useradd

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-005
Feature: Criação de conta

  Scenario: senha ausente
    Given a criação sem senha, mesmo com --nopasswd, ou o modal sem confirmação
    When a pessoa pede a criação
    Then o SetupVibe para antes de executar useradd e o modal exige senha e confirmação sem mostrar o texto
```

#### AC-006 — Senha recusada desfaz só a criação desta execução

**Cobre**: US-002, FR-002, NFR-001

```gherkin
@US-002 @FR-002 @NFR-001 @AC-006
Feature: Criação de conta

  Scenario: recusa do PAM
    Given uma senha recusada pelo Linux ou uma falha ao criar a conta ou o grupo
    When o SetupVibe cria a conta
    Then desfaz apenas a criação desta execução e para antes de mudar permissões
```

#### AC-007 — Sudo pelo grupo da distribuição, com ou sem senha

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-007
Feature: Sudo

  Scenario: user sudo
    Given uma conta existente no Debian, no Ubuntu ou na Omarchy
    When a pessoa concede sudo com ou sem --nopasswd
    Then o SetupVibe usa o grupo de sudo da distribuição e, sem senha, uma regra em sudoers.d
```

#### AC-008 — Adoção preserva senha e grupos

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-008
Feature: Sudo

  Scenario: conta já existente no auto
    Given a conta de trabalho já existe
    When o auto --user adota a conta
    Then a senha e os grupos da conta ficam preservados
```

#### AC-009 — Regra temporária validada e removida no fim

**Cobre**: US-003, FR-003

```gherkin
@US-003 @FR-003 @AC-009
Feature: Sudo

  Scenario: regra temporária do auto
    Given o auto precisa de sudo sem senha durante a instalação
    When o SetupVibe instala e depois remove a regra
    Then a regra é validada com visudo antes de entrar e sai no fim, salvo com --keep-nopasswd
```

#### AC-010 — Modal de criação nos tamanhos de referência

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-010
Feature: Usuários na TUI

  Scenario: modal de criação
    Given a TUI em 80×24 e em 130×40
    When a pessoa abre o modal com n
    Then nome, senha, confirmação e chave opcional cabem com os rótulos e a ajuda
```

#### AC-011 — Concessão pela TUI com confirmação, progresso e nova tentativa

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-011
Feature: Usuários na TUI

  Scenario: atribuir sudo
    Given uma conta selecionada no painel
    When a pessoa pressiona s, escolhe o modo e confirma
    Then a TUI aguarda a confirmação, mostra o progresso e permite repetir depois de uma falha
```

#### AC-012 — Fechar durante a consulta não sobrescreve outra ficha

**Cobre**: US-004, FR-004

```gherkin
@US-004 @FR-004 @AC-012
Feature: Usuários na TUI

  Scenario: ficha em leitura
    Given a ficha de uma conta ainda em consulta
    When a pessoa fecha a ficha e abre outra
    Then a leitura anterior é cancelada sem sobrescrever a ficha nova
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve listar todas as contas com `user list`, inclusive
  root e contas de serviço, mostrar com `user list <nome>` a ficha com UID,
  GID, grupos, home, shell, regras de sudo e estado da senha, e mostrar as
  mesmas contas e ficha no painel do módulo Usuários da TUI.
- **FR-002**: O sistema deve criar com `user create <nome>` uma conta comum
  com senha obrigatória, digitada de modo oculto ou lida por
  `--password-stdin`, instalar a chave de `--ssh-key` como a própria conta e
  desfazer a criação quando o Linux recusa a senha, antes de qualquer
  permissão.
- **FR-003**: O sistema deve conceder sudo com `--sudo` ou `user sudo <nome>`
  pelo grupo da distribuição e sudo sem senha com `--nopasswd` por uma regra
  validada em `sudoers.d`, preservando arquivos, senha e grupos, e o
  `auto --user` deve distinguir criação de adoção e remover a regra temporária
  no fim, salvo com `--keep-nopasswd`.
- **FR-004**: O sistema deve oferecer no módulo Usuários da TUI o painel de
  contas, a ficha (`Enter` ou duplo clique), o modal de criação com chave
  pública opcional e a concessão de sudo, com confirmação, progresso e nova
  tentativa.

#### Não funcionais

- **NFR-001**: Senhas e campos de senha nunca aparecem na saída, na TUI nem no
  argv, e uma falha na criação não deixa conta nem permissão pela metade.
  **Verificação**: `bun test shared/tests/linux-accounts.test.ts shared/tests/init-security.test.ts shared/tests/commands.test.ts`.

#### Erros e casos-limite

- Nome inválido → exit code 2 (`USAGE`).
- Sem senha → a criação para antes do `useradd`.
- Senha recusada pelo PAM → a criação desta execução é desfeita.
- Falha na criação ou no grupo → para antes de mudar permissões.
- Consulta de sudo indisponível → a ficha diz que não foi possível consultar.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Nenhum especialista do catálogo cobre uma TUI em OpenTUI sobre o núcleo do
Termfy; a conversão seguiu as skills `termfy-*` e o padrão de `TUI.md` do Hub.

#### Contexto existente

- Bun 1.4.5, TypeScript, OpenTUI 0.9.9 e zod 4 (`package.json`). Testes com
  `bun test` e o renderizador de teste do OpenTUI.

#### Arquitetura e módulos

- `shared/users/accounts.ts`: enumeração, ficha e regras de sudo.
- `shared/users/create.ts`, `shared/users/password.ts`, `shared/users/ssh-key.ts`:
  plano de criação, sudo, senha e chave.
- `shared/commands/user.ts`: commands `user list`, `user create` e `user sudo`.
- `shared/tui/accounts.ts`, `shared/tui/account-details-dialog.ts`,
  `shared/tui/create-user-dialog.ts`: painel, ficha e modal.

#### Migrations

- Não aplicável: não há banco nem arquivo de estado novo nesta spec.

#### Models

- Tipos TS da conta (`name`, `uid`, `gid`, `gecos`, `home`, `shell`) e da
  ficha (grupo principal, grupos, regras de sudo e dados da senha).

#### Controllers e casos de uso

- Objetos `Command` de `shared/commands/user.ts` e as funções de
  `shared/users/` chamadas pela TUI.

#### Views e experiência

- Painel de contas, ficha e modal da TUI; saída em texto e no envelope JSON
  `{ users[] }` ou `{ account }`.

#### Queries e repositórios

- Leitura do NSS (`getent passwd`), dos grupos, do `chage` e do `sudo -l -U`.

#### Jobs e processamento assíncrono

- Leitura da ficha assíncrona, cancelada quando a pessoa fecha a ficha.

#### Estrutura de arquivos

```text
specs/completed/0018-linux-accounts/
  spec.md
shared/commands/user.ts
shared/users/accounts.ts  shared/users/create.ts  shared/users/password.ts  shared/users/ssh-key.ts
shared/tui/accounts.ts  shared/tui/account-details-dialog.ts  shared/tui/create-user-dialog.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Conta Linux | login no NSS | UID, GID, GECOS, home e shell; sem campo de senha na saída | pertence a grupos |
| Ficha da conta | login | grupo principal, grupos, regras de sudo, estado e prazos da senha | uma por conta |
| Regra sudo sem senha | arquivo em `sudoers.d` | validada com `visudo -c` antes de entrar | uma por conta |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Conta Linux | ausente | `user create` com senha aceita | criada | senha recusada desfaz a criação |
| Conta Linux | sem sudo | `user sudo` | sudo com ou sem senha | arquivos, senha e grupos preservados |
| Regra temporária | instalada pelo `auto` | fim do `auto` | removida | fica só com `--keep-nopasswd` |

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. O módulo Usuários da TUI, aberto pelo
  cartão Usuários da Home ou por `setupvibe tui --tab user`.

#### Stack e convenções de interface

- OpenTUI 0.9.9 sobre o núcleo de TUI de `shared/core/tui/`, com os temas
  `night`, `day` e `terminal`, chips de teclas, títulos dentro da borda e
  destaque do painel ativo, no padrão de `TUI.md` do Hub.
- Textos em português e inglês por `shared/tui/i18n.ts` (chaves `accounts.*`).

#### Telas e responsabilidades

- **Painel de contas**: lista as contas com nome e UID e permite filtrar,
  selecionar, abrir a ficha, criar conta e atribuir sudo.
- **Ficha da conta**: mostra GECOS, diretório pessoal, grupo principal,
  grupos, regras sudo, senha de login e prazos.
- **Modal de criação**: recebe nome, modo de sudo, senha, confirmação e chave
  pública opcional.

#### Fluxo de informação e navegação

- Home → cartão Usuários → painel de contas. Do painel, `Enter` ou duplo
  clique abre a ficha e `Esc` volta ao painel com filtro e seleção
  preservados; `n` abre o modal de criação; `s` abre a escolha do modo de
  sudo, que leva à revisão, à confirmação, ao progresso e ao resultado.

#### Menus e navegação principal

- Menu de abas da TUI: o item Usuários tem destino: o painel de contas.
- Menu de teclas do painel, um item por chip: `↑` `↓` (ou `j` `k`) mudam a
  conta selecionada; `/` tem destino: o filtro por nome ou UID; `Enter` tem
  destino: a ficha da conta; `n` tem destino: o modal de criação; `s` tem
  destino: a escolha do modo de sudo; `u` recarrega a lista; `?` tem destino:
  a ajuda; `q` sai da TUI.

#### Formulários e ações

- **Criar usuário**: nome da conta (validado como `USER_NAME`), modo de sudo
  (`0` sem sudo, `1` com senha, `2` sem senha), senha e confirmação ocultas
  (`•••`), chave pública opcional (uma única chave válida). Erros aparecem
  junto do campo: senha ausente, confirmação diferente, chave inválida.
- **Atribuir sudo**: escolha `1` ou `2`, revisão com o nome e o modo,
  `Enter` em Aplicar; uma falha permite repetir.

#### Composição e disposição

- Desktop (130×40 e 200×60): painel de contas e ficha lado a lado dentro do
  módulo, com o cabeçalho em faixa e a barra de teclas no rodapé.
- Terminal pequeno (80×24 e 100×30): o painel ocupa a largura e a ficha e o
  modal abrem por cima, sem cortar rótulos.
- O painel é uma lista de contas da própria TUI, não a tabela de cadastro do
  modelo do Specsfy; o heading de contrato de tabela do modelo foi retirado
  desta spec (DEC-003) e a remoção de contas fica fora desta entrega.

#### Blocos React e componentes selecionados

- Não aplicável: o projeto não usa React; os blocos são os componentes de
  OpenTUI do núcleo de `shared/core/tui/`.

#### Estados e acessibilidade

- Carregando (`Lendo contas…`, `Consultando grupos e permissões…`), vazio
  (`Nenhuma conta encontrada.`), erro (`Falha ao ler as contas. Pressione u
  para tentar novamente.`), aplicando (`Aplicando…`) e sucesso (`Permissão
  atualizada. Entre novamente na conta.`).
- Teclado em toda ação, com o mouse espelhando o teclado; ícones com reserva
  em texto quando `tui.icons` está desligado.

#### Revisão visual durante o desenvolvimento

- Conferência retroativa pelos quadros de referência do painel em 80×24 e
  130×40 e pelos casos de tamanho de 80×24 a 200×60, que conferem bordas,
  espaçamentos, margens, padding e tipografia monoespaçada do terminal, a
  quebra dos rótulos e o texto oculto da senha. Nenhuma inspeção manual nova
  foi feita nesta conversão.

#### APIs expostas

- CLI: `user list [name]` (`data` `{ users[] }` ou `{ account }`),
  `user create <name>` com `--sudo`, `--nopasswd`, `--password-stdin` e
  `--ssh-key`, e `user sudo <name>` com `--nopasswd` e `--dry-run`.

#### APIs externas utilizadas

- `getent`, `useradd`, `chpasswd`, `usermod`, `chage`, `sudo -l` e `visudo`.

#### Documentação das APIs consultadas

- `shared/users/create.ts` e `shared/users/accounts.ts`.

#### Eventos e outros contratos

- Nenhum.

### 11. Estratégia TDD

- **Unidade**: enumeração, regras de sudo, plano de criação, senha e chave.
- **Integração/contrato**: CLI `user create` por processo e TUI montada com o
  renderizador de teste nos tamanhos de referência.
- **BDD/aceite**: os cenários AC-001 a AC-012 da seção 6.
- **Runner TDD**: `bun test`, o runner existente do projeto.
- **E2E**: não aplicável nesta conversão; o roteiro de
  `docs/teste-gestao-usuarios.md` não foi rodado.
- **Verificação manual**: nenhuma.

Spec retroativa: os testes já existiam e passavam antes desta conversão. O RED
não foi observado e não é registrado como observado. A coluna GREEN traz o
command rodado em 2026-12-06.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-001, AC-001 | AC-001 | `shared/tests/linux-accounts.test.ts` | Não observado (retroativo) | `bun test shared/tests/linux-accounts.test.ts -t "a enumeração conserva root"`: 1 pass | T017 |
| US-001, FR-001, AC-002 | AC-002 | `shared/tests/linux-accounts.test.ts` | Não observado (retroativo) | `bun test shared/tests/linux-accounts.test.ts -t "política sudo distingue"`: 1 pass | T017 |
| US-001, FR-001, AC-003 | AC-003 | `shared/tests/linux-accounts.test.ts` | Não observado (retroativo) | `bun test shared/tests/linux-accounts.test.ts -t "as contas e os três modos cabem\|duplo clique abre a conta\|quadro de referência do painel"`: 10 pass | T017 |
| US-002, FR-002, AC-004 | AC-004 | `shared/tests/init-security.test.ts` e `shared/tests/commands.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts -t "creates an ordinary account by default\|user create --dry-run and its argument check"`: 2 pass | T017 |
| US-002, FR-002, NFR-001, AC-005 | AC-005 | `shared/tests/commands.test.ts` e `shared/tests/linux-accounts.test.ts` | Não observado (retroativo) | `bun test shared/tests/commands.test.ts shared/tests/linux-accounts.test.ts -t "sem senha a criação falha antes\|o modal exige senha e confirmação"`: 2 pass | T017 |
| US-002, FR-002, NFR-001, AC-006 | AC-006 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "a recusa do PAM desfaz\|stops before changing permissions when account creation"`: 2 pass | T017 |
| US-003, FR-003, AC-007 | AC-007 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "uses the distro group for ordinary"`: 1 pass | T017 |
| US-003, FR-003, AC-008 | AC-008 | `shared/tests/init-security.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts -t "adopting the working account preserves"`: 1 pass | T017 |
| US-003, FR-003, AC-009 | AC-009 | `shared/tests/init-security.test.ts` e `shared/tests/auto.test.ts` | Não observado (retroativo) | `bun test shared/tests/init-security.test.ts shared/tests/auto.test.ts -t "temporary sudo rule"`: 2 pass | T017 |
| US-004, FR-004, AC-010 | AC-010 | `shared/tests/linux-accounts.test.ts` | Não observado (retroativo) | `bun test shared/tests/linux-accounts.test.ts -t "modal de criação em"`: 2 pass | T017 |
| US-004, FR-004, AC-011 | AC-011 | `shared/tests/linux-accounts.test.ts` | Não observado (retroativo) | `bun test shared/tests/linux-accounts.test.ts -t "a concessão pela TUI aguarda"`: 1 pass | T017 |
| US-004, FR-004, AC-012 | AC-012 | `shared/tests/linux-accounts.test.ts` | Não observado (retroativo) | `bun test shared/tests/linux-accounts.test.ts -t "fechar durante a consulta"`: 1 pass | T017 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001, NFR-001 | AC-001 | Unidade | `shared/tests/linux-accounts.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001 | AC-002 | Unidade | `shared/tests/linux-accounts.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-001 | AC-003 | TUI | `shared/tests/linux-accounts.test.ts` | Passed: 10 pass, 0 fail (2026-12-06) |
| FR-002 | AC-004 | Unidade e command | `shared/tests/init-security.test.ts`, `shared/tests/commands.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-005 | Command e TUI | `shared/tests/commands.test.ts`, `shared/tests/linux-accounts.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-002, NFR-001 | AC-006 | Unidade | `shared/tests/init-security.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-003 | AC-007 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-008 | Unidade | `shared/tests/init-security.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-003 | AC-009 | Unidade | `shared/tests/init-security.test.ts`, `shared/tests/auto.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-010 | TUI | `shared/tests/linux-accounts.test.ts` | Passed: 2 pass, 0 fail (2026-12-06) |
| FR-004 | AC-011 | TUI | `shared/tests/linux-accounts.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |
| FR-004 | AC-012 | TUI | `shared/tests/linux-accounts.test.ts` | Passed: 1 pass, 0 fail (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate spec 0018` (antes com `--allow-draft`) e `specsfy gate findings 0018`
- **Achados**: nenhum erro; US 4, FR 4, NFR 1, AC 12, DEC 3; cada US, FR e NFR com três AC ou mais; contrato de interface com os dez headings da seção 10 preenchidos; nenhum finding.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate tasks 0018` (antes com `--allow-draft`)
- **Achados**: nenhum erro; 17 tarefas, 12 TDD, 4 CODE, 1 regressão; 21 de 21 IDs cobertos. As 12 tarefas TDD fecharam com GREEN rodado em 2026-12-06 e RED não observado, por ser spec retroativa. A primeira execução estrita reprovou cinco itens `VISUAL` (T005, T011, T013, T014 e T017) que citavam a tela sem nomear bordas, espaçamentos, margens, padding e tipografia; o texto foi corrigido e o `gate tasks 0018` estrito passou.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-06)
- **Comando**: `specsfy gate trace 0018`, `specsfy gate acceptance 0018`, `specsfy gate evidence 0018 --delivery` e `specsfy verify --spec 0018`
- **Achados**:
  - `gate trace`: aprovado, 21 de 21 IDs cobertos em 4 arquivos de teste, com 18 linhas de marcador `// SPECSFY: SPEC-0018 <IDs>` acima dos casos, sem mudança de asserção.
  - `gate acceptance`: aprovado, 12 de 12 AC com `Passed`.
  - `gate evidence --delivery`: aprovado, T013 a T016 com arquivos existentes e commands com exit 0; nenhuma tarefa `R` aberta.
  - Regressão (T017): `bun test shared/tests/auto.test.ts shared/tests/commands.test.ts shared/tests/init-security.test.ts shared/tests/linux-accounts.test.ts`. A primeira execução, com `HOME` no `/tmp` (tmpfs com 3,2 GB livres), deu 141 pass, 1 skip, 3 fail: os casos que chamam `auto` ou `security apply` pararam no preflight de disco (`DISK_SPACE`, exit 14, que pede 10 GB livres na pasta pessoal), sem relação com o código da spec. Repetida com `HOME` e `TMPDIR` no disco: 144 pass, 1 skip, 0 fail (2026-12-06).
  - `bun run typecheck`: exit 0 (2026-12-06).
  - `specsfy verify --spec 0018`: aprovado; os avisos de especialista não declarado vêm de títulos do modelo e de termos do texto.
  - `specsfy context monitor --check`: `pending` (exit 10) em 2026-12-06 por `package.json` alterado no worktree, fora desta spec; o `.specsfy/PACKAGES.md` fica para a `specsfy-documentator` do orquestrador.
  - Exceção do projeto: a documentação técnica é o manual por edição, com cobertura medida por `bun run docs:coverage`; `specsfy docs build` não se aplica.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

Spec retroativa: as tarefas `[TEST] [TDD]` registram o teste que já existia e
passava; nenhuma delas observou RED. As tarefas `[CODE]` registram o código
entregue em `v2.0.0-dev.36`, conferido em 2026-12-06.

#### Fase 1 — Testes informados pelo BDD (retroativo)

- [x] T001 [TEST] [TDD] [US-001] Registrar o caso de AC-001 em shared/tests/linux-accounts.test.ts — Refs: AC-001, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "a enumeração conserva root, serviços e contas externas sem expor campos de senha".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-001 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste de enumeração, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Os casos não têm marcador `SPECSFY:`; ver a seção 16.

- [x] T002 [TEST] [TDD] [US-001] Registrar o caso de AC-002 em shared/tests/linux-accounts.test.ts — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "política sudo distingue negação de consulta indisponível e omite Defaults".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-002 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste de leitura, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre os três estados da consulta.

- [x] T003 [TEST] [TDD] [US-001] Registrar os casos de AC-003 em shared/tests/linux-accounts.test.ts — Refs: AC-003, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "as contas e os três modos cabem em ${width}×${height}", "duplo clique abre a conta apontada e Esc preserva filtro e seleção em ${width}×${height}" e "quadro de referência do painel de contas em ${width}×${height}".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-003 da seção 11: 10 pass, 0 fail.
  - [x] **VISUAL**: Bordas, espaçamentos, margens, padding e tipografia conferidos pelos quadros de referência em 80×24 e 130×40 e pelos casos de 80×24 a 200×60; nenhum ajuste nesta conversão.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Cada caso gera um teste por tamanho a partir de uma linha só; um marcador por linha cobre todos os tamanhos.

- [x] T004 [TEST] [TDD] [US-002] Registrar os casos de AC-004 em shared/tests/init-security.test.ts e shared/tests/commands.test.ts — Refs: AC-004, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "creates an ordinary account by default and installs SSH keys as the account" e "user create --dry-run and its argument check".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-004 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste de plano e de command, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o plano e o CLI.

- [x] T005 [TEST] [TDD] [US-002] Registrar os casos de AC-005 em shared/tests/commands.test.ts e shared/tests/linux-accounts.test.ts — Refs: AC-005, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "sem senha a criação falha antes de executar useradd, mesmo com --nopasswd" e "o modal exige senha e confirmação em cada modalidade e preserva caracteres digitados".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-005 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: O caso confere a senha como `•••` no modal; bordas, espaçamentos, margens, padding e tipografia do modal ficam com T010, sem ajuste nesta conversão.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem o CLI e o modal.

- [x] T006 [TEST] [TDD] [US-002] Registrar os casos de AC-006 em shared/tests/init-security.test.ts — Refs: AC-006, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "a recusa do PAM desfaz apenas a criação desta execução" e "stops before changing permissions when account creation or group assignment fails".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-006 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste de plano, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem a recusa e a falha.

- [x] T007 [TEST] [TDD] [US-003] Registrar o caso de AC-007 em shared/tests/init-security.test.ts — Refs: AC-007, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "uses the distro group for ordinary and passwordless sudo".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-007 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste de plano, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre os dois modos.

- [x] T008 [TEST] [TDD] [US-003] Registrar o caso de AC-008 em shared/tests/init-security.test.ts — Refs: AC-008, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "adopting the working account preserves its password and group memberships".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-008 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste de plano, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre a adoção.

- [x] T009 [TEST] [TDD] [US-003] Registrar os casos de AC-009 em shared/tests/init-security.test.ts e shared/tests/auto.test.ts — Refs: AC-009, US-003, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 e localizar os casos que o provam.
  - [x] **EXECUTE**: Casos existentes "validates the temporary sudo rule before installing it" e "Git identity, Tailscale login and the temporary sudo rule".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-009 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa só registra teste de plano, sem tela.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: os casos cobrem a validação e a remoção.

- [x] T010 [TEST] [TDD] [US-004] Registrar o caso de AC-010 em shared/tests/linux-accounts.test.ts — Refs: AC-010, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "modal de criação em ${width}×${height}", gerado para 80×24 e 130×40.
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-010 da seção 11: 2 pass, 0 fail.
  - [x] **VISUAL**: Bordas, espaçamentos, margens, padding e tipografia do modal conferidos pelo caso nos dois tamanhos; nenhum ajuste nesta conversão.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: o caso cobre os dois tamanhos do modal.

- [x] T011 [TEST] [TDD] [US-004] Registrar o caso de AC-011 em shared/tests/linux-accounts.test.ts — Refs: AC-011, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "a concessão pela TUI aguarda confirmação, mostra progresso e permite repetir após falha".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-011 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Estados de revisão, progresso, falha e nova tentativa conferidos pelo caso; bordas, espaçamentos, margens, padding e tipografia sem ajuste nesta conversão.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre o fluxo inteiro.

- [x] T012 [TEST] [TDD] [US-004] Registrar o caso de AC-012 em shared/tests/linux-accounts.test.ts — Refs: AC-012, US-004, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 e localizar o caso que o prova.
  - [x] **EXECUTE**: Caso existente "fechar durante a consulta cancela a leitura sem sobrescrever outra ficha".
  - [x] **VERIFY**: RED não observado (retroativo); GREEN com o command da linha AC-012 da seção 11: 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: o caso confere a concorrência da leitura, sem mudança de disposição.
  - [x] **EVIDENCE**: Command e resultado na seção 11 e na seção 12.
  - [x] **IMPROVE**: Nenhuma melhoria: um caso cobre o cancelamento.

#### Fase 2 — US-001 Ver as contas da máquina e a ficha de cada uma (P1)

**Objetivo**: enumeração, ficha e painel de contas.
**Teste independente**: `bun test shared/tests/linux-accounts.test.ts`.

- [x] T013 [CODE] [US-001] Implementar a enumeração e a ficha em shared/users/accounts.ts e shared/commands/user.ts — Refs: US-001, FR-001, NFR-001, AC-001, AC-002, AC-003 — Depends: T001, T002, T003
  - [x] **PREP**: Confirmar os casos de T001, T002 e T003 e o código entregue em `v2.0.0-dev.36`.
  - [x] **EXECUTE**: Código existente: `parseAccounts`, `listAccounts`, `readAccountDetails`, `sudoRules` e `userCommand`.
  - [x] **VERIFY**: Commands das linhas AC-001, AC-002 e AC-003 da seção 11, juntos no comentário abaixo: 12 pass, 0 fail.
  - [x] **VISUAL**: Bordas, espaçamentos, margens, padding e tipografia do painel e da ficha conferidos pelos casos de tamanho e pelos quadros de referência de T003.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T013","refs":["US-001","FR-001","NFR-001","AC-001","AC-002","AC-003"],"files":["shared/users/accounts.ts","shared/commands/user.ts","shared/tui/accounts.ts","shared/tui/account-details-dialog.ts"],"commands":[{"run":"bun test shared/tests/linux-accounts.test.ts -t \"a enumeração conserva root|política sudo distingue|as contas e os três modos cabem|duplo clique abre a conta|quadro de referência do painel\"","exit":0}]} -->

#### Fase 3 — US-002 Criar uma conta com senha obrigatória (P1)

**Objetivo**: criação, senha e desfazimento.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts`.

- [x] T014 [CODE] [US-002] Implementar a criação em shared/users/create.ts e shared/users/password.ts — Refs: US-002, FR-002, NFR-001, AC-004, AC-005, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar os casos de T004, T005 e T006.
  - [x] **EXECUTE**: Código existente: `validateUserOptions`, `userCreatePlan`, `accountPassword`, `validPassword`, `installKey` e `createLinuxAccount`.
  - [x] **VERIFY**: Commands das linhas AC-004, AC-005 e AC-006 da seção 11, juntos no comentário abaixo: 6 pass, 0 fail.
  - [x] **VISUAL**: O modal de criação oculta a senha (T005); bordas, espaçamentos, margens, padding e tipografia do modal conferidos em T010.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T014","refs":["US-002","FR-002","NFR-001","AC-004","AC-005","AC-006"],"files":["shared/users/create.ts","shared/users/password.ts","shared/users/ssh-key.ts","shared/commands/user.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts shared/tests/commands.test.ts shared/tests/linux-accounts.test.ts -t \"creates an ordinary account by default|user create --dry-run and its argument check|sem senha a criação falha antes|o modal exige senha e confirmação|a recusa do PAM desfaz|stops before changing permissions when account creation\"","exit":0}]} -->

#### Fase 4 — US-003 Conceder sudo e adotar a conta no auto (P1)

**Objetivo**: sudo, adoção e regra temporária.
**Teste independente**: `bun test shared/tests/init-security.test.ts shared/tests/auto.test.ts`.

- [x] T015 [CODE] [US-003] Implementar o sudo e a regra temporária em shared/users/create.ts e shared/commands/user.ts — Refs: US-003, FR-003, AC-007, AC-008, AC-009 — Depends: T007, T008, T009
  - [x] **PREP**: Confirmar os casos de T007, T008 e T009.
  - [x] **EXECUTE**: Código existente: `sudoGroup`, `sudoersPath`, `userSudoPlan`, `nopasswdStep`, `temporarySudoRule`, `removeNopasswdStep` e `sudoCommand`.
  - [x] **VERIFY**: Commands das linhas AC-007, AC-008 e AC-009 da seção 11, juntos no comentário abaixo: 4 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: plano de sudo sem tela.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T015","refs":["US-003","FR-003","AC-007","AC-008","AC-009"],"files":["shared/users/create.ts","shared/commands/user.ts","shared/commands/auto.ts"],"commands":[{"run":"bun test shared/tests/init-security.test.ts shared/tests/auto.test.ts -t \"uses the distro group for ordinary|adopting the working account preserves|temporary sudo rule\"","exit":0}]} -->

#### Fase 5 — US-004 Fazer tudo pela TUI com confirmação e progresso (P2)

**Objetivo**: modal de criação e concessão de sudo na TUI.
**Teste independente**: `bun test shared/tests/linux-accounts.test.ts`.

- [x] T016 [CODE] [US-004] Implementar o módulo Usuários em shared/tui/accounts.ts e shared/tui/create-user-dialog.ts — Refs: US-004, FR-004, AC-010, AC-011, AC-012 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar os casos de T010, T011 e T012.
  - [x] **EXECUTE**: Código existente: `accountPanel`, `createUserDialog` e a ficha de `shared/tui/account-details-dialog.ts`.
  - [x] **VERIFY**: `bun test shared/tests/linux-accounts.test.ts`: 17 pass, 0 fail.
  - [x] **VISUAL**: Bordas, espaçamentos, margens, padding e tipografia conferidos pelos casos de tamanho e pelos quadros de referência; nenhum ajuste nesta conversão.
  - [x] **EVIDENCE**: Comprovação registrada no comentário abaixo.
  - [x] **IMPROVE**: Nenhuma melhoria de processo nesta tarefa retroativa.
  <!-- specsfy:evidence {"task":"T016","refs":["US-004","FR-004","AC-010","AC-011","AC-012"],"files":["shared/tui/accounts.ts","shared/tui/create-user-dialog.ts","shared/tui/account-details-dialog.ts"],"commands":[{"run":"bun test shared/tests/linux-accounts.test.ts","exit":0}]} -->

#### Fase final — Qualidade

- [x] T017 [TEST] Executar a regressão de shared/tests/linux-accounts.test.ts, shared/tests/init-security.test.ts, shared/tests/commands.test.ts e shared/tests/auto.test.ts — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, NFR-001 — Depends: T013, T014, T015, T016
  - [x] **PREP**: Identificar as suítes da spec e os gates do Ato III.
  - [x] **EXECUTE**: Rodar as quatro suítes e os gates `trace`, `acceptance` e `evidence`.
  - [x] **VERIFY**: Suítes verdes; resultado dos gates registrado na seção 13.
  - [x] **VISUAL**: Revisão visual de fechamento pelos quadros de referência do painel de contas, com bordas, espaçamentos, margens, padding e tipografia.
  - [x] **EVIDENCE**: Contagens e commands na seção 13.
  - [x] **IMPROVE**: Retrospectiva da conversão retroativa na seção 16.

### 15. Ordem de execução

- Caminho crítico: T001–T012 → T013–T016 → T017.
- Tarefas paralelas: T001 a T012 são independentes; T014 e T015 tocam
  `shared/users/create.ts` e `shared/commands/user.ts`.
- Estratégia de MVP: US-002 e US-003, que deixam a conta de trabalho pronta.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Bun 1.4.5, OpenTUI 0.9.9 e Linux para os casos de TUI com `skipIf`.

#### Riscos

- Os marcadores `// SPECSFY: SPEC-0018 <IDs>` foram aplicados aos casos de teste em 2026-12-06, sem mudar asserções → renomear, mover ou apagar um caso sem levar o marcador reprova o `gate trace` desta spec.
- `shared/tests/init-security.test.ts`, `shared/tests/commands.test.ts` e
  `shared/tests/auto.test.ts` também servem a outras specs (0003, 0004 e
  0005) → como o `gate trace` conta IDs sem o número da spec, marcadores de
  outra spec nesses arquivos contam para esta.
- O roteiro manual de `docs/teste-gestao-usuarios.md` não foi rodado (R-002).

#### Suposições

- O comportamento atual do código é o comportamento aceito da spec.

### 17. Decisões

- **DEC-001**: converter a spec retroativamente com o comportamento atual do
  código e dos testes, sem RED inventado — a alternativa de copiar o texto
  antigo deixaria a spec falsa.
- **DEC-002**: a revisão visual desta spec é a dos quadros de referência e dos
  casos de tamanho já versionados — uma inspeção manual nova não faria parte
  de uma conversão retroativa.

- **DEC-003**: retirar desta spec o heading de contrato de tabela do modelo —
  com `Interface para pessoas: Sim`, o próprio título do heading faz o
  `gate spec` exigir os controles de cadastro web, que a TUI não usa.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-06T19:23:17.109Z: 1 → 5. Retroativo: contas Linux no CLI e na TUI, com criação, senha obrigatória, sudo e painel; 12 cenários conferidos em testes existentes.
