# Especificação integrada: Redesign das telas de entrada e primeira execução da web

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0037 |
| Slug | 0037-web-auth-screens-redesign |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-06 |
| Effort rationale | Redesign full de duas telas com a Hallmark, troca de usuário e senha pelo PIN de 6 dígitos da spec 0039 no meio da entrega, campo de PIN próprio acessível, fotos embutidas no binário com créditos e jornadas contra o serviço real. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, ux, accessibility), ui-components (components), application-security |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, telas web `/login` e `/setup` |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As telas `/login` e `/setup` da web (spec 0033) eram uma coluna de formulário
solta numa página vazia. O Luiz pediu: "Vamos melhorar o login, está muito
feio". A tela não apresentava o produto, não dizia onde recuperar o acesso e,
no celular, não tinha nenhuma marca. Durante a entrega, a spec 0039 trocou
usuário e senha por um PIN de 6 dígitos, e as duas telas precisaram receber o
contrato novo.

#### Resultado desejado

- Tela dividida: à esquerda, o painel da marca com o logo real de `brand/logo/`,
  uma frase curta e um bloco de terminal com texto fixo, sobre uma foto do
  Unsplash ligada ao produto; à direita, o formulário.
- No celular, o painel vira uma faixa curta no alto e o primeiro campo aparece
  sem rolar.
- A entrada é por PIN de 6 dígitos em seis caixas (contrato da spec 0039); a
  primeira execução tem três passos: código do terminal, PIN e permissões.
- Temas claro e escuro, pt-BR e inglês.
- Antes da entrada, nenhum dado do servidor aparece e nenhuma chamada nova à
  API sai.

#### Métricas de sucesso

- Topo do primeiro campo a menos de 300 px em 390 × 844 nas duas telas
  (medido: PIN a 205 px, código a 285 px).
- Antes da entrada, a única chamada à API é `GET /api/v1/auth/session` e
  nenhuma requisição sai para outra origem (jornada AC-002).
- Sloplint da Hallmark com 0 FAIL e 0 REFLEX no `--kept`.
- Cada foto com até 200 KB e 1600 px de largura.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Quais fotos do Unsplash mostram o lugar onde o SetupVibe trabalha
  e podem ser embutidas? → quatro fotos de racks, fibra e switches (Taylor
  Vick, Kirill Sh, Albert Stoynov, User_Pascal), sob a Licença Unsplash, que
  permite uso gratuito sem pedido; autor e página conferidos em cada página da
  foto. Uma quinta (Manuel Luikenga) saiu na revisão de acabamento.
- **R-002**: O que o servidor da spec 0039 responde? → leitura do código em
  `shared/service/auth/`: PIN errado 401 `invalid_credentials`; limite por IP
  429 `too_many_attempts` com `Retry-After`; trava global 423 `login_locked`
  com `Retry-After`; primeira execução 400 `weak_pin` ou `invalid_pin` com
  `fields.pin`; login devolve `{ expiresAt }`, sem `username`.
- **R-003**: O build da web aceita imagem importada? → sim: o Bun importa
  `.webp` e `.svg` como URL de arquivo e `scripts/build-web.ts` põe todo
  arquivo de `web/dist/assets/` no manifesto do binário; o mapa de tipos não
  tem `webp` e o arquivo sai como `application/octet-stream`, que o Chromium
  desenha (largura natural 1600 conferida).

#### Fontes e contexto consultados

- Brief do orquestrador da spec 0037 e as mensagens de 06/12/2026 sobre o PIN.
- `web/src/features/auth/`, `web/src/features/setup/`, `web/src/lib/api.ts`,
  `web/src/lib/validate.ts`, `web/src/styles/app.css`, `brand/logo/`.
- `shared/service/auth/` (servidor da spec 0039, em andamento no worktree).
- Spec 0033 (formato e contratos anteriores) e `VIEWSPEC.md`.

#### Documentação consultada

- Licença Unsplash, <https://unsplash.com/license>, consultada em 06/12/2026:
  uso gratuito, comercial ou não, sem atribuição obrigatória (o crédito fica
  por cortesia).
- Skill Hallmark (redesign, escopo app, Floor, sloplint e revisão de
  acabamento) e skills `designfy` e `designfy-viewspec`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: autor, perfil, página e licença de
  cada foto ficam em `web/src/features/auth/photos/CREDITS.md`, ao lado dos
  arquivos, e em `INTERFACE.md`.

#### Dúvidas respondidas

- Direção visual: tela dividida com painel de marca e formulário, definida
  pelo Luiz no brief.
- Foto: aleatória entre 4 e 6, relacionada, embutida, com véu, crédito e
  arquivo de créditos, pedido do Luiz no brief.
- Entrada: PIN de 6 dígitos da spec 0039, mensagem do orquestrador de
  06/12/2026; passos código, PIN e permissões.
- Crédito: texto sem link, porque o bundle não pode levar endereço externo
  (`shared/tests/web-build.test.ts`, AC-018 da spec 0033), mensagem do
  orquestrador de 06/12/2026.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Telas `/login` e `/setup`: layout dividido, painel de marca, foto, PIN,
  estados de erro, espera e trava, três passos da primeira execução.
- Componentes `BrandPanel` e `PinInput` em `web/src/components/auth/`.
- Linhas de setup e login em `web/src/lib/api.ts`, regras do PIN em
  `web/src/lib/validate.ts` e o PIN em `web/dev/preview.ts`.
- Testes de componente, jornada `first-run` e `web/e2e/harness.ts` com o PIN.

#### Fora de escopo

- O servidor do PIN, a troca de PIN nas Configurações e `api.changePin`
  (spec 0039).
- A casca da web (`web/src/components/shell/`, `web/src/app/`) e a
  `TopBar` (spec 0038).
- `shared/`, `scripts/` e o CHANGELOG.

#### Atores

- **Administrador da máquina**: cria o PIN na primeira execução e entra com
  ele.
- **Visitante sem acesso**: chega à tela de entrada e não pode ver dado do
  servidor.

### 4. Princípios e restrições do projeto

- Antes da entrada, a tela mostra só a marca e textos fixos: nem código de
  configuração real, nem nome da máquina, edição, versão ou outro dado.
- Nenhuma chamada nova à API antes da entrada.
- `autocomplete="current-password"` na entrada e `new-password` na primeira
  execução; o botão de mostrar o PIN segue o padrão do campo de senha.
- Nada carrega de fora: a política `img-src 'self' data:` fica como está.
- Tudo para em `prefers-reduced-motion`; textos em pt-BR e inglês.
- Regras do `VIEWSPEC.md` e da Hallmark no escopo de telas de aplicação.

### 5. Histórias de usuário

#### US-001 — Entrar com o PIN na tela dividida (P1)

Como administrador da máquina, quero entrar digitando o PIN de 6 dígitos numa
tela que apresenta o SetupVibe e diz onde recuperar o acesso, para chegar logo
à tela que pedi sem expor nada da máquina a quem não entrou.

**Por que P1**: é a porta de toda sessão da web.
**Teste independente**: `bun test web/tests/login.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, FR-006, FR-007

#### US-002 — Criar o PIN na primeira execução em três passos (P1)

Como administrador da máquina, quero criar o único acesso da instalação com o
código do terminal, o PIN e a escolha das permissões, em passos numerados, para
entender o que estou criando e não errar o PIN.

**Por que P1**: sem conta nenhuma outra tela abre.
**Teste independente**: `bun test web/tests/setup.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003, FR-005, FR-006

### 6. Cenários BDD de aceite

#### AC-001 — A tela dividida mostra a marca e nada do servidor

**Cobre**: US-001, FR-001, FR-002, FR-006, FR-007, NFR-001, NFR-003

```gherkin
@US-001 @FR-001 @FR-002 @FR-006 @FR-007 @NFR-001 @NFR-003 @AC-001
Feature: Painel da marca

  Scenario: Abrir a entrada sem sessão
    Given o serviço tem conta e o navegador não tem sessão
    When a pessoa abre "/login"
    Then a tela mostra o painel com "SetupVibe", a frase do painel e o comando "setupvibe service reset-pin"
    And o crédito "Foto: <autor> no Unsplash" aparece em texto, sem link
    And a página não mostra nome da máquina, edição, versão nem código de configuração
    And a única chamada à API é GET /api/v1/auth/session
```

#### AC-002 — Contra o serviço real, o painel não vaza dado e a foto vem do binário

**Cobre**: US-001, FR-001, FR-002, FR-007, NFR-001, NFR-003

```gherkin
@US-001 @FR-001 @FR-002 @FR-007 @NFR-001 @NFR-003 @AC-002
Feature: Painel contra o serviço real

  Scenario: Primeira execução no serviço de teste
    Given o serviço de teste roda sem conta
    When a pessoa abre "/setup"
    Then o painel mostra "SetupVibe" e "XXXXX-XXXXX"
    And o código real de "setupvibe service status" não aparece na página
    And a foto carrega de "/assets/" e nenhuma requisição sai para outra origem
    And só GET /api/v1/auth/session foi chamado
```

#### AC-003 — A jornada de primeira execução e entrada usa o PIN

**Cobre**: US-002, US-001, FR-004, FR-005

```gherkin
@US-001 @US-002 @FR-004 @FR-005 @AC-003
Feature: Jornada com o PIN

  Scenario: Criar, sair e entrar de novo
    Given o serviço de teste roda sem conta
    When a pessoa envia um código errado com um PIN válido
    Then a tela diz "O código de configuração não confere." e nenhuma conta é criada
    When ela envia o código do terminal
    Then o Painel abre e o PIN não fica no armazenamento do navegador
    When ela sai e digita um PIN errado
    Then a tela diz "PIN incorreto." e esvazia o campo
    When ela cola o PIN certo
    Then a rota pedida antes da entrada abre
```

#### AC-004 — O PIN é um só campo rotulado em seis caixas

**Cobre**: US-001, FR-003, NFR-002

```gherkin
@US-001 @FR-003 @NFR-002 @AC-004
Feature: Campo de PIN

  Scenario: Digitar, apagar, mostrar e colar
    Given a tela de entrada
    Then existe um só campo "PIN de 6 dígitos" com inputmode numeric, pattern [0-9]* e autocomplete current-password
    And seis caixas aria-hidden mostram os dígitos
    When a pessoa digita cinco dígitos e aperta Backspace
    Then nada é enviado e uma caixa se esvazia
    When ela aperta "Mostrar o PIN"
    Then o botão fica com aria-pressed true e o campo vira texto
    When ela cola "48 29 15"
    Then o PIN 482915 é enviado sozinho
```

#### AC-005 — O PIN certo volta à rota pedida

**Cobre**: US-001, FR-004

```gherkin
@US-001 @FR-004 @AC-005
Feature: Entrada

  Scenario: Entrar e sair
    Given "/login?next=/doctor"
    When a pessoa digita o PIN certo
    Then POST /api/v1/auth/login recebe { pin } e a tela "/doctor" abre
    When ela abre o menu "Conta" e escolhe "Sair"
    Then a sessão termina e a entrada volta
```

#### AC-006 — PIN errado recebe sempre a mesma frase

**Cobre**: US-001, FR-004, NFR-001

```gherkin
@US-001 @FR-004 @NFR-001 @AC-006
Feature: PIN errado

  Scenario: Duas tentativas erradas
    When a pessoa digita um PIN errado duas vezes
    Then a tela diz "PIN incorreto." nas duas
    And o campo fica vazio e com o foco
    And nada do PIN fica em armazenamento ou log
```

#### AC-007 — Espera por excesso de tentativas deste endereço

**Cobre**: US-001, FR-004

```gherkin
@US-001 @FR-004 @AC-007
Feature: Espera do 429

  Scenario: Limite por IP
    Given o serviço responde 429 too_many_attempts com Retry-After 60
    When a pessoa envia o PIN
    Then a tela diz quanto esperar e conta 1:00, 0:59
    And o campo e o botão ficam travados até o fim
```

#### AC-008 — Trava da entrada com a saída pelo terminal

**Cobre**: US-001, FR-004

```gherkin
@US-001 @FR-004 @AC-008
Feature: Trava do 423

  Scenario: Entrada travada
    Given o serviço responde 423 login_locked com Retry-After 900
    When a pessoa envia o PIN
    Then a tela diz "A entrada está travada por excesso de PINs errados. Libera em 15 min."
    And mostra a contagem e "setupvibe service reset-pin" como saída na máquina
```

#### AC-009 — A primeira execução cria a conta com o PIN

**Cobre**: US-002, FR-003, FR-005, NFR-002

```gherkin
@US-002 @FR-003 @FR-005 @NFR-002 @AC-009
Feature: Primeira execução

  Scenario: Criar o acesso
    Given o serviço sem conta
    When a pessoa informa o código, o PIN, a confirmação e liga a API
    Then POST /api/v1/setup recebe { setupCode, pin, apiEnabled: true, dockerEnabled: false }
    And os dois campos de PIN têm autocomplete new-password
    And o Painel abre
```

#### AC-010 — Dados inválidos ficam no navegador

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-010
Feature: Validação da primeira execução

  Scenario Outline: Recusar antes de enviar
    When a pessoa envia o código "<código>" e o PIN "<pin>"
    Then a mensagem aparece no campo, com o foco nele, e nada é enviado
    Examples:
      | código | pin |
      | K7Q2 | 482915 |
      | K7Q2M-9XH4P | 4829 |
      | K7Q2M-9XH4P | 123456 |
      | K7Q2M-9XH4P | 777777 |
```

#### AC-011 — Três passos numerados

**Cobre**: US-002, FR-005, FR-006, NFR-002

```gherkin
@US-002 @FR-005 @FR-006 @NFR-002 @AC-011
Feature: Passos

  Scenario: Ler os passos
    Then a tela tem três fieldsets em lista ordenada, com as legendas "Passo 1 de 3: Código do terminal", "Passo 2 de 3: PIN de entrada" e "Passo 3 de 3: Permissões"
    When os campos de um passo ficam válidos
    Then o número do passo vira um check
```

#### AC-012 — Conta criada em outra aba

**Cobre**: US-002, FR-005, NFR-001

```gherkin
@US-002 @FR-005 @NFR-001 @AC-012
Feature: Conflito

  Scenario: Formulário atrasado
    Given a conta foi criada em outra aba
    When a pessoa envia a primeira execução
    Then o serviço responde 409 e a tela leva à entrada sem dado da conta
```

#### AC-013 — PIN fraco recusado pelo serviço

**Cobre**: US-002, FR-001, FR-002, FR-005

```gherkin
@US-002 @FR-001 @FR-002 @FR-005 @AC-013
Feature: weak_pin

  Scenario: O serviço recusa o PIN
    Given o serviço recusa "730518" com weak_pin
    When a pessoa envia esse PIN
    Then os dois campos de PIN se esvaziam e o primeiro recebe o foco e a mensagem
    And o painel mostra só "XXXXX-XXXXX" e a única chamada antes do envio foi a da sessão
```

#### AC-014 — Fotos embutidas, leves e creditadas

**Cobre**: FR-007, NFR-001, NFR-003

```gherkin
@FR-007 @NFR-001 @NFR-003 @AC-014
Feature: Fotos do painel

  Scenario: Conferir os arquivos
    Then cada foto é um WebP de até 1600 px e 200 KB
    And cada arquivo da pasta está no sorteio e tem linha em CREDITS.md com perfil, página e a Licença Unsplash
    And o código das fotos não leva endereço externo
```

#### AC-015 — Temas e idiomas

**Cobre**: US-001, US-002, FR-006, NFR-002

```gherkin
@US-001 @US-002 @FR-006 @NFR-002 @AC-015
Feature: Tema e idioma

  Scenario: Inglês e os dois temas
    Given o idioma inglês
    Then as telas mostram "Sign in", "6-digit PIN", "Step 1 of 3:" e "Photo:"
    Given o tema claro ou o escuro
    Then o formulário segue o tema e o painel mantém o véu escuro
```

#### AC-016 — As regras do PIN no navegador repetem as do serviço

**Cobre**: FR-003, FR-005

```gherkin
@FR-003 @FR-005 @AC-016
Feature: Regras do PIN

  Scenario: PINs fracos
    Then seis iguais, sequências e PINs comuns são fracos
    And um PIN com espaços ou traços vira só os dígitos, até seis
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `/login` e `/setup` devem usar a tela dividida de `AuthLayout`: a partir de 60rem, o painel da marca à esquerda (5 frações, fixo na altura da janela) e o formulário à direita (6 frações, coluna de até 420 px); abaixo de 60rem, o painel vira uma faixa no alto e o primeiro campo fica visível sem rolar em 390 × 844.
- **FR-002**: O painel (`BrandPanel`) deve mostrar só textos fixos: o símbolo de `brand/logo/icon-dark.svg` com o nome, a frase do painel e um bloco de terminal com `setupvibe service status` e `XXXXX-XXXXX` na primeira execução ou `setupvibe service reset-pin` na entrada; nenhum dado do serviço e nenhuma chamada nova à API antes da entrada.
- **FR-003**: O PIN deve ser um único `<input>` rotulado "PIN de 6 dígitos", com `inputmode="numeric"`, `pattern="[0-9]*"`, `autocomplete` `current-password` ou `new-password` e seis caixas `aria-hidden`; manter só dígitos, até seis; colar o PIN inteiro funciona, Backspace volta uma caixa, o sexto dígito chama `onComplete`; botão de mostrar com `aria-pressed`.
- **FR-004**: A entrada deve enviar `POST /api/v1/auth/login { pin }` sozinha no sexto dígito ou pelo botão; PIN errado mostra "PIN incorreto.", esvazia e foca o campo; 429 e 423 travam o campo e o botão pelo `Retry-After` (60 s e 900 s sem ele), com contagem `m:ss`, e a trava diz como abrir pelo terminal; o PIN certo volta à rota de `next`. O contrato do PIN vem da spec 0039.
- **FR-005**: A primeira execução deve ter três passos numerados num só formulário (código do terminal; PIN e confirmação; permissões da API e do Docker, desligadas), validar no navegador (formato do código, PIN de 6 dígitos, PIN fraco, confirmação igual), enviar `POST /api/v1/setup { setupCode, pin, apiEnabled, dockerEnabled }` e tratar `invalid_setup_code`, `weak_pin`, `invalid_pin` e 409.
- **FR-006**: As duas telas devem funcionar nos temas claro e escuro e em pt-BR e inglês, com os textos em `web/src/i18n/web-messages.ts`; o painel usa os tokens `veil-*`, iguais nos dois temas.
- **FR-007**: O painel deve sortear a cada carregamento uma de quatro a seis fotos do Unsplash, embutidas no binário como WebP, sob um véu nos tokens da marca que mantém o texto em AA, com o crédito em texto `Foto: <autor> no Unsplash`, sem link; perfil, página e licença em `web/src/features/auth/photos/CREDITS.md` e em `INTERFACE.md`; no celular a faixa usa a mesma foto, recortada; nada anima em movimento reduzido.

#### Não funcionais

- **NFR-001**: Nenhum PIN, código de configuração real ou dado do servidor aparece antes da entrada, fica em `localStorage`, `sessionStorage`, URL ou log, e nenhuma requisição sai para outra origem; a CSP fica como está. **Verificação**: `web/tests/login.test.tsx`, `web/tests/setup.test.tsx`, `web/tests/secrets.test.tsx` e a jornada `first-run`.
- **NFR-002**: As telas atendem WCAG 2.2 AA: um só campo de PIN para o leitor de tela, rótulos ligados, foco no campo inválido, mensagens em `role="alert"`, passos com `legend`, contraste de 4,5:1 no texto do painel. **Verificação**: testes de papel e nome acessível e capturas revisadas.
- **NFR-003**: Cada foto pesa até 200 KB, com até 1600 px de largura, e é servida pelo próprio binário em `/assets/`. **Verificação**: `web/tests/auth-photos.test.ts` e a jornada AC-002.

#### Erros e casos-limite

- `Retry-After` ausente no 429 ou no 423 → 60 s e 900 s, as janelas da spec 0039.
- Fim da espera → o campo volta e recebe o foco.
- PIN colado com espaços ou traços → só os dígitos, até seis.
- Duas abas na primeira execução → a segunda recebe 409 e vai à entrada.
- Navegador sem `localStorage` → tema e idioma seguem o padrão da máquina.
- Conexão `http://` fora de `localhost` e do Tailscale → o aviso de conexão sem cifra da spec 0033 continua acima do formulário.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

- As skills `specsfy-specialist-*` não estão instaladas; o desenho usou a
  Hallmark (redesign full, escopo app) e as skills `designfy-*`, e a revisão
  de segurança seguiu as regras do brief.

#### Contexto existente

- Web React 19 com Tailwind 4 servida pelo binário (spec 0033); primitives em
  `web/src/components/ui/`; textos em `web/src/i18n/web-messages.ts`; testes de
  componente com happy-dom em `web/tests/harness.tsx`; jornadas Playwright em
  `web/e2e/`.

#### Arquitetura e módulos

- `web/src/components/auth/BrandPanel.tsx` e `PinInput.tsx` (novos).
- `web/src/features/auth/AuthLayout.tsx` com `variant`; `LoginForm.tsx` e
  `SetupForm.tsx` reescritos para o PIN.
- `web/src/features/auth/photos/` com as fotos, `index.ts` e `CREDITS.md`.
- `web/src/lib/validate.ts`: `PIN_LENGTH`, `pinDigits`, `isWeakPin`,
  `pinError`, `newPinError`, `pinConfirmationError` (lista de PINs comuns
  copiada de `shared/service/auth/pins.ts`).

#### Migrations

- Não aplicável: a spec não muda banco.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Não aplicável: o servidor é da spec 0039.

#### Views e experiência

- Ver seção 10 e `viewspec/0017-web-auth-screens/VIEWSPEC.md`.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
web/src/components/auth/{BrandPanel,PinInput}.tsx, assets.d.ts
web/src/features/auth/{AuthLayout,LoginForm,LoginPage}.tsx
web/src/features/auth/photos/{index.ts,CREDITS.md,*.webp}
web/src/features/setup/{SetupForm,SetupPage}.tsx
web/src/lib/{api,validate}.ts, web/src/i18n/web-messages.ts, web/src/styles/app.css
web/dev/preview.ts, web/e2e/{harness,first-run.e2e}.ts
web/tests/{login,setup,secrets}.test.tsx, web/tests/auth-photos.test.ts, web/tests/harness.tsx
```

### 9. Modelo de dados

#### Entidades

- Não aplicável: nenhuma entidade persistida muda nesta spec.

#### Estados e transições

- Entrada: pronta → enviando → (sessão | erro | espera | trava) → pronta.

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- Sim: `/login` e `/setup`. ViewSpec em
  `viewspec/0017-web-auth-screens/VIEWSPEC.md`.

#### Stack e convenções de interface

- React 19, Tailwind 4 com tokens em `web/src/styles/app.css`, primitives no
  formato do shadcn/ui em `web/src/components/ui/`, ícones do `lucide-react`.
  Não é Laravel; Octane e ReUI não se aplicam.

#### Telas e responsabilidades

| Tela | Rota | Tarefa principal |
| --- | --- | --- |
| Entrar | `/login` | Digitar o PIN e voltar à rota pedida |
| Primeira execução | `/setup` | Criar o PIN com o código do terminal e escolher as permissões |

#### Fluxo de informação e navegação

- Sem conta, toda rota leva a `/setup`; criada a conta, o Painel abre. Sem
  sessão, toda rota leva a `/login?next=<rota>`; o PIN certo abre a rota.

#### Menus e navegação principal

- Não há menu porque as duas telas ficam fora da casca da web: não existem
  itens nem destinos de menu antes da entrada, e o painel não tem links. O
  único destino é a rota de `next` (ou o Painel), aberta depois do PIN certo.

#### Formulários e ações

- Entrada: campo PIN e botão "Entrar"; envio sozinho no sexto dígito.
- Primeira execução: código, PIN, confirmação, dois interruptores e
  "Criar conta".

#### Composição e disposição

- Grade 5fr/6fr a partir de 60rem; faixa no alto abaixo disso. Coluna do
  formulário de até 420 px, centrada na vertical.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Entrar e Primeira execução | AuthLayout | Grade dividida e coluna do formulário | `web/src/features/auth/AuthLayout.tsx` | AuthLayout | próprio | Existente, estendido com `variant` |
| Entrar e Primeira execução | BrandPanel | Marca, frase, terminal, foto e crédito | `web/src/components/auth/BrandPanel.tsx` | BrandPanel | próprio | Novo |
| Entrar e Primeira execução | PinInput | Campo de PIN em seis caixas | `web/src/components/auth/PinInput.tsx` | PinInput sobre Field | próprio e formato shadcn/ui | Novo, reaproveitável na troca de PIN |
| Entrar | LoginForm | Envio, erro, espera e trava | `web/src/features/auth/LoginForm.tsx` | Button, PinInput | próprio | Existente, reescrito |
| Primeira execução | SetupForm | Três passos e envio | `web/src/features/setup/SetupForm.tsx` | Field, Input, Switch, Button, PinInput | próprio | Existente, reescrito |

#### Estados e acessibilidade

- Vazio, enviando, PIN errado, espera, trava, erro por campo, PIN fraco,
  conta já criada e sucesso; detalhes no ViewSpec.
- Um só campo de PIN para o leitor de tela; mensagens em `role="alert"`;
  contagem `aria-hidden`; foco no campo inválido; alvo de 44 px no toque.

#### Contrato CRUD

- **Operações**: criar
- As telas incluídas compartilham o mesmo `AuthLayout` reutilizável, no lugar do `PageHeader`, porque ficam fora da casca.
- **criar**: formulário de três passos da primeira execução em `/setup`, que cria o único acesso — Tarefa: T021

#### Revisão visual durante o desenvolvimento

- Capturas de 1440 e 390 px, claro e escuro, pela pré-visualização, nos estados
  vazio, PIN digitado, PIN errado, trava e erro de validação, conferindo bordas,
  espaçamentos, margens, padding e tipografia; sloplint `--render --scope app`;
  revisão de acabamento em contexto novo.

#### APIs expostas

- Nenhuma nova. Consome `GET /api/v1/auth/session`, `POST /api/v1/auth/login
  { pin }` e `POST /api/v1/setup { setupCode, pin, apiEnabled, dockerEnabled }`
  da spec 0039.

#### APIs externas utilizadas

- Nenhuma em tempo de execução. As fotos foram baixadas uma vez de
  `images.unsplash.com` e embutidas.

#### Documentação das APIs consultadas

- Código do servidor em `shared/service/auth/` (spec 0039), lido em
  06/12/2026: códigos de erro e corpo das respostas (R-002).

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: regras do PIN em `web/src/lib/validate.ts`; sorteio e arquivos
  das fotos.
- **Integração/contrato**: telas React contra o serviço falso de
  `web/tests/harness.tsx` com os envelopes da spec 0039.
- **BDD/aceite**: os cenários AC-001 a AC-016 orientam os casos; o Gherkin não
  é executado.
- **Runner TDD**: `bun test`, o runner do projeto.
- **E2E**: `bun run web/e2e/run.ts first-run` contra o serviço real de teste,
  com `HOME` e `TMPDIR` em `~/.cache/sv-0037/` e porta acima de
  7500.
- **Verificação manual**: capturas da pré-visualização revisadas, porque o
  julgamento visual não é automático.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, FR-006, FR-007, NFR-001, NFR-003, AC-001 | AC-001 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-001` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-001, FR-001, FR-002, FR-007, NFR-001, NFR-003, AC-002 | AC-002 na seção 6 | caso em `web/tests/setup.test.tsx` e jornada em `web/e2e/first-run.e2e.ts` com marcador `SPECSFY: SPEC-0037 AC-002` | RED em 2026-12-06: na cópia da HEAD, `bun test web/tests/setup.test.tsx`, filtrado pelos títulos dos dois casos novos, 2 fail (`Unable to find a label with the text of: PIN de 6 dígitos`); a jornada com o PIN tem a mesma causa contra a web anterior | GREEN em 2026-12-06: `bun test web/tests` sem falhas e `bun run web/e2e/run.ts first-run` contra o serviço real de teste, 10 pass, 0 pending, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-001, US-002, FR-004, FR-005, AC-003 | AC-003 na seção 6 | caso em `web/tests/setup.test.tsx` e jornada em `web/e2e/first-run.e2e.ts` com marcador `SPECSFY: SPEC-0037 AC-003` | RED em 2026-12-06: na cópia da HEAD, `bun test web/tests/setup.test.tsx`, filtrado pelos títulos dos dois casos novos, 2 fail (`Unable to find a label with the text of: PIN de 6 dígitos`); a jornada com o PIN tem a mesma causa contra a web anterior | GREEN em 2026-12-06: `bun test web/tests` sem falhas e `bun run web/e2e/run.ts first-run` contra o serviço real de teste, 10 pass, 0 pending, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-001, FR-003, NFR-002, AC-004 | AC-004 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-004` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-001, FR-004, AC-005 | AC-005 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-005` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-001, FR-004, NFR-001, AC-006 | AC-006 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-006` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-001, FR-004, AC-007 | AC-007 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-007` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-001, FR-004, AC-008 | AC-008 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-008` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-002, FR-003, FR-005, NFR-002, AC-009 | AC-009 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-009` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-002, FR-005, AC-010 | AC-010 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-010` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-002, FR-005, FR-006, NFR-002, AC-011 | AC-011 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-011` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-002, FR-005, NFR-001, AC-012 | AC-012 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-012` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-002, FR-001, FR-002, FR-005, AC-013 | AC-013 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-013` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| FR-007, NFR-001, NFR-003, AC-014 | AC-014 na seção 6 | caso em `web/tests/auth-photos.test.ts` com marcador `SPECSFY: SPEC-0037 AC-014` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa (os casos de arquivo passaram no RED porque a pasta das fotos foi copiada; o caso do sorteio sem endereço externo falhou até o crédito virar texto) | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| US-001, US-002, FR-006, NFR-002, AC-015 | AC-015 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-015` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |
| FR-003, FR-005, AC-016 | AC-016 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0037 AC-016` | RED em 2026-12-06: cópia da HEAD fora do repositório com os testes novos; `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` 17 fail e 4 pass (13× `Unable to find a label with the text of: PIN de 6 dígitos`); casos de tema, inglês e fotos depois, 11 fail e 4 pass, mesma causa | GREEN em 2026-12-06: `bun test web/tests shared/tests/web-build.test.ts` 106 pass e 0 fail; `bun test` 1175 pass, 9 skip, 0 fail | `bunx tsc --noEmit -p web` sem erro novo; sloplint `--kept` 0 FAIL e 0 REFLEX |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-015 | Componente e E2E | `web/tests/login.test.tsx`, `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail; `bun run web/e2e/run.ts first-run` → 10 pass, 0 pending, 0 fail — 2026-12-06 |
| US-002 | AC-003, AC-009, AC-010, AC-011, AC-012, AC-013, AC-015 | Componente e E2E | `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail; `bun run web/e2e/run.ts first-run` → 10 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-001 | AC-001, AC-002, AC-013 | Componente e E2E | `web/tests/login.test.tsx`, `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail; `bun run web/e2e/run.ts first-run` → 10 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-002 | AC-001, AC-002, AC-013 | Componente e E2E | `web/tests/login.test.tsx`, `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail; `bun run web/e2e/run.ts first-run` → 10 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-003 | AC-004, AC-009, AC-016 | Componente | `web/tests/login.test.tsx`, `web/tests/setup.test.tsx` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-003, AC-005, AC-006, AC-007, AC-008 | Componente e E2E | `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts`, `web/tests/login.test.tsx` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail; `bun run web/e2e/run.ts first-run` → 10 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-005 | AC-003, AC-009, AC-010, AC-011, AC-012, AC-013, AC-016 | Componente e E2E | `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail; `bun run web/e2e/run.ts first-run` → 10 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-006 | AC-001, AC-011, AC-015 | Componente | `web/tests/login.test.tsx`, `web/tests/setup.test.tsx` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-001, AC-002, AC-014 | Componente e E2E | `web/tests/login.test.tsx`, `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts`, `web/tests/auth-photos.test.ts` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail; `bun run web/e2e/run.ts first-run` → 10 pass, 0 pending, 0 fail — 2026-12-06 |
| NFR-001 | AC-001, AC-002, AC-006, AC-012, AC-014 | Componente e E2E | `web/tests/login.test.tsx`, `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts`, `web/tests/auth-photos.test.ts` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail; `bun run web/e2e/run.ts first-run` → 10 pass, 0 pending, 0 fail — 2026-12-06 |
| NFR-002 | AC-004, AC-009, AC-011, AC-015 | Componente | `web/tests/login.test.tsx`, `web/tests/setup.test.tsx` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail — 2026-12-06 |
| NFR-003 | AC-001, AC-002, AC-014 | Componente e E2E | `web/tests/login.test.tsx`, `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts`, `web/tests/auth-photos.test.ts` | Passed — `bun test web/tests shared/tests/web-build.test.ts` → 106 pass, 0 fail; `bun run web/e2e/run.ts first-run` → 10 pass, 0 pending, 0 fail — 2026-12-06 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-06: `gate spec` sem erros nem avisos depois de duas correções (menu declarado como ausente com motivo; T021 nomeada como formulário de criação); `gate findings` sem pendência.
- **Comando**: `$SPECSFY gate spec 0037 --project . --allow-draft` e `$SPECSFY gate findings 0037 --project .`
- **Contagens**: US 2, FR 7, NFR 3, AC 16, DEC 5.
- **Achados**:
- **FIND-SEC-001** [P2] [Resolved] O crédito com link levava `unsplash.com` para o bundle, contra a regra de bundle sem host externo — Refs: NFR-001, FR-007 — Evidence: shared/tests/web-build.test.ts — Effect: AC-018 da spec 0033 falhava — Suggestion: crédito em texto, links só em CREDITS.md e INTERFACE.md (DEC-004).
- **FIND-SEC-002** [P2] [Resolved] O bloco de terminal da primeira execução poderia mostrar o código real — Refs: NFR-001, FR-002 — Evidence: web/src/components/auth/BrandPanel.tsx — Effect: o código abriria a instalação a quem visse a tela — Suggestion: só o formato `XXXXX-XXXXX`, conferido nos testes AC-001, AC-002 e AC-013.
- **FIND-PROD-001** [P3] [Accepted] O manifesto do binário não tem tipo para `webp` e serve as fotos como `application/octet-stream` — Refs: FR-007, NFR-003 — Evidence: scripts/build-web.ts — Effect: os navegadores desenham, mas o tipo fica genérico — Suggestion: uma linha no mapa de tipos de `scripts/build-web.ts`, fora da área deste lote; encaminhada ao orquestrador.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-06
- **Comando**: `$SPECSFY gate tasks 0037 --project .`, `$SPECSFY gate evidence 0037 --project .` e `$SPECSFY gate trace 0037 --project .`
- **Achados**: `gate tasks` com 24 tarefas, 16 TDD com RED observado (cópia da HEAD fora do repositório) e predecessoras de cada tarefa de código; `gate trace` com todos os IDs cobertos e nenhum caso faltando; `gate evidence` sem erros. A primeira rodada pediu três predecessoras TDD em T017 e T019 e o caminho exato em T024, corrigidos.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06.
- **Comando**: `$SPECSFY gate spec|tasks|trace|acceptance|findings 0037 --project .`, `gate evidence 0037 --delivery` e `verify --spec 0037`, todos com `--project .` e saída 0; `context monitor --check` com `status: current` e nada pendente.
- **Achados**:
  - `gate spec`: 2 US, 7 FR, 3 NFR, 16 AC e 5 DEC, sem erros nem avisos.
  - `gate tasks`: 24 de 24 tarefas e 144 itens concluídos.
  - `gate trace`: todos os IDs cobertos, nenhum caso faltando, três arquivos de teste lidos (a jornada `web/e2e/first-run.e2e.ts` fica fora da varredura do Specsfy e roda à parte: 10 pass, 0 pending, 0 fail).
  - `gate acceptance` e `gate evidence --delivery`: Passed.
  - `verify`: PASSED, com três avisos de especialistas não declarados (testing, shadcn e ReUI), que não estão instalados neste repositório.
  - Regressão: `bun test` 1175 pass, 9 skip, 0 fail; `bunx tsc --noEmit -p web` limpo; sloplint `--kept` 0 FAIL, 0 REFLEX, 1 WARN (gate 70, o check do passo marca campos válidos, não um sucesso).
  - Revisão de acabamento da Hallmark em contexto novo: 8 achados, 6 corrigidos e 2 respondidos no carimbo de `web/src/styles/app.css`.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-001, US-001, FR-001, FR-002, FR-006, FR-007, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001, FR-002, FR-006, FR-007, NFR-001, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001","FR-002","FR-006","FR-007","NFR-001","NFR-003"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/setup.test.tsx e na jornada web/e2e/first-run.e2e.ts — Refs: AC-002, US-001, FR-001, FR-002, FR-007, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-001, FR-002, FR-007, NFR-001, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Observar RED: a web anterior não tem o campo de PIN que a jornada procura.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001","FR-002","FR-007","NFR-001","NFR-003"],"files":["web/tests/setup.test.tsx","web/e2e/first-run.e2e.ts"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-002] Derivar do AC-003 um caso `bun test` falhando em web/tests/setup.test.tsx e na jornada web/e2e/first-run.e2e.ts — Refs: AC-003, US-001, US-002, FR-004, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, US-002, FR-004, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Observar RED: a web anterior não tem o campo de PIN que a jornada procura.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","US-002","FR-004","FR-005"],"files":["web/tests/setup.test.tsx","web/e2e/first-run.e2e.ts"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-004, US-001, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, FR-003, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-003","NFR-002"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-001] Derivar do AC-005 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-005, US-001, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-001, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-001","FR-004"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-001] Derivar do AC-006 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-006, US-001, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-001, FR-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-001","FR-004","NFR-001"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-001] Derivar do AC-007 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-007, US-001, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-001, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-001","FR-004"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-001] Derivar do AC-008 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-008, US-001, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-001, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-001","FR-004"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-002] Derivar do AC-009 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-009, US-002, FR-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-002, FR-003, FR-005, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-002","FR-003","FR-005","NFR-002"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-002] Derivar do AC-010 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-010, US-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-002, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-002","FR-005"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-002] Derivar do AC-011 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-011, US-002, FR-005, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-002, FR-005, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-002","FR-005","FR-006","NFR-002"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-002] Derivar do AC-012 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-012, US-002, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-002, FR-005, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-002","FR-005","NFR-001"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-002] Derivar do AC-013 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-013, US-002, FR-001, FR-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-002, FR-001, FR-002, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-002","FR-001","FR-002","FR-005"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] Derivar do AC-014 um caso `bun test` falhando em web/tests/auth-photos.test.ts — Refs: AC-014, FR-007, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, FR-007, NFR-001, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-photos.test.ts` o caso com o marcador `SPECSFY: SPEC-0037 AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","FR-007","NFR-001","NFR-003"],"files":["web/tests/auth-photos.test.ts"],"commands":[{"run":"bun test web/tests/auth-photos.test.ts","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-002] Derivar do AC-015 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-015, US-001, US-002, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-001, US-002, FR-006, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-001","US-002","FR-006","NFR-002"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] Derivar do AC-016 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-016, FR-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, FR-003, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0037 AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo na cópia da HEAD e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","FR-003","FR-005"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

#### Fase 2 — Fotos e painel (FR-007)

- [x] T017 [CODE] Otimizar e embutir as fotos em web/src/features/auth/photos/ com index.ts e CREDITS.md — Refs: AC-014, FR-007, NFR-003, NFR-001, AC-001 — Depends: T001, T002, T014
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T002, T014, os contratos da seção 10 e as regras de segurança do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Otimizar e embutir as fotos em web/src/features/auth/photos/ com index.ts e CREDITS.md.
  - [x] **VERIFY**: `bun test web/tests/auth-photos.test.ts` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1440 e 390 px, claro e escuro, nos estados vazio, PIN digitado, PIN errado, trava e erro de validação; resultado em `~/.cache/sv-0037/after/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos no comentário desta tarefa e nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a forma de entrar.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-014","FR-007","NFR-003","NFR-001","AC-001"],"files":["web/src/features/auth/photos/index.ts","web/src/features/auth/photos/CREDITS.md","web/src/features/auth/photos/server-room-taylor-vick.webp","web/src/features/auth/photos/fiber-kirill-sh.webp","web/src/features/auth/photos/network-albert-stoynov.webp","web/src/features/auth/photos/switch-user-pascal.webp"],"commands":[{"run":"bun test web/tests/auth-photos.test.ts","exit":0}]} -->

- [x] T018 [CODE] [US-001] Implementar o painel da marca e a tela dividida em web/src/components/auth/BrandPanel.tsx e web/src/features/auth/AuthLayout.tsx — Refs: AC-001, US-001, FR-001, FR-002, FR-006, FR-007, NFR-001, AC-002, AC-015 — Depends: T001, T002, T015, T017
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T002, T015, T017, os contratos da seção 10 e as regras de segurança do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Implementar o painel da marca e a tela dividida em web/src/components/auth/BrandPanel.tsx e web/src/features/auth/AuthLayout.tsx.
  - [x] **VERIFY**: `bun test web/tests/login.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1440 e 390 px, claro e escuro, nos estados vazio, PIN digitado, PIN errado, trava e erro de validação; resultado em `~/.cache/sv-0037/after/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos no comentário desta tarefa e nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a forma de entrar.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-001","US-001","FR-001","FR-002","FR-006","FR-007","NFR-001","AC-002","AC-015"],"files":["web/src/components/auth/BrandPanel.tsx","web/src/components/auth/assets.d.ts","web/src/features/auth/AuthLayout.tsx","web/src/features/auth/LoginPage.tsx","web/src/features/setup/SetupPage.tsx","web/src/styles/app.css","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":0}]} -->

#### Fase 3 — PIN, entrada e primeira execução (US-001, US-002)

- [x] T019 [CODE] [US-001] Implementar o campo de PIN em web/src/components/auth/PinInput.tsx e as regras em web/src/lib/validate.ts — Refs: AC-004, US-001, FR-003, NFR-002, AC-016, FR-005 — Depends: T004, T009, T016
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T004, T009, T016, os contratos da seção 10 e as regras de segurança do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Implementar o campo de PIN em web/src/components/auth/PinInput.tsx e as regras em web/src/lib/validate.ts.
  - [x] **VERIFY**: `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1440 e 390 px, claro e escuro, nos estados vazio, PIN digitado, PIN errado, trava e erro de validação; resultado em `~/.cache/sv-0037/after/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos no comentário desta tarefa e nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a forma de entrar.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-004","US-001","FR-003","NFR-002","AC-016","FR-005"],"files":["web/src/components/auth/PinInput.tsx","web/src/lib/validate.ts"],"commands":[{"run":"bun test web/tests/login.test.tsx web/tests/setup.test.tsx","exit":0}]} -->

- [x] T020 [CODE] [US-001] Reescrever a entrada pelo PIN em web/src/features/auth/LoginForm.tsx e web/src/lib/api.ts — Refs: AC-005, US-001, FR-004, AC-006, AC-007, AC-008, NFR-001 — Depends: T005, T006, T007, T008, T019
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T005, T006, T007, T008, T019, os contratos da seção 10 e as regras de segurança do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Reescrever a entrada pelo PIN em web/src/features/auth/LoginForm.tsx e web/src/lib/api.ts.
  - [x] **VERIFY**: `bun test web/tests/login.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1440 e 390 px, claro e escuro, nos estados vazio, PIN digitado, PIN errado, trava e erro de validação; resultado em `~/.cache/sv-0037/after/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos no comentário desta tarefa e nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a forma de entrar.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-005","US-001","FR-004","AC-006","AC-007","AC-008","NFR-001"],"files":["web/src/features/auth/LoginForm.tsx","web/src/lib/api.ts"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":0}]} -->

- [x] T021 [CODE] [US-002] Implementar o formulário de criação da conta da primeira execução, em três passos, em web/src/features/setup/SetupForm.tsx — Refs: AC-009, US-002, FR-003, FR-005, NFR-002, AC-010, AC-011, AC-012, AC-013, FR-001, FR-002, NFR-001 — Depends: T009, T010, T011, T012, T013, T019
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T009, T010, T011, T012, T013, T019, os contratos da seção 10 e as regras de segurança do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Implementar o formulário de criação da conta da primeira execução, em três passos, em web/src/features/setup/SetupForm.tsx.
  - [x] **VERIFY**: `bun test web/tests/setup.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1440 e 390 px, claro e escuro, nos estados vazio, PIN digitado, PIN errado, trava e erro de validação; resultado em `~/.cache/sv-0037/after/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos no comentário desta tarefa e nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a forma de entrar.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-009","US-002","FR-003","FR-005","NFR-002","AC-010","AC-011","AC-012","AC-013","FR-001","FR-002","NFR-001"],"files":["web/src/features/setup/SetupForm.tsx","web/src/lib/api.ts"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":0}]} -->

#### Fase de interface

- [x] T022 [DOC] Escrever o ViewSpec viewspec/0017-web-auth-screens/VIEWSPEC.md, os aprendizados de VIEWSPEC.md e as entradas de INTERFACE.md — Refs: US-001, US-002, FR-001, FR-007 — Depends: T018, T019
  - [x] **PREP**: Confirmar o RED das tarefas T018, T019, os contratos da seção 10 e as regras de segurança do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Escrever o ViewSpec viewspec/0017-web-auth-screens/VIEWSPEC.md, os aprendizados de VIEWSPEC.md e as entradas de INTERFACE.md.
  - [x] **VERIFY**: `npx markdownlint-cli2 viewspec/0017-web-auth-screens/VIEWSPEC.md VIEWSPEC.md INTERFACE.md web/src/features/auth/photos/CREDITS.md` com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve especificação e documentação, sem mudar tela renderizada.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos no comentário desta tarefa e nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a forma de entrar.
  <!-- specsfy:evidence {"task":"T022","refs":["US-001","US-002","FR-001","FR-007"],"files":["viewspec/0017-web-auth-screens/VIEWSPEC.md","VIEWSPEC.md","INTERFACE.md"],"commands":[{"run":"npx markdownlint-cli2 viewspec/0017-web-auth-screens/VIEWSPEC.md VIEWSPEC.md INTERFACE.md web/src/features/auth/photos/CREDITS.md","exit":0}]} -->

#### Fase final — Qualidade

- [x] T023 [TEST] Levar o PIN ao serviço falso, à pré-visualização e às jornadas em web/tests/harness.tsx, web/dev/preview.ts, web/e2e/harness.ts e web/e2e/first-run.e2e.ts — Refs: AC-002, AC-003, US-001, US-002, FR-001, FR-002, FR-004, FR-005, FR-007, NFR-001, NFR-003 — Depends: T020, T021
  - [x] **PREP**: Confirmar o RED das tarefas T020, T021, os contratos da seção 10 e as regras de segurança do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Levar o PIN ao serviço falso, à pré-visualização e às jornadas em web/tests/harness.tsx, web/dev/preview.ts, web/e2e/harness.ts e web/e2e/first-run.e2e.ts.
  - [x] **VERIFY**: `bun run web/e2e/run.ts first-run` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1440 e 390 px, claro e escuro, nos estados vazio, PIN digitado, PIN errado, trava e erro de validação; resultado em `~/.cache/sv-0037/after/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos no comentário desta tarefa e nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a forma de entrar.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-002","AC-003","US-001","US-002","FR-001","FR-002","FR-004","FR-005","FR-007","NFR-001","NFR-003"],"files":["web/tests/harness.tsx","web/tests/secrets.test.tsx","web/dev/preview.ts","web/e2e/harness.ts","web/e2e/first-run.e2e.ts"],"commands":[{"run":"bun run web/e2e/run.ts first-run","exit":0}]} -->

- [x] T024 [TEST] Executar regressão, sloplint, revisão de acabamento e capturas em .hallmark/compare.html — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003 — Depends: T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Confirmar o RED das tarefas T017, T018, T019, T020, T021, T022, T023, os contratos da seção 10 e as regras de segurança do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Executar regressão, sloplint, revisão de acabamento e capturas em .hallmark/compare.html.
  - [x] **VERIFY**: `bunx tsc --noEmit -p web`, `bun test web/tests`, `bun test` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1440 e 390 px, claro e escuro, nos estados vazio, PIN digitado, PIN errado, trava e erro de validação; resultado em `~/.cache/sv-0037/after/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos no comentário desta tarefa e nas seções 11 a 13.
  - [x] **IMPROVE**: Oito achados da revisão de acabamento: seis corrigidos, dois respondidos no carimbo de `app.css`.
  <!-- specsfy:evidence {"task":"T024","refs":["US-001","US-002","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","NFR-003"],"files":[".hallmark/compare.html",".hallmark/log.json","web/src/styles/app.css","web/src/features/auth/useSession.ts","web/src/i18n/web-messages.ts","web/src/lib/validate.ts"],"commands":[{"run":"bunx tsc --noEmit -p web","exit":0},{"run":"bun test web/tests","exit":0},{"run":"bun test","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T016 → T017 → T018 e T019 → T020 e T021 → T022 e T023 → T024.
- Tarefas paralelas: T001 a T016 (arquivos de teste); T020 e T021 (arquivos distintos).
- Estratégia de MVP: US-001 com FR-003 e FR-004 entrega a entrada pelo PIN; US-002 completa a primeira execução.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Servidor do PIN da spec 0039 (`shared/service/auth/`), no worktree durante a entrega.

#### Riscos

- Mudança do contrato da 0039 depois desta entrega → os testes de componente e a jornada `first-run` falham no primeiro desvio.
- Foto sem assunto sob o véu → revisão de acabamento; uma foto saiu por isso.

#### Suposições

- As janelas de espera sem `Retry-After` são 60 s (429) e 900 s (423), as da spec 0039.

### 17. Decisões

- **DEC-001**: O PIN da entrada vem da spec 0039 — mensagem do orquestrador de 06/12/2026; esta spec desenha as telas e consome o contrato, o servidor fica na 0039.
- **DEC-002**: Um único `<input>` transparente sobre seis caixas `aria-hidden` — o leitor de tela encontra um campo, o gerenciador de senhas preenche e colar funciona; seis inputs separados quebrariam os três.
- **DEC-003**: Fotos embutidas no binário como WebP de 1600 px — a CSP `img-src 'self' data:` fica como está e nada carrega de fora; o custo é cerca de 440 KB no executável.
- **DEC-004**: Crédito da foto em texto, sem link — o bundle não leva endereço externo (`shared/tests/web-build.test.ts`); perfil, página e licença ficam em `CREDITS.md` e `INTERFACE.md`.
- **DEC-005**: Véu escuro nos dois temas, com tokens `veil-*` próprios — o texto do painel fica em AA sobre qualquer foto; é a única exceção a superfícies planas, registrada no `VIEWSPEC.md`.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun test`, `bunx tsc --noEmit -p web` sem erro desta spec, jornada `first-run`).
- [x] Sloplint da Hallmark limpo (0 FAIL, 0 REFLEX) e `.hallmark/compare.html` entregue.
- [x] `INTERFACE.md`, `VIEWSPEC.md` e o ViewSpec da tela atualizados.
