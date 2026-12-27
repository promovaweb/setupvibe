# Especificação integrada: Proxmox VE: administração do nó

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0106 |
| Slug | 0106-proxmox-no |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0105 com a administração do próprio nó: um módulo de lógica novo, uns vinte commands, dez rotas de leitura, as operações de escrita, duas tools no MCP, uma página nova na web com três diálogos, mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Parar um serviço, reiniciar um nó ou perder o quórum derruba a conexão ou o cluster, e os registros do sistema podem trazer segredo. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqvy |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (página do nó na web e a tela do nó na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0105 deixaram o SetupVibe 2 operar máquinas, discos, redes,
armazenamentos, acesso, firewall, cluster, imagens e discos físicos do
Proxmox. O nó em si continua uma caixa fechada: o operador vê o nome, o
estado e o uso, mas não sabe se há atualização pendente, se um serviço
caiu, quando o certificado vence, o que o registro do sistema diz nem por
que uma tarefa falhou, e para reiniciar o nó precisa da interface do
Proxmox ou do terminal. O Luiz pediu em 23/12/2026 o "suport total para
manipulação do proxmox tanto por api quando local" e "tudo que for
possivel fazer", e em 26/12/2026 mandou seguir o programa até o fim.

#### Resultado desejado

O operador vê o estado completo de cada nó, age sobre os serviços, mantém a
lista de pacotes em dia, ajusta DNS e fuso, acompanha certificados,
registros e tarefas, e reinicia ou desliga o nó, pela CLI, pela API, pelo
MCP, pela web e pela TUI, sem derrubar a própria conexão nem o cluster por
engano.

#### Métricas de sucesso

- Uma tarefa que falhou é encontrada e lida, com o registro, sem abrir a
  interface do Proxmox.
- Um nó com atualização pendente, serviço parado ou certificado perto de
  vencer aparece marcado, com símbolo, cor e palavra.
- Nenhuma superfície para um serviço essencial, e um agente pelo MCP não
  reinicia nem desliga um nó.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0105 em 27/12/2026:
  `shared/proxmox/resources.ts` lê os nós com estado e uso;
  `shared/proxmox/cluster.ts` lê o quórum (spec 0103);
  `shared/proxmox/console.ts` abre o console do nó (spec 0098, o único
  command de `proxmox node` até aqui); `shared/proxmox/actions.ts` acompanha
  tarefas. Não há leitura de serviços, de atualizações, de DNS, de hora, de
  certificados, de registros nem do histórico de tarefas, e não há energia
  do nó.
- As specs 0103 a 0105 mostraram que nem toda rota do Proxmox serve a um
  token e que os privilégios reais diferem da documentação; o lote 1
  confere nos fontes do `pve-manager` (`PVE/API2/Nodes.pm`, `Services.pm`,
  `APT.pm`, `Tasks.pm`, `Certificates.pm`).

#### Fontes e contexto consultados

- `specs/completed/0098-*` (console), `0103-proxmox-cluster/` e
  `0105-proxmox-discos/`, com os relatórios.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET /nodes/{node}/status`, `version`,
  `subscription` e `apt/repositories`; `GET .../services` e `POST
  .../services/{service}/{start,stop,restart,reload}`; `GET` e `POST
  .../apt/update`, `GET .../apt/changelog`; `GET` e `PUT .../dns` e
  `.../time`; `GET .../certificates/info`; `GET .../journal` e
  `.../syslog`; `GET .../tasks`, `.../tasks/{upid}/status` e
  `.../tasks/{upid}/log`; `POST .../status` com `command` `reboot` ou
  `shutdown`.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: estado, serviços, atualizações (lista e guia), DNS, hora,
  certificados (leitura), registros, tarefas e energia ficam nesta spec.
  Instalar atualizações, ACME, assinatura, repositórios (mudar), hosts,
  relatório do sistema e ligar por rede ficam fora (DEC-001).
- Instalar atualizações: o Proxmox faz isso por um terminal interativo; o
  SetupVibe mostra o guia e o comando, e o console do nó da spec 0098
  executa (DEC-003).
- Agente: o MCP lê tudo, age sobre serviço não essencial, atualiza a lista
  e muda DNS e fuso, com plano por padrão; não tem energia nem serviço
  essencial (DEC-004).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- O estado detalhado do nó, a assinatura e os repositórios.
- Serviços: listar, iniciar, parar, reiniciar e recarregar.
- Atualizações: listar, atualizar a lista, ler as notas e o guia de
  instalação.
- DNS, hora e fuso: ler e mudar (o fuso e os servidores de nomes).
- Certificados: ler.
- Registros do sistema e tarefas do nó, com o registro de cada tarefa.
- Reiniciar e desligar o nó.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Instalar atualizações pelo SetupVibe e acompanhar o terminal do `apt`.
- Certificados: enviar um próprio, ACME e renovação.
- Assinatura: registrar a chave. Repositórios: ligar, desligar e trocar.
- Arquivo de hosts, relatório do sistema e ligar o nó pela rede.
- Parar e iniciar todas as máquinas do nó de uma vez.
- Acertar a hora à mão (o nó usa sincronização).

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidores Proxmox VE 8 ou superior, alcançados pela rede ou no próprio
  nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção são a
  energia do nó e os serviços essenciais, que o MCP não tem. Os registros
  aparecem no MCP como últimas linhas com filtro de tempo.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente. Registros do sistema podem trazer segredo e saem
  mascarados.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`, `systemctl` ou `apt`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver o nó por dentro (P1)

Como operador, quero ver o estado completo do nó, os serviços, as
atualizações, os certificados, os registros e as tarefas, para saber o que
precisa de atenção.

**Por que P1**: sem a leitura, não há diagnóstico.
**Teste independente**: `node task list --errors --json` devolver as
tarefas com falha do nó.
**Requisitos**: FR-001, NFR-001, NFR-002

#### US-002 — Agir sobre o nó sem derrubá-lo por engano (P1)

Como operador, quero reiniciar um serviço, atualizar a lista de pacotes,
ajustar DNS e fuso e reiniciar o nó, sem cortar a minha própria conexão nem
o quórum do cluster sem saber.

**Por que P1**: é a ação que a spec entrega.
**Teste independente**: `node service stop pveproxy` recusar, e
`node power reboot` só enviar com o nome digitado.
**Requisitos**: FR-002, FR-003, FR-004, NFR-001, NFR-003

#### US-003 — Ter tudo em todas as superfícies (P1)

Como operador, quero o nó na API, no MCP, na web e na TUI, para operar de
onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_node` e `proxmox_node_action`
aparecem no MCP, a página do nó na web e a tela na TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Ler o estado detalhado de um nó

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Estado do nó

  Scenario: resumo
    When o operador roda "proxmox node show pve1 --json"
    Then a saída traz a versão do Proxmox, o kernel, o processador, a carga, a memória, a troca, o disco raiz, o tempo ligado e se há reinício pendente por kernel novo

  Scenario: assinatura e repositórios
    Then a saída traz o estado da assinatura e os repositórios de pacotes, com o aviso de repositório de empresa sem assinatura

  Scenario: DNS, hora e certificados
    When o operador roda "proxmox node dns show pve1", "proxmox node time show pve1" e "proxmox node certificate list pve1"
    Then cada saída traz os servidores e o domínio de busca, o fuso e a hora do nó, e os certificados com emissor, nomes, validade e dias que faltam
```

#### AC-002 — Listar os serviços e as atualizações

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Serviços e pacotes

  Scenario: serviços
    When o operador roda "proxmox node service list pve1 --json"
    Then a saída traz cada serviço com o nome, a descrição, o estado, se sobe no boot e se é essencial para a conexão

  Scenario: atualizações pendentes
    When o operador roda "proxmox node update list pve1 --json"
    Then a saída traz cada pacote com a versão instalada, a nova, a origem e se pede reinício

  Scenario: notas de um pacote
    When o operador roda "proxmox node update changelog pve-manager --node pve1"
    Then a saída traz as notas da versão nova

  Scenario: nada pendente
    Then a saída diz que o nó está em dia e quando a lista foi atualizada
```

#### AC-003 — Ler os registros e as tarefas do nó

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Registros e tarefas

  Scenario: últimas linhas
    When o operador roda "proxmox node log pve1 --lines 50"
    Then a saída traz as 50 últimas linhas do registro do sistema, com segredos mascarados

  Scenario: filtro por tempo e serviço
    When o operador passa "--since 1h" e "--service pveproxy"
    Then só as linhas desse período e desse serviço aparecem

  Scenario: tarefas
    When o operador roda "proxmox node task list pve1 --errors --limit 20 --json"
    Then a saída traz as tarefas com falha, com o tipo, o alvo, o usuário, o início, a duração e o estado

  Scenario: uma tarefa
    When o operador roda "proxmox node task show <UPID>"
    Then a saída traz o estado e as últimas linhas do registro da tarefa
```

#### AC-004 — Leitura que falha

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-004
Feature: Erros de leitura

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                                              | motivo                              |
      | proxmox node show nada                               | o nó não existe, com os que existem |
      | proxmox node update changelog nada --node pve1       | o pacote não está na lista          |
      | proxmox node log pve1 --lines 0                      | o número de linhas é inválido       |
      | proxmox node log pve1 --since ontem                  | o período é inválido                |
      | proxmox node task show abc                           | o identificador é inválido          |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: nó offline
    Then o command diz que o nó não responde, sem travar
```

#### AC-005 — Iniciar, reiniciar e recarregar um serviço

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Serviços

  Scenario: plano
    When o operador roda "proxmox node service restart chrony --node pve1 --dry-run"
    Then o plano mostra o serviço, o estado atual e o que acontece, e nada é enviado

  Scenario: execução
    When o operador confirma com "--yes"
    Then a requisição é POST /nodes/pve1/services/chrony/restart
    And o command acompanha a tarefa do Proxmox até o fim

  Scenario Outline: as outras ações
    When o operador roda "proxmox node service <ação> chrony --node pve1 --yes"
    Then a requisição é POST /nodes/pve1/services/chrony/<ação>

    Examples:
      | ação   |
      | start  |
      | stop   |
      | reload |

  Scenario: já no estado pedido
    Then iniciar um serviço que já roda diz isso e não envia nada
```

#### AC-006 — Serviços essenciais para a conexão

**Cobre**: US-002, FR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-003 @AC-006
Feature: Serviços essenciais

  Scenario: parar é recusado
    When o operador roda "proxmox node service stop pveproxy --node pve1 --yes"
    Then o command recusa: parar esse serviço derruba a própria conexão, e o caminho é o console do nó

  Scenario: reiniciar pede a opção a mais
    When o operador roda "proxmox node service restart pveproxy --node pve1 --yes"
    Then o command recusa e pede "--allow-essential"

  Scenario: reiniciar com a opção
    When o operador passa "--allow-essential"
    Then a requisição é enviada, e o plano avisa que a conexão pode cair por alguns segundos

  Scenario: lista dos essenciais
    Then pveproxy, pvedaemon, pve-cluster, corosync e sshd são tratados como essenciais
```

#### AC-007 — Atualizar a lista de pacotes e o guia de instalação

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-007
Feature: Atualizações

  Scenario: atualizar a lista
    When o operador roda "proxmox node update refresh pve1 --yes"
    Then a requisição é POST /nodes/pve1/apt/update
    And o command acompanha a tarefa e mostra quantos pacotes ficaram pendentes

  Scenario: guia de instalação
    When o operador roda "proxmox node update plan pve1"
    Then a saída traz os pacotes, se há kernel novo, as máquinas ligadas no nó e o comando para rodar no console do nó

  Scenario: o guia nunca instala
    Then nenhuma requisição de escrita é enviada, com qualquer opção

  Scenario: repositório de empresa sem assinatura
    Then o guia avisa que a atualização da lista vai falhar nesse repositório e mostra como trocar
```

#### AC-008 — Mudar o DNS, a hora e o fuso

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-008
Feature: DNS e hora

  Scenario: plano do DNS
    When o operador roda "proxmox node dns set pve1 --server 1.1.1.1 --server 9.9.9.9 --search casa.lan --dry-run"
    Then o plano mostra o atual e o novo de cada campo

  Scenario: execução do DNS
    When o operador confirma com "--yes"
    Then a requisição é PUT /nodes/pve1/dns com dns1 "1.1.1.1", dns2 "9.9.9.9" e search "casa.lan"

  Scenario: só os servidores mudam
    Then o pedido leva a lista inteira de servidores e o domínio de busca atual, porque o Proxmox apaga o que for omitido

  Scenario: fuso
    When o operador roda "proxmox node time set pve1 --timezone America/Sao_Paulo --yes"
    Then a requisição é PUT /nodes/pve1/time com timezone "America/Sao_Paulo"

  Scenario: nada mudou
    Then um pedido igual ao estado atual diz isso e não envia nada
```

#### AC-009 — Reiniciar e desligar o nó

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-009
Feature: Energia do nó

  Scenario: plano
    When o operador roda "proxmox node power reboot pve1 --dry-run"
    Then o plano mostra as máquinas e os contêineres ligados no nó, o que o Proxmox faz com eles, o estado do quórum e se a conexão passa por esse nó

  Scenario: execução
    When o operador confirma com "--confirm-name pve1"
    Then a requisição é POST /nodes/pve1/status com command "reboot"

  Scenario: desligar
    When o operador roda "proxmox node power shutdown pve1 --confirm-name pve1"
    Then a requisição leva command "shutdown"

  Scenario: sem o nome digitado
    When o operador passa só "--yes"
    Then o command recusa e pede "--confirm-name pve1"
```

#### AC-010 — Energia: quórum e o nó da conexão

**Cobre**: US-002, FR-004, NFR-003

```gherkin
@US-002 @FR-004 @NFR-003 @AC-010
Feature: Proteções de energia

  Scenario: perda de quórum
    Given um cluster de três nós com um já fora
    When o operador pede o reinício de outro
    Then o command recusa: o cluster ficaria sem quórum, e só segue com "--allow-quorum-loss"

  Scenario: nó da conexão
    Given a conexão aponta para o próprio nó
    Then o plano avisa que a conexão cai

  Scenario: sem tarefa para acompanhar
    Then o resultado diz que o pedido foi enviado e que o Proxmox não devolve tarefa para a energia, em qualquer nó

  Scenario: conexão local
    Then o plano avisa que a máquina onde o SetupVibe roda vai reiniciar

  Scenario: nó sem máquinas ligadas
    Then o plano diz que nenhuma máquina está ligada
```

#### AC-011 — Valores recusados antes de enviar

**Cobre**: US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003

```gherkin
@US-002 @FR-002 @FR-003 @FR-004 @NFR-001 @NFR-003 @AC-011
Feature: Validação

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "proxmox node <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita é enviada

    Examples:
      | opções                                              | motivo                                |
      | service restart nada --node pve1                    | o serviço não existe                  |
      | service restart chrony --node nada                  | o nó não existe                       |
      | dns set pve1 --server 999.1.1.1                     | o endereço é inválido                 |
      | dns set pve1 --server 1.1.1.1 --server 2.2.2.2 --server 3.3.3.3 --server 4.4.4.4 | são no máximo três servidores |
      | dns set pve1 --search "casa lan"                    | o domínio é inválido                  |
      | dns set pve1                                        | nada para mudar                       |
      | time set pve1 --timezone Marte/Olimpo               | o fuso não existe                     |
      | power reboot pve1 --confirm-name pve2               | o nome não bate                       |
      | power hibernate pve1                                | a ação não existe                     |

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados
```

#### AC-012 — Nó pela API do serviço

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-012
Feature: Leituras pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/nodes/pve1/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota              |
      | status            |
      | services          |
      | updates           |
      | updates/changelog |
      | dns               |
      | time              |
      | certificates      |
      | log               |
      | tasks             |
      | tasks/detail      |

  Scenario: filtros
    Then "lines", "since", "service", "errors" e "limit" valem na consulta como nas opções dos commands

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — Operações do nó pela API

**Cobre**: US-003, FR-005, NFR-003

```gherkin
@US-003 @FR-005 @NFR-003 @AC-013
Feature: Mudar pela API

  Scenario: operações aceitas
    When o cliente envia as operações de serviço, de atualizar a lista, de DNS, de fuso e de energia
    Then elas entram na fila como as outras do Proxmox

  Scenario: plano
    When o cliente envia uma operação com dry_run
    Then a resposta traz o plano e nada muda

  Scenario: energia sem o nome
    When o cliente envia "proxmox node power reboot" sem "confirm-name"
    Then a operação termina recusada, com o motivo

  Scenario: serviço essencial
    Then parar um serviço essencial termina recusado, com qualquer campo
```

#### AC-014 — API: erros e registros

**Cobre**: US-003, FR-005, NFR-001, NFR-002

```gherkin
@US-003 @FR-005 @NFR-001 @NFR-002 @AC-014
Feature: Erros pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                   | status | código                |
      | a leitura sem sessão                     | 401    | session_required      |
      | a leitura de uma conexão inexistente     | 404    | connection_not_found  |
      | a leitura de um nó inexistente           | 404    | not_found             |
      | o registro com linhas acima do limite    | 400    | invalid_argument      |
      | o detalhe de tarefa sem o identificador  | 400    | invalid_argument      |

  Scenario: registros mascarados
    Then as linhas do registro e das tarefas saem com segredos mascarados e com limite de linhas

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha
```

#### AC-015 — Tools do nó no MCP

**Cobre**: US-003, FR-006, NFR-004

```gherkin
@US-003 @FR-006 @NFR-004 @AC-015
Feature: Nó pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_node" e "proxmox_node_action" aparecem e o total é 99

  Scenario: leitura
    When o cliente chama "proxmox_node" com o recurso "status"
    Then o resultado traz o estado do nó como o command

  Scenario: os outros recursos
    Then "services", "updates", "changelog", "dns", "time", "certificates", "log", "tasks" e "task" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-016 — MCP: ações com plano por padrão e registros limitados

**Cobre**: US-003, FR-006, NFR-002, NFR-003

```gherkin
@US-003 @FR-006 @NFR-002 @NFR-003 @AC-016
Feature: Mudar pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_node_action" para reiniciar um serviço
    Then o resultado é o plano e nada é enviado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then o serviço é reiniciado

  Scenario: as outras ações
    Then atualizar a lista de pacotes, mudar o DNS e mudar o fuso seguem a mesma regra

  Scenario: registros
    Then o recurso "log" devolve as últimas linhas, com filtro de tempo, limite de linhas e segredos mascarados
```

#### AC-017 — MCP: o que não existe, edições e paridade

**Cobre**: US-003, FR-006, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-003 @NFR-004 @AC-017
Feature: Limites no MCP

  Scenario: sem energia nem serviço essencial
    Then o MCP não reinicia nem desliga o nó e não mexe em serviço essencial: o que os pede é recusado com a indicação da CLI, da TUI ou da web

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de "proxmox node" nas quatro edições e nas quatro superfícies

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_node_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                     | motivo                    |
      | um recurso sem ação            | falta a ação              |
      | dry_run falso sem confirm      | falta a confirmação       |
      | o recurso "power"              | o recurso não existe no MCP |
```

#### AC-018 — Web: página do nó

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-018
Feature: Página do nó

  Scenario: abrir
    When o operador clica num nó em /proxmox
    Then a página do nó abre com o resumo: versão, kernel, medidores de processador, memória, troca e disco, tempo ligado, assinatura e reinício pendente

  Scenario: serviços
    Then a aba Serviços mostra a tabela com a coluna ID (o nome do serviço), a descrição, o estado e se é essencial

  Scenario: atualizações
    Then a aba Atualizações mostra os pacotes pendentes, quando a lista foi atualizada e o guia de instalação com o comando do nó

  Scenario: registros e tarefas
    Then a aba Registros mostra as últimas linhas com filtro, e a aba Tarefas mostra a tabela com a linha como link para o detalhe e o registro da tarefa
```

#### AC-019 — Web: serviços, DNS, hora e energia

**Cobre**: US-003, FR-004, FR-007, NFR-003

```gherkin
@US-003 @FR-004 @FR-007 @NFR-003 @AC-019
Feature: Mudar pela web

  Scenario: ação de serviço
    When o operador reinicia um serviço
    Then o plano aparece e a operação "proxmox node service restart" é enviada

  Scenario: serviço essencial
    Then parar um serviço essencial fica desligado com o motivo, e reiniciar pede o toggle que envia "allow-essential"

  Scenario: DNS e fuso
    Then os formulários mostram o valor atual, o botão de atualizar liga quando algo mudou, e a operação leva só o que mudou

  Scenario: energia
    Then Reiniciar e Desligar mostram as máquinas ligadas e pedem o nome do nó digitado antes de enviar "confirm-name"
```

#### AC-020 — Web: estados e proteções

**Cobre**: US-003, FR-004, FR-007, NFR-001, NFR-002, NFR-003

```gherkin
@US-003 @FR-004 @FR-007 @NFR-001 @NFR-002 @NFR-003 @AC-020
Feature: Estados

  Scenario: perda de quórum
    Then o plano recusado mostra o motivo e o toggle que envia "allow-quorum-loss", com o aviso

  Scenario: certificado perto de vencer
    Then o certificado com menos de 30 dias vem marcado com símbolo, cor e palavra

  Scenario: registros
    Then as linhas saem mascaradas, em fonte mono, com rolagem na própria caixa e sem atualizar sozinhas quando o operador rolou para cima

  Scenario: estados
    Then as telas tratam carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó offline, nó em dia, plano, plano recusado, executando, conexão perdida depois de reiniciar, erro do Proxmox e resultado
```

#### AC-021 — TUI: tela do nó

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-021
Feature: Nó na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do nó
    Then a tela mostra o resumo com medidores, e as partes de serviços, atualizações, rede e hora, certificados, registros e tarefas

  Scenario: serviços
    Then a lista de serviços traz o estado com símbolo, cor e palavra, e a marca de essencial

  Scenario: registros e tarefas
    Then os registros mostram as últimas linhas com filtro, e a tarefa selecionada mostra o registro dela
```

#### AC-022 — TUI: serviços, DNS, hora e energia

**Cobre**: US-003, FR-004, FR-008, NFR-003

```gherkin
@US-003 @FR-004 @FR-008 @NFR-003 @AC-022
Feature: Mudar pela TUI

  Scenario: ação de serviço
    When o operador reinicia um serviço
    Then a ação segue plano, confirmação, progresso e resultado

  Scenario: energia
    Then reiniciar e desligar pedem o nome do nó digitado, e a confirmação comum não basta

  Scenario: serviço essencial
    Then parar um serviço essencial aparece desligado com o motivo

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-008, NFR-001, NFR-002, NFR-003, NFR-004

```gherkin
@US-003 @FR-008 @NFR-001 @NFR-002 @NFR-003 @NFR-004 @AC-023
Feature: Teclas na TUI

  Scenario: barra e ajuda
    Then as teclas novas aparecem na barra de teclas e na ajuda, e nenhuma tecla antiga da aba deixa de funcionar

  Scenario: paridade
    Then os commands novos têm a tecla da TUI em "shared/parity.ts"

  Scenario: registros mascarados
    Then as linhas dos registros saem com segredos mascarados

  Scenario: quadros de referência
    Then o resumo do nó, os serviços, as atualizações e as tarefas têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox node show`, `service list`, `update list` e `changelog`, `dns show`, `time show`, `certificate list`, `log`, `task list` e `task show` devem ler o estado detalhado do nó, a assinatura e os repositórios, os serviços, as atualizações pendentes com as notas, o DNS, a hora, os certificados com a validade, os registros do sistema e as tarefas com o registro de cada uma.
- **FR-002**: `proxmox node service start`, `stop`, `restart` e `reload` devem agir sobre um serviço do nó, com plano, a recusa de parar um serviço essencial para a conexão e a opção a mais para reiniciá-lo.
- **FR-003**: `proxmox node update refresh` e `plan`, `dns set` e `time set` devem atualizar a lista de pacotes, mostrar o guia de instalação sem instalar nada, e mudar o DNS e o fuso com o valor atual e o novo no plano.
- **FR-004**: `proxmox node power reboot` e `shutdown` devem reiniciar e desligar o nó com o nome digitado, mostrando as máquinas ligadas, o quórum e se a conexão passa pelo nó, e recusar a perda de quórum sem a opção a mais.
- **FR-005**: A API do serviço deve ler em `GET /api/v1/proxmox/:connection/nodes/:node/{status,services,updates,updates/changelog,dns,time,certificates,log,tasks,tasks/detail}`, aceitar as escritas em `POST /api/v1/operations` e descrever tudo no OpenAPI.
- **FR-006**: O MCP deve registrar `proxmox_node` (leitura, com os registros como últimas linhas com filtro de tempo) e `proxmox_node_action` (serviço não essencial, atualizar a lista, DNS e fuso, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox, sem energia nem serviço essencial.
- **FR-007**: A web deve ter a página do nó, com o resumo, os serviços, as atualizações, a rede e a hora, os certificados, os registros e as tarefas, e as ações de serviço, de DNS, de fuso e de energia.
- **FR-008**: A aba Proxmox da TUI deve ter a tela do nó com as mesmas partes e ações, cada ação com plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o nó, o serviço, o pacote ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.
- **NFR-002**: os registros do sistema e das tarefas saem com segredos mascarados e com limite de linhas em toda superfície; no MCP vêm como últimas linhas com filtro de tempo, nunca como fluxo.
- **NFR-003**: nenhuma ação derruba a conexão ou o cluster em silêncio: parar um serviço essencial é recusado, reiniciá-lo e perder o quórum pedem a opção a mais, a energia pede o nome do nó digitado, e o MCP não tem energia nem serviço essencial.
- **NFR-004**: paridade: o teste de paridade cobre os commands de `proxmox node` nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Serviço essencial para a conexão (`pveproxy`, `pvedaemon`, `pve-cluster`,
  `corosync`, `sshd`): parar é recusado sempre; reiniciar e recarregar
  pedem `--allow-essential`, e o plano avisa que a conexão pode cair.
- Serviço que já está no estado pedido: dito, sem envio.
- Atualizar a lista com repositório de empresa sem assinatura: a tarefa do
  Proxmox falha nesse repositório; o erro chega inteiro e o guia mostra o
  caminho.
- Guia de instalação: nunca instala; mostra os pacotes, o kernel novo, as
  máquinas ligadas e o comando, e aponta o console do nó.
- DNS: até três servidores, IPv4 ou IPv6, e um domínio de busca; pedido
  igual ao atual não envia nada.
- Fuso: precisa existir na lista do sistema; a hora em si não é acertada à
  mão.
- Certificado vencido ou a menos de 30 dias: marcado na leitura.
- Registros: limite de linhas por pedido (padrão 100, máximo 5000), filtro
  por período (`15m`, `2h`, `1d`) e por serviço; segredos mascarados; nó
  sem `Sys.Syslog` no token: permissão negada com o privilégio.
- Tarefas: filtro por erro, tipo, usuário, período e limite; o registro de
  uma tarefa vem com as últimas linhas.
- Energia: nome do nó digitado; o plano lista as máquinas e os contêineres
  ligados e o que o Proxmox faz com eles (desliga, com o tempo de espera
  de cada um; com alta disponibilidade, migra ou congela conforme a
  política); reinício que tira o quórum é recusado sem
  `--allow-quorum-loss`; quando a conexão passa pelo nó, o command avisa e
  segue; o Proxmox não devolve tarefa para a energia em nenhum nó
  (DEC-009).
- Conexão local: reiniciar o nó reinicia a máquina onde o SetupVibe roda; o
  plano diz isso.
- Nó offline: as leituras falham com a causa, sem travar.
- Rota que não serve a um token ou privilégio diferente da documentação: o
  lote 1 confere nos fontes e registra.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0105 é a base: transporte,
conexões, a leitura dos nós e dos guests, o quórum do cluster, o console do
nó e o acompanhamento de tarefas.

#### Arquitetura e módulos

- `shared/proxmox/node.ts`: a leitura do estado, dos serviços, das
  atualizações, do DNS, da hora, dos certificados, dos registros e das
  tarefas, e os planos e a execução das ações de serviço, de pacotes, de
  DNS, de fuso e de energia, com as proteções.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox node`, ao
  lado do `proxmox node console` que já existe.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Rotas de leitura sob `/nodes/:node/`: `status`, `services`, `updates`,
`updates/changelog`, `dns`, `time`, `certificates`, `log`, `tasks` e
`tasks/detail`. As escritas são operações em `POST /api/v1/operations`,
como as outras do Proxmox. Não há rota de escrita própria. Os registros
não têm fluxo: cada leitura devolve as últimas linhas, com limite.

#### Views e experiência

Web: `NodePage`, `NodeServiceDialog`, `NodeNetworkDialog` e
`NodePowerDialog` em `web/src/modules/proxmox/`, com a rota
`/proxmox/:connection/node/:node`. TUI: `shared/tui/proxmox-node.ts`,
ligado em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

As ações de serviço, a atualização da lista de pacotes e a energia devolvem
uma tarefa do Proxmox. O command acompanha cada uma como as outras
operações longas do módulo, menos a energia do nó da conexão, que não tem
como ser acompanhada.

#### Estrutura de arquivos

```text
shared/proxmox/node.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-node}.ts
shared/tests/proxmox-{node,node-write,node-api,node-mcp}.test.ts
shared/tests/tui-proxmox-node.test.ts
web/src/modules/proxmox/{NodePage,NodeServiceDialog}.tsx
web/src/modules/proxmox/{NodeNetworkDialog,NodePowerDialog}.tsx
web/src/modules/proxmox/node-messages.ts
web/tests/modules/proxmox-node.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O estado, os registros e as tarefas vivem no nó do
Proxmox.

#### Estados e transições

Um serviço está rodando, parado ou com falha. Uma ação passa por plano,
confirmação, tarefa do Proxmox e resultado. O nó reiniciado fica sem
resposta até voltar.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe. As linhas de registro não são guardadas.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a página do nó na web e a tela do nó na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós (cada nó vira link para a página dele), guests e as outras seções |
| `/proxmox/:connection/node/:node` | o nó: resumo, serviços, atualizações, rede e hora, certificados, registros, tarefas e energia |
| Aba Proxmox (TUI) | os mesmos dados na tela do nó |

#### Fluxo de informação e navegação

`/proxmox` → nó → página do nó → aba Serviços → ação → plano → progresso →
resultado. Aba Tarefas → linha → detalhe com o registro. Aba Rede e hora →
Editar → plano → resultado. Cabeçalho → Reiniciar ou Desligar → plano com
as máquinas → nome digitado → resultado → estado de conexão perdida até o
nó voltar. Na TUI: nó selecionado → tecla → tela do nó → parte → ação →
plano → confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: lista de nós da página do Proxmox — **Rótulo**: o nome do nó —
  **Destino**: `/proxmox/:connection/node/:node`.
- **Menu**: abas da página do nó — **Rótulo**: Resumo, Serviços,
  Atualizações, Rede e hora, Certificados, Registros e Tarefas —
  **Destino**: a parte correspondente da mesma página.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Serviço: as ações Iniciar, Parar, Reiniciar e Recarregar na linha, com o
  plano; num serviço essencial, Parar fica desligado com o motivo e as
  outras pedem o toggle de confirmação a mais.
- Atualizações: o botão de atualizar a lista e o guia de instalação, com o
  comando em fonte mono e copiar.
- DNS: até três servidores e o domínio de busca. Fuso: uma lista com busca.
  O botão de atualizar liga quando algo mudou.
- Registros: o número de linhas, o período e o serviço, e Atualizar.
- Energia: Reiniciar e Desligar, ações independentes no cabeçalho, com o
  plano que mostra as máquinas ligadas e o campo que pede o nome do nó
  digitado.

#### Composição e disposição

A página do nó usa o `PageHeader` do módulo, com o nome, o estado e as
ações de energia. O resumo traz os medidores de processador, memória, troca
e disco e os avisos (atualização pendente, reinício pendente, certificado
perto de vencer, serviço com falha). As abas trazem cada parte; serviços e
tarefas em `DataGrid` em largura total com a coluna ID; o detalhe de uma
tarefa abre num painel na mesma tela, com o registro em fonte mono. Em 390
px as tabelas viram cartões e as abas rolam na horizontal dentro da própria
faixa.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, medidor, abas) e os do módulo Proxmox das specs 0091 a 0105
(`Meta`, `ToggleList`, `usePlannedForm`). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio, erro de leitura com tentar de novo, permissão negada, nó
offline, nó em dia, serviço essencial, plano, plano recusado, executando,
conexão perdida depois de reiniciar, erro do Proxmox e resultado. O estado
de um serviço e a validade de um certificado têm símbolo, cor e palavra. A
linha da tabela de tarefas é link por mouse e teclado, as abas seguem o
padrão de teclado de abas, e a caixa de registros tem nome acessível e não
rouba a rolagem.

#### Contrato CRUD

- **Operações**: listar, consultar, editar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID nas abas Serviços e Tarefas da página do nó — Tarefa: T029
- **consultar**: a linha da tarefa é link por mouse e teclado e abre o painel de detalhe dela na mesma tela, com o registro — Tarefa: T029
- **editar**: ação de edição que abre o formulário do DNS e do fuso com o valor atual, com o botão de atualizar liberado quando algo mudou — Tarefa: T030

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-005 e FR-006.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0105: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-node.test.ts` | Passed: `bun test shared/tests/proxmox-node.test.ts` com 19 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| FR-002 | AC-005, AC-006, AC-011 | Unidade | `shared/tests/proxmox-node-write.test.ts` | Passed: `bun test shared/tests/proxmox-node-write.test.ts` com 28 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| FR-003 | AC-007, AC-008, AC-011 | Unidade | `shared/tests/proxmox-node-write.test.ts` | Passed: `bun test shared/tests/proxmox-node-write.test.ts` com 28 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| FR-004 | AC-009, AC-010, AC-011, AC-019, AC-020, AC-022 | Unidade | `shared/tests/proxmox-node-write.test.ts` | Passed: `bun test shared/tests/proxmox-node-write.test.ts` com 28 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| FR-005 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-node-api.test.ts` | Passed: `bun test shared/tests/proxmox-node-api.test.ts` com 16 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| FR-006 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-node-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-node-mcp.test.ts` com 13 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| FR-007 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-node.test.tsx` | Passed: `bun test web/tests/modules/proxmox-node.test.tsx` com 20 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| FR-008 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-node.test.ts` | Passed: `bun test shared/tests/tui-proxmox-node.test.ts` com 41 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| NFR-001 | AC-004, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-node.test.ts` | Passed: `bun test shared/tests/proxmox-node.test.ts` com 19 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| NFR-002 | AC-003, AC-014, AC-016, AC-020, AC-023 | Unidade | `shared/tests/proxmox-node.test.ts` | Passed: `bun test shared/tests/proxmox-node.test.ts` com 19 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| NFR-003 | AC-006, AC-009, AC-010, AC-011, AC-013, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023 | Unidade | `shared/tests/proxmox-node-write.test.ts` | Passed: `bun test shared/tests/proxmox-node-write.test.ts` com 28 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |
| NFR-004 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-node-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-node-mcp.test.ts` com 13 casos e 0 falhas; `bun run validate` com 5032 passando e 0 falhas em 27/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-node.test.ts shared/tests/proxmox-node-write.test.ts shared/tests/proxmox-node-api.test.ts shared/tests/proxmox-node-mcp.test.ts web/tests/modules/proxmox-node.test.tsx shared/tests/tui-proxmox-node.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (ler o estado detalhado de um nó) em `shared/tests/proxmox-node.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (listar os serviços e as atualizações) em `shared/tests/proxmox-node.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (ler os registros e as tarefas do nó) em `shared/tests/proxmox-node.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura que falha) em `shared/tests/proxmox-node.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (iniciar, reiniciar e recarregar um serviço) em `shared/tests/proxmox-node-write.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (serviços essenciais para a conexão) em `shared/tests/proxmox-node-write.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (atualizar a lista de pacotes e o guia de instalação) em `shared/tests/proxmox-node-write.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (mudar o dns, a hora e o fuso) em `shared/tests/proxmox-node-write.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (reiniciar e desligar o nó) em `shared/tests/proxmox-node-write.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (energia: quórum e o nó da conexão) em `shared/tests/proxmox-node-write.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-004, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (valores recusados antes de enviar) em `shared/tests/proxmox-node-write.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (nó pela api do serviço) em `shared/tests/proxmox-node-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (operações do nó pela api) em `shared/tests/proxmox-node-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-005, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros e registros) em `shared/tests/proxmox-node-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-005, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tools do nó no mcp) em `shared/tests/proxmox-node-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-006, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: ações com plano por padrão e registros limitados) em `shared/tests/proxmox-node-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-006, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: o que não existe, edições e paridade) em `shared/tests/proxmox-node-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-006, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: página do nó) em `web/tests/modules/proxmox-node.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-node.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: serviços, dns, hora e energia) em `web/tests/modules/proxmox-node.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-004, FR-007, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-node.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados e proteções) em `web/tests/modules/proxmox-node.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-004, FR-007, NFR-001, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-node.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: tela do nó) em `shared/tests/tui-proxmox-node.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-node.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: serviços, dns, hora e energia) em `shared/tests/tui-proxmox-node.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-004, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-node.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-node.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-008, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-node.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura do estado do nó, da assinatura e dos repositórios, dos serviços com a marca de essencial, das atualizações com as notas, do DNS, da hora, dos certificados, dos registros mascarados e das tarefas em `shared/proxmox/node.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-011, AC-014, AC-016, AC-017, AC-020, AC-023, US-001, FR-001, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-011","AC-014","AC-016","AC-017","AC-020","AC-023","US-001","FR-001","NFR-001","NFR-002"],"files":["shared/proxmox/node.ts"],"commands":[{"run":"bun test shared/tests/proxmox-node.test.ts shared/tests/proxmox-node-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar os planos e a execução das ações de serviço, de atualizar a lista, do guia de instalação, do DNS, do fuso e da energia, com a validação e as proteções de serviço essencial, de quórum e de nome digitado, em `shared/proxmox/node.ts` — Refs: AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-002, FR-002, FR-003, FR-004, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-002","FR-002","FR-003","FR-004","NFR-001","NFR-003"],"files":["shared/proxmox/node.ts"],"commands":[{"run":"bun test shared/tests/proxmox-node.test.ts shared/tests/proxmox-node-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands de `proxmox node` (`show`, `service`, `update`, `dns`, `time`, `certificate`, `log`, `task` e `power`) em `shared/commands/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-019, AC-020, AC-022, US-002, FR-001, FR-002, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-019","AC-020","AC-022","US-002","FR-001","FR-002","FR-003","FR-004"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-node.test.ts shared/tests/proxmox-node-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura do nó em `shared/service/api/routes/proxmox.ts`, aceitar as escritas em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-003, AC-004, AC-006, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-005, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-004","AC-006","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-005","NFR-001","NFR-002","NFR-003"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-node-api.test.ts shared/tests/proxmox-node-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar as tools `proxmox_node` e `proxmox_node_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-006, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-006, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-node-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-003","AC-006","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-006","NFR-002","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-node-api.test.ts shared/tests/proxmox-node-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a página do nó com o resumo em medidores, a listagem dos serviços em `DataGrid` em largura total com a coluna ID, as atualizações, os certificados, os registros e a tabela de tarefas com a linha como link que abre o painel de detalhe da tarefa, em `web/src/modules/proxmox/NodePage.tsx`, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-003, AC-004, AC-011, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-007, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-node.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-003","AC-004","AC-011","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-007","NFR-001","NFR-002"],"files":["web/src/modules/proxmox/NodePage.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-node.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar os formulários de edição do DNS e do fuso e as ações de serviço e de atualizar a lista em `web/src/modules/proxmox/NodeNetworkDialog.tsx` e `NodeServiceDialog.tsx`, com story — Refs: AC-004, AC-006, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-007, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-node.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-004","AC-006","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-007","NFR-001","NFR-003"],"files":["web/src/modules/proxmox/NodeNetworkDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-node.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar as ações de reiniciar e desligar o nó com o nome digitado em `web/src/modules/proxmox/NodePowerDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/node-messages.ts` e a rota em `web/src/app/App.tsx` — Refs: AC-006, AC-009, AC-010, AC-011, AC-013, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-004, FR-007, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-node.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-006","AC-009","AC-010","AC-011","AC-013","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-004","FR-007","NFR-003"],"files":["web/src/modules/proxmox/NodePowerDialog.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/node-messages.ts","web/src/app/App.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-node.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar a tela do nó na TUI em `shared/tui/proxmox-node.ts`, com o resumo, as partes, os formulários e a confirmação digitada, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-004, AC-006, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-008, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-node.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-004","AC-006","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-008","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tui/proxmox-node.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-node.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, US-003, FR-005, FR-006 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","US-003","FR-005","FR-006"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-node-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-004 — Depends: T033
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T011 e T024 a T026.
2. Lote 2 (API e MCP): T012 a T017, T027 e T028.
3. Lote 3 (web, mockup e Storybook): T018 a T020 e T029 a T031.
4. Lote 4 (TUI): T021 a T023 e T032.
5. Lote 5 (manuais): T033.

T034 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0105 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.119`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Derrubar a própria conexão parando um serviço → parar um essencial é
  recusado em toda superfície; reiniciar pede a opção a mais.
- Reiniciar o nó errado ou tirar o quórum → nome digitado, plano com as
  máquinas e o quórum, recusa sem a opção a mais, e nada disso no MCP.
- Registro do sistema com segredo indo para um agente ou para o histórico
  → máscara do módulo em toda leitura, limite de linhas, e as linhas não
  entram no histórico de operações.
- Guia de instalação confundido com instalação → o command não envia
  escrita nenhuma, com teste.
- Rota ou privilégio diferente da documentação (`journal`, `syslog`,
  energia por token) → o lote 1 confere nos fontes e registra, como as
  DECs das specs 0103 a 0105.
- Não há Proxmox nos testes → transporte injetado; a conferência real fica
  devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para ler, `Sys.Syslog` para os
  registros, `Sys.Modify` para serviços, pacotes, DNS e fuso, e
  `Sys.PowerMgmt` para a energia. A lista vem da documentação; os lotes 1 e
  5 conferem nos fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre estado, serviços, lista de atualizações e
  guia, DNS, fuso, certificados (leitura), registros, tarefas e energia.
  Instalar atualizações, ACME, assinatura, mudar repositórios, hosts,
  relatório do sistema e ligar pela rede ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: instalar atualizações não é feito pelo SetupVibe: o guia
  mostra o que será instalado e o comando, e o console do nó (spec 0098)
  executa.
- **DEC-004**: o MCP lê tudo (os registros como últimas linhas com filtro
  de tempo), age sobre serviço não essencial, atualiza a lista de pacotes e
  muda DNS e fuso, com `dry_run` verdadeiro por padrão e `confirm: true`;
  não tem energia, `allow_essential` nem `allow_quorum_loss`.
- **DEC-005**: parar um serviço essencial é recusado sempre; reiniciar e
  recarregar pedem `--allow-essential`. A energia pede
  `--confirm-name <nó>`, e a perda de quórum, `--allow-quorum-loss`.
- **DEC-006**: os commands ficam sob `proxmox node`: `show`,
  `service list|start|stop|restart|reload`,
  `update list|refresh|changelog|plan`, `dns show|set`, `time show|set`,
  `certificate list`, `log`, `task list|show` e `power reboot|shutdown`.
  No MCP há duas tools: `proxmox_node` (leitura, com `resource`) e
  `proxmox_node_action` (com `resource` e `action`).
- **DEC-007**: na web o nó ganha uma página própria,
  `/proxmox/:connection/node/:node`, porque são sete partes; as outras
  specs do Proxmox ficaram em seções da página principal.
- **DEC-008**: os registros não têm fluxo ao vivo nesta spec: cada leitura
  traz as últimas linhas, com Atualizar.
- **DEC-009** (27/12/2026, achados do lote 1 nos fontes do `pve-manager`):
  a energia do nó (`POST /nodes/{node}/status`) não devolve tarefa; o
  resultado diz que o pedido foi enviado e não há espera, em qualquer nó.
  O `PUT /dns` apaga o servidor omitido, então o pedido leva sempre a
  lista inteira e o domínio de busca. As notas de um pacote pedem
  `Sys.Modify`, não `Sys.Audit`. `reload` vira reinício num serviço que
  não sabe recarregar e é recusado num serviço parado. O filtro de erros
  das tarefas usa o estado `error` e `unknown` do arquivo, porque o
  filtro do Proxmox traz também avisos e tarefas em curso. Os registros
  vêm da rota `journal`, com o filtro por serviço feito no SetupVibe.
  Todas as rotas servem a um token: `Sys.Audit` para ler, `Sys.Syslog`
  para os registros, `Sys.Modify` para serviços, pacotes, DNS e fuso, e
  `Sys.PowerMgmt` para a energia, em `/nodes/{node}`. A data da lista de
  pacotes vem da última tarefa de atualização com sucesso. Um quórum que
  não pôde ser lido recusa a energia.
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
| 2026-12-27 | 8 | Estimativa inicial: estado do nó, serviços, atualizações, DNS e hora, certificados, registros, tarefas e energia, com proteções contra derrubar a conexão e o cluster, uma página nova na web e uma tela na TUI, sem tabela nova. |
