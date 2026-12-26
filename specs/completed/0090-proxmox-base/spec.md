# Especificação integrada: Proxmox VE: conexões por API e local, nós, VMs e contêineres LXC com ações de energia

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0090 |
| Slug | 0090-proxmox-base |
| Status | Complete |
| Effort | 13 |
| Effort updated at | 2026-12-25 |
| Effort rationale | Módulo novo com dois transportes (API REST e `pvesh`), tabela nova no service.db, token no cofre, nove commands, rotas da API, tools do MCP, página nova na web com mockup e Storybook, aba nova na TUI e manuais de quatro edições em dois idiomas. |
| ClickUp Task | 17tr6jhmn3d |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (página Proxmox na web e aba Proxmox na TUI) |
| Atualizada em | 2026-12-25 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O SetupVibe 2 gere máquinas virtuais só em dois casos: distribuições do WSL
(edições `windows` e `wsl`) e VMs do QEMU na própria máquina (edição
`omarchy`). Quem tem um servidor Proxmox VE, ou um cluster deles, precisa
sair do SetupVibe e abrir a interface do Proxmox ou um terminal no nó para
ver as VMs e os contêineres LXC e para ligar ou desligar cada um. O Luiz
pediu em 23/12/2026: "temos que adicionar o suport total para manipulação do
proxmox tanto por api quando local, suporte ao qmeu, docker swarm, wsl, tudo
que for possivel fazer". Não existe nenhum código de Proxmox no repositório.

#### Resultado desejado

O operador registra um ou mais servidores Proxmox, pela API REST com token
ou pelo `pvesh` quando o SetupVibe roda no próprio nó, vê os nós, as VMs, os
contêineres LXC e o armazenamento, e liga, desliga, reinicia, suspende e
retoma cada VM ou contêiner com plano e confirmação. Tudo existe na CLI, na
TUI, na web, na API e no MCP, pelo mesmo command registrado.

#### Métricas de sucesso

- Uma conexão registrada lista nós, VMs, contêineres e armazenamento em uma
  chamada, sem abrir a interface do Proxmox.
- Toda ação de energia mostra o plano antes de rodar e termina com o estado
  da tarefa do Proxmox (`OK` ou a mensagem de erro).
- O segredo do token nunca aparece em saída, log, resposta da API ou do MCP.
- `bun run validate` e `bun run docs:coverage` passam com o módulo novo.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do código de virtualização atual em 25/12/2026: não há interface
  de provedor; `shared/commands/virtualization.ts` tipa `"wsl" | "qemu"` e o
  `VirtualHost` não tem HTTP. O módulo Docker (specs 0087 a 0089) é o padrão
  mais próximo: módulo próprio em `shared/docker/`, commands, rotas de
  leitura dedicadas, escrita por `POST /api/v1/operations` e tools do MCP.

#### Fontes e contexto consultados

- `specs/inbox/processed/2026-12-23-170115-proxmox-virtualizacao-completa.md`.
- `shared/virtualization/`, `shared/commands/virtualization.ts`,
  `shared/commands/docker.ts`, `shared/docker/`,
  `shared/service/api/routes/docker.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/core/app/edition.ts`,
  `shared/core/config/credentials.ts`, `migrations/service/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): autenticação por token no cabeçalho
  `Authorization: PVEAPIToken=<usuário>@<realm>!<id>=<segredo>`; leituras
  `GET /version`, `GET /nodes`, `GET /cluster/resources?type=vm`,
  `GET /cluster/resources?type=storage`,
  `GET /nodes/{node}/{qemu|lxc}/{vmid}/status/current` e `.../config`;
  ações `POST /nodes/{node}/{qemu|lxc}/{vmid}/status/{start|shutdown|stop|reboot|suspend|resume}`,
  que devolvem um UPID; acompanhamento em
  `GET /nodes/{node}/tasks/{upid}/status`.
- `pvesh get|create <caminho> --output-format json` usa os mesmos caminhos
  no próprio nó, como root.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Em quais edições o Proxmox entra: `remote`, `omarchy`, `linux` e
  `server`, as quatro que têm serviço, web e paridade (DEC-002).
- Onde fica o token: o segredo vai para o cofre cifrado, com o nome
  `proxmox.<conexão>`; a tabela guarda só o identificador do token (DEC-003).
- Ordem em relação ao Swarm: o programa do Proxmox vem antes do histórico de
  logs e dos recursos avulsos do Swarm (Luiz, 23/12/2026).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Conexões do Proxmox: listar, adicionar (API ou local), testar e remover.
- Leitura de nós, de VMs e contêineres LXC (lista e detalhe) e de
  armazenamento.
- Ações de energia em VM e contêiner: `start`, `shutdown`, `stop`, `reboot`,
  `suspend` e `resume`, com plano, confirmação, espera da tarefa e resultado.
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições `remote`, `omarchy`,
  `linux` e `server`.
- Manuais das quatro edições em português e inglês, mapa de comandos,
  mockup e Storybook da web.

#### Fora de escopo

- Criar, clonar, apagar e migrar VMs e contêineres, snapshots, backups,
  templates e console: spec 0091.
- Gestão de armazenamento, redes, cluster, usuários e firewall do Proxmox:
  spec 0092.
- Ampliação do QEMU, do WSL e do Swarm: specs seguintes do programa.
- Edições `macos`, `windows` e `wsl`, que não têm serviço nem web.
- Login por usuário e senha com ticket: só token de API.

#### Atores

- Operador: Luiz e quem administra servidores com o SetupVibe pela TUI,
  pela web (Tailscale) ou por um agente no MCP.
- Servidor Proxmox VE 8 ou superior, alcançado pela rede ou no próprio nó.

### 4. Princípios e restrições do projeto

- PR-001: paridade TUI, web e MCP (regras de 06/12 e 22/12/2026): cada dado
  e cada ação desta spec existe nas três superfícies e na CLI.
- PR-002: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- PR-003: ação que muda estado tem plano, confirmação, progresso e resultado.
- PR-004: segredo só no cofre; nunca em argumento de linha de comando, log,
  resposta ou captura.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Registrar servidores Proxmox (P1)

Como operador, quero registrar um servidor Proxmox pela API com token ou
pelo próprio nó, para que o SetupVibe passe a enxergá-lo.

**Por que P1**: sem conexão não há leitura nem ação.
**Teste independente**: adicionar a conexão `casa` com token e ver
`connection test casa` devolver a versão do Proxmox.
**Requisitos**: FR-001, FR-002, FR-003, FR-004, NFR-001, NFR-002

#### US-002 — Ver nós, VMs, contêineres e armazenamento (P1)

Como operador, quero ver os nós com uso de CPU e memória, as VMs e os
contêineres com estado e consumo, e o armazenamento com o espaço usado,
para saber o que roda em cada servidor.

**Por que P1**: é a leitura que substitui a interface do Proxmox no dia a dia.
**Teste independente**: com a conexão `casa`, `proxmox guests` lista a VM
`100` e o contêiner `200` com nó, estado e memória.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-003

#### US-003 — Ligar, desligar e reiniciar (P1)

Como operador, quero ligar, desligar, reiniciar, suspender e retomar uma VM
ou um contêiner, com o plano antes e o resultado depois, para operar o
servidor sem sair do SetupVibe.

**Por que P1**: é a primeira manipulação pedida e a de uso mais frequente.
**Teste independente**: `proxmox guest shutdown 100 --dry-run` mostra o
plano; sem `--dry-run`, a tarefa termina `OK` e a VM aparece `stopped`.
**Requisitos**: FR-009, FR-010, FR-011, NFR-004

#### US-004 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas conexões, leituras e ações na aba Proxmox da
TUI, na página Proxmox da web e nas tools do MCP, para usar a superfície
que estiver à mão.

**Por que P1**: regra de paridade do projeto.
**Teste independente**: o teste de paridade lista os mesmos commands nas
quatro superfícies.
**Requisitos**: FR-012, FR-013, FR-014, FR-015, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Adicionar conexão por API com o segredo no cofre

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-001
Feature: Conexão por API

  Scenario: token lido de uma variável de ambiente
    Given a variável PVE_TOKEN com o segredo do token
    When o operador roda "proxmox connection add casa --url https://pve.casa:8006 --token-id root@pam!setupvibe --token-env PVE_TOKEN"
    Then a tabela proxmox_connections ganha a linha "casa" com mode "api"
    And o cofre guarda o segredo com o nome "proxmox.casa"
    And a saída e o log não trazem o segredo
```

#### AC-002 — Adicionar conexão local

**Cobre**: US-001, FR-001, FR-003

```gherkin
@US-001 @FR-001 @FR-003 @AC-002
Feature: Conexão local

  Scenario: nó com pvesh
    Given a máquina tem o programa "pvesh"
    When o operador roda "proxmox connection add local --local"
    Then a linha "local" fica com mode "local", sem url e sem token
```

#### AC-003 — Conexão local recusada fora de um nó

**Cobre**: US-001, FR-003

```gherkin
@US-001 @FR-003 @AC-003
Feature: Conexão local sem Proxmox

  Scenario: máquina sem pvesh
    Given a máquina não tem o programa "pvesh"
    When o operador roda "proxmox connection add local --local"
    Then o command falha dizendo que esta máquina não é um nó Proxmox
    And nenhuma linha é gravada
```

#### AC-004 — Entrada inválida ao adicionar

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-004
Feature: Validação da conexão

  Scenario Outline: campo inválido
    When o operador adiciona uma conexão com <campo> igual a <valor>
    Then o command falha com erro de uso e cita <campo>
    And nada é gravado na tabela nem no cofre

    Examples:
      | campo    | valor              |
      | name     | Casa Nova          |
      | url      | http://pve.casa    |
      | token-id | root               |
      | name     | casa (já existe)   |
```

#### AC-005 — Testar a conexão

**Cobre**: US-001, FR-004, NFR-002

```gherkin
@US-001 @FR-004 @NFR-002 @AC-005
Feature: Teste da conexão

  Scenario: servidor responde
    Given a conexão "casa" e o servidor na versão "8.4.1"
    When o operador roda "proxmox connection test casa"
    Then a saída traz a versão "8.4.1" e o número de nós

  Scenario: token recusado
    Given o servidor responde 401
    When o operador roda "proxmox connection test casa"
    Then o command falha dizendo que o token foi recusado
    And a mensagem não traz o segredo
```

#### AC-006 — Certificado autoassinado

**Cobre**: US-001, FR-002, FR-004, NFR-002

```gherkin
@US-001 @FR-002 @FR-004 @NFR-002 @AC-006
Feature: TLS da conexão

  Scenario: certificado não confiável sem --insecure
    Given o servidor usa certificado autoassinado
    When o operador testa a conexão criada sem "--insecure"
    Then o command falha explicando o certificado e citando "--insecure"

  Scenario: conexão criada com --insecure
    When o operador lista as conexões
    Then a conexão aparece com o aviso "TLS sem verificação"
```

#### AC-007 — Remover conexão

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-007
Feature: Remoção da conexão

  Scenario: remoção confirmada
    When o operador roda "proxmox connection remove casa --confirm casa"
    Then a linha "casa" some da tabela
    And o segredo "proxmox.casa" some do cofre

  Scenario: sem confirmação
    When o operador roda "proxmox connection remove casa"
    Then o command falha pedindo "--confirm casa"
```

#### AC-008 — Lista de nós

**Cobre**: US-002, FR-005

```gherkin
@US-002 @FR-005 @AC-008
Feature: Nós

  Scenario: cluster com dois nós
    Given a conexão "casa" com os nós "pve1" online e "pve2" offline
    When o operador roda "proxmox nodes"
    Then cada nó aparece com estado, CPU, memória usada e total e uptime
    And "pve2" aparece como offline, sem números de uso
```

#### AC-009 — Lista de VMs e contêineres com filtros

**Cobre**: US-002, FR-006

```gherkin
@US-002 @FR-006 @AC-009
Feature: VMs e contêineres

  Scenario: lista completa
    Given a VM 100 "web" running em "pve1" e o contêiner 200 "db" stopped em "pve1"
    When o operador roda "proxmox guests"
    Then as duas linhas aparecem com vmid, nome, tipo, nó, estado, CPU, memória e disco

  Scenario: filtro por tipo e estado
    When o operador roda "proxmox guests --type lxc --status stopped"
    Then só o contêiner 200 aparece
```

#### AC-010 — Detalhe de uma VM ou contêiner

**Cobre**: US-002, FR-007

```gherkin
@US-002 @FR-007 @AC-010
Feature: Detalhe

  Scenario: VM existente
    When o operador roda "proxmox guest show 100"
    Then a saída traz estado, nó, núcleos, memória, discos, redes e uptime

  Scenario: vmid inexistente
    When o operador roda "proxmox guest show 999"
    Then o command falha dizendo que não há VM nem contêiner 999 na conexão
```

#### AC-011 — Armazenamento

**Cobre**: US-002, FR-008

```gherkin
@US-002 @FR-008 @AC-011
Feature: Armazenamento

  Scenario: armazenamentos por nó
    When o operador roda "proxmox storage"
    Then cada armazenamento aparece com nó, tipo, conteúdo, usado, total e se está ativo
```

#### AC-012 — Conexão padrão e conexão obrigatória

**Cobre**: US-002, FR-005, FR-006, NFR-003

```gherkin
@US-002 @FR-005 @FR-006 @NFR-003 @AC-012
Feature: Escolha da conexão

  Scenario: uma conexão registrada
    Given só a conexão "casa"
    When o operador roda "proxmox nodes" sem "--connection"
    Then a conexão "casa" é usada

  Scenario: várias conexões
    Given as conexões "casa" e "escritorio"
    When o operador roda "proxmox nodes" sem "--connection"
    Then o command falha com erro de uso e lista as conexões

  Scenario: nenhuma conexão
    When o operador roda "proxmox nodes"
    Then o command falha orientando "proxmox connection add"
```

#### AC-013 — Plano de uma ação de energia

**Cobre**: US-003, FR-009, FR-010

```gherkin
@US-003 @FR-009 @FR-010 @AC-013
Feature: Plano

  Scenario: dry run de shutdown
    Given a VM 100 "web" running em "pve1"
    When o operador roda "proxmox guest shutdown 100 --dry-run"
    Then o plano traz a conexão, o nó, o tipo, o nome, o estado atual e o caminho da API
    And nenhuma requisição de escrita é feita
```

#### AC-014 — Ação executada até a tarefa terminar

**Cobre**: US-003, FR-009, FR-011, NFR-004

```gherkin
@US-003 @FR-009 @FR-011 @NFR-004 @AC-014
Feature: Execução

  Scenario: shutdown concluído
    When o operador roda "proxmox guest shutdown 100"
    Then o SetupVibe envia o POST de shutdown e acompanha o UPID
    And a saída traz o UPID, o estado "OK" e o estado novo "stopped"

  Scenario: tarefa do Proxmox falha
    Given a tarefa termina com exitstatus "VM is locked (backup)"
    Then o command falha com essa mensagem e o UPID

  Scenario: tempo esgotado
    Given a tarefa não termina em "--timeout 5"
    Then o command falha dizendo que a tarefa segue no Proxmox e traz o UPID
```

#### AC-015 — Ação sem efeito e parada forçada

**Cobre**: US-003, FR-010

```gherkin
@US-003 @FR-010 @AC-015
Feature: Regras das ações

  Scenario: ligar o que já está ligado
    Given a VM 100 running
    When o operador roda "proxmox guest start 100"
    Then o command termina sem requisição de escrita, dizendo que já está running

  Scenario: stop exige confirmação
    When o operador roda "proxmox guest stop 100"
    Then o command falha pedindo "--confirm 100"

  Scenario: suspend em contêiner
    When o operador roda "proxmox guest suspend 200"
    Then o command falha dizendo que suspend e resume valem só para VM
```

#### AC-016 — Transporte local usa os mesmos caminhos

**Cobre**: US-001, US-003, FR-003, FR-009, NFR-004

```gherkin
@US-001 @US-003 @FR-003 @FR-009 @NFR-004 @AC-016
Feature: Transporte local

  Scenario: leitura e ação pelo pvesh
    Given a conexão "local"
    When o operador roda "proxmox guests" e "proxmox guest start 100"
    Then o SetupVibe roda "pvesh get /cluster/resources --type vm --output-format json"
    And roda "pvesh create /nodes/pve1/qemu/100/status/start"
    And acompanha o UPID pelo pvesh, uma consulta por segundo, até a tarefa parar
```

#### AC-017 — API do serviço

**Cobre**: US-004, FR-005, FR-006, FR-007, FR-008, FR-010, FR-012, NFR-001

```gherkin
@US-004 @FR-005 @FR-006 @FR-007 @FR-008 @FR-010 @FR-012 @NFR-001 @AC-017
Feature: Rotas da API

  Scenario: leitura
    When um cliente autenticado chama GET /api/v1/proxmox
    Then recebe as conexões, sem o segredo, e para cada uma nós, guests e storage ou o erro

  Scenario: detalhe
    When o cliente chama GET /api/v1/proxmox/casa/guests/100
    Then recebe o mesmo detalhe de "proxmox guest show 100 --json"

  Scenario: adicionar conexão pela API
    When o cliente envia POST /api/v1/proxmox/connections com o segredo no corpo
    Then a conexão é criada e o segredo não aparece na resposta nem no log de requisições

  Scenario: ação pela API
    When o cliente envia POST /api/v1/operations com o command "proxmox guest shutdown"
    Then o dry run vem por padrão e a execução exige confirmação
```

#### AC-018 — Tools do MCP

**Cobre**: US-004, FR-007, FR-013, NFR-001, NFR-003

```gherkin
@US-004 @FR-007 @FR-013 @NFR-001 @NFR-003 @AC-018
Feature: MCP

  Scenario: paridade
    When o servidor MCP lista as tools numa edição com Proxmox
    Then existem tools para conexões, nós, guests, detalhe, storage e ação de energia
    And a tool de ação vem com dry_run verdadeiro por padrão e exige confirm
    And "proxmox_guest" devolve o mesmo detalhe de "proxmox guest show --json"

  Scenario: segredo fora do MCP
    When um agente adiciona uma conexão pelo MCP
    Then a tool aceita token_env ou uma credencial já gravada no cofre, nunca o segredo
```

#### AC-019 — Página Proxmox na web

**Cobre**: US-004, FR-005, FR-006, FR-008, FR-011, FR-014

```gherkin
@US-004 @FR-005 @FR-006 @FR-008 @FR-011 @FR-014 @AC-019
Feature: Web

  Scenario: página com conexão
    When o operador abre /proxmox
    Then vê as conexões, os nós com medidores, a tabela de VMs e contêineres e o armazenamento

  Scenario: ação com plano
    When o operador escolhe Desligar na VM 100
    Then o diálogo mostra o plano e só executa depois de confirmar
    And o resultado traz o UPID, o estado da tarefa e o estado novo da VM

  Scenario: sem conexão
    When não há conexão registrada
    Then a página mostra o estado vazio com o formulário Adicionar servidor
```

#### AC-020 — Aba Proxmox na TUI

**Cobre**: US-004, FR-005, FR-006, FR-011, FR-015, NFR-003

```gherkin
@US-004 @FR-005 @FR-006 @FR-011 @FR-015 @NFR-003 @AC-020
Feature: TUI

  Scenario: lista e ação
    When o operador abre a aba Proxmox
    Then vê o painel de resumo com medidores por nó e a lista de VMs e contêineres agrupada por nó
    And uma ação passa por plano, confirmação, progresso e resultado com o UPID e o estado da tarefa

  Scenario: edição sem Proxmox
    When a edição é "macos", "windows" ou "wsl"
    Then a aba e o command "proxmox" não existem
```

#### AC-021 — Falhas de rede e de permissão no teste da conexão

**Cobre**: US-001, FR-004, NFR-002

```gherkin
@US-001 @FR-004 @NFR-002 @AC-021
Feature: Erros do teste da conexão

  Scenario Outline: causa legível
    Given o servidor responde com <situação>
    When o operador roda "proxmox connection test casa"
    Then o command falha com a mensagem <mensagem> em até 10 segundos

    Examples:
      | situação              | mensagem                          |
      | 403                   | permissão insuficiente do token   |
      | conexão recusada      | servidor inalcançável             |
      | sem resposta          | tempo esgotado                    |
      | HTML no lugar de JSON | resposta inesperada com o status  |
```

#### AC-022 — API com conexão fora do ar e sem autenticação

**Cobre**: US-004, FR-012, NFR-002

```gherkin
@US-004 @FR-012 @NFR-002 @AC-022
Feature: Erros da API do serviço

  Scenario: uma conexão fora do ar
    Given as conexões "casa" no ar e "escritorio" inalcançável
    When o cliente chama GET /api/v1/proxmox
    Then "casa" vem com os dados e "escritorio" com o erro, na mesma resposta

  Scenario: sem autenticação
    When um cliente sem sessão chama GET /api/v1/proxmox
    Then recebe 401
```

#### AC-023 — OpenAPI descreve as rotas do Proxmox

**Cobre**: US-004, FR-012

```gherkin
@US-004 @FR-012 @AC-023
Feature: OpenAPI

  Scenario: documento da API
    When o cliente lê o documento OpenAPI do serviço
    Then ele descreve GET /api/v1/proxmox, o detalhe do guest e POST /api/v1/proxmox/connections
    And o campo do segredo aparece como somente escrita
```

#### AC-024 — Ação de energia pelo MCP

**Cobre**: US-004, FR-010, FR-013

```gherkin
@US-004 @FR-010 @FR-013 @AC-024
Feature: proxmox_guest_action

  Scenario: plano por padrão
    When o agente chama proxmox_guest_action com action "shutdown" e vmid 100
    Then recebe o plano, sem requisição de escrita

  Scenario: execução confirmada
    When o agente repete com dry_run falso e confirm verdadeiro
    Then a ação roda e a resposta traz o UPID e o estado novo

  Scenario: parada forçada
    When o agente chama a action "stop" sem confirm_name igual ao vmid
    Then a tool recusa a chamada
```

#### AC-025 — MCP por HTTP e edições sem Proxmox

**Cobre**: US-004, FR-013, NFR-003

```gherkin
@US-004 @FR-013 @NFR-003 @AC-025
Feature: Alcance das tools

  Scenario: HTTP
    When um cliente lista as tools pelo MCP HTTP do serviço
    Then as nove tools do Proxmox aparecem, iguais às do stdio

  Scenario: edição sem Proxmox
    When o servidor MCP roda na edição "macos", "windows" ou "wsl"
    Then nenhuma tool "proxmox_" é registrada
```

#### AC-026 — Formulário Adicionar servidor na web

**Cobre**: US-004, FR-002, FR-014, NFR-001

```gherkin
@US-004 @FR-002 @FR-014 @NFR-001 @AC-026
Feature: Adicionar servidor

  Scenario: conexão por API
    When o operador preenche nome, URL, identificador do token e segredo e envia
    Then a web chama POST /api/v1/proxmox/connections e a conexão aparece na página
    And o campo do segredo é do tipo senha e some depois do envio

  Scenario: erro de validação
    When o operador informa uma URL sem https
    Then o campo mostra o erro e nada é enviado
```

#### AC-027 — Estados da página Proxmox

**Cobre**: US-004, FR-014, NFR-002

```gherkin
@US-004 @FR-014 @NFR-002 @AC-027
Feature: Estados da web

  Scenario: conexão com erro
    Given a conexão "escritorio" inalcançável
    Then o cartão dela mostra o erro e o botão Testar, e as outras conexões seguem visíveis

  Scenario: nó offline e TLS sem verificação
    Then o nó offline aparece sem medidores e a conexão insegura mostra o aviso

  Scenario: tela de 390 px
    Then a tabela de VMs e contêineres vira lista de cartões, sem rolagem horizontal
```

#### AC-028 — Conexões pela TUI

**Cobre**: US-004, FR-001, FR-015

```gherkin
@US-004 @FR-001 @FR-015 @AC-028
Feature: Conexões na aba Proxmox

  Scenario: adicionar, testar e remover
    When o operador adiciona uma conexão pelos campos da TUI
    Then o segredo é digitado em campo oculto e a conexão aparece na lista
    And Testar mostra a versão, e Remover pede o nome antes de apagar
```

#### AC-029 — Filtro e estados da aba Proxmox

**Cobre**: US-004, FR-015

```gherkin
@US-004 @FR-015 @AC-029
Feature: Estados da TUI

  Scenario: filtro
    When o operador digita "web" no filtro
    Then só as linhas com "web" no nome, no vmid ou nas tags ficam

  Scenario: sem conexão
    Then a aba mostra o estado vazio com a tecla de adicionar servidor

  Scenario: conexão com erro
    Then o painel da conexão mostra o símbolo, a cor e a palavra do erro
```

#### AC-030 — Uma ação por vez na mesma conexão

**Cobre**: US-003, FR-009, NFR-004

```gherkin
@US-003 @FR-009 @NFR-004 @AC-030
Feature: Trava por conexão

  Scenario: duas ações ao mesmo tempo
    Given uma ação em andamento na conexão "casa"
    When outra ação começa na mesma conexão
    Then ela espera a primeira terminar ou falha dizendo que a conexão está ocupada

  Scenario: conexões diferentes
    Then ações em "casa" e "escritorio" rodam sem esperar uma pela outra
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox connection list|add|test|remove` devem manter as
  conexões na tabela `proxmox_connections` do `service.db`. O nome segue
  `[a-z0-9][a-z0-9-]{0,31}` e é único. `remove` exige `--confirm <nome>` e
  apaga a linha e a credencial `proxmox.<nome>` do cofre.
- **FR-002**: `connection add <nome> --url <https://host[:porta]> --token-id <usuário@realm!id>`
  deve ler o segredo de `--token-env <VARIÁVEL>`, de `--token-stdin` ou de
  uma credencial `proxmox.<nome>` já gravada, nunca de um argumento. A URL
  precisa ser `https`; a porta padrão é 8006. `--insecure` grava a conexão
  sem verificação de TLS e ela passa a aparecer com esse aviso.
- **FR-003**: `connection add <nome> --local` deve exigir o programa
  `pvesh` na máquina e gravar `mode: local`. O transporte local roda
  `pvesh get|create <caminho> --output-format json`, direto quando o
  usuário é root e com `sudo -n` nos demais casos; sem permissão, o command
  falha dizendo como liberar.
- **FR-004**: `connection test <nome>` deve chamar `GET /version` e
  `GET /nodes` e devolver versão, release e número de nós, com mensagens
  próprias para token recusado (401), permissão insuficiente (403),
  certificado não confiável, servidor inalcançável e tempo esgotado.
- **FR-005**: `proxmox nodes` deve listar os nós com estado, CPU (fração e
  núcleos), memória usada e total, disco raiz usado e total e uptime.
- **FR-006**: `proxmox guests` deve listar VMs e contêineres a partir de
  `GET /cluster/resources?type=vm`, com vmid, nome, tipo (`vm` ou `lxc`),
  nó, estado, CPU, memória, disco, uptime, tags e se é template, e aceitar
  `--node`, `--type vm|lxc` e `--status`.
- **FR-007**: `proxmox guest show <vmid>` deve juntar `status/current` e
  `config` e devolver estado, nó, núcleos, memória, discos, interfaces de
  rede, sistema e uptime; vmid inexistente falha com mensagem própria.
- **FR-008**: `proxmox storage` deve listar os armazenamentos por nó com
  tipo, conteúdo, usado, total e se está ativo, e aceitar `--node`.
- **FR-009**: `proxmox guest start|shutdown|stop|reboot|suspend|resume <vmid>`
  devem localizar o nó e o tipo pelo vmid, enviar o `POST` de estado e
  acompanhar o UPID até a tarefa parar ou até `--timeout <segundos>` (padrão
  120).
- **FR-010**: toda ação de energia deve aceitar `--dry-run` com o plano
  (conexão, nó, tipo, nome, estado atual, caminho da API). `stop` exige
  `--confirm <vmid>`. Ação que não muda o estado termina sem escrita.
  `suspend` e `resume` valem só para VM. Template recusa toda ação.
- **FR-011**: o resultado da ação deve trazer o UPID, o `exitstatus` da
  tarefa e o estado novo; tarefa com erro ou tempo esgotado falha o command
  com o UPID na mensagem.
- **FR-012**: a API deve expor `GET /api/v1/proxmox` (conexões e, para cada
  uma, nós, guests e storage ou o erro), `GET /api/v1/proxmox/:connection/guests/:vmid`
  e `POST /api/v1/proxmox/connections` (adicionar com o segredo no corpo);
  teste, remoção e ações de energia entram na lista de `POST /api/v1/operations`.
  O OpenAPI descreve as rotas.
- **FR-013**: o MCP deve expor, nas quatro edições, as tools
  `proxmox_connections`, `proxmox_connection_add`, `proxmox_connection_test`,
  `proxmox_connection_remove`, `proxmox_nodes`, `proxmox_guests`,
  `proxmox_guest`, `proxmox_storage` e `proxmox_guest_action`, chamando os
  mesmos commands; escrita com `dry_run` verdadeiro por padrão e `confirm`.
- **FR-014**: a web deve ter a página `/proxmox` com conexões, nós com
  medidores, tabela de VMs e contêineres com filtro por nó, tipo e estado,
  detalhe, armazenamento, ações com diálogo de plano e o formulário
  Adicionar servidor; o cartão Proxmox entra na Home.
- **FR-015**: a TUI deve ter a aba Proxmox no padrão de `TUI.md`: resumo
  com medidores por nó, lista agrupada por nó com seleção, filtro e ações,
  e o fluxo plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: o segredo do token fica só no cofre cifrado; não aparece em
  saída, `--json`, log, resposta da API, tool do MCP, captura ou teste de
  snapshot. O cabeçalho `Authorization` entra na redação de logs.
- **NFR-002**: toda chamada à API do Proxmox tem tempo limite (10 s por
  padrão) e erro com causa legível; uma conexão fora do ar não derruba a
  leitura das demais.
- **NFR-003**: paridade: o teste de paridade cobre os commands `proxmox`
  nas quatro edições e nas quatro superfícies.
- **NFR-004**: as ações de uma mesma conexão rodam uma por vez (trava
  `exclusive`), e a espera da tarefa consulta o estado a cada segundo.

#### Erros e casos-limite

- Cluster com nó offline: os guests do nó aparecem com estado `unknown`.
- Token sem `VM.PowerMgmt`: a ação falha com a permissão que falta.
- Dois guests não podem ter o mesmo vmid num cluster; em conexões
  diferentes o vmid se repete, por isso toda leitura e ação é por conexão.
- Resposta da API que não é JSON (proxy na frente): erro citando o status.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo Docker é o modelo: lógica em `shared/docker/`, commands em
`shared/commands/docker.ts`, leitura em `shared/service/api/routes/docker.ts`,
escrita pela lista de `shared/parity.ts`, tools em `shared/mcp/tools.ts`,
telas em `shared/tui/docker*.ts` e `web/src/modules/docker/`.

#### Arquitetura e módulos

- `shared/proxmox/transport.ts`: interface `ProxmoxTransport` com
  `request(method, path, params)`; `apiTransport` (fetch, cabeçalho do
  token, TLS, tempo limite, erros) e `localTransport` (`pvesh`, com `sudo -n`
  quando preciso). Os dois recebem as dependências por parâmetro.
- `shared/proxmox/connections.ts`: tabela, cofre e validação.
- `shared/proxmox/resources.ts`: nós, guests, detalhe e armazenamento, com
  esquemas zod das respostas.
- `shared/proxmox/actions.ts`: plano, execução, espera do UPID e trava.
- `shared/commands/proxmox.ts`: os commands, registrados nas edições com a
  capacidade `proxmox` (`shared/core/app/edition.ts` e
  `shared/core/cli/commands.ts`).

#### Migrations

`migrations/service/0007_proxmox_connections.ts`, aditiva, registrada em
`SERVICE_MIGRATIONS`.

#### Models

Sem ORM: funções de acesso em `connections.ts`, no padrão de
`shared/docker/stack-sources.ts`.

#### Controllers e casos de uso

`shared/service/api/routes/proxmox.ts` para as leituras e para
`POST /api/v1/proxmox/connections`; ações pela rota de operações.

#### Views e experiência

Web: `web/src/modules/proxmox/` (`ProxmoxPage`, `ConnectionForm`,
`GuestTable`, `GuestDetail`, `GuestActionDialog`). TUI:
`shared/tui/proxmox.ts` e auxiliares.

#### Queries e repositórios

`listConnections`, `getConnection`, `insertConnection`, `deleteConnection`.

#### Jobs e processamento assíncrono

Nenhum job: a espera do UPID acontece dentro do command.

#### Estrutura de arquivos

```text
migrations/service/0007_proxmox_connections.ts
shared/proxmox/{transport,connections,resources,actions}.ts
shared/commands/proxmox.ts
shared/service/api/routes/proxmox.ts
shared/tui/proxmox*.ts
shared/tests/proxmox-*.test.ts
web/src/modules/proxmox/*.tsx
web/tests/modules/proxmox.test.tsx
mockup/data/proxmox.ts, resources/js/pages/proxmox.tsx
```

### 9. Modelo de dados

#### Entidades

| Tabela | Coluna | Tipo | Regra |
| --- | --- | --- | --- |
| `proxmox_connections` | `name` | TEXT PK | `[a-z0-9][a-z0-9-]{0,31}` |
| | `mode` | TEXT | `api` ou `local` |
| | `url` | TEXT NULL | `https://host:porta`, só em `api` |
| | `token_id` | TEXT NULL | `usuário@realm!id`, só em `api` |
| | `tls_verify` | INTEGER | 1 por padrão; 0 com `--insecure` |
| | `created_at` | TEXT | ISO 8601 UTC |
| | `tested_at` | TEXT NULL | último teste com sucesso |
| | `version` | TEXT NULL | versão vista no último teste |

O segredo fica no cofre, com o nome `proxmox.<name>`.

#### Estados e transições

Conexão: criada, testada (com `tested_at`) e removida. Guest: os estados do
Proxmox (`running`, `stopped`, `paused`, `suspended`, `unknown`).

#### Migração e retenção

Tabela nova, sem dado anterior. Remover a conexão apaga a linha e o segredo.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: página Proxmox na web e aba Proxmox na TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, VMs e contêineres, armazenamento, ações |
| `/proxmox/:connection/guests/:vmid` | detalhe de uma VM ou contêiner e suas ações |
| Aba Proxmox (TUI) | os mesmos dados e ações |

#### Fluxo de informação e navegação

Home (cartão Proxmox) → `/proxmox` → detalhe. Seletor de conexão no topo
quando há mais de uma.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: Home da web e da TUI — **Rótulo**: cartão Proxmox — **Destino**:
  `/proxmox` e a aba Proxmox.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Adicionar servidor: nome, modo (API ou local), URL, identificador do token,
segredo do token e a opção de TLS sem verificação, com ajuda ao lado sobre
como criar o token no Proxmox. Ações de energia por linha e no detalhe.

#### Composição e disposição

Faixa de conexões com estado; grade de nós com medidores de CPU e memória;
tabela de VMs e contêineres com filtros; seção de armazenamento com barras
de uso. Em 390 px a tabela vira lista de cartões.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (tabela, medidores, diálogo de
plano das operações, formulário, estado vazio). Componente novo ganha story.

#### Estados e acessibilidade

Carregando, vazio (sem conexão), erro por conexão, conexão sem verificação
de TLS, nó offline. Ações com nome acessível, foco visível e diálogo com
foco preso.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável.
- **listar**: DataGrid em largura total com a coluna ID (vmid) na tabela de VMs e contêineres, e a lista de conexões — Tarefa: T031
- **consultar**: a linha inteira é link por mouse e teclado e abre o detalhe da VM ou do contêiner — Tarefa: T048
- **criar**: formulário Adicionar servidor cria a conexão; criar VM e contêiner fica para a spec 0091 — Tarefa: T045
- **editar**: a edição do que esta spec cobre é o estado de energia, pelas ações Ligar, Desligar, Reiniciar, Suspender e Retomar na linha e no detalhe, com diálogo de plano; a conexão não se edita, é removida e adicionada de novo — Tarefa: T046
- **apagar**: ação independente Remover servidor, com o nome digitado e o aviso de que o Proxmox fica intacto; apagar VM e contêiner fica para a spec 0091 — Tarefa: T047

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-012 e FR-013.

#### APIs externas utilizadas

API REST do Proxmox VE (`/api2/json`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador `SPECSFY: AC-NNN`, antes do
código. O transporte é injetado: os testes usam um transporte falso que
registra as requisições e devolve respostas gravadas; o `apiTransport` é
testado com um `fetch` falso e o `localTransport` com um `run` falso.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-007 | Unidade | `shared/tests/proxmox-connections.test.ts` | Passed: `bun test shared/tests/proxmox-connections.test.ts` com 12 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-002 | AC-001, AC-004, AC-006 | Unidade | `shared/tests/proxmox-connections.test.ts` | Passed: `bun test shared/tests/proxmox-connections.test.ts` com 12 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-003 | AC-002, AC-003, AC-016 | Unidade | `shared/tests/proxmox-transport.test.ts` | Passed: `bun test shared/tests/proxmox-transport.test.ts` com 12 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-004 | AC-005, AC-006, AC-021 | Unidade | `shared/tests/proxmox-transport.test.ts` | Passed: `bun test shared/tests/proxmox-transport.test.ts` com 12 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-005 | AC-008, AC-012, AC-017 | Unidade | `shared/tests/proxmox-resources.test.ts` | Passed: `bun test shared/tests/proxmox-resources.test.ts` com 14 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-006 | AC-009, AC-012, AC-017 | Unidade | `shared/tests/proxmox-resources.test.ts` | Passed: `bun test shared/tests/proxmox-resources.test.ts` com 14 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-007 | AC-010, AC-017, AC-018 | Unidade | `shared/tests/proxmox-resources.test.ts` | Passed: `bun test shared/tests/proxmox-resources.test.ts` com 14 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-008 | AC-011, AC-017, AC-019 | Unidade | `shared/tests/proxmox-resources.test.ts` | Passed: `bun test shared/tests/proxmox-resources.test.ts` com 14 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-009 | AC-013, AC-014, AC-016, AC-030 | Unidade | `shared/tests/proxmox-actions.test.ts` | Passed: `bun test shared/tests/proxmox-actions.test.ts` com 13 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-010 | AC-013, AC-015, AC-024 | Unidade | `shared/tests/proxmox-actions.test.ts` | Passed: `bun test shared/tests/proxmox-actions.test.ts` com 13 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-011 | AC-014, AC-019, AC-020 | Unidade | `shared/tests/proxmox-actions.test.ts` | Passed: `bun test shared/tests/proxmox-actions.test.ts` com 13 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-012 | AC-017, AC-022, AC-023 | Integração | `shared/tests/proxmox-api.test.ts` | Passed: `bun test shared/tests/proxmox-api.test.ts` com 15 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-013 | AC-018, AC-024, AC-025 | Integração | `shared/tests/proxmox-mcp-parity.test.ts` | Passed: `bun test shared/tests/proxmox-mcp-parity.test.ts` com 10 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-014 | AC-019, AC-026, AC-027 | Componente | `web/tests/modules/proxmox.test.tsx` | Passed: `bun test web/tests/modules/proxmox.test.tsx` com 19 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| FR-015 | AC-020, AC-028, AC-029 | Componente | `shared/tests/tui-proxmox.test.ts` | Passed: `bun test shared/tests/tui-proxmox.test.ts` com 38 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| NFR-001 | AC-001, AC-017, AC-018 | Integração | `shared/tests/proxmox-api.test.ts` | Passed: `bun test shared/tests/proxmox-api.test.ts` com 15 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| NFR-002 | AC-005, AC-006, AC-021 | Unidade | `shared/tests/proxmox-transport.test.ts` | Passed: `bun test shared/tests/proxmox-transport.test.ts` com 12 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| NFR-003 | AC-012, AC-018, AC-025 | Regressão | `shared/tests/proxmox-mcp-parity.test.ts` | Passed: `bun test shared/tests/proxmox-mcp-parity.test.ts` com 10 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |
| NFR-004 | AC-014, AC-016, AC-030 | Unidade | `shared/tests/proxmox-actions.test.ts` | Passed: `bun test shared/tests/proxmox-actions.test.ts` com 13 casos e 0 falhas; `bun run validate` com 2206 passando e 0 falhas em 25/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-connections.test.ts shared/tests/proxmox-transport.test.ts shared/tests/proxmox-resources.test.ts shared/tests/proxmox-actions.test.ts shared/tests/proxmox-api.test.ts shared/tests/proxmox-mcp-parity.test.ts shared/tests/tui-proxmox.test.ts web/tests/modules/proxmox.test.tsx < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

Passed: 4 histórias, 30 cenários, 15 requisitos funcionais e 4 não funcionais conferidos pelo `gate spec` em 25/12/2026.

#### Gate do Ato II — Plano

Passed: plano técnico, migração 0007, 30 tarefas TDD (uma por cenário), 16 de código, documentação e regressão conferidos pelo `gate tasks` em 25/12/2026.

#### Gate do Ato III — Entrega

Passed: os 30 cenários com testes GREEN (116 casos nos oito arquivos de teste do Proxmox); `bun run validate` com 2206 testes passando, 0 falhas e o binário gerado; `bun run coverage` com 94,91% de linhas e 91,78% de funções; `bun run docs:coverage` em 100% nas edições e idiomas; 390 capturas regeneradas; revisão visual da página Proxmox renderizada em 1440 px com o preview de desenvolvimento, com a troca dos pontos medianos por peças separadas. Nada foi executado contra um Proxmox real nem contra um `pvesh` real: os transportes foram testados com respostas gravadas, e a homologação num servidor fica como roteiro. Conferido em 25/12/2026.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (conexão por API com o segredo no cofre) em `shared/tests/proxmox-connections.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-connections.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (conexão local) em `shared/tests/proxmox-connections.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-connections.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (conexão local recusada sem pvesh) em `shared/tests/proxmox-connections.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-connections.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (entrada inválida) em `shared/tests/proxmox-connections.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-connections.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (teste da conexão e token recusado) em `shared/tests/proxmox-transport.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-transport.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (certificado autoassinado e --insecure) em `shared/tests/proxmox-transport.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-transport.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-001] Escrever o teste RED de AC-007 (remoção com confirmação) em `shared/tests/proxmox-connections.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-connections.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (lista de nós) em `shared/tests/proxmox-resources.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-resources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (guests com filtros) em `shared/tests/proxmox-resources.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-resources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (detalhe e vmid inexistente) em `shared/tests/proxmox-resources.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-resources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (armazenamento) em `shared/tests/proxmox-resources.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-resources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-002] Escrever o teste RED de AC-012 (conexão padrão e obrigatória) em `shared/tests/proxmox-resources.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-002, FR-005, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-resources.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (plano da ação) em `shared/tests/proxmox-actions.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-003, FR-009, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (execução, falha da tarefa e tempo esgotado) em `shared/tests/proxmox-actions.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-003, FR-009, FR-011, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-003] Escrever o teste RED de AC-015 (ação sem efeito, stop com confirmação, suspend em contêiner) em `shared/tests/proxmox-actions.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-003, FR-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (transporte local com pvesh) em `shared/tests/proxmox-transport.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-001, US-003, FR-003, FR-009, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-transport.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-004] Escrever o teste RED de AC-017 (rotas da API) em `shared/tests/proxmox-api.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-004, FR-005, FR-006, FR-007, FR-008, FR-010, FR-012, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-004] Escrever o teste RED de AC-018 (tools do MCP) em `shared/tests/proxmox-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-004, FR-007, FR-013, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-004] Escrever o teste RED de AC-019 (página Proxmox na web) em `web/tests/modules/proxmox.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-004, FR-005, FR-006, FR-008, FR-011, FR-014 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-004] Escrever o teste RED de AC-020 (aba Proxmox na TUI) em `shared/tests/tui-proxmox.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-004, FR-005, FR-006, FR-011, FR-015, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.


- [x] T035 [TEST] [TDD] [US-001] Escrever o teste RED de AC-021 (falhas de rede e de permissão no teste) em `shared/tests/proxmox-transport.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-001, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-transport.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T036 [TEST] [TDD] [US-004] Escrever o teste RED de AC-022 (API com conexão fora do ar e sem autenticação) em `shared/tests/proxmox-api.test.ts`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-004, FR-012, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T037 [TEST] [TDD] [US-004] Escrever o teste RED de AC-023 (OpenAPI das rotas do Proxmox) em `shared/tests/proxmox-api.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-004, FR-012 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T038 [TEST] [TDD] [US-004] Escrever o teste RED de AC-024 (ação de energia pelo MCP) em `shared/tests/proxmox-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-004, FR-010, FR-013 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T039 [TEST] [TDD] [US-004] Escrever o teste RED de AC-025 (MCP por HTTP e edições sem Proxmox) em `shared/tests/proxmox-mcp-parity.test.ts`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-004, FR-013, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-mcp-parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T040 [TEST] [TDD] [US-004] Escrever o teste RED de AC-026 (formulário Adicionar servidor) em `web/tests/modules/proxmox.test.tsx`, com o marcador `SPECSFY: AC-026` — Refs: AC-026, US-004, FR-002, FR-014, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T041 [TEST] [TDD] [US-004] Escrever o teste RED de AC-027 (estados da página Proxmox) em `web/tests/modules/proxmox.test.tsx`, com o marcador `SPECSFY: AC-027` — Refs: AC-027, US-004, FR-014, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T042 [TEST] [TDD] [US-004] Escrever o teste RED de AC-028 (conexões pela TUI) em `shared/tests/tui-proxmox.test.ts`, com o marcador `SPECSFY: AC-028` — Refs: AC-028, US-004, FR-001, FR-015 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T043 [TEST] [TDD] [US-004] Escrever o teste RED de AC-029 (filtro e estados da aba Proxmox) em `shared/tests/tui-proxmox.test.ts`, com o marcador `SPECSFY: AC-029` — Refs: AC-029, US-004, FR-015 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T044 [TEST] [TDD] [US-003] Escrever o teste RED de AC-030 (uma ação por vez na mesma conexão) em `shared/tests/proxmox-actions.test.ts`, com o marcador `SPECSFY: AC-030` — Refs: AC-030, US-003, FR-009, NFR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — US-001 Registrar servidores Proxmox (P1)

- [x] T021 [CODE] [US-001] [MIGRATION] Criar a migração `migrations/service/0007_proxmox_connections.ts` e registrá-la em `migrations/service/index.ts`, aplicando no banco de teste com a consulta de estado — Refs: US-001, FR-001, AC-001, AC-002, AC-007 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T021","refs":["US-001","FR-001","AC-001","AC-002","AC-007"],"files":["migrations/service/0007_proxmox_connections.ts","migrations/service/index.ts",".specsfy/DATABASE.md"],"commands":[{"run":"bun test shared/tests/service-db.test.ts shared/tests/proxmox-connections.test.ts","exit":0},{"run":"bun test shared/tests/proxmox-connections.test.ts shared/tests/proxmox-transport.test.ts shared/tests/proxmox-resources.test.ts shared/tests/proxmox-actions.test.ts","exit":0},{"run":"bun run validate","exit":0},{"run":"SETUPVIBE_HOME=$HOME/.cache/tmp/sv-m0090 bun main.ts server service status --json","exit":0}]} -->

- [x] T022 [CODE] [US-001] Implementar `apiTransport` e `localTransport`, com tempo limite, TLS e erros legíveis, em `shared/proxmox/transport.ts` — Refs: US-001, FR-003, FR-004, NFR-002, AC-005, AC-006, AC-016, AC-021 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T022","refs":["US-001","FR-003","FR-004","NFR-002","AC-005","AC-006","AC-016","AC-021"],"files":["shared/proxmox/transport.ts"],"commands":[{"run":"bun test shared/tests/proxmox-connections.test.ts shared/tests/proxmox-transport.test.ts shared/tests/proxmox-resources.test.ts shared/tests/proxmox-actions.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T023 [CODE] [US-001] Implementar a validação, a tabela e o cofre das conexões em `shared/proxmox/connections.ts` — Refs: US-001, FR-001, FR-002, FR-003, NFR-001, AC-001, AC-002, AC-003, AC-004, AC-007 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T023","refs":["US-001","FR-001","FR-002","FR-003","NFR-001","AC-001","AC-002","AC-003","AC-004","AC-007"],"files":["shared/proxmox/connections.ts"],"commands":[{"run":"bun test shared/tests/proxmox-connections.test.ts shared/tests/proxmox-transport.test.ts shared/tests/proxmox-resources.test.ts shared/tests/proxmox-actions.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T024 [CODE] [US-001] Criar a capacidade `proxmox` nas edições remote, omarchy, linux e server em `shared/core/app/edition.ts` e os commands `proxmox connection list|add|test|remove` em `shared/commands/proxmox.ts` — Refs: US-001, FR-001, FR-004, AC-001, AC-005, AC-007 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T024","refs":["US-001","FR-001","FR-004","AC-001","AC-005","AC-007"],"files":["shared/core/app/edition.ts","shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-connections.test.ts shared/tests/proxmox-transport.test.ts shared/tests/proxmox-resources.test.ts shared/tests/proxmox-actions.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — US-002 Ver nós, VMs, contêineres e armazenamento (P1)

- [x] T025 [CODE] [US-002] Implementar nós, guests, detalhe, armazenamento e a escolha da conexão em `shared/proxmox/resources.ts` — Refs: US-002, FR-005, FR-006, FR-007, FR-008, NFR-003, AC-008, AC-009, AC-010, AC-011, AC-012 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T025","refs":["US-002","FR-005","FR-006","FR-007","FR-008","NFR-003","AC-008","AC-009","AC-010","AC-011","AC-012"],"files":["shared/proxmox/resources.ts"],"commands":[{"run":"bun test shared/tests/proxmox-connections.test.ts shared/tests/proxmox-transport.test.ts shared/tests/proxmox-resources.test.ts shared/tests/proxmox-actions.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T026 [CODE] [US-002] Registrar os commands `proxmox nodes`, `proxmox guests`, `proxmox guest show` e `proxmox storage`, com saída de texto e `--json`, em `shared/commands/proxmox.ts` — Refs: US-002, FR-005, FR-006, FR-007, FR-008, AC-008, AC-009, AC-010, AC-011, AC-012 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["US-002","FR-005","FR-006","FR-007","FR-008","AC-008","AC-009","AC-010","AC-011","AC-012"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-connections.test.ts shared/tests/proxmox-transport.test.ts shared/tests/proxmox-resources.test.ts shared/tests/proxmox-actions.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 4 — US-003 Ligar, desligar e reiniciar (P1)

- [x] T027 [CODE] [US-003] Implementar o plano, as regras, a execução, a espera do UPID e a trava por conexão em `shared/proxmox/actions.ts` — Refs: US-003, FR-009, FR-010, FR-011, NFR-004, AC-013, AC-014, AC-015, AC-016, AC-030 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["US-003","FR-009","FR-010","FR-011","NFR-004","AC-013","AC-014","AC-015","AC-016","AC-030"],"files":["shared/proxmox/actions.ts"],"commands":[{"run":"bun test shared/tests/proxmox-connections.test.ts shared/tests/proxmox-transport.test.ts shared/tests/proxmox-resources.test.ts shared/tests/proxmox-actions.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Registrar os commands `proxmox guest start|shutdown|stop|reboot|suspend|resume` com `--dry-run`, `--timeout` e `--confirm` em `shared/commands/proxmox.ts` — Refs: US-003, FR-009, FR-010, FR-011, AC-013, AC-014, AC-015 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["US-003","FR-009","FR-010","FR-011","AC-013","AC-014","AC-015"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-connections.test.ts shared/tests/proxmox-transport.test.ts shared/tests/proxmox-resources.test.ts shared/tests/proxmox-actions.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 5 — US-004 API e MCP (P1)

- [x] T029 [CODE] [US-004] Implementar as rotas de leitura e de adição de conexão em `shared/service/api/routes/proxmox.ts`, incluir os commands de escrita na lista de operações de `shared/parity.ts`, redigir o cabeçalho do token nos logs e descrever as rotas na OpenAPI — Refs: US-004, FR-012, NFR-001, NFR-002, AC-017, AC-022, AC-023 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["US-004","FR-012","NFR-001","NFR-002","AC-017","AC-022","AC-023"],"files":["shared/service/api/routes/proxmox.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-api.test.ts shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-004] Registrar as nove tools do Proxmox em stdio e HTTP em `shared/mcp/tools.ts` e atualizar os testes de paridade e os snapshots — Refs: US-004, FR-013, NFR-003, AC-018, AC-024, AC-025 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T035, T036, T037, T038, T039, T040, T041, T042, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar os testes do lote citados no brief.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["US-004","FR-013","NFR-003","AC-018","AC-024","AC-025"],"files":["shared/mcp/tools.ts"],"commands":[{"run":"bun test shared/tests/proxmox-api.test.ts shared/tests/proxmox-mcp-parity.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase de interface

- [x] T031 [CODE] [US-004] Implementar a listagem com DataGrid de largura total e coluna ID (vmid), os nós com medidores, o armazenamento, a rota `/proxmox`, o cliente, os tipos e o cartão da Home em `web/src/modules/proxmox/ProxmoxPage.tsx` — Refs: US-004, FR-005, FR-006, FR-008, FR-014, AC-019, AC-027 — Depends: T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["US-004","FR-005","FR-006","FR-008","FR-014","AC-019","AC-027"],"files":["web/src/modules/proxmox/ProxmoxPage.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T045 [CODE] [US-004] Implementar o formulário de criação Adicionar servidor, com validação e segredo em campo de senha, em `web/src/modules/proxmox/ConnectionForm.tsx` — Refs: US-004, FR-002, FR-014, NFR-001, AC-026 — Depends: T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T045","refs":["US-004","FR-002","FR-014","NFR-001","AC-026"],"files":["web/src/modules/proxmox/ConnectionForm.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T046 [CODE] [US-004] Implementar o controle de edição do estado de energia, com os botões de ação Ligar, Desligar, Reiniciar, Suspender e Retomar e o diálogo de plano e resultado, em `web/src/modules/proxmox/GuestActionDialog.tsx` — Refs: US-004, FR-011, FR-014, AC-019 — Depends: T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T046","refs":["US-004","FR-011","FR-014","AC-019"],"files":["web/src/modules/proxmox/GuestActionDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T047 [CODE] [US-004] Implementar a ação de exclusão Remover servidor, com o nome digitado e confirmação, e o botão Testar em `web/src/modules/proxmox/ConnectionCard.tsx` — Refs: US-004, FR-014, AC-027 — Depends: T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T047","refs":["US-004","FR-014","AC-027"],"files":["web/src/modules/proxmox/ConnectionCard.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T048 [CODE] [US-004] Implementar o link da linha inteira para a tela de detalhe da VM ou do contêiner em `web/src/modules/proxmox/GuestDetailPage.tsx`, com os dados do mockup, a página do mockup e as stories dos componentes novos — Refs: US-004, FR-014, AC-019 — Depends: T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T048","refs":["US-004","FR-014","AC-019"],"files":["web/src/modules/proxmox/GuestDetailPage.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-004] Implementar a aba Proxmox da TUI em `shared/tui/proxmox.ts`, registrada nas quatro edições, com i18n, ícones, conexões, filtro e quadros de referência — Refs: US-004, FR-001, FR-005, FR-006, FR-011, FR-015, NFR-003, AC-020, AC-028, AC-029 — Depends: T021, T022, T023, T024, T025, T026, T027, T028, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["US-004","FR-001","FR-005","FR-006","FR-011","FR-015","NFR-003","AC-020","AC-028","AC-029"],"files":["shared/tui/proxmox.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase final — Qualidade

- [x] T033 [DOC] [US-004] Documentar os commands, as tools, a aba e a página nos manuais das quatro edições em português e inglês, no mapa de comandos `docs/comandos.md` e nos guias do usuário, e regenerar as capturas — Refs: US-001, US-002, US-003, US-004, FR-012, FR-013, FR-014, FR-015 — Depends: T031, T032, T045, T046, T047, T048
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T034 [TEST] [US-004] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-mcp-parity.test.ts`, e registrar a evidência na seção 12 — Refs: US-001, US-002, US-003, US-004, NFR-001, NFR-002, NFR-003, NFR-004 — Depends: T033
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T016, T035, T044 e T021 a T028.
2. Lote 2 (API e MCP): T017, T018, T036 a T039, T029 e T030.
3. Lote 3 (web, mockup e Storybook): T019, T040, T041, T031 e T045 a T048.
4. Lote 4 (TUI): T020, T042, T043 e T032.
5. Lote 5 (documentação e capturas): T033.

T034 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Proxmox VE 8 ou superior para o uso real.
- Cofre do SetupVibe (`shared/core/config/credentials.ts`) e `service.db`.

#### Riscos

- Desligar por engano uma VM de produção → plano com nome, nó e estado,
  confirmação em toda ação e `--confirm <vmid>` na parada forçada.
- Vazar o segredo do token → segredo só no cofre, entrada por variável,
  stdin ou corpo da rota dedicada, redação nos logs e teste que procura o
  segredo em toda saída.
- Certificado autoassinado, comum em Proxmox → verificação ligada por
  padrão e `--insecure` explícito, com aviso permanente.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica como roteiro de homologação.

#### Suposições

- O serviço e a CLI rodam com o mesmo usuário e leem o mesmo cofre.
- No nó Proxmox o SetupVibe roda como root ou com `sudo -n` para o `pvesh`.

### 17. Decisões

- **DEC-001**: o Proxmox é um módulo próprio (`shared/proxmox/`), no padrão
  do Docker, e não um terceiro ramo de `shared/virtualization/` — aquele
  código é específico da máquina local, sem HTTP nem várias conexões.
- **DEC-002**: o módulo entra nas edições `remote`, `omarchy`, `linux` e
  `server` — são as que têm serviço, web e paridade; a API funciona de
  qualquer uma e o modo local aparece onde houver `pvesh`.
- **DEC-003**: o segredo do token fica no cofre e a conexão no `service.db`
  — o cofre já é cifrado e a tabela serve à web e ao MCP.
- **DEC-004**: só token de API, sem usuário e senha — o token é revogável,
  tem permissão própria e dispensa renovar ticket.
- **DEC-005**: o MCP não recebe o segredo; aceita a variável de ambiente ou
  a credencial do cofre — segredo não passa pelo contexto de um agente.
- **DEC-006**: o programa foi repartido: 0090 base e energia; 0091 ciclo de
  vida (criar, clonar, snapshots, backups, migração, console); 0092
  armazenamento, redes e cluster; depois QEMU, WSL e Swarm. O Luiz pediu
  "tudo que for possível" e mandou seguir sem perguntas em 25/12/2026.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-25: 1 → 13. Módulo novo com dois transportes, tabela, cofre, nove commands, API, MCP, página web, aba da TUI e manuais.
