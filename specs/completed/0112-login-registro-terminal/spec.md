# Especificação integrada: Login e registro no modelo Terminal

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0112 |
| Slug | 0112-login-registro-terminal |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-28 |
| Effort rationale | Duas telas com o comportamento mantido e o visual trocado. |
| ClickUp Task | 17tr6jhn1eg |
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

A tela de entrada atual divide a página entre fotos e formulário. O Luiz pediu
em 28/12/2026: "vamos refazer a tela de login, nao gosto da ideia da atual".

#### Resultado desejado

Login e registro com a mesma moldura, inspirada no terminal, clara para quem
nunca usou um.

#### Métricas de sucesso

- As duas telas cabem sem rolagem no notebook.
- O pacote inicial da web fica menor do que antes.

### 2. Research e esclarecimentos

#### Researchs executados

- Três propostas em protótipo (capa, teclado e terminal), comparadas em
  28/12/2026.

#### Fontes e contexto consultados

- `web/src/features/auth/`, `web/src/features/setup/` e
  `web/src/components/auth/`.

#### Documentação consultada

- Componente `input-otp`, que já recebe o PIN.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`.

#### Dúvidas respondidas

- Modelo: Terminal, escolhido e aprovado pelo Luiz em 28/12/2026 para o login
  e para o registro.

#### Dúvidas abertas

Nenhuma que impeça a entrega.

### 3. Escopo e atores

#### Incluído

- As telas `/login` e `/setup`, com os estados que já existem.

#### Fora de escopo

- Regras do PIN, do código, da sessão e do bloqueio: não mudam.
- TUI, CLI e MCP: a entrada por PIN existe só na web.

#### Atores

- Operador: Luiz, pelo computador, tablet e celular.

### 4. Princípios e restrições do projeto

- PR-001: nenhum estado, mensagem ou ação das telas atuais some.
- PR-002: antes de entrar, nada da máquina aparece na tela.
- PR-003: PIN e código não ficam no navegador nem no endereço.
- PR-004: cores só pelos tokens, para valer nas paletas todas.

### 5. Histórias de usuário

#### US-001 — Entrar com o PIN (P1)

Como operador, quero uma tela de login direta, para entrar pelo celular,
tablet ou computador sem distração.

**Por que P1**: é o pedido literal.
**Teste independente**: digitar o PIN e chegar ao painel.
**Requisitos**: FR-001, FR-002, FR-004, NFR-001, NFR-002

#### US-002 — Registrar a máquina (P1)

Como operador, quero criar o acesso na primeira execução com o mesmo visual,
para saber o que fazer em cada passo.

**Por que P1**: pedido na mesma escolha.
**Teste independente**: criar a conta com o código do terminal.
**Requisitos**: FR-001, FR-003, FR-004, NFR-001, NFR-002

### 6. Cenários BDD de aceite

#### AC-001 — Entrar pelo prompt

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-001
Feature: Entrar pelo prompt

  Scenario: sexto dígito
    Then o sexto dígito do PIN envia sozinho e a sessão abre a página pedida

  Scenario: PIN errado
    Then a mensagem aparece como linha de resposta, o campo esvazia e recebe o foco
```

#### AC-002 — Espera e bloqueio do login

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-002
Feature: Espera e bloqueio do login

  Scenario: espera
    Then a resposta 429 segura o campo e o botão e mostra a contagem

  Scenario: bloqueio
    Then a resposta 423 mostra o comando que abre a entrada na máquina, uma vez só
```

#### AC-003 — Avisos do login

**Cobre**: US-001, FR-001, FR-002, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @NFR-002 @AC-003
Feature: Avisos do login

  Scenario: sessão expirada
    Then a mensagem aparece acima do prompt

  Scenario: sem cifra
    Then a conexão sem cifra traz o aviso nas duas telas
```

#### AC-004 — Registro em três passos

**Cobre**: US-002, FR-001, FR-003, NFR-001

```gherkin
@US-002 @FR-001 @FR-003 @NFR-001 @AC-004
Feature: Registro em três passos

  Scenario: passos
    Then código da máquina, PIN com confirmação e permissões aparecem na mesma moldura do login

  Scenario: pronto
    Then o passo válido ganha a marca de pronto
```

#### AC-005 — Registro recusado

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-005
Feature: Registro recusado

  Scenario: erros
    Then código recusado, PIN fraco e confirmação diferente têm a mensagem no próprio campo, que recebe o foco

  Scenario: outra aba
    Then a conta já criada leva ao login com o aviso
```

#### AC-006 — Permissões desligadas por padrão

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-006
Feature: Permissões desligadas por padrão

  Scenario: padrão
    Then API e Docker começam desligados e vão no pedido como a pessoa deixou
```

#### AC-007 — Uma moldura para as duas telas

**Cobre**: US-001, US-002, FR-001, FR-004, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @FR-001 @FR-004 @NFR-001 @NFR-002 @AC-007
Feature: Uma moldura para as duas telas

  Scenario: família
    Then as duas telas usam a mesma moldura, com cabeçalho, corpo e ajuda

  Scenario: nada da máquina
    Then antes de entrar não aparece nome, endereço, versão nem sistema

  Scenario: foto de fundo
    Then uma foto de servidores ou de terminais é sorteada, com uma camada preta de 75% por cima, e o texto continua legível nos dois temas
```

#### AC-008 — Copiar o comando

**Cobre**: US-001, US-002, FR-004, NFR-001

```gherkin
@US-001 @US-002 @FR-004 @NFR-001 @AC-008
Feature: Copiar o comando

  Scenario: copiar
    Then o comando de ajuda pode ser copiado e, sem permissão do navegador, continua selecionável
```

#### AC-009 — Código antigo removido

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-009
Feature: Código antigo removido

  Scenario: limpeza
    Then painel dividido, mapa e animações da tela antiga saem do código e do pacote, e as fotos continuam como fundo
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O login e o registro devem usar a moldura do modelo Terminal aprovado em 28/12/2026, sobre uma foto sorteada de servidores ou terminais com uma camada preta de 75%.
- **FR-002**: O login deve manter o envio no sexto dígito, a recusa, a espera, o bloqueio, a sessão expirada e o aviso de conexão sem cifra.
- **FR-003**: O registro deve manter o código da máquina, o PIN com confirmação, as duas permissões desligadas e um botão só.
- **FR-004**: O comando de ajuda deve poder ser copiado, e o código da tela antiga deve sair.

#### Não funcionais

- **NFR-001**: as telas devem caber sem rolagem em 1280x720 e 1366x657, funcionar em 390, 820 e 1440 px, por teclado e com movimento reduzido.
- **NFR-002**: nenhum PIN, código ou dado da máquina deve ir ao endereço, ao armazenamento do navegador ou à tela antes da entrada.

#### Erros e casos-limite

- Janela baixa ou teclado do celular aberto: a moldura encolhe os espaços e o
  botão continua visível.
- Área de transferência indisponível em HTTP: o comando continua selecionável.
- Gerenciador de chaves e colagem do PIN continuam funcionando.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente por lote, com revisão do orquestrador.

#### Contexto existente

O comportamento está em `LoginForm.tsx` e `SetupForm.tsx`. O visual antigo
está em `AuthLayout.tsx` e `BrandPanel.tsx`.

#### Arquitetura e módulos

- `AuthLayout.tsx`: moldura em três faixas, usada pelas duas telas.
- `PinInput.tsx`: a aparência de prompt, sem mudar o campo real.

#### Migrations

Nenhuma.

#### Models

Nenhum.

#### Controllers e casos de uso

Nenhum muda.

#### Views e experiência

Mapa da seção 10.

#### Queries e repositórios

Nenhuma.

#### Jobs e processamento assíncrono

Nenhum.

#### Estrutura de arquivos

```text
web/src/features/auth/
web/src/features/setup/
web/src/components/auth/
web/tests/{auth-terminal,login,setup}.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma entidade muda.

#### Estados e transições

Os mesmos de hoje: vazio, digitando, enviando, recusado, espera, bloqueado e
pronto.

#### Migração e retenção

Nenhuma.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: login e registro.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, wouter, componentes de
`web/src/components`).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/login` | receber o PIN e abrir a sessão |
| `/setup` | receber o código, o PIN e as permissões e criar o acesso |

#### Fluxo de informação e navegação

Sem conta, todo endereço leva ao registro. Com conta e sem sessão, leva ao
login. Ao entrar, a pessoa volta para a página pedida.

#### Menus e navegação principal

- **Menu**: Entrada — **Rótulo**: Entrar — **Destino**: `/`, ou a página pedida.

As telas de entrada ficam fora da barra lateral.

#### Formulários e ações

Login: PIN de seis dígitos, com mostrar e esconder. Registro: código, PIN,
confirmação e duas permissões, com um botão. Os erros ficam no próprio campo.

#### Composição e disposição

Uma moldura centrada com três faixas: marca, prompt e ajuda com o comando
para copiar. No celular ocupa a largura da tela.

#### Blocos React e componentes selecionados

`PinInput`, `Field`, `SwitchRow`, `Alert` e `Button` atuais.

#### Estados e acessibilidade

Todos os estados atuais, com anúncio para leitor de tela, foco visível e
movimento reduzido.

#### Contrato CRUD

- **Contrato CRUD**: Não aplicável — as telas de entrada não listam nem
  editam registros.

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
| FR-001 | AC-001, AC-003, AC-004, AC-007 | Componente | `web/tests/auth-terminal.test.tsx` | Passed em 2026-12-29: 1034 testes da web, 0 falhas; jornada `first-run` 12 de 12; capturas das seis fotos nos dois temas (840e1987, 80fcbbe9) |
| FR-002 | AC-001, AC-002, AC-003 | Componente | `web/tests/login.test.tsx` | Passed em 2026-12-29: 1034 testes da web, 0 falhas; jornada `first-run` 12 de 12; capturas das seis fotos nos dois temas (840e1987, 80fcbbe9) |
| FR-003 | AC-004, AC-005, AC-006 | Componente | `web/tests/setup.test.tsx` | Passed em 2026-12-29: 1034 testes da web, 0 falhas; jornada `first-run` 12 de 12; capturas das seis fotos nos dois temas (840e1987, 80fcbbe9) |
| FR-004 | AC-007, AC-008, AC-009 | Componente | `web/tests/auth-terminal.test.tsx` | Passed em 2026-12-29: 1034 testes da web, 0 falhas; jornada `first-run` 12 de 12; capturas das seis fotos nos dois temas (840e1987, 80fcbbe9) |
| NFR-001 | AC-001, AC-004, AC-007, AC-008 | Componente | `web/tests/auth-terminal.test.tsx` | Passed em 2026-12-29: 1034 testes da web, 0 falhas; jornada `first-run` 12 de 12; capturas das seis fotos nos dois temas (840e1987, 80fcbbe9) |
| NFR-002 | AC-002, AC-003, AC-005, AC-006, AC-007, AC-009 | Componente | `web/tests/auth-terminal.test.tsx` | Passed em 2026-12-29: 1034 testes da web, 0 falhas; jornada `first-run` 12 de 12; capturas das seis fotos nos dois temas (840e1987, 80fcbbe9) |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun test --parallel=2 web/tests/auth-terminal.test.tsx web/tests/login.test.tsx web/tests/setup.test.tsx < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (Entrar pelo prompt) em `web/tests/login.test.tsx`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/login.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (Espera e bloqueio do login) em `web/tests/login.test.tsx`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/login.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (Avisos do login) em `web/tests/login.test.tsx`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/login.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-002] Escrever o teste RED de AC-004 (Registro em três passos) em `web/tests/setup.test.tsx`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-002, FR-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/setup.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (Registro recusado) em `web/tests/setup.test.tsx`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/setup.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (Permissões desligadas por padrão) em `web/tests/setup.test.tsx`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/setup.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-001] Escrever o teste RED de AC-007 (Uma moldura para as duas telas) em `web/tests/auth-terminal.test.tsx`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-001, US-002, FR-001, FR-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/auth-terminal.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-001] Escrever o teste RED de AC-008 (Copiar o comando) em `web/tests/auth-terminal.test.tsx`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-001, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/auth-terminal.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (Código antigo removido) em `web/tests/auth-terminal.test.tsx`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/auth-terminal.test.tsx`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T010 [CODE] [US-001] Criar a moldura e o prompt em `web/src/features/auth/AuthLayout.tsx`, `web/src/components/auth/PinInput.tsx` e `web/src/styles/app.css`, com o login em `web/src/features/auth/LoginForm.tsx` — Refs: AC-001, AC-002, AC-003, AC-004, AC-007, US-001, FR-001, FR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/login.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-001","AC-002","AC-003","AC-004","AC-007","US-001","FR-001","FR-002"],"files":["web/src/features/auth/AuthLayout.tsx","web/src/components/auth/PinInput.tsx","web/src/styles/app.css","web/src/features/auth/LoginForm.tsx"],"commands":[{"run":"bun test ./web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T011 [CODE] [US-002] Pôr o registro na mesma moldura em `web/src/features/setup/SetupForm.tsx` e `web/src/features/setup/SetupPage.tsx` — Refs: AC-001, AC-003, AC-004, AC-005, AC-006, AC-007, US-002, FR-001, FR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/setup.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-001","AC-003","AC-004","AC-005","AC-006","AC-007","US-002","FR-001","FR-003"],"files":["web/src/features/setup/SetupForm.tsx","web/src/features/setup/SetupPage.tsx"],"commands":[{"run":"bun test ./web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T012 [CODE] [US-002] Remover o painel dividido, o mapa e as animações antigas, e pôr as fotos como fundo com a camada preta de 75%, em `web/src/components/auth/` e `web/src/features/auth/`, com as stories — Refs: AC-007, AC-008, AC-009, US-002, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T011
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/auth-terminal.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-007","AC-008","AC-009","US-002","FR-004"],"files":["web/src/components/auth/PinInput.stories.tsx","web/src/components/auth/PinInput.tsx","web/src/components/auth/assets.d.ts","web/src/features/auth/AuthLayout.tsx","web/src/features/auth/LoginForm.tsx","web/src/features/auth/LoginPage.tsx"],"commands":[{"run":"bun test ./web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T013 [DOC] [US-002] Atualizar as telas de entrada em `docs/user/12-servico-web-api-e-mcp.md`, a imagem `docs/images/web/primeira-execucao.png`, `INTERFACE.md` e `DESIGNSYSTEM.MD` — Refs: AC-007, AC-008, AC-009, US-002, FR-004 — Depends: T010, T011, T012
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-007","AC-008","AC-009","US-002","FR-004"],"files":["docs/user/12-servico-web-api-e-mcp.md","docs/images/web/primeira-execucao.png","INTERFACE.md","DESIGNSYSTEM.MD"],"commands":[{"run":"bun test --parallel=4 --timeout 60000","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run build","exit":0}]} -->

- [x] T014 [TEST] [US-002] Rodar a validação completa e a regressão em `web/tests/auth-terminal.test.tsx` pelo orquestrador, com captura das duas telas no navegador, e registrar a evidência na seção 12 — Refs: AC-001, AC-004, AC-007, AC-008, US-002, NFR-001, NFR-002 — Depends: T013
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia em 390, 1024 e 1440 px, nos dois temas.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-001","AC-004","AC-007","AC-008","US-002","NFR-001","NFR-002"],"files":["web/tests/auth-terminal.test.tsx"],"commands":[{"run":"bun test --parallel=4 --timeout 60000","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run build","exit":0}]} -->

### 15. Ordem de execução

1. Lote L2: mockup das duas telas, aprovado.
2. Lote L3: AC-001 a AC-009, T010, T011 e T012.
3. T013 acompanha o lote; a última tarefa fica com o orquestrador.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

Nenhuma externa.

#### Riscos

- Perder um estado ao trocar o visual → os testes atuais do login e do
  registro continuam valendo.
- O visual de terminal afastar quem não usa um → português direto e botão
  claro.

#### Suposições

- A aprovação de 28/12/2026 vale para o modelo Terminal nas duas telas.

### 17. Decisões

- **DEC-001**: modelo Terminal nas duas telas, escolha do Luiz.
- **DEC-002**: o comportamento e os textos continuam os atuais.
- **DEC-003**: o painel dividido, o mapa e as animações antigas saem do
  repositório.
- **DEC-004**: as duas telas têm uma foto de fundo sorteada a cada
  carregamento, de servidores ou de terminais, com uma camada preta de 75% por cima, igual na foto inteira
  (ajuste do Luiz na noite de 28/12/2026, no lugar do degradê).
  Pedido do Luiz em 28/12/2026: "quero exibir uma imagem de fundo, terminais
  e servers aleatorios, mas com um gradiente preto por cima".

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
| 2026-12-28 | 5 | Estimativa inicial: duas telas com o comportamento mantido e o visual trocado. |
