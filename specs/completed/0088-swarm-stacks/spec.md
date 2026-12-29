# Especificação integrada: Gestão de stacks do Docker Swarm na web, na TUI e no MCP

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0088 |
| Slug | 0088-swarm-stacks |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-23 |
| Effort rationale | Seis commands novos com arquivo versionado, geração de YAML a partir dos serviços, deploy pelo CLI do Docker, três telas na web, coleção nova na TUI, seis tools do MCP e docs pt-BR e en. |
| ClickUp Task | 17tr6jhmab4 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (coleção Stacks, detalhe e editor de YAML na web e na TUI) |
| Atualizada em | 2026-12-23 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A spec 0087 levou logs ao vivo e ações de serviço para a web, a TUI e o
MCP, mas a unidade de gestão do Swarm é a stack, e ela continua fora do
SetupVibe. Para ver quais stacks rodam na máquina, mudar o YAML de uma delas
ou fazer um novo deploy, a pessoa abre um terminal e usa
`docker stack ls`, edita o arquivo à mão e roda `docker stack deploy`. As
stacks que já rodam numa VPS (nesta máquina, `n8n-v3`, `postgres` e `redis`)
nem têm o arquivo guardado num lugar conhecido: o Swarm não devolve o YAML
de uma stack.

#### Resultado desejado

Pela web, pela TUI, pela CLI e pelo MCP, a pessoa lista as stacks, abre o
detalhe com os serviços, cria uma stack nova, edita o YAML com validação,
faz o deploy e remove a stack, sempre com plano, confirmação, progresso e
resultado. Cada stack gerida tem um arquivo em
`~/.setupvibe/stacks/<nome>/stack.yml`, com as versões anteriores guardadas.
Para uma stack sem arquivo, o SetupVibe gera o YAML a partir dos serviços em
execução, e a pessoa revisa e salva.

#### Métricas de sucesso

- As seis operações de stack (listar, ver, gerar, salvar, deploy e remover)
  existem na CLI, na TUI, na web e no MCP, conferidas pelo teste de
  paridade.
- Um YAML inválido nunca é gravado nem enviado ao Swarm: a validação acusa o
  erro antes.
- O YAML gerado para uma stack sem arquivo, salvo e enviado de novo sem
  mudanças, não altera a imagem, as réplicas, as redes, as portas, os
  volumes nem as variáveis dos serviços.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: como o Swarm guarda stacks → não guarda: uma stack é o conjunto
  de serviços, redes, configs e segredos com o rótulo
  `com.docker.stack.namespace=<nome>`. A Engine API não tem rota de stack, e
  `docker stack deploy` interpreta o YAML no CLI do Docker. Listar e ver
  usam a Engine API pelo socket; salvar valida com `docker stack config`, e
  o deploy e a remoção usam o CLI `docker` contra o mesmo socket.
- **R-002**: onde o SetupVibe já guarda uma stack → o Portainer é instalado
  como stack a partir de `~/.setupvibe/portainer/stack.yml`
  (`shared/auto/plan.ts`, spec 0084). Esse arquivo é reconhecido como o
  arquivo da stack `portainer`.
- **R-003**: `docker stack config -c <arquivo>` existe no Docker 29.7.2 desta
  máquina (cliente e servidor) e devolve o YAML final ou o erro de
  interpretação; é a validação usada antes de salvar.
- **R-004**: as ações seguem o padrão da 0087: `--dry-run` mostra o plano,
  `--yes` executa, e no MCP `dry_run` é verdadeiro por padrão com
  `confirm: true` para executar.

#### Fontes e contexto consultados

- Código: `shared/commands/docker.ts`, `shared/docker/logs.ts`,
  `shared/service/api/routes/docker.ts`, `shared/parity.ts`,
  `shared/mcp/tools.ts`, `shared/tui/docker.ts`,
  `web/src/modules/docker/`, `shared/auto/plan.ts` (stack do Portainer).
- Pedido do Luiz em 22/12/2026 na captura
  `specs/inbox/processed/2026-12-22-170049-gestao-docker-swarm-web.md` e a ordem
  confirmada em 23/12/2026.
- Estado real desta máquina: `docker stack ls` lista `n8n-v3` (4 serviços),
  `postgres` e `redis`, nenhuma com arquivo no SetupVibe.

#### Documentação consultada

- Docker CLI 29: `docker stack deploy` (`--detach`, `--prune`,
  `--with-registry-auth`), `docker stack rm`, `docker stack config`.
- Docker Engine API v1.47: `GET /services`, `GET /tasks`, `GET /networks`,
  `GET /configs`, `GET /secrets` com o filtro de rótulo
  `com.docker.stack.namespace`.
- Compose Specification, seção `deploy`, usada para montar o YAML gerado.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A documentação é referência de implementação e o
  comportamento é provado pelos testes com o socket falso e o CLI falso.

#### Dúvidas respondidas

- **Q**: stacks ou histórico de logs primeiro? → **A**: stacks primeiro
  (Luiz, 23/12/2026); o histórico de logs vira a 0089, nós, redes, volumes,
  segredos e configs a 0090 e o ReviOS a 0091.
- **Q**: o MCP entra? → **A**: sim, "tudo tem que ter paridade com o mcp"
  (Luiz, 22/12/2026).
- **Q**: o que fazer com stacks que já rodam sem arquivo? → **A**: gerar o
  YAML a partir dos serviços em execução, para a pessoa revisar e salvar
  (decisão do orquestrador, registrada em DEC-002).

#### Dúvidas abertas

- Nenhuma.

### 3. Escopo e atores

#### Incluído

- Commands `docker stacks`, `docker stack show <nome>`,
  `docker stack export <nome>`, `docker stack save <nome> --file <caminho|->`,
  `docker stack deploy <nome>` e `docker stack remove <nome>`, com
  `--dry-run` e `--yes` nas ações.
- Arquivo de cada stack em `~/.setupvibe/stacks/<nome>/stack.yml`, com até
  10 versões anteriores em `versions/`; o Portainer é reconhecido pelo
  arquivo `~/.setupvibe/portainer/stack.yml`.
- Geração do YAML de uma stack sem arquivo a partir dos serviços, redes,
  configs e segredos em execução.
- Rotas `GET /api/v1/docker/stacks`, `GET /api/v1/docker/stacks/:name`,
  `GET /api/v1/docker/stacks/:name/export` e
  `PUT /api/v1/docker/stacks/:name/file`; deploy e remoção pelo
  `POST /api/v1/operations`.
- Web: coleção Stacks no módulo Docker, detalhe da stack e editor de YAML
  em página própria (nova stack e edição).
- TUI: coleção Stacks na tela Docker, detalhe, edição pelo editor do
  terminal, deploy e remoção.
- Seis tools do MCP, por stdio e por HTTP.
- Manuais em pt-BR e en, OpenAPI, capturas e cobertura do `docs:coverage`.

#### Fora de escopo

- Histórico guardado de logs (spec 0089).
- Nós, redes do Swarm, volumes, segredos e configs avulsos (spec 0090).
- Stacks em Compose fora do Swarm (`docker compose up`) e stacks geridas
  pelo Stacksfy ou pelo Portainer pela interface dele.
- Restaurar uma versão anterior pela interface: as versões ficam guardadas
  em disco e a pessoa as copia para o editor.
- Editar o valor de segredos e configs do Swarm.

#### Atores

- **Operador**: pessoa com conta no serviço web ou na TUI da máquina; vê,
  edita, faz deploy e remove stacks com o acesso ao Docker ligado.
- **Agente**: cliente do MCP por stdio ou por HTTP; lê stacks e executa
  ações com `confirm: true` depois de mostrar o plano à pessoa.

### 4. Princípios e restrições do projeto

- **PR-001**: paridade TUI, web, CLI e MCP: as superfícies chamam o mesmo
  command registrado, sem caminho de shell paralelo (`AGENTS.md`).
- **PR-002**: nada é gravado nem enviado ao Swarm sem validação: um YAML que
  `docker stack config` recusa não substitui o arquivo atual.
- **PR-003**: o acesso ao socket do Docker é a permissão do serviço;
  desligada, leituras e ações de stack respondem com o erro de permissão.
- **PR-004**: o YAML de uma stack pode conter senhas nas variáveis: o
  arquivo e as versões são gravados com permissão `0600` em pasta `0700`, e
  o conteúdo só sai por sessão autenticada, chave de API ou MCP.

### 5. Histórias de usuário

#### US-001 — Ver as stacks (P1)

Como operador, quero ver as stacks da máquina com os serviços, as réplicas e
a origem do arquivo, para saber o que roda e o que posso editar.

**Por que P1**: é a entrada de toda a gestão de stacks.
**Teste independente**: com três stacks no Swarm, a lista mostra as três,
com o número de serviços e as réplicas em execução.
**Requisitos**: FR-001, FR-002

#### US-002 — Criar e editar o YAML (P1)

Como operador, quero criar uma stack nova e editar o YAML de uma existente,
com validação e versões guardadas, e gerar o YAML de uma stack que não tem
arquivo, para mudar a stack sem abrir um terminal.

**Por que P1**: editar a stack foi pedido explícito do Luiz.
**Teste independente**: gerar o YAML da stack `redis`, salvar e ver o
arquivo em `~/.setupvibe/stacks/redis/stack.yml`.
**Requisitos**: FR-003, FR-004, FR-005, NFR-003

#### US-003 — Deploy e remoção (P1)

Como operador, quero fazer o deploy de uma stack a partir do arquivo salvo e
removê-la, com plano e confirmação, para operar o Swarm pelo painel.

**Por que P1**: completa o ciclo criar, editar e aplicar.
**Teste independente**: fazer o deploy de uma stack com um serviço e ver o
serviço na lista; remover e ver a lista vazia.
**Requisitos**: FR-006, FR-007, NFR-001

#### US-004 — Stacks no MCP (P1)

Como agente, quero as mesmas leituras e ações de stack como tools do MCP,
para gerir as stacks pela conversa.

**Por que P1**: regra de paridade com o MCP de 22/12/2026.
**Teste independente**: `tools/list` traz as seis tools de stack e
`docker_stacks` devolve as stacks da máquina.
**Requisitos**: FR-008, NFR-002

### 6. Cenários BDD de aceite

#### AC-001 — Listar stacks

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-001
Feature: Lista de stacks

  Scenario: stacks com e sem arquivo
    Given o acesso ao Docker ligado e as stacks "n8n-v3", "redis" e "portainer" no Swarm
    And só "portainer" tem arquivo em "~/.setupvibe/portainer/stack.yml"
    When o operador abre a coleção Stacks na web, na TUI ou roda "docker stacks"
    Then as três stacks aparecem com serviços, réplicas em execução e desejadas
    And a origem é "portainer" para "portainer" e "sem arquivo" para as outras
```

#### AC-002 — Detalhe da stack

**Cobre**: US-001, FR-001, FR-002

```gherkin
@US-001 @FR-001 @FR-002 @AC-002
Feature: Detalhe da stack

  Scenario: serviços, redes e YAML
    Given a stack "app" com os serviços "app_web" e "app_worker" e o arquivo salvo
    When o operador abre o detalhe de "app"
    Then a tela mostra os dois serviços com ID, modo, réplicas e imagem
    And as redes, os configs e os segredos da stack
    And o YAML salvo com a data da última gravação
    And cada serviço leva aos logs ao vivo da spec 0087
```

#### AC-003 — Sem acesso ou fora do Swarm

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: Stacks sem acesso

  Scenario Outline: leitura recusada
    Given <condição>
    When o operador abre a coleção Stacks
    Then a tela mostra <mensagem> e nenhuma ação de stack fica disponível

    Examples:
      | condição                          | mensagem                         |
      | o acesso ao Docker desligado      | o erro de permissão com o link   |
      | a máquina fora de um manager      | que o Swarm não está ativo       |
      | a stack "nada" inexistente        | que a stack não foi encontrada   |
```

#### AC-004 — Criar stack nova

**Cobre**: US-002, FR-003, FR-006, NFR-001

```gherkin
@US-002 @FR-003 @FR-006 @NFR-001 @AC-004
Feature: Stack nova

  Scenario: salvar e fazer o deploy
    Given nenhuma stack "demo"
    When o operador cria "demo" com um YAML válido de um serviço e escolhe Salvar e fazer deploy
    Then o arquivo "~/.setupvibe/stacks/demo/stack.yml" é gravado
    And o plano mostra o serviço "demo_web" a criar e pede confirmação
    And depois de confirmar o progresso e o resultado aparecem e a lista mostra "demo"
```

#### AC-005 — YAML inválido

**Cobre**: US-002, FR-003, FR-004

```gherkin
@US-002 @FR-003 @FR-004 @AC-005
Feature: Validação do YAML

  Scenario: erro de interpretação
    Given a stack "app" com o arquivo salvo
    When o operador salva um YAML que "docker stack config" recusa
    Then a mensagem do Docker aparece junto do editor, com a linha quando houver
    And o arquivo salvo e as versões continuam como estavam
    And o deploy não é oferecido
```

#### AC-006 — Versões guardadas

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-006
Feature: Versões anteriores

  Scenario: a décima primeira gravação
    Given a stack "app" com 10 versões anteriores em "versions/"
    When o operador salva um YAML válido diferente do atual
    Then o arquivo anterior vira a versão mais nova em "versions/"
    And a versão mais antiga é apagada, sobrando 10
    And salvar o mesmo conteúdo do arquivo atual não cria versão
```

#### AC-007 — Gerar o YAML de stack sem arquivo

**Cobre**: US-002, FR-005, FR-002, FR-004, NFR-003

```gherkin
@US-002 @FR-005 @FR-002 @FR-004 @NFR-003 @AC-007
Feature: YAML gerado

  Scenario: stack criada fora do SetupVibe
    Given a stack "redis" em execução sem arquivo no SetupVibe
    When o operador escolhe Gerar YAML a partir dos serviços
    Then o editor abre com um YAML que traz imagem, comando, variáveis, portas, volumes, redes, configs, segredos e a seção deploy de cada serviço
    And um aviso diz que o YAML foi reconstruído e precisa de revisão
    And só ao salvar o arquivo é gravado com permissão 0600
```

#### AC-008 — Deploy com plano

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-008
Feature: Deploy da stack

  Scenario: atualizar uma stack existente
    Given a stack "app" em execução com "app_web" e o arquivo salvo com "app_web" e "app_cache"
    When o operador pede o deploy de "app"
    Then o plano lista "app_cache" a criar e "app_web" a atualizar
    And com Remover serviços fora do arquivo marcado, lista também os serviços a remover
    And só depois da confirmação roda "docker stack deploy" e grava o log da operação
```

#### AC-009 — Remover a stack

**Cobre**: US-003, FR-007, NFR-001

```gherkin
@US-003 @FR-007 @NFR-001 @AC-009
Feature: Remoção da stack

  Scenario: remover e manter o arquivo
    Given a stack "demo" em execução com o arquivo salvo
    When o operador pede para remover "demo" e confirma digitando o nome
    Then o plano lista os serviços, as redes, os configs e os segredos que saem
    And roda "docker stack rm demo" e a stack some da lista
    And o arquivo continua salvo, e a stack aparece como "parada, com arquivo"
    And com Apagar também o arquivo marcado, a pasta da stack é apagada
```

#### AC-010 — Stack do Portainer

**Cobre**: US-003, FR-007, FR-006

```gherkin
@US-003 @FR-007 @FR-006 @AC-010
Feature: Stack do Portainer

  Scenario: aviso antes da ação
    Given a stack "portainer" instalada pelo SetupVibe
    When o operador pede o deploy ou a remoção de "portainer"
    Then o plano avisa que o Portainer é gerido pelo item portainer do SetupVibe
    And a remoção exige digitar o nome, como nas outras stacks
    And o arquivo usado é "~/.setupvibe/portainer/stack.yml"
```

#### AC-011 — Tools de stack no MCP

**Cobre**: US-004, FR-008, NFR-002

```gherkin
@US-004 @FR-008 @NFR-002 @AC-011
Feature: Stacks no MCP

  Scenario: catálogo por stdio e por HTTP
    Given o MCP por stdio e o MCP por HTTP com o acesso ao Docker ligado
    When o agente pede "tools/list"
    Then os dois trazem docker_stacks, docker_stack_show, docker_stack_export, docker_stack_save, docker_stack_deploy e docker_stack_remove
    And com o acesso ao Docker desligado o MCP por HTTP não traz nenhuma delas
```

#### AC-012 — Ação de stack pelo MCP exige confirmação

**Cobre**: US-004, FR-008, FR-007, NFR-001

```gherkin
@US-004 @FR-008 @FR-007 @NFR-001 @AC-012
Feature: Confirmação no MCP

  Scenario: deploy e remoção
    Given a stack "demo" com o arquivo salvo
    When o agente chama docker_stack_remove com name "demo" sem confirm
    Then a tool devolve o plano e não muda o Swarm
    And com dry_run falso e confirm verdadeiro a stack é removida
    And docker_stack_save com dry_run verdadeiro só valida o YAML
```

#### AC-013 — Mesmo resultado em todas as superfícies

**Cobre**: US-004, NFR-002, FR-001, FR-005, FR-008

```gherkin
@US-004 @NFR-002 @FR-001 @FR-005 @FR-008 @AC-013
Feature: Paridade das stacks

  Scenario: CLI, API e MCP devolvem o mesmo
    Given a stack "redis" sem arquivo
    When "docker stack export redis --json", "GET /api/v1/docker/stacks/redis/export" e docker_stack_export são chamados
    Then os três devolvem o mesmo YAML
    And o teste de paridade falha se uma operação de stack faltar numa superfície
```

#### AC-014 — Nome e permissão do arquivo

**Cobre**: NFR-003, FR-003, FR-004, FR-005

```gherkin
@NFR-003 @FR-003 @FR-004 @FR-005 @AC-014
Feature: Arquivo protegido

  Scenario: nome inválido e permissões
    Given o operador cria uma stack
    When o nome é "../etc" ou "App Web"
    Then o nome é recusado: só minúsculas, números, hífen e sublinhado, até 63 caracteres, começando por letra ou número
    And um nome válido grava a pasta com 0700 e o arquivo e as versões com 0600
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O sistema deve listar as stacks do Swarm pela Engine API,
  agrupando serviços pelo rótulo `com.docker.stack.namespace`, com o número
  de serviços, as réplicas em execução e desejadas, a origem do arquivo
  (`setupvibe`, `portainer` ou `none`) e a data do arquivo; stacks com
  arquivo salvo e nenhum serviço aparecem como paradas.
- **FR-002**: O sistema deve mostrar o detalhe de uma stack: serviços (ID,
  nome, modo, réplicas, imagem, portas), redes, configs e segredos com o
  rótulo da stack, e o YAML salvo com tamanho e data.
- **FR-003**: O command `docker stack save` deve validar o nome e o YAML com
  `docker stack config`, recusar sem gravar quando houver erro e gravar o
  arquivo em `~/.setupvibe/stacks/<nome>/stack.yml` (ou no arquivo do
  Portainer para a stack `portainer`).
- **FR-004**: Ao salvar um conteúdo diferente do atual, o arquivo anterior
  deve ir para `versions/<AAAAMMDD-HHMMSS>.yml`, guardando no máximo 10
  versões.
- **FR-005**: O command `docker stack export` deve gerar um YAML da stack a
  partir dos serviços, redes, configs e segredos em execução (imagem sem o
  digest, comando, argumentos, variáveis, rótulos, portas, montagens, redes,
  configs, segredos e `deploy` com modo, réplicas, posicionamento, recursos,
  reinício e atualização), sem gravar nada, salvo com `--save`.
- **FR-006**: O command `docker stack deploy` deve montar o plano
  comparando o arquivo com os serviços em execução (criar, atualizar e, com
  `--prune`, remover) e, confirmado, rodar
  `docker stack deploy --detach=true --with-registry-auth -c <arquivo> <nome>`
  contra o mesmo socket do serviço.
- **FR-007**: O command `docker stack remove` deve montar o plano com os
  serviços, redes, configs e segredos da stack e, confirmado, rodar
  `docker stack rm <nome>`; com `--delete-file`, apagar também a pasta da
  stack.
- **FR-008**: O MCP deve oferecer `docker_stacks`, `docker_stack_show`,
  `docker_stack_export`, `docker_stack_save`, `docker_stack_deploy` e
  `docker_stack_remove`, por stdio e por HTTP, chamando os commands; as de
  ação têm `dry_run` verdadeiro por padrão e exigem `confirm: true`.

#### Não funcionais

- **NFR-001**: Toda ação de stack (salvar, deploy e remover) passa por plano,
  confirmação, progresso e resultado, e grava o log da operação.
  **Verificação**: testes dos commands e da rota de operações.
- **NFR-002**: O teste de paridade falha quando uma operação de stack existe
  numa superfície e falta em outra. **Verificação**: teste automatizado.
- **NFR-003**: A pasta da stack tem permissão `0700`, o arquivo e as versões
  `0600`, e o nome segue `^[a-z0-9][a-z0-9_-]{0,62}$`. **Verificação**:
  teste de unidade com pasta temporária.

#### Erros e casos-limite

- Acesso ao Docker desligado → erro de permissão em todas as superfícies.
- Fora de um manager do Swarm → stacks respondem que o Swarm não está ativo.
- CLI `docker` ausente → salvar, deploy e remover respondem que o CLI do
  Docker não foi encontrado; listar, ver e gerar continuam pela Engine API.
- YAML acima de 512 KiB → recusado antes da validação.
- Deploy de stack sem arquivo → recusado, com a sugestão de gerar o YAML.
- Imagem de registro privado → o deploy usa `--with-registry-auth` com as
  credenciais do usuário que roda o serviço.
- Serviço criado com `docker service create` dentro da stack por fora →
  aparece no detalhe e entra no plano de `--prune` como serviço a remover.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| N/A | N/A | Projeto Bun sem especialista instalado | N/A |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado.

#### Contexto existente

- Bun 1.4.5, binário único, Termfy e OpenTUI 0.9.9 na TUI, React com
  Tailwind na web embutida, MCP por stdio e por HTTP (`shared/mcp/`).
- Cliente da Docker Engine API pelo socket; leituras e ações de Docker em
  `shared/commands/docker.ts`; logs em `shared/docker/logs.ts` (0087);
  rotas em `shared/service/api/routes/docker.ts`; operações da web em
  `shared/parity.ts` e `POST /api/v1/operations`.
- Tools de Docker no MCP registradas por `dockerCommand` em
  `shared/mcp/tools.ts`, com o modo `DockerToolMode` (`all`, `actions`,
  `none`); no HTTP, o modo `actions` pula as seis leituras que o HTTP já
  serve por outras tools.

#### Arquitetura e módulos

- `shared/docker/stacks.ts` (novo): lista e detalhe pela Engine API,
  pastas e versões em `~/.setupvibe/stacks/`, validação do nome, geração do
  YAML a partir dos serviços (`exportStackYaml`), plano de deploy e de
  remoção, e execução do CLI `docker` com `DOCKER_HOST` apontando para o
  socket do serviço. O CLI e o sistema de arquivos são injetáveis para os
  testes.
- `shared/commands/docker.ts`: commands `stacks` e `stack show|export|save|deploy|remove`.
- `shared/service/api/routes/docker.ts`: rotas de leitura e o `PUT` do
  arquivo; deploy e remoção pelo `POST /api/v1/operations`.
- `shared/parity.ts`: leituras e operações de stack no módulo Docker.
- `shared/mcp/tools.ts`: seis tools; as de stack entram também no modo
  `actions` do HTTP, que não tem outra tool de stack.
- `shared/tui/docker.ts` e `web/src/modules/docker/`: telas.

#### Migrations

- Não aplicável: nada é gravado no `service.db`; os arquivos ficam em
  `~/.setupvibe/stacks/`.

#### Models

- Não aplicável: sem entidade persistida em banco.

#### Controllers e casos de uso

- Rotas de stack: exigem sessão ou chave de API e o acesso ao Docker ligado.
- `PUT /api/v1/docker/stacks/:name/file`: recebe `{ yaml, dryRun }` e chama
  o command `docker stack save` com o YAML pela entrada padrão.

#### Views e experiência

- Ver seção 10.

#### Queries e repositórios

- Não aplicável.

#### Jobs e processamento assíncrono

- Não aplicável: o deploy roda com `--detach=true` e o progresso vem da
  saída do CLI; o estado das tarefas é lido de novo pela lista.

#### Estrutura de arquivos

```text
shared/docker/stacks.ts
shared/commands/docker.ts
shared/service/api/routes/docker.ts
shared/service/api/openapi.ts
shared/parity.ts
shared/mcp/tools.ts
shared/tui/docker.ts
shared/tui/i18n.ts
web/src/modules/docker/StacksPage.tsx
web/src/modules/docker/StackEditorPage.tsx
web/src/modules/docker/collections.tsx
web/src/components/data/code-editor.tsx
shared/tests/docker-stacks.test.ts
shared/tests/docker-stacks-export.test.ts
shared/tests/docker-stacks-api.test.ts
shared/tests/docker-mcp-parity.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Stack (derivada do Swarm) | nome (`com.docker.stack.namespace`) | serviços, réplicas em execução e desejadas, redes, configs, segredos, origem do arquivo | tem serviços, redes, configs e segredos |
| StackFile (arquivo) | `~/.setupvibe/stacks/<nome>/stack.yml` | YAML até 512 KiB, `0600`, data e sha256 | pertence a uma stack, tem até 10 versões |
| StackVersion (arquivo) | `versions/<AAAAMMDD-HHMMSS>.yml` | conteúdo anterior, `0600` | pertence a um StackFile |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Stack | sem arquivo | salvar YAML gerado ou novo | com arquivo | arquivo validado |
| Stack | com arquivo, parada | deploy confirmado | em execução | arquivo existe |
| Stack | em execução | remoção confirmada | com arquivo, parada | arquivo mantido sem `--delete-file` |

#### Migração e retenção

- Até 10 versões anteriores por stack; a mais antiga sai na décima primeira.
  `--delete-file` apaga a pasta da stack inteira.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Coleção Stacks, detalhe e editor de YAML na web (módulo Docker) e na TUI (tela Docker).

#### Stack e convenções de interface

- Web: React com Tailwind, embutida no binário (`web/`), módulos em
  `web/src/modules/`, componentes próprios em `web/src/components/` (ui,
  data, operation, state, shell). O módulo afetado é
  `web/src/modules/docker/` (`DockerPage.tsx`, `collections.tsx`,
  `LogsPage.tsx`). Formulário em página própria, sem modal, e Switch no lugar
  de checkbox (regra do Luiz para a web do SetupVibe).
- TUI: OpenTUI pelo Termfy, tela `shared/tui/docker.ts`, padrão de
  `TUI.md` (chips de teclas, painéis com título na borda, ação com plano,
  confirmação, progresso e resultado).
- Ações seguem o diálogo de operação existente (`web/src/components/operation`)
  e `POST /api/v1/operations`.

#### Telas e responsabilidades

- **Docker da web** (`/docker`, já existe): nova coleção Stacks, com nome,
  serviços, réplicas, origem do arquivo e data; ações Abrir, Editar, Deploy e
  Remover; botão Nova stack.
- **Detalhe da stack na web** (`/docker/stacks/:name`, nova): serviços com
  link para os logs, redes, configs, segredos, YAML salvo em leitura e as
  ações Editar, Deploy e Remover; sem arquivo, o aviso com Gerar YAML a
  partir dos serviços.
- **Editor de stack na web** (`/docker/stacks/new` e
  `/docker/stacks/:name/edit`, nova): campo Nome (só na nova), editor de YAML
  com números de linha, painel de validação e as ações Validar, Salvar e
  Salvar e fazer deploy.
- **Docker da TUI** (já existe): coleção Stacks no ciclo de coleções;
  `Enter` abre o detalhe, `n` cria, `e` edita, `g` gera o YAML, `d` faz o
  deploy e `x` remove; no detalhe, `l` abre os logs do serviço selecionado.

#### Fluxo de informação e navegação

- Web: Docker → Stacks → linha → detalhe → Editar → editor → Salvar ou
  Salvar e fazer deploy → plano → confirmar → progresso → resultado → volta ao
  detalhe. Breadcrumb: `SetupVibe › Docker › Stacks › <nome>` e
  `SetupVibe › Docker › Stacks › <nome> › Editar`.
- Web: Docker → Stacks → Nova stack → editor com o modelo inicial.
- TUI: tela Docker → coleção Stacks → `e` grava o YAML num arquivo
  temporário `0600`, abre `$VISUAL`, `$EDITOR`, `nano` ou `vi`, e ao fechar o
  editor chama `docker stack save` e mostra o resultado da validação.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Docker — **Destino**:
  `/docker` (sem mudança). Stacks é uma coleção do módulo Docker, com link
  direto `/docker?collection=stacks`.
- **Menu**: Home da TUI — **Rótulo**: Docker — **Destino**: tela Docker
  (sem mudança).

#### Formulários e ações

- Editor: Nome (obrigatório na nova stack, regra de NFR-003, ajuda com o
  formato), YAML (obrigatório, até 512 KiB, `Tab` insere dois espaços),
  painel com o resultado da validação; ação principal Salvar e fazer deploy,
  secundárias Salvar e Validar; sair com mudanças não salvas pede
  confirmação.
- Deploy: diálogo de operação com o plano (criar, atualizar, remover) e o
  Switch Remover serviços fora do arquivo (`--prune`, desligado por padrão).
- Remover: diálogo de operação com o plano, o campo Digite o nome da stack e
  o Switch Apagar também o arquivo (desligado por padrão); botão destrutivo.

#### Composição e disposição

- Detalhe: `PageHeader` com nome, estado, origem e ações; à esquerda, a
  tabela de serviços em largura total; abaixo, redes, configs e segredos em
  listas compactas; por último, o YAML em leitura com Copiar.
- Editor: `PageHeader` com o nome e as ações; editor ocupando a largura e a
  altura restantes; painel de validação abaixo, que cresce com os erros. Em
  telas estreitas, as ações vão para a linha de baixo do cabeçalho.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Docker da web | coleção Stacks | Lista e ações da linha | `web/src/modules/docker/collections.tsx` | `DataGrid` | próprio | extensão das coleções existentes |
| Detalhe da stack | `StackPage` | Serviços, recursos, YAML e ações | `web/src/modules/docker/StacksPage.tsx` | `PageHeader`, `DataGrid` | próprio | reuso |
| Editor de stack | `StackEditorPage` | Nome, YAML, validação e ações | `web/src/modules/docker/StackEditorPage.tsx` | `PageHeader`, `Field`, `Input` | próprio | reuso das primitives |
| Editor de stack | `CodeEditor` | Texto monoespaçado com números de linha e `Tab` | `web/src/components/data/code-editor.tsx` | componente novo | próprio | novo: nenhum bloco atual edita código |

- A web do SetupVibe não usa Laravel nem ReUI: as primitives próprias de
  `web/src/components/ui` cumprem o papel do shadcn/ui, e o bloco novo entra
  em `INTERFACE.md`.

#### Estados e acessibilidade

- Lista e detalhe: carregando, vazio ("nenhuma stack no Swarm", com Nova
  stack), erro (mensagem do Engine), Swarm inativo, sem permissão (com link
  para as permissões do serviço).
- Editor: validando, válido, inválido (mensagem e linha), salvo, YAML
  reconstruído (aviso para revisar), mudanças não salvas.
- Editor com `aria-label`, números de linha `aria-hidden`, `Esc` sai do
  campo para o `Tab` voltar a navegar; painel de validação com
  `aria-live="polite"`.
- Breadcrumb com links válidos e a tela atual com `aria-current="page"`.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID (nome da stack) na coleção Stacks do Docker — Tarefa: T020
- **consultar**: a linha inteira é link por mouse e teclado e abre o detalhe da stack com serviços, recursos e YAML — Tarefa: T021
- **criar**: botão Nova stack abre o editor em página própria com o campo Nome e o modelo inicial — Tarefa: T022
- **editar**: ação Editar abre o editor em página própria com o YAML salvo ou o gerado, e Salvar e fazer deploy aplica com plano — Tarefa: T022
- **apagar**: ação de exclusão Remover na linha e no detalhe, independente, com o nome digitado e confirmação da consequência antes de executar — Tarefa: T023

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web e nos tamanhos de
  referência da TUI, com os quadros versionados regerados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

- **API-001** `GET /api/v1/docker/stacks`: sessão ou chave de API, acesso ao Docker; `{ ok, data: Stack[] }`; erros 403, 409 (Swarm inativo), 502.
- **API-002** `GET /api/v1/docker/stacks/:name`: detalhe com serviços, redes, configs, segredos e `file` (`{ origin, yaml, size, updatedAt, versions }` ou `null`); erros 403, 404, 409, 502.
- **API-003** `GET /api/v1/docker/stacks/:name/export`: `{ ok, data: { yaml, warnings } }`; erros 403, 404, 409, 502.
- **API-004** `PUT /api/v1/docker/stacks/:name/file` com `{ yaml, dryRun }`: valida e grava; `{ ok, data: { saved, version?, errors? } }`; erros 400 (nome ou tamanho), 403, 422 (YAML inválido), 502.
- Deploy e remoção pelo `POST /api/v1/operations` existente, com o command e os argumentos.

#### APIs externas utilizadas

- Docker Engine API pelo socket local: serviços, tarefas, redes, configs e segredos com o filtro de rótulo; sem retry automático.
- CLI `docker` 25 ou superior (`stack config`, `stack deploy`, `stack rm`) com `DOCKER_HOST` no socket do serviço; timeout de 120 s por chamada; erro do CLI devolvido à pessoa.

#### Documentação das APIs consultadas

- Docker CLI 29 e Engine API v1.47 (docs.docker.com): stack é rótulo, não recurso; `stack config` devolve o YAML final; `--with-registry-auth` repassa as credenciais.

#### Eventos e outros contratos

- Tools do MCP: `docker_stacks`, `docker_stack_show`, `docker_stack_export`, `docker_stack_save`, `docker_stack_deploy`, `docker_stack_remove`.

### 11. Estratégia TDD

Quatro arquivos de teste sem rede, sem Docker real e sem a pasta do
usuário: um socket falso que responde como a Engine API, um CLI `docker`
falso injetado e uma pasta temporária no lugar de `~/.setupvibe`:
`docker-stacks`, `docker-stacks-export`, `docker-stacks-api` e
`docker-mcp-parity`. RED antes do código. Cada caso declara seu marcador
`SPECSFY:`.

#### Evidência RED-GREEN-REFACTOR

- RED: lote 1 observou 15 falhas em docker-stacks, docker-stacks-export, docker-stacks-api e docker-mcp-parity antes do código (relatorio-lote-1.md).
- GREEN: 69 testes de servidor e MCP e 161 de interface passando na conferência do orquestrador; validate completo verde.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-013 | Unidade | `shared/tests/docker-stacks.test.ts` | Passed |
| FR-002 | AC-002, AC-003, AC-007 | Integração | `shared/tests/docker-stacks-api.test.ts` | Passed |
| FR-003 | AC-004, AC-005, AC-014 | Unidade | `shared/tests/docker-stacks.test.ts` | Passed |
| FR-004 | AC-005, AC-006, AC-007, AC-014 | Unidade | `shared/tests/docker-stacks.test.ts` | Passed |
| FR-005 | AC-007, AC-013, AC-014 | Unidade | `shared/tests/docker-stacks-export.test.ts` | Passed |
| FR-006 | AC-004, AC-008, AC-010 | Unidade | `shared/tests/docker-stacks.test.ts` | Passed |
| FR-007 | AC-009, AC-010, AC-012 | Unidade | `shared/tests/docker-stacks.test.ts` | Passed |
| FR-008 | AC-011, AC-012, AC-013 | Integração | `shared/tests/docker-mcp-parity.test.ts` | Passed |
| NFR-001 | AC-003, AC-004, AC-008, AC-009, AC-012 | Integração | `shared/tests/docker-stacks-api.test.ts` | Passed |
| NFR-002 | AC-001, AC-011, AC-013 | Regressão | `shared/tests/docker-mcp-parity.test.ts` | Passed |
| NFR-003 | AC-006, AC-007, AC-014 | Unidade | `shared/tests/docker-stacks.test.ts` | Passed |

### 13. Validações

```bash
(cd setupvibe && timeout 300 bun test shared/tests/docker-stacks.test.ts shared/tests/docker-stacks-export.test.ts shared/tests/docker-stacks-api.test.ts shared/tests/docker-mcp-parity.test.ts < /dev/null)
(cd setupvibe && timeout 900 bun run validate < /dev/null)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Passed: ordem (stacks primeiro), paridade com o MCP e escopo confirmados pelo Luiz em 22 e 23/12/2026; specsfy gate spec sem erros.

#### Gate do Ato II — Plano

Passed: plano técnico, 14 tarefas TDD (uma por cenário), 10 de código, documentação e regressão revisados em 23/12/2026.

#### Gate do Ato III — Entrega

Passed: os 14 cenários com testes RED observados e GREEN; bun run validate com 2047 testes passando, 0 falhas e o binário gerado; docs:coverage em 100%; 390 capturas regeneradas (23/12/2026).

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (listar stacks) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (detalhe da stack) em `shared/tests/docker-stacks-api.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (sem acesso ou fora do swarm) em `shared/tests/docker-stacks-api.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-002] Escrever o teste RED de AC-004 (criar stack nova) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-002, FR-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (yaml inválido) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (versões guardadas) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (gerar o yaml de stack sem arquivo) em `shared/tests/docker-stacks-export.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-005, FR-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks-export.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-003] Escrever o teste RED de AC-008 (deploy com plano) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-003, FR-006, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-003] Escrever o teste RED de AC-009 (remover a stack) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-003, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-003] Escrever o teste RED de AC-010 (stack do portainer) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-003, FR-007, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-004] Escrever o teste RED de AC-011 (tools de stack no mcp) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-004, FR-008, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-004] Escrever o teste RED de AC-012 (ação de stack pelo mcp exige confirmação) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-004, FR-008, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-004] Escrever o teste RED de AC-013 (mesmo resultado em todas as superfícies) em `shared/tests/docker-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-004, NFR-002, FR-001, FR-005, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-002] Escrever o teste RED de AC-014 (nome e permissão do arquivo) em `shared/tests/docker-stacks.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-002, NFR-003, FR-003, FR-004, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Servidor, CLI e MCP

- [x] T015 [CODE] [US-001] Implementar lista, detalhe, pastas, versões e validação do nome em `shared/docker/stacks.ts` — Refs: US-001, US-002, FR-001, FR-002, FR-003, FR-004, NFR-003, AC-001, AC-002, AC-005, AC-006, AC-014 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [CODE] [US-002] Implementar a geração do YAML a partir dos serviços em `shared/docker/stacks.ts` — Refs: US-002, FR-005, AC-007, AC-013 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks-export.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [CODE] [US-003] Implementar os commands `stacks` e `stack show|export|save|deploy|remove` em `shared/commands/docker.ts` — Refs: US-002, US-003, FR-003, FR-006, FR-007, NFR-001, AC-004, AC-008, AC-009, AC-010 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [CODE] [US-001] Implementar as rotas de stack, a OpenAPI e as operações de paridade em `shared/service/api/routes/docker.ts` — Refs: US-001, FR-001, FR-002, NFR-001, AC-002, AC-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-stacks-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [CODE] [US-004] Implementar as seis tools de stack em `shared/mcp/tools.ts` — Refs: US-004, FR-008, NFR-002, AC-011, AC-012, AC-013 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 3 — Interface

- [x] T020 [CODE] [US-001] Implementar a coleção Stacks com DataGrid e coluna ID em `web/src/modules/docker/collections.tsx` — Refs: US-001, FR-001, AC-001, AC-003 — Depends: T015, T016, T017, T018, T019
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [CODE] [US-001] Implementar o acesso ao detalhe da stack pela linha da coleção e a tela de detalhe em `web/src/modules/docker/StacksPage.tsx` e `web/src/modules/docker/collections.tsx` — Refs: US-001, FR-002, AC-002, AC-007 — Depends: T015, T016, T017, T018, T019
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [CODE] [US-002] Implementar o formulário de criação da stack nova e o controle de edição do YAML, com o CodeEditor, em `web/src/modules/docker/StackEditorPage.tsx` — Refs: US-002, FR-003, FR-004, FR-005, AC-004, AC-005, AC-007 — Depends: T015, T016, T017, T018, T019
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [CODE] [US-003] Implementar a ação de exclusão Remover com o nome digitado e o deploy com plano na web em `web/src/modules/docker/StacksPage.tsx` — Refs: US-003, FR-006, FR-007, NFR-001, AC-008, AC-009, AC-010 — Depends: T015, T016, T017, T018, T019
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [CODE] [US-003] Implementar a coleção Stacks, o detalhe, a edição pelo editor do terminal, o deploy e a remoção na TUI em `shared/tui/docker.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-005, FR-006, FR-007, AC-001, AC-004, AC-008, AC-009 — Depends: T015, T016, T017, T018, T019
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas terminal, night e day, nas larguras 1440, 1024 e 390 da web e nos tamanhos de referência da TUI.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 4 — Documentação e validação

- [x] T025 [DOCS] [US-004] Atualizar os manuais pt-BR e en, a OpenAPI e as capturas em `docs/user/` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008 — Depends: T020, T021, T022, T023, T024
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Regerar as capturas com `bun run screenshots` e conferir os quadros da TUI e da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [US-004] Rodar `bun run validate`, `docs:coverage` e `screenshots` pelo orquestrador em `shared/tests/docker-mcp-parity.test.ts` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003 — Depends: T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o agy `gemini-4-neon-medium`:

1. Lote 1 (servidor, CLI e MCP): T001 a T019.
2. Lote 2 (interface da web e da TUI): T020 a T024.
3. Lote 3 (documentação e capturas): T025.

T026 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0087 (logs ao vivo e ações de serviço) concluída.
- CLI `docker` 25 ou superior na máquina do serviço para salvar, fazer
  deploy e remover.

#### Riscos

- YAML gerado diferente do original perde algo no deploy → o aviso pede
  revisão, o teste de ida e volta compara imagem, réplicas, redes, portas,
  volumes e variáveis, e nada é enviado sem o plano.
- Remoção da stack errada → o nome precisa ser digitado na web e na TUI, e o
  arquivo fica salvo por padrão.
- Senhas nas variáveis vazam pelo arquivo → `0600` em pasta `0700` e
  conteúdo só por sessão, chave de API ou MCP.

#### Suposições

- O serviço roda num manager do Swarm quando há ações de stack.
- O usuário que roda o serviço alcança o socket do Docker sem `sudo`, o mesmo
  acesso que as leituras já usam.

### 17. Decisões

- **DEC-001**: arquivo da stack em `~/.setupvibe/stacks/<nome>/stack.yml`, com
  versões, e deploy pelo CLI `docker` — a Engine API não interpreta o YAML de
  stack; guardar o arquivo dá edição, histórico e um novo deploy idêntico.
- **DEC-002**: gerar o YAML de stacks sem arquivo a partir dos serviços — as
  stacks já em execução (n8n-v3, postgres e redis nesta máquina) não teriam
  como ser editadas; a geração é revisada antes de salvar.
- **DEC-003**: salvar separado do deploy — o MCP e a API mandam o YAML uma
  vez, a validação acontece antes, e o deploy sempre parte do arquivo salvo.
- **DEC-004**: a stack `portainer` usa o arquivo do item portainer — evita duas
  fontes para a mesma stack.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-23: 1 → 7. Seis commands, arquivo versionado, geração de YAML, deploy pelo CLI, três telas na web, coleção na TUI e seis tools do MCP.
