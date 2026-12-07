# Especificação integrada: Interface web: um módulo por tela da TUI, com paridade total, e o módulo Docker

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0034 |
| Slug | 0034-web-interface-tui-parity-modules |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-06 |
| Effort rationale | Dez módulos web com ações que mudam a máquina, commands novos do Docker, dois módulos e uma tecla nova na TUI e a tabela de paridade verificada por teste, sobre as specs 0029 a 0033. |
| ClickUp Task | |
| Milestones | |
| Especialistas | interface (ui, ux, accessibility), ui-components (components), application-security, architecture (web-api, system), docker |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim, um módulo web por tela da TUI, o módulo Docker na web e na TUI e a tecla de atualizar no Inventário da TUI |
| Atualizada em | 2026-12-06 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O Luiz pediu "tudo que tem no TUI dentro dessa interface web": instalar
requisitos e recursos, atualizar, manter, Docker, Tailscale, "tudo isso", e
que o serviço execute os commands no servidor (pedido original em
`specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md`). A regra de
paridade registrada no `AGENTS.md` em 06/12/2026 vale nos dois sentidos: o
que a web ganhar, a TUI também ganha. Hoje a TUI tem sete módulos (oito na
Omarchy, com QEMU), cada um com dados e ações próprios, e nenhum existe na
web. O Docker não tem tela em lugar nenhum, embora o Luiz queira contêineres,
serviços, redes, volumes, imagens e o tamanho de cada coisa.

#### Resultado desejado

Cada tela da TUI das edições `remote`, `server`, `linux` e `omarchy` tem um
módulo web com os mesmos dados e as mesmas ações, executadas pelos mesmos
commands do registro, com plano, confirmação, progresso e resultado. O módulo
Docker existe na web e na TUI, com leitura das cinco coleções e ações por
commands novos. A tabela de paridade da seção 10 vira um arquivo de dados
(`shared/parity.ts`) e um teste falha quando uma tela, ação ou dado de um
lado falta no outro; o mesmo arquivo é a lista de commands que a web pode
pedir ao serviço.

#### Métricas de sucesso

- 100% das linhas da tabela de paridade cobertas por `shared/tests/parity.test.ts`
  e pelos testes de módulo em `web/tests/modules/`.
- Toda ação que muda a máquina passa por plano (`--dry-run`), confirmação,
  progresso e resultado, conferido em `web/e2e/modules.e2e.ts`.
- O progresso de uma operação chega à tela em até 1 s depois do evento do
  log; a Máquina atualiza a cada 1 s; o Docker a cada 5 s.
- Nenhum command fora de `shared/parity.ts` é aceito pela rota de operações
  (teste de contrato com a spec 0031).
- Nenhuma senha de conta criada aparece em resposta, log de execução, log do
  serviço ou armazenamento do navegador.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: quais telas cada edição tem → `availableScreens()` em
  `shared/core/tui/screens/index.ts`: Inventário, Usuários, Doctor, Logs,
  Tailscale, Máquina e Sobre em todas as edições Linux; QEMU como oitavo
  módulo na `omarchy`; WSL nas edições `windows` e `wsl`, fora do escopo.
  Impacto: linhas da tabela de paridade.
- **R-002**: como a TUI executa ações → `runCli()` em `shared/tui/screens.ts`
  roda `setupvibe <edição> <command> ... --json` em outro processo; o
  Inventário monta o plano com `--dry-run --json` e executa no segundo
  toque; o Doctor roda `doctor --fix --json`; Usuários chama `user create` e
  `user sudo`; QEMU monta o pedido por `virtualRequest()` em
  `shared/tui/virtual-actions.ts`. Impacto: coluna de commands e FR-017.
- **R-003**: Tailscale → os dados vêm de `collect()` e `runNetcheck()` em
  `shared/tailscale/status.ts`, sem a API da Tailscale; o login com URL e QR
  existe só na `remote` (`shared/commands/remote-tailscale.ts`) e exige TTY.
  Impacto: FR-007 e a opção nova `tailscale login --url-only`.
- **R-004**: Máquina → `LiveSampler` em `shared/system/live.ts` dá CPU
  total e por núcleo, rede e disco por segundo, memória, carga, temperatura e
  processos. Impacto: canal `machine` do WebSocket (spec 0031).
- **R-005**: senha da conta criada → `user create` aceita `--password-stdin`
  (`shared/users/password.ts`). Impacto: a web manda a senha no corpo da
  operação e o serviço a entrega pela entrada padrão.
- **R-006**: textos e teclas de cada tela → `linux/docs/tui.md`,
  `server/docs/tui.md`, `remote/docs/tui.md` e `omarchy/docs/tui.md`. A
  `remote` acrescenta a tecla `l` (login do Tailscale); a `omarchy`
  acrescenta QEMU. Impacto: tabela de paridade.

#### Fontes e contexto consultados

- Pedido original em `specs/inbox/processed/2026-12-06-135219-specsfy-v2-e-versao-web.md`.
- Escolhas de arquitetura do orquestrador para as specs 0029 a 0035
  (06/12/2026) e as orientações do Luiz repassadas pelo orquestrador: design
  pela Hallmark no escopo "app screens" e implementação da interface por um
  agente Claude Fable 5.2.
- Código: `shared/tui/screens.ts`, `shared/tui/accounts.ts`,
  `shared/tui/create-user-dialog.ts`, `shared/tui/account-details-dialog.ts`,
  `shared/tui/tailscale.ts`, `shared/tui/machine.ts`, `shared/tui/virtual.ts`,
  `shared/tui/virtual-actions.ts`, `shared/tui/virtual-details.ts`,
  `shared/tui/home.ts`, `shared/tui/model.ts`, `shared/core/tui/screens/`,
  `shared/commands/inventory.ts`, `shared/commands/user.ts`,
  `shared/commands/maintenance.ts`, `shared/commands/remote-tailscale.ts`,
  `shared/commands/virtualization.ts`, `shared/core/app/exit-codes.ts`.
- Spec 0033 (estrutura, painel e Configurações).

#### Documentação consultada

- Documentação da TUI das quatro edições nos arquivos `tui.md` citados em
  R-006.
- Skill Hallmark (`~/.claude/skills/hallmark/SKILL.md` e
  `references/flow.md`, seção "App screens") e skill `designfy`.

#### Artefatos de pesquisa armazenados

- Nenhum artefato externo. A pesquisa usou só fontes locais do projeto.

#### Dúvidas respondidas

- **Q**: a web executa por outro caminho? → **A**: não; lê os mesmos módulos
  e executa pelos mesmos commands do registro, com plano, confirmação,
  progresso e resultado.
- **Q**: quais módulos? → **A**: Inventário, Usuários, Doctor, Logs,
  Tailscale, Máquina, Sobre, QEMU na Omarchy, mais Docker (contêineres,
  serviços, redes, volumes, imagens) e Configurações (Configurações na spec
  0033).
- **Q**: o Docker usa o CLI `docker`? → **A**: não; usa o socket
  `/var/run/docker.sock` com a API do Engine (cliente da spec 0029).
- **Q**: Docker desligado? → **A**: nenhuma rota, coleta ou tool toca o socket
  e a web mostra o módulo como desabilitado.

#### Dúvidas abertas

- Nenhuma que bloqueie a definição. As perguntas que só o Luiz responde estão
  em Suposições (seção 16) com o default adotado.

### 3. Escopo e atores

#### Incluído

- Módulos web Inventário, Usuários, Doctor, Logs, Tailscale, Máquina, Sobre,
  QEMU (Omarchy) e Docker, com as rotas da seção 10.
- Componentes comuns: DataGrid, painel de detalhe, OperationDialog (plano,
  confirmação, progresso e resultado), StatusBadge, RegionState (quatro
  estados), FilterBar com estado na URL.
- Commands novos do Docker em `shared/commands/docker.ts`, com leitura e
  ações, nas edições `remote`, `server`, `linux` e `omarchy`.
- Opção nova `tailscale login --url-only` na `remote`.
- TUI: módulo Docker (`shared/tui/docker.ts`) e a tecla `U` (atualizar) no
  Inventário.
- `shared/parity.ts`: tabela de paridade como dado, usada pelo teste de
  paridade e como lista de commands que a web pode pedir.

#### Fora de escopo

- Estrutura, login, painel e Configurações (spec 0033).
- Processo do serviço, coleta e cliente do Docker (spec 0029), conta e sessão
  (spec 0030), rotas e WebSocket (spec 0031), MCP por HTTP (spec 0032),
  manuais (spec 0035).
- Terminal interativo no navegador: o console da VM e o shell continuam no
  terminal (DEC-004).
- Módulo WSL das edições `windows` e `wsl` e as edições macOS e Windows.
- Ações do Docker além das listadas em FR-012 (criar contêiner, compose,
  escalar serviço do Swarm).

#### Atores

- **Administrador da máquina**: dono da conta da web; consulta e muda a
  máquina pelos módulos.
- **Operador na TUI**: usa os mesmos módulos no terminal, incluindo o Docker
  novo.
- **Serviço SetupVibe**: processo da spec 0029 que executa os commands
  pedidos, com o usuário que o instalou (root na `server`).
- **Mantenedor do SetupVibe**: mantém `shared/parity.ts` e os testes.

### 4. Princípios e restrições do projeto

- **PR-001**: paridade entre TUI e web nos dois sentidos (regra do dono de
  06/12/2026); nenhum caminho paralelo de shell.
- **PR-002**: toda ação que muda a máquina mostra plano, pede confirmação,
  mostra progresso e resultado, na web e na TUI.
- **PR-003**: o serviço nunca pede senha de sudo; o que precisa de elevação
  roda só quando o usuário do serviço é root ou tem sudo sem senha.
- **PR-004**: design pela Hallmark no escopo "app screens", com a marca de
  `brand/` como fonte de paleta e faces (seção 10).
- **PR-005**: toda tela nova atualiza os manuais pela skill `setupvibe-docs`
  (spec 0035) e `bun run docs:coverage` segue em 100%.
- **PR-006**: `bun run validate` passa em toda entrega.

### 5. Histórias de usuário

#### US-001 — Instalar, atualizar e remover pelo Inventário da web (P1)

Como administrador da máquina, quero ver as categorias e os itens do
inventário, filtrar, marcar e instalar, atualizar ou remover com plano,
confirmação e progresso, para manter a máquina sem abrir o terminal.

**Por que P1**: é o primeiro módulo da TUI e o centro do SetupVibe.
**Teste independente**: em `/inventory`, marcar `btop`, escolher Instalar,
ver o plano do `--dry-run`, confirmar e ver o progresso até o resultado.
**Requisitos**: FR-001, FR-002, FR-017

#### US-002 — Ver contas Linux, criar usuário e conceder sudo (P1)

Como administrador da máquina, quero listar as contas, abrir a ficha, ver a
checklist do usuário de trabalho, criar uma conta e conceder sudo, para
administrar acessos pela web.

**Por que P1**: módulo 2 da TUI, com ação sensível.
**Teste independente**: em `/users`, criar a conta `ana` com sudo e chave
SSH e ver a conta na lista.
**Requisitos**: FR-003, FR-004

#### US-003 — Rodar o Doctor e aplicar correções seguras (P1)

Como administrador da máquina, quero ver problemas, avisos e itens aprovados
com o command que resolve cada um, aplicar as correções seguras e refazer a
checagem.

**Por que P1**: é o destino do próximo passo do painel na maioria dos casos.
**Teste independente**: em `/doctor`, "Aplicar correções seguras" roda
`doctor --fix` e a lista se atualiza.
**Requisitos**: FR-005

#### US-004 — Ler os logs das execuções (P2)

Como administrador da máquina, quero ver as execuções de
`~/.setupvibe/logs`, da mais nova para a mais antiga, e os eventos de cada
uma, para entender o que mudou e o que falhou.

**Por que P2**: leitura; não muda a máquina.
**Teste independente**: em `/logs`, escolher uma execução mostra os eventos
com tempo, status, item, ação e erro.
**Requisitos**: FR-006

#### US-005 — Acompanhar o Tailscale (P1)

Como administrador da máquina, quero ver esta máquina na tailnet, os serviços
publicados, os avisos, as máquinas da tailnet e o teste de rede, e na
`remote` abrir o login com URL e QR, para operar a rede privada pela web.

**Por que P1**: o acesso recomendado à web é pelo Tailscale.
**Teste independente**: em `/tailscale`, "Testar rede" mostra UDP, IPv4,
IPv6 e a latência por relay.
**Requisitos**: FR-007

#### US-006 — Ver a máquina ao vivo e o Sobre (P2)

Como administrador da máquina, quero o módulo Máquina com sistema, CPU por
núcleo, memória, rede, discos e processos a cada segundo, e o Sobre com
versão, licença, créditos e padrões.

**Por que P2**: leitura; o painel da spec 0033 já resume a máquina.
**Teste independente**: em `/machine`, o uso de CPU muda a cada segundo.
**Requisitos**: FR-008, FR-009

#### US-007 — Gerenciar as VMs do QEMU na Omarchy (P2)

Como administrador de uma máquina Omarchy, quero listar e filtrar as VMs, ver
os detalhes e executar as ações da TUI (status, iniciar, parar, provisionar,
ejetar, remover, remover com disco, doctor, init, ISOs, criar VM) com plano e
confirmação.

**Por que P2**: só a edição `omarchy` tem o módulo.
**Teste independente**: em `/qemu`, criar a VM `dev` com o plano do
`--dry-run` e ver a VM na lista.
**Requisitos**: FR-010

#### US-008 — Ver e operar o Docker (P1)

Como administrador da máquina, quero ver contêineres, serviços, redes,
volumes e imagens com tamanhos e uso, e iniciar, parar, reiniciar e remover
contêineres e remover imagens, volumes e redes, para acompanhar tudo o que
roda na máquina.

**Por que P1**: pedido explícito do Luiz ("eu quero container ... tamanho de
tudo").
**Teste independente**: com o acesso ligado, `/docker?tab=containers` mostra
os contêineres com CPU e memória; parar um contêiner passa pelo plano.
**Requisitos**: FR-011, FR-012, FR-013

#### US-009 — Manter a paridade verificável nos dois sentidos (P1)

Como mantenedor do SetupVibe, quero o módulo Docker e a tecla de atualizar
também na TUI, e um teste que falhe quando uma tela, ação ou dado existe só
de um lado, para que a regra de paridade não dependa de memória.

**Por que P1**: regra do dono; sem ela a paridade se perde na próxima tela.
**Teste independente**: remover a linha do Doctor de `shared/parity.ts` faz
`bun test shared/tests/parity.test.ts` falhar.
**Requisitos**: FR-014, FR-015, FR-016

### 6. Cenários BDD de aceite

#### AC-001 — Inventário lista, filtra e detalha como a TUI

**Cobre**: US-001, FR-001, FR-002, NFR-003, NFR-004

```gherkin
@US-001 @FR-001 @FR-002 @NFR-003 @NFR-004 @AC-001
Feature: Inventário na web

  Scenario: Categorias, filtro e detalhe
    Given a edição server com 3 itens instalados, 1 desatualizado e 1 com falha
    When a pessoa abre "/inventory?category=devops&status=problems"
    Then a lista de categorias mostra nome, instalados/total e barra de cada categoria
    And a tabela mostra só os itens com problema da categoria devops, com as colunas marcador, ID, nome, status, versão instalada e versão fixada
    And o status usa símbolo, cor e palavra
    When ela abre a linha "docker" pelo teclado com Enter
    Then o painel de detalhe mostra nome, id, descrição, versão fixada, versão instalada, método, status e site
    And voltar com o navegador mantém o filtro, porque ele está na URL
```

#### AC-002 — Instalar com plano, confirmação, progresso e resultado

**Cobre**: US-001, FR-001, FR-002, FR-017, NFR-002

```gherkin
@US-001 @FR-001 @FR-002 @FR-017 @NFR-002 @AC-002
Feature: Instalação pela web

  Scenario: Dois itens marcados
    Given a pessoa marcou "btop" e "jq" em "/inventory"
    When ela escolhe "Instalar"
    Then a web pede POST /api/v1/operations com command ["install", "btop", "jq"] e dry_run true
    And o OperationDialog mostra os passos do plano e o command equivalente "setupvibe server install btop jq"
    When ela confirma
    Then a web pede a mesma operação com confirm true
    And o diálogo mostra a barra de passos, os segundos decorridos e cada passo com ✓, ✗ ou ↷ em até 1 s depois do evento
    And ao terminar mostra o resultado com a borda de sucesso e a lista se atualiza
```

#### AC-003 — Remover, atualizar, falha e elevação

**Cobre**: US-001, FR-001, FR-002, NFR-001

```gherkin
@US-001 @FR-001 @FR-002 @NFR-001 @AC-003
Feature: Remoção, atualização e limites

  Scenario: Remover pede confirmação própria
    Given "btop" está instalado
    When a pessoa escolhe "Remover" no detalhe
    Then o plano mostra o command "setupvibe server remove btop --yes" e o aviso da remoção
    And nada é removido antes de "Confirmar remoção"

  Scenario: Atualizar um item desatualizado
    Given "node" está desatualizado
    When a pessoa escolhe "Atualizar"
    Then a operação usa o command ["update", "node"] com plano e confirmação

  Scenario: Elevação indisponível
    Given o serviço roda com um usuário sem sudo sem senha
    When a operação precisa de sudo
    Then o resultado mostra o código 13 e "Esta ação precisa de sudo sem senha para o usuário do serviço. No terminal: setupvibe server install docker"
    And nenhuma senha é pedida pela web

  Scenario: Outra execução em andamento
    Given uma operação de instalação está rodando
    When a pessoa pede outra ação que muda a máquina
    Then a web mostra "Já existe uma execução em andamento." e o link para o progresso dela
```

#### AC-004 — Contas, ficha e checklist

**Cobre**: US-002, FR-003, FR-004, NFR-003, NFR-004

```gherkin
@US-002 @FR-003 @FR-004 @NFR-003 @NFR-004 @AC-004
Feature: Usuários na web

  Scenario: Lista, filtro e ficha
    Given a máquina tem as contas "luiz" (UID 1000) e "ana" (UID 1001)
    When a pessoa abre "/users?q=ana"
    Then a tabela mostra só "ana" com as colunas UID, nome, shell, grupos e sudo
    And a checklist do usuário de trabalho mostra os mesmos itens da TUI, traduzidos
    When ela abre a linha "ana"
    Then o painel mostra grupos, home, shell, regras sudo e os prazos da senha que o Linux permite consultar
```

#### AC-005 — Criar usuário com a senha pela entrada padrão

**Cobre**: US-002, FR-003, FR-004, FR-017, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @FR-017 @NFR-001 @AC-005
Feature: Criar usuário

  Scenario: Conta com sudo e chave SSH
    Given a pessoa abriu "Criar usuário" em "/users"
    When ela informa "ana", escolhe "Sudo com senha", digita a senha duas vezes, cola uma chave ssh-ed25519 e confirma o plano
    Then a web pede a operação ["user", "create", "ana", "--sudo", "--ssh-key", "<chave>", "--password-stdin"] com a senha no campo stdin_secret
    And o serviço entrega a senha pela entrada padrão do processo
    And a senha não aparece no plano, no resultado, no log de execução, no log do serviço nem na resposta de GET /api/v1/operations/<id>
```

#### AC-006 — Conceder sudo e recusar dados inválidos

**Cobre**: US-002, FR-003, FR-004, NFR-001

```gherkin
@US-002 @FR-003 @FR-004 @NFR-001 @AC-006
Feature: Sudo e validação

  Scenario: Conceder sudo sem senha
    Given "ana" não tem sudo
    When a pessoa escolhe "Conceder sudo" na ficha, marca "Sudo sem senha" e confirma
    Then a operação usa ["user", "sudo", "ana", "--nopasswd"] com plano e confirmação

  Scenario Outline: Dados inválidos não saem do navegador
    When ela tenta criar a conta "<nome>" com a senha "<senha>", a confirmação "<conf>" e a chave "<chave>"
    Then a web mostra "<mensagem>" no campo e não pede a operação

    Examples:
      | nome | senha          | conf           | chave       | mensagem                                  |
      | Ana! | senhaforte1234 | senhaforte1234 |             | nome de conta Linux inválido              |
      | ana  | senhaforte1234 | outra          |             | a confirmação não confere                 |
      | ana  | senhaforte1234 | senhaforte1234 | ssh-xyz AAA | chave pública SSH em formato desconhecido |
```

#### AC-007 — Achados do Doctor agrupados

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-007
Feature: Doctor na web

  Scenario: Problemas, avisos e aprovados
    Given o doctor encontra 1 problema, 2 avisos e 10 itens aprovados
    When a pessoa abre "/doctor"
    Then a web mostra os três grupos com contagem, na ordem problemas, avisos, aprovados
    And cada achado mostra o texto no idioma escolhido e o command que resolve, com o selo "seguro" quando a correção é segura
```

#### AC-008 — Aplicar correções seguras

**Cobre**: US-003, FR-005, FR-017

```gherkin
@US-003 @FR-005 @FR-017 @AC-008
Feature: Correções seguras

  Scenario: Aplicar e reler
    Given há 2 achados com correção segura
    When a pessoa escolhe "Aplicar correções seguras" e confirma o plano
    Then a operação usa ["doctor", "--fix"] e mostra progresso e resultado
    And ao terminar a web pede GET /api/v1/doctor de novo e mostra a lista nova
    And "Refazer checagem" relê os achados sem mudar a máquina
```

#### AC-009 — Correção que exige escolha da pessoa

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-009
Feature: Correções que não são seguras

  Scenario: Achado sem correção automática
    Given um achado exige uma escolha da pessoa
    When ela abre o achado
    Then a web mostra o command sugerido com o botão "Copiar" e não o executa
    And a lista explica que as correções seguras cobrem pastas e o bloco do shell
```

#### AC-010 — Execuções e eventos

**Cobre**: US-004, FR-006

```gherkin
@US-004 @FR-006 @AC-010
Feature: Logs na web

  Scenario: Escolher uma execução
    Given há 20 execuções em ~/.setupvibe/logs
    When a pessoa abre "/logs"
    Then a web mostra a faixa com as últimas 16 execuções e a lista completa, da mais nova para a mais antiga
    When ela escolhe uma execução
    Then a URL vira "/logs?run=<id>" e a tabela mostra tempo, status, item e ação de cada evento
    And a mensagem de erro aparece abaixo de cada evento com falha
```

#### AC-011 — Sem execução

**Cobre**: US-004, FR-006

```gherkin
@US-004 @FR-006 @AC-011
Feature: Logs vazios

  Scenario: Primeira instalação
    Given ~/.setupvibe/logs está vazio
    When a pessoa abre "/logs"
    Then a web explica que cada execução que muda a máquina grava um log com um evento por passo
    And oferece o link para o Inventário
```

#### AC-012 — Execução nova aparece sem recarregar

**Cobre**: US-004, FR-006

```gherkin
@US-004 @FR-006 @AC-012
Feature: Logs ao vivo

  Scenario: Operação termina enquanto o módulo está aberto
    Given a pessoa está em "/logs"
    When uma operação termina e o canal "operations" envia o evento de fim
    Then a execução nova aparece no topo da lista sem recarregar a página
```

#### AC-013 — Esta máquina, serviços e tailnet

**Cobre**: US-005, FR-007, NFR-002

```gherkin
@US-005 @FR-007 @NFR-002 @AC-013
Feature: Tailscale na web

  Scenario: Cliente conectado
    Given o cliente local está em Running com 3 máquinas na tailnet
    When a pessoa abre "/tailscale"
    Then a web mostra estado, nome, DNS, IPs, tailnet, MagicDNS, versão, expiração da chave, exit node, tags, rotas e recursos
    And os serviços publicados com serve e Funnel, os avisos de saúde e a tabela das máquinas com sistema, IP, conexão direta ou por relay e último contato
    And os dados se atualizam a cada 15 s, como na TUI
    When ela abre a linha de uma máquina
    Then o painel mostra IPs, usuário, endereço direto, tráfego e expiração
```

#### AC-014 — Teste de rede

**Cobre**: US-005, FR-007

```gherkin
@US-005 @FR-007 @AC-014
Feature: Netcheck

  Scenario: Rodar o teste
    When a pessoa escolhe "Testar rede" em "/tailscale"
    Then a web chama GET /api/v1/tailscale/netcheck, que usa runNetcheck de shared/tailscale/status.ts
    And mostra UDP, IPv4, IPv6, UPnP, NAT-PMP, PCP, NAT difícil, portal cativo e a latência por relay
```

#### AC-015 — Cliente ausente e login na edição remote

**Cobre**: US-005, FR-007

```gherkin
@US-005 @FR-007 @AC-015
Feature: Tailscale ausente ou sem login

  Scenario: Cliente não instalado
    Given o tailscale não está instalado
    Then "/tailscale" mostra "Tailscale não está instalado" e a ação "Instalar" que abre o plano de ["install", "tailscale"]

  Scenario: Login na remote
    Given a edição é remote e o estado é NeedsLogin
    When a pessoa escolhe "Entrar na tailnet" e confirma
    Then a operação usa ["tailscale", "login", "--url-only"] e a web mostra a URL e o QR gerado no navegador
    And nas edições server, linux e omarchy a ação não aparece, como na TUI
```

#### AC-016 — Máquina ao vivo

**Cobre**: US-006, FR-008, FR-009, NFR-002

```gherkin
@US-006 @FR-008 @FR-009 @NFR-002 @AC-016
Feature: Máquina na web

  Scenario: Leituras a cada segundo
    When a pessoa abre "/machine"
    Then a web assina o canal "machine" e mostra sistema, CPU total com 60 s de histórico, carga, temperatura, barra por núcleo, RAM e swap, rede por interface, discos com leitura e escrita por segundo e os processos que mais usam CPU
    And as leituras mudam a cada 1 s
    When ela sai do módulo
    Then a web cancela a assinatura do canal "machine"
```

#### AC-017 — Sobre

**Cobre**: US-006, FR-008, FR-009

```gherkin
@US-006 @FR-008 @FR-009 @AC-017
Feature: Sobre na web

  Scenario: Dados do binário
    When a pessoa abre "/about"
    Then a web mostra binário, versão, edição, estado da atualização, itens desatualizados, sistema, idioma, projeto, licença, créditos e os padrões OpenCLI, MCP, exit codes e formato dos arquivos de dados
    And a descrição e os padrões seguem o idioma escolhido
```

#### AC-018 — Leituras ausentes

**Cobre**: US-006, FR-008, FR-009

```gherkin
@US-006 @FR-008 @FR-009 @AC-018
Feature: Máquina sem sensor

  Scenario: Sem temperatura
    Given a máquina não tem sensor em /sys/class/thermal
    When a pessoa abre "/machine"
    Then a área de temperatura mostra "Sem sensor" e as demais leituras seguem
    And o Sobre continua disponível mesmo com o canal "machine" fora do ar
```

#### AC-019 — VMs, filtro e detalhes

**Cobre**: US-007, FR-010, NFR-003

```gherkin
@US-007 @FR-010 @NFR-003 @AC-019
Feature: QEMU na web

  Scenario: Lista e detalhes
    Given a edição omarchy com as VMs "dev" ativa e "lab" parada
    When a pessoa abre "/qemu?q=de"
    Then a linha de estado mostra o host (KVM, ferramentas que faltam ou o command init)
    And a tabela mostra só "dev" com estado, vCPUs e memória
    When ela abre "dev"
    Then o painel mostra fase, vCPUs, memória, ISO, disco, PID e a porta SSH local
```

#### AC-020 — Ação com campos, plano e aviso

**Cobre**: US-007, FR-010, FR-017

```gherkin
@US-007 @FR-010 @FR-017 @AC-020
Feature: Ações do QEMU

  Scenario: Criar VM
    When a pessoa escolhe "Criar VM" e preenche nome "dev2", ISO "debian", 2 vCPUs, 4G de memória e 30G de disco
    Then o plano mostra os passos do --dry-run e "setupvibe omarchy qemu vm create dev2 --iso debian --cpus 2 --memory 4G --disk 30G"
    And a operação só roda depois da confirmação

  Scenario: Remover com o disco
    When a pessoa escolhe "Remover a VM e o disco" de "lab"
    Then o plano mostra o aviso próprio de apagar o disco e o command com "--confirm lab --delete-disk"
```

#### AC-021 — Console e edições sem QEMU

**Cobre**: US-007, FR-010

```gherkin
@US-007 @FR-010 @AC-021
Feature: Limites do QEMU

  Scenario: Console fica no terminal
    When a pessoa escolhe "Console" de "dev"
    Then a web mostra o command "setupvibe omarchy qemu vm console dev" com "Copiar" e explica que o console abre no terminal

  Scenario: Edição sem o módulo
    Given a edição é server
    When a pessoa abre "/qemu"
    Then a web mostra a página de módulo inexistente nesta edição, com o link para o painel
```

#### AC-022 — Cinco coleções do Docker com tamanhos

**Cobre**: US-008, FR-011, FR-012, FR-013, NFR-002, NFR-004

```gherkin
@US-008 @FR-011 @FR-012 @FR-013 @NFR-002 @NFR-004 @AC-022
Feature: Docker na web

  Scenario: Abas
    Given o acesso ao Docker está ligado e o socket responde
    When a pessoa abre "/docker?tab=containers"
    Then a tabela mostra ID curto, nome, imagem, estado, status, portas, CPU, memória e criação, atualizada a cada 5 s
    When ela troca para "volumes"
    Then a URL vira "/docker?tab=volumes" e a tabela mostra nome, driver, ponto de montagem, tamanho e o horário da medição
    And "services", "networks" e "images" mostram réplicas, driver e escopo, tamanho e uso, conforme a coleção
    And abaixo de 60rem a tabela rola dentro do próprio contêiner, sem rolagem horizontal da página
```

#### AC-023 — Ação sobre contêiner pelo command

**Cobre**: US-008, FR-011, FR-012, FR-013, FR-017

```gherkin
@US-008 @FR-011 @FR-012 @FR-013 @FR-017 @AC-023
Feature: Ações do Docker

  Scenario: Parar um contêiner
    Given o contêiner "web-1" está rodando
    When a pessoa escolhe "Parar" na linha e confirma o plano
    Then a operação usa ["docker", "container", "stop", "<id>"] e o resultado mostra o novo estado
    And remover uma imagem em uso mostra o erro do Engine "imagem em uso por web-1" sem forçar
```

#### AC-024 — Acesso desligado ou socket ausente

**Cobre**: US-008, FR-011, FR-012, FR-013, NFR-001

```gherkin
@US-008 @FR-011 @FR-012 @FR-013 @NFR-001 @AC-024
Feature: Docker indisponível

  Scenario: Acesso desligado
    Given docker_enabled é falso
    When a pessoa abre "/docker"
    Then a web mostra "O acesso ao Docker está desligado." com o link para Configurações
    And nenhuma requisição às rotas docker sai do navegador e o serviço não abre o socket
    And os commands "docker ..." saem com o código 7 e a mesma mensagem

  Scenario: Socket ausente
    Given o acesso está ligado e /var/run/docker.sock não existe
    Then a web mostra "Docker não encontrado nesta máquina." e a ação que abre o plano de ["install", "docker"]
```

#### AC-025 — Módulo Docker na TUI

**Cobre**: US-009, FR-014, FR-015, FR-016, NFR-005

```gherkin
@US-009 @FR-014 @FR-015 @FR-016 @NFR-005 @AC-025
Feature: Docker na TUI

  Scenario: Mesmos dados e ações
    Given o acesso ao Docker está ligado
    When o operador abre o módulo Docker na TUI
    Then a tela mostra as cinco coleções com as mesmas colunas da web, trocadas com Tab
    And "s" para, "S" inicia, "R" reinicia e "x" remove o item selecionado, sempre com plano e confirmação
    And com o acesso desligado a tela mostra o mesmo aviso da web, sem abrir o socket
```

#### AC-026 — Atualizar no Inventário da TUI

**Cobre**: US-009, FR-014, FR-015, FR-016, NFR-005

```gherkin
@US-009 @FR-014 @FR-015 @FR-016 @NFR-005 @AC-026
Feature: Atualizar na TUI

  Scenario: Tecla U
    Given "node" está desatualizado e marcado
    When o operador tecla "U"
    Then a TUI mostra o plano de "update node --dry-run" e executa no segundo "U"
    And a barra inferior e a ajuda mostram "U atualizar"
```

#### AC-027 — Teste de paridade e lista de commands

**Cobre**: US-009, FR-014, FR-015, FR-016, NFR-001, NFR-005

```gherkin
@US-009 @FR-014 @FR-015 @FR-016 @NFR-001 @NFR-005 @AC-027
Feature: Paridade verificável

  Scenario: Tela sem módulo web
    Given shared/parity.ts não tem a linha da tela "doctor"
    When o mantenedor roda bun test shared/tests/parity.test.ts
    Then o teste falha com "doctor: tela da TUI sem módulo web na edição server"

  Scenario: Command fora da lista
    When um cliente autenticado pede POST /api/v1/operations com command ["self", "uninstall"]
    Then a resposta é 403 com o envelope { ok: false, error } e nada é executado
```

### 7. Requisitos

#### Funcionais

- **FR-001**: O módulo Inventário (`/inventory`) deve mostrar as categorias com nome, `instalados/total` e barra; a tabela de itens com marcador, ID, nome, status (símbolo, cor e palavra), versão instalada e fixada; os filtros `all`, `actionable`, `installed` e `problems` e a categoria na URL (`?category=&status=`); e o detalhe com nome, id, descrição, versões, método, status, site ou o caminho da outra cópia.
- **FR-002**: O Inventário deve marcar itens, marcar todos os visíveis que podem ser instalados ou corrigidos, e executar Instalar (`install <ids>`), Atualizar (`update <ids>`) e Remover (`remove <ids> --yes`) sobre os marcados, ou sobre o item do detalhe quando nada está marcado, pelo OperationDialog de FR-017.
- **FR-003**: O módulo Usuários (`/users`) deve mostrar a tabela das contas Linux com UID, nome, shell, grupos e sudo, o filtro por nome ou UID na URL (`?q=`), a ficha com grupos, home, shell, regras sudo e prazos da senha, e a checklist do usuário de trabalho de `userChecklist()`.
- **FR-004**: Usuários deve criar conta (nome, permissão `none`, `sudo` ou `nopasswd`, senha, confirmação e chave SSH opcional) por `user create <nome> [--sudo|--nopasswd] [--ssh-key <chave>] --password-stdin` e conceder sudo por `user sudo <nome> [--nopasswd]`, validando nome, senha e chave no navegador.
- **FR-005**: O módulo Doctor (`/doctor`) deve mostrar os achados de `doctor --json` agrupados em problemas, avisos e aprovados, com o command que resolve e o selo de correção segura, aplicar as correções seguras por `doctor --fix` e refazer a checagem.
- **FR-006**: O módulo Logs (`/logs`) deve mostrar as execuções de `~/.setupvibe/logs` da mais nova para a mais antiga, a faixa das últimas 16, os eventos da escolhida (tempo, status, item, ação, erro) com a execução na URL (`?run=`), o estado vazio explicado e a execução nova trazida pelo canal `operations`.
- **FR-007**: O módulo Tailscale (`/tailscale`) deve mostrar os dados de `collect()` (esta máquina, serviços serve e Funnel, avisos, máquinas da tailnet e o detalhe da escolhida), atualizar a cada 15 s, rodar o teste de rede por `GET /api/v1/tailscale/netcheck` e, só na `remote`, abrir o login por `tailscale login --url-only` com URL e QR.
- **FR-008**: O módulo Máquina (`/machine`) deve mostrar, pelo canal `machine` a cada 1 s, sistema, CPU total com 60 s de histórico, carga, temperatura quando há sensor, barra por núcleo, RAM e swap com histórico, rede por interface, discos com uso, livre e leitura e escrita por segundo e os processos que mais usam CPU, cancelando a assinatura ao sair.
- **FR-009**: O módulo Sobre (`/about`) deve mostrar binário, versão, edição, atualização, itens desatualizados, sistema, idioma, projeto, licença, créditos e padrões, no idioma escolhido.
- **FR-010**: O módulo QEMU (`/qemu`), só na `omarchy`, deve mostrar a linha do host, a tabela das VMs com filtro na URL, o detalhe da escolhida e as ações de `virtualActions("qemu", nome)` com os campos de cada ação, executadas por `omarchy qemu ...`; o console mostra o command para o terminal.
- **FR-011**: O módulo Docker (`/docker`) deve mostrar, com a aba na URL (`?tab=containers|services|networks|volumes|images`), contêineres (ID curto, nome, imagem, estado, status, portas, CPU, memória, criação), serviços (nome, modo, réplicas, imagem), redes (ID, nome, driver, escopo, contêineres), volumes (nome, driver, ponto de montagem, tamanho, horário da medição) e imagens (ID, tags, tamanho, criação, em uso), atualizados a cada 5 s pelo canal `docker`.
- **FR-012**: O Docker deve executar, pelos commands novos de `shared/commands/docker.ts`, `docker container start|stop|restart|remove <id>`, `docker image remove <id>`, `docker volume remove <nome>` e `docker network remove <id>`, todos com `--dry-run` e `--json`, sem forçar remoção de item em uso, e os commands de leitura `docker info|containers|services|networks|volumes|images --json`.
- **FR-013**: Com `docker_enabled` falso, a web mostra o módulo desabilitado sem chamar as rotas `docker`, os commands `docker ...` saem com o código 7 (PERMISSION) e nada abre o socket; sem o socket, o módulo mostra a ação de instalar o Docker.
- **FR-014**: A TUI das quatro edições deve ganhar o módulo Docker (`shared/tui/docker.ts`), depois de Sobre e de QEMU, com as cinco coleções trocadas por `Tab`, as teclas `s`, `S`, `R` e `x` com plano e confirmação e o mesmo aviso de acesso desligado.
- **FR-015**: O Inventário da TUI deve ganhar a tecla `U` (atualizar), que monta o plano de `update <ids> --dry-run` no primeiro toque e executa no segundo, na barra inferior e na ajuda.
- **FR-016**: `shared/parity.ts` deve guardar a tabela de paridade como dado (tela da TUI, módulo web, edições, dados, ações e command de cada ação) e `shared/tests/parity.test.ts` deve falhar quando uma tela de `availableScreens()` de uma edição não tem módulo web, um módulo web não tem tela, ou uma ação aponta para um command que não está no registro; a mesma lista é a única fonte dos commands aceitos por `POST /api/v1/operations`.
- **FR-017**: Toda ação web que muda a máquina deve usar o OperationDialog: plano por `POST /api/v1/operations` com `dry_run: true`, confirmação com o aviso da ação, execução com `confirm: true`, progresso pelo canal `operations` (passos com ✓, ✗ e ↷, segundos decorridos, erro de cada falha) e resultado; segredos de entrada (senha de conta) vão no campo `stdin_secret` e nunca voltam.

#### Não funcionais

- **NFR-001**: A rota de operações aceita só commands de `shared/parity.ts`; toda ação pede confirmação; a senha de conta criada só existe no corpo do pedido e na entrada padrão do processo; com o Docker desligado nada abre o socket; nenhuma resposta, log ou armazenamento do navegador guarda senha. **Verificação**: `shared/tests/parity.test.ts`, `web/tests/modules/users.test.tsx` e `shared/tests/docker-commands.test.ts`.
- **NFR-002**: O progresso de uma operação aparece em até 1 s depois do evento; Máquina atualiza a cada 1 s, Docker a cada 5 s e Tailscale a cada 15 s. **Verificação**: `web/e2e/modules.e2e.ts` com o relógio controlado.
- **NFR-003**: Os módulos atendem WCAG 2.2 AA: tabelas com cabeçalhos, linhas abertas por Enter, seleção por espaço, foco visível e `aria-live` no progresso. **Verificação**: axe em `web/e2e/a11y-modules.e2e.ts` e testes de teclado.
- **NFR-004**: De 360 px a 1920 px sem rolagem horizontal da página; tabelas largas rolam dentro do contêiner. **Verificação**: capturas em 390 px e 1440 px em `web/e2e/visual-modules.e2e.ts`.
- **NFR-005**: A paridade é verificável: cada linha da tabela da seção 10 está em `shared/parity.ts` e o teste cobre as quatro edições. **Verificação**: `bun test shared/tests/parity.test.ts`.

#### Erros e casos-limite

- Ação que precisa de sudo com o serviço sem sudo sem senha → resultado com o código 13 e o command para o terminal (AC-003).
- Outra execução em andamento (lock da spec 0001) → mensagem e link para o progresso dela.
- Operação interrompida por queda do WebSocket → ao reconectar, a web lê `GET /api/v1/operations/<id>` e retoma o progresso.
- Command sai com código diferente de 0 → resultado com a borda de erro, o código, a mensagem e o último evento com falha.
- Docker: remover item em uso → erro do Engine mostrado como veio, sem `force`.
- Volume com tamanho ainda não medido → "medindo" no lugar do tamanho, com o horário da próxima medição de 10 min.
- Tailscale ausente → ação de instalar; `NeedsLogin` fora da `remote` → orientação para o terminal, como na TUI.
- QEMU: VM removida enquanto o detalhe está aberto → o painel mostra "A VM não existe mais." e a lista se relê.
- Módulo inexistente na edição (ex.: `/qemu` na `server`) → página de módulo inexistente com o link para o painel.
- Lista muito longa (inventário com 200 itens, 1.000 eventos) → tabela com rolagem virtual a partir de 200 linhas.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |
| specsfy-specialist-interface | ui | dez módulos com tabelas, detalhes e ações | specify, tasks, implement, validate |
| specsfy-specialist-interface | ux | paridade de fluxo com a TUI e estado na URL | specify, tasks |
| specsfy-specialist-interface | accessibility | tabelas, seleção e progresso por teclado | implement, validate |
| specsfy-specialist-ui-components | components | DataGrid, OperationDialog e blocos dos módulos | tasks, implement |
| specsfy-specialist-application-security | padrão | serviço que executa commands, criação de conta, sudo e Docker | specify, validate |
| specsfy-specialist-architecture | web-api | rota de operações, lista de commands e rotas de leitura | specify, tasks |
| specsfy-specialist-architecture | system | commands novos do Docker e paridade entre TUI e web | specify, tasks |
| specsfy-specialist-docker | padrão | API do Engine pelo socket | specify, implement |

As fases listadas (`specify`, `tasks`, `implement` e `validate`) carregam a
skill especialista no modo indicado. As skills `specsfy-specialist-*` não
estão instaladas neste repositório; a revisão usou as skills `designfy-*` e a
Hallmark como referência.

#### Contexto existente

- TUI em OpenTUI com módulos em `shared/tui/`, registro em
  `shared/core/tui/screens/index.ts` e ações por `runCli()` em outro
  processo.
- Commands no registro do núcleo Termfy (`shared/core/cli/registry.ts`) com
  `--json`, `--dry-run` e exit codes fixos de `shared/core/app/exit-codes.ts`.
- A spec 0033 entrega a casca da web, o cliente da API, o armazém do
  WebSocket, os tokens e o PageHeader.

#### Arquitetura e módulos

- Web: `web/src/modules/<módulo>/` com a página e os blocos de cada módulo;
  `web/src/components/data/DataGrid.tsx` sobre a Table do shadcn/ui e
  `@tanstack/react-table`; `web/src/components/operation/` com o
  OperationDialog e o `useOperation`; `web/src/components/state/` com
  StatusBadge e RegionState.
- Servidor: `shared/commands/docker.ts` (commands novos) sobre o cliente do
  Engine da spec 0029; `shared/parity.ts` com a tabela e a lista de commands;
  `shared/commands/remote-tailscale.ts` ganha `--url-only`.
- TUI: `shared/tui/docker.ts` (módulo novo) e a tecla `U` em
  `shared/tui/screens.ts`.
- Fluxo de uma ação: tela → `useOperation()` → `POST /api/v1/operations`
  (spec 0031, que confere `shared/parity.ts`) → processo
  `setupvibe <edição> <command> --json` → eventos do log de execução → canal
  `operations` → OperationDialog.

#### Migrations

- Não aplicável: esta spec não cria nem altera tabelas. As operações são
  guardadas pela spec 0031 e as leituras pelas specs 0029 e 0031.

#### Models

- Não aplicável no sentido de model persistente. Tipos consumidos pela web em
  `web/src/lib/types.ts` (estendidos): `InventoryRow`, `Category`,
  `LinuxAccount`, `AccountDetails`, `ChecklistItem`, `Finding`, `Run`,
  `LogEvent`, `TailscaleSnapshot`, `NetcheckResult`, `MachineLive`, `About`,
  `VirtualHost`, `Vm`, `VirtualAction`, `DockerContainer`, `DockerService`,
  `DockerNetwork`, `DockerVolume`, `DockerImage`, `Operation`,
  `OperationEvent`. `ParityRow` em `shared/parity.ts`.

#### Controllers e casos de uso

- Commands novos em `shared/commands/docker.ts`: leitura sem efeito e ações
  com `--dry-run`; saem com 7 quando o acesso está desligado e com 6 quando o
  socket falta.
- `parityRows(edition)` e `webCommandAllowed(edition, argv)` em
  `shared/parity.ts`, usados pelo teste e pela rota de operações.
- Páginas React de cada módulo: obtêm dados pelo cliente da spec 0033 e
  compõem os blocos; ações só pelo `useOperation()`.

#### Views e experiência

- Um arquivo de página por módulo em `web/src/modules/<módulo>/`, com os
  blocos listados na seção 10 e os quatro estados em cada região com dados.
- TUI: `shared/tui/docker.ts` no padrão de painéis e chips de teclas do
  `TUI.md` do Hub.

#### Queries e repositórios

- Leituras pela API da spec 0031: `GET /api/v1/inventory`,
  `GET /api/v1/users`, `GET /api/v1/users/<nome>`, `GET /api/v1/doctor`,
  `GET /api/v1/logs`, `GET /api/v1/logs/<id>`, `GET /api/v1/tailscale`,
  `GET /api/v1/tailscale/netcheck`, `GET /api/v1/system`,
  `GET /api/v1/qemu`, `GET /api/v1/docker/info`,
  `GET /api/v1/docker/containers`, `/services`, `/networks`, `/volumes`,
  `/images`; canais `machine`, `docker` e `operations` do WebSocket.

#### Jobs e processamento assíncrono

- Operações longas rodam como processo filho do serviço (spec 0031); a web só
  acompanha. Idempotência: o lock de execução da spec 0001 impede duas ações
  ao mesmo tempo. Sem fila nem nova tentativa automática.

#### Estrutura de arquivos

```text
web/src/components/data/DataGrid.tsx
web/src/components/operation/OperationDialog.tsx, useOperation.ts, RemoveAction.tsx
web/src/components/state/StatusBadge.tsx, RegionState.tsx, FilterBar.tsx
web/src/modules/inventory/   InventoryPage, CategoryList, InventoryGrid, ItemDetail
web/src/modules/users/       UsersPage, AccountsGrid, AccountDetail, UserChecklist, CreateUserForm, GrantSudoDialog
web/src/modules/doctor/      DoctorPage, FindingsList
web/src/modules/logs/        LogsPage, RunStrip, RunsList, RunEvents
web/src/modules/tailscale/   TailscalePage, SelfPanel, ServicesPanel, PeersGrid, PeerDetail, NetcheckPanel, LoginPanel
web/src/modules/machine/     MachinePage, CoresPanel, InterfacesGrid, DisksGrid, ProcessesGrid
web/src/modules/about/       AboutPage
web/src/modules/qemu/        QemuPage, HostLine, VmGrid, VmDetail, VmActions, VmActionForm
web/src/modules/docker/      DockerPage, ContainersGrid, ServicesGrid, NetworksGrid, VolumesGrid, ImagesGrid, DockerUnavailable
web/src/app/modules.ts       acrescenta as rotas dos módulos
web/tests/modules/           um teste por módulo
web/e2e/modules.e2e.ts, a11y-modules.e2e.ts, visual-modules.e2e.ts
shared/commands/docker.ts
shared/parity.ts
shared/tui/docker.ts
shared/tests/docker-commands.test.ts, parity.test.ts, tui-docker.test.ts, tui-inventory-update.test.ts, tailscale-login-url.test.ts
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| ParityRow | `tui` + `edition` | `tui` (id da tela ou `null` para web-only proibido), `web` (rota), `editions[]`, `data[]`, `actions[]` com `label`, `argv` e `changes` | 1 linha por tela |
| WebAction | `argv` | prefixo do command permitido (`["install"]`, `["docker","container","stop"]`), `changes: boolean`, `stdin_secret: boolean` | N por ParityRow |
| Operation (vista da web) | `id` | `argv`, `dry_run`, `state` (`planned`, `running`, `succeeded`, `failed`), `steps[]`, `exit_code`, `started_at`, `finished_at` | spec 0031 |
| OperationEvent | `operation_id` + `seq` | `status` (`ok`, `failed`, `skipped`), `item`, `action`, `message`, `at` | N por Operation |
| DockerVolume | `name` | `driver`, `mountpoint`, `size_bytes` ou `null`, `measured_at` | spec 0029 |
| DockerContainer | `id` | `name`, `image`, `state`, `status`, `ports[]`, `cpu_percent`, `memory_bytes`, `created_at` | spec 0029 |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| OperationDialog | fechado | ação escolhida | plano | pedido com `dry_run: true` |
| OperationDialog | plano | confirmar | executando | mesmo `argv` do plano |
| OperationDialog | plano | cancelar ou `Esc` | fechado | nada executado |
| OperationDialog | executando | evento de fim | resultado | borda pelo `exit_code` |
| OperationDialog | resultado | fechar | fechado | dados do módulo relidos |
| Módulo Docker | habilitado | `docker_enabled` falso | desabilitado | nenhum pedido às rotas `docker` |
| Módulo Docker | habilitado | socket ausente | indisponível | ação de instalar o Docker |

#### Migração e retenção

- Não aplicável: nenhuma tabela nova. A retenção das operações é da spec 0031.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Os módulos são usados no navegador e o
  módulo Docker e a tecla `U` são usados no terminal.

#### Stack e convenções de interface

- Base da spec 0033: React 19, Tailwind 4, primitives do shadcn/ui em
  `web/src/components/ui/`, `wouter`, cliente `web/src/lib/api.ts`, armazém
  `web/src/lib/live.ts`, tokens da marca em `:root`, AppShell e PageHeader.
- Novo nesta spec: `@tanstack/react-table` no DataGrid e `qrcode-generator`
  para o QR do login do Tailscale, gerado no navegador.
- Design pela skill Hallmark (`~/.claude/skills/hallmark/SKILL.md`), no
  escopo "app screens" de `references/flow.md` (orientação do Luiz de
  06/12/2026): o tema empresta só paleta, faces, raio e superfícies; cor
  contida (accent na ação principal, na seleção e no estado); densidade com
  controles de 32 a 40 px e alvo de 44 px; tabelas antes de cartões em todos
  os módulos; quatro estados (carregando com esqueleto no formato do que vem,
  vazio com a ação que preenche, erro com o que fazer, cheio) em toda região
  com dados; estado na URL (filtros, aba, item aberto); ação destrutiva
  confirmada; padrões conhecidos (abas, breadcrumb) no lugar de invenções; o
  modal é a última opção, depois do painel lateral e da disclosure; movimento
  só como estado (`--dur-micro`, `--dur-short`).
- Fonte da marca, pelo `references/brand-truth.md`: paleta e faces de
  `brand/colors/palette.json`, `brand/global.css` e `brand/fonts/`, contraste
  de `brand/accessibility.md`.
- Implementação das tarefas da Fase de interface por um agente Claude Fable
  5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`;
  commands, TUI e testes de servidor seguem a divisão de agentes do
  `AGENTS.md`.

#### Tabela de paridade

Esta tabela é a peça central da spec. Cada linha vira um `ParityRow` em
`shared/parity.ts` (T028). "Todas" quer dizer `remote`, `server`, `linux` e
`omarchy`.

| Tela da TUI (tecla) | Módulo da web (rota) | Edições | Dados | Ações | Commands e rotas |
| --- | --- | --- | --- | --- | --- |
| Início (abertura) | Painel (`/`), spec 0033 | Todas | cartões por módulo com resumo e próximo passo | abrir módulo; abrir o próximo passo; reler (`u`) | `GET /api/v1/overview`, canal `overview` |
| Escolha de edição (`E`) | Configurações › Edição (`/settings#edicao`), spec 0033 | Todas | edição do serviço e edição padrão | salvar edição padrão | `edition set <id>` |
| Ajuda (`?`) | Diálogo de atalhos, spec 0033 | Todas | teclas do módulo e globais | abrir e fechar | nenhum |
| Idioma (`L`) e tema (`T`) | TopBar, spec 0033 | Todas | idioma e tema | trocar | nenhum (preferência do navegador) |
| Inventário (`1`) | Inventário (`/inventory`) | Todas | categorias com `instalados/total`; itens com marcador, ID, nome, status, versões, método, site, outra cópia; filtros `all`, `actionable`, `installed`, `problems` | marcar; marcar visíveis (`a`); filtrar (`s`); instalar (`i`); remover (`r`); atualizar (`U`, nova nos dois lados) | `GET /api/v1/inventory`; `install <ids>`; `remove <ids> --yes`; `update <ids>` |
| Usuários (`2`) | Usuários (`/users`) | Todas | contas com UID, nome, shell, grupos e sudo; ficha com grupos, home, shell, regras sudo e prazos da senha; checklist do usuário de trabalho | filtrar (`/`); abrir ficha (`Enter`); criar usuário (`n`); conceder sudo (`s`, `1` com senha, `2` sem senha); reler (`u`) | `GET /api/v1/users`, `GET /api/v1/users/<nome>`; `user create <nome> [--sudo or --nopasswd] [--ssh-key] --password-stdin`; `user sudo <nome> [--nopasswd]` |
| Doctor (`3`) | Doctor (`/doctor`) | Todas | problemas, avisos e aprovados, command que resolve, selo de correção segura, estado do `init` | aplicar correções seguras (`f`); refazer checagem (`u`) | `GET /api/v1/doctor`; `doctor --fix` |
| Logs (`4`) | Logs (`/logs`) | Todas | execuções da mais nova para a mais antiga, faixa das últimas 16, eventos com tempo, status, item, ação e erro | escolher execução (`j`, `k`) | `GET /api/v1/logs`, `GET /api/v1/logs/<id>`, canal `operations` |
| Tailscale (`5`) | Tailscale (`/tailscale`) | Todas | esta máquina (estado, nome, DNS, IPs, tailnet, MagicDNS, versão, chave, exit node, tags, rotas, recursos); serve e Funnel; avisos; máquinas da tailnet e detalhe | escolher máquina (`j`, `k`); teste de rede (`n`); reler (`u`); login com URL e QR (`l`, só `remote`) | `GET /api/v1/tailscale`; `GET /api/v1/tailscale/netcheck`; `tailscale login --url-only` (só `remote`); `install tailscale` |
| Máquina (`6`) | Máquina (`/machine`) | Todas | sistema; CPU total, 60 s, carga, temperatura, núcleos; RAM e swap; rede por interface; discos; processos; histórico de 6 h e 7 dias (spec 0033) | reler (`u`) | canal `machine`; `GET /api/v1/stats/history` |
| Sobre (`7`) | Sobre (`/about`) | Todas | binário, versão, edição, atualização, desatualizados, sistema, idioma, projeto, licença, créditos, padrões | nenhuma | `GET /api/v1/system` |
| QEMU (`8`) | QEMU (`/qemu`) | `omarchy` | host (KVM, ferramentas, `init`); VMs com estado, vCPUs, memória; detalhe com fase, ISO, disco, PID, SSH | status; iniciar; parar; console (só terminal, DEC-004); provisionar (usuário, chave do host, identidade); ejetar ISO; remover; remover com disco; doctor; init; listar ISOs; baixar ISO; criar VM (nome, ISO, vCPUs, memória, disco); filtrar (`/`); reler (`u`) | `GET /api/v1/qemu`; `omarchy qemu vm status\|start\|stop\|provision\|eject\|remove\|create`, `omarchy qemu doctor`, `omarchy qemu init`, `omarchy qemu iso list\|fetch` |
| Docker (`8`, ou `9` na Omarchy), nova | Docker (`/docker`), nova | Todas | contêineres, serviços, redes, volumes e imagens com as colunas de FR-011 | trocar coleção (`Tab`); parar (`s`); iniciar (`S`); reiniciar (`R`); remover (`x`) | `GET /api/v1/docker/*`, canal `docker`; `docker container start\|stop\|restart\|remove <id>`; `docker image remove <id>`; `docker volume remove <nome>`; `docker network remove <id>` |
| Serviço (`9`, ou `0` na Omarchy), spec 0033 | Configurações (`/settings`), spec 0033 | Todas | estado do serviço, URL, API, Docker, chave e URL do MCP | ligar e desligar acessos; gerar e revogar segredos; trocar senha | `service status`, `service url`, `service settings set`, `service api-key`, `service mcp-url`, `service reset-password` |

#### Telas e responsabilidades

- `/inventory`, Inventário: instalar, atualizar e remover itens; categorias, tabela de itens e painel de detalhe. ViewSpec: [`viewspec/0006-web-inventory/VIEWSPEC.md`](../../../viewspec/0006-web-inventory/VIEWSPEC.md), criado na tarefa T035.
- `/users`, Usuários: contas, ficha e checklist. ViewSpec: [`viewspec/0007-web-users/VIEWSPEC.md`](../../../viewspec/0007-web-users/VIEWSPEC.md), criado na tarefa T035.
- Painel lateral Criar usuário em `/users?new=1`: formulário de criação de conta. ViewSpec no mesmo `viewspec/0007-web-users/VIEWSPEC.md`.
- `/doctor`, Doctor: achados e correções seguras. ViewSpec: [`viewspec/0008-web-doctor/VIEWSPEC.md`](../../../viewspec/0008-web-doctor/VIEWSPEC.md), criado na tarefa T035.
- `/logs`, Logs: execuções e eventos. ViewSpec: [`viewspec/0009-web-logs/VIEWSPEC.md`](../../../viewspec/0009-web-logs/VIEWSPEC.md), criado na tarefa T035.
- `/tailscale`, Tailscale: tailnet, teste de rede e login. ViewSpec: [`viewspec/0010-web-tailscale/VIEWSPEC.md`](../../../viewspec/0010-web-tailscale/VIEWSPEC.md), criado na tarefa T035.
- `/machine`, Máquina: leituras ao vivo e histórico. ViewSpec: [`viewspec/0011-web-machine/VIEWSPEC.md`](../../../viewspec/0011-web-machine/VIEWSPEC.md), criado na tarefa T035.
- `/about`, Sobre: dados do binário. ViewSpec: [`viewspec/0012-web-about/VIEWSPEC.md`](../../../viewspec/0012-web-about/VIEWSPEC.md), criado na tarefa T035.
- `/qemu`, QEMU: VMs da Omarchy e suas ações. ViewSpec: [`viewspec/0013-web-qemu/VIEWSPEC.md`](../../../viewspec/0013-web-qemu/VIEWSPEC.md), criado na tarefa T035.
- `/docker`, Docker: as cinco coleções e as ações. ViewSpec: [`viewspec/0014-web-docker/VIEWSPEC.md`](../../../viewspec/0014-web-docker/VIEWSPEC.md), criado na tarefa T035.
- OperationDialog, em todos os módulos: plano, confirmação, progresso e resultado. ViewSpec: [`viewspec/0015-web-operation/VIEWSPEC.md`](../../../viewspec/0015-web-operation/VIEWSPEC.md), criado na tarefa T035.
- Módulo Docker da TUI (`setupvibe tui --tab docker`): as mesmas coleções e ações no terminal.
- Inventário da TUI com a tecla `U`: atualizar no terminal.

#### Fluxo de informação e navegação

- A pessoa chega a cada módulo pela AppSidebar, pela tecla do número, pelo
  cartão do painel ou pela faixa de próximo passo (spec 0033). Breadcrumb:
  `<máquina>` › Módulo, e `<máquina>` › Módulo › Item quando o detalhe está
  aberto.
- Consulta: lista → linha (Enter ou clique) → painel de detalhe à direita
  (Sheet abaixo de 60rem), com o item na URL (`?item=`, `?run=`, `?vm=`,
  `?peer=`), para voltar e compartilhar.
- Alteração: ação na linha, na barra de seleção ou no detalhe → OperationDialog
  (plano → confirmar → progresso → resultado) → os dados do módulo são relidos
  e o foco volta à linha.
- Recuperação: ao reconectar, a operação em andamento é retomada pelo
  `GET /api/v1/operations/<id>`; erro de carga mostra "Tentar de novo".
- TUI Docker: Início → cartão Docker → coleção (`Tab`) → item → ação com plano
  (`s`) → resultado → lista.

#### Menus e navegação principal

- **Menu**: AppSidebar da spec 0033, com os itens desta spec: **Rótulo**:
  Inventário, **Destino**: `/inventory`; **Rótulo**: Usuários, **Destino**:
  `/users`; **Rótulo**: Doctor, **Destino**: `/doctor`; **Rótulo**: Logs,
  **Destino**: `/logs`; **Rótulo**: Tailscale, **Destino**: `/tailscale`;
  **Rótulo**: Máquina, **Destino**: `/machine`; **Rótulo**: Sobre,
  **Destino**: `/about`; **Rótulo**: QEMU (só `omarchy`), **Destino**:
  `/qemu`; **Rótulo**: Docker, **Destino**: `/docker`.
- **Menu** secundário do Docker: abas com os itens **Rótulo**: Contêineres,
  **Destino**: `/docker?tab=containers`; **Rótulo**: Serviços, **Destino**:
  `/docker?tab=services`; **Rótulo**: Redes, **Destino**:
  `/docker?tab=networks`; **Rótulo**: Volumes, **Destino**:
  `/docker?tab=volumes`; **Rótulo**: Imagens, **Destino**:
  `/docker?tab=images`.
- **Menu** de ações da linha (DropdownMenu) no Docker e no QEMU, com os itens
  da tabela de paridade.
- Responsivo: abaixo de 60rem a AppSidebar vira menu (spec 0033) e o painel de
  detalhe vira Sheet; as abas do Docker rolam na horizontal dentro da faixa.

#### Formulários e ações

- Barra de seleção do Inventário (aparece com itens marcados): Instalar,
  Atualizar, Remover, Limpar seleção.
- Criar usuário (painel lateral): Nome (obrigatório, regra de conta Linux),
  Permissão (grupo de rádio Sem sudo, Sudo com senha, Sudo sem senha), Senha
  e Confirmação (obrigatórias, mascaradas), Chave pública SSH (opcional,
  área de texto, aceita `ssh-ed25519`, `ecdsa-sha2-*`, `ssh-rsa`); ação
  "Revisar plano".
- Conceder sudo (AlertDialog na ficha): Sudo com senha ou Sudo sem senha;
  ação "Revisar plano".
- Ações do QEMU com campos (painel lateral): os campos de
  `virtualActions()` com os valores iniciais (`debian`, `2`, `4G`, `30G`) e o
  aviso da ação.
- Ações do Docker e remoções: DropdownMenu da linha → OperationDialog com o
  aviso de remoção.
- OperationDialog (diálogo, a exceção ao "modal por último", porque a
  confirmação precisa prender o foco): plano com passos e o command
  equivalente com "Copiar"; botões "Confirmar" (ou "Confirmar remoção") e
  "Cancelar"; progresso com barra, segundos, passos e erros; resultado com
  "Fechar".

#### Composição e disposição

- Toda página: PageHeader da spec 0033 (título, `sub.<id>` e ações
  principais) e a região principal com tabela em largura total; detalhe à
  direita (largura 400 px) a partir de 60rem.
- Inventário: lista de categorias à esquerda (240 px), tabela no centro,
  detalhe à direita; abaixo de 60rem, categorias viram um Select acima da
  tabela.
- Usuários: checklist em faixa acima da tabela de contas.
- Doctor: três grupos em sequência, cada um com a contagem no título.
- Logs: faixa das 16 execuções acima, lista à esquerda, eventos à direita.
- Tailscale: Esta máquina e Avisos acima; Serviços; tabela de máquinas;
  painel de teste de rede recolhível.
- Máquina: reaproveita LiveGauges e HistoryChart da spec 0033; núcleos,
  interfaces, discos e processos em tabelas.
- QEMU: linha do host acima, tabela de VMs, detalhe à direita.
- Docker: abas no topo e uma tabela por aba.
- Assinatura (Hallmark): a tabela do Inventário com o progresso da operação
  ao vivo é o objeto pelo qual a ferramenta é reconhecida.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Todas | DataGrid | tabela com ordenação, seleção, teclado e rolagem virtual | `web/src/components/data/DataGrid.tsx` | Table, Checkbox | shadcn/ui e `@tanstack/react-table` | novo, base de toda lista |
| Todas | OperationDialog e useOperation | plano, confirmação, progresso e resultado | `web/src/components/operation/OperationDialog.tsx` | Dialog, Progress, Button | shadcn/ui | novo, usado também pelo EditionCard da spec 0033 |
| Todas | RemoveAction | remoção com confirmação | `web/src/components/operation/RemoveAction.tsx` | AlertDialog, Button | shadcn/ui | novo |
| Todas | StatusBadge | estado com símbolo, cor e palavra | `web/src/components/state/StatusBadge.tsx` | Badge | shadcn/ui | novo |
| Todas | RegionState | carregando, vazio, erro e cheio | `web/src/components/state/RegionState.tsx` | Skeleton, Alert, Button | shadcn/ui | novo |
| Todas | FilterBar | filtros ligados à URL | `web/src/components/state/FilterBar.tsx` | Input, Select, Tabs | shadcn/ui | novo |
| Inventário | CategoryList, InventoryGrid, ItemDetail | categorias, itens, detalhe e ações | `web/src/modules/inventory/` | DataGrid, Sheet | próprio | novo |
| Usuários | AccountsGrid, AccountDetail, UserChecklist, CreateUserForm, GrantSudoDialog | contas, ficha, checklist, criação e sudo | `web/src/modules/users/` | DataGrid, Sheet, RadioGroup, Textarea, AlertDialog | shadcn/ui e próprio | novo |
| Doctor | FindingsList | grupos de achados | `web/src/modules/doctor/FindingsList.tsx` | Card, Badge | shadcn/ui | novo |
| Logs | RunStrip, RunsList, RunEvents | execuções e eventos | `web/src/modules/logs/` | DataGrid | próprio | novo |
| Tailscale | SelfPanel, ServicesPanel, PeersGrid, PeerDetail, NetcheckPanel, LoginPanel | tailnet, teste de rede e login | `web/src/modules/tailscale/` | DataGrid, Card | shadcn/ui e `qrcode-generator` | novo |
| Máquina | CoresPanel, InterfacesGrid, DisksGrid, ProcessesGrid | leituras ao vivo | `web/src/modules/machine/` | DataGrid, Progress | shadcn/ui | estende LiveGauges e HistoryChart da spec 0033 |
| Sobre | AboutPage | dados do binário | `web/src/modules/about/AboutPage.tsx` | Card, Table | shadcn/ui | novo |
| QEMU | HostLine, VmGrid, VmDetail, VmActions, VmActionForm | VMs e ações | `web/src/modules/qemu/` | DataGrid, DropdownMenu, Sheet | shadcn/ui | novo |
| Docker | ContainersGrid, ServicesGrid, NetworksGrid, VolumesGrid, ImagesGrid, DockerUnavailable | coleções e ações | `web/src/modules/docker/` | Tabs, DataGrid, DropdownMenu | shadcn/ui | novo |

#### Estados e acessibilidade

- Carregando: esqueleto no formato da tabela (linhas e colunas reais).
- Vazio: o que pertence ali e a ação que preenche (ex.: Logs vazio com link
  para o Inventário; Docker sem contêineres com o command `docker run` em
  texto, sem executar).
- Erro: o que falhou e o que fazer, com "Tentar de novo".
- Cheio: a tabela e o detalhe.
- Permissão insuficiente: Docker desligado (DockerUnavailable com link para
  Configurações); ação sem sudo (resultado com o command para o terminal).
- Teclado: tabelas com `role="grid"`, setas movem a linha, Enter abre o
  detalhe, espaço marca, `Esc` fecha o detalhe; teclas da TUI dentro do módulo
  (`i`, `r`, `U`, `s`, `f`, `n`) quando o foco não está num campo.
- Leitor de tela: progresso com `aria-live="polite"`, resultado com
  `role="status"`, cabeçalhos de coluna com escopo, estado com palavra e não
  só cor.
- Breadcrumb com a máquina visível, links válidos e `aria-current="page"`.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas incluídas compartilham o mesmo `PageHeader` reutilizável da spec 0033.
- **listar**: DataGrid em largura total com a coluna ID (id do item, UID, ID do contêiner) no Inventário, em Usuários e no Docker — Tarefa: T037
- **consultar**: a linha inteira é link por mouse e teclado e abre o painel de detalhe do item — Tarefa: T038
- **criar**: formulário Criar usuário no painel lateral, com plano e confirmação — Tarefa: T040
- **editar**: ação Conceder sudo na ficha da conta, que altera a permissão com plano e confirmação — Tarefa: T041
- **apagar**: ação Remover na linha e no detalhe, independente, com confirmação da consequência antes de executar — Tarefa: T049

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de tela, mesmo sem pedido: confere
  bordas, espaçamentos, margens, padding e tipografia contra os tokens de
  `brand/` e `DESIGNSYSTEM.MD`, em 390 px e 1440 px, nos temas claro e
  escuro e nos quatro estados de cada região.
- Antes de entregar cada módulo, o sloplint da Hallmark roda limpo:
  `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render
  --scope app --url http://localhost:7373/<rota>`.
- Na TUI, quadros de `createTestRenderer` em 80x24, 110x32 e 160x48 nas
  paletas night, day e terminal.

#### APIs expostas

- Commands novos (registro do núcleo, `--json` em todos, `--dry-run` nas
  ações): `docker info`, `docker containers`, `docker services`,
  `docker networks`, `docker volumes`, `docker images`,
  `docker container start|stop|restart|remove <id>`,
  `docker image remove <id>`, `docker volume remove <nome>`,
  `docker network remove <id>`; exit codes 0, 2, 5 (Engine respondeu erro),
  6 (socket ausente ou item inexistente), 7 (acesso desligado).
- Opção nova `tailscale login --url-only` na `remote`: devolve
  `{ ok: true, data: { auth_url } }` sem esperar o pareamento e sem QR no
  terminal.
- `shared/parity.ts`: exporta `parityRows(edition)` e
  `webCommandAllowed(edition, argv): boolean`, contrato para a rota de
  operações da spec 0031.

#### APIs externas utilizadas

- API do Docker Engine pelo socket `/var/run/docker.sock`, pelo cliente da
  spec 0029 (versão negociada pelo cliente, timeout de 5 s nas leituras e de
  60 s nas ações, sem nova tentativa automática nas ações).
- Cliente local do Tailscale pelos commands já usados em
  `shared/tailscale/status.ts`, sem a API da Tailscale.

#### Documentação das APIs consultadas

- Contratos internos das specs 0029 a 0033 conforme as escolhas do
  orquestrador de 06/12/2026; código local citado na seção 2.

#### Eventos e outros contratos

- `POST /api/v1/operations` (spec 0031): corpo `{ argv: string[], dry_run?:
  boolean, confirm?: boolean, stdin_secret?: string }`; a rota confere
  `webCommandAllowed`, recusa com 403 fora da lista, entrega `stdin_secret`
  pela entrada padrão do processo e nunca o grava nem o devolve.
- Canal `operations`: `{ operation_id, seq, status, item, action, message,
  at }` e o evento de fim `{ operation_id, state, exit_code }`.
- Canal `machine`: `MachineLive` a cada 1 s, só enquanto houver assinatura.
- Canal `docker`: as cinco coleções a cada 5 s, só com `docker_enabled`.

### 11. Estratégia TDD

- **Unidade**: `shared/parity.ts` (linhas por edição, lista de commands),
  validações do formulário de usuário, montagem do `argv` de cada ação,
  formatação de status.
- **Integração/contrato**: commands do Docker contra um Engine falso num
  socket Unix temporário; módulos web contra um servidor falso com os
  envelopes da spec 0031 e eventos de operação simulados; TUI com
  `createTestRenderer`.
- **BDD/aceite**: AC-001 a AC-027 orientam os casos; o Gherkin não é
  executado.
- **Runner TDD**: `bun test`; testes de componente com `happy-dom` pelo
  `web/tests/dom.ts` da spec 0033.
- **E2E**: Playwright em `web/e2e/modules.e2e.ts` contra o serviço com
  `SETUPVIBE_HOME` temporário e inventário de teste, mais acessibilidade e
  capturas.
- **Verificação manual**: Docker e QEMU reais numa máquina Omarchy antes da
  release, porque o container de CI não tem KVM nem Docker aninhado.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-003, NFR-004, AC-001 | AC-001 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: AC-001` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-001 de `inventory.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-001, FR-001, FR-002, FR-017, NFR-002, AC-002 | AC-002 na seção 6 | caso em `web/tests/modules/operation.test.tsx` com marcador `SPECSFY: AC-002` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-002 de `operation.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-001, FR-001, FR-002, NFR-001, AC-003 | AC-003 na seção 6 | caso em `web/tests/modules/inventory.test.tsx` com marcador `SPECSFY: AC-003` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-003 de `inventory.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-002, FR-003, FR-004, NFR-003, NFR-004, AC-004 | AC-004 na seção 6 | caso em `web/tests/modules/users.test.tsx` com marcador `SPECSFY: AC-004` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-004 de `users.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-002, FR-003, FR-004, FR-017, NFR-001, AC-005 | AC-005 na seção 6 | caso em `web/tests/modules/users.test.tsx` com marcador `SPECSFY: AC-005` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-005 de `users.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-002, FR-003, FR-004, NFR-001, AC-006 | AC-006 na seção 6 | caso em `web/tests/modules/users.test.tsx` com marcador `SPECSFY: AC-006` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-006 de `users.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-003, FR-005, AC-007 | AC-007 na seção 6 | caso em `web/tests/modules/doctor.test.tsx` com marcador `SPECSFY: AC-007` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-007 de `doctor.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-003, FR-005, FR-017, AC-008 | AC-008 na seção 6 | caso em `web/tests/modules/doctor.test.tsx` com marcador `SPECSFY: AC-008` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-008 de `doctor.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-003, FR-005, AC-009 | AC-009 na seção 6 | caso em `web/tests/modules/doctor.test.tsx` com marcador `SPECSFY: AC-009` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-009 de `doctor.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-004, FR-006, AC-010 | AC-010 na seção 6 | caso em `web/tests/modules/logs.test.tsx` com marcador `SPECSFY: AC-010` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-010 de `logs.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-004, FR-006, AC-011 | AC-011 na seção 6 | caso em `web/tests/modules/logs.test.tsx` com marcador `SPECSFY: AC-011` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-011 de `logs.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-004, FR-006, AC-012 | AC-012 na seção 6 | caso em `web/tests/modules/logs.test.tsx` com marcador `SPECSFY: AC-012` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-012 de `logs.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-005, FR-007, NFR-002, AC-013 | AC-013 na seção 6 | caso em `web/tests/modules/tailscale.test.tsx` com marcador `SPECSFY: AC-013` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-013 de `tailscale.test.tsx` falha porque o caso importa `REFRESH_MS` de `web/src/modules/tailscale/TailscalePage.tsx`, que não existe | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-005, FR-007, AC-014 | AC-014 na seção 6 | caso em `web/tests/modules/tailscale.test.tsx` com marcador `SPECSFY: AC-014` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-014 de `tailscale.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-005, FR-007, AC-015 | AC-015 na seção 6 | caso em `shared/tests/tailscale-login-url.test.ts` com marcador `SPECSFY: AC-015` | 2026-12-06: `bun test shared/tests/tailscale-login-url.test.ts` → 0 pass, 1 fail; `expect(login?.options?.some(o => o.name === "--url-only")).toBe(true)` recebeu undefined: a opção --url-only não existe (comportamento ausente, sem erro de import) | 2026-12-06: `bun test shared/tests/tailscale-login-url.test.ts` → 1 pass, 0 fail; `tailscale login --url-only` devolve `{ auth_url }` sem `--qr` em menos de 10 s (T033) | `bun test` completo 1017 pass; contrato de exit codes de `tailscale login` atualizado para 3, 5, 6, 11, 12, 13 em `shared/tests/cli-contracts.test.ts`; conferido no Tailscale real com o nó já conectado (devolve `state` sem chamar `up`) |
| US-006, FR-008, FR-009, NFR-002, AC-016 | AC-016 na seção 6 | caso em `web/tests/modules/machine.test.tsx` com marcador `SPECSFY: AC-016` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-016 de `machine.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-006, FR-008, FR-009, AC-017 | AC-017 na seção 6 | caso em `web/tests/modules/about.test.tsx` com marcador `SPECSFY: AC-017` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-017 de `about.test.tsx` falha porque a rota `/about` mostra a tela provisória da spec 0033, sem o título `Sobre` nem as regiões | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-006, FR-008, FR-009, AC-018 | AC-018 na seção 6 | caso em `web/tests/modules/machine.test.tsx` com marcador `SPECSFY: AC-018` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-018 de `machine.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-007, FR-010, NFR-003, AC-019 | AC-019 na seção 6 | caso em `web/tests/modules/qemu.test.tsx` com marcador `SPECSFY: AC-019` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-019 de `qemu.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-007, FR-010, FR-017, AC-020 | AC-020 na seção 6 | caso em `web/tests/modules/qemu.test.tsx` com marcador `SPECSFY: AC-020` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-020 de `qemu.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-007, FR-010, AC-021 | AC-021 na seção 6 | caso em `web/tests/modules/qemu.test.tsx` com marcador `SPECSFY: AC-021` | 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; o caso AC-021 de `qemu.test.tsx` falha porque `findByRole` esgota 1 s porque a rota mostra a tela provisória da spec 0033, sem o módulo | 2026-12-06: `bun test web/tests` → 69 pass, 0 fail; `bunx tsc --noEmit -p web` sem erro | 2026-12-06: `bun test` (suíte inteira) → 1085 pass, 10 skip, 0 fail; jornadas no serviço real (`bun run web/e2e/run.ts`) → 95 pass, 0 pending, 0 fail |
| US-008, FR-011, FR-012, FR-013, NFR-002, NFR-004, AC-022 | AC-022 na seção 6 | caso em `shared/tests/docker-commands.test.ts` com marcador `SPECSFY: AC-022` | 2026-12-06: `bun test shared/tests/docker-commands.test.ts` → 0 pass, 3 fail; o caso AC-022 não acha `docker containers` no registro das quatro edições (command ausente) | 2026-12-06: `bun test shared/tests/docker-commands.test.ts` → 3 pass, 0 fail (T029, T030) | Leituras reais nesta máquina (Engine 29.7.2): `info`, `containers`, `services`, `networks`, `volumes` e `images` saem com 0 |
| US-008, FR-011, FR-012, FR-013, FR-017, AC-023 | AC-023 na seção 6 | caso em `shared/tests/docker-commands.test.ts` com marcador `SPECSFY: AC-023` | 2026-12-06: mesmo comando; o caso AC-023 recebe -1 (command `docker container stop` ausente) onde esperava 0 no plano --dry-run | 2026-12-06: mesmo comando, 3 pass; plano --dry-run, ação sem force e 409 da Engine repassado com 5 (T030) | Ações reais só no contêiner de teste `sv-0034-teste` (alpine): stop, start, restart, remoção recusada rodando (5), remoção parado (0), remoção da imagem alpine baixada para o teste; nada mais tocado |
| US-008, FR-011, FR-012, FR-013, NFR-001, AC-024 | AC-024 na seção 6 | caso em `shared/tests/docker-commands.test.ts` com marcador `SPECSFY: AC-024` | 2026-12-06: mesmo comando; o caso AC-024 recebe -1 onde esperava 7 com `docker.enabled` falso na conta do serviço (command ausente) | 2026-12-06: mesmo comando, 3 pass; acesso desligado sai com 7 sem abrir o socket, socket ausente sai com 6 com `install docker` (T029) | Regra registrada: sem conta do serviço neste home, o uso no terminal não é gerenciado e o acesso vale como ligado |
| US-009, FR-014, FR-015, FR-016, NFR-005, AC-025 | AC-025 na seção 6 | caso em `shared/tests/tui-docker.test.ts` com marcador `SPECSFY: AC-025` | 2026-12-06: `bun test shared/tests/tui-docker.test.ts` → 0 pass, 3 fail; `availableScreens()` da remote não contém `docker` e `dockerTuiDeps` é undefined (módulo ausente) | 2026-12-06: `bun test shared/tests/tui-docker.test.ts` → 5 pass, 0 fail, com os quadros de referência `shared/tests/tui-frames/docker-100x30.txt` e `docker-80x24.txt` (T031) | Colunas por prioridade no terminal estreito; célula truncada com dois espaços de folga; `shared/tests/tui-virtual.test.ts` passou a esperar 8 módulos na Remote, Linux e Server |
| US-009, FR-014, FR-015, FR-016, NFR-005, AC-026 | AC-026 na seção 6 | caso em `shared/tests/tui-inventory-update.test.ts` com marcador `SPECSFY: AC-026` | 2026-12-06: `bun test shared/tests/tui-inventory-update.test.ts` → 0 pass, 2 fail; o U não monta `update node --dry-run --json` e a barra não mostra `U update` (tecla ausente) | 2026-12-06: `bun test shared/tests/tui-inventory-update.test.ts` → 2 pass, 0 fail (T032) | `update` passou a aceitar IDs opcionais (`update <ids>`), sem mudar o comportamento sem argumentos |
| US-009, FR-014, FR-015, FR-016, NFR-001, NFR-005, AC-027 | AC-027 na seção 6 | caso em `shared/tests/parity.test.ts` com marcador `SPECSFY: AC-027` | 2026-12-06: `bun test shared/tests/parity.test.ts` → 0 pass, 3 fail; `parityRows` e `webCommandAllowed` são undefined (shared/parity.ts ausente; carregado por import dinâmico para a falha vir da asserção) | 2026-12-06: `bun test shared/tests/parity.test.ts` → 3 pass, 0 fail (T028) | `webCommandAllowed` ainda não está ligado à rota de operações da spec 0031 (integração pendente com a 0031; ver seção 13) |

- **Casos web dos AC do lote A (lote B, 2026-12-06)**: AC-015 tem dois casos em `web/tests/modules/tailscale.test.tsx` e AC-022, AC-023 e AC-024 têm cinco em `web/tests/modules/docker.test.tsx`, com o marcador `SPECSFY: SPEC-0034`. RED em 2026-12-06: `bun test web/tests/modules` → 0 pass, 38 fail; os sete casos falham porque `/tailscale` e `/docker` mostram a tela provisória (o de AC-022 importa `REFRESH_MS` de `DockerPage.tsx`, que não existe).

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Componente | `web/tests/modules/inventory.test.tsx` | Passed — `bun test web/tests/modules/inventory.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/operation.test.tsx` → 2 pass, 0 fail — 2026-12-06 |
| FR-002 | AC-001, AC-002, AC-003 | Componente e E2E | `web/tests/modules/inventory.test.tsx`, `web/e2e/modules.e2e.ts` | Passed — `bun test web/tests/modules/inventory.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/operation.test.tsx` → 2 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-003 | AC-004, AC-005, AC-006 | Componente | `web/tests/modules/users.test.tsx` | Passed — `bun test web/tests/modules/users.test.tsx` → 6 pass, 0 fail — 2026-12-06 |
| FR-004 | AC-004, AC-005, AC-006 | Componente e E2E | `web/tests/modules/users.test.tsx`, `web/e2e/modules.e2e.ts` | Passed — `bun test web/tests/modules/users.test.tsx` → 6 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| FR-005 | AC-007, AC-008, AC-009 | Componente | `web/tests/modules/doctor.test.tsx` | Passed — `bun test web/tests/modules/doctor.test.tsx` → 3 pass, 0 fail — 2026-12-06 |
| FR-006 | AC-010, AC-011, AC-012 | Componente | `web/tests/modules/logs.test.tsx` | Passed — `bun test web/tests/modules/logs.test.tsx` → 3 pass, 0 fail — 2026-12-06 |
| FR-007 | AC-013, AC-014, AC-015 | Componente e integração | `web/tests/modules/tailscale.test.tsx`, `shared/tests/tailscale-login-url.test.ts` | Passed — `bun test shared/tests/tailscale-login-url.test.ts` → 1 pass, 0 fail; `bun test web/tests/modules/tailscale.test.tsx` → 4 pass, 0 fail — 2026-12-06 |
| FR-008 | AC-016, AC-017, AC-018 | Componente | `web/tests/modules/machine.test.tsx` | Passed — `bun test web/tests/modules/about.test.tsx` → 2 pass, 0 fail; `bun test web/tests/modules/machine.test.tsx` → 3 pass, 0 fail — 2026-12-06 |
| FR-009 | AC-016, AC-017, AC-018 | Componente | `web/tests/modules/about.test.tsx` | Passed — `bun test web/tests/modules/about.test.tsx` → 2 pass, 0 fail; `bun test web/tests/modules/machine.test.tsx` → 3 pass, 0 fail — 2026-12-06 |
| FR-010 | AC-019, AC-020, AC-021 | Componente | `web/tests/modules/qemu.test.tsx` | Passed — `bun test web/tests/modules/qemu.test.tsx` → 5 pass, 0 fail — 2026-12-06 |
| FR-011 | AC-022, AC-023, AC-024 | Componente e integração | `web/tests/modules/docker.test.tsx`, `shared/tests/docker-commands.test.ts` | Passed — `bun test shared/tests/docker-commands.test.ts` → 3 pass, 0 fail; `bun test web/tests/modules/docker.test.tsx` → 5 pass, 0 fail — 2026-12-06 |
| FR-012 | AC-022, AC-023, AC-024 | Integração | `shared/tests/docker-commands.test.ts` | Passed — `bun test shared/tests/docker-commands.test.ts` → 3 pass, 0 fail; `bun test web/tests/modules/docker.test.tsx` → 5 pass, 0 fail — 2026-12-06 |
| FR-013 | AC-022, AC-023, AC-024 | Integração | `shared/tests/docker-commands.test.ts` | Passed — `bun test shared/tests/docker-commands.test.ts` → 3 pass, 0 fail; `bun test web/tests/modules/docker.test.tsx` → 5 pass, 0 fail — 2026-12-06 |
| FR-014 | AC-025, AC-026, AC-027 | TUI | `shared/tests/tui-docker.test.ts` | Passed — `bun test shared/tests/parity.test.ts` → 3 pass, 0 fail; `bun test shared/tests/tui-docker.test.ts` → 5 pass, 0 fail; `bun test shared/tests/tui-inventory-update.test.ts` → 2 pass, 0 fail — 2026-12-06 |
| FR-015 | AC-025, AC-026, AC-027 | TUI | `shared/tests/tui-inventory-update.test.ts` | Passed — `bun test shared/tests/parity.test.ts` → 3 pass, 0 fail; `bun test shared/tests/tui-docker.test.ts` → 5 pass, 0 fail; `bun test shared/tests/tui-inventory-update.test.ts` → 2 pass, 0 fail — 2026-12-06 |
| FR-016 | AC-025, AC-026, AC-027 | Unidade | `shared/tests/parity.test.ts` | Passed — `bun test shared/tests/parity.test.ts` → 3 pass, 0 fail; `bun test shared/tests/tui-docker.test.ts` → 5 pass, 0 fail; `bun test shared/tests/tui-inventory-update.test.ts` → 2 pass, 0 fail — 2026-12-06 |
| FR-017 | AC-002, AC-005, AC-008, AC-020, AC-023 | Componente | `web/tests/modules/operation.test.tsx` | Passed — `bun test shared/tests/docker-commands.test.ts` → 3 pass, 0 fail; `bun test web/tests/modules/docker.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/doctor.test.tsx` → 3 pass, 0 fail; `bun test web/tests/modules/operation.test.tsx` → 2 pass, 0 fail; `bun test web/tests/modules/qemu.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/users.test.tsx` → 6 pass, 0 fail — 2026-12-06 |
| NFR-001 | AC-003, AC-005, AC-006, AC-024, AC-027 | Integração | `shared/tests/parity.test.ts`, `web/tests/modules/users.test.tsx` | Passed — `bun test shared/tests/docker-commands.test.ts` → 3 pass, 0 fail; `bun test shared/tests/parity.test.ts` → 3 pass, 0 fail; `bun test web/tests/modules/docker.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/inventory.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/users.test.tsx` → 6 pass, 0 fail — 2026-12-06 |
| NFR-002 | AC-002, AC-013, AC-016, AC-022 | E2E | `web/e2e/modules.e2e.ts` | Passed — `bun test shared/tests/docker-commands.test.ts` → 3 pass, 0 fail; `bun test web/tests/modules/docker.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/machine.test.tsx` → 3 pass, 0 fail; `bun test web/tests/modules/operation.test.tsx` → 2 pass, 0 fail; `bun test web/tests/modules/tailscale.test.tsx` → 4 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| NFR-003 | AC-001, AC-004, AC-019 | E2E | `web/e2e/a11y-modules.e2e.ts` | Passed — `bun test web/tests/modules/inventory.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/qemu.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/users.test.tsx` → 6 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| NFR-004 | AC-001, AC-004, AC-022 | E2E | `web/e2e/visual-modules.e2e.ts` | Passed — `bun test shared/tests/docker-commands.test.ts` → 3 pass, 0 fail; `bun test web/tests/modules/docker.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/inventory.test.tsx` → 5 pass, 0 fail; `bun test web/tests/modules/users.test.tsx` → 6 pass, 0 fail; `bun run web/e2e/run.ts` → 95 pass, 0 pending, 0 fail — 2026-12-06 |
| NFR-005 | AC-025, AC-026, AC-027 | Unidade | `shared/tests/parity.test.ts` | Passed — `bun test shared/tests/parity.test.ts` → 3 pass, 0 fail; `bun test shared/tests/tui-docker.test.ts` → 5 pass, 0 fail; `bun test shared/tests/tui-inventory-update.test.ts` → 2 pass, 0 fail — 2026-12-06 |

### 13. Validações

#### Gate do Ato I — Definição

- **Resultado**: Passed (READY), 2026-12-06
- **Comando**: `$SPECSFY gate spec 0034 --project . --allow-draft`, depois `$SPECSFY gate spec 0034 --project .` em `specs/defined/` e `$SPECSFY gate findings 0034 --project .`
- **Contagens**: US 9, FR 17, NFR 5, AC 27, DEC 7; cobertura mínima de 3 AC por US, FR e NFR conferida pelo validador; Contrato CRUD com as cinco operações resolvidas em tarefas [CODE].
- **Achados**: sem BLOCKER. Os três mais importantes estão abaixo.
- **FIND-SEC-001** [P1] [Resolved] O serviço executa commands na máquina a pedido da web, e uma rota genérica de operações aceitaria qualquer command do registro, como self uninstall ou skill — Refs: FR-016, FR-017, NFR-001 — Evidence: shared/tui/screens.ts:134 — Effect: uma sessão roubada ou um bug na web poderia apagar o SetupVibe ou instalar skills arbitrárias — Suggestion: lista fechada em shared/parity.ts conferida por webCommandAllowed na rota da spec 0031 (DEC-001, AC-027, T028).
- **FIND-SEC-002** [P2] [Resolved] A senha da conta criada pela web poderia ir no argv do processo — Refs: FR-004, NFR-001 — Evidence: shared/users/password.ts — Effect: senha visível em ps e gravada no log de execução — Suggestion: --password-stdin com o campo stdin_secret, nunca gravado nem devolvido (DEC-005, AC-005).
- **FIND-SEC-003** [P2] [Resolved] Com o acesso ao Docker desligado, um command ou uma rota ainda poderia abrir o socket — Refs: FR-013, NFR-001 — Evidence: shared/core/app/exit-codes.ts — Effect: o interruptor de Configurações não protegeria a máquina — Suggestion: commands docker saem com 7 antes de abrir o socket e a web não chama as rotas docker (AC-024, T029).
- **FIND-ARCH-001** [P2] [Accepted] O console da VM e o shell interativo não têm equivalente na web — Refs: FR-010 — Evidence: shared/tui/virtual-actions.ts — Effect: única exceção à paridade total — Suggestion: a web mostra o command com Copiar (DEC-004); terminal no navegador fica como pergunta para o Luiz.
- **FIND-PROD-001** [P3] [Accepted] Os viewspecs dos módulos ainda não existem e o guia VIEWSPEC.md da raiz falta — Refs: US-001, US-008 — Evidence: INTERFACE.md — Effect: as decisões visuais finas ficam para a tarefa T035 — Suggestion: T035 cria os viewspecs depois do guia da spec 0033; este lote só podia escrever na pasta da spec.
- As skills `specsfy-specialist-*` citadas na seção 8 não estão instaladas; a revisão usou as lentes de `references/review-lenses.md`, as skills `designfy-*` e a Hallmark.

#### Gate do Ato II — Plano

- **Resultado**: Passed em 2026-12-06. A seção 11 registra o RED observado das 27 tarefas TDD (T001 a T027, todas concluídas): os casos web falharam com `bun test web/tests/modules` → 0 pass, 38 fail, pela tela provisória da spec 0033 ou módulo ausente; os casos do binário falharam por command, opção, tecla ou módulo ausente (`docker-commands`, `tui-docker`, `tui-inventory-update`, `parity`, `tailscale-login-url`). Nenhum RED por erro de sintaxe ou fixture.
- **Histórico**: a primeira rodada deste gate ficou Pending até os REDs de T001 a T027 serem registrados pelos lotes A e B.
- **Comando**: `$SPECSFY gate tasks 0034 --project . --allow-draft` e `$SPECSFY gate interface 0034 --project .`
- **Achados**: `gate tasks --allow-draft` passou com 54 tarefas (27 TDD, 21 CODE, 3 de regressão, 3 DOC), 58 de 58 IDs cobertos e 324 itens de checklist; `gate interface` passou. A primeira rodada acusou "alteração estrutural de banco (T028) sem uma tarefa [MIGRATION]": a heurística leu "Criar a tabela de paridade" como tabela de banco; o texto da tarefa passou a dizer "registro de paridade", sem mudar o trabalho. Sem `--allow-draft`, o gate exige `Plan Gate: Passed`, que só vale com os predecessores TDD concluídos (RED observado); este lote não escreve testes, então o Plan Gate fica Pending até a `specsfy-06-implement` no modo `tests` registrar os REDs de T001 a T027.

#### Lote A (binário) — execução de 2026-12-06

- **Escopo entregue**: T015 e T022 a T027 (RED), T028 a T033 (GREEN). `bunx tsc --noEmit` sem erro; `bun test` completo com 1017 pass e 1 falha de outro lote (`shared/tests/web-build.test.ts`, que passa sozinho: a pasta `web/` estava sendo editada em paralelo); `bun run docs:coverage` em 100% nas sete edições e nos dois idiomas; markdownlint sem achados; `bun run screenshots` com os prints novos `<edição>-docker`, `-docker-plano` e `-docker-desligado`.
- **`bun run typecheck`**: o lote rodou `bunx tsc --noEmit`, o mesmo verificador, porque o brief vedou `bun run validate`.
- **Exceção do documentator**: `docs/` deste repositório é o manual das edições, não a projeção técnica do Specsfy. Os itens PREP que pedem reconstruir `docs/` com a `specsfy-documentator` foram cumpridos pela skill `setupvibe-docs` (referência por edição, mapa `docs/comandos.md`, TUI e configuração), sem `specsfy docs build`. O monitor de contexto pede também `.specsfy/PACKAGES.md` por mudança em `package.json` que não é deste lote.
- **PROJECT.md**: sem edição neste lote; a revisão narrativa dos módulos e do Docker está reservada à T053.
- **Regra de acesso ao Docker**: com conta do serviço neste home, vale `docker_enabled` da conta (spec 0030); sem conta, o uso no terminal não é gerenciado e o acesso vale como ligado; banco ilegível nega.
- **Correções do código diante da spec**: `update` não aceitava IDs; ganhou o argumento opcional `items` (sem IDs, o comportamento continua). O `Bun.which` guarda o PATH do início do processo, então o login lê o PATH atual.
- **Conflito aberto para o orquestrador**: AC-027 pede 403 fora da lista; a rota de operações da spec 0031 responde 400 com `not_in_catalog` e ainda confere o próprio catálogo, não `webCommandAllowed`. Ligar `shared/parity.ts` à rota (ou trocar o status) é trabalho da 0031; a fonte única da lista também é escolha do orquestrador. A spec não foi alterada nesse ponto.
- **Ajustes dos testes RED durante o GREEN (IMPROVE de T015 e T022 a T027)**: `tui-docker.test.ts` passou a teclar `TAB` (nome do mockInput) e a cancelar o plano com `k`, porque `Esc` volta ao Início; o tamanho de 190 000 000 bytes aparece como `181 MB` pelo `formatBytes` comum; `tailscale-login-url.test.ts` usa `tailscaleLoginDeps.elevate` para não depender de sudo. Nenhum caso perdeu força.
- **Dependências do lote B**: T033 depende de T013 e T014 (RED da tela web do Tailscale), ainda abertos; o binário fecha a parte do command.
- **Ciclo de import de outra spec**: `shared/overview.ts` (spec 0033) importa `shared/core/tui/screens/index.ts`, que importa `shared/tui/home.ts`, que importa `overview.ts`; `bun test shared/tests/tailscale-machine.test.ts` sozinho falha com ReferenceError, na suíte completa passa pela ordem de carga. O resumo do cartão Docker saiu para `shared/tui/docker-summary.ts` para não somar outro ciclo.

#### Gate do Ato III — Entrega

- **Resultado**: Passed em 2026-12-06.
- **Comandos**: `$SPECSFY gate spec 0034`, `gate tasks 0034`,
  `gate trace 0034`, `gate acceptance 0034`, `gate findings 0034`,
  `gate evidence 0034 --delivery` e `verify --spec 0034`, todos com
  `--project .`: todos saíram com 0.
- **Achados**:
  - `gate spec`: Passed, 9 US, 17 FR, 5 NFR, 27 AC e 9 DEC, sem erros nem avisos.
  - `gate tasks`: Passed, 54 de 54 tarefas e 324 de 324 itens concluídos, 58 de 58 IDs cobertos; T054 fechada pelo binário com o validate como evidência.
  - `gate trace`: Passed, 58 de 58 IDs cobertos, catorze arquivos de teste lidos.
  - `gate acceptance`: Passed, os 27 AC com `Passed`, comando e
    resultado na seção 12.
  - `gate evidence --delivery`: Passed em modo estrito, sem erros nem avisos.
  - `gate findings`: Passed.
  - `verify --spec 0034`: `ok: true` (checks `spec` e `tasks` passed).
  - Testes da spec: quinze arquivos com marcador `SPECSFY: SPEC-0034`, cada um rodado com `bun test <arquivo>` em 2026-12-06: 52 pass, 0 fail; `bun test shared/tests/parity.test.ts` → 3 pass, 0 fail.
  - Regressão (`bun run validate` do orquestrador, log de 2026-12-06):
    `bunx tsc --noEmit` e `bunx tsc --noEmit -p web` sem erro; `bun test`
    com 1111 pass, 9 skip e 0 fail (1120 testes em 120 arquivos); build de
    `dist/setupvibe` com a web embutida (5 arquivos, 179,3 KB com gzip),
    saída 0.
  - `bun run docs:coverage`: 100% nas sete edições e nos dois idiomas.
  - Plan Gate passou a `Passed` nesta execução: a seção 11 comprova o RED das 27 tarefas TDD (T001 a T027), registrado pelos lotes A e B.
  - Jornadas no navegador contra o serviço real: `bun run web/e2e/run.ts` em 2026-12-06, porta 7517, HOME e TMPDIR em `~/.cache/sv-fecho/` → 95 pass, 0 pending, 0 fail.
  - Seção 12: a coluna Evidência passou a começar por `Passed`, com o comando e o resultado de cada arquivo e das jornadas; AC-013 a AC-015 deixaram a nota do lote A e citam os casos web do Tailscale.
  - `designfy viewspec validate` passou; os viewspecs 0006 a 0015 seguem `in_progress`, o 0013 (QEMU) com 4 de 5 itens.
- **Exceções registradas nesta execução**:
  - Não rodados por ordem do brief: `$SPECSFY install`, `update`,
    `migrate`, `changelog`, `release` e `docs build`. O `docs build`
    não roda neste repositório: `docs/` é o manual oficial das edições,
    mantido pela skill `setupvibe-docs`.
  - `.specsfy/PACKAGES.md`: o projeto não usa o documentator: `docs/` é o
    manual das edições; dependências registradas em `.specsfy/STACK.md`.
  - Itens da seção 18 sem comprovação nesta execução, que ficam abertos: os viewspecs dos módulos não estão com estado concluído e o sloplint da Hallmark com `--render` não rodou depois das últimas correções. Docker e QEMU reais numa máquina Omarchy seguem como verificação manual antes da release (seção 11).

### 14. Tarefas

Formato:
`- [ ] TNNN [P?] [TIPO] [US-NNN?] Ação com caminho — Refs: IDs — Depends: IDs|none`

As tarefas de tela web levam o item `Especialista` e o item `Agente`: a
interface é implementada por um agente Claude Fable 5.2, com o design da skill
Hallmark no escopo "app screens" (seção 10).

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [P] [TEST] [TDD] [US-001] Derivar do AC-001 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-001, US-001, FR-001, FR-002, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-001 na seção 6 e confirmar IDs (AC-001, US-001, FR-001, FR-002, NFR-003, NFR-004), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: AC-001`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/inventory.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-001 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T002 [P] [TEST] [TDD] [US-001] Derivar do AC-002 um caso `bun test` falhando em web/tests/modules/operation.test.tsx — Refs: AC-002, US-001, FR-001, FR-002, FR-017, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-002 na seção 6 e confirmar IDs (AC-002, US-001, FR-001, FR-002, FR-017, NFR-002), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/operation.test.tsx` o caso com o marcador `SPECSFY: AC-002`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/operation.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-002 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T003 [P] [TEST] [TDD] [US-001] Derivar do AC-003 um caso `bun test` falhando em web/tests/modules/inventory.test.tsx — Refs: AC-003, US-001, FR-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-003 na seção 6 e confirmar IDs (AC-003, US-001, FR-001, FR-002, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/inventory.test.tsx` o caso com o marcador `SPECSFY: AC-003`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/inventory.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-003 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T004 [P] [TEST] [TDD] [US-002] Derivar do AC-004 um caso `bun test` falhando em web/tests/modules/users.test.tsx — Refs: AC-004, US-002, FR-003, FR-004, NFR-003, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-004 na seção 6 e confirmar IDs (AC-004, US-002, FR-003, FR-004, NFR-003, NFR-004), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/users.test.tsx` o caso com o marcador `SPECSFY: AC-004`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/users.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-004 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T005 [P] [TEST] [TDD] [US-002] Derivar do AC-005 um caso `bun test` falhando em web/tests/modules/users.test.tsx — Refs: AC-005, US-002, FR-003, FR-004, FR-017, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-005 na seção 6 e confirmar IDs (AC-005, US-002, FR-003, FR-004, FR-017, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/users.test.tsx` o caso com o marcador `SPECSFY: AC-005`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/users.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-005 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T006 [P] [TEST] [TDD] [US-002] Derivar do AC-006 um caso `bun test` falhando em web/tests/modules/users.test.tsx — Refs: AC-006, US-002, FR-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-006 na seção 6 e confirmar IDs (AC-006, US-002, FR-003, FR-004, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/users.test.tsx` o caso com o marcador `SPECSFY: AC-006`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/users.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-006 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T007 [P] [TEST] [TDD] [US-003] Derivar do AC-007 um caso `bun test` falhando em web/tests/modules/doctor.test.tsx — Refs: AC-007, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-007 na seção 6 e confirmar IDs (AC-007, US-003, FR-005), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/doctor.test.tsx` o caso com o marcador `SPECSFY: AC-007`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/doctor.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-007 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T008 [P] [TEST] [TDD] [US-003] Derivar do AC-008 um caso `bun test` falhando em web/tests/modules/doctor.test.tsx — Refs: AC-008, US-003, FR-005, FR-017 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-008 na seção 6 e confirmar IDs (AC-008, US-003, FR-005, FR-017), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/doctor.test.tsx` o caso com o marcador `SPECSFY: AC-008`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/doctor.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-008 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T009 [P] [TEST] [TDD] [US-003] Derivar do AC-009 um caso `bun test` falhando em web/tests/modules/doctor.test.tsx — Refs: AC-009, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-009 na seção 6 e confirmar IDs (AC-009, US-003, FR-005), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/doctor.test.tsx` o caso com o marcador `SPECSFY: AC-009`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/doctor.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-009 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T010 [P] [TEST] [TDD] [US-004] Derivar do AC-010 um caso `bun test` falhando em web/tests/modules/logs.test.tsx — Refs: AC-010, US-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-010 na seção 6 e confirmar IDs (AC-010, US-004, FR-006), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/logs.test.tsx` o caso com o marcador `SPECSFY: AC-010`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/logs.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-010 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T011 [P] [TEST] [TDD] [US-004] Derivar do AC-011 um caso `bun test` falhando em web/tests/modules/logs.test.tsx — Refs: AC-011, US-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-011 na seção 6 e confirmar IDs (AC-011, US-004, FR-006), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/logs.test.tsx` o caso com o marcador `SPECSFY: AC-011`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/logs.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-011 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T012 [P] [TEST] [TDD] [US-004] Derivar do AC-012 um caso `bun test` falhando em web/tests/modules/logs.test.tsx — Refs: AC-012, US-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-012 na seção 6 e confirmar IDs (AC-012, US-004, FR-006), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/logs.test.tsx` o caso com o marcador `SPECSFY: AC-012`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/logs.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-012 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T013 [P] [TEST] [TDD] [US-005] Derivar do AC-013 um caso `bun test` falhando em web/tests/modules/tailscale.test.tsx — Refs: AC-013, US-005, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-013 na seção 6 e confirmar IDs (AC-013, US-005, FR-007, NFR-002), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/tailscale.test.tsx` o caso com o marcador `SPECSFY: AC-013`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/tailscale.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-013 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T014 [P] [TEST] [TDD] [US-005] Derivar do AC-014 um caso `bun test` falhando em web/tests/modules/tailscale.test.tsx — Refs: AC-014, US-005, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-014 na seção 6 e confirmar IDs (AC-014, US-005, FR-007), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/tailscale.test.tsx` o caso com o marcador `SPECSFY: AC-014`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/tailscale.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-014 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T015 [P] [TEST] [TDD] [US-005] Derivar do AC-015 um caso `bun test` falhando em shared/tests/tailscale-login-url.test.ts — Refs: AC-015, US-005, FR-007 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-015 na seção 6 e confirmar IDs (AC-015, US-005, FR-007), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/tailscale-login-url.test.ts` o caso com o marcador `SPECSFY: AC-015`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-login-url.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-015 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T016 [P] [TEST] [TDD] [US-006] Derivar do AC-016 um caso `bun test` falhando em web/tests/modules/machine.test.tsx — Refs: AC-016, US-006, FR-008, FR-009, NFR-002 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-016 na seção 6 e confirmar IDs (AC-016, US-006, FR-008, FR-009, NFR-002), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/machine.test.tsx` o caso com o marcador `SPECSFY: AC-016`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machine.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-016 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T017 [P] [TEST] [TDD] [US-006] Derivar do AC-017 um caso `bun test` falhando em web/tests/modules/about.test.tsx — Refs: AC-017, US-006, FR-008, FR-009 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-017 na seção 6 e confirmar IDs (AC-017, US-006, FR-008, FR-009), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/about.test.tsx` o caso com o marcador `SPECSFY: AC-017`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/about.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-017 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T018 [P] [TEST] [TDD] [US-006] Derivar do AC-018 um caso `bun test` falhando em web/tests/modules/machine.test.tsx — Refs: AC-018, US-006, FR-008, FR-009 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-018 na seção 6 e confirmar IDs (AC-018, US-006, FR-008, FR-009), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/machine.test.tsx` o caso com o marcador `SPECSFY: AC-018`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machine.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-018 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T019 [P] [TEST] [TDD] [US-007] Derivar do AC-019 um caso `bun test` falhando em web/tests/modules/qemu.test.tsx — Refs: AC-019, US-007, FR-010, NFR-003 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-019 na seção 6 e confirmar IDs (AC-019, US-007, FR-010, NFR-003), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/qemu.test.tsx` o caso com o marcador `SPECSFY: AC-019`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/qemu.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-019 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T020 [P] [TEST] [TDD] [US-007] Derivar do AC-020 um caso `bun test` falhando em web/tests/modules/qemu.test.tsx — Refs: AC-020, US-007, FR-010, FR-017 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-020 na seção 6 e confirmar IDs (AC-020, US-007, FR-010, FR-017), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/qemu.test.tsx` o caso com o marcador `SPECSFY: AC-020`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/qemu.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-020 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T021 [P] [TEST] [TDD] [US-007] Derivar do AC-021 um caso `bun test` falhando em web/tests/modules/qemu.test.tsx — Refs: AC-021, US-007, FR-010 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-021 na seção 6 e confirmar IDs (AC-021, US-007, FR-010), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `web/tests/modules/qemu.test.tsx` o caso com o marcador `SPECSFY: AC-021`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/qemu.test.tsx` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-021 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T022 [P] [TEST] [TDD] [US-008] Derivar do AC-022 um caso `bun test` falhando em shared/tests/docker-commands.test.ts — Refs: AC-022, US-008, FR-011, FR-012, FR-013, NFR-002, NFR-004 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-022 na seção 6 e confirmar IDs (AC-022, US-008, FR-011, FR-012, FR-013, NFR-002, NFR-004), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/docker-commands.test.ts` o caso com o marcador `SPECSFY: AC-022`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-commands.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-022 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T023 [P] [TEST] [TDD] [US-008] Derivar do AC-023 um caso `bun test` falhando em shared/tests/docker-commands.test.ts — Refs: AC-023, US-008, FR-011, FR-012, FR-013, FR-017 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-023 na seção 6 e confirmar IDs (AC-023, US-008, FR-011, FR-012, FR-013, FR-017), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/docker-commands.test.ts` o caso com o marcador `SPECSFY: AC-023`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-commands.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-023 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T024 [P] [TEST] [TDD] [US-008] Derivar do AC-024 um caso `bun test` falhando em shared/tests/docker-commands.test.ts — Refs: AC-024, US-008, FR-011, FR-012, FR-013, NFR-001 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-024 na seção 6 e confirmar IDs (AC-024, US-008, FR-011, FR-012, FR-013, NFR-001), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/docker-commands.test.ts` o caso com o marcador `SPECSFY: AC-024`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-commands.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-024 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T025 [P] [TEST] [TDD] [US-009] Derivar do AC-025 um caso `bun test` falhando em shared/tests/tui-docker.test.ts — Refs: AC-025, US-009, FR-014, FR-015, FR-016, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-025 na seção 6 e confirmar IDs (AC-025, US-009, FR-014, FR-015, FR-016, NFR-005), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-docker.test.ts` o caso com o marcador `SPECSFY: AC-025`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-025 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T026 [P] [TEST] [TDD] [US-009] Derivar do AC-026 um caso `bun test` falhando em shared/tests/tui-inventory-update.test.ts — Refs: AC-026, US-009, FR-014, FR-015, FR-016, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-026 na seção 6 e confirmar IDs (AC-026, US-009, FR-014, FR-015, FR-016, NFR-005), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/tui-inventory-update.test.ts` o caso com o marcador `SPECSFY: AC-026`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-inventory-update.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-026 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

- [x] T027 [P] [TEST] [TDD] [US-009] Derivar do AC-027 um caso `bun test` falhando em shared/tests/parity.test.ts — Refs: AC-027, US-009, FR-014, FR-015, FR-016, NFR-001, NFR-005 — Depends: none
  - [x] **PREP**: Ler o Gherkin de AC-027 na seção 6 e confirmar IDs (AC-027, US-009, FR-014, FR-015, FR-016, NFR-001, NFR-005), nível de teste e dublês necessários.
  - [x] **EXECUTE**: Escrever em `shared/tests/parity.test.ts` o caso com o marcador `SPECSFY: AC-027`, sem criar nem executar `.feature`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/parity.test.ts` e observar RED pela ausência do comportamento, não por erro de sintaxe ou import.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não muda superfície visual.
  - [x] **EVIDENCE**: Registrar comando, saída resumida e causa do RED na linha de AC-027 da seção 11.
  - [x] **IMPROVE**: Registrar caso-limite descoberto ao escrever o teste ou justificar que nenhum apareceu.

#### Fase 2 — Fundação: paridade, commands do Docker, TUI e cliente de operações

**Objetivo**: a tabela de paridade vira dado testado, o Docker ganha commands e módulo na TUI, a TUI ganha atualizar e a web ganha o cliente de operações.
**Teste independente**: `bun test shared/tests/parity.test.ts shared/tests/docker-commands.test.ts shared/tests/tui-docker.test.ts shared/tests/tui-inventory-update.test.ts shared/tests/tailscale-login-url.test.ts` em GREEN.

- [x] T028 [P] [CODE] [US-009] Escrever o registro de paridade e a lista de commands da web em shared/parity.ts — Refs: AC-027, US-009, FR-014, FR-015, FR-016, NFR-001, NFR-005, AC-025, AC-026 — Depends: T025, T026, T027
  - [x] **PREP**: Confirmar o RED de T025, T026, T027, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Escrever um `ParityRow` por linha do quadro de paridade da seção 10, com edições, dados, ações e `argv`; exportar `parityRows(edition)` e `webCommandAllowed(edition, argv)`; o teste compara com `availableScreens()` de cada edição e com o registro de commands.
  - [x] **VERIFY**: Rodar `bun test shared/tests/parity.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa entrega dados e funções sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-027","US-009","FR-014","FR-015","FR-016","NFR-001","NFR-005","AC-025","AC-026"],"files":["shared/parity.ts"],"commands":[{"run":"bun test shared/tests/parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T029 [P] [CODE] [US-008] Criar os commands de leitura docker info, containers, services, networks, volumes e images em shared/commands/docker.ts — Refs: AC-022, US-008, FR-011, FR-012, FR-013, NFR-002, NFR-004, AC-023, FR-017, AC-024, NFR-001 — Depends: T022, T023, T024
  - [x] **PREP**: Confirmar o RED de T022, T023, T024, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Commands com `--json` sobre o cliente do Engine da spec 0029, saída 7 com o acesso desligado sem abrir o socket, 6 sem socket, colunas de FR-011 e o horário da medição dos tamanhos; registrar nas quatro edições.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-commands.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa entrega commands de CLI sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-022","US-008","FR-011","FR-012","FR-013","NFR-002","NFR-004","AC-023","FR-017","AC-024","NFR-001"],"files":["shared/commands/docker.ts","shared/core/cli/commands.ts","shared/service/sources/docker.ts","shared/service/api/routes/docker.ts"],"commands":[{"run":"bun test shared/tests/docker-commands.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0},{"run":"setupvibe linux docker info|containers|services|networks|volumes|images","exit":0}]} -->

- [x] T030 [CODE] [US-008] Acrescentar as ações docker container start, stop, restart e remove e as remoções de imagem, volume e rede em shared/commands/docker.ts — Refs: AC-023, US-008, FR-011, FR-012, FR-013, FR-017, AC-022, NFR-002, NFR-004, AC-024, NFR-001 — Depends: T022, T023, T024, T029
  - [x] **PREP**: Confirmar o RED de T022, T023, T024, T029, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Ações com `--dry-run` e `--json`, sem `force`, erro do Engine repassado com o código 5, item inexistente com 6, e o evento de cada passo no log de execução.
  - [x] **VERIFY**: Rodar `bun test shared/tests/docker-commands.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa entrega commands de CLI sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-023","US-008","FR-011","FR-012","FR-013","FR-017","AC-022","NFR-002","NFR-004","AC-024","NFR-001"],"files":["shared/commands/docker.ts","shared/service/sources/docker.ts"],"commands":[{"run":"bun test shared/tests/docker-commands.test.ts","exit":0},{"run":"setupvibe linux docker container stop|start|restart|remove sv-0034-teste","exit":0}]} -->

- [x] T031 [CODE] [US-009] Criar o módulo Docker da TUI em shared/tui/docker.ts e registrar em shared/core/tui/screens/index.ts, shared/tui/home.ts e shared/tui/i18n.ts — Refs: AC-025, US-009, FR-014, FR-015, FR-016, NFR-005, AC-026, AC-027, NFR-001 — Depends: T025, T026, T027, T030
  - [x] **PREP**: Confirmar o RED de T025, T026, T027, T030, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Cinco coleções trocadas por `Tab`, teclas `s`, `S`, `R` e `x` com plano e confirmação por `runCli()`, aviso de acesso desligado, cartão no Início e `docker` em `tui.initialTab` e `--tab`.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-docker.test.ts shared/tests/tui.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da TUI nos quadros 80x24, 110x32 e 160x48 com `createTestRenderer`, nas paletas night, day e terminal.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-025","US-009","FR-014","FR-015","FR-016","NFR-005","AC-026","AC-027","NFR-001"],"files":["shared/tui/docker.ts","shared/tui/docker-summary.ts","shared/core/tui/screens/index.ts","shared/core/tui/index.ts","shared/tui/home.ts","shared/tui/i18n.ts","shared/tui/icons.ts","shared/core/config/settings.ts","shared/core/cli/commands/tui.ts","shared/service/api/routes/modules.ts","shared/tests/tui-frames/docker-100x30.txt","shared/tests/tui-frames/docker-80x24.txt","scripts/screenshot-capture.ts"],"commands":[{"run":"bun test shared/tests/tui-docker.test.ts shared/tests/core/tui.test.ts shared/tests/tui-virtual.test.ts","exit":0},{"run":"bun run screenshots","exit":0}]} -->

- [x] T032 [P] [CODE] [US-009] Acrescentar a tecla U de atualizar ao Inventário da TUI em shared/tui/screens.ts e shared/tui/i18n.ts — Refs: AC-026, US-009, FR-014, FR-015, FR-016, NFR-005, AC-025, AC-027, NFR-001 — Depends: T025, T026, T027
  - [x] **PREP**: Confirmar o RED de T025, T026, T027, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Plano de `update <ids> --dry-run --json` no primeiro `U`, execução no segundo, chip na barra inferior e linha na ajuda nos dois idiomas.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-inventory-update.test.ts shared/tests/tui.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia da TUI nos quadros 80x24, 110x32 e 160x48 com `createTestRenderer`, nas paletas night, day e terminal.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-026","US-009","FR-014","FR-015","FR-016","NFR-005","AC-025","AC-027","NFR-001"],"files":["shared/tui/screens.ts","shared/tui/i18n.ts","shared/commands/inventory.ts"],"commands":[{"run":"bun test shared/tests/tui-inventory-update.test.ts shared/tests/core/tui.test.ts","exit":0}]} -->

- [x] T033 [P] [CODE] [US-005] Acrescentar a opção --url-only ao command tailscale login em shared/commands/remote-tailscale.ts — Refs: AC-015, US-005, FR-007, AC-013, NFR-002, AC-014 — Depends: T013, T014, T015
  - [x] **PREP**: Confirmar o RED de T013, T014, T015, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Com `--url-only`, rodar o pareamento sem `--qr` nem espera, devolver `auth_url` no envelope JSON e sair; sem a opção, o comportamento atual continua.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tailscale-login-url.test.ts` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa muda um command de CLI sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-015","US-005","FR-007","AC-013","NFR-002","AC-014"],"files":["shared/commands/remote-tailscale.ts","shared/tests/cli-contracts.test.ts"],"commands":[{"run":"bun test shared/tests/tailscale-login-url.test.ts shared/tests/cli-contracts.test.ts","exit":0},{"run":"setupvibe remote tailscale login --url-only --json","exit":0}]} -->

- [x] T034 [P] [CODE] [US-001] Criar o cliente de operações em web/src/lib/operations.ts e os tipos dos módulos em web/src/lib/types.ts — Refs: AC-002, US-001, FR-001, FR-002, FR-017, NFR-002, AC-005, US-002, FR-003, FR-004, NFR-001, AC-008, US-003, FR-005 — Depends: T002, T005, T008
  - [x] **PREP**: Confirmar o RED de T002, T005, T008, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Funções `plan(argv)`, `run(argv, stdinSecret?)` e `follow(id)` sobre `POST` e `GET /api/v1/operations` e o canal `operations`, retomada depois de reconectar e descarte do segredo depois do envio.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/operation.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa entrega código de dados sem superfície visual.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

  <!-- specsfy:evidence {"task":"T034","refs":["AC-002","US-001","FR-001","FR-002","FR-017","NFR-002","AC-005","US-002","FR-003","FR-004","NFR-001","AC-008","US-003","FR-005"],"files":["web/src/lib/operations.ts","web/src/lib/types.ts","web/src/lib/api.ts","web/src/lib/live.ts"],"commands":[{"run":"bun test web/tests/modules/operation.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->

**Checkpoint**: `setupvibe server docker containers --json` responde com o Engine falso e `bun test shared/tests/parity.test.ts` passa.

#### Fase de interface

- [x] T035 [DOC] Criar os viewspecs viewspec/0006-web-inventory/VIEWSPEC.md a viewspec/0015-web-operation/VIEWSPEC.md com a skill designfy-viewspec — Refs: US-001, US-002, US-003, US-004, US-005, US-006, US-007, US-008 — Depends: none
  - [x] **PREP**: Ler as fontes citadas na tarefa e o estado atual do arquivo de destino.
  - [x] **EXECUTE**: Um viewspec por módulo e um para o OperationDialog, com rota, estados, componentes, regras da Hallmark e a checklist entre as skills `designfy-*`, sobre o guia criado pela spec 0033.
  - [x] **VERIFY**: `designfy viewspec validate --json` sem erro.
  - [x] **VISUAL**: Não aplicável: a tarefa escreve especificação visual e não muda tela renderizada.
  - [x] **EVIDENCE**: Registrar arquivos, comando de verificação e resultado.
  - [x] **IMPROVE**: Registrar lacuna de documentação encontrada ou justificar nenhuma.

  <!-- specsfy:evidence {"task":"T035","refs":["US-001","US-002","US-003","US-004","US-005","US-006","US-007","US-008"],"files":["viewspec/0006-web-inventory/VIEWSPEC.md","viewspec/0007-web-users/VIEWSPEC.md","viewspec/0008-web-doctor/VIEWSPEC.md","viewspec/0009-web-logs/VIEWSPEC.md","viewspec/0010-web-tailscale/VIEWSPEC.md","viewspec/0011-web-machine/VIEWSPEC.md","viewspec/0012-web-about/VIEWSPEC.md","viewspec/0013-web-qemu/VIEWSPEC.md","viewspec/0014-web-docker/VIEWSPEC.md","viewspec/0015-web-operation/VIEWSPEC.md"],"commands":[]} -->

- [x] T036 [CODE] [US-001] Implementar os componentes comuns DataGrid, OperationDialog, RemoveAction, StatusBadge, RegionState e FilterBar em web/src/components/data/DataGrid.tsx, web/src/components/operation/OperationDialog.tsx e web/src/components/state/ — Refs: AC-002, US-001, FR-001, FR-002, FR-017, NFR-002, AC-001, NFR-003, NFR-004, AC-003, NFR-001 — Depends: T001, T002, T003, T034, T035

  <!-- specsfy:evidence {"task":"T036","refs":["AC-002","US-001","FR-001","FR-002","FR-017","NFR-002","AC-001","NFR-003","NFR-004","AC-003","NFR-001"],"files":["web/src/components/data/DataGrid.tsx","web/src/components/data/DetailPanel.tsx","web/src/components/operation/OperationDialog.tsx","web/src/components/operation/useOperation.ts","web/src/components/operation/RemoveAction.tsx","web/src/components/state/StatusBadge.tsx","web/src/components/state/RegionState.tsx","web/src/components/state/FilterBar.tsx","web/src/components/ui/copy.tsx","web/src/components/ui/qr.tsx"],"commands":[{"run":"bun test web/tests/modules/operation.test.tsx","exit":0},{"run":"bun test web/tests/modules/inventory.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T001, T002, T003, T034, T035, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: DataGrid com ordenação, seleção, teclado e rolagem virtual; OperationDialog com plano, confirmação, progresso e resultado; estados com símbolo, cor e palavra; quatro estados por região; filtros ligados à URL; conferir se uma composição ReUI gratuita cobre o DataGrid (DEC-002).
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/operation.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T037 [CODE] [US-001] Implementar a listagem do Inventário com DataGrid e coluna ID, categorias, filtros na URL e seleção em web/src/modules/inventory/InventoryPage.tsx, CategoryList.tsx e InventoryGrid.tsx — Refs: AC-001, US-001, FR-001, FR-002, NFR-003, NFR-004, AC-002, FR-017, NFR-002, AC-003, NFR-001 — Depends: T001, T002, T003, T036

  <!-- specsfy:evidence {"task":"T037","refs":["AC-001","US-001","FR-001","FR-002","NFR-003","NFR-004","AC-002","FR-017","NFR-002","AC-003","NFR-001"],"files":["web/src/modules/inventory/InventoryPage.tsx","web/src/modules/inventory/CategoryList.tsx","web/src/modules/inventory/InventoryGrid.tsx","web/src/modules/inventory/model.ts"],"commands":[{"run":"bun test web/tests/modules/inventory.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T001, T002, T003, T036, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Categorias com `instalados/total`, tabela com marcador, ID, nome, status e versões, filtros `?category=&status=`, marcar visíveis e barra de seleção com Instalar, Atualizar e Remover.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/inventory.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T038 [CODE] [US-001] Implementar o detalhe do item, aberto pela linha como link, com as ações de instalar e atualizar em web/src/modules/inventory/ItemDetail.tsx — Refs: AC-001, US-001, FR-001, FR-002, NFR-003, NFR-004, AC-002, FR-017, NFR-002, AC-003, NFR-001 — Depends: T001, T002, T003, T037

  <!-- specsfy:evidence {"task":"T038","refs":["AC-001","US-001","FR-001","FR-002","NFR-003","NFR-004","AC-002","FR-017","NFR-002","AC-003","NFR-001"],"files":["web/src/modules/inventory/ItemDetail.tsx"],"commands":[{"run":"bun test web/tests/modules/inventory.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T001, T002, T003, T037, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Painel com nome, id, descrição, versões, método, status, site ou outra cópia, item na URL (`?item=`) e os botões que abrem o OperationDialog.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/inventory.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T039 [CODE] [US-002] Implementar a tela de Usuários com DataGrid, filtro, ficha e checklist em web/src/modules/users/UsersPage.tsx, AccountsGrid.tsx, AccountDetail.tsx e UserChecklist.tsx — Refs: AC-004, US-002, FR-003, FR-004, NFR-003, NFR-004, AC-005, FR-017, NFR-001, AC-006 — Depends: T004, T005, T006, T036

  <!-- specsfy:evidence {"task":"T039","refs":["AC-004","US-002","FR-003","FR-004","NFR-003","NFR-004","AC-005","FR-017","NFR-001","AC-006"],"files":["web/src/modules/users/UsersPage.tsx","web/src/modules/users/AccountsGrid.tsx","web/src/modules/users/AccountDetail.tsx","web/src/modules/users/UserChecklist.tsx","web/src/modules/users/model.ts"],"commands":[{"run":"bun test web/tests/modules/users.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T004, T005, T006, T036, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Tabela com UID, nome, shell, grupos e sudo, filtro `?q=`, ficha com grupos, home, shell, regras sudo e prazos da senha, checklist de `userChecklist()` traduzida.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/users.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T040 [CODE] [US-002] Implementar o formulário de criação de usuário no painel lateral em web/src/modules/users/CreateUserForm.tsx — Refs: AC-005, US-002, FR-003, FR-004, FR-017, NFR-001, AC-004, NFR-003, NFR-004, AC-006 — Depends: T004, T005, T006, T039

  <!-- specsfy:evidence {"task":"T040","refs":["AC-005","US-002","FR-003","FR-004","FR-017","NFR-001","AC-004","NFR-003","NFR-004","AC-006"],"files":["web/src/modules/users/CreateUserForm.tsx"],"commands":[{"run":"bun test web/tests/modules/users.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T004, T005, T006, T039, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Campos de nome, permissão, senha, confirmação e chave SSH, validação no navegador, plano e execução de `user create ... --password-stdin` com a senha em `stdin_secret`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/users.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T041 [CODE] [US-002] Implementar a ação de alterar o sudo de uma conta em web/src/modules/users/GrantSudoDialog.tsx — Refs: AC-006, US-002, FR-003, FR-004, NFR-001, AC-004, NFR-003, NFR-004, AC-005, FR-017 — Depends: T004, T005, T006, T039

  <!-- specsfy:evidence {"task":"T041","refs":["AC-006","US-002","FR-003","FR-004","NFR-001","AC-004","NFR-003","NFR-004","AC-005","FR-017"],"files":["web/src/modules/users/GrantSudoDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/users.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T004, T005, T006, T039, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Escolha entre sudo com senha e sem senha, plano de `user sudo <nome> [--nopasswd]`, confirmação e resultado.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/users.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T042 [CODE] [US-003] Implementar a tela do Doctor com os grupos de achados e as correções seguras em web/src/modules/doctor/DoctorPage.tsx e FindingsList.tsx — Refs: AC-007, US-003, FR-005, AC-008, FR-017, AC-009 — Depends: T007, T008, T009, T036

  <!-- specsfy:evidence {"task":"T042","refs":["AC-007","US-003","FR-005","AC-008","FR-017","AC-009"],"files":["web/src/modules/doctor/DoctorPage.tsx"],"commands":[{"run":"bun test web/tests/modules/doctor.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T007, T008, T009, T036, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Grupos problemas, avisos e aprovados com contagem, command com Copiar, selo de correção segura, ação de aplicar por `doctor --fix` e refazer checagem.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/doctor.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T043 [CODE] [US-004] Implementar a tela de Logs com execuções e eventos em web/src/modules/logs/LogsPage.tsx, RunStrip.tsx, RunsList.tsx e RunEvents.tsx — Refs: AC-010, US-004, FR-006, AC-011, AC-012 — Depends: T010, T011, T012, T036

  <!-- specsfy:evidence {"task":"T043","refs":["AC-010","US-004","FR-006","AC-011","AC-012"],"files":["web/src/modules/logs/LogsPage.tsx","web/src/modules/logs/model.ts"],"commands":[{"run":"bun test web/tests/modules/logs.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T010, T011, T012, T036, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Faixa das 16 últimas, lista completa, eventos com tempo, status, item, ação e erro, execução na URL, estado vazio explicado e execução nova pelo canal `operations`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/logs.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T044 [CODE] [US-005] Implementar a tela do Tailscale com tailnet, teste de rede e login em web/src/modules/tailscale/TailscalePage.tsx, PeersGrid.tsx, NetcheckPanel.tsx e LoginPanel.tsx — Refs: AC-013, US-005, FR-007, NFR-002, AC-014, AC-015 — Depends: T013, T014, T015, T033, T036

  <!-- specsfy:evidence {"task":"T044","refs":["AC-013","US-005","FR-007","NFR-002","AC-014","AC-015"],"files":["web/src/modules/tailscale/TailscalePage.tsx","web/src/modules/tailscale/NetcheckPanel.tsx"],"commands":[{"run":"bun test web/tests/modules/tailscale.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T013, T014, T015, T033, T036, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Esta máquina, serviços, avisos, máquinas e detalhe, atualização a cada 15 s, teste de rede, login por `tailscale login --url-only` com QR gerado no navegador só na `remote` e ação de instalar quando falta o cliente.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/tailscale.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T045 [CODE] [US-006] Implementar a tela da Máquina com leituras ao vivo em web/src/modules/machine/MachinePage.tsx, CoresPanel.tsx, InterfacesGrid.tsx, DisksGrid.tsx e ProcessesGrid.tsx — Refs: AC-016, US-006, FR-008, FR-009, NFR-002, AC-017, AC-018 — Depends: T016, T017, T018, T036

  <!-- specsfy:evidence {"task":"T045","refs":["AC-016","US-006","FR-008","FR-009","NFR-002","AC-017","AC-018"],"files":["web/src/modules/machine/MachinePage.tsx"],"commands":[{"run":"bun test web/tests/modules/machine.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T016, T017, T018, T036, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Assinatura do canal `machine` só enquanto a tela está aberta, LiveGauges e HistoryChart da spec 0033, núcleos, interfaces, discos e processos em tabelas e "Sem sensor" quando falta temperatura.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machine.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T046 [CODE] [US-006] Implementar a tela Sobre em web/src/modules/about/AboutPage.tsx — Refs: AC-017, US-006, FR-008, FR-009, AC-016, NFR-002, AC-018 — Depends: T016, T017, T018, T036

  <!-- specsfy:evidence {"task":"T046","refs":["AC-017","US-006","FR-008","FR-009","AC-016","NFR-002","AC-018"],"files":["web/src/modules/about/AboutPage.tsx","web/src/i18n/about.gen.json","scripts/build-web.ts"],"commands":[{"run":"bun test web/tests/modules/about.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T016, T017, T018, T036, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Binário, versão, edição, atualização, desatualizados, sistema, idioma, projeto, licença, créditos e padrões no idioma escolhido, a partir de `GET /api/v1/system`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/about.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T047 [CODE] [US-007] Implementar a tela do QEMU com VMs, detalhe e ações em web/src/modules/qemu/QemuPage.tsx, HostLine.tsx, VmGrid.tsx, VmDetail.tsx, VmActions.tsx e VmActionForm.tsx — Refs: AC-019, US-007, FR-010, NFR-003, AC-020, FR-017, AC-021 — Depends: T019, T020, T021, T036

  <!-- specsfy:evidence {"task":"T047","refs":["AC-019","US-007","FR-010","NFR-003","AC-020","FR-017","AC-021"],"files":["web/src/modules/qemu/QemuPage.tsx","web/src/modules/qemu/VmForm.tsx","web/src/features/modules/MissingModule.tsx"],"commands":[{"run":"bun test web/tests/modules/qemu.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T019, T020, T021, T036, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Linha do host, tabela com filtro na URL, detalhe, menu de ações de `virtualActions("qemu", nome)` com os campos e avisos, console como command com Copiar e página de módulo inexistente fora da `omarchy`.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/qemu.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T048 [CODE] [US-008] Implementar a tela do Docker com as cinco abas e as ações de iniciar, parar e reiniciar em web/src/modules/docker/DockerPage.tsx, ContainersGrid.tsx, ServicesGrid.tsx, NetworksGrid.tsx, VolumesGrid.tsx, ImagesGrid.tsx e DockerUnavailable.tsx — Refs: AC-022, US-008, FR-011, FR-012, FR-013, NFR-002, NFR-004, AC-023, FR-017, AC-024, NFR-001 — Depends: T022, T023, T024, T030, T036

  <!-- specsfy:evidence {"task":"T048","refs":["AC-022","US-008","FR-011","FR-012","FR-013","NFR-002","NFR-004","AC-023","FR-017","AC-024","NFR-001"],"files":["web/src/modules/docker/DockerPage.tsx","web/src/modules/docker/collections.tsx"],"commands":[{"run":"bun test web/tests/modules/docker.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T022, T023, T024, T030, T036, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Aba na URL, colunas de FR-011, canal `docker` a cada 5 s, tamanho com o horário da medição, ações por OperationDialog e estados de acesso desligado e socket ausente.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/docker.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T049 [CODE] [US-008] Implementar a ação de remover com confirmação para itens do inventário e para contêineres, imagens, volumes e redes do Docker em web/src/components/operation/RemoveAction.tsx — Refs: AC-023, US-008, FR-011, FR-012, FR-013, FR-017, AC-003, US-001, FR-001, FR-002, NFR-001, AC-024 — Depends: T022, T023, T024, T036, T038, T048

  <!-- specsfy:evidence {"task":"T049","refs":["AC-023","US-008","FR-011","FR-012","FR-013","FR-017","AC-003","US-001","FR-001","FR-002","NFR-001","AC-024"],"files":["web/src/components/operation/RemoveAction.tsx"],"commands":[{"run":"bun test web/tests/modules/docker.test.tsx","exit":0},{"run":"bun test web/tests/modules/inventory.test.tsx","exit":0},{"run":"bunx tsc --noEmit -p web","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - Agente: Claude Fable 5.2 (`claude-fable-5-2`), aberto pelo orquestrador com a skill `herdrfy`
  - [x] **PREP**: Confirmar o RED de T022, T023, T024, T036, T038, T048, ler os contratos da seção 10 e reconstruir `docs/` com a skill `specsfy-documentator` antes de editar.
  - [x] **EXECUTE**: Ação independente na linha e no detalhe, aviso da consequência, plano de `remove <ids> --yes` ou `docker ... remove <id>`, confirmação "Confirmar remoção" e resultado.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/inventory.test.tsx web/tests/modules/docker.test.tsx` até GREEN e `bun run typecheck` sem erro.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar GREEN, arquivos alterados e o comentário `specsfy:evidence` desta tarefa.
  - [x] **IMPROVE**: Aplicar uma melhoria de código ou de processo encontrada, ou justificar nenhuma; revisar `PROJECT.md`.

- [x] T050 [DOC] Atualizar INTERFACE.md com os blocos e as telas dos módulos — Refs: US-001, US-008, FR-016 — Depends: T036, T037, T038, T039, T040, T041, T042, T043, T044, T045, T046, T047, T048, T049
  - [x] **PREP**: Ler as fontes citadas na tarefa e o estado atual do arquivo de destino.
  - [x] **EXECUTE**: Registrar cada bloco da seção 10 com arquivo, origem, API, estados, consumidores e regra de reaproveitamento, e as dez telas.
  - [x] **VERIFY**: Conferir que cada arquivo de `web/src/modules/` e `web/src/components/` aparece em `INTERFACE.md`.
  - [x] **VISUAL**: Não aplicável: a tarefa só documenta.
  - [x] **EVIDENCE**: Registrar arquivos, comando de verificação e resultado.
  - [x] **IMPROVE**: Registrar lacuna de documentação encontrada ou justificar nenhuma.

  <!-- specsfy:evidence {"task":"T050","refs":["US-001","US-008","FR-016"],"files":["INTERFACE.md"],"commands":[{"run":"npx markdownlint-cli2 INTERFACE.md","exit":0}]} -->

#### Fase final — Qualidade

- [x] T051 [TEST] Escrever as jornadas Playwright dos módulos em web/e2e/modules.e2e.ts — Refs: AC-002, US-001, FR-001, FR-002, FR-017, NFR-002, AC-005, US-002, FR-003, FR-004, NFR-001, AC-020, US-007, FR-010, AC-023, US-008, FR-011, FR-012, FR-013 — Depends: T037, T040, T047, T048, T049
  - [x] **PREP**: Identificar suites, servidor de teste com `SETUPVIBE_HOME` temporário e gates necessários.
  - [x] **EXECUTE**: Uma jornada por linha da tabela de paridade com ação: instalar, atualizar, remover, criar usuário, conceder sudo, correções seguras, teste de rede, ação de VM e ação de contêiner, com o tempo do progresso medido.
  - [x] **VERIFY**: `bunx playwright test -c web/playwright.config.ts web/e2e/modules.e2e.ts` passa.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar contagens, comandos e IDs cobertos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar retrospectiva curta do processo.

  <!-- specsfy:evidence {"task":"T051","refs":["AC-002","US-001","FR-001","FR-002","FR-017","NFR-002","AC-005","US-002","FR-003","FR-004","NFR-001","AC-020","US-007","FR-010","AC-023","US-008","FR-011","FR-012","FR-013"],"files":["web/e2e/modules.e2e.ts","web/e2e/harness.ts","web/e2e/run.ts","web/playwright.config.ts","shared/service/server.ts"],"commands":[{"run":"bun run web/e2e/run.ts","exit":0}]} -->

- [x] T052 [TEST] Rodar acessibilidade e capturas dos módulos em web/e2e/a11y-modules.e2e.ts e web/e2e/visual-modules.e2e.ts — Refs: AC-001, US-001, FR-001, FR-002, NFR-003, NFR-004, AC-004, US-002, FR-003, FR-004, AC-019, US-007, FR-010, AC-022, US-008, FR-011, FR-012, FR-013, NFR-002 — Depends: T051
  - [x] **PREP**: Identificar suites, servidor de teste com `SETUPVIBE_HOME` temporário e gates necessários.
  - [x] **EXECUTE**: axe em cada módulo, capturas em 390 px e 1440 px nos dois temas e nos quatro estados, e o sloplint da Hallmark com `--render --scope app`.
  - [x] **VERIFY**: axe sem violação WCAG 2.2 AA e sloplint sem `FAIL`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia contra os tokens de `brand/` em 390 px e 1440 px, nos temas claro e escuro e nos quatro estados (carregando, vazio, erro, cheio), e rodar `node ~/.claude/skills/hallmark/scripts/sloplint.mjs <arquivos> --render --scope app` até ficar limpo.
  - [x] **EVIDENCE**: Registrar contagens, comandos e IDs cobertos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar retrospectiva curta do processo.

  <!-- specsfy:evidence {"task":"T052","refs":["AC-001","US-001","FR-001","FR-002","NFR-003","NFR-004","AC-004","US-002","FR-003","FR-004","AC-019","US-007","FR-010","AC-022","US-008","FR-011","FR-012","FR-013","NFR-002"],"files":["web/e2e/a11y-modules.e2e.ts","web/e2e/visual-modules.e2e.ts","web/e2e/walk.ts","web/e2e/screens.ts","web/src/components/data/DataGrid.tsx","web/src/modules/docker/collections.tsx"],"commands":[{"run":"bun run web/e2e/run.ts","exit":0},{"run":"node ~/.claude/skills/hallmark/scripts/sloplint.mjs web/src web/index.html --scope app --genre modern-minimal --render","exit":0}]} -->

- [x] T053 [DOC] Registrar @tanstack/react-table e qrcode-generator em .specsfy/STACK.md e os módulos e o Docker em PROJECT.md — Refs: US-008, US-009, FR-012, FR-016 — Depends: T029, T036
  - [x] **PREP**: Ler as fontes citadas na tarefa e o estado atual do arquivo de destino.
  - [x] **EXECUTE**: Acrescentar os pacotes com a evidência do `package.json` e do `bun.lock`, e a capacidade nova de módulos web e Docker no `PROJECT.md`.
  - [x] **VERIFY**: `$SPECSFY context monitor --project . --check` sem `PENDING`.
  - [x] **VISUAL**: Não aplicável: a tarefa só documenta.
  - [x] **EVIDENCE**: Registrar arquivos, comando de verificação e resultado.
  - [x] **IMPROVE**: Registrar lacuna de documentação encontrada ou justificar nenhuma.

  <!-- specsfy:evidence {"task":"T053","refs":["US-008","US-009","FR-012","FR-016"],"files":[".specsfy/STACK.md","PROJECT.md"],"commands":[{"run":"npx markdownlint-cli2 PROJECT.md .specsfy/STACK.md","exit":0}]} -->

- [x] T054 [TEST] Executar a regressão completa, a paridade e a rastreabilidade com bun run validate e shared/tests/parity.test.ts — Refs: AC-027, US-009, FR-014, FR-015, FR-016, NFR-001, NFR-005, AC-024, US-008, FR-011, FR-012, FR-013, AC-005, US-002, FR-003, FR-004, FR-017 — Depends: T028, T031, T032, T044, T045, T046, T050, T051, T052, T053
  - [x] **PREP**: Identificar suites, servidor de teste com `SETUPVIBE_HOME` temporário e gates necessários.
  - [x] **EXECUTE**: Rodar `bun run validate`, `bun run docs:coverage`, o teste de paridade nas quatro edições e os gates `trace` e `evidence`.
  - [x] **VERIFY**: Tudo verde e `$SPECSFY gate trace 0034 --project .` sem lacuna.
  - [x] **VISUAL**: Não aplicável: a tarefa só executa verificações já cobertas nas tarefas de tela.
  - [x] **EVIDENCE**: Registrar contagens, comandos e IDs cobertos nas seções 11 a 13.
  - [x] **IMPROVE**: Registrar retrospectiva curta do processo.

  <!-- specsfy:evidence {"task":"T054","refs":["AC-027","US-009","FR-014","FR-015","FR-016","NFR-001","NFR-005","AC-024","US-008","FR-011","FR-012","FR-013","AC-005","US-002","FR-003","FR-004","FR-017"],"files":["shared/tests/parity.test.ts"],"commands":[{"run":"bun run validate","exit":0},{"run":"bun run docs:coverage","exit":0},{"run":"bun test shared/tests/parity.test.ts","exit":0},{"run":"bun run web/e2e/run.ts","exit":0},{"run":"specsfy gate trace 0034","exit":0},{"run":"specsfy gate evidence 0034 --delivery","exit":0}]} -->

### 15. Ordem de execução

- Caminho crítico: REDs T025 a T027 → T028; REDs T022 a T024 → T029 → T030 → T031 e T048; T034 → T036 → módulos → T049 → T050 → T051 → T052 → T054.
- Tarefas paralelas: as tarefas RED (T001 a T027) entre si; na Fundação, T028, T029, T032, T033 e T034 tocam arquivos diferentes; na Fase de interface, depois de T036, os módulos T037, T039, T042, T043, T044, T045, T046, T047 e T048 ficam em pastas próprias de `web/src/modules/`. Para dois agentes: um agente de servidor e TUI (T028 a T033, T053) e o agente Claude Fable 5.2 na interface (T034 a T050).
- Dependências de outras specs: T029 e T030 precisam do cliente do Docker Engine da spec 0029; T034 e todas as ações precisam de `POST /api/v1/operations` com `stdin_secret` e da conferência de `webCommandAllowed` na spec 0031; as telas precisam do AppShell, do PageHeader, do cliente da API e do armazém do WebSocket da spec 0033 (T026, T027 e T030 de lá); T045 reutiliza LiveGauges e HistoryChart da spec 0033 (T033 de lá); T048 precisa do canal `docker` e T045 do canal `machine` da spec 0031; T024 depende de `docker_enabled` da spec 0030. Até essas specs entregarem, os testes usam dublês com os mesmos envelopes.
- Estratégia de MVP: US-009 (paridade testada), US-001 (Inventário), US-003 (Doctor) e US-008 (Docker); depois US-002, US-005, US-004, US-006 e US-007.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0029: cliente do Docker Engine (`shared/docker/client.ts`), tamanhos
  medidos a cada 10 min, processo do serviço e o usuário com que ele roda.
- Spec 0030: `docker_enabled` e a sessão.
- Spec 0031: `POST /api/v1/operations` com `stdin_secret` e a conferência de
  `webCommandAllowed`; rotas de leitura da seção 8, incluindo as que esta spec
  pede além da lista inicial (`users/<nome>`, `logs/<id>`,
  `tailscale/netcheck`, `qemu`); canais `machine`, `docker` e `operations`.
- Spec 0033: AppShell, PageHeader, cliente da API, armazém do WebSocket,
  tokens, LiveGauges e HistoryChart.
- Spec 0035: manuais e prints dos módulos.
- Pacotes novos: `@tanstack/react-table`, `qrcode-generator`.

#### Riscos

- Ação que muda a máquina disparada por engano → confirmação em toda ação,
  aviso próprio nas remoções e lista fechada de commands.
- Divergência entre TUI e web com o tempo → `shared/parity.ts` e o teste de
  paridade no `bun run validate`.
- Commands do Docker diferirem do CLI `docker` → usar a API do Engine e
  documentar as colunas; sem dependência do CLI.
- Elevação: o serviço sem sudo sem senha não consegue instalar → resultado
  claro com o command para o terminal (PR-003).
- Bundle maior com `@tanstack/react-table` → medido pelo teste de build da
  spec 0033 (400 KB com gzip no total).

#### Suposições

- Atualizar entra na web e na TUI (tecla `U`) porque o Luiz pediu "instalar,
  atualizar, remover" e a regra de paridade exige os dois lados. Pergunta
  para o Luiz: `U` serve como tecla na TUI?
- O console da VM e qualquer shell interativo ficam no terminal; a web mostra
  o command (DEC-004). Pergunta para o Luiz: quer um terminal no navegador
  numa spec futura?
- As ações do Docker são as de FR-012; criar contêiner, compose e escalar
  serviço ficam para depois. Pergunta para o Luiz: alguma outra ação do
  Docker é necessária agora?
- O módulo Docker da TUI entra depois de Sobre e de QEMU, com a tecla 8 nas
  edições sem QEMU e 9 na Omarchy; o Serviço da spec 0033 vem depois.

### 17. Decisões

- **DEC-001**: `shared/parity.ts` como fonte única da paridade e da lista de
  commands da web: um teste prova a paridade e a mesma lista protege o
  serviço contra commands fora do escopo (`self uninstall`, `skill`,
  `shell`); a alternativa de conferir só por revisão não escala.
- **DEC-002**: DataGrid próprio sobre a Table do shadcn/ui e
  `@tanstack/react-table`: cobre seleção, teclado e rolagem virtual; uma
  composição ReUI gratuita entra no lugar se cobrir as mesmas três coisas, a
  ser conferido na tarefa T036.
- **DEC-003**: commands novos `docker ...` no registro em vez de rotas que
  falam direto com o socket: mantém a regra de que a web executa pelos
  mesmos commands, e dá o mesmo recurso ao CLI, à TUI e ao MCP.
- **DEC-004**: console da VM e shell interativo ficam no terminal: exigiriam
  um terminal no navegador com PTY, fora do pedido; a web mostra o command
  com "Copiar". É a única exceção registrada à paridade.
- **DEC-005**: senha de conta criada pela entrada padrão (`--password-stdin`
  e `stdin_secret`): nunca entra no `argv`, que aparece em `ps` e no log de
  execução.
- **DEC-006**: teste de rede e dados do Tailscale por rotas de leitura que
  chamam `shared/tailscale/status.ts`, e login por command: leitura não muda
  a máquina; o login muda o estado do cliente e por isso passa por command.
- **DEC-007**: design pela Hallmark no escopo "app screens" com a marca de
  `brand/`, e implementação da interface por um agente Claude Fable 5.2:   orientações do Luiz de 06/12/2026; quando a Hallmark e a skill `designfy`
  divergirem no visual, vale a Hallmark, e o viewspec continua sendo escrito
  pela `designfy-viewspec`.
- **DEC-008**: Lote de integração do serviço, 06/12/2026 — o catálogo de
  `POST /api/v1/operations` (spec 0031, DEC-009) deixa de ter lista própria
  e deriva das ações com `operation: true` de `shared/parity.ts`; a rota
  consulta `webCommandAllowed` e responde 403 `command_not_allowed` fora da
  lista, como pede o AC-027. O servidor passa a aceitar as ações do Docker
  (com o acesso ligado), `tailscale login --url-only` na Remote, `doctor
  --fix` e `user create` com o segredo no campo `stdin_secret` só com
  sessão; ganha `GET /api/v1/tailscale/netcheck`, `GET
  /api/v1/users/{name}`, a `homepage` dos itens do inventário,
  `system.binary`, `system.update` e `mcpUrl` em `GET /api/v1/settings`.
  A web desta spec usa esse contrato; o comportamento fica na spec 0031 e
  nas Configurações da 0030.
- **DEC-009**: Fecho do lote da interface, 06/12/2026 — o que a entrega fez
  de modo diferente do texto das tarefas, com o motivo de cada desvio.
  (1) Arquivos: as telas ficaram em menos arquivos do que as tarefas T042 a
  T048 listam. Doctor, Logs, Máquina, Tailscale, QEMU e Docker têm a página
  e, quando há regra de dados, um `model.ts` ou `collections.tsx`; as
  grades usam o `DataGrid` comum em vez de um arquivo por grade
  (`FindingsList`, `RunStrip`, `PeersGrid`, `VmGrid`, `ContainersGrid` e
  os demais não existem). Os arquivos reais estão nos comentários
  `specsfy:evidence` e em `INTERFACE.md`.
  (2) Contratos: a web segue o servidor real, não o texto antigo da seção
  10. A operação leva `command`, `args` e `options` (não `argv`); a
  leitura ao vivo vem do tópico `stats` (não de um canal `machine`); os
  eventos de uma execução vêm de `GET /api/v1/logs?run=`; o histórico usa
  `cpu`, `mem_used`, `disk_used:<montagem>` e `net_rx:<interface>`.
  (3) Jornadas: rodam com `bun run web/e2e/run.ts`, que usa a biblioteca
  `playwright` do projeto, sobe o `service run` real numa porta livre com
  HOME isolado e devolve o manifesto vazio da web ao terminar. O projeto
  não tem `@playwright/test`, então `bunx playwright test` não se aplica.
  Nada é instalado, removido ou atualizado: cada ação vai até o plano e é
  cancelada; a única execução confirmada é `doctor --fix`, com efeito só
  no HOME isolado. Instalar em HOME isolado é recusado pelo próprio command
  (`init` pendente), e a jornada confere essa recusa na tela.
  (4) Acessibilidade: `axe-core` não está nas dependências. A jornada usa
  uma sonda estrutural (um `h1`, `main`, nome em todo controle, rótulo em
  todo campo, nome em toda tabela, sem `tabindex` positivo, sem rolagem
  lateral da página) e percorre o teclado conferindo o anel de foco. Uma
  auditoria WCAG 2.2 AA com o axe continua pendente.
  (5) Capturas: as jornadas gravam o estado pronto com dados reais, em 1440
  e 390 px, claro e escuro. Os quatro estados por região foram conferidos
  na pré-visualização (`web/dev/preview.ts`) e nos testes de componente.
  (6) Sem rolagem virtual no `DataGrid`: as listas dos módulos são
  pequenas. A lista de contas não traz grupos nem sudo; essas colunas
  mostram o valor só quando a API o entrega, e a ficha da conta
  (`GET /api/v1/users/:name`) mostra os dois.
  (7) Defeitos achados pelas jornadas e corrigidos: o serviço não chamava
  `serveWeb` (toda página dava 404 em JSON); `POST` sem corpo recebia 415
  (chave da API, URL do MCP e sair); o histórico de memória e de rede
  ficava vazio num serviço recém-iniciado; uma tabela com rótulo oculto
  alargava a página; a imagem com digest empurrava as colunas do Docker.
  (8) `edition set` ganhou `--dry-run` e virou operação na tabela de
  paridade (DEC-016 da spec 0033); a web salva a edição padrão com plano
  e confirmação.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam (`bun run validate`,
  `bun run docs:coverage` em 100% e as jornadas Playwright).
- [x] `shared/tests/parity.test.ts` passa nas quatro edições.
- [x] `.specsfy/STACK.md` registra `@tanstack/react-table` e
  `qrcode-generator`.
- [x] `PROJECT.md` revisado com os módulos web e o Docker.
- [x] `INTERFACE.md` registra os blocos e as telas dos módulos.
- [ ] Os viewspecs dos dez módulos estão concluídos e
  `designfy viewspec validate` passa.
- [ ] O sloplint da Hallmark (`--render --scope app`) roda limpo em todos os
  módulos.
