# Especificação integrada: Docker Swarm obrigatório e Portainer como stack

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0084 |
| Slug | 0084-docker-swarm-portainer-stack |
| Status | Complete |
| Effort | 5 |
| Effort updated at | 2026-12-19 |
| Effort rationale | Swarm no install do Docker em três edições, Portainer como stack com migração do contêiner do compose, regra de firewall da Tailscale, doctor, docs e testes. |
| ClickUp Task | 17tr6jhkhm2 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | In Progress |
| Evidence Contract | 1 |
| Interface para pessoas | Não (sem tela nova; ficha do item, plano e doctor existentes) |
| Atualizada em | 2026-12-19 |


## Ato I — Definir

### 1. Problema e resultado

#### Problema

Ordem do Luiz em 19/12/2026: "vamos obrigatoriamente usar docker swarm na maquina, nao me venha com compose up".

Hoje o SetupVibe só inicia o Swarm na edição Server, e só quando a pessoa responde que a máquina é manager (`--manager`) ou entra num cluster (`--join`) (`swarmSteps` em `shared/auto/plan.ts`). O Portainer (`method: compose` em `linux/inventory.json` e `server/inventory.json`) sobe com `docker compose -f ~/.setupvibe/portainer/compose.yml up -d`, com a porta 9443 presa em `127.0.0.1` fora das máquinas locais.

#### Resultado desejado

Nas edições Linux, Remote e Server, instalar o Docker deixa a máquina num Swarm ativo: `docker swarm init` quando o nó não está em nenhum Swarm (na Server, `--join` continua entrando num cluster existente), e a rede overlay `network_swarm_public`. O Portainer sobe com `docker stack deploy`, no padrão da stack do Stacksfy (`agent` global e `portainer` no manager, volume `portainer_data`). Na Linux local a porta 9443 é publicada. Na Remote e na Server ela é publicada em modo host e uma regra no `DOCKER-USER` só aceita a 9443 pela interface `tailscale0`. Nenhum item do SetupVibe roda `docker compose up`. O macOS fica sem Portainer.

#### Métricas de sucesso

- `docker info --format '{{.Swarm.LocalNodeState}}'` devolve `active` depois do item `docker` nas três edições.
- `docker stack services portainer` lista `portainer_agent` e `portainer_portainer` com réplicas prontas.
- `grep -rn "compose up" shared/ linux/ server/ remote/` não acha passo de instalação.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura de `shared/auto/plan.ts` (`configSteps` do Portainer, `PORTAINER_TAKEOVER`, `dockerDaemonStep`, `swarmSteps`), `shared/commands/swarm.ts`, `linux/inventory.json` e `server/inventory.json`.
- Stack de referência: `stacksfy/skills/stacksfy-portainer-v2/assets/stack.yaml` (Portainer 2.45.5, agent global, `-H tcp://tasks.agent:9001 --tlsskipverify`, volume `portainer_data`, rede `network_swarm_public`).
- Docker: publicação em modo `ingress` não aceita IP; modo `host` publica no nó; o Docker grava as próprias regras do iptables e ignora o UFW, e a cadeia `DOCKER-USER` é o lugar documentado para filtrar.

#### Fontes e contexto consultados

Specs do Docker e do Portainer anteriores, memória do Hub sobre Swarm no Stacksfy.

#### Documentação consultada

https://docs.docker.com/engine/swarm/ , https://docs.docker.com/engine/network/packet-filtering-firewalls/ , https://docs.portainer.io/start/install-ce/server/swarm/linux

#### Artefatos de pesquisa armazenados

- `research/resumo.md`: decisões e fontes da seção 2.

#### Dúvidas respondidas

- Edições: Linux, Remote e Server (escolha do Luiz em 19/12/2026). macOS sem Portainer.
- Acesso remoto: sem porta aberta na internet; só pela Tailscale (escolha do Luiz em 19/12/2026).

#### Dúvidas abertas

Nenhuma.

### 3. Escopo e atores

#### Incluído

- Passos `swarm-init` e `swarm-network` no install do item `docker` (e no `auto`) nas edições Linux, Remote e Server, com `skipIf` quando o nó já está ativo; na Server, `--join` continua valendo e pula o init.
- Método `stack` (ou ramo do `compose` renomeado) para o Portainer: grava `~/.setupvibe/portainer/stack.yml`, cria o volume ou reaproveita os dados, e roda `docker stack deploy -c stack.yml portainer`.
- Migração: o contêiner `portainer` do compose (SetupVibe 2 até a dev.96) e o do SetupVibe 1 saem; os dados de `~/.setupvibe/portainer/data` e `~/.setupvibe/portainer_data` vão para o volume `portainer_data` quando ele está vazio; o `compose.yml` antigo é apagado.
- Firewall na Remote e na Server: regra no `DOCKER-USER` (iptables e ip6tables) que descarta a 9443 fora da `tailscale0`, persistida por uma unidade systemd do SetupVibe; a remoção do Portainer tira a regra.
- Verify do Portainer pelo serviço da stack; remoção por `docker stack rm portainer`.
- Doctor: achado quando o Docker está instalado e o Swarm não está ativo, e quando a regra da 9443 falta na Remote ou na Server.
- macOS: Portainer `unsupported` com motivo.
- Textos do item, guia, kit `devops`, manuais por edição e páginas de `docs/` (spec 0083) que citam compose.

#### Fora de escopo

- Traefik e domínio para o Portainer.
- Windows e WSL (o Portainer no WSL é o da Remote dentro da distro).

#### Atores

Pessoa que usa Docker numa máquina Linux, VPS ou servidor; mantenedor do inventário.

### 4. Princípios e restrições do projeto

Idempotência, dry-run fiel, nada exposto na internet sem pedido, dados do Portainer preservados, mesmo dado na TUI, na web, na CLI e no MCP.

### 5. Histórias de usuário

#### US-001 — Swarm ao instalar o Docker (P1)

Como pessoa que instala o Docker pelo SetupVibe, quero a máquina num Swarm ativo com a rede `network_swarm_public`, para subir stacks como no Stacksfy.

#### US-002 — Portainer como stack (P1)

Como pessoa que usa o Portainer, quero que ele suba como stack do Swarm, com meus dados preservados de quem já tinha o contêiner do compose.

#### US-003 — Portainer fechado na VPS (P1)

Como pessoa com VPS ou servidor, quero o Portainer acessível só pela Tailscale.

### 6. Cenários BDD de aceite

#### AC-001 — Swarm no install do Docker

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-001 @NFR-002 @AC-001
Feature: Swarm ao instalar o Docker

  Scenario: Nó fora de Swarm
    Given o Docker instalado numa máquina Linux, Remote ou Server fora de Swarm
    When rodo install docker
    Then o plano tem swarm-init e swarm-network depois do daemon
    And numa segunda execução os dois passos são pulados
```

#### AC-002 — Portainer pela stack

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-001 @NFR-002 @AC-002
Feature: Portainer como stack

  Scenario: Instalação limpa
    Given o Swarm ativo
    When rodo install portainer
    Then o SetupVibe grava ~/.setupvibe/portainer/stack.yml e roda docker stack deploy -c stack.yml portainer
    And nenhum passo roda docker compose
```

#### AC-003 — Migração do contêiner do compose

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-001 @NFR-002 @AC-003
Feature: Migração

  Scenario: Contêiner portainer do compose com dados
    Given o contêiner portainer do compose e dados em ~/.setupvibe/portainer/data
    When rodo install portainer
    Then os dados vão para o volume portainer_data vazio, o contêiner sai e a stack sobe com eles
```

#### AC-004 — Porta só pela Tailscale

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-001 @NFR-002 @AC-004
Feature: Portainer fechado na VPS

  Scenario: Remote e Server
    Given a edição remote ou server
    When rodo install portainer
    Then a regra do DOCKER-USER descarta a 9443 fora da tailscale0 em iptables e ip6tables e fica persistida
    And na edição linux local a regra não é criada
```

#### AC-005 — Remoção e doctor

**Cobre**: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002

```gherkin
@US-001 @US-002 @US-003 @FR-001 @FR-002 @FR-003 @FR-004 @FR-005 @FR-006 @NFR-001 @NFR-002 @AC-005
Feature: Remoção e diagnóstico

  Scenario: Remover o Portainer
    When rodo remove portainer
    Then o SetupVibe roda docker stack rm portainer, tira a regra da 9443 e mantém o volume portainer_data
  Scenario: Swarm inativo
    Given o Docker instalado e o Swarm inativo
    When rodo doctor
    Then aparece o achado com a correção install docker
```

### 7. Requisitos

#### Funcionais

- **FR-001**: o item `docker` nas edições linux, remote e server inclui `swarm-init` (pulado com o nó ativo ou com `--join`) e `swarm-network`.
- **FR-002**: o Portainer sobe por `docker stack deploy` com a stack do padrão Stacksfy; nenhum passo de instalação do SetupVibe roda `docker compose`.
- **FR-003**: migração dos dados e do contêiner do compose e do SetupVibe 1 para o volume `portainer_data`.
- **FR-004**: regra do `DOCKER-USER` para a 9443 só pela `tailscale0` na Remote e na Server, persistida e removida com o item.
- **FR-005**: verify, remoção e doctor do Swarm e da stack.
- **FR-006**: textos, guias, kit, manuais e páginas de `docs/` sem compose para o Portainer.

#### Não funcionais

- **NFR-001**: testes sem rede em `shared/tests/docker-swarm.test.ts` cobrem FR-001 a FR-005. **Verificação**: `bun test shared/tests/docker-swarm.test.ts`.
- **NFR-002**: `bun run validate` e `docs:coverage` verdes. **Verificação**: `bun run validate && bun run docs:coverage`.

#### Erros e casos-limite

- Swarm em outro nó como worker: o Portainer não sobe (precisa de manager) e o plano diz isso.
- Sem Tailscale instalado na Remote ou na Server: o Portainer sobe com a regra, e o plano avisa que o acesso depende da Tailscale ou de túnel SSH até a máquina.
- `docker swarm init` com várias interfaces pede `--advertise-addr`: o SetupVibe usa o IP da rota padrão quando a pessoa não informou.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| N/A | N/A | Projeto Bun sem especialista instalado | N/A |

#### Contexto existente

`swarmSteps` e `dockerDaemonStep` em `shared/auto/plan.ts`; `configSteps` do Portainer com `PORTAINER_TAKEOVER`; `shared/commands/swarm.ts` (`swarm token`); `shared/ops/inventory-ops.ts` (remoção) e `shared/ops/maintenance.ts` (doctor).

#### Arquitetura e módulos

Dados em `linux/inventory.json` e `server/inventory.json` (Portainer com método `stack`, `unix` só Linux; macOS `unsupported`); passos em `shared/auto/plan.ts`; remoção e doctor em `shared/ops/`; schema em `shared/inventory.schema.json` se o método novo pedir.

#### Migrations

Não há banco.

#### Models

Não há.

#### Controllers e casos de uso

`install`, `auto`, `remove`, `check`, `doctor`, `show`.

#### Views e experiência

TUI e web mostram o plano e a ficha pelos mesmos módulos.

#### Queries e repositórios

Não há.

#### Jobs e processamento assíncrono

Não há.

#### Estrutura de arquivos

Teste novo `shared/tests/docker-swarm.test.ts`; testes existentes do Portainer e do auto atualizados.

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Stack | `portainer` | `~/.setupvibe/portainer/stack.yml`, volume `portainer_data` | item `portainer` |
| Regra | `DOCKER-USER` 9443 | só `tailscale0`; Remote e Server | item `portainer` |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Nó Docker | inativo | install docker | Swarm ativo | `--join` entra no cluster informado |
| Portainer | contêiner do compose | install portainer | stack | dados preservados |

#### Migração e retenção

Volume `portainer_data` mantido na remoção.

### 10. Interfaces e contratos

#### Interface para pessoas

Não se aplica: sem tela nova.

#### Stack e convenções de interface

TUI e web existentes.

#### Telas e responsabilidades

Não se aplica.

#### Contratos

Passos `swarm-init`, `swarm-network`, `portainer` e `portainer:firewall` no plano.

### 11. Estratégia TDD

`shared/tests/docker-swarm.test.ts` sem rede: passos do plano por edição e variante, migração, regra, remoção e doctor. RED antes do código.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001 | Unidade | `shared/tests/docker-swarm.test.ts` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-002 | AC-002 | Unidade | `shared/tests/docker-swarm.test.ts` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-003 | AC-003 | Unidade | `shared/tests/docker-swarm.test.ts` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-004 | AC-004 | Unidade | `shared/tests/docker-swarm.test.ts` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-005 | AC-005 | Unidade | `shared/tests/docker-swarm.test.ts` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| FR-006 | AC-002 | Revisão | `grep -rn "compose up"` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| NFR-001 | AC-001 | Unidade | `bun test shared/tests/docker-swarm.test.ts` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |
| NFR-002 | AC-005 | Regressão | `bun run validate` | Passed: bun run validate 1968 pass, 0 fail; docs:coverage 100% (2026-12-19) |

### 13. Validações

```bash
(cd setupvibe && bun test shared/tests/docker-swarm.test.ts)
(cd setupvibe && bun run validate)
(cd setupvibe && bun run docs:coverage)
```

Em máquina real (VM Debian 13): `install docker portainer` na Remote, Swarm ativo, stack pronta, 9443 fechada fora da Tailscale.

#### Gate do Ato I — Definição

Passed: escopo e escolhas do Luiz registrados em 19/12/2026.

#### Gate do Ato II — Plano

Passed: plano técnico e tarefas revisados em 19/12/2026.

#### Gate do Ato III — Entrega

Passed: tarefas fechadas com evidência, validate 1968 pass e 0 fail, docs:coverage 100% com a linha github, teste em contêiner Debian 13 com systemd verde (19/12/2026).

### 14. Tarefas

- [x] T001 [TEST] [TDD] [US-001] Escrever testes do Swarm no install do Docker em `shared/tests/docker-swarm.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, AC-001 — Depends: none
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: RED antes do código no lote 8; GREEN com 12 casos, inclusive o estado exato do Swarm (56790e1).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T001","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","AC-001"],"files":["shared/tests/docker-swarm.test.ts"],"commands":[{"run":"bun test shared/tests/docker-swarm.test.ts","exit":0}]} -->

- [x] T002 [TEST] [TDD] [US-002] Escrever testes da stack e da migração do Portainer em `shared/tests/docker-swarm.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, AC-002, AC-003 — Depends: none
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Stack no padrão Stacksfy e migração verdes (625cac7).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T002","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","AC-002","AC-003"],"files":["shared/tests/docker-swarm.test.ts"],"commands":[{"run":"bun test shared/tests/docker-swarm.test.ts","exit":0}]} -->

- [x] T003 [TEST] [TDD] [US-003] Escrever testes da regra da Tailscale, da remoção e do doctor em `shared/tests/docker-swarm.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, AC-004, AC-005 — Depends: none
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Regra DOCKER-USER, remoção e doctor verdes (625cac7).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T003","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","AC-004","AC-005"],"files":["shared/tests/docker-swarm.test.ts"],"commands":[{"run":"bun test shared/tests/docker-swarm.test.ts","exit":0}]} -->

- [x] T004 [CODE] [US-001] Implementar Swarm, stack, migração, regra, remoção e doctor em `shared/auto/plan.ts`, `shared/ops/inventory-ops.ts`, `shared/ops/maintenance.ts`, `linux/inventory.json` e `server/inventory.json` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004, AC-005 — Depends: T001, T002, T003
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Swarm, stack, migração, regra, remoção e doctor (625cac7, 56790e1).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T004","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","AC-001","AC-002","AC-003","AC-004","AC-005"],"files":["shared/auto/plan.ts","shared/ops/inventory-ops.ts","shared/ops/maintenance.ts","linux/inventory.json","server/inventory.json"],"commands":[{"run":"bun test shared/tests/docker-swarm.test.ts","exit":0}]} -->

- [x] T005 [DOC] [US-002] Atualizar `shared/guides/portainer.json`, `shared/guides/docker.json`, `shared/bundles.json`, manuais por edição e páginas `docs/itens/devops/` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, AC-002 — Depends: T001, T002, T003, T004
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Guias, kit devops, manuais e páginas sem compose (625cac7).
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T005","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","AC-002"],"files":["shared/guides/portainer.json","shared/guides/docker.json","shared/bundles.json","docs/itens/devops/portainer.md"],"commands":[{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T006 [TEST] [US-001] Rodar `bun run validate`, `docs:coverage` e o teste em VM Debian 13 em `shared/tests/docker-swarm.test.ts` — Refs: US-001, US-002, US-003, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, NFR-001, NFR-002, AC-001, AC-002, AC-003, AC-004, AC-005 — Depends: T004, T005
  - [x] **PREP**: Ler o código citado e a spec.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-swarm.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Contêiner Debian 13 com systemd: swarm active, stack 1/1, HTTPS 200 na 9443, regra na tailscale0, remove mantém o volume, migração do compose com dados; a VM foi trocada pelo contêiner systemd do repositório.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

  <!-- specsfy:evidence {"task":"T006","refs":["US-001","US-002","US-003","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","NFR-001","NFR-002","AC-001","AC-002","AC-003","AC-004","AC-005"],"files":["shared/tests/docker-swarm.test.ts","scripts/container-test.ts","DEBIAN.md"],"commands":[{"run":"bun run scripts/container-test.ts --system debian:13 --edition server --as-root --light --profile none -- --only docker,portainer","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

Lote único de código com o agy `gemini-4-neon-medium`: T001, T002, T003, T004 e T005. T006 pelo orquestrador.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

Docker Engine com Swarm; Tailscale para o acesso na Remote e na Server.

#### Riscos

- Regra do iptables perdida no reboot ou no restart do Docker: a unidade systemd reaplica depois do `docker.service`.
- Teste de Swarm real não roda em contêiner: a prova final é em VM.

#### Suposições

Portainer 2.45.x aceita `-H tcp://tasks.agent:9001 --tlsskipverify` como na stack do Stacksfy.

### 17. Decisões

- Swarm em Linux, Remote e Server; macOS sem Portainer.
- Portainer sem porta aberta fora da Tailscale na Remote e na Server.

### 18. Definition of Done

T001 a T006 marcadas, testes verdes, prova em VM registrada e Delivery Gate Passed.
