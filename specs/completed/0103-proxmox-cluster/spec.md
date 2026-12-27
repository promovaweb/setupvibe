# Especificação integrada: Proxmox VE: cluster e alta disponibilidade

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0103 |
| Slug | 0103-proxmox-cluster |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-27 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0102 com o cluster e a alta disponibilidade: um módulo de lógica novo com leitura do cluster, das opções do datacenter e da alta disponibilidade, uns vinte commands, rotas de leitura, duas tools no MCP, uma seção com quatro abas na web com mockup e Storybook, uma tela na TUI e manuais de quatro edições em dois idiomas. Há ações que não se desfazem (criar cluster e remover nó), que o Proxmox só aceita por root@pam. Sem tabela nova. |
| ClickUp Task | 17tr6jhmqgy |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Cluster na página do Proxmox, na web, e a tela do cluster na aba Proxmox da TUI) |
| Atualizada em | 2026-12-27 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0090 a 0102 deixaram o SetupVibe 2 operar máquinas, discos, redes,
armazenamentos, o acesso e o firewall do Proxmox. O SetupVibe já lê os nós
e migra máquinas entre eles, mas não mostra se o cluster tem quórum, não
muda as opções do datacenter, não põe uma máquina na alta disponibilidade e
não monta um cluster. Tudo isso ainda pede a interface do Proxmox ou o
`pvecm` no nó. O Luiz pediu em 23/12/2026 o "suport total para manipulação
do proxmox tanto por api quando local" e "tudo que for possivel fazer", e
em 26/12/2026 mandou seguir o programa até o fim.

#### Resultado desejado

O operador vê o estado do cluster e da alta disponibilidade, muda as opções
do datacenter, põe e tira máquinas da alta disponibilidade, gere os grupos,
cria um cluster e remove um nó desligado pela conexão local, e recebe o
plano e o `pvecm add` para juntar um nó, pela CLI, pela API, pelo MCP, pela
web e pela TUI, sem que nenhuma superfície peça a senha do outro nó e sem
derrubar o cluster.

#### Métricas de sucesso

- O quórum e os votos aparecem antes de qualquer mudança.
- Uma máquina entra na alta disponibilidade sem abrir a interface do
  Proxmox.
- O plano de entrada traz o `pvecm add` pronto, e nenhuma superfície pede
  a senha do outro nó.
- Remover o nó da conexão, um nó online ou um nó que tira o quórum é
  recusado.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0102 em 27/12/2026:
  `shared/proxmox/resources.ts` lê `/cluster/status` só para os endereços
  dos nós e `/cluster/resources` para máquinas e armazenamentos; não há
  leitura de quórum, de `/cluster/options`, de `/cluster/ha` nem de
  `/cluster/config`. `proxmox migrate` (spec 0092) move máquinas entre nós.
- A senha de armazenamento da spec 0100 e a de usuário da spec 0101
  definem o desenho do segredo; a spec 0101 também mostrou que nem toda
  rota do Proxmox aceita token de API.

#### Fontes e contexto consultados

- `specs/completed/0100-proxmox-armazenamentos/spec.md`,
  `specs/completed/0101-proxmox-acesso/spec.md` e os relatórios dos lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): `GET /cluster/status`;
  `GET /cluster/config/nodes`, `GET /cluster/config/totem`,
  `POST /cluster/config` (`clustername`, `link0`, `link1`, `nodeid`,
  `votes`), `GET` e `POST /cluster/config/join` (`hostname`, `password`,
  `fingerprint`, `link0`, `force`), `DELETE /cluster/config/nodes/{node}`;
  `GET` e `PUT /cluster/options`; `GET /cluster/ha/status/current` e
  `manager_status`; `/cluster/ha/resources` (`sid`, `state`, `group`,
  `max_restart`, `max_relocate`, `comment`), com `migrate` e `relocate`;
  `/cluster/ha/groups` (`group`, `nodes`, `restricted`, `nofailback`,
  `comment`), trocados por regras em versões novas.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública, citadas acima.

#### Dúvidas respondidas

- Recorte: estado do cluster, opções do datacenter, alta disponibilidade
  (recursos e grupos), criar cluster, entrar e remover nó ficam nesta spec.
  Regras de alta disponibilidade das versões novas, QDevice, replicação e
  Ceph ficam fora (DEC-001).
- Segredo: a senha do outro nó segue a regra das specs 0100 e 0101
  (DEC-003).
- Se o Proxmox não aceitar criar cluster ou entrar por token de API, ou se
  a conexão local só puder passar a senha como argumento, o command recusa
  antes do envio e indica o `pvecm` no nó, como a spec 0101 fez com a troca
  de senha (DEC-004).
- Achado do lote 1, nos fontes do `pve-cluster`: criar cluster, entrar e
  remover nó só aceitam `root@pam` em pessoa, nunca token; e as escritas
  da alta disponibilidade pedem `Sys.Console` em `/` (DEC-008).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura do cluster, das opções do datacenter, dos dados de entrada e da
  alta disponibilidade.
- Mudar as opções do datacenter.
- Pôr, alterar, tirar, migrar e realocar recursos de alta disponibilidade;
  criar, alterar e remover grupos.
- Criar um cluster, juntar o nó da conexão a um cluster e remover um nó
  desligado.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI.
- Manuais das quatro edições em português e inglês.

#### Fora de escopo

- Regras de alta disponibilidade (afinidade) das versões novas: só o aviso
  na leitura.
- QDevice, enlaces redundantes depois de criado, e editar o
  `corosync.conf`.
- Replicação de armazenamento, Ceph e fencing por hardware.
- Tirar um nó do cluster para ele voltar a ser um servidor sozinho.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidores Proxmox VE 8 ou superior, alcançados pela rede ou no próprio
  nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e ação desta spec existe nas três superfícies e na CLI. A exceção é o que
  leva segredo ou não se desfaz, que o MCP não faz (PR-004 e NFR-003).
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e
  resultado.
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh` ou `pvecm`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Ver a saúde do cluster (P1)

Como operador, quero ver o quórum, os nós, as opções do datacenter e a alta
disponibilidade, para saber se o cluster está inteiro antes de mexer.

**Por que P1**: sem quórum o Proxmox recusa escritas, e a leitura explica
isso antes do erro.
**Teste independente**: `cluster status --json` devolver o quórum, os votos
e os nós.
**Requisitos**: FR-001, NFR-001, NFR-002, NFR-003

#### US-002 — Montar e proteger o cluster (P1)

Como operador, quero mudar as opções do datacenter, pôr máquinas na alta
disponibilidade, criar um cluster, juntar um nó e remover um nó desligado,
sem que a senha do outro nó passe pelo SetupVibe e sem derrubar o cluster.

**Por que P1**: é a ação que a spec entrega, e três dessas ações não se
desfazem.
**Teste independente**: `ha resource add 100` pôr a máquina na alta
disponibilidade e `cluster node remove` recusar um nó online.
**Requisitos**: FR-002, FR-003, NFR-001, NFR-002, NFR-003

#### US-003 — Ter o cluster em todas as superfícies (P1)

Como operador, quero o cluster e a alta disponibilidade na API, no MCP, na
web e na TUI, para operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `proxmox_cluster` e
`proxmox_cluster_action` aparecem no MCP, a seção Cluster na web e a tela
do cluster na TUI.
**Requisitos**: FR-004, FR-005, FR-006, FR-007, NFR-001, NFR-002, NFR-003, NFR-004

### 6. Cenários BDD de aceite

#### AC-001 — Ler o estado do cluster

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Cluster do Proxmox

  Scenario: cluster com três nós
    Given a conexão "casa" num cluster "lab" com os nós "pve1", "pve2" e "pve3"
    When o operador roda "proxmox cluster status --json"
    Then a saída traz o nome do cluster, se há quórum, os votos esperados e presentes, e cada nó com o id, o endereço, se está online, os votos e se é o nó da conexão

  Scenario: enlaces
    Then a saída traz os enlaces do corosync de cada nó, com o endereço de cada enlace

  Scenario: nó sozinho
    Given um servidor que não está em cluster
    Then a saída diz que não há cluster e mostra só o nó
```

#### AC-002 — Ler as opções do datacenter

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-002
Feature: Opções do datacenter

  Scenario: opções
    When o operador roda "proxmox cluster options show"
    Then a saída traz o teclado, o idioma, o console, a rede e o tipo da migração, o limite de banda, o prefixo de MAC, o e-mail de origem, a política de desligamento da alta disponibilidade e a descrição

  Scenario: valor padrão
    Then uma opção não definida aparece com o padrão do Proxmox e a marca de padrão

  Scenario: opção que o SetupVibe não conhece
    Then ela aparece na leitura, em "outras", sem ser alterável
```

#### AC-003 — Ler a alta disponibilidade

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-003
Feature: Alta disponibilidade

  Scenario: recursos
    When o operador roda "proxmox ha resource list --json"
    Then a saída traz cada recurso com a máquina, o estado pedido, o estado atual, o nó, o grupo, os limites de reinício e de realocação e o comentário

  Scenario: grupos
    When o operador roda "proxmox ha group list"
    Then a saída traz cada grupo com os nós e as prioridades, se é restrito, se não volta ao nó preferido e quais recursos o usam

  Scenario: estado
    When o operador roda "proxmox ha status"
    Then a saída traz o nó mestre, o estado do gerente em cada nó e se há quórum

  Scenario: sem quórum
    Given o cluster sem quórum
    Then a leitura avisa que a alta disponibilidade está parada e que escritas no cluster serão recusadas pelo Proxmox
```

#### AC-004 — Leitura que falha e sem segredo

**Cobre**: US-001, FR-001, NFR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-001 @NFR-002 @AC-004
Feature: Erros de leitura do cluster

  Scenario Outline: leitura recusada
    When o operador roda "<command>"
    Then o command falha com <motivo>

    Examples:
      | command                               | motivo                                     |
      | proxmox ha resource show 999          | a máquina não está na alta disponibilidade |
      | proxmox ha group show nada            | o grupo não existe, com os que existem     |
      | proxmox ha resource show abc          | o id da máquina é inválido                 |

  Scenario: token sem permissão
    Given o Proxmox responde 403
    Then o command falha como permissão negada e diz o privilégio que falta

  Scenario: proxy com credencial
    Given a opção de proxy HTTP com usuário e senha na URL
    Then a leitura mostra a URL com a credencial mascarada

  Scenario: servidor com grupos trocados por regras
    Given um Proxmox que não tem mais grupos de alta disponibilidade
    Then a leitura dos grupos diz isso, sem erro
```

#### AC-005 — Mudar as opções do datacenter

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-005
Feature: Opções

  Scenario: plano com atual e novo
    When o operador roda "proxmox cluster options set --migration-network 10.10.0.0/24 --migration-type secure --dry-run"
    Then o plano mostra o valor atual e o novo de cada opção, e nada é gravado

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é PUT /cluster/options com migration "type=secure,network=10.10.0.0/24"

  Scenario: tirar uma opção
    When o operador roda "proxmox cluster options set --email-from= --yes"
    Then a requisição leva "delete" com "email_from"

  Scenario: nada mudou
    Then alterar com os mesmos valores diz que nada mudou e não envia
```

#### AC-006 — Pôr e tirar máquinas da alta disponibilidade

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-006
Feature: Recursos

  Scenario: plano
    When o operador roda "proxmox ha resource add 100 --group principal --max-restart 2 --dry-run"
    Then o plano mostra a máquina, o grupo, o estado pedido "started" e os limites

  Scenario: execução
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /cluster/ha/resources com sid "vm:100", group "principal" e max_restart 2

  Scenario: contêiner
    Then para um contêiner o sid é "ct:<id>"

  Scenario: tirar
    When o operador roda "proxmox ha resource remove 100 --yes"
    Then a requisição é DELETE /cluster/ha/resources/vm:100
    And o plano diz que a máquina segue como está, só deixa de ser vigiada
```

#### AC-007 — Mudar o estado e mover um recurso

**Cobre**: US-002, FR-002, NFR-003

```gherkin
@US-002 @FR-002 @NFR-003 @AC-007
Feature: Estado e movimento

  Scenario: estado pedido
    When o operador roda "proxmox ha resource set 100 --state stopped --yes"
    Then a requisição é PUT /cluster/ha/resources/vm:100 com state "stopped"
    And o plano avisa que a alta disponibilidade vai desligar a máquina

  Scenario: migrar
    When o operador roda "proxmox ha resource migrate 100 --target pve2 --yes"
    Then a requisição é POST /cluster/ha/resources/vm:100/migrate com node "pve2"

  Scenario: realocar
    Then "ha resource relocate" envia para /relocate, e o plano avisa que a máquina é desligada e ligada no destino

  Scenario: destino fora do grupo restrito
    Then o command recusa com os nós do grupo
```

#### AC-008 — Grupos de alta disponibilidade

**Cobre**: US-002, FR-002

```gherkin
@US-002 @FR-002 @AC-008
Feature: Grupos

  Scenario: criar
    When o operador roda "proxmox ha group create principal --nodes pve1:2,pve2:1 --restricted --yes"
    Then a requisição é POST /cluster/ha/groups com group "principal", nodes "pve1:2,pve2:1" e restricted 1

  Scenario: alterar com atual e novo
    When o operador roda "proxmox ha group set principal --nodes pve1:2,pve2:1,pve3 --dry-run"
    Then o plano mostra os nós atuais e os novos

  Scenario: remover grupo em uso
    When o operador remove um grupo usado por recursos
    Then o command recusa e lista os recursos

  Scenario: nó que não existe
    Then o command recusa com os nós do cluster
```

#### AC-009 — Criar um cluster

**Cobre**: US-002, FR-003, NFR-003

```gherkin
@US-002 @FR-003 @NFR-003 @AC-009
Feature: Criar cluster

  Scenario: plano
    When o operador roda "proxmox cluster create lab --link0 10.10.0.11 --dry-run"
    Then o plano mostra o nome, o enlace e o aviso de que o nome não muda depois e de que os serviços do cluster são iniciados

  Scenario: execução pela conexão local
    When o operador roda o mesmo command com "--yes" e "--confirm-name lab" numa conexão local
    Then a requisição é POST /cluster/config com clustername "lab" e link0 "10.10.0.11"

  Scenario: conexão por token de API
    Given uma conexão por token de API
    Then o command recusa antes de qualquer requisição, diz que o Proxmox só aceita root@pam e mostra o "pvecm create" pronto

  Scenario: servidor que já está em cluster
    Then o command recusa com o nome do cluster atual

  Scenario: nome inválido
    Then o command recusa com a regra do nome
```

#### AC-010 — Juntar um nó a um cluster

**Cobre**: US-002, FR-003, NFR-002, NFR-003

```gherkin
@US-002 @FR-003 @NFR-002 @NFR-003 @AC-010
Feature: Entrar num cluster

  Scenario: dados de entrada
    When o operador roda "proxmox cluster join-info" na conexão do cluster
    Then a saída traz o endereço, a impressão digital e os nós, sem segredo

  Scenario: plano
    When o operador roda "proxmox cluster join --hostname 10.10.0.11 --fingerprint <SHA-256> --dry-run" na conexão do nó novo
    Then o plano avisa que o nó precisa estar vazio, que a configuração dele é trocada pela do cluster e que a conexão com ele cai durante a entrada
    And o plano traz o "pvecm add" pronto para rodar no nó

  Scenario: execução
    When o operador roda o command sem "--dry-run"
    Then o command recusa em qualquer conexão, sem requisição: o Proxmox só aceita a entrada por root@pam, e o "pvecm add" pergunta a senha no próprio nó

  Scenario: nó com máquinas
    Then o plano avisa que o nó que entra não pode ter máquinas

  Scenario: sem opção de senha
    Then o command não tem opção de senha, e uma passada é recusada sem repetir o valor
```

#### AC-011 — Remover um nó e valores recusados

**Cobre**: US-002, FR-002, FR-003, NFR-001, NFR-003

```gherkin
@US-002 @FR-002 @FR-003 @NFR-001 @NFR-003 @AC-011
Feature: Remoção de nó e validação

  Scenario: remover nó desligado
    When o operador roda "proxmox cluster node remove pve3 --confirm-node pve3 --yes" numa conexão local
    Then a requisição é DELETE /cluster/config/nodes/pve3
    And o plano avisa que o nó removido nunca mais deve ser ligado na mesma rede

  Scenario Outline: pedido recusado antes de enviar
    When o operador roda "proxmox <opções> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição é enviada

    Examples:
      | opções                                              | motivo                                          |
      | cluster node remove pve2 --confirm-node pve2        | o nó está online: desligue-o antes              |
      | cluster node remove pve1 --confirm-node pve1        | é o nó desta conexão                            |
      | cluster node remove pve3                            | falta confirmar o nome do nó                    |
      | cluster node remove pve3 (por token de API)         | o Proxmox só aceita root@pam: use o pvecm delnode |
      | cluster node remove pve3 --confirm-node pve3 (2 nós)| o cluster ficaria sem quórum                    |
      | cluster options set --migration-type rapido         | o tipo de migração é inválido                   |
      | cluster options set --migration-network nada        | a rede é inválida                               |
      | ha resource add 999                                 | a máquina não existe                            |
      | ha resource add 100 --group nada                    | o grupo não existe                              |
      | ha resource set 100 --state talvez                  | o estado é inválido                             |

  Scenario: erro do Proxmox
    Given o Proxmox recusa a mudança
    Then a mensagem do Proxmox chega ao operador, com segredos mascarados
```

#### AC-012 — Cluster pela API do serviço

**Cobre**: US-003, FR-004

```gherkin
@US-003 @FR-004 @AC-012
Feature: Cluster pela API

  Scenario Outline: leitura
    When o cliente lê GET /api/v1/proxmox/casa/<rota>
    Then a resposta traz a mesma leitura do command

    Examples:
      | rota              |
      | cluster/status    |
      | cluster/options   |
      | cluster/join-info |
      | ha/status         |
      | ha/resources      |
      | ha/groups         |

  Scenario: detalhe
    Then GET /ha/resources/:vmid e /ha/groups/:group respondem como os commands

  Scenario: sem segredo
    Then nenhuma leitura traz senha, e o proxy vem mascarado

  Scenario: OpenAPI
    Then as rotas e os campos estão em GET /api/v1/openapi.json
```

#### AC-013 — Operações de cluster pela API

**Cobre**: US-003, FR-004, NFR-002

```gherkin
@US-003 @FR-004 @NFR-002 @AC-013
Feature: Mudar o cluster pela API

  Scenario: operações aceitas
    When o cliente envia as operações de opções, de recurso e de grupo de alta disponibilidade, de criar cluster e de remover nó
    Then elas entram na fila como as outras do Proxmox

  Scenario: sem campo de senha
    When o cliente envia "password" numa operação
    Then a resposta é 400 e nenhum valor é repetido

  Scenario: plano da entrada
    When o cliente envia a operação "proxmox cluster join" com dry_run
    Then a resposta traz o plano, os avisos e o "pvecm add"

  Scenario: entrada sem dry_run
    Then a operação termina recusada, com o motivo e o "pvecm add", e nada é enviado ao Proxmox
```

#### AC-014 — API: erros e proteções

**Cobre**: US-003, FR-004, NFR-001, NFR-003

```gherkin
@US-003 @FR-004 @NFR-001 @NFR-003 @AC-014
Feature: Erros do cluster pela API

  Scenario Outline: pedido recusado
    When o cliente faz <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                        | status | código                |
      | a leitura sem sessão                          | 401    | session_required      |
      | a leitura de uma conexão inexistente          | 404    | connection_not_found  |
      | o detalhe de um grupo inexistente             | 404    | not_found             |
      | uma operação com opção que o command não tem  | 400    | unknown_option        |
      | o detalhe de um recurso fora da alta disponibilidade | 404 | not_found          |

  Scenario: proteções
    Then remover o nó da conexão, um nó online ou um nó que tira o quórum pela API é recusado como na CLI
    And criar cluster e remover nó numa conexão por token são recusados com o comando do pvecm

  Scenario: servidor que não responde
    Then a leitura responde 502 com o tipo da falha
```

#### AC-015 — Tools de cluster no MCP

**Cobre**: US-003, FR-005, NFR-004

```gherkin
@US-003 @FR-005 @NFR-004 @AC-015
Feature: Cluster pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_cluster" e "proxmox_cluster_action" aparecem e o total é 93

  Scenario: leitura
    When o cliente chama "proxmox_cluster" com o recurso "status"
    Then o resultado traz o cluster como o command

  Scenario: os outros recursos
    Then "options", "join_info", "ha_status", "ha_resources" e "ha_groups" respondem como os commands

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-016 — MCP: ações sem segredo

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-016
Feature: Mudar o cluster pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_cluster_action" para pôr uma máquina na alta disponibilidade
    Then o resultado é o plano e nada é gravado

  Scenario: execução
    When o cliente chama com dry_run falso e confirm verdadeiro
    Then a máquina entra na alta disponibilidade

  Scenario: entrada num cluster
    When o cliente pede juntar um nó
    Then a tool recusa e indica o "pvecm add" no nó

  Scenario: esquema
    Then o esquema não tem campo de senha, e uma chamada com um é recusada sem repetir o valor
```

#### AC-017 — MCP: edições, paridade e proteções

**Cobre**: US-003, FR-005, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-005 @NFR-001 @NFR-003 @NFR-004 @AC-017
Feature: Limites do cluster no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os commands de cluster e de alta disponibilidade nas quatro edições e nas quatro superfícies

  Scenario: ações que o MCP não faz
    Then criar cluster e remover nó são recusados pelo MCP, com a indicação da CLI, da TUI ou da web

  Scenario Outline: chamada recusada
    When o cliente chama "proxmox_cluster_action" com <argumentos>
    Then a tool recusa com <motivo>

    Examples:
      | argumentos                          | motivo                          |
      | um recurso sem ação                 | falta a ação                    |
      | dry_run falso sem confirm           | falta a confirmação             |
```

#### AC-018 — Web: cluster e alta disponibilidade

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-018
Feature: Seção Cluster na página do Proxmox

  Scenario: estado
    When o operador abre /proxmox
    Then a seção Cluster mostra o nome, o quórum com os votos, e os nós em tabela com a coluna ID

  Scenario: abas
    Then as abas Nós, Alta disponibilidade, Grupos e Opções mostram cada leitura, com tabela e coluna ID onde há lista

  Scenario: detalhe
    When o operador abre um recurso de alta disponibilidade
    Then o detalhe mostra o estado pedido e o atual, o nó, o grupo, os limites e as ações que valem

  Scenario: nó sozinho
    Then a seção diz que não há cluster e oferece Criar cluster e Entrar num cluster
```

#### AC-019 — Web: mudar opções e alta disponibilidade

**Cobre**: US-003, FR-006, NFR-002

```gherkin
@US-003 @FR-006 @NFR-002 @AC-019
Feature: Mudar o cluster pela web

  Scenario: pôr na alta disponibilidade
    When o operador escolhe a máquina, o grupo e os limites
    Then o plano aparece e a operação "proxmox ha resource add" é enviada

  Scenario: editar opções
    Then o formulário abre com os valores atuais e a operação leva só o que mudou

  Scenario: migrar e realocar
    Then as duas ações pedem o destino e passam por plano

  Scenario: entrar num cluster
    When o operador preenche o endereço e a impressão digital do cluster
    Then a tela mostra o plano, os avisos e o "pvecm add" para copiar, sem campo de senha e sem botão de enviar
```

#### AC-020 — Web: estados e proteções

**Cobre**: US-003, FR-006, NFR-001, NFR-003

```gherkin
@US-003 @FR-006 @NFR-001 @NFR-003 @AC-020
Feature: Estados da seção Cluster

  Scenario: remover nó
    Then Remover aparece desligado no nó da conexão e nos nós online, com o motivo, e pede o nome do nó digitado

  Scenario: sem quórum
    Then a seção avisa que o cluster está sem quórum e que as mudanças serão recusadas

  Scenario: criar cluster e remover nó
    Then as duas ações pedem o nome digitado e mostram os avisos do plano antes de enviar
    And numa conexão por token mostram o comando do pvecm no lugar do botão de enviar

  Scenario: estados
    Then a seção trata carregando, vazio, erro de leitura com tentar de novo, permissão negada, plano recusado e grupos que o servidor não tem
```

#### AC-021 — TUI: cluster

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-021
Feature: Cluster na aba Proxmox da TUI

  Scenario: tela
    When o operador aperta a tecla do cluster
    Then a tela mostra o nome, o quórum em medidor de votos, e as listas de nós, recursos de alta disponibilidade, grupos e opções, uma por vez, com a troca por tecla

  Scenario: detalhe
    When o operador seleciona um recurso
    Then o painel mostra o estado pedido e o atual, o nó, o grupo e os limites

  Scenario: sem segredo
    Then nenhum quadro traz senha, e o proxy vem mascarado
```

#### AC-022 — TUI: mudar o cluster

**Cobre**: US-003, FR-007, NFR-002

```gherkin
@US-003 @FR-007 @NFR-002 @AC-022
Feature: Mudar o cluster pela TUI

  Scenario: pôr na alta disponibilidade
    Then a ação segue plano, confirmação, progresso e resultado

  Scenario: opções
    Then o formulário abre com os valores atuais e o plano mostra o atual e o novo

  Scenario: entrar num cluster
    When o operador preenche o endereço e a impressão digital
    Then a TUI mostra o plano, os avisos e o "pvecm add", sem campo de senha e sem enviar

  Scenario: erro
    Given o command falha
    Then a TUI mostra a causa e mantém o formulário preenchido
```

#### AC-023 — TUI: teclas, estados e paridade

**Cobre**: US-003, FR-007, NFR-001, NFR-003, NFR-004

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-003 @NFR-004 @AC-023
Feature: Teclas do cluster na TUI

  Scenario: barra e ajuda
    Then a tecla do cluster aparece na barra de teclas e na ajuda

  Scenario: paridade
    Then os commands de cluster e de alta disponibilidade têm a tecla da TUI em "shared/parity.ts"

  Scenario: proteções
    Then remover o nó da conexão ou um nó online não é oferecido, e criar cluster e remover nó pedem o nome digitado e, por token, mostram o comando do pvecm

  Scenario: quadros de referência
    Then a tela do cluster, o formulário de alta disponibilidade e o plano de entrar num cluster têm quadros em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox cluster status`, `cluster options show`, `cluster join-info`, `proxmox ha status`, `ha resource list` e `show` e `ha group list` e `show` devem ler o cluster (nome, quórum, votos, nós e enlaces), as opções do datacenter e a alta disponibilidade (recursos, grupos e estado do gerente), sem nenhum segredo.
- **FR-002**: `proxmox cluster options set`, `ha resource add`, `set`, `remove`, `migrate` e `relocate` e `ha group create`, `set` e `remove` devem mudar as opções do datacenter e gerir os recursos e os grupos de alta disponibilidade, com validação antes do envio e plano com valor atual e novo.
- **FR-003**: `proxmox cluster create`, `cluster join` e `cluster node remove` devem criar um cluster e remover um nó desligado pela conexão local, com os avisos no plano e a confirmação pelo nome, e recusar por token de API com o comando do `pvecm`; `cluster join` só mostra o plano, os avisos e o `pvecm add`, sem opção de senha.
- **FR-004**: A API do serviço deve ler o cluster e a alta disponibilidade em `GET /api/v1/proxmox/:connection/cluster/{status,options,join-info}` e `/ha/{status,resources,groups}`, aceitar as escritas em `POST /api/v1/operations`, com o plano da entrada num cluster por `dry_run`, e descrever tudo no OpenAPI.
- **FR-005**: O MCP deve registrar `proxmox_cluster` (leitura) e `proxmox_cluster_action` (opções e alta disponibilidade, com plano por padrão e confirmação), por stdio e HTTP, nas quatro edições com Proxmox; criar cluster, juntar nó e remover nó são recusados.
- **FR-006**: A web deve mostrar a seção Cluster na página do Proxmox, com o estado, as abas Nós, Alta disponibilidade, Grupos e Opções, o detalhe, os formulários e as ações de criar cluster, entrar num cluster e remover nó.
- **FR-007**: A aba Proxmox da TUI deve ter a tela do cluster, com o estado, as quatro listas, o detalhe e as ações, cada uma com plano, confirmação, progresso e resultado, e o guia de entrada num cluster com o `pvecm add`.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando o nó, a máquina, o grupo ou um valor não existe ou é inválido, ou falta a permissão; o erro do Proxmox chega inteiro, com segredos mascarados.
- **NFR-002**: nenhuma superfície pede, recebe ou guarda a senha do outro nó: a entrada num cluster é feita no nó, pelo `pvecm add`; a credencial de uma URL de proxy vem mascarada.
- **NFR-003**: o SetupVibe não derruba o cluster: remover nó só vale para nó desligado, que não é o da conexão e cuja saída não tira o quórum; criar cluster, entrar num cluster e remover nó pedem o nome digitado e o MCP não os faz; a leitura avisa quando não há quórum.
- **NFR-004**: paridade: o teste de paridade cobre os commands de cluster e de alta disponibilidade nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- Servidor que não está em cluster: a leitura diz isso; a alta
  disponibilidade não vale; criar cluster e entrar são oferecidos.
- Cluster sem quórum: a leitura avisa; o Proxmox recusa as escritas e o
  erro chega inteiro.
- Não há opção de senha: uma passada é recusada como opção desconhecida,
  sem repetir o valor.
- Entrar num cluster: o command nunca envia; o plano avisa que o nó não
  pode ter máquinas, que a conexão cai durante a entrada e que o token da
  conexão deixa de valer se o cluster não o tiver, e traz o `pvecm add`.
- Criar cluster e remover nó por token de API: recusados antes de qualquer
  requisição, com o `pvecm create` ou o `pvecm delnode`.
- Criar cluster num servidor que já está em um: recusado.
- Remover nó: só desligado, nunca o da conexão, nunca se tira o quórum, e
  com o nome digitado. Nó com máquinas: o plano avisa que a configuração
  delas se perde.
- Recurso de alta disponibilidade: a máquina precisa existir e não estar
  já na alta disponibilidade; modelo não entra.
- Estado pedido `stopped` ou `disabled`: o plano avisa que a máquina é
  desligada pela alta disponibilidade.
- Grupo em uso: a remoção é recusada com os recursos.
- Servidor em que os grupos foram trocados por regras: a leitura diz isso e
  os commands de grupo são recusados com o motivo.
- Opção de proxy com credencial: mascarada na leitura; definir um proxy com
  credencial é recusado (segredo em argumento).
- Token sem `Sys.Audit`, `Sys.Modify` (opções) ou `Sys.Console` (alta
  disponibilidade): a ação falha com a permissão que
  falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0102 é a base: transporte,
conexões, a leitura de nós e máquinas, a migração e o tratamento de segredo
das specs 0100 e 0101.

#### Arquitetura e módulos

- `shared/proxmox/cluster.ts`: a leitura do cluster, das opções e da alta
  disponibilidade, e os planos e a execução das escritas, com a validação,
  as recusas por token e as proteções de quórum e de nó.
- `shared/commands/proxmox.ts`: os commands novos, sob `proxmox cluster` e
  `proxmox ha`.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Rotas de leitura `/cluster/status`, `/cluster/options`,
`/cluster/join-info`, `/ha/status`, `/ha/resources`, `/ha/resources/:vmid`,
`/ha/groups` e `/ha/groups/:group`. Não há rota com segredo. As escritas
são operações em `POST /api/v1/operations`, como as outras do Proxmox.

#### Views e experiência

Web: `ClusterSection`, `ClusterDialog` e `ClusterRemoveDialog` em
`web/src/modules/proxmox/`, ligados em `ProxmoxPage`. TUI:
`shared/tui/proxmox-cluster.ts`, ligado em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Criar cluster, entrar e as ações de alta disponibilidade devolvem uma
tarefa do Proxmox; o command a acompanha como as outras operações longas do
módulo. Na entrada, a conexão cai no meio: o command trata a queda como
esperada e orienta a ler de novo.

#### Estrutura de arquivos

```text
shared/proxmox/cluster.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-cluster}.ts
shared/tests/proxmox-{cluster,cluster-write,cluster-api,cluster-mcp}.test.ts
shared/tests/tui-proxmox-cluster.test.ts
web/src/modules/proxmox/{ClusterSection,ClusterDialog,ClusterRemoveDialog}.tsx
web/src/modules/proxmox/cluster-messages.ts
web/tests/modules/proxmox-cluster.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O cluster, as opções e a alta disponibilidade vivem no
Proxmox.

#### Estados e transições

Um recurso de alta disponibilidade tem um estado pedido (`started`,
`stopped`, `disabled`, `ignored`) e um estado atual, que o gerente leva até
o pedido. O cluster tem ou não tem quórum.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db` além do histórico de
operações que já existe, e nenhum segredo entra nele.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Cluster na página do Proxmox, na web, com o estado, quatro
abas, detalhe e formulários, e a tela do cluster na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, rede, armazenamento, acesso, firewall, imagens, backups, agendamentos e a seção Cluster, com o quórum, os nós, a alta disponibilidade, os grupos e as opções do datacenter |
| Aba Proxmox (TUI) | os mesmos dados e a tela do cluster |

#### Fluxo de informação e navegação

`/proxmox` → seção Cluster → aba → linha → detalhe → Editar, Migrar ou
Remover → plano → resultado → leitura nova. Servidor sozinho → Criar
cluster, ou Entrar num cluster → plano com os avisos → nome digitado →
progresso → resultado. Na TUI: tecla do cluster → lista → ação → plano →
confirmação → progresso → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seções da página do Proxmox — **Rótulo**: Cluster —
  **Destino**: a seção Cluster de `/proxmox`.
- **Menu**: abas da seção Cluster — **Rótulo**: Nós, Alta disponibilidade,
  Grupos e Opções — **Destino**: a leitura de cada uma.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

- Pôr na alta disponibilidade: máquina (lista das que não estão), grupo,
  estado pedido, limite de reinícios e de realocações, comentário. Editar:
  os mesmos menos a máquina.
- Migrar e realocar: o nó de destino.
- Novo grupo: nome, nós com prioridade, restrito, não voltar ao nó
  preferido, comentário. Editar: os mesmos menos o nome.
- Opções: teclado, idioma, console, tipo e rede da migração, limite de
  banda, prefixo de MAC, e-mail de origem, política de desligamento da alta
  disponibilidade e descrição.
- Criar cluster: nome e endereço do enlace; confirma com o nome digitado.
- Entrar num cluster: endereço e impressão digital do cluster (com a dica
  de onde copiar: "dados de entrada" na conexão do cluster) e o endereço
  do enlace; a tela mostra o plano e o `pvecm add` para copiar, sem campo
  de senha e sem enviar.
- Remover nó e tirar da alta disponibilidade: ações independentes, com o
  plano que diz a consequência; remover nó pede o nome digitado.

#### Composição e disposição

A seção Cluster fica depois da de firewall. No cabeçalho, o nome do
cluster, o quórum (votos presentes de esperados, com medidor) e o botão da
aba. Quatro abas: Nós e Alta disponibilidade e Grupos com um `DataGrid` em
largura total e a coluna ID (o nome do nó, o id da máquina, o nome do
grupo); Opções com um painel e Editar. O detalhe abre num painel na mesma
tela. Em 390 px as abas viram lista de seleção e a tabela, cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (`DataGrid`, diálogo, aviso,
`RegionState`, abas, medidor) e os do módulo Proxmox das specs 0091 a 0102
(`Meta`, `RadioCards`, `ToggleList`, `usePlannedForm`). Componente novo
ganha story.

#### Estados e acessibilidade

Carregando, vazio, sem cluster, sem quórum, erro de leitura com tentar de
novo, permissão negada, plano, plano recusado, enviando, conexão caída
durante a entrada, erro do Proxmox e resultado. A linha da tabela é link
por mouse e teclado, as abas seguem o padrão de teclado de abas, o motivo
de uma ação desligada fica ligado a ela, e o comando do `pvecm` tem botão
de copiar.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID nas abas Nós, Alta disponibilidade e Grupos da seção Cluster — Tarefa: T029
- **consultar**: a linha do item é link por mouse e teclado e abre o painel de detalhe dele na mesma tela — Tarefa: T029
- **criar**: formulário de criação de recurso e de grupo de alta disponibilidade, e de cluster, e o guia de entrada num cluster, aberto pelo botão de criar de cada aba — Tarefa: T030
- **editar**: ação de edição que abre o formulário com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T030
- **apagar**: ação de exclusão do item, independente, que confirma a consequência antes de executar — Tarefa: T031

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-004 e FR-005.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado, como nas specs 0090 a 0102: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-004 | Unidade | `shared/tests/proxmox-cluster.test.ts` | Passed: `bun test shared/tests/proxmox-cluster.test.ts` com 14 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-005, AC-006, AC-007, AC-008, AC-011 | Unidade | `shared/tests/proxmox-cluster-write.test.ts` | Passed: `bun test shared/tests/proxmox-cluster-write.test.ts` com 35 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-009, AC-010, AC-011 | Unidade | `shared/tests/proxmox-cluster-write.test.ts` | Passed: `bun test shared/tests/proxmox-cluster-write.test.ts` com 35 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-012, AC-013, AC-014 | Integração | `shared/tests/proxmox-cluster-api.test.ts` | Passed: `bun test shared/tests/proxmox-cluster-api.test.ts` com 17 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-015, AC-016, AC-017 | Integração | `shared/tests/proxmox-cluster-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-cluster-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-018, AC-019, AC-020 | Componente | `web/tests/modules/proxmox-cluster.test.tsx` | Passed: `bun test web/tests/modules/proxmox-cluster.test.tsx` com 20 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-021, AC-022, AC-023 | Componente | `shared/tests/tui-proxmox-cluster.test.ts` | Passed: `bun test shared/tests/tui-proxmox-cluster.test.ts` com 72 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-004, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-cluster.test.ts` | Passed: `bun test shared/tests/proxmox-cluster.test.ts` com 14 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-004, AC-010, AC-013, AC-016, AC-019, AC-022 | Unidade | `shared/tests/proxmox-cluster.test.ts` | Passed: `bun test shared/tests/proxmox-cluster.test.ts` com 14 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-003, AC-007, AC-009, AC-010, AC-011, AC-014, AC-017, AC-020, AC-023 | Unidade | `shared/tests/proxmox-cluster.test.ts` | Passed: `bun test shared/tests/proxmox-cluster.test.ts` com 14 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |
| NFR-004 | AC-015, AC-017, AC-023 | Integração | `shared/tests/proxmox-cluster-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-cluster-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 4548 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-cluster.test.ts shared/tests/proxmox-cluster-write.test.ts shared/tests/proxmox-cluster-api.test.ts shared/tests/proxmox-cluster-mcp.test.ts web/tests/modules/proxmox-cluster.test.tsx shared/tests/tui-proxmox-cluster.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (ler o estado do cluster) em `shared/tests/proxmox-cluster.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (ler as opções do datacenter) em `shared/tests/proxmox-cluster.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (ler a alta disponibilidade) em `shared/tests/proxmox-cluster.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura que falha e sem segredo) em `shared/tests/proxmox-cluster.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-001, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (mudar as opções do datacenter) em `shared/tests/proxmox-cluster-write.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (pôr e tirar máquinas da alta disponibilidade) em `shared/tests/proxmox-cluster-write.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (mudar o estado e mover um recurso) em `shared/tests/proxmox-cluster-write.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (grupos de alta disponibilidade) em `shared/tests/proxmox-cluster-write.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (criar um cluster) em `shared/tests/proxmox-cluster-write.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-003, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (juntar um nó a um cluster) em `shared/tests/proxmox-cluster-write.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-003, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (remover um nó e valores recusados) em `shared/tests/proxmox-cluster-write.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-002, FR-003, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (cluster pela api do serviço) em `shared/tests/proxmox-cluster-api.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (operações de cluster pela api) em `shared/tests/proxmox-cluster-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (api: erros e proteções) em `shared/tests/proxmox-cluster-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-004, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (tools de cluster no mcp) em `shared/tests/proxmox-cluster-mcp.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-005, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (mcp: ações sem segredo) em `shared/tests/proxmox-cluster-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (mcp: edições, paridade e proteções) em `shared/tests/proxmox-cluster-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-005, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (web: cluster e alta disponibilidade) em `web/tests/modules/proxmox-cluster.test.tsx`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cluster.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (web: mudar opções e alta disponibilidade) em `web/tests/modules/proxmox-cluster.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-006, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cluster.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (web: estados e proteções) em `web/tests/modules/proxmox-cluster.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-006, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cluster.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (tui: cluster) em `shared/tests/tui-proxmox-cluster.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-cluster.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (tui: mudar o cluster) em `shared/tests/tui-proxmox-cluster.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-cluster.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (tui: teclas, estados e paridade) em `shared/tests/tui-proxmox-cluster.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-007, NFR-001, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-cluster.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T024 [CODE] [US-001] Implementar a leitura do cluster, das opções do datacenter, dos dados de entrada e da alta disponibilidade, com o proxy mascarado e o aviso de quórum, em `shared/proxmox/cluster.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-007, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-001, FR-001, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["AC-001","AC-002","AC-003","AC-004","AC-007","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-001","FR-001","NFR-001","NFR-002","NFR-003"],"files":["shared/proxmox/cluster.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cluster.test.ts shared/tests/proxmox-cluster-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T025 [CODE] [US-002] Implementar os planos e a execução das escritas de opções, de recurso e de grupo de alta disponibilidade, de criar cluster, de entrar num cluster e de remover nó, com a validação, as recusas por token e as proteções, em `shared/proxmox/cluster.ts` — Refs: AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-002, FR-002, FR-003, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-002","FR-002","FR-003","NFR-001","NFR-002","NFR-003"],"files":["shared/proxmox/cluster.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cluster.test.ts shared/tests/proxmox-cluster-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands de `proxmox cluster` e de `proxmox ha` em `shared/commands/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, US-002, FR-001, FR-002, FR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-write.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","US-002","FR-001","FR-002","FR-003"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cluster.test.ts shared/tests/proxmox-cluster-write.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-003] Expor as rotas de leitura em `shared/service/api/routes/proxmox.ts`, aceitar as escritas em `shared/service/api/operations/catalog.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-003, AC-004, AC-007, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-004, NFR-001, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-003","AC-004","AC-007","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-004","NFR-001","NFR-002","NFR-003"],"files":["shared/service/api/routes/proxmox.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cluster-api.test.ts shared/tests/proxmox-cluster-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar as tools `proxmox_cluster` e `proxmox_cluster_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts` — Refs: AC-003, AC-004, AC-007, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-022, AC-023, US-003, FR-005, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cluster-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-003","AC-004","AC-007","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-022","AC-023","US-003","FR-005","NFR-002","NFR-003","NFR-004"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cluster-api.test.ts shared/tests/proxmox-cluster-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-003] Implementar a listagem de nós, de recursos de alta disponibilidade e de grupos em `DataGrid` em largura total com a coluna ID, o estado do cluster, e a linha como link que abre o painel de detalhe do item, em `web/src/modules/proxmox/ClusterSection.tsx`, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-004, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-006, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cluster.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-004","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-006","NFR-001"],"files":["web/src/modules/proxmox/ClusterSection.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-cluster.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-003] Implementar os formulários de criar e editar recurso e grupo de alta disponibilidade, de opções, de criar cluster e o guia de entrada num cluster, em `web/src/modules/proxmox/ClusterDialog.tsx`, com story — Refs: AC-004, AC-010, AC-011, AC-013, AC-014, AC-016, AC-017, AC-018, AC-019, AC-020, AC-022, AC-023, US-003, FR-006, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cluster.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-004","AC-010","AC-011","AC-013","AC-014","AC-016","AC-017","AC-018","AC-019","AC-020","AC-022","AC-023","US-003","FR-006","NFR-001","NFR-002"],"files":["web/src/modules/proxmox/ClusterDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-cluster.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Implementar a ação de apagar recurso, grupo e nó em `web/src/modules/proxmox/ClusterRemoveDialog.tsx`, com story, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts`, os textos em `web/src/modules/proxmox/cluster-messages.ts` e a ligação em `web/src/modules/proxmox/ProxmoxPage.tsx` — Refs: AC-003, AC-007, AC-009, AC-010, AC-011, AC-014, AC-017, AC-018, AC-019, AC-020, AC-023, US-003, FR-006, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cluster.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-003","AC-007","AC-009","AC-010","AC-011","AC-014","AC-017","AC-018","AC-019","AC-020","AC-023","US-003","FR-006","NFR-003"],"files":["web/src/modules/proxmox/ClusterRemoveDialog.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/modules/proxmox/cluster-messages.ts","web/src/modules/proxmox/ProxmoxPage.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-cluster.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Implementar a tela do cluster na TUI em `shared/tui/proxmox-cluster.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-004, AC-007, AC-009, AC-010, AC-011, AC-013, AC-014, AC-015, AC-016, AC-017, AC-019, AC-020, AC-021, AC-022, AC-023, US-003, FR-007, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-cluster.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-004","AC-007","AC-009","AC-010","AC-011","AC-013","AC-014","AC-015","AC-016","AC-017","AC-019","AC-020","AC-021","AC-022","AC-023","US-003","FR-007","NFR-001","NFR-002","NFR-003","NFR-004"],"files":["shared/tui/proxmox-cluster.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-cluster.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T033 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-012, AC-013, AC-014, AC-015, AC-016, AC-017, US-003, FR-004, FR-005 — Depends: T024, T025, T026, T027, T028, T029, T030, T031, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-012","AC-013","AC-014","AC-015","AC-016","AC-017","US-003","FR-004","FR-005"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-cluster-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-015, AC-017, AC-023, US-003, NFR-004 — Depends: T033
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

- Specs 0090 a 0102 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.116`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Senha do outro nó vazando em plano, registro ou histórico → só entra
  pelo caminho próprio, e cada superfície tem teste que procura o valor em
  toda a saída e em todo arquivo gravado.
- Remover o nó errado ou tirar o quórum → só nó desligado, nunca o da
  conexão, conta de votos antes do envio e o nome digitado.
- Entrar num cluster apaga a configuração do nó → o plano diz, o nó precisa
  estar vazio e a pessoa digita o nome.
- Rotas que o Proxmox não aceita por token de API → o lote 1 confere nos
  fontes; o que não der sai do escopo com a indicação do `pvecm` (DEC-004).
- Campo diferente da documentação → o lote 1 confere e registra.
- Não há cluster Proxmox nos testes → transporte injetado; a conferência
  real fica devida.

#### Suposições

- O token da conexão tem `Sys.Audit` para ler, `Sys.Modify` para mudar as
  opções e `Sys.Console` para a alta disponibilidade; criar cluster, entrar
  e remover nó pedem `root@pam` em pessoa. A lista vem da documentação; os lotes 1 e 5 conferem nos
  fontes públicos.

### 17. Decisões

- **DEC-001**: esta spec cobre o estado do cluster, as opções do
  datacenter, a alta disponibilidade (recursos e grupos), criar cluster,
  entrar e remover nó; regras de afinidade, QDevice, replicação e Ceph
  ficam fora.
- **DEC-002**: sem tabela nova.
- **DEC-003**: a senha do outro nó entra por `--password-stdin` ou
  `--password-env` na CLI, por rota própria na API e na web, e por campo
  escondido na TUI. A rota de operações e o MCP não juntam nó.
- **DEC-004**: se o Proxmox não aceitar criar cluster, entrar ou remover nó
  por token de API, ou se a conexão local só puder passar a senha como
  argumento, o command recusa antes do envio, explica e indica o `pvecm` no
  nó; a spec é ajustada com o achado.
- **DEC-005**: criar cluster, entrar e remover nó pedem o nome digitado
  (`--confirm-node` ou o nome do cluster) e não existem no MCP; remover nó
  só vale para nó desligado, que não é o da conexão e cuja saída não tira o
  quórum.
- **DEC-006**: os commands ficam sob `proxmox cluster` (`status`,
  `options show|set`, `create`, `join-info`, `join`, `node remove`) e
  `proxmox ha` (`status`, `resource`, `group`). No MCP há duas tools:
  `proxmox_cluster` (leitura, com `resource`) e `proxmox_cluster_action`
  (opções e alta disponibilidade, com `resource` e `action`).
- **DEC-007**: na web o cluster fica numa seção da página do Proxmox, com
  abas, sem rota nova.
- **DEC-008** (27/12/2026, achado do lote 1 nos fontes do `pve-cluster`):
  criar cluster, entrar e remover nó só aceitam `root@pam` em pessoa, e um
  token nunca é `root@pam`. Por isso `cluster join` nunca envia: mostra o
  plano, os avisos e o `pvecm add`, e nenhuma superfície tem campo de
  senha; a DEC-003 deixa de valer. `cluster create` e `cluster node remove`
  executam só pela conexão local, com `--yes` e o nome digitado, e por
  token recusam com o comando do `pvecm`. As escritas da alta
  disponibilidade pedem `Sys.Console`; `migrate` e `relocate` não devolvem
  tarefa; os grupos saíram no Proxmox VE 9 e a leitura diz isso.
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
| 2026-12-27 | 8 | Estimativa inicial: leitura do cluster, das opções do datacenter e da alta disponibilidade, gestão de recursos e grupos de alta disponibilidade, e criação de cluster e entrada de nó com a senha fora de argumentos e confirmação forte, nas cinco superfícies, sem tabela nova. |
