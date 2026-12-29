# Especificação integrada: Máquinas por SSH: ações do dia a dia

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0119 |
| Slug | 0119-maquinas-ssh-acoes |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-29T11:15:39.327Z |
| Effort rationale | Ações que mudam o sistema das máquinas sobre o contrato da 0118: comando em várias com prazo e saída limpa, atualização com sudo remoto, reinício com nomes digitados e proteção do quórum do Swarm, remote init remoto sem chave por argumento, inventário do Ansible com diferença, registro com retenção e migration nova, páginas e teclas novas, manuais de quatro edições. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (ações do módulo Máquinas na web e na TUI: terminal, comando, atualizar pacotes, reiniciar, instalar o SetupVibe remote, gerar o inventário do Ansible e o histórico de ações) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

O pedido do Luiz de 29/12/2026 ("Também quero que ele seja um gestor do
SSH. [...] Então, a gente faz uma gestão completa.") foi dividido em duas
specs por valor (DEC-001 da spec 0118). A 0118 entrega a lista das
máquinas, as chaves, a conexão segura, o estado, o sudo remoto e o
Tailscale. Falta o que a pessoa faz todo dia numa máquina: abrir um
terminal, rodar um comando em várias, atualizar os pacotes, reiniciar,
instalar o SetupVibe remote e levar as máquinas escolhidas para um
inventário do Ansible. Hoje ela faz isso abrindo um `ssh` por máquina ou
escrevendo o inventário à mão. A captura está em
`specs/inbox/processed/2026-12-29-060054-maquinas-ssh.md`.

#### Resultado desejado

Do módulo Máquinas, a pessoa abre o terminal SSH de uma máquina pela CLI ou
pela TUI, roda um comando em uma ou várias pela CLI ou pela TUI, atualiza
os pacotes, reinicia com o nome digitado, instala o SetupVibe remote pelo
`remote init` existente e gera o inventário do Ansible a partir de uma
seleção. Cada ação tem plano, confirmação, andamento por máquina e
registro, e usa a conexão segura e o sudo remoto da 0118.

#### Métricas de sucesso

- `machines update --tag prod --yes` em três máquinas falsas, uma que
  falha, termina com duas atualizadas, uma com erro e o registro das três.
- Zero reinícios de todos os managers do Swarm num mesmo pedido e zero
  reinícios sem o nome digitado nos testes.
- Zero comandos livres aceitos pela API e pelo MCP.
- Zero ocorrências de senha do sudo, senha de conta ou chave em argv,
  ambiente, banco, registro, resposta da API ou resultado do MCP nos testes.
- `bun run validate` e `bun run docs:coverage` passam com os commands
  novos.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Contrato da spec 0118 → `resolveTarget` devolve o argv do `ssh`
  com `StrictHostKeyChecking=yes` e recusa identidade desconhecida ou
  trocada; `sudoMode` devolve `root`, `nopasswd`, `password` ou `none`;
  `runOnMachines` roda um conjunto limitado com prazo e progresso por
  máquina. Esta spec usa os três sem repetir.
- **R-002**: `remote init` em `shared/commands/remote-init.ts` → roda na
  própria máquina, em Debian ou Ubuntu, com `--user`, `--ssh-key`,
  `--password-stdin` ou `--nopasswd`, `--yes` e `--non-interactive`, recusa
  arquivo de respostas com `password`, `secret`, `token` ou `authkey` no
  nome, e lê a chave do Tailscale de `--tailscale-authkey` ou
  `TAILSCALE_AUTHKEY`. O `install.sh` da branch `v2` instala o binário
  conferindo o `SHA256SUMS` da release e repassa os argumentos que sobram
  ao binário instalado.
- **R-003**: Inventário do Ansible → `addHost(host, values, groups)` em
  `shared/ansible/inventory-edit.ts` monta a edição e `planEdit` e
  `applyEdit` mostram a diferença e gravam, com o mesmo cuidado de
  arquivos da spec 0109.
- **R-004**: Swarm → `SwarmNodeSummary` em `shared/docker/nodes.ts` traz
  `role`, `leader` e `reachability`, e o vínculo da 0118 liga a máquina ao
  nó.
- **R-005**: TUI → a tela entrega o terminal a outro programa com
  `renderer.suspend()` e o retoma depois, qualquer que seja o fim
  (`shared/tui/accounts.ts`, `shared/tui/proxmox-console.ts`).
- **R-006**: Registro → o histórico de operações da API (spec 0031) guarda
  o pedido da web e do MCP; a CLI e a TUI não têm um histórico por máquina.
  O registro desta spec é uma tabela nova, sem saída completa e sem segredo.
- **R-007** [critical] O `ssh` sai com o código do comando remoto ou com 255 quando a conexão falha, o que separa falha de conexão de falha do comando — Verdict: verified — Confidence: high — Evidence: research/ssh-acoes-2026-12-29.md#openssh-exit — Budget: 1/5
- **R-008** [critical] O `install.sh` da v2 baixa o binário da release, confere o `SHA256SUMS` e repassa ao binário os argumentos depois de `sh -s --` — Verdict: verified — Confidence: high — Evidence: research/ssh-acoes-2026-12-29.md#install-sh — Budget: 1/5

#### Fontes e contexto consultados

- `specs/inbox/processed/2026-12-29-060054-maquinas-ssh.md`, o brief
  `estado/briefs/setupvibe-2026-12-29-ta1-opus-spec-maquinas-ssh.md` do Hub
  e a spec `draft/0118-maquinas-ssh`.
- Specs `completed/0017-remote-edition`, `completed/0109-ansible-projetos-segredos`,
  `completed/0110-ansible-execucao`, `completed/0114-swarm-recursos` e
  `completed/0111-web-enderecos-sem-query`.
- Código: `shared/commands/remote-init.ts`, `install.sh`,
  `shared/ansible/inventory-edit.ts`, `shared/docker/nodes.ts`,
  `shared/tui/{accounts,proxmox-console}.ts`, `shared/exec/sudo-secret.ts`,
  `shared/service/api/operations/catalog.ts` e `shared/parity.ts`.

#### Documentação consultada

- Manual local `ssh(1)` do OpenSSH 10.0p2, seção EXIT STATUS, lido em
  29/12/2026.
- `install.sh` da branch `v2` do SetupVibe, lido em 29/12/2026.

#### Artefatos de pesquisa armazenados

- `research/ssh-acoes-2026-12-29.md`: os trechos que sustentam R-007 e
  R-008. Nenhuma máquina remota foi acessada.

#### Dúvidas respondidas

- **Q**: Por que uma spec separada? → **A**: DEC-001 da spec 0118: as ações
  mudam o sistema das máquinas e pedem guardas próprias (nome digitado,
  managers do Swarm, comando livre fora da web e do MCP).
- **Q**: O `remote init` leva a chave do Tailscale? → **A**: não. A
  máquina entra na rede pela instalação da 0118 antes ou depois; o
  `remote init` remoto roda sem chave do Tailscale, e assim nenhuma chave
  passa por argumento ou variável no servidor (DEC-005).
- **Q**: Quais edições e sistemas? → **A**: as mesmas da 0118 (`remote`,
  `server`, `linux` e `omarchy`); atualizar pacotes e `remote init` só em
  Debian e Ubuntu (DEC-006).

#### Dúvidas abertas

Nenhuma que impeça a definição. As escolhas que sobraram estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Terminal SSH interativo de uma máquina pela CLI e pela TUI, com o `ssh`
  do sistema e a conexão segura da 0118.
- Comando em uma ou várias máquinas pela CLI e pela TUI, com plano,
  confirmação, prazo e saída limpa por máquina.
- Atualizar os pacotes em Debian e Ubuntu, com o sudo da 0118 e o aviso de
  reinício pedido.
- Reiniciar com o nome digitado, recusando todos os managers do Swarm de
  uma vez e esta máquina, e esperando a volta quando pedido.
- Instalar o SetupVibe remote pelo `install.sh` e pelo `remote init`
  existentes.
- Gerar ou completar o inventário de um projeto Ansible a partir das
  máquinas escolhidas.
- Registro de cada ação por máquina e andamento por máquina.
- CLI, API, MCP, web com mockup e Storybook, e TUI nas quatro edições, com
  os manuais em português e inglês.

#### Fora de escopo

- Terminal no navegador e comando livre pela web e pelo MCP (motivos na
  seção 3 da spec 0118).
- Reiniciar e `remote init` pelo MCP: reiniciar derruba serviços e
  `remote init` cria contas e instala programas; ficam com a pessoa.
- Gerar o inventário pelo MCP: grava arquivos de um projeto que pode estar
  no Git da pessoa.
- Atualizar pacotes no Arch e no Omarchy remotos: atualização parcial no
  Arch pode deixar o sistema sem dar partida, e o caminho seguro depende de
  cada máquina.
- Atualizar ou reiniciar esta máquina pelo módulo: ela tem os commands
  próprios (`update`, `upgrade`) e reiniciar a si mesma derruba o serviço
  que mostra o resultado.
- Agendamento de ações: pede um executor em segundo plano que o SetupVibe
  não tem.
- Mudar firewall, portas, `sshd_config` ou o SSH público.

#### Atores

- **Operador**: quem administra as máquinas a partir da principal, pela
  CLI, pela TUI, pela web ou por um agente no MCP.
- **Agente no MCP**: lê o histórico e atualiza pacotes com plano e
  `confirm`.
- **Máquina gerenciada**: as da 0118, com a identidade confirmada.
- **Spec 0118**: entrega a lista, a conexão segura, o sudo remoto e o
  conjunto limitado.

### 4. Princípios e restrições do projeto

- **PR-001**: paridade CLI, API, MCP, TUI e web; as exceções, com motivo,
  estão em DEC-008 e DEC-009.
- **PR-002**: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- **PR-003**: ação que muda estado tem plano, confirmação, andamento por
  máquina, resultado e registro.
- **PR-004**: nenhum segredo (senha do sudo, senha de conta, chave)
  passa por argumento, ambiente, banco, corpo de operação, plano, registro,
  resposta da API ou contexto de um agente.
- **PR-005**: os testes usam o executor de SSH, o transporte e o relógio
  falsos da 0118; nenhum teste conecta a uma máquina.
- **PR-006**: código, mensagens da CLI e identificadores em inglês; textos
  da TUI e da web pelos arquivos de i18n, em português simples, "container"
  sem tradução, sem "senha" e "password" nos textos da web.
- **PR-007**: na web, cada estado tem página e caminho próprios, sem `?`
  nem parâmetro no endereço.
- **PR-008**: nada desta spec desliga a verificação de host, fecha porta,
  muda firewall ou desliga o SSH público.

### 5. Histórias de usuário

#### US-001 — Abrir o terminal de uma máquina (P1)

Como operador, quero abrir o terminal SSH de uma máquina da lista com um
command ou uma tecla, com a identidade conferida, para não redigitar
endereço, usuário, porta e chave.

**Por que P1**: é a ação mais usada.
**Teste independente**: `machines ssh web-1` montar o argv do `ssh` de
`resolveTarget` com `-t` e entregar o terminal, e recusar a máquina com a
identidade desconhecida.
**Requisitos**: FR-001, FR-011, FR-012, NFR-001, NFR-003, NFR-005, NFR-007

#### US-002 — Rodar um comando em uma ou várias (P1)

Como operador, quero rodar o mesmo comando em várias máquinas, ver o plano
antes e a saída de cada uma depois, para não abrir um terminal por máquina.

**Por que P1**: é o que substitui o laço de `ssh` feito à mão.
**Teste independente**: `machines run --tag web --yes -- uptime` com o
executor falso rodar nas máquinas da etiqueta, no máximo oito juntas, e
mostrar a saída limpa de cada uma.
**Requisitos**: FR-002, FR-003, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003, NFR-004, NFR-005

#### US-003 — Atualizar os pacotes (P1)

Como operador, quero atualizar os pacotes das máquinas com o plano de
quantas atualizações cada uma tem e o aviso de reinício, para manter os
servidores em dia.

**Por que P1**: é a manutenção de rotina.
**Teste independente**: `machines update web-1 --yes` mandar o script de
atualização pelo stdin com `sudo -n` e devolver as atualizações aplicadas e
se o sistema pede reinício.
**Requisitos**: FR-003, NFR-001, NFR-003, NFR-005

#### US-004 — Reiniciar com segurança (P1)

Como operador, quero reiniciar uma ou várias máquinas digitando o nome de
cada uma, sem nunca derrubar todos os managers do Swarm de uma vez.

**Por que P1**: um reinício errado tira o cluster do ar.
**Teste independente**: `machines reboot m1 m2 m3 --confirm-name m1,m2,m3`
recusar quando os três são todos os managers do Swarm.
**Requisitos**: FR-004, FR-008, NFR-002, NFR-003, NFR-004

#### US-005 — Instalar o SetupVibe remote (P2)

Como operador, quero instalar o SetupVibe remote numa máquina Debian ou
Ubuntu pelo `remote init` existente, sem levar senha nem chave por
argumento.

**Por que P2**: prepara um servidor novo, mas não é diário.
**Teste independente**: `machines remote-init web-1 --user dev --ssh-key
~/.ssh/id_ed25519.pub --nopasswd --yes` mandar o `install.sh` e o
`remote init` pelo stdin, com a chave pública no corpo do script.
**Requisitos**: FR-005, NFR-001, NFR-003, NFR-005

#### US-006 — Gerar o inventário do Ansible (P2)

Como operador, quero levar as máquinas escolhidas para o inventário de um
projeto Ansible, com a diferença antes de gravar, para não escrever o
inventário à mão.

**Por que P2**: une a lista ao Ansible que já existe.
**Teste independente**: `machines ansible-inventory --project infra
--environment prod --group web web-1 web-2` mostrar a diferença com os dois
hosts e gravar só com `--yes`.
**Requisitos**: FR-006, NFR-001, NFR-003, NFR-005

#### US-007 — Registro e andamento (P1)

Como operador, quero ver o que cada ação fez em cada máquina, enquanto
roda e depois, para saber onde algo falhou.

**Por que P1**: sem registro, uma ação em várias máquinas é uma caixa
preta.
**Teste independente**: depois de `machines update`, `machines runs
--machine web-1 --json` trazer a ação, a origem, o início, o fim, o código
e o resumo, sem segredo.
**Requisitos**: FR-007, FR-008, NFR-001, NFR-002, NFR-004

#### US-008 — Ter tudo em todas as superfícies (P1)

Como operador, quero estas ações na API, no MCP, na web e na TUI, dentro
dos limites de cada uma, com os manuais em dia.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: a ação `update` em `machines_action`, as páginas de
ação na web, as teclas na TUI e o teste de paridade passando.
**Requisitos**: FR-001, FR-007, FR-009, FR-010, FR-011, FR-012, FR-013, NFR-001, NFR-003, NFR-006, NFR-007

### 6. Cenários BDD de aceite

#### AC-001 — Terminal pela CLI

**Cobre**: US-001, FR-001, NFR-003

```gherkin
@US-001 @FR-001 @NFR-003 @AC-001
Feature: Terminal SSH

  Scenario: abrir
    When o operador roda "machines ssh web-1" num terminal
    Then o SetupVibe roda o "ssh" do sistema com o argv de "resolveTarget", com "-t", e entrega o terminal até o "ssh" sair

  Scenario: código de saída
    Then o command sai com o código do "ssh", e 255 vira a mensagem de conexão com o motivo de "reasonHint"

  Scenario: senha do servidor
    Given a máquina só entra com senha
    Then o "ssh" pede a senha ele mesmo e o SetupVibe não a lê
```

#### AC-002 — Terminal recusado sem identidade confirmada

**Cobre**: US-001, FR-001, NFR-005

```gherkin
@US-001 @FR-001 @NFR-005 @AC-002
Feature: Terminal recusado

  Scenario: identidade desconhecida
    Given a máquina nunca foi confirmada
    Then "machines ssh web-1" sai com 2 e aponta "machines trust web-1"

  Scenario: identidade trocada
    Then a recusa traz o motivo "identity-changed" e a explicação da spec 0118

  Scenario: fora de terminal
    Given stdin não é um terminal
    Then o command sai com 2 e mostra o command para rodar num terminal
```

#### AC-003 — Terminal fora da web e do MCP

**Cobre**: US-001, FR-001, FR-011, NFR-007

```gherkin
@US-001 @FR-001 @FR-011 @NFR-007 @AC-003
Feature: Terminal nas outras superfícies

  Scenario: web
    Then "/machines/web-1/terminal" mostra o command "setupvibe <edição> machines ssh web-1" com Copiar e o motivo de não haver terminal no navegador

  Scenario: API
    Then "machines ssh" é recusado no catálogo de operações com a indicação da CLI

  Scenario: MCP
    Then o MCP não tem ação de terminal e a leitura da máquina traz o mesmo command
```

#### AC-004 — Comando em várias com plano

**Cobre**: US-002, FR-002, FR-008, NFR-003

```gherkin
@US-002 @FR-002 @FR-008 @NFR-003 @AC-004
Feature: Comando em lote

  Scenario: plano
    When o operador roda "machines run web-1 web-2 -- df -h" sem "--yes"
    Then a saída mostra as máquinas, o comando exato, o usuário de cada uma e se usa sudo, e pede confirmação

  Scenario: confirmado
    When o operador passa "--yes"
    Then o comando vai pelo stdin de "sh -s" em cada máquina, no máximo oito juntas, com "BatchMode=yes"

  Scenario: sudo
    When o operador passa "--sudo"
    Then o comando roda com o modo de sudo de cada máquina (spec 0118), e as máquinas com senha só rodam num terminal
```

#### AC-005 — Saída limpa e limitada

**Cobre**: US-002, FR-002, NFR-001, NFR-005

```gherkin
@US-002 @FR-002 @NFR-001 @NFR-005 @AC-005
Feature: Saída por máquina

  Scenario: limpeza
    Then a saída de cada máquina sai sem sequências de controle e com os segredos mascarados

  Scenario: tamanho
    Then cada máquina mostra até 64 KiB de saída e diz quantos bytes foram cortados

  Scenario: JSON
    When o operador passa "--json"
    Then cada máquina traz o código, a duração, a saída e o erro limpos e separados
```

#### AC-006 — Prazo e falha isolada

**Cobre**: US-002, FR-002, FR-008, NFR-002, NFR-004

```gherkin
@US-002 @FR-002 @FR-008 @NFR-002 @NFR-004 @AC-006
Feature: Prazo

  Scenario: prazo padrão
    Then cada máquina tem 60 s por padrão e "--timeout" aceita de 5 s a 1 h

  Scenario: estourou
    Given uma máquina que não termina no relógio falso
    Then ela sai "timeout", a sessão é fechada e as outras seguem

  Scenario: código
    Then o command sai com 0 quando todas deram 0 e com 10 quando alguma falhou
```

#### AC-007 — Comando livre fora da web, da API e do MCP

**Cobre**: US-002, FR-002, FR-009, FR-010

```gherkin
@US-002 @FR-002 @FR-009 @FR-010 @AC-007
Feature: Sem comando livre fora do terminal

  Scenario: API
    Then "machines run" é recusado no catálogo de operações, com qualquer argumento

  Scenario: MCP
    Then o MCP não tem ação de comando e "machines_action" recusa uma ação desconhecida

  Scenario: web
    Then a web mostra o command da CLI com Copiar e não tem campo de comando
```

#### AC-008 — Plano de atualização

**Cobre**: US-003, FR-003, NFR-003

```gherkin
@US-003 @FR-003 @NFR-003 @AC-008
Feature: Atualizar pacotes

  Scenario: plano
    When o operador roda "machines update --tag prod" sem "--yes"
    Then o plano mostra para cada máquina o sistema, as atualizações pendentes do último estado (spec 0118) e o sudo, e pede confirmação

  Scenario: script
    Then a atualização roda "apt-get update" e "apt-get -y upgrade" com "DEBIAN_FRONTEND=noninteractive", "Dpkg::Options::=--force-confold" e "DPkg::Lock::Timeout=600", pelo stdin, sem "dist-upgrade" nem remoção de pacotes

  Scenario: esta máquina
    Given um alvo com o mesmo endereço desta máquina
    Then a máquina é recusada com "setupvibe <edição> update" como caminho
```

#### AC-009 — Atualizar com sudo

**Cobre**: US-003, FR-003, NFR-001

```gherkin
@US-003 @FR-003 @NFR-001 @AC-009
Feature: sudo da atualização

  Scenario: sem senha
    Then a atualização usa root ou "sudo -n", conforme "sudoMode"

  Scenario: com senha num terminal
    Then a senha do sudo vem do campo oculto da spec 0118 e não aparece em argv, ambiente, registro nem resultado

  Scenario: com senha fora do terminal
    Then a máquina é recusada com o command da CLI e as outras seguem
```

#### AC-010 — Sistema sem suporte e reinício pedido

**Cobre**: US-003, FR-003, NFR-005

```gherkin
@US-003 @FR-003 @NFR-005 @AC-010
Feature: Resultado da atualização

  Scenario: Arch
    Given a máquina informa "ID=arch"
    Then ela é recusada com o motivo e o caminho de atualizar pelo terminal

  Scenario: reinício pedido
    Given "/var/run/reboot-required" existe depois da atualização
    Then o resultado diz "pede reinício" e aponta "machines reboot"

  Scenario: apt ocupado
    Given o lock do apt não sai em 600 s
    Then a máquina sai com "apt ocupado" e nada mais roda nela
```

#### AC-011 — Reiniciar com o nome

**Cobre**: US-004, FR-004, NFR-003

```gherkin
@US-004 @FR-004 @NFR-003 @AC-011
Feature: Reiniciar

  Scenario: nome digitado
    When o operador roda "machines reboot web-1" sem "--confirm-name web-1"
    Then o command sai com 2 e nada é enviado

  Scenario: várias
    Then várias máquinas pedem "--confirm-name" com todos os nomes, na mesma ordem ou não, e um nome faltando recusa o pedido inteiro

  Scenario: esta máquina
    Then um alvo que é esta máquina é recusado sempre
```

#### AC-012 — Managers do Swarm

**Cobre**: US-004, FR-004, NFR-003

```gherkin
@US-004 @FR-004 @NFR-003 @AC-012
Feature: Proteção do Swarm

  Scenario: todos os managers
    Given os alvos são todos os managers do Swarm, pelos vínculos e pela lista de nós
    Then o pedido é recusado com o motivo e a sugestão de reiniciar um por vez

  Scenario: quórum
    Given reiniciar os alvos deixaria menos da metade dos managers alcançáveis
    Then o pedido também é recusado

  Scenario: sem leitura do Swarm
    Given esta máquina não é manager e não lê os nós
    Then os alvos com vínculo de manager são tratados como managers e um só por pedido é aceito
```

#### AC-013 — Esperar a volta

**Cobre**: US-004, FR-004, FR-008, NFR-002, NFR-004

```gherkin
@US-004 @FR-004 @FR-008 @NFR-002 @NFR-004 @AC-013
Feature: Volta da máquina

  Scenario: esperar
    When o operador passa "--wait"
    Then o command espera a máquina responder de novo, com a mesma identidade, até 10 minutos no relógio falso

  Scenario: não voltou
    Then a máquina que não volta no prazo sai "não voltou" com o último motivo

  Scenario: sem esperar
    Then sem "--wait" o resultado é "reinício pedido" assim que o comando é aceito
```

#### AC-014 — remote init numa máquina

**Cobre**: US-005, FR-005, NFR-003

```gherkin
@US-005 @FR-005 @NFR-003 @AC-014
Feature: SetupVibe remote

  Scenario: plano
    When o operador roda "machines remote-init web-1 --user dev --ssh-key ~/.ssh/id_ed25519.pub --nopasswd" sem "--yes"
    Then o plano mostra o sistema, o sudo, o usuário de trabalho, a chave pública e os passos do "remote init"

  Scenario: execução
    When o operador passa "--yes"
    Then o script pelo stdin baixa o "install.sh" da branch "v2" e roda "sh -s -- remote init --user dev --ssh-key <arquivo> --nopasswd --yes --non-interactive" com a chave pública num arquivo temporário 0600 do servidor

  Scenario: resultado
    Then o resultado traz o "data" do "remote init" remoto, limpo, e grava o registro
```

#### AC-015 — Conta nova e senha da conta

**Cobre**: US-005, FR-005, NFR-001

```gherkin
@US-005 @FR-005 @NFR-001 @AC-015
Feature: Senha da conta

  Scenario: conta só com chave
    Then "--nopasswd" com "--ssh-key" cria a conta sem senha e com sudo sem senha, como no "remote init"

  Scenario: senha num terminal
    When o operador passa "--password-stdin" na CLI num terminal
    Then a senha da conta é lida num campo oculto e vai só no stdin do "remote init" remoto, depois da senha do sudo quando houver

  Scenario: web e TUI
    Then a web oferece só "--nopasswd" ou adotar uma conta existente, e a TUI usa o campo oculto
```

#### AC-016 — remote init recusado

**Cobre**: US-005, FR-005, NFR-005

```gherkin
@US-005 @FR-005 @NFR-005 @AC-016
Feature: Recusas do remote init

  Scenario: sistema
    Given a máquina não é Debian nem Ubuntu
    Then o plano recusa com o motivo

  Scenario: sem chave do Tailscale
    Then o command não tem opção de chave do Tailscale e aponta "machines tailscale install" no fim

  Scenario: já instalado
    Given "setupvibe --version" remoto responde
    Then o plano diz a versão e pede "--reinstall" para seguir
```

#### AC-017 — Plano do inventário

**Cobre**: US-006, FR-006, NFR-003

```gherkin
@US-006 @FR-006 @NFR-003 @AC-017
Feature: Inventário do Ansible

  Scenario: diferença
    When o operador roda "machines ansible-inventory --project infra --environment prod --group web web-1 web-2"
    Then a saída mostra a diferença do arquivo de inventário com os dois hosts, "ansible_host", "ansible_user" e "ansible_port", e nada é gravado

  Scenario: gravar
    When o operador passa "--yes"
    Then a gravação usa "planEdit" e "applyEdit" da spec 0109 e grava o vínculo do host em cada máquina

  Scenario: grupo novo
    Given o grupo "web" não existe
    Then o plano mostra o grupo novo e pede "--create-group"
```

#### AC-018 — Inventário sem segredo

**Cobre**: US-006, FR-006, NFR-001

```gherkin
@US-006 @FR-006 @NFR-001 @AC-018
Feature: Sem segredo no inventário

  Scenario: chave
    Then o inventário recebe "ansible_ssh_private_key_file" com o caminho da chave só com "--with-key-path", e nunca o conteúdo

  Scenario: senha
    Then nenhuma variável de senha ou de sudo é escrita

  Scenario: verificação de host
    Then nenhuma variável que desliga a verificação de host é escrita
```

#### AC-019 — Inventário com nome repetido

**Cobre**: US-006, FR-006, NFR-005

```gherkin
@US-006 @FR-006 @NFR-005 @AC-019
Feature: Conflitos

  Scenario: host existente
    Given "web-1" já existe no inventário com outro endereço
    Then o plano mostra o conflito e não muda o host sem "--update-existing"

  Scenario: mesmo endereço
    Given o inventário tem um host com outro nome e o mesmo endereço e porta
    Then o plano mostra o aviso e liga a máquina a esse host em vez de criar outro

  Scenario: arquivo do projeto
    Given o inventário é dinâmico ou só leitura
    Then o command recusa com o motivo
```

#### AC-020 — Registro de cada ação

**Cobre**: US-007, FR-007, NFR-001

```gherkin
@US-007 @FR-007 @NFR-001 @AC-020
Feature: Registro

  Scenario: linha por máquina
    Then cada ação grava em "machine_runs" a máquina, a ação, a origem (cli, tui, web ou mcp), o início, o fim, o código, o estado e um resumo limpo de até 4 KiB

  Scenario: sem segredo
    Then o registro não guarda a saída completa, a senha, a chave nem o comando com valores marcados como segredo

  Scenario: leitura
    When o operador roda "machines runs --machine web-1 --json"
    Then a saída traz as linhas da máquina, da mais nova para a mais antiga
```

#### AC-021 — Retenção do registro

**Cobre**: US-007, FR-007, NFR-004

```gherkin
@US-007 @FR-007 @NFR-004 @AC-021
Feature: Retenção

  Scenario: prazo
    Then linhas com mais de 90 dias são apagadas na próxima gravação

  Scenario: limite
    Then o registro guarda no máximo 5.000 linhas e apaga as mais antigas

  Scenario: máquina removida
    Then remover a máquina apaga as linhas dela junto
```

#### AC-022 — Andamento por máquina e cancelar

**Cobre**: US-007, FR-008, NFR-002, NFR-004

```gherkin
@US-007 @FR-008 @NFR-002 @NFR-004 @AC-022
Feature: Andamento

  Scenario: estados
    Then cada máquina passa por "na fila", "rodando" e termina em "ok", "falhou", "timeout", "recusada" ou "pulada", na CLI, na TUI, na web e no MCP

  Scenario: cancelar
    When o operador interrompe com Ctrl+C ou pelo botão Cancelar
    Then as máquinas na fila saem "canceladas", as que rodam recebem o fim da sessão e o registro grava as duas

  Scenario: isolamento
    Then a falha de uma máquina não para as outras, provado no executor falso
```

#### AC-023 — API: leituras e operações

**Cobre**: US-008, FR-007, FR-009, NFR-001

```gherkin
@US-008 @FR-007 @FR-009 @NFR-001 @AC-023
Feature: API

  Scenario: histórico
    Then "GET /api/v1/machines/runs" e "/api/v1/machines/:name/runs" devolvem o mesmo JSON de "machines runs --json"

  Scenario: operações
    Then "POST /api/v1/operations" aceita "machines update", "machines reboot", "machines remote-init" e "machines ansible-inventory" com plano e confirmação

  Scenario: sem segredo
    Then nenhuma resposta traz senha, chave ou saída completa
```

#### AC-024 — API: recusas

**Cobre**: US-008, FR-009, NFR-003

```gherkin
@US-008 @FR-009 @NFR-003 @AC-024
Feature: Recusas da API

  Scenario: commands
    Then "machines ssh" e "machines run" são recusados no catálogo

  Scenario: opções
    Then "--password-stdin" e "--sudo-stdin" são recusados em qualquer command de "machines"

  Scenario: reiniciar
    Then "machines reboot" pela API exige "--confirm-name" com todos os nomes e segue a proteção do Swarm
```

#### AC-025 — MCP atualiza com confirm

**Cobre**: US-008, FR-010, NFR-006

```gherkin
@US-008 @FR-010 @NFR-006 @AC-025
Feature: MCP

  Scenario: plano
    Then "machines_action" com "action: update" devolve o plano por padrão

  Scenario: confirmado
    Then com "confirm: true" a atualização roda e o resultado traz cada máquina

  Scenario: histórico
    Then a tool "machines" lê o histórico com "view: runs" e um filtro de tempo
```

#### AC-026 — MCP: o que não existe

**Cobre**: US-008, FR-010, NFR-003

```gherkin
@US-008 @FR-010 @NFR-003 @AC-026
Feature: Limites do MCP

  Scenario: ações ausentes
    Then o MCP não tem terminal, comando, reiniciar, "remote init" nem inventário

  Scenario: paridade
    Then o teste de paridade lista essas ausências como exceções de DEC-008

  Scenario: sudo com senha
    Then a atualização pelo MCP recusa as máquinas que pedem a senha do sudo, com o command da CLI
```

#### AC-027 — Web: ações

**Cobre**: US-008, FR-011, NFR-007

```gherkin
@US-008 @FR-011 @NFR-007 @AC-027
Feature: Web

  Scenario: atualizar
    Then "/machines/update" atualiza as máquinas marcadas com o plano e o andamento por máquina, e "/machines/web-1/update" atualiza uma

  Scenario: reiniciar
    Then "/machines/web-1/reboot" pede o nome digitado e "/machines/reboot" pede todos os nomes, com a recusa do Swarm explicada

  Scenario: remote init e inventário
    Then "/machines/web-1/remote-init" e "/machines/ansible-inventory" têm formulário, plano e resultado
```

#### AC-028 — Web: histórico e endereços

**Cobre**: US-008, FR-007, FR-011, NFR-007

```gherkin
@US-008 @FR-007 @FR-011 @NFR-007 @AC-028
Feature: Histórico na web

  Scenario: histórico
    Then "/machines/runs" mostra a tabela das ações com a coluna ID e "/machines/web-1/runs" as da máquina

  Scenario: sem consulta
    Then nenhuma rota nova tem "?" nem parâmetro de consulta

  Scenario: palavras
    Then os textos novos não têm "senha" nem "password"
```

#### AC-029 — TUI: ações

**Cobre**: US-008, FR-012, NFR-006

```gherkin
@US-008 @FR-012 @NFR-006 @AC-029
Feature: TUI

  Scenario: teclas
    Then na Lista "s" abre o terminal, "x" roda um comando, "U" atualiza, "B" reinicia, "I" instala o SetupVibe remote, "G" gera o inventário e "h" abre o histórico

  Scenario: plano e andamento
    Then cada ação mostra o plano, a mesma tecla confirma e o andamento aparece por máquina

  Scenario: reiniciar
    Then reiniciar abre o formulário com o nome de cada máquina digitado
```

#### AC-030 — TUI: terminal e senha

**Cobre**: US-008, FR-001, FR-012, NFR-001

```gherkin
@US-008 @FR-001 @FR-012 @NFR-001 @AC-030
Feature: Terminal na TUI

  Scenario: suspender
    Then "s" suspende a tela, entrega o terminal ao "ssh" e retoma a tela qualquer que seja o fim

  Scenario: comando
    Then "x" abre o campo do comando, mostra o plano e a saída por máquina num painel com rolagem

  Scenario: senhas
    Then a senha do sudo e a senha da conta do "remote init" usam campos ocultos e saem da memória ao fim da ação
```

#### AC-031 — Manuais

**Cobre**: US-008, FR-013, NFR-006

```gherkin
@US-008 @FR-013 @NFR-006 @AC-031
Feature: Manuais

  Scenario: commands
    Then os manuais das quatro edições, em português e inglês, descrevem os commands, as opções, as tools, as rotas, as telas, as teclas e os códigos de saída novos

  Scenario: conceito
    Then "docs/conceitos/maquinas.md" e "docs/en/concepts/machines.md" ganham a seção das ações, com a proteção do Swarm e o motivo de não haver comando livre na web

  Scenario: exemplos
    Then cada command tem um exemplo com "--dry-run" ou sem "--yes"
```

#### AC-032 — Edições e cobertura

**Cobre**: US-008, FR-012, FR-013, NFR-006

```gherkin
@US-008 @FR-012 @FR-013 @NFR-006 @AC-032
Feature: Edições

  Scenario: quatro edições
    Then os commands novos existem só em "remote", "server", "linux" e "omarchy"

  Scenario: cobertura
    Then "bun run docs:coverage" fica em 100%

  Scenario: teclas
    Then as teclas novas não colidem com as da spec 0118 nem com as globais
```

#### AC-033 — Testes sem rede

**Cobre**: US-002, FR-002, FR-003, NFR-002

```gherkin
@US-002 @FR-002 @FR-003 @NFR-002 @AC-033
Feature: Isolamento dos testes

  Scenario: executor
    Then todos os testes usam o executor de SSH falso da spec 0118 e "Bun.spawn" real falha se for chamado

  Scenario: relógio
    Then os prazos de 60 s, 600 s e 10 minutos são provados no relógio falso

  Scenario: banco
    Then o registro usa um banco temporário por teste
```

#### AC-034 — Ajuda embutida

**Cobre**: US-008, FR-013, NFR-006

```gherkin
@US-008 @FR-013 @NFR-006 @AC-034
Feature: Ajuda

  Scenario: skill
    Then "setupvibe server --skill" traz os commands novos em português e inglês

  Scenario: help
    Then cada command novo tem descrição, exemplos e códigos de saída no "--help"

  Scenario: OpenAPI
    Then as rotas novas aparecem no OpenAPI do serviço
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `machines ssh <nome> [-- comando]` deve rodar o `ssh` do sistema com o argv de `resolveTarget` e `-t`, entregar o terminal da CLI ou da TUI e sair com o código dele; recusa identidade desconhecida ou trocada e fora de terminal.
- **FR-002**: `machines run <nomes|--tag|--all> [--sudo] [--timeout] -- <comando>` deve mostrar o plano, rodar com `--yes` pelo stdin de `sh -s`, no máximo oito juntas, com prazo de 60 s por padrão (5 s a 1 h), e mostrar a saída limpa de cada máquina até 64 KiB; só na CLI e na TUI.
- **FR-003**: `machines update <nomes|--tag|--all>` deve atualizar os pacotes de Debian e Ubuntu com `apt-get update` e `apt-get -y upgrade` não interativos, com o lock de 600 s e o sudo da spec 0118, recusar outros sistemas e esta máquina, e dizer quantas atualizações entraram e se o sistema pede reinício.
- **FR-004**: `machines reboot <nomes>` deve exigir `--confirm-name` com todos os nomes, recusar esta máquina, recusar todos os managers do Swarm ou a perda de quórum num pedido, reiniciar com o sudo da 0118 e, com `--wait`, esperar a volta com a mesma identidade por até 10 minutos.
- **FR-005**: `machines remote-init <nome> --user <login> (--ssh-key <arquivo> --nopasswd | --password-stdin | --yes)` deve, em Debian e Ubuntu, mandar pelo stdin o script que baixa o `install.sh` da branch `v2` e roda `remote init` com as opções, sem chave do Tailscale, com a chave pública num arquivo temporário 0600 e a senha da conta só no stdin.
- **FR-006**: `machines ansible-inventory --project <p> --environment <e> [--group <g>] <nomes>` deve montar com `addHost` a diferença do inventário com `ansible_host`, `ansible_user` e `ansible_port`, gravar com `--yes` por `applyEdit`, tratar host existente e grupo novo com opções próprias, nunca escrever segredo nem desligar a verificação de host, e gravar o vínculo.
- **FR-007**: A migration `0012_machine_runs` deve criar o registro das ações por máquina, sem saída completa e sem segredo, com 90 dias e 5.000 linhas de retenção, lido por `machines runs [--machine]`.
- **FR-008**: Toda ação em várias máquinas deve usar `runOnMachines` da spec 0118, com os estados por máquina, o cancelamento que fecha as sessões e a falha isolada.
- **FR-009**: A API deve ler o histórico em `GET /api/v1/machines/runs` e `/api/v1/machines/:name/runs`, aceitar `update`, `reboot`, `remote-init` e `ansible-inventory` em `POST /api/v1/operations`, recusar `machines ssh`, `machines run`, `--password-stdin` e `--sudo-stdin` no catálogo e descrever tudo no OpenAPI.
- **FR-010**: O MCP deve ganhar em `machines_action` a ação `update`, com plano por padrão e `confirm: true`, e em `machines` a leitura do histórico; não ganha terminal, comando, reiniciar, `remote init` nem inventário.
- **FR-011**: A web deve ter as páginas de terminal (command com Copiar), atualizar uma e várias, reiniciar uma e várias, `remote init`, inventário e histórico geral e por máquina, cada uma com caminho próprio, mockup e Storybook.
- **FR-012**: A TUI deve ter as ações de terminal, comando, atualizar, reiniciar, `remote init`, inventário e histórico na tela Máquinas, com plano, confirmação, andamento por máquina e resultado.
- **FR-013**: Os manuais das quatro edições em português e inglês, `docs/comandos.md`, `docs/user/12-servico-web-api-e-mcp.md` e as páginas de conceito da spec 0118 devem documentar os commands, opções, tools, rotas, telas, teclas e códigos de saída novos.

#### Não funcionais

- **NFR-001**: senha do sudo, senha de conta e chave nunca aparecem em argv, ambiente do processo, banco, corpo de operação, plano, histórico, resposta da API, tela da web, tela da TUI nem resultado do MCP. **Verificação**: varredura dos valores marcados nos testes de AC-005, AC-009, AC-015, AC-018, AC-020, AC-023 e AC-030.
- **NFR-002**: nenhum teste conecta a uma máquina: executor de SSH, relógio e banco falsos ou temporários. **Verificação**: AC-006, AC-013, AC-022 e AC-033.
- **NFR-003**: nada tira uma máquina ou o cluster do ar sem querer: reiniciar pede o nome, recusa esta máquina e todos os managers do Swarm; atualizar não remove pacotes; nada mexe em porta, firewall, `sshd_config` ou verificação de host. **Verificação**: AC-001, AC-004, AC-008, AC-011, AC-012, AC-014, AC-017, AC-024 e AC-026.
- **NFR-004**: no máximo oito máquinas por ação ao mesmo tempo, prazo por máquina, cancelamento e falha isolada; o registro tem retenção. **Verificação**: AC-006, AC-013, AC-021 e AC-022.
- **NFR-005**: todo erro tem causa e próximo passo, com os motivos da spec 0118 e `timeout`, `apt-busy`, `not-back`, `swarm-quorum` e `unsupported-system`. **Verificação**: AC-002, AC-005, AC-010, AC-016 e AC-019.
- **NFR-006**: paridade com as exceções de DEC-008 e DEC-009 e manuais com cobertura de 100%. **Verificação**: `shared/tests/machines-actions-mcp.test.ts` e `bun run docs:coverage`.
- **NFR-007**: a web nova não usa `?` nem parâmetro de consulta, e os textos não usam "senha" nem "password". **Verificação**: `web/tests/modules/machines-actions.test.tsx`.

#### Erros e casos-limite

- `machines run` sem `--` antes do comando → recusa com o formato, para que
  uma opção do comando não seja lida como do SetupVibe.
- Comando vazio ou acima de 8 KiB → recusa antes de conectar.
- Saída binária → os bytes que não são texto viram `�` e a saída diz que
  foi cortada.
- Máquina que reinicia no meio de `machines run` → sai com 255 e o motivo de
  conexão; o registro marca "conexão perdida".
- `machines reboot --wait` e a identidade volta diferente → a máquina sai
  "identity-changed" e a lista mostra o aviso da 0118.
- `apt-get upgrade` pede resposta de configuração → `--force-confold` mantém
  o arquivo atual; um prompt que mesmo assim apareça falha pelo prazo.
- `remote init` remoto pede uma resposta → `--non-interactive` faz sair com o
  código de uso, e o resultado mostra a mensagem limpa.
- `install.sh` não baixa (sem saída para a internet) → a máquina sai com o
  motivo e o passo.
- Inventário com a mesma máquina em dois ambientes → permitido; cada
  vínculo guarda o ambiente.
- Registro com o banco travado por outra gravação → espera 5 s, como o
  `busy_timeout` do `service.db`, e a ação segue mesmo que o registro falhe,
  avisando no resultado.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Não se aplica: um subagente por lote, com revisão do orquestrador.

#### Contexto existente

- Conexão segura, sudo remoto e conjunto limitado da spec 0118
  (`resolveTarget`, `sudoMode`, `runOnMachines`) e o executor falso dela.
- `remote init` e `install.sh` existentes.
- Edição do inventário da spec 0109 (`addHost`, `planEdit`, `applyEdit`).
- Lista de nós do Swarm da spec 0114.

#### Arquitetura e módulos

- `shared/machines/actions.ts`: o terminal, o comando, a atualização, o
  reinício com a proteção do Swarm, o `remote init` remoto e o inventário.
- `shared/machines/runs.ts`: gravação, leitura e retenção do registro.
- `shared/commands/machines-actions.ts`: os commands novos, montados no
  command `machines` da spec 0118.

#### Migrations

- `migrations/service/0012_machine_runs.ts`: tabela `machine_runs` (`id` PK,
  `machine` FK com `ON DELETE CASCADE`, `action`, `origin` em
  `cli|tui|web|mcp`, `started_at`, `finished_at`, `code`, `state`,
  `summary`), índice em `machine, started_at`. A tarefa `[MIGRATION]` aplica
  no banco de teste e registra a consulta de estado; `.specsfy/DATABASE.md`
  é atualizado.

#### Models

Sem ORM. Tipos `MachineRun` e `ActionPlan` em `shared/machines/runs.ts` e
`actions.ts`.

#### Controllers e casos de uso

Rotas do histórico em `shared/service/api/routes/machines.ts` (da spec 0118);
as ações em `POST /api/v1/operations` pelo catálogo.

#### Views e experiência

Web: `MachineTerminalPage`, `MachinesUpdatePage`, `MachineUpdatePage`,
`MachinesRebootPage`, `MachineRebootPage`, `MachineRemoteInitPage`,
`MachinesAnsibleInventoryPage`, `MachinesRunsView` e `MachineRunsPage` em
`web/src/modules/machines/`. TUI: `shared/tui/machines-actions.ts`, ligado
em `shared/tui/machines.ts`.

#### Queries e repositórios

`shared/machines/runs.ts` lê e grava pelo `openServiceDb`.

#### Jobs e processamento assíncrono

Não há fila. As ações rodam dentro do command; pela web, a operação segue o
andamento do registro de operações (spec 0031).

#### Estrutura de arquivos

```text
migrations/service/{0012_machine_runs,index}.ts
shared/machines/{actions,runs}.ts
shared/commands/{machines,machines-actions}.ts
shared/service/api/routes/machines.ts
shared/service/api/{operations/catalog,openapi}.ts
shared/mcp/machines.ts, shared/parity.ts
shared/tui/{machines,machines-actions,i18n}.ts
shared/tests/machines-{actions,update,reboot,remote-init,inventory,runs,actions-api,actions-mcp,actions-docs}.test.ts
shared/tests/tui-machines-actions.test.ts, shared/tests/tui-frames/machines-actions-*.txt
web/src/modules/machines/*.tsx, web/src/components/machines/*.stories.tsx
web/tests/modules/machines-actions.test.tsx
mockup/data/machines.ts, mockup/routes.json
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Registro de ação | `id` | máquina, ação, origem, início, fim, código, estado, resumo limpo de até 4 KiB; sem saída completa e sem segredo | pertence a uma máquina; apaga junto |
| Plano de ação | em memória | alvos, comando ou passos, sudo por máquina, recusas com motivo | vira registros ao rodar |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Ação por máquina | na fila | vaga no conjunto | rodando | no máximo oito rodando |
| Ação por máquina | rodando | fim com 0 | ok | registro gravado |
| Ação por máquina | rodando | fim diferente de 0 ou 255 | falhou | as outras seguem |
| Ação por máquina | rodando | prazo | timeout | sessão fechada |
| Ação por máquina | na fila | cancelar | cancelada | nada enviado |
| Máquina | ligada | reboot aceito | reinício pedido | nome digitado e Swarm protegido |

#### Migração e retenção

A migration `0012_machine_runs` cria a tabela sem tocar nas outras. Linhas
com mais de 90 dias e as acima de 5.000 saem na gravação seguinte.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Páginas de ação e histórico no módulo
  Máquinas da web; ações e histórico na tela Máquinas da TUI.

#### Stack e convenções de interface

- As mesmas da spec 0118: React 19, Tailwind 4, `wouter`, componentes de
  `web/src/components` e os da 0118 (`MachinePlan`, `MachinesTable`); TUI
  pelo `TUI.md` do Hub.
- As telas da 0118 são preservadas; esta spec só acrescenta ações, páginas
  e a visão Histórico.

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/machines/runs` | visão Histórico: ações de todas as máquinas, com a coluna ID |
| `/machines/update` | atualizar as máquinas marcadas, com plano e andamento |
| `/machines/reboot` | reiniciar as marcadas, com todos os nomes digitados |
| `/machines/ansible-inventory` | escolher projeto, ambiente e grupo, ver a diferença e gravar |
| `/machines/:name/terminal` | command da CLI com Copiar e o motivo |
| `/machines/:name/update` | atualizar uma máquina |
| `/machines/:name/reboot` | reiniciar uma máquina com o nome digitado |
| `/machines/:name/remote-init` | formulário, plano e resultado do `remote init` |
| `/machines/:name/runs` | histórico da máquina |
| Tela Máquinas (TUI) | as mesmas ações, o painel de saída e o histórico |

#### Fluxo de informação e navegação

- `/machines` → marcar → Atualizar → `/machines/update` → plano →
  Confirmar → andamento → resultado → Histórico. Breadcrumb: Máquinas ›
  Atualizar.
- `/machines/<nome>` → Reiniciar → `/machines/<nome>/reboot` → nome →
  Confirmar → resultado. Breadcrumb: Máquinas › nome da máquina › Reiniciar.
- `/machines` → marcar → Levar ao Ansible → `/machines/ansible-inventory`
  → projeto e ambiente → diferença → Gravar.
- `/machines/<nome>` → Instalar o SetupVibe → `/machines/<nome>/remote-init`
  → formulário → plano → Confirmar → resultado.
- TUI: tecla da ação → formulário quando há → plano → mesma tecla confirma
  → andamento → resultado; `h` abre o histórico.

#### Menus e navegação principal

- **Menu**: filhos do item Máquinas — **Rótulo**: Histórico —
  **Destino**: `/machines/runs`, depois de Lista e Chaves.
- **Menu**: cabeçalho da visão Lista — **Rótulo**: Atualizar, Reiniciar e
  Levar ao Ansible — **Destino**: `/machines/update`, `/machines/reboot` e
  `/machines/ansible-inventory`, ativos com máquinas marcadas.
- **Menu**: ações da página da máquina — **Rótulo**: Terminal, Atualizar,
  Reiniciar, Instalar o SetupVibe e Histórico — **Destino**: as páginas
  `/machines/:name/*`.
- **Menu**: tela Máquinas da TUI — **Rótulo**: as teclas de DEC-010 —
  **Destino**: as ações.

#### Formulários e ações

- Atualizar (páginas): plano por máquina com sistema, atualizações
  pendentes e sudo; Confirmar; andamento; resultado com "pede reinício".
- Reiniciar (páginas): um campo de nome por máquina, com o nome esperado no
  rótulo; o aviso do Swarm; Reiniciar liberado só com todos os nomes certos;
  caixa "esperar a volta".
- `remote init` (página): usuário de trabalho, chave pública (das chaves
  locais), escolha entre conta nova só com chave ou adotar a conta
  existente; plano; Confirmar; resultado.
- Inventário (página): projeto, ambiente e grupo (listas dos existentes),
  opção de grupo novo e de atualizar host existente; a diferença num bloco;
  Gravar.
- Terminal (página): o command com Copiar e o motivo.

#### Composição e disposição

As páginas seguem as da spec 0118: `PageHeader` do grupo Máquinas, coluna
de até 40 rem para os formulários, `MachinePlan` para o plano e o andamento,
e a visão Histórico em largura total com `DataGrid`. Em 390 px a tabela vira
cartões.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Ações em várias | `MachinePlan` | plano e andamento | `web/src/components/machines/MachinePlan.tsx` | `Card`, `Progress` | spec 0118 | reuso |
| Reiniciar | `TypedNamesField` | um nome digitado por máquina | `web/src/components/machines/TypedNamesField.tsx` | `Field`, `Input` | `web/src/components/ui` | novo, com story |
| Histórico | `MachineRunsTable` | ações por máquina | `web/src/components/machines/MachineRunsTable.tsx` | `DataGrid`, `StatusBadge` | próprio | novo, com story |
| Inventário | `InventoryDiff` | diferença do inventário | `web/src/components/machines/InventoryDiff.tsx` | `Copy`, `Alert` | `web/src/components/ui` | novo, com story |
| Terminal | `CliCommandCard` | command com Copiar | `web/src/components/tailscale/CliCommandCard.tsx` | `Card`, `Copy` | spec 0117 | reuso |

#### Estados e acessibilidade

- Carregando, vazio (sem ações no histórico, sem máquinas marcadas), plano,
  plano recusado (nome que não bate, Swarm, esta máquina, sistema sem
  suporte, sudo pelo terminal), executando por máquina, cancelado, erro por
  máquina e resultado.
- O andamento por máquina usa uma região viva educada; o campo de nome
  digitado diz o nome esperado no rótulo; a linha do histórico é link por
  mouse e teclado.
- O Breadcrumb mostra Máquinas, a máquina quando houver e a página atual,
  com `aria-current="page"`.

#### Contrato CRUD

- **Operações**: listar, consultar
- As telas usam o mesmo `PageHeader` reutilizável do módulo Máquinas.
- **listar**: DataGrid em largura total com a coluna ID na visão Histórico — Tarefa: T044
- **consultar**: a linha do histórico é link por mouse e teclado e abre o histórico da máquina — Tarefa: T044

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-009 e FR-010. As leituras devolvem o mesmo JSON dos commands
com `--json`; as ações passam pelo catálogo de operações.

#### APIs externas utilizadas

- OpenSSH desta máquina (`ssh` com `-t` para o terminal, `sh -s` remoto para
  o resto), pelo `resolveTarget` da spec 0118.
- `install.sh` da branch `v2` em `RAW_BASE` de `shared/repo.ts`, baixado no
  servidor remoto.
- `apt-get` remoto em Debian e Ubuntu.

#### Documentação das APIs consultadas

Manual e arquivo da seção 2, resumidos em `research/ssh-acoes-2026-12-29.md`.

#### Eventos e outros contratos

- Usa `resolveTarget`, `sudoMode` e `runOnMachines` da spec 0118 sem mudar
  a assinatura; se precisar, a mudança volta à 0118 pela skill
  `specsfy-update-spec`.
- Nenhum evento novo.

### 11. Estratégia TDD

- **Unidade**: planos, script de atualização, proteção do Swarm, script do
  `remote init`, diferença do inventário e registro, com o marcador
  `SPECSFY: AC-NNN` em cada caso.
- **Integração/contrato**: commands com o executor, o relógio e o banco
  falsos ou temporários; rotas da API com o roteador real; tools do MCP pelo
  registro real.
- **BDD/aceite**: o Gherkin da seção 6 orienta os casos; nenhum `.feature`.
- **Runner TDD**: `bun test` em `shared/tests/` e `web/tests/`.
- **E2E**: não aplicável; nada fala com máquina real.
- **Verificação manual**: nenhuma ação real pelo orquestrador sem ordem do
  Luiz; T048 roda só os testes e a validação.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-002, FR-002, FR-008, NFR-003, AC-004 | AC-004 na seção 6 | caso em `shared/tests/machines-actions.test.ts` com `SPECSFY: AC-004` | `estado/briefs/setupvibe-2026-12-29-mb1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-004, FR-004, NFR-003, AC-012 | AC-012 na seção 6 | caso em `shared/tests/machines-reboot.test.ts` com `SPECSFY: AC-012` | `estado/briefs/setupvibe-2026-12-29-mb1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-007, FR-007, NFR-001, AC-020 | AC-020 na seção 6 | caso em `shared/tests/machines-runs.test.ts` com `SPECSFY: AC-020` | `estado/briefs/setupvibe-2026-12-29-mb1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |

Cada lote registra no relatório o RED e o GREEN de todos os cenários dele.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003, AC-030 | Unidade | `shared/tests/machines-actions.test.ts`, `shared/tests/machines-actions-api.test.ts`, `shared/tests/tui-machines-actions.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-002 | AC-004, AC-005, AC-006, AC-007, AC-033 | Unidade | `shared/tests/machines-actions.test.ts`, `shared/tests/machines-actions-api.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-003 | AC-008, AC-009, AC-010, AC-033 | Unidade | `shared/tests/machines-update.test.ts`, `shared/tests/machines-actions.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-004 | AC-011, AC-012, AC-013 | Unidade | `shared/tests/machines-reboot.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-005 | AC-014, AC-015, AC-016 | Unidade | `shared/tests/machines-remote-init.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-006 | AC-017, AC-018, AC-019 | Unidade | `shared/tests/machines-inventory.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-007 | AC-020, AC-021, AC-023, AC-028 | Unidade | `shared/tests/machines-runs.test.ts`, `shared/tests/machines-actions-api.test.ts`, `web/tests/modules/machines-actions.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-008 | AC-004, AC-006, AC-013, AC-022 | Unidade | `shared/tests/machines-actions.test.ts`, `shared/tests/machines-reboot.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-009 | AC-007, AC-023, AC-024 | Integração | `shared/tests/machines-actions-api.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-010 | AC-007, AC-025, AC-026 | Integração | `shared/tests/machines-actions-api.test.ts`, `shared/tests/machines-actions-mcp.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-011 | AC-003, AC-027, AC-028 | Integração | `shared/tests/machines-actions-api.test.ts`, `web/tests/modules/machines-actions.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-012 | AC-029, AC-030, AC-032 | Unidade | `shared/tests/tui-machines-actions.test.ts`, `shared/tests/machines-actions-api.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-013 | AC-031, AC-032, AC-034 | Documentação | `shared/tests/machines-actions-docs.test.ts`, `shared/tests/machines-actions-api.test.ts` e `bun run docs:coverage` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-001 | AC-005, AC-009, AC-015, AC-018, AC-020, AC-023, AC-030 | Unidade | `shared/tests/machines-actions.test.ts`, `shared/tests/machines-update.test.ts`, `shared/tests/machines-remote-init.test.ts`, `shared/tests/machines-inventory.test.ts`, `shared/tests/machines-runs.test.ts`, `shared/tests/machines-actions-api.test.ts`, `shared/tests/tui-machines-actions.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-002 | AC-006, AC-013, AC-022, AC-033 | Unidade | `shared/tests/machines-actions.test.ts`, `shared/tests/machines-reboot.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-003 | AC-001, AC-004, AC-008, AC-011, AC-012, AC-014, AC-017, AC-024, AC-026 | Unidade | `shared/tests/machines-actions.test.ts`, `shared/tests/machines-update.test.ts`, `shared/tests/machines-reboot.test.ts`, `shared/tests/machines-remote-init.test.ts`, `shared/tests/machines-inventory.test.ts`, `shared/tests/machines-actions-api.test.ts`, `shared/tests/machines-actions-mcp.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-004 | AC-006, AC-013, AC-021, AC-022 | Unidade | `shared/tests/machines-actions.test.ts`, `shared/tests/machines-reboot.test.ts`, `shared/tests/machines-runs.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-005 | AC-002, AC-005, AC-010, AC-016, AC-019 | Unidade | `shared/tests/machines-actions.test.ts`, `shared/tests/machines-update.test.ts`, `shared/tests/machines-remote-init.test.ts`, `shared/tests/machines-inventory.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-006 | AC-025, AC-029, AC-031, AC-032, AC-034 | Integração | `shared/tests/machines-actions-mcp.test.ts`, `shared/tests/tui-machines-actions.test.ts`, `shared/tests/machines-actions-docs.test.ts`, `shared/tests/machines-actions-api.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-007 | AC-003, AC-027, AC-028 | Integração | `shared/tests/machines-actions-api.test.ts`, `web/tests/modules/machines-actions.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/machines-actions.test.ts shared/tests/machines-actions-api.test.ts shared/tests/machines-update.test.ts shared/tests/machines-reboot.test.ts shared/tests/machines-remote-init.test.ts shared/tests/machines-inventory.test.ts shared/tests/machines-runs.test.ts shared/tests/machines-actions-mcp.test.ts web/tests/modules/machines-actions.test.tsx shared/tests/tui-machines-actions.test.ts shared/tests/machines-actions-docs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy gate spec 0119 --project setupvibe` e `specsfy gate trace 0119 --project setupvibe`
- **Achados**: Pending.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy gate tasks 0119 --project setupvibe`
- **Achados**: Pending.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy gate acceptance 0119 --project setupvibe` e `specsfy gate evidence 0119 --project setupvibe`
- **Achados**: Pending.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (terminal pela CLI) em `shared/tests/machines-actions.test.ts`, com o marcador `SPECSFY: AC-001` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-001, FR-001, NFR-003, AC-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (terminal recusado sem identidade confirmada) em `shared/tests/machines-actions.test.ts`, com o marcador `SPECSFY: AC-002` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-001, FR-001, NFR-005, AC-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (terminal fora da web e do MCP) em `shared/tests/machines-actions-api.test.ts`, com o marcador `SPECSFY: AC-003` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-001, FR-001, FR-011, NFR-007, AC-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-002] Escrever o teste RED de AC-004 (comando em várias com plano) em `shared/tests/machines-actions.test.ts`, com o marcador `SPECSFY: AC-004` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-002, FR-002, FR-008, NFR-003, AC-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (saída limpa e limitada) em `shared/tests/machines-actions.test.ts`, com o marcador `SPECSFY: AC-005` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-002, FR-002, NFR-001, NFR-005, AC-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (prazo e falha isolada) em `shared/tests/machines-actions.test.ts`, com o marcador `SPECSFY: AC-006` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-002, FR-002, FR-008, NFR-002, NFR-004, AC-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (comando livre fora da web, da API e do MCP) em `shared/tests/machines-actions-api.test.ts`, com o marcador `SPECSFY: AC-007` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-002, FR-002, FR-009, FR-010, AC-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-003] Escrever o teste RED de AC-008 (plano de atualização) em `shared/tests/machines-update.test.ts`, com o marcador `SPECSFY: AC-008` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-003, FR-003, NFR-003, AC-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-update.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-003] Escrever o teste RED de AC-009 (atualizar com sudo) em `shared/tests/machines-update.test.ts`, com o marcador `SPECSFY: AC-009` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-003, FR-003, NFR-001, AC-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-update.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-003] Escrever o teste RED de AC-010 (sistema sem suporte e reinício pedido) em `shared/tests/machines-update.test.ts`, com o marcador `SPECSFY: AC-010` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-003, FR-003, NFR-005, AC-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-update.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-004] Escrever o teste RED de AC-011 (reiniciar com o nome) em `shared/tests/machines-reboot.test.ts`, com o marcador `SPECSFY: AC-011` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-004, FR-004, NFR-003, AC-011 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-reboot.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-004] Escrever o teste RED de AC-012 (managers do Swarm) em `shared/tests/machines-reboot.test.ts`, com o marcador `SPECSFY: AC-012` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-004, FR-004, NFR-003, AC-012 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-reboot.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-004] Escrever o teste RED de AC-013 (esperar a volta) em `shared/tests/machines-reboot.test.ts`, com o marcador `SPECSFY: AC-013` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-004, FR-004, FR-008, NFR-002, NFR-004, AC-013 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-reboot.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-005] Escrever o teste RED de AC-014 (remote init numa máquina) em `shared/tests/machines-remote-init.test.ts`, com o marcador `SPECSFY: AC-014` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-005, FR-005, NFR-003, AC-014 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-remote-init.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-005] Escrever o teste RED de AC-015 (conta nova e senha da conta) em `shared/tests/machines-remote-init.test.ts`, com o marcador `SPECSFY: AC-015` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-005, FR-005, NFR-001, AC-015 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-remote-init.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-005] Escrever o teste RED de AC-016 (remote init recusado) em `shared/tests/machines-remote-init.test.ts`, com o marcador `SPECSFY: AC-016` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-005, FR-005, NFR-005, AC-016 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-remote-init.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-006] Escrever o teste RED de AC-017 (plano do inventário) em `shared/tests/machines-inventory.test.ts`, com o marcador `SPECSFY: AC-017` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-006, FR-006, NFR-003, AC-017 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-inventory.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-006] Escrever o teste RED de AC-018 (inventário sem segredo) em `shared/tests/machines-inventory.test.ts`, com o marcador `SPECSFY: AC-018` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-006, FR-006, NFR-001, AC-018 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-inventory.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-006] Escrever o teste RED de AC-019 (inventário com nome repetido) em `shared/tests/machines-inventory.test.ts`, com o marcador `SPECSFY: AC-019` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-006, FR-006, NFR-005, AC-019 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-inventory.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-007] Escrever o teste RED de AC-020 (registro de cada ação) em `shared/tests/machines-runs.test.ts`, com o marcador `SPECSFY: AC-020` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-007, FR-007, NFR-001, AC-020 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-runs.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-007] Escrever o teste RED de AC-021 (retenção do registro) em `shared/tests/machines-runs.test.ts`, com o marcador `SPECSFY: AC-021` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-007, FR-007, NFR-004, AC-021 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-runs.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-007] Escrever o teste RED de AC-022 (andamento por máquina e cancelar) em `shared/tests/machines-actions.test.ts`, com o marcador `SPECSFY: AC-022` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-007, FR-008, NFR-002, NFR-004, AC-022 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-008] Escrever o teste RED de AC-023 (API: leituras e operações) em `shared/tests/machines-actions-api.test.ts`, com o marcador `SPECSFY: AC-023` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-007, FR-009, NFR-001, AC-023 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-008] Escrever o teste RED de AC-024 (API: recusas) em `shared/tests/machines-actions-api.test.ts`, com o marcador `SPECSFY: AC-024` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-009, NFR-003, AC-024 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-008] Escrever o teste RED de AC-025 (MCP atualiza com confirm) em `shared/tests/machines-actions-mcp.test.ts`, com o marcador `SPECSFY: AC-025` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-010, NFR-006, AC-025 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-mcp.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-008] Escrever o teste RED de AC-026 (MCP: o que não existe) em `shared/tests/machines-actions-mcp.test.ts`, com o marcador `SPECSFY: AC-026` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-010, NFR-003, AC-026 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-mcp.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-008] Escrever o teste RED de AC-027 (web: ações) em `web/tests/modules/machines-actions.test.tsx`, com o marcador `SPECSFY: AC-027` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-011, NFR-007, AC-027 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines-actions.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T028 [TEST] [TDD] [US-008] Escrever o teste RED de AC-028 (web: histórico e endereços) em `web/tests/modules/machines-actions.test.tsx`, com o marcador `SPECSFY: AC-028` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-007, FR-011, NFR-007, AC-028 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines-actions.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T029 [TEST] [TDD] [US-008] Escrever o teste RED de AC-029 (TUI: ações) em `shared/tests/tui-machines-actions.test.ts`, com o marcador `SPECSFY: AC-029` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-012, NFR-006, AC-029 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-machines-actions.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T030 [TEST] [TDD] [US-008] Escrever o teste RED de AC-030 (TUI: terminal e senha) em `shared/tests/tui-machines-actions.test.ts`, com o marcador `SPECSFY: AC-030` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-001, FR-012, NFR-001, AC-030 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-machines-actions.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T031 [TEST] [TDD] [US-008] Escrever o teste RED de AC-031 (manuais) em `shared/tests/machines-actions-docs.test.ts`, com o marcador `SPECSFY: AC-031` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-013, NFR-006, AC-031 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-docs.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T032 [TEST] [TDD] [US-008] Escrever o teste RED de AC-032 (edições e cobertura) em `shared/tests/machines-actions-api.test.ts`, com o marcador `SPECSFY: AC-032` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-012, FR-013, NFR-006, AC-032 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T033 [TEST] [TDD] [US-002] Escrever o teste RED de AC-033 (testes sem rede) em `shared/tests/machines-actions.test.ts`, com o marcador `SPECSFY: AC-033` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-002, FR-002, FR-003, NFR-002, AC-033 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T034 [TEST] [TDD] [US-008] Escrever o teste RED de AC-034 (ajuda embutida) em `shared/tests/machines-actions-docs.test.ts`, com o marcador `SPECSFY: AC-034` e o executor de SSH, o relógio e o banco falsos ou temporários — Refs: US-008, FR-013, NFR-006, AC-034 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-docs.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T035 [CODE] [MIGRATION] [US-007] Criar `migrations/service/0012_machine_runs.ts` com a tabela `machine_runs` da seção 8, registrar em `migrations/service/index.ts`, aplicar num banco de teste temporário, registrar a consulta de estado (`schemaVersion` 12 e as colunas) e atualizar `.specsfy/DATABASE.md` — Refs: US-007, FR-007, NFR-001, NFR-004, AC-020, AC-021 — Depends: T020, T021
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-runs.test.ts` e a consulta de estado do banco de teste.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["US-007","FR-007","NFR-001","NFR-004","AC-020","AC-021"],"files":["migrations/service/0012_machine_runs.ts","migrations/service/index.ts",".specsfy/DATABASE.md"],"commands":[{"run":"bun test shared/tests/service-db.test.ts","exit":0},{"run":"SETUPVIBE_HOME=<pasta temporária> bun run main.ts server service status --json","exit":0},{"run":"SETUPVIBE_HOME=<pasta temporária> bun -e \"openServiceDb, schemaVersion e PRAGMA table_info\"","exit":0},{"run":"bun test shared/tests/machines-actions.test.ts shared/tests/machines-actions-scripts.test.ts shared/tests/machines-update.test.ts shared/tests/machines-reboot.test.ts shared/tests/machines-remote-init.test.ts shared/tests/machines-inventory.test.ts shared/tests/machines-runs.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T036 [CODE] [US-007] Implementar a gravação, a leitura e a retenção do registro em `shared/machines/runs.ts`, sem saída completa e sem segredo — Refs: US-007, FR-007, FR-008, NFR-001, NFR-002, NFR-004, AC-020, AC-021, AC-022 — Depends: T035, T020, T021, T022
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-runs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["US-007","FR-007","FR-008","NFR-001","NFR-002","NFR-004","AC-020","AC-021","AC-022"],"files":["shared/machines/runs.ts"],"commands":[{"run":"bun test shared/tests/machines-actions.test.ts shared/tests/machines-actions-scripts.test.ts shared/tests/machines-update.test.ts shared/tests/machines-reboot.test.ts shared/tests/machines-remote-init.test.ts shared/tests/machines-inventory.test.ts shared/tests/machines-runs.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T037 [CODE] [US-002] Implementar o terminal com `resolveTarget` e `-t`, o comando em várias com `runOnMachines`, a saída limpa e limitada, o prazo, o cancelamento e o andamento por máquina em `shared/machines/actions.ts` — Refs: US-001, US-002, US-007, FR-001, FR-002, FR-003, FR-008, NFR-001, NFR-002, NFR-003, NFR-004, NFR-005, AC-001, AC-002, AC-004, AC-005, AC-006, AC-022, AC-033 — Depends: T036, T001, T002, T004, T005, T006, T022, T033
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T037","refs":["US-001","US-002","US-007","FR-001","FR-002","FR-003","FR-008","NFR-001","NFR-002","NFR-003","NFR-004","NFR-005","AC-001","AC-002","AC-004","AC-005","AC-006","AC-022","AC-033"],"files":["shared/machines/actions.ts"],"commands":[{"run":"bun test shared/tests/machines-actions.test.ts shared/tests/machines-actions-scripts.test.ts shared/tests/machines-update.test.ts shared/tests/machines-reboot.test.ts shared/tests/machines-remote-init.test.ts shared/tests/machines-inventory.test.ts shared/tests/machines-runs.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T038 [CODE] [US-003] Implementar o plano e o script de atualização de Debian e Ubuntu com o sudo da spec 0118, a recusa de outros sistemas e desta máquina e o aviso de reinício em `shared/machines/actions.ts` — Refs: US-003, FR-003, NFR-001, NFR-003, NFR-005, AC-008, AC-009, AC-010 — Depends: T037, T008, T009, T010
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-update.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T038","refs":["US-003","FR-003","NFR-001","NFR-003","NFR-005","AC-008","AC-009","AC-010"],"files":["shared/machines/actions.ts"],"commands":[{"run":"bun test shared/tests/machines-actions.test.ts shared/tests/machines-actions-scripts.test.ts shared/tests/machines-update.test.ts shared/tests/machines-reboot.test.ts shared/tests/machines-remote-init.test.ts shared/tests/machines-inventory.test.ts shared/tests/machines-runs.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T039 [CODE] [US-004] Implementar o reinício com os nomes digitados, a proteção dos managers e do quórum do Swarm, a recusa desta máquina e a espera da volta com a mesma identidade em `shared/machines/actions.ts` — Refs: US-004, FR-004, FR-008, NFR-002, NFR-003, NFR-004, AC-011, AC-012, AC-013 — Depends: T038, T011, T012, T013
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-reboot.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T039","refs":["US-004","FR-004","FR-008","NFR-002","NFR-003","NFR-004","AC-011","AC-012","AC-013"],"files":["shared/machines/actions.ts"],"commands":[{"run":"bun test shared/tests/machines-actions.test.ts shared/tests/machines-actions-scripts.test.ts shared/tests/machines-update.test.ts shared/tests/machines-reboot.test.ts shared/tests/machines-remote-init.test.ts shared/tests/machines-inventory.test.ts shared/tests/machines-runs.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T040 [CODE] [US-005] Implementar o `remote init` remoto pelo `install.sh` da branch `v2`, com a chave pública num arquivo temporário 0600, a senha da conta só no stdin e as recusas em `shared/machines/actions.ts` — Refs: US-005, FR-005, NFR-001, NFR-003, NFR-005, AC-014, AC-015, AC-016 — Depends: T039, T014, T015, T016
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-remote-init.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T040","refs":["US-005","FR-005","NFR-001","NFR-003","NFR-005","AC-014","AC-015","AC-016"],"files":["install.sh","shared/machines/actions.ts"],"commands":[{"run":"bun test shared/tests/machines-actions.test.ts shared/tests/machines-actions-scripts.test.ts shared/tests/machines-update.test.ts shared/tests/machines-reboot.test.ts shared/tests/machines-remote-init.test.ts shared/tests/machines-inventory.test.ts shared/tests/machines-runs.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T041 [CODE] [US-006] Implementar o inventário do Ansible a partir da seleção com `addHost`, `planEdit` e `applyEdit` da spec 0109, os conflitos e o vínculo em `shared/machines/actions.ts` — Refs: US-006, FR-006, NFR-001, NFR-003, NFR-005, AC-017, AC-018, AC-019 — Depends: T040, T017, T018, T019
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-inventory.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T041","refs":["US-006","FR-006","NFR-001","NFR-003","NFR-005","AC-017","AC-018","AC-019"],"files":["shared/machines/actions.ts"],"commands":[{"run":"bun test shared/tests/machines-actions.test.ts shared/tests/machines-actions-scripts.test.ts shared/tests/machines-update.test.ts shared/tests/machines-reboot.test.ts shared/tests/machines-remote-init.test.ts shared/tests/machines-inventory.test.ts shared/tests/machines-runs.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T042 [CODE] [US-008] Implementar `machines ssh|run|update|reboot|remote-init|ansible-inventory|runs` em `shared/commands/machines-actions.ts` e montá-los no command `machines` de `shared/commands/machines.ts` — Refs: US-001, US-002, US-003, US-004, US-005, US-006, US-007, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003, NFR-004, AC-001, AC-004, AC-008, AC-011, AC-014, AC-017, AC-020, AC-022 — Depends: T036, T037, T038, T039, T040, T041, T001, T004, T008, T011, T014, T017, T020, T022
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions.test.ts shared/tests/machines-update.test.ts shared/tests/machines-reboot.test.ts shared/tests/machines-remote-init.test.ts shared/tests/machines-inventory.test.ts shared/tests/machines-runs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T042","refs":["US-001","US-002","US-003","US-004","US-005","US-006","US-007","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","NFR-001","NFR-002","NFR-003","NFR-004","AC-001","AC-004","AC-008","AC-011","AC-014","AC-017","AC-020","AC-022"],"files":["shared/commands/machines-actions.ts","shared/commands/machines.ts"],"commands":[{"run":"bun test shared/tests/machines-actions-api.test.ts shared/tests/machines-actions-mcp.test.ts","exit":0}]} -->

- [x] T043 [CODE] [US-008] Implementar as rotas do histórico em `shared/service/api/routes/machines.ts`, liberar e recusar as operações em `shared/service/api/operations/catalog.ts`, descrever no `openapi.ts`, acrescentar `update` e o histórico em `shared/mcp/machines.ts` e as ações, as teclas de DEC-010 e as exceções de DEC-008 em `shared/parity.ts` — Refs: US-001, US-002, US-008, FR-001, FR-002, FR-007, FR-009, FR-010, FR-011, FR-012, FR-013, NFR-001, NFR-003, NFR-006, NFR-007, AC-003, AC-007, AC-023, AC-024, AC-025, AC-026, AC-032 — Depends: T042, T003, T007, T023, T024, T025, T026, T032
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-api.test.ts shared/tests/machines-actions-mcp.test.ts shared/tests/parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T043","refs":["US-001","US-002","US-008","FR-001","FR-002","FR-007","FR-009","FR-010","FR-011","FR-012","FR-013","NFR-001","NFR-003","NFR-006","NFR-007","AC-003","AC-007","AC-023","AC-024","AC-025","AC-026","AC-032"],"files":["shared/service/api/routes/machines.ts","shared/service/api/operations/catalog.ts","shared/mcp/machines.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/machines-actions-api.test.ts shared/tests/machines-actions-mcp.test.ts","exit":0}]} -->

#### Fase de interface

- [x] T044 [CODE] [US-008] Implementar a visão Histórico em `web/src/modules/machines/MachinesRunsView.tsx` com DataGrid e coluna ID para listar e a linha como link para consultar `MachineRunsPage.tsx`, e as páginas `MachineTerminalPage.tsx`, `MachinesUpdatePage.tsx`, `MachineUpdatePage.tsx`, `MachinesRebootPage.tsx` e `MachineRebootPage.tsx`, com `TypedNamesField` e `MachineRunsTable` em `web/src/components/machines/`, as stories, a visão em `web/src/app/modules.ts`, as rotas em `web/src/app/App.tsx`, os textos e o mockup — Refs: US-008, FR-007, FR-011, NFR-007, AC-027, AC-028 — Depends: T043, T027, T028
  <!-- specsfy:evidence {"task":"T044","refs":["US-008","FR-007","FR-011","NFR-007","AC-027","AC-028"],"files":["web/src/modules/machines/MachinesRunsView.tsx","web/src/modules/machines/MachineRunsPage.tsx","web/src/modules/machines/MachineTerminalPage.tsx","web/src/modules/machines/MachinesUpdatePage.tsx","web/src/modules/machines/MachineUpdatePage.tsx","web/src/modules/machines/MachinesRebootPage.tsx","web/src/modules/machines/MachineRebootPage.tsx","web/src/components/machines/HostFingerprint.stories.tsx","web/src/components/machines/HostFingerprint.tsx","web/src/components/machines/ImportPreview.stories.tsx","web/src/app/modules.ts","web/src/app/App.tsx"],"commands":[{"run":"bun test web/tests/modules/machines-actions.test.tsx","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines-actions.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T045 [CODE] [US-008] Implementar `MachineRemoteInitPage.tsx` e `MachinesAnsibleInventoryPage.tsx` em `web/src/modules/machines/`, com `InventoryDiff`, as stories, o mockup e o registro em `INTERFACE.md` — Refs: US-008, FR-007, FR-011, NFR-007, AC-027, AC-028 — Depends: T044, T027, T028
  <!-- specsfy:evidence {"task":"T045","refs":["US-008","FR-007","FR-011","NFR-007","AC-027","AC-028"],"files":["web/src/modules/machines/MachineEditPage.tsx","web/src/modules/machines/MachineKeyInstallPage.tsx","web/src/modules/machines/MachineKeyNewPage.tsx","INTERFACE.md"],"commands":[{"run":"bun test web/tests/modules/machines-actions.test.tsx","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines-actions.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2b — TUI

- [x] T046 [CODE] [US-008] Implementar as ações, o painel de saída, os campos ocultos e o histórico em `shared/tui/machines-actions.ts`, a ligação em `shared/tui/machines.ts`, os textos em `shared/tui/i18n.ts` e os quadros em `shared/tests/tui-frames/machines-actions-*.txt` — Refs: US-008, FR-001, FR-012, NFR-001, NFR-006, AC-029, AC-030 — Depends: T043, T029, T030
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-machines-actions.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T046","refs":["US-008","FR-001","FR-012","NFR-001","NFR-006","AC-029","AC-030"],"files":["shared/tui/machines-actions.ts","shared/tui/machines.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-machines-actions.test.ts","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T047 [DOC] [US-008] Documentar commands, opções, tools, rotas, telas, teclas e códigos de saída nos manuais de `remote`, `server`, `linux` e `omarchy` em português e inglês, em `docs/comandos.md`, em `docs/user/12-servico-web-api-e-mcp.md` e na seção de ações de `docs/conceitos/maquinas.md` e `docs/en/concepts/machines.md` — Refs: US-008, FR-013, NFR-006, AC-031, AC-034 — Depends: T042, T043, T044, T045, T046, T031, T034
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-actions-docs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T047","refs":["US-008","FR-013","NFR-006","AC-031","AC-034"],"files":["docs/comandos.md","docs/user/12-servico-web-api-e-mcp.md","docs/conceitos/maquinas.md","docs/en/concepts/machines.md"],"commands":[{"run":"bun test shared/tests/machines-actions-docs.test.ts shared/tests/machines-docs.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T048 [TEST] [US-008] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/machines-actions-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: US-008, FR-007, FR-010, FR-011, FR-012, FR-013, NFR-003, NFR-006, NFR-007, AC-026, AC-028, AC-032, AC-034 — Depends: T047
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T048","refs":["US-008","FR-007","FR-010","FR-011","FR-012","FR-013","NFR-003","NFR-006","NFR-007","AC-026","AC-028","AC-032","AC-034"],"files":["shared/tests/machines-actions-mcp.test.ts"],"commands":[{"run":"bun run validate","exit":0},{"run":"bun run coverage","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

Esta spec começa depois da 0118 entregue. Um lote por vez, alternando o agy
com Gemini 4 Neon em esforço médio e o Claude Opus 5.5 em esforço médio,
com revisão do orquestrador entre um e outro, começando pelo agy:

1. Lote 1 (núcleo e CLI, agy Neon medium): T001, T002, T004 a T006, T008 a
   T022, T033 e T035 a T042.
2. Lote 2 (API e MCP, Opus 5.5 medium): T003, T007, T023 a T026, T032 e
   T043.
3. Lote 3 (web, mockup e Storybook, agy Neon medium): T027, T028, T044 e
   T045.
4. Lote 4 (TUI, Opus 5.5 medium): T029, T030 e T046.
5. Lote 5 (manuais, agy Neon medium): T031, T034 e T047.

T048 fica com o orquestrador, junto do commit e da release. Os arquivos
dos lotes não se cruzam: `shared/commands/machines.ts` só recebe a
montagem dos commands novos no lote 1; `shared/parity.ts` fica no lote 2
com as teclas de DEC-010, que o lote 4 implementa sem mudar a tabela.

- Caminho crítico: spec 0118 entregue → lote 1 → lote 2 → lote 3 → lote 4
  → lote 5 → T048.
- Tarefas paralelas: nenhuma; a regra do Hub é um lote por vez.
- Estratégia de MVP: US-001, US-002, US-003 e US-007 pela CLI já entregam o
  dia a dia: terminal, comando, atualização e registro.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0118 entregue: a lista, `resolveTarget`, `sudoMode`,
  `runOnMachines`, o executor falso, as rotas e as tools `machines` e
  `machines_action`.
- Specs 0017 (`remote init`), 0109 (edição do inventário), 0114 (nós do
  Swarm), 0031 (operações) e 0111 (endereços sem parâmetro de consulta).

#### Riscos

- Tirar o cluster do ar → reiniciar pede o nome de cada máquina, recusa
  todos os managers e a perda de quórum; com leitura do Swarm ausente, um
  manager por pedido.
- Comando destrutivo em várias máquinas → só na CLI e na TUI, com plano que
  mostra o comando exato e as máquinas; nunca pela web, pela API ou pelo
  MCP.
- Atualização que quebra o sistema → só `upgrade` sem remoção de pacotes,
  `--force-confold`, lock com prazo; Arch fora.
- Vazar senha → a senha do sudo e a da conta só num terminal, só no stdin,
  só em memória; o registro não guarda saída completa.
- Registro que cresce sem fim → 90 dias e 5.000 linhas.
- `remote init` que mexe na conta errada → plano com o usuário, a chave e a
  política de sudo antes, e as regras do próprio `remote init`, que nunca
  muda a senha nem o sudo de uma conta existente.

#### Suposições

- **S-001**: `/var/run/reboot-required` indica reinício pedido em Debian e
  Ubuntu depois da atualização; sem o arquivo, o resultado diz "não pede".
- **S-002**: o `install.sh` baixa o binário pelo `curl` do servidor
  remoto; sem `curl`, a máquina sai com o motivo e o comando
  `apt-get install curl` no próximo passo.
- **S-003**: `systemctl reboot` com sudo reinicia em Debian, Ubuntu e Arch;
  a sessão SSH cai com 255, o que conta como pedido aceito quando o comando
  foi enviado.
- O serviço web roda com o usuário dono do `~/.ssh`, como na spec 0118.

### 17. Decisões

- **DEC-001**: esta spec é a segunda metade do pedido, pela divisão de
  DEC-001 da spec 0118, e só começa depois da 0118 entregue.
- **DEC-002**: os commands novos ficam em `machines`: `ssh`, `run`,
  `update`, `reboot`, `remote-init`, `ansible-inventory` e `runs`, em
  `shared/commands/machines-actions.ts`.
- **DEC-003**: `machines run` exige `--` antes do comando e o manda pelo
  stdin de `sh -s`, para que o comando nunca seja lido como opção do
  SetupVibe nem vire argumento da linha de comando remota.
- **DEC-004**: prazo padrão de 60 s por máquina no `run`, de 5 s a 1 h com
  `--timeout`, e saída de até 64 KiB por máquina, porque a tela e a memória
  da máquina principal têm limite.
- **DEC-005**: o `remote init` remoto roda sem chave do Tailscale; a entrada
  na rede é pela instalação da spec 0118, que entrega a chave só pelo
  stdin. Assim nenhuma chave passa por `--tailscale-authkey` nem por
  `TAILSCALE_AUTHKEY` no servidor.
- **DEC-006**: atualizar pacotes e `remote init` valem para Debian e Ubuntu,
  os sistemas do `remote init` e do `apt`. Arch e Omarchy remotos ficam
  fora pelo motivo da seção 3.
- **DEC-007**: reiniciar exige `--confirm-name` com o nome de cada alvo;
  esta máquina é sempre recusada; todos os managers do Swarm ou a perda de
  quórum num pedido são recusados; sem leitura dos nós, cada alvo com
  vínculo de manager conta como manager.
- **DEC-008**: o MCP ganha só a atualização de pacotes (com plano e
  `confirm`) e a leitura do histórico. Terminal, comando, reiniciar,
  `remote init` e inventário ficam fora: o terminal não cabe no MCP, o
  comando livre entregaria root ao agente, reiniciar derruba serviços,
  `remote init` cria contas e o inventário grava arquivos de um projeto.
- **DEC-009**: a web não tem terminal nem comando livre (spec 0118, seção
  3); mostra o command da CLI com Copiar. Reiniciar, atualizar,
  `remote init` e inventário existem na web com as mesmas guardas da CLI.
- **DEC-010**: teclas da TUI na Lista: `s` terminal, `x` comando, `U`
  atualizar, `B` reiniciar, `I` instalar o SetupVibe remote, `G` gerar o
  inventário e `h` histórico; elas não colidem com as de DEC-010 da spec
  0118 nem com `E`, `L`, `T`, `P` e `M`; o lote 4 confere.
- **DEC-011**: o registro fica no `service.db`, migration
  `0012_machine_runs`, com resumo limpo de até 4 KiB, 90 dias e 5.000
  linhas, e apaga junto com a máquina.
- **DEC-012**: o inventário recebe o caminho da chave só com
  `--with-key-path`, porque o projeto Ansible pode estar num Git
  compartilhado e o caminho de outra pessoa não serve lá.
- **DEC-013**: a ordem dos lotes e a alternância entre o agy Neon medium e o
  Opus 5.5 medium seguem a seção 15, começando pelo agy.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-29T11:15:39.327Z: 1 → 7. Ações que mudam o sistema das máquinas sobre o contrato da 0118: comando em várias com prazo e saída limpa, atualização com sudo remoto, reinício com nomes digitados e proteção do quórum do Swarm, remote init remoto sem chave por argumento, inventário do Ansible com diferença, registro com retenção e migration nova, páginas e teclas novas, manuais de quatro edições.
