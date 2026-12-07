# Especificação integrada: Telas de entrada compactas com shadcn/ui

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0040 |
| Slug | 0040-web-auth-compact |
| Status | Complete |
| Effort | 4 |
| Effort updated at | 2026-12-07 |
| Effort rationale | Ajuste de duas telas existentes dentro do sistema do projeto: escala menor, painel mais estreito, cores, tipografia, diagramação e estados do formulário, com a adoção das primitives oficiais do shadcn/ui (input-otp, label, input, switch, button, card, alert) e composições gratuitas do ReUI, sem mudar API, contrato nem servidor. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, ux, accessibility), ui-components (components) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, telas web `/login` e `/setup` |
| Atualizada em | 2026-12-07 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As telas de entrada da spec 0037 ficaram grandes demais. O Luiz abriu a
primeira execução (`/setup`) no navegador de um notebook e escreveu: "tem que
melhorar muito, a tela ta muito grande, tem como melhorar que eu sei". Em
1366 × 768 a página mede 907 px e o botão "Criar conta" fica 91 px abaixo da
dobra; em 1280 × 720, 139 px abaixo; em 390 × 844 a primeira execução mede
989 px. As caixas do PIN têm 56 px, os textos de ajuda quebram em duas linhas,
os passos ficam separados por 24 px mais o título de cada um, e o painel da
marca ocupa 45% da largura. Durante o trabalho, o Luiz acrescentou "melhorar
cores, tipografia, diagramação, formulário" e, em seguida, "usar shadcn,
tailwind, react, reui".

#### Resultado desejado

- `/setup` e `/login` cabem sem rolagem em 1280 × 720, 1366 × 768 e
  1440 × 900, com o botão principal visível e pelo menos 24 px livres abaixo
  dele.
- Em 1920 × 1080 o formulário fica centrado na vertical, com largura máxima
  de 400 px; nada cresce com a tela.
- Em 390 × 844, `/login` sem rolagem e `/setup` com no máximo 1,3 telas.
- Escala de painel técnico: título de 22 a 24 px, caixas do PIN de 40 a 44 px,
  campos de 40 px, 16 a 20 px entre os passos, ajuda curta numa linha de 14 px,
  permissões em linhas compactas com o switch à direita.
- Painel da marca com cerca de 40% da largura, com logo, frase curta, bloco do
  terminal e crédito da foto.
- Cores, tipografia, diagramação e formulário refinados dentro da marca real
  (tokens de `web/src/styles/app.css`), sem tema novo.
- Primitives oficiais do shadcn/ui com `web/components.json`, `input-otp` no
  PIN e as composições gratuitas do ReUI como base da estrutura.

#### Métricas de sucesso

- `document.documentElement.scrollHeight <= innerHeight` em `/setup` e
  `/login` nas três janelas de notebook, medido com Playwright.
- Distância do fim do botão principal ao fim da janela de pelo menos 24 px
  nessas janelas.
- Em 390 × 844, `/setup` com `scrollHeight` de até 1097 px (1,3 × 844).
- Sloplint da Hallmark com 0 FAIL nas duas telas.
- Bundle abaixo de 400 KB com gzip e sem endereço externo
  (`shared/tests/web-build.test.ts`).

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Medidas atuais das telas → pré-visualização da web
  (`web/dev/preview.ts`) nas portas 7611 e 7612 com Playwright, dark e light:
  `/setup` com 907 px em 1280, 1366 e 1440 de largura, botão em 859 px; 989 px
  em 390 × 844; caixas do PIN de 55 × 56 px; painel de 582 a 873 px.
- **R-002**: Como adotar o shadcn/ui sob a CSP `style-src 'self'` (DEC-010 da
  spec 0033)? → `bunx shadcn@latest view input-otp switch label` devolveu o
  código oficial do estilo `new-york-v4`: `switch` e `label` usam o pacote
  `radix-ui`, que escreve estilo só pelo CSSOM (permitido). O `input-otp` 1.5.0
  cria um `<style id="input-otp-style">` no `head`, recusado pela CSP, mas pula
  a criação quando já existe um elemento com esse id; as regras dele vão para
  `app.css`.
- **R-003**: Quais composições do ReUI servem? → o registro público
  `https://reui.io/r/registry.json` (2038 itens) traz blocos `auth-*` só com
  licença paga (a API pede chave); os gratuitos que servem são `c-card-12`
  (cartão de entrada com campo e botão), `c-field-6` (campo com OTP) e
  `c-field-10` (linhas de permissão com rótulo, descrição e switch à direita).

#### Fontes e contexto consultados

- Captura `specs/inbox/processed/2026-12-06-222000-telas-de-entrada-compactas.md` e o
  brief do orquestrador com os dois acréscimos do Luiz.
- `web/src/features/auth/`, `web/src/features/setup/`,
  `web/src/components/auth/`, `web/src/components/ui/`,
  `web/src/styles/app.css`, `web/src/i18n/web-messages.ts`.
- Spec 0037 e o ViewSpec `viewspec/0017-web-auth-screens/VIEWSPEC.md`.
- `INTERFACE.md`, `DESIGNSYSTEM.MD`, `VIEWSPEC.md`.

#### Documentação consultada

- Registro do shadcn/ui (`bunx shadcn@latest view`), consultado em
  06/12/2026: `input-otp`, `switch`, `label`, `input`, `button`, `card`,
  `alert`, `field`.
- Registro do ReUI (`https://reui.io/r/<item>.json`), consultado em
  06/12/2026: `c-card-12`, `c-field-6`, `c-field-10`.
- Código do `input-otp` 1.5.0 em `node_modules/input-otp/dist/index.mjs`.
- Skill Hallmark (ajuste dentro do sistema do projeto, Floor e sloplint).

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo: as medidas antes e depois ficam no relatório do
  orquestrador e nas seções 11 a 13.

#### Dúvidas respondidas

- Metas de tamanho, escala e o que manter: brief do orquestrador de
  06/12/2026.
- Quatro frentes (cores, tipografia, diagramação, formulário): primeiro
  acréscimo do Luiz.
- shadcn/ui oficial com `components.json`, `input-otp` no PIN e ReUI:
  segundo acréscimo do Luiz; `package.json` e `bun.lock` liberados só para
  essas dependências.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Telas `/login` e `/setup`: `AuthLayout`, `BrandPanel`, `PinInput`,
  `LoginForm`, `SetupForm`.
- Primitives shadcn/ui em `web/src/components/ui/`: `input-otp`, `label`,
  `input`, `switch`, `button`, `card`, `alert`, e `web/components.json`.
- O consumidor `AccessToggles` das Configurações, ajustado ao `Switch` novo.
- Estilos das telas de entrada em `web/src/styles/app.css` e os textos delas
  em `web/src/i18n/web-messages.ts`.
- Testes de componente das duas telas, das Configurações e a medição na
  jornada `first-run`.

#### Fora de escopo

- API, contrato do PIN (spec 0039), servidor, migrations.
- Outras telas da web, a casca e os módulos.
- `CHANGELOG.md`, `version.json`, `ebook/`.

#### Atores

- **Administrador da máquina**: cria o PIN na primeira execução e entra com
  ele, muitas vezes de um notebook.
- **Visitante sem acesso**: chega à tela de entrada e não pode ver dado do
  servidor.

### 4. Princípios e restrições do projeto

- **PR-001**: Antes da entrada, só a marca e textos fixos: sem código real,
  hostname, edição ou versão.
- **PR-002**: A CSP fica como está; nenhum estilo injetado, nenhuma URL externa
  no bundle.
- **PR-003**: Ajuste dentro do sistema do projeto: tokens de `app.css`, sem
  tema novo, Floor da Hallmark.
- **PR-004**: Tudo para em `prefers-reduced-motion`; foco visível; textos em
  pt-BR e inglês.

### 5. Histórias de usuário

#### US-001 — Entrar com o PIN numa tela que cabe na janela (P1)

Como administrador da máquina, quero entrar com o PIN numa tela compacta que
cabe inteira na janela do notebook, para digitar e entrar sem rolar nem
procurar o botão.

**Por que P1**: é a porta de toda sessão da web.
**Teste independente**: `bun test web/tests/login.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, FR-005

#### US-002 — Criar o acesso na primeira execução sem rolar (P1)

Como administrador da máquina, quero ver os três passos da primeira execução
e o botão "Criar conta" na mesma tela, para criar o acesso sem perder o
contexto.

**Por que P1**: foi a tela que o Luiz abriu e achou grande demais.
**Teste independente**: `bun test web/tests/setup.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003, FR-005

### 6. Cenários BDD de aceite

#### AC-001 — A entrada compacta mostra o PIN em seis caixas e o botão

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-001
Feature: Entrada compacta

  Scenario: Abrir a entrada sem sessão
    Given o serviço tem conta e o navegador não tem sessão
    When a pessoa abre "/login"
    Then a coluna do formulário tem largura máxima de 25rem e fica centrada na vertical
    And o título "Entrar" usa a escala de 22 a 24 px
    And o PIN aparece em seis caixas quadradas do input-otp que ocupam a largura do campo, de 40 a 52 px cada, com espaço igual entre elas
    And o botão "Entrar" tem 40 px de altura
```

#### AC-002 — A primeira execução compacta mostra os três passos e o botão

**Cobre**: US-002, FR-001, FR-003, NFR-001

```gherkin
@US-002 @FR-001 @FR-003 @NFR-001 @AC-002
Feature: Primeira execução compacta

  Scenario: Abrir a primeira execução
    Given o serviço não tem conta
    When a pessoa abre "/setup"
    Then os três passos aparecem com numeração discreta de 20 px
    And o campo do código tem 40 px de altura e a ajuda cabe numa linha
    And os passos ficam a 16 px um do outro
    And o botão "Criar conta" segue os passos
```

#### AC-003 — As telas cabem nas janelas medidas

**Cobre**: US-001, US-002, FR-001, NFR-001

```gherkin
@US-001 @US-002 @FR-001 @NFR-001 @AC-003
Feature: Medidas das telas de entrada

  Scenario Outline: Abrir as telas em cada janela
    Given uma janela de <largura> por <altura>
    When a pessoa abre "/setup" e depois "/login"
    Then scrollHeight não passa da altura da janela
    And o botão principal termina a pelo menos 24 px do fim da janela

    Examples:
      | largura | altura |
      | 1280    | 720    |
      | 1366    | 768    |
      | 1440    | 900    |

  Scenario: Celular
    Given uma janela de 390 por 844
    Then "/login" não rola e "/setup" mede até 1097 px
```

#### AC-004 — O PIN do input-otp mantém o contrato

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-004
Feature: PIN no input-otp

  Scenario: Digitar e colar o PIN
    Given a tela "/login"
    Then existe um único campo rotulado "PIN de 6 dígitos" com inputmode "numeric", pattern "[0-9]*" e autocomplete "current-password"
    And as seis caixas ficam fora da árvore de acessibilidade
    When a pessoa cola "482 91-5"
    Then as seis caixas ficam cheias e o formulário se envia com o PIN "482915"
```

#### AC-005 — Permissões em linhas compactas com o switch do shadcn/ui

**Cobre**: US-002, FR-002, FR-003

```gherkin
@US-002 @FR-002 @FR-003 @AC-005
Feature: Linhas de permissão

  Scenario: Ligar a API na primeira execução
    Given a tela "/setup"
    Then cada permissão é uma linha com rótulo e descrição curta à esquerda e o switch à direita
    And o switch tem role "switch" e aria-checked "false"
    When a pessoa liga "Habilitar a API" e cria a conta
    Then o envio leva apiEnabled true e dockerEnabled false
```

#### AC-006 — Estados do formulário junto do campo e no botão

**Cobre**: US-001, US-002, FR-003, FR-005

```gherkin
@US-001 @US-002 @FR-003 @FR-005 @AC-006
Feature: Estados do formulário

  Scenario: Erro e envio
    Given a tela "/setup" com o código vazio
    When a pessoa envia
    Then a mensagem de erro aparece logo abaixo do campo do código, ligada por aria-describedby, e o campo recebe o foco
    When a entrada envia um PIN completo
    Then o botão mostra um indicador de carregamento, fica aria-busy e desabilitado até a resposta
```

#### AC-007 — O painel da marca fica enxuto e não mostra nada do servidor

**Cobre**: US-001, FR-004, NFR-002

```gherkin
@US-001 @FR-004 @NFR-002 @AC-007
Feature: Painel da marca enxuto

  Scenario: Abrir a entrada
    Given a tela "/login" em 1366 por 768
    Then o painel ocupa 2 de 5 frações da largura
    And mostra só o logo com o nome, uma frase curta, o bloco do terminal e o crédito da foto
    And a página não mostra hostname, edição, versão nem código real
```

#### AC-008 — O acento fica só na ação principal e no foco

**Cobre**: US-002, FR-003, FR-005

```gherkin
@US-002 @FR-003 @FR-005 @AC-008
Feature: Hierarquia de cor

  Scenario: Passo válido
    Given a tela "/setup"
    When o código fica válido
    Then o número do passo 1 vira um check em cor de texto, sem fundo de acento
    And o único elemento com fundo de acento é o botão "Criar conta"
```

#### AC-009 — Textos curtos nos dois idiomas e nos dois temas

**Cobre**: US-002, FR-001, FR-004, FR-005, NFR-002

```gherkin
@US-002 @FR-001 @FR-004 @FR-005 @NFR-002 @AC-009
Feature: Textos e temas

  Scenario: Inglês e tema claro
    Given o idioma inglês e o tema claro
    When a pessoa abre "/setup"
    Then a introdução e as ajudas têm até 52 caracteres
    And o painel mantém o véu escuro e o formulário segue o tema
```

#### AC-010 — As Configurações seguem com o switch novo

**Cobre**: FR-002, NFR-002

```gherkin
@FR-002 @NFR-002 @AC-010
Feature: Consumidor do switch

  Scenario: Desligar a API nas Configurações
    Given a sessão aberta e a API ligada
    When a pessoa desliga o switch "API" e confirma
    Then o switch fica com aria-checked "false" e a rota de configurações recebe a mudança
```

#### AC-011 — O input-otp não injeta estilo e o bundle segue sem endereço externo

**Cobre**: FR-002, FR-004, NFR-002

```gherkin
@FR-002 @FR-004 @NFR-002 @AC-011
Feature: CSP e bundle

  Scenario: Montar o PIN
    Given a tela "/login"
    When o campo do PIN é montado
    Then nenhum elemento <style> é criado no documento
    And o marcador "input-otp-style" existe e não é uma folha de estilo
    And as regras do input-otp vêm de app.css
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `AuthLayout` deve usar, a partir de 60rem, a grade 2fr/3fr (painel com cerca de 40%) e uma coluna de formulário de até 25rem, centrada na horizontal e na vertical; abaixo de 60rem, o painel vira uma faixa curta no alto. A escala das telas de entrada é: título `text-2xl` (22,8 px), introdução e ajuda de 14 px numa linha, campos e botão de 40 px, caixas do PIN quadradas que dividem a largura do campo, de 40 a 52 px cada e com espaço igual entre elas, 16 px entre os passos.
- **FR-002**: As telas de entrada devem usar as primitives oficiais do shadcn/ui, registradas em `web/components.json` e escritas em `web/src/components/ui/`: `input-otp` (PIN), `label`, `input`, `switch` (Radix), `button` (com `asChild`), `card` e `alert`, adaptadas aos tokens do projeto; a estrutura segue as composições gratuitas do ReUI `c-card-12`, `c-field-6` e `c-field-10`. Consumidores de uma peça trocada mantêm o comportamento.
- **FR-003**: O formulário deve ter estados desenhados em todos os controles: repouso, hover, foco visível, erro (borda e mensagem logo abaixo do campo, ligada por `aria-describedby`), desabilitado e carregando (indicador no botão, `aria-busy`); permissões em linhas compactas (rótulo e descrição à esquerda, switch à direita); numeração dos passos discreta, de 20 px.
- **FR-004**: `BrandPanel` deve mostrar só o logo com o nome, uma frase curta, o bloco do terminal e o crédito da foto, sem nada do servidor, no painel de 2 frações.
- **FR-005**: As cores devem seguir a hierarquia: fundo `paper`, superfície do cartão `paper-2` com borda `rule`, texto secundário `ink-2` com contraste AA nos dois temas, acento só no botão principal e no foco; o passo concluído mostra um check em cor de texto, sem fundo de acento.

#### Não funcionais

- **NFR-001**: `/setup` e `/login` sem rolagem e com 24 px livres abaixo do botão em 1280 × 720, 1366 × 768 e 1440 × 900; em 1920 × 1080, formulário de até 400 px centrado; em 390 × 844, `/login` sem rolagem e `/setup` com até 1097 px. **Verificação**: medição Playwright na jornada `first-run` e casos de estrutura em `web/tests/login.test.tsx` e `web/tests/setup.test.tsx`.
- **NFR-002**: Segurança e acessibilidade preservadas: um só campo de PIN rotulado, foco visível, `prefers-reduced-motion`, AA nos dois temas, nada do servidor antes da entrada, CSP sem mudança e nenhum estilo injetado, bundle abaixo de 400 KB sem URL externa. **Verificação**: `web/tests/login.test.tsx`, `web/tests/setup.test.tsx`, `web/tests/settings.test.tsx` e `shared/tests/web-build.test.ts`.

#### Erros e casos-limite

- PIN colado com espaços ou traços → só os dígitos, até seis, pelo `pasteTransformer`.
- Janela mais baixa que 720 px → a página rola, sem cortar nada.
- Mensagem de erro longa → quebra em duas linhas sem mover o botão para fora em 1366 × 768.
- Conexão `http://` fora de `localhost` e do Tailscale → o aviso de conexão sem cifra aparece como `Alert` compacto acima do formulário.
- Navegador com o gerenciador de senhas → o `input-otp` mantém `autocomplete` e o preenchimento.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, ux, accessibility | telas web `/login` e `/setup` | specify, implement |
| ui-components | components | primitives shadcn/ui e composições ReUI | tasks, implement |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado. As skills `specsfy-specialist-*` não
estão instaladas neste repositório; o desenho segue a Hallmark e as skills
`designfy-*`.

#### Contexto existente

- Web React 19 com Tailwind 4 servida pelo binário (spec 0033); primitives
  escritas à mão no formato do shadcn/ui em `web/src/components/ui/`; textos
  em `web/src/i18n/web-messages.ts`; testes de componente com happy-dom em
  `web/tests/harness.tsx`; jornadas Playwright em `web/e2e/`.

#### Arquitetura e módulos

- `web/components.json` (novo): estilo `new-york`, Tailwind 4, CSS em
  `src/styles/app.css`, aliases para `src/components` e `src/lib`.
- `web/src/components/ui/`: `input-otp.tsx`, `label.tsx`, `input.tsx`,
  `card.tsx`, `alert.tsx` (novos, código oficial adaptado aos tokens);
  `switch.tsx` e `button.tsx` trocados pelo código oficial; `field.tsx`
  passa a usar `Label` e `Input` oficiais.
- `web/src/components/auth/PinInput.tsx` sobre `InputOTP`;
  `web/src/components/auth/BrandPanel.tsx` enxuto.
- `web/src/features/auth/AuthLayout.tsx` com a grade 2fr/3fr e o `Card`;
  `LoginForm.tsx` e `web/src/features/setup/SetupForm.tsx` com os estados.
- `web/src/features/settings/AccessToggles.tsx` com `SwitchRow`.

#### Migrations

- Não aplicável: a spec não muda banco.

#### Models

- Não aplicável.

#### Controllers e casos de uso

- Não aplicável: nenhuma rota muda.

#### Views e experiência

- Ver seção 10 e `viewspec/0017-web-auth-screens/VIEWSPEC.md`.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável.

#### Estrutura de arquivos

```text
web/components.json
web/src/components/ui/{input-otp,label,input,card,alert,switch,button,field}.tsx
web/src/components/auth/{BrandPanel,PinInput}.tsx
web/src/features/auth/{AuthLayout,LoginForm,LoginPage}.tsx
web/src/features/setup/SetupForm.tsx
web/src/features/settings/AccessToggles.tsx
web/src/styles/app.css, web/src/i18n/web-messages.ts
web/tests/{login,setup,settings,secrets}.test.tsx, web/e2e/first-run.e2e.ts
package.json, bun.lock
```

### 9. Modelo de dados

#### Entidades

- Não aplicável: nenhuma entidade persistida muda nesta spec.

#### Estados e transições

- Entrada: pronta → enviando → (sessão | erro | espera | trava) → pronta,
  igual à spec 0037.

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim, `/login` e `/setup`. ViewSpec em
  [`viewspec/0017-web-auth-screens/VIEWSPEC.md`](../../../viewspec/0017-web-auth-screens/VIEWSPEC.md).

#### Stack e convenções de interface

- React 19, Tailwind 4 com tokens em `web/src/styles/app.css`, primitives
  oficiais do shadcn/ui (`web/components.json`) sobre `radix-ui` e
  `input-otp`, composições gratuitas do ReUI, ícones do `lucide-react`. Não é
  Laravel; Octane não se aplica.

#### Telas e responsabilidades

| Tela | Rota | Tarefa principal |
| --- | --- | --- |
| Entrar | `/login` | Digitar o PIN e voltar à rota pedida |
| Primeira execução | `/setup` | Criar o PIN com o código do terminal e escolher as permissões |

#### Fluxo de informação e navegação

- Sem conta, toda rota leva a `/setup`; criada a conta, o Painel abre. Sem
  sessão, toda rota leva a `/login?next=<rota>`; o PIN certo abre a rota.
  Não há `Breadcrumb`: as duas telas ficam fora da casca.

#### Menus e navegação principal

- Não há menu porque as duas telas ficam fora da casca da web: antes da
  entrada não existem itens nem destinos de menu, e o painel não tem links.
  O único destino é a rota de `next` (ou o Painel), aberta depois do PIN certo.

#### Formulários e ações

- Entrada: campo PIN (input-otp, seis caixas) e botão "Entrar"; envio sozinho
  no sexto dígito; espera e trava com contagem.
- Primeira execução: código (40 px), PIN e confirmação (input-otp), duas
  linhas de permissão com switch e "Criar conta"; erro logo abaixo de cada
  campo; padrão: página.

#### Composição e disposição

- A partir de 60rem: grade 2fr/3fr; à esquerda o painel da marca na altura da
  janela; à direita a coluna de até 25rem, centrada, com o título, a
  introdução e o formulário num `Card` (borda `rule`, fundo `paper-2`,
  padding de 24 px). Abaixo de 60rem: faixa da marca no alto e o formulário
  sem cartão, em largura total com 16 px de margem.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Entrar e Primeira execução | AuthLayout | Grade 2fr/3fr e coluna do formulário no cartão | `web/src/features/auth/AuthLayout.tsx` | Card, Alert | shadcn/ui, composição ReUI `c-card-12` | Existente, ajustado |
| Entrar e Primeira execução | BrandPanel | Marca, frase, terminal, foto e crédito | `web/src/components/auth/BrandPanel.tsx` | BrandPanel | próprio | Existente, enxuto |
| Entrar e Primeira execução | PinInput | PIN em seis caixas | `web/src/components/auth/PinInput.tsx` | InputOTP, InputOTPGroup, InputOTPSlot | shadcn/ui, composição ReUI `c-field-6` | Existente, refeito sobre input-otp |
| Entrar | LoginForm | Envio, erro, espera e trava | `web/src/features/auth/LoginForm.tsx` | Button, PinInput | shadcn/ui e próprio | Existente, ajustado |
| Primeira execução | SetupForm | Três passos e envio | `web/src/features/setup/SetupForm.tsx` | Field, Input, SwitchRow, Button, PinInput | shadcn/ui, composição ReUI `c-field-10` | Existente, ajustado |
| Configurações | AccessToggles | Liga e desliga API e Docker | `web/src/features/settings/AccessToggles.tsx` | SwitchRow | shadcn/ui | Consumidor ajustado ao switch novo |

#### Estados e acessibilidade

- Vazio, enviando, PIN errado, espera, trava, erro por campo, PIN fraco,
  conta já criada e sucesso; detalhes no ViewSpec.
- Um só campo de PIN para o leitor de tela; mensagens em `role="alert"`;
  contagem `aria-hidden`; foco no campo inválido; `focus-visible` imediato em
  todo controle; alvo de 44 px no toque dos switches.

#### Contrato CRUD

- **Operações**: criar
- As telas incluídas compartilham o mesmo `AuthLayout` reutilizável, no lugar do `PageHeader`, porque ficam fora da casca.
- **criar**: formulário de três passos da primeira execução em `/setup`, que cria o único acesso — Tarefa: T015

#### Revisão visual durante o desenvolvimento

- Capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e
  escuro, pela pré-visualização (porta acima de 7600), antes e depois,
  conferindo bordas, espaçamentos, margens, padding e tipografia; medição de
  `scrollHeight` e da folga do botão; sloplint `--scope app`.

#### APIs expostas

- Nenhuma nova. Consome `GET /api/v1/auth/session`, `POST /api/v1/auth/login
  { pin }` e `POST /api/v1/setup { setupCode, pin, apiEnabled, dockerEnabled }`
  sem mudança.

#### APIs externas utilizadas

- Nenhuma em tempo de execução. O código do shadcn/ui e do ReUI foi lido uma
  vez dos registros e escrito no repositório.

#### Documentação das APIs consultadas

- Registros do shadcn/ui e do ReUI, lidos em 06/12/2026 (R-002 e R-003).

#### Eventos e outros contratos

- Não aplicável.

### 11. Estratégia TDD

- **Unidade**: classes de escala e estrutura das primitives e das telas.
- **Integração/contrato**: telas React contra o serviço falso de
  `web/tests/harness.tsx`.
- **BDD/aceite**: os cenários AC-001 a AC-011 orientam os casos; o Gherkin
  não é executado.
- **Runner TDD**: `bun test`, o runner do projeto.
- **E2E**: medição Playwright de `scrollHeight` e da folga do botão na
  jornada `first-run` (`bun run web/e2e/run.ts first-run`), com serviço real
  numa porta acima de 7600 e `HOME` temporário.
- **Verificação manual**: capturas antes e depois revisadas, porque o
  julgamento visual não é automático.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-001, AC-001 | AC-001 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-001` | 2026-12-06, `bun test web/tests/login.test.tsx`: falhou por título `text-3xl` no lugar de `text-2xl` e coluna sem `data-auth-column` (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| US-002, FR-001, FR-003, NFR-001, AC-002 | AC-002 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-002` | 2026-12-06, `bun test web/tests/setup.test.tsx`: falhou porque a lista era `flex flex-col` com linha entre passos e o número tinha 32 px (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| US-001, US-002, FR-001, NFR-001, AC-003 | AC-003 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-003` e medição em `web/e2e/first-run.e2e.ts` | 2026-12-06, `bun test web/tests/login.test.tsx`: falhou pela grade `5fr/6fr` e por `lg:py-12` no `main` (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass; jornada `first-run` 12 pass com as medições de `/setup` e `/login` | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| US-001, FR-002, NFR-002, AC-004 | AC-004 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-004` | 2026-12-06, `bun test web/tests/login.test.tsx`: falhou sem `data-input-otp` no campo de PIN (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| US-002, FR-002, FR-003, AC-005 | AC-005 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-005` | 2026-12-06, `bun test web/tests/setup.test.tsx`: falhou sem `data-slot="switch-row"`; o switch era checkbox nativo (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| US-001, US-002, FR-003, FR-005, AC-006 | AC-006 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-006` | 2026-12-06, `bun test web/tests/setup.test.tsx`: falhou sem `[data-slot="spinner"]` no botão ocupado (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| US-001, FR-004, NFR-002, AC-007 | AC-007 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-007` | 2026-12-06, `bun test web/tests/login.test.tsx`: falhou sem `[data-brand-lead]` e com a legenda `figcaption` no painel (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| US-002, FR-003, FR-005, AC-008 | AC-008 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-008` | 2026-12-06, `bun test web/tests/setup.test.tsx`: falhou porque o passo válido usava `bg-accent` (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| US-002, FR-001, FR-004, FR-005, NFR-002, AC-009 | AC-009 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-009` | 2026-12-06, `bun test web/tests/setup.test.tsx`: falhou com ajuda de 64 caracteres e frase do painel de 85 (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| FR-002, NFR-002, AC-010 | AC-010 na seção 6 | caso em `web/tests/settings.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-010` | 2026-12-06, `bun test web/tests/settings.test.tsx`: falhou porque o switch não tinha `data-slot="switch"` (checkbox nativo) (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |
| FR-002, FR-004, NFR-002, AC-011 | AC-011 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: SPEC-0040 AC-011` | 2026-12-06, `bun test web/tests/login.test.tsx`: falhou sem o marcador `input-otp-style` e sem as regras em `app.css` (RED total: 11 fail, 33 pass) | 2026-12-06, `bun test web/tests` 114 pass, 0 fail | `bun run validate` 1186 pass, 0 fail; `bun run web/e2e/run.ts` 98 pass |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-003, AC-004, AC-006, AC-007 | Integração | `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` | Passed (2026-12-06) |
| US-002 | AC-002, AC-003, AC-005, AC-006, AC-008, AC-009 | Integração | `bun test web/tests/setup.test.tsx` | Passed (2026-12-06) |
| FR-001 | AC-001, AC-002, AC-003, AC-009 | Integração e E2E | `bun test web/tests`, `bun run web/e2e/run.ts first-run` | Passed (2026-12-06) |
| FR-002 | AC-001, AC-004, AC-005, AC-010, AC-011 | Integração | `bun test web/tests` | Passed (2026-12-06) |
| FR-003 | AC-002, AC-005, AC-006, AC-008 | Integração | `bun test web/tests/setup.test.tsx` | Passed (2026-12-06) |
| FR-004 | AC-007, AC-009, AC-011 | Integração | `bun test web/tests` | Passed (2026-12-06) |
| FR-005 | AC-006, AC-008, AC-009 | Integração | `bun test web/tests/setup.test.tsx` | Passed (2026-12-06) |
| NFR-001 | AC-001, AC-002, AC-003 | Integração e E2E | `bun test web/tests`, `bun run web/e2e/run.ts first-run` | Passed (2026-12-06) |
| NFR-002 | AC-004, AC-007, AC-009, AC-010, AC-011 | Integração | `bun test web/tests shared/tests/web-build.test.ts` | Passed (2026-12-06) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-06: `gate spec` sem erros nem avisos; `gate findings` sem pendência.
- **Comando**: `$SPECSFY gate spec 0040 --project . --allow-draft` e `$SPECSFY gate findings 0040 --project .`
- **Contagens**: US 2, FR 5, NFR 2, AC 11, DEC 5.
- **Achados**: nenhum aberto.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-06: 18 tarefas, 11 TDD com RED válido (11 fail por ausência do comportamento, 33 pass), 108 itens de checklist; `gate evidence` e `gate trace` sem erros.
- **Comando**: `$SPECSFY gate tasks 0040 --project .`, `$SPECSFY gate evidence 0040 --project .` e `$SPECSFY gate trace 0040 --project .`
- **Achados**: T016 tinha dois predecessores TDD; T002 entrou como terceiro (cobre a escala do FR-001). Nenhum aberto.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-06: `bun test web/tests` 114 pass; `bun run validate` 1186 pass, 9 skip, 0 fail, bundle web de 195,0 KB gzip; `bun run docs:coverage` 100%; jornadas `bun run web/e2e/run.ts` 98 pass (serviço real na porta 7624, HOME temporário), com as medições AC-003 de `/setup` e `/login`; sloplint da Hallmark 0 FAIL nas duas rotas (1 WARN conferido: o check do passo válido não é estado de sucesso de envio); `context monitor --check --acknowledge-project-no-change` com PROJECT.md reconhecido sem mudança.
- **Medidas** (Playwright, `scrollHeight` contra `innerHeight`, folga abaixo do botão): `/setup` 1280 x 720 sem rolagem e 72 px de folga (antes 907 px, botão fora da tela); 1366 x 768 sem rolagem e 96 px (antes 907 px); 1366 x 657 sem rolagem e 46 px; 1440 x 900 sem rolagem e 162 px; 1920 x 1080 coluna de 350 px centrada; 390 x 844 sem rolagem (antes 989 px). `/login` sem rolagem em todas. Título de 22,8 px, slots que ocupam a largura do campo (47 a 48 px na primeira execução, 52 px na entrada, espaço de 8 px), painel de 40%.
- **Comando**: `$SPECSFY gate spec|tasks|trace|acceptance|findings 0040 --project .`, `gate evidence 0040 --delivery` e `verify --spec 40`
- **Revisão do orquestrador (2026-12-06)**: as seis caixas não ocupavam a largura do campo. Os slots passaram a `flex-1`, `aspect-square`, `min-w-10` e `max-w-13` num grupo `w-full justify-between`; o caso AC-001 (0040) de `web/tests/login.test.tsx` falhou antes da mudança (`w-full` ausente) e passou depois; medidas refeitas com as caixas encostadas nas duas bordas do campo.
- **Achados**: o `--check` do monitor segue apontando `docs/` para o `specsfy-documentator`; por convenção do projeto `docs/` é o manual das edições (skill `setupvibe-docs`, cobertura de 100%) e não recebe a projeção, como na spec 0037. A `specsfy docs build` foi rodada, a projeção escrita em `docs/` foi desfeita e só `.specsfy/PACKAGES.md` ficou. Contraste conferido: `ink-2` 7,6:1 e 9,5:1, `error` 5,4:1 e 8,8:1, bordas de campo acima de 3:1 nos dois temas.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-001, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001, FR-002, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001","FR-002","NFR-001"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-002] Derivar do AC-002 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-002, US-002, FR-001, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-002, FR-001, FR-003, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-002","FR-001","FR-003","NFR-001"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-003, US-001, US-002, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, US-002, FR-001, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","US-002","FR-001","NFR-001"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-004, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-002","NFR-002"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-002] Derivar do AC-005 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-005, US-002, FR-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-002, FR-002, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-002","FR-002","FR-003"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-001] Derivar do AC-006 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-006, US-001, US-002, FR-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-001, US-002, FR-003, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-001","US-002","FR-003","FR-005"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-001] Derivar do AC-007 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-007, US-001, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-001, FR-004, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-001","FR-004","NFR-002"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-002] Derivar do AC-008 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-008, US-002, FR-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-002, FR-003, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-002","FR-003","FR-005"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-002] Derivar do AC-009 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-009, US-002, FR-001, FR-004, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-002, FR-001, FR-004, FR-005, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-002","FR-001","FR-004","FR-005","NFR-002"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] Derivar do AC-010 um caso `bun test` falhando em web/tests/settings.test.tsx — Refs: AC-010, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/settings.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","FR-002","NFR-002"],"files":["web/tests/settings.test.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] Derivar do AC-011 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-011, FR-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, FR-002, FR-004, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: SPEC-0040 AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar o arquivo antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","FR-002","FR-004","NFR-002"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

#### Fase 2 — Primitives shadcn/ui (FR-002)

- [x] T012 [CODE] Adotar o shadcn/ui com web/components.json e as primitives oficiais em web/src/components/ui/ (input-otp, label, input, switch, button, card, alert), ajustando field.tsx e o consumidor web/src/features/settings/AccessToggles.tsx — Refs: AC-004, AC-005, AC-010, AC-011, FR-002, NFR-002 — Depends: T004, T005, T010, T011
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T004, T005, T010, T011, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Adotar o shadcn/ui com web/components.json e as primitives oficiais em web/src/components/ui/ (input-otp, label, input, switch, button, card, alert), ajustando field.tsx e o consumidor web/src/features/settings/AccessToggles.tsx.
  - [x] **VERIFY**: `bun test web/tests/settings.test.tsx web/tests/secrets.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro de campo, enviando e trava; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0040/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a escala e as primitives das telas de entrada.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-004","AC-005","AC-010","AC-011","FR-002","NFR-002"],"files":["web/components.json","web/src/components/ui/input-otp.tsx","web/src/components/ui/label.tsx","web/src/components/ui/input.tsx","web/src/components/ui/switch.tsx","web/src/components/ui/button.tsx","web/src/components/ui/card.tsx","web/src/components/ui/alert.tsx","web/src/components/ui/field.tsx","web/src/features/settings/AccessToggles.tsx","package.json","bun.lock"],"commands":[{"run":"bun test web/tests/settings.test.tsx web/tests/secrets.test.tsx","exit":0}]} -->

- [x] T013 [CODE] [US-001] Refazer o campo de PIN sobre InputOTP em web/src/components/auth/PinInput.tsx — Refs: AC-004, AC-011, AC-001, US-001, FR-002, NFR-002 — Depends: T001, T004, T011, T012
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T004, T011, T012, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Refazer o campo de PIN sobre InputOTP em web/src/components/auth/PinInput.tsx.
  - [x] **VERIFY**: `bun test web/tests/login.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro de campo, enviando e trava; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0040/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a escala e as primitives das telas de entrada.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-004","AC-011","AC-001","US-001","FR-002","NFR-002"],"files":["web/src/components/auth/PinInput.tsx","web/src/styles/app.css"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":0}]} -->

#### Fase 3 — Tela compacta, painel e formulário (US-001, US-002)

- [x] T014 [CODE] [US-001] Compactar a tela dividida e o painel da marca em web/src/features/auth/AuthLayout.tsx e web/src/components/auth/BrandPanel.tsx — Refs: AC-001, AC-002, AC-003, AC-007, AC-009, US-001, US-002, FR-001, FR-004, NFR-001, NFR-002 — Depends: T001, T002, T003, T007, T009, T012
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T002, T003, T007, T009, T012, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Compactar a tela dividida e o painel da marca em web/src/features/auth/AuthLayout.tsx e web/src/components/auth/BrandPanel.tsx.
  - [x] **VERIFY**: `bun test web/tests/login.test.tsx web/tests/setup.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro de campo, enviando e trava; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0040/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a escala e as primitives das telas de entrada.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-001","AC-002","AC-003","AC-007","AC-009","US-001","US-002","FR-001","FR-004","NFR-001","NFR-002"],"files":["web/src/features/auth/AuthLayout.tsx","web/src/components/auth/BrandPanel.tsx","web/src/features/auth/LoginPage.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx web/tests/setup.test.tsx","exit":0}]} -->

- [x] T015 [CODE] [US-002] Implementar o formulário de criação da conta da primeira execução, compacto e com estados, em web/src/features/setup/SetupForm.tsx e os estados da entrada em web/src/features/auth/LoginForm.tsx — Refs: AC-002, AC-005, AC-006, AC-008, US-001, US-002, FR-003, FR-005 — Depends: T002, T005, T006, T008, T012, T013
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T002, T005, T006, T008, T012, T013, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Implementar o formulário de criação da conta da primeira execução, compacto e com estados, em web/src/features/setup/SetupForm.tsx e os estados da entrada em web/src/features/auth/LoginForm.tsx.
  - [x] **VERIFY**: `bun test web/tests/setup.test.tsx web/tests/login.test.tsx` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro de campo, enviando e trava; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0040/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a escala e as primitives das telas de entrada.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-002","AC-005","AC-006","AC-008","US-001","US-002","FR-003","FR-005"],"files":["web/src/features/setup/SetupForm.tsx","web/src/features/auth/LoginForm.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx web/tests/login.test.tsx","exit":0}]} -->

- [x] T016 [CODE] Ajustar cores, tipografia e textos curtos das telas de entrada em web/src/styles/app.css e web/src/i18n/web-messages.ts — Refs: AC-002, AC-008, AC-009, FR-001, FR-004, FR-005, NFR-002 — Depends: T002, T008, T009
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED das tarefas T002, T008, T009, os contratos da seção 10 e as regras do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Ajustar cores, tipografia e textos curtos das telas de entrada em web/src/styles/app.css e web/src/i18n/web-messages.ts.
  - [x] **VERIFY**: `bun test web/tests/setup.test.tsx web/tests/i18n.test.ts` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro de campo, enviando e trava; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0040/`.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a escala e as primitives das telas de entrada.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-002","AC-008","AC-009","FR-001","FR-004","FR-005","NFR-002"],"files":["web/src/styles/app.css","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/setup.test.tsx web/tests/i18n.test.ts","exit":0}]} -->

#### Fase de interface

- [x] T017 [DOC] Atualizar o ViewSpec viewspec/0017-web-auth-screens/VIEWSPEC.md, INTERFACE.md, .specsfy/STACK.md e .specsfy/PACKAGES.md com a adoção do shadcn/ui e do ReUI — Refs: US-001, US-002, FR-001, FR-002, FR-003 — Depends: T014, T015
  - [x] **PREP**: Confirmar as tarefas T014 e T015 e as origens de cada peça (shadcn/ui, ReUI ou próprio).
  - [x] **EXECUTE**: Atualizar o ViewSpec, as entradas de INTERFACE.md (configuração shadcn, registro ReUI, blocos), STACK.md e PACKAGES.md.
  - [x] **VERIFY**: `npx markdownlint-cli2` nos quatro arquivos com saída 0.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve especificação e documentação, sem mudar tela renderizada.
  - [x] **EVIDENCE**: Registrar arquivos e comando nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a escala e as primitives das telas de entrada.
  <!-- specsfy:evidence {"task":"T017","refs":["US-001","US-002","FR-001","FR-002","FR-003"],"files":["viewspec/0017-web-auth-screens/VIEWSPEC.md","INTERFACE.md",".specsfy/STACK.md",".specsfy/PACKAGES.md"],"commands":[{"run":"npx markdownlint-cli2 viewspec/0017-web-auth-screens/VIEWSPEC.md INTERFACE.md .specsfy/STACK.md .specsfy/PACKAGES.md","exit":0}]} -->

#### Fase final — Qualidade

- [x] T018 [TEST] Medir as telas na jornada web/e2e/first-run.e2e.ts e executar regressão, sloplint e capturas — Refs: AC-003, US-001, US-002, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002 — Depends: T012, T013, T014, T015, T016, T017
  - [x] **PREP**: Confirmar as tarefas T012 a T017, a porta acima de 7600 e o `HOME` temporário do serviço de ensaio.
  - [x] **EXECUTE**: Medir `scrollHeight` e a folga do botão na jornada, rodar a regressão, o sloplint e as capturas antes e depois.
  - [x] **VERIFY**: `bun run validate`, `bun run docs:coverage` e `bun run web/e2e/run.ts first-run` com saída 0.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro de campo, enviando e trava; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0040/`.
  - [x] **EVIDENCE**: Registrar contagens, medidas e comandos nas seções 11 a 13 e no relatório.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a escala e as primitives das telas de entrada.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-003","US-001","US-002","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002"],"files":["web/e2e/first-run.e2e.ts","web/tests/harness.tsx"],"commands":[{"run":"bun run validate","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run web/e2e/run.ts first-run","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T011 → T012 → T013 e T014 → T015 e T016 → T017 → T018.
- Tarefas paralelas: T001 a T011 (casos de teste); T015 e T016 tocam arquivos distintos.
- Estratégia de MVP: US-002 com FR-001 resolve o pedido do Luiz (a primeira execução cabe na tela); US-001 e as frentes de cor e formulário completam.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Pacotes `radix-ui` e `input-otp`, adicionados ao `package.json` com `bun add`.

#### Riscos

- `input-otp` criaria um `<style>` recusado pela CSP → marcador `input-otp-style` e regras em `app.css` (AC-011).
- `radix-ui` aumentar o bundle além de 400 KB → o teste AC-016 da spec 0033 em `shared/tests/web-build.test.ts` falha no primeiro excesso.
- Switch novo quebrar as Configurações → AC-010 e a jornada `settings`.

#### Suposições

- 24 px de folga abaixo do botão bastam para a barra de favoritos não cobrir a ação nas janelas medidas.

### 17. Decisões

- **DEC-001**: Primitives oficiais do shadcn/ui copiadas do registro (`bunx shadcn@latest view`) e adaptadas aos tokens, com `web/components.json` — o CLI `add` reescreveria `app.css` com a paleta própria do shadcn e trocaria `button.tsx` sem os variants do projeto.
- **DEC-002**: `input-otp` com o marcador `input-otp-style` e as regras em `app.css` — a CSP `style-src 'self'` fica intacta; a alternativa (nonce) exigiria mudar o servidor.
- **DEC-003**: Blocos `auth-*` do ReUI ficam de fora porque exigem licença paga; as composições gratuitas `c-card-12`, `c-field-6` e `c-field-10` dão a estrutura do cartão, do PIN e das permissões.
- **DEC-004**: Cartão só a partir de 60rem — no celular, borda e padding do cartão custariam altura sem informar.
- **DEC-005**: O `Switch` oficial (Radix, botão com `aria-checked`) troca o checkbox nativo em todas as telas, com `SwitchRow` para a linha com rótulo e descrição — mantém um só switch no projeto.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornada `first-run`).
- [x] Sloplint da Hallmark com 0 FAIL nas duas telas.
- [x] `INTERFACE.md`, o ViewSpec da tela, `.specsfy/STACK.md` e `.specsfy/PACKAGES.md` atualizados.
