# Especificação integrada: Stacks com mapa visual, stacks adotadas no banco e edição pelo arquivo fonte

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0089 |
| Slug | 0089-swarm-stacks-fonte |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-23 |
| Effort rationale | Tabela nova no service.db, busca e adoção do arquivo fonte com comparação aos serviços, edição no lugar com trava por sha256, mapa da stack calculado do arquivo e do Swarm, duas telas novas na web, painel novo na TUI, quatro tools novas no MCP e a retirada da geração de YAML. |
| ClickUp Task | 17tr6jhmcb1 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (mapa da stack e seleção de stacks do servidor na web e na TUI) |
| Atualizada em | 2026-12-23 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A spec 0088 entregou a gestão de stacks, mas a edição de uma stack que já
roda no servidor parte de um YAML reconstruído a partir dos serviços em
execução. O Luiz recusou esse caminho em 23/12/2026: "vamos editar as
stacks através do arquivo fonte dela e não por adivinhação". As stacks desta
máquina têm arquivo fonte conhecido (`~/stacks-internos/n8n-v3/n8n.yaml`,
`~/stacks-internos/postgres/postgres.yaml` e
`~/stacks-internos/redis/redis.yaml`), com comentários, ordem e
`external: true` que a reconstrução perde. Além disso, a stack só aparece
como lista de serviços: não há uma visão de como serviços, redes, volumes,
segredos e configs se ligam.

#### Resultado desejado

A pessoa escolhe, numa tela própria, quais stacks do servidor o SetupVibe
gere e aponta o arquivo fonte de cada uma, com sugestões encontradas no
disco e a comparação do arquivo com os serviços em execução. A escolha fica
gravada no `service.db`. Daí em diante, editar e fazer deploy partem desse
arquivo, gravado no lugar, com versões anteriores guardadas e trava contra
mudança feita por fora. Uma tela de mapa mostra a stack visualmente:
serviços com réplicas e estado, redes, volumes, segredos, configs e portas,
com as ligações entre eles e o que difere entre o arquivo e o Swarm.

#### Métricas de sucesso

- Nenhuma superfície (web, TUI, CLI, MCP) gera ou grava YAML reconstruído a
  partir dos serviços: a única fonte de edição e deploy é o arquivo fonte
  registrado.
- As três stacks desta máquina são adotadas com o arquivo sugerido em
  primeiro lugar pela busca.
- Salvar sobre um arquivo mudado por fora depois da leitura é recusado sem
  gravar.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: onde estão os arquivos das stacks desta máquina → uma varredura
  por `*.yml` e `*.yaml` achou as fontes em `~/stacks-internos/<stack>/`;
  há cópias parecidas em `~/setupkit/`, `~/hub/stacks-example/` e outras
  pastas, então a busca precisa ordenar por semelhança com os serviços em
  execução, não só pelo nome.
- **R-002**: o Swarm não guarda o caminho do arquivo usado no deploy: os
  rótulos dos serviços trazem só `com.docker.stack.namespace` e
  `com.docker.stack.image`. O vínculo entre stack e arquivo precisa ser
  gravado pelo SetupVibe.
- **R-003**: `docker stack config -c <arquivo>` e `docker stack deploy -c`
  resolvem caminhos relativos (`env_file`, `configs.file`, `secrets.file`)
  a partir da pasta de trabalho do processo; validar e fazer deploy precisam
  rodar com a pasta do arquivo fonte como pasta de trabalho.
- **R-004**: o `service.db` já tem migrações versionadas em
  `migrations/service/` (0001 a 0005) e é aberto pela CLI e pelo serviço
  com `openServiceDb()`; a tabela nova entra como migração 0006.
- **R-005**: `Bun.YAML.parse` lê o arquivo fonte para o mapa e para a
  comparação; o arquivo é gravado como texto, sem reserializar, para manter
  comentários e ordem.

#### Fontes e contexto consultados

- Código: `shared/docker/stacks.ts`, `shared/commands/docker.ts`,
  `shared/service/db.ts`, `migrations/service/`,
  `shared/service/api/routes/docker.ts`, `shared/parity.ts`,
  `shared/mcp/tools.ts`, `shared/tui/docker-stacks.ts`,
  `web/src/modules/docker/StacksPage.tsx`, `StackEditorPage.tsx`.
- Spec 0088 concluída (`specs/completed/0088-swarm-stacks/`).
- Pedido do Luiz em 23/12/2026: "precisamos ver visualmente a stack, crie
  uma tela adicional para as stacks e permita o que o usuario selecione as
  stacks do servidor e guarde isso no banco, vamos editar as stacks atraves
  do arquivo fonte dela e nao por adivinhação".

#### Documentação consultada

- Docker CLI 29: `docker stack config`, `docker stack deploy`.
- Compose Specification: `services`, `networks`, `volumes`, `secrets`,
  `configs`, `ports`, `deploy`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo.

#### Dúvidas respondidas

- **Q**: editar uma cópia em `~/.setupvibe` ou o próprio arquivo fonte? →
  **A**: o próprio arquivo fonte ("editar as stacks através do arquivo fonte
  dela", Luiz, 23/12/2026).
- **Q**: onde fica a escolha das stacks geridas? → **A**: no banco ("guarde
  isso no banco"), tabela `managed_stacks` do `service.db`.
- **Q**: a geração de YAML da 0088 continua? → **A**: sai do produto
  ("não por adivinhação"), DEC-002.
- **Q**: a ordem das specs seguintes? → **A**: esta entra como 0089, pedida
  agora; logo depois vem o programa do Proxmox, QEMU, Swarm e WSL (Luiz,
  23/12/2026: "Proxmox logo após a 0089"), e em seguida o histórico de
  logs, os recursos avulsos do Swarm e o ReviOS (DEC-005).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Migração `0006_managed_stacks` no `service.db` com a tabela
  `managed_stacks`.
- Commands `docker stack candidates [<nome>]`, `docker stack adopt <nome>
  --file <caminho>`, `docker stack release <nome>` e `docker stack graph
  <nome>`; `docker stacks`, `show`, `save`, `deploy` e `remove` passam a
  usar o arquivo registrado.
- Busca de arquivos fonte nas pastas da configuração
  `docker.stackSearchPaths`, ordenada pela semelhança com os serviços.
- Edição no lugar do arquivo fonte, com validação na pasta do arquivo, trava
  por sha256 e até 10 versões anteriores em
  `~/.setupvibe/stacks/<nome>/versions/`.
- Mapa da stack: serviços, redes, volumes, segredos, configs e portas, com
  as ligações e a diferença entre arquivo e Swarm.
- Retirada de `docker stack export`, da tool `docker_stack_export`, da rota
  `/stacks/:name/export` e do botão "Gerar YAML a partir dos serviços".
- Web: tela "Selecionar stacks do servidor" e tela "Mapa da stack"; detalhe
  e editor passam a mostrar o arquivo fonte.
- TUI: painel Mapa no detalhe da stack e tela de seleção de stacks.
- Quatro tools novas no MCP, por stdio e por HTTP.
- Manuais pt-BR e en, OpenAPI e capturas.

#### Fora de escopo

- Histórico guardado de logs (spec própria, depois do programa do Proxmox).
- Gestão avulsa de nós, redes, volumes, segredos e configs (spec própria, depois do programa do Proxmox).
- Editar arquivos referenciados pelo YAML (`env_file`, arquivos de config).
- Mover ou renomear o arquivo fonte pelo SetupVibe.
- Stacks com mais de um arquivo `-c` no deploy.

#### Atores

- **Operador**: pessoa com conta no serviço web ou na TUI; escolhe as
  stacks, aponta o arquivo, vê o mapa, edita e faz deploy.
- **Agente**: cliente do MCP; lê candidatos e mapa e executa adoção,
  liberação, gravação e deploy com `confirm: true`.

### 4. Princípios e restrições do projeto

- **PR-001**: paridade TUI, web, CLI e MCP pelo mesmo command registrado.
- **PR-002**: o arquivo fonte é a única origem de edição e deploy; nada é
  reconstruído a partir do Swarm.
- **PR-003**: o arquivo só é gravado depois de `docker stack config` aceitar o
  conteúdo novo e de o sha256 lido bater com o atual.
- **PR-004**: o conteúdo do arquivo pode ter senhas: as versões são gravadas
  com `0600` em pasta `0700`, e o arquivo fonte mantém a permissão que tinha.
- **PR-005**: nesta máquina, nenhum teste nem conferência faz `docker stack
  deploy` ou `docker stack rm` real nas stacks `n8n-v3`, `postgres` e `redis`.

### 5. Histórias de usuário

#### US-001 — Selecionar as stacks do servidor (P1)

Como operador, quero ver as stacks em execução, escolher quais o SetupVibe
gere e apontar o arquivo fonte de cada uma, para que a escolha fique gravada.

**Por que P1**: pedido explícito do Luiz e condição para editar.
**Teste independente**: adotar `redis` com
`~/stacks-internos/redis/redis.yaml` e ver a linha em `managed_stacks`.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, NFR-003

#### US-002 — Editar e fazer deploy pelo arquivo fonte (P1)

Como operador, quero editar o arquivo fonte da stack e fazer deploy a partir
dele, sem YAML reconstruído, para manter comentários e configuração reais.

**Por que P1**: troca a reconstrução recusada pelo arquivo verdadeiro.
**Teste independente**: editar a stack adotada e ver o arquivo fonte mudado
no lugar, com a versão anterior guardada.
**Requisitos**: FR-005, FR-006, FR-007, NFR-001, NFR-002

#### US-003 — Ver a stack visualmente (P1)

Como operador, quero um mapa da stack com serviços, redes, volumes, segredos,
configs e portas ligados, e o que difere entre o arquivo e o Swarm.

**Por que P1**: "precisamos ver visualmente a stack".
**Teste independente**: abrir o mapa de `n8n-v3` e ver os quatro serviços
ligados à rede e aos volumes declarados.
**Requisitos**: FR-008, FR-009

#### US-004 — Tudo isso no MCP (P1)

Como agente, quero candidatos, adoção, liberação e mapa como tools do MCP.

**Por que P1**: regra de paridade com o MCP de 22/12/2026.
**Teste independente**: `tools/list` traz `docker_stack_candidates`,
`docker_stack_adopt`, `docker_stack_release` e `docker_stack_graph`, e não
traz `docker_stack_export`.
**Requisitos**: FR-010, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Stacks em execução e geridas

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-001
Feature: Lista de stacks com o arquivo fonte

  Scenario: stacks geridas e não geridas
    Given as stacks "n8n-v3" e "redis" no Swarm
    And "redis" registrada em managed_stacks com "/srv/redis/redis.yaml"
    When o operador abre a coleção Stacks ou roda "docker stacks"
    Then "redis" aparece com a fonte "/srv/redis/redis.yaml"
    And "n8n-v3" aparece como "sem arquivo fonte", só leitura
```

#### AC-002 — Sugestões de arquivo fonte

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-002
Feature: Busca de arquivos fonte

  Scenario: o arquivo mais parecido vem primeiro
    Given a stack "redis" com o serviço "redis_redis" e a imagem "redis:7"
    And nas pastas de busca os arquivos "a/redis.yaml" com o serviço "redis" e "redis:7" e "b/outro.yaml" com o serviço "cache"
    When o operador pede os candidatos de "redis"
    Then "a/redis.yaml" vem primeiro com os serviços em comum e as imagens iguais
    And arquivos acima de 512 KiB ou que não são YAML ficam de fora
```

#### AC-003 — Adotar com comparação

**Cobre**: US-001, FR-003, FR-004, NFR-001, FR-002

```gherkin
@US-001 @FR-003 @FR-004 @NFR-001 @FR-002 @AC-003
Feature: Adotar uma stack

  Scenario: arquivo que bate com os serviços
    Given a stack "redis" em execução e o arquivo "a/redis.yaml"
    When o operador adota "redis" com "a/redis.yaml" e confirma
    Then a linha de "redis" é gravada em managed_stacks com o caminho absoluto e o sha256
    And o plano mostra os serviços em comum, os que só existem no arquivo e os que só existem no Swarm
```

#### AC-004 — Adoção recusada

**Cobre**: US-001, FR-003, NFR-003

```gherkin
@US-001 @FR-003 @NFR-003 @AC-004
Feature: Adoção recusada

  Scenario: arquivo sem nenhum serviço da stack
    Given a stack "redis" em execução
    When o operador tenta adotar "redis" com um arquivo cujo único serviço é "cache"
    Then a adoção é recusada com a lista dos serviços esperados
    And managed_stacks não muda
    And um caminho que não existe ou não é legível também é recusado
```

#### AC-005 — Deixar de gerir

**Cobre**: US-001, FR-004

```gherkin
@US-001 @FR-004 @AC-005
Feature: Liberar a stack

  Scenario: liberar não toca no arquivo nem no Swarm
    Given "redis" adotada
    When o operador libera "redis" e confirma
    Then a linha some de managed_stacks
    And o arquivo fonte e os serviços continuam iguais
```

#### AC-006 — Editar no lugar

**Cobre**: US-002, FR-005, FR-006, NFR-002

```gherkin
@US-002 @FR-005 @FR-006 @NFR-002 @AC-006
Feature: Gravar o arquivo fonte

  Scenario: gravação válida
    Given "redis" adotada com o arquivo "/srv/redis/redis.yaml" lido com o sha256 "S1"
    When o operador grava um YAML válido com a base "S1"
    Then o arquivo fonte recebe o texto exato enviado, com a permissão que tinha
    And o conteúdo anterior vai para "~/.setupvibe/stacks/redis/versions/" com 0600
    And managed_stacks guarda o sha256 novo
```

#### AC-007 — Trava contra mudança por fora

**Cobre**: US-002, FR-006, NFR-002

```gherkin
@US-002 @FR-006 @NFR-002 @AC-007
Feature: Arquivo mudado por fora

  Scenario: sha256 diferente
    Given "redis" adotada e lida com o sha256 "S1"
    And o arquivo mudado por outra pessoa para o sha256 "S2"
    When o operador grava com a base "S1"
    Then a gravação é recusada com o erro de conflito e o sha256 atual
    And o arquivo continua com o conteúdo "S2"
```

#### AC-008 — Validação na pasta do arquivo

**Cobre**: US-002, FR-005, FR-007

```gherkin
@US-002 @FR-005 @FR-007 @AC-008
Feature: Caminhos relativos

  Scenario: env_file relativo
    Given o arquivo fonte "/srv/app/stack.yml" com "env_file: ./app.env"
    When o operador valida, grava ou faz deploy
    Then "docker stack config" e "docker stack deploy" rodam com a pasta "/srv/app" como pasta de trabalho
    And um YAML que o "docker stack config" recusa não é gravado
```

#### AC-009 — Deploy pelo arquivo fonte

**Cobre**: US-002, FR-007, NFR-001, FR-001, FR-005

```gherkin
@US-002 @FR-007 @NFR-001 @FR-001 @FR-005 @AC-009
Feature: Deploy

  Scenario: deploy registra o arquivo enviado
    Given "redis" adotada
    When o operador faz o deploy e confirma
    Then o arquivo é validado na pasta dele antes do envio
    And o CLI recebe "-c /srv/redis/redis.yaml redis"
    And managed_stacks guarda a data e o sha256 do deploy
    And o detalhe mostra "arquivo mudou desde o último deploy" quando o sha256 atual difere
```

#### AC-010 — Sem reconstrução

**Cobre**: US-002, FR-006, FR-010, NFR-002, US-004, FR-007

```gherkin
@US-002 @FR-006 @FR-010 @NFR-002 @US-004 @FR-007 @AC-010
Feature: Geração de YAML retirada

  Scenario: stack sem arquivo fonte
    Given a stack "n8n-v3" sem linha em managed_stacks
    When o operador abre o editor, roda "docker stack save" ou "docker stack deploy" para ela
    Then o pedido é recusado com a orientação de selecionar o arquivo fonte
    And "docker stack export", a rota "/export" e a tool "docker_stack_export" não existem mais
```

#### AC-011 — Mapa da stack

**Cobre**: US-003, FR-008, FR-009

```gherkin
@US-003 @FR-008 @FR-009 @AC-011
Feature: Mapa

  Scenario: serviços e recursos ligados
    Given "redis" adotada com o serviço "redis", a rede externa "network_swarm_public", o volume "redis_data" e a porta 6379
    When o operador abre o mapa de "redis"
    Then aparece o nó do serviço com 1/1 réplicas e o estado
    And as arestas para a rede, o volume e a porta publicada
    And a rede e o volume aparecem marcados como externos
```

#### AC-012 — Diferença entre arquivo e Swarm

**Cobre**: US-003, FR-009

```gherkin
@US-003 @FR-009 @AC-012
Feature: Diferenças no mapa

  Scenario: serviço só no arquivo e só no Swarm
    Given o arquivo fonte com os serviços "web" e "worker"
    And o Swarm com os serviços "app_web" e "app_cron"
    When o operador abre o mapa de "app"
    Then "worker" aparece como "no arquivo, não está rodando"
    And "cron" aparece como "rodando, fora do arquivo"
    And "web" com imagem diferente aparece com a imagem do arquivo e a do Swarm
```

#### AC-013 — Mapa de stack sem arquivo

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-013
Feature: Mapa só do Swarm

  Scenario: stack não gerida
    Given "n8n-v3" sem arquivo fonte
    When o operador abre o mapa
    Then o mapa é montado só com os serviços, redes, volumes, segredos e configs do Swarm
    And mostra o aviso "sem arquivo fonte" com o acesso à seleção
```

#### AC-014 — Tools no MCP

**Cobre**: US-004, FR-010, FR-003

```gherkin
@US-004 @FR-010 @FR-003 @AC-014
Feature: MCP

  Scenario: tools novas e retirada
    When um agente lista as tools por stdio e por HTTP
    Then aparecem "docker_stack_candidates", "docker_stack_adopt", "docker_stack_release" e "docker_stack_graph"
    And "docker_stack_adopt" e "docker_stack_release" têm dry_run verdadeiro por padrão e exigem "confirm": true
    And "docker_stack_save" aceita "base_sha256"
```

#### AC-015 — Mesmo resultado em todas as superfícies

**Cobre**: US-004, NFR-003, FR-001, FR-008, FR-002, FR-003, FR-009, FR-010

```gherkin
@US-004 @NFR-003 @FR-001 @FR-008 @FR-002 @FR-003 @FR-009 @FR-010 @AC-015
Feature: Paridade

  Scenario: lista, candidatos, adoção e mapa
    Given o mesmo estado do Swarm e do banco
    When a lista, os candidatos e o mapa são pedidos pela CLI, pela API e pelo MCP
    Then os três devolvem os mesmos dados, inclusive a nota dos candidatos e as diferenças do mapa
    And a adoção pela operação, pela CLI e pelo MCP grava a mesma linha
    And o teste de paridade falha se uma operação nova faltar numa superfície
```

#### AC-016 — Stacks já criadas pelo SetupVibe

**Cobre**: US-001, FR-004, NFR-001

```gherkin
@US-001 @FR-004 @NFR-001 @AC-016
Feature: Migração das stacks da 0088

  Scenario: arquivos em ~/.setupvibe/stacks
    Given "~/.setupvibe/stacks/demo/stack.yml" e "~/.setupvibe/portainer/stack.yml" sem linha no banco
    When o banco é aberto pela primeira vez com a migração 0006
    Then "demo" e "portainer" passam a constar em managed_stacks com esses arquivos
    And uma stack nova criada pela web vai para "~/.setupvibe/stacks/<nome>/stack.yml" e é registrada
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `docker stacks` e `docker stack show` devem ler
  `managed_stacks` e mostrar, para cada stack, a fonte (caminho absoluto ou
  `sem arquivo fonte`), o sha256, a data da adoção, a data e o sha256 do
  último deploy e o aviso de arquivo mudado desde o deploy.
- **FR-002**: `docker stack candidates [<nome>]` deve varrer as pastas de
  `docker.stackSearchPaths` (padrão: `~/stacks*`, `~/stacks-internos`,
  `/opt/stacks`, `/srv` e `~`, até 3 níveis, ignorando `node_modules`, `.git`
  e pastas ocultas), ler os `*.yml` e `*.yaml` de até 512 KiB com
  `services:`, e ordenar para cada stack não gerida pela nota: serviços em
  comum (nome sem o prefixo `<stack>_`) e imagens iguais sem o digest; até 5
  candidatos por stack, com o caminho, a nota, os serviços em comum e os que
  faltam.
- **FR-003**: `docker stack adopt <nome> --file <caminho>` deve recusar
  caminho inexistente, ilegível, acima de 512 KiB, sem `services:` ou sem
  nenhum serviço em comum com a stack em execução (exceto stack sem serviços
  em execução), mostrar no plano a comparação e, confirmado, gravar a linha
  com o caminho absoluto resolvido (sem link simbólico) e o sha256.
- **FR-004**: `docker stack release <nome>` deve apagar a linha de
  `managed_stacks` sem tocar no arquivo nem no Swarm; a migração 0006 deve
  registrar as pastas existentes em `~/.setupvibe/stacks/` e o arquivo do
  Portainer, e `docker stack save` de uma stack nova deve criar o arquivo em
  `~/.setupvibe/stacks/<nome>/stack.yml` e registrá-lo.
- **FR-005**: validar o YAML deve rodar `docker stack config -c -` com o
  conteúdo pela entrada padrão e a pasta do arquivo fonte como pasta de
  trabalho.
- **FR-006**: `docker stack save <nome>` de stack gerida deve exigir
  `--base-sha256`, recusar com conflito quando o sha256 atual difere, copiar
  o conteúdo atual para `~/.setupvibe/stacks/<nome>/versions/` (até 10) e
  gravar o texto enviado no lugar, por arquivo temporário na mesma pasta e
  troca atômica, mantendo modo e dono; stack não gerida é recusada.
- **FR-007**: `docker stack deploy <nome>` deve usar o arquivo fonte
  registrado como `-c`, com a pasta dele como pasta de trabalho, e gravar
  `deployed_at` e `deployed_sha256`; stack não gerida é recusada.
- **FR-008**: `docker stack graph <nome>` deve devolver o mapa: nós de
  serviço (nome, imagem, modo, réplicas em execução e desejadas, estado,
  portas publicadas), de rede, volume, segredo e config (com `external`), e
  arestas serviço→recurso e serviço→porta, a partir do arquivo fonte quando
  houver e do Swarm sempre.
- **FR-009**: o mapa deve marcar cada serviço como `ok`, `so-no-arquivo`,
  `so-no-swarm` ou `diferente` (imagem ou réplicas desejadas diferentes),
  com os dois valores no caso `diferente`.
- **FR-010**: o MCP deve oferecer `docker_stack_candidates`,
  `docker_stack_adopt`, `docker_stack_release` e `docker_stack_graph`, por
  stdio e por HTTP; `docker_stack_save` ganha `base_sha256`; o command
  `docker stack export`, a rota `/stacks/:name/export` e a tool
  `docker_stack_export` são retirados.

#### Não funcionais

- **NFR-001**: adoção, liberação, gravação e deploy passam por plano,
  confirmação, progresso e resultado, e gravam o log da operação.
  **Verificação**: testes dos commands e da rota de operações.
- **NFR-002**: nenhum caminho de código produz YAML a partir dos serviços em
  execução, e o arquivo fonte nunca é gravado com sha256 base diferente.
  **Verificação**: teste que procura `exportStackYaml` e testes de conflito.
- **NFR-003**: o teste de paridade cobre as operações novas nas quatro
  superfícies, e a busca termina em até 5 s num disco com 10 mil arquivos.
  **Verificação**: teste automatizado com pasta temporária.

#### Erros e casos-limite

- Arquivo fonte apagado ou movido depois da adoção → lista e detalhe mostram
  `arquivo fonte não encontrado`; editar e deploy são recusados até nova
  adoção ou liberação.
- Arquivo sem permissão de escrita → gravar é recusado com o caminho; a
  leitura e o mapa continuam.
- Duas stacks adotadas com o mesmo arquivo → a segunda é recusada.
- Stack adotada sem serviços em execução → aparece parada, com o mapa só do
  arquivo.
- YAML com âncoras e `x-` → o mapa ignora as chaves `x-`; a gravação mantém o
  texto.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| N/A | N/A | Projeto Bun sem especialista instalado | N/A |

#### Contexto existente

- `shared/docker/stacks.ts` (0088): lista, detalhe, validação, gravação,
  versões, deploy e remoção; `exportStackYaml` e `RECONSTRUCTED_WARNING` saem.
- `shared/service/db.ts` e `migrations/service/index.ts`: migração 0006.
- `shared/commands/docker.ts`, `shared/parity.ts`, `shared/mcp/tools.ts`,
  `shared/service/api/routes/docker.ts`, `shared/service/api/openapi.ts`.
- `shared/tui/docker-stacks.ts`, `web/src/modules/docker/`.

#### Abordagem

1. Novo `shared/docker/stack-sources.ts`: repositório de `managed_stacks`
   (ler, adotar, liberar, gravar sha256 e deploy), busca de candidatos e
   comparação arquivo × serviços. `stacks.ts` passa a perguntar a fonte a
   esse módulo em vez de `stackPaths()` fixo.
2. Novo `shared/docker/stack-graph.ts`: monta o mapa a partir do YAML lido
   com `Bun.YAML.parse` e das listas da Engine API.
3. O runner do CLI ganha `cwd` e entrada padrão.
4. Commands, rotas, operações de paridade e tools em cima disso.
5. Web: `StackSourcesPage.tsx` (seleção) e `StackMapPage.tsx` (mapa em SVG
   com camadas: portas à esquerda, serviços no centro, redes, volumes,
   segredos e configs à direita, sem biblioteca nova); detalhe e editor
   mostram a fonte e mandam `base_sha256`.
6. TUI: painel Mapa no detalhe (caixas e ligações em texto) e tela de
   seleção com lista de seleção múltipla e candidatos.

#### Arquivos afetados

```text
migrations/service/0006_managed_stacks.ts
migrations/service/index.ts
shared/docker/stack-sources.ts
shared/docker/stack-graph.ts
shared/docker/stacks.ts
shared/commands/docker.ts
shared/parity.ts
shared/mcp/tools.ts
shared/service/api/routes/docker.ts
shared/service/api/openapi.ts
shared/config/ (docker.stackSearchPaths)
shared/tui/docker-stacks.ts
shared/tui/docker-stack-map.ts
web/src/modules/docker/StackSourcesPage.tsx
web/src/modules/docker/StackMapPage.tsx
web/src/modules/docker/StacksPage.tsx
web/src/modules/docker/StackEditorPage.tsx
web/src/app/App.tsx
web/src/lib/api.ts
web/src/lib/types.ts
shared/tests/docker-stack-sources.test.ts
shared/tests/docker-stack-graph.test.ts
shared/tests/docker-stacks.test.ts
shared/tests/docker-stacks-api.test.ts
shared/tests/docker-mcp-parity.test.ts
web/tests/modules/docker-stack-map.test.tsx
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| ManagedStack (tabela `managed_stacks`) | `name` TEXT PK, padrão do nome de stack | `source_path` TEXT NOT NULL UNIQUE (absoluto, real), `source_sha256` TEXT, `adopted_at` TEXT ISO, `updated_at` TEXT ISO, `deployed_at` TEXT NULL, `deployed_sha256` TEXT NULL, `origin` TEXT (`adopted`, `setupvibe`, `portainer`) | uma por stack; aponta um arquivo fonte |
| StackVersion (arquivo) | `~/.setupvibe/stacks/<nome>/versions/<AAAAMMDD-HHMMSS>.yml` | conteúdo anterior, `0600`, até 10 | pertence a uma ManagedStack |
| StackGraph (derivado) | nome da stack | nós e arestas calculados, sem persistência | lê ManagedStack e o Swarm |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Stack | não gerida | adoção confirmada | gerida | arquivo existe e tem serviço em comum |
| Stack | gerida | gravação com sha256 base igual | gerida, arquivo novo | versão anterior guardada |
| Stack | gerida | liberação confirmada | não gerida | arquivo e Swarm intactos |
| Stack | gerida | arquivo some do disco | gerida, fonte ausente | edição e deploy recusados |

#### Migração e retenção

- `[MIGRATION]` `0006_managed_stacks`: cria a tabela e o índice único em
  `source_path`; o registro das stacks de `~/.setupvibe/stacks/` e do
  Portainer acontece na primeira leitura, em código, para não depender do
  disco dentro da transação da migração.
- Versões: até 10 por stack, a mais antiga sai.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Tela "Selecionar stacks do servidor" e
  tela "Mapa da stack" na web; tela de seleção e painel Mapa na TUI.

#### Stack e convenções de interface

- Web React com Tailwind embutida (`web/`), componentes próprios de
  `web/src/components/` (PageHeader, DataGrid, Switch, OperationDialog,
  estados), formulário em página própria, sem modal, Switch no lugar de
  checkbox, largura fluida.
- TUI OpenTUI pelo Termfy no padrão de `TUI.md`.

#### Telas e responsabilidades

- **Selecionar stacks do servidor** (`/docker/stacks/fontes`, nova): lista
  das stacks do Swarm e das geridas, com o Switch Gerir, os candidatos a
  arquivo fonte e a comparação com os serviços; salva a seleção no banco.
- **Mapa da stack** (`/docker/stacks/:name/mapa`, nova): diagrama em SVG da
  stack com portas, serviços e recursos ligados, a legenda, o painel do
  serviço e a tabela de diferenças entre arquivo e Swarm.
- **Detalhe da stack** (`/docker/stacks/:name`, já existe): ganha as abas
  Serviços, Mapa e Arquivo fonte, o caminho e o sha256 curto da fonte, o
  aviso de arquivo mudado desde o deploy e, sem fonte, o botão Selecionar
  arquivo fonte no lugar de Gerar YAML.
- **Editor de stack** (já existe): edita o arquivo fonte, envia
  `base_sha256` e trata o conflito.
- **TUI**: tecla `f` na coleção Stacks abre Selecionar stacks; tecla `m` no
  detalhe alterna o painel Mapa.

#### Fluxo de informação e navegação

- Web: Docker → Stacks → Selecionar stacks do servidor → ligar Gerir →
  escolher o candidato ou digitar o caminho → Salvar seleção → plano →
  confirmar → progresso por linha → resultado → volta à coleção.
- Web: Docker → Stacks → linha → detalhe → aba Mapa → serviço → painel →
  Logs. Breadcrumb `SetupVibe › Docker › Stacks › <nome> › Mapa` e
  `SetupVibe › Docker › Stacks › Selecionar`.
- TUI: tela Docker → coleção Stacks → `f` → lista → espaço marca → Enter
  abre candidatos → `s` salva com plano; detalhe → `m` mostra o mapa.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Docker — **Destino**:
  `/docker` (sem mudança); a coleção Stacks ganha o botão Selecionar stacks
  do servidor, com link direto `/docker/stacks/fontes`.
- **Menu**: Home da TUI — **Rótulo**: Docker — **Destino**: tela Docker
  (sem mudança).

#### Formulários e ações

- Seleção: por linha, Switch Gerir; candidatos em lista de rádio com a nota,
  os serviços em comum e os que faltam; campo Outro caminho (absoluto, ajuda
  com o formato, validado ao sair do campo pela comparação). Ação principal
  Salvar seleção, secundária Buscar de novo; desligar Gerir numa stack
  gerida marca a liberação.
- Mapa: botões Aproximar, Afastar e Ajustar; clique ou Enter num serviço
  abre o painel com tarefas e o link Ver logs.
- Editor: Salvar envia `base_sha256`; no conflito, o aviso oferece Recarregar
  o arquivo e Copiar o meu texto.

#### Composição e disposição

- Seleção: `PageHeader` com título e ações; DataGrid em largura total; linha
  expandida com os candidatos em duas colunas em telas largas e em uma
  coluna em telas estreitas; barra fixa no rodapé com a contagem de mudanças
  e Salvar seleção.
- Mapa: `PageHeader` da stack e as abas; o SVG ocupa a largura e até 70% da
  altura; painel do serviço à direita em telas largas e abaixo em estreitas;
  tabela de diferenças abaixo do mapa.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Selecionar stacks | `StackSourcesPage` | Lista, Switch, candidatos e plano | `web/src/modules/docker/StackSourcesPage.tsx` | `PageHeader`, `DataGrid`, `Switch`, `OperationDialog` | próprio | reuso |
| Mapa da stack | `StackMapPage` | Abas, mapa, painel e diferenças | `web/src/modules/docker/StackMapPage.tsx` | `PageHeader`, `DataGrid` | próprio | reuso |
| Mapa da stack | `StackGraph` | SVG em camadas com nós e arestas, zoom e foco | `web/src/components/data/stack-graph.tsx` | componente novo | próprio | novo: nenhum bloco atual desenha grafos |
| Editor de stack | `StackEditorPage` | Fonte, base_sha256 e conflito | `web/src/modules/docker/StackEditorPage.tsx` | `CodeEditor` | próprio | extensão |

- A web do SetupVibe usa as primitives próprias de `web/src/components/ui`
  no papel do shadcn/ui; o bloco novo entra em `INTERFACE.md`.

#### Estados e acessibilidade

- Seleção: carregando, buscando arquivos (com o resultado parcial avisado
  após 5 s), vazio, sem candidatos (só o campo Outro caminho), erro, sem
  permissão, fonte ausente.
- Mapa: carregando, sem fonte (aviso e link para a seleção), Swarm inativo,
  erro, stack parada.
- Nós do mapa com `role="button"`, `aria-label` com nome, réplicas e estado,
  foco visível e percorrido por Tab; a tabela de diferenças repete a
  informação em texto para leitor de tela; o estado nunca depende só da cor.
- Breadcrumb com a tela atual em `aria-current="page"`.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID (nome da stack) na tela Selecionar stacks — Tarefa: T024
- **consultar**: a linha inteira é link por mouse e teclado e abre o detalhe da stack com a aba Mapa — Tarefa: T027
- **criar**: formulário de criação na própria linha (Switch Gerir, candidato ou caminho) grava a adoção — Tarefa: T025
- **editar**: ação Editar na linha abre o controle de edição para trocar o arquivo escolhido de uma stack gerida, que refaz a adoção — Tarefa: T025
- **apagar**: ação de exclusão Deixar de gerir, independente, com confirmação de que o arquivo e o Swarm ficam intactos — Tarefa: T026

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web e nos tamanhos de
  referência da TUI, com os quadros versionados regerados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

| ID | Método e rota | Corpo ou resposta |
| --- | --- | --- |
| API-001 | `GET /api/v1/docker/stacks` | lista com `source` (`path`, `sha256`, `origin`, `missing`, `deployedAt`, `deployedSha256`, `drift`) |
| API-002 | `GET /api/v1/docker/stacks/candidates?name=` | `{ stacks: [{ name, candidates: [{ path, score, common, missing, imageMatches }] }] }` |
| API-003 | `GET /api/v1/docker/stacks/:name/graph` | `{ nodes, edges, diff, source }` |
| API-004 | `GET /api/v1/docker/stacks/:name/source` | `{ path, yaml, sha256 }` |
| API-005 | `PUT /api/v1/docker/stacks/:name/file` | `{ yaml, baseSha256, dryRun }`; 409 com `currentSha256` no conflito |
| API-006 | `POST /api/v1/operations` | `adopt stack`, `release stack`, `deploy stack` com `--yes` |

- Retirada: `GET /api/v1/docker/stacks/:name/export`.

#### Eventos e outros contratos

- Novas: `docker_stack_candidates`, `docker_stack_adopt`,
  `docker_stack_release`, `docker_stack_graph`.
- Mudada: `docker_stack_save` com `base_sha256`; `docker_stack_show`
  devolve a fonte.
- Retirada: `docker_stack_export`.

#### Configuração

- `docker.stackSearchPaths`: lista de pastas da busca; documentada nos
  manuais.

### 11. Estratégia TDD

Testes sem Docker real nem pasta do usuário: socket falso da Engine API, CLI
`docker` falso que registra argv, pasta de trabalho e entrada padrão, banco em
arquivo temporário e pastas temporárias para fontes e versões. Novos:
`docker-stack-sources`, `docker-stack-graph` e
`web/tests/modules/docker-stack-map`; atualizados: `docker-stacks`,
`docker-stacks-api`, `docker-mcp-parity`. RED antes do código, cada caso com
o marcador `SPECSFY:`.

#### Evidência RED-GREEN-REFACTOR

- RED: o lote 1 observou falha nos 5 arquivos de teste antes do código (relatorio-lote-1.md).
- GREEN: 55 testes de servidor e MCP e 163 de interface passando na conferência do orquestrador; validate completo verde.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-015 | Unidade | `shared/tests/docker-stack-sources.test.ts` | Passed |
| FR-002 | AC-002 | Unidade | `shared/tests/docker-stack-sources.test.ts` | Passed |
| FR-003 | AC-003, AC-004 | Unidade | `shared/tests/docker-stack-sources.test.ts` | Passed |
| FR-004 | AC-005, AC-016 | Unidade | `shared/tests/docker-stack-sources.test.ts` | Passed |
| FR-005 | AC-006, AC-008 | Unidade | `shared/tests/docker-stacks.test.ts` | Passed |
| FR-006 | AC-006, AC-007, AC-010 | Unidade | `shared/tests/docker-stacks.test.ts` | Passed |
| FR-007 | AC-008, AC-009 | Unidade | `shared/tests/docker-stacks.test.ts` | Passed |
| FR-008 | AC-011, AC-013, AC-015 | Unidade | `shared/tests/docker-stack-graph.test.ts` | Passed |
| FR-009 | AC-011, AC-012 | Unidade | `shared/tests/docker-stack-graph.test.ts` | Passed |
| FR-010 | AC-010, AC-014 | Integração | `shared/tests/docker-mcp-parity.test.ts` | Passed |
| NFR-001 | AC-003, AC-009, AC-016 | Integração | `shared/tests/docker-stacks-api.test.ts` | Passed |
| NFR-002 | AC-006, AC-007, AC-010 | Regressão | `shared/tests/docker-stacks.test.ts` | Passed |
| NFR-003 | AC-001, AC-004, AC-015 | Regressão | `shared/tests/docker-mcp-parity.test.ts` | Passed |

### 13. Validações

```bash
(cd setupvibe && timeout 300 bun test shared/tests/docker-stack-sources.test.ts shared/tests/docker-stack-graph.test.ts shared/tests/docker-stacks.test.ts shared/tests/docker-stacks-api.test.ts shared/tests/docker-mcp-parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run validate < /dev/null)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Passed: pedido do Luiz de 23/12/2026 (mapa visual, seleção gravada no banco, edição pelo arquivo fonte) coberto por 4 US, 10 FR, 3 NFR e 16 AC; specsfy gate spec sem erros.

#### Gate do Ato II — Plano

Passed: plano técnico, migração 0006, 16 tarefas TDD (uma por cenário), 13 de código, documentação e regressão revisados em 23/12/2026.

#### Gate do Ato III — Entrega

Passed: os 16 cenários com testes RED observados e GREEN; bun run validate com 2061 testes passando, 0 falhas e o binário gerado; docs:coverage em 100%; capturas regeneradas; revisão visual do mapa no Storybook em 1440 e 390 px, com a correção do corte vertical e das cores fora dos tokens (23/12/2026).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (stacks geridas e não geridas) em `shared/tests/docker-stack-sources.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-sources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (sugestões de arquivo fonte) em `shared/tests/docker-stack-sources.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-sources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (adotar com comparação) em `shared/tests/docker-stack-sources.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-sources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (adoção recusada) em `shared/tests/docker-stack-sources.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-sources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (deixar de gerir) em `shared/tests/docker-stack-sources.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-sources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (editar no lugar) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-005, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (trava contra mudança por fora) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (validação na pasta do arquivo) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-005, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (deploy pelo arquivo fonte) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-001, FR-005, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (sem reconstrução) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, US-004, FR-006, FR-007, FR-010, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-003] Escrever o teste RED de AC-011 (mapa da stack) em `shared/tests/docker-stack-graph.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-003, FR-008, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-graph.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (diferença entre arquivo e swarm) em `shared/tests/docker-stack-graph.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-graph.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (mapa de stack sem arquivo) em `shared/tests/docker-stack-graph.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-graph.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-004] Escrever o teste RED de AC-014 (tools no mcp) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-004, FR-003, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-004] Escrever o teste RED de AC-015 (mesmo resultado em todas as superfícies) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-004, NFR-003, FR-001, FR-002, FR-003, FR-008, FR-009, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-001] Escrever o teste RED de AC-016 (stacks já criadas pelo setupvibe) em `shared/tests/docker-stack-sources.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-001, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-sources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Servidor, CLI e MCP

- [x] T017 [CODE] [US-001] [MIGRATION] Criar a migração `migrations/service/0006_managed_stacks.ts` e registrá-la em `migrations/service/index.ts`, aplicando no banco de teste com a consulta de estado — Refs: US-001, FR-004, AC-016 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-sources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [CODE] [US-001] Implementar o repositório de stacks geridas, a busca de candidatos e a comparação em `shared/docker/stack-sources.ts` — Refs: US-001, FR-001, FR-002, FR-003, FR-004, NFR-003, AC-001, AC-002, AC-003, AC-004, AC-005, AC-016 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-sources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [CODE] [US-002] Implementar a edição no lugar com trava por sha256, versões, validação e deploy na pasta do arquivo e retirar a geração de YAML em `shared/docker/stacks.ts` — Refs: US-002, FR-005, FR-006, FR-007, NFR-002, AC-006, AC-007, AC-008, AC-009, AC-010 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [CODE] [US-003] Implementar o mapa da stack e as diferenças em `shared/docker/stack-graph.ts` — Refs: US-003, FR-008, FR-009, AC-011, AC-012, AC-013 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stack-graph.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [CODE] [US-001] Implementar os commands `stack candidates|adopt|release|graph`, o `--base-sha256` e retirar `stack export` em `shared/commands/docker.ts` — Refs: US-001, US-002, US-003, FR-001, FR-003, FR-004, FR-006, FR-008, FR-010, NFR-001, AC-003, AC-005, AC-010 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [CODE] [US-001] Implementar as rotas, a OpenAPI e as operações de paridade em `shared/service/api/routes/docker.ts` — Refs: US-001, FR-001, FR-002, FR-008, NFR-001, AC-001, AC-003, AC-009 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [CODE] [US-004] Implementar as quatro tools novas, `base_sha256` e retirar `docker_stack_export` em `shared/mcp/tools.ts` — Refs: US-004, FR-010, NFR-003, AC-014, AC-015 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 3 — Interface

- [x] T024 [CODE] [US-001] Implementar a listagem com DataGrid de largura total e coluna ID da tela Selecionar stacks em `web/src/modules/docker/StackSourcesPage.tsx` — Refs: US-001, FR-001, FR-002, AC-001, AC-002 — Depends: T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [CODE] [US-001] Implementar o formulário de criação com Switch Gerir, candidatos e caminho, e o controle de edição da adoção em `web/src/modules/docker/StackSourcesPage.tsx` — Refs: US-001, FR-003, AC-003, AC-004 — Depends: T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [CODE] [US-001] Implementar a ação de exclusão Deixar de gerir com confirmação em `web/src/modules/docker/StackSourcesPage.tsx` — Refs: US-001, FR-004, AC-005 — Depends: T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [CODE] [US-003] Implementar o acesso ao detalhe pela linha e a tela Mapa da stack em SVG em `web/src/modules/docker/StackMapPage.tsx` — Refs: US-003, FR-008, FR-009, AC-011, AC-012, AC-013 — Depends: T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T028 [CODE] [US-002] Implementar a fonte no detalhe e o editor com base_sha256 e conflito em `web/src/modules/docker/StackEditorPage.tsx` — Refs: US-002, FR-001, FR-006, FR-007, AC-006, AC-007, AC-009, AC-010 — Depends: T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T029 [CODE] [US-003] Implementar a tela de seleção e o painel Mapa na TUI em `shared/tui/docker-stack-map.ts` — Refs: US-001, US-003, FR-002, FR-003, FR-008, FR-009, AC-002, AC-003, AC-011, AC-012 — Depends: T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 4 — Documentação e validação

- [x] T030 [DOCS] [US-004] Atualizar os manuais pt-BR e en, a OpenAPI e as capturas em `docs/` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010 — Depends: T024, T025, T026, T027, T028, T029
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Regerar as capturas com `bun run screenshots` e conferir os quadros da TUI e da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T031 [TEST] [US-004] Rodar `bun run validate`, `docs:coverage` e `screenshots` pelo orquestrador em `shared/tests/docker-mcp-parity.test.ts` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003 — Depends: T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o agy `gemini-4-neon-medium`:

1. Lote 1 (banco, servidor, CLI e MCP): T001 a T023.
2. Lote 2 (interface da web e da TUI): T024 a T029.
3. Lote 3 (documentação e capturas): T030.

T031 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0088 concluída (dev.101).
- CLI `docker` 25 ou superior para validar, gravar e fazer deploy.

#### Riscos

- Gravar por cima de uma mudança feita à mão no arquivo → trava por sha256
  e versão anterior guardada.
- Adotar o arquivo errado entre cópias parecidas → nota de semelhança, plano
  com a comparação e recusa quando não há serviço em comum.
- Busca lenta em disco grande → profundidade 3, pastas ignoradas, limite de
  tamanho e tempo de 5 s com resultado parcial avisado.
- Deploy acidental em produção durante os testes → CLI falso nos testes e
  PR-005.

#### Suposições

- O usuário do serviço pode ler e gravar os arquivos fonte que adota.
- O serviço roda num manager do Swarm quando há deploy.

### 17. Decisões

- **DEC-001**: o vínculo stack → arquivo fica na tabela `managed_stacks` do
  `service.db` — o Swarm não guarda o caminho e o Luiz pediu o banco.
- **DEC-002**: a geração de YAML a partir dos serviços sai (command, rota,
  tool e botão) — "não por adivinhação"; stack sem fonte fica só leitura.
- **DEC-003**: o arquivo fonte é gravado no lugar e as versões ficam em
  `~/.setupvibe/stacks/<nome>/versions/` — não suja a pasta do projeto da
  pessoa e mantém o histórico junto do SetupVibe.
- **DEC-004**: o mapa é SVG próprio em camadas, sem biblioteca de grafos —
  stacks têm poucos nós e a web é embutida no binário.
- **DEC-005**: esta spec entra como 0089, à frente do programa do Proxmox (escolhido pelo Luiz em 23/12/2026 para vir logo depois) e do histórico de logs,
  porque o pedido veio agora e corrige a 0088 já publicada.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-23: 1 → 8. Tabela nova, busca e adoção, edição no lugar com trava, mapa, duas telas web, painel na TUI e quatro tools.
