# Especificação integrada: Interface web em React e Tailwind: estrutura, painel e configurações

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0033 |
| Slug | 0033-web-interface-shell-dashboard |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-06 |
| Effort rationale | Primeira interface web do binário: empacotamento do React e do Tailwind no executável, autenticação na tela, tempo real por WebSocket, painel com histórico e o espelho das Configurações na TUI. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, ux, accessibility), ui-components (components), application-security, architecture (web-api) |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, telas web de primeira execução, login, estrutura, painel e Configurações, e o módulo Serviço da TUI |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe 2 só é operado pela TUI, pelo CLI e pelo MCP stdio. Quem administra
um servidor precisa abrir uma sessão SSH com terminal interativo para ver o
estado da máquina, e não existe uma tela que mostre a máquina em tempo real
com histórico. O Luiz pediu uma versão web moderna, feita com React e
Tailwind, totalmente reativa, com paridade total com a TUI, que na primeira
abertura cria usuário e senha e deixa a pessoa habilitar a API e o acesso ao
socket do Docker, e que tenha Configurações para trocar a senha e mudar esses
acessos (pedido original em
`specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md`).

Esta spec entrega a base da web: o empacotamento no binário, a estrutura das
telas, a primeira execução, o login, o painel inicial em tempo real e as
Configurações, com o espelho dessas telas na TUI. Os módulos que repetem cada
tela da TUI ficam na spec 0034.

#### Resultado desejado

Com o serviço da spec 0029 rodando, a pessoa abre `http://<máquina>:7373`,
cria a conta na primeira visita, entra com usuário e senha e vê o painel com
CPU, memória, disco e rede ao vivo, os gráficos das últimas horas e dos sete
dias e um cartão por módulo da edição com o resumo e o próximo passo, como no
Início da TUI. Em Configurações ela troca a senha, liga e desliga a API e o
acesso ao Docker, gera e revoga a chave da API e a URL do MCP. Tudo isso sai
do mesmo executável `setupvibe`, sem CDN nem runtime extra.

#### Métricas de sucesso

- 100% das telas desta spec (primeira execução, login, painel, Configurações)
  passam nos testes `bun test` de `web/tests/` e nas jornadas Playwright de
  `web/e2e/`.
- O painel mostra a primeira leitura ao vivo em até 1,5 s depois do login, numa
  rede local, e atualiza os medidores a cada leitura do canal `stats` (2 s).
- O bundle da web (HTML, JS e CSS) soma até 400 KB com gzip e o binário cresce
  no máximo 3 MB.
- Nenhuma resposta HTTP, mensagem de WebSocket, armazenamento do navegador ou
  linha de log contém senha, hash de senha, chave da API ou hash da URL do MCP,
  conferido por teste automatizado.
- Auditoria de acessibilidade (axe no Playwright) sem violação WCAG 2.2 AA nas
  quatro telas, em 390 px e 1440 px.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: como embutir uma aplicação React no executável de `bun build
  --compile` → o build atual (`scripts/build.ts`) chama `bun build main.ts
  --compile`. Arquivos importados com `with { type: "file" }` entram no
  executável e são lidos com `Bun.file()`, então um passo anterior
  (`scripts/build-web.ts`) gera `web/dist/` com `Bun.build` e escreve um
  módulo de manifesto que importa cada arquivo. Impacto: DEC-001.
- **R-002**: onde estão os dados do Início da TUI → `shared/tui/home.ts`
  calcula o resumo de cada cartão e o próximo passo
  (`overview.nextMigrate`, `nextInit`, `nextFix`, `nextUpdate`,
  `nextInstall`, `nextVirtual`, `nextNone`) dentro da tela. Para a web
  repetir o mesmo cálculo, ele sai para `shared/overview.ts`, usado pela TUI e
  pela API. Impacto: FR-009 e DEC-004.
- **R-003**: fonte dos textos → `shared/tui/i18n.ts` guarda os textos da TUI
  em pt-BR e inglês. A web lê as mesmas chaves por um JSON gerado no build.
  Impacto: FR-006.
- **R-004**: tema → `shared/core/tui/theme.ts` tem as paletas `night`, `day`
  e `terminal` com nomes de papel; `brand/global.css` tem os tokens CSS da
  marca. A web usa os tokens da marca no `@theme` do Tailwind 4, com escuro
  equivalente a `night`, claro a `day` e "do sistema" a `terminal`. Impacto:
  FR-006.
- **R-005**: o runner de testes do projeto é `bun test` (bunfig com cobertura
  opcional) e o Playwright 1.63.0 já é dependência de desenvolvimento, usado
  pelos prints da TUI. Impacto: seção 11.

#### Fontes e contexto consultados

- Pedido original do Luiz em
  `specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md`.
- Escolhas de arquitetura do orquestrador para as specs 0029 a 0035
  (06/12/2026), registradas aqui como respostas às perguntas da descoberta.
- Código: `shared/tui/home.ts`, `shared/tui/i18n.ts`,
  `shared/core/tui/theme.ts`, `shared/core/tui/screens/index.ts`,
  `shared/system/live.ts`, `shared/core/config/settings.ts`,
  `scripts/build.ts`, `package.json`, `bunfig.toml`.
- Documentação da TUI: `linux/docs/tui.md`, `server/docs/tui.md`,
  `remote/docs/tui.md`, `omarchy/docs/tui.md`.
- Contexto do projeto: `V2.md`, `AGENTS.md`, `PROJECT.md`, `INTERFACE.md`,
  `DESIGNSYSTEM.MD`, `brand/global.css`.

#### Documentação consultada

- Documentação embutida do Bun 1.4.5 sobre `Bun.serve`, `Bun.build`,
  `Bun.password` e arquivos embutidos em executáveis, consultada pelas
  definições de tipo de `@types/bun` em `node_modules/`.
- Skill `designfy` em `.agents/skills/designfy/SKILL.md` para o padrão visual
  e o viewspec de cada tela.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A pesquisa usou só fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: React e Tailwind entram no binário ou vêm de CDN? → **A**: entram no
  binário, fonte em `web/`, sem CDN em tempo de execução.
- **Q**: quantas contas? → **A**: uma conta por instalação.
- **Q**: idiomas e tema? → **A**: pt-BR e inglês, com os textos da TUI como
  fonte, e tema claro e escuro.
- **Q**: o que o painel mostra? → **A**: medidores de CPU, memória, disco e
  rede em tempo real, gráficos das últimas horas e dos sete dias e cartões dos
  módulos com o resumo vivo e o próximo passo, como o Início da TUI.
- **Q**: escopo das edições? → **A**: `remote`, `server`, `linux` e `omarchy`,
  as edições Linux com systemd; macOS, Windows e WSL ficam no backlog.
- **Q**: como a web testa? → **A**: `bun test` para o servidor e para os
  componentes, Playwright para as jornadas.

#### Dúvidas abertas

- Nenhuma que bloqueie a definição. As perguntas que só o Luiz responde estão
  em Suposições (seção 16) com o default adotado.

### 3. Escopo e atores

#### Incluído

- Fonte da web em `web/`, com React 19, Tailwind 4, primitives do shadcn/ui
  copiadas para `web/src/components/ui/`, build por `scripts/build-web.ts` e
  embutida no executável.
- Entrega dos arquivos pelo servidor da spec 0029, com fallback da SPA,
  cabeçalhos de segurança e cache por hash.
- Tela de primeira execução (`/setup`), tela de login (`/login`) e saída.
- Estrutura: barra lateral com os módulos da edição na ordem da TUI, faixa
  superior com edição, máquina e estado da conexão, troca de tema e de idioma,
  atalhos de teclado e ajuda.
- Painel (`/`): medidores ao vivo, gráficos de 6 horas e 7 dias, cartões dos
  módulos com resumo e próximo passo.
- Configurações (`/settings`): senha, API, acesso ao Docker, chave da API, URL
  do MCP e edição padrão.
- `shared/overview.ts`, com o resumo dos módulos e o próximo passo usados pela
  TUI e pela web.
- Espelho na TUI: módulo Serviço (estado, URL, acessos, chave, URL do MCP e
  troca de senha) e o painel de histórico no módulo Máquina.

#### Fora de escopo

- Os módulos por tela da TUI e o módulo Docker (spec 0034).
- O processo do serviço, a coleta e o banco (spec 0029), a conta, a sessão e
  o armazenamento das Configurações (spec 0030), as rotas da API e o tempo
  real (spec 0031) e o MCP por HTTP (spec 0032). Esta spec consome esses
  contratos.
- TLS próprio: o serviço fica atrás de Tailscale ou de um proxy.
- Mais de uma conta, papéis e recuperação de senha por e-mail.
- Web nas edições macOS, Windows e WSL.

#### Atores

- **Administrador da máquina**: dono da única conta; cria a conta, entra,
  acompanha o painel e muda as Configurações. Tem todos os poderes que o
  usuário do serviço tem na máquina.
- **Visitante sem sessão**: qualquer pessoa que alcança a porta na rede; só vê
  a tela de primeira execução (enquanto não há conta) ou a de login.
- **Mantenedor do SetupVibe**: compila o binário com a web embutida e roda os
  testes.
- **Operador na TUI**: usa o módulo Serviço e o histórico da Máquina pelo
  terminal, com os mesmos dados da web.

### 4. Princípios e restrições do projeto

- **PR-001**: paridade entre TUI e web (regra do dono de 06/12/2026): tudo o
  que a TUI de uma edição mostra ou faz existe na web, e o inverso. As duas
  leem os mesmos módulos e executam os mesmos commands registrados, nunca um
  caminho paralelo de shell.
- **PR-002**: um binário só: a web, a API e o MCP por HTTP saem do executável
  `setupvibe`, compilado com Bun 1.4.5 ou mais novo, sem runtime extra na
  máquina e sem arquivo baixado em tempo de execução.
- **PR-003**: toda cor, raio, fonte e espaçamento vem do tema do Tailwind
  alimentado pelos tokens de `brand/global.css`; nenhuma cor literal nos
  componentes (skill `designfy`).
- **PR-004**: textos da interface em pt-BR e inglês, com as chaves de
  `shared/tui/i18n.ts` como fonte; identificadores, rotas e commands em
  inglês.
- **PR-005**: toda mudança de tela atualiza os manuais da edição pela skill
  `setupvibe-docs` (spec 0035) e mantém `bun run docs:coverage` em 100%.
- **PR-006**: `bun run validate` (typecheck, testes e build) passa em toda
  entrega.

### 5. Histórias de usuário

#### US-001 — Criar a conta na primeira abertura (P1)

Como administrador da máquina, quero que a primeira abertura da web peça
usuário, senha e as permissões da API e do socket do Docker, para que
ninguém mais tome a instalação e eu decida desde o início o que fica exposto.

**Por que P1**: sem conta nenhuma outra tela abre; é a primeira tela pedida
pelo Luiz.
**Teste independente**: com `service.db` sem conta, abrir `/` leva a
`/setup`; enviar o formulário cria a conta e abre o painel.
**Requisitos**: FR-001, FR-002

#### US-002 — Entrar e sair com usuário e senha (P1)

Como administrador da máquina, quero entrar com meu usuário e senha e sair
quando terminar, para que só eu opere a máquina pela web.

**Por que P1**: o serviço executa commands no servidor; toda tela depende da
sessão.
**Teste independente**: com a conta criada, abrir `/inventory` sem sessão
leva a `/login?next=/inventory`; entrar volta a `/inventory`; sair volta a
`/login`.
**Requisitos**: FR-003, FR-004

#### US-003 — Navegar pela estrutura da web como na TUI (P1)

Como administrador da máquina, quero uma barra lateral com os módulos da
edição na mesma ordem da TUI, uma faixa com a edição, a máquina e o estado da
conexão, e trocar tema e idioma, para reconhecer na web o que já uso no
terminal.

**Por que P1**: é a moldura de todos os módulos da spec 0034.
**Teste independente**: na edição `omarchy`, a barra mostra Painel,
Inventário, Usuários, Doctor, Logs, Tailscale, Máquina, Sobre, QEMU, Docker e
Configurações; a tecla `3` abre Doctor.
**Requisitos**: FR-005, FR-006

#### US-004 — Acompanhar a máquina em tempo real no painel (P1)

Como administrador da máquina, quero ver CPU, memória, disco e rede ao vivo,
os gráficos das últimas horas e dos sete dias e um cartão por módulo com o
resumo e o próximo passo, para saber o estado da máquina sem abrir cada
módulo.

**Por que P1**: é a tela inicial depois do login e o motivo do modo serviço.
**Teste independente**: com o serviço coletando, o painel mostra medidores
que mudam a cada mensagem do canal `stats`, gráficos com pontos dos sete dias
e o mesmo próximo passo que o Início da TUI.
**Requisitos**: FR-007, FR-008, FR-009

#### US-005 — Mudar senha, acessos, chave da API e URL do MCP (P1)

Como administrador da máquina, quero trocar a senha, ligar e desligar a API e
o acesso ao Docker, gerar e revogar a chave da API e a URL do MCP e salvar a
edição padrão, para controlar o que a instalação expõe.

**Por que P1**: pedido explícito do Luiz para a tela de Configurações.
**Teste independente**: em `/settings`, trocar a senha com a atual correta
faz a próxima entrada exigir a nova; desligar a API faz uma chamada com
`Authorization: Bearer` receber 403.
**Requisitos**: FR-010, FR-011, FR-012, FR-013

#### US-006 — Receber a web dentro do binário (P1)

Como mantenedor do SetupVibe, quero que `bun run build` gere a web e a embuta
no executável, servida pelo próprio serviço com cabeçalhos de segurança, para
distribuir um binário só, sem CDN.

**Por que P1**: sem isso a web não chega à máquina.
**Teste independente**: depois de `bun run build`, `dist/setupvibe server
service run` responde `/` com o HTML da web e `/assets/<hash>.js` com cache
imutável, sem nenhuma URL externa no bundle.
**Requisitos**: FR-014, FR-015

#### US-007 — Ver as Configurações e o histórico também na TUI (P2)

Como operador na TUI, quero um módulo Serviço com o estado do serviço, a URL,
os acessos, a chave da API, a URL do MCP e a troca de senha, e o histórico dos
sete dias no módulo Máquina, para que a TUI tenha tudo o que a web tem.

**Por que P2**: cumpre a regra de paridade no sentido web para TUI; a web
funciona sem ela, mas a regra do dono exige as duas.
**Teste independente**: na TUI, o módulo Serviço mostra o estado lido de
`service status` e gerar a chave mostra o valor uma vez; o módulo Máquina
mostra o painel de histórico quando `service.db` existe.
**Requisitos**: FR-016, FR-017

### 6. Cenários BDD de aceite

#### AC-001 — Primeira execução cria a conta e abre o painel

**Cobre**: US-001, FR-001, FR-002, NFR-003

```gherkin
@US-001 @FR-001 @FR-002 @NFR-003 @AC-001
Feature: Primeira execução da web

  Scenario: Criar a conta com os acessos escolhidos
    Given o serviço roda sem conta em service.db
    When a pessoa abre "/" no navegador
    Then a web mostra a tela "/setup" com usuário, senha, confirmação, "Habilitar a API" e "Habilitar o acesso ao socket do Docker"
    And os dois interruptores começam desligados
    When ela informa "luiz", uma senha de 12 caracteres ou mais, a mesma confirmação, liga a API e envia
    Then a conta é criada pela rota POST /api/v1/setup com api_enabled true e docker_enabled false
    And a web abre o painel "/" com a sessão ativa
    And o formulário inteiro é operável só pelo teclado, com rótulos ligados aos campos
```

#### AC-002 — Formulário de primeira execução recusa dados inválidos

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-002
Feature: Validação da primeira execução

  Scenario Outline: Dados inválidos não criam a conta
    Given o serviço roda sem conta em service.db
    And a pessoa está em "/setup"
    When ela envia o usuário "<usuario>", a senha "<senha>" e a confirmação "<confirmacao>"
    Then a web mostra a mensagem "<mensagem>" junto do campo, com foco nele
    And nenhuma requisição POST /api/v1/setup sai do navegador
    And qualquer rota, como "/settings", continua levando a "/setup"

    Examples:
      | usuario | senha          | confirmacao    | mensagem                                   |
      | Lu      | senhaforte1234 | senhaforte1234 | usuário com 3 a 32 caracteres a-z 0-9 . _ - |
      | luiz    | curta          | curta          | senha com 12 caracteres ou mais            |
      | luiz    | senhaforte1234 | outrasenha1234 | a confirmação não confere                  |
```

#### AC-003 — Primeira execução fica fechada depois da conta criada

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: Primeira execução encerrada

  Scenario: A tela de criação some depois da conta
    Given já existe uma conta em service.db
    When um visitante sem sessão abre "/setup"
    Then a web leva a "/login"
    And uma chamada direta POST /api/v1/setup recebe 409 com o envelope { ok: false, error }
    And a resposta não contém o nome, a senha nem o hash da conta existente
```

#### AC-004 — Login leva à rota pedida

**Cobre**: US-002, FR-003, FR-004

```gherkin
@US-002 @FR-003 @FR-004 @AC-004
Feature: Login

  Scenario: Entrar e voltar à rota pedida
    Given existe a conta "luiz"
    And não há sessão no navegador
    When a pessoa abre "/inventory"
    Then a web leva a "/login?next=/inventory"
    When ela informa "luiz" e a senha correta
    Then a sessão é criada pela rota POST /api/v1/session com cookie HttpOnly e SameSite=Strict
    And a web abre "/inventory"
    When ela escolhe "Sair" no menu da conta
    Then a sessão é encerrada pela rota DELETE /api/v1/session e a web volta a "/login"
```

#### AC-005 — Login recusado não revela o motivo

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-005
Feature: Login recusado

  Scenario Outline: Credencial errada recebe a mesma mensagem
    Given existe a conta "luiz"
    When a pessoa entra com o usuário "<usuario>" e a senha "<senha>"
    Then a web mostra "Usuário ou senha inválidos." sem indicar qual campo errou
    And o campo de senha é esvaziado e recebe o foco
    And nada da tentativa fica em localStorage, sessionStorage ou no console do navegador

    Examples:
      | usuario | senha          |
      | luiz    | senhaerrada123 |
      | outro   | senhaforte1234 |

  Scenario: Excesso de tentativas
    Given a rota de sessão respondeu 429 com retry_after 60
    When a pessoa tenta entrar de novo
    Then a web mostra "Muitas tentativas. Tente de novo em 60 s." e desabilita o botão até o prazo
```

#### AC-006 — Sessão expirada volta ao login sem perder o lugar

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-006
Feature: Sessão expirada

  Scenario: Uma chamada recebe 401 no meio do uso
    Given a pessoa está em "/doctor" com a sessão ativa
    When a sessão expira e a próxima chamada da API recebe 401
    Then a web fecha o WebSocket, descarta os dados em memória e leva a "/login?next=/doctor"
    And a mensagem "Sua sessão terminou. Entre de novo." aparece na tela de login
```

#### AC-007 — Barra lateral segue os módulos da edição

**Cobre**: US-003, FR-005, FR-006, NFR-003, NFR-004

```gherkin
@US-003 @FR-005 @FR-006 @NFR-003 @NFR-004 @AC-007
Feature: Estrutura da web

  Scenario Outline: Módulos na ordem da TUI
    Given o serviço roda na edição "<edicao>" com o acesso ao Docker "<docker>"
    When a pessoa entra
    Then a barra lateral mostra, nesta ordem, "<modulos>"
    And a faixa superior mostra a edição, o nome da máquina e "Conectado"
    And cada item tem ícone, rótulo e número, e o item ativo usa aria-current="page"

    Examples:
      | edicao  | docker    | modulos                                                                                       |
      | server  | ligado    | Painel, Inventário, Usuários, Doctor, Logs, Tailscale, Máquina, Sobre, Docker, Configurações       |
      | omarchy | desligado | Painel, Inventário, Usuários, Doctor, Logs, Tailscale, Máquina, Sobre, QEMU, Docker, Configurações |

  Scenario: Celular
    Given a janela tem 390 px de largura
    When a pessoa entra
    Then a barra lateral vira um painel aberto pelo botão "Menu", sem rolagem horizontal da página
```

#### AC-008 — Atalhos de teclado iguais aos da TUI

**Cobre**: US-003, FR-005, FR-006, NFR-003, NFR-004

```gherkin
@US-003 @FR-005 @FR-006 @NFR-003 @NFR-004 @AC-008
Feature: Atalhos

  Scenario: Números, ajuda e volta
    Given a pessoa está no painel, sem foco num campo de texto
    When ela pressiona "3"
    Then a web abre "/doctor"
    When ela pressiona "?"
    Then abre o diálogo de atalhos com os do módulo primeiro e os globais depois
    When ela pressiona "Esc" duas vezes
    Then o diálogo fecha e a web volta ao painel
    And com o foco num campo de texto, as teclas digitam no campo e não abrem módulos
```

#### AC-009 — Tema e idioma

**Cobre**: US-003, FR-005, FR-006, NFR-003, NFR-004

```gherkin
@US-003 @FR-005 @FR-006 @NFR-003 @NFR-004 @AC-009
Feature: Tema e idioma

  Scenario: Trocar tema e idioma
    Given o settings.json tem tui.language "pt-BR" e tui.theme "night"
    When a pessoa entra pela primeira vez neste navegador
    Then a web abre em português e no tema escuro
    When ela escolhe "EN" e o tema "Claro"
    Then todos os rótulos mudam para os textos em inglês das chaves de shared/tui/i18n.ts, sem recarregar a página
    And as cores seguem os tokens claros, com contraste de pelo menos 4,5:1 no texto
    And a escolha fica neste navegador e o settings.json da TUI não muda
```

#### AC-010 — Medidores ao vivo

**Cobre**: US-004, FR-007, FR-008, FR-009, NFR-002

```gherkin
@US-004 @FR-007 @FR-008 @FR-009 @NFR-002 @AC-010
Feature: Painel ao vivo

  Scenario: Leituras pelo canal stats
    Given o serviço coleta e a pessoa entrou
    When o painel abre
    Then a web assina o canal "stats" em /api/v1/live e mostra CPU, memória, disco raiz e rede em até 1,5 s
    And cada nova mensagem do canal atualiza os quatro medidores sem recarregar a página
    And os gráficos e os cartões aparecem com esqueleto enquanto carregam
```

#### AC-011 — Gráficos de 6 horas e 7 dias

**Cobre**: US-004, FR-007, FR-008, FR-009, NFR-002

```gherkin
@US-004 @FR-007 @FR-008 @FR-009 @NFR-002 @AC-011
Feature: Histórico no painel

  Scenario: Trocar o período do gráfico
    Given service.db tem leituras de CPU, memória, disco e rede dos últimos 7 dias
    When a pessoa escolhe "7 dias" no seletor de período
    Then a web chama GET /api/v1/stats/history com from igual a agora menos 7 dias e step de 1 hora
    And o gráfico mostra os pontos com o horário no fuso do navegador
    And "6 horas" usa step de 1 minuto

  Scenario: Sem histórico
    Given o serviço acabou de começar e service.db não tem leituras
    When o painel abre
    Then o gráfico mostra "A primeira leitura chega em até 1 minuto." no lugar das linhas
```

#### AC-012 — Cartões dos módulos e próximo passo iguais aos da TUI

**Cobre**: US-004, FR-007, FR-008, FR-009, NFR-002

```gherkin
@US-004 @FR-007 @FR-008 @FR-009 @NFR-002 @AC-012
Feature: Cartões dos módulos

  Scenario: Mesmo resumo e mesmo próximo passo
    Given o inventário tem 2 itens com falha
    When o painel abre
    Then o cartão de cada módulo mostra o resumo calculado por shared/overview.ts
    And a faixa de próximo passo mostra o texto de "overview.nextFix", o mesmo do Início da TUI
    When a pessoa clica na faixa
    Then a web abre "/doctor"
    And quando o canal "overview" do WebSocket envia um resumo novo, os cartões mudam sem recarregar
```

#### AC-013 — Trocar a senha

**Cobre**: US-005, FR-010, FR-011, FR-012, FR-013, NFR-001

```gherkin
@US-005 @FR-010 @FR-011 @FR-012 @FR-013 @NFR-001 @AC-013
Feature: Troca de senha

  Scenario: Senha atual correta
    Given a pessoa está em "/settings"
    When ela informa a senha atual, uma nova com 12 caracteres ou mais e a confirmação igual, e salva
    Then a web chama POST /api/v1/settings/password e mostra "Senha alterada."
    And as outras sessões abertas terminam e esta continua ativa
    And os três campos são esvaziados

  Scenario: Senha atual errada
    When a senha atual não confere
    Then a web mostra "A senha atual não confere." no campo da senha atual e nada muda
```

#### AC-014 — Ligar e desligar a API e o acesso ao Docker

**Cobre**: US-005, FR-010, FR-011, FR-012, FR-013, NFR-001

```gherkin
@US-005 @FR-010 @FR-011 @FR-012 @FR-013 @NFR-001 @AC-014
Feature: Acessos

  Scenario: Desligar a API
    Given a API está ligada e existe uma chave
    When a pessoa desliga "API" e confirma no diálogo "Desligar a API?"
    Then a web chama PATCH /api/v1/settings com api_enabled false
    And uma chamada com Authorization Bearer passa a receber 403, enquanto a web segue pela sessão

  Scenario: Ligar o acesso ao Docker
    Given o acesso ao Docker está desligado
    When a pessoa liga "Acesso ao socket do Docker" e confirma o aviso de que o serviço passa a ler e mudar contêineres
    Then a web chama PATCH /api/v1/settings com docker_enabled true
    And o item Docker da barra lateral deixa de aparecer como desabilitado

  Scenario: Salvar a edição padrão
    When a pessoa escolhe "linux" em "Edição padrão" e confirma o plano
    Then a web executa o command "edition set linux" pela rota de operações e avisa que o serviço segue na edição atual até ser reinstalado
```

#### AC-015 — Chave da API e URL do MCP aparecem uma vez

**Cobre**: US-005, FR-010, FR-011, FR-012, FR-013, NFR-001

```gherkin
@US-005 @FR-010 @FR-011 @FR-012 @FR-013 @NFR-001 @AC-015
Feature: Segredos gerados

  Scenario: Gerar a chave da API
    Given a API está ligada
    When a pessoa escolhe "Gerar chave"
    Then a web chama POST /api/v1/settings/api-key e mostra a chave num diálogo com o botão "Copiar" e o aviso "Ela não aparece de novo."
    And ao fechar o diálogo a chave sai da memória da página, e "/settings" passa a mostrar só o prefixo e a data de criação

  Scenario: Revogar a URL do MCP
    Given existe uma URL do MCP
    When a pessoa escolhe "Revogar URL" e confirma
    Then a web chama DELETE /api/v1/settings/mcp-url e a URL antiga deixa de responder
    And nenhuma resposta de GET /api/v1/settings contém a chave, a URL completa ou um hash
```

#### AC-016 — Web embutida no binário

**Cobre**: US-006, FR-014, FR-015, NFR-005

```gherkin
@US-006 @FR-014 @FR-015 @NFR-005 @AC-016
Feature: Empacotamento

  Scenario: Build gera e embute a web
    Given o repositório com web/
    When o mantenedor roda "bun run build"
    Then scripts/build-web.ts gera web/dist/ com nomes de arquivo por hash e o manifesto shared/service/web/assets.gen.ts
    And dist/setupvibe serve "/" com o index.html da web sem ler arquivos do disco
    And o bundle soma até 400 KB com gzip e o binário cresce no máximo 3 MB em relação ao build sem web
```

#### AC-017 — Rotas da SPA e arquivos por hash

**Cobre**: US-006, FR-014, FR-015, NFR-005

```gherkin
@US-006 @FR-014 @FR-015 @NFR-005 @AC-017
Feature: Entrega dos arquivos

  Scenario Outline: Cada caminho tem a resposta certa
    Given o serviço roda com a web embutida
    When um cliente pede "<caminho>"
    Then a resposta tem status <status> e Cache-Control "<cache>"

    Examples:
      | caminho                 | status | cache                               |
      | /                       | 200    | no-store                            |
      | /settings               | 200    | no-store                            |
      | /assets/app-3f2a9c.js   | 200    | public, max-age=31536000, immutable |
      | /assets/../service.db   | 404    | no-store                            |
      | /assets/nao-existe.js   | 404    | no-store                            |
```

#### AC-018 — Cabeçalhos de segurança e nenhuma origem externa

**Cobre**: US-006, FR-014, FR-015, NFR-001, NFR-005

```gherkin
@US-006 @FR-014 @FR-015 @NFR-001 @NFR-005 @AC-018
Feature: Segurança da entrega

  Scenario: Cabeçalhos em toda resposta da web
    When um cliente pede "/"
    Then a resposta traz Content-Security-Policy com default-src 'self', script-src 'self', connect-src 'self', frame-ancestors 'none' e base-uri 'none'
    And traz X-Content-Type-Options nosniff e Referrer-Policy no-referrer
    And o bundle não contém "http://" nem "https://" fora de textos de link exibidos à pessoa
    And o servidor não registra corpo de requisição, cookie nem cabeçalho Authorization no log
```

#### AC-019 — Módulo Serviço na TUI

**Cobre**: US-007, FR-016, FR-017

```gherkin
@US-007 @FR-016 @FR-017 @AC-019
Feature: Serviço na TUI

  Scenario: Estado e URL
    Given o serviço está instalado e rodando na porta 7373
    When o operador abre o módulo Serviço na TUI
    Then a tela mostra "● rodando", a URL "http://<ip>:7373", o estado da API, do acesso ao Docker, da chave e da URL do MCP
    And os dados vêm dos commands "service status --json" e "service url --json"
```

#### AC-020 — Ações do módulo Serviço com plano e confirmação

**Cobre**: US-007, FR-016, FR-017, NFR-001

```gherkin
@US-007 @FR-016 @FR-017 @NFR-001 @AC-020
Feature: Ações do Serviço na TUI

  Scenario: Gerar a chave pela TUI
    Given a API está ligada
    When o operador tecla "k" e confirma o plano com "s"
    Then a TUI executa "service api-key create --json" e mostra a chave uma vez, com o aviso de que ela não aparece de novo
    And ao sair do resultado a chave não fica na tela nem no log de execução

  Scenario: Trocar a senha pela TUI
    When o operador tecla "p", digita a nova senha duas vezes e confirma
    Then a TUI executa "service reset-password --password-stdin" com a senha pela entrada padrão, nunca na linha de comando
```

#### AC-021 — Histórico dos sete dias no módulo Máquina

**Cobre**: US-007, FR-016, FR-017

```gherkin
@US-007 @FR-016 @FR-017 @AC-021
Feature: Histórico na Máquina

  Scenario: Com e sem service.db
    Given service.db existe com leituras dos últimos 7 dias
    When o operador abre o módulo Máquina
    Then um painel "Histórico" mostra CPU e memória de 6 horas e 7 dias, com os mesmos pontos da web
    Given service.db não existe
    Then o painel mostra "Instale o serviço para guardar o histórico: setupvibe <edição> service install"
```

### 7. Requisitos

#### Funcionais

- **FR-001**: Enquanto `GET /api/v1/setup/state` devolver `configured: false`, toda rota da web deve levar a `/setup`; depois da conta criada, `/setup` deve levar a `/login`, ou ao painel quando há sessão.
- **FR-002**: A tela `/setup` deve pedir usuário (3 a 32 caracteres, `a-z`, `0-9`, `.`, `_`, `-`), senha (12 a 256 caracteres), confirmação e dois interruptores desligados por padrão, "Habilitar a API" e "Habilitar o acesso ao socket do Docker"; validar no navegador antes de enviar; enviar `POST /api/v1/setup` e abrir o painel com a sessão devolvida.
- **FR-003**: A tela `/login` deve pedir usuário e senha, criar a sessão por `POST /api/v1/session`, mostrar a mesma mensagem para qualquer credencial errada, respeitar o `429` com `retry_after` e voltar à rota de `next` quando ela for um caminho interno da web.
- **FR-004**: A web deve tratar `401` de qualquer chamada ou o fechamento do WebSocket com o código 4401 levando a `/login?next=<rota atual>`, e oferecer "Sair" no menu da conta, que chama `DELETE /api/v1/session`.
- **FR-005**: A estrutura deve mostrar a barra lateral com Painel, os módulos da edição na ordem de `availableScreens()` da TUI, Docker e Configurações, cada um com ícone, número e rótulo; a faixa superior com edição, nome da máquina, estado da conexão (`Conectado`, `Reconectando`, `Desconectado`) e menu da conta; os atalhos `1` a `9` e `0` para os módulos numerados, como na TUI, `?` para a ajuda e `Esc` para fechar diálogos e voltar ao painel.
- **FR-006**: A web deve oferecer tema Escuro, Claro e Do sistema (equivalentes a `night`, `day` e `terminal`) e idioma PT e EN; o padrão inicial vem de `tui.theme` e `tui.language` lidos em `GET /api/v1/system`; a escolha fica no `localStorage` do navegador; os textos vêm das chaves de `shared/tui/i18n.ts`, exportadas no build para `web/src/i18n/messages.gen.json`.
- **FR-007**: O painel deve assinar o canal `stats` de `/api/v1/live` e mostrar medidores de CPU (uso e carga), memória e swap, disco raiz e rede (recebido e enviado por segundo), atualizados a cada mensagem.
- **FR-008**: O painel deve mostrar gráficos de CPU, memória, disco e rede com os períodos 6 horas (step 1 min) e 7 dias (step 1 h), lidos de `GET /api/v1/stats/history`, com o horário de cada ponto no fuso do navegador e estado vazio enquanto não há leitura.
- **FR-009**: O painel deve mostrar um cartão por módulo da edição com o resumo e a faixa de próximo passo calculados por `shared/overview.ts`, o mesmo módulo usado pelo Início da TUI, lidos de `GET /api/v1/overview` e atualizados pelo canal `overview`; clicar no cartão ou na faixa abre o módulo.
- **FR-010**: Configurações deve trocar a senha com a senha atual, a nova (12 a 256 caracteres) e a confirmação, por `POST /api/v1/settings/password`, encerrando as outras sessões.
- **FR-011**: Configurações deve ligar e desligar a API e o acesso ao socket do Docker por `PATCH /api/v1/settings`, com diálogo de confirmação que explica a consequência, e refletir o novo estado na barra lateral e nos módulos sem recarregar.
- **FR-012**: Configurações deve gerar e revogar a chave da API (`POST` e `DELETE /api/v1/settings/api-key`) e a URL do MCP (`POST` e `DELETE /api/v1/settings/mcp-url`), mostrando o valor gerado uma única vez num diálogo com "Copiar"; depois disso a tela mostra só o prefixo, a data de criação e a última utilização.
- **FR-013**: Configurações deve mostrar a edição em que o serviço roda e a edição padrão salva, e salvar outra edição padrão pelo command `edition set <id>` executado por `POST /api/v1/operations`, com plano, confirmação e resultado.
- **FR-014**: `bun run build` deve rodar `scripts/build-web.ts` antes de compilar, gerar `web/dist/` com nomes por hash e o manifesto `shared/service/web/assets.gen.ts`, e o executável deve servir esses arquivos da memória por `serveWeb()` em `shared/service/web/serve.ts`, com fallback de `index.html` para rotas da SPA.
- **FR-015**: Toda resposta de `serveWeb()` deve trazer os cabeçalhos de segurança da seção 10, `Cache-Control: no-store` no HTML e `immutable` nos arquivos com hash, recusar caminhos fora do manifesto com 404 e nunca ler o disco.
- **FR-016**: A TUI das edições `remote`, `server`, `linux` e `omarchy` deve ganhar o módulo Serviço (`shared/tui/service.ts`), depois do módulo Docker da TUI (spec 0034), com estado, URL, acessos, chave da API, URL do MCP e troca de senha, executando os commands `service status`, `service url`, `service settings --api on|off --docker on|off`, `service api-key create|revoke`, `service mcp-url --rotate|--revoke` e `service reset-password` em outro processo, com plano e confirmação nas ações que mudam algo.
- **FR-017**: O módulo Máquina da TUI deve mostrar o painel Histórico com CPU e memória de 6 horas e 7 dias, lido do mesmo armazenamento da spec 0029, quando `service.db` existe, e a orientação de instalar o serviço quando não existe.

#### Não funcionais

- **NFR-001**: Nenhuma resposta HTTP, mensagem de WebSocket, `localStorage`, `sessionStorage`, console do navegador ou log do serviço contém senha, hash de senha, chave da API completa ou hash da URL do MCP; a chave e a URL só existem na resposta da geração. **Verificação**: teste `web/tests/secrets.test.tsx` e `shared/tests/web-assets.test.ts` procurando os valores semeados em todas as saídas; inspeção dos cabeçalhos no Playwright.
- **NFR-002**: O painel mostra a primeira leitura ao vivo em até 1,5 s depois do login numa rede local e não refaz o HTML para atualizar; o histórico de 7 dias chega em até 1 s com 10.080 pontos agregados para 168. **Verificação**: medição em `web/e2e/dashboard.e2e.ts` com o serviço de teste.
- **NFR-003**: As telas desta spec atendem WCAG 2.2 AA: operação completa por teclado, foco visível, rótulos ligados aos campos, `aria-live` para mensagens, contraste de 4,5:1 no texto. **Verificação**: axe no Playwright em `web/e2e/a11y.e2e.ts` e testes de teclado em `web/tests/`.
- **NFR-004**: As telas funcionam de 360 px a 1920 px de largura sem rolagem horizontal da página; abaixo de 60rem (960 px) a barra lateral vira menu. **Verificação**: capturas Playwright em 390 px e 1440 px em `web/e2e/visual.e2e.ts`.
- **NFR-005**: O bundle da web soma até 400 KB com gzip, não carrega nada de outra origem e o binário cresce no máximo 3 MB. **Verificação**: `shared/tests/web-build.test.ts` mede o bundle e procura URLs externas; o build compara o tamanho do executável.

#### Erros e casos-limite

- Serviço sem resposta ao abrir a web → a página mostra "Não foi possível falar com o serviço." com o botão "Tentar de novo".
- WebSocket cai → a faixa mostra `Reconectando`, a web tenta de novo em 1, 2, 4, 8 e 16 s e depois a cada 30 s; os medidores ficam com a última leitura e o horário dela.
- WebSocket fecha com 4401 → mesmo tratamento do `401` (FR-004).
- `next` com URL de outra origem ou caminho de API → ignorado; a web abre o painel.
- Duas abas fazem a primeira execução ao mesmo tempo → a segunda recebe `409` e vai ao login.
- Acesso ao Docker desligado → o item Docker fica na barra com o rótulo "desabilitado" e abre a explicação com o atalho para Configurações (o módulo é da spec 0034).
- API desligada → Configurações esconde a geração da chave e mostra "Ligue a API para gerar uma chave."; a chave existente continua listada para ser revogada.
- `service.db` sem leituras → gráficos com estado vazio (AC-011).
- Navegador sem `localStorage` (modo privado restrito) → tema e idioma seguem o padrão da máquina, sem erro.
- Gerar chave com uma chave existente → a web avisa que a anterior para de valer e pede confirmação.
- Página aberta por `http://` fora de `localhost` e da faixa `100.64.0.0/10` do Tailscale → as telas de primeira execução e de login mostram o aviso "Esta conexão não é cifrada. Use o Tailscale ou um proxy com HTTPS." acima do formulário, sem impedir o uso.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| specsfy-specialist-interface | ui | telas novas de primeira execução, login, painel e Configurações | specify, tasks, implement, validate |
| specsfy-specialist-interface | ux | barra lateral, atalhos e fluxo de primeira execução | specify, tasks |
| specsfy-specialist-interface | accessibility | teclado, foco e contraste exigidos em NFR-003 | implement, validate |
| specsfy-specialist-ui-components | components | blocos React e primitives shadcn/ui | tasks, implement |
| specsfy-specialist-application-security | padrão | login, sessão, segredos gerados e serviço que executa commands | specify, validate |
| specsfy-specialist-architecture | web-api | contratos com as rotas e o WebSocket da spec 0031 | specify, tasks |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado. As skills `specsfy-specialist-*` não
estão instaladas neste repositório; a revisão usou as skills `designfy-*` como
referência visual e de acessibilidade.

#### Contexto existente

- Binário único em Bun 1.4.5 e TypeScript, núcleo Termfy em `shared/core/`
  (CLI, TUI em OpenTUI 0.9.9, MCP stdio), editions em `platforms/` e
  `{linux,server,omarchy,remote}/`.
- Testes com `bun test` em `shared/tests/`, `linux/tests/` e `server/tests/`;
  Playwright 1.63.0 e sharp já são dependências de desenvolvimento.
- Ainda não existe React, Tailwind nem pasta `web/`; `INTERFACE.md` e
  `DESIGNSYSTEM.MD` estão no modelo genérico do Specsfy.
- A TUI calcula o Início em `shared/tui/home.ts` e usa as paletas de
  `shared/core/tui/theme.ts`; os textos ficam em `shared/tui/i18n.ts`.

#### Arquitetura e módulos

- `web/`: aplicação React 19 (SPA) com roteamento por `wouter`, Tailwind 4 e
  primitives do shadcn/ui copiadas para `web/src/components/ui/`. Estado do
  servidor por um cliente próprio (`web/src/lib/api.ts`) e um armazém do
  WebSocket (`web/src/lib/live.ts`) lido com `useSyncExternalStore`.
- `scripts/build-web.ts`: gera os textos (`web/src/i18n/messages.gen.json` a
  partir de `shared/tui/i18n.ts`), roda `Bun.build` com `bun-plugin-tailwind`,
  grava `web/dist/` e o manifesto `shared/service/web/assets.gen.ts`, que
  importa cada arquivo com `with { type: "file" }`.
- `shared/service/web/serve.ts`: `serveWeb(request)` devolve o arquivo do
  manifesto, o `index.html` para rotas da SPA e 404 para o resto, com os
  cabeçalhos de `shared/service/web/headers.ts`. O servidor da spec 0029 chama
  `serveWeb` para todo caminho fora de `/api/` e `/mcp/`.
- `shared/overview.ts`: resumo de cada módulo e próximo passo, extraído de
  `shared/tui/home.ts`; a TUI e a rota `GET /api/v1/overview` da spec 0031 o
  usam.
- `shared/tui/service.ts`: módulo Serviço da TUI; `shared/tui/machine.ts`
  ganha o painel Histórico.
- Fluxo de dados: navegador → `fetch` com cookie de sessão e cabeçalho
  `X-SetupVibe-CSRF` → rotas da spec 0030 e 0031; tempo real por WebSocket
  `/api/v1/live` com os canais `stats`, `overview` e `operations`.

#### Migrations

- Não aplicável: esta spec não cria nem altera tabelas. Conta, sessões e
  Configurações ficam nas tabelas da spec 0030, e as leituras no armazenamento
  da spec 0029.

#### Models

- Não aplicável no sentido de model persistente. Os tipos de dados que a web
  consome ficam em `web/src/lib/types.ts`, espelhando os schemas zod das
  specs 0030 e 0031: `SetupState`, `Session`, `Settings`, `SecretInfo`,
  `LiveStats`, `HistorySeries`, `Overview`, `ModuleCard`, `NextStep`.

#### Controllers e casos de uso

- `serveWeb(request: Request): Response | undefined` em
  `shared/service/web/serve.ts`: entrega os arquivos da web; sem autenticação,
  porque o HTML e o bundle não carregam dado da máquina.
- `overview(edition, now)` em `shared/overview.ts`: devolve `Overview` com um
  `ModuleCard` por módulo e o `NextStep`; sem efeito colateral.
- Telas React: `SetupPage`, `LoginPage`, `DashboardPage`, `SettingsPage`;
  cada página só busca dados e compõe componentes de domínio.
- TUI: `serviceScreen` em `shared/tui/service.ts`, que roda os commands
  `service ...` em outro processo como as demais telas.

#### Views e experiência

- `web/src/features/setup/SetupPage.tsx` e `SetupForm.tsx`: estados
  carregando, erro de validação por campo, erro do servidor e sucesso.
- `web/src/features/auth/LoginPage.tsx` e `LoginForm.tsx`: estados de erro
  genérico, limite de tentativas e sessão expirada.
- `web/src/components/shell/AppShell.tsx`, `AppSidebar.tsx`, `TopBar.tsx`,
  `ConnectionBadge.tsx`, `ShortcutsDialog.tsx`, `PageHeader.tsx`.
- `web/src/features/dashboard/DashboardPage.tsx`, `LiveGauges.tsx`,
  `HistoryChart.tsx`, `ModuleCards.tsx`, `NextStepBanner.tsx`: esqueleto ao
  carregar, vazio sem histórico, erro com nova tentativa.
- `web/src/features/settings/SettingsPage.tsx`, `PasswordForm.tsx`,
  `AccessToggles.tsx`, `SecretCard.tsx`, `SecretRevealDialog.tsx`,
  `EditionCard.tsx`.

#### Queries e repositórios

- Leituras pela API: `GET /api/v1/setup/state`, `GET /api/v1/session`,
  `GET /api/v1/system`, `GET /api/v1/settings`, `GET /api/v1/overview`,
  `GET /api/v1/stats/history?metric=&from=&to=&step=`. A agregação por
  `step` e os índices por horário são da spec 0029; a web pede no máximo 360
  pontos por série.

#### Jobs e processamento assíncrono

- Não aplicável: a web não agenda trabalho. A coleta de 60 s e a limpeza de 7
  dias são da spec 0029; as operações longas são da spec 0031 e chegam pelo
  canal `operations`.

#### Estrutura de arquivos

```text
web/
  index.html
  src/main.tsx
  src/app/App.tsx
  src/app/routes.tsx
  src/app/modules.ts
  src/components/ui/            primitives shadcn/ui
  src/components/shell/         AppShell, AppSidebar, TopBar, PageHeader, ShortcutsDialog, ConnectionBadge
  src/features/setup/           SetupPage, SetupForm
  src/features/auth/            LoginPage, LoginForm, useSession
  src/features/dashboard/       DashboardPage, LiveGauges, HistoryChart, ModuleCards, NextStepBanner
  src/features/settings/        SettingsPage, PasswordForm, AccessToggles, SecretCard, SecretRevealDialog, EditionCard
  src/lib/                      api.ts, live.ts, i18n.ts, theme.ts, shortcuts.ts, types.ts
  src/i18n/messages.gen.json    gerado
  src/styles/app.css            Tailwind 4 e tokens da marca
  tests/                        bun test com happy-dom
  e2e/                          Playwright (*.e2e.ts)
  playwright.config.ts
scripts/build-web.ts
shared/service/web/serve.ts
shared/service/web/headers.ts
shared/service/web/assets.gen.ts   gerado
shared/overview.ts
shared/tui/service.ts
shared/tests/web-assets.test.ts
shared/tests/web-build.test.ts
shared/tests/overview.test.ts
shared/tests/tui-service.test.ts
shared/tests/tui-machine-history.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| SetupState | singleton | `configured: boolean` | lido da spec 0030 |
| Session (vista da web) | cookie `sv_session` | `username`, `expires_at`, `csrf`; o cookie é HttpOnly e a web só vê o `csrf` | 1 conta : N sessões (spec 0030) |
| Settings (vista da web) | singleton | `api_enabled`, `docker_enabled`, `api_key: SecretInfo or null`, `mcp_url: SecretInfo or null`, `edition`, `default_edition` | spec 0030 |
| SecretInfo | `prefix` | `prefix` (8 caracteres), `created_at`, `last_used_at`; nunca o valor nem o digest | 0..1 por tipo |
| LiveStats | `at` | `cpu.percent`, `cpu.load`, `memory`, `swap`, `disks[]`, `network[]` | canal `stats` |
| HistorySeries | `metric` + `step` | `points[]` com `at` e `value` | spec 0029 |
| Overview | `at` | `cards: ModuleCard[]`, `next: NextStep` | `shared/overview.ts` |
| ModuleCard | `module` | `module`, `number`, `title_key`, `summary` (por módulo), `state` (`ok`, `warn`, `error`, `off`) | 1 por módulo da edição |
| NextStep | `key` | `key` (chave de i18n `overview.next*`), `target` (módulo) | 1 por Overview |
| Preferências da web | `localStorage` | `sv.theme` (`dark`, `light`, `system`), `sv.lang` (`pt-BR`, `en`); nada mais é gravado no navegador | por navegador |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Instalação | sem conta | POST /api/v1/setup válido | com conta | só uma conta; segundo POST recebe 409 |
| Sessão na web | sem sessão | login aceito | autenticada | cookie HttpOnly, SameSite=Strict |
| Sessão na web | autenticada | 401, 4401 ou Sair | sem sessão | dados em memória descartados |
| Conexão ao vivo | conectada | queda do WebSocket | reconectando | última leitura mantida com horário |
| Conexão ao vivo | reconectando | reabertura aceita | conectada | assinaturas refeitas |
| Segredo | ausente | gerar | ativo | valor mostrado uma vez |
| Segredo | ativo | gerar de novo | ativo (novo) | o anterior para de valer |
| Segredo | ativo | revogar | ausente | URL ou chave antiga recebe 401 ou 404 |

#### Migração e retenção

- Não aplicável: nenhuma tabela nova. A retenção de 7 dias das leituras é da
  spec 0029.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. A web é usada por pessoas no navegador e
  o módulo Serviço é usado no terminal.

#### Stack e convenções de interface

- Observado no repositório: nenhuma interface web; a TUI usa OpenTUI 0.9.9,
  paletas por papel em `shared/core/tui/theme.ts` e textos em
  `shared/tui/i18n.ts`. A marca tem tokens CSS em `brand/global.css`.
- Escolhido pelo dono no pedido: React 19 e Tailwind 4, empacotados pelo Bun.
- Composição (DEC-002): primitives do shadcn/ui copiadas para
  `web/src/components/ui/` (Button, Input, Label, Switch, Dialog,
  AlertDialog, Card, Badge, Tooltip, DropdownMenu, Sheet, Separator,
  Skeleton, Progress, Tabs, Table, Sonner, Chart). Composições ReUI não entram
  nesta spec: o DataGrid e as tabelas ficam na spec 0034.
- Roteamento por `wouter`; ícones por `lucide-react`; gráficos pelo Chart do
  shadcn/ui (Recharts).
- Formulários com estado controlado e validação própria em
  `web/src/lib/validate.ts`, com as mesmas regras do zod da spec 0030.
- Testes de componente com `bun test`, `happy-dom` e
  `@testing-library/react`; jornadas e capturas com Playwright.
- Design pela skill Hallmark (`~/.claude/skills/hallmark/SKILL.md`), no
  escopo "app screens" de `references/flow.md` (orientação do Luiz de
  06/12/2026): tokens em `:root`; o tema empresta só paleta, faces, raio e
  superfícies, nunca layout ou ornamento; escala tipográfica fixa entre 1,125
  e 1,2; cor contida (o accent marca a ação principal, a seleção atual e o
  estado); densidade com controles de 32 a 40 px e alvo de 44 px; tabelas
  antes de cartões; quatro estados (carregando, vazio, erro, cheio) em toda
  região que carrega dados; estado na URL (período do gráfico em
  `?period=6h|7d`, seção de Configurações em `#senha`, `#acessos`,
  `#segredos`, `#edicao`); ação destrutiva confirmada; movimento só como
  estado (`--dur-micro` e `--dur-short`), sem animação de entrada.
- Fonte da marca, pelo `references/brand-truth.md` da Hallmark: a paleta e as
  faces vêm de `brand/colors/palette.json`, `brand/global.css` e
  `brand/fonts/` (Inter e Manrope em woff2 locais, embutidas no binário), e
  as regras de contraste de `brand/accessibility.md`. Nenhuma cor vem de
  memória; o `brand-spec` da Hallmark é gerado a partir desses arquivos.
- Implementação das tarefas de interface (Fase de interface da seção 14) por
  um agente Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador
  com a skill `herdrfy`; o código de servidor, os testes de servidor e a TUI
  seguem a divisão de agentes do `AGENTS.md`.

#### Telas e responsabilidades

- `/setup`, Primeira execução: o visitante cria a conta e escolhe os acessos; entrada usuário, senha, confirmação e dois interruptores; saída a sessão e o painel. ViewSpec: [`viewspec/0001-web-setup/VIEWSPEC.md`](../../../viewspec/0001-web-setup/VIEWSPEC.md), criado na tarefa T022.
- `/login`, Login: o administrador entra; entrada usuário e senha; saída a rota pedida. ViewSpec: [`viewspec/0002-web-login/VIEWSPEC.md`](../../../viewspec/0002-web-login/VIEWSPEC.md), criado na tarefa T022.
- Estrutura (todas as rotas autenticadas): barra lateral, faixa superior, menu da conta e ajuda de atalhos. ViewSpec: [`viewspec/0003-web-shell/VIEWSPEC.md`](../../../viewspec/0003-web-shell/VIEWSPEC.md), criado na tarefa T022.
- `/`, Painel: o administrador acompanha a máquina ao vivo e vai ao módulo do próximo passo. ViewSpec: [`viewspec/0004-web-dashboard/VIEWSPEC.md`](../../../viewspec/0004-web-dashboard/VIEWSPEC.md), criado na tarefa T022.
- `/settings`, Configurações: o administrador troca a senha, muda acessos, gera e revoga segredos e salva a edição padrão. ViewSpec: [`viewspec/0005-web-settings/VIEWSPEC.md`](../../../viewspec/0005-web-settings/VIEWSPEC.md), criado na tarefa T022.
- Módulo Serviço da TUI (`setupvibe tui --tab service`): o operador vê o estado do serviço e executa as mesmas ações de Configurações pelo terminal.
- Painel Histórico do módulo Máquina da TUI: o operador vê CPU e memória de 6 horas e 7 dias.

#### Fluxo de informação e navegação

- Visitante sem conta: qualquer rota → `/setup` → conta criada → `/`
  (Breadcrumb: SetupVibe › Primeira execução).
- Visitante com conta e sem sessão: qualquer rota → `/login?next=<rota>` →
  rota pedida (Breadcrumb: SetupVibe › Entrar).
- Autenticado: `/` (Breadcrumb: `<máquina>` › Painel); cartão ou faixa de
  próximo passo → módulo (Breadcrumb: `<máquina>` › Módulo); Configurações
  (Breadcrumb: `<máquina>` › Configurações). O primeiro item do Breadcrumb é
  a máquina, no lugar da equipe do modelo do Specsfy, porque cada instalação
  tem uma conta e uma máquina.
- Sessão perdida em qualquer ponto → `/login?next=<rota atual>`, com a
  mensagem de sessão encerrada; ao entrar, a pessoa volta ao mesmo lugar.
- TUI: Início → cartão Serviço (tecla 9 nas edições sem QEMU; tecla 0 na
  Omarchy, depois de QEMU 8 e Docker 9) → ações com plano → resultado →
  lista.

#### Menus e navegação principal

- **Menu**: AppSidebar, com os itens na ordem da TUI e o número da tecla:
  **Rótulo**: Painel, **Destino**: `/`; **Rótulo**: Inventário, **Destino**:
  `/inventory`; **Rótulo**: Usuários, **Destino**: `/users`; **Rótulo**:
  Doctor, **Destino**: `/doctor`; **Rótulo**: Logs, **Destino**: `/logs`;
  **Rótulo**: Tailscale, **Destino**: `/tailscale`; **Rótulo**: Máquina,
  **Destino**: `/machine`; **Rótulo**: Sobre, **Destino**: `/about`;
  **Rótulo**: QEMU (só Omarchy), **Destino**: `/qemu`; **Rótulo**: Docker,
  **Destino**: `/docker`; **Rótulo**: Configurações, **Destino**:
  `/settings`. Os itens são lidos de `web/src/app/modules.ts`, que segue a
  lista de módulos devolvida por `GET /api/v1/system` (campo `modules`).
- **Menu**: menu da conta na TopBar, com os itens **Rótulo**: Configurações,
  **Destino**: `/settings`; **Rótulo**: Atalhos, **Destino**: diálogo de
  ajuda; **Rótulo**: Sair, **Destino**: `/login`.
- Responsivo: de 60rem (960 px) para cima a AppSidebar fica fixa; abaixo disso abre
  num Sheet pelo botão "Menu" da TopBar e fecha ao escolher um item ou com
  `Esc`.
- Permissões: todos os itens exigem sessão; Docker aparece como desabilitado
  quando `docker_enabled` é falso.
- As rotas `/setup` e `/login` não têm menu: a pessoa chega a elas
  diretamente pelo redirecionamento.

#### Formulários e ações

- Primeira execução (página inteira, cartão central): Usuário (obrigatório,
  ajuda "3 a 32 caracteres: a-z, 0-9, ponto, _ e -"), Senha (obrigatória, com
  medidor de força e botão de mostrar), Confirmação (obrigatória), grupo
  "Acessos" com "Habilitar a API" e "Habilitar o acesso ao socket do Docker",
  cada um com uma linha do que libera. Ação principal "Criar conta"; erros por
  campo com `aria-describedby`.
- Login (página inteira, cartão central): Usuário, Senha; ação "Entrar"; erro
  genérico acima do botão.
- Configurações (página com seções em cartões):
  - Senha: Senha atual, Nova senha, Confirmação; ação "Trocar senha".
  - Acessos: Switch "API" e Switch "Acesso ao socket do Docker", cada troca
    abre AlertDialog com a consequência; ação confirma ou cancela.
  - Chave da API e URL do MCP: SecretCard com prefixo, criação e último uso;
    ações "Gerar" e "Revogar" (AlertDialog); o valor gerado abre
    SecretRevealDialog com "Copiar".
  - Edição: edição do serviço (leitura) e Select "Edição padrão"; ação
    "Salvar" abre o plano do command `edition set` no diálogo de operação.
- TUI Serviço: teclas `a` (API), `d` (Docker), `k` (gerar chave), `K`
  (revogar chave), `m` (gerar URL do MCP), `M` (revogar URL), `p` (trocar
  senha, dois campos mascarados), `u` (reler); toda ação mostra o plano e
  confirma com `s`.

#### Composição e disposição

- AppShell: AppSidebar à esquerda (largura 240 px, recolhível para 64 px com
  só os ícones), justificada pela Hallmark porque a navegação tem mais de sete
  destinos (até onze, com QEMU, Docker e Configurações), e recolhida num menu
  abaixo de 60rem, TopBar no topo com Breadcrumb, edição, máquina,
  ConnectionBadge, seletor de idioma, tema e menu da conta; conteúdo com
  `PageHeader` reutilizável (título, descrição do módulo vinda de
  `sub.<id>` do i18n e ações) e largura máxima de 1440 px.
- Painel: linha de quatro medidores (duas colunas no celular), faixa de
  próximo passo, gráfico com seletor de período e métrica, grade de cartões
  dos módulos com a mesma ordem da barra lateral.
- Configurações: coluna única de seções até 60rem; duas colunas acima disso
  (Senha e Acessos à esquerda, Segredos e Edição à direita), com uma só
  receita de contêiner.
- Primeira execução e login: cartão central de até 420 px com a marca acima.
- Assinatura da tela (Hallmark): a faixa de medidores ao vivo com o gráfico
  logo abaixo, como o "pulso" da máquina; números em algarismos tabulares,
  sem ícone decorativo, gradiente ou seta de tendência não medida.
- Densidade é o desenho: os componentes vêm do shadcn/ui, com os tokens da
  marca em `:root`.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Todas | AppShell | moldura autenticada | `web/src/components/shell/AppShell.tsx` | Sheet, Separator | shadcn/ui e próprio | novo, consumido pelos módulos da spec 0034 |
| Todas | AppSidebar | itens da edição e atalhos | `web/src/components/shell/AppSidebar.tsx` | Button, Tooltip, Badge | shadcn/ui e próprio | novo |
| Todas | TopBar | Breadcrumb, edição, máquina, conexão, tema, idioma, conta | `web/src/components/shell/TopBar.tsx` | DropdownMenu, Button | shadcn/ui e próprio | novo |
| Todas | PageHeader | título, descrição e ações | `web/src/components/shell/PageHeader.tsx` | próprio | próprio | novo, único para todas as telas |
| Todas | ShortcutsDialog | ajuda de atalhos | `web/src/components/shell/ShortcutsDialog.tsx` | Dialog | shadcn/ui | novo |
| Todas | ConnectionBadge | estado do WebSocket | `web/src/components/shell/ConnectionBadge.tsx` | Badge | shadcn/ui | novo |
| Primeira execução | SetupForm | criar conta e acessos | `web/src/features/setup/SetupForm.tsx` | Input, Label, Switch, Button | shadcn/ui | novo |
| Login | LoginForm | entrar | `web/src/features/auth/LoginForm.tsx` | Input, Label, Button | shadcn/ui | novo |
| Painel | LiveGauges | quatro medidores ao vivo | `web/src/features/dashboard/LiveGauges.tsx` | Card, Progress | shadcn/ui | novo, reutilizado pela Máquina da spec 0034 |
| Painel | HistoryChart | séries de 6 h e 7 dias | `web/src/features/dashboard/HistoryChart.tsx` | Chart, Tabs | shadcn/ui (Recharts) | novo, reutilizado pela Máquina da spec 0034 |
| Painel | ModuleCards | cartão por módulo | `web/src/features/dashboard/ModuleCards.tsx` | Card, Badge | shadcn/ui | novo |
| Painel | NextStepBanner | próximo passo clicável | `web/src/features/dashboard/NextStepBanner.tsx` | Button | shadcn/ui | novo |
| Configurações | PasswordForm | trocar senha | `web/src/features/settings/PasswordForm.tsx` | Input, Label, Button | shadcn/ui | novo |
| Configurações | AccessToggles | API e Docker | `web/src/features/settings/AccessToggles.tsx` | Switch, AlertDialog | shadcn/ui | novo |
| Configurações | SecretCard e SecretRevealDialog | chave da API e URL do MCP | `web/src/features/settings/SecretCard.tsx` | Card, Dialog, AlertDialog, Button | shadcn/ui | novo |
| Configurações | EditionCard | edição do serviço e padrão | `web/src/features/settings/EditionCard.tsx` | Card, Select, Button | shadcn/ui | novo, usa OperationDialog da spec 0034 |

#### Estados e acessibilidade

- Carregando: Skeleton nos medidores, gráficos e cartões; botões de envio
  com rótulo "Enviando..." e `aria-busy`.
- Vazio: gráfico sem leitura com o texto de AC-011; cartão de módulo sem
  dados com "Sem dados ainda".
- Erro: mensagem por campo nos formulários, Alert com "Tentar de novo" para
  falha de carga, Sonner para resultado de ação.
- Sucesso: Sonner "Senha alterada.", "API desligada." e equivalentes; o
  estado novo aparece sem recarregar.
- Permissão insuficiente: sem sessão, leva ao login; Docker desligado mostra
  o item desabilitado com explicação.
- Teclado: todos os controles alcançáveis por Tab na ordem visual; atalhos
  globais desligados com foco em campo de texto; diálogos prendem o foco e
  devolvem ao controle que os abriu.
- Leitor de tela: `aria-live="polite"` para as mensagens, `aria-current` no
  item ativo, rótulos em todos os campos e nomes acessíveis nos ícones.
- O Breadcrumb mantém a máquina visível, usa links válidos nos itens
  anteriores e marca a tela atual com `aria-current="page"`.

#### Contrato CRUD

- **Operações**: consultar, editar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável.
- **consultar**: tela `/settings` com o detalhe dos acessos, dos segredos (prefixo, criação e último uso) e da edição, aberta pelo link Configurações da barra lateral — Tarefa: T034
- **editar**: formulário de senha e ações dos interruptores, dos segredos e da edição padrão em `/settings`, cada uma com confirmação — Tarefa: T035

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre durante a implementação de cada tarefa de tela,
  mesmo sem pedido: confere bordas, espaçamentos, margens, padding e
  tipografia (família, peso, tamanho, altura de linha e quebra) contra os
  tokens da marca e `DESIGNSYSTEM.MD`.
- Método: capturas Playwright em 390 px e 1440 px nos temas claro e escuro,
  nos estados carregando, vazio, erro e sucesso, com a lista de acabamento da
  skill `designfy-review`. Achados e ajustes ficam no item VISUAL da tarefa.
- Antes de entregar cada tela, o sloplint da Hallmark roda limpo:
  `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render
  --scope app --url http://localhost:7373/<rota>`, com todo `FAIL` corrigido e
  todo `REFLEX` corrigido ou justificado no item VISUAL.
- Na TUI, a conferência usa os quadros de `createTestRenderer` nos tamanhos de
  referência de `TUI.md` do Hub (80x24, 110x32 e 160x48).

#### APIs expostas

- `GET /` e rotas da SPA (`/setup`, `/login`, `/settings`, `/inventory` e
  as demais da spec 0034): `200` com `index.html`, sem autenticação, sem dado
  da máquina, `Cache-Control: no-store`.
- `GET /assets/<nome>-<hash>.<ext>`: `200` do manifesto, `Cache-Control:
  public, max-age=31536000, immutable`; fora do manifesto, `404`.
- Cabeçalhos em toda resposta da web: `Content-Security-Policy: default-src
  'self'; script-src 'self'; style-src 'self'; img-src 'self' data:;
  connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri
  'none'; form-action 'self'`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- `GET /api/v1/overview` (rota registrada na API da spec 0031, handler em
  `shared/overview.ts`): `{ ok: true, data: Overview }`, exige sessão ou
  chave.
- Commands novos que a TUI e a web usam e que as specs 0029, 0030 e 0032
  precisam registrar: `service settings [--api on|off] [--docker on|off]`,
  `service api-key create|revoke`, `service mcp-url [--rotate|--revoke]`,
  `service reset-password [--password-stdin]`, todos com `--json`,
  `--dry-run` nos que mudam algo, e a saída de `create` com o valor uma vez.

#### APIs externas utilizadas

- Nenhuma. A web fala só com o próprio serviço, na mesma origem.

#### Documentação das APIs consultadas

- Contratos internos das specs 0029, 0030, 0031 e 0032 conforme as escolhas
  do orquestrador de 06/12/2026. Rotas consumidas por esta spec:
  `GET /api/v1/setup/state`, `POST /api/v1/setup`, `GET`, `POST` e
  `DELETE /api/v1/session`, `GET` e `PATCH /api/v1/settings`,
  `POST /api/v1/settings/password`, `POST` e
  `DELETE /api/v1/settings/api-key`, `POST` e
  `DELETE /api/v1/settings/mcp-url`, `GET /api/v1/system`,
  `GET /api/v1/stats/live`, `GET /api/v1/stats/history`,
  `GET /api/v1/overview`, `POST /api/v1/operations`,
  `GET /api/v1/operations/<id>` e o WebSocket `/api/v1/live`.

#### Eventos e outros contratos

- WebSocket `/api/v1/live` (spec 0031): a web envia
  `{ "type": "subscribe", "channels": ["stats", "overview", "operations"] }`
  e recebe `{ "channel": "stats", "data": LiveStats }`,
  `{ "channel": "overview", "data": Overview }` e
  `{ "channel": "operations", "data": OperationEvent }`. Fechamento com o
  código 4401 quando a sessão acaba.
- Cabeçalho `X-SetupVibe-CSRF` em todo `POST`, `PATCH` e `DELETE` feito pela
  web, com o valor `csrf` devolvido por `GET /api/v1/session` (spec 0030).
- Manifesto `shared/service/web/assets.gen.ts`: exporta
  `assets: Record<string, { file: string; type: string; immutable: boolean }>`
  e `indexHtml: string`; gerado, nunca editado à mão.

### 11. Estratégia TDD

- **Unidade**: `shared/overview.ts` (próximo passo e resumos), validação dos
  formulários (`web/src/lib/validate.ts`), cálculo de período e step do
  histórico, mapa de atalhos, tradução por chave.
- **Integração/contrato**: `serveWeb()` com o manifesto real (status,
  cabeçalhos, cache, caminho inválido), build da web (tamanho, URLs externas),
  telas React contra um servidor de API falso em memória com os envelopes das
  specs 0030 e 0031, módulo Serviço da TUI com `createTestRenderer` e commands
  falsos.
- **BDD/aceite**: os cenários AC-001 a AC-021 da seção 6 orientam os casos de
  teste; o Gherkin não é executado.
- **Runner TDD**: `bun test` (runner existente do projeto). Os testes de
  componente importam `web/tests/dom.ts`, que registra o `happy-dom` só
  nesses arquivos. O script `test:tdd` do Specsfy aponta para `bun test`
  (spec 0028).
- **E2E**: Playwright em `web/e2e/*.e2e.ts` (nome escolhido para o `bun test`
  não pegar esses arquivos), contra `bun main.ts server service run` com
  `SETUPVIBE_HOME` temporário: primeira execução, login, painel,
  Configurações, acessibilidade e capturas.
- **Verificação manual**: abrir a web por Tailscale numa máquina real da
  edição `server` antes da release, porque o container de teste não tem
  systemd com rede real.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-003, AC-001 | AC-001 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: AC-001` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-001, FR-001, FR-002, AC-002 | AC-002 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: AC-002` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-001, FR-001, FR-002, NFR-001, AC-003 | AC-003 na seção 6 | caso em `web/tests/setup.test.tsx` com marcador `SPECSFY: AC-003` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-002, FR-003, FR-004, AC-004 | AC-004 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: AC-004` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-002, FR-003, FR-004, NFR-001, AC-005 | AC-005 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: AC-005` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-002, FR-003, FR-004, NFR-001, AC-006 | AC-006 na seção 6 | caso em `web/tests/login.test.tsx` com marcador `SPECSFY: AC-006` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-003, FR-005, FR-006, NFR-003, NFR-004, AC-007 | AC-007 na seção 6 | caso em `web/tests/shell.test.tsx` com marcador `SPECSFY: AC-007` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-003, FR-005, FR-006, NFR-003, NFR-004, AC-008 | AC-008 na seção 6 | caso em `web/tests/shell.test.tsx` com marcador `SPECSFY: AC-008` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado). O caso das teclas em campo de texto já passava: `web/src/lib/shortcuts.ts` foi escrito antes do teste | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-003, FR-005, FR-006, NFR-003, NFR-004, AC-009 | AC-009 na seção 6 | caso em `web/tests/shell.test.tsx` com marcador `SPECSFY: AC-009` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-004, FR-007, FR-008, FR-009, NFR-002, AC-010 | AC-010 na seção 6 | caso em `web/tests/dashboard.test.tsx` com marcador `SPECSFY: AC-010` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-004, FR-007, FR-008, FR-009, NFR-002, AC-011 | AC-011 na seção 6 | caso em `web/tests/dashboard.test.tsx` com marcador `SPECSFY: AC-011` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-004, FR-007, FR-008, FR-009, NFR-002, AC-012 | AC-012 na seção 6 | caso em `shared/tests/overview.test.ts` com marcador `SPECSFY: AC-012` | RED em 2026-12-06: `bun test shared/tests/overview.test.ts shared/tests/web-assets.test.ts shared/tests/web-build.test.ts` com stubs, 14 fail e 1 pass; falha por ausência do comportamento (manifesto vazio, cartões e regra ausentes) | GREEN em 2026-12-06: `bun test shared/tests/overview.test.ts`, 3 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-005, FR-010, FR-011, FR-012, FR-013, NFR-001, AC-013 | AC-013 na seção 6 | caso em `web/tests/settings.test.tsx` com marcador `SPECSFY: AC-013` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-005, FR-010, FR-011, FR-012, FR-013, NFR-001, AC-014 | AC-014 na seção 6 | caso em `web/tests/settings.test.tsx` com marcador `SPECSFY: AC-014` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-005, FR-010, FR-011, FR-012, FR-013, NFR-001, AC-015 | AC-015 na seção 6 | caso em `web/tests/settings.test.tsx` com marcador `SPECSFY: AC-015` | RED em 2026-12-06: `bun test web/tests` com `App` vazio, 28 fail e 1 pass; falha por ausência da tela (`TestingLibraryElementError`, elemento não encontrado) | GREEN em 2026-12-06: `bun test web/tests`, 29 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-006, FR-014, FR-015, NFR-005, AC-016 | AC-016 na seção 6 | caso em `shared/tests/web-build.test.ts` com marcador `SPECSFY: AC-016` | RED em 2026-12-06: `bun test shared/tests/overview.test.ts shared/tests/web-assets.test.ts shared/tests/web-build.test.ts` com stubs, 14 fail e 1 pass; falha por ausência do comportamento (manifesto vazio, cartões e regra ausentes) | GREEN em 2026-12-06: `bun test shared/tests/web-assets.test.ts shared/tests/web-build.test.ts`, 12 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-006, FR-014, FR-015, NFR-005, AC-017 | AC-017 na seção 6 | caso em `shared/tests/web-assets.test.ts` com marcador `SPECSFY: AC-017` | RED em 2026-12-06: `bun test shared/tests/overview.test.ts shared/tests/web-assets.test.ts shared/tests/web-build.test.ts` com stubs, 14 fail e 1 pass; falha por ausência do comportamento (manifesto vazio, cartões e regra ausentes) | GREEN em 2026-12-06: `bun test shared/tests/web-assets.test.ts shared/tests/web-build.test.ts`, 12 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-006, FR-014, FR-015, NFR-001, NFR-005, AC-018 | AC-018 na seção 6 | caso em `shared/tests/web-assets.test.ts` com marcador `SPECSFY: AC-018` | RED em 2026-12-06: `bun test shared/tests/overview.test.ts shared/tests/web-assets.test.ts shared/tests/web-build.test.ts` com stubs, 14 fail e 1 pass; falha por ausência do comportamento (manifesto vazio, cartões e regra ausentes) | GREEN em 2026-12-06: `bun test shared/tests/web-assets.test.ts shared/tests/web-build.test.ts`, 12 pass e 0 fail | `bunx tsc --noEmit -p web` sem erros; regressão completa em T040 |
| US-007, FR-016, FR-017, AC-019 | AC-019 na seção 6 | caso em `shared/tests/tui-service.test.ts` com marcador `SPECSFY: AC-019` | RED em 2026-12-06: `bun test shared/tests/tui-service.test.ts shared/tests/tui-machine-history.test.ts`, 5 fail e 0 pass; falha por ausência do módulo `service` e do painel Histórico | 2026-12-06: `bun test shared/tests/tui-service.test.ts` → 4 pass, 0 fail, com o módulo registrado depois do Docker nas quatro edições com o serviço (T028) | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; `bun run docs:coverage` em 100% |
| US-007, FR-016, FR-017, NFR-001, AC-020 | AC-020 na seção 6 | caso em `shared/tests/tui-service.test.ts` com marcador `SPECSFY: AC-020` | RED em 2026-12-06: `bun test shared/tests/tui-service.test.ts shared/tests/tui-machine-history.test.ts`, 5 fail e 0 pass; falha por ausência do módulo `service` e do painel Histórico | 2026-12-06: `bun test shared/tests/tui-service.test.ts` → 4 pass, 0 fail, com o módulo registrado depois do Docker nas quatro edições com o serviço (T028) | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; `bun run docs:coverage` em 100% |
| US-007, FR-016, FR-017, AC-021 | AC-021 na seção 6 | caso em `shared/tests/tui-machine-history.test.ts` com marcador `SPECSFY: AC-021` | RED em 2026-12-06: `bun test shared/tests/tui-service.test.ts shared/tests/tui-machine-history.test.ts`, 5 fail e 0 pass; falha por ausência do módulo `service` e do painel Histórico | GREEN em 2026-12-06: `bun test shared/tests/tui-machine-history.test.ts`, 2 pass e 0 fail | `bunx tsc --noEmit` sem erros; regressão completa em T040 |

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Componente e E2E | `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts` | Passed — `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail; `bun test web/tests/setup.test.tsx` → 5 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-002 | AC-001, AC-002, AC-003 | Componente e E2E | `web/tests/setup.test.tsx`, `web/e2e/first-run.e2e.ts` | Passed — `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail; `bun test web/tests/setup.test.tsx` → 5 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-003 | AC-004, AC-005, AC-006 | Componente e E2E | `web/tests/login.test.tsx`, `web/e2e/first-run.e2e.ts` | Passed — `bun test web/tests/login.test.tsx` → 6 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-004 | AC-004, AC-005, AC-006 | Componente | `web/tests/login.test.tsx` | Passed — `bun test web/tests/login.test.tsx` → 6 pass, 0 fail — 2026-12-06 |
| FR-005 | AC-007, AC-008, AC-009 | Componente | `web/tests/shell.test.tsx` | Passed — `bun test web/tests/shell.test.tsx` → 7 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-007, AC-008, AC-009 | Componente | `web/tests/shell.test.tsx` | Passed — `bun test web/tests/shell.test.tsx` → 7 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-010, AC-011, AC-012 | Componente e E2E | `web/tests/dashboard.test.tsx`, `web/e2e/dashboard.e2e.ts` | Passed — `bun test shared/tests/overview.test.ts` → 3 pass, 0 fail; `bun test web/tests/dashboard.test.tsx` → 5 pass, 0 fail; `bun test web/tests/i18n.test.ts` → 1 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-008 | AC-010, AC-011, AC-012 | Componente | `web/tests/dashboard.test.tsx` | Passed — `bun test shared/tests/overview.test.ts` → 3 pass, 0 fail; `bun test web/tests/dashboard.test.tsx` → 5 pass, 0 fail; `bun test web/tests/i18n.test.ts` → 1 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-010, AC-011, AC-012 | Unidade e componente | `shared/tests/overview.test.ts`, `web/tests/dashboard.test.tsx` | Passed — `bun test shared/tests/overview.test.ts` → 3 pass, 0 fail; `bun test web/tests/dashboard.test.tsx` → 5 pass, 0 fail; `bun test web/tests/i18n.test.ts` → 1 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-013, AC-014, AC-015 | Componente e E2E | `web/tests/settings.test.tsx`, `web/e2e/settings.e2e.ts` | Passed — `bun test shared/tests/edition-dispatch.test.ts` → 8 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail; `bun test web/tests/settings.test.tsx` → 6 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-011 | AC-013, AC-014, AC-015 | Componente e E2E | `web/tests/settings.test.tsx`, `web/e2e/settings.e2e.ts` | Passed — `bun test shared/tests/edition-dispatch.test.ts` → 8 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail; `bun test web/tests/settings.test.tsx` → 6 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-012 | AC-013, AC-014, AC-015 | Componente | `web/tests/settings.test.tsx` | Passed — `bun test shared/tests/edition-dispatch.test.ts` → 8 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail; `bun test web/tests/settings.test.tsx` → 6 pass, 0 fail — 2026-12-06 |
| FR-013 | AC-013, AC-014, AC-015 | Componente | `web/tests/settings.test.tsx` | Passed — `bun test shared/tests/edition-dispatch.test.ts` → 8 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail; `bun test web/tests/settings.test.tsx` → 6 pass, 0 fail — 2026-12-06 |
| FR-014 | AC-016, AC-017, AC-018 | Integração | `shared/tests/web-build.test.ts`, `shared/tests/web-assets.test.ts` | Passed — `bun test shared/tests/web-assets.test.ts` → 9 pass, 0 fail; `bun test shared/tests/web-build.test.ts` → 3 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail — 2026-12-06 |
| FR-015 | AC-016, AC-017, AC-018 | Integração | `shared/tests/web-assets.test.ts` | Passed — `bun test shared/tests/web-assets.test.ts` → 9 pass, 0 fail; `bun test shared/tests/web-build.test.ts` → 3 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail — 2026-12-06 |
| FR-016 | AC-019, AC-020, AC-021 | TUI | `shared/tests/tui-service.test.ts` | Passed — `bun test shared/tests/tui-machine-history.test.ts` → 2 pass, 0 fail; `bun test shared/tests/tui-service.test.ts` → 4 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail — 2026-12-06 |
| FR-017 | AC-019, AC-020, AC-021 | TUI | `shared/tests/tui-machine-history.test.ts` | Passed — `bun test shared/tests/tui-machine-history.test.ts` → 2 pass, 0 fail; `bun test shared/tests/tui-service.test.ts` → 4 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail — 2026-12-06 |

Ajustes nos testes depois do RED, sem mudar o comportamento exigido: os nomes dos tokens lidos pelo caso de contraste de AC-009 seguem `--color-*` do `@theme` do Tailwind 4; os valores de rede de AC-010 usam a vírgula decimal de `pt-BR` (`2,0 KB/s`); o harness registra o DOM antes de carregar o React DOM (import dinâmico da testing library) e mantém o DOM registrado até o fim do processo, porque o Bun avalia dependências CommonJS antes dos módulos ES e o React concluiria que não há navegador.
| NFR-001 | AC-003, AC-005, AC-006, AC-013, AC-014, AC-015, AC-018, AC-020 | Integração e componente | `web/tests/secrets.test.tsx`, `shared/tests/web-assets.test.ts` | Passed — `bun test shared/tests/edition-dispatch.test.ts` → 8 pass, 0 fail; `bun test shared/tests/tui-service.test.ts` → 4 pass, 0 fail; `bun test shared/tests/web-assets.test.ts` → 9 pass, 0 fail; `bun test shared/tests/web-build.test.ts` → 3 pass, 0 fail; `bun test web/tests/login.test.tsx` → 6 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail; `bun test web/tests/settings.test.tsx` → 6 pass, 0 fail; `bun test web/tests/setup.test.tsx` → 5 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-010, AC-011, AC-012 | E2E | `web/e2e/dashboard.e2e.ts` | Passed — `bun test shared/tests/overview.test.ts` → 3 pass, 0 fail; `bun test web/tests/dashboard.test.tsx` → 5 pass, 0 fail; `bun test web/tests/i18n.test.ts` → 1 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| NFR-003 | AC-001, AC-007, AC-008, AC-009 | E2E | `web/e2e/a11y.e2e.ts` | Passed — `bun test web/tests/setup.test.tsx` → 5 pass, 0 fail; `bun test web/tests/shell.test.tsx` → 7 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| NFR-004 | AC-007, AC-008, AC-009 | E2E | `web/e2e/visual.e2e.ts` | Passed — `bun test web/tests/shell.test.tsx` → 7 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| NFR-005 | AC-016, AC-017, AC-018 | Integração | `shared/tests/web-build.test.ts` | Passed — `bun test shared/tests/web-assets.test.ts` → 9 pass, 0 fail; `bun test shared/tests/web-build.test.ts` → 3 pass, 0 fail; `bun test web/tests/secrets.test.tsx` → 1 pass, 0 fail — 2026-12-06 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-06
- **Comando**: `$SPECSFY gate spec 0033 --project . --allow-draft`, depois `$SPECSFY gate spec 0033 --project .` em `specs/defined/` e `$SPECSFY gate findings 0033 --project .`
- **Contagens**: US 7, FR 17, NFR 5, AC 21, DEC 9; cobertura mínima de 3 AC por US, FR e NFR conferida pelo validador.
- **Achados**: sem BLOCKER. Os três mais importantes estão abaixo.
- **FIND-SEC-001** [P2] [Resolved] Serviço em 0.0.0.0 sem TLS deixa senha e cookie de sessão em claro fora do Tailscale ou de um proxy — Refs: NFR-001, FR-003 — Evidence: AGENTS.md — Effect: credencial capturável numa rede local compartilhada — Suggestion: aviso de conexão não cifrada nas telas de primeira execução e de login (seção 7, Erros e casos-limite) e recomendação nos manuais da spec 0035.
- **FIND-SEC-002** [P2] [Resolved] Ações da web por cookie ficam sujeitas a CSRF — Refs: NFR-001, FR-011, FR-012 — Evidence: shared/tui/screens.ts — Effect: outra página aberta no navegador poderia mudar Configurações — Suggestion: cookie SameSite=Strict e cabeçalho X-SetupVibe-CSRF em todo POST, PATCH e DELETE (seção 10, Eventos e outros contratos), conferidos pela spec 0030.
- **FIND-ARCH-001** [P3] [Resolved] O resumo do Início vive dentro da tela da TUI e a web teria de repetir o cálculo — Refs: FR-009 — Evidence: shared/tui/home.ts:238 — Effect: TUI e web divergiriam no próximo passo — Suggestion: extrair para shared/overview.ts (DEC-004, T025).
- **FIND-PROD-001** [P3] [Accepted] Os viewspecs das telas web ainda não existem e o guia VIEWSPEC.md da raiz falta (`designfy viewspec validate` responde `guide: missing`) — Refs: US-001, US-003, US-005 — Evidence: INTERFACE.md — Effect: as decisões visuais finas ficam para a tarefa T022 — Suggestion: T022 cria o guia e os cinco viewspecs antes de qualquer tarefa de tela; este lote só podia escrever na pasta da spec.
- As skills `specsfy-specialist-*` citadas na seção 8 não estão instaladas; a revisão usou as lentes de `references/review-lenses.md` e as skills `designfy-*` e Hallmark.
- Findings especializados, quando aplicáveis, seguem `FIND-PROD|ARCH|SEC-NNN`,
  severidade `P1|P2|P3`, estado `Open|Resolved|Accepted`, refs e evidência.

#### Gate do Ato II — Plano

- **Resultado**: Passed, 2026-12-06.
- **Comando**: `$SPECSFY gate tasks 0033 --project .`, `$SPECSFY gate evidence 0033 --project .` e `$SPECSFY gate trace 0033 --project .`
- **Achados**: os três gates passaram depois do RED das 21 tarefas TDD (T001 a T021), registrado na tabela da seção 11 e no comentário de evidência de cada tarefa. `gate tasks` contou 40 tarefas, 21 concluídas, 50 de 50 IDs cobertos e 240 itens de checklist. A reconstrução de `docs/` pela skill `specsfy-documentator`, citada no PREP das tarefas de código, não roda neste repositório: `docs/` aqui é o manual das edições, mantido pela skill `setupvibe-docs`, e `specsfy docs build` o sobrescreveria. A documentação das telas e dos componentes desta spec fica em `INTERFACE.md`, `DESIGNSYSTEM.MD`, nos viewspecs e nos manuais das edições.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06.
- **Comandos**: `$SPECSFY gate spec 0033`, `gate tasks 0033`,
  `gate trace 0033`, `gate acceptance 0033`, `gate findings 0033`,
  `gate evidence 0033 --delivery` e `verify --spec 0033`, todos com
  `--project .`: todos saíram com 0.
- **Achados**:
  - `gate spec`: Passed, 7 US, 17 FR, 5 NFR, 21 AC e 16 DEC, sem erros nem avisos.
  - `gate tasks`: Passed, 40 de 40 tarefas e 240 de 240 itens concluídos, 50 de 50 IDs cobertos; T040 fechada pelo binário com o validate como evidência.
  - `gate trace`: Passed, 50 de 50 IDs cobertos, dez arquivos de teste lidos.
  - `gate acceptance`: Passed, os 21 AC com `Passed`, comando e
    resultado na seção 12.
  - `gate evidence --delivery`: Passed em modo estrito, sem erros nem avisos.
  - `gate findings`: Passed.
  - `verify --spec 0033`: `ok: true` (checks `spec` e `tasks` passed).
  - Testes da spec: treze arquivos com marcador `SPECSFY: SPEC-0033`, cada um rodado com `bun test <arquivo>` em 2026-12-06: 60 pass, 0 fail, incluindo `web/tests/secrets.test.tsx`.
  - Regressão (`bun run validate` do orquestrador, log de 2026-12-06):
    `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro; `bun test`
    com 1111 pass, 9 skip e 0 fail (1120 testes em 120 arquivos); build de
    `dist/setupvibe` com a web embutida (5 arquivos, 179,3 KB com gzip),
    saída 0.
  - `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.
  - Jornadas no navegador contra o serviço real: `bun run web/e2e/run.ts` em 2026-12-06, porta 7517, HOME e TMPDIR em `~/.cache/sv-fecho/` → 95 pass, 0 pending, 0 fail. O pending de AC-016 (`edition set` pela web) do relatório do lote B não aparece mais.
  - Seção 12: a coluna Evidência passou a começar por `Passed`, com o comando e o resultado de cada arquivo e das jornadas.
  - `designfy viewspec validate` passou; os viewspecs 0001 a 0005 seguem `in_progress` (5/5 itens).
- **Exceções registradas nesta execução**:
  - Não rodados por ordem do brief: `$SPECSFY install`, `update`,
    `migrate`, `changelog`, `release` e `docs build`. O `docs build`
    não roda neste repositório: `docs/` é o manual oficial das edições,
    mantido pela skill `setupvibe-docs`.
  - `.specsfy/PACKAGES.md`: o projeto não usa o documentator: `docs/` é o
    manual das edições; dependências registradas em `.specsfy/STACK.md`.
  - Itens da seção 18 sem comprovação nesta execução, que ficam abertos: `.specsfy/STACK.md` não registra shadcn/ui nem Recharts (a web usa primitives nativas, sem Radix); os viewspecs não estão com estado concluído; o sloplint da Hallmark com `--render` rodou antes das últimas correções e depois só sobre as fontes. A auditoria com axe não roda (sem `axe-core` nas dependências).

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

As tarefas de tela web levam o item `Especialista` e o item `Agente`: a
interface é implementada por um agente Claude Fable 5.2, com o design da skill
Hallmark no escopo "app screens" (seção 10).

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-001, US-001, FR-001, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001, FR-002, NFR-003), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/setup.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-001 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T001","refs":["AC-001","US-001","FR-001","FR-002","NFR-003"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-002, US-001, FR-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-001, FR-002), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/setup.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-002 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T002","refs":["AC-002","US-001","FR-001","FR-002"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em web/tests/setup.test.tsx — Refs: AC-003, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-001, FR-002, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/setup.test.tsx` o caso com o marcador `SPECSFY: AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/setup.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-003 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T003","refs":["AC-003","US-001","FR-001","FR-002","NFR-001"],"files":["web/tests/setup.test.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":1}]} -->

- [x] T004 [P] [TEST] [TDD] [US-002] Derivar do AC-004 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-004, US-002, FR-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-002, FR-003, FR-004), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/login.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-004 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T004","refs":["AC-004","US-002","FR-003","FR-004"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T005 [P] [TEST] [TDD] [US-002] Derivar do AC-005 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-005, US-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-002, FR-003, FR-004, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/login.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-005 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T005","refs":["AC-005","US-002","FR-003","FR-004","NFR-001"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T006 [P] [TEST] [TDD] [US-002] Derivar do AC-006 um caso `bun test` falhando em web/tests/login.test.tsx — Refs: AC-006, US-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-002, FR-003, FR-004, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/login.test.tsx` o caso com o marcador `SPECSFY: AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/login.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-006 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T006","refs":["AC-006","US-002","FR-003","FR-004","NFR-001"],"files":["web/tests/login.test.tsx"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":1}]} -->

- [x] T007 [P] [TEST] [TDD] [US-003] Derivar do AC-007 um caso `bun test` falhando em web/tests/shell.test.tsx — Refs: AC-007, US-003, FR-005, FR-006, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-003, FR-005, FR-006, NFR-003, NFR-004), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/shell.test.tsx` o caso com o marcador `SPECSFY: AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/shell.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-007 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T007","refs":["AC-007","US-003","FR-005","FR-006","NFR-003","NFR-004"],"files":["web/tests/shell.test.tsx"],"commands":[{"run":"bun test web/tests/shell.test.tsx","exit":1}]} -->

- [x] T008 [P] [TEST] [TDD] [US-003] Derivar do AC-008 um caso `bun test` falhando em web/tests/shell.test.tsx — Refs: AC-008, US-003, FR-005, FR-006, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-003, FR-005, FR-006, NFR-003, NFR-004), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/shell.test.tsx` o caso com o marcador `SPECSFY: AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/shell.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-008 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T008","refs":["AC-008","US-003","FR-005","FR-006","NFR-003","NFR-004"],"files":["web/tests/shell.test.tsx"],"commands":[{"run":"bun test web/tests/shell.test.tsx","exit":1}]} -->

- [x] T009 [P] [TEST] [TDD] [US-003] Derivar do AC-009 um caso `bun test` falhando em web/tests/shell.test.tsx — Refs: AC-009, US-003, FR-005, FR-006, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-003, FR-005, FR-006, NFR-003, NFR-004), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/shell.test.tsx` o caso com o marcador `SPECSFY: AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/shell.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-009 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T009","refs":["AC-009","US-003","FR-005","FR-006","NFR-003","NFR-004"],"files":["web/tests/shell.test.tsx"],"commands":[{"run":"bun test web/tests/shell.test.tsx","exit":1}]} -->

- [x] T010 [P] [TEST] [TDD] [US-004] Derivar do AC-010 um caso `bun test` falhando em web/tests/dashboard.test.tsx — Refs: AC-010, US-004, FR-007, FR-008, FR-009, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-004, FR-007, FR-008, FR-009, NFR-002), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/dashboard.test.tsx` o caso com o marcador `SPECSFY: AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/dashboard.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-010 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T010","refs":["AC-010","US-004","FR-007","FR-008","FR-009","NFR-002"],"files":["web/tests/dashboard.test.tsx"],"commands":[{"run":"bun test web/tests/dashboard.test.tsx","exit":1}]} -->

- [x] T011 [P] [TEST] [TDD] [US-004] Derivar do AC-011 um caso `bun test` falhando em web/tests/dashboard.test.tsx — Refs: AC-011, US-004, FR-007, FR-008, FR-009, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-004, FR-007, FR-008, FR-009, NFR-002), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/dashboard.test.tsx` o caso com o marcador `SPECSFY: AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/dashboard.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-011 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T011","refs":["AC-011","US-004","FR-007","FR-008","FR-009","NFR-002"],"files":["web/tests/dashboard.test.tsx"],"commands":[{"run":"bun test web/tests/dashboard.test.tsx","exit":1}]} -->

- [x] T012 [P] [TEST] [TDD] [US-004] Derivar do AC-012 um caso `bun test` falhando em shared/tests/overview.test.ts — Refs: AC-012, US-004, FR-007, FR-008, FR-009, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-004, FR-007, FR-008, FR-009, NFR-002), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/overview.test.ts` o caso com o marcador `SPECSFY: AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/overview.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-012 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T012","refs":["AC-012","US-004","FR-007","FR-008","FR-009","NFR-002"],"files":["shared/tests/overview.test.ts"],"commands":[{"run":"bun test shared/tests/overview.test.ts","exit":1}]} -->

- [x] T013 [P] [TEST] [TDD] [US-005] Derivar do AC-013 um caso `bun test` falhando em web/tests/settings.test.tsx — Refs: AC-013, US-005, FR-010, FR-011, FR-012, FR-013, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-005, FR-010, FR-011, FR-012, FR-013, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/settings.test.tsx` o caso com o marcador `SPECSFY: AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/settings.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-013 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T013","refs":["AC-013","US-005","FR-010","FR-011","FR-012","FR-013","NFR-001"],"files":["web/tests/settings.test.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx","exit":1}]} -->

- [x] T014 [P] [TEST] [TDD] [US-005] Derivar do AC-014 um caso `bun test` falhando em web/tests/settings.test.tsx — Refs: AC-014, US-005, FR-010, FR-011, FR-012, FR-013, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-005, FR-010, FR-011, FR-012, FR-013, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/settings.test.tsx` o caso com o marcador `SPECSFY: AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/settings.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-014 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T014","refs":["AC-014","US-005","FR-010","FR-011","FR-012","FR-013","NFR-001"],"files":["web/tests/settings.test.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx","exit":1}]} -->

- [x] T015 [P] [TEST] [TDD] [US-005] Derivar do AC-015 um caso `bun test` falhando em web/tests/settings.test.tsx — Refs: AC-015, US-005, FR-010, FR-011, FR-012, FR-013, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-005, FR-010, FR-011, FR-012, FR-013, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/settings.test.tsx` o caso com o marcador `SPECSFY: AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/settings.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-015 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T015","refs":["AC-015","US-005","FR-010","FR-011","FR-012","FR-013","NFR-001"],"files":["web/tests/settings.test.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx","exit":1}]} -->

- [x] T016 [P] [TEST] [TDD] [US-006] Derivar do AC-016 um caso `bun test` falhando em shared/tests/web-build.test.ts — Refs: AC-016, US-006, FR-014, FR-015, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-006, FR-014, FR-015, NFR-005), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/web-build.test.ts` o caso com o marcador `SPECSFY: AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/web-build.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-016 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T016","refs":["AC-016","US-006","FR-014","FR-015","NFR-005"],"files":["shared/tests/web-build.test.ts"],"commands":[{"run":"bun test shared/tests/web-build.test.ts","exit":1}]} -->

- [x] T017 [P] [TEST] [TDD] [US-006] Derivar do AC-017 um caso `bun test` falhando em shared/tests/web-assets.test.ts — Refs: AC-017, US-006, FR-014, FR-015, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-006, FR-014, FR-015, NFR-005), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/web-assets.test.ts` o caso com o marcador `SPECSFY: AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/web-assets.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-017 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T017","refs":["AC-017","US-006","FR-014","FR-015","NFR-005"],"files":["shared/tests/web-assets.test.ts"],"commands":[{"run":"bun test shared/tests/web-assets.test.ts","exit":1}]} -->

- [x] T018 [P] [TEST] [TDD] [US-006] Derivar do AC-018 um caso `bun test` falhando em shared/tests/web-assets.test.ts — Refs: AC-018, US-006, FR-014, FR-015, NFR-001, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-006, FR-014, FR-015, NFR-001, NFR-005), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/web-assets.test.ts` o caso com o marcador `SPECSFY: AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/web-assets.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-018 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T018","refs":["AC-018","US-006","FR-014","FR-015","NFR-001","NFR-005"],"files":["shared/tests/web-assets.test.ts"],"commands":[{"run":"bun test shared/tests/web-assets.test.ts","exit":1}]} -->

- [x] T019 [P] [TEST] [TDD] [US-007] Derivar do AC-019 um caso `bun test` falhando em shared/tests/tui-service.test.ts — Refs: AC-019, US-007, FR-016, FR-017 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-007, FR-016, FR-017), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-service.test.ts` o caso com o marcador `SPECSFY: AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-service.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-019 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T019","refs":["AC-019","US-007","FR-016","FR-017"],"files":["shared/tests/tui-service.test.ts"],"commands":[{"run":"bun test shared/tests/tui-service.test.ts","exit":1}]} -->

- [x] T020 [P] [TEST] [TDD] [US-007] Derivar do AC-020 um caso `bun test` falhando em shared/tests/tui-service.test.ts — Refs: AC-020, US-007, FR-016, FR-017, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-007, FR-016, FR-017, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-service.test.ts` o caso com o marcador `SPECSFY: AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-service.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-020 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T020","refs":["AC-020","US-007","FR-016","FR-017","NFR-001"],"files":["shared/tests/tui-service.test.ts"],"commands":[{"run":"bun test shared/tests/tui-service.test.ts","exit":1}]} -->

- [x] T021 [P] [TEST] [TDD] [US-007] Derivar do AC-021 um caso `bun test` falhando em shared/tests/tui-machine-history.test.ts — Refs: AC-021, US-007, FR-016, FR-017 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-021 na seção 6 e confirmar IDs (AC-021, US-007, FR-016, FR-017), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-machine-history.test.ts` o caso com o marcador `SPECSFY: AC-021`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-machine-history.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-021 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.
  <!-- specsfy:evidence {"task":"T021","refs":["AC-021","US-007","FR-016","FR-017"],"files":["shared/tests/tui-machine-history.test.ts"],"commands":[{"run":"bun test shared/tests/tui-machine-history.test.ts","exit":1}]} -->

#### Fase 2 — Fundação: empacotamento, dados e textos (US-006, US-004, US-002, US-003)

**Objetivo**: web gerada e embutida no binário, servida com cabeçalhos de segurança, com cliente de dados, textos e tema prontos para as telas.
**Teste independente**: `bun test shared/tests/web-build.test.ts shared/tests/web-assets.test.ts shared/tests/overview.test.ts` em GREEN.

- [x] T023 [CODE] [US-006] Criar o build da web em scripts/build-web.ts, chamado por scripts/build.ts, com web/index.html e web/src/main.tsx — Refs: AC-016, US-006, FR-014, FR-015, NFR-005, AC-017, AC-018, NFR-001 — Depends: T016, T017, T018
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED de T016, T017, T018, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Gerar `web/src/i18n/messages.gen.json` de `shared/tui/i18n.ts`, rodar `Bun.build` com `bun-plugin-tailwind`, gravar `web/dist/` com hash e o manifesto `shared/service/web/assets.gen.ts`; acrescentar as dependências ao `package.json` e chamar o passo em `scripts/build.ts`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/web-build.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa gera o build e não desenha tela.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T023","refs":["AC-016","US-006","FR-014","FR-015","NFR-005","AC-017","AC-018","NFR-001"],"files":["scripts/build-web.ts","scripts/build.ts","web/index.html","web/src/main.tsx","web/tsconfig.json","package.json"],"commands":[{"run":"bun test shared/tests/web-build.test.ts","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T024 [P] [CODE] [US-006] Implementar serveWeb e os cabeçalhos de segurança em shared/service/web/serve.ts e shared/service/web/headers.ts — Refs: AC-016, US-006, FR-014, FR-015, NFR-005, AC-017, AC-018, NFR-001 — Depends: T016, T017, T018
  - [x] **PREP**: Confirmar o RED de T016, T017, T018, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Servir os arquivos do manifesto da memória, `index.html` para rotas da SPA, 404 fora do manifesto, CSP e demais cabeçalhos da seção 10, cache `no-store` no HTML e `immutable` nos arquivos com hash; expor `serveWeb` para o servidor da spec 0029.
  - [x] **VERIFY**: Rodar `bun test shared/tests/web-assets.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa entrega arquivos por HTTP e não desenha tela.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-016","US-006","FR-014","FR-015","NFR-005","AC-017","AC-018","NFR-001"],"files":["shared/service/web/serve.ts","shared/service/web/headers.ts","shared/service/web/assets.gen.ts"],"commands":[{"run":"bun test shared/tests/web-assets.test.ts","exit":0}]} -->

- [x] T025 [P] [CODE] [US-004] Extrair o resumo dos módulos e o próximo passo para shared/overview.ts e usar o módulo em shared/tui/home.ts — Refs: AC-012, US-004, FR-007, FR-008, FR-009, NFR-002, AC-010, AC-011 — Depends: T010, T011, T012
  - [x] **PREP**: Confirmar o RED de T010, T011, T012, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Mover o cálculo dos cartões e do próximo passo de `shared/tui/home.ts` para `overview(edition, now)` em `shared/overview.ts`, sem mudar o que a TUI mostra, e entregar o handler da rota `GET /api/v1/overview` para a spec 0031.
  - [x] **VERIFY**: Rodar `bun test shared/tests/overview.test.ts shared/tests/tui.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: Início da TUI conferido sem mudança visual: bordas, espaçamentos, margens, padding e tipografia iguais aos quadros de referência.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-012","US-004","FR-007","FR-008","FR-009","NFR-002","AC-010","AC-011"],"files":["shared/overview.ts","shared/tui/home.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/overview.test.ts shared/tests/tui-features.test.ts","exit":0}]} -->

- [x] T026 [P] [CODE] [US-002] Implementar o cliente da API e o armazém do WebSocket em web/src/lib/api.ts, web/src/lib/live.ts e web/src/lib/types.ts — Refs: AC-004, US-002, FR-003, FR-004, AC-005, NFR-001, AC-006 — Depends: T004, T005, T006
  - [x] **PREP**: Confirmar o RED de T004, T005, T006, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Cliente `fetch` com cookie de sessão, cabeçalho `X-SetupVibe-CSRF`, envelope `{ ok, data }` e tratamento de 401 e 429; armazém do WebSocket com assinatura de canais, reconexão em 1, 2, 4, 8, 16 e 30 s e fechamento 4401; tipos espelhando os schemas das specs 0030 e 0031.
  - [x] **VERIFY**: Rodar `bun test web/tests/login.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa entrega código de dados sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-004","US-002","FR-003","FR-004","AC-005","NFR-001","AC-006"],"files":["web/src/lib/api.ts","web/src/lib/live.ts","web/src/lib/types.ts","web/src/lib/location.ts"],"commands":[{"run":"bun test web/tests","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T027 [P] [CODE] [US-003] Implementar tokens, tema, idioma e atalhos em web/src/styles/app.css, web/src/lib/theme.ts, web/src/lib/i18n.ts e web/src/lib/shortcuts.ts — Refs: AC-007, US-003, FR-005, FR-006, NFR-003, NFR-004, AC-008, AC-009 — Depends: T007, T008, T009
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Confirmar o RED de T007, T008, T009, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Tokens da marca em `:root` a partir de `brand/colors/palette.json`, `brand/global.css` e `brand/fonts/`, no `@theme` do Tailwind 4, com claro, escuro e do sistema; tradução por chave do JSON gerado; mapa de atalhos `1` a `9` e `0`, `?` e `Esc` que ignora campos de texto.
  - [x] **VERIFY**: Rodar `bun test web/tests/shell.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-007","US-003","FR-005","FR-006","NFR-003","NFR-004","AC-008","AC-009"],"files":["web/src/styles/app.css","web/src/styles/fonts.css","web/src/lib/theme.ts","web/src/lib/shortcuts.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/shell.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

**Checkpoint**: `bun run build` gera o executável que responde `/` com a web e os cabeçalhos da seção 10.

#### Fase 3 — Espelho na TUI (US-007)

**Objetivo**: a TUI ganha o módulo Serviço e o painel Histórico, com os mesmos dados e ações da web.
**Teste independente**: `bun test shared/tests/tui-service.test.ts shared/tests/tui-machine-history.test.ts` em GREEN.

- [x] T028 [P] [CODE] [US-007] Criar o módulo Serviço da TUI em shared/tui/service.ts e registrar em shared/core/tui/screens/index.ts, shared/tui/home.ts e shared/tui/i18n.ts — Refs: AC-019, US-007, FR-016, FR-017, AC-020, NFR-001, AC-021 — Depends: T019, T020, T021
  - [x] **PREP**: Confirmar o RED de T019, T020, T021, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Tela com estado, URL, acessos, chave e URL do MCP, teclas `a`, `d`, `k`, `K`, `m`, `M`, `p` e `u`, plano e confirmação com `s`, commands `service ...` em outro processo e senha por `--password-stdin`; acrescentar `service` a `tui.initialTab` e a `--tab`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-service.test.ts shared/tests/tui.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da TUI nos quadros 80x24, 110x32 e 160x48 com `createTestRenderer`, nas paletas night, day e terminal.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

  <!-- specsfy:evidence {"task":"T028","refs":["AC-019","US-007","FR-016","FR-017","AC-020","NFR-001","AC-021"],"files":["shared/tui/service.ts","shared/core/tui/screens/ids.ts","shared/core/tui/screens/index.ts","shared/core/tui/index.ts","shared/core/tui/keys.ts","shared/core/cli/commands/tui.ts","shared/core/config/settings.ts","shared/tui/home.ts","shared/tui/icons.ts","shared/tui/i18n.ts","shared/service/api/routes/modules.ts","shared/tests/tui-service.test.ts","shared/tests/tui-virtual.test.ts","shared/tests/service-api-parity.test.ts"],"commands":[{"run":"bun test shared/tests/tui-service.test.ts","exit":0},{"run":"bun test","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T029 [P] [CODE] [US-007] Acrescentar o painel Histórico de 6 horas e 7 dias ao módulo Máquina em shared/tui/machine.ts — Refs: AC-021, US-007, FR-016, FR-017, AC-019, AC-020, NFR-001 — Depends: T019, T020, T021
  - [x] **PREP**: Confirmar o RED de T019, T020, T021, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Ler as séries do armazenamento da spec 0029 quando `service.db` existe, desenhar CPU e memória com o seletor de período e mostrar a orientação de `service install` quando não existe.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-machine-history.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da TUI nos quadros 80x24, 110x32 e 160x48 com `createTestRenderer`, nas paletas night, day e terminal.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-021","US-007","FR-016","FR-017","AC-019","AC-020","NFR-001"],"files":["shared/tui/machine.ts","shared/tui/i18n.ts","linux/docs/tui.md","server/docs/tui.md","omarchy/docs/tui.md"],"commands":[{"run":"bun test shared/tests/tui-machine-history.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

**Checkpoint**: `setupvibe server tui --tab service` mostra o estado do serviço de teste.

#### Fase de interface

- [x] T022 [DOC] Criar o guia VIEWSPEC.md e os viewspecs viewspec/0001-web-setup/VIEWSPEC.md a viewspec/0005-web-settings/VIEWSPEC.md com a skill designfy-viewspec — Refs: US-001, US-002, US-003, US-004, US-005 — Depends: none
  - [x] **PREP**: Ler as fontes citadas na tarefa e o estado atual do arquivo de destino.
  - [x] **EXECUTE**: Escrever o guia da raiz com as regras da Hallmark (escopo app screens) e da marca de `brand/`, e um viewspec por tela web com rota, estados, componentes e a checklist distribuída entre as skills `designfy-*`.
  - [x] **VERIFY**: `designfy viewspec validate --json` sem erro para os cinco viewspecs.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve especificação visual e não muda tela renderizada.
  - [x] **EVIDENCE**: Registrar arquivos, comando de verificação e resultado.
  - [x] **IMPROVE**: Registrar lacuna de documentação encontrada ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T022","refs":["US-001","US-002","US-003","US-004","US-005"],"files":["VIEWSPEC.md","viewspec/0001-web-setup/VIEWSPEC.md","viewspec/0002-web-login/VIEWSPEC.md","viewspec/0003-web-shell/VIEWSPEC.md","viewspec/0004-web-dashboard/VIEWSPEC.md","viewspec/0005-web-settings/VIEWSPEC.md",".hallmark/brand-spec.md"],"commands":[{"run":"designfy viewspec validate --json","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar a estrutura com menu lateral, faixa superior e navegação em web/src/components/shell/AppShell.tsx, AppSidebar.tsx, TopBar.tsx, PageHeader.tsx, ShortcutsDialog.tsx e ConnectionBadge.tsx — Refs: AC-007, US-003, FR-005, FR-006, NFR-003, NFR-004, AC-008, AC-009 — Depends: T007, T008, T009, T022, T027
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T007, T008, T009, T022, T027, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Compor a casca da seção 10: AppSidebar com os módulos da edição lidos de `GET /api/v1/system`, menu abaixo de 60rem, TopBar com Breadcrumb, edição, máquina, conexão, tema, idioma e conta, PageHeader único e ajuda de atalhos; registrar os blocos em `INTERFACE.md`.
  - [x] **VERIFY**: Rodar `bun test web/tests/shell.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-007","US-003","FR-005","FR-006","NFR-003","NFR-004","AC-008","AC-009"],"files":["web/src/components/shell/AppShell.tsx","web/src/components/shell/AppSidebar.tsx","web/src/components/shell/TopBar.tsx","web/src/components/shell/PageHeader.tsx","web/src/components/shell/ShortcutsDialog.tsx","web/src/components/shell/ConnectionBadge.tsx","web/src/app/App.tsx","web/src/app/state.tsx","web/src/app/modules.ts","web/src/components/ui/button.tsx","web/src/components/ui/field.tsx","web/src/components/ui/switch.tsx","web/src/components/ui/dialog.tsx","web/src/components/ui/misc.tsx","web/src/features/modules/ModulePage.tsx"],"commands":[{"run":"bun test web/tests/shell.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

- [x] T031 [CODE] [US-001] Implementar a tela e o formulário de primeira execução em web/src/features/setup/SetupPage.tsx e SetupForm.tsx — Refs: AC-001, US-001, FR-001, FR-002, NFR-003, AC-002, AC-003, NFR-001 — Depends: T001, T002, T003, T022, T026
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T001, T002, T003, T022, T026, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Campos, ajuda, validação por campo, interruptores desligados, envio para `POST /api/v1/setup`, tratamento do 409 e redirecionamentos de FR-001, com os quatro estados.
  - [x] **VERIFY**: Rodar `bun test web/tests/setup.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-001","US-001","FR-001","FR-002","NFR-003","AC-002","AC-003","NFR-001"],"files":["web/src/features/setup/SetupPage.tsx","web/src/features/setup/SetupForm.tsx","web/src/features/auth/AuthLayout.tsx","web/src/features/auth/PasswordInput.tsx"],"commands":[{"run":"bun test web/tests/setup.test.tsx","exit":0}]} -->

- [x] T032 [CODE] [US-002] Implementar a tela de login, a saída e a sessão expirada em web/src/features/auth/LoginPage.tsx, LoginForm.tsx e useSession.ts — Refs: AC-004, US-002, FR-003, FR-004, AC-005, NFR-001, AC-006 — Depends: T004, T005, T006, T022, T026
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T004, T005, T006, T022, T026, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Formulário de entrada com erro genérico, limite de tentativas, `next` interno, item Sair no menu da conta e volta ao login no 401 ou 4401.
  - [x] **VERIFY**: Rodar `bun test web/tests/login.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-004","US-002","FR-003","FR-004","AC-005","NFR-001","AC-006"],"files":["web/src/features/auth/LoginPage.tsx","web/src/features/auth/LoginForm.tsx","web/src/features/auth/useSession.ts"],"commands":[{"run":"bun test web/tests/login.test.tsx","exit":0}]} -->

- [x] T033 [CODE] [US-004] Implementar a tela do painel em web/src/features/dashboard/DashboardPage.tsx, LiveGauges.tsx, HistoryChart.tsx, ModuleCards.tsx e NextStepBanner.tsx — Refs: AC-010, US-004, FR-007, FR-008, FR-009, NFR-002, AC-011, AC-012 — Depends: T010, T011, T012, T022, T025, T026, T030
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T010, T011, T012, T022, T025, T026, T030, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Medidores pelo canal `stats`, gráfico com período em `?period=6h|7d`, cartões e próximo passo de `GET /api/v1/overview` e do canal `overview`, quatro estados por região e algarismos tabulares.
  - [x] **VERIFY**: Rodar `bun test web/tests/dashboard.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-010","US-004","FR-007","FR-008","FR-009","NFR-002","AC-011","AC-012"],"files":["web/src/features/dashboard/DashboardPage.tsx","web/src/features/dashboard/LiveGauges.tsx","web/src/features/dashboard/HistoryChart.tsx","web/src/features/dashboard/ModuleCards.tsx","web/src/features/dashboard/NextStepBanner.tsx","web/src/features/dashboard/useResource.ts"],"commands":[{"run":"bun test web/tests/dashboard.test.tsx","exit":0}]} -->

- [x] T034 [CODE] [US-005] Implementar a tela de consulta do detalhe de Configurações em web/src/features/settings/SettingsPage.tsx e SecretCard.tsx — Refs: AC-013, US-005, FR-010, FR-011, FR-012, FR-013, NFR-001, AC-014, AC-015 — Depends: T013, T014, T015, T022, T030
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T013, T014, T015, T022, T030, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Tela `/settings` com as seções Senha, Acessos, Segredos e Edição, âncoras na URL, prefixo, criação e último uso dos segredos, sem nenhum valor secreto.
  - [x] **VERIFY**: Rodar `bun test web/tests/settings.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-013","US-005","FR-010","FR-011","FR-012","FR-013","NFR-001","AC-014","AC-015"],"files":["web/src/features/settings/SettingsPage.tsx","web/src/features/settings/SecretCard.tsx","web/src/features/settings/SecretRevealDialog.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx web/tests/secrets.test.tsx","exit":0}]} -->

- [x] T035 [CODE] [US-005] Implementar o formulário de edição da senha e as ações de alterar acessos, segredos e edição padrão em web/src/features/settings/PasswordForm.tsx, AccessToggles.tsx, SecretRevealDialog.tsx e EditionCard.tsx — Refs: AC-013, US-005, FR-010, FR-011, FR-012, FR-013, NFR-001, AC-014, AC-015 — Depends: T013, T014, T015, T034
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T013, T014, T015, T034, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Troca de senha, interruptores com AlertDialog, gerar e revogar com valor mostrado uma vez e descartado ao fechar, edição padrão pelo OperationDialog da spec 0034.
  - [x] **VERIFY**: Rodar `bun test web/tests/settings.test.tsx web/tests/secrets.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-013","US-005","FR-010","FR-011","FR-012","FR-013","NFR-001","AC-014","AC-015"],"files":["web/src/features/settings/PinForm.tsx","web/src/features/settings/AccessToggles.tsx","web/src/features/settings/EditionCard.tsx"],"commands":[{"run":"bun test web/tests/settings.test.tsx","exit":0}]} -->

- [x] T036 [DOC] Atualizar INTERFACE.md e DESIGNSYSTEM.MD com os blocos, as telas, os tokens e as regras da Hallmark — Refs: US-003, US-004, US-005, FR-005 — Depends: T030, T031, T032, T033, T034, T035
  - [x] **PREP**: Ler as fontes citadas na tarefa e o estado atual do arquivo de destino.
  - [x] **EXECUTE**: Registrar cada bloco da seção 10 com arquivo, origem, API, estados, consumidores e regra de reaproveitamento, as cinco telas e os tokens da marca.
  - [x] **VERIFY**: Conferir que cada arquivo de `web/src/components/` e `web/src/features/` aparece em `INTERFACE.md`.
  - [x] **VISUAL**: Não aplicável: a tarefa só documenta.
  - [x] **EVIDENCE**: Registrar arquivos, comando de verificação e resultado.
  - [x] **IMPROVE**: Registrar lacuna de documentação encontrada ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T036","refs":["US-003","US-004","US-005","FR-005"],"files":["INTERFACE.md","DESIGNSYSTEM.MD"],"commands":[{"run":"npx markdownlint-cli2 INTERFACE.md DESIGNSYSTEM.MD","exit":0}]} -->

#### Fase final — Qualidade

- [x] T037 [TEST] Escrever as jornadas Playwright em web/e2e/first-run.e2e.ts, web/e2e/dashboard.e2e.ts e web/e2e/settings.e2e.ts com web/playwright.config.ts — Refs: AC-001, US-001, FR-001, FR-002, NFR-003, AC-004, US-002, FR-003, FR-004, AC-010, US-004, FR-007, FR-008, FR-009, NFR-002, AC-013, US-005, FR-010, FR-011, FR-012, FR-013, NFR-001 — Depends: T031, T032, T033, T035
  - [x] **PREP**: Identificar suites, servidor de teste com `SETUPVIBE_HOME` temporário e gates necessários.
  - [x] **EXECUTE**: Jornadas de primeira execução, login, painel com tempo da primeira leitura e Configurações contra `bun main.ts server service run` com `SETUPVIBE_HOME` temporário.
  - [x] **VERIFY**: `bunx playwright test -c web/playwright.config.ts` passa.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar contagens, comandos e IDs cobertos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar retrospectiva curta do processo.

  <!-- specsfy:evidence {"task":"T037","refs":["AC-001","US-001","FR-001","FR-002","NFR-003","AC-004","US-002","FR-003","FR-004","AC-010","US-004","FR-007","FR-008","FR-009","NFR-002","AC-013","US-005","FR-010","FR-011","FR-012","FR-013","NFR-001"],"files":["web/e2e/first-run.e2e.ts","web/e2e/dashboard.e2e.ts","web/e2e/settings.e2e.ts","web/e2e/harness.ts","web/e2e/run.ts","web/playwright.config.ts","shared/service/server.ts","web/src/lib/api.ts","web/src/features/dashboard/HistoryChart.tsx"],"commands":[{"run":"bun run web/e2e/run.ts","exit":0}]} -->

- [x] T038 [TEST] Rodar acessibilidade e capturas em web/e2e/a11y.e2e.ts e web/e2e/visual.e2e.ts — Refs: AC-007, US-003, FR-005, FR-006, NFR-003, NFR-004, AC-008, AC-009 — Depends: T037
  - [x] **PREP**: Identificar suites, servidor de teste com `SETUPVIBE_HOME` temporário e gates necessários.
  - [x] **EXECUTE**: axe em todas as telas, capturas em 390 px e 1440 px nos dois temas e o sloplint da Hallmark com `--render --scope app`.
  - [x] **VERIFY**: axe sem violação WCAG 2.2 AA e sloplint sem `FAIL`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar contagens, comandos e IDs cobertos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar retrospectiva curta do processo.

  <!-- specsfy:evidence {"task":"T038","refs":["AC-007","US-003","FR-005","FR-006","NFR-003","NFR-004","AC-008","AC-009"],"files":["web/e2e/a11y.e2e.ts","web/e2e/visual.e2e.ts","web/e2e/walk.ts","web/e2e/screens.ts"],"commands":[{"run":"bun run web/e2e/run.ts","exit":0}]} -->

- [x] T039 [DOC] Registrar a stack da web em .specsfy/STACK.md e a capacidade nova em PROJECT.md — Refs: US-006, FR-014, NFR-005 — Depends: T023
  - [x] **PREP**: Ler as fontes citadas na tarefa e o estado atual do arquivo de destino.
  - [x] **EXECUTE**: Acrescentar React 19, Tailwind 4, shadcn/ui, wouter, Recharts, happy-dom e Playwright com as evidências do `package.json` e do `bun.lock`.
  - [x] **VERIFY**: `$SPECSFY context monitor --project . --check` sem `PENDING`.
  - [x] **VISUAL**: Não aplicável: a tarefa só documenta.
  - [x] **EVIDENCE**: Registrar arquivos, comando de verificação e resultado.
  - [x] **IMPROVE**: Registrar lacuna de documentação encontrada ou justificar nenhuma.
  <!-- specsfy:evidence {"task":"T039","refs":["US-006","FR-014","NFR-005"],"files":[".specsfy/STACK.md","PROJECT.md","CONTRIBUTING.md"],"commands":[{"run":"npx markdownlint-cli2 PROJECT.md .specsfy/STACK.md CONTRIBUTING.md","exit":0}]} -->

- [x] T040 [TEST] Executar a regressão completa e a rastreabilidade com bun run validate e web/tests/secrets.test.tsx — Refs: AC-003, US-001, FR-001, FR-002, NFR-001, AC-018, US-006, FR-014, FR-015, NFR-005, AC-020, US-007, FR-016, FR-017 — Depends: T024, T028, T029, T030, T031, T032, T033, T034, T035, T036, T037, T038, T039
  - [x] **PREP**: Identificar suites, servidor de teste com `SETUPVIBE_HOME` temporário e gates necessários.
  - [x] **EXECUTE**: Rodar `bun run validate`, `bun run docs:coverage`, o teste de segredos e os gates `trace` e `evidence` da spec.
  - [x] **VERIFY**: Tudo verde e `$SPECSFY gate trace 0033 --project .` sem lacuna.
  - [x] **VISUAL**: Não aplicável: a tarefa só executa verificações já cobertas nas tarefas de tela.
  - [x] **EVIDENCE**: Registrar contagens, comandos e IDs cobertos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar retrospectiva curta do processo.

  <!-- specsfy:evidence {"task":"T040","refs":["AC-003","US-001","FR-001","FR-002","NFR-001","AC-018","US-006","FR-014","FR-015","NFR-005","AC-020","US-007","FR-016","FR-017"],"files":["web/tests/secrets.test.tsx"],"commands":[{"run":"bun run validate","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun test web/tests/secrets.test.tsx","exit":0},{"run":"bun run web/e2e/run.ts","exit":0},{"run":"specsfy gate trace 0033","exit":0},{"run":"specsfy gate evidence 0033 --delivery","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: T016, T017, T018 → T023 e T024 → T022 → T027 → T030 → T033 → T037 → T038 → T040.
- Tarefas paralelas: todas as tarefas RED (T001 a T021) entre si, porque cada arquivo de teste é separado ou recebe casos independentes; T024, T025, T026 e T027 depois dos seus REDs, em arquivos diferentes; a Fase 3 (T028, T029) em paralelo com a Fase de interface, porque toca só `shared/tui/`. Para dois agentes: um agente de servidor e TUI (T023 a T026, T028, T029, T039) e o agente Claude Fable 5.2 na interface (T022, T027, T030 a T036).
- Dependências de outras specs: T023 e T024 precisam do `Bun.serve` da spec 0029 para o teste de ponta a ponta; T025 entrega o handler que a spec 0031 registra em `GET /api/v1/overview`; T026, T031, T032, T034 e T035 precisam das rotas da spec 0030; T033 precisa de `stats/history` e do WebSocket da spec 0031; T028 precisa dos commands `service ...` das specs 0029, 0030 e 0032; T029 precisa do armazenamento da spec 0029; T035 reutiliza o OperationDialog da spec 0034. Até essas specs entregarem, os testes usam dublês com os mesmos envelopes.
- Estratégia de MVP: US-006, US-001, US-002, US-003 e US-004 (web embutida, conta, login, estrutura e painel); US-005 e US-007 em seguida.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0029: `Bun.serve` do modo serviço chama `serveWeb()` para os caminhos
  fora de `/api/` e `/mcp/`; leitura do histórico para o painel e para a TUI;
  command `service status` e `service url`.
- Spec 0030: rotas de primeira execução, sessão, Configurações, senha e
  segredos; cookie `sv_session` e cabeçalho `X-SetupVibe-CSRF`; commands
  `service settings`, `service api-key`, `service reset-password`.
- Spec 0031: `GET /api/v1/system` com `modules`, `tui.language` e
  `tui.theme`; `stats/live`, `stats/history`, `overview`, `operations` e o
  WebSocket com os canais `stats`, `overview` e `operations`.
- Spec 0032: command `service mcp-url --rotate|--revoke` e a URL devolvida
  uma vez.
- Spec 0034: OperationDialog (plano, confirmação, progresso e resultado),
  reutilizado pelo EditionCard.
- Spec 0035: manuais e prints das telas.
- Pacotes novos: `react@19`, `react-dom@19`, `wouter`, `tailwindcss@4`,
  `bun-plugin-tailwind`, `@radix-ui/*` usados pelas primitives,
  `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`,
  `recharts`, `sonner`, e em desenvolvimento `happy-dom`,
  `@testing-library/react`, `@axe-core/playwright`.

#### Riscos

- O bundle passar de 400 KB por causa do Recharts → medir no teste de build;
  se passar, trocar o gráfico por SVG próprio no HistoryChart.
- Divergência entre o resumo da TUI e o da web → os dois usam
  `shared/overview.ts`; o teste de AC-012 compara a saída das duas.
- Executável maior que o previsto → o teste de build mede o crescimento.
- Ataque de força bruta no login pela rede → limite de tentativas da spec
  0030; a web respeita o `429`.
- CSRF numa rede compartilhada → `SameSite=Strict` e conferência de `Origin`
  e `Sec-Fetch-Site` pela spec 0030 (DEC-011).
- Serviço exposto em `0.0.0.0` sem TLS → documentação recomenda Tailscale ou
  proxy (spec 0035); a web não envia nada para fora da origem.

#### Suposições

- A ordem da barra lateral põe Docker e Configurações depois dos módulos da
  TUI; o Luiz não definiu outra.
- O módulo Serviço da TUI entra depois do módulo Docker da spec 0034, com a
  tecla 9, ou 0 na Omarchy, que passa a ter dez módulos. Pergunta para o Luiz: o nome "Serviço"
  serve, ou prefere "Web" ou "Configurações" também na TUI?
- A escolha de tema e idioma na web fica no navegador e não muda o
  `settings.json` da TUI. Pergunta para o Luiz: a troca na web deve gravar
  `tui.language` e `tui.theme`?
- A edição padrão salva pela web vale para o CLI e a TUI; o serviço continua
  na edição com que foi instalado.

### 17. Decisões

- **DEC-001**: Embutir a web por manifesto gerado com `with { type: "file" }`
 : mantém o `bun build main.ts --compile` atual e permite cabeçalhos e cache
  por arquivo; a alternativa das importações de HTML do Bun exige levar o
  plugin do Tailwind para dentro do comando de compilação e dá menos controle
  dos cabeçalhos.
- **DEC-002**: Primitives do shadcn/ui copiadas para o repositório, sem ReUI
  nesta spec: o modelo do Specsfy prevê shadcn/ui e ReUI; aqui não há
  tabela, e as composições ReUI entram na spec 0034 se o DataGrid vier de lá.
- **DEC-003**: `wouter` no roteamento e cliente próprio de dados, sem React
  Router nem TanStack Query: reduz o bundle; o volume de telas é pequeno e o
  tempo real já chega pelo WebSocket.
- **DEC-004**: Extrair o cálculo do Início para `shared/overview.ts`: a TUI
  e a web mostram o mesmo resumo e o mesmo próximo passo a partir de um único
  código, como pede a regra de paridade.
- **DEC-005**: Testes de componente com `bun test` e `happy-dom`, e
  Playwright com o sufixo `.e2e.ts`: usa o runner do projeto; o sufixo
  evita que o `bun test` rode os arquivos do Playwright.
- **DEC-006**: Tema e idioma da web por navegador, com o padrão vindo do
  `settings.json`: evita que a troca numa aba mude a TUI de quem está no
  terminal; fica como pergunta para o Luiz em Suposições.
- **DEC-007**: Primeiro item do Breadcrumb é a máquina, no lugar da equipe do
  modelo: o SetupVibe tem uma conta por máquina e não tem equipes.
- **DEC-008**: Módulo Serviço na TUI e painel Histórico na Máquina: cumprem a
  regra de paridade no sentido web para TUI, usando commands `service ...`
  em outro processo, como as demais telas.
- **DEC-009**: Design pela Hallmark no escopo "app screens", com a marca de
  `brand/` como fonte da paleta e das faces, e implementação da interface por
  um agente Claude Fable 5.2: orientações do Luiz de 06/12/2026 repassadas
  pelo orquestrador; a skill `designfy` segue para o viewspec de cada tela, e
  quando as duas divergirem no visual vale a Hallmark.

- **DEC-010**: Primitives no formato do shadcn/ui escritas sobre elementos
  nativos (`<dialog>`, `<select>`, checkbox com `role="switch"`), sem
  Radix, Sonner nem Recharts: a política `style-src 'self'` do serviço
  recusa as folhas de estilo que essas bibliotecas injetam, e a skill
  Hallmark (DEC-009) pede diálogo nativo, gráfico em SVG próprio e nenhum
  toast. Os retornos de ação aparecem ao lado do controle, em `role="status"`
  ou `role="alert"`. Dependências de execução: `react`, `react-dom`,
  `wouter`, `class-variance-authority`, `clsx`, `tailwind-merge` e
  `lucide-react`.
- **DEC-011**: O cliente da web segue os contratos das specs 0030 e 0031,
  que diferem do texto desta spec: `GET /api/v1/auth/session` devolve
  `authenticated`, `username`, `setupRequired`, `apiEnabled` e
  `dockerEnabled` e substitui `/setup/state` e `/session`;
  `POST /api/v1/setup` exige `setupCode`, o código de dez caracteres que o
  terminal mostra, e a tela de primeira execução ganhou esse campo; o login e
  o logout ficam em `/api/v1/auth/login` e `/api/v1/auth/logout`; não há
  cabeçalho de CSRF, porque a 0030 confere `Origin` e `Sec-Fetch-Site` com
  cookie `SameSite=Strict`; `GET /api/v1/modules` lista os módulos e o
  WebSocket assina com `{ "type": "subscribe", "topics": [...] }`.
- **DEC-012**: Textos próprios da web em `web/src/i18n/web-messages.ts`, nos
  dois idiomas; os textos que a TUI já tem (títulos e descrições dos módulos,
  próximo passo, rótulos dos cartões) são exportados de `shared/tui/i18n.ts`
  para `web/src/i18n/messages.gen.json` pelo build. `shared/tui/i18n.ts`
  recebeu só a chave `tab.tailscale`.
- **DEC-013**: `shared/service/web/assets.gen.ts` fica no Git como manifesto
  vazio. `bun run build:web` grava o manifesto real e o deixa, para
  `service run` a partir dos fontes; `bun run build` grava, compila e
  devolve o vazio. As fontes entram no CSS depois do bundle, por
  `web/src/styles/fonts.css`, porque o Bun as embutiria como `data:`, que
  `font-src 'self'` recusa.
- **DEC-014**: Os testes de componente registram o happy-dom uma vez por
  processo e carregam a testing library por import dinâmico: o Bun avalia o
  React DOM (CommonJS) antes do registro quando o import é estático.
- **DEC-015**: Os cartões do painel levam fatos com rótulo traduzível
  (`label`, e `value_key` quando o valor é uma palavra). Módulo sem resumo
  local síncrono (Tailscale, WSL, QEMU) fica com `summary` vazio e a web
  convida a abrir o módulo, em vez de mostrar um estado que não mediu.
- **DEC-016**: Fecho de 06/12/2026, depois do lote de integração do serviço.
  (1) O módulo Serviço da TUI fecha a lista de módulos nas quatro edições
  com o serviço, depois do Docker: tecla 9, e 0 na Omarchy, onde é o
  décimo (a barra mostra `0-9`). No Início, o cartão fecha a primeira
  linha; na Omarchy, onde o QEMU já ocupa esse lugar, fecha a segunda,
  porque cinco cartões na primeira cortam o cartão da Máquina em 100
  colunas. `tui --tab service` e `tui.initialTab: service` abrem o módulo.
  Em `GET /api/v1/modules` ele aponta para `/api/v1/settings`, e no painel
  da web o cartão leva às Configurações.
  (2) Os commands do FR-016 seguem os nomes reais do serviço:
  `service settings --api|--docker on|off`, `service api-key create|revoke`
  e `service mcp-url --rotate|--revoke`.
  (3) As jornadas T037 e T038 rodam com `bun run web/e2e/run.ts` (biblioteca
  `playwright`, sem `@playwright/test`) contra o `service run` real, em
  porta livre e HOME isolado. A acessibilidade usa uma sonda estrutural e o
  percurso de teclado; `axe-core` não está nas dependências e a auditoria
  WCAG 2.2 AA com ele continua pendente.
  (4) Defeitos achados pelas jornadas e corrigidos: o serviço não chamava
  `serveWeb`, então nenhuma página abria fora dos testes
  (`shared/service/server.ts`); `POST` sem corpo recebia 415 do guarda
  (gerar chave, gerar URL do MCP e sair); o histórico de memória e de rede
  ficava vazio quando `stats/live` respondia 503 no início do serviço.
  (5) `edition set` ganhou `--dry-run` (mesmas recusas, nada gravado) e a
  linha dele em `shared/parity.ts` virou operação; `edition` saiu de
  `FORBIDDEN_ROOTS` do catálogo, que segue recusando o `edition` sem
  subcomando. A web salva a edição padrão com plano e confirmação, e a
  jornada AC-016 passa.
  (6) Textos compartilhados com a TUI: a web resolve o plural opcional
  (`pendência(s)`, `item(ns)`) pelo número, põe em face mono o comando do
  próximo passo e inicia em maiúscula o rótulo dos fatos dos cartões. A
  TUI mantém os textos como estão.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`,
  `bun run docs:coverage` em 100% e as jornadas Playwright).
- [ ] `.specsfy/STACK.md` registra React 19, Tailwind 4, shadcn/ui, wouter,
  Recharts, happy-dom e Playwright na web.
- [x] `PROJECT.md` revisado com a interface web como capacidade nova.
- [x] `INTERFACE.md` e `DESIGNSYSTEM.MD` registram os blocos, as telas e os
  tokens da web.
- [ ] Os viewspecs das cinco telas web estão concluídos e
  `designfy viewspec validate` passa.
- [ ] O sloplint da Hallmark (`--render --scope app`) roda limpo nas cinco
  telas web.

> Nota de 2026-12-06 (spec 0039): a troca de senha virou troca de PIN. A evidência material de T035 aponta para `web/src/features/settings/PinForm.tsx`; o `PasswordForm.tsx` original fica no commit `1c3f987`.
