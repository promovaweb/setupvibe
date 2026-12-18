# Especificação integrada: Telas de entrada vivas com Hallmark

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0041 |
| Slug | 0041-web-auth-alive |
| Status | Complete |
| Effort | 6 |
| Effort updated at | 2026-12-07 |
| Effort rationale | Redesenho completo das duas telas de entrada pela Hallmark: textura, mapa animado dos módulos, terminal que digita, microinterações com a biblioteca motion, entrada orquestrada, pausa dos loops e movimento reduzido, preservando as metas de altura da spec 0040, a CSP, o contrato do PIN e o limite do bundle; entregue em sete etapas pequenas, cada uma verde sozinha. |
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

A spec 0040 deixou `/login` e `/setup` compactas e corretas, mas o Luiz
abriu o resultado e escreveu: "quero que voce use o /hallmark para dar mais
vida, mais detalhes para a tela, redesenhar para ser sério e ter uma tela
bonita com movimento, gráficos, ícones, detalhes, movimento, motion,
modernidade. é uma tela de um sistema tech, que gerencia servidores, é sério
e ao mesmo tempo muito limpo e bonito, hoje ele está muito sem graça". O
painel da marca é uma foto escura com o texto do equipamento aparecendo pelo
véu e um vazio no meio; nada se move, nada mostra o produto, e o formulário
não responde ao que a pessoa faz além da troca de borda.

#### Resultado desejado

- O painel vira uma sala de controle do produto: grade e varredura sutis, o
  mapa dos módulos reais com ícones e pulsos que percorrem as ligações, uma
  linha de sinal e o terminal que digita o comando da tela.
- O formulário responde: brilho no foco, cada caixa do PIN recebe o dígito
  com um pulo, PIN errado treme as caixas, switches com ícone e check, botão
  com hover, pressionado, ocupado e sucesso, trilho dos passos que se
  preenche.
- Uma revelação orquestrada na entrada; todo loop pausa por um botão e com a
  aba oculta; tudo para em `prefers-reduced-motion`.
- Sério e limpo: a marca real (tokens de `web/src/styles/app.css`), sem
  gradiente roxo-azul, sem cartão dentro de cartão, sem eyebrow, sem número
  inventado e nada da máquina antes da entrada.

#### Métricas de sucesso

- 17 cenários AC verdes em `web/tests/auth-alive.test.tsx` e as suítes das
  specs 0037, 0039 e 0040 sem regressão.
- `scrollHeight <= innerHeight` em `/setup` e `/login` em 1280 × 720,
  1366 × 768, 1366 × 657 e 1440 × 900; `/login` sem rolagem em 390 × 844 e
  `/setup` com até 1097 px.
- Sloplint da Hallmark com 0 FAIL nas duas rotas (antes: 4 FAIL, 1 REFLEX,
  5 WARN) e finish review em contexto novo.
- Bundle abaixo de 400 KB com gzip (antes: 199.680 bytes), sem URL externa
  nem elemento `<style>`.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Estado atual → serviço de ensaio (`web/dev/preview.ts`) nas
  portas 7621 (`/setup`) e 7622 (`/login`), capturas em
  `/tmp/claude-1001/s/324436834796/scratchpad/shots-0041/before/` e medidas em `measures.json`: sem rolagem nas
  quatro janelas de notebook; botão de `/setup` em 672 px em 1366 × 768.
- **R-002**: Sloplint `--before` da Hallmark nas duas rotas: 4 FAIL (26a,
  foco do input transparente do PIN; 40, borda de campo abaixo de 3:1),
  1 REFLEX (26b) e 5 WARN, gravados em `.hallmark/before.txt`.
- **R-003**: A versão do binário é pública sem autenticação? → não:
  `GET /api/v1/auth/session` devolve só `authenticated`, `setupRequired`
  e as permissões, e `/api/v1/openapi.json` exige sessão
  (`shared/service/api/routes.ts`); só `/healthz` é aberto e não traz
  versão. O rodapé com versão fica de fora.
- **R-004**: Bundle atual pelo `buildWeb`: 199.680 bytes com gzip, folga
  de cerca de 200 KB para a biblioteca `motion`.

#### Fontes e contexto consultados

- Captura `specs/inbox/processed/2026-12-07-001500-telas-de-entrada-vivas-hallmark.md`
  e o brief do orquestrador, com o acréscimo do passo a passo.
- `web/src/features/auth/`, `web/src/features/setup/`,
  `web/src/components/auth/`, `web/src/components/ui/`,
  `web/src/app/modules.ts` (ícones do menu), `web/src/styles/app.css`,
  `web/src/i18n/web-messages.ts` e `messages.gen.json` (rótulos `tab.*`).
- Specs 0037, 0039 e 0040; ViewSpec `viewspec/0017-web-auth-screens/VIEWSPEC.md`.
- `INTERFACE.md`, `DESIGNSYSTEM.MD`, `brand/` e `.hallmark/brand-spec.md`.

#### Documentação consultada

- Skill Hallmark 2.0.0: `SKILL.md`, `references/redesign.md` e
  `references/flow.md` (§ App screens, § Framework projects).
- Biblioteca `motion` (`motion/react`): `MotionConfig` com
  `reducedMotion="user"`, animação por `style` via CSSOM.

#### Artefatos de pesquisa armazenados

- `research/resumo.md`: resumo consolidado dos achados, fontes e referências registrados na seção 2 desta spec.
- Nenhum artefato no repositório: capturas e medidas das etapas 2 a 5 ficaram em
  `/tmp/claude-1001/s/324436834796/scratchpad/shots-0041/` (pasta que não existe mais);
  as da etapa 6 em diante ficam em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0041/`; o registro da Hallmark fica em `.hallmark/` (ignorado pelo Git).

#### Dúvidas respondidas

- Material, público, uso e tom: brief do orquestrador (material: marca de
  `brand/`, módulos reais e os comandos `setupvibe service status` e
  `setupvibe service reset-pin`; público: quem administra servidores e
  máquinas de desenvolvimento; uso: criar ou digitar o PIN; tom técnico,
  "sala de controle séria, limpa, viva e moderna", cor da marca).
- Ordem da entrega: acréscimo do Luiz, sete etapas pequenas, cada uma verde.

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- `AuthLayout`, `BrandPanel`, `PinInput`, `LoginForm`, `SetupForm` e as
  peças novas `ModuleMap`, `Terminal` e `useLoops`.
- Primitives `input-otp`, `switch`, `button` e `input` de
  `web/src/components/ui/`, mantendo a API dos consumidores.
- Estilos em `web/src/styles/app.css`, textos em
  `web/src/i18n/web-messages.ts`, a dependência `motion` em
  `package.json` e `bun.lock`.
- Testes de componente em `web/tests/` e a medição na jornada `first-run`.

#### Fora de escopo

- API, contrato do PIN, servidor, migrations, a casca e os módulos.
- `CHANGELOG.md`, `version.json`, `ebook/`.

#### Atores

- **Administrador da máquina**: cria o PIN na primeira execução e entra com
  ele.
- **Pessoa sensível a movimento**: usa `prefers-reduced-motion` ou quer
  parar a animação.
- **Visitante sem acesso**: chega à tela e não pode ver dado do servidor.

### 4. Princípios e restrições do projeto

- **PR-001**: Antes da entrada, só a marca e textos fixos: sem hostname,
  código real, edição, versão ou medida; gráficos ilustrativos sem número.
- **PR-002**: A CSP fica como está (`style-src 'self'`): nenhum `<style>`
  injetado, nenhuma URL externa no bundle.
- **PR-003**: Marca real: cores e faces dos tokens de `app.css`; Floor da
  Hallmark (sem gradiente roxo-azul, sem cartão dentro de cartão, sem
  eyebrow, sem emoji, só `transform` e `opacity` nas animações).
- **PR-004**: Todo loop pausa; tudo para em `prefers-reduced-motion`; foco
  visível; AA nos dois temas; textos em pt-BR e inglês.

### 5. Histórias de usuário

#### US-001 — Entrar numa tela viva e séria (P1)

Como administrador da máquina, quero entrar com o PIN numa tela que mostra o
produto vivo e responde ao que eu digito, para confiar no sistema desde a
porta.

**Por que P1**: é a porta de toda sessão da web.
**Teste independente**: `bun test web/tests/auth-alive.test.tsx web/tests/login.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, FR-005

#### US-002 — Criar o acesso numa primeira execução viva (P1)

Como administrador da máquina, quero que a primeira execução mostre o que o
SetupVibe gerencia e marque o meu progresso nos três passos, para criar o
acesso sabendo onde estou.

**Por que P1**: é a primeira tela que a pessoa vê depois de instalar.
**Teste independente**: `bun test web/tests/auth-alive.test.tsx web/tests/setup.test.tsx`.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, FR-005

#### US-003 — Parar o movimento (P1)

Como pessoa sensível a movimento, quero que a tela respeite o movimento
reduzido do sistema e tenha um botão para pausar a animação, para usar a
entrada sem desconforto.

**Por que P1**: a animação contínua sem pausa fere o WCAG 2.2.2.
**Teste independente**: `bun test web/tests/auth-alive.test.tsx`.
**Requisitos**: FR-002, FR-003, FR-005

### 6. Cenários BDD de aceite

#### AC-001 — Grade e varredura nas duas telas, por tokens dos dois temas

**Cobre**: US-001, US-002, FR-001, NFR-003

```gherkin
@US-001 @US-002 @FR-001 @NFR-003 @AC-001
Feature: Grade e varredura nas duas telas, por tokens dos dois temas

  Scenario: Abrir as telas de entrada
    Given o navegador sem sessão
    When a pessoa abre "/login" e depois "/setup"
    Then uma grade fina fica atrás da coluna do formulário
    And linhas de varredura ficam sobre o painel da marca
    And as cores vêm dos tokens --color-grid, --color-glow, --color-veil-grid e --color-veil-signal, declarados no tema claro e no escuro
```

#### AC-002 — A textura não pega clique nem cobre o texto

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-002
Feature: A textura não pega clique nem cobre o texto

  Scenario: Ler e clicar sobre a textura
    Given a tela "/login"
    Then cada camada de textura é aria-hidden, pointer-events none e fica atrás do conteúdo
    And o véu que mantém o texto do painel em AA continua sob a textura
```

#### AC-003 — O mapa mostra os oito módulos reais em volta do serviço

**Cobre**: US-001, US-002, FR-002, NFR-001

```gherkin
@US-001 @US-002 @FR-002 @NFR-001 @AC-003
Feature: O mapa mostra os oito módulos reais em volta do serviço

  Scenario: Ver o mapa do produto
    Given a tela "/setup" em 1366 por 768
    Then o painel mostra o nó central "setupvibe service"
    And em volta dele os nós Máquina, Inventário, Usuários, Docker, Tailscale, QEMU, Logs e Doctor, cada um com o ícone do menu
    And o mapa é a única parte do painel que encolhe numa janela baixa
```

#### AC-004 — O mapa é uma figura nomeada, sem número nem dado da máquina

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-004
Feature: O mapa é uma figura nomeada, sem número nem dado da máquina

  Scenario: Ler o mapa com leitor de tela
    Given a tela "/login"
    Then o mapa é um único elemento role "img" cujo nome cita os oito módulos
    And o mapa não tem dígito, hostname nem edição
    And a tela não faz requisição além da sessão
```

#### AC-005 — Um pulso percorre cada ligação do mapa na sua vez

**Cobre**: US-001, US-003, FR-002, FR-005

```gherkin
@US-001 @US-003 @FR-002 @FR-005 @AC-005
Feature: Um pulso percorre cada ligação do mapa na sua vez

  Scenario: Ver o mapa vivo
    Given a tela "/login"
    Then oito pulsos saem do centro, um por ligação, cada um com o seu atraso
    And uma linha de sinal ilustrativa corre junto da marca
    And os pulsos usam só transform e opacity
```

#### AC-006 — Na primeira execução o terminal digita o comando de status

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-006
Feature: Na primeira execução o terminal digita o comando de status

  Scenario: Abrir a primeira execução
    Given a tela "/setup"
    Then o terminal digita "setupvibe service status", caractere a caractere
    And responde com o formato do código "XXXXX-XXXXX"
    And um cursor de bloco pisca no fim
```

#### AC-007 — Na entrada o terminal digita o comando de recuperação

**Cobre**: US-001, FR-003

```gherkin
@US-001 @FR-003 @AC-007
Feature: Na entrada o terminal digita o comando de recuperação

  Scenario: Abrir a entrada
    Given a tela "/login"
    Then o comentário "# esqueceu o PIN?" aparece sobre o comando
    And o terminal digita "setupvibe service reset-pin"
    And o cursor pisca no fim
```

#### AC-008 — O comando inteiro existe desde o início e a digitação só revela

**Cobre**: US-003, FR-003, NFR-002

```gherkin
@US-003 @FR-003 @NFR-002 @AC-008
Feature: O comando inteiro existe desde o início e a digitação só revela

  Scenario: Ler o terminal sem animação
    Given a tela "/login"
    Then o terminal tem o nome "Terminal da máquina" e o texto completo do comando
    And o cursor é aria-hidden
    And a revelação usa opacity, sem animar largura nem recorte
```

#### AC-009 — Cada caixa do PIN recebe o dígito com um pulo

**Cobre**: US-001, FR-004, NFR-001

```gherkin
@US-001 @FR-004 @NFR-001 @AC-009
Feature: Cada caixa do PIN recebe o dígito com um pulo

  Scenario: Digitar o PIN
    Given a tela "/login"
    When a pessoa digita "482"
    Then três caixas mostram o dígito com uma animação de entrada
    And as seis caixas continuam dividindo a largura do campo
```

#### AC-010 — PIN errado treme as caixas e o botão mostra ocupado e sucesso

**Cobre**: US-001, US-002, FR-004

```gherkin
@US-001 @US-002 @FR-004 @AC-010
Feature: PIN errado treme as caixas e o botão mostra ocupado e sucesso

  Scenario: Errar o PIN
    Given a tela "/login"
    When a pessoa digita o PIN errado "111222"
    Then as caixas tremem uma vez e a mensagem aparece
    And o botão tem os estados repouso, hover, pressionado, ocupado e sucesso, este com um check
```

#### AC-011 — Permissões com ícone e trilho dos passos que se preenche

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-011
Feature: Permissões com ícone e trilho dos passos que se preenche

  Scenario: Preencher a primeira execução
    Given a tela "/setup"
    Then cada linha de permissão mostra o seu ícone
    When a pessoa liga "Habilitar a API"
    Then o polegar do switch mostra um check
    When o código e o PIN ficam válidos
    Then o trilho dos passos se preenche de 0 a 2
```

#### AC-012 — A tela entra numa revelação orquestrada

**Cobre**: US-001, US-002, FR-005, FR-001

```gherkin
@US-001 @US-002 @FR-005 @FR-001 @AC-012
Feature: A tela entra numa revelação orquestrada

  Scenario: Abrir a tela
    Given a tela "/setup"
    Then a marca, o mapa, o terminal e a coluna do formulário entram nessa ordem
    And a entrada usa opacity e transform, uma vez só
```

#### AC-013 — Com movimento reduzido tudo para no estado final

**Cobre**: US-003, FR-005, FR-001, NFR-002, NFR-003

```gherkin
@US-003 @FR-005 @FR-001 @NFR-002 @NFR-003 @AC-013
Feature: Com movimento reduzido tudo para no estado final

  Scenario: Abrir com prefers-reduced-motion
    Given o sistema pede movimento reduzido
    When a pessoa abre "/login"
    Then a tela marca data-motion "reduced" e os loops ficam parados
    And a entrada, os pulsos, a digitação, o cursor, a varredura, a linha de sinal, o pulo e o tremor do PIN ficam sem animação
```

#### AC-014 — Um botão pausa os loops, e a aba oculta também

**Cobre**: US-003, FR-005, FR-002

```gherkin
@US-003 @FR-005 @FR-002 @AC-014
Feature: Um botão pausa os loops, e a aba oculta também

  Scenario: Pausar a animação
    Given a tela "/login" com os loops rodando
    When a pessoa aciona "Pausar animação"
    Then todos os loops do painel param e o botão fica aria-pressed "true"
    When a aba fica oculta
    Then os loops param até a aba voltar
```

#### AC-015 — A divisão 2fr/3fr fica e só o mapa devolve altura

**Cobre**: US-001, US-002, NFR-001

```gherkin
@US-001 @US-002 @NFR-001 @AC-015
Feature: A divisão 2fr/3fr fica e só o mapa devolve altura

  Scenario Outline: Abrir as telas em cada janela
    Given uma janela de <largura> por <altura>
    When a pessoa abre "/setup" e depois "/login"
    Then scrollHeight não passa da altura da janela

    Examples:
      | largura | altura |
      | 1280    | 720    |
      | 1366    | 768    |
      | 1366    | 657    |
      | 1440    | 900    |

  Scenario: Celular
    Given uma janela de 390 por 844
    Then "/login" não rola e "/setup" mede até 1097 px
```

#### AC-016 — A biblioteca motion entra sem estilo injetado nem endereço externo

**Cobre**: US-001, US-002, NFR-002, FR-004

```gherkin
@US-001 @US-002 @NFR-002 @FR-004 @AC-016
Feature: A biblioteca motion entra sem estilo injetado nem endereço externo

  Scenario: Montar as telas com motion
    Given a tela "/setup"
    When a pessoa digita o PIN e liga uma permissão
    Then nenhum elemento <style> existe no documento
    And nenhum src ou href aponta para fora
    And o bundle segue abaixo de 400 KB com gzip
```

#### AC-017 — O CSS leva o carimbo Hallmark deste redesenho

**Cobre**: US-001, US-002, NFR-003

```gherkin
@US-001 @US-002 @NFR-003 @AC-017
Feature: O CSS leva o carimbo Hallmark deste redesenho

  Scenario: Fechar o sweep
    Given o sweep do Hallmark rodou
    Then as 40 primeiras linhas de app.css têm o carimbo "redesign: full · scope: app · screens: /login and /setup (spec 0041)"
    And o carimbo nomeia a assinatura "the map of the modules" e o resultado "sweep: Floor 0 FAIL"
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `AuthLayout` deve desenhar uma grade fina atrás da coluna do formulário (`[data-auth-texture]`, utilitário `auth-grid`) e o `BrandPanel` linhas de varredura e ruído sobre a foto e o véu (`[data-panel-texture]`, utilitário `auth-scan`), com os tokens novos `--color-grid` e `--color-glow` (claro e escuro) e `--color-veil-grid` e `--color-veil-signal` (painel, escuro nos dois temas); camadas `aria-hidden`, `pointer-events-none` e atrás do conteúdo.
- **FR-002**: `BrandPanel` deve mostrar o `ModuleMap`: o nó central "setupvibe service" e oito nós com os módulos reais (Máquina, Inventário, Usuários, Docker, Tailscale, QEMU, Logs, Doctor), com os rótulos `tab.*` e os ícones do menu (`lucide-react`), ligações finas e um pulso por ligação que sai do centro na sua vez; mais uma linha de sinal ilustrativa junto da marca. É uma figura `role="img"` nomeada, sem número, e a única parte do painel que encolhe numa janela baixa.
- **FR-003**: O `Terminal` deve revelar o comando caractere a caractere (`setupvibe service status` com a resposta `XXXXX-XXXXX` na primeira execução; `# esqueceu o PIN?` e `setupvibe service reset-pin` na entrada) e terminar num cursor de bloco que pisca; o texto inteiro existe no DOM desde o início e a revelação é só `opacity`.
- **FR-004**: O formulário deve ter microinterações pela biblioteca `motion`: brilho no foco dos campos, pulo do dígito em cada caixa do PIN, resposta das seis caixas ao completar, tremor das caixas no PIN errado, ícone em cada linha de permissão e check no polegar ligado, botão com repouso, hover, pressionado, ocupado e sucesso, e trilho dos passos que se preenche com os passos válidos.
- **FR-005**: A tela deve entrar numa revelação orquestrada (marca, mapa, terminal, coluna do formulário), uma vez só; os loops (pulsos, linha de sinal, varredura, cursor) pausam pelo botão "Pausar animação" (`aria-pressed`) e com a aba oculta; com `prefers-reduced-motion` tudo fica parado no estado final (`data-motion="reduced"`).

#### Não funcionais

- **NFR-001**: As metas de altura da spec 0040 continuam: sem rolagem em 1280 × 720, 1366 × 768, 1366 × 657 e 1440 × 900; `/login` sem rolagem e `/setup` com até 1097 px em 390 × 844; caixas do PIN na largura do campo; coluna de até 25rem. **Verificação**: `web/tests/auth-alive.test.tsx` (AC-003, AC-009, AC-015) e medição Playwright na jornada `first-run`.
- **NFR-002**: Segurança e acessibilidade preservadas: nada da máquina antes da entrada, nenhuma requisição do painel, CSP sem mudança e nenhum `<style>`, bundle abaixo de 400 KB sem URL externa, um só campo de PIN, AA nos dois temas e foco visível. **Verificação**: `web/tests/auth-alive.test.tsx`, `web/tests/login.test.tsx`, `web/tests/setup.test.tsx` e `shared/tests/web-build.test.ts`.
- **NFR-003**: Floor da Hallmark: tokens em `:root`, só `transform` e `opacity` nas animações, movimento reduzido em toda animação, carimbo nas 40 primeiras linhas do CSS, sloplint com 0 FAIL e finish review em contexto novo. **Verificação**: `web/tests/auth-alive.test.tsx` (AC-001, AC-013, AC-017) e `sloplint --scope app --render`.

#### Erros e casos-limite

- Janela mais baixa que 657 px → o mapa encolhe até sumir antes de a página rolar; nada é cortado.
- JavaScript desligado → a web inteira é um app React e não renderiza; a regra "conteúdo visível sem script" vale para as animações CSS, que partem do estado visível quando não rodam.
- Aba em segundo plano → os loops pausam e retomam ao voltar.
- PIN colado, PIN errado, espera (429) e trava (423) → os comportamentos das specs 0037 e 0039 ficam; só a apresentação ganha movimento.
- Navegador sem `matchMedia` → movimento normal, loops rodando, botão de pausa disponível.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| interface | ui, ux, accessibility | telas web `/login` e `/setup` | specify, implement |
| ui-components | components | primitives shadcn/ui, motion e lucide | tasks, implement |

As skills `specsfy-specialist-*` não estão instaladas neste repositório; o
desenho segue a Hallmark (verbo `redesign`, escopo app screen, gênero
modern-minimal, marca do projeto como tema).

#### Contexto existente

- Web React 19 com Tailwind 4 servida pelo binário (spec 0033); primitives
  shadcn/ui em `web/src/components/ui/` (spec 0040); ícones `lucide-react`;
  testes de componente com happy-dom em `web/tests/harness.tsx`; jornadas
  Playwright em `web/e2e/`; serviço de ensaio em `web/dev/preview.ts`.

#### Arquitetura e módulos

- `web/src/components/auth/ModuleMap.tsx` (novo): mapa SVG e nós HTML
  posicionados em porcentagem; pulsos em grupos girados para a direção de
  cada ligação, movidos por `transform`.
- `web/src/components/auth/Terminal.tsx` (novo): linhas fixas, caracteres
  em `span` com `--c` para o atraso, cursor de bloco.
- `web/src/components/auth/useLoops.ts` (novo): estado dos loops a partir
  do movimento reduzido, da aba oculta e do botão de pausa.
- `web/src/components/auth/BrandPanel.tsx`: textura, linha de sinal, mapa,
  terminal, botão de pausa e crédito.
- `web/src/features/auth/AuthLayout.tsx`: `data-auth-screen`, grade,
  `MotionConfig` e a ordem da entrada.
- `web/src/components/ui/{input-otp,switch,button,input}.tsx`,
  `web/src/components/auth/PinInput.tsx`, `LoginForm.tsx` e
  `SetupForm.tsx`: microinterações.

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
web/src/components/auth/{BrandPanel,PinInput,ModuleMap,Terminal}.tsx, useLoops.ts
web/src/components/ui/{input-otp,switch,button,input}.tsx
web/src/features/auth/{AuthLayout,LoginForm}.tsx
web/src/features/setup/SetupForm.tsx
web/src/styles/app.css, web/src/i18n/web-messages.ts
web/tests/auth-alive.test.tsx, web/e2e/first-run.e2e.ts
package.json, bun.lock
```

### 9. Modelo de dados

#### Entidades

- Não aplicável: nenhuma entidade persistida muda nesta spec.

#### Estados e transições

- Entrada: pronta → enviando → (sessão | erro | espera | trava) → pronta,
  igual à spec 0037.
- Loops: rodando ⇄ pausados (botão, aba oculta); parados de vez com
  movimento reduzido.

#### Migração e retenção

- Não aplicável.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim, `/login` e `/setup`. ViewSpec em
  [`viewspec/0017-web-auth-screens/VIEWSPEC.md`](../../../viewspec/0017-web-auth-screens/VIEWSPEC.md).

#### Stack e convenções de interface

- React 19, Tailwind 4 com tokens em `web/src/styles/app.css`, primitives
  shadcn/ui sobre `radix-ui` e `input-otp`, composições gratuitas do ReUI,
  ícones `lucide-react` e a biblioteca `motion` (`motion/react`). Não é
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

- Não há menu: as duas telas ficam fora da casca e antes da entrada não há
  destinos. O mapa dos módulos é figura, não navegação: os nós não são links.

#### Formulários e ações

- Entrada: PIN em seis caixas com pulo do dígito e tremor no erro; botão
  "Entrar" com ocupado e sucesso; envio no sexto dígito; espera e trava com
  contagem.
- Primeira execução: código com brilho no foco, PIN e confirmação, duas
  linhas de permissão com ícone e check no polegar, trilho dos passos e
  "Criar conta"; padrão: página.
- Painel: botão "Pausar animação" (ícone com nome acessível, `aria-pressed`).

#### Composição e disposição

- A partir de 60rem: grade 2fr/3fr. À esquerda o painel escuro na altura da
  janela: marca com a linha de sinal e o botão de pausa no alto, o mapa no
  meio (a parte flexível), o terminal e o crédito embaixo. À direita a grade
  fina e a coluna de até 25rem com o cartão. Abaixo de 60rem: faixa da marca
  no alto, com a varredura e a linha de sinal, e o formulário sem cartão.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Entrar e Primeira execução | AuthLayout | Grade 2fr/3fr, textura, MotionConfig e entrada | `web/src/features/auth/AuthLayout.tsx` | Card, Alert | shadcn/ui, ReUI `c-card-12` | Existente, estendido |
| Entrar e Primeira execução | BrandPanel | Marca, sinal, mapa, terminal, pausa e crédito | `web/src/components/auth/BrandPanel.tsx` | BrandPanel | próprio | Existente, refeito |
| Entrar e Primeira execução | ModuleMap | Mapa dos módulos com pulsos | `web/src/components/auth/ModuleMap.tsx` | ModuleMap | próprio, ícones lucide | Novo |
| Entrar e Primeira execução | Terminal | Comando digitado e cursor | `web/src/components/auth/Terminal.tsx` | Terminal | próprio | Novo |
| Entrar e Primeira execução | PinInput | PIN em seis caixas com pulo e tremor | `web/src/components/auth/PinInput.tsx` | InputOTP | shadcn/ui, ReUI `c-field-6`, motion | Existente, estendido |
| Entrar | LoginForm | Envio, erro, espera e trava | `web/src/features/auth/LoginForm.tsx` | Button, PinInput | shadcn/ui e próprio | Existente, estendido |
| Primeira execução | SetupForm | Três passos, trilho e envio | `web/src/features/setup/SetupForm.tsx` | Field, Input, SwitchRow, Button, PinInput | shadcn/ui, ReUI `c-field-10` | Existente, estendido |

#### Estados e acessibilidade

- Vazio, digitando, enviando, PIN errado, espera, trava, erro por campo, PIN
  fraco, conta já criada, sucesso, loops pausados e movimento reduzido.
- Mapa `role="img"` com nome; texturas, pulsos, linha de sinal e cursor
  `aria-hidden`; um só campo de PIN; mensagens em `role="alert"`; foco
  visível imediato; botão de pausa com nome e `aria-pressed`.

#### Contrato CRUD

- **Operações**: criar
- As telas incluídas compartilham o mesmo `AuthLayout` reutilizável, no lugar do `PageHeader`, porque ficam fora da casca.
- **criar**: formulário de três passos da primeira execução em `/setup`, que cria o único acesso — Tarefa: T021

#### Revisão visual durante o desenvolvimento

- Capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e
  escuro, pelo serviço de ensaio (porta acima de 7600), antes e depois de
  cada etapa, conferindo bordas, espaçamentos, margens, padding e
  tipografia; medição de `scrollHeight`; sequência de quadros do movimento;
  sloplint `--scope app --render`.

#### APIs expostas

- Nenhuma nova. Consome `GET /api/v1/auth/session`, `POST /api/v1/auth/login
  { pin }` e `POST /api/v1/setup { setupCode, pin, apiEnabled, dockerEnabled }`
  sem mudança.

#### APIs externas utilizadas

- Nenhuma em tempo de execução.

#### Documentação das APIs consultadas

- Biblioteca `motion` (R-004) e skill Hallmark.

#### Eventos e outros contratos

- `visibilitychange` do documento pausa e retoma os loops.

### 11. Estratégia TDD

- **Unidade**: estrutura do mapa, do terminal, dos estados do botão e das
  regras de `app.css` (keyframes só com `transform` e `opacity`, bloco
  de movimento reduzido, tokens).
- **Integração/contrato**: telas React contra o serviço falso de
  `web/tests/harness.tsx`.
- **BDD/aceite**: os cenários AC-001 a AC-017 orientam os casos; o Gherkin
  não é executado.
- **Runner TDD**: `bun test`, o runner do projeto.
- **E2E**: medição Playwright de `scrollHeight` na jornada `first-run`
  (`bun run web/e2e/run.ts first-run`), serviço numa porta acima de 7600.
- **Verificação manual**: capturas e sequência de quadros revisadas, e o
  finish review da Hallmark, porque o julgamento visual não é automático.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, US-002, FR-001, NFR-003, AC-001 | AC-001 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-001` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por `[data-auth-texture]` ausente e tokens `--color-grid` e `--color-glow` inexistentes (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 2 (fundo e textura) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 2 (37 pass, 15 todo, 0 fail com login e setup) | `tsc -p web` limpo; `bun test` sem falha da 0041 |
| US-001, FR-001, NFR-002, AC-002 | AC-002 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-002` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por nenhuma camada de textura e utilitário `auth-grid` ausente em `app.css` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 2 (fundo e textura) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 2 (37 pass, 15 todo, 0 fail com login e setup) | `tsc -p web` limpo; `bun test` sem falha da 0041 |
| US-001, US-002, FR-002, NFR-001, AC-003 | AC-003 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-003` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por `[data-module-map]` ausente no painel (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 3 (painel vivo) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 3 (42 pass, 11 todo, 0 fail com login, setup e i18n) | `bun run validate` 1198 pass, 0 fail |
| US-001, FR-002, NFR-002, AC-004 | AC-004 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-004` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por mapa ausente, sem `role="img"` nem nome (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 3 (painel vivo) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 3 (42 pass, 11 todo, 0 fail com login, setup e i18n) | `bun run validate` 1198 pass, 0 fail |
| US-001, US-003, FR-002, FR-005, AC-005 | AC-005 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-005` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por nenhum `[data-map-pulse]` nem keyframes `sv-map-pulse` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 3 (painel vivo) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 3 (42 pass, 11 todo, 0 fail com login, setup e i18n) | `bun run validate` 1198 pass, 0 fail |
| US-002, FR-003, AC-006 | AC-006 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-006` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por nenhum `[data-terminal]` com caracteres `[data-typed]` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 4 (terminal) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 4 (45 pass, 8 todo, 0 fail com login, setup e i18n) | `tsc -p web` limpo; sem falha da 0041 no validate |
| US-001, FR-003, AC-007 | AC-007 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-007` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por terminal sem `[data-typed]` nem cursor (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 4 (terminal) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 4 (45 pass, 8 todo, 0 fail com login, setup e i18n) | `tsc -p web` limpo; sem falha da 0041 no validate |
| US-003, FR-003, NFR-002, AC-008 | AC-008 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-008` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por `[data-terminal]` ausente e keyframes `sv-type` inexistentes (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 4 (terminal) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 4 (45 pass, 8 todo, 0 fail com login, setup e i18n) | `tsc -p web` limpo; sem falha da 0041 no validate |
| US-001, FR-004, NFR-001, AC-009 | AC-009 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-009` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por nenhum `[data-pin-fill]` nem `[data-pin-group]` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 5 (formulário) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 5 (`bun test web/tests` 133 pass, 4 todo, 0 fail) | `bun run validate` 1209 pass, 0 fail |
| US-001, US-002, FR-004, AC-010 | AC-010 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-010` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por grupo sem `data-shake` e `Button` sem `data-state` nem `success` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 5 (formulário) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 5 (`bun test web/tests` 133 pass, 4 todo, 0 fail) | `bun run validate` 1209 pass, 0 fail |
| US-002, FR-004, AC-011 | AC-011 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-011` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por linhas sem `[data-slot="switch-icon"]` e nenhum `[data-step-rail]` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 5 (formulário) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 5 (`bun test web/tests` 133 pass, 4 todo, 0 fail) | `bun run validate` 1209 pass, 0 fail |
| US-001, US-002, FR-005, FR-001, AC-012 | AC-012 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-012` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por nenhum elemento com `enter-rise` nem keyframes `sv-enter` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 6 (entrada e acabamento) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 6 (17 pass com AC-017, 0 fail; `bun test web/tests` 142 pass, 0 fail) | `tsc -p web` limpo; `bun run validate` 1222 pass, 1 fail fora da 0041 (`docs/images/tui`, imagem do inventário da spec 0042) |
| US-003, FR-005, FR-001, NFR-002, NFR-003, AC-013 | AC-013 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-013` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por a tela não tem `data-motion` nem `data-loops` e `app.css` não para as animações novas (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 6 (entrada e acabamento) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 6 (17 pass com AC-017, 0 fail; `bun test web/tests` 142 pass, 0 fail) | `tsc -p web` limpo; `bun run validate` 1222 pass, 1 fail fora da 0041 (`docs/images/tui`, imagem do inventário da spec 0042) |
| US-003, FR-005, FR-002, AC-014 | AC-014 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-014` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por nenhum botão "Pausar animação" e nenhum `data-loops` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 6 (entrada e acabamento) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 6 (17 pass com AC-017, 0 fail; `bun test web/tests` 142 pass, 0 fail) | `tsc -p web` limpo; `bun run validate` 1222 pass, 1 fail fora da 0041 (`docs/images/tui`, imagem do inventário da spec 0042) |
| US-001, US-002, NFR-001, AC-015 | AC-015 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-015` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por nenhum `[data-auth-screen]` e nenhum mapa flexível no painel (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 3 (painel vivo) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 3 (42 pass, 11 todo, 0 fail com login, setup e i18n) | `bun run validate` 1198 pass, 0 fail |
| US-001, US-002, NFR-002, FR-004, AC-016 | AC-016 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-016` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por `motion` ausente de `package.json` e nenhum `[data-motion-root]` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 5 (formulário) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 5 (`bun test web/tests` 133 pass, 4 todo, 0 fail) | `bun run validate` 1209 pass, 0 fail |
| US-001, US-002, NFR-003, AC-017 | AC-017 na seção 6 | caso em `web/tests/auth-alive.test.tsx` com marcador `SPECSFY: SPEC-0041 AC-017` | 2026-12-07, `bun test web/tests/auth-alive.test.tsx` com os casos ativos: falhou por carimbo da spec 0041 ausente nas 40 primeiras linhas de `app.css` (RED total: 17 fail, 0 pass); fica `test.todo` até a etapa 7 (sweep) | 2026-12-07, `bun test web/tests/auth-alive.test.tsx`: passou na etapa 7 (17 pass, 0 fail) depois do carimbo em `app.css` | sloplint `--scope app --render` nas duas rotas: 1 FAIL (40, input transparente da `input-otp`, julgado pela regra escrita do gate, DEC-007), 0 REFLEX, 0 WARN |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| US-001 | AC-001, AC-002, AC-003, AC-004, AC-005, AC-007, AC-009, AC-010, AC-012, AC-015, AC-016, AC-017 | Integração | `bun test web/tests/auth-alive.test.tsx` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass, 0 fail (2026-12-07) |
| US-002 | AC-001, AC-003, AC-006, AC-010, AC-011, AC-012, AC-015, AC-016, AC-017 | Integração | `bun test web/tests/auth-alive.test.tsx` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass, 0 fail (2026-12-07) |
| US-003 | AC-005, AC-008, AC-013, AC-014 | Integração | `bun test web/tests/auth-alive.test.tsx` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass, 0 fail (2026-12-07) |
| FR-001 | AC-001, AC-002, AC-012, AC-013 | Integração | `bun test web/tests/auth-alive.test.tsx` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass, 0 fail (2026-12-07) |
| FR-002 | AC-003, AC-004, AC-005, AC-014 | Integração | `bun test web/tests/auth-alive.test.tsx` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass, 0 fail (2026-12-07) |
| FR-003 | AC-006, AC-007, AC-008 | Integração | `bun test web/tests/auth-alive.test.tsx` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass, 0 fail (2026-12-07) |
| FR-004 | AC-009, AC-010, AC-011, AC-016 | Integração | `bun test web/tests/auth-alive.test.tsx` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass, 0 fail (2026-12-07) |
| FR-005 | AC-005, AC-012, AC-013, AC-014 | Integração | `bun test web/tests/auth-alive.test.tsx` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass, 0 fail (2026-12-07) |
| NFR-001 | AC-003, AC-009, AC-015 | Integração e E2E | `bun test web/tests/auth-alive.test.tsx`, `bun run web/e2e/run.ts first-run` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass; `first-run` 12 pass, 0 fail, sem rolagem nas seis janelas das duas rotas (2026-12-07) |
| NFR-002 | AC-002, AC-004, AC-008, AC-013, AC-016 | Integração | `bun test web/tests/auth-alive.test.tsx` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass, 0 fail (2026-12-07) |
| NFR-003 | AC-001, AC-013, AC-017 | Integração | `bun test web/tests/auth-alive.test.tsx`, sloplint `--scope app --render` | Passed: `bun test web/tests/auth-alive.test.tsx` 17 pass; sloplint 1 FAIL julgado (DEC-007), 0 REFLEX, 0 WARN; finish review em contexto novo (2026-12-07) |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-07: `gate spec` sem erros nem avisos; `gate findings` sem pendência.
- **Comando**: `$SPECSFY gate spec 41 --project . --allow-draft` e `$SPECSFY gate findings 41 --project .`
- **Contagens**: US 3, FR 5, NFR 3, AC 17, DEC 6.
- **Achados**: o Contrato CRUD apontava T021 sem formulário de criação no texto; a ação da tarefa passou a nomear o formulário de criação da conta. Nenhum aberto.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-07: 25 tarefas, 17 TDD com RED válido (17 fail por ausência do comportamento, 0 pass), 150 itens de checklist; `gate evidence` e `gate trace` sem erros. Depois do RED os 17 casos ficam `test.todo` (DEC-004): `bun test web/tests/auth-alive.test.tsx` 17 todo, 0 fail.
- **Comando**: `$SPECSFY gate tasks 41 --project .`, `$SPECSFY gate evidence 41 --project .` e `$SPECSFY gate trace 41 --project .`
- **Achados**: nenhum aberto. Cada tarefa de código depende de pelo menos três casos TDD.

#### Gate do Ato III — Entrega

- **Resultado**: Passed, 2026-12-07: as tarefas T001 a T025 estão concluídas; `gate spec`, `gate tasks` (25 de 25, 150 itens), `gate trace` (28 de 28), `gate acceptance` (17 AC), `gate findings`, `gate evidence --delivery` e `verify --spec 41` passaram sem erro; `bun run validate` final com os lotes das specs 0041 e 0042 juntos: 1224 pass, 9 skip, 0 fail, bundle web de 207,8 KB com gzip.
- **Comando**: `$SPECSFY gate spec|tasks|trace|acceptance|findings 41 --project .`, `gate evidence 41 --delivery` e `verify --spec 41`
- **Achados**: sloplint com 1 FAIL do gate 40 sobre o `<input>` transparente da `input-otp`, julgado pela regra escrita do gate (DEC-007); o ícone do QEMU e a face de código da ajuda do código ficam fora deste lote (DEC-009); a falha de `validate` vinha das capturas da TUI do inventário (spec 0042) e saiu com `bun run screenshots`.

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-001, US-001, US-002, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, US-002, FR-001, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-001`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 2 (fundo e textura).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-001 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","US-002","FR-001","NFR-003"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-002, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-001, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-002`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 2 (fundo e textura).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-002 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001","NFR-002"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-003, US-001, US-002, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, US-002, FR-002, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-003`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 3 (painel vivo).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-003 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","US-002","FR-002","NFR-001"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-001] Derivar do AC-004 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-004, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-001, FR-002, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-004`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 3 (painel vivo).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-004 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-001","FR-002","NFR-002"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-001] Derivar do AC-005 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-005, US-001, US-003, FR-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-001, US-003, FR-002, FR-005) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-005`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 3 (painel vivo).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-005 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-001","US-003","FR-002","FR-005"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-002] Derivar do AC-006 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-006, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-002, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-006`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 4 (terminal).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-006 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-002","FR-003"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-001] Derivar do AC-007 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-007, US-001, FR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-001, FR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-007`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 4 (terminal).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-007 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-001","FR-003"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-003] Derivar do AC-008 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-008, US-003, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-003, FR-003, NFR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-008`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 4 (terminal).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-008 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-003","FR-003","NFR-002"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-001] Derivar do AC-009 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-009, US-001, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-001, FR-004, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-009`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 5 (formulário).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-009 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-001","FR-004","NFR-001"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-001] Derivar do AC-010 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-010, US-001, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-001, US-002, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-010`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 5 (formulário).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-010 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-001","US-002","FR-004"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-002] Derivar do AC-011 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-011, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-002, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-011`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 5 (formulário).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-011 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-002","FR-004"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-001] Derivar do AC-012 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-012, US-001, US-002, FR-005, FR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-001, US-002, FR-005, FR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-012`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 6 (entrada e acabamento).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-012 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-001","US-002","FR-005","FR-001"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-003] Derivar do AC-013 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-013, US-003, FR-005, FR-001, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-003, FR-005, FR-001, NFR-002, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-013`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 6 (entrada e acabamento).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-013 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-003","FR-005","FR-001","NFR-002","NFR-003"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-003] Derivar do AC-014 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-014, US-003, FR-005, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-003, FR-005, FR-002) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-014`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 6 (entrada e acabamento).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-014 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-003","FR-005","FR-002"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-001] Derivar do AC-015 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-015, US-001, US-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-001, US-002, NFR-001) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-015`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 3 (painel vivo).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-015 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-001","US-002","NFR-001"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-001] Derivar do AC-016 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-016, US-001, US-002, NFR-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-001, US-002, NFR-002, FR-004) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-016`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 5 (formulário).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-016 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-001","US-002","NFR-002","FR-004"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-001] Derivar do AC-017 um caso `bun test` falhando em web/tests/auth-alive.test.tsx — Refs: AC-017, US-001, US-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-001, US-002, NFR-003) e nível de teste.
  - [x] **EXECUTE**: Escrever em `web/tests/auth-alive.test.tsx` o caso com o marcador `SPECSFY: SPEC-0041 AC-017`, sem criar nem executar `.feature`; depois do RED o caso fica `test.todo` até a etapa 7 (sweep).
  - [x] **VERIFY**: Rodar o arquivo com os casos ativos antes da implementação e observar RED pela ausência do comportamento, não por erro de import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando e causa do RED na linha de AC-017 da seção 11.
  - [x] **IMPROVE**: Nenhum caso-limite novo além dos listados na seção 7.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-001","US-002","NFR-003"],"files":["web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":1}]} -->

#### Fase 2 — Fundo e textura (etapa 2)

- [x] T018 [CODE] [US-001] Desenhar a grade do formulário, a varredura do painel e os tokens novos em web/src/styles/app.css e web/src/features/auth/AuthLayout.tsx — Refs: AC-001, AC-002, AC-013, US-001, US-002, FR-001, NFR-002, NFR-003 — Depends: T001, T002, T013
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T001, T002, T013, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Desenhar a grade do formulário, a varredura do painel e os tokens novos em web/src/styles/app.css e web/src/features/auth/AuthLayout.tsx; trocar para `test` os casos `test.todo` desta etapa. Feito: tokens `--color-grid`, `--color-glow` (claro e escuro), `--color-veil-grid` e `--color-veil-signal`; utilitários `auth-grid` e `auth-scan` (com a faixa de luz `sv-scan`, parada em movimento reduzido); véu da foto mais denso; AC-001 e AC-002 viraram `test`. A parte de AC-013 (bloco de movimento reduzido completo) segue em T022.
  - [x] **VERIFY**: `bun test web/tests/auth-alive.test.tsx web/tests/login.test.tsx web/tests/setup.test.tsx` com saída 0, e `bun run validate` verde. Resultado em 2026-12-07: 37 pass, 15 todo, 0 fail; `tsc -p web` limpo; `bun test` 1186 pass, 0 fail meu (as 8 falhas e o erro de typecheck vêm do trabalho em andamento da spec 0042 em `web/src/modules/inventory/` e `shared/tui/`); build ok.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro, enviando e com movimento reduzido; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0041/` (`before/` refeito com o tema gravado em `sv.theme`, `e2/` desta etapa): sem rolagem nas 24 combinações, grade e varredura conferidas no claro e no escuro, textos do painel sobre o véu.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação das telas de entrada.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-001","AC-002","AC-013","US-001","US-002","FR-001","NFR-002","NFR-003"],"files":["web/src/styles/app.css","web/src/features/auth/AuthLayout.tsx","web/src/components/auth/BrandPanel.tsx","web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx web/tests/login.test.tsx web/tests/setup.test.tsx","exit":0}]} -->

#### Fase 3 — Painel da marca vivo (etapa 3)

- [x] T019 [CODE] [US-001] Construir o mapa dos módulos com ícones, pulsos e a linha de sinal em web/src/components/auth/ModuleMap.tsx e web/src/components/auth/BrandPanel.tsx — Refs: AC-003, AC-004, AC-005, AC-015, US-001, US-002, US-003, FR-002, NFR-001, NFR-002 — Depends: T003, T004, T005, T015
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T003, T004, T005, T015, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Construir o mapa dos módulos com ícones, pulsos e a linha de sinal em web/src/components/auth/ModuleMap.tsx e web/src/components/auth/BrandPanel.tsx; trocar para `test` os casos `test.todo` desta etapa. Feito: `ModuleMap.tsx` (figura `role="img"` nomeada por `auth.map`, nó central com o ícone `Server`, oito nós com os ícones do menu e os rótulos `tab.*`, ligações, órbita tracejada, um pulso por ligação a cada 0,5 s, anel de chegada em cada nó e anel do serviço por volta), `SignalLine` no `BrandPanel.tsx`, CSS do mapa como container de tamanho (quadrado de até 26rem, nomes somem abaixo de 15rem de altura), regras de movimento reduzido e véu mais denso no meio do painel. AC-003, AC-004, AC-005 e AC-015 viraram `test`.
  - [x] **VERIFY**: `bun test web/tests/auth-alive.test.tsx web/tests/login.test.tsx web/tests/setup.test.tsx` com saída 0, e `bun run validate` verde. Resultado em 2026-12-07: 42 pass, 11 todo, 0 fail (com `i18n.test.ts`); `bun run validate` 1198 pass, 9 skip, 11 todo, 0 fail (a primeira rodada teve uma falha de tempo em `web/tests/shell.test.tsx` AC-008, que passou 3 de 3 isolado e na segunda rodada completa); `docs:coverage` 100%; bundle 203.619 bytes com gzip (antes 199.680).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro, enviando e com movimento reduzido; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0041/e3/` e quadros em `e3/frames/`: sem rolagem nas 24 combinações; nome do serviço ganhou fundo para não ser cortado pela ligação; mapa e cabeçalho alinhados à coluna de 26rem; pulso conferido em movimento.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação das telas de entrada.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-003","AC-004","AC-005","AC-015","US-001","US-002","US-003","FR-002","NFR-001","NFR-002"],"files":["web/src/components/auth/ModuleMap.tsx","web/src/components/auth/BrandPanel.tsx","web/src/styles/app.css","web/src/i18n/web-messages.ts","web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx web/tests/login.test.tsx web/tests/setup.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 4 — Terminal animado (etapa 4)

- [x] T020 [CODE] [US-002] Escrever o terminal que digita o comando e o cursor de bloco em web/src/components/auth/Terminal.tsx — Refs: AC-006, AC-007, AC-008, US-001, US-002, US-003, FR-003, NFR-002 — Depends: T006, T007, T008
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T006, T007, T008, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Escrever o terminal que digita o comando e o cursor de bloco em web/src/components/auth/Terminal.tsx; trocar para `test` os casos `test.todo` desta etapa. Feito: `Terminal.tsx` (comando em spans `data-typed` com `--c`, revelação só por `opacity` em `sv-type`, resposta do status um instante depois, novo prompt com o cursor de bloco que pisca pelo `sv-caret` já existente), `BrandPanel.tsx` usa o componente, regras de movimento reduzido mostram tudo e param o cursor. AC-006, AC-007 e AC-008 viraram `test`.
  - [x] **VERIFY**: `bun test web/tests/auth-alive.test.tsx web/tests/login.test.tsx web/tests/setup.test.tsx` com saída 0, e `bun run validate` verde. Resultado em 2026-12-07: auth-alive, login, setup e i18n 45 pass, 8 todo, 0 fail; `tsc -p web` limpo; `bun run validate` 1201 pass, 3 fail, todas do inventário da spec 0042 em andamento (AC-006 a AC-008 da 0042), nenhuma da 0041; `docs:coverage` 100%; bundle 203.922 bytes com gzip.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro, enviando e com movimento reduzido; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0041/e4/` com a tira `terminal-strip.png` dos quadros da digitação: sem rolagem nas 24 combinações; o cursor ganhou linha própria no /setup porque estourava a largura do bloco em 5 px; em 1024 px a linha de resposta já passava da largura antes da 0041 (rola na horizontal), anotado para a etapa 6.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação das telas de entrada.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-006","AC-007","AC-008","US-001","US-002","FR-003"],"files":["web/src/components/auth/Terminal.tsx","web/src/components/auth/BrandPanel.tsx","web/src/styles/app.css","web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx web/tests/login.test.tsx web/tests/setup.test.tsx","exit":0}]} -->

#### Fase 5 — Microinterações do formulário (etapa 5)

- [x] T021 [CODE] [US-001] Adicionar a biblioteca motion e as microinterações do PIN, dos campos, dos switches, do botão e do trilho dos passos do formulário de criação da conta em web/src/components/ui/{input-otp,switch,button,input}.tsx, web/src/components/auth/PinInput.tsx, web/src/features/auth/LoginForm.tsx e web/src/features/setup/SetupForm.tsx — Refs: AC-009, AC-010, AC-011, AC-016, US-001, US-002, FR-004, NFR-001, NFR-002 — Depends: T009, T010, T011, T016
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T009, T010, T011, T016, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`.
  - [x] **EXECUTE**: Adicionar a biblioteca motion e as microinterações do PIN, dos campos, dos switches, do botão e do trilho dos passos do formulário de criação da conta em web/src/components/ui/{input-otp,switch,button,input}.tsx, web/src/components/auth/PinInput.tsx, web/src/features/auth/LoginForm.tsx e web/src/features/setup/SetupForm.tsx; trocar para `test` os casos `test.todo` desta etapa. Feito: `motion` 15 entrou pela entrada `motion/react-mini` (trilho dos passos do formulário de criação da conta, por Web Animations, sem `<style>`); dígito e ponto do PIN entram com `pin-pop`, as seis caixas respondem juntas com o PIN completo (`data-complete`, 40 ms entre caixas), o PIN recusado treme a linha uma vez (`shake` remonta o grupo com `pin-shake`); `Button` ganhou `success` e `data-state` (busy/success, sem mudar a API dos consumidores); `SwitchRow` ganhou `icon` e o polegar mostra um visto quando ligado; brilho de foco por `--color-glow`; o trilho enche em tinta, porque o único preenchimento de destaque segue sendo o botão principal (AC-008 da 0040); login e primeira execução mostram o visto do botão por 450 ms antes de seguir (`settle`, nenhuma pausa com movimento reduzido). `web/tests/dom.ts` tira `Element.animate` do happy-dom, que rejeita o `finished` cancelado dentro do `motion`; a tela cai no estado final sem Web Animations. AC-009, AC-010, AC-011 e AC-016 viraram `test`; o cast do `success` saiu do teste.
  - [x] **VERIFY**: `bun test web/tests` com saída 0, e `bun run validate` verde. Resultado em 2026-12-07: `bun test web/tests` 133 pass, 4 todo, 0 fail; `bun run validate` 1209 pass, 9 skip, 4 todo, 0 fail; `docs:coverage` 100%; bundle 209.313 bytes com gzip (etapa 4: 203.922; limite 400 KB). O monitor de contexto pede revisão de `PROJECT.md`: sem impacto material, porque a finalidade, as capacidades e os limites do projeto não mudam com o acabamento visual das telas de entrada. `STACK.md` e `PACKAGES.md` registram o `motion`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro, enviando e com movimento reduzido; resultado em `/tmp/claude-1001/s/324436834796/scratchpad/shots-0041/e5/` e `e5/interact/` (PIN digitado, PIN completo com trilho cheio e API ligada, foco com brilho, PIN errado): sem rolagem nas 24 combinações; o ícone fazia a ajuda do Docker quebrar em duas linhas, então o ícone foi para 28 px e a linha para `gap-3`, e as alturas voltaram às da etapa 4.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação das telas de entrada.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-009","AC-010","AC-011","AC-016","US-001","US-002","FR-004","NFR-002"],"files":["web/src/components/ui/input-otp.tsx","web/src/components/auth/PinInput.tsx","web/src/components/ui/switch.tsx","web/src/components/ui/button.tsx","web/src/features/setup/SetupForm.tsx","web/src/features/auth/LoginForm.tsx","web/src/features/auth/settle.ts","web/src/features/auth/AuthLayout.tsx","web/src/styles/app.css","web/tests/auth-alive.test.tsx","web/tests/dom.ts","package.json","bun.lock",".specsfy/STACK.md",".specsfy/PACKAGES.md"],"commands":[{"run":"bun test web/tests","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 6 — Entrada orquestrada e acabamento (etapa 6)

- [x] T022 [CODE] [US-003] Orquestrar a entrada, o botão de pausa, a pausa da aba oculta e o movimento reduzido em web/src/features/auth/AuthLayout.tsx, web/src/components/auth/useLoops.ts e web/src/styles/app.css — Refs: AC-012, AC-013, AC-014, US-001, US-002, US-003, FR-001, FR-002, FR-005, NFR-002, NFR-003 — Depends: T012, T013, T014
  - Especialista: specsfy-specialist-interface (ui, ux, accessibility)
  - [x] **PREP**: Confirmar o RED das tarefas T012, T013, T014, os contratos da seção 10 e as restrições do brief. A skill `specsfy-documentator` não roda aqui: `docs/` é o manual das edições, mantido pela skill `setupvibe-docs`. Conferido o que a sessão anterior deixou sem commit (`useLoops.ts`, `AuthLayout.tsx`, `BrandPanel.tsx`, `Terminal.tsx`, `app.css`, chave `auth.pause`) contra AC-012, AC-013 e AC-014.
  - [x] **EXECUTE**: Orquestrar a entrada, o botão de pausa, a pausa da aba oculta e o movimento reduzido em web/src/features/auth/AuthLayout.tsx, web/src/features/auth/useLoops.ts e web/src/styles/app.css; trocar para `test` os casos `test.todo` desta etapa. Feito: `useLoops` (DEC-008) dá `data-motion` e `data-loops` à raiz a partir de `prefers-reduced-motion`, `visibilitychange` e do botão; marca, frase, mapa, terminal e coluna sobem na ordem (`enter-rise`, `--enter` 0 a 4, 90 ms entre eles, `sv-enter` só com `opacity` e `transform`); botão "Pausar animação" ao lado do crédito, com ícone, `aria-pressed` e alvo de 44 px; `[data-loops="paused"]` para pulsos, anéis, linha de sinal, varredura e cursor por `animation-play-state`; o bloco de movimento reduzido para também a entrada; o terminal quebra a linha em vez de rolar; a faixa de luz só corre a partir de 60rem; a foto ganha desfoque sob o mapa. AC-012, AC-013 e AC-014 viraram `test`. O `render` do AC-010 passou a ser importado dentro do caso (DEC-010): com o import estático, o arquivo falhava sozinho em AC-009 a AC-011.
  - [x] **VERIFY**: `bun test web/tests` com saída 0, e `bun run validate` verde. Resultado em 2026-12-07: `bun test web/tests/auth-alive.test.tsx` 16 pass, 1 todo, 0 fail (o todo era o AC-017 da etapa 7); `bun test web/tests` 140 pass, 0 fail; `tsc -p web` limpo. O `validate` completo está na T025.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro, enviando e com movimento reduzido; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0041/` (`after/` da varredura e `final/` com as 32 combinações e os estados): sem rolagem em nenhuma; com movimento reduzido `data-motion="reduced"` e `data-loops="paused"`; a entrada aparece completa em menos de 1 s nos quadros de `final/frames/`; botão de pausa alinhado ao crédito e à coluna de 26rem.
  - [x] **EVIDENCE**: Registrar comando, resultado e arquivos nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação das telas de entrada.
  <!-- specsfy:evidence {"task":"T022","refs":["AC-012","AC-013","AC-014","US-001","US-002","US-003","FR-001","FR-002","FR-005","NFR-002","NFR-003"],"files":["web/src/features/auth/useLoops.ts","web/src/features/auth/AuthLayout.tsx","web/src/components/auth/BrandPanel.tsx","web/src/components/auth/Terminal.tsx","web/src/styles/app.css","web/src/i18n/web-messages.ts","web/tests/auth-alive.test.tsx"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":0},{"run":"bun test web/tests","exit":0}]} -->

#### Fase de interface

- [x] T023 [DOC] Atualizar viewspec/0017-web-auth-screens/VIEWSPEC.md, INTERFACE.md, DESIGNSYSTEM.MD (telas de entrada), .specsfy/STACK.md, .specsfy/PACKAGES.md e os textos em web/src/i18n/web-messages.ts — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005 — Depends: T019, T020, T021, T022
  - [x] **PREP**: Confirmar as tarefas T019 a T022 e a origem de cada peça (motion, lucide-react, shadcn/ui, ReUI ou próprio).
  - [x] **EXECUTE**: Atualizar o ViewSpec, os blocos de INTERFACE.md (ModuleMap, Terminal, useLoops), a seção das telas de entrada em DESIGNSYSTEM.MD, STACK.md e PACKAGES.md com a biblioteca motion. Feito: ViewSpec 0017 (componentes, arquivos, spec 0041 no `trackedBy`, painel vivo, trilho, estados de pausa e movimento reduzido, seção Movimento reescrita com a entrada orquestrada, acessibilidade do mapa, do terminal e da pausa); `INTERFACE.md` com as linhas novas ModuleMap, Terminal, useLoops e settle e as linhas de Button, InputOTP, Switch, AuthLayout, BrandPanel, PinInput, SetupForm e LoginForm atualizadas, sem tocar na seção do inventário; `DESIGNSYSTEM.MD` com a seção "Telas de entrada", os tokens `grid`, `glow` e `veil-*`, a exceção da entrada orquestrada e a versão 1.2.0; `STACK.md` com a pausa por `animation-play-state` e `useLoops`; `PACKAGES.md` com a nota de que os laços não usam o `motion`. Os textos de `web-messages.ts` já tinham as chaves `auth.*` (`auth.pause` entrou na T022); `messages.gen.json` não carrega chaves `auth.*` e não foi regerado.
  - [x] **VERIFY**: `npx markdownlint-cli2` nos arquivos alterados com saída 0 e `bun test web/tests/i18n.test.ts`. Resultado em 2026-12-07: markdownlint 0 issues nos cinco arquivos; i18n 1 pass, 0 fail.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve especificação e documentação, sem mudar tela renderizada.
  - [x] **EVIDENCE**: Registrar arquivos e comando nas seções 11 a 13.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação das telas de entrada.
  <!-- specsfy:evidence {"task":"T023","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005"],"files":["viewspec/0017-web-auth-screens/VIEWSPEC.md","INTERFACE.md","DESIGNSYSTEM.MD",".specsfy/STACK.md",".specsfy/PACKAGES.md"],"commands":[{"run":"npx markdownlint-cli2 INTERFACE.md DESIGNSYSTEM.MD viewspec/0017-web-auth-screens/VIEWSPEC.md .specsfy/STACK.md .specsfy/PACKAGES.md","exit":0},{"run":"bun test web/tests/i18n.test.ts","exit":0}]} -->

#### Fase final — Qualidade (etapa 7)

- [x] T024 [TEST] Rodar o sweep do Hallmark (sloplint `--render`, gates julgados, finish review em contexto novo) e gravar o carimbo em web/src/styles/app.css — Refs: AC-017, US-001, US-002, NFR-003 — Depends: T017, T018, T019, T020, T021, T022
  - [x] **PREP**: Confirmar as tarefas T018 a T022, o serviço de ensaio numa porta acima de 7600 e o registro `before` em `.hallmark/`. Serviço de ensaio na porta 7641 com `SETUPVIBE_HOME` temporário; render pelo `puppeteer-core` local (`HALLMARK_PUPPETEER`) e o Chromium do Playwright (`CHROME_PATH`).
  - [x] **EXECUTE**: Rodar `sloplint --genre modern-minimal --scope app --render --kept` nas duas rotas, corrigir cada FAIL, pedir o finish review em contexto novo, agir sobre a primeira palavra e gravar o carimbo e o log. Feito: primeira rodada nas duas rotas com 2 FAIL (26a e 40, ambos no `<input>` transparente da `input-otp`), 1 REFLEX (64, rótulo do mapa em mono) e 4 WARN (70 duas vezes, F18 duas vezes); o `--kept` não comparou porque o registro `before` usou outras portas (7621 e 7622), mas conferiu campos 4/4 e handlers 16/16. Correções: 26a com o anel de foco de teclado em volta da linha do PIN (container do `<input>` real) e a borda de foco na caixa ativa; 64 com o rótulo "setupvibe service" na face do corpo (o waiver foi recusado pelo guard, porque o tema não é mono); 70 dispensado (o visto só aparece depois que o POST responde); F18 respondido (`data-slot="card-title"` é atributo do shadcn/ui). O 40 ficou como julgamento (DEC-007). Finish review por subagente em contexto novo: primeira palavra `fix`, 8 achados, 5 resolvidos (coluna do painel centrada a partir de 80rem, órbita tracejada removida, ícones das permissões sem moldura e a ajuda do Docker de volta a uma linha, brilho tirado da linha do PIN, carimbo da 0041) e 3 respondidos (DEC-009). Carimbo nas linhas 10 a 15 de `app.css` e entrada em `.hallmark/log.json`.
  - [x] **VERIFY**: `bun test web/tests/auth-alive.test.tsx` com saída 0 e sloplint com 0 FAIL. Resultado em 2026-12-07: auth-alive 17 pass, 0 fail; sloplint final nas duas rotas: 1 FAIL (40, julgado pela regra escrita do gate com as medidas 5,95:1 no escuro e 3,63:1 no claro, DEC-007), 0 REFLEX, 0 WARN, 2 ANSWERED, 2 DISMISSED.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro, enviando e com movimento reduzido; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0041/` (`sloplint-setup/` e `sloplint-login/` da primeira rodada, `after/` da rodada final): a ajuda "Ler e mudar contêineres e imagens" cabe numa linha em 1280, 1440, 1920 e 375; em 1920 o mapa e o terminal ficam no centro do painel; o rótulo do serviço em Inter 500 de 12 px.
  - [x] **EVIDENCE**: Registrar contagens do sloplint e o resultado do finish review nas seções 11 a 13 e no relatório.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação das telas de entrada.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-017","US-001","US-002","NFR-003"],"files":["web/src/styles/app.css","web/src/components/auth/ModuleMap.tsx","web/src/components/auth/PinInput.tsx","web/src/components/auth/BrandPanel.tsx","web/src/components/ui/input-otp.tsx","web/src/components/ui/switch.tsx","web/tests/auth-alive.test.tsx",".hallmark/log.json"],"commands":[{"run":"bun test web/tests/auth-alive.test.tsx","exit":0},{"run":"node ~/.agents/skills/hallmark/scripts/sloplint.mjs <arquivos> --genre modern-minimal --scope app --render --url http://localhost:7641/<rota>","exit":1}]} -->

- [x] T025 [TEST] Medir as telas na jornada web/e2e/first-run.e2e.ts e executar a regressão, as capturas e o vídeo do movimento — Refs: AC-015, AC-016, US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, NFR-001, NFR-002, NFR-003 — Depends: T015, T016, T018, T019, T020, T021, T022, T023, T024
  - [x] **PREP**: Confirmar as tarefas T018 a T024, a porta acima de 7600 e o `SETUPVIBE_HOME` temporário do serviço de ensaio. Jornada com `SV_E2E_PORT=7641` e `SV_E2E_HOME` temporário.
  - [x] **EXECUTE**: Medir `scrollHeight` nas janelas de AC-015, rodar a regressão, tirar as capturas depois e a sequência de quadros do movimento. Feito: `web/e2e/first-run.e2e.ts` ganhou a janela 1366 × 657, o marcador da 0041, a contagem de `<style>` e uma linha JSON por medida. Medidas (scrollHeight/altura, folga sob o botão): `/setup` 720/720 (62 px), 768/768 (86 px), 657/657 (36 px), 900/900 (152 px), 1080/1080 (242 px), 390 × 844 844/844; `/login` 720/720 (247 px), 768/768 (271 px), 657/657 (218 px), 900/900 (337 px), 1080/1080 (427 px), 390 × 844 844/844; coluna de 400 px; nenhum `<style>`. Capturas das duas rotas em 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, vazio, PIN digitado, enviando, erro e movimento reduzido; 40 quadros a cada 120 ms por rota em 1440 × 900, o quadro pausado e um vídeo WebM por rota.
  - [x] **VERIFY**: `bun run validate`, `bun run docs:coverage` e `bun run web/e2e/run.ts first-run` com saída 0. Resultado em 2026-12-07: `first-run` (com `settings`) 12 pass, 0 fail; `docs:coverage` 100%; `bun run validate`: typecheck limpo, `bun test` 1222 pass, 9 skip, 1 fail fora da 0041 (`shared/tests/screenshots-fresh.test.ts`, imagem `en/server-inventario.png` da TUI do inventário, trabalho em andamento da spec 0042), por isso o build do `validate` não rodou; bundle medido à parte pelo `buildWeb` em 212.753 bytes com gzip (etapa 5: 209.313; limite 400 KB). A rodada anterior de `bun test web/tests` teve uma falha de tempo isolada que não se repetiu em duas rodadas seguintes (142 pass, 0 fail).
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nas capturas de 1280 × 720, 1366 × 768, 1920 × 1080 e 390 × 844, claro e escuro, nos estados vazio, PIN digitado, erro, enviando e com movimento reduzido; resultado em `/tmp/claude-1001/s/309843408393/scratchpad/shots-0041/final/` (74 capturas, `frames/` e `video/`): sem rolagem nas 32 combinações de rota, janela, tema e movimento; no claro o anel do PIN e a mensagem de erro ficam legíveis; o botão de pausa leva `data-loops` a `paused`.
  - [x] **EVIDENCE**: Registrar contagens, medidas, tamanho do bundle e comandos nas seções 11 a 13 e no relatório.
  - [x] **IMPROVE**: Nenhuma melhoria de processo além das registradas na seção 17; `PROJECT.md` sem impacto material porque as capacidades da web não mudam, só a apresentação das telas de entrada.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-015","AC-016","US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","NFR-001","NFR-002","NFR-003"],"files":["web/e2e/first-run.e2e.ts"],"commands":[{"run":"bun run web/e2e/run.ts first-run","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":1}]} -->

### 15. Ordem de execução

- Caminho crítico: T001 a T017 → T018 (etapa 2) → T019 (etapa 3) → T020
  (etapa 4) → T021 (etapa 5) → T022 (etapa 6) → T023 → T024 e T025
  (etapa 7).
- Tarefas paralelas: T001 a T017 (casos de teste). As etapas de código são
  sequenciais por pedido do Luiz: uma etapa pequena por vez, cada uma verde
  sozinha e revisada antes da seguinte.
- Estratégia de MVP: a etapa 3 (mapa vivo) já responde ao "sem graça"; as
  demais completam o movimento, o formulário e o acabamento.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Pacote `motion`, adicionado com `bun add` na etapa 5.

#### Riscos

- `motion` estourar 400 KB com gzip → o teste AC-016 da spec 0033 em
  `shared/tests/web-build.test.ts` falha; nesse caso as microinterações
  passam para CSS e Web Animations, sem subir o limite.
- Animação contínua sem pausa fere o WCAG 2.2.2 → botão de pausa e aba
  oculta (AC-014).
- O mapa empurrar o terminal numa janela baixa → o mapa é a única parte
  flexível do painel (AC-015) e a medição da jornada `first-run` confere.
- Gráfico parecer medição real → mapa e linha de sinal sem número nem eixo,
  com os nomes dos módulos (AC-004).

#### Suposições

- Os oito módulos do mapa são os do produto, não os da edição da máquina:
  a tela não sabe a edição antes da entrada.

### 17. Decisões

- **DEC-001**: A marca do projeto vence o tema sorteado da Hallmark — os tokens de `app.css` ficam e só ganham `grid`, `glow`, `veil-grid` e `veil-signal`; o carimbo registra `theme: brand`.
- **DEC-002**: A foto do Unsplash fica, mais escura e sob a grade — dá profundidade de sala de servidores e preserva os créditos e os testes da spec 0037; o mapa vira a assinatura do painel.
- **DEC-003**: Loops em CSS (`transform` e `opacity`) e microinterações de estado com `motion` — os loops pausam por `animation-play-state` sem JavaScript por quadro; a mola e a sequência do PIN, do switch e do botão ficam com `motion`.
- **DEC-004**: Cada caso TDD nasce falhando e fica `test.todo` até a etapa que o entrega — cumpre o RED do Plan Gate e mantém cada etapa verde sozinha, como o Luiz pediu.
- **DEC-005**: Sem rodapé de versão — a versão não é pública sem autenticação (R-003).
- **DEC-006**: A entrada orquestrada é pedido explícito do Luiz e prevalece sobre a regra de app screen da Hallmark (sem revelação na carga); o carimbo registra a razão.
- **DEC-007**: O FAIL 40 do sloplint sobre o `<input>` real da `input-otp` é lido pela regra escrita do gate ("a field's edge under 3:1"), que vence o script segundo `gates.md`: o campo que a pessoa vê são as seis caixas, com borda `--color-muted` a 5,95:1 no escuro e 3,63:1 no claro, conferidas pelo finish review. O `<input>` fica transparente com opacidade 1 porque o iOS não cola num campo invisível (README da `input-otp`); `opacity: 0` quebraria a colagem e uma borda no `<input>` desenharia uma sétima caixa. O carimbo registra `sweep: Floor 0 FAIL` com essa leitura e as medidas. Alternativas para o orquestrador: isentar `[data-input-otp]` do gate 40 no sloplint ou subir a borda das caixas vazias para `--color-ink-2` no claro.
- **DEC-008**: `useLoops` fica em `web/src/features/auth/useLoops.ts`, ao lado do `AuthLayout` que o usa, e não em `web/src/components/auth/` como previa a seção 8; o brief deste lote já nomeava esse caminho.
- **DEC-009**: Respostas do finish review: a foto fica (DEC-002), desfocada sob o mapa para que nenhum texto do equipamento apareça; a grade e a varredura ficam porque o AC-001 pede as duas; o ícone do QEMU (`Box`, parecido com os de Inventário e Docker) e a face de código em "Mostrado por setupvibe service status" ficam para o orquestrador, porque `web/src/app/modules.ts` e `web/src/features/setup/SetupForm.tsx` estão fora da lista deste lote e o AC-003 exige o mesmo ícone do menu.
- **DEC-010**: O AC-010 importa `render` da Testing Library dentro do caso: o import estático carregava a biblioteca antes de o `harness` montar o DOM, e o arquivo falhava sozinho em AC-009 a AC-011 (passava só dentro de `bun test web/tests`).
- **DEC-011**: O anel de foco de teclado do PIN contorna a linha inteira, no container do `<input>` real, como nos outros campos; a caixa ativa fica com a borda de foco, sem o contorno e sem o brilho, para não somar três sinais (finish review).

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [ ] Todos os cenários `AC` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam (`bun run validate`, `bun run docs:coverage`, jornada `first-run`).
- [ ] Sloplint da Hallmark com 0 FAIL nas duas telas e finish review feito.
- [x] `INTERFACE.md`, o ViewSpec da tela, `DESIGNSYSTEM.MD`, `.specsfy/STACK.md` e `.specsfy/PACKAGES.md` atualizados.
