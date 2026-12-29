# Especificação integrada: Tailscale com uma credencial só

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0117 |
| Slug | 0117-tailscale-credencial-unica |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-29T10:55:48.482Z |
| Effort rationale | Primeira integração com a API do Tailscale: credencial com acesso total fora de todas as superfícies, edição segura da política, entrada desta máquina sem derrubar a conexão, rota própria de sessão, duas visões e sete páginas na web e na TUI, manuais de quatro edições, sem tabela nova. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (visões Credencial e Rede no módulo Tailscale da web e da TUI, páginas de conectar e remover a credencial, de preparar a rede, de máquina da rede, de remover máquina e de entrar com a credencial, e a explicação de entrada em Esta máquina) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 29/12/2026 o Luiz perguntou, nas palavras dele: "Consigo fazer que
configurar o Tailscale apenas oferecendo o token global, aquele token com
todas as opções disponíveis, todas as permissões? Eu consigo oferecer essa
configuração única para facilitar para o usuário?". Depois de ler a
proposta (OAuth como caminho principal, token de API como alternativa),
respondeu: "pode fazer". A captura está em
`specs/inbox/processed/2026-12-29-054739-tailscale-credencial-unica.md`.

Hoje o SetupVibe só põe uma máquina na tailnet pelo login por URL ou QR
(specs 0017, 0034 e 0049). A spec 0049 deixou a chave de autenticação de
fora (DEC-006) porque faltava um canal de segredo na API. Para colocar um
servidor na rede sem abrir o navegador, preparar a etiqueta da política,
aprovar uma máquina nova ou ver quem está na rede, a pessoa precisa do
painel do Tailscale. `remote init` já sabe entregar uma chave ao
`tailscale up` pelo stdin (`shared/init/remote-network.ts`), mas ninguém
gera essa chave.

#### Resultado desejado

A pessoa cola uma credencial do Tailscale uma vez, num passo a passo com o
link da página de credenciais. O SetupVibe reconhece o tipo, testa com uma
leitura, diz a que rede ela pertence e o que ela permite, e só então guarda
cifrado no cofre. Com ela, o SetupVibe prepara a etiqueta `tag:setupvibe`
na política, põe esta máquina na rede com uma chave de uso único, gera a
chave de entrada de um servidor novo e mostra e cuida das máquinas da rede,
pela CLI, pela API, pelo MCP, pela web e pela TUI, sem que a credencial
apareça fora do cofre.

#### Métricas de sucesso

- Uma credencial válida passa de colada a guardada em um command
  (`tailscale credential connect`) ou uma página, com a rede e as
  permissões mostradas antes de guardar.
- Zero ocorrências do valor de teste da credencial ou de uma chave de
  entrada em argv, ambiente de processo, corpo de operação, plano,
  registro, resposta da API ou resultado do MCP nos testes.
- Zero escritas na política sem diferença mostrada, validação e versão
  lida; zero mudanças numa máquina já conectada sem confirmação.
- `bun run validate` e `bun run docs:coverage` passam com os commands
  novos.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Leitura do código em 29/12/2026 → o command `tailscale` existe
  nas edições com a capacidade `tailscale-serve` (`remote`, `server`,
  `linux` e `omarchy`, em `shared/core/app/edition.ts`), com `status`,
  `netcheck`, `login`, `serve`, `funnel`, `panel`, `prefs`, `set`, `up`,
  `down` e `logout` em `shared/commands/remote-tailscale.ts`. macOS,
  Windows e WSL só leem o módulo (spec 0049, DEC-001).
- **R-002**: Entrada por chave hoje → `pairRemote` em
  `shared/init/remote-network.ts` roda `tailscale up --timeout=8s
  --auth-key=file:/dev/stdin` com a chave no `input` do runner e nunca
  registra a saída crua; `remote init` recusa arquivo de respostas com
  `authkey` no nome. É o caminho que esta spec reaproveita.
- **R-003**: Segredos hoje → `shared/core/config/credentials.ts` guarda um
  cofre cifrado em `credentials.json` com nomes `[a-z0-9_.-]`;
  `shared/proxmox/connections.ts` guarda o segredo do token como
  `proxmox.<nome>` e só o tira do cofre dentro do transporte;
  `shared/service/api/routes/proxmox.ts` aceita o segredo no corpo só de
  sessão (`session_required` com a chave da API).
- **R-004**: Catálogo de operações → `shared/service/api/operations/catalog.ts`
  recusa `--reveal`, `--stdin` e `--password-stdin` (`BLOCKED_OPTIONS`) e
  manda cada valor sensível para uma rota própria (`ANSIBLE_ROUTES`,
  `DOCKER_VALUE_ROUTES`), o modelo desta spec.
- **R-005**: Máscara → `redactSecrets` em `shared/tailscale/manage.ts` troca
  `tskey-...` por `tskey-••••` em toda mensagem; vale também para as saídas
  novas.
- **R-006**: Telas → a web tem `/tailscale/:view?` com as visões
  `self`, `services`, `funnel`, `panel`, `settings`, `peers` e `check`
  (`web/src/app/modules.ts`) e páginas próprias de peer e de serviço; a TUI
  tem sete visões em `MANAGER_VIEWS` (`shared/tui/tailscale.ts`) e reserva
  `E`, `L`, `T` e `P` como teclas globais (`shared/core/tui/keys.ts`).
- **R-007** [critical] O token de acesso à API vale de 1 a 90 dias e tem acesso total à API — Verdict: verified — Confidence: high — Evidence: research/tailscale-docs-2026-12-29.md#kb-1101-api — Budget: 1/5
- **R-008** [critical] O cliente OAuth troca ID e segredo por um token de 1 hora; o escopo `all` dá todos os escopos e todas as etiquetas; toda chave criada por OAuth exige etiqueta — Verdict: verified — Confidence: high — Evidence: research/tailscale-docs-2026-12-29.md#kb-1215-oauth-clients — Budget: 1/5
- **R-009** [critical] O escopo `auth_keys` permite `POST /api/v2/tailnet/{tailnet}/keys`; `policy_file:read` permite ler e validar a política (`GET .../acl`, `POST .../acl/validate`) e `policy_file` permite gravar (`POST .../acl`); `devices:core:read` lê as máquinas e `devices:core` aprova, muda o vencimento da chave e remove — Verdict: verified — Confidence: high — Evidence: research/tailscale-docs-2026-12-29.md#kb-1623-trust-credentials — Budget: 1/5
- **R-010** [critical] A chave de uso único é revogada sozinha depois do uso; revogar uma chave não desautoriza as máquinas que entraram com ela — Verdict: verified — Confidence: high — Evidence: research/tailscale-docs-2026-12-29.md#kb-1085-auth-keys — Budget: 1/5
- **R-011** [critical] A etiqueta precisa existir em `tagOwners` antes de ir para uma máquina; lista de donos vazia vale e deixa a etiqueta com Owners, Admins e Network admins; máquina com etiqueta nasce com o vencimento da chave desligado — Verdict: verified — Confidence: high — Evidence: research/tailscale-docs-2026-12-29.md#kb-1068-tags — Budget: 1/5
- **R-012**: O que a documentação lida não confirma → se o token de API cria chave por `POST /api/v2/tailnet/{tailnet}/keys` (o corpo não aparece), se a política tem `ETag` e aceita `If-Match`, e se a API devolve o vencimento do próprio token. Ficam como S-001, S-002 e S-005 da seção 16, conferidas pelo lote 1 (research, seção `api-reference`).
- **R-013**: CLI local → `tailscale version` 1.104.6; `--auth-key` aceita
  `file:<caminho>`; `--advertise-tags` recebe etiquetas; `--force-reauth`
  avisa que pode derrubar a conexão (research, seção `cli-local`).

#### Fontes e contexto consultados

- `specs/inbox/processed/2026-12-29-054739-tailscale-credencial-unica.md` e o brief
  `estado/briefs/setupvibe-2026-12-29-ta0-opus-spec-tailscale-credencial.md`
  do Hub, com o aviso do orquestrador de 29/12/2026 que separa a gestão das
  outras máquinas por SSH na spec 0118.
- Specs `completed/0013-tailscale-machine-modules`,
  `completed/0049-tailscale-manager` (DEC-006) e
  `completed/0054-tailscale-panel`; modelo de forma
  `in-progress/0114-swarm-recursos`.
- Código: `shared/tailscale/{client,manage,panel,status}.ts`,
  `shared/commands/remote-tailscale.ts`, `shared/commands/remote-init.ts`,
  `shared/init/remote-network.ts`, `shared/auto/`,
  `shared/mcp/tailscale-manage.ts`, `shared/tui/tailscale.ts`,
  `shared/core/config/credentials.ts`, `shared/proxmox/connections.ts`,
  `shared/service/api/routes/{modules,proxmox,ansible}.ts`,
  `shared/service/api/operations/catalog.ts`, `shared/parity.ts`,
  `web/src/modules/tailscale/` e `web/src/app/modules.ts`.

#### Documentação consultada

- Tailscale, "Tailscale API", <https://tailscale.com/kb/1101/api>, lida em
  29/12/2026: vencimento e alcance do token de API.
- Tailscale, "OAuth clients", <https://tailscale.com/kb/1215/oauth-clients>,
  lida em 29/12/2026: troca por token, duração, `scope`, `tags`, `all`, `-`
  como tailnet e etiqueta obrigatória.
- Tailscale, "Trust credentials",
  <https://tailscale.com/kb/1623/trust-credentials>, lida em 29/12/2026:
  tabela de escopos e rotas.
- Tailscale, "Auth keys", <https://tailscale.com/kb/1085/auth-keys>, lida em
  29/12/2026: uso único, pré-aprovação, revogação.
- Tailscale, "Tags", <https://tailscale.com/kb/1068/tags>, lida em
  29/12/2026: `tagOwners`, donos vazios e vencimento desligado.
- Tailscale, referência da API, <https://tailscale.com/api>, lida em
  29/12/2026: só a navegação carregou; os corpos e cabeçalhos ficam como
  suposição (seção 16).

#### Artefatos de pesquisa armazenados

- `research/tailscale-docs-2026-12-29.md`: resumo do que cada página
  oficial diz e não diz, com trechos curtos em inglês, lido em 29/12/2026,
  para sustentar R-007 a R-013. Nenhuma chamada à API foi feita.

#### Dúvidas respondidas

- **Q**: Dá para configurar tudo com uma credencial só? → **A**: sim, com
  um cliente OAuth com o escopo `all` (recomendado, porque dá todas as
  etiquetas e tokens de 1 hora) ou com um token de API (alternativa, com
  acesso total e vencimento de 1 a 90 dias). Escolha do Luiz: "pode fazer".
- **Q**: O token de API cria chave de entrada e lê a política com versão?
  → **A**: a documentação lida não confirma; fica como suposição S-001 e
  S-002, conferida pelo lote 1 na referência da API antes do código
  (DEC-014).
- **Q**: A gestão das outras máquinas entra aqui? → **A**: não. Por aviso
  do orquestrador de 29/12/2026, instalar o Tailscale em outras máquinas por
  SSH, as chaves, o estado e as ações delas são a spec 0118. Esta spec só
  entrega o contrato que a 0118 usa: criar chave de uso único e listar as
  máquinas da rede (DEC-013).

#### Dúvidas abertas

Nenhuma que impeça a definição. O brief manda seguir sem perguntas; as
escolhas que sobraram estão na seção 17 e as lacunas da documentação, na
seção 16.

### 3. Escopo e atores

#### Incluído

- Conectar com uma credencial: passo a passo com o link da página de
  credenciais, reconhecimento pelo formato (cliente OAuth com ID e segredo,
  ou token de API), teste com uma leitura, rede e permissões mostradas, e
  só então a gravação.
- Ver a credencial guardada (tipo, rede, permissões, data de gravação,
  vencimento do token de API) com aviso antes de vencer, e remover com o
  nome da rede digitado e o lembrete de revogar no painel do Tailscale.
- Guardar cifrado no cofre existente, sem o valor passar por argv,
  ambiente, corpo de operação, plano, registro, resposta da API ou MCP.
- Preparar a rede: criar `tag:setupvibe` em `tagOwners` quando faltar, com a
  diferença exata, validação, confirmação e gravação só sobre a versão
  lida, preservando comentários; ou o trecho para colar.
- Colocar esta máquina na rede com uma chave de uso único, curta,
  pré-aprovada e com etiqueta, pelo stdin do `tailscale up`; máquina já
  conectada só muda com confirmação.
- Chave de entrada de uso único para um servidor novo, mostrada só na CLI,
  num terminal e com `--reveal`, e a função interna que a spec 0118 usa.
- Notebook pessoal: o login por QR continua, recomendado quando a pessoa
  quer a máquina no nome dela, com a diferença explicada.
- Ver a rede: máquinas com etiqueta, dono, última conexão, vencimento da
  chave, versão nova disponível e aprovação; aprovar, ligar ou desligar o
  vencimento da chave e remover máquina.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI, nas
  edições `remote`, `server`, `linux` e `omarchy`.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Gestão das outras máquinas por SSH (instalar o Tailscale nelas, levar a
  chave, estado e ações) e o uso da chave no `remote init`: spec 0118.
- Editor completo da política: o risco de cortar o acesso da rede inteira
  pede um editor próprio, com testes da política; aqui só entra a etiqueta.
- Usuários e convites: mexem em contas de pessoas, fora do que o SetupVibe
  administra numa máquina.
- DNS, MagicDNS e servidores de nome: mudam a resolução de todas as
  máquinas da rede.
- Cobrança e plano da conta: não têm efeito na operação da máquina.
- Várias redes ao mesmo tempo: uma credencial guardada por usuário do
  SetupVibe; trocar de rede é remover e conectar outra.
- Identidade federada (OIDC) das credenciais de confiança: pede um sistema
  emissor de tokens, que uma máquina comum não tem.
- Mudar etiquetas de máquinas, sub-redes, nós de saída e chaves
  reutilizáveis.
- macOS, Windows e WSL: só leem o módulo e não têm o command `tailscale`
  (spec 0049, DEC-001).

#### Atores

- **Operador**: Luiz e quem administra servidores e notebooks com o
  SetupVibe, pela CLI, pela TUI, pela web (Tailscale) ou por um agente no
  MCP; dono ou admin da tailnet, que cria a credencial.
- **Agente no MCP**: lê a credencial sem o valor e a rede, e aprova
  máquinas; não recebe credencial nem chave.
- **Spec 0118**: consome as funções internas de criar chave de uso único e
  listar as máquinas.
- **API do Tailscale** (`https://api.tailscale.com/api/v2`) e o cliente
  local `tailscale` desta máquina.

### 4. Princípios e restrições do projeto

- **PR-001**: paridade CLI, API, MCP, TUI e web (regras de 06/12 e
  22/12/2026); as exceções, com motivo, estão em DEC-008 e DEC-009.
- **PR-002**: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo. A rota da credencial passa o valor ao command pelo stdin
  do executor.
- **PR-003**: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- **PR-004**: a credencial e as chaves de entrada não passam por argumento,
  ambiente do processo, corpo de operação, plano, registro, resposta da API
  nem contexto de um agente.
- **PR-005**: os testes usam um transporte HTTP falso e um executor falso
  injetados; nenhum teste chama a rede, a API do Tailscale nem o cliente
  real. Esta máquina depende do Tailscale: nenhum ensaio roda `tailscale
  up`, `down`, `set`, `login` ou `logout` de verdade.
- **PR-006**: código, mensagens da CLI e identificadores em inglês; textos
  da TUI e da web pelos arquivos de i18n existentes, em português simples,
  "container" sem tradução, sem as palavras "senha" e "password" nos textos
  da web.
- **PR-007**: na web, cada estado tem página e caminho próprios, sem `?`
  nem parâmetro no endereço (spec 0111).

### 5. Histórias de usuário

#### US-001 — Conectar com uma credencial só (P1)

Como operador, quero colar uma credencial do Tailscale uma vez, num passo a
passo, e ver a que rede ela pertence e o que ela permite antes de guardar,
para configurar tudo sem decorar escopos.

**Por que P1**: é o pedido do Luiz e a base das outras histórias.
**Teste independente**: `tailscale credential connect` com ID e segredo no
stdin e um transporte falso trocar por token, ler as máquinas, mostrar a
rede e as permissões e só então gravar no cofre.
**Requisitos**: FR-001, FR-002, NFR-002, NFR-004

#### US-002 — Guardar e remover sem vazar (P1)

Como operador, quero que a credencial fique cifrada e nunca volte por
nenhuma superfície, e que remover peça o nome da rede e lembre de revogar,
para que um vazamento não dê a rede inteira a alguém.

**Por que P1**: a credencial dá acesso total à rede.
**Teste independente**: procurar o valor de teste em argv, ambiente,
registro, histórico de operações e respostas, e não achar.
**Requisitos**: FR-003, FR-004, NFR-001, NFR-003

#### US-003 — Preparar a rede com a etiqueta (P1)

Como operador, quero que o SetupVibe crie `tag:setupvibe` na política
quando faltar, mostrando a diferença e sem apagar meus comentários, para
poder pôr máquinas na rede com etiqueta.

**Por que P1**: sem a etiqueta, a chave criada por OAuth não sai.
**Teste independente**: `tailscale network prepare --dry-run` sobre uma
política HuJSON com comentários mostrar só a linha nova, e a gravação
mandar a versão lida.
**Requisitos**: FR-005, NFR-003, NFR-004

#### US-004 — Colocar esta máquina na rede (P1)

Como operador, quero pôr esta máquina na rede com a credencial guardada,
sem navegador, e saber quando prefiro o login por QR, para preparar um
servidor em um passo.

**Por que P1**: é o ganho direto da credencial única num servidor.
**Teste independente**: `tailscale enroll` numa máquina em `NeedsLogin`
criar uma chave de uso único com etiqueta e entregá-la ao `tailscale up`
só pelo stdin.
**Requisitos**: FR-006, NFR-001, NFR-003

#### US-005 — Chave de entrada para um servidor novo (P2)

Como operador, quero gerar uma chave de uso único para outro servidor sem
levar a credencial total para lá, e que a spec 0118 use a mesma função.

**Por que P2**: a gestão por SSH vem na 0118; aqui fica o contrato.
**Teste independente**: `tailscale key create --reveal` num terminal
mostrar a chave uma vez, e sem `--reveal` mostrar só o ID e o vencimento.
**Requisitos**: FR-007, FR-008, NFR-001

#### US-006 — Ver e cuidar das máquinas da rede (P1)

Como operador, quero ver as máquinas da rede com etiqueta, dono, última
conexão, vencimento da chave e versão nova, e aprovar, mudar o vencimento
da chave e remover uma máquina, sem abrir o painel do Tailscale.

**Por que P1**: máquina com chave vencendo ou esperando aprovação some da
rede sem aviso.
**Teste independente**: `tailscale devices --json` com o transporte falso
trazer os campos, e `tailscale device remove` recusar a própria máquina.
**Requisitos**: FR-008, FR-009, NFR-003, NFR-004

#### US-007 — Ter tudo em todas as superfícies (P1)

Como operador, quero estes recursos na API, no MCP, na web e na TUI, com os
manuais em dia, para operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `tailscale_network` e
`tailscale_network_action` no MCP, as visões Credencial e Rede na web e na
TUI, e o teste de paridade passando.
**Requisitos**: FR-010, FR-011, FR-012, FR-013, FR-014, NFR-005, NFR-006

### 6. Cenários BDD de aceite

#### AC-001 — Passo a passo e reconhecimento do formato

**Cobre**: US-001, FR-001, NFR-004

```gherkin
@US-001 @FR-001 @NFR-004 @AC-001
Feature: Conectar a credencial

  Scenario: passo a passo
    When o operador roda "tailscale credential connect" num terminal sem credencial guardada
    Then a saída mostra os passos, o link da página de credenciais do Tailscale, recomenda o cliente OAuth com o escopo "all" e pede a credencial num campo oculto

  Scenario: cliente OAuth
    Given o stdin traz duas linhas, o ID do cliente e o segredo
    Then o command reconhece um cliente OAuth

  Scenario: token de API
    Given o stdin traz uma linha só
    Then o command reconhece um token de API e pede o vencimento com "--expires AAAA-MM-DD"

  Scenario: formato desconhecido
    Given o stdin está vazio, traz mais de duas linhas ou um valor com espaço ou caractere de controle
    Then o command sai com 2, diz o formato esperado e não chama a rede
```

#### AC-002 — Teste antes de guardar

**Cobre**: US-001, FR-001, FR-002, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @NFR-002 @AC-002
Feature: Teste da credencial

  Scenario: OAuth testado com uma leitura
    Given um transporte falso que aceita o cliente OAuth
    When o operador conecta a credencial
    Then o command pede o token em "/api/v2/oauth/token", lê "GET /api/v2/tailnet/-/devices" com o token e só depois grava no cofre

  Scenario: teste sem guardar
    When o operador passa "--dry-run"
    Then a saída mostra a rede e as permissões e o cofre não muda

  Scenario: nada de rede real
    Then o teste usa só o transporte falso injetado e nenhum processo "tailscale" é iniciado
```

#### AC-003 — Token de API e vencimento

**Cobre**: US-001, FR-001, FR-002, NFR-004

```gherkin
@US-001 @FR-001 @FR-002 @NFR-004 @AC-003
Feature: Token de API

  Scenario: vencimento informado
    Given um token de API válido no stdin e "--expires 2027-02-01"
    Then a credencial é guardada com o vencimento e todas as permissões, porque o token tem acesso total

  Scenario: vencimento fora da regra
    Given "--expires" no passado ou a mais de 90 dias de hoje
    Then o command recusa com o motivo, antes de chamar a rede

  Scenario: vencimento lido
    Given a resposta da API traz o vencimento do token em uso
    Then o vencimento lido vale e o informado só aparece se for diferente, com aviso
```

#### AC-004 — Credencial recusada no teste

**Cobre**: US-001, FR-001, NFR-004

```gherkin
@US-001 @FR-001 @NFR-004 @AC-004
Feature: Falha do teste

  Scenario: recusada
    Given o transporte falso responde 401 à troca ou à leitura
    Then o command sai com o código de credencial, diz que a credencial foi recusada pelo Tailscale e o cofre não muda

  Scenario: sem rede
    Given o transporte falso falha por tempo ou conexão
    Then o command sai com o código de rede, diz que não alcançou "api.tailscale.com" e o cofre não muda

  Scenario: mensagem sem o valor
    Then nenhuma mensagem de erro traz o valor colado, só "tskey-••••" quando o Tailscale ecoar algo
```

#### AC-005 — Permissões pelo nome

**Cobre**: US-001, FR-002, NFR-004

```gherkin
@US-001 @FR-002 @NFR-004 @AC-005
Feature: Permissões

  Scenario: escopo all
    Given um cliente OAuth com o escopo "all"
    Then a saída diz que a credencial permite tudo o que o SetupVibe usa

  Scenario: permissão faltando
    Given um cliente OAuth sem "auth_keys"
    Then a saída nomeia "auth_keys" e diz que entrar com a credencial e gerar chave para servidor novo deixam de funcionar

  Scenario: escopo não informado
    Given a resposta da troca não traz "scope"
    Then as permissões de leitura vêm das leituras de teste e as de escrita aparecem como "não conferida" até o primeiro uso
```

#### AC-006 — Ver a credencial guardada

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-006
Feature: Credencial guardada

  Scenario: leitura
    When o operador roda "tailscale credential show --json"
    Then a saída traz o tipo, a rede, as permissões, a data da gravação, a data do último teste e o vencimento, sem o valor

  Scenario: aviso antes de vencer
    Given um token de API que vence em 10 dias
    Then a leitura traz "expiresSoon: true" e a mensagem com a data

  Scenario: sem credencial
    Then a leitura sai com 0, "configured: false" e o command para conectar
```

#### AC-007 — Entrada só por stdin ou campo oculto

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-007
Feature: Entrada da credencial

  Scenario: sem argumento
    Then "tailscale credential connect" não tem opção que receba o valor e recusa um valor posicional

  Scenario: sem ambiente
    Given o ambiente tem uma variável com cara de credencial do Tailscale
    Then o command não lê o ambiente

  Scenario: campo oculto
    Given stdin e stdout num terminal
    Then o valor é pedido sem eco e a linha digitada não aparece na tela
```

#### AC-008 — Guardado cifrado e nunca devolvido

**Cobre**: US-002, FR-004, NFR-001, NFR-002

```gherkin
@US-002 @FR-004 @NFR-001 @NFR-002 @AC-008
Feature: Cofre

  Scenario: nomes no cofre
    Then o cliente OAuth fica como "tailscale.client_id" e "tailscale.client_secret" e o token como "tailscale.api_token", e os metadados sem valor em "tailscale-credential.json" com permissão 0600

  Scenario: token OAuth só em memória
    Then o token de 1 hora da troca não é gravado em disco nem no registro

  Scenario: varredura
    Given um valor de teste conhecido
    Then ele não aparece em argv, ambiente de processo, registro de execução, histórico de operações, metadados nem em nenhuma saída dos testes
```

#### AC-009 — Remover a credencial

**Cobre**: US-002, FR-003, NFR-003

```gherkin
@US-002 @FR-003 @NFR-003 @AC-009
Feature: Remover

  Scenario: nome da rede
    When o operador roda "tailscale credential remove --yes"
    Then o command recusa e pede "--confirm-name <rede>"

  Scenario: remoção
    When o operador passa o nome certo
    Then os nomes "tailscale.*" saem do cofre, os metadados somem e a saída lembra de revogar a credencial no painel do Tailscale, com o link

  Scenario: máquinas continuam
    Then a saída diz que as máquinas já na rede seguem conectadas
```

#### AC-010 — Plano da etiqueta com a diferença

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-010
Feature: Preparar a rede

  Scenario: etiqueta faltando
    When o operador roda "tailscale network prepare --dry-run"
    Then o plano mostra a diferença exata, só com a linha "\"tag:setupvibe\": []" dentro de "tagOwners"

  Scenario: validação antes
    Then o plano chama "POST /acl/validate" com a política nova e mostra o resultado antes de pedir confirmação

  Scenario: já pronta
    Given "tag:setupvibe" já existe em "tagOwners"
    Then o plano diz que nada muda e nada é gravado
```

#### AC-011 — Gravar só sobre a versão lida

**Cobre**: US-003, FR-005, NFR-003, NFR-002

```gherkin
@US-003 @FR-005 @NFR-003 @NFR-002 @AC-011
Feature: Gravação da política

  Scenario: versão lida
    When o operador confirma com "--yes"
    Then a gravação manda o "If-Match" com o "ETag" lido no plano

  Scenario: mudou no meio
    Given o transporte falso responde 412 à gravação
    Then o command diz que a política mudou depois da leitura, não tenta de novo e pede para rever o plano

  Scenario: sem versão
    Given a leitura não trouxe "ETag"
    Then o command não grava e mostra o trecho para colar
```

#### AC-012 — Comentários preservados e trecho para colar

**Cobre**: US-003, FR-005, NFR-004

```gherkin
@US-003 @FR-005 @NFR-004 @AC-012
Feature: HuJSON

  Scenario: comentários e vírgulas
    Given uma política com comentários "//" e "/* */" e vírgulas no fim
    Then a política gravada é igual à lida mais a linha nova, byte a byte no resto

  Scenario: sem tagOwners
    Given a política não tem "tagOwners"
    Then a diferença acrescenta o bloco "tagOwners" com a etiqueta logo depois da primeira chave

  Scenario: não dá para editar com segurança
    Given "tagOwners" aparece duas vezes, não é objeto ou a política não abre como objeto
    Then o command não grava, mostra o trecho para colar no painel do Tailscale e explica o motivo
```

#### AC-013 — Entrar com a credencial

**Cobre**: US-004, FR-006, NFR-001

```gherkin
@US-004 @FR-006 @NFR-001 @AC-013
Feature: Esta máquina na rede

  Scenario: plano
    Given esta máquina em "NeedsLogin" ou "Stopped"
    When o operador roda "tailscale enroll --dry-run"
    Then o plano mostra a rede, a etiqueta "tag:setupvibe", que a chave é de uso único, pré-aprovada e vence em 15 minutos

  Scenario: execução pelo stdin
    When o operador roda "tailscale enroll --yes"
    Then a chave é criada pela API e o executor recebe "tailscale up --auth-key=file:/dev/stdin --advertise-tags=tag:setupvibe" com a chave só no stdin

  Scenario: chave descartada
    Given o "tailscale up" falha
    Then o command apaga a chave pela API e o resultado traz só o ID dela
```

#### AC-014 — Máquina já conectada

**Cobre**: US-004, FR-006, NFR-003

```gherkin
@US-004 @FR-006 @NFR-003 @AC-014
Feature: Máquina conectada

  Scenario: mesma rede
    Given esta máquina "Running" na rede da credencial
    Then "tailscale enroll" diz que ela já está na rede e não chama a API nem o cliente

  Scenario: trocar de rede ou passar a usar etiqueta
    Given esta máquina "Running" noutra rede, ou na mesma rede sem etiqueta com "--tag"
    Then o command recusa sem "--confirm-disconnect" e avisa que a conexão atual pode cair

  Scenario: confirmado
    When o operador passa "--confirm-disconnect"
    Then o executor recebe também "--force-reauth" e a web manda "--after 5" como na spec 0049
```

#### AC-015 — Login por QR continua e a diferença explicada

**Cobre**: US-004, FR-006, FR-012, FR-013, FR-014

```gherkin
@US-004 @FR-006 @FR-012 @FR-013 @FR-014 @AC-015
Feature: Duas formas de entrar

  Scenario: QR intacto
    Then "tailscale login" segue como na spec 0049 e não usa a credencial

  Scenario: explicação
    Then Esta máquina, na web e na TUI, explica que entrar com a conta deixa a máquina no nome da pessoa, recomendado para notebook, e entrar com a credencial deixa a máquina com a etiqueta da rede, sem dono pessoal e com o vencimento da chave desligado, recomendado para servidor

  Scenario: manuais
    Then os manuais das quatro edições trazem a mesma explicação em português e inglês
```

#### AC-016 — Chave para servidor novo na CLI

**Cobre**: US-005, FR-007, NFR-001

```gherkin
@US-005 @FR-007 @NFR-001 @AC-016
Feature: Chave de entrada

  Scenario: sem reveal
    When o operador roda "tailscale key create --yes" sem "--reveal" e sem "--dry-run"
    Then o command sai com USAGE, explica que ninguém veria a chave, cita "tailscale key create --reveal" e nenhuma chave é criada

  Scenario: reveal num terminal
    Given stdin e stdout num terminal e sem "--json"
    When o operador passa "--reveal"
    Then a chave é de uso único, pré-aprovada, com "tag:setupvibe", vence em 1 hora e aparece uma vez, com o aviso de que dá entrada na rede até vencer

  Scenario: reveal fora de terminal
    Given stdout redirecionado ou "--json"
    Then "--reveal" é recusado antes de criar a chave, e nenhuma chave fica
```

#### AC-017 — Contrato para a spec 0118

**Cobre**: US-005, FR-007, FR-008, NFR-002

```gherkin
@US-005 @FR-007 @FR-008 @NFR-002 @AC-017
Feature: Funções internas

  Scenario: criar chave
    Then "createEntryKey({ hours, description })" devolve o ID, a chave e o vencimento só em memória, sem registrar a chave

  Scenario: listar máquinas
    Then "listDevices()" devolve as máquinas com os mesmos campos de "tailscale devices --json"

  Scenario: dependências injetadas
    Then as duas funções recebem o transporte e o relógio por parâmetro e os testes usam os falsos
```

#### AC-018 — Chave fora das outras superfícies

**Cobre**: US-005, FR-007, FR-010, FR-011, NFR-001

```gherkin
@US-005 @FR-007 @FR-010 @FR-011 @NFR-001 @AC-018
Feature: Onde a chave não sai

  Scenario: API
    Then a operação "tailscale key create" é recusada no catálogo com a indicação de usar a CLI

  Scenario: web e TUI
    Then a web e a TUI mostram o command da CLI com Copiar e nenhuma chave

  Scenario: MCP
    Then o MCP não tem ação que crie chave e a leitura mostra o mesmo command
```

#### AC-019 — Listar e ver as máquinas da rede

**Cobre**: US-006, FR-008, NFR-004

```gherkin
@US-006 @FR-008 @NFR-004 @AC-019
Feature: Máquinas da rede

  Scenario: lista
    When o operador roda "tailscale devices --json"
    Then cada máquina traz o ID, o nome, as etiquetas, o dono, a última conexão, o vencimento da chave, se o vencimento está desligado, se há versão nova, se está aprovada e se é esta máquina

  Scenario: detalhe
    When o operador roda "tailscale device show web-2 --json"
    Then a saída traz a máquina com os endereços, o sistema e a versão do cliente

  Scenario: sem credencial ou sem permissão
    Then a leitura sai com 0, "available: false" e o motivo, com a permissão que falta pelo nome
```

#### AC-020 — Aprovar e vencimento da chave

**Cobre**: US-006, FR-009, NFR-003

```gherkin
@US-006 @FR-009 @NFR-003 @AC-020
Feature: Cuidar de uma máquina

  Scenario: aprovar
    When o operador roda "tailscale device approve web-2 --yes"
    Then a requisição é "POST /api/v2/device/<id>/authorized" com aprovação verdadeira

  Scenario: vencimento da chave
    When o operador roda "tailscale device expiry web-2 off --yes"
    Then a requisição é "POST /api/v2/device/<id>/key" com o vencimento desligado e o plano avisa que a máquina não pedirá novo login

  Scenario: já no estado pedido
    Given a máquina já está aprovada ou com o vencimento no estado pedido
    Then o plano diz que nada muda e nada é enviado
```

#### AC-021 — Remover máquina

**Cobre**: US-006, FR-009, NFR-003

```gherkin
@US-006 @FR-009 @NFR-003 @AC-021
Feature: Remover máquina

  Scenario: nome digitado
    When o operador roda "tailscale device remove web-2 --yes"
    Then o command recusa e pede "--confirm-name web-2"

  Scenario: remoção
    When o operador passa o nome certo
    Then a requisição é "DELETE /api/v2/device/<id>" e o resultado avisa que a máquina precisa de nova entrada para voltar

  Scenario: esta máquina
    Given a máquina é esta máquina
    Then o command recusa sempre, com o motivo, e indica "tailscale logout"
```

#### AC-022 — API: leituras e rota da credencial

**Cobre**: US-007, FR-010, FR-004, NFR-001

```gherkin
@US-007 @FR-010 @FR-004 @NFR-001 @AC-022
Feature: API

  Scenario: leituras
    Then "GET /api/v1/tailscale/credential", "/network", "/network/devices/:id", "/network/policy" e "/network/key" respondem o mesmo que os commands com "--json", sem valor

  Scenario: rota da credencial
    When uma sessão manda "POST /api/v1/tailscale/credential"
    Then a rota passa o valor ao command pelo stdin do executor e responde só os metadados

  Scenario: chave da API
    When o pedido vem com a chave da API e não de uma sessão
    Then a rota responde "session_required" e nada é lido nem gravado
```

#### AC-023 — API: operações e recusas

**Cobre**: US-007, FR-010, FR-003, FR-009, NFR-003

```gherkin
@US-007 @FR-010 @FR-003 @FR-009 @NFR-003 @AC-023
Feature: Operações

  Scenario: aceitas
    Then "POST /api/v1/operations" aceita "tailscale credential remove", "network prepare", "enroll", "device approve", "device expiry" e "device remove", com "--confirm-name" quando pedido

  Scenario: recusadas
    Then "tailscale credential connect" é recusada com a indicação da rota própria e "tailscale key create" com a indicação da CLI

  Scenario: OpenAPI
    Then as rotas novas estão no OpenAPI com o "auth" de cada uma
```

#### AC-024 — MCP: lê e aprova

**Cobre**: US-007, FR-011, NFR-001

```gherkin
@US-007 @FR-011 @NFR-001 @AC-024
Feature: MCP

  Scenario: leitura
    Then "tailscale_network" com "resource" "credential", "devices", "device", "policy" ou "key" devolve o mesmo que a API, sem valor

  Scenario: aprovar com plano
    When um agente chama "tailscale_network_action" com "approve" e sem "confirm"
    Then a resposta é o plano e nada é enviado; com "confirm: true" a máquina é aprovada

  Scenario: stdio e HTTP
    Then as duas tools existem por stdio e por HTTP nas quatro edições com o command "tailscale"
```

#### AC-025 — MCP: o que não existe

**Cobre**: US-007, FR-011, NFR-005

```gherkin
@US-007 @FR-011 @NFR-005 @AC-025
Feature: Limites do MCP

  Scenario: sem credencial
    Then nenhuma tool recebe nem devolve credencial ou chave

  Scenario: sem escrita perigosa
    Then o MCP não grava a política, não entra com a credencial, não remove máquina, não muda o vencimento da chave e não remove a credencial

  Scenario: paridade declarada
    Then o teste de paridade lista essas ações como exceções de DEC-009
```

#### AC-026 — Web: credencial

**Cobre**: US-007, FR-012, FR-003, NFR-006

```gherkin
@US-007 @FR-012 @FR-003 @NFR-006 @AC-026
Feature: Web, credencial

  Scenario: visão Credencial
    When o operador abre "/tailscale/credential"
    Then a página mostra o tipo, a rede, as permissões com o que cada uma libera, o vencimento e as ações Conectar e Remover

  Scenario: conectar
    When o operador abre "/tailscale/credential/connect"
    Then a página tem os passos, o link da página de credenciais, a escolha entre cliente OAuth e token de API, os campos ocultos e o botão Testar e guardar

  Scenario: remover
    When o operador abre "/tailscale/credential/remove"
    Then a página pede o nome da rede digitado e lembra de revogar no painel do Tailscale
```

#### AC-027 — Web: rede, etiqueta e esta máquina

**Cobre**: US-007, FR-012, FR-008, NFR-006

```gherkin
@US-007 @FR-012 @FR-008 @NFR-006 @AC-027
Feature: Web, rede

  Scenario: visão Rede
    When o operador abre "/tailscale/network"
    Then a página lista as máquinas da rede numa tabela com a coluna ID, e a linha abre "/tailscale/network/devices/<id>"

  Scenario: preparar e entrar
    Then "/tailscale/network/prepare" mostra a diferença da política e "/tailscale/enroll" mostra o plano de entrada desta máquina

  Scenario: chave para servidor novo
    Then "/tailscale/network/key" mostra o command da CLI com Copiar e nenhuma chave
```

#### AC-028 — Web: estados e endereços

**Cobre**: US-007, FR-012, NFR-006, NFR-004

```gherkin
@US-007 @FR-012 @NFR-006 @NFR-004 @AC-028
Feature: Web, estados

  Scenario: estados
    Then cada página tem carregando, vazio, sem credencial, permissão faltando, erro com tentar de novo, plano, executando, erro do Tailscale e resultado

  Scenario: endereços
    Then nenhum endereço novo tem "?" nem parâmetro de consulta, e remover máquina abre "/tailscale/network/devices/<id>/remove"

  Scenario: textos
    Then nenhum texto da web nova tem as palavras "senha" ou "password"
```

#### AC-029 — TUI: credencial e esta máquina

**Cobre**: US-007, FR-013, FR-003, NFR-001

```gherkin
@US-007 @FR-013 @FR-003 @NFR-001 @AC-029
Feature: TUI, credencial

  Scenario: visão Credencial
    Then a TUI tem a visão Credencial com o tipo, a rede, as permissões e o vencimento, "C" conecta num formulário com campo oculto e "X" remove com o nome da rede digitado

  Scenario: campo oculto
    Then o valor digitado aparece como pontos e vai ao command só pelo stdin

  Scenario: entrar
    Then em Esta máquina, "e" abre o plano de entrada com a credencial e a explicação da diferença para o login por QR
```

#### AC-030 — TUI: rede e teclas

**Cobre**: US-007, FR-013, NFR-005

```gherkin
@US-007 @FR-013 @NFR-005 @AC-030
Feature: TUI, rede

  Scenario: visão Rede
    Then a TUI tem a visão Rede com as máquinas, "enter" abre o detalhe, "A" aprova, "V" muda o vencimento da chave, "R" remove, "t" prepara a etiqueta e "N" mostra o command da chave para servidor novo

  Scenario: plano e confirmação
    Then cada ação mostra o plano, a mesma tecla confirma, e a TUI mostra progresso e resultado

  Scenario: quadros
    Then os quadros de referência das duas visões passam nos tamanhos de referência e nos temas "terminal", "night" e "day"
```

#### AC-031 — Manuais nas quatro edições

**Cobre**: US-007, FR-014, NFR-005

```gherkin
@US-007 @FR-014 @NFR-005 @AC-031
Feature: Manuais

  Scenario: commands
    Then os manuais "cli.md", "mcp.md" e "tui.md" de remote, server, linux e omarchy, e os espelhos em "docs/en/", trazem os commands, as tools, as visões e as teclas novas

  Scenario: conceito
    Then "docs/conceitos/tailscale-credencial.md" e "docs/en/concepts/tailscale-credential.md" explicam o cliente OAuth, o token de API, a etiqueta e as duas formas de entrar

  Scenario: cobertura
    Then "bun run docs:coverage" fica em 100%
```

#### AC-032 — Edições sem o módulo completo

**Cobre**: US-007, FR-010, FR-014, NFR-005

```gherkin
@US-007 @FR-010 @FR-014 @NFR-005 @AC-032
Feature: Edições

  Scenario: quatro edições
    Then os commands novos existem em remote, server, linux e omarchy

  Scenario: macOS, Windows e WSL
    Then os commands, as rotas e as tools novas não existem nessas edições, e o módulo de leitura segue como está

  Scenario: paridade
    Then o teste de paridade cobre cada command novo com a rota, a tool e a tecla, nas quatro edições
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `tailscale credential connect` deve mostrar o passo a passo com o link da página de credenciais, ler a credencial do stdin ou de um campo oculto no terminal, reconhecer cliente OAuth (duas linhas) ou token de API (uma linha), testar com a troca OAuth quando houver e uma leitura de máquinas, e gravar só depois do teste passar; `--dry-run` testa sem gravar e `--expires` informa o vencimento do token de API.
- **FR-002**: `tailscale credential show` deve ler os metadados sem o valor (tipo, rede, permissões com o que cada uma libera, gravação, último teste, vencimento), avisar a partir de 14 dias antes do vencimento e explicar a ausência de credencial.
- **FR-003**: `tailscale credential remove` deve pedir `--confirm-name <rede>`, tirar os nomes `tailscale.*` do cofre e os metadados, e lembrar de revogar no painel do Tailscale, com o link.
- **FR-004**: A credencial deve ficar cifrada no cofre existente (`tailscale.client_id`, `tailscale.client_secret` ou `tailscale.api_token`), com os metadados sem valor em `~/.setupvibe/tailscale-credential.json` (0600), e o token OAuth de 1 hora só em memória.
- **FR-005**: `tailscale network prepare` deve ler a política em HuJSON com a versão, criar `tag:setupvibe` com donos vazios em `tagOwners` quando faltar, mostrar a diferença exata, validar pela API antes, pedir confirmação, gravar só com `If-Match` da versão lida e preservar o resto do arquivo; quando não der para editar com segurança, mostrar o trecho para colar.
- **FR-006**: `tailscale enroll` deve pôr esta máquina na rede com uma chave de uso único, pré-aprovada, com `tag:setupvibe` e vencimento de 15 minutos, entregue ao `tailscale up` só pelo stdin, apagar a chave quando a entrada falhar, não tocar numa máquina já conectada na mesma rede e pedir `--confirm-disconnect` para trocar de rede ou passar a usar etiqueta; o login por QR segue igual.
- **FR-007**: `tailscale key create` deve criar uma chave de uso único, pré-aprovada, com `tag:setupvibe` e vencimento de 1 a 24 horas (padrão 1), mostrar o valor uma vez, só com `--reveal` num terminal e sem `--json`, recusar com USAGE e sem criar nada quando faltar `--reveal` (o `--dry-run` mostra o plano), e `shared/tailscale/keys.ts` deve exportar `createEntryKey` para a spec 0118.
- **FR-008**: `tailscale devices` e `tailscale device show` devem ler as máquinas da rede com ID, nome, etiquetas, dono, última conexão, vencimento da chave, vencimento desligado, versão nova, aprovação, endereços, sistema, versão do cliente e se é esta máquina, e `shared/tailscale/devices.ts` deve exportar `listDevices` para a spec 0118.
- **FR-009**: `tailscale device approve`, `tailscale device expiry <on|off>` e `tailscale device remove` devem mudar a máquina pela API com plano, não enviar nada quando o estado já é o pedido, pedir `--confirm-name` para remover e recusar sempre remover esta máquina.
- **FR-010**: A API do serviço deve ler em `GET /api/v1/tailscale/{credential,network,network/devices/:id,network/policy,network/key}`, receber a credencial só de sessão em `POST /api/v1/tailscale/credential`, aceitar as mudanças sem valor em `POST /api/v1/operations`, recusar `credential connect` e `key create` no catálogo e descrever tudo no OpenAPI.
- **FR-011**: O MCP deve registrar `tailscale_network` (leitura de credencial sem valor, máquinas, máquina, política e o command da chave) e `tailscale_network_action` (só aprovar máquina, com plano por padrão e `confirm: true`), por stdio e HTTP, nas quatro edições.
- **FR-012**: A web deve ter as visões Credencial e Rede no módulo Tailscale, as páginas de conectar e de remover a credencial, de preparar a rede, de máquina da rede, de remover máquina, de entrar com a credencial e da chave para servidor novo, e a explicação das duas formas de entrar em Esta máquina, cada uma com caminho próprio.
- **FR-013**: A TUI deve ter as visões Credencial e Rede, o formulário com campo oculto, a ação de entrar em Esta máquina e as ações de máquina, cada uma com plano, confirmação, progresso e resultado.
- **FR-014**: Os manuais de `remote`, `server`, `linux` e `omarchy` em português e inglês, `docs/comandos.md`, `docs/user/12-servico-web-api-e-mcp.md` e as páginas de conceito novas devem documentar commands, opções, tools, rotas, visões, teclas e códigos de saída.

#### Não funcionais

- **NFR-001**: a credencial e as chaves de entrada nunca aparecem em argv, ambiente do processo, corpo de operação, plano, histórico de operações, registro de execução, resposta da API, tela da web, tela da TUI nem resultado do MCP; a chave só sai pela CLI com `--reveal` num terminal. **Verificação**: varredura do valor de teste em todas as saídas nos testes de AC-007, AC-008, AC-013, AC-016, AC-022 e AC-024.
- **NFR-002**: nenhum teste chama a rede, a API do Tailscale nem o cliente real: transporte HTTP, executor e relógio falsos injetados. **Verificação**: os testes rodam com `fetch` global trocado por uma função que falha e o executor real ausente.
- **NFR-003**: nada derruba a rede ou esta máquina em silêncio: remover credencial e máquina pedem o nome digitado; esta máquina não é removida; máquina conectada só muda com `--confirm-disconnect`; a política só é gravada com diferença, validação, confirmação e versão lida. **Verificação**: testes de recusa em AC-009, AC-011, AC-014, AC-020 e AC-021.
- **NFR-004**: todo erro tem causa legível: credencial recusada, sem rede, permissão faltando pelo nome do escopo e o que deixa de funcionar, política que mudou, e o erro do Tailscale com `tskey-••••` no lugar de qualquer chave. **Verificação**: testes de AC-004, AC-005, AC-012 e AC-019.
- **NFR-005**: paridade: o teste de paridade cobre os commands novos nas quatro edições com rota, tool e tecla, e declara as exceções de DEC-008 e DEC-009; os manuais ficam com cobertura de 100%. **Verificação**: `shared/tests/tailscale-network-mcp.test.ts` e `bun run docs:coverage`.
- **NFR-006**: a web nova não usa `?` nem parâmetro de consulta, e os textos dela não usam "senha" nem "password". **Verificação**: teste em `web/tests/modules/tailscale-network.test.tsx` que percorre as rotas e os textos.

#### Erros e casos-limite

- Formato: valor com espaço, caractere de controle ou acima de 512
  caracteres → recusa antes da rede; uma linha vazia no fim do stdin é
  ignorada.
- Prefixo `tskey-` ausente → aceito, porque a documentação não fixa o
  formato (S-003); o teste com a API decide.
- Duas linhas onde a primeira começa por `tskey-` e a segunda não → recusa
  com a ordem esperada (ID primeiro, segredo depois).
- Troca OAuth responde sem `access_token` → credencial recusada.
- Credencial já guardada → `connect` pede `--replace`; o teste da nova
  passa antes de a antiga sair do cofre.
- Nome da rede desconhecido (a API não o informa e nenhuma máquina tem nome
  com sufixo) → a rede aparece como "rede da credencial" e o nome digitado
  para remover passa a ser `tailscale` (DEC-006).
- Token de API vencido (data guardada no passado) → as ações recusam com a
  data e indicam conectar de novo; as leituras explicam.
- Política: `tagOwners` com `tag:setupvibe` em outra caixa (`Tag:SetupVibe`)
  conta como existente, porque o Tailscale não diferencia maiúsculas.
- Política acima de 1 MiB → só o trecho para colar.
- Resposta 403 de uma rota → permissão faltando, com o escopo da tabela de
  R-009; 429 → espera e uma nova tentativa só para leituras.
- Esta máquina na lista: pelo ID estável do nó do `tailscale status --json`
  (`Self.ID`) comparado ao ID do nó da API (S-004); sem par, a remoção
  compara também o nome e o primeiro IP da tailnet.
- Entrada desta máquina sem `tailscaled` ou sem o cliente → o mesmo
  tratamento de `pairRemote` (estado pendente com o próximo passo).
- `enroll` quando o cliente pede aprovação depois da entrada → não deve
  acontecer com chave pré-aprovada; se acontecer, o resultado diz o estado e
  indica `tailscale device approve`.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Não se aplica: um subagente por lote, com revisão do orquestrador.

#### Contexto existente

- Cliente local e regra de permissão do `tailscale` (`tailscaleDeps`,
  `redactSecrets`, `nodeState` em `shared/tailscale/manage.ts`).
- Entrada por stdin (`pairRemote` em `shared/init/remote-network.ts`).
- Cofre (`setCredential`, `getCredential`, `removeCredential`,
  `listCredentials` em `shared/core/config/credentials.ts`) e o modelo de
  segredo de conexão do Proxmox.
- Catálogo de operações, `BLOCKED_OPTIONS` e rotas de valor em
  `shared/service/api/operations/catalog.ts`; `readBody`/`readJson` e
  `signedIn` nas rotas.

#### Arquitetura e módulos

- `shared/tailscale/api.ts`: transporte HTTP para
  `https://api.tailscale.com/api/v2` com `fetch` injetado, troca OAuth com
  cache em memória até 1 minuto antes de vencer, `Authorization: Bearer`,
  tempo limite de 10 s, mapa de 401, 403, 412 e 429 para erros com o escopo
  pelo nome e `redactSecrets` em toda mensagem.
- `shared/tailscale/credential.ts`: reconhecimento do formato, teste,
  leitura das permissões, nome da rede, gravação no cofre e nos metadados,
  leitura sem valor, aviso de vencimento e remoção.
- `shared/tailscale/policy.ts`: leitura com `ETag`, varredura HuJSON que
  conhece texto, comentários e vírgulas sem reformatar, inserção da
  etiqueta, diferença, validação e gravação com `If-Match`, e o trecho para
  colar.
- `shared/tailscale/keys.ts`: `createEntryKey` e `deleteEntryKey`, e o
  fluxo de entrada desta máquina, que reusa o caminho do stdin de
  `pairRemote` pelo `tailscaleDeps.exec` com `input`.
- `shared/tailscale/devices.ts`: `listDevices`, leitura de uma máquina,
  esta máquina, aprovar, vencimento da chave e remover.
- `shared/commands/tailscale-network.ts`: os commands novos, montados no
  command `tailscale` de `shared/commands/remote-tailscale.ts`.

#### Migrations

Não aplicável: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova. Os metadados ficam em
`~/.setupvibe/tailscale-credential.json`, os valores no cofre.

#### Controllers e casos de uso

Rotas de leitura em `shared/service/api/routes/tailscale.ts` (novo), ligado
no roteador como as rotas de `modules.ts`; `POST
/api/v1/tailscale/credential` só de sessão, com o valor no stdin do
command; operações sem valor em `POST /api/v1/operations`.

#### Views e experiência

Web: `CredentialView`, `CredentialConnectPage`, `CredentialRemovePage`,
`NetworkView`, `NetworkDevicePage`, `NetworkDeviceRemovePage`,
`NetworkPreparePage`, `NetworkKeyPage` e `EnrollPage` em
`web/src/modules/tailscale/`, as visões novas em `web/src/app/modules.ts`
e as rotas em `web/src/app/App.tsx`. TUI: `shared/tui/tailscale-network.ts`,
ligado em `shared/tui/tailscale.ts`.

#### Queries e repositórios

Nenhuma consulta ao `service.db`.

#### Jobs e processamento assíncrono

Não aplicável. Entrar com `--confirm-disconnect` pela web usa o `--after`
da spec 0049, que já roda num processo à parte.

#### Estrutura de arquivos

```text
shared/tailscale/{api,credential,policy,keys,devices}.ts
shared/commands/{tailscale-network,remote-tailscale}.ts
shared/service/api/routes/tailscale.ts
shared/service/api/{router,operations/catalog,openapi}.ts
shared/mcp/{tailscale-network,tools}.ts, shared/parity.ts
shared/tui/{tailscale,tailscale-network,i18n}.ts
shared/tests/tailscale-{credential,policy,enroll,devices,network-api,network-mcp,network-docs}.test.ts
shared/tests/tui-tailscale-network.test.ts
shared/tests/tui-frames/tailscale-network-*.txt
web/src/modules/tailscale/{CredentialView,CredentialConnectPage,CredentialRemovePage}.tsx
web/src/modules/tailscale/{NetworkView,NetworkDevicePage,NetworkDeviceRemovePage,NetworkPreparePage,NetworkKeyPage,EnrollPage}.tsx
web/src/modules/tailscale/network-messages.ts
web/src/components/tailscale/*.stories.tsx
web/tests/modules/tailscale-network.test.tsx
mockup/data/tailscale.ts, mockup/routes.json
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Credencial do Tailscale | uma por usuário do SetupVibe | tipo `oauth` ou `api-token`; valores no cofre; metadados `tailnet`, `scopes`, `checkedAt`, `savedAt`, `expiresAt` (só token) em `tailscale-credential.json`, 0600 | usada pelas chaves e pelas máquinas |
| Chave de entrada | ID devolvido pela API | uso único, pré-aprovada, `tag:setupvibe`, vencimento curto; valor só em memória | criada pela credencial |
| Máquina da rede | ID da API | lida da API a cada pedido, sem cópia local | pertence à rede da credencial |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Credencial | ausente | connect com teste aprovado | guardada | nada é gravado sem o teste |
| Credencial | guardada | remove com o nome | ausente | os nomes `tailscale.*` saem juntos |
| Credencial | guardada | data de vencimento passa | vencida | ações recusam; leituras explicam |
| Chave de entrada | criada | usada pelo `tailscale up` | revogada pelo Tailscale | nunca registrada |
| Chave de entrada | criada | entrada falha ou `--reveal` recusado | apagada | apagada pela API |
| Máquina | aguardando aprovação | approve | aprovada | nada é enviado se já aprovada |

#### Migração e retenção

Não aplicável: nada vai ao `service.db` além do histórico de operações que
já existe, sem valor.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Visões Credencial e Rede e as
  páginas novas do módulo Tailscale na web; visões Credencial e Rede e a
  ação de entrar na tela Tailscale da TUI.

#### Stack e convenções de interface

- Web: React 19, Tailwind 4, componentes de `web/src/components`,
  roteamento do `wouter` em `web/src/app/App.tsx`, visões de
  `web/src/app/modules.ts` e i18n existente. TUI: `TUI.md` da raiz do Hub,
  tokens de tema, formulários e chips do núcleo em `shared/core/tui/`.
- Telas atuais preservadas: Esta máquina, Serviços, Funnel, Painel,
  Configurações, Máquinas (peers do cliente local) e Diagnóstico. A visão
  Rede é a lista da API, com aprovação e vencimento; Máquinas segue sendo a
  lista do cliente local.

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/tailscale/credential` | visão Credencial: tipo, rede, permissões com o que cada uma libera, vencimento, Conectar e Remover |
| `/tailscale/credential/connect` | passo a passo, link da página de credenciais, escolha OAuth ou token, campos ocultos, Testar e guardar |
| `/tailscale/credential/remove` | nome da rede digitado e lembrete de revogar |
| `/tailscale/network` | visão Rede: tabela das máquinas da rede com a coluna ID, resumo (aprovadas, aguardando, chaves vencendo) |
| `/tailscale/network/devices/:id` | máquina da rede: dados, Aprovar, vencimento da chave e Remover |
| `/tailscale/network/devices/:id/remove` | nome digitado; recusa esta máquina |
| `/tailscale/network/prepare` | diferença da política, validação e Gravar, ou o trecho para colar |
| `/tailscale/network/key` | como gerar a chave para servidor novo pela CLI, com o command e Copiar |
| `/tailscale/enroll` | plano de entrada desta máquina com a credencial e a confirmação de queda quando já conectada |
| `/tailscale` (Esta máquina) | a explicação das duas formas de entrar e o caminho para `/tailscale/enroll` |
| Tela Tailscale (TUI) | as mesmas visões, formulários e ações |

#### Fluxo de informação e navegação

- `/tailscale/credential` → Conectar → `/tailscale/credential/connect` →
  escolher o tipo → colar → Testar e guardar → resultado com rede e
  permissões → volta à visão. Breadcrumb: Tailscale › Credencial ›
  Conectar.
- `/tailscale/network` → Preparar a rede → `/tailscale/network/prepare` →
  diferença → Gravar → resultado. Breadcrumb: Tailscale › Rede › Preparar.
- `/tailscale/network` → linha → `/tailscale/network/devices/<id>` →
  Aprovar ou vencimento → plano → confirmar → resultado; Remover →
  `/tailscale/network/devices/<id>/remove` → nome → resultado → volta à
  visão. Breadcrumb: Tailscale › Rede › <máquina>.
- `/tailscale` → Entrar com a credencial → `/tailscale/enroll` → plano →
  confirmar → progresso → resultado. Breadcrumb: Tailscale › Esta máquina ›
  Entrar.
- TUI: `Tab` até a visão → `j`/`k` → tecla da ação → plano → mesma tecla
  confirma → progresso → resultado.

#### Menus e navegação principal

- **Menu**: abas do módulo Tailscale — **Rótulo**: Credencial —
  **Destino**: `/tailscale/credential`, nas edições remote, server, linux e
  omarchy.
- **Menu**: abas do módulo Tailscale — **Rótulo**: Rede — **Destino**:
  `/tailscale/network`, nas mesmas edições.
- **Menu**: cabeçalho da visão Credencial — **Rótulo**: Conectar e Remover
  — **Destino**: `/tailscale/credential/connect` e
  `/tailscale/credential/remove`.
- **Menu**: cabeçalho da visão Rede — **Rótulo**: Preparar a rede e Chave
  para servidor novo — **Destino**: `/tailscale/network/prepare` e
  `/tailscale/network/key`.
- **Menu**: Esta máquina — **Rótulo**: Entrar com a credencial —
  **Destino**: `/tailscale/enroll`.
- **Menu**: tela Tailscale da TUI — **Rótulo**: Credencial e Rede —
  **Destino**: as visões novas, pela tecla `Tab`.

#### Formulários e ações

- Conectar (página): escolha entre Cliente OAuth (recomendado) e Token de
  API; OAuth com ID do cliente e segredo, campos ocultos; token com o valor
  oculto e a data de vencimento obrigatória; ajuda com os passos e o link;
  Testar e guardar; erro no próprio campo; Substituir quando já há uma.
- Remover credencial (página): nome da rede digitado, com o nome esperado
  no rótulo; aviso de revogar no painel; Remover liberado só com o nome
  certo.
- Preparar a rede (página): a diferença num bloco de código, o resultado da
  validação, Gravar; ou o trecho com Copiar e o motivo.
- Máquina da rede (página): Aprovar (só se aguardando), Vencimento da chave
  (ligar ou desligar) e Remover; cada uma com o plano num painel antes de
  confirmar.
- Remover máquina (página): nome digitado; bloqueada para esta máquina.
- Entrar (página): plano com a rede, a etiqueta e o vencimento da chave;
  com a máquina conectada, a caixa de confirmação de queda.

#### Composição e disposição

As visões seguem as do módulo Tailscale: `PageHeader` do grupo Tailscale,
faixa de resumo e conteúdo em largura total. A visão Credencial usa
`Facts` para os dados e uma lista de permissões com símbolo, cor e palavra
(liberada, faltando, não conferida) e o que cada uma libera. A visão Rede
usa `DataGrid` com a coluna ID e medidores de aprovadas, aguardando e
chaves vencendo em 14 dias. As páginas de formulário ficam numa coluna de
até 40 rem, com o plano num painel abaixo antes da ação. Em 390 px a tabela
vira cartões e as ações vão para um menu.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Credencial | `CredentialSummary` | dados e permissões | `web/src/components/tailscale/CredentialSummary.tsx` | `Facts`, `StatusBadge` | próprio | novo, com story |
| Conectar | `CredentialForm` | escolha do tipo e campos ocultos | `web/src/components/tailscale/CredentialForm.tsx` | `Field`, `Input`, `Tabs` | `web/src/components/ui` | novo, com story |
| Rede | `NetworkDevicesTable` | máquinas da rede | `web/src/components/tailscale/NetworkDevicesTable.tsx` | `DataGrid`, `Meter` | próprio | novo, com story |
| Preparar | `PolicyDiff` | diferença e trecho para colar | `web/src/components/tailscale/PolicyDiff.tsx` | `Copy`, `Alert` | `web/src/components/ui` | novo, com story |
| Chave e Esta máquina | `CliCommandCard` | command da CLI com Copiar | `web/src/components/tailscale/CliCommandCard.tsx` | `Card`, `Copy` | `web/src/components/ui` | novo, com story |

- Os componentes existentes de `web/src/components` vêm antes de qualquer
  novo; cada novo entra em `INTERFACE.md` com consumidores e story.

#### Estados e acessibilidade

- Carregando, vazio (rede sem máquinas), sem credencial (com o caminho para
  conectar), permissão faltando (com o escopo pelo nome), credencial
  vencida, erro de leitura com tentar de novo, plano, plano recusado (nome
  que não bate, esta máquina, já no estado pedido), executando, erro do
  Tailscale e resultado.
- Os campos da credencial são ocultos, sem preenchimento automático, com
  Mostrar por tecla; o valor sai do estado da página assim que a rota
  responde.
- O command da CLI e o trecho da política têm Copiar com anúncio numa
  região viva. A linha da tabela é link por mouse e teclado. O campo de
  nome digitado diz o nome esperado no rótulo.
- O Breadcrumb mostra Tailscale, a visão e a página atual, com
  `aria-current="page"`.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável do módulo Tailscale.
- **listar**: DataGrid em largura total com a coluna ID na visão Rede — Tarefa: T041
- **consultar**: a linha é link por mouse e teclado e abre a página da máquina da rede — Tarefa: T041
- **criar**: Conectar no cabeçalho da visão Credencial abre o formulário de conectar a credencial — Tarefa: T040
- **editar**: na página da máquina, Aprovar e Vencimento da chave abrem o plano com o valor atual e o botão liberado quando algo muda — Tarefa: T041
- **apagar**: ações independentes de remover a credencial e a máquina, com o nome digitado e a recusa para esta máquina — Tarefa: T040

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-010 e FR-011. `POST /api/v1/tailscale/credential` recebe
`{ kind: "oauth" | "api-token", clientId?, secret, expires?, replace?,
dryRun? }` só de sessão e responde os metadados de FR-002; a chave da API
recebe `session_required`.

#### APIs externas utilizadas

API do Tailscale, `https://api.tailscale.com/api/v2`, com `-` como tailnet:
`POST /oauth/token`, `GET /tailnet/-/devices`, `GET /device/{id}`,
`POST /device/{id}/authorized`, `POST /device/{id}/key`,
`DELETE /device/{id}`, `GET /tailnet/-/acl`, `POST /tailnet/-/acl/validate`,
`POST /tailnet/-/acl`, `POST /tailnet/-/keys`, `DELETE /tailnet/-/keys/{id}`
e `GET /tailnet/-/keys/{id}`. Tempo limite de 10 s, uma nova tentativa só
em leitura com 429, sem fallback: sem rede, a ação recusa. Cliente local
`tailscale` para `status --json` e `up`.

#### Documentação das APIs consultadas

Páginas oficiais da seção 2, resumidas em
`research/tailscale-docs-2026-12-29.md`. As formas de corpo e cabeçalho que
elas não confirmam estão em S-001 a S-005.

#### Eventos e outros contratos

- Contrato com a spec 0118: `createEntryKey({ hours, description },
  deps)` → `{ id, key, expires }` e `listDevices(deps)` → as máquinas de
  FR-008. A chave volta só em memória e a 0118 decide como levá-la por SSH.
- Nenhum evento novo; as operações usam o registro existente.

### 11. Estratégia TDD

- **Unidade**: reconhecimento do formato, permissões, varredura HuJSON,
  diferença, planos de entrada, chave e máquina, com o marcador
  `SPECSFY: AC-NNN` em cada caso.
- **Integração/contrato**: commands com transporte e executor falsos;
  rotas da API com o roteador real e o executor falso; tools do MCP pelo
  registro real.
- **BDD/aceite**: o Gherkin da seção 6 orienta os casos; nenhum `.feature`.
- **Runner TDD**: `bun test` em `shared/tests/` e `web/tests/`, como no
  resto do projeto (V2.md).
- **E2E**: não aplicável; nada fala com o Tailscale real.
- **Verificação manual**: só leituras nesta máquina pelo orquestrador em
  T044, e só com uma credencial que o Luiz entregar; sem ela, fica
  registrado que não houve conferência real.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, NFR-004, AC-001 | AC-001 na seção 6 | caso em `shared/tests/tailscale-credential.test.ts` com `SPECSFY: AC-001` | `estado/briefs/setupvibe-2026-12-29-tb1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-001, FR-001, FR-002, NFR-002, AC-002 | AC-002 na seção 6 | caso em `shared/tests/tailscale-credential.test.ts` com `SPECSFY: AC-002` | `estado/briefs/setupvibe-2026-12-29-tb1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-001, FR-001, FR-002, NFR-004, AC-003 | AC-003 na seção 6 | caso em `shared/tests/tailscale-credential.test.ts` com `SPECSFY: AC-003` | `estado/briefs/setupvibe-2026-12-29-tb1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-003, FR-005, NFR-003, AC-010 | AC-010 na seção 6 | caso em `shared/tests/tailscale-policy.test.ts` com `SPECSFY: AC-010` | `estado/briefs/setupvibe-2026-12-29-tb1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-004, FR-006, NFR-001, AC-013 | AC-013 na seção 6 | caso em `shared/tests/tailscale-enroll.test.ts` com `SPECSFY: AC-013` | `estado/briefs/setupvibe-2026-12-29-tb1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-006, FR-008, NFR-004, AC-019 | AC-019 na seção 6 | caso em `shared/tests/tailscale-devices.test.ts` com `SPECSFY: AC-019` | `estado/briefs/setupvibe-2026-12-29-tb1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |

Cada lote registra no relatório o RED e o GREEN de todos os cenários dele.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/tailscale-credential.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-002 | AC-002, AC-003, AC-005, AC-006 | Unidade | `shared/tests/tailscale-credential.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-003 | AC-009, AC-023, AC-026, AC-029 | Unidade | `shared/tests/tailscale-credential.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-004 | AC-007, AC-008, AC-022 | Unidade | `shared/tests/tailscale-credential.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-005 | AC-010, AC-011, AC-012 | Unidade | `shared/tests/tailscale-policy.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-006 | AC-013, AC-014, AC-015 | Unidade | `shared/tests/tailscale-enroll.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-007 | AC-016, AC-017, AC-018 | Unidade | `shared/tests/tailscale-enroll.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-008 | AC-017, AC-019, AC-027 | Unidade | `shared/tests/tailscale-devices.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-009 | AC-020, AC-021, AC-023 | Unidade | `shared/tests/tailscale-devices.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-010 | AC-018, AC-022, AC-023, AC-032 | Integração | `shared/tests/tailscale-network-api.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-011 | AC-018, AC-024, AC-025 | Integração | `shared/tests/tailscale-network-mcp.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-012 | AC-015, AC-026, AC-027, AC-028 | Componente | `web/tests/modules/tailscale-network.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-013 | AC-015, AC-029, AC-030 | Componente | `shared/tests/tui-tailscale-network.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-014 | AC-015, AC-031, AC-032 | Documentação | `shared/tests/tailscale-network-docs.test.ts` e `bun run docs:coverage` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-001 | AC-006, AC-007, AC-008, AC-013, AC-016, AC-018, AC-022, AC-024, AC-029 | Unidade | `shared/tests/tailscale-credential.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-002 | AC-002, AC-008, AC-011, AC-017 | Unidade | `shared/tests/tailscale-credential.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-003 | AC-009, AC-010, AC-011, AC-014, AC-020, AC-021, AC-023 | Unidade | `shared/tests/tailscale-devices.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-004 | AC-001, AC-003, AC-004, AC-005, AC-012, AC-019, AC-028 | Unidade | `shared/tests/tailscale-credential.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-005 | AC-025, AC-030, AC-031, AC-032 | Integração | `shared/tests/tailscale-network-mcp.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-006 | AC-026, AC-027, AC-028 | Componente | `web/tests/modules/tailscale-network.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/tailscale-credential.test.ts shared/tests/tailscale-policy.test.ts shared/tests/tailscale-enroll.test.ts shared/tests/tailscale-devices.test.ts shared/tests/tailscale-network-api.test.ts shared/tests/tailscale-network-mcp.test.ts shared/tests/tailscale-network-docs.test.ts shared/tests/tui-tailscale-network.test.ts web/tests/modules/tailscale-network.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy gate spec 0117 --project setupvibe` e `specsfy gate trace 0117 --project setupvibe`
- **Achados**: Pending.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy gate tasks 0117 --project setupvibe`
- **Achados**: Pending.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy gate acceptance 0117 --project setupvibe` e `specsfy gate evidence 0117 --project setupvibe`
- **Achados**: Pending.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (passo a passo e reconhecimento do formato) em `shared/tests/tailscale-credential.test.ts`, com o marcador `SPECSFY: AC-001` e transporte e executor falsos — Refs: AC-001, US-001, FR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (teste antes de guardar) em `shared/tests/tailscale-credential.test.ts`, com o marcador `SPECSFY: AC-002` e transporte e executor falsos — Refs: AC-002, US-001, FR-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (token de api e vencimento) em `shared/tests/tailscale-credential.test.ts`, com o marcador `SPECSFY: AC-003` e transporte e executor falsos — Refs: AC-003, US-001, FR-001, FR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (credencial recusada no teste) em `shared/tests/tailscale-credential.test.ts`, com o marcador `SPECSFY: AC-004` e transporte e executor falsos — Refs: AC-004, US-001, FR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (permissões pelo nome) em `shared/tests/tailscale-credential.test.ts`, com o marcador `SPECSFY: AC-005` e transporte e executor falsos — Refs: AC-005, US-001, FR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (ver a credencial guardada) em `shared/tests/tailscale-credential.test.ts`, com o marcador `SPECSFY: AC-006` e transporte e executor falsos — Refs: AC-006, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (entrada só por stdin ou campo oculto) em `shared/tests/tailscale-credential.test.ts`, com o marcador `SPECSFY: AC-007` e transporte e executor falsos — Refs: AC-007, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (guardado cifrado e nunca devolvido) em `shared/tests/tailscale-credential.test.ts`, com o marcador `SPECSFY: AC-008` e transporte e executor falsos — Refs: AC-008, US-002, FR-004, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (remover a credencial) em `shared/tests/tailscale-credential.test.ts`, com o marcador `SPECSFY: AC-009` e transporte e executor falsos — Refs: AC-009, US-002, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-003] Escrever o teste RED de AC-010 (plano da etiqueta com a diferença) em `shared/tests/tailscale-policy.test.ts`, com o marcador `SPECSFY: AC-010` e transporte e executor falsos — Refs: AC-010, US-003, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-policy.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-003] Escrever o teste RED de AC-011 (gravar só sobre a versão lida) em `shared/tests/tailscale-policy.test.ts`, com o marcador `SPECSFY: AC-011` e transporte e executor falsos — Refs: AC-011, US-003, FR-005, NFR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-policy.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (comentários preservados e trecho para colar) em `shared/tests/tailscale-policy.test.ts`, com o marcador `SPECSFY: AC-012` e transporte e executor falsos — Refs: AC-012, US-003, FR-005, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-policy.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-004] Escrever o teste RED de AC-013 (entrar com a credencial) em `shared/tests/tailscale-enroll.test.ts`, com o marcador `SPECSFY: AC-013` e transporte e executor falsos — Refs: AC-013, US-004, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-enroll.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-004] Escrever o teste RED de AC-014 (máquina já conectada) em `shared/tests/tailscale-enroll.test.ts`, com o marcador `SPECSFY: AC-014` e transporte e executor falsos — Refs: AC-014, US-004, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-enroll.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-004] Escrever o teste RED de AC-015 (login por qr continua e a diferença explicada) em `shared/tests/tailscale-enroll.test.ts`, com o marcador `SPECSFY: AC-015` e transporte e executor falsos — Refs: AC-015, US-004, FR-006, FR-012, FR-013, FR-014 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-enroll.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-005] Escrever o teste RED de AC-016 (chave para servidor novo na cli) em `shared/tests/tailscale-enroll.test.ts`, com o marcador `SPECSFY: AC-016` e transporte e executor falsos — Refs: AC-016, US-005, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-enroll.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-005] Escrever o teste RED de AC-017 (contrato para a spec 0118) em `shared/tests/tailscale-enroll.test.ts`, com o marcador `SPECSFY: AC-017` e transporte e executor falsos — Refs: AC-017, US-005, FR-007, FR-008, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-enroll.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-005] Escrever o teste RED de AC-018 (chave fora das outras superfícies) em `shared/tests/tailscale-enroll.test.ts`, com o marcador `SPECSFY: AC-018` e transporte e executor falsos — Refs: AC-018, US-005, FR-007, FR-010, FR-011, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-enroll.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-006] Escrever o teste RED de AC-019 (listar e ver as máquinas da rede) em `shared/tests/tailscale-devices.test.ts`, com o marcador `SPECSFY: AC-019` e transporte e executor falsos — Refs: AC-019, US-006, FR-008, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-devices.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-006] Escrever o teste RED de AC-020 (aprovar e vencimento da chave) em `shared/tests/tailscale-devices.test.ts`, com o marcador `SPECSFY: AC-020` e transporte e executor falsos — Refs: AC-020, US-006, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-devices.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-006] Escrever o teste RED de AC-021 (remover máquina) em `shared/tests/tailscale-devices.test.ts`, com o marcador `SPECSFY: AC-021` e transporte e executor falsos — Refs: AC-021, US-006, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-devices.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-007] Escrever o teste RED de AC-022 (api: leituras e rota da credencial) em `shared/tests/tailscale-network-api.test.ts`, com o marcador `SPECSFY: AC-022` e transporte e executor falsos — Refs: AC-022, US-007, FR-010, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-network-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-007] Escrever o teste RED de AC-023 (api: operações e recusas) em `shared/tests/tailscale-network-api.test.ts`, com o marcador `SPECSFY: AC-023` e transporte e executor falsos — Refs: AC-023, US-007, FR-010, FR-003, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-network-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-007] Escrever o teste RED de AC-024 (mcp: lê e aprova) em `shared/tests/tailscale-network-mcp.test.ts`, com o marcador `SPECSFY: AC-024` e transporte e executor falsos — Refs: AC-024, US-007, FR-011, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-network-mcp.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-007] Escrever o teste RED de AC-025 (mcp: o que não existe) em `shared/tests/tailscale-network-mcp.test.ts`, com o marcador `SPECSFY: AC-025` e transporte e executor falsos — Refs: AC-025, US-007, FR-011, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-network-mcp.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-007] Escrever o teste RED de AC-026 (web: credencial) em `web/tests/modules/tailscale-network.test.tsx`, com o marcador `SPECSFY: AC-026` e transporte e executor falsos — Refs: AC-026, US-007, FR-012, FR-003, NFR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/tailscale-network.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-007] Escrever o teste RED de AC-027 (web: rede, etiqueta e esta máquina) em `web/tests/modules/tailscale-network.test.tsx`, com o marcador `SPECSFY: AC-027` e transporte e executor falsos — Refs: AC-027, US-007, FR-012, FR-008, NFR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/tailscale-network.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T028 [TEST] [TDD] [US-007] Escrever o teste RED de AC-028 (web: estados e endereços) em `web/tests/modules/tailscale-network.test.tsx`, com o marcador `SPECSFY: AC-028` e transporte e executor falsos — Refs: AC-028, US-007, FR-012, NFR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/tailscale-network.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T029 [TEST] [TDD] [US-007] Escrever o teste RED de AC-029 (tui: credencial e esta máquina) em `shared/tests/tui-tailscale-network.test.ts`, com o marcador `SPECSFY: AC-029` e transporte e executor falsos — Refs: AC-029, US-007, FR-013, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-tailscale-network.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T030 [TEST] [TDD] [US-007] Escrever o teste RED de AC-030 (tui: rede e teclas) em `shared/tests/tui-tailscale-network.test.ts`, com o marcador `SPECSFY: AC-030` e transporte e executor falsos — Refs: AC-030, US-007, FR-013, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-tailscale-network.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste; a conferência visual fica na tarefa de código da tela.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T031 [TEST] [TDD] [US-007] Escrever o teste RED de AC-031 (manuais nas quatro edições) em `shared/tests/tailscale-network-docs.test.ts`, com o marcador `SPECSFY: AC-031` e transporte e executor falsos — Refs: AC-031, US-007, FR-014, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-network-docs.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T032 [TEST] [TDD] [US-007] Escrever o teste RED de AC-032 (edições sem o módulo completo) em `shared/tests/tailscale-network-mcp.test.ts`, com o marcador `SPECSFY: AC-032` e transporte e executor falsos — Refs: AC-032, US-007, FR-010, FR-014, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-network-mcp.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T033 [CODE] [US-001] Implementar o transporte HTTP da API do Tailscale com `fetch` injetado, a troca OAuth com cache em memória, o tempo limite, o mapa de 401, 403, 412 e 429 com o escopo pelo nome e `redactSecrets` em `shared/tailscale/api.ts`, depois de conferir S-001 a S-005 na referência da API sem chamá-la — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-019, US-001, US-006, FR-001, FR-002, FR-008, NFR-002, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-019","US-001","US-006","FR-001","FR-002","FR-008","NFR-002","NFR-004"],"files":["shared/tailscale/api.ts"],"commands":[{"run":"bun test shared/tests/tailscale-credential.test.ts shared/tests/tailscale-policy.test.ts shared/tests/tailscale-enroll.test.ts shared/tests/tailscale-devices.test.ts","exit":0}]} -->

- [x] T034 [CODE] [US-002] Implementar o reconhecimento do formato, o teste, as permissões, o nome da rede, a gravação no cofre e em `tailscale-credential.json`, a leitura sem valor, o aviso de vencimento e a remoção em `shared/tailscale/credential.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","US-001","US-002","FR-001","FR-002","FR-003","FR-004","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tailscale/credential.ts"],"commands":[{"run":"bun test shared/tests/tailscale-credential.test.ts shared/tests/tailscale-policy.test.ts shared/tests/tailscale-enroll.test.ts shared/tests/tailscale-devices.test.ts","exit":0}]} -->

- [x] T035 [CODE] [US-003] Implementar a leitura com `ETag`, a varredura HuJSON, a inserção de `tag:setupvibe`, a diferença, a validação, a gravação com `If-Match` e o trecho para colar em `shared/tailscale/policy.ts` — Refs: AC-010, AC-011, AC-012, US-003, FR-005, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-policy.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-010","AC-011","AC-012","US-003","FR-005","NFR-002","NFR-003","NFR-004"],"files":["shared/tailscale/policy.ts"],"commands":[{"run":"bun test shared/tests/tailscale-credential.test.ts shared/tests/tailscale-policy.test.ts shared/tests/tailscale-enroll.test.ts shared/tests/tailscale-devices.test.ts","exit":0}]} -->

- [x] T036 [CODE] [US-004] Implementar `createEntryKey`, `deleteEntryKey` e a entrada desta máquina pelo stdin em `shared/tailscale/keys.ts`, e `listDevices`, a leitura de máquina, esta máquina, aprovar, vencimento da chave e remover em `shared/tailscale/devices.ts` — Refs: AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, US-004, US-005, US-006, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-enroll.test.ts shared/tests/tailscale-devices.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","US-004","US-005","US-006","FR-006","FR-007","FR-008","FR-009","FR-010","FR-011","FR-012","FR-013","FR-014","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tailscale/keys.ts","shared/tailscale/devices.ts"],"commands":[{"run":"bun test shared/tests/tailscale-credential.test.ts shared/tests/tailscale-policy.test.ts shared/tests/tailscale-enroll.test.ts shared/tests/tailscale-devices.test.ts","exit":0}]} -->

- [x] T037 [CODE] [US-001] Registrar os commands `tailscale credential show|connect|remove`, `tailscale network prepare`, `tailscale enroll`, `tailscale key create`, `tailscale devices` e `tailscale device show|approve|expiry|remove` em `shared/commands/tailscale-network.ts`, montados no command `tailscale` de `shared/commands/remote-tailscale.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, US-001, US-002, US-003, US-004, US-005, US-006, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-credential.test.ts shared/tests/tailscale-policy.test.ts shared/tests/tailscale-enroll.test.ts shared/tests/tailscale-devices.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","US-001","US-002","US-003","US-004","US-005","US-006","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","FR-010","FR-011","FR-012","FR-013","FR-014","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/commands/tailscale-network.ts","shared/commands/remote-tailscale.ts"],"commands":[{"run":"bun test shared/tests/tailscale-credential.test.ts shared/tests/tailscale-policy.test.ts shared/tests/tailscale-enroll.test.ts shared/tests/tailscale-devices.test.ts","exit":0}]} -->

- [x] T038 [CODE] [US-007] Expor as leituras e a rota `POST /api/v1/tailscale/credential` (só sessão, valor pelo stdin do executor) em `shared/service/api/routes/tailscale.ts` e no roteador, aceitar as operações sem valor e recusar `credential connect` e `key create` em `shared/service/api/operations/catalog.ts`, e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-018, AC-022, AC-023, AC-032, US-005, US-007, FR-003, FR-004, FR-007, FR-009, FR-010, FR-011, FR-014, NFR-001, NFR-003, NFR-005 — Depends: T022, T023, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-network-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-018","AC-022","AC-023","AC-032","US-005","US-007","FR-003","FR-004","FR-007","FR-009","FR-010","FR-011","FR-014","NFR-001","NFR-003","NFR-005"],"files":["shared/service/api/routes/tailscale.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test --timeout 30000 ./shared/tests/tailscale-network-api.test.ts ./shared/tests/tailscale-network-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T039 [CODE] [US-007] Registrar as tools `tailscale_network` e `tailscale_network_action` em `shared/mcp/tailscale-network.ts` e `shared/mcp/tools.ts`, os commands novos com rota, tool e tecla em `shared/parity.ts` (teclas de DEC-010) e as contagens em `shared/tests/mcp-tools.test.ts` — Refs: AC-018, AC-024, AC-025, AC-032, US-005, US-007, FR-007, FR-010, FR-011, FR-014, NFR-001, NFR-005 — Depends: T024, T025, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-network-mcp.test.ts shared/tests/mcp-tools.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-018","AC-024","AC-025","AC-032","US-005","US-007","FR-007","FR-010","FR-011","FR-014","NFR-001","NFR-005"],"files":["shared/mcp/tailscale-network.ts","shared/mcp/tools.ts","shared/parity.ts","shared/tests/mcp-tools.test.ts"],"commands":[{"run":"bun test --timeout 30000 ./shared/tests/tailscale-network-api.test.ts ./shared/tests/tailscale-network-mcp.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

#### Fase de interface

- [x] T040 [CODE] [US-007] Implementar a visão Credencial em `web/src/modules/tailscale/CredentialView.tsx`, o formulário de criar ao conectar a credencial em `CredentialConnectPage.tsx` e a ação de apagar em `CredentialRemovePage.tsx`, a página de entrar em `EnrollPage.tsx` e a explicação em Esta máquina, com os componentes `CredentialSummary`, `CredentialForm` e `CliCommandCard` em `web/src/components/tailscale/`, as stories, as visões em `web/src/app/modules.ts`, as rotas em `web/src/app/App.tsx`, os textos em `network-messages.ts` e o mockup em `mockup/data/tailscale.ts` e `mockup/routes.json` — Refs: AC-015, AC-026, AC-028, US-004, US-007, FR-003, FR-006, FR-012, FR-013, FR-014, NFR-004, NFR-006 — Depends: T026, T027, T028
  <!-- specsfy:evidence {"task":"T040","refs":["AC-015","AC-026","AC-028","US-004","US-007","FR-003","FR-006","FR-012","FR-013","FR-014","NFR-004","NFR-006"],"files":["web/src/modules/tailscale/CredentialView.tsx","web/src/modules/tailscale/CredentialConnectPage.tsx","web/src/modules/tailscale/CredentialRemovePage.tsx","web/src/modules/tailscale/EnrollPage.tsx","web/src/components/tailscale/CliCommandCard.stories.tsx","web/src/components/tailscale/CliCommandCard.tsx","web/src/components/tailscale/CredentialForm.stories.tsx","web/src/app/modules.ts","web/src/app/App.tsx","mockup/data/tailscale.ts","mockup/routes.json"],"commands":[{"run":"bun test --timeout 60000 web/tests/modules/tailscale-network.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/tailscale-network.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T041 [CODE] [US-007] Implementar a visão Rede em `web/src/modules/tailscale/NetworkView.tsx` com DataGrid e coluna ID para listar e a linha como link para consultar, a página da máquina em `NetworkDevicePage.tsx` com o formulário de editar aprovação e vencimento, a ação de apagar em `NetworkDeviceRemovePage.tsx`, `NetworkPreparePage.tsx` e `NetworkKeyPage.tsx`, com `NetworkDevicesTable` e `PolicyDiff`, as stories, o mockup e o registro em `INTERFACE.md` — Refs: AC-027, AC-028, US-007, FR-008, FR-012, NFR-004, NFR-006 — Depends: T026, T027, T028
  <!-- specsfy:evidence {"task":"T041","refs":["AC-027","AC-028","US-007","FR-008","FR-012","NFR-004","NFR-006"],"files":["web/src/modules/tailscale/NetworkView.tsx","web/src/modules/tailscale/NetworkDevicePage.tsx","web/src/modules/tailscale/NetworkDeviceRemovePage.tsx","web/src/modules/tailscale/NetworkPreparePage.tsx","web/src/modules/tailscale/NetworkKeyPage.tsx","INTERFACE.md"],"commands":[{"run":"bun test --timeout 60000 web/tests/modules/tailscale-network.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/tailscale-network.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2b — TUI

- [x] T042 [CODE] [US-007] Implementar as visões Credencial e Rede, o formulário com campo oculto, a ação de entrar em Esta máquina e as ações de máquina em `shared/tui/tailscale-network.ts`, a ligação em `shared/tui/tailscale.ts`, os textos em `shared/tui/i18n.ts` e os quadros em `shared/tests/tui-frames/tailscale-network-*.txt` — Refs: AC-015, AC-029, AC-030, US-004, US-007, FR-003, FR-006, FR-012, FR-013, FR-014, NFR-001, NFR-005 — Depends: T015, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-tailscale-network.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T042","refs":["AC-015","AC-029","AC-030","US-004","US-007","FR-003","FR-006","FR-012","FR-013","FR-014","NFR-001","NFR-005"],"files":["shared/tui/tailscale-network.ts","shared/tui/tailscale.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test --timeout 30000 shared/tests/tui-tailscale-network.test.ts","exit":0},{"run":"bun test --timeout 30000 shared/tests/tui-tailscale-manage.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T043 [DOC] [US-007] Documentar commands, opções, tools, rotas, visões, teclas e códigos de saída nos manuais de `remote`, `server`, `linux` e `omarchy` em português e inglês (`<edição>/docs/{cli,mcp,tui}.md` e `<edição>/docs/en/`), em `docs/comandos.md`, em `docs/user/12-servico-web-api-e-mcp.md` e nas páginas novas `docs/conceitos/tailscale-credencial.md` e `docs/en/concepts/tailscale-credential.md` — Refs: AC-015, AC-031, AC-032, US-004, US-007, FR-006, FR-010, FR-012, FR-013, FR-014, NFR-005 — Depends: T031, T033, T034, T035, T036, T037, T038, T039, T040, T041, T042
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-network-docs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T043","refs":["AC-015","AC-031","AC-032","US-004","US-007","FR-006","FR-010","FR-012","FR-013","FR-014","NFR-005"],"files":["docs/comandos.md","docs/user/12-servico-web-api-e-mcp.md","docs/conceitos/tailscale-credencial.md","docs/en/concepts/tailscale-credential.md"],"commands":[{"run":"bun test shared/tests/tailscale-network-docs.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T044 [TEST] [US-007] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/tailscale-network-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-025, AC-030, AC-031, AC-032, US-007, FR-010, FR-011, FR-013, FR-014, NFR-005 — Depends: T043
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T044","refs":["AC-025","AC-030","AC-031","AC-032","US-007","FR-010","FR-011","FR-013","FR-014","NFR-005"],"files":["shared/tests/tailscale-network-mcp.test.ts"],"commands":[{"run":"bun run validate","exit":0},{"run":"bun run coverage","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

Um lote por vez, alternando o agy com Gemini 4 Neon em esforço médio e o
Claude Opus 5.5 em esforço médio, com revisão do orquestrador entre um e
outro, começando pelo agy:

1. Lote 1 (núcleo e CLI, agy Neon medium): conferir S-001 a S-005 na
   referência da API sem chamá-la, T001 a T021 e T033 a T037.
2. Lote 2 (API e MCP, Opus 5.5 medium): T022 a T025, T032, T038 e T039.
3. Lote 3 (web, mockup e Storybook, agy Neon medium): T026 a T028, T040 e
   T041.
4. Lote 4 (TUI, Opus 5.5 medium): T029, T030 e T042.
5. Lote 5 (manuais, agy Neon medium): T031 e T043.

T044 fica com o orquestrador, junto do commit e da release. Os arquivos
dos lotes não se cruzam: `shared/parity.ts` fica no lote 2 com as teclas de
DEC-010, que o lote 4 implementa sem mudar a tabela.

- Caminho crítico: lote 1 → lote 2 → lote 3 → lote 4 → lote 5 → T044.
- Tarefas paralelas: nenhuma; a regra do Hub é um lote por vez.
- Estratégia de MVP: US-001, US-002 e US-004 pela CLI já entregam a
  configuração única num servidor.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0049 (command `tailscale`, `tailscaleDeps`, `--after`), 0054
  (visões da TUI e da web), 0090 (segredo de conexão no cofre) e 0111
  (endereços sem parâmetro de consulta).
- Spec 0118, que consome `createEntryKey` e `listDevices`.
- Uma tailnet com cliente OAuth ou token de API para o uso real.

#### Riscos

- Vazar a credencial → entrada só por stdin, campo oculto ou rota de
  sessão; varredura do valor de teste em todas as saídas; `redactSecrets`
  em toda mensagem.
- Derrubar a conexão desta máquina, que depende do Tailscale → máquina
  conectada não é tocada sem `--confirm-disconnect`; nenhum teste roda o
  cliente real.
- Estragar a política da rede → só a linha da etiqueta, validação antes,
  versão lida e o trecho para colar quando houver dúvida; o MCP não grava.
- A referência da API difere das suposições → o lote 1 confere S-001 a
  S-005 antes do código e o orquestrador ajusta a spec pela skill
  `specsfy-update-spec` se algo mudar.
- Chave de entrada exposta → uso único, pré-aprovada, vencimento curto,
  `--reveal` só num terminal e apagada quando não é usada.
- Credencial de outra rede guardada por engano → a rede aparece antes de
  guardar e no plano de cada ação.

#### Suposições

- **S-001**: `POST /api/v2/tailnet/-/keys` aceita
  `{ capabilities: { devices: { create: { reusable: false, ephemeral:
  false, preauthorized: true, tags: ["tag:setupvibe"] } } },
  expirySeconds, description }` e devolve `id`, `key` e `expires`, com o
  token de API ou com OAuth com `auth_keys`. O corpo e a resposta foram
  confirmados no cliente oficial (research, seção `cliente-oficial`).
- **S-002**: `GET /api/v2/tailnet/-/acl` devolve HuJSON com
  `Accept: application/hujson` e um `ETag`, e `POST .../acl` aceita
  `If-Match`. Os cabeçalhos foram confirmados no cliente oficial; o código
  412 segue como suposição, e qualquer recusa da gravação relê a política
  antes de explicar. Sem `ETag`, a spec não grava (AC-011).
- **S-003**: os prefixos `tskey-client-`, `tskey-api-` e `tskey-auth-` não
  são contrato; o reconhecimento usa a quantidade de linhas e o teste com a
  API decide.
- **S-004**: o dispositivo da API traz `id`, `nodeId`, `name` (nome com o
  sufixo da rede), `tags`, `user`, `lastSeen`, `expires`,
  `keyExpiryDisabled`, `authorized`, `updateAvailable`, `addresses`, `os` e
  `clientVersion`, confirmados no cliente oficial. `lastSeen` vem nulo com
  `connectedToControl` verdadeiro, que se mostra como conectada agora.
  Suposição que resta: `nodeId` casa com `Self.ID` do `tailscale status
  --json`.
- **S-005**: a resposta da troca OAuth traz `scope` e `expires_in`; o
  vencimento do token de API pode ser lido por `GET .../keys/{id}` quando o
  ID sai do próprio token. Sem isso, vale a data informada pela pessoa
  (AC-003).
- O vencimento mínimo aceito em `expirySeconds` é menor que 15 minutos;
  se a referência fixar um mínimo maior, o lote 1 usa o mínimo e a chave
  segue apagada depois do uso.
- O serviço web roda com o usuário dono do cofre, como no Proxmox (spec
  0090).

### 17. Decisões

- **DEC-001**: o cliente OAuth com o escopo `all` é o caminho recomendado,
  porque dá todas as etiquetas e só circula tokens de 1 hora; o token de
  API é a alternativa, com acesso total e vencimento de 1 a 90 dias
  informado pela pessoa. Credencial com escopos menores vale, e o que
  faltar aparece pelo nome.
- **DEC-002**: os commands novos ficam no `tailscale` das quatro edições:
  `tailscale credential show|connect|remove`; `tailscale network prepare`;
  `tailscale enroll`; `tailscale key create`; `tailscale devices`;
  `tailscale device show|approve|expiry|remove`. Ficam em
  `shared/commands/tailscale-network.ts`.
- **DEC-003**: a credencial entra só pelo stdin ou por campo oculto num
  terminal, nunca por opção, argumento ou variável de ambiente (diferente
  do `--token-env` do Proxmox), porque o ambiente vaza para processos
  filhos e registros.
- **DEC-004**: a etiqueta é `tag:setupvibe`, com donos vazios
  (`"tag:setupvibe": []`), porque a documentação diz que donos vazios deixam
  a etiqueta com Owners, Admins e Network admins e não exige escolher uma
  conta.
- **DEC-005**: a chave desta máquina vence em 15 minutos e a de servidor
  novo em 1 hora por padrão (até 24), ambas de uso único, pré-aprovadas e
  com `tag:setupvibe`, nunca efêmeras, porque um servidor precisa ficar na
  rede depois de reiniciar.
- **DEC-006**: o nome da rede é o sufixo do nome das máquinas devolvidas
  pela leitura de teste (S-004) ou, sem máquinas, o `MagicDNSSuffix` do
  cliente local quando ele está na mesma rede; sem nenhum, a rede aparece
  como "rede da credencial" e o nome digitado para remover a credencial é
  `tailscale`.
- **DEC-007**: aviso de vencimento do token de API a partir de 14 dias
  antes, em `credential show`, na visão Credencial, no cartão Tailscale da
  Home e no topo do módulo Tailscale da web.
- **DEC-008**: a chave de entrada só sai por `tailscale key create
  --reveal`, num terminal e sem `--json`. Sem `--reveal` nenhuma chave é
  criada, porque ninguém a veria nem usaria (revisão do lote TB1, 29/12/2026). A API, a web, a TUI e o MCP
  mostram o command da CLI. A TUI fica de fora, como o token do Swarm na
  spec 0114 (DEC-004), porque a tela fica no histórico do terminal e em
  gravações.
- **DEC-009**: o MCP lê a credencial sem valor, as máquinas, a política e o
  command da chave, e só aprova máquina. Não recebe credencial, não grava a
  política, não entra com a credencial, não cria chave, não remove máquina,
  não muda vencimento da chave e não remove a credencial, porque cada uma
  dessas ações pode cortar acesso ou entregar a rede ao contexto de um
  agente.
- **DEC-010**: teclas da TUI: na visão Credencial, `C` conectar e `X`
  remover; em Esta máquina, `e` entrar com a credencial; na visão Rede,
  `enter` detalhe, `A` aprovar, `V` vencimento da chave, `R` remover, `t`
  preparar a etiqueta e `N` command da chave. `E`, `L`, `T` e `P` são
  globais e ficam livres; o lote 4 confere que não há outra colisão.
- **DEC-011**: com nove visões, a linha de abas da TUI encolhe como na spec
  0054 (DEC-007); na web as visões novas entram depois de Configurações.
- **DEC-012**: sem tabela nova: os metadados vão num arquivo 0600 ao lado
  do cofre e as máquinas são lidas da API a cada pedido.
- **DEC-013**: por aviso do orquestrador de 29/12/2026, a gestão das outras
  máquinas por SSH e o uso da chave no `remote init` ficam na spec 0118.
  Aqui ficam só `createEntryKey` e `listDevices`, e a visão Rede com
  aprovar, vencimento e remover, que é gestão da rede pela API e não por
  SSH.
- **DEC-014**: as lacunas da documentação lida (S-001 a S-005) são
  conferidas pelo lote 1 na referência da API, sem chamá-la, e registradas
  no relatório antes do código; uma divergência volta para esta spec pela
  skill `specsfy-update-spec`.
- **DEC-015**: a ordem dos lotes e a alternância entre o agy Neon medium e o
  Opus 5.5 medium seguem a seção 15, começando pelo agy, como manda o brief
  de 29/12/2026.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-29T10:55:48.482Z: 9 → 9. Primeira integração com a API do Tailscale: credencial com acesso total fora de todas as superfícies, edição segura da política, entrada desta máquina sem derrubar a conexão, rota própria de sessão, duas visões e sete páginas na web e na TUI, manuais de quatro edições, sem tabela nova.

| Data | Effort | Motivo |
| --- | --- | --- |
| 2026-12-29 | 9 | Estimativa inicial: primeira integração com a API do Tailscale, credencial com acesso total fora de todas as superfícies, edição segura da política, entrada desta máquina sem derrubar a conexão, uma rota própria de sessão, duas visões e sete páginas na web e na TUI, manuais de quatro edições, sem tabela nova. |
