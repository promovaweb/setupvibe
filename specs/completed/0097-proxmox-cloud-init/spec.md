# Especificação integrada: Proxmox VE: cloud-init

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0097 |
| Slug | 0097-proxmox-cloud-init |
| Status | Complete |
| Effort | 7 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0096 com o cloud-init das VMs: um módulo de lógica novo, cinco commands, uma rota de leitura, duas tools no MCP, uma seção e três diálogos na web com mockup e Storybook, telas novas na TUI e manuais de quatro edições em dois idiomas. A senha do cloud-init fica fora de todas as superfícies. Sem tabela nova. |
| ClickUp Task | 17tr6jhmpjz |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Cloud-init no detalhe da VM na web e tela do cloud-init na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0094 a 0096 deixaram o SetupVibe 2 criar máquinas, clonar
modelos, baixar imagens e mexer em discos, placas, mídia e ordem de boot.
Uma VM clonada de um modelo de imagem de nuvem ainda sai sem usuário, sem
chave de SSH e sem endereço: o operador abre a interface do Proxmox para
preencher a aba Cloud-Init antes do primeiro início. O Luiz pediu em
23/12/2026 o "suport total para manipulação do proxmox tanto por api quando
local" e "tudo que for possivel fazer", e em 26/12/2026 mandou seguir o
programa até o fim; a spec 0096 deixou o cloud-init para esta.

#### Resultado desejado

O operador vê o cloud-init de uma VM, grava usuário, chaves públicas de
SSH, endereço de cada placa e DNS, cria ou remove a unidade, regenera a
imagem e lê a configuração que a VM vai receber, sempre com plano antes.
Tudo existe na CLI, na TUI, na web, na API e no MCP, pelo mesmo command
registrado, e a senha do cloud-init não passa por nenhuma superfície.

#### Métricas de sucesso

- Uma VM clonada de um modelo de nuvem sobe com usuário, chave e endereço
  sem abrir a interface do Proxmox.
- Nenhuma requisição de escrita sai com máquina, placa, endereço, chave,
  armazenamento ou posição inválida.
- Nenhuma saída, resposta ou registro traz a senha do cloud-init nem o
  resumo criptográfico dela.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0096 em 26/12/2026:
  `shared/proxmox/resources.ts` lê o detalhe do guest com discos, leitores,
  placas e ordem de boot; `shared/proxmox/guest-media.ts` reconhece a
  unidade de cloud-init (`isCloudInit`) e nunca a troca por mídia;
  `shared/proxmox/guest-hardware.ts` grava discos e placas e apaga volumes
  sem uso; `shared/proxmox/guest-config.ts` grava a configuração do guest e
  espera a tarefa; `shared/proxmox/provision.ts` lista os armazenamentos
  que aceitam discos. Nenhum módulo lê `ciuser`, `sshkeys` ou `ipconfigN`.

#### Fontes e contexto consultados

- `specs/completed/0096-proxmox-midia-boot-mover-disco/spec.md` e os
  relatórios dos cinco lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`,
  `shared/service/api/routes/proxmox.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`,
  `shared/tui/proxmox-media.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): o cloud-init é configuração da VM,
  gravada por `POST /nodes/{node}/qemu/{vmid}/config`: `ciuser`,
  `cipassword`, `sshkeys` (as chaves, uma por linha, codificadas como URL),
  `ipconfig[n]` (`ip=<dhcp|CIDR>`, `gw=`, `ip6=<auto|dhcp|CIDR>`, `gw6=`),
  `nameserver`, `searchdomain`, `ciupgrade`, `citype` e `cicustom`. A
  unidade é um disco com o volume `<armazenamento>:cloudinit`. As mudanças
  pendentes vêm de `GET /nodes/{node}/qemu/{vmid}/cloudinit`, a imagem é
  gerada de novo por `PUT` no mesmo caminho e a configuração gerada vem de
  `GET /nodes/{node}/qemu/{vmid}/cloudinit/dump` (`type`: `user`,
  `network` ou `meta`).
- `pvesh get|set|create <caminho>` usa os mesmos caminhos no próprio nó.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Recorte: o cloud-init fica nesta spec; console, redes do nó, cluster,
  usuários, firewall e Proxmox Backup Server vão para as seguintes
  (DEC-001).
- Senha: o PR-004 proíbe segredo em argumento, corpo de operação e contexto
  de agente. O acesso é por chave pública de SSH; a senha já gravada pode
  ser tirada, não definida (DEC-003).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Ler o cloud-init de uma VM, com os campos pendentes.
- Gravar usuário, chaves públicas de SSH, rede de cada placa, servidor de
  nomes, domínio de busca e atualização de pacotes, e tirar a senha.
- Criar e remover a unidade de cloud-init.
- Regenerar a imagem e ler a configuração gerada.
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições `remote`, `omarchy`,
  `linux` e `server`.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Definir a senha do cloud-init.
- Arquivos próprios de cloud-init (`cicustom`) e o tipo (`citype`): a
  leitura mostra, a gravação fica para depois.
- Importar imagem de nuvem como disco e criar o modelo a partir dela.
- Cloud-init em contêiner, que o Proxmox não tem.
- Console, redes do nó, cluster, usuários e firewall do Proxmox.
- Proxmox Backup Server.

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
- PR-004: segredo não passa por argumento, por corpo de operação nem pelo
  contexto de um agente.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real nem roda `pvesh`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Configurar o acesso e a rede de uma VM (P1)

Como operador, quero gravar usuário, chave de SSH e endereço no cloud-init
de uma VM, para que ela suba pronta para o primeiro acesso.

**Por que P1**: sem isso a VM clonada de um modelo de nuvem não aceita
login nem tem endereço conhecido.
**Teste independente**: `guest cloudinit set 100 --user admin --ip
net0=dhcp --yes` enviar `ciuser` e `ipconfig0` e regenerar a imagem.
**Requisitos**: FR-001, FR-002, NFR-001, NFR-002

#### US-002 — Cuidar da unidade e conferir o que a VM recebe (P2)

Como operador, quero criar a unidade de cloud-init, regenerar a imagem e
ler a configuração gerada, para preparar um modelo e conferir antes de
ligar a VM.

**Por que P2**: os modelos prontos já trazem a unidade; isso serve a quem
monta o próprio modelo e a quem depura.
**Teste independente**: `guest cloudinit drive 110 --storage local-lvm
--yes` gravar `ide2` com `local-lvm:cloudinit`.
**Requisitos**: FR-003, FR-004, NFR-001, NFR-002

#### US-003 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas ações na TUI, na web e no MCP, para que eu
ou um agente trabalhe de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as duas tools novas aparecem no MCP e a seção
Cloud-init aparece no detalhe da VM na web e na aba Proxmox da TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Leitura do cloud-init de uma VM

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Ver o cloud-init de uma VM

  Scenario: VM configurada
    Given a VM 100 com a unidade de cloud-init em "ide2", o usuário "deploy", duas chaves SSH, "ipconfig0" com "ip=192.168.1.10/24,gw=192.168.1.1" e o servidor de nomes "1.1.1.1"
    When o operador roda "proxmox guest cloudinit 100 --json"
    Then a saída traz a unidade, o usuário, as duas chaves com tipo, comentário e impressão digital, a rede de "net0" com endereço e gateway, o servidor de nomes e a atualização de pacotes ligada

  Scenario: saída em texto
    When o operador roda "proxmox guest cloudinit 100"
    Then a saída mostra uma linha por campo e uma linha por placa de rede

  Scenario: placa sem configuração
    Given a VM tem "net1" sem "ipconfig1"
    Then "net1" aparece como sem configuração de rede
```

#### AC-002 — Leitura: sem unidade, contêiner e mudanças pendentes

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-002
Feature: Casos da leitura do cloud-init

  Scenario: VM sem unidade de cloud-init
    Given a VM 110 sem unidade de cloud-init
    When o operador roda "proxmox guest cloudinit 110"
    Then a saída diz que a VM não tem unidade e como criar uma
    And os campos já gravados continuam aparecendo

  Scenario: mudanças que ainda não estão na imagem
    Given o Proxmox informa que "ciuser" mudou depois da última imagem gerada
    Then a saída lista "user" entre os campos pendentes

  Scenario Outline: máquina sem cloud-init
    When o operador roda "proxmox guest cloudinit <vmid>"
    Then o command falha com <motivo>

    Examples:
      | vmid | motivo                                        |
      | 200  | contêiner não usa cloud-init                  |
      | 999  | a máquina 999 não existe                      |
```

#### AC-003 — A leitura nunca mostra a senha

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-003
Feature: Senha fora da leitura

  Scenario: senha definida
    Given a VM 100 tem "cipassword" gravado
    When o operador roda "proxmox guest cloudinit 100 --json"
    Then a saída traz "passwordSet" verdadeiro
    And nenhum campo da saída traz o valor que o Proxmox devolveu em "cipassword"

  Scenario: senha ausente
    Given a VM 110 sem "cipassword"
    Then a saída traz "passwordSet" falso

  Scenario: detalhe do guest
    When o operador roda "proxmox guest show 100 --json"
    Then o campo "cloudInit" traz os mesmos dados, sem o valor da senha
```

#### AC-004 — Plano de alterar o cloud-init

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-004
Feature: Planejar a mudança do cloud-init

  Scenario: plano com o antes e o depois
    Given a VM 100 com o usuário "deploy"
    When o operador roda "proxmox guest cloudinit set 100 --user admin --nameserver 9.9.9.9 --dry-run"
    Then o plano mostra, para cada campo alterado, o valor atual e o novo
    And nenhuma requisição de escrita foi feita

  Scenario: VM ligada
    Given a VM 100 está ligada
    Then o plano avisa que o cloud-init aplica a mudança no próximo início

  Scenario: nada mudou
    When o operador pede os mesmos valores que já estão gravados
    Then o command diz que nada mudou e não escreve
```

#### AC-005 — Cloud-init gravado e imagem regenerada

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-005
Feature: Gravar o cloud-init

  Scenario: usuário e DNS
    When o operador roda "proxmox guest cloudinit set 100 --user admin --nameserver 9.9.9.9 --searchdomain casa.lan --yes"
    Then a requisição é POST /nodes/pve1/qemu/100/config com ciuser "admin", nameserver "9.9.9.9" e searchdomain "casa.lan"
    And o command espera a tarefa quando o Proxmox devolve um UPID
    And em seguida regenera a imagem com PUT /nodes/pve1/qemu/100/cloudinit

  Scenario: sem regenerar
    When o operador passa "--no-regenerate"
    Then só a configuração é gravada

  Scenario: campo esvaziado
    When o operador roda "proxmox guest cloudinit set 100 --user= --yes"
    Then a requisição leva "ciuser" na lista "delete"

  Scenario: atualização de pacotes
    When o operador passa "--upgrade off"
    Then a requisição leva ciupgrade 0
```

#### AC-006 — Chaves SSH

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-006
Feature: Chaves públicas de SSH

  Scenario: lista nova
    When o operador roda "proxmox guest cloudinit set 100 --ssh-key 'ssh-ed25519 AAAA... luiz@notebook' --ssh-key 'ssh-rsa AAAA... ci@build' --yes"
    Then a requisição leva "sshkeys" com as duas chaves, uma por linha, codificadas como a API do Proxmox pede

  Scenario: tirar todas
    When o operador passa "--no-ssh-keys"
    Then a requisição leva "sshkeys" na lista "delete"

  Scenario Outline: chave recusada
    When o operador passa "--ssh-key <valor>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | valor                                     | motivo                                          |
      | isto-nao-e-chave                          | o texto não é uma chave pública de SSH          |
      | -----BEGIN OPENSSH PRIVATE KEY-----       | chave privada não é aceita, sem repetir o texto |
      | ssh-ed25519 AAAA... a --no-ssh-keys       | --ssh-key e --no-ssh-keys não andam juntos      |
```

#### AC-007 — Rede por placa

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-007
Feature: Endereço de cada placa de rede

  Scenario: endereço fixo
    When o operador roda "proxmox guest cloudinit set 100 --ip net0=192.168.1.20/24,gw=192.168.1.1 --yes"
    Then a requisição leva ipconfig0 "ip=192.168.1.20/24,gw=192.168.1.1"

  Scenario: DHCP e IPv6
    When o operador passa "--ip net0=dhcp --ip6 net0=auto"
    Then a requisição leva ipconfig0 "ip=dhcp,ip6=auto"

  Scenario: só o IPv4 muda
    Given "ipconfig0" tem "ip=dhcp,ip6=auto"
    When o operador passa só "--ip net0=10.0.0.5/24"
    Then a requisição leva ipconfig0 "ip=10.0.0.5/24,ip6=auto"

  Scenario: tirar a configuração de uma placa
    When o operador passa "--ip net0= --ip6 net0="
    Then a requisição leva "ipconfig0" na lista "delete"

  Scenario Outline: rede recusada
    When o operador passa "<opção>"
    Then o command falha com <motivo>

    Examples:
      | opção                              | motivo                                        |
      | --ip net7=dhcp                     | a VM não tem a placa net7, com as que ela tem |
      | --ip net0=192.168.1.20             | falta o tamanho da rede, como /24             |
      | --ip net0=dhcp,gw=192.168.1.1      | gateway não anda com dhcp                     |
      | --ip6 net0=192.168.1.20/24         | o endereço não é IPv6                         |
```

#### AC-008 — Alteração: entradas recusadas antes de escrever

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-008
Feature: Validar a mudança do cloud-init

  Scenario Outline: entrada inválida
    When o operador roda "proxmox guest cloudinit set <argumentos>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | argumentos                         | motivo                                     |
      | 100                                | nenhuma mudança foi pedida                 |
      | 100 --user "nome com espaço"       | o nome de usuário não é válido             |
      | 100 --nameserver nao-e-ip          | o servidor de nomes não é um endereço      |
      | 100 --upgrade talvez               | --upgrade aceita on ou off                 |
      | 200 --user admin                   | contêiner não usa cloud-init               |
      | 999 --user admin                   | a máquina 999 não existe                   |

  Scenario: modelo
    Given a VM 120 é um modelo
    When o operador roda "proxmox guest cloudinit set 120 --user admin --yes"
    Then a configuração é gravada, porque o modelo passa o cloud-init aos clones

  Scenario: VM sem unidade
    Given a VM 110 sem unidade de cloud-init
    When o operador roda "proxmox guest cloudinit set 110 --user admin --yes"
    Then a configuração é gravada, a imagem não é regenerada e o resultado avisa que falta a unidade
```

#### AC-009 — Senha: nenhuma opção aceita, só a retirada

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-009
Feature: Senha do cloud-init

  Scenario: não existe opção de senha
    When o operador roda "proxmox guest cloudinit set 100 --password segredo"
    Then o command falha por opção desconhecida
    And o texto "segredo" não aparece na saída nem no registro

  Scenario: retirar a senha
    Given a VM 100 tem "cipassword" gravado
    When o operador roda "proxmox guest cloudinit set 100 --clear-password --yes"
    Then a requisição leva "cipassword" na lista "delete"

  Scenario: retirar o que não existe
    Given a VM 110 sem "cipassword"
    When o operador passa só "--clear-password"
    Then o command diz que nada mudou e não escreve
```

#### AC-010 — Plano da unidade de cloud-init

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-010
Feature: Planejar a unidade de cloud-init

  Scenario: plano de criar
    Given a VM 110 sem unidade e com "ide2" livre
    When o operador roda "proxmox guest cloudinit drive 110 --storage local-lvm --dry-run"
    Then o plano mostra a VM, a posição "ide2" e o armazenamento "local-lvm"
    And nenhuma requisição de escrita foi feita

  Scenario: ide2 ocupado
    Given a VM tem uma ISO em "ide2"
    Then o plano escolhe a próxima posição livre e diz qual

  Scenario: plano de remover
    Given a VM 100 com a unidade em "ide2"
    When o operador roda "proxmox guest cloudinit drive 100 --remove --dry-run"
    Then o plano mostra a unidade, o volume que será apagado e que os campos gravados ficam
```

#### AC-011 — Unidade criada e removida

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-011
Feature: Executar a mudança da unidade

  Scenario: criar
    When o operador roda "proxmox guest cloudinit drive 110 --storage local-lvm --yes"
    Then a requisição é POST /nodes/pve1/qemu/110/config com ide2 "local-lvm:cloudinit"
    And o command espera a tarefa e devolve a posição e o volume criado

  Scenario: posição escolhida
    When o operador passa "--drive scsi1"
    Then a requisição grava "scsi1"

  Scenario: remover
    When o operador roda "proxmox guest cloudinit drive 100 --remove --yes"
    Then a requisição leva "ide2" na lista "delete"
    And o Proxmox apaga o volume da unidade; um disco sem uso que sobrar com esse volume é apagado em seguida

  Scenario: tarefa que falha
    Given a tarefa termina com erro
    Then o command falha com a mensagem do Proxmox e o UPID
```

#### AC-012 — Unidade: entradas recusadas

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-012
Feature: Validar a unidade de cloud-init

  Scenario Outline: entrada inválida
    When o operador roda "proxmox guest cloudinit drive <argumentos>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | argumentos                                | motivo                                                   |
      | 110                                       | falta --storage ou --remove                              |
      | 110 --storage local-lvm --remove          | --storage e --remove não andam juntos                    |
      | 110 --storage nao-existe                  | o armazenamento não existe no nó, com os que existem     |
      | 110 --storage backups                     | o armazenamento não aceita discos de VM                  |
      | 110 --storage local-lvm --drive scsi0     | scsi0 já está em uso                                     |
      | 110 --storage local-lvm --drive net0      | net0 não é uma posição de disco                          |
      | 100 --storage local-lvm                   | a VM já tem unidade de cloud-init em ide2                |
      | 110 --remove                              | a VM não tem unidade de cloud-init                       |
      | 200 --storage local-lvm                   | contêiner não usa cloud-init                             |
```

#### AC-013 — Imagem regenerada

**Cobre**: US-002, FR-004

```gherkin
@US-002 @FR-004 @AC-013
Feature: Regenerar a imagem do cloud-init

  Scenario: plano
    Given a VM 100 com os campos "user" e "nameserver" pendentes
    When o operador roda "proxmox guest cloudinit regenerate 100 --dry-run"
    Then o plano lista os campos que entram na imagem
    And nenhuma requisição de escrita foi feita

  Scenario: executar
    When o operador roda "proxmox guest cloudinit regenerate 100 --yes"
    Then a requisição é PUT /nodes/pve1/qemu/100/cloudinit
    And o resultado diz que a imagem foi gerada de novo

  Scenario: nada pendente
    Given nenhum campo pendente
    When o operador roda "proxmox guest cloudinit regenerate 100 --yes"
    Then a imagem é gerada mesmo assim e o resultado diz que não havia mudança pendente
```

#### AC-014 — Configuração gerada, sem a senha

**Cobre**: US-002, FR-004, NFR-002

```gherkin
@US-002 @FR-004 @NFR-002 @AC-014
Feature: Ver a configuração que o cloud-init recebe

  Scenario: dados de usuário
    When o operador roda "proxmox guest cloudinit dump 100 --type user"
    Then a requisição é GET /nodes/pve1/qemu/100/cloudinit/dump com type "user"
    And a saída traz o texto gerado

  Scenario: rede e metadados
    When o operador pede "--type network" e depois "--type meta"
    Then cada leitura usa o tipo pedido

  Scenario: senha mascarada
    Given o texto gerado traz a linha "password: $5$abc$hash"
    Then a saída traz "password: (oculta)" no lugar
    And o texto "$5$abc$hash" não aparece na saída, em texto nem em JSON

  Scenario: padrão
    When o operador não passa --type
    Then o tipo é "user"
```

#### AC-015 — Regenerar e configuração gerada: recusas

**Cobre**: US-002, FR-004, NFR-001

```gherkin
@US-002 @FR-004 @NFR-001 @AC-015
Feature: Validar regenerar e a leitura da configuração gerada

  Scenario Outline: entrada inválida
    When o operador roda "proxmox guest cloudinit <argumentos>"
    Then o command falha com <motivo>

    Examples:
      | argumentos                 | motivo                                          |
      | regenerate 110             | a VM não tem unidade de cloud-init              |
      | regenerate 200             | contêiner não usa cloud-init                    |
      | regenerate 999             | a máquina 999 não existe                        |
      | dump 100 --type vendor     | --type aceita user, network ou meta             |
      | dump 200                   | contêiner não usa cloud-init                    |

  Scenario: Proxmox recusa
    Given o Proxmox responde 403 a PUT /nodes/pve1/qemu/100/cloudinit
    Then o command falha como permissão negada, com a mensagem do Proxmox

  Scenario: nenhuma escrita nas recusas
    Then nenhuma das entradas inválidas gera requisição de escrita
```

#### AC-016 — Operações do cloud-init pela API

**Cobre**: US-003, FR-005

```gherkin
@US-003 @FR-005 @AC-016
Feature: Cloud-init pela API do serviço

  Scenario: plano e execução de alterar
    When o cliente envia POST /api/v1/operations com o command "proxmox guest cloudinit set", o vmid 100 e o usuário "admin"
    Then a resposta é 201 com o plano
    And a execução da operação grava a configuração e regenera a imagem

  Scenario: unidade e regenerar
    When o cliente envia as operações "proxmox guest cloudinit drive" e "proxmox guest cloudinit regenerate"
    Then cada uma responde 201 com o próprio plano

  Scenario: OpenAPI
    When o cliente lê GET /api/v1/openapi.json
    Then as três operações e a leitura da configuração gerada estão descritas
```

#### AC-017 — Leituras do cloud-init pela API, sem a senha

**Cobre**: US-003, FR-005, NFR-002

```gherkin
@US-003 @FR-005 @NFR-002 @AC-017
Feature: Ler o cloud-init pela API

  Scenario: detalhe do guest
    When o cliente lê GET /api/v1/proxmox/casa/guests/100
    Then a resposta traz "cloudInit" com a unidade, o usuário, as chaves, as redes, os campos pendentes e "passwordSet"
    And o valor de "cipassword" não aparece em nenhum campo

  Scenario: contêiner
    When o cliente lê o detalhe do contêiner 200
    Then "cloudInit" é nulo

  Scenario: configuração gerada
    When o cliente lê GET /api/v1/proxmox/casa/guests/100/cloudinit-dump?type=user
    Then a resposta traz o tipo e o texto, com a senha mascarada
```

#### AC-018 — API: entradas recusadas

**Cobre**: US-003, FR-005, NFR-001

```gherkin
@US-003 @FR-005 @NFR-001 @AC-018
Feature: Validar o cloud-init pela API

  Scenario Outline: pedido recusado
    When o cliente envia <pedido>
    Then a resposta é <status> com o código <código>

    Examples:
      | pedido                                                              | status | código           |
      | a operação "proxmox guest cloudinit drive" sem storage nem remove   | 400    | invalid_argument |
      | a operação "proxmox guest cloudinit drive" com storage e remove     | 400    | invalid_argument |
      | a leitura cloudinit-dump com type "vendor"                          | 400    | invalid_argument |
      | a leitura cloudinit-dump de uma conexão que não existe              | 404    | connection_not_found |
      | qualquer operação sem sessão                                        | 401    | session_required |

  Scenario: plano recusado pelo command
    When a operação "proxmox guest cloudinit set" traz uma chave que não é pública
    Then a resposta é 201 com o plano em estado "failed", sem plano para executar e com o erro do command
    And nada é escrito no Proxmox

  Scenario: campo de senha no corpo
    When a operação "proxmox guest cloudinit set" traz a opção "password"
    Then a resposta é 400 "invalid_argument" e o valor não é repetido na resposta
```

#### AC-019 — Tools do cloud-init no MCP

**Cobre**: US-003, FR-006, NFR-003

```gherkin
@US-003 @FR-006 @NFR-003 @AC-019
Feature: Cloud-init pelo MCP

  Scenario: tools registradas
    When o cliente lista as tools numa edição com Proxmox
    Then "proxmox_guest_cloudinit" e "proxmox_guest_cloudinit_action" aparecem
    And o total de tools é 82

  Scenario: leitura
    When o cliente chama "proxmox_guest_cloudinit" com o vmid 100
    Then o resultado traz os mesmos dados do command "proxmox guest cloudinit"

  Scenario: configuração gerada
    When o cliente chama "proxmox_guest_cloudinit" com o vmid 100 e dump "network"
    Then o resultado traz o texto gerado para a rede

  Scenario: stdio e HTTP
    Then as duas tools respondem igual por stdio e por HTTP
```

#### AC-020 — MCP: plano por padrão e confirmação

**Cobre**: US-003, FR-006

```gherkin
@US-003 @FR-006 @AC-020
Feature: Escritas do cloud-init pelo MCP

  Scenario: dry_run por padrão
    When o cliente chama "proxmox_guest_cloudinit_action" com a ação "set", o vmid 100 e o usuário "admin"
    Then o resultado é o plano e nada é escrito

  Scenario: executar
    When o cliente repete a chamada com dry_run falso e confirm verdadeiro
    Then a configuração é gravada e a imagem regenerada

  Scenario: sem confirm
    When o cliente passa dry_run falso sem confirm
    Then a tool recusa e pede a confirmação

  Scenario Outline: as outras ações
    When o cliente chama a ação "<ação>" com dry_run falso e confirm verdadeiro
    Then o command "<command>" é executado

    Examples:
      | ação       | command                               |
      | drive      | proxmox guest cloudinit drive         |
      | regenerate | proxmox guest cloudinit regenerate    |
```

#### AC-021 — MCP: edições, paridade e senha fora

**Cobre**: US-003, FR-006, NFR-002, NFR-003

```gherkin
@US-003 @FR-006 @NFR-002 @NFR-003 @AC-021
Feature: Paridade do cloud-init no MCP

  Scenario: edições sem Proxmox
    When o cliente lista as tools nas edições macos, windows e wsl
    Then as duas tools não aparecem

  Scenario: paridade
    Then o teste de paridade tem os cinco commands do cloud-init nas quatro edições com Proxmox, com a tool de cada um

  Scenario: a tool não tem campo de senha
    Then o esquema de "proxmox_guest_cloudinit_action" não tem "password" nem "cipassword"
    And uma chamada com esse campo é recusada sem repetir o valor

  Scenario: leitura sem a senha
    Then o resultado de "proxmox_guest_cloudinit" traz "passwordSet" e nunca o valor
```

#### AC-022 — Web: seção Cloud-init e edição

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-022
Feature: Cloud-init no detalhe da VM

  Scenario: seção com os dados
    Given a VM 100 com cloud-init configurado
    When o operador abre /proxmox/casa/guests/100
    Then a seção Cloud-init mostra a unidade, o usuário, a quantidade de chaves, a rede de cada placa e o DNS

  Scenario: editar
    When o operador aciona Editar, troca o usuário para "admin" e confirma o plano
    Then a operação "proxmox guest cloudinit set" é enviada com o usuário "admin"
    And o detalhe é relido depois do resultado

  Scenario: nada mudou
    When o operador abre Editar e não muda nada
    Then o botão de atualizar fica desligado

  Scenario: rede de uma placa
    When o operador escolhe Endereço fixo em "net0" e preenche endereço e gateway
    Then a operação leva a opção de IP de "net0" com os dois valores
```

#### AC-023 — Web: unidade, regenerar e configuração gerada

**Cobre**: US-003, FR-007

```gherkin
@US-003 @FR-007 @AC-023
Feature: Ações do cloud-init na web

  Scenario: VM sem unidade
    Given a VM 110 sem unidade de cloud-init
    Then a seção explica o que falta e oferece Adicionar unidade, com o armazenamento em lista

  Scenario: mudanças pendentes
    Given a VM 100 com campos pendentes
    Then a seção mostra o aviso e o botão Regenerar imagem
    And acionar o botão abre o plano com os campos que entram

  Scenario: ver a configuração gerada
    When o operador aciona Ver configuração
    Then o diálogo mostra o texto de usuário e deixa trocar para rede e metadados
    And a senha aparece mascarada

  Scenario: remover a unidade
    When o operador aciona Remover unidade e confirma o plano
    Then a operação "proxmox guest cloudinit drive" é enviada com remove
```

#### AC-024 — Web: estados, erros e senha

**Cobre**: US-003, FR-007, NFR-001, NFR-002

```gherkin
@US-003 @FR-007 @NFR-001 @NFR-002 @AC-024
Feature: Estados do cloud-init na web

  Scenario: contêiner
    When o operador abre o detalhe do contêiner 200
    Then a seção Cloud-init não aparece

  Scenario: chave inválida
    When o operador cola um texto que não é chave pública
    Then o campo mostra o erro e o botão de atualizar fica desligado

  Scenario: plano recusado
    Given a API devolve o plano em estado "failed"
    Then o diálogo mostra a causa e mantém o formulário preenchido

  Scenario: senha
    Given a VM tem senha gravada
    Then o formulário mostra que há uma senha e oferece só "Tirar a senha"
    And não existe campo para digitar senha

  Scenario: sem armazenamento para a unidade
    Given nenhum armazenamento do nó aceita discos de VM
    Then Adicionar unidade explica e não deixa seguir
```

#### AC-025 — TUI: leitura e edição do cloud-init

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-025
Feature: Cloud-init na aba Proxmox da TUI

  Scenario: abrir
    Given a VM 100 selecionada
    When o operador aperta a tecla do cloud-init
    Then a tela mostra a unidade, o usuário, as chaves, a rede de cada placa, o DNS e os campos pendentes

  Scenario: editar
    When o operador escolhe Editar, troca o usuário e segue para o plano
    Then o plano mostra o valor atual e o novo
    And confirmar grava a configuração e regenera a imagem

  Scenario: nada mudou
    When o operador segue sem mudar nada
    Then a tela diz que nada mudou e não executa

  Scenario: quadros de referência
    Then a tela do cloud-init e o formulário têm quadros em 80x24, 100x30, 120x40 e 200x60
```

#### AC-026 — TUI: unidade, regenerar e configuração gerada

**Cobre**: US-003, FR-008

```gherkin
@US-003 @FR-008 @AC-026
Feature: Ações do cloud-init na TUI

  Scenario: adicionar a unidade
    Given a VM 110 sem unidade
    When o operador escolhe Adicionar unidade e um armazenamento da lista
    Then o plano mostra a posição e o armazenamento, e confirmar cria a unidade

  Scenario: regenerar
    Given campos pendentes
    When o operador escolhe Regenerar imagem
    Then o plano lista os campos e confirmar gera a imagem

  Scenario: ver a configuração gerada
    When o operador escolhe Ver configuração
    Then a tela mostra o texto, rola quando não cabe e troca entre usuário, rede e metadados
    And a senha aparece mascarada

  Scenario: remover a unidade
    When o operador escolhe Remover unidade
    Then o plano mostra o volume que será apagado
```

#### AC-027 — TUI: recusas, teclas e paridade

**Cobre**: US-003, FR-008, NFR-001, NFR-003

```gherkin
@US-003 @FR-008 @NFR-001 @NFR-003 @AC-027
Feature: Limites do cloud-init na TUI

  Scenario: contêiner
    Given o contêiner 200 selecionado
    When o operador aperta a tecla do cloud-init
    Then a tela diz que contêiner não usa cloud-init

  Scenario: erro do command
    Given o command recusa a chave SSH
    Then a tela mostra a causa e mantém o formulário preenchido

  Scenario: teclas
    Then a tecla nova aparece na barra de teclas e na ajuda, e o mouse faz o mesmo que o teclado

  Scenario: paridade
    Then os cinco commands do cloud-init têm a tecla da TUI em "shared/parity.ts"
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox guest cloudinit <vmid>` deve mostrar o cloud-init de uma VM: a unidade, o usuário, se há senha (`passwordSet`), as chaves públicas de SSH com tipo, comentário, impressão digital e o texto público de cada uma (`key`), a rede de cada placa, o servidor de nomes, o domínio de busca, a atualização de pacotes e os campos que mudaram depois da última imagem. O detalhe do guest passa a trazer `cloudInit` (nulo em contêiner).
- **FR-002**: `proxmox guest cloudinit set <vmid>` deve gravar `--user`, `--ssh-key` (repetível, troca a lista) ou `--no-ssh-keys`, `--ip <placa>=<dhcp|endereço/tamanho[,gw=<gateway>]>` e `--ip6 <placa>=<auto|dhcp|endereço/tamanho[,gw=<gateway>]>` (repetíveis), `--nameserver`, `--searchdomain`, `--upgrade on|off` e `--clear-password`; valor vazio tira o campo. Mostra o plano com o valor atual e o novo, pede confirmação (`--yes` dispensa) e, quando a VM tem a unidade, regenera a imagem depois de gravar (`--no-regenerate` dispensa).
- **FR-003**: `proxmox guest cloudinit drive <vmid>` deve criar a unidade de cloud-init com `--storage <armazenamento>` na posição de `--drive` (padrão: `ide2`, ou a próxima posição livre) ou removê-la com `--remove`, apagando o volume dela. Mostra o plano, pede confirmação e espera a tarefa.
- **FR-004**: `proxmox guest cloudinit regenerate <vmid>` deve gerar de novo a imagem do cloud-init, com plano e confirmação, e `proxmox guest cloudinit dump <vmid> --type user|network|meta` deve mostrar a configuração que a VM recebe, com a senha mascarada.
- **FR-005**: A API do serviço deve aceitar `proxmox guest cloudinit set`, `drive` e `regenerate` em `POST /api/v1/operations`, trazer `cloudInit` no detalhe do guest, servir `GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump` e descrever tudo no OpenAPI.
- **FR-006**: O MCP deve registrar `proxmox_guest_cloudinit` (leitura, com `dump` opcional) e `proxmox_guest_cloudinit_action` (ações `set`, `drive` e `regenerate`), por stdio e HTTP, nas quatro edições com Proxmox. As escritas vêm com `dry_run` verdadeiro.
- **FR-007**: A web deve mostrar a seção Cloud-init no detalhe da VM, com Editar, Adicionar unidade, Remover unidade, Regenerar imagem e Ver configuração, cada escrita com plano, progresso e resultado.
- **FR-008**: A aba Proxmox da TUI deve oferecer a leitura e a edição do cloud-init, a unidade, a regeneração e a configuração gerada, com escolha em lista, plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; máquina, placa, endereço, chave, armazenamento e posição são conferidos antes de escrever.
- **NFR-002**: a senha do cloud-init nunca entra nem sai: nenhuma superfície aceita senha, a leitura traz só `passwordSet` e a configuração gerada sai com a senha mascarada, também no registro de operações.
- **NFR-003**: paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- VM sem unidade de cloud-init: os campos são gravados e ficam guardados;
  nada chega ao sistema até a unidade existir, e a leitura avisa.
- VM ligada: o cloud-init lê a imagem no início; o plano avisa que a
  mudança vale no próximo início.
- `ide2` ocupado por ISO ou disco: a unidade vai para a próxima posição
  livre, e o plano diz qual.
- Placa sem `ipconfigN`: aparece como sem configuração; o sistema da VM
  decide o que fazer com ela.
- Chave privada colada por engano: recusada sem repetir o texto na saída
  nem no registro.
- Senha já gravada no Proxmox: a leitura diz que existe; o valor e o
  resumo dela nunca aparecem.
- Remover a unidade: o volume é apagado e os campos continuam na
  configuração da VM.
- Proxmox anterior à rota de mudanças pendentes: a leitura segue sem a
  lista de pendentes, com aviso.
- Troca do endereço de uma placa que já tinha configuração: o Proxmox não
  a lista entre os pendentes; a leitura avisa que a lista pode estar
  incompleta.
- VM ligada com a unidade em `ide` ou `sata`: criar ou remover a unidade
  fica pendente até a VM parar, e o plano avisa.
- VM com `cicustom`: a configuração gerada não mostra os arquivos
  próprios, que são os que a VM recebe; a leitura avisa.
- Rede menor que `/8`: o Proxmox recusa, e o command recusa antes.
- Token sem `VM.Config.Cloudinit`, `VM.Config.CDROM` (unidade) ou
  `VM.Audit` (leituras): a ação falha com a permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0096 é a base: transporte,
conexões, leitura de nós, guests e armazenamentos, discos e placas,
mídia, espera de tarefa, plano e trava por conexão.

#### Arquitetura e módulos

- `shared/proxmox/cloudinit.ts`: leitura, validação, plano e gravação do
  cloud-init, a unidade, a regeneração e a configuração gerada.
- `shared/proxmox/resources.ts`: ganha `cloudInit` no detalhe do guest.
- `shared/commands/proxmox.ts`: os cinco commands novos.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Uma rota de leitura nova, `cloudinit-dump`, ao lado do detalhe do guest;
`cloudInit` entra no detalhe e as escritas seguem pela rota de operações.

#### Views e experiência

Web: `GuestCloudInitSection`, `GuestCloudInitDialog`, `CloudInitDriveDialog`
e `CloudInitDumpDialog` em `web/src/modules/proxmox/`, ligados em
`GuestDetailPage`. TUI: telas em `shared/tui/proxmox-cloudinit.ts`,
ligadas em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Nenhum job do SetupVibe: a gravação da configuração e a criação da
unidade são tarefas do Proxmox, esperadas pelo command.

#### Estrutura de arquivos

```text
shared/proxmox/{cloudinit,resources}.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-cloudinit}.ts
shared/tests/proxmox-{cloudinit,cloudinit-drive,cloudinit-api,cloudinit-mcp}.test.ts
shared/tests/tui-proxmox-cloudinit.test.ts
web/src/modules/proxmox/{GuestCloudInitSection,GuestCloudInitDialog,CloudInitDriveDialog,CloudInitDumpDialog}.tsx
web/tests/modules/proxmox-cloudinit.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. O cloud-init vive na configuração da VM no Proxmox e
é lido a cada chamada.

#### Estados e transições

O cloud-init passa por sem unidade, com unidade e imagem em dia, e com
mudanças pendentes, que voltam a em dia quando a imagem é regenerada.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: a seção Cloud-init no detalhe da VM, com Editar, a unidade, Regenerar
imagem e Ver configuração, e as mesmas ações na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox/:connection/guests/:vmid` | detalhe do guest, com a seção Cloud-init da VM: unidade, usuário, chaves, rede por placa, DNS, pendências e as ações |
| Aba Proxmox (TUI) | os mesmos dados e ações, na tela do cloud-init da máquina selecionada |

#### Fluxo de informação e navegação

`/proxmox` → linha do guest → detalhe → seção Cloud-init → Editar, a
unidade ou Regenerar imagem → plano → progresso → o detalhe relido. Ver
configuração abre a leitura, sem plano.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: seção Cloud-init no detalhe da VM — **Rótulo**: Editar —
  **Destino**: diálogo do cloud-init.
- **Menu**: seção Cloud-init — **Rótulo**: Adicionar unidade ou Remover
  unidade — **Destino**: diálogo da unidade.
- **Menu**: seção Cloud-init — **Rótulo**: Regenerar imagem — **Destino**:
  diálogo com o plano.
- **Menu**: seção Cloud-init — **Rótulo**: Ver configuração — **Destino**:
  diálogo com o texto gerado.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Editar: usuário; chaves públicas de SSH, uma por linha, com a contagem e o
erro por linha; para cada placa, IPv4 (Sem configuração, DHCP ou Endereço
fixo com endereço e gateway) e IPv6 (Sem configuração, Automático, DHCP ou
Endereço fixo); servidores de nomes; domínio de busca; o toggle "Atualizar
pacotes no primeiro início"; e, quando há senha gravada, o toggle "Tirar a
senha". Unidade: o armazenamento em lista. Regenerar: sem campo.

#### Composição e disposição

A seção fica no detalhe da VM, depois dos discos e das placas, como lista
de definições com as ações no cabeçalho. As ações abrem em diálogo, com o
resumo do plano antes de confirmar. No diálogo de edição, cada placa é um
grupo com o nome dela. Em 390 px os diálogos ocupam a tela.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (diálogo, diálogo de plano das
operações, toggle, seletor, área de texto, abas, estado vazio) e os do
módulo Proxmox das specs 0091 a 0096 (`RadioCards`, `Meta`,
`usePlannedForm`, `useNodeRead`). Componente novo ganha story.

#### Estados e acessibilidade

Sem unidade, com mudanças pendentes, carregando armazenamentos, sem
armazenamento, erro de leitura, nada mudou, chave inválida, plano, plano
recusado, tarefa em andamento, tarefa com falha e resultado. Ações com
nome acessível, foco visível, diálogo com foco preso, erro ligado ao campo
e texto gerado em região que rola pelo teclado.

#### Contrato CRUD

- **Operações**: editar
- As telas usam o mesmo `PageHeader` reutilizável.
- **editar**: ação de edição do cloud-init que abre o diálogo com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T033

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
código. O transporte é injetado, como nas specs 0090 a 0096: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/proxmox-cloudinit.test.ts` | Passed: `bun test shared/tests/proxmox-cloudinit.test.ts` com 39 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-004, AC-005, AC-006, AC-007, AC-008, AC-009 | Unidade | `shared/tests/proxmox-cloudinit.test.ts` | Passed: `bun test shared/tests/proxmox-cloudinit.test.ts` com 39 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-010, AC-011, AC-012 | Unidade | `shared/tests/proxmox-cloudinit-drive.test.ts` | Passed: `bun test shared/tests/proxmox-cloudinit-drive.test.ts` com 24 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-013, AC-014, AC-015 | Unidade | `shared/tests/proxmox-cloudinit-drive.test.ts` | Passed: `bun test shared/tests/proxmox-cloudinit-drive.test.ts` com 24 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-016, AC-017, AC-018 | Integração | `shared/tests/proxmox-cloudinit-api.test.ts` | Passed: `bun test shared/tests/proxmox-cloudinit-api.test.ts` com 17 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-019, AC-020, AC-021 | Integração | `shared/tests/proxmox-cloudinit-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-cloudinit-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-022, AC-023, AC-024 | Componente | `web/tests/modules/proxmox-cloudinit.test.tsx` | Passed: `bun test web/tests/modules/proxmox-cloudinit.test.tsx` com 20 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| FR-008 | AC-025, AC-026, AC-027 | Componente | `shared/tests/tui-proxmox-cloudinit.test.ts` | Passed: `bun test shared/tests/tui-proxmox-cloudinit.test.ts` com 67 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-002, AC-006, AC-007, AC-008, AC-012, AC-015, AC-018, AC-024, AC-027 | Unidade | `shared/tests/proxmox-cloudinit.test.ts` | Passed: `bun test shared/tests/proxmox-cloudinit.test.ts` com 39 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-003, AC-009, AC-014, AC-017, AC-021, AC-024 | Unidade | `shared/tests/proxmox-cloudinit.test.ts` | Passed: `bun test shared/tests/proxmox-cloudinit.test.ts` com 39 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-019, AC-021, AC-027 | Integração | `shared/tests/proxmox-cloudinit-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-cloudinit-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 3484 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-cloudinit.test.ts shared/tests/proxmox-cloudinit-drive.test.ts shared/tests/proxmox-cloudinit-api.test.ts shared/tests/proxmox-cloudinit-mcp.test.ts web/tests/modules/proxmox-cloudinit.test.tsx shared/tests/tui-proxmox-cloudinit.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (leitura do cloud-init de uma vm) em `shared/tests/proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (leitura: sem unidade, contêiner e mudanças pendentes) em `shared/tests/proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (a leitura nunca mostra a senha) em `shared/tests/proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (plano de alterar o cloud-init) em `shared/tests/proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (cloud-init gravado e imagem regenerada) em `shared/tests/proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (chaves ssh) em `shared/tests/proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-001] Escrever o teste RED de AC-007 (rede por placa) em `shared/tests/proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-001] Escrever o teste RED de AC-008 (alteração: entradas recusadas antes de escrever) em `shared/tests/proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-001] Escrever o teste RED de AC-009 (senha: nenhuma opção aceita, só a retirada) em `shared/tests/proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-002] Escrever o teste RED de AC-010 (plano da unidade de cloud-init) em `shared/tests/proxmox-cloudinit-drive.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-drive.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-002] Escrever o teste RED de AC-011 (unidade criada e removida) em `shared/tests/proxmox-cloudinit-drive.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-drive.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-002] Escrever o teste RED de AC-012 (unidade: entradas recusadas) em `shared/tests/proxmox-cloudinit-drive.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-drive.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-002] Escrever o teste RED de AC-013 (imagem regenerada) em `shared/tests/proxmox-cloudinit-drive.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-002, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-drive.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-002] Escrever o teste RED de AC-014 (configuração gerada, sem a senha) em `shared/tests/proxmox-cloudinit-drive.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-002, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-drive.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-002] Escrever o teste RED de AC-015 (regenerar e configuração gerada: recusas) em `shared/tests/proxmox-cloudinit-drive.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-002, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-drive.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-003] Escrever o teste RED de AC-016 (operações do cloud-init pela api) em `shared/tests/proxmox-cloudinit-api.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-003, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-003] Escrever o teste RED de AC-017 (leituras do cloud-init pela api, sem a senha) em `shared/tests/proxmox-cloudinit-api.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-003, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-003] Escrever o teste RED de AC-018 (api: entradas recusadas) em `shared/tests/proxmox-cloudinit-api.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-003, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-003] Escrever o teste RED de AC-019 (tools do cloud-init no mcp) em `shared/tests/proxmox-cloudinit-mcp.test.ts`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-003, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-003] Escrever o teste RED de AC-020 (mcp: plano por padrão e confirmação) em `shared/tests/proxmox-cloudinit-mcp.test.ts`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-003, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-003] Escrever o teste RED de AC-021 (mcp: edições, paridade e senha fora) em `shared/tests/proxmox-cloudinit-mcp.test.ts`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-003, FR-006, NFR-002, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-003] Escrever o teste RED de AC-022 (web: seção cloud-init e edição) em `web/tests/modules/proxmox-cloudinit.test.tsx`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cloudinit.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-003] Escrever o teste RED de AC-023 (web: unidade, regenerar e configuração gerada) em `web/tests/modules/proxmox-cloudinit.test.tsx`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-003, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cloudinit.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-003] Escrever o teste RED de AC-024 (web: estados, erros e senha) em `web/tests/modules/proxmox-cloudinit.test.tsx`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-003, FR-007, NFR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cloudinit.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-003] Escrever o teste RED de AC-025 (tui: leitura e edição do cloud-init) em `shared/tests/tui-proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T026 [TEST] [TDD] [US-003] Escrever o teste RED de AC-026 (tui: unidade, regenerar e configuração gerada) em `shared/tests/tui-proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-026` — Refs: AC-026, US-003, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T027 [TEST] [TDD] [US-003] Escrever o teste RED de AC-027 (tui: recusas, teclas e paridade) em `shared/tests/tui-proxmox-cloudinit.test.ts`, com o marcador `SPECSFY: AC-027` — Refs: AC-027, US-003, FR-008, NFR-001, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T028 [CODE] [US-001] Implementar a leitura do cloud-init, a validação e o plano da alteração e a gravação com a regeneração em `shared/proxmox/cloudinit.ts`, e `cloudInit` no detalhe do guest em `shared/proxmox/resources.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-012, AC-014, AC-015, AC-017, AC-018, AC-021, AC-024, AC-027, US-001, FR-001, FR-002, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-012","AC-014","AC-015","AC-017","AC-018","AC-021","AC-024","AC-027","US-001","FR-001","FR-002","NFR-001","NFR-002"],"files":["shared/proxmox/cloudinit.ts","shared/proxmox/resources.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cloudinit.test.ts shared/tests/proxmox-cloudinit-drive.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-002] Implementar a criação e a remoção da unidade, a regeneração da imagem e a leitura da configuração gerada com a senha mascarada em `shared/proxmox/cloudinit.ts` — Refs: AC-002, AC-003, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-017, AC-018, AC-021, AC-024, AC-027, US-002, FR-003, FR-004, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-drive.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-002","AC-003","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-017","AC-018","AC-021","AC-024","AC-027","US-002","FR-003","FR-004","NFR-001","NFR-002"],"files":["shared/proxmox/cloudinit.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cloudinit.test.ts shared/tests/proxmox-cloudinit-drive.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-001] Registrar os commands `proxmox guest cloudinit`, `cloudinit set`, `cloudinit drive`, `cloudinit regenerate` e `cloudinit dump` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run` e `--yes` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, US-001, FR-001, FR-002, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","US-001","FR-001","FR-002","FR-003","FR-004"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cloudinit.test.ts shared/tests/proxmox-cloudinit-drive.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-003] Aceitar os três commands de escrita em `shared/service/api/operations/catalog.ts`, expor `cloudInit` no esquema do guest e a rota `cloudinit-dump` em `shared/service/api/routes/proxmox.ts` e descrever tudo em `shared/service/api/openapi.ts` — Refs: AC-002, AC-003, AC-006, AC-007, AC-008, AC-009, AC-012, AC-014, AC-015, AC-016, AC-017, AC-018, AC-021, AC-024, AC-027, US-003, FR-005, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-002","AC-003","AC-006","AC-007","AC-008","AC-009","AC-012","AC-014","AC-015","AC-016","AC-017","AC-018","AC-021","AC-024","AC-027","US-003","FR-005","NFR-001","NFR-002"],"files":["shared/service/api/operations/catalog.ts","shared/service/api/routes/proxmox.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cloudinit-api.test.ts shared/tests/proxmox-cloudinit-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-003] Registrar as tools `proxmox_guest_cloudinit` e `proxmox_guest_cloudinit_action` em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão — Refs: AC-003, AC-009, AC-014, AC-017, AC-019, AC-020, AC-021, AC-024, AC-027, US-003, FR-006, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-cloudinit-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-003","AC-009","AC-014","AC-017","AC-019","AC-020","AC-021","AC-024","AC-027","US-003","FR-006","NFR-002","NFR-003"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-cloudinit-api.test.ts shared/tests/proxmox-cloudinit-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T033 [CODE] [US-003] Implementar a ação de edição do cloud-init, que abre com os valores atuais, em `web/src/modules/proxmox/GuestCloudInitDialog.tsx`, com story e os dados em `mockup/data/proxmox.ts` — Refs: AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-022, AC-023, AC-024, US-003, FR-007, FR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cloudinit.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-022","AC-023","AC-024","US-003","FR-007","FR-002"],"files":["web/src/modules/proxmox/GuestCloudInitDialog.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-cloudinit.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [CODE] [US-003] Implementar a seção em `web/src/modules/proxmox/GuestCloudInitSection.tsx`, a unidade em `web/src/modules/proxmox/CloudInitDriveDialog.tsx` e a configuração gerada em `web/src/modules/proxmox/CloudInitDumpDialog.tsx`, com stories — Refs: AC-010, AC-011, AC-012, AC-013, AC-014, AC-015, AC-022, AC-023, AC-024, US-003, FR-007, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cloudinit.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-010","AC-011","AC-012","AC-013","AC-014","AC-015","AC-022","AC-023","AC-024","US-003","FR-007","FR-003","FR-004"],"files":["web/src/modules/proxmox/GuestCloudInitSection.tsx","web/src/modules/proxmox/CloudInitDriveDialog.tsx","web/src/modules/proxmox/CloudInitDumpDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-cloudinit.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T035 [CODE] [US-003] Ligar a seção em `web/src/modules/proxmox/GuestDetailPage.tsx`, a leitura em `web/src/lib/api.ts`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/i18n/web-messages.ts` — Refs: AC-002, AC-003, AC-006, AC-007, AC-008, AC-009, AC-012, AC-014, AC-015, AC-017, AC-018, AC-021, AC-022, AC-023, AC-024, AC-027, US-003, FR-007, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-cloudinit.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-002","AC-003","AC-006","AC-007","AC-008","AC-009","AC-012","AC-014","AC-015","AC-017","AC-018","AC-021","AC-022","AC-023","AC-024","AC-027","US-003","FR-007","NFR-001","NFR-002"],"files":["web/src/modules/proxmox/GuestDetailPage.tsx","web/src/lib/api.ts","web/src/lib/types.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-cloudinit.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T036 [CODE] [US-003] Implementar as telas do cloud-init em `shared/tui/proxmox-cloudinit.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-002, AC-006, AC-007, AC-008, AC-012, AC-015, AC-018, AC-019, AC-021, AC-024, AC-025, AC-026, AC-027, US-003, FR-008, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025, T026, T027
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-cloudinit.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-002","AC-006","AC-007","AC-008","AC-012","AC-015","AC-018","AC-019","AC-021","AC-024","AC-025","AC-026","AC-027","US-003","FR-008","NFR-001","NFR-003"],"files":["shared/tui/proxmox-cloudinit.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-cloudinit.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T037 [DOC] [US-003] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-016, AC-017, AC-018, AC-019, AC-020, AC-021, US-003, FR-005, FR-006 — Depends: T028, T029, T030, T031, T032, T033, T034, T035, T036
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T037","refs":["AC-016","AC-017","AC-018","AC-019","AC-020","AC-021","US-003","FR-005","FR-006"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T038 [TEST] [US-003] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-cloudinit-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-019, AC-021, AC-027, US-003, NFR-003 — Depends: T037
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T015 e T028 a T030.
2. Lote 2 (API e MCP): T016 a T021, T031 e T032.
3. Lote 3 (web, mockup e Storybook): T022 a T024 e T033 a T035.
4. Lote 4 (TUI): T025 a T027 e T036.
5. Lote 5 (manuais): T037.

T038 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0096 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.110`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- VM que sobe sem acesso por cloud-init errado → o plano mostra o valor
  atual e o novo, as chaves são conferidas e a configuração gerada pode
  ser lida antes de ligar a VM.
- Senha ou chave privada exposta → nenhuma superfície aceita senha, a
  chave privada é recusada sem eco e a configuração gerada sai mascarada.
- Perder a rede de uma VM em produção → a mudança só vale no próximo
  início, e o plano avisa.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica devida.

#### Suposições

- O token da conexão tem `VM.Audit` para ler, `VM.Config.Cloudinit` para
  gravar e regenerar e, para a unidade, também `VM.Config.CDROM`. A lista
  foi conferida pelo lote 1 nos fontes públicos do Proxmox (`qemu-server`
  e `pve-access-control`), não num servidor.
- Os parâmetros das rotas de cloud-init seguem a documentação pública; o
  lote 1 confere nos fontes públicos e registra o que divergir.

### 17. Decisões

- **DEC-001**: esta spec cobre o cloud-init; console, redes do nó, cluster,
  usuários, firewall e Proxmox Backup Server vão para as seguintes.
- **DEC-002**: sem tabela nova — tudo é lido do Proxmox a cada chamada.
- **DEC-003**: nenhuma superfície define a senha do cloud-init. O acesso é
  por chave pública de SSH. `--clear-password` tira a senha gravada por
  fora, a leitura traz só `passwordSet` e a configuração gerada mascara a
  linha da senha.
- **DEC-004**: `--ssh-key` troca a lista inteira, como o Proxmox grava; a
  web e a TUI mostram a lista atual para editar.
- **DEC-005**: depois de gravar, o command regenera a imagem quando a VM
  tem a unidade — é o que a interface do Proxmox faz ao aplicar.
  `--no-regenerate` deixa para depois.
- **DEC-006**: remover a unidade apaga o volume dela sem confirmação
  digitada, porque a imagem é gerada de novo a partir dos campos, que
  ficam na configuração.
- **DEC-007**: `cicustom` e `citype` aparecem na leitura e não são
  gravados nesta spec: `cicustom` pede arquivos no armazenamento de
  snippets do nó.
- **DEC-008**: no MCP, as três escritas são ações de
  `proxmox_guest_cloudinit_action`, e a leitura e a configuração gerada
  ficam em `proxmox_guest_cloudinit`.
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
| 2026-12-26 | 7 | Estimativa inicial: módulo novo de cloud-init em cinco superfícies, com a regra da senha, sem tabela nova. |
