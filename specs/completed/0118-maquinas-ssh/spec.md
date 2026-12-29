# Especificação integrada: Máquinas por SSH: lista, chaves, estado e Tailscale

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0118 |
| Slug | 0118-maquinas-ssh |
| Status | Complete |
| Effort | 9 |
| Effort updated at | 2026-12-29T11:10:48.636Z |
| Effort rationale | Módulo novo nas quatro edições com conexão SSH segura (identidade confirmada, verificação sempre ligada), cinco origens com a regra de juntar, chaves sem ler a privada, leitura em lote com limite e prazo, sudo remoto sem guardar senha, instalação do Tailscale com chave de uso único pelo stdin, migration nova, duas visões e onze páginas na web e na TUI, manuais de quatro edições. |
| ClickUp Task | |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (módulo Máquinas da web e da TUI, com as visões Lista e Chaves, as páginas de máquina, adicionar, editar, remover, importar por origem, confirmar a identidade, instalar e tirar chave, e instalar o Tailscale numa ou em várias) |
| Atualizada em | 2026-12-29 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

Em 29/12/2026 o Luiz pediu, nas palavras dele: "Também quero que ele seja
um gestor do SSH. Então, como dessa máquina principal eu vou gerenciar
todas as outras máquinas da minha rede ou do meu swarm, seja lá o que for,
já aproveito e já instalo o Tailscale nelas. Então, a gente faz uma gestão
completa." Antes, no mesmo rumo, ele tinha dito: "temos que integrar tudo,
ansible, tailscale, proxmos, vpn, vps, maquinas locais e remotas, docker
swarm, etc." A captura está em `specs/inbox/processed/2026-12-29-060054-maquinas-ssh.md`.

Hoje o SetupVibe conhece as outras máquinas em pedaços. O Ansible guarda os
hosts de cada projeto (spec 0109), o Proxmox lista as VMs (spec 0090), o
Swarm lista os nós (spec 0114) e o Tailscale lista as máquinas da rede
(specs 0049 e 0117). Não existe uma lista única das máquinas que a pessoa
administra a partir desta, nem uma forma segura de conferir a identidade
SSH de cada uma, ver o estado delas ou pôr o Tailscale nelas. O único
caminho de SSH, `ssh copy-id`, aceita a identidade nova sem mostrar
(`StrictHostKeyChecking=accept-new`) e só instala uma chave.

#### Resultado desejado

A pessoa abre o módulo Máquinas e vê numa lista só as máquinas que gerencia
a partir desta, com nome, endereço, usuário, porta, chave, etiquetas,
origem e último estado. Ela traz as que já existem no `~/.ssh/config`, na
rede Tailscale, no Swarm, num projeto Ansible ou no Proxmox, sempre por
escolha e sem conexão automática. O SetupVibe confere a identidade SSH de
cada uma com a confirmação dela, cuida das chaves, lê o estado de várias ao
mesmo tempo e instala o Tailscale numa ou em várias com uma chave de uso
único, pela CLI, pela API, pelo MCP, pela web e pela TUI. As ações do dia a
dia ficam na spec 0119.

#### Métricas de sucesso

- Uma máquina vinda de duas origens aparece uma vez só, pela regra de
  FR-004, em 100% dos casos de teste.
- Zero ocorrências de conteúdo de chave privada, senha do servidor, senha
  do sudo, credencial do Tailscale ou chave de entrada em argv, ambiente,
  banco, registro, resposta da API, resultado do MCP ou tela nos testes.
- Zero conexões feitas com a verificação de host desligada e zero linhas
  novas no `known_hosts` sem confirmação nos testes.
- `machines tailscale install` em três máquinas falsas, uma já conectada,
  uma que falha e uma que entra, termina com uma pulada, uma com erro e uma
  conferida na rede, sem que a falha segure as outras.
- `bun run validate` e `bun run docs:coverage` passam com os commands
  novos.

### 2. Research e esclarecimentos

#### Researchs executados

- **R-001**: Leitura do código em 29/12/2026 → as edições `remote`,
  `server`, `linux` e `omarchy` têm juntas o serviço web (`SERVICE_EDITIONS`
  em `shared/commands/service.ts`), o Docker (`DOCKER_EDITIONS` em
  `shared/commands/docker.ts`), o Ansible, o Proxmox e o command
  `tailscale` completo (`EDITION_CAPABILITIES` em
  `shared/core/app/edition.ts`). O macOS tem `ssh` e Ansible, mas não tem o
  serviço, a web nem o Docker; Windows e WSL não têm `ssh` nem Tailscale.
- **R-002**: `ssh copy-id` em `shared/commands/maintenance.ts` e
  `copyIdArgv` em `shared/ops/maintenance.ts` → instala a chave com um
  script remoto idempotente (`COPY_ID_REMOTE`), lê a senha do `SSHPASS` ou
  de `--password-stdin` e usa `StrictHostKeyChecking=accept-new`, que aceita
  identidade nova sem mostrar. O módulo Máquinas não usa esse caminho para
  conectar (DEC-012).
- **R-003**: `shared/ansible/connect.ts` → classifica a saída do `ssh` em
  `access`, `sudo`, `identity-changed`, `identity-unknown`, `unreachable`,
  explica cada motivo (`reasonHint`, com o `ssh-keygen -R` entre aspas
  quando a porta não é 22) e avisa as linhas do projeto que desligam a
  verificação de host (`identityWarnings`). Os mesmos motivos e textos valem
  aqui.
- **R-004**: Origens que já existem → `readInventory(...).host(nome)` em
  `shared/ansible/inventory.ts` devolve `address`, `user` e `port`;
  `SwarmNodeSummary` em `shared/docker/nodes.ts` traz `hostname`, `addr`,
  `role` e `local`; `GuestNetwork.ip` em `shared/proxmox/resources.ts` traz
  só o endereço configurado do container ou do cloud-init; `parseStatus` em
  `shared/tailscale/status.ts` lê os peers do cliente local; a spec 0117
  entrega `listDevices` e `createEntryKey` em `shared/tailscale/`.
- **R-005**: Banco → `service.db` com migrations em `migrations/service/`
  até `0010_docker_log_history`; `shared/proxmox/connections.ts` é o modelo
  de tabela sem segredo, com o segredo no cofre.
- **R-006**: sudo → `shared/exec/sudo-secret.ts` entrega a senha ao sudo
  pelo stdin com `sudo -S -k -p ''`, sem guardar e sem variável com o
  valor; sem senha, o runner usa `sudo -n`. O mesmo formato serve para o
  sudo remoto (FR-013).
- **R-007**: Telas → a TUI tem 11 módulos nas edições `remote`, `server` e
  `linux` e 12 no `omarchy` (`screenIds` em
  `shared/core/tui/screens/ids.ts`); `keyedModules` tira o dígito do
  Ansible e depois do Proxmox quando passa de dez. Já existe o módulo
  Máquina (esta máquina, `machine`) e, no Tailscale, a visão Máquinas dos
  peers. A TUI devolve o terminal a um programa com `renderer.suspend()`
  (`shared/tui/accounts.ts`, `shared/tui/proxmox-console.ts`).
- **R-008** [critical] Uma opção passada com `-o` na linha de comando vence o `~/.ssh/config`, porque o `ssh` usa o primeiro valor obtido; `StrictHostKeyChecking=yes` nunca adiciona chave sozinho e recusa chave trocada — Verdict: verified — Confidence: high — Evidence: research/ssh-e-tailscale-2026-12-29.md#openssh-local — Budget: 1/5
- **R-009** [critical] Um `known_hosts` montado com `ssh-keyscan` sem conferir as chaves fica vulnerável a alguém no meio; `ssh-keygen -l` mostra a impressão digital e `ssh-keygen -y -P ''` só sai com sucesso para chave sem frase — Verdict: verified — Confidence: high — Evidence: research/ssh-e-tailscale-2026-12-29.md#openssh-local — Budget: 1/5
- **R-010** [critical] Debian e Ubuntu instalam o Tailscale pelo repositório APT de `pkgs.tailscale.com`, com chave e lista por codename; para o Arch o Tailscale só aponta a wiki do Arch e o AUR — Verdict: verified — Confidence: high — Evidence: research/ssh-e-tailscale-2026-12-29.md#pkgs-tailscale-com — Budget: 1/5
- **R-011** [critical] O cliente `tailscale` 1.104.6 aceita `--auth-key=file:<caminho>`; a página de referência da CLI não documenta essa forma — Verdict: verified — Confidence: high — Evidence: research/ssh-e-tailscale-2026-12-29.md#tailscale-cli-local — Budget: 1/5
- **R-012**: O que não foi conferido → a rota do agente da VM no Proxmox
  (`agent/network-get-interfaces`) fica como suposição S-003, conferida
  pelo lote 1 antes do código.

#### Fontes e contexto consultados

- `specs/inbox/processed/2026-12-29-060054-maquinas-ssh.md` e o brief
  `estado/briefs/setupvibe-2026-12-29-ta1-opus-spec-maquinas-ssh.md` do Hub,
  com as regras do brief TA0.
- Specs `defined/0117-tailscale-credencial-unica` (credencial, chave de uso
  único e lista de máquinas da rede, usadas aqui sem repetir),
  `completed/0017-remote-edition`, `completed/0109-ansible-projetos-segredos`,
  `completed/0110-ansible-execucao`, `completed/0113-ansible-ferramentas`,
  `completed/0114-swarm-recursos` e `completed/0111-web-enderecos-sem-query`.
- Código: `shared/ansible/{connect,inventory,inventory-edit}.ts`,
  `shared/ops/maintenance.ts`, `shared/commands/{maintenance,remote-init,service,docker}.ts`,
  `shared/init/remote-network.ts`, `shared/proxmox/{connections,resources}.ts`,
  `shared/docker/nodes.ts`, `shared/tailscale/status.ts`,
  `shared/exec/sudo-secret.ts`, `shared/commands/elevation.ts`,
  `shared/core/app/edition.ts`, `shared/core/cli/commands.ts`,
  `shared/core/tui/screens/{ids,index}.ts`, `shared/parity.ts`,
  `shared/service/db.ts`, `shared/service/api/operations/catalog.ts`,
  `web/src/app/modules.ts` e `web/src/modules/ansible/`.

#### Documentação consultada

- Manuais locais do OpenSSH 10.0p2: `ssh(1)`, `ssh_config(5)`,
  `ssh-keygen(1)` e `ssh-keyscan(1)`, lidos em 29/12/2026.
- Tailscale, "Install Tailscale on Linux",
  <https://tailscale.com/kb/1031/install-linux>, lida em 29/12/2026: script
  de instalação e distribuições cobertas.
- Tailscale Packages, <https://pkgs.tailscale.com/stable/#linux>, lida em
  29/12/2026: repositório APT de Debian e Ubuntu e o aviso sobre o Arch.
- Tailscale, "Tailscale CLI", <https://tailscale.com/kb/1080/cli>, lida em
  29/12/2026: `--auth-key` e `--operator`.

#### Artefatos de pesquisa armazenados

- `research/ssh-e-tailscale-2026-12-29.md`: o que cada manual e página diz,
  com trechos curtos em inglês, para sustentar R-008 a R-012. Nenhuma
  máquina remota foi acessada.

#### Dúvidas respondidas

- **Q**: Cabe tudo numa spec só? → **A**: não. O brief permite dividir por
  valor, e a divisão foi feita: esta spec entrega a lista, as chaves, a
  conexão segura, o estado, o sudo remoto e o Tailscale; a spec 0119 entrega
  as ações do dia a dia (terminal, comando, atualizar pacotes, reiniciar,
  `remote init` e o inventário do Ansible gerado da seleção). Cada uma tem
  valor sozinha: com a 0118 o Luiz já vê as máquinas e põe o Tailscale
  nelas, que é o pedido literal (DEC-001).
- **Q**: Quais edições? → **A**: `remote`, `server`, `linux` e `omarchy`,
  as quatro com serviço web, Docker, Ansible, Proxmox e o command
  `tailscale` completo (R-001). O macOS foi avaliado e fica fora porque não
  tem o serviço nem a web, e a paridade com a web é regra (DEC-002).
- **Q**: Quais sistemas como alvo? → **A**: Debian e Ubuntu para tudo.
  Arch e Omarchy entram na lista, no estado e nas chaves, mas não na
  instalação do Tailscale, porque o Tailscale não publica um método próprio
  para o Arch (R-010, DEC-011). Windows como alvo fica fora.

#### Dúvidas abertas

Nenhuma que impeça a definição. O brief manda seguir sem perguntas; as
escolhas que sobraram estão na seção 17 e o que não foi conferido, na
seção 16.

### 3. Escopo e atores

#### Incluído

- Lista única das máquinas gerenciadas a partir desta: nome, endereço,
  usuário, porta, chave usada, etiquetas livres, origem e último estado
  conhecido, no `service.db`, sem segredo nenhum.
- Adicionar, editar e remover à mão.
- Trazer máquinas que já existem, por escolha e sem conectar: do
  `~/.ssh/config` (só leitura), da rede Tailscale (0117, ou os peers do
  cliente local sem credencial), dos nós do Swarm (0114), dos hosts de um
  projeto Ansible e das VMs e containers do Proxmox, com a regra que junta a
  mesma máquina vinda de duas origens.
- Chaves SSH desta máquina: listar (tipo, impressão digital, comentário,
  frase de proteção, quais máquinas usam), criar `ed25519` pela CLI e pela
  TUI, instalar numa máquina e tirar de lá, com a recusa de tirar a única
  chave que dá acesso.
- Conexão segura: primeira conexão com a impressão digital e confirmação,
  identidade trocada interrompe e explica, verificação de host sempre
  ligada, senha do servidor só num terminal da CLI ou da TUI.
- Estado por leitura: responde, sistema, tempo ligada, CPU, memória, disco,
  atualizações pendentes, Docker, Swarm e Tailscale, em várias ao mesmo
  tempo, com limite e prazo por máquina.
- Instalar o Tailscale numa ou em várias, com plano, confirmação, método
  oficial do sistema, chave de uso único da 0117 pelo stdin, conferência no
  fim, e a troca do endereço para o da rede Tailscale depois de testar.
- sudo remoto: root, sudo sem senha, ou senha só pela CLI e pela TUI num
  terminal.
- Ligação de cada máquina com o nó do Swarm, o host do Ansible, a VM do
  Proxmox e a máquina na rede Tailscale.
- CLI, API, MCP (stdio e HTTP), web com mockup e Storybook, e TUI, nas
  edições `remote`, `server`, `linux` e `omarchy`, com os manuais em
  português e inglês.

#### Fora de escopo

- Ações do dia a dia (terminal SSH, comando em várias, atualizar pacotes,
  reiniciar, `remote init` e gerar o inventário do Ansible): spec 0119.
- Terminal no navegador: pede um canal de terminal pela web com a sessão e
  o teclado da pessoa, que o serviço não tem; a web mostra o command da CLI
  com Copiar (DEC-009).
- Comando livre pela web e pelo MCP: um campo de texto que roda qualquer
  coisa em várias máquinas é o mesmo que entregar root ao contexto de um
  agente ou a uma sessão roubada.
- Apagar chave local: perder a chave privada corta o acesso e não tem
  volta; a pessoa apaga pelo sistema.
- Fechar porta, mudar firewall, desligar o SSH público ou mudar o
  `sshd_config` de uma máquina: um erro tira a máquina da rede sem caminho
  de volta.
- Windows como alvo: não tem o `sh` remoto que os scripts de leitura usam.
- macOS como máquina principal: sem serviço web, a paridade não fecha
  (DEC-002).
- Instalar o Tailscale no Arch e no Omarchy remotos (DEC-011).
- Juntar duas máquinas em uma por escolha da pessoa: a lista avisa quando
  duas têm a mesma identidade SSH e a pessoa remove uma (DEC-006).
- Mudar o `ssh copy-id` existente (DEC-012).

#### Atores

- **Operador**: Luiz e quem administra servidores, VPS e máquinas locais a
  partir de uma máquina principal com o SetupVibe, pela CLI, pela TUI, pela
  web ou por um agente no MCP.
- **Agente no MCP**: lê máquinas, chaves públicas e estado; instala o
  Tailscale com plano e `confirm`.
- **Máquina gerenciada**: Debian, Ubuntu ou Arch acessível por SSH, com
  usuário root ou com sudo.
- **Spec 0117**: entrega `createEntryKey`, `deleteEntryKey` e `listDevices`.
- **Spec 0119**: usa a lista, a conexão segura e o sudo remoto desta spec.

### 4. Princípios e restrições do projeto

- **PR-001**: paridade CLI, API, MCP, TUI e web (regras de 06/12 e
  22/12/2026); as exceções, com motivo, estão em DEC-008 e DEC-009.
- **PR-002**: a web e o MCP chamam o command registrado; não há caminho de
  shell paralelo.
- **PR-003**: ação que muda estado tem plano, confirmação, progresso por
  máquina e resultado.
- **PR-004**: nenhum segredo (conteúdo de chave privada, senha do servidor,
  senha do sudo, credencial do Tailscale, chave de entrada) passa por
  argumento, ambiente do processo, banco, corpo de operação, plano,
  registro, resposta da API ou contexto de um agente.
- **PR-005**: os testes usam um executor de SSH falso, um transporte falso e
  um relógio falso injetados; nenhum teste abre conexão, chama a API do
  Tailscale nem roda o cliente real. Esta máquina depende do Tailscale:
  nenhum ensaio roda `tailscale up`, `down`, `set`, `login` ou `logout`
  nela.
- **PR-006**: código, mensagens da CLI e identificadores em inglês; textos
  da TUI e da web pelos arquivos de i18n existentes, em português simples,
  "container" sem tradução, sem as palavras "senha" e "password" nos textos
  da web.
- **PR-007**: na web, cada estado tem página e caminho próprios, sem `?` nem
  parâmetro no endereço (spec 0111).
- **PR-008**: a verificação de host do SSH nunca é desligada, e o SetupVibe
  nunca fecha porta, muda firewall nem desliga o SSH público.

### 5. Histórias de usuário

#### US-001 — Lista única das máquinas (P1)

Como operador, quero uma lista das máquinas que gerencio a partir desta,
com nome, endereço, usuário, porta, chave, etiquetas, origem e último
estado, para não depender de cinco telas diferentes.

**Por que P1**: é a base de todas as outras histórias.
**Teste independente**: `machines add web-1 --address 203.0.113.10 --user
deploy` gravar a linha no banco temporário e `machines list --json`
devolvê-la sem nenhum campo de segredo.
**Requisitos**: FR-001, FR-002, FR-015, NFR-001, NFR-003, NFR-005

#### US-002 — Trazer as máquinas que já existem (P1)

Como operador, quero escolher máquinas do `~/.ssh/config`, da rede
Tailscale, do Swarm, de um projeto Ansible e do Proxmox, sem que o
SetupVibe conecte sozinho, e ver cada uma uma vez só.

**Por que P1**: ninguém vai redigitar dezenas de máquinas.
**Teste independente**: `machines import ansible --project infra
--environment prod` mostrar a prévia com as novas, as já presentes e as
juntadas, e gravar só as escolhidas com `--pick`.
**Requisitos**: FR-002, FR-003, FR-004, FR-014, NFR-002, NFR-003, NFR-005

#### US-003 — Cuidar das chaves SSH (P1)

Como operador, quero ver as chaves desta máquina e quais máquinas usam
cada uma, criar uma `ed25519`, instalar numa máquina e tirar de lá, sem
risco de ficar trancado do lado de fora.

**Por que P1**: a chave é o acesso a todas as máquinas.
**Teste independente**: `machines keys remove web-1 --key
~/.ssh/old.pub` recusar quando nenhuma outra chave desta máquina entra em
`web-1`.
**Requisitos**: FR-005, FR-006, FR-007, FR-009, NFR-001, NFR-003

#### US-004 — Conectar com segurança (P1)

Como operador, quero ver e confirmar a impressão digital na primeira
conexão e que uma identidade trocada pare tudo com a explicação, para não
entregar o acesso a quem está no meio.

**Por que P1**: sem isso, o resto do módulo é uma porta aberta.
**Teste independente**: com o executor falso devolvendo uma chave de host
diferente da conhecida, `machines status web-1` sair com a máquina
recusada pelo motivo `identity-changed` e o `known_hosts` sem mudança.
**Requisitos**: FR-008, FR-009, FR-012, FR-015, NFR-001, NFR-003, NFR-005

#### US-005 — Ver o estado das máquinas (P1)

Como operador, quero saber de cada máquina se responde, o sistema, o tempo
ligada, CPU, memória, disco, atualizações pendentes e se tem Docker, Swarm
e Tailscale, de várias de uma vez, sem que uma lenta segure as outras.

**Por que P1**: é o que a pessoa olha todo dia.
**Teste independente**: `machines status --all --json` com oito máquinas
falsas, uma que não responde, terminar dentro do prazo com sete lidas e uma
`down`.
**Requisitos**: FR-010, FR-011, FR-015, NFR-001, NFR-002, NFR-004, NFR-005

#### US-006 — Instalar o Tailscale nas máquinas (P1)

Como operador, quero instalar o Tailscale numa ou em várias máquinas, com
uma chave de uso único para cada uma, sem levar a credencial total para lá,
e depois passar a usar o endereço da rede Tailscale.

**Por que P1**: é o pedido literal do Luiz.
**Teste independente**: `machines tailscale install web-1 web-2 --yes` com
a credencial e o executor falsos criar uma chave por máquina, entregá-la
só pelo stdin e conferir as duas na lista da rede.
**Requisitos**: FR-011, FR-012, NFR-001, NFR-002, NFR-003, NFR-004, NFR-005

#### US-007 — sudo nas máquinas (P2)

Como operador, quero que o SetupVibe use root ou sudo sem senha quando a
máquina permite e me peça a senha do sudo só num terminal, para instalar
sem guardar senha nenhuma.

**Por que P2**: a maior parte dos servidores novos usa root ou sudo sem
senha; a senha é o caso de exceção.
**Teste independente**: com o executor falso respondendo que o sudo pede
senha, a operação pela API sair recusada com o command da CLI.
**Requisitos**: FR-013, FR-016, FR-017, NFR-001, NFR-005

#### US-008 — Ligar a máquina ao resto (P2)

Como operador, quero ir da máquina ao nó do Swarm, ao host do Ansible, à VM
do Proxmox e à máquina na rede Tailscale, para não procurar a mesma máquina
em cada módulo.

**Por que P2**: une os módulos que já existem.
**Teste independente**: `machines show web-1 --json` trazer os vínculos
gravados na importação, e a página da máquina mostrar os links.
**Requisitos**: FR-003, FR-004, FR-014, FR-016, FR-018, FR-019, NFR-005

#### US-009 — Ter tudo em todas as superfícies (P1)

Como operador, quero estes recursos na API, no MCP, na web e na TUI, com os
manuais em dia, para operar de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as tools `machines` e `machines_action` no MCP, o
módulo Máquinas na web e na TUI, e o teste de paridade passando.
**Requisitos**: FR-006, FR-007, FR-009, FR-016, FR-017, FR-018, FR-019, FR-020, NFR-001, NFR-003, NFR-006, NFR-007

### 6. Cenários BDD de aceite

#### AC-001 — Adicionar uma máquina à mão

**Cobre**: US-001, FR-001, FR-002, NFR-005

```gherkin
@US-001 @FR-001 @FR-002 @NFR-005 @AC-001
Feature: Adicionar máquina

  Scenario: campos mínimos
    When o operador roda "machines add web-1 --address 203.0.113.10 --user deploy"
    Then a máquina é gravada com a porta 22, sem chave escolhida, sem etiquetas, com a origem "manual" e o estado "nunca lida"

  Scenario: campos completos
    When o operador passa "--port 2222 --key ~/.ssh/id_ed25519 --tag prod --tag web"
    Then a máquina guarda a porta, o caminho da chave e as duas etiquetas, e "machines show web-1 --json" devolve os mesmos valores

  Scenario: nome repetido
    Given já existe a máquina "web-1"
    Then "machines add web-1" sai com 2 e diz que o nome existe, com "machines edit" como caminho
```

#### AC-002 — Validação de nome, endereço e usuário

**Cobre**: US-001, FR-001, FR-015, NFR-005

```gherkin
@US-001 @FR-001 @FR-015 @NFR-005 @AC-002
Feature: Validar a entrada

  Scenario: começa com hífen
    When o nome, o endereço ou o usuário começa com "-"
    Then o command sai com 2 antes de qualquer gravação e diz o campo recusado

  Scenario: formato
    Then o nome aceita só letras minúsculas, dígitos e hífen, até 63 caracteres, e recusa "keys", "import", "new" e "tailscale", que são caminhos da web
    And o endereço aceita nome de host, IPv4 e IPv6, e o usuário segue o padrão de login do Linux

  Scenario: porta e chave
    Then a porta fora de 1 a 65535 e a chave que não existe em "~/.ssh" ou não é um par com ".pub" são recusadas com o motivo
```

#### AC-003 — Editar e remover

**Cobre**: US-001, FR-001, FR-002, NFR-003

```gherkin
@US-001 @FR-001 @FR-002 @NFR-003 @AC-003
Feature: Editar e remover

  Scenario: editar
    When o operador roda "machines edit web-1 --port 2200 --untag web"
    Then só a porta e as etiquetas mudam e a data de alteração é gravada

  Scenario: remover pede o nome
    When o operador roda "machines remove web-1" sem "--confirm-name web-1"
    Then o command sai com 2 e nada muda

  Scenario: remover não mexe na máquina
    When o operador remove com o nome certo
    Then a linha e os vínculos saem do banco, e nenhum comando é enviado à máquina nem ao "known_hosts"
```

#### AC-004 — Nada de segredo no banco

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-004
Feature: Banco sem segredo

  Scenario: colunas
    Then as tabelas "machines" e "machine_origins" não têm coluna de senha, frase, token, chave privada ou conteúdo de chave

  Scenario: caminho da chave
    Then a máquina guarda só o caminho da chave privada, nunca o conteúdo

  Scenario: varredura
    Given o teste usa valores marcados para senha, frase e chave de entrada
    Then nenhum deles aparece no arquivo do banco, no registro nem nas respostas depois de todos os cenários
```

#### AC-005 — Importar do ~/.ssh/config

**Cobre**: US-002, FR-003, NFR-003

```gherkin
@US-002 @FR-003 @NFR-003 @AC-005
Feature: Origem ssh-config

  Scenario: prévia
    Given um "~/.ssh/config" com três blocos "Host" e um "Include" de um arquivo com mais um
    When o operador roda "machines import ssh-config"
    Then a prévia mostra os quatro apelidos com o endereço, o usuário, a porta e a chave que o "ssh -G" resolve, e nada é gravado

  Scenario: padrões ficam de fora
    Then blocos com "*", "?" ou "!" no nome e blocos "Match" não entram na prévia

  Scenario: só leitura
    Then nenhum arquivo de "~/.ssh" muda e a máquina importada guarda o apelido para conectar pelo mesmo bloco do "~/.ssh/config"
```

#### AC-006 — Importar da rede Tailscale

**Cobre**: US-002, US-008, FR-003, FR-004, FR-014

```gherkin
@US-002 @US-008 @FR-003 @FR-004 @FR-014 @AC-006
Feature: Origem tailscale

  Scenario: com a credencial da 0117
    Given a credencial guardada e "listDevices" falso com duas máquinas
    When o operador roda "machines import tailscale"
    Then a prévia mostra as duas com o nome, o primeiro endereço IPv4 da rede e o ID do nó, e esta máquina fica de fora

  Scenario: sem credencial
    Then a prévia usa os peers do cliente local ("tailscale status --json") e diz que a lista pode estar incompleta

  Scenario: já presente
    Given uma máquina manual com o endereço igual a um endereço da rede Tailscale de um nó
    Then a prévia mostra a máquina como "já presente" e a importação só grava o vínculo com o nó
```

#### AC-007 — Importar do Swarm e do Ansible

**Cobre**: US-002, US-008, FR-003, FR-014

```gherkin
@US-002 @US-008 @FR-003 @FR-014 @AC-007
Feature: Origens swarm e ansible

  Scenario: nós do Swarm
    Given esta máquina é manager e o cliente falso do Docker devolve três nós
    When o operador roda "machines import swarm"
    Then a prévia mostra os nós com o hostname, o endereço "addr" e o papel, sem o nó local

  Scenario: hosts do Ansible
    When o operador roda "machines import ansible --project infra --environment prod"
    Then a prévia mostra os hosts com "ansible_host", "ansible_user" e "ansible_port", e as variáveis cifradas nunca são abertas

  Scenario: fora do Swarm
    Given esta máquina não é manager
    Then "machines import swarm" sai com 0, "available: false" e o motivo
```

#### AC-008 — Importar do Proxmox

**Cobre**: US-002, US-008, FR-003, FR-014, NFR-005

```gherkin
@US-002 @US-008 @FR-003 @FR-014 @NFR-005 @AC-008
Feature: Origem proxmox

  Scenario: VMs e containers
    When o operador roda "machines import proxmox --connection lab"
    Then a prévia mostra as VMs e os containers com o nome, o VMID e o endereço configurado, sem os modelos

  Scenario: sem endereço
    Given uma VM com DHCP e sem agente
    Then ela aparece "sem endereço" e só é gravada com "--address" para ela, com a explicação

  Scenario: endereço pelo agente
    Given uma VM com o agente ligado
    Then o endereço vem do agente (S-003) e a prévia diz a fonte
```

#### AC-009 — A mesma máquina aparece uma vez só

**Cobre**: US-002, FR-002, FR-004

```gherkin
@US-002 @FR-002 @FR-004 @AC-009
Feature: Juntar origens

  Scenario: endereço e porta
    Given uma máquina manual "web-1" em "web1.example.com:22" e o mesmo host em "Web1.Example.com." no Ansible
    Then a importação reconhece a mesma máquina, porque endereço sem caixa e sem ponto final mais a porta são iguais, e grava só o vínculo

  Scenario: nó do Tailscale
    Given o mesmo ID de nó do Tailscale em duas origens
    Then a máquina é a mesma, mesmo com endereços diferentes

  Scenario: identidade SSH igual
    Given duas máquinas com endereços diferentes e a mesma impressão digital de host já confirmada
    Then as duas ficam e a lista mostra o aviso "mesma identidade SSH que <outra>", sem juntar sozinha
```

#### AC-010 — Importar sem conectar

**Cobre**: US-002, FR-003, FR-004, NFR-002, NFR-003

```gherkin
@US-002 @FR-003 @FR-004 @NFR-002 @NFR-003 @AC-010
Feature: Importação passiva

  Scenario: prévia sem SSH
    Then nenhuma origem abre conexão SSH com as máquinas; o executor falso de SSH não recebe chamada

  Scenario: escolha
    When o operador passa "--pick web-1,web-2" ou "--all" com "--yes"
    Then só as escolhidas são gravadas e a saída diz quantas novas, quantas já presentes e quantos vínculos

  Scenario: sem escolha fora de terminal
    Given stdin não é um terminal e não há "--pick" nem "--all"
    Then o command mostra a prévia e sai com 0 sem gravar
```

#### AC-011 — Listar as chaves desta máquina

**Cobre**: US-003, FR-005, NFR-001

```gherkin
@US-003 @FR-005 @NFR-001 @AC-011
Feature: Chaves locais

  Scenario: lista
    Given "~/.ssh" com "id_ed25519", "id_ed25519.pub", "old_rsa", "old_rsa.pub" e "known_hosts"
    When o operador roda "machines keys list --json"
    Then cada par traz o tipo, a impressão digital SHA256, o comentário, se tem frase de proteção, se está no ssh-agent e as máquinas que usam

  Scenario: privada nunca lida para fora
    Then a impressão digital vem do ".pub" pelo "ssh-keygen -l", a frase é conferida por "ssh-keygen -y -P ''" com a saída descartada, e nenhum byte da privada entra na resposta

  Scenario: par incompleto
    Given uma ".pub" sem a privada
    Then ela aparece como "só pública" e não pode ser escolhida para uma máquina
```

#### AC-012 — Criar uma chave ed25519

**Cobre**: US-003, FR-006, NFR-001

```gherkin
@US-003 @FR-006 @NFR-001 @AC-012
Feature: Nova chave

  Scenario: num terminal
    When o operador roda "machines keys create deploy --comment luiz@principal" num terminal
    Then o SetupVibe roda "ssh-keygen -t ed25519 -f ~/.ssh/deploy -C luiz@principal" com o terminal entregue a ele, e a frase é pedida pelo próprio "ssh-keygen"

  Scenario: nome existente
    Given "~/.ssh/deploy" já existe
    Then o command recusa e nunca sobrescreve

  Scenario: fora de terminal
    Given stdin não é um terminal
    Then o command sai com 2 e diz para criar num terminal, sem chamar o "ssh-keygen"
```

#### AC-013 — Instalar uma chave numa máquina

**Cobre**: US-003, FR-005, FR-007, FR-009, NFR-001

```gherkin
@US-003 @FR-005 @FR-007 @FR-009 @NFR-001 @AC-013
Feature: Instalar chave

  Scenario: máquina que já aceita outra chave
    When o operador roda "machines keys install web-1 --key ~/.ssh/deploy.pub --yes"
    Then o executor falso recebe o script idempotente com a chave pública no stdin, com "BatchMode=yes", e a máquina passa a usar a chave nova depois de um teste de entrada com ela

  Scenario: máquina só com senha
    Given a entrada por chave falha com "access"
    Then num terminal o "ssh" pede a senha ele mesmo, sem "sshpass" e sem o SetupVibe ler a senha; fora de terminal, a ação recusa com o command da CLI

  Scenario: já instalada
    Then a chave que já está em "authorized_keys" não é repetida e o resultado diz "já estava"
```

#### AC-014 — Tirar uma chave e a recusa da única

**Cobre**: US-003, FR-005, FR-007, NFR-003

```gherkin
@US-003 @FR-005 @FR-007 @NFR-003 @AC-014
Feature: Tirar chave

  Scenario: com outra chave que entra
    Given outra chave desta máquina entrou em "web-1" num teste feito agora
    When o operador roda "machines keys remove web-1 --key ~/.ssh/old.pub --confirm-name web-1"
    Then a linha exata sai do "authorized_keys" e a máquina passa a usar a chave testada

  Scenario: única chave
    Given nenhuma outra chave desta máquina entra em "web-1"
    Then o command recusa com o motivo "única chave de acesso" e nada é enviado

  Scenario: chave que não está lá
    Then o resultado diz "não estava" e nada muda
```

#### AC-015 — Primeira conexão com a impressão digital

**Cobre**: US-004, FR-008, NFR-003

```gherkin
@US-004 @FR-008 @NFR-003 @AC-015
Feature: Confiar na identidade

  Scenario: identidade desconhecida
    Given o endereço não está no "known_hosts"
    When o operador roda "machines trust web-1" num terminal
    Then a saída mostra o tipo e a impressão digital SHA256 de cada chave lida pelo "ssh-keyscan", explica como conferir com quem cuida da máquina e pede confirmação

  Scenario: confirmada
    When o operador confirma, ou passa "--fingerprint SHA256:..." igual à lida
    Then só as linhas confirmadas entram no "known_hosts" do usuário e a máquina guarda a impressão digital

  Scenario: fingerprint diferente
    Given "--fingerprint" diferente da lida
    Then nada é gravado e o command sai com o motivo
```

#### AC-016 — Identidade trocada

**Cobre**: US-004, FR-008, NFR-003, NFR-005

```gherkin
@US-004 @FR-008 @NFR-003 @NFR-005 @AC-016
Feature: Identidade trocada

  Scenario: leitura recusada
    Given o "known_hosts" tem outra chave para o endereço
    Then toda ação na máquina para com o motivo "identity-changed" e a explicação de "reasonHint", com o "ssh-keygen -R" entre aspas quando a porta não é 22

  Scenario: sem ignorar
    Then nenhum command, rota, tool ou tecla tem opção de seguir mesmo assim ou de apagar a chave antiga

  Scenario: trust não substitui
    Then "machines trust web-1" também recusa enquanto a chave antiga estiver no "known_hosts"
```

#### AC-017 — Verificação de host sempre ligada

**Cobre**: US-004, FR-008, FR-015, NFR-003

```gherkin
@US-004 @FR-008 @FR-015 @NFR-003 @AC-017
Feature: Opções do ssh

  Scenario: argv
    Then todo argv de "ssh" montado pelo módulo tem "-o StrictHostKeyChecking=yes", "-o UpdateHostKeys=no" e "-o ConnectTimeout=5" antes do destino, e nunca "accept-new", "no", "off" nem "UserKnownHostsFile=/dev/null"

  Scenario: config da pessoa
    Given um bloco do "~/.ssh/config" com "StrictHostKeyChecking no"
    Then a importação e o detalhe da máquina avisam a linha, e a conexão segue com a opção da linha de comando, que vence o arquivo (R-008)

  Scenario: identidade desconhecida em ação
    Given a máquina nunca foi confirmada
    Then a ação para com "identity-unknown" e aponta "machines trust"
```

#### AC-018 — Senha do servidor só no terminal

**Cobre**: US-004, FR-009, NFR-001

```gherkin
@US-004 @FR-009 @NFR-001 @AC-018
Feature: Login por senha

  Scenario: terminal
    Given a CLI ou a TUI num terminal
    Then o "ssh" recebe o terminal e pede a senha ele mesmo; o SetupVibe não lê, não guarda e não registra a senha

  Scenario: fora de terminal
    Then ações em lote, a API e o MCP usam "BatchMode=yes" e uma máquina só com senha aparece "precisa de chave" com o command de instalar a chave

  Scenario: sem atalho
    Then não existe "--password-stdin", "SSHPASS" nem "sshpass" no módulo Máquinas
```

#### AC-019 — Ler o estado de uma máquina

**Cobre**: US-005, FR-010, NFR-005

```gherkin
@US-005 @FR-010 @NFR-005 @AC-019
Feature: Estado

  Scenario: campos
    When o operador roda "machines status web-1 --json"
    Then a saída traz responde, sistema e versão, kernel, tempo ligada, núcleos e carga, memória total e livre, disco da raiz, atualizações pendentes, Docker, estado do Swarm, Tailscale com o estado e o ID do nó, e a hora da leitura

  Scenario: script fixo
    Then a leitura envia um único script fixo pelo stdin do "sh" remoto, sem sudo, e cada campo que o sistema não informa sai como nulo com o motivo

  Scenario: último estado
    Then o resumo da leitura fica na máquina e "machines list" mostra o último estado e a hora
```

#### AC-020 — Várias em paralelo, com limite e prazo

**Cobre**: US-005, FR-010, NFR-002, NFR-004

```gherkin
@US-005 @FR-010 @NFR-002 @NFR-004 @AC-020
Feature: Leitura em lote

  Scenario: limite
    Given doze máquinas
    Then no máximo oito leituras correm ao mesmo tempo, contadas pelo executor falso

  Scenario: prazo por máquina
    Given uma máquina que não responde
    Then ela sai "down" depois de 15 s no relógio falso e as outras terminam sem esperar por ela

  Scenario: falha isolada
    Then uma recusa por chave, uma identidade trocada e um erro do script aparecem cada um na sua máquina, e o código de saída é 0 quando todas foram lidas e 10 quando alguma falhou
```

#### AC-021 — Texto do servidor limpo

**Cobre**: US-005, FR-015, NFR-001, NFR-005

```gherkin
@US-005 @FR-015 @NFR-001 @NFR-005 @AC-021
Feature: Texto de terceiro

  Scenario: sequências de controle
    Given o servidor devolve um nome de sistema com "\u001b[31m" e "\u0007"
    Then a CLI, a TUI, a API e o MCP mostram o texto sem as sequências

  Scenario: segredos
    Given uma mensagem do servidor com "tskey-auth-abc" ou um valor marcado como senha
    Then o texto sai com "tskey-••••" e "••••"

  Scenario: tamanho
    Then cada campo de texto é cortado em 512 caracteres e cada mensagem de erro em 500
```

#### AC-022 — Plano da instalação do Tailscale

**Cobre**: US-006, FR-011, NFR-003

```gherkin
@US-006 @FR-011 @NFR-003 @AC-022
Feature: Plano do Tailscale

  Scenario: plano por máquina
    When o operador roda "machines tailscale install web-1 web-2" sem "--yes"
    Then a saída mostra para cada máquina o sistema, o método (repositório APT de pkgs.tailscale.com com a chave fixada), o sudo que será usado, a etiqueta e o vencimento da chave, e pede confirmação

  Scenario: credencial ausente
    Given sem a credencial da spec 0117
    Then o plano diz que falta conectar a credencial, com "tailscale credential connect", e nada roda

  Scenario: nada além do Tailscale
    Then o plano não fecha porta, não muda firewall, não muda o "sshd_config" e não desliga o SSH público
```

#### AC-023 — Entrada com chave de uso único pelo stdin

**Cobre**: US-006, FR-011, NFR-001, NFR-002

```gherkin
@US-006 @FR-011 @NFR-001 @NFR-002 @AC-023
Feature: Chave por máquina

  Scenario: uma chave para cada
    Given duas máquinas confirmadas
    Then "createEntryKey" falso é chamado duas vezes, com a descrição "setupvibe <nome>", e cada chave vai só no stdin da sessão SSH da sua máquina, para "tailscale up --auth-key=file:/dev/stdin --advertise-tags=tag:setupvibe"

  Scenario: credencial total fica aqui
    Then nenhum valor da credencial da spec 0117 aparece no stdin, no argv ou no ambiente das sessões SSH

  Scenario: chave não usada
    Given a instalação falha antes do "tailscale up"
    Then a chave daquela máquina é apagada com "deleteEntryKey" e nenhuma chave aparece em registro, plano ou resposta
```

#### AC-024 — Conferência, pulo e falha

**Cobre**: US-006, FR-011, NFR-004, NFR-005

```gherkin
@US-006 @FR-011 @NFR-004 @NFR-005 @AC-024
Feature: Resultado por máquina

  Scenario: já conectada
    Given o "tailscale status --json" remoto em "Running"
    Then a máquina é pulada com "já conectada", nenhuma chave é criada e o ID do nó é gravado como vínculo

  Scenario: conferida
    Then depois do "tailscale up" a máquina só sai "conectada" quando o status remoto está "Running" e o nó aparece em "listDevices"; o ID do nó vira vínculo

  Scenario: limite e prazo
    Then no máximo quatro máquinas instalam ao mesmo tempo, cada uma com prazo de 10 minutos, e uma que falha não para as outras
```

#### AC-025 — Usar o endereço da rede Tailscale

**Cobre**: US-006, FR-012, NFR-003

```gherkin
@US-006 @FR-012 @NFR-003 @AC-025
Feature: Trocar o endereço

  Scenario: teste antes
    When o operador roda "machines tailscale use-address web-1 --yes"
    Then o "ssh-keyscan" do endereço 100.x lê a mesma chave de host já confirmada, o teste de entrada com "BatchMode=yes" passa, e só então o endereço muda

  Scenario: endereço anterior
    Then o endereço antigo fica guardado e "machines edit web-1 --address <antigo>" volta, sem nada mudar na máquina

  Scenario: nome da rede
    When o operador passa "--dns"
    Then o endereço novo é o nome MagicDNS do nó em vez do IPv4
```

#### AC-026 — Sistemas fora do método oficial

**Cobre**: US-006, FR-011, FR-012, NFR-005

```gherkin
@US-006 @FR-011 @FR-012 @NFR-005 @AC-026
Feature: Sistema sem suporte

  Scenario: Arch e Omarchy
    Given a máquina informa "ID=arch"
    Then o plano recusa a instalação nela com o motivo (o Tailscale não publica método para o Arch) e segue com as outras

  Scenario: codename desconhecido
    Given um Debian ou Ubuntu cujo codename não tem repositório
    Then o plano recusa com o codename e o link de pkgs.tailscale.com

  Scenario: troca de endereço sem Tailscale
    Given a máquina sem nó na rede
    Then "use-address" recusa e aponta "machines tailscale install"
```

#### AC-027 — sudo remoto sem senha

**Cobre**: US-007, FR-013, NFR-005

```gherkin
@US-007 @FR-013 @NFR-005 @AC-027
Feature: sudo

  Scenario: root
    Given o usuário da máquina é root
    Then os passos rodam sem sudo

  Scenario: sudo sem senha
    Given "sudo -n true" remoto sai com 0
    Then os passos rodam com "sudo -n"

  Scenario: sem sudo
    Given o usuário não está no sudoers
    Then o plano diz "sem sudo" e a ação recusa a máquina com o motivo
```

#### AC-028 — sudo com senha num terminal

**Cobre**: US-007, FR-013, NFR-001

```gherkin
@US-007 @FR-013 @NFR-001 @AC-028
Feature: Senha do sudo

  Scenario: campo oculto
    Given "sudo -n true" remoto pede senha e a CLI roda num terminal
    Then o SetupVibe pede a senha do sudo daquela máquina num campo oculto e a envia como primeira linha do stdin de "sudo -S -k -p ''", antes da chave de entrada

  Scenario: só em memória
    Then a senha não vai para argv, ambiente, banco, registro nem resultado, e sai da memória ao fim da máquina

  Scenario: senha errada
    Then a máquina sai com o motivo "sudo" e a chave de entrada dela é apagada
```

#### AC-029 — sudo com senha pela web e pelo MCP

**Cobre**: US-007, FR-013, FR-016, FR-017

```gherkin
@US-007 @FR-013 @FR-016 @FR-017 @AC-029
Feature: sudo fora do terminal

  Scenario: web
    Given uma máquina que pede a senha do sudo
    Then a operação pela web recusa aquela máquina com a explicação e o command da CLI com Copiar, e segue com as outras

  Scenario: MCP
    Then a tool "machines_action" devolve a máquina recusada com o mesmo command e não aceita campo de senha

  Scenario: catálogo
    Then o catálogo de operações recusa "--sudo-stdin" e qualquer opção de senha para os commands de "machines"
```

#### AC-030 — Ligações com os outros módulos

**Cobre**: US-008, FR-014, FR-016, FR-018, FR-019

```gherkin
@US-008 @FR-014 @FR-016 @FR-018 @FR-019 @AC-030
Feature: Vínculos

  Scenario: detalhe
    When o operador roda "machines show web-1 --json"
    Then a saída traz os vínculos: nó do Swarm (ID), host do Ansible (projeto, ambiente, host), VM do Proxmox (conexão, nó, VMID) e nó do Tailscale (ID), cada um com o destino na web

  Scenario: web
    Then a página da máquina mostra cada vínculo como link para a página do nó, do host, da VM ou da máquina da rede, que já existem

  Scenario: TUI
    Then o detalhe da TUI lista os vínculos e a tecla "g" abre o módulo do vínculo escolhido
```

#### AC-031 — Argumentos escapados

**Cobre**: US-004, FR-015, NFR-003

```gherkin
@US-004 @FR-015 @NFR-003 @AC-031
Feature: Shell remoto

  Scenario: aspas
    Then todo valor posto num comando remoto passa por aspas simples com "'" trocado por "'\''", e o teste com "a'; rm -rf ~ #" chega ao executor falso como um argumento só

  Scenario: destino
    Then o destino do "ssh" vem depois de "--" e de todas as opções, e um endereço que começa com "-" nunca chega ao argv

  Scenario: scripts pelo stdin
    Then os scripts de leitura e de instalação vão pelo stdin de "sh -s" e nunca como argumento da linha de comando remota
```

#### AC-032 — API: leituras

**Cobre**: US-009, FR-016, NFR-001

```gherkin
@US-009 @FR-016 @NFR-001 @AC-032
Feature: API de leitura

  Scenario: rotas
    Then "GET /api/v1/machines", "/api/v1/machines/:name", "/api/v1/machines/keys" e "/api/v1/machines/import/:source" devolvem o mesmo JSON dos commands com "--json"

  Scenario: estado
    Then "GET /api/v1/machines/:name/status" devolve o último estado guardado e "POST /api/v1/operations" com "machines status" faz a leitura nova

  Scenario: sem segredo
    Then nenhuma resposta traz conteúdo de chave privada, senha ou chave de entrada
```

#### AC-033 — API: operações e recusas

**Cobre**: US-009, FR-016, NFR-003

```gherkin
@US-009 @FR-016 @NFR-003 @AC-033
Feature: Operações

  Scenario: permitidas
    Then "POST /api/v1/operations" aceita "machines add|edit|remove|import|trust|status|keys install|keys remove|tailscale install|tailscale use-address" com plano e confirmação

  Scenario: recusadas
    Then "machines keys create" é recusado no catálogo com a indicação da CLI, e as opções "--password-stdin", "--sudo-stdin" e "--reveal" são recusadas em qualquer command

  Scenario: confirmação de identidade
    Then "machines trust" pela web só grava com "--fingerprint" igual à lida no plano
```

#### AC-034 — MCP: lê e instala o Tailscale

**Cobre**: US-009, FR-017, NFR-006

```gherkin
@US-009 @FR-017 @NFR-006 @AC-034
Feature: MCP

  Scenario: leitura
    Then a tool "machines" lê a lista, uma máquina, as chaves públicas sem caminho de privada e o estado, por stdio e HTTP

  Scenario: Tailscale
    Then a tool "machines_action" com "action: tailscale-install" devolve o plano por padrão e roda só com "confirm: true"

  Scenario: leitura nova do estado
    Then "machines_action" com "action: status" lê de novo, sem confirmação, porque só lê
```

#### AC-035 — MCP: o que não existe

**Cobre**: US-009, FR-017, NFR-003

```gherkin
@US-009 @FR-017 @NFR-003 @AC-035
Feature: Limites do MCP

  Scenario: ações ausentes
    Then o MCP não tem ação para adicionar, editar, remover, importar, confirmar identidade, criar, instalar ou tirar chave, nem para trocar o endereço

  Scenario: identidade desconhecida
    Given uma máquina sem identidade confirmada
    Then a leitura e a instalação pelo MCP recusam a máquina e apontam a confirmação pela CLI, pela TUI ou pela web

  Scenario: paridade declarada
    Then o teste de paridade lista essas ausências como exceções de DEC-008
```

#### AC-036 — Web: lista e máquina

**Cobre**: US-009, FR-018, NFR-007

```gherkin
@US-009 @FR-018 @NFR-007 @AC-036
Feature: Web

  Scenario: lista
    Then "/machines" mostra a tabela em largura total com a coluna ID, o resumo (respondem, não respondem, sem identidade, com Tailscale) e a seleção de várias

  Scenario: máquina
    Then "/machines/web-1" mostra os dados, o último estado com medidores, os vínculos e as ações; "/machines/web-1/edit" e "/machines/web-1/remove" são páginas próprias

  Scenario: adicionar
    Then "/machines/new" tem o formulário com ajuda e erro no campo
```

#### AC-037 — Web: chaves, importar, identidade e Tailscale

**Cobre**: US-009, FR-006, FR-007, FR-018, NFR-007

```gherkin
@US-009 @FR-006 @FR-007 @FR-018 @NFR-007 @AC-037
Feature: Páginas de ação

  Scenario: chaves
    Then "/machines/keys" lista as chaves; "/machines/keys/new" mostra o command da CLI com Copiar; "/machines/web-1/keys/install" e "/machines/web-1/keys/remove" têm plano e confirmação

  Scenario: importar e identidade
    Then "/machines/import" escolhe a origem, "/machines/import/<origem>" mostra a prévia com marcar, e "/machines/web-1/trust" mostra a impressão digital e o botão Confirmar

  Scenario: Tailscale
    Then "/machines/tailscale" instala nas máquinas marcadas, com o plano por máquina e o andamento, e "/machines/web-1/tailscale" instala numa e troca o endereço
```

#### AC-038 — Web: endereços e textos

**Cobre**: US-009, FR-018, NFR-006, NFR-007

```gherkin
@US-009 @FR-018 @NFR-006 @NFR-007 @AC-038
Feature: Endereços e textos

  Scenario: sem consulta
    Then nenhuma rota nova tem "?" nem parâmetro de consulta, e a seleção de várias vive no estado da página

  Scenario: palavras
    Then os textos novos da web não têm "senha" nem "password"; a senha do servidor e a do sudo aparecem como "acesso pelo terminal"

  Scenario: mockup e Storybook
    Then cada página tem o estado no mockup com dados falsos e cada componente novo tem story
```

#### AC-039 — TUI: lista e ações

**Cobre**: US-009, FR-019, NFR-006

```gherkin
@US-009 @FR-019 @NFR-006 @AC-039
Feature: TUI

  Scenario: módulo
    Then a tela Máquinas tem as visões Lista e Chaves, com cartões de resumo, medidores e a seleção de três sinais, sem dígito próprio, aberta pela Home e pela paleta

  Scenario: teclas
    Then na Lista "n" adiciona, "i" importa, "e" edita, "R" remove, "c" confirma a identidade, "u" lê o estado, "space" e "a" marcam, "t" instala o Tailscale, "w" troca o endereço, "k" instala chave e "enter" abre o detalhe

  Scenario: ação
    Then cada ação mostra o plano, a mesma tecla confirma, e o andamento aparece por máquina
```

#### AC-040 — TUI: chaves e terminal

**Cobre**: US-009, FR-006, FR-009, FR-019, NFR-001

```gherkin
@US-009 @FR-006 @FR-009 @FR-019 @NFR-001 @AC-040
Feature: TUI e terminal

  Scenario: nova chave
    Then na visão Chaves "n" suspende a tela, roda o "ssh-keygen" com o terminal e volta, qualquer que seja o fim

  Scenario: senha do servidor
    Then instalar chave numa máquina só com senha suspende a tela e entrega o terminal ao "ssh"

  Scenario: senha do sudo
    Then o campo da senha do sudo é oculto, sem eco, e o valor sai da memória ao fim da ação
```

#### AC-041 — Manuais nas quatro edições

**Cobre**: US-009, FR-020, NFR-006

```gherkin
@US-009 @FR-020 @NFR-006 @AC-041
Feature: Manuais

  Scenario: commands
    Then "remote/docs", "server/docs", "linux/docs" e "omarchy/docs", em português e em "en/", descrevem os commands, as opções, as tools, as rotas, as telas, as teclas e os códigos de saída novos

  Scenario: conceito
    Then "docs/conceitos/maquinas.md" e "docs/en/concepts/machines.md" explicam a lista, a regra de juntar origens, a identidade SSH e a chave de uso único do Tailscale em linguagem simples

  Scenario: identidade trocada
    Then o manual explica o que fazer quando a identidade muda, sem ensinar a desligar a verificação
```

#### AC-042 — Edições sem o módulo

**Cobre**: US-009, FR-016, FR-019, FR-020, NFR-006

```gherkin
@US-009 @FR-016 @FR-019 @FR-020 @NFR-006 @AC-042
Feature: Edições

  Scenario: quatro edições
    Then o command "machines", a tela, as rotas e as tools existem só em "remote", "server", "linux" e "omarchy"

  Scenario: outras edições
    Then macOS, Windows e WSL não registram o command nem a tela, e a rota responde 404 como as dos outros módulos ausentes

  Scenario: teclas da TUI
    Then os dígitos dos outros módulos não mudam com a tela nova, nas quatro edições
```

#### AC-043 — Testes sem rede

**Cobre**: US-005, FR-010, FR-011, NFR-002, NFR-004

```gherkin
@US-005 @FR-010 @FR-011 @NFR-002 @NFR-004 @AC-043
Feature: Isolamento dos testes

  Scenario: executor
    Then todos os testes do módulo injetam o executor de SSH, o transporte da API do Tailscale e o relógio, e "Bun.spawn" real falha se for chamado

  Scenario: prazo no relógio falso
    Then os prazos de 15 s e de 10 minutos são provados no relógio falso, sem esperar

  Scenario: cancelar
    Then interromper uma leitura em lote fecha as sessões abertas e devolve as máquinas lidas até ali
```

#### AC-044 — Troca de endereço recusada

**Cobre**: US-006, FR-012, NFR-003, NFR-004

```gherkin
@US-006 @FR-012 @NFR-003 @NFR-004 @AC-044
Feature: Troca recusada

  Scenario: chave de host diferente
    Given o endereço 100.x devolve outra chave de host
    Then a troca recusa com "identity-changed" e o endereço não muda

  Scenario: entrada falha
    Given o teste de entrada pelo endereço novo falha
    Then o endereço antigo fica, com o motivo do teste

  Scenario: prazo
    Then o teste tem o mesmo prazo de 15 s da leitura
```

#### AC-045 — Ajuda embutida e cobertura

**Cobre**: US-009, FR-020, NFR-006

```gherkin
@US-009 @FR-020 @NFR-006 @AC-045
Feature: Documentação embutida

  Scenario: skill
    Then "setupvibe server --skill" traz os commands de "machines" em português e inglês

  Scenario: cobertura
    Then "bun run docs:coverage" fica em 100% com os commands, as opções e as tools novas

  Scenario: help
    Then cada command novo tem descrição, exemplos e códigos de saída no "--help"
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `machines add|edit|remove|list|show` devem gravar, mudar, tirar e ler máquinas com nome, endereço, usuário, porta (22 por padrão), caminho da chave, etiquetas, apelido do `~/.ssh/config`, origem e último estado; remover pede `--confirm-name` e não manda nada à máquina.
- **FR-002**: A migration `0011_machines` do `service.db` deve criar `machines` e `machine_origins` sem nenhuma coluna de segredo, com o caminho da chave e nunca o conteúdo.
- **FR-003**: `machines import <ssh-config|tailscale|swarm|ansible|proxmox>` deve mostrar a prévia sem abrir SSH (novas, já presentes, vínculos e sem endereço) e gravar só as escolhidas com `--pick` ou `--all` e `--yes`; o `~/.ssh/config` é só lido.
- **FR-004**: A importação deve reconhecer a mesma máquina pela regra, nesta ordem: o mesmo ID de nó do Tailscale; o endereço sem caixa e sem ponto final mais a porta; o endereço de uma máquina igual a um endereço da rede Tailscale ou ao nome MagicDNS de um nó. Identidade SSH igual com endereços diferentes só gera aviso.
- **FR-005**: `machines keys list` deve listar os pares de `~/.ssh` com tipo, impressão digital SHA256, comentário, frase de proteção, presença no ssh-agent e máquinas que usam, sem ler a chave privada para nenhuma saída.
- **FR-006**: `machines keys create <nome>` deve rodar `ssh-keygen -t ed25519` num terminal da CLI ou da TUI, com a frase pedida pelo próprio `ssh-keygen`, e nunca sobrescrever um arquivo.
- **FR-007**: `machines keys install|remove <máquina> --key <arquivo>` deve instalar a chave pública com o script idempotente e testar a entrada com ela, e tirar só a linha exata, recusando tirar a única chave desta máquina que entra lá, conferida por um teste feito na hora com outra chave.
- **FR-008**: `machines trust <nome>` deve ler as chaves de host com `ssh-keyscan`, mostrar o tipo e a impressão digital, gravar no `known_hosts` do usuário só o que a pessoa confirmar (ou o `--fingerprint` igual), recusar identidade trocada sem opção de ignorar, e todo `ssh` do módulo deve levar `StrictHostKeyChecking=yes`.
- **FR-009**: O login por senha do servidor só acontece num terminal da CLI ou da TUI, com o `ssh` pedindo a senha ele mesmo; fora de terminal, o módulo usa `BatchMode=yes` e não tem `sshpass`, `SSHPASS` nem `--password-stdin`.
- **FR-010**: `machines status [nomes|--tag|--all]` deve ler cada máquina com um script fixo pelo stdin de `sh -s`, sem sudo, no máximo oito ao mesmo tempo, com prazo de 15 s por máquina, guardar o resumo como último estado e sair com 0 ou 10 (`PARTIAL`).
- **FR-011**: `machines tailscale install [nomes|--tag]` deve montar o plano por máquina, pular quem já está conectado, instalar pelo repositório APT de `pkgs.tailscale.com` com a chave fixada do catálogo em Debian e Ubuntu, recusar os outros sistemas, criar uma chave de uso único por máquina com `createEntryKey` e entregá-la só pelo stdin a `tailscale up --auth-key=file:/dev/stdin --advertise-tags=tag:setupvibe`, conferir no fim pelo status remoto e por `listDevices`, apagar a chave não usada, com no máximo quatro ao mesmo tempo e prazo de 10 minutos por máquina.
- **FR-012**: `machines tailscale use-address <nome>` deve trocar o endereço para o IPv4 da rede Tailscale (ou o nome MagicDNS com `--dns`) só depois de ler a mesma chave de host no endereço novo e de um teste de entrada, guardando o endereço anterior.
- **FR-013**: O sudo remoto deve usar nada para root, `sudo -n` quando `sudo -n true` passa, e, quando o servidor pede senha, um campo oculto só na CLI e na TUI num terminal, com a senha na primeira linha do stdin de `sudo -S -k -p ''`; a web e o MCP recusam a máquina com o command da CLI.
- **FR-014**: Cada máquina deve guardar os vínculos com o nó do Swarm, o host do Ansible, a VM ou o container do Proxmox e o nó do Tailscale, mostrados no detalhe com o destino em cada superfície.
- **FR-015**: Todo texto vindo da máquina deve sair sem sequência de controle e com segredos mascarados, cortado em 512 caracteres por campo; todo valor enviado ao shell remoto deve ir entre aspas simples escapadas, os scripts pelo stdin, e nome, endereço e usuário começando com `-` devem ser recusados.
- **FR-016**: A API do serviço deve ler em `GET /api/v1/machines`, `/api/v1/machines/:name`, `/api/v1/machines/:name/status`, `/api/v1/machines/keys` e `/api/v1/machines/import/:source`, aceitar as mudanças em `POST /api/v1/operations`, recusar `machines keys create` e as opções de senha no catálogo e descrever tudo no OpenAPI.
- **FR-017**: O MCP deve registrar `machines` (leitura da lista, de uma máquina, das chaves públicas e do estado) e `machines_action` (`status` e `tailscale-install`, a segunda com plano por padrão e `confirm: true`), por stdio e HTTP, nas quatro edições.
- **FR-018**: A web deve ter o módulo Máquinas com as visões Lista e Chaves e as páginas de máquina, adicionar, editar, remover, importar, prévia por origem, confirmar a identidade, instalar e tirar chave, instalar o Tailscale numa e em várias, cada uma com caminho próprio, mockup e Storybook.
- **FR-019**: A TUI deve ter a tela Máquinas com as visões Lista e Chaves, o detalhe com os vínculos, os formulários e as ações com plano, confirmação, andamento por máquina e resultado, sem dígito próprio.
- **FR-020**: Os manuais de `remote`, `server`, `linux` e `omarchy` em português e inglês, `docs/comandos.md`, `docs/user/12-servico-web-api-e-mcp.md` e as páginas de conceito novas devem documentar commands, opções, tools, rotas, telas, teclas e códigos de saída.

#### Não funcionais

- **NFR-001**: conteúdo de chave privada, senha do servidor, senha do sudo, credencial do Tailscale e chave de entrada nunca aparecem em argv, ambiente do processo, banco, corpo de operação, plano, histórico de operações, registro, resposta da API, tela da web, tela da TUI nem resultado do MCP. **Verificação**: varredura dos valores marcados em todas as saídas nos testes de AC-004, AC-011, AC-013, AC-018, AC-023, AC-028 e AC-032.
- **NFR-002**: nenhum teste abre conexão SSH, chama a API do Tailscale ou roda o cliente real: executor de SSH, transporte e relógio falsos injetados. **Verificação**: os testes rodam com `Bun.spawn` e `fetch` trocados por funções que falham (AC-043).
- **NFR-003**: nada tira o acesso em silêncio: a verificação de host nunca é desligada; o `known_hosts` só cresce por confirmação; a única chave de acesso não sai; remover pede o nome; nada mexe em porta, firewall ou `sshd_config`. **Verificação**: testes de recusa em AC-003, AC-014, AC-015, AC-016, AC-017, AC-022, AC-025 e AC-044.
- **NFR-004**: no máximo oito leituras e quatro instalações ao mesmo tempo, com prazo de 15 s por leitura e 10 minutos por instalação; uma máquina que falha não segura as outras. **Verificação**: AC-020, AC-024, AC-043 e AC-044 no relógio falso.
- **NFR-005**: todo erro tem causa e próximo passo: `access`, `sudo`, `identity-changed`, `identity-unknown`, `unreachable`, `needs-key`, `unsupported-system` e `no-credential`, com a solução de `reasonHint` quando existe. **Verificação**: AC-001, AC-002, AC-016, AC-019, AC-024, AC-026 e AC-027.
- **NFR-006**: paridade: o teste de paridade cobre os commands novos nas quatro edições com rota, tool e tecla e declara as exceções de DEC-008 e DEC-009; os manuais ficam com cobertura de 100%. **Verificação**: `shared/tests/machines-mcp.test.ts` e `bun run docs:coverage`.
- **NFR-007**: a web nova não usa `?` nem parâmetro de consulta, e os textos dela não usam "senha" nem "password". **Verificação**: teste em `web/tests/modules/machines.test.tsx` que percorre as rotas e os textos.

#### Erros e casos-limite

- `~/.ssh/config` com `Include` em laço → cada arquivo é lido uma vez; mais
  de 16 arquivos ou de 1 MiB no total → a prévia para com o motivo.
- Apelido do `~/.ssh/config` com `ProxyJump` ou `ProxyCommand` → aceito,
  porque a conexão usa o apelido; o detalhe mostra que há um salto.
- Duas origens com o mesmo nome e máquinas diferentes → a segunda recebe o
  sufixo `-2` na prévia e a pessoa pode trocar o nome com `--rename`.
- Máquina com o endereço de uma VM do Proxmox que mudou de IP → o vínculo
  fica e o detalhe mostra o endereço novo do Proxmox ao lado, sem trocar
  sozinho.
- `ssh-keyscan` sem resposta em 5 s → `unreachable`, nada gravado.
- `known_hosts` com linhas cifradas (`HashKnownHosts yes`) → a busca usa
  `ssh-keygen -F`, que entende as duas formas; a linha nova segue a forma
  em uso no arquivo.
- `known_hosts` ausente → criado com 0600 só na primeira confirmação.
- Chave escolhida com frase e fora do ssh-agent → ações em lote recusam a
  máquina com `needs-agent` e o command `ssh-add`; num terminal, o `ssh`
  pede a frase.
- Máquina lida com sucesso mas sem `/proc` (container sem `/proc` completo)
  → campos nulos com o motivo; a leitura não falha por isso.
- `apt` travado por outra instalação → atualizações pendentes como nulo com
  "apt ocupado"; a instalação do Tailscale espera o lock até o prazo,
  como `DPkg::Lock::Timeout` já faz.
- Tailscale instalado e parado (`NeedsLogin`) → não é pulado: entra com a
  chave; `Stopped` com o login feito → pulado com "conectado e desligado",
  porque ligar é decisão da pessoa.
- `tailscale up` remoto sem a forma `file:` (cliente antigo) → recusa com o
  motivo e a versão; nunca passa a chave por argumento.
- Máquina principal sem `ssh`, `ssh-keyscan` ou `ssh-keygen` → as ações
  recusam com `setupvibe install openssh-client` como próximo passo.
- Interromper com Ctrl+C → as sessões abertas fecham e as chaves de
  entrada ainda não usadas são apagadas.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

| Especialista | Modo | Sinal que o puxou | Fases |
| --- | --- | --- | --- |

Não se aplica: um subagente por lote, com revisão do orquestrador.

#### Contexto existente

- Classificação da saída do `ssh` e as explicações (`classify`,
  `reasonHint`, `identityWarnings` em `shared/ansible/connect.ts`).
- Script idempotente de chave (`COPY_ID_REMOTE` em
  `shared/ops/maintenance.ts`), reaproveitado sem o `accept-new`.
- Repositório do Tailscale com a chave fixada (`tailscalePackages` em
  `shared/init/remote-network.ts`).
- Chave de uso único e máquinas da rede (`createEntryKey`,
  `deleteEntryKey`, `listDevices` da spec 0117).
- Banco (`openServiceDb`, migrations em `migrations/service/`) e o modelo
  de tabela sem segredo de `shared/proxmox/connections.ts`.
- Catálogo de operações, `BLOCKED_OPTIONS` e a tabela de paridade.

#### Arquitetura e módulos

- `shared/machines/store.ts`: validação, leitura e gravação de `machines` e
  `machine_origins`, e os vínculos.
- `shared/machines/sources.ts`: as cinco origens, a prévia e a regra de
  juntar (FR-004).
- `shared/machines/ssh.ts`: o executor injetado (`SshRunner`), o argv com
  as opções fixas, as aspas, a limpeza do texto, o `ssh-keyscan`, a busca
  no `known_hosts` e a confirmação.
- `shared/machines/keys.ts`: as chaves locais, a criação pelo `ssh-keygen`,
  instalar e tirar com a recusa da única.
- `shared/machines/status.ts`: o script fixo, a leitura dos campos e o
  conjunto limitado com prazo.
- `shared/machines/sudo.ts`: o modo de sudo de cada máquina e o prefixo do
  stdin com a senha.
- `shared/machines/tailscale.ts`: o plano, a instalação, a entrada com a
  chave da 0117, a conferência e a troca de endereço.
- `shared/commands/machines.ts`: os commands, registrados nas quatro
  edições em `shared/core/cli/commands.ts`.

#### Migrations

- `migrations/service/0011_machines.ts`: tabela `machines` (`name` PK,
  `address`, `user`, `port`, `key_path`, `ssh_alias`, `tags` JSON,
  `host_fingerprint`, `previous_address`, `last_state` JSON, `last_checked_at`,
  `created_at`, `updated_at`) e `machine_origins` (`machine` FK com
  `ON DELETE CASCADE`, `kind` em `manual|ssh-config|tailscale|swarm|ansible|proxmox`,
  `ref` texto, `imported_at`, PK `machine, kind, ref`), índice em
  `lower(address), port`. A tarefa `[MIGRATION]` aplica no banco de teste e
  registra a consulta de estado; `.specsfy/DATABASE.md` é atualizado.

#### Models

Sem ORM. Tipos `Machine`, `MachineOrigin`, `MachineState` e `LocalKey` em
`shared/machines/store.ts` e `keys.ts`.

#### Controllers e casos de uso

Rotas de leitura em `shared/service/api/routes/machines.ts` (novo), ligado
no roteador como as rotas de `modules.ts`; mudanças em
`POST /api/v1/operations` pelo catálogo.

#### Views e experiência

Web: `MachinesView`, `MachineKeysView`, `MachinePage`, `MachineNewPage`,
`MachineEditPage`, `MachineRemovePage`, `MachinesImportPage`,
`MachinesImportSourcePage`, `MachineTrustPage`, `MachineKeyInstallPage`,
`MachineKeyRemovePage`, `MachineKeyNewPage`, `MachinesTailscalePage` e
`MachineTailscalePage` em `web/src/modules/machines/`. TUI:
`shared/tui/machines.ts` e `shared/tui/machines-data.ts`.

#### Queries e repositórios

`shared/machines/store.ts` lê e grava pelo `openServiceDb`; leituras sem
banco devolvem lista vazia, como no Proxmox.

#### Jobs e processamento assíncrono

Não há fila. A leitura em lote e a instalação do Tailscale rodam dentro do
command, com o conjunto limitado e o progresso por máquina; pela web, a
operação segue o andamento do registro de operações (spec 0031).

#### Estrutura de arquivos

```text
migrations/service/{0011_machines,index}.ts
shared/machines/{store,sources,ssh,keys,status,sudo,tailscale}.ts
shared/commands/machines.ts, shared/core/cli/commands.ts
shared/service/api/routes/machines.ts
shared/service/api/{router,operations/catalog,openapi}.ts
shared/mcp/{machines,tools}.ts, shared/parity.ts
shared/core/tui/screens/{ids,index}.ts
shared/tui/{machines,machines-data,i18n}.ts
shared/tests/machines-{store,import,keys,connect,status,tailscale,sudo,api,mcp,docs}.test.ts
shared/tests/tui-machines.test.ts, shared/tests/tui-frames/machines-*.txt
web/src/modules/machines/*.tsx, web/src/modules/machines/messages.ts
web/src/components/machines/*.tsx e *.stories.tsx
web/src/app/{modules,App}.tsx
web/tests/modules/machines.test.tsx
mockup/data/machines.ts, mockup/routes.json
```

### 9. Modelo de dados

#### Entidades

| Entidade | Identidade | Atributos e regras | Relações |
| --- | --- | --- | --- |
| Máquina | `name` | endereço, usuário, porta, caminho da chave, apelido, etiquetas, impressão digital confirmada, endereço anterior, último estado e hora; nenhum segredo | tem origens e vínculos |
| Origem | `machine`, `kind`, `ref` | `ref` é o apelido, o ID do nó do Tailscale, o ID do nó do Swarm, `projeto/ambiente/host` ou `conexão/nó/vmid` | pertence a uma máquina; apaga junto |
| Chave local | caminho em `~/.ssh` | tipo, impressão digital, comentário, frase, ssh-agent; lida do disco a cada pedido | usada por máquinas |
| Estado | máquina e hora | campos de FR-010; só o último fica | pertence a uma máquina |

#### Estados e transições

| Entidade | Estado atual | Evento | Próximo estado | Invariantes |
| --- | --- | --- | --- | --- |
| Máquina | identidade desconhecida | trust confirmado | identidade confirmada | `known_hosts` cresce só aqui |
| Máquina | identidade confirmada | chave de host diferente | identidade trocada | toda ação para; sem ignorar |
| Máquina | sem Tailscale | instalação conferida | na rede Tailscale | vínculo com o ID do nó |
| Máquina | na rede Tailscale | use-address com teste | endereço da rede | endereço anterior guardado |
| Máquina | qualquer | remove com o nome | ausente | nada é enviado à máquina |

#### Migração e retenção

A migration `0011_machines` cria as duas tabelas sem tocar nas outras. Só
o último estado de cada máquina fica; o histórico de ações é da spec 0119.

### 10. Interfaces e contratos

#### Interface para pessoas

- **Há interface para pessoas**: Sim. Módulo Máquinas na web, com as visões
  Lista e Chaves e as páginas de ação; tela Máquinas na TUI, com as mesmas
  visões, o detalhe e as ações.

#### Stack e convenções de interface

- Web: React 19, Tailwind 4, componentes de `web/src/components`,
  roteamento do `wouter` em `web/src/app/App.tsx`, visões de
  `web/src/app/modules.ts` e i18n existente. TUI: `TUI.md` da raiz do Hub,
  tokens de tema, formulários e chips do núcleo em `shared/core/tui/`.
- Telas atuais preservadas: o módulo Máquina (esta máquina) e a visão
  Máquinas do Tailscale (peers do cliente local) não mudam. O módulo novo
  se chama Máquinas, com a linha de apoio "outras máquinas que você
  gerencia por SSH", para não confundir com Máquina (DEC-003).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/machines` | visão Lista: tabela das máquinas com a coluna ID, resumo e seleção de várias |
| `/machines/keys` | visão Chaves: chaves desta máquina e quais máquinas usam |
| `/machines/keys/new` | command da CLI para criar a chave, com Copiar |
| `/machines/new` | formulário de adicionar |
| `/machines/import` | escolha da origem |
| `/machines/import/:source` | prévia da origem, com marcar e Importar |
| `/machines/tailscale` | instalar o Tailscale nas máquinas marcadas, com plano por máquina e andamento |
| `/machines/:name` | máquina: dados, último estado, vínculos e ações |
| `/machines/:name/edit` | formulário de editar |
| `/machines/:name/remove` | nome digitado e o aviso de que nada muda na máquina |
| `/machines/:name/trust` | impressão digital lida e Confirmar |
| `/machines/:name/keys/install` | escolha da chave, plano e confirmação |
| `/machines/:name/keys/remove` | escolha da chave, nome digitado e a recusa da única |
| `/machines/:name/tailscale` | instalar nesta máquina e trocar para o endereço da rede |
| Tela Máquinas (TUI) | as mesmas visões, formulários e ações |

#### Fluxo de informação e navegação

- `/machines` → Adicionar → `/machines/new` → salvar → `/machines/<nome>`.
  Breadcrumb: Máquinas › Nova.
- `/machines` → Importar → `/machines/import` → origem →
  `/machines/import/<origem>` → marcar → Importar → resultado → `/machines`.
  Breadcrumb: Máquinas › Importar › nome da origem.
- `/machines` → linha → `/machines/<nome>` → Confirmar identidade →
  `/machines/<nome>/trust` → Confirmar → volta. Breadcrumb: Máquinas ›
  nome da máquina › Identidade.
- `/machines` → marcar várias → Instalar o Tailscale → `/machines/tailscale`
  → plano por máquina → Confirmar → andamento → resultado.
- `/machines/keys` → linha da chave → máquinas que usam; Nova chave →
  `/machines/keys/new`.
- TUI: `Tab` entre Lista e Chaves → `j`/`k` → tecla da ação → plano →
  mesma tecla confirma → andamento → resultado.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Máquinas — **Destino**:
  `/machines`, nas edições remote, server, linux e omarchy, sem dígito.
- **Menu**: filhos do item Máquinas — **Rótulo**: Lista e Chaves —
  **Destino**: `/machines` e `/machines/keys`.
- **Menu**: cabeçalho da visão Lista — **Rótulo**: Adicionar, Importar,
  Ler o estado e Instalar o Tailscale — **Destino**: `/machines/new`,
  `/machines/import`, a operação `machines status` e `/machines/tailscale`.
- **Menu**: cabeçalho da visão Chaves — **Rótulo**: Nova chave —
  **Destino**: `/machines/keys/new`.
- **Menu**: Home e paleta da TUI — **Rótulo**: Máquinas — **Destino**: a
  tela Máquinas.

#### Formulários e ações

- Adicionar e editar (páginas): nome, endereço, usuário, porta, chave
  (lista das chaves locais com par completo), etiquetas; ajuda por campo;
  erro no próprio campo; Salvar.
- Remover (página): nome digitado com o nome esperado no rótulo; o aviso de
  que a máquina e o `known_hosts` não mudam.
- Prévia de importação (página): tabela com marcar, coluna de situação
  (nova, já presente, sem endereço, nome repetido), campo de endereço nas
  sem endereço; Importar liberado com uma marcada.
- Confirmar identidade (página): tipo e impressão digital de cada chave,
  como conferir, Confirmar e Cancelar; identidade trocada mostra só a
  explicação.
- Instalar e tirar chave (páginas): escolha da chave, plano, nome digitado
  para tirar; máquina que só entra com senha mostra o command da CLI.
- Tailscale (páginas): plano por máquina com sistema, método, sudo e
  situação (instalar, pular, recusar com motivo); Confirmar; andamento por
  máquina; resultado; na página de uma máquina, Usar o endereço da rede com
  o teste.

#### Composição e disposição

As visões seguem os módulos existentes: `PageHeader` do grupo Máquinas,
faixa de resumo com medidores (respondem, não respondem, sem identidade,
com Tailscale) e conteúdo em largura total. A Lista usa `DataGrid` com a
coluna ID, a seleção e o estado com símbolo, cor e palavra. A página da
máquina usa `Facts` para os dados, medidores de CPU, memória e disco, e uma
lista de vínculos. As páginas de formulário ficam numa coluna de até 40 rem,
com o plano num painel abaixo antes da ação. Em 390 px a tabela vira
cartões e as ações vão para um menu.

#### Blocos React e componentes selecionados

| Tela | Bloco React | Responsabilidade | Arquivo previsto | Componente ou composição | Origem | Reuso ou extensão |
| --- | --- | --- | --- | --- | --- | --- |
| Lista | `MachinesTable` | máquinas com seleção | `web/src/components/machines/MachinesTable.tsx` | `DataGrid`, `StatusBadge` | próprio | novo, com story |
| Máquina | `MachineStatePanel` | último estado com medidores | `web/src/components/machines/MachineStatePanel.tsx` | `Facts`, `Meter` | próprio | novo, com story |
| Máquina | `MachineLinks` | vínculos com os outros módulos | `web/src/components/machines/MachineLinks.tsx` | `Card` | `web/src/components/ui` | novo, com story |
| Identidade | `HostFingerprint` | impressão digital e confirmação | `web/src/components/machines/HostFingerprint.tsx` | `Alert`, `Copy` | `web/src/components/ui` | novo, com story |
| Importar | `ImportPreview` | prévia com marcar | `web/src/components/machines/ImportPreview.tsx` | `DataGrid`, `Checkbox` | próprio | novo, com story |
| Tailscale e ações | `MachinePlan` | plano e andamento por máquina | `web/src/components/machines/MachinePlan.tsx` | `Card`, `Progress` | próprio | novo, com story |
| Chaves | `LocalKeysTable` | chaves desta máquina | `web/src/components/machines/LocalKeysTable.tsx` | `DataGrid` | próprio | novo, com story |

- Os componentes existentes de `web/src/components` vêm antes de qualquer
  novo; cada novo entra em `INTERFACE.md` com consumidores e story;
  `CliCommandCard` da spec 0117 é reaproveitado.

#### Estados e acessibilidade

- Carregando, vazio (sem máquinas, com o caminho para Adicionar e
  Importar), origem indisponível com o motivo, identidade desconhecida,
  identidade trocada, precisa de chave, sudo pelo terminal, sistema sem
  suporte, sem credencial do Tailscale, plano, plano recusado, executando
  por máquina, erro por máquina e resultado.
- A linha da tabela é link por mouse e teclado; a caixa de marcar tem nome
  acessível com o nome da máquina. A impressão digital é texto selecionável
  com Copiar e anúncio numa região viva. O andamento por máquina usa uma
  região viva educada.
- O Breadcrumb mostra Máquinas, a visão e a página atual, com
  `aria-current="page"`.

#### Contrato CRUD

- **Operações**: listar, consultar, criar, editar, apagar
- As telas usam o mesmo `PageHeader` reutilizável do módulo Máquinas.
- **listar**: DataGrid em largura total com a coluna ID na visão Lista — Tarefa: T058
- **consultar**: a linha é link por mouse e teclado e abre a página da máquina — Tarefa: T058
- **criar**: Adicionar no cabeçalho da Lista abre o formulário de criar em `/machines/new` — Tarefa: T058
- **editar**: Editar na página da máquina abre o formulário em `/machines/:name/edit` com os valores atuais — Tarefa: T058
- **apagar**: ação independente de remover em `/machines/:name/remove`, com o nome digitado e o aviso de consequência — Tarefa: T058

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas `terminal`,
  `night` e `day`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-016 e FR-017. As leituras devolvem o mesmo JSON dos commands
com `--json`; as mudanças passam pelo catálogo de operações, sem rota de
valor, porque nenhum segredo entra por esta spec pela web.

#### APIs externas utilizadas

- OpenSSH desta máquina: `ssh`, `ssh-keyscan -T 5`, `ssh-keygen -l`, `-F`,
  `-y -P ''` e `-t ed25519`, `ssh -G` para resolver o apelido, `ssh-add -l`.
- Shell remoto `sh -s` de cada máquina, com os scripts pelo stdin.
- Spec 0117: `createEntryKey`, `deleteEntryKey` e `listDevices`.
- Cliente do Docker Engine da spec 0114 para os nós; transporte do
  Proxmox da spec 0090 para as VMs e o agente (S-003); leitura do
  inventário do Ansible da spec 0109.
- Repositório APT de `pkgs.tailscale.com` pelo catálogo do SetupVibe, no
  servidor remoto.

#### Documentação das APIs consultadas

Manuais e páginas da seção 2, resumidos em
`research/ssh-e-tailscale-2026-12-29.md`. O que eles não confirmam está em
S-001 a S-004.

#### Eventos e outros contratos

- Contrato com a spec 0119: `resolveTarget(nome, deps)` devolve o argv do
  `ssh` com as opções fixas e recusa identidade desconhecida ou trocada;
  `sudoMode(máquina, deps)` devolve `root`, `nopasswd`, `password` ou
  `none`; `runOnMachines(alvos, tarefa, { limit, deadlineMs }, deps)` roda
  o conjunto limitado com progresso por máquina.
- Nenhum evento novo; as operações usam o registro existente.

### 11. Estratégia TDD

- **Unidade**: validação, regra de juntar, argv do `ssh`, aspas, limpeza do
  texto, leitura do `known_hosts`, script de estado, plano do Tailscale e
  sudo, com o marcador `SPECSFY: AC-NNN` em cada caso.
- **Integração/contrato**: commands com o executor de SSH, o transporte e o
  relógio falsos e um banco temporário; rotas da API com o roteador real;
  tools do MCP pelo registro real.
- **BDD/aceite**: o Gherkin da seção 6 orienta os casos; nenhum `.feature`.
- **Runner TDD**: `bun test` em `shared/tests/` e `web/tests/`, como no
  resto do projeto (V2.md).
- **E2E**: não aplicável; nada fala com máquina real.
- **Verificação manual**: o orquestrador confere em T062, só com leituras
  (`machines import ssh-config`, `machines keys list`) nesta máquina, sem
  conectar a nenhuma outra sem ordem do Luiz.

#### Evidência RED-GREEN-REFACTOR

| IDs | BDD de referência | Teste TDD informado pelo BDD | RED observado | GREEN observado | Refactor/regressão |
| --- | --- | --- | --- | --- | --- |
| US-001, FR-001, FR-002, NFR-005, AC-001 | AC-001 na seção 6 | caso em `shared/tests/machines-store.test.ts` com `SPECSFY: AC-001` | `estado/briefs/setupvibe-2026-12-29-ma1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-002, FR-002, FR-004, AC-009 | AC-009 na seção 6 | caso em `shared/tests/machines-import.test.ts` com `SPECSFY: AC-009` | `estado/briefs/setupvibe-2026-12-29-ma1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-003, FR-005, FR-007, NFR-003, AC-014 | AC-014 na seção 6 | caso em `shared/tests/machines-keys.test.ts` com `SPECSFY: AC-014` | `estado/briefs/setupvibe-2026-12-29-ma1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-004, FR-008, NFR-003, NFR-005, AC-016 | AC-016 na seção 6 | caso em `shared/tests/machines-connect.test.ts` com `SPECSFY: AC-016` | `estado/briefs/setupvibe-2026-12-29-ma1-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-005, FR-010, NFR-002, NFR-004, AC-020 | AC-020 na seção 6 | caso em `shared/tests/machines-status.test.ts` com `SPECSFY: AC-020` | `estado/briefs/setupvibe-2026-12-29-ma2-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |
| US-006, FR-011, NFR-001, NFR-002, AC-023 | AC-023 na seção 6 | caso em `shared/tests/machines-tailscale.test.ts` com `SPECSFY: AC-023` | `estado/briefs/setupvibe-2026-12-29-ma2-red.txt` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas | mesma prova, com a suíte inteira |

Cada lote registra no relatório o RED e o GREEN de todos os cenários dele.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/machines-store.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-002 | AC-001, AC-003, AC-004, AC-009 | Unidade | `shared/tests/machines-store.test.ts`, `shared/tests/machines-import.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-003 | AC-005, AC-006, AC-007, AC-008, AC-010 | Unidade | `shared/tests/machines-import.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-004 | AC-006, AC-009, AC-010 | Unidade | `shared/tests/machines-import.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-005 | AC-011, AC-013, AC-014 | Unidade | `shared/tests/machines-keys.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-006 | AC-012, AC-037, AC-040 | Unidade | `shared/tests/machines-keys.test.ts`, `web/tests/modules/machines.test.tsx`, `shared/tests/tui-machines.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-007 | AC-013, AC-014, AC-037 | Unidade | `shared/tests/machines-keys.test.ts`, `web/tests/modules/machines.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-008 | AC-015, AC-016, AC-017 | Unidade | `shared/tests/machines-connect.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-009 | AC-013, AC-018, AC-040 | Unidade | `shared/tests/machines-keys.test.ts`, `shared/tests/machines-connect.test.ts`, `shared/tests/tui-machines.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-010 | AC-019, AC-020, AC-043 | Unidade | `shared/tests/machines-status.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-011 | AC-022, AC-023, AC-024, AC-026, AC-043 | Unidade | `shared/tests/machines-tailscale.test.ts`, `shared/tests/machines-status.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-012 | AC-025, AC-026, AC-044 | Unidade | `shared/tests/machines-tailscale.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-013 | AC-027, AC-028, AC-029 | Unidade | `shared/tests/machines-sudo.test.ts`, `shared/tests/machines-api.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-014 | AC-006, AC-007, AC-008, AC-030 | Unidade | `shared/tests/machines-import.test.ts`, `shared/tests/machines-api.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-015 | AC-002, AC-017, AC-021, AC-031 | Unidade | `shared/tests/machines-store.test.ts`, `shared/tests/machines-connect.test.ts`, `shared/tests/machines-status.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-016 | AC-029, AC-030, AC-032, AC-033, AC-042 | Integração | `shared/tests/machines-api.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-017 | AC-029, AC-034, AC-035 | Integração | `shared/tests/machines-api.test.ts`, `shared/tests/machines-mcp.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-018 | AC-030, AC-036, AC-037, AC-038 | Integração | `shared/tests/machines-api.test.ts`, `web/tests/modules/machines.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-019 | AC-030, AC-039, AC-040, AC-042 | Integração | `shared/tests/machines-api.test.ts`, `shared/tests/tui-machines.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| FR-020 | AC-041, AC-042, AC-045 | Documentação | `shared/tests/machines-docs.test.ts`, `shared/tests/machines-api.test.ts` e `bun run docs:coverage` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-001 | AC-004, AC-011, AC-012, AC-013, AC-018, AC-021, AC-023, AC-028, AC-032, AC-040 | Unidade | `shared/tests/machines-store.test.ts`, `shared/tests/machines-keys.test.ts`, `shared/tests/machines-connect.test.ts`, `shared/tests/machines-status.test.ts`, `shared/tests/machines-tailscale.test.ts`, `shared/tests/machines-sudo.test.ts`, `shared/tests/machines-api.test.ts`, `shared/tests/tui-machines.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-002 | AC-010, AC-020, AC-023, AC-043 | Unidade | `shared/tests/machines-import.test.ts`, `shared/tests/machines-status.test.ts`, `shared/tests/machines-tailscale.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-003 | AC-003, AC-005, AC-010, AC-014, AC-015, AC-016, AC-017, AC-022, AC-025, AC-031, AC-033, AC-035, AC-044 | Unidade | `shared/tests/machines-store.test.ts`, `shared/tests/machines-import.test.ts`, `shared/tests/machines-keys.test.ts`, `shared/tests/machines-connect.test.ts`, `shared/tests/machines-tailscale.test.ts`, `shared/tests/machines-api.test.ts`, `shared/tests/machines-mcp.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-004 | AC-020, AC-024, AC-043, AC-044 | Unidade | `shared/tests/machines-status.test.ts`, `shared/tests/machines-tailscale.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-005 | AC-001, AC-002, AC-008, AC-016, AC-019, AC-021, AC-024, AC-026, AC-027 | Unidade | `shared/tests/machines-store.test.ts`, `shared/tests/machines-import.test.ts`, `shared/tests/machines-connect.test.ts`, `shared/tests/machines-status.test.ts`, `shared/tests/machines-tailscale.test.ts`, `shared/tests/machines-sudo.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-006 | AC-034, AC-038, AC-039, AC-041, AC-042, AC-045 | Integração | `shared/tests/machines-mcp.test.ts`, `web/tests/modules/machines.test.tsx`, `shared/tests/tui-machines.test.ts`, `shared/tests/machines-docs.test.ts`, `shared/tests/machines-api.test.ts` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |
| NFR-007 | AC-036, AC-037, AC-038 | Componente | `web/tests/modules/machines.test.tsx` | Passed em 2026-12-29: prova na cópia limpa do commit d7d00e98 com 6618 testes e 0 falhas |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/machines-store.test.ts shared/tests/machines-import.test.ts shared/tests/machines-keys.test.ts shared/tests/machines-connect.test.ts shared/tests/machines-status.test.ts shared/tests/machines-tailscale.test.ts shared/tests/machines-sudo.test.ts shared/tests/machines-api.test.ts shared/tests/machines-mcp.test.ts web/tests/modules/machines.test.tsx shared/tests/tui-machines.test.ts shared/tests/machines-docs.test.ts < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
```

#### Gate do Ato I — Definição

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy gate spec 0118 --project setupvibe` e `specsfy gate trace 0118 --project setupvibe`
- **Achados**: Pending.

#### Gate do Ato II — Plano

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy gate tasks 0118 --project setupvibe`
- **Achados**: Pending.

#### Gate do Ato III — Entrega

- **Resultado**: Passed (2026-12-29, por claude-code)
- **Comando**: `specsfy gate acceptance 0118 --project setupvibe` e `specsfy gate evidence 0118 --project setupvibe`
- **Achados**: Pending.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (adicionar uma máquina à mão) em `shared/tests/machines-store.test.ts`, com o marcador `SPECSFY: AC-001` e o executor de SSH, o transporte e o relógio falsos — Refs: US-001, FR-001, FR-002, NFR-005, AC-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-store.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (validação de nome, endereço e usuário) em `shared/tests/machines-store.test.ts`, com o marcador `SPECSFY: AC-002` e o executor de SSH, o transporte e o relógio falsos — Refs: US-001, FR-001, FR-015, NFR-005, AC-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-store.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (editar e remover) em `shared/tests/machines-store.test.ts`, com o marcador `SPECSFY: AC-003` e o executor de SSH, o transporte e o relógio falsos — Refs: US-001, FR-001, FR-002, NFR-003, AC-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-store.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (nada de segredo no banco) em `shared/tests/machines-store.test.ts`, com o marcador `SPECSFY: AC-004` e o executor de SSH, o transporte e o relógio falsos — Refs: US-001, FR-002, NFR-001, AC-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-store.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-002] Escrever o teste RED de AC-005 (importar do ~/.ssh/config) em `shared/tests/machines-import.test.ts`, com o marcador `SPECSFY: AC-005` e o executor de SSH, o transporte e o relógio falsos — Refs: US-002, FR-003, NFR-003, AC-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-import.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-002] Escrever o teste RED de AC-006 (importar da rede Tailscale) em `shared/tests/machines-import.test.ts`, com o marcador `SPECSFY: AC-006` e o executor de SSH, o transporte e o relógio falsos — Refs: US-002, US-008, FR-003, FR-004, FR-014, AC-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-import.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (importar do Swarm e do Ansible) em `shared/tests/machines-import.test.ts`, com o marcador `SPECSFY: AC-007` e o executor de SSH, o transporte e o relógio falsos — Refs: US-002, US-008, FR-003, FR-014, AC-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-import.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (importar do Proxmox) em `shared/tests/machines-import.test.ts`, com o marcador `SPECSFY: AC-008` e o executor de SSH, o transporte e o relógio falsos — Refs: US-002, US-008, FR-003, FR-014, NFR-005, AC-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-import.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (a mesma máquina aparece uma vez só) em `shared/tests/machines-import.test.ts`, com o marcador `SPECSFY: AC-009` e o executor de SSH, o transporte e o relógio falsos — Refs: US-002, FR-002, FR-004, AC-009 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-import.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (importar sem conectar) em `shared/tests/machines-import.test.ts`, com o marcador `SPECSFY: AC-010` e o executor de SSH, o transporte e o relógio falsos — Refs: US-002, FR-003, FR-004, NFR-002, NFR-003, AC-010 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-import.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-003] Escrever o teste RED de AC-011 (listar as chaves desta máquina) em `shared/tests/machines-keys.test.ts`, com o marcador `SPECSFY: AC-011` e o executor de SSH, o transporte e o relógio falsos — Refs: US-003, FR-005, NFR-001, AC-011 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-keys.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (criar uma chave ed25519) em `shared/tests/machines-keys.test.ts`, com o marcador `SPECSFY: AC-012` e o executor de SSH, o transporte e o relógio falsos — Refs: US-003, FR-006, NFR-001, AC-012 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-keys.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-003] Escrever o teste RED de AC-013 (instalar uma chave numa máquina) em `shared/tests/machines-keys.test.ts`, com o marcador `SPECSFY: AC-013` e o executor de SSH, o transporte e o relógio falsos — Refs: US-003, FR-005, FR-007, FR-009, NFR-001, AC-013 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-keys.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-003] Escrever o teste RED de AC-014 (tirar uma chave e a recusa da única) em `shared/tests/machines-keys.test.ts`, com o marcador `SPECSFY: AC-014` e o executor de SSH, o transporte e o relógio falsos — Refs: US-003, FR-005, FR-007, NFR-003, AC-014 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-keys.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-004] Escrever o teste RED de AC-015 (primeira conexão com a impressão digital) em `shared/tests/machines-connect.test.ts`, com o marcador `SPECSFY: AC-015` e o executor de SSH, o transporte e o relógio falsos — Refs: US-004, FR-008, NFR-003, AC-015 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-connect.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-004] Escrever o teste RED de AC-016 (identidade trocada) em `shared/tests/machines-connect.test.ts`, com o marcador `SPECSFY: AC-016` e o executor de SSH, o transporte e o relógio falsos — Refs: US-004, FR-008, NFR-003, NFR-005, AC-016 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-connect.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-004] Escrever o teste RED de AC-017 (verificação de host sempre ligada) em `shared/tests/machines-connect.test.ts`, com o marcador `SPECSFY: AC-017` e o executor de SSH, o transporte e o relógio falsos — Refs: US-004, FR-008, FR-015, NFR-003, AC-017 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-connect.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-004] Escrever o teste RED de AC-018 (senha do servidor só no terminal) em `shared/tests/machines-connect.test.ts`, com o marcador `SPECSFY: AC-018` e o executor de SSH, o transporte e o relógio falsos — Refs: US-004, FR-009, NFR-001, AC-018 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-connect.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-005] Escrever o teste RED de AC-019 (ler o estado de uma máquina) em `shared/tests/machines-status.test.ts`, com o marcador `SPECSFY: AC-019` e o executor de SSH, o transporte e o relógio falsos — Refs: US-005, FR-010, NFR-005, AC-019 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-status.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-005] Escrever o teste RED de AC-020 (várias em paralelo, com limite e prazo) em `shared/tests/machines-status.test.ts`, com o marcador `SPECSFY: AC-020` e o executor de SSH, o transporte e o relógio falsos — Refs: US-005, FR-010, NFR-002, NFR-004, AC-020 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-status.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-005] Escrever o teste RED de AC-021 (texto do servidor limpo) em `shared/tests/machines-status.test.ts`, com o marcador `SPECSFY: AC-021` e o executor de SSH, o transporte e o relógio falsos — Refs: US-005, FR-015, NFR-001, NFR-005, AC-021 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-status.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-006] Escrever o teste RED de AC-022 (plano da instalação do Tailscale) em `shared/tests/machines-tailscale.test.ts`, com o marcador `SPECSFY: AC-022` e o executor de SSH, o transporte e o relógio falsos — Refs: US-006, FR-011, NFR-003, AC-022 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-tailscale.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-006] Escrever o teste RED de AC-023 (entrada com chave de uso único pelo stdin) em `shared/tests/machines-tailscale.test.ts`, com o marcador `SPECSFY: AC-023` e o executor de SSH, o transporte e o relógio falsos — Refs: US-006, FR-011, NFR-001, NFR-002, AC-023 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-tailscale.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-006] Escrever o teste RED de AC-024 (conferência, pulo e falha) em `shared/tests/machines-tailscale.test.ts`, com o marcador `SPECSFY: AC-024` e o executor de SSH, o transporte e o relógio falsos — Refs: US-006, FR-011, NFR-004, NFR-005, AC-024 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-tailscale.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-006] Escrever o teste RED de AC-025 (usar o endereço da rede Tailscale) em `shared/tests/machines-tailscale.test.ts`, com o marcador `SPECSFY: AC-025` e o executor de SSH, o transporte e o relógio falsos — Refs: US-006, FR-012, NFR-003, AC-025 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-tailscale.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-006] Escrever o teste RED de AC-026 (sistemas fora do método oficial) em `shared/tests/machines-tailscale.test.ts`, com o marcador `SPECSFY: AC-026` e o executor de SSH, o transporte e o relógio falsos — Refs: US-006, FR-011, FR-012, NFR-005, AC-026 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-tailscale.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-007] Escrever o teste RED de AC-027 (sudo remoto sem senha) em `shared/tests/machines-sudo.test.ts`, com o marcador `SPECSFY: AC-027` e o executor de SSH, o transporte e o relógio falsos — Refs: US-007, FR-013, NFR-005, AC-027 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-sudo.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T028 [TEST] [TDD] [US-007] Escrever o teste RED de AC-028 (sudo com senha num terminal) em `shared/tests/machines-sudo.test.ts`, com o marcador `SPECSFY: AC-028` e o executor de SSH, o transporte e o relógio falsos — Refs: US-007, FR-013, NFR-001, AC-028 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-sudo.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T029 [TEST] [TDD] [US-007] Escrever o teste RED de AC-029 (sudo com senha pela web e pelo MCP) em `shared/tests/machines-api.test.ts`, com o marcador `SPECSFY: AC-029` e o executor de SSH, o transporte e o relógio falsos — Refs: US-007, FR-013, FR-016, FR-017, AC-029 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T030 [TEST] [TDD] [US-008] Escrever o teste RED de AC-030 (ligações com os outros módulos) em `shared/tests/machines-api.test.ts`, com o marcador `SPECSFY: AC-030` e o executor de SSH, o transporte e o relógio falsos — Refs: US-008, FR-014, FR-016, FR-018, FR-019, AC-030 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T031 [TEST] [TDD] [US-004] Escrever o teste RED de AC-031 (argumentos escapados) em `shared/tests/machines-connect.test.ts`, com o marcador `SPECSFY: AC-031` e o executor de SSH, o transporte e o relógio falsos — Refs: US-004, FR-015, NFR-003, AC-031 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-connect.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T032 [TEST] [TDD] [US-009] Escrever o teste RED de AC-032 (API: leituras) em `shared/tests/machines-api.test.ts`, com o marcador `SPECSFY: AC-032` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-016, NFR-001, AC-032 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T033 [TEST] [TDD] [US-009] Escrever o teste RED de AC-033 (API: operações e recusas) em `shared/tests/machines-api.test.ts`, com o marcador `SPECSFY: AC-033` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-016, NFR-003, AC-033 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T034 [TEST] [TDD] [US-009] Escrever o teste RED de AC-034 (MCP: lê e instala o Tailscale) em `shared/tests/machines-mcp.test.ts`, com o marcador `SPECSFY: AC-034` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-017, NFR-006, AC-034 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-mcp.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T035 [TEST] [TDD] [US-009] Escrever o teste RED de AC-035 (MCP: o que não existe) em `shared/tests/machines-mcp.test.ts`, com o marcador `SPECSFY: AC-035` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-017, NFR-003, AC-035 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-mcp.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T036 [TEST] [TDD] [US-009] Escrever o teste RED de AC-036 (web: lista e máquina) em `web/tests/modules/machines.test.tsx`, com o marcador `SPECSFY: AC-036` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-018, NFR-007, AC-036 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T037 [TEST] [TDD] [US-009] Escrever o teste RED de AC-037 (web: chaves, importar, identidade e Tailscale) em `web/tests/modules/machines.test.tsx`, com o marcador `SPECSFY: AC-037` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-006, FR-007, FR-018, NFR-007, AC-037 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T038 [TEST] [TDD] [US-009] Escrever o teste RED de AC-038 (web: endereços e textos) em `web/tests/modules/machines.test.tsx`, com o marcador `SPECSFY: AC-038` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-018, NFR-006, NFR-007, AC-038 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines.test.tsx` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T039 [TEST] [TDD] [US-009] Escrever o teste RED de AC-039 (TUI: lista e ações) em `shared/tests/tui-machines.test.ts`, com o marcador `SPECSFY: AC-039` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-019, NFR-006, AC-039 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-machines.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T040 [TEST] [TDD] [US-009] Escrever o teste RED de AC-040 (TUI: chaves e terminal) em `shared/tests/tui-machines.test.ts`, com o marcador `SPECSFY: AC-040` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-006, FR-009, FR-019, NFR-001, AC-040 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-machines.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T041 [TEST] [TDD] [US-009] Escrever o teste RED de AC-041 (manuais nas quatro edições) em `shared/tests/machines-docs.test.ts`, com o marcador `SPECSFY: AC-041` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-020, NFR-006, AC-041 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-docs.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T042 [TEST] [TDD] [US-009] Escrever o teste RED de AC-042 (edições sem o módulo) em `shared/tests/machines-api.test.ts`, com o marcador `SPECSFY: AC-042` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-016, FR-019, FR-020, NFR-006, AC-042 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-api.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T043 [TEST] [TDD] [US-005] Escrever o teste RED de AC-043 (testes sem rede) em `shared/tests/machines-status.test.ts`, com o marcador `SPECSFY: AC-043` e o executor de SSH, o transporte e o relógio falsos — Refs: US-005, FR-010, FR-011, NFR-002, NFR-004, AC-043 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-status.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T044 [TEST] [TDD] [US-006] Escrever o teste RED de AC-044 (troca de endereço recusada) em `shared/tests/machines-tailscale.test.ts`, com o marcador `SPECSFY: AC-044` e o executor de SSH, o transporte e o relógio falsos — Refs: US-006, FR-012, NFR-003, NFR-004, AC-044 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-tailscale.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T045 [TEST] [TDD] [US-009] Escrever o teste RED de AC-045 (ajuda embutida e cobertura) em `shared/tests/machines-docs.test.ts`, com o marcador `SPECSFY: AC-045` e o executor de SSH, o transporte e o relógio falsos — Refs: US-009, FR-020, NFR-006, AC-045 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-docs.test.ts` e observar RED válido.
  - [x] **VISUAL**: Não aplicável: a tarefa só escreve teste e não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T046 [CODE] [MIGRATION] [US-001] Criar `migrations/service/0011_machines.ts` com as tabelas `machines` e `machine_origins` da seção 8, registrar em `migrations/service/index.ts`, aplicar num banco de teste temporário, registrar a consulta de estado (`schemaVersion` 11 e as colunas) e atualizar `.specsfy/DATABASE.md` — Refs: US-001, US-002, FR-001, FR-002, FR-004, NFR-001, NFR-005, AC-001, AC-004, AC-009 — Depends: T001, T004, T009
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-store.test.ts` e a consulta de estado do banco de teste.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T046","refs":["US-001","US-002","FR-001","FR-002","FR-004","NFR-001","NFR-005","AC-001","AC-004","AC-009"],"files":["migrations/service/0011_machines.ts","migrations/service/index.ts",".specsfy/DATABASE.md"],"commands":[{"run":"SETUPVIBE_HOME=<pasta temporária> bun run main.ts server service status --json","exit":0},{"run":"SETUPVIBE_HOME=<pasta temporária> bun -e \"openServiceDb, schemaVersion e PRAGMA table_info\"","exit":0},{"run":"bun test shared/tests/machines-store.test.ts shared/tests/machines-import.test.ts shared/tests/machines-keys.test.ts shared/tests/machines-connect.test.ts shared/tests/service-db.test.ts","exit":0}]} -->

- [x] T047 [CODE] [US-001] Implementar a validação, a leitura e a gravação de máquinas, origens e vínculos em `shared/machines/store.ts`, sem coluna de segredo — Refs: US-001, FR-001, FR-002, FR-015, NFR-001, NFR-003, NFR-005, AC-001, AC-002, AC-003, AC-004 — Depends: T046, T001, T002, T003, T004
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-store.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T047","refs":["US-001","FR-001","FR-002","FR-015","NFR-001","NFR-003","NFR-005","AC-001","AC-002","AC-003","AC-004"],"files":["shared/machines/store.ts"],"commands":[{"run":"bun test shared/tests/machines-store.test.ts shared/tests/machines-import.test.ts shared/tests/machines-keys.test.ts shared/tests/machines-connect.test.ts shared/tests/service-db.test.ts","exit":0}]} -->

- [x] T048 [CODE] [US-004] Implementar o executor injetado `SshRunner`, o argv com as opções fixas, as aspas, a limpeza do texto, o `ssh-keyscan`, a busca no `known_hosts` com `ssh-keygen -F`, a confirmação e `resolveTarget` em `shared/machines/ssh.ts`, reaproveitando `classify` e `reasonHint` de `shared/ansible/connect.ts` — Refs: US-004, FR-008, FR-009, FR-015, NFR-001, NFR-003, NFR-005, AC-015, AC-016, AC-017, AC-018, AC-031 — Depends: T047, T015, T016, T017, T018, T031
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-connect.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T048","refs":["US-004","FR-008","FR-009","FR-015","NFR-001","NFR-003","NFR-005","AC-015","AC-016","AC-017","AC-018","AC-031"],"files":["shared/machines/ssh.ts","shared/ansible/connect.ts"],"commands":[{"run":"bun test shared/tests/machines-store.test.ts shared/tests/machines-import.test.ts shared/tests/machines-keys.test.ts shared/tests/machines-connect.test.ts shared/tests/service-db.test.ts","exit":0}]} -->

- [x] T049 [CODE] [US-002] Implementar as cinco origens, a prévia e a regra de juntar de FR-004 em `shared/machines/sources.ts`, depois de conferir S-003 na documentação da API do Proxmox sem chamá-la — Refs: US-002, US-008, FR-002, FR-003, FR-004, FR-014, NFR-002, NFR-003, NFR-005, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010 — Depends: T047, T005, T006, T007, T008, T009, T010
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-import.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T049","refs":["US-002","US-008","FR-002","FR-003","FR-004","FR-014","NFR-002","NFR-003","NFR-005","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010"],"files":["shared/machines/sources.ts"],"commands":[{"run":"bun test shared/tests/machines-store.test.ts shared/tests/machines-import.test.ts shared/tests/machines-keys.test.ts shared/tests/machines-connect.test.ts shared/tests/service-db.test.ts","exit":0}]} -->

- [x] T050 [CODE] [US-003] Implementar as chaves locais, a criação pelo `ssh-keygen` num terminal, instalar com o script idempotente e testar, e tirar a linha exata com a recusa da única em `shared/machines/keys.ts` — Refs: US-003, FR-005, FR-006, FR-007, FR-009, NFR-001, NFR-003, AC-011, AC-012, AC-013, AC-014 — Depends: T048, T011, T012, T013, T014
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-keys.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T050","refs":["US-003","FR-005","FR-006","FR-007","FR-009","NFR-001","NFR-003","AC-011","AC-012","AC-013","AC-014"],"files":["shared/machines/keys.ts"],"commands":[{"run":"bun test shared/tests/machines-store.test.ts shared/tests/machines-import.test.ts shared/tests/machines-keys.test.ts shared/tests/machines-connect.test.ts shared/tests/service-db.test.ts","exit":0}]} -->

- [x] T051 [CODE] [US-001] Implementar `machines list|show|add|edit|remove|import|trust` e `machines keys list|create|install|remove` em `shared/commands/machines.ts` e registrar o command nas edições `remote`, `server`, `linux` e `omarchy` em `shared/core/cli/commands.ts` — Refs: US-001, US-002, US-003, US-004, FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-015, NFR-001, NFR-002, NFR-003, NFR-005, AC-001, AC-002, AC-003, AC-005, AC-010, AC-012, AC-013, AC-014, AC-015, AC-018 — Depends: T047, T048, T049, T050, T001, T002, T003, T005, T010, T012, T013, T014, T015, T018
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-store.test.ts shared/tests/machines-import.test.ts shared/tests/machines-keys.test.ts shared/tests/machines-connect.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T051","refs":["US-001","US-002","US-003","US-004","FR-001","FR-002","FR-003","FR-004","FR-005","FR-006","FR-007","FR-008","FR-009","FR-015","NFR-001","NFR-002","NFR-003","NFR-005","AC-001","AC-002","AC-003","AC-005","AC-010","AC-012","AC-013","AC-014","AC-015","AC-018"],"files":["shared/commands/machines.ts","shared/core/cli/commands.ts"],"commands":[{"run":"bun test shared/tests/machines-store.test.ts shared/tests/machines-import.test.ts shared/tests/machines-keys.test.ts shared/tests/machines-connect.test.ts shared/tests/service-db.test.ts","exit":0}]} -->

- [x] T052 [CODE] [US-005] Implementar o script fixo de estado, a leitura dos campos, o último estado e `runOnMachines` com limite e prazo em `shared/machines/status.ts` — Refs: US-005, FR-010, FR-011, FR-015, NFR-001, NFR-002, NFR-004, NFR-005, AC-019, AC-020, AC-021, AC-043 — Depends: T048, T019, T020, T021, T043
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-status.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T052","refs":["US-005","FR-010","FR-011","FR-015","NFR-001","NFR-002","NFR-004","NFR-005","AC-019","AC-020","AC-021","AC-043"],"files":["shared/machines/status.ts"],"commands":[{"run":"bun test shared/tests/machines-status.test.ts shared/tests/machines-sudo.test.ts shared/tests/machines-tailscale.test.ts shared/tests/machines-install-script.test.ts","exit":0}]} -->

- [x] T053 [CODE] [US-007] Implementar `sudoMode` e o prefixo do stdin com a senha para `sudo -S -k -p ''` em `shared/machines/sudo.ts`, com o campo oculto só num terminal — Refs: US-007, FR-013, NFR-001, NFR-005, AC-027, AC-028 — Depends: T048, T027, T028
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-sudo.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T053","refs":["US-007","FR-013","NFR-001","NFR-005","AC-027","AC-028"],"files":["shared/machines/sudo.ts"],"commands":[{"run":"bun test shared/tests/machines-status.test.ts shared/tests/machines-sudo.test.ts shared/tests/machines-tailscale.test.ts shared/tests/machines-install-script.test.ts","exit":0}]} -->

- [x] T054 [CODE] [US-006] Implementar o plano, a instalação por `tailscalePackages` no servidor remoto, a entrada com `createEntryKey` pelo stdin, a conferência por status e `listDevices`, o apagar da chave não usada e a troca de endereço em `shared/machines/tailscale.ts`, depois de conferir o `--help` remoto para a forma `file:` no executor falso — Refs: US-006, FR-011, FR-012, NFR-001, NFR-002, NFR-003, NFR-004, NFR-005, AC-022, AC-023, AC-024, AC-025, AC-026, AC-044 — Depends: T052, T053, T022, T023, T024, T025, T026, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-tailscale.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T054","refs":["US-006","FR-011","FR-012","NFR-001","NFR-002","NFR-003","NFR-004","NFR-005","AC-022","AC-023","AC-024","AC-025","AC-026","AC-044"],"files":["shared/machines/tailscale.ts"],"commands":[{"run":"bun test shared/tests/machines-status.test.ts shared/tests/machines-sudo.test.ts shared/tests/machines-tailscale.test.ts shared/tests/machines-install-script.test.ts","exit":0}]} -->

- [x] T055 [CODE] [US-006] Implementar `machines status`, `machines tailscale install` e `machines tailscale use-address` em `shared/commands/machines.ts`, com plano, confirmação, andamento por máquina e os códigos de saída 0, 2 e 10 — Refs: US-005, US-006, US-007, FR-010, FR-011, FR-012, FR-013, NFR-001, NFR-002, NFR-003, NFR-004, NFR-005, AC-019, AC-020, AC-022, AC-024, AC-025, AC-027, AC-028, AC-043, AC-044 — Depends: T051, T052, T053, T054, T019, T020, T022, T024, T025, T027, T028, T043, T044
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-status.test.ts shared/tests/machines-tailscale.test.ts shared/tests/machines-sudo.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T055","refs":["US-005","US-006","US-007","FR-010","FR-011","FR-012","FR-013","NFR-001","NFR-002","NFR-003","NFR-004","NFR-005","AC-019","AC-020","AC-022","AC-024","AC-025","AC-027","AC-028","AC-043","AC-044"],"files":["shared/commands/machines.ts"],"commands":[{"run":"bun test shared/tests/machines-status.test.ts shared/tests/machines-sudo.test.ts shared/tests/machines-tailscale.test.ts shared/tests/machines-install-script.test.ts","exit":0}]} -->

- [x] T056 [CODE] [US-009] Implementar as rotas de leitura em `shared/service/api/routes/machines.ts`, ligar no roteador, liberar as operações e recusar `machines keys create` e as opções de senha em `shared/service/api/operations/catalog.ts`, e descrever no `shared/service/api/openapi.ts` — Refs: US-007, US-008, US-009, FR-013, FR-014, FR-016, FR-017, FR-018, FR-019, FR-020, NFR-001, NFR-003, NFR-006, AC-029, AC-030, AC-032, AC-033, AC-042 — Depends: T055, T029, T030, T032, T033, T042
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T056","refs":["US-007","US-008","US-009","FR-013","FR-014","FR-016","FR-017","FR-018","FR-019","FR-020","NFR-001","NFR-003","NFR-006","AC-029","AC-030","AC-032","AC-033","AC-042"],"files":["shared/service/api/routes/machines.ts","shared/service/api/operations/catalog.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test --timeout 30000 ./shared/tests/machines-api.test.ts ./shared/tests/machines-mcp.test.ts ./shared/tests/parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

- [x] T057 [CODE] [US-009] Implementar as tools `machines` e `machines_action` em `shared/mcp/machines.ts`, registrar em `shared/mcp/tools.ts` e incluir a tela, as rotas, as tools, as teclas de DEC-010 e as exceções de DEC-008 e DEC-009 em `shared/parity.ts` — Refs: US-007, US-009, FR-013, FR-016, FR-017, FR-019, FR-020, NFR-003, NFR-006, AC-029, AC-034, AC-035, AC-042 — Depends: T056, T029, T034, T035, T042
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-mcp.test.ts shared/tests/parity.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T057","refs":["US-007","US-009","FR-013","FR-016","FR-017","FR-019","FR-020","NFR-003","NFR-006","AC-029","AC-034","AC-035","AC-042"],"files":["shared/mcp/machines.ts","shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test --timeout 30000 ./shared/tests/machines-api.test.ts ./shared/tests/machines-mcp.test.ts ./shared/tests/parity.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

#### Fase de interface

- [x] T058 [CODE] [US-009] Implementar a visão Lista em `web/src/modules/machines/MachinesView.tsx` com DataGrid e coluna ID para listar e a linha como link para consultar, a página da máquina em `MachinePage.tsx`, o formulário de criar em `MachineNewPage.tsx`, o formulário de editar em `MachineEditPage.tsx` e a ação de apagar em `MachineRemovePage.tsx`, com `MachinesTable`, `MachineStatePanel` e `MachineLinks` em `web/src/components/machines/`, as stories, o item e as visões em `web/src/app/modules.ts`, as rotas em `web/src/app/App.tsx`, os textos em `messages.ts`, o mockup em `mockup/data/machines.ts` e `mockup/routes.json` e o registro em `INTERFACE.md` — Refs: US-009, FR-018, NFR-006, NFR-007, AC-036, AC-038 — Depends: T056, T036, T038
  <!-- specsfy:evidence {"task":"T058","refs":["US-009","FR-018","NFR-006","NFR-007","AC-036","AC-038"],"files":["web/src/modules/machines/MachinesView.tsx","web/src/modules/machines/MachinePage.tsx","web/src/modules/machines/MachineNewPage.tsx","web/src/modules/machines/MachineEditPage.tsx","web/src/modules/machines/MachineRemovePage.tsx","web/src/components/machines/HostFingerprint.stories.tsx","web/src/components/machines/HostFingerprint.tsx","web/src/components/machines/ImportPreview.stories.tsx","web/src/app/modules.ts","web/src/app/App.tsx","mockup/data/machines.ts","mockup/routes.json","INTERFACE.md"],"commands":[{"run":"bun test web/tests/modules/machines.test.tsx (16 pass)","exit":0},{"run":"bunx tsc --noEmit -p web (0 erros)","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T059 [CODE] [US-009] Implementar a visão Chaves em `MachineKeysView.tsx`, `MachineKeyNewPage.tsx`, `MachineKeyInstallPage.tsx`, `MachineKeyRemovePage.tsx`, `MachinesImportPage.tsx`, `MachinesImportSourcePage.tsx`, `MachineTrustPage.tsx`, `MachinesTailscalePage.tsx` e `MachineTailscalePage.tsx` em `web/src/modules/machines/`, com `HostFingerprint`, `ImportPreview`, `MachinePlan` e `LocalKeysTable`, as stories e o mockup — Refs: US-008, US-009, FR-006, FR-007, FR-014, FR-016, FR-018, FR-019, NFR-006, NFR-007, AC-030, AC-037, AC-038 — Depends: T058, T030, T037, T038
  <!-- specsfy:evidence {"task":"T059","refs":["US-008","US-009","FR-006","FR-007","FR-014","FR-016","FR-018","FR-019","NFR-006","NFR-007","AC-030","AC-037","AC-038"],"files":["web/src/modules/machines/MachineEditPage.tsx","web/src/modules/machines/MachineKeyInstallPage.tsx","web/src/modules/machines/MachineKeyNewPage.tsx"],"commands":[{"run":"bun test web/tests/modules/machines.test.tsx (16 pass)","exit":0},{"run":"bunx tsc --noEmit -p web (0 erros)","exit":0}]} -->
  - Especialista: specsfy-specialist-ui-components (components)
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/machines.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2b — TUI

- [x] T060 [CODE] [US-009] Implementar a tela Máquinas com as visões Lista e Chaves, o detalhe com os vínculos, os formulários, o campo oculto do sudo e as ações em `shared/tui/machines.ts` e `shared/tui/machines-data.ts`, incluir `machines` em `screenIds` depois de `ansible` e primeiro na lista de `keyedModules` em `shared/core/tui/screens/ids.ts`, ligar em `shared/core/tui/screens/index.ts`, os textos em `shared/tui/i18n.ts` e os quadros em `shared/tests/tui-frames/machines-*.txt` — Refs: US-008, US-009, FR-006, FR-009, FR-014, FR-016, FR-018, FR-019, NFR-001, NFR-006, AC-030, AC-039, AC-040 — Depends: T057, T030, T039, T040
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-machines.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos temas e tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T060","refs":["US-008","US-009","FR-006","FR-009","FR-014","FR-016","FR-018","FR-019","NFR-001","NFR-006","AC-030","AC-039","AC-040"],"files":["shared/tui/machines.ts","shared/tui/machines-data.ts","shared/core/tui/screens/ids.ts","shared/core/tui/screens/index.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test --timeout 30000 shared/tests/tui-machines.test.ts","exit":0},{"run":"bunx tsc --noEmit","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T061 [DOC] [US-009] Documentar commands, opções, tools, rotas, telas, teclas e códigos de saída nos manuais de `remote`, `server`, `linux` e `omarchy` em português e inglês (`<edição>/docs/{cli,mcp,tui}.md` e `<edição>/docs/en/`), em `docs/comandos.md`, em `docs/user/12-servico-web-api-e-mcp.md` e nas páginas novas `docs/conceitos/maquinas.md` e `docs/en/concepts/machines.md` — Refs: US-009, FR-020, NFR-006, AC-041, AC-045 — Depends: T051, T055, T056, T057, T058, T059, T060, T041, T045
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/machines-docs.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T061","refs":["US-009","FR-020","NFR-006","AC-041","AC-045"],"files":["docs/comandos.md","docs/user/12-servico-web-api-e-mcp.md","docs/conceitos/maquinas.md","docs/en/concepts/machines.md"],"commands":[{"run":"bun test shared/tests/machines-docs.test.ts","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

- [x] T062 [TEST] [US-009] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/machines-mcp.test.ts`, conferir só por leitura `machines import ssh-config` e `machines keys list` nesta máquina, e registrar a evidência na seção 12 — Refs: US-009, FR-016, FR-017, FR-018, FR-019, FR-020, NFR-003, NFR-006, NFR-007, AC-035, AC-038, AC-042, AC-045 — Depends: T061
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T062","refs":["US-009","FR-016","FR-017","FR-018","FR-019","FR-020","NFR-003","NFR-006","NFR-007","AC-035","AC-038","AC-042","AC-045"],"files":["shared/tests/machines-mcp.test.ts"],"commands":[{"run":"bun run validate","exit":0},{"run":"bun run coverage","exit":0},{"run":"bun run docs:coverage","exit":0}]} -->

### 15. Ordem de execução

Um lote por vez, alternando o agy com Gemini 4 Neon em esforço médio e o
Claude Opus 5.5 em esforço médio, com revisão do orquestrador entre um e
outro, começando pelo agy:

1. Lote 1 (lista, importação, chaves e conexão segura, agy Neon medium):
   conferir S-003 na documentação do Proxmox sem chamar a API, T001 a T018,
   T031 e T046 a T051.
2. Lote 2 (estado, sudo e Tailscale, Opus 5.5 medium): T019 a T028, T043,
   T044 e T052 a T055.
3. Lote 3 (API e MCP, agy Neon medium): T029, T030, T032 a T035, T042,
   T056 e T057.
4. Lote 4 (web, mockup e Storybook, Opus 5.5 medium): T036 a T038, T058 e
   T059.
5. Lote 5 (TUI, agy Neon medium): T039, T040 e T060.
6. Lote 6 (manuais, Opus 5.5 medium): T041, T045 e T061.

T062 fica com o orquestrador, junto do commit e da release. Os arquivos
dos lotes não se cruzam: `shared/commands/machines.ts` é do lote 1 e do
lote 2 em sequência (o lote 2 só acrescenta os commands dele);
`shared/parity.ts` fica no lote 3 com as teclas de DEC-010, que o lote 5
implementa sem mudar a tabela.

- Caminho crítico: lote 1 → lote 2 → lote 3 → lote 4 → lote 5 → lote 6 →
  T062.
- Tarefas paralelas: nenhuma; a regra do Hub é um lote por vez.
- Estratégia de MVP: US-001, US-002, US-004, US-005 e US-006 pela CLI já
  entregam o pedido do Luiz: ver as máquinas e pôr o Tailscale nelas.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Spec 0117 (`createEntryKey`, `deleteEntryKey`, `listDevices` e a
  credencial guardada). O lote 2 só começa depois do lote 1 da 0117 aceito;
  antes disso, testa contra os tipos do contrato da seção 10 da 0117.
- Specs 0090 (Proxmox), 0109 (Ansible), 0114 (nós do Swarm), 0031
  (operações), 0049 (status do Tailscale) e 0111 (endereços sem parâmetro
  de consulta).
- Spec 0119, que usa `resolveTarget`, `sudoMode` e `runOnMachines`.
- OpenSSH cliente na máquina principal (`ssh`, `ssh-keyscan`, `ssh-keygen`).

#### Riscos

- Entregar o acesso a quem está no meio → `StrictHostKeyChecking=yes` em
  todo argv, confirmação da impressão digital, identidade trocada sem opção
  de ignorar, teste que procura `accept-new`, `no`, `off` e `/dev/null` em
  todo argv montado.
- Ficar trancado fora de uma máquina → tirar chave só com outra testada na
  hora; nada mexe em porta, firewall, `sshd_config` nem SSH público; a troca
  para o endereço da rede Tailscale guarda o anterior e só acontece depois
  do teste.
- Vazar senha, frase ou chave → nenhuma senha passa pelo SetupVibe no login
  (o `ssh` pede); a senha do sudo só em memória e só num terminal; a chave
  de entrada só no stdin; varredura dos valores marcados em todas as saídas.
- Injeção de comando pelo nome ou pelo endereço → validação, recusa do `-`
  inicial, `--` antes do destino, aspas simples escapadas e scripts pelo
  stdin.
- Texto do servidor que muda o terminal → limpeza das sequências de
  controle em toda saída.
- Leitura em lote que trava a máquina principal → oito ao mesmo tempo, prazo
  de 15 s, cancelamento que fecha as sessões.
- O cliente `tailscale` remoto não aceita `file:` → conferido antes, recusa
  com a versão, nunca a chave por argumento.

#### Suposições

- **S-001**: `ssh -G <apelido>` resolve `hostname`, `user`, `port` e
  `identityfile` do `~/.ssh/config` sem conectar; é o comportamento do
  OpenSSH 10, a conferir no lote 1 pelo `man ssh`.
- **S-002**: o script de estado roda em `sh` POSIX com `/proc`,
  `/etc/os-release`, `df -P` e `uname`, presentes em Debian, Ubuntu e Arch;
  o lote 2 confere num container de Debian e de Arch só se o orquestrador
  autorizar, sem conectar a máquinas reais.
- **S-003**: a API do Proxmox VE responde
  `GET /nodes/{node}/qemu/{vmid}/agent/network-get-interfaces` com os
  endereços que o agente da VM informa; sem o agente ligado ou sem a rota,
  vale o endereço configurado.
- **S-004**: `apt-get -s upgrade` lista as atualizações pendentes sem root e
  sem travar o `apt`; `checkupdates` existe no Arch só com o
  `pacman-contrib`, e sem ele o campo sai nulo com o motivo.
- O serviço web roda com o usuário dono do `~/.ssh` e do cofre, como no
  Proxmox (spec 0090).

### 17. Decisões

- **DEC-001**: a entrega se divide em duas specs por valor. A 0118 entrega
  a lista, a importação, as chaves, a conexão segura, o estado, o sudo
  remoto, os vínculos e o Tailscale, que já cumprem o pedido literal ("já
  instalo o Tailscale nelas"). A 0119 entrega as ações do dia a dia
  (terminal, comando em várias, atualizar pacotes, reiniciar,
  `remote init` e o inventário do Ansible gerado da seleção), que mudam o
  sistema das máquinas e pedem guardas próprias. Juntas, seriam mais de 70
  AC e uma revisão impossível de fazer de uma vez.
- **DEC-002**: edições `remote`, `server`, `linux` e `omarchy`, as quatro
  com serviço, web, Docker, Ansible, Proxmox e `tailscale` completo
  (R-001). O macOS foi avaliado: tem `ssh` e Ansible, mas não tem o serviço
  nem a web, e sem a web a paridade não fecha; fica para uma spec futura.
- **DEC-003**: o módulo se chama Máquinas, com id `machines`, rota
  `/machines` e a linha de apoio "outras máquinas que você gerencia por
  SSH". Máquina (esta máquina, `machine`) e a visão Máquinas do Tailscale
  não mudam.
- **DEC-004**: os commands ficam em `machines`: `list`, `show`, `add`,
  `edit`, `remove`, `import <origem>`, `trust`, `status`,
  `keys list|create|install|remove` e `tailscale install|use-address`.
  Confirmação por `--yes` e, para remover e tirar chave, `--confirm-name`,
  como no resto do SetupVibe.
- **DEC-005**: os dados ficam no `service.db`, migration `0011_machines`,
  porque o Proxmox e o Ansible já guardam ali e a web lê o mesmo banco. O
  cofre não é usado: esta spec não guarda segredo nenhum.
- **DEC-006**: a regra de juntar segue FR-004. Identidade SSH igual com
  endereços diferentes só avisa, porque duas VMs clonadas podem ter a mesma
  chave de host e juntar sozinho esconderia uma delas.
- **DEC-007**: o `ssh-keyscan` serve só para mostrar a impressão digital; a
  linha entra no `known_hosts` depois da confirmação da pessoa, ou com
  `--fingerprint` igual à lida, para uso em script. A API aceita a
  confirmação só com `--fingerprint` (a página mostra a lida e manda de
  volta).
- **DEC-008**: o MCP lê a lista, uma máquina, as chaves públicas e o
  estado, lê o estado de novo e instala o Tailscale com plano e `confirm`.
  Não adiciona, não edita, não remove, não importa, não confirma
  identidade, não mexe em chave e não troca endereço, porque cada uma
  dessas ações muda quem entra onde e não deve sair do contexto de um
  agente. Atualizar pacotes pelo MCP é da spec 0119.
- **DEC-009**: criar chave fica na CLI e na TUI, porque a frase de proteção
  é pedida pelo próprio `ssh-keygen` num terminal e nunca passa pelo
  SetupVibe; a web e o MCP mostram o command. O terminal no navegador fica
  fora pelo motivo da seção 3.
- **DEC-010**: teclas da TUI na Lista: `n` adicionar, `i` importar, `e`
  editar, `R` remover, `c` confirmar a identidade, `u` ler o estado,
  `space` marcar, `a` marcar todas, `t` instalar o Tailscale, `w` trocar
  para o endereço da rede Tailscale, `k` instalar chave, `enter` detalhe e,
  no detalhe, `g` abrir o vínculo. Na visão Chaves: `n` nova chave e `X`
  tirar de uma máquina. `E`, `L`, `T`, `P` e `M` são globais e ficam
  livres; o lote 5 confere que não há outra colisão.
- **DEC-011**: a instalação do Tailscale vale para Debian e Ubuntu, pelo
  repositório de `pkgs.tailscale.com` com a chave fixada do catálogo
  (`tailscalePackages`), que é o método oficial publicado (R-010). Arch e
  Omarchy remotos ficam fora porque o Tailscale só aponta a wiki do Arch e
  o AUR; a lista, o estado e as chaves funcionam neles.
- **DEC-012**: o `ssh copy-id` existente não muda nesta spec; o módulo
  Máquinas não usa o `accept-new` dele. Fica registrado como melhoria para
  uma spec futura, com o mesmo fluxo de confirmação.
- **DEC-013**: login por senha do servidor só pelo prompt do próprio `ssh`
  num terminal; nada de `sshpass`. Ações em lote usam `BatchMode=yes` e
  apontam a instalação da chave para a máquina que só entra com senha.
- **DEC-014**: a senha do sudo, quando o servidor pede, é lida num campo
  oculto da CLI ou da TUI e enviada na primeira linha do stdin de
  `sudo -S -k -p ''`, o mesmo formato de `shared/exec/sudo-secret.ts`. A
  web e o MCP recusam a máquina com o command, porque a senha passaria pela
  API.
- **DEC-015**: limites: oito leituras e quatro instalações ao mesmo tempo,
  15 s por leitura e 10 minutos por instalação, porque a máquina principal
  pode ser um notebook e a instalação depende do `apt` de cada servidor.
- **DEC-016**: a chave de entrada de cada máquina vence em 1 hora, a
  validade padrão de servidor novo na spec 0117 (DEC-005 de lá), é de uso
  único, pré-aprovada e com `tag:setupvibe`; a que não foi usada é apagada.
- **DEC-017**: sem a credencial da 0117, a importação da rede Tailscale usa
  os peers do cliente local e avisa que a lista pode estar incompleta; a
  instalação do Tailscale recusa e aponta `tailscale credential connect`.
- **DEC-018**: os nomes `keys`, `import`, `new` e `tailscale` são recusados
  como nome de máquina, porque são caminhos fixos da web.
- **DEC-019**: a ordem dos lotes e a alternância entre o agy Neon medium e o
  Opus 5.5 medium seguem a seção 15, começando pelo agy, como nas specs
  0117 e anteriores.

### 18. Definition of Done

- [x] `Definition Gate` está `Passed`.
- [x] `Plan Gate` está `Passed`.
- [x] `Delivery Gate` está `Passed`.
- [x] Todos os cenários `AC` aplicáveis passam.
- [x] Todos os requisitos possuem evidência de verificação.
- [x] Todas as tarefas na seção 14 estão concluídas.
- [x] Testes e checks estáticos disponíveis passam.

## Effort history

- 2026-12-29T11:10:48.636Z: 1 → 9. Módulo novo nas quatro edições com conexão SSH segura (identidade confirmada, verificação sempre ligada), cinco origens com a regra de juntar, chaves sem ler a privada, leitura em lote com limite e prazo, sudo remoto sem guardar senha, instalação do Tailscale com chave de uso único pelo stdin, migration nova, duas visões e onze páginas na web e na TUI, manuais de quatro edições.
