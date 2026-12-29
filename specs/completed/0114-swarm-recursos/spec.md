# Especificação integrada: Docker Swarm: nós, entrada no cluster, redes, volumes, segredos e configs

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0114 |
| Slug | 0114-swarm-recursos |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-29 |
| Effort rationale | Fecha a gestão do Swarm das specs 0087 a 0089 com cinco tipos de objeto: dois módulos de lógica novos, uns vinte e cinco commands, nove rotas de leitura, duas rotas próprias de escrita com valor pelo stdin, as operações com confirmação digitada, duas tools no MCP, três coleções e seis páginas novas na web com mockup e Storybook, três coleções e os formulários na TUI, e manuais de quatro edições em dois idiomas. Esvaziar ou rebaixar o nó errado tira serviços do ar ou o cluster da maioria, e o token de entrada e o valor dos segredos não podem vazar por nenhuma superfície. Sem tabela nova. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (coleções Nós, Segredos e Configs, páginas de nó, de entrada no cluster, de segredo, de config e de criação na web; coleções e formulários na tela Docker da TUI) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0087, 0088 e 0089 deram logs ao vivo, ações de serviço e a gestão
das stacks. Os nós do cluster, a entrada de uma máquina nova, as redes, os
volumes, os segredos e as configs ainda pedem o terminal com o CLI do
Docker: o SetupVibe só lista redes e volumes e só remove os dois. Quem
opera uma VPS da `staycloud` pelo painel não consegue esvaziar um nó antes
de uma manutenção, criar a rede `overlay` de uma stack nova nem guardar a
senha de um banco como segredo do Swarm. Na escolha de 22/12/2026, o Luiz
separou este recorte como o item 3 da gestão do Swarm na web, com TUI e
MCP juntos.

#### Resultado desejado

O operador vê e muda os nós do cluster, sabe como pôr uma máquina nova no
Swarm, cria e remove redes, volumes, segredos e configs pela CLI, pela API,
pelo MCP, pela web e pela TUI, sem derrubar o cluster por engano e sem que
o token de entrada ou o valor de um segredo apareça fora da CLI.

#### Métricas de sucesso

- Um nó vai para `drain` e volta para `active` por um command ou uma ação de
  tela, e o plano mostra antes as tarefas que saem dele.
- Nenhuma superfície rebaixa ou remove o último manager, e toda mudança que
  deixa o cluster sem maioria de managers avisa antes.
- Um segredo nasce de um arquivo, do stdin ou da web sem que o valor passe
  por argv, ambiente, corpo de operação, registro ou resposta.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do código em 29/12/2026: `shared/commands/docker.ts` tem as
  leituras `docker networks` e `docker volumes`, as remoções `docker network
  remove` e `docker volume remove` (sem forçar) e o `requireSwarmManager`
  usado pelas ações de serviço. `shared/commands/swarm.ts` tem
  `swarm token`, só na edição Server (capacidade `swarm` em
  `shared/core/app/edition.ts`), que roda `docker swarm join-token` com
  sudo e imprime o token no stdout. `shared/docker/` tem `logs.ts`,
  `stacks.ts`, `stack-sources.ts` e `stack-graph.ts`; não há leitura de nós,
  de segredos nem de configs.
- `shared/service/api/routes/docker.ts` expõe `GET /api/v1/docker/networks`
  e `/volumes`, e `PUT /api/v1/docker/stacks/:name/file` já manda o YAML ao
  command pelo stdin do executor (`runtime.executor(argv, () => {}, yaml)`),
  o caminho que os segredos e as configs vão seguir.
- `shared/service/api/operations/catalog.ts` já recusa `--reveal`,
  `--stdin` e `--password-stdin` (`BLOCKED_OPTIONS`) e manda cada valor
  sensível do Ansible para uma rota própria (`ANSIBLE_ROUTES`), o modelo
  desta spec. O caminho citado no brief, `shared/service/operations/`, não
  existe: o catálogo fica em `shared/service/api/`.
- A rota de valor do Ansible em `shared/service/api/routes/ansible.ts` só
  aceita sessão e responde `session_required` com a chave da API.
- `shared/mcp/tools.ts` registra 26 tools de Docker, uma por command, e
  `shared/tests/mcp-tools.test.ts` conta 104 tools no total.
- Esta máquina, lida em 29/12/2026: Engine 29.7.2 (API 1.55), Swarm ativo
  com um manager e um nó.

#### Fontes e contexto consultados

- `specs/inbox/processed/2026-12-22-170049-gestao-docker-swarm-web.md` (escolha do
  Luiz e adendo do MCP).
- `specs/completed/0084-docker-swarm-portainer-stack/`,
  `0087-swarm-logs-servicos/`, `0088-swarm-stacks/` e
  `0089-swarm-stacks-fonte/`, com os relatórios.
- `shared/commands/docker.ts`, `shared/commands/swarm.ts`, `shared/docker/`,
  `shared/service/api/routes/docker.ts`,
  `shared/service/api/operations/catalog.ts`, `shared/parity.ts`,
  `shared/mcp/tools.ts`, `shared/tui/docker.ts`, `web/src/modules/docker/`,
  `web/src/app/App.tsx` e `mockup/routes.json`.

#### Documentação consultada

- Docker Engine API 1.41 ou superior: `GET /nodes`, `GET /nodes/{id}`,
  `POST /nodes/{id}/update?version=` (com `Role`, `Availability` e `Labels`
  no corpo), `DELETE /nodes/{id}` sem `force`; `GET /swarm` (com
  `JoinTokens` e `Version`) e `POST /swarm/update?version=` com
  `rotateWorkerToken` ou `rotateManagerToken`; `GET /tasks` com filtro de
  nó e de estado desejado; `POST /networks/create` (`Driver`, `Attachable`,
  `Internal`, `IPAM.Config[].Subnet`) e `GET /networks/{id}`;
  `POST /volumes/create` e `GET /volumes/{name}`; `GET /secrets`,
  `GET /secrets/{id}`, `POST /secrets/create` (`Data` em base64, limite de
  500 KiB) e `DELETE /secrets/{id}`; `GET /configs`, `GET /configs/{id}`
  (devolve `Data`), `POST /configs/create` e `DELETE /configs/{id}`.
- Administração do Swarm na documentação do Docker: maioria de managers
  (quórum), um nó só sai do cluster depois de `down`, um manager precisa ser
  rebaixado antes de sair, e o segredo nunca volta pela API.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: nós, entrada no cluster, redes, volumes, segredos e configs, com
  as escolhas do brief de 29/12/2026 (DEC-001).
- Token de entrada: só a CLI, num terminal e com `--reveal`, mostra o valor;
  as outras superfícies mostram o command da CLI (DEC-004).
- Valor de segredo e conteúdo de config: rota própria com sessão na API,
  stdin no command, nada no registro (DEC-005 e DEC-006).
- Agente: o MCP lê o que não é credencial, cria rede, volume e config, muda
  etiqueta de nó e devolve um nó para `active` (DEC-007).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O brief manda seguir sem perguntas; as
escolhas que sobraram estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Nós: listar, ver, mudar a disponibilidade (`active`, `pause`, `drain`),
  promover, rebaixar, pôr e tirar etiqueta, e remover um nó `down`.
- Entrada no cluster: explicar como entrar como worker ou manager, mostrar o
  token só na CLI com `--reveal`, e trocar o token com confirmação.
- Redes: ver o detalhe com quem usa e criar (`overlay` ou `bridge`,
  `attachable`, `internal`, sub-rede), além da remoção que já existe.
- Volumes: ver o detalhe com quem usa e criar (nome, driver, etiquetas),
  além da remoção que já existe.
- Segredos: listar, ver os metadados e quem usa, criar e remover.
- Configs: listar, ver com o conteúdo e quem usa, criar e remover.
- Explicação do estado quando o Docker está fora de Swarm ou a máquina é
  worker.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições com Docker em português e inglês.

#### Fora de escopo

- Trocar um segredo ou uma config em uso (versão nova e atualização dos
  serviços que usam): muda a definição do serviço e reinicia as tarefas, e
  a fonte dessa definição é o arquivo da stack das specs 0088 e 0089.
- Editar uma rede, um segredo ou uma config: o Docker não muda esses
  objetos depois de criados.
- Iniciar, sair ou entrar num Swarm por esta máquina (`swarm init`,
  `swarm leave`, `swarm join`): o item `docker` do inventário já inicia o
  Swarm (spec 0084) e a entrada roda na máquina nova.
- Forçar a remoção de um nó, de uma rede, de um volume, de um segredo ou de
  uma config.
- Opções de driver de volume e de rede (`DriverOpts`), drivers externos de
  segredo e modelos (`Templating`) de config.
- Mudar o `swarm token` da edição Server, que segue como está (DEC-010).

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Docker Engine 24 ou superior, local, pelo socket, com ou sem Swarm.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas superfícies e na CLI. As exceções, com
  motivo, estão em DEC-004 e DEC-007.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo nem chamada ao CLI `docker`.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo e token de entrada não passam por argumento, ambiente do
  processo, corpo de operação, registro, resposta da API nem contexto de um
  agente.
- PR-005: os testes usam um cliente do Engine falso injetado; nenhum teste
  abre o socket real nem chama a rede.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes, com "container" sem
  tradução.

### 5. Histórias de usuário

#### US-001 — Cuidar dos nós do cluster (P1)

Como operador, quero ver os nós com o papel, o estado e as tarefas, e
esvaziar, promover, rebaixar, etiquetar e remover um nó sem derrubar o
cluster por engano.

**Por que P1**: manutenção de um nó sem esvaziar antes derruba serviços.
**Teste independente**: `docker node availability web-2 drain` recusar sem
o nome digitado e, com ele, mandar `Availability: drain` na versão lida.
**Requisitos**: FR-001, FR-002, NFR-001, NFR-002

#### US-002 — Pôr uma máquina nova no cluster (P1)

Como operador, quero saber como uma máquina entra no Swarm como worker ou
manager, e ver o token só quando peço na CLI, para que ele não vaze.

**Por que P1**: o token dá a qualquer máquina o direito de entrar no
cluster.
**Teste independente**: a leitura da entrada pela API trazer o command da
CLI e nenhum token.
**Requisitos**: FR-003, NFR-003

#### US-003 — Criar redes e volumes (P1)

Como operador, quero ver quem usa uma rede ou um volume e criar os dois,
para preparar uma stack nova sem o terminal.

**Por que P1**: toda stack nova pede a rede `overlay` antes do deploy.
**Teste independente**: `docker network create app --driver overlay
--attachable --yes` mandar o corpo certo ao Engine.
**Requisitos**: FR-004, FR-005, NFR-001

#### US-004 — Guardar segredos e configs (P1)

Como operador, quero criar, ver e remover segredos e configs do Swarm,
sabendo quem usa cada um, sem que o valor de um segredo apareça em lugar
nenhum.

**Por que P1**: senha em variável de ambiente de stack é o que esta spec
substitui.
**Teste independente**: `docker secret create db_password --file -` ler o
valor do stdin e nenhum registro do teste conter o valor.
**Requisitos**: FR-006, FR-007, NFR-003, NFR-004

#### US-005 — Ter tudo em todas as superfícies (P1)

Como operador, quero estes recursos na API, no MCP, na web e na TUI, para
operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `docker_swarm` e `docker_swarm_action`
aparecerem no MCP, as coleções Nós, Segredos e Configs na web e na TUI.
**Requisitos**: FR-008, FR-009, FR-010, FR-011, NFR-001, NFR-002, NFR-003, NFR-004, NFR-005

### 6. Cenários BDD de aceite

#### AC-001 — Listar e ver os nós

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Nós do cluster

  Scenario: lista
    When o operador roda "docker nodes --json"
    Then a saída traz cada nó com o ID, o nome, o papel, a disponibilidade, o estado, a versão da Engine, o endereço e se é o líder

  Scenario: detalhe
    When o operador roda "docker node show web-2 --json"
    Then a saída traz o nó com as etiquetas, a quantidade de managers alcançáveis e as tarefas em execução, cada uma com o serviço, a réplica e o estado

  Scenario: esta máquina
    Then o nó desta máquina vem marcado como local

  Scenario: por nome ou ID
    Then "web-2", o ID inteiro e o ID curto acham o mesmo nó
```

#### AC-002 — Mudar a disponibilidade de um nó

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-002
Feature: Disponibilidade

  Scenario: plano do drain
    When o operador roda "docker node availability web-2 drain --dry-run"
    Then o plano mostra a disponibilidade de antes e de depois e as tarefas que vão sair do nó

  Scenario: drain pede o nome digitado
    When o operador roda "docker node availability web-2 drain --yes"
    Then o command recusa e pede "--confirm-name web-2"

  Scenario: execução
    When o operador passa "--confirm-name web-2"
    Then a requisição é POST /nodes/<id>/update com a versão lida e Availability "drain", mantendo papel e etiquetas

  Scenario: pause e active
    When o operador roda "docker node availability web-2 active --yes"
    Then a requisição leva Availability "active" sem pedir o nome

  Scenario: último nó ativo
    Given só um nó está "active"
    Then o plano de "drain" ou "pause" desse nó avisa que os serviços ficam sem onde rodar
```

#### AC-003 — Promover e rebaixar sem perder a maioria

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-003
Feature: Papel do nó

  Scenario: promover
    When o operador roda "docker node promote web-2 --yes"
    Then a requisição leva Role "manager" na versão lida

  Scenario: rebaixar pede o nome digitado
    When o operador roda "docker node demote web-1 --yes"
    Then o command recusa e pede "--confirm-name web-1"

  Scenario: último manager
    Given web-1 é o único manager
    Then rebaixar web-1 é recusado, com o motivo, e nada é enviado

  Scenario: maioria
    Given 3 managers, um deles inalcançável
    Then o plano de rebaixar um manager alcançável avisa que o cluster fica sem maioria de managers

  Scenario: número par
    Then o plano que deixa um número par de managers avisa que a tolerância a falhas não aumenta
```

#### AC-004 — Etiquetas de nó

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-004
Feature: Etiquetas de nó

  Scenario: pôr
    When o operador roda "docker node label add web-2 zone=sp --yes"
    Then a requisição leva todas as etiquetas do nó, com "zone" = "sp"

  Scenario: trocar o valor
    Given o nó já tem "zone=rj"
    Then o plano mostra o valor de antes e o de depois

  Scenario: tirar
    When o operador roda "docker node label remove web-2 zone --yes"
    Then a requisição leva as etiquetas sem "zone"

  Scenario: nada a mudar
    Then tirar uma etiqueta que o nó não tem diz isso e não envia nada
```

#### AC-005 — Remover um nó

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-005
Feature: Remover nó

  Scenario: nó down
    Given web-3 é worker e está "down"
    When o operador roda "docker node remove web-3 --confirm-name web-3"
    Then a requisição é DELETE /nodes/<id> sem force

  Scenario: nó vivo
    Given web-3 está "ready"
    Then o command recusa e diz para desligar ou tirar a máquina do cluster antes

  Scenario: manager
    Given web-3 é manager
    Then o command recusa e diz para rebaixar antes

  Scenario: sem o nome digitado
    Then o command recusa sem "--confirm-name <nó>"
```

#### AC-006 — Fora de Swarm ou num worker

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-006
Feature: Estado do Swarm

  Scenario: Docker fora de Swarm
    Given o Engine responde LocalNodeState "inactive"
    When o operador roda "docker nodes"
    Then o command sai com 0 e explica que o Docker não está num Swarm e como o item docker do inventário o inicia

  Scenario: worker
    Given a máquina é worker
    Then "docker nodes", "docker secrets" e "docker configs" saem com 0, explicam que só um manager lê isso e mostram o endereço dos managers

  Scenario: JSON
    Then o JSON traz "available" falso, o estado do Swarm e o motivo

  Scenario: mudança fora de manager
    Then uma mudança de nó, de segredo ou de config num worker falha com o motivo e nada é enviado
```

#### AC-007 — Explicar como entrar no cluster

**Cobre**: US-002, FR-003, NFR-003

```gherkin
@US-002 @FR-003 @NFR-003 @AC-007
Feature: Entrada no cluster

  Scenario: worker
    When o operador roda "docker swarm join worker --json"
    Then a saída traz o endereço do manager, a porta 2377, os passos e o command "setupvibe <edição> docker swarm join worker --reveal"

  Scenario: manager
    When o operador roda "docker swarm join manager"
    Then a saída avisa que um manager novo muda a maioria do cluster

  Scenario: sem token
    Then nenhuma saída sem "--reveal" traz o token, nem mascarado em parte
```

#### AC-008 — Mostrar o token só num terminal

**Cobre**: US-002, FR-003, NFR-003

```gherkin
@US-002 @FR-003 @NFR-003 @AC-008
Feature: Revelar o token

  Scenario: terminal
    Given stdin e stdout são um terminal
    When o operador roda "docker swarm join worker --reveal"
    Then a saída traz o command de entrada com o token

  Scenario: fora de terminal
    Given stdout não é um terminal
    Then "--reveal" é recusado com o motivo

  Scenario: JSON
    Then "--reveal" com "--json" é recusado

  Scenario: registro
    Then o registro de execução da revelação não tem o token
```

#### AC-009 — Trocar o token

**Cobre**: US-002, FR-003, NFR-003

```gherkin
@US-002 @FR-003 @NFR-003 @AC-009
Feature: Trocar o token

  Scenario: plano
    When o operador roda "docker swarm rotate worker --dry-run"
    Then o plano diz que o token antigo deixa de valer e que os nós já no cluster seguem

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /swarm/update com a versão lida e rotateWorkerToken true

  Scenario: resultado
    Then o resultado diz que o token foi trocado e não traz o token novo
```

#### AC-010 — Ver uma rede e quem usa

**Cobre**: US-003, FR-004

```gherkin
@US-003 @FR-004 @AC-010
Feature: Detalhe da rede

  Scenario: detalhe
    When o operador roda "docker network show app --json"
    Then a saída traz o ID, o nome, o driver, o escopo, attachable, internal, as sub-redes e as etiquetas

  Scenario: quem usa
    Then a saída traz os containers ligados e os serviços do Swarm que usam a rede, com a stack de cada um

  Scenario: rede do sistema
    Then "ingress", "bridge", "host" e "none" vêm marcadas como do sistema
```

#### AC-011 — Criar uma rede

**Cobre**: US-003, FR-004

```gherkin
@US-003 @FR-004 @AC-011
Feature: Criar rede

  Scenario: plano
    When o operador roda "docker network create app --driver overlay --attachable --subnet 10.20.0.0/24 --dry-run"
    Then o plano mostra o nome, o driver, attachable, internal e a sub-rede, e nada é enviado

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /networks/create com Driver "overlay", Attachable true e IPAM com a sub-rede

  Scenario: bridge
    When o operador passa "--driver bridge --internal"
    Then a requisição leva Driver "bridge" e Internal true

  Scenario: resultado
    Then o resultado traz o ID da rede nova
```

#### AC-012 — Ver e criar um volume

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-012
Feature: Volumes

  Scenario: detalhe
    When o operador roda "docker volume show pgdata --json"
    Then a saída traz o nome, o driver, o ponto de montagem, as etiquetas, o tamanho medido e os containers que usam

  Scenario: criar
    When o operador roda "docker volume create pgdata --label app=n8n --yes"
    Then a requisição é POST /volumes/create com Name "pgdata", Driver "local" e a etiqueta

  Scenario: outro driver
    When o operador passa "--driver nfs"
    Then a requisição leva o driver pedido, e a recusa do Engine chega inteira
```

#### AC-013 — Valores recusados antes de enviar

**Cobre**: US-003, FR-002, FR-004, FR-005, FR-006, FR-007, NFR-001

```gherkin
@US-003 @FR-002 @FR-004 @FR-005 @FR-006 @FR-007 @NFR-001 @AC-013
Feature: Validação

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "docker <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita é enviada

    Examples:
      | opções                                               | motivo                               |
      | node availability nada active                        | o nó não existe                      |
      | node availability web-2 dormir                       | a disponibilidade é inválida         |
      | node label add web-2 "zona sp"                       | a etiqueta é inválida                |
      | network create "minha rede"                          | o nome é inválido                    |
      | network create app                                   | a rede já existe                     |
      | network create app --driver macvlan                  | o driver não é overlay nem bridge    |
      | network create app --driver bridge --attachable      | attachable só vale para overlay      |
      | network create app --subnet 10.20.0.0/33             | a sub-rede é inválida                |
      | network create app --subnet 10.0.0.0/24              | a sub-rede cruza a de outra rede     |
      | volume create pgdata                                 | o volume já existe                   |
      | secret create "db password" --file s.txt             | o nome é inválido                    |
      | secret create db_password                            | falta o arquivo ou o stdin           |
      | config create nginx_conf --file grande.conf          | o conteúdo passa de 500 KiB          |

  Scenario: overlay fora de Swarm
    Given o Docker não está num Swarm
    Then criar rede "overlay" é recusado com a explicação

  Scenario: erro do Engine
    Given o Engine recusa a mudança
    Then a mensagem do Engine chega ao operador com o código 5
```

#### AC-014 — Listar e ver segredos

**Cobre**: US-004, FR-006, NFR-003

```gherkin
@US-004 @FR-006 @NFR-003 @AC-014
Feature: Segredos

  Scenario: lista
    When o operador roda "docker secrets --json"
    Then a saída traz cada segredo com o ID, o nome, as etiquetas, a criação, a última mudança e a quantidade de serviços que usam

  Scenario: detalhe
    When o operador roda "docker secret show db_password --json"
    Then a saída traz os metadados e os serviços que usam, com a stack e o destino do arquivo no container

  Scenario: sem valor
    Then nenhuma leitura traz o valor, e o texto diz que o Docker não devolve o valor de um segredo
```

#### AC-015 — Criar um segredo

**Cobre**: US-004, FR-006, NFR-003

```gherkin
@US-004 @FR-006 @NFR-003 @AC-015
Feature: Criar segredo

  Scenario: de arquivo
    When o operador roda "docker secret create db_password --file ./senha.txt --yes"
    Then a requisição é POST /secrets/create com Name "db_password" e Data em base64 do arquivo

  Scenario: do stdin
    When o operador roda "docker secret create db_password --file - --yes" com o valor no stdin
    Then a requisição leva o valor lido do stdin

  Scenario: plano
    When o operador passa "--dry-run"
    Then o plano mostra o nome, o tamanho em bytes e as etiquetas, sem o valor

  Scenario: valor fora de tudo
    Then o argv, o ambiente do processo, o registro de execução e o resultado não contêm o valor

  Scenario: nome repetido
    Then um nome que já existe é recusado antes de ler o valor
```

#### AC-016 — Remover um segredo

**Cobre**: US-004, FR-006

```gherkin
@US-004 @FR-006 @AC-016
Feature: Remover segredo

  Scenario: sem uso
    When o operador roda "docker secret remove db_password --yes"
    Then a requisição é DELETE /secrets/<id>

  Scenario: em uso
    Given um serviço usa o segredo
    Then o command recusa com a lista dos serviços e nada é enviado

  Scenario: confirmação
    Then sem "--yes" num terminal o command pergunta, e fora de terminal recusa com 2
```

#### AC-017 — Listar e ver configs

**Cobre**: US-004, FR-007, NFR-004

```gherkin
@US-004 @FR-007 @NFR-004 @AC-017
Feature: Configs

  Scenario: lista
    When o operador roda "docker configs --json"
    Then a saída traz cada config com o ID, o nome, as etiquetas, a criação, o tamanho e a quantidade de serviços que usam

  Scenario: detalhe com o conteúdo
    When o operador roda "docker config show nginx_conf"
    Then a saída traz os metadados, os serviços que usam e o conteúdo, com o aviso de que ele pode ter dado sensível

  Scenario: conteúdo binário
    Then um conteúdo que não é texto UTF-8 aparece como "binário, N bytes", sem o conteúdo

  Scenario: só metadados
    When o operador passa "--no-content"
    Then a saída não traz o conteúdo
```

#### AC-018 — Criar e remover uma config

**Cobre**: US-004, FR-007, NFR-004

```gherkin
@US-004 @FR-007 @NFR-004 @AC-018
Feature: Mudar configs

  Scenario: criar de arquivo ou stdin
    When o operador roda "docker config create nginx_conf --file ./nginx.conf --yes"
    Then a requisição é POST /configs/create com Data em base64 do arquivo

  Scenario: registro
    Then o registro de execução tem o nome e o tamanho, nunca o conteúdo

  Scenario: remover sem uso
    When o operador roda "docker config remove nginx_conf --yes"
    Then a requisição é DELETE /configs/<id>

  Scenario: remover em uso
    Then uma config usada por um serviço não sai, e a recusa lista os serviços
```

#### AC-019 — Leituras pela API

**Cobre**: US-005, FR-008

```gherkin
@US-005 @FR-008 @AC-019
Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/docker/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota              |
      | nodes             |
      | nodes/web-2       |
      | swarm/join/worker |
      | networks/app      |
      | volumes/pgdata    |
      | secrets           |
      | secrets/db_password |
      | configs           |
      | configs/nginx_conf |

  Scenario: entrada sem token
    Then "swarm/join/worker" traz o command da CLI e nenhum token

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-020 — Escritas pela API

**Cobre**: US-005, FR-008, NFR-003

```gherkin
@US-005 @FR-008 @NFR-003 @AC-020
Feature: Mudar pela API

  Scenario: operações aceitas
    When o cliente envia as operações de nó, de troca de token, de criar rede e volume e de remover segredo e config
    Then elas entram na fila como as outras do Docker, com "--confirm-name" vindo do pedido

  Scenario: segredo pela rota própria
    When uma sessão envia POST /api/v1/docker/secrets com o nome e o valor
    Then o valor vai ao command pelo stdin, e a resposta traz os metadados sem o valor

  Scenario: config pela rota própria
    When uma sessão envia POST /api/v1/docker/configs com o nome e o conteúdo
    Then o conteúdo vai ao command pelo stdin, e o histórico de operações não o guarda

  Scenario: operação com valor
    When o cliente envia "docker secret create" ou "docker config create" como operação
    Then a resposta recusa e indica a rota própria

  Scenario: chave da API
    When o pedido de segredo chega com a chave da API, sem sessão
    Then a resposta é 401 session_required
```

#### AC-021 — API: erros

**Cobre**: US-005, FR-008, NFR-001

```gherkin
@US-005 @FR-008 @NFR-001 @AC-021
Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                         | status | código           |
      | a leitura sem sessão nem chave                 | 401    | session_required |
      | a leitura com o acesso ao Docker desligado     | 403    | docker_disabled  |
      | o detalhe de um nó inexistente                 | 404    | not_found        |
      | um segredo sem nome                            | 400    | usage            |
      | um segredo com mais de 500 KiB                 | 400    | usage            |

  Scenario: operação sem o nome digitado
    When o cliente envia "docker node demote" sem "confirm-name"
    Then a operação termina recusada pelo command, com o motivo, e nada é enviado ao Engine

  Scenario: worker
    Then as leituras num worker respondem 200 com "available" falso e o motivo

  Scenario: Engine que não responde
    Then a leitura responde 502 com o tipo da falha
```

#### AC-022 — MCP: leituras

**Cobre**: US-005, FR-009, NFR-003

```gherkin
@US-005 @FR-009 @NFR-003 @AC-022
Feature: Leituras pelo MCP

  Scenario: tool registrada
    When o cliente lista as tools numa edição com Docker
    Then "docker_swarm" e "docker_swarm_action" aparecem e o total do teste do catálogo sobe em 2

  Scenario Outline: recurso
    When o cliente chama "docker_swarm" com o recurso "<recurso>"
    Then o resultado traz a leitura do command

    Examples:
      | recurso  |
      | nodes    |
      | node     |
      | join     |
      | network  |
      | volume   |
      | secrets  |
      | secret   |
      | configs  |
      | config   |

  Scenario: credencial fora
    Then "join" traz o command da CLI sem o token, e "secret" não tem valor

  Scenario: conteúdo de config
    Then "config" traz o conteúdo só com "content: true" e o aviso de dado sensível
```

#### AC-023 — MCP: ações com plano por padrão

**Cobre**: US-005, FR-009, NFR-002

```gherkin
@US-005 @FR-009 @NFR-002 @AC-023
Feature: Mudar pelo MCP

  Scenario: plano por padrão
    When o cliente chama "docker_swarm_action" para criar uma rede
    Then o resultado é o plano e nada é enviado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a rede é criada

  Scenario: as outras ações
    Then criar volume, criar config, pôr e tirar etiqueta de nó e devolver um nó para "active" seguem a mesma regra

  Scenario: config pelo MCP
    Then o conteúdo vai num arquivo temporário com permissão 0600, apagado no fim, e nunca no argv
```

#### AC-024 — MCP: o que não existe, edições e paridade

**Cobre**: US-005, FR-009, NFR-002, NFR-005

```gherkin
@US-005 @FR-009 @NFR-002 @NFR-005 @AC-024
Feature: Limites no MCP

  Scenario Outline: ação recusada
    When o cliente chama "docker_swarm_action" com <ação>
    Then a tool recusa e indica a CLI, a TUI ou a web

    Examples:
      | ação                              |
      | a disponibilidade "drain"         |
      | a disponibilidade "pause"         |
      | promover ou rebaixar              |
      | remover um nó                     |
      | trocar o token                    |
      | criar ou remover um segredo       |

  Scenario: edições sem Docker
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands novos de "docker" nas quatro edições e nas superfícies de cada um
```

#### AC-025 — Web: nós e entrada no cluster

**Cobre**: US-005, FR-001, FR-003, FR-010

```gherkin
@US-005 @FR-001 @FR-003 @FR-010 @AC-025
Feature: Nós na web

  Scenario: coleção
    When o operador abre "/docker/nodes"
    Then a tabela mostra a coluna ID, o nome, o papel, a disponibilidade, o estado e a versão, e a linha abre "/docker/nodes/<id>"

  Scenario: página do nó
    Then "/docker/nodes/<id>" mostra o resumo, as etiquetas e as tarefas, com Disponibilidade, Promover, Rebaixar, Etiquetas e Remover

  Scenario: confirmação digitada
    Then Esvaziar, Rebaixar e Remover pedem o nome do nó digitado antes de enviar "confirm-name"

  Scenario: entrada no cluster
    When o operador abre "/docker/swarm/join"
    Then a página explica a entrada de worker e de manager, mostra o command da CLI para copiar e tem Trocar token com confirmação, sem nunca mostrar o token
```

#### AC-026 — Web: redes, volumes, segredos e configs

**Cobre**: US-005, FR-005, FR-010, NFR-003, NFR-004

```gherkin
@US-005 @FR-005 @FR-010 @NFR-003 @NFR-004 @AC-026
Feature: Recursos na web

  Scenario: criar
    Then "/docker/networks/new", "/docker/volumes/new", "/docker/secrets/new" e "/docker/configs/new" são páginas de formulário com plano e confirmação

  Scenario: quem usa
    Then a página de uma rede, de um volume, de um segredo e de uma config mostra quem usa

  Scenario: segredo
    Then o campo do valor é mascarado, aceita arquivo, vai só para POST /api/v1/docker/secrets e é apagado da memória da página depois do envio

  Scenario: config
    Then a página da config mostra o conteúdo atrás de "Mostrar conteúdo", com o aviso de dado sensível
```

#### AC-027 — Web: estados e endereços

**Cobre**: US-005, FR-010, NFR-001, NFR-004

```gherkin
@US-005 @FR-010 @NFR-001 @NFR-004 @AC-027
Feature: Estados na web

  Scenario: endereços
    Then nenhum endereço das páginas novas tem "?" nem parâmetro de consulta

  Scenario: nomes reservados
    Then um recurso chamado "new" ou "item" abre em "/docker/<coleção>/item/<nome>"

  Scenario: fora de Swarm e worker
    Then as coleções Nós, Segredos e Configs mostram a explicação do estado no lugar da tabela

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura com tentar de novo, acesso ao Docker desligado, plano, plano recusado, executando, erro do Engine e resultado
```

#### AC-028 — TUI: nós e entrada no cluster

**Cobre**: US-005, FR-001, FR-003, FR-011, NFR-005

```gherkin
@US-005 @FR-001 @FR-003 @FR-011 @NFR-005 @AC-028
Feature: Nós na TUI

  Scenario: coleção
    When o operador escolhe a coleção Nós na tela Docker
    Then a lista mostra o nome, o papel, a disponibilidade, o estado e a versão, e o painel mostra as etiquetas e as tarefas do nó selecionado

  Scenario: ações
    Then "a" muda a disponibilidade, "p" promove, "D" rebaixa, "e" põe ou tira etiqueta e "x" remove, cada uma com plano, confirmação, progresso e resultado

  Scenario: nome digitado
    Then esvaziar, rebaixar e remover pedem o nome do nó digitado

  Scenario: entrada
    Then "J" abre o painel de entrada com o command da CLI, e "r" nele troca o token, sem mostrar o token
```

#### AC-029 — TUI: redes, volumes, segredos e configs

**Cobre**: US-005, FR-005, FR-011, NFR-003

```gherkin
@US-005 @FR-005 @FR-011 @NFR-003 @AC-029
Feature: Recursos na TUI

  Scenario: coleções
    Then a tela Docker ganha as coleções Segredos e Configs, e o detalhe de rede e de volume mostra quem usa

  Scenario: criar
    Then "n" nas coleções Redes, Volumes, Segredos e Configs abre o formulário com plano e confirmação

  Scenario: valor do segredo
    Then o campo do valor é mascarado e vai ao command pelo stdin

  Scenario: config
    Then o conteúdo da config aparece no painel só depois de "enter", com o aviso de dado sensível
```

#### AC-030 — TUI: teclas, estados e quadros

**Cobre**: US-005, FR-011, NFR-005

```gherkin
@US-005 @FR-011 @NFR-005 @AC-030
Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da tela Docker deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: estado do Swarm
    Then fora de Swarm ou num worker as coleções novas mostram a explicação no lugar da lista

  Scenario: quadros de referência
    Then a coleção Nós, o plano de esvaziar, o painel de entrada e o formulário de segredo têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `docker nodes` e `docker node show` devem ler os nós com o papel, a disponibilidade, o estado, a versão da Engine, o endereço, as etiquetas, o líder, o nó local e as tarefas em execução, e toda leitura de Swarm deve explicar o estado fora de Swarm ou num worker em vez de falhar.
- **FR-002**: `docker node availability`, `promote`, `demote`, `label add`, `label remove` e `remove` devem mudar o nó na versão lida, recusar rebaixar ou remover o último manager, avisar quando a mudança deixa o cluster sem maioria, pedir o nome digitado para esvaziar, rebaixar e remover, e remover só nó `down` e worker, sem forçar.
- **FR-003**: `docker swarm join <worker|manager>` deve explicar a entrada com o endereço e o command da CLI, mostrar o token só com `--reveal` num terminal e sem `--json`, e `docker swarm rotate <worker|manager>` deve trocar o token com confirmação, sem devolvê-lo.
- **FR-004**: `docker network show` e `docker network create` devem ler a rede com quem usa e criar rede `overlay` ou `bridge` com `attachable`, `internal` e sub-rede, recusando antes o que o Engine recusaria.
- **FR-005**: `docker volume show` e `docker volume create` devem ler o volume com os containers que usam e criar um volume com nome, driver e etiquetas.
- **FR-006**: `docker secrets`, `docker secret show`, `create` e `remove` devem listar e ler os metadados com quem usa, criar a partir de arquivo ou stdin e remover só segredo sem uso, sem que o valor passe por argv, ambiente, registro ou resultado.
- **FR-007**: `docker configs`, `docker config show`, `create` e `remove` devem listar e ler com o conteúdo e quem usa, criar a partir de arquivo ou stdin e remover só config sem uso, com o conteúdo fora do registro de execução.
- **FR-008**: A API do serviço deve ler em `GET /api/v1/docker/{nodes,nodes/:id,swarm/join/:role,networks/:id,volumes/:name,secrets,secrets/:id,configs,configs/:id}`, aceitar as mudanças sem valor em `POST /api/v1/operations`, receber segredo e config só de sessão em `POST /api/v1/docker/secrets` e `POST /api/v1/docker/configs`, e descrever tudo no OpenAPI.
- **FR-009**: O MCP deve registrar `docker_swarm` (leitura) e `docker_swarm_action` (criar rede, volume e config, pôr e tirar etiqueta de nó e devolver um nó para `active`, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Docker.
- **FR-010**: A web deve ter as coleções Nós, Segredos e Configs, a página do nó, a página de entrada no cluster, as páginas de segredo e de config, as páginas de criação de rede, volume, segredo e config, e quem usa nas páginas de rede e de volume, todas com endereço próprio sem parâmetro de consulta.
- **FR-011**: A tela Docker da TUI deve ter as coleções Nós, Segredos e Configs, o painel de entrada no cluster, os formulários de criação e as ações de nó, cada ação com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o nó, a rede, o volume, o segredo, a config ou um valor não existe ou é inválido; fora de Swarm ou num worker, as leituras explicam o estado e as mudanças recusam com o motivo; o erro do Engine chega inteiro.
- **NFR-002**: nada derruba o cluster em silêncio: esvaziar, rebaixar e remover pedem o nome digitado; o último manager não é rebaixado nem removido; o plano avisa quando falta maioria de managers ou nó ativo; o MCP não esvazia, não pausa, não promove, não rebaixa e não remove nó.
- **NFR-003**: o token de entrada e o valor de um segredo nunca aparecem em argv, ambiente do processo, corpo de operação, histórico de operações, registro de execução, resposta da API, tela da web, tela da TUI nem resultado do MCP; o token só sai pela CLI com `--reveal` num terminal.
- **NFR-004**: o conteúdo de uma config fica fora do registro de execução e do histórico de operações, aparece na web e na TUI só a pedido e sempre com o aviso de que pode ter dado sensível.
- **NFR-005**: paridade: o teste de paridade cobre os commands novos de `docker` nas quatro edições, com a rota, a tool e a tecla de cada um, e as exceções de DEC-004 e DEC-007 declaradas.

#### Erros e casos-limite

- Referência de nó: o ID inteiro, o ID curto (prefixo único) ou o nome do
  host; um prefixo que acha dois nós é recusado com os dois.
- Versão: toda mudança de nó e a troca de token mandam a versão lida no
  plano; o Engine responde 500 com "update out of sequence" quando outra
  mudança veio antes, e o command pede para conferir o plano de novo.
- Maioria: com `M` managers e `R` alcançáveis depois da mudança, o plano
  avisa quando `R < floor(M / 2) + 1`; também avisa quando `M` fica par.
- Último nó ativo: `drain` ou `pause` do único nó `active` avisa; não
  recusa, porque pode ser a manutenção pedida.
- Nó desta máquina: esvaziar o nó local vale; rebaixar o nó local avisa que
  esta máquina deixa de ler nós, segredos e configs.
- Etiqueta de nó: chave com letras, números, `.`, `-` e `_`, começando por
  letra ou número, até 128 caracteres; valor sem quebra de linha, até 256
  caracteres; `com.docker.*` é recusada.
- Nome de rede: letras, números, `_`, `.` e `-`, começando por letra ou
  número, até 63 caracteres. Sub-rede IPv4 ou IPv6 em CIDR; cruzar a
  sub-rede de outra rede local é recusado antes.
- Nome de segredo e de config: letras, números, `_`, `.` e `-`, começando e
  terminando por letra ou número, até 64 caracteres. Conteúdo de 1 byte a
  500 KiB.
- Segredo e config: o nome repetido é recusado antes de ler o valor; o
  stdin é lido até o fim, sem eco, e uma quebra de linha final é mantida
  (como o CLI do Docker) com aviso no plano.
- Quem usa: serviços cujo `TaskTemplate.ContainerSpec.Secrets` ou
  `Configs` citam o ID; containers de rede pelo `Containers` da inspeção e
  serviços pelo `TaskTemplate.Networks`; containers de volume pelo filtro
  `volume` de `GET /containers/json`.
- Redes do sistema (`ingress`, `bridge`, `host`, `none`,
  `docker_gwbridge`): aparecem marcadas e a remoção que já existe segue
  recusada pelo Engine, com a mensagem dele.
- Remover nó `down` que ainda tem tarefas listadas: vale, porque o Engine
  reagenda; o plano diz quantas.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O cliente do Engine (`DockerClient` em `shared/service/sources/docker.ts`),
o acesso ao Docker do serviço (`dockerAccessAllowed`), as leituras de
`shared/service/api/routes/docker.ts`, as ações com plano e registro de
execução de `shared/commands/docker.ts`, o `requireSwarmManager` das ações
de serviço e o stdin do executor usado por `PUT
/api/v1/docker/stacks/:name/file`.

#### Arquitetura e módulos

- `shared/docker/nodes.ts`: leitura dos nós e das tarefas, estado do Swarm
  (ativo, fora de Swarm, worker), conta de maioria, planos e execução de
  disponibilidade, papel, etiquetas e remoção, e a leitura da entrada no
  cluster e a troca do token.
- `shared/docker/swarm-objects.ts`: detalhe e criação de rede e de volume,
  leitura, criação e remoção de segredo e de config, quem usa cada objeto, e
  as validações de nome, sub-rede, etiqueta e tamanho.
- `shared/commands/docker-swarm.ts`: os commands novos, montados no
  `dockerCommand` de `shared/commands/docker.ts`.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Rotas de leitura: `nodes`, `nodes/:id`, `swarm/join/:role`, `networks/:id`,
`volumes/:name`, `secrets`, `secrets/:id`, `configs` e `configs/:id`. As
mudanças sem valor são operações em `POST /api/v1/operations`. Segredo e
config entram por `POST /api/v1/docker/secrets` e `POST
/api/v1/docker/configs`, só de sessão, com o valor no stdin do command.

#### Views e experiência

Web: `NodePage`, `node-dialogs`, `JoinPage`, `SecretPage`, `ConfigPage` e
`CreatePage` em `web/src/modules/docker/`, as coleções novas em
`collections.tsx` e quem usa em `DockerResourcePage.tsx`. TUI:
`shared/tui/docker-swarm.ts`, ligado em `shared/tui/docker.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`; o tamanho medido dos volumes segue
lido da tabela que já existe.

#### Jobs e processamento assíncrono

Nenhum. As mudanças são requisições curtas ao Engine; o `drain` só muda a
disponibilidade e o Swarm move as tarefas sozinho, o que o detalhe do nó
mostra na leitura seguinte.

#### Estrutura de arquivos

```text
shared/docker/{nodes,swarm-objects}.ts
shared/commands/{docker-swarm,docker}.ts
shared/service/api/{routes/docker,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{docker,docker-swarm,i18n}.ts
shared/tests/docker-{nodes,swarm-objects,swarm-api,swarm-mcp}.test.ts
shared/tests/tui-docker-swarm.test.ts
shared/tests/tui-frames/docker-swarm-*.txt
web/src/modules/docker/{NodePage,JoinPage,SecretPage,ConfigPage,CreatePage}.tsx
web/src/modules/docker/{node-dialogs.tsx,swarm-messages.ts}
web/src/components/docker/*.stories.tsx
web/tests/modules/docker-swarm.test.tsx
mockup/data/docker.ts, mockup/routes.json
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Nós, segredos, configs, redes e volumes vivem no
Docker.

#### Estados e transições

Um nó tem disponibilidade `active`, `pause` ou `drain` e papel `worker` ou
`manager`; o estado (`ready`, `down`, `unknown`, `disconnected`) vem do
Swarm. Uma ação passa por plano, confirmação, execução e resultado.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe, sem valor de segredo nem conteúdo de config.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: as coleções Nós, Segredos e Configs, as páginas de nó, de entrada no
cluster, de segredo, de config e de criação na web, e as coleções, o painel
de entrada e os formulários na tela Docker da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`,
roteamento do `wouter` em `web/src/app/App.tsx`, endereços de
`web/src/modules/docker/routes.ts`) e da TUI (`TUI.md` da raiz do Hub, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/docker/nodes` | coleção Nós com a coluna ID e o resumo do cluster (managers, alcançáveis, ativos) |
| `/docker/nodes/:id` | página do nó: resumo, etiquetas, tarefas e as ações de nó |
| `/docker/swarm/join` | explica a entrada de worker e de manager, o command da CLI e a troca do token |
| `/docker/networks/new` e `/docker/volumes/new` | formulários de criação de rede e de volume |
| `/docker/networks/:id` e `/docker/volumes/:id` | a página de detalhe que já existe, com a seção Quem usa |
| `/docker/secrets` e `/docker/secrets/:id` | coleção Segredos e página do segredo com quem usa |
| `/docker/secrets/new` | formulário do segredo, com o valor mascarado ou de arquivo |
| `/docker/configs` e `/docker/configs/:id` | coleção Configs e página da config com o conteúdo a pedido |
| `/docker/configs/new` | formulário da config |
| Tela Docker (TUI) | as mesmas coleções, painéis e ações |

#### Fluxo de informação e navegação

`/docker` → aba Nós → linha → `/docker/nodes/:id` → Disponibilidade →
plano com as tarefas que saem → nome digitado → resultado. `/docker/nodes`
→ Entrar no cluster → `/docker/swarm/join` → copiar o command da CLI, ou
Trocar token → confirmação → resultado. `/docker/networks` → Nova rede →
`/docker/networks/new` → plano → criar → `/docker/networks/:id`.
`/docker/secrets` → Novo segredo → `/docker/secrets/new` → valor ou
arquivo → plano sem o valor → criar → `/docker/secrets/:id`. Na TUI: `Tab`
até a coleção → `j`/`k` → tecla da ação → plano → mesma tecla confirma →
progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Docker — **Destino**:
  `/docker`, nas edições remote, server, linux e omarchy.
- **Menu**: abas do módulo Docker — **Rótulo**: Nós, Segredos e Configs —
  **Destino**: `/docker/nodes`, `/docker/secrets` e `/docker/configs`.
- **Menu**: cabeçalho da coleção Nós — **Rótulo**: Entrar no cluster —
  **Destino**: `/docker/swarm/join`.
- **Menu**: cabeçalho das coleções Redes, Volumes, Segredos e Configs —
  **Rótulo**: Nova rede, Novo volume, Novo segredo e Nova config —
  **Destino**: a página `new` de cada coleção.
- **Menu**: tela Docker da TUI — **Rótulo**: Nós, Segredos e Configs —
  **Destino**: as coleções novas, pela tecla `Tab`.

#### Formulários e ações

- Disponibilidade: escolha entre `active`, `pause` e `drain`; o plano lista
  as tarefas que saem; `drain` pede o nome do nó.
- Promover e rebaixar: plano com a conta de managers e os avisos; rebaixar
  pede o nome do nó.
- Etiquetas: lista das atuais com Tirar, e campos de chave e valor para
  pôr; o plano mostra antes e depois.
- Remover nó: ação independente, só num worker `down`, com o nome digitado.
- Trocar token: escolha de worker ou manager e confirmação.
- Nova rede: nome, driver (`overlay` ou `bridge`), `attachable` (só
  overlay), `internal` e sub-rede opcional.
- Novo volume: nome, driver (padrão `local`) e etiquetas.
- Novo segredo: nome, valor mascarado ou arquivo, e etiquetas.
- Nova config: nome, conteúdo em área de texto ou arquivo, e etiquetas.
- Remover segredo e config: ação independente, recusada quando em uso.

#### Composição e disposição

As coleções novas seguem as que já existem no `DockerPage`: `PageHeader` do
grupo Docker, faixa de resumo e `DataGrid` em largura total com a coluna
ID. A coleção Nós tem no resumo os managers, os alcançáveis e os nós
ativos em medidores. A página do nó usa o mesmo cabeçalho da página de
recurso, as ações logo abaixo da faixa, os dados em `Facts`, as etiquetas
em lista com Tirar e as tarefas numa tabela. A página de entrada tem dois
cartões, worker e manager, cada um com os passos e o command em bloco de
código com Copiar. Os formulários de criação ficam numa coluna de até 40
rem, com o plano num painel abaixo antes de Criar. A config mostra o
conteúdo num bloco de código rolável, depois do aviso. Em 390 px as tabelas
viram cartões e as ações vão para um menu.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, `PageHeader`,
`Facts`, `StatusBadge`, `Meter`, diálogo, aviso, `RegionState`) e os do
módulo Docker (`ScaleDialog`, `stack-dialogs.tsx`, `DockerResourcePage`).
Componente novo ganha story em `web/src/components/docker/`.

#### Estados e acessibilidade

Carregando, vazio (sem nó, sem segredo, sem config), erro de leitura com
tentar de novo, acesso ao Docker desligado, fora de Swarm, worker, plano,
plano recusado (último manager, em uso, nome que não bate), executando,
erro do Engine e resultado. O estado e a disponibilidade de cada nó têm
símbolo, cor e palavra. O campo do valor do segredo é `password`, sem
preenchimento automático, com Mostrar por tecla. O command da CLI e o
conteúdo da config têm Copiar com anúncio numa região viva. A linha da
tabela é link por mouse e teclado, e o campo de nome digitado diz o nome
esperado no rótulo.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID nas coleções Nós, Segredos e Configs — Tarefa: T036
- **consultar**: a linha é link por mouse e teclado e abre a página do nó, do segredo ou da config — Tarefa: T036
- **criar**: ações Nova rede, Novo volume, Novo segredo e Nova config no cabeçalho da coleção abrem a página de formulário — Tarefa: T037
- **editar**: na página do nó, Disponibilidade, Promover, Rebaixar e Etiquetas abrem o formulário com o valor atual e o botão de aplicar liberado quando algo mudou — Tarefa: T036
- **apagar**: ações independentes de remover nó, segredo e config, com o nome digitado no nó e a recusa quando o objeto está em uso — Tarefa: T037

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-008 e FR-009.

#### APIs externas utilizadas

Docker Engine API pelo socket local, pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da Docker Engine API e da administração do Swarm,
citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente; o
canal `docker` da web relê as coleções como hoje.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O cliente do Engine é injetado: os testes usam um cliente falso que
registra as requisições e devolve respostas gravadas, e o stdin e o TTY dos
commands são simulados. Os testes de segredo procuram o valor de teste em
argv, ambiente, registro, histórico de operações e resultado, e falham se o
acharem.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-006, AC-025, AC-028 | Unidade | `shared/tests/docker-nodes.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-002 | AC-002, AC-003, AC-004, AC-005, AC-013 | Unidade | `shared/tests/docker-nodes.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-003 | AC-007, AC-008, AC-009, AC-025, AC-028 | Unidade | `shared/tests/docker-nodes.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-004 | AC-010, AC-011, AC-013 | Unidade | `shared/tests/docker-swarm-objects.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-005 | AC-012, AC-013, AC-026, AC-029 | Unidade | `shared/tests/docker-swarm-objects.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-006 | AC-013, AC-014, AC-015, AC-016 | Unidade | `shared/tests/docker-swarm-objects.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-007 | AC-013, AC-017, AC-018 | Unidade | `shared/tests/docker-swarm-objects.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-008 | AC-019, AC-020, AC-021 | Integração | `shared/tests/docker-swarm-api.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-009 | AC-022, AC-023, AC-024 | Integração | `shared/tests/docker-swarm-mcp.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-010 | AC-025, AC-026, AC-027 | Componente | `web/tests/modules/docker-swarm.test.tsx` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| FR-011 | AC-028, AC-029, AC-030 | Componente | `shared/tests/tui-docker-swarm.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-001 | AC-006, AC-013, AC-021, AC-027 | Unidade | `shared/tests/docker-swarm-objects.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-002 | AC-002, AC-003, AC-005, AC-023, AC-024 | Unidade | `shared/tests/docker-nodes.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-003 | AC-007, AC-008, AC-009, AC-014, AC-015, AC-020, AC-022, AC-026, AC-029 | Unidade | `shared/tests/docker-swarm-objects.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-004 | AC-017, AC-018, AC-026, AC-027 | Unidade | `shared/tests/docker-swarm-objects.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |
| NFR-005 | AC-024, AC-028, AC-030 | Integração | `shared/tests/docker-swarm-mcp.test.ts` | Passed em 2026-12-29: suíte completa na cópia limpa do commit 2a7a0d51 com 6.086 testes e 0 falhas |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/docker-nodes.test.ts shared/tests/docker-swarm-objects.test.ts shared/tests/docker-swarm-api.test.ts shared/tests/docker-swarm-mcp.test.ts web/tests/modules/docker-swarm.test.tsx shared/tests/tui-docker-swarm.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar e ver os nós) em `shared/tests/docker-nodes.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (mudar a disponibilidade de um nó) em `shared/tests/docker-nodes.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (promover e rebaixar sem perder a maioria) em `shared/tests/docker-nodes.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (etiquetas de nó) em `shared/tests/docker-nodes.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (remover um nó) em `shared/tests/docker-nodes.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (fora de Swarm ou num worker) em `shared/tests/docker-nodes.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (explicar como entrar no cluster) em `shared/tests/docker-nodes.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (mostrar o token só num terminal) em `shared/tests/docker-nodes.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (trocar o token) em `shared/tests/docker-nodes.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-003] Escrever o teste RED de AC-010 (ver uma rede e quem usa) em `shared/tests/docker-swarm-objects.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-003] Escrever o teste RED de AC-011 (criar uma rede) em `shared/tests/docker-swarm-objects.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (ver e criar um volume) em `shared/tests/docker-swarm-objects.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (valores recusados antes de enviar) em `shared/tests/docker-swarm-objects.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-002, FR-004, FR-005, FR-006, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-004] Escrever o teste RED de AC-014 (listar e ver segredos) em `shared/tests/docker-swarm-objects.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-004, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-004] Escrever o teste RED de AC-015 (criar um segredo) em `shared/tests/docker-swarm-objects.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-004, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-004] Escrever o teste RED de AC-016 (remover um segredo) em `shared/tests/docker-swarm-objects.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-004] Escrever o teste RED de AC-017 (listar e ver configs) em `shared/tests/docker-swarm-objects.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-004, FR-007, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-004] Escrever o teste RED de AC-018 (criar e remover uma config) em `shared/tests/docker-swarm-objects.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-004, FR-007, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-005] Escrever o teste RED de AC-019 (leituras pela API) em `shared/tests/docker-swarm-api.test.ts`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-005, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-005] Escrever o teste RED de AC-020 (escritas pela API) em `shared/tests/docker-swarm-api.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-005, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-005] Escrever o teste RED de AC-021 (aPI: erros) em `shared/tests/docker-swarm-api.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-005, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-005] Escrever o teste RED de AC-022 (mCP: leituras) em `shared/tests/docker-swarm-mcp.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-005, FR-009, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-005] Escrever o teste RED de AC-023 (mCP: ações com plano por padrão) em `shared/tests/docker-swarm-mcp.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-005, FR-009, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-005] Escrever o teste RED de AC-024 (mCP: o que não existe, edições e paridade) em `shared/tests/docker-swarm-mcp.test.ts`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-005, FR-009, NFR-002, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-005] Escrever o teste RED de AC-025 (web: nós e entrada no cluster) em `web/tests/modules/docker-swarm.test.tsx`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-005, FR-001, FR-003, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-swarm.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-005] Escrever o teste RED de AC-026 (web: redes, volumes, segredos e configs) em `web/tests/modules/docker-swarm.test.tsx`, com o marcador `SPECSFY: AC-026` — Refs: AC-026, US-005, FR-005, FR-010, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-swarm.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-005] Escrever o teste RED de AC-027 (web: estados e endereços) em `web/tests/modules/docker-swarm.test.tsx`, com o marcador `SPECSFY: AC-027` — Refs: AC-027, US-005, FR-010, NFR-001, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-swarm.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T028 [TEST] [TDD] [US-005] Escrever o teste RED de AC-028 (tUI: nós e entrada no cluster) em `shared/tests/tui-docker-swarm.test.ts`, com o marcador `SPECSFY: AC-028` — Refs: AC-028, US-005, FR-001, FR-003, FR-011, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker-swarm.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T029 [TEST] [TDD] [US-005] Escrever o teste RED de AC-029 (tUI: redes, volumes, segredos e configs) em `shared/tests/tui-docker-swarm.test.ts`, com o marcador `SPECSFY: AC-029` — Refs: AC-029, US-005, FR-005, FR-011, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker-swarm.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T030 [TEST] [TDD] [US-005] Escrever o teste RED de AC-030 (tUI: teclas, estados e quadros) em `shared/tests/tui-docker-swarm.test.ts`, com o marcador `SPECSFY: AC-030` — Refs: AC-030, US-005, FR-011, NFR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker-swarm.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T031 [CODE] [US-001] Implementar a leitura dos nós e das tarefas, o estado do Swarm (ativo, fora de Swarm, worker), a conta de maioria, os planos e a execução de disponibilidade, papel, etiquetas e remoção de nó, e a leitura da entrada no cluster com a troca do token em `shared/docker/nodes.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-013, US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-013","US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","NFR-003"],"files":["shared/docker/nodes.ts"],"commands":[{"run":"bun test ./shared/tests/docker-nodes.test.ts ./shared/tests/docker-swarm-objects.test.ts ./shared/tests/docker-swarm-api.test.ts ./shared/tests/docker-swarm-mcp.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-swarm.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T032 [CODE] [US-004] Implementar o detalhe e a criação de rede e de volume, a leitura, a criação e a remoção de segredo e de config, quem usa cada objeto e as validações de nome, sub-rede, etiqueta e tamanho em `shared/docker/swarm-objects.ts`, sem o valor do segredo nem o conteúdo da config no registro — Refs: AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, US-003, US-004, FR-002, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","US-003","US-004","FR-002","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-003","NFR-004"],"files":["shared/docker/swarm-objects.ts"],"commands":[{"run":"bun test ./shared/tests/docker-nodes.test.ts ./shared/tests/docker-swarm-objects.test.ts ./shared/tests/docker-swarm-api.test.ts ./shared/tests/docker-swarm-mcp.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-swarm.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T033 [CODE] [US-001] Registrar os commands `docker nodes`, `docker node show|availability|promote|demote|label add|label remove|remove`, `docker swarm join|rotate`, `docker network show|create`, `docker volume show|create`, `docker secrets`, `docker secret show|create|remove`, `docker configs` e `docker config show|create|remove` em `shared/commands/docker-swarm.ts`, montados no `dockerCommand` de `shared/commands/docker.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-nodes.test.ts shared/tests/docker-swarm-objects.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/commands/docker-swarm.ts","shared/commands/docker.ts"],"commands":[{"run":"bun test ./shared/tests/docker-nodes.test.ts ./shared/tests/docker-swarm-objects.test.ts ./shared/tests/docker-swarm-api.test.ts ./shared/tests/docker-swarm-mcp.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-swarm.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T034 [CODE] [US-005] Expor as rotas de leitura e as rotas `POST /api/v1/docker/secrets` e `POST /api/v1/docker/configs` (só sessão, valor pelo stdin do executor) em `shared/service/api/routes/docker.ts`, aceitar as operações sem valor com `--confirm-name` e recusar as de criar segredo e config em `shared/service/api/operations/catalog.ts`, e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-006, AC-009, AC-015, AC-018, AC-019, AC-020, AC-021, US-001, US-002, US-004, US-005, FR-001, FR-003, FR-006, FR-007, FR-008, NFR-001, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-006","AC-009","AC-015","AC-018","AC-019","AC-020","AC-021","US-001","US-002","US-004","US-005","FR-001","FR-003","FR-006","FR-007","FR-008","NFR-001","NFR-003","NFR-004"],"files":["shared/service/api/routes/docker.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test ./shared/tests/docker-nodes.test.ts ./shared/tests/docker-swarm-objects.test.ts ./shared/tests/docker-swarm-api.test.ts ./shared/tests/docker-swarm-mcp.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-swarm.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T035 [CODE] [US-005] Registrar as tools `docker_swarm` e `docker_swarm_action` em `shared/mcp/tools.ts`, os commands novos com rota, tool e tecla em `shared/parity.ts` (teclas da seção 17, DEC-009), e atualizar as contagens em `shared/tests/mcp-tools.test.ts` e `shared/tests/docker-mcp-parity.test.ts` — Refs: AC-022, AC-023, AC-024, AC-030, US-005, FR-009, FR-011, NFR-002, NFR-003, NFR-005 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm-mcp.test.ts shared/tests/mcp-tools.test.ts shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-022","AC-023","AC-024","AC-030","US-005","FR-009","FR-011","NFR-002","NFR-003","NFR-005"],"files":["shared/mcp/tools.ts","shared/parity.ts","shared/tests/mcp-tools.test.ts","shared/tests/docker-mcp-parity.test.ts"],"commands":[{"run":"bun test ./shared/tests/docker-nodes.test.ts ./shared/tests/docker-swarm-objects.test.ts ./shared/tests/docker-swarm-api.test.ts ./shared/tests/docker-swarm-mcp.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-swarm.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase de interface

- [x] T036 [CODE] [US-005] Implementar as coleções Nós, Segredos e Configs em `web/src/modules/docker/collections.tsx`, cada uma num DataGrid com coluna ID e a linha como link que abre a tela de detalhe para consultar, a página do nó em `NodePage.tsx` com os diálogos em `node-dialogs.tsx` (formulário de edição para alterar disponibilidade, papel e etiquetas, e a remoção com o nome digitado) e a página de entrada em `JoinPage.tsx`, com os endereços em `routes.ts` e `web/src/app/App.tsx`, as stories em `web/src/components/docker/` e os dados em `mockup/data/docker.ts` e `mockup/routes.json` — Refs: AC-025, AC-027, US-005, FR-001, FR-003, FR-010, NFR-001, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  <!-- specsfy:evidence {"task":"T036","refs":["AC-025","AC-027","US-005","FR-001","FR-003","FR-010","NFR-001","NFR-004"],"files":["web/src/modules/docker/collections.tsx","web/src/modules/docker/NodePage.tsx","web/src/modules/docker/node-dialogs.tsx","web/src/modules/docker/JoinPage.tsx","web/src/modules/docker/routes.ts","web/src/app/App.tsx","web/src/components/docker/LogHistory.stories.tsx","web/src/components/docker/SwarmUnavailable.stories.tsx","mockup/data/docker.ts","mockup/routes.json"],"commands":[{"run":"bun test ./shared/tests/docker-nodes.test.ts ./shared/tests/docker-swarm-objects.test.ts ./shared/tests/docker-swarm-api.test.ts ./shared/tests/docker-swarm-mcp.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-swarm.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-swarm.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T037 [CODE] [US-005] Implementar o formulário de criação aberto pela ação de criar em `web/src/modules/docker/CreatePage.tsx`, as páginas de segredo e de config em `SecretPage.tsx` e `ConfigPage.tsx` com o botão de remover e a recusa quando o objeto está em uso, quem usa em `DockerResourcePage.tsx`, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/modules/docker/swarm-messages.ts`, com stories e mockup, e registrar em `INTERFACE.md` os blocos e componentes usados — Refs: AC-026, AC-027, US-005, FR-005, FR-010, NFR-001, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  <!-- specsfy:evidence {"task":"T037","refs":["AC-026","AC-027","US-005","FR-005","FR-010","NFR-001","NFR-003","NFR-004"],"files":["web/src/modules/docker/CreatePage.tsx","web/src/modules/docker/SecretPage.tsx","web/src/modules/docker/ConfigPage.tsx","web/src/modules/docker/DockerResourcePage.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/docker/swarm-messages.ts","INTERFACE.md"],"commands":[{"run":"bun test ./shared/tests/docker-nodes.test.ts ./shared/tests/docker-swarm-objects.test.ts ./shared/tests/docker-swarm-api.test.ts ./shared/tests/docker-swarm-mcp.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-swarm.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker-swarm.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2b — TUI

- [x] T038 [CODE] [US-005] Implementar as coleções Nós, Segredos e Configs, o painel de entrada, as ações de nó e os formulários de criação na TUI em `shared/tui/docker-swarm.ts`, a ligação em `shared/tui/docker.ts`, os textos em `shared/tui/i18n.ts` e os quadros em `shared/tests/tui-frames/docker-swarm-*.txt` — Refs: AC-028, AC-029, AC-030, US-005, FR-001, FR-003, FR-005, FR-011, NFR-003, NFR-005 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker-swarm.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T038","refs":["AC-028","AC-029","AC-030","US-005","FR-001","FR-003","FR-005","FR-011","NFR-003","NFR-005"],"files":["shared/tui/docker-swarm.ts","shared/tui/docker.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test ./shared/tests/docker-nodes.test.ts ./shared/tests/docker-swarm-objects.test.ts ./shared/tests/docker-swarm-api.test.ts ./shared/tests/docker-swarm-mcp.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-swarm.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T039 [DOC] [US-005] Documentar os commands, as tools, as rotas, as telas e as teclas nos manuais das quatro edições com Docker (`linux`, `remote`, `server` e `omarchy`) em português e inglês (`<edição>/docs/{cli,mcp,tui}.md` e `<edição>/docs/en/`), em `docs/comandos.md`, em `docs/user/12-servico-web-api-e-mcp.md` e nas páginas novas `docs/conceitos/docker-swarm.md` e `docs/en/concepts/docker-swarm.md` — Refs: AC-007, AC-008, AC-019, AC-020, AC-022, AC-025, AC-028, US-002, US-005, FR-001, FR-003, FR-008, FR-009, FR-010, FR-011, NFR-003, NFR-005 — Depends: T031, T032, T033, T034, T035, T036, T037, T038
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T039","refs":["AC-007","AC-008","AC-019","AC-020","AC-022","AC-025","AC-028","US-002","US-005","FR-001","FR-003","FR-008","FR-009","FR-010","FR-011","NFR-003","NFR-005"],"files":["docs/comandos.md","docs/user/12-servico-web-api-e-mcp.md","docs/conceitos/docker-swarm.md","docs/en/concepts/docker-swarm.md"],"commands":[{"run":"bun test ./shared/tests/docker-nodes.test.ts ./shared/tests/docker-swarm-objects.test.ts ./shared/tests/docker-swarm-api.test.ts ./shared/tests/docker-swarm-mcp.test.ts","exit":0},{"run":"bun test ./web/tests/modules/docker-swarm.test.tsx","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T040 [TEST] [US-005] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/docker-swarm-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-024, AC-030, US-005, NFR-005 — Depends: T039
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T040","refs":["AC-024","AC-030","US-005","NFR-005"],"files":["shared/tests/docker-swarm-mcp.test.ts"],"commands":[{"run":"bun run validate, em partes na cópia limpa de 2a7a0d51: 6.086 testes, 0 falhas","exit":0},{"run":"bun run coverage: linhas 95,93%, funções 88,85%","exit":0},{"run":"bun run docs:coverage: 100%","exit":0}]} -->

### 15. Ordem de execução

Um lote por vez, alternando o agy com Gemini 4 Neon em esforço médio e o
Claude Opus 5.5 em esforço médio, com revisão do orquestrador entre um e
outro:

1. Lote 1 (núcleo e CLI, agy Neon medium): T001 a T018 e T031 a T033.
2. Lote 2 (API e MCP, Opus 5.5 medium): T019 a T024, T034 e T035.
3. Lote 3 (web, mockup e Storybook, agy Neon medium): T025 a T027, T036 e
   T037.
4. Lote 4 (TUI, Opus 5.5 medium): T028 a T030 e T038.
5. Lote 5 (manuais, agy Neon medium): T039.

T040 fica com o orquestrador, junto do commit e da release. Os arquivos dos
lotes não se cruzam: `shared/parity.ts` fica no lote 2 com as teclas de
DEC-009, que o lote 4 implementa sem mudar a tabela.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0084 (Swarm no item `docker`), 0087 (ações de serviço e
  `requireSwarmManager`), 0088 e 0089 (stacks e o stdin do executor), e
  0111 (endereços da web sem parâmetro de consulta).
- Docker Engine 24 ou superior para o uso real.

#### Riscos

- Esvaziar o nó errado → o plano lista as tarefas que saem, o nome do nó é
  digitado e o MCP não esvazia.
- Perder a maioria de managers → o último manager não é rebaixado nem
  removido, e o plano avisa quando os alcançáveis ficam abaixo da maioria.
- Vazar o token de entrada → só a CLI com `--reveal` num terminal e sem
  `--json` mostra o valor; o catálogo da API já recusa `--reveal`.
- Vazar o valor de um segredo → o valor só entra por arquivo, stdin ou rota
  própria com sessão; os testes procuram o valor de teste em cada saída.
- Conteúdo sensível numa config → aviso nas telas, conteúdo só a pedido e
  fora do registro de execução e do histórico de operações.
- Mudança concorrente no nó → a versão lida vai em cada mudança e o Engine
  recusa a fora de sequência.
- A tecla registrada no lote 2 só funciona depois do lote 4 → o teste de
  paridade que confere a TUI fica para o fim do lote 4 e para T040.
- Não há Docker nos testes → cliente do Engine falso injetado; a conferência
  real nesta máquina fica com o orquestrador em T040, só com leituras e com
  rede, volume, segredo e config de teste criados e removidos por nome
  fixo.

#### Suposições

- A conta do serviço tem o acesso ao Docker ligado e o socket legível, como
  nas specs 0034 e 0087.
- O Engine devolve `JoinTokens` em `GET /swarm` só num manager, e nunca
  devolve o valor de um segredo; o lote 1 confere na documentação da versão
  da API desta máquina (1.55) e registra.

### 17. Decisões

- **DEC-001**: esta spec cobre nós, entrada no cluster, redes, volumes,
  segredos e configs. Trocar segredo ou config em uso, editar os objetos que
  o Docker não muda, iniciar ou sair do Swarm, forçar remoções, opções de
  driver e modelos de config ficam fora, com o motivo na seção 3.
- **DEC-002**: sem tabela nova.
- **DEC-003**: os commands: `docker nodes`; `docker node
  show|availability|promote|demote|label add|label remove|remove`; `docker
  swarm join|rotate`; `docker network show|create`; `docker volume
  show|create`; `docker secrets`; `docker secret show|create|remove`;
  `docker configs`; `docker config show|create|remove`. Eles ficam em
  `shared/commands/docker-swarm.ts`, no mesmo `docker` das quatro edições.
- **DEC-004**: o token de entrada só sai por `docker swarm join <papel>
  --reveal`, com stdin e stdout num terminal e sem `--json`. A API, a web, a
  TUI e o MCP mostram o endereço, os passos e o command da CLI. A troca do
  token existe na CLI, na API (operação), na web e na TUI, com confirmação,
  e fica fora do MCP: um agente não precisa invalidar a entrada de outras
  máquinas.
- **DEC-005**: o valor do segredo entra pela CLI com `--file <caminho>` ou
  `--file -` (stdin), pela API em `POST /api/v1/docker/secrets` só de
  sessão, que passa o valor ao command pelo stdin do executor, e pela TUI
  num campo mascarado que vai ao stdin do command. A operação `docker secret
  create` é recusada com a indicação da rota. O MCP não cria nem remove
  segredo.
- **DEC-006**: o conteúdo da config entra pelos mesmos caminhos do segredo
  (`POST /api/v1/docker/configs` na API) e, no MCP, por um arquivo temporário
  com permissão 0600, apagado no fim, como `docker_stack_save`. A leitura do
  MCP traz o conteúdo só com `content: true`. O registro de execução guarda o
  nome e o tamanho.
- **DEC-007**: o MCP lê tudo que não é credencial, cria rede, volume e
  config, põe e tira etiqueta de nó e devolve um nó para `active`, com
  `dry_run` verdadeiro por padrão e `confirm: true` para executar. Não
  esvazia, não pausa, não promove, não rebaixa e não remove nó, não troca o
  token e não cria nem remove segredo.
- **DEC-008**: fora de Swarm ou num worker, as leituras de nó, de entrada,
  de segredo e de config saem com 0 e trazem `available: false`, o estado do
  Swarm, o motivo e, num worker, o endereço dos managers; a API responde 200
  com o mesmo corpo. As mudanças recusam com o motivo.
- **DEC-009**: as teclas da TUI na tela Docker: na coleção Nós, `a`
  disponibilidade, `p` promover, `D` rebaixar, `e` pôr ou tirar etiqueta (`L` já troca o idioma) e
  `x` remover; `J` abre o painel de entrada e `r` nele troca o token; `n`
  cria nas coleções Redes, Volumes, Segredos e Configs; `x` remove segredo e
  config; `enter` abre o detalhe e, na config, mostra o conteúdo.
- **DEC-010**: o `swarm token` da edição Server segue como está, porque o
  `auto --join` documentado depende dele em scripts; os manuais da Server
  dizem que ele imprime a mesma credencial e indicam `docker swarm join
  --reveal` para uso no terminal.
- **DEC-011**: na web, cada estado tem página e endereço próprios, sem
  parâmetro de consulta. Um recurso chamado `new` ou `item` abre em
  `/docker/<coleção>/item/<nome>`, como as stacks da spec 0111.
- **DEC-012**: o MCP ganha duas tools, `docker_swarm` (leitura, com
  `resource`) e `docker_swarm_action` (com `resource` e `action`), como os
  grupos do Proxmox da spec 0108, no lugar de uma tool por command; as duas
  entram nos modos `all` e `actions` do HTTP, como as tools de stack.
- **DEC-013**: esvaziar, rebaixar e remover nó pedem `--confirm-name <nó>`,
  que o catálogo da API aceita do pedido e o command confere; as outras
  mudanças pedem `--yes` fora de terminal.
- **DEC-014**: a ordem dos lotes e a alternância entre o agy Neon medium e o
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

| Data | Effort | Motivo |
| --- | --- | --- |
| 2026-12-29 | 9 | Estimativa inicial: cinco tipos de objeto do Swarm com confirmações digitadas e conta de maioria, token e valor de segredo fora de todas as superfícies menos a CLI, duas rotas próprias com stdin, três coleções e seis páginas novas na web e na TUI, sem tabela nova. |
