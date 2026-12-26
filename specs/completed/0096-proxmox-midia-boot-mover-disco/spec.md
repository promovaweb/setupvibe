# Especificação integrada: Proxmox VE: mídia de CD, ordem de boot, mover disco e rodar agendamento

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0096 |
| Slug | 0096-proxmox-midia-boot-mover-disco |
| Status | Complete |
| Effort | 8 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0095 com a mídia do leitor de CD, a ordem de boot, a mudança de armazenamento de um disco e a execução imediata de um agendamento: um módulo de lógica novo e dois ampliados, quatro commands, duas tools e duas ações novas no MCP, três diálogos novos e um ampliado na web com mockup e Storybook, telas novas na TUI e manuais de quatro edições em dois idiomas. Sem tabela nova. |
| ClickUp Task | 17tr6jhmpe5 |
| Milestones | |
| Especialistas | |
| Definition Gate | Passed |
| Plan Gate | Passed |
| Delivery Gate | Passed |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (mídia, ordem de boot e mover disco no detalhe do guest e Rodar agora nos agendamentos, na web e na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

As specs 0094 e 0095 deixaram o SetupVibe 2 criar máquinas, baixar imagens
e mexer em discos e placas. Depois de instalar o sistema, o operador ainda
abre a interface do Proxmox para tirar a ISO do leitor, pôr o disco à
frente na ordem de boot, levar um disco para um armazenamento mais rápido
e disparar na hora um backup agendado. O Luiz pediu em 23/12/2026 o "suport
total para manipulação do proxmox tanto por api quando local" e "tudo que
for possivel fazer", e em 26/12/2026 mandou seguir o programa até o fim; a
spec 0095 deixou a mídia, a ordem de boot e a mudança de armazenamento
para esta.

#### Resultado desejado

O operador troca ou ejeta a mídia de uma VM, vê e muda a ordem de boot,
move um disco ou um volume para outro armazenamento e roda agora um
agendamento de backup, sempre com plano antes e com a tarefa do Proxmox
acompanhada até o fim. Tudo existe na CLI, na TUI, na web, na API e no MCP,
pelo mesmo command registrado.

#### Métricas de sucesso

- Uma VM criada pelo SetupVibe é instalada e passa a iniciar pelo disco sem
  abrir a interface do Proxmox.
- Nenhuma requisição de escrita sai com máquina, leitor, ISO, dispositivo,
  disco, armazenamento, agendamento ou nó inválido.
- Um agendamento roda na hora com as mesmas opções que usa no horário.
- `bun run validate` e `bun run docs:coverage` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0095 em 26/12/2026:
  `shared/proxmox/resources.ts` lê o detalhe do guest com discos, leitores
  de CD (`cdrom`), discos sem uso e o disco de boot (`bootDiskOf`);
  `shared/proxmox/guest-hardware.ts` acrescenta e remove discos e placas;
  `shared/proxmox/images.ts` e `provision.ts` listam as ISOs de um nó;
  `shared/proxmox/backup-jobs.ts` lê, cria, altera e remove agendamentos;
  `shared/proxmox/backups.ts` envia um backup avulso (`runBackup`) e espera
  a tarefa (`sendCopyTask`).

#### Fontes e contexto consultados

- `specs/completed/0095-proxmox-imagens-discos-placas/spec.md` e os
  relatórios dos cinco lotes.
- `shared/proxmox/`, `shared/commands/proxmox.ts`,
  `shared/service/api/operations/catalog.ts`, `shared/mcp/tools.ts`,
  `shared/parity.ts`, `shared/tui/proxmox.ts`,
  `shared/tui/proxmox-hardware.ts`, `web/src/modules/proxmox/`.

#### Documentação consultada

- API do Proxmox VE (`/api2/json`): a mídia e a ordem de boot são chaves da
  configuração da VM, gravadas por `POST /nodes/{node}/qemu/{vmid}/config`,
  que devolve o UPID: o leitor como `<volume>,media=cdrom` ou
  `none,media=cdrom`, e `boot` como `order=<dispositivo>;<dispositivo>`.
  Mover disco de VM em `POST /nodes/{node}/qemu/{vmid}/move_disk` (`disk`,
  `storage`, `delete`, `format`) e volume de contêiner em
  `POST /nodes/{node}/lxc/{vmid}/move_volume` (`volume`, `storage`,
  `delete`), os dois com UPID. Backup em `POST /nodes/{node}/vzdump`
  (`vmid`, `storage`, `mode`, `compress`, `notes-template`,
  `prune-backups`), com UPID; o agendamento é lido em
  `GET /cluster/backup/{id}`.
- `pvesh create|set <caminho>` usa os mesmos caminhos no próprio nó.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em `research/`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Recorte: mídia, ordem de boot, mover disco e rodar agendamento ficam
  nesta spec; cloud-init, console, redes do nó, cluster, usuários, firewall
  e Proxmox Backup Server vão para as seguintes (DEC-001).
- Rodar agendamento: o Proxmox não tem uma rota que rode o agendamento
  inteiro; a interface dele envia um backup por nó. O SetupVibe faz o mesmo
  (DEC-004).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Trocar e ejetar a mídia do leitor de CD de uma VM.
- Ler e gravar a ordem de boot de uma VM.
- Mover disco de VM e volume de contêiner para outro armazenamento do
  mesmo nó.
- Rodar agora um agendamento de backup.
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições `remote`, `omarchy`,
  `linux` e `server`.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Trocar o barramento de um disco e religar um disco sem uso.
- Mover disco para um armazenamento de outro nó ou para outra máquina.
- Cloud-init, TPM e passagem de dispositivos.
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

#### US-001 — Trocar a mídia e a ordem de boot (P1)

Como operador, quero tirar a ISO do leitor e escolher por onde a VM inicia,
para terminar a instalação de uma máquina criada pelo SetupVibe.

**Por que P1**: sem isso a VM volta ao instalador a cada início.
**Teste independente**: `guest media 100 --eject --yes` enviar o leitor
vazio e `guest boot 100 --order scsi0,ide2 --yes` enviar a ordem.
**Requisitos**: FR-001, FR-002, NFR-001, NFR-002

#### US-002 — Mover um disco de armazenamento (P2)

Como operador, quero levar um disco para outro armazenamento, para liberar
espaço ou pôr dados num disco mais rápido.

**Por que P2**: é manutenção sobre máquinas que já existem.
**Teste independente**: `guest disk move 100 --disk scsi1 --storage ssd
--yes` enviar `move_disk` e esperar a tarefa.
**Requisitos**: FR-003, NFR-001, NFR-002

#### US-003 — Rodar um agendamento agora (P2)

Como operador, quero disparar na hora um backup agendado, para ter a cópia
antes de uma mudança sem montar o backup à mão.

**Por que P2**: o backup avulso da spec 0092 já cobre uma máquina por vez.
**Teste independente**: `backup job run backup-a1b2 --yes` enviar um
`vzdump` por nó com as máquinas do agendamento.
**Requisitos**: FR-004, NFR-001, NFR-002

#### US-004 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas ações na TUI, na web e no MCP, para que eu
ou um agente trabalhe de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as duas tools novas aparecem no MCP e Trocar mídia
aparece no detalhe da VM na web e na aba Proxmox da TUI.
**Requisitos**: FR-005, FR-006, FR-007, FR-008, NFR-001, NFR-002, NFR-003

### 6. Cenários BDD de aceite

#### AC-001 — Plano de trocar a mídia do leitor de CD

**Cobre**: US-001, FR-001

```gherkin
@US-001 @FR-001 @AC-001
Feature: Trocar a mídia de uma VM

  Scenario: plano de inserir uma ISO
    Given a VM 100 com o leitor "ide2" e a ISO "local:iso/debian-13.iso"
    When o operador roda "proxmox guest media 100 --iso local:iso/alpine.iso --dry-run"
    Then o plano mostra a VM, o leitor "ide2", a mídia atual e a nova
    And nenhuma requisição de escrita foi feita

  Scenario: plano de ejetar
    When o operador roda "proxmox guest media 100 --eject --dry-run"
    Then o plano mostra que o leitor "ide2" fica vazio

  Scenario: VM sem leitor de CD
    Given a VM 110 sem nenhum leitor
    When o operador roda "proxmox guest media 110 --iso local:iso/alpine.iso --dry-run"
    Then o plano mostra que o leitor "ide2" será criado
```

#### AC-002 — Mídia trocada e ejetada

**Cobre**: US-001, FR-001, NFR-002

```gherkin
@US-001 @FR-001 @NFR-002 @AC-002
Feature: Executar a troca de mídia

  Scenario: inserir
    When o operador roda "proxmox guest media 100 --iso local:iso/alpine.iso --yes"
    Then a requisição é POST /nodes/pve1/qemu/100/config com ide2 "local:iso/alpine.iso,media=cdrom"
    And o command espera a tarefa quando o Proxmox devolve um UPID

  Scenario: ejetar
    When o operador roda "proxmox guest media 100 --eject --yes"
    Then a requisição leva ide2 "none,media=cdrom"

  Scenario: leitor escolhido
    Given a VM com os leitores "ide2" e "sata1"
    When o operador passa "--drive sata1"
    Then a requisição altera "sata1" e não toca em "ide2"

  Scenario: tarefa que falha
    Given a tarefa termina com erro
    Then o command falha com a mensagem do Proxmox e o UPID
```

#### AC-003 — Mídia: entradas recusadas antes de escrever

**Cobre**: US-001, FR-001, NFR-001

```gherkin
@US-001 @FR-001 @NFR-001 @AC-003
Feature: Validar a troca de mídia

  Scenario Outline: entrada inválida
    When o operador roda "proxmox guest media <argumentos>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | argumentos                                    | motivo                                              |
      | 100                                           | falta --iso ou --eject                              |
      | 100 --iso local:iso/a.iso --eject             | --iso e --eject não andam juntos                    |
      | 100 --iso local:iso/nao-existe.iso            | a ISO não está no nó da VM, com as que estão        |
      | 100 --iso local:vztmpl/debian.tar.zst         | o volume não é uma ISO                              |
      | 100 --iso local:iso/a.iso --drive scsi0       | scsi0 é um disco, não um leitor de CD               |
      | 200 --eject                                   | contêiner não tem leitor de CD                      |
      | 999 --eject                                   | a máquina 999 não existe                            |

  Scenario: a mesma mídia
    When o operador pede a ISO que já está no leitor
    Then o command diz que nada mudou e não escreve
```

#### AC-004 — Leitura da ordem de boot

**Cobre**: US-001, FR-002

```gherkin
@US-001 @FR-002 @AC-004
Feature: Ver a ordem de boot

  Scenario: ordem definida
    Given a VM 100 com boot "order=scsi0;ide2;net0"
    When o operador roda "proxmox guest boot 100 --json"
    Then a saída traz a ordem "scsi0", "ide2" e "net0" e os dispositivos que podem entrar nela, com o tipo de cada um

  Scenario: sem ordem definida
    Given a VM sem a opção boot
    Then a saída traz a ordem vazia e diz que o Proxmox usa o padrão dele

  Scenario: detalhe do guest
    When o operador roda "proxmox guest show 100 --json"
    Then o detalhe traz "bootOrder" com a mesma lista, e "bootOrder" nulo num contêiner
```

#### AC-005 — Ordem de boot alterada

**Cobre**: US-001, FR-002, NFR-002

```gherkin
@US-001 @FR-002 @NFR-002 @AC-005
Feature: Mudar a ordem de boot

  Scenario: plano
    When o operador roda "proxmox guest boot 100 --order ide2,scsi0 --dry-run"
    Then o plano mostra a ordem atual e a nova
    And nenhuma requisição de escrita foi feita

  Scenario: envio
    When o operador roda "proxmox guest boot 100 --order ide2,scsi0 --yes"
    Then a requisição é POST /nodes/pve1/qemu/100/config com boot "order=ide2;scsi0"
    And o command espera a tarefa quando o Proxmox devolve um UPID

  Scenario: VM ligada
    Given a VM está ligada
    Then o plano avisa que a ordem nova vale no próximo início
```

#### AC-006 — Ordem de boot: entradas recusadas antes de escrever

**Cobre**: US-001, FR-002, NFR-001

```gherkin
@US-001 @FR-002 @NFR-001 @AC-006
Feature: Validar a ordem de boot

  Scenario Outline: entrada inválida
    When o operador roda "proxmox guest boot 100 --order <ordem>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | ordem         | motivo                                                    |
      | scsi9         | scsi9 não existe na VM, com os dispositivos que existem   |
      | scsi0,scsi0   | scsi0 aparece duas vezes                                  |
      | unused0       | disco sem uso não entra na ordem                          |

  Scenario: a mesma ordem
    When o operador pede a ordem que a VM já tem
    Then o command diz que nada mudou e não escreve

  Scenario: contêiner
    When o operador roda "proxmox guest boot 200 --order rootfs"
    Then o command falha dizendo que contêiner não tem ordem de boot
```

#### AC-007 — Plano de mover um disco

**Cobre**: US-002, FR-003

```gherkin
@US-002 @FR-003 @AC-007
Feature: Mover um disco para outro armazenamento

  Scenario: plano de VM
    Given a VM 100 com "scsi1" em "local-lvm", de 50 GiB
    When o operador roda "proxmox guest disk move 100 --disk scsi1 --storage ssd --dry-run"
    Then o plano mostra o disco, o tamanho, a origem "local-lvm", o destino "ssd" e que o volume antigo fica guardado como disco sem uso
    And nenhuma requisição de escrita foi feita

  Scenario: plano com --delete-source
    When o operador passa "--delete-source"
    Then o plano avisa que o volume antigo é apagado depois da cópia

  Scenario: plano de contêiner
    When o operador roda "proxmox guest disk move 200 --disk rootfs --storage ssd --dry-run"
    Then o plano mostra o volume "rootfs" do contêiner desligado
```

#### AC-008 — Disco movido e tarefa esperada

**Cobre**: US-002, FR-003, NFR-002

```gherkin
@US-002 @FR-003 @NFR-002 @AC-008
Feature: Executar a mudança de armazenamento

  Scenario: VM
    When o operador roda "proxmox guest disk move 100 --disk scsi1 --storage ssd --yes"
    Then a requisição é POST /nodes/pve1/qemu/100/move_disk com disk "scsi1" e storage "ssd"
    And o command espera a tarefa do Proxmox e devolve o volume novo lido da configuração

  Scenario: contêiner
    When o operador roda "proxmox guest disk move 200 --disk mp0 --storage ssd --yes"
    Then a requisição é POST /nodes/pve1/lxc/200/move_volume com volume "mp0" e storage "ssd"

  Scenario: apagar a origem e formato
    When o operador passa "--delete-source --format qcow2" numa VM
    Then a requisição leva delete 1 e format "qcow2"

  Scenario: tarefa que falha ou passa do prazo
    Given a tarefa termina com erro, ou passa de "--timeout" (padrão 3600 segundos)
    Then o command falha com a mensagem do Proxmox e o UPID, dizendo que a tarefa continua no Proxmox quando é prazo
```

#### AC-009 — Mover disco: entradas recusadas antes de escrever

**Cobre**: US-002, FR-003, NFR-001

```gherkin
@US-002 @FR-003 @NFR-001 @AC-009
Feature: Validar a mudança de armazenamento

  Scenario Outline: entrada inválida
    When o operador roda "proxmox guest disk move <argumentos>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | argumentos                                        | motivo                                                      |
      | 100 --storage ssd                                 | falta --disk                                                |
      | 100 --disk scsi1                                  | falta --storage                                             |
      | 100 --disk scsi9 --storage ssd                    | scsi9 não existe, com os discos que existem                 |
      | 100 --disk ide2 --storage ssd                     | leitor de CD não é movido                                   |
      | 100 --disk scsi1 --storage local-lvm              | o disco já está em local-lvm                                |
      | 100 --disk scsi1 --storage isos                   | o armazenamento isos não aceita discos, com os que aceitam  |
      | 200 --disk mp0 --storage ssd --format qcow2       | --format vale só para VM                                    |
      | 100 --disk scsi1 --storage ssd --format iso       | formato que não é raw, qcow2 nem vmdk                       |

  Scenario: armazenamento de outro nó
    When o armazenamento existe só em "pve2" e a VM está em "pve1"
    Then o command falha listando os armazenamentos do nó da VM
```

#### AC-010 — Plano de rodar um agendamento agora

**Cobre**: US-003, FR-004

```gherkin
@US-003 @FR-004 @AC-010
Feature: Rodar um agendamento de backup agora

  Scenario: plano
    Given o agendamento "backup-a1b2" com as máquinas 100 e 200 em "pve1" e 300 em "pve2", para o armazenamento "backups"
    When o operador roda "proxmox backup job run backup-a1b2 --dry-run"
    Then o plano mostra, por nó, as máquinas que entram, o armazenamento, o modo e a compressão do agendamento
    And nenhuma requisição de escrita foi feita

  Scenario: agendamento de todas as máquinas
    Given o agendamento com "todas", menos a 110
    Then o plano lista as máquinas de cada nó sem a 110, com os modelos, como no horário

  Scenario: agendamento desligado
    Given o agendamento está desligado
    Then o plano avisa que ele está desligado e que rodar agora não o liga
```

#### AC-011 — Agendamento rodado em cada nó

**Cobre**: US-003, FR-004, NFR-002

```gherkin
@US-003 @FR-004 @NFR-002 @AC-011
Feature: Executar o agendamento

  Scenario: um backup por nó
    When o operador roda "proxmox backup job run backup-a1b2 --yes"
    Then as requisições são POST /nodes/pve1/vzdump com vmid "100,200" e POST /nodes/pve2/vzdump com vmid "300"
    And cada uma leva storage, mode, compress e, quando o agendamento tem, notes-template e prune-backups
    And o command espera as tarefas e devolve, por nó, o UPID e o resultado

  Scenario: só um nó
    When o operador passa "--node pve2"
    Then só POST /nodes/pve2/vzdump é enviado

  Scenario: um nó falha
    Given a tarefa de "pve1" termina com erro e a de "pve2" com sucesso
    Then o command termina com falha, diz qual nó falhou com a mensagem do Proxmox e mostra o que deu certo

  Scenario: prazo
    When uma tarefa passa de "--timeout" (padrão 14400 segundos)
    Then o command falha dizendo que o backup continua no Proxmox, com o UPID
```

#### AC-012 — Rodar agendamento: recusas antes de escrever

**Cobre**: US-003, FR-004, NFR-001

```gherkin
@US-003 @FR-004 @NFR-001 @AC-012
Feature: Validar a execução do agendamento

  Scenario Outline: entrada inválida
    When o operador roda "proxmox backup job run <argumentos>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | argumentos                 | motivo                                                    |
      | nao-existe                 | o agendamento não existe, com os que existem              |
      | backup-a1b2 --node pve9    | o nó pve9 não existe                                      |
      | backup-a1b2 --node pve3    | nenhuma máquina do agendamento está em pve3               |

  Scenario: agendamento sem máquina
    Given todas as máquinas do agendamento foram removidas
    Then o command falha dizendo que não há o que copiar

  Scenario: nó desligado
    Given "pve2" está offline
    Then o plano avisa que as máquinas de "pve2" ficam de fora e o envio vai só para "pve1"
```

#### AC-013 — Operações novas na API

**Cobre**: US-004, FR-005

```gherkin
@US-004 @FR-005 @AC-013
Feature: API do serviço

  Scenario Outline: operação aceita
    When o cliente envia POST /api/v1/operations com o command "<command>" e dry-run
    Then a resposta traz o plano do command

    Examples:
      | command                  |
      | proxmox guest media      |
      | proxmox guest boot       |
      | proxmox guest disk move  |
      | proxmox backup job run   |

  Scenario: ordem de boot na leitura
    When o cliente chama GET /api/v1/proxmox/casa/guests/100
    Then o guest traz "bootOrder" e o OpenAPI descreve o campo

  Scenario: OpenAPI
    Then o documento descreve as quatro operações novas nas descrições das rotas do Proxmox
```

#### AC-014 — Operação da API espera a tarefa

**Cobre**: US-004, FR-005, NFR-002

```gherkin
@US-004 @FR-005 @NFR-002 @AC-014
Feature: Tarefa pela API

  Scenario: mover disco
    When o cliente executa "proxmox guest disk move" pela rota de operações
    Then a operação termina quando a tarefa do Proxmox termina e o resultado traz o UPID

  Scenario: tarefa que falha
    Given a tarefa termina com erro
    Then a operação termina com falha e a mensagem do Proxmox

  Scenario: rodar agendamento
    When o cliente executa "proxmox backup job run"
    Then o resultado traz uma linha por nó, com o UPID e o estado
```

#### AC-015 — API: recusas

**Cobre**: US-004, FR-005, NFR-001

```gherkin
@US-004 @FR-005 @NFR-001 @AC-015
Feature: Entradas recusadas pela API

  Scenario Outline: recusa
    When <chamada>
    Then a resposta é <status> com o código "<código>"

    Examples:
      | chamada                                                          | status | código               |
      | a operação "proxmox guest boot" sem order                         | 400    | invalid_argument     |
      | a operação "proxmox guest media" sem iso nem eject                | 400    | invalid_argument     |
      | a operação "proxmox guest media" com iso e eject                  | 400    | invalid_argument     |
      | qualquer operação sem sessão                                     | 401    | session_required     |

  Scenario: plano recusado pelo command
    When a operação "proxmox guest boot" traz um disco que não existe, ou a conexão não existe
    Then a resposta é 201 com o plano em estado "failed", sem plano para executar e com o erro do command
    And nada é escrito no Proxmox

  Scenario: edição sem Proxmox
    When a edição é "macos"
    Then as operações novas não existem no catálogo
```

#### AC-016 — Tools novas no MCP

**Cobre**: US-004, FR-006, NFR-003

```gherkin
@US-004 @FR-006 @NFR-003 @AC-016
Feature: MCP

  Scenario: lista de tools
    When o cliente lista as tools por stdio e por HTTP nas edições "remote", "omarchy", "linux" e "server"
    Then "proxmox_guest_media" e "proxmox_guest_boot" aparecem, e o total passa de 78 para 80

  Scenario: ações novas em tools existentes
    Then "proxmox_guest_disk" aceita a ação "move" e "proxmox_backup_job_action" aceita a ação "run"

  Scenario: edição sem Proxmox
    When a edição é "macos", "windows" ou "wsl"
    Then nenhuma das tools aparece
```

#### AC-017 — Tools de escrita com dry_run

**Cobre**: US-004, FR-006

```gherkin
@US-004 @FR-006 @AC-017
Feature: Escrita pelo MCP

  Scenario: padrão
    When o cliente chama "proxmox_guest_media" com iso e sem dry_run
    Then a tool devolve o plano e nada é escrito

  Scenario: execução
    When o cliente chama "proxmox_guest_boot" com order, dry_run falso e confirm verdadeiro
    Then a tool executa o command "proxmox guest boot" e devolve o resultado

  Scenario: leitura da ordem
    When o cliente chama "proxmox_guest_boot" sem order
    Then a tool devolve a ordem atual e os dispositivos, sem pedir confirmação

  Scenario: sem confirmação
    When o cliente chama "proxmox_guest_disk" com a ação "move", dry_run falso e sem confirm
    Then a tool devolve o erro pedindo confirm
```

#### AC-018 — Paridade dos commands novos

**Cobre**: US-004, FR-006, NFR-003

```gherkin
@US-004 @FR-006 @NFR-003 @AC-018
Feature: Paridade

  Scenario: tabela de paridade
    Then "shared/parity.ts" traz "proxmox guest media", "proxmox guest boot", "proxmox guest disk move" e "proxmox backup job run" com CLI, API, MCP, web e TUI

  Scenario: todo command atrás de uma tool
    Then cada command folha de "proxmox" é chamado por alguma tool do MCP

  Scenario: catálogo de operações
    Then as quatro operações novas existem no catálogo das edições com Proxmox e em nenhuma outra
```

#### AC-019 — Mídia e ordem de boot na web

**Cobre**: US-004, FR-007

```gherkin
@US-004 @FR-007 @AC-019
Feature: Mídia e boot no detalhe da VM

  Scenario: trocar a mídia
    Given o detalhe da VM 100 com o leitor "ide2"
    When o operador abre Trocar mídia, escolhe "alpine.iso" e confirma o plano
    Then a operação enviada é "proxmox guest media" com a ISO escolhida e o detalhe é relido

  Scenario: ejetar
    When o operador escolhe Sem mídia
    Then a operação leva "--eject"

  Scenario: ordem de boot
    When o operador abre Ordem de boot, sobe "ide2" para o primeiro lugar e confirma
    Then a operação enviada é "proxmox guest boot" com a ordem nova

  Scenario: contêiner
    Given o detalhe de um contêiner
    Then Trocar mídia e Ordem de boot não aparecem
```

#### AC-020 — Mover disco na web

**Cobre**: US-004, FR-007, NFR-002

```gherkin
@US-004 @FR-007 @NFR-002 @AC-020
Feature: Mover disco no detalhe do guest

  Scenario: mover
    When o operador clica em Mover no disco "scsi1", escolhe o armazenamento "ssd" e confirma o plano
    Then a operação enviada é "proxmox guest disk move" com o disco e o armazenamento

  Scenario: andamento
    Given a tarefa está em andamento
    Then o diálogo mostra o progresso e não deixa enviar de novo

  Scenario: falha
    Given a tarefa termina com erro
    Then o diálogo mostra a mensagem do Proxmox e mantém o formulário

  Scenario: apagar a origem
    When o operador liga "Apagar o volume antigo"
    Then a operação leva "--delete-source" e o plano avisa
```

#### AC-021 — Rodar agendamento na web

**Cobre**: US-004, FR-007

```gherkin
@US-004 @FR-007 @AC-021
Feature: Rodar agora na seção de agendamentos

  Scenario: rodar
    When o operador clica em Rodar agora no agendamento "backup-a1b2" e confirma o plano
    Then a operação enviada é "proxmox backup job run" com o agendamento

  Scenario: plano por nó
    Then o plano mostra as máquinas de cada nó antes de confirmar

  Scenario: resultado
    Given um nó falhou
    Then o resultado mostra o nó que falhou com a mensagem e os que deram certo
```

#### AC-022 — Web: validação e estados

**Cobre**: US-004, FR-007, NFR-001

```gherkin
@US-004 @FR-007 @NFR-001 @AC-022
Feature: Estados da web

  Scenario: nada mudou
    When a mídia ou a ordem escolhida é a atual
    Then o botão de enviar fica desligado

  Scenario: sem ISO no nó
    Given o nó não tem ISO
    Then o diálogo de mídia mostra o estado vazio com o caminho para Baixar imagem e ainda deixa ejetar

  Scenario: sem outro armazenamento
    Given não há outro armazenamento que aceite discos
    Then o diálogo de mover explica e não deixa seguir

  Scenario: erro de leitura
    Given a leitura das ISOs falha
    Then o diálogo mostra o erro com tentar de novo
```

#### AC-023 — Mídia e ordem de boot na TUI

**Cobre**: US-004, FR-008, NFR-003

```gherkin
@US-004 @FR-008 @NFR-003 @AC-023
Feature: Mídia e boot na aba Proxmox

  Scenario: trocar a mídia
    When o operador abre a mídia da VM selecionada, escolhe uma ISO na lista e confirma o plano
    Then o command "proxmox guest media" é executado e o detalhe é relido

  Scenario: ordem de boot
    When o operador abre a ordem de boot, move um dispositivo para cima e confirma
    Then o command "proxmox guest boot" é executado com a ordem nova

  Scenario: teclas
    Then as teclas novas aparecem na barra de teclas, na ajuda e em "shared/parity.ts"
```

#### AC-024 — Mover disco e rodar agendamento na TUI

**Cobre**: US-004, FR-008

```gherkin
@US-004 @FR-008 @AC-024
Feature: Mover disco e rodar agendamento na TUI

  Scenario: mover disco
    When o operador escolhe Mover nos discos da máquina, o disco e o armazenamento, e confirma o plano
    Then o command "proxmox guest disk move" é executado, com progresso e resultado

  Scenario: rodar agendamento
    When o operador roda agora o agendamento selecionado e confirma o plano
    Then o command "proxmox backup job run" é executado e o resultado mostra cada nó

  Scenario: contêiner
    Given um contêiner selecionado
    Then a mídia e a ordem de boot dizem que valem só para VM
```

#### AC-025 — TUI: validação, plano e falha

**Cobre**: US-004, FR-008, NFR-001

```gherkin
@US-004 @FR-008 @NFR-001 @AC-025
Feature: Estados da TUI

  Scenario: nada mudou
    When a mídia ou a ordem escolhida é a atual
    Then a tela diz que nada mudou e nenhum command é executado

  Scenario: falha do command
    Given o command falha
    Then a tela mostra a causa e mantém a escolha

  Scenario: quadros de referência
    Then os quadros da mídia, da ordem de boot e do plano de mover disco existem em 80x24, 100x30, 120x40 e 200x60
```

### 7. Requisitos

#### Funcionais

- **FR-001**: `proxmox guest media <vmid>` deve trocar a mídia do leitor de CD de uma VM com `--iso <volume>` ou esvaziá-lo com `--eject`, no leitor de `--drive` (padrão: o primeiro leitor da VM; sem leitor, cria `ide2`). Mostra o plano com a mídia atual e a nova, pede confirmação (`--yes` dispensa) e confere que a ISO existe no nó da VM.
- **FR-002**: `proxmox guest boot <vmid>` deve mostrar a ordem de boot de uma VM e os dispositivos que podem entrar nela e, com `--order <lista>`, gravar a ordem nova, com plano e confirmação. O detalhe do guest passa a trazer `bootOrder`.
- **FR-003**: `proxmox guest disk move <vmid> --disk <disco> --storage <destino>` deve mover um disco de VM ou um volume de contêiner para outro armazenamento do mesmo nó, com `--delete-source` e, em VM, `--format raw|qcow2|vmdk`. Mostra o plano, espera a tarefa (`--timeout`, 3600 s) e devolve o volume novo.
- **FR-004**: `proxmox backup job run <id>` deve rodar agora um agendamento de backup: um backup por nó com as máquinas do agendamento que estão nele, com as opções que o agendamento usa no horário. Aceita `--node`, mostra o plano por nó, espera as tarefas (`--timeout`, 14400 s) e devolve o resultado de cada nó.
- **FR-005**: A API do serviço deve aceitar os quatro commands novos em `POST /api/v1/operations`, trazer `bootOrder` no detalhe do guest e descrever tudo no OpenAPI.
- **FR-006**: O MCP deve registrar `proxmox_guest_media` e `proxmox_guest_boot`, a ação `move` em `proxmox_guest_disk` e a ação `run` em `proxmox_backup_job_action`, por stdio e HTTP, nas quatro edições com Proxmox. As escritas vêm com `dry_run` verdadeiro.
- **FR-007**: A web deve oferecer, no detalhe da VM, Trocar mídia e Ordem de boot; em cada disco, Mover; e, em cada agendamento, Rodar agora, cada ação com plano, progresso e resultado.
- **FR-008**: A aba Proxmox da TUI deve oferecer a troca de mídia, a ordem de boot, a mudança de armazenamento de um disco e a execução de um agendamento, com escolha em lista, plano, confirmação, progresso e resultado.

#### Não funcionais

- **NFR-001**: erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; máquina, leitor, ISO, dispositivo, disco, armazenamento, agendamento e nó são conferidos antes de escrever.
- **NFR-002**: operação que o Proxmox executa como tarefa é esperada até o fim, com progresso; falha e prazo trazem a mensagem do Proxmox e o UPID.
- **NFR-003**: paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies.

#### Erros e casos-limite

- VM sem leitor de CD: a troca de mídia cria `ide2`; se `ide2` estiver
  ocupado por um disco, o command pede `--drive`.
- VM ligada: a mídia troca a quente; a ordem de boot vale no próximo
  início, e o plano avisa.
- Ordem de boot sem nenhum disco: aceita, com aviso de que a VM pode não
  iniciar.
- Disco movido sem `--delete-source`: o volume antigo fica como disco sem
  uso e continua ocupando espaço; o plano diz isso.
- Contêiner ligado: o Proxmox recusa a mudança de volume; o command
  recusa antes de enviar e pede para desligar.
- Agendamento com máquinas em vários nós: um backup por nó, em sequência;
  a falha de um não impede os outros e o command termina com falha.
- Nó offline: as máquinas dele ficam de fora, com aviso no plano.
- Token sem `VM.Config.CDROM`, `VM.Config.Disk` (também para a ordem de boot),
  `Datastore.AllocateSpace`, `VM.Backup` ou `Datastore.Allocate`: a ação
  falha com a permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo `shared/proxmox/` das specs 0090 a 0095 é a base: transporte,
conexões, leitura de nós, guests, armazenamentos e imagens, discos e
placas, agendamentos, espera de tarefa, plano e trava por conexão.

#### Arquitetura e módulos

- `shared/proxmox/guest-media.ts`: mídia e ordem de boot, lendo a
  configuração da VM e as ISOs do nó.
- `shared/proxmox/guest-hardware.ts`: ganha a mudança de armazenamento.
- `shared/proxmox/backup-jobs.ts`: ganha a execução do agendamento, que
  reaproveita o envio e a espera de `backups.ts`.
- `shared/commands/proxmox.ts`: os quatro commands novos.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

Nenhuma rota de leitura nova: `bootOrder` entra no detalhe do guest e as
escritas seguem pela rota de operações.

#### Views e experiência

Web: `GuestMediaDialog`, `GuestBootDialog` e `JobRunDialog` em
`web/src/modules/proxmox/`, o modo Mover em `GuestDiskDialog`, ligados em
`GuestDetailPage` e `JobList`. TUI: telas em `shared/tui/proxmox-media.ts`,
ligadas em `shared/tui/proxmox.ts`.

#### Queries e repositórios

Nenhuma consulta nova ao `service.db`.

#### Jobs e processamento assíncrono

Nenhum job do SetupVibe: a mudança de armazenamento e os backups são
tarefas do Proxmox, esperadas pelo command.

#### Estrutura de arquivos

```text
shared/proxmox/{guest-media,guest-hardware,backup-jobs,resources}.ts
shared/commands/proxmox.ts
shared/service/api/{routes/proxmox,operations/catalog,openapi}.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-media}.ts
shared/tests/proxmox-{guest-media,disk-move,job-run,media-api,media-mcp}.test.ts
shared/tests/tui-proxmox-media.test.ts
web/src/modules/proxmox/{GuestMediaDialog,GuestBootDialog,JobRunDialog,GuestDiskDialog}.tsx
web/tests/modules/proxmox-media.test.tsx
```

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Mídia, ordem de boot, discos e agendamentos vivem no
Proxmox e são lidos a cada chamada.

#### Estados e transições

O disco movido passa por origem, cópia em andamento e destino, com o
volume antigo sem uso ou apagado. O agendamento rodado passa por plano,
backup em andamento em cada nó e resultado por nó.

#### Migração e retenção

Não se aplica: nada é gravado no `service.db`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: Trocar mídia, Ordem de boot e Mover no detalhe do guest, Rodar agora
nos agendamentos, e as mesmas ações na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de `web/src/components`)
e da TUI (`TUI.md`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| `/proxmox` | conexões, nós, guests, armazenamento, imagens, backups e agendamentos (com Rodar agora) |
| `/proxmox/:connection/guests/:vmid` | detalhe do guest, com a mídia do leitor (Trocar mídia), a Ordem de boot e Mover em cada disco |
| Aba Proxmox (TUI) | os mesmos dados e ações |

#### Fluxo de informação e navegação

`/proxmox` → linha do guest → detalhe → Trocar mídia, Ordem de boot ou
Mover → plano → progresso → o detalhe relido. `/proxmox` → agendamentos →
Rodar agora → plano por nó → resultado por nó.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  `/proxmox`, nas edições remote, omarchy, linux e server.
- **Menu**: linha do leitor de CD no detalhe da VM — **Rótulo**: Trocar
  mídia — **Destino**: diálogo de mídia.
- **Menu**: cabeçalho dos discos no detalhe da VM — **Rótulo**: Ordem de
  boot — **Destino**: diálogo da ordem.
- **Menu**: linha do disco — **Rótulo**: Mover — **Destino**: diálogo de
  disco no modo Mover.
- **Menu**: linha do agendamento — **Rótulo**: Rodar agora — **Destino**:
  diálogo com o plano por nó.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Trocar mídia: a ISO, em lista com as do nó, ou Sem mídia. Ordem de boot:
os dispositivos da VM em lista, com subir, descer e o toggle de entrar na
ordem. Mover: o armazenamento de destino, o toggle "Apagar o volume
antigo" e, em VM, o formato. Rodar agora: sem campo; o diálogo mostra as
máquinas por nó e pede a confirmação.

#### Composição e disposição

Todas as ações abrem em diálogo, com o resumo do plano antes de confirmar.
A ordem de boot é uma lista vertical com os botões de subir e descer em
cada linha, alcançáveis por teclado. Em 390 px os diálogos ocupam a tela.

#### Blocos React e componentes selecionados

Os já existentes em `web/src/components` (diálogo, diálogo de plano das
operações, toggle, seletor, estado vazio) e os do módulo Proxmox das specs
0091 a 0095 (`RadioCards`, `Meta`, `GuestDiskDialog`, `useNodeRead`).
Componente novo ganha story.

#### Estados e acessibilidade

Carregando ISOs e armazenamentos, sem ISO, sem outro armazenamento, erro
de leitura, nada mudou, plano, tarefa em andamento, tarefa com falha e
resultado. Ações com nome acessível, foco visível, diálogo com foco preso
e ordem de boot operável só pelo teclado.

#### Contrato CRUD

- **Operações**: editar
- As telas usam o mesmo `PageHeader` reutilizável.
- **editar**: ação de edição da mídia e da ordem de boot que abre o diálogo com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T032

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
código. O transporte é injetado, como nas specs 0090 a 0095: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
| FR-001 | AC-001, AC-002, AC-003 | Unidade | `shared/tests/proxmox-guest-media.test.ts` | Passed: `bun test shared/tests/proxmox-guest-media.test.ts` com 29 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| FR-002 | AC-004, AC-005, AC-006 | Unidade | `shared/tests/proxmox-guest-media.test.ts` | Passed: `bun test shared/tests/proxmox-guest-media.test.ts` com 29 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| FR-003 | AC-007, AC-008, AC-009 | Unidade | `shared/tests/proxmox-disk-move.test.ts` | Passed: `bun test shared/tests/proxmox-disk-move.test.ts` com 13 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| FR-004 | AC-010, AC-011, AC-012 | Unidade | `shared/tests/proxmox-job-run.test.ts` | Passed: `bun test shared/tests/proxmox-job-run.test.ts` com 23 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| FR-005 | AC-013, AC-014, AC-015 | Integração | `shared/tests/proxmox-media-api.test.ts` | Passed: `bun test shared/tests/proxmox-media-api.test.ts` com 14 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| FR-006 | AC-016, AC-017, AC-018 | Integração | `shared/tests/proxmox-media-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-media-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| FR-007 | AC-019, AC-020, AC-021, AC-022 | Componente | `web/tests/modules/proxmox-media.test.tsx` | Passed: `bun test web/tests/modules/proxmox-media.test.tsx` com 20 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| FR-008 | AC-023, AC-024, AC-025 | Componente | `shared/tests/tui-proxmox-media.test.ts` | Passed: `bun test shared/tests/tui-proxmox-media.test.ts` com 55 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| NFR-001 | AC-003, AC-006, AC-009, AC-012, AC-015, AC-022, AC-025 | Unidade | `shared/tests/proxmox-guest-media.test.ts` | Passed: `bun test shared/tests/proxmox-guest-media.test.ts` com 29 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| NFR-002 | AC-002, AC-005, AC-008, AC-011, AC-014, AC-020 | Unidade | `shared/tests/proxmox-guest-media.test.ts` | Passed: `bun test shared/tests/proxmox-guest-media.test.ts` com 29 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |
| NFR-003 | AC-016, AC-018, AC-023 | Integração | `shared/tests/proxmox-media-mcp.test.ts` | Passed: `bun test shared/tests/proxmox-media-mcp.test.ts` com 14 casos e 0 falhas; `bun run validate` com 3297 passando e 0 falhas em 26/12/2026 |

### 13. Validações

```bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test shared/tests/proxmox-guest-media.test.ts shared/tests/proxmox-disk-move.test.ts shared/tests/proxmox-job-run.test.ts shared/tests/proxmox-media-api.test.ts shared/tests/proxmox-media-mcp.test.ts web/tests/modules/proxmox-media.test.tsx shared/tests/tui-proxmox-media.test.ts < /dev/null)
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

- [x] T001 [TEST] [TDD] [US-001] Escrever o teste RED de AC-001 (plano de trocar a mídia do leitor de cd) em `shared/tests/proxmox-guest-media.test.ts`, com o marcador `SPECSFY: AC-001` — Refs: AC-001, US-001, FR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-guest-media.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T002 [TEST] [TDD] [US-001] Escrever o teste RED de AC-002 (mídia trocada e ejetada) em `shared/tests/proxmox-guest-media.test.ts`, com o marcador `SPECSFY: AC-002` — Refs: AC-002, US-001, FR-001, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-guest-media.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T003 [TEST] [TDD] [US-001] Escrever o teste RED de AC-003 (mídia: entradas recusadas antes de escrever) em `shared/tests/proxmox-guest-media.test.ts`, com o marcador `SPECSFY: AC-003` — Refs: AC-003, US-001, FR-001, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-guest-media.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T004 [TEST] [TDD] [US-001] Escrever o teste RED de AC-004 (leitura da ordem de boot) em `shared/tests/proxmox-guest-media.test.ts`, com o marcador `SPECSFY: AC-004` — Refs: AC-004, US-001, FR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-guest-media.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T005 [TEST] [TDD] [US-001] Escrever o teste RED de AC-005 (ordem de boot alterada) em `shared/tests/proxmox-guest-media.test.ts`, com o marcador `SPECSFY: AC-005` — Refs: AC-005, US-001, FR-002, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-guest-media.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T006 [TEST] [TDD] [US-001] Escrever o teste RED de AC-006 (ordem de boot: entradas recusadas antes de escrever) em `shared/tests/proxmox-guest-media.test.ts`, com o marcador `SPECSFY: AC-006` — Refs: AC-006, US-001, FR-002, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-guest-media.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T007 [TEST] [TDD] [US-002] Escrever o teste RED de AC-007 (plano de mover um disco) em `shared/tests/proxmox-disk-move.test.ts`, com o marcador `SPECSFY: AC-007` — Refs: AC-007, US-002, FR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disk-move.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T008 [TEST] [TDD] [US-002] Escrever o teste RED de AC-008 (disco movido e tarefa esperada) em `shared/tests/proxmox-disk-move.test.ts`, com o marcador `SPECSFY: AC-008` — Refs: AC-008, US-002, FR-003, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disk-move.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T009 [TEST] [TDD] [US-002] Escrever o teste RED de AC-009 (mover disco: entradas recusadas antes de escrever) em `shared/tests/proxmox-disk-move.test.ts`, com o marcador `SPECSFY: AC-009` — Refs: AC-009, US-002, FR-003, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disk-move.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T010 [TEST] [TDD] [US-003] Escrever o teste RED de AC-010 (plano de rodar um agendamento agora) em `shared/tests/proxmox-job-run.test.ts`, com o marcador `SPECSFY: AC-010` — Refs: AC-010, US-003, FR-004 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-job-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T011 [TEST] [TDD] [US-003] Escrever o teste RED de AC-011 (agendamento rodado em cada nó) em `shared/tests/proxmox-job-run.test.ts`, com o marcador `SPECSFY: AC-011` — Refs: AC-011, US-003, FR-004, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-job-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T012 [TEST] [TDD] [US-003] Escrever o teste RED de AC-012 (rodar agendamento: recusas antes de escrever) em `shared/tests/proxmox-job-run.test.ts`, com o marcador `SPECSFY: AC-012` — Refs: AC-012, US-003, FR-004, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-job-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T013 [TEST] [TDD] [US-004] Escrever o teste RED de AC-013 (operações novas na api) em `shared/tests/proxmox-media-api.test.ts`, com o marcador `SPECSFY: AC-013` — Refs: AC-013, US-004, FR-005 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-media-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T014 [TEST] [TDD] [US-004] Escrever o teste RED de AC-014 (operação da api espera a tarefa) em `shared/tests/proxmox-media-api.test.ts`, com o marcador `SPECSFY: AC-014` — Refs: AC-014, US-004, FR-005, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-media-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T015 [TEST] [TDD] [US-004] Escrever o teste RED de AC-015 (api: recusas) em `shared/tests/proxmox-media-api.test.ts`, com o marcador `SPECSFY: AC-015` — Refs: AC-015, US-004, FR-005, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-media-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T016 [TEST] [TDD] [US-004] Escrever o teste RED de AC-016 (tools novas no mcp) em `shared/tests/proxmox-media-mcp.test.ts`, com o marcador `SPECSFY: AC-016` — Refs: AC-016, US-004, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-media-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T017 [TEST] [TDD] [US-004] Escrever o teste RED de AC-017 (tools de escrita com dry_run) em `shared/tests/proxmox-media-mcp.test.ts`, com o marcador `SPECSFY: AC-017` — Refs: AC-017, US-004, FR-006 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-media-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T018 [TEST] [TDD] [US-004] Escrever o teste RED de AC-018 (paridade dos commands novos) em `shared/tests/proxmox-media-mcp.test.ts`, com o marcador `SPECSFY: AC-018` — Refs: AC-018, US-004, FR-006, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-media-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T019 [TEST] [TDD] [US-004] Escrever o teste RED de AC-019 (mídia e ordem de boot na web) em `web/tests/modules/proxmox-media.test.tsx`, com o marcador `SPECSFY: AC-019` — Refs: AC-019, US-004, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-media.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T020 [TEST] [TDD] [US-004] Escrever o teste RED de AC-020 (mover disco na web) em `web/tests/modules/proxmox-media.test.tsx`, com o marcador `SPECSFY: AC-020` — Refs: AC-020, US-004, FR-007, NFR-002 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-media.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T021 [TEST] [TDD] [US-004] Escrever o teste RED de AC-021 (rodar agendamento na web) em `web/tests/modules/proxmox-media.test.tsx`, com o marcador `SPECSFY: AC-021` — Refs: AC-021, US-004, FR-007 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-media.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T022 [TEST] [TDD] [US-004] Escrever o teste RED de AC-022 (web: validação e estados) em `web/tests/modules/proxmox-media.test.tsx`, com o marcador `SPECSFY: AC-022` — Refs: AC-022, US-004, FR-007, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-media.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T023 [TEST] [TDD] [US-004] Escrever o teste RED de AC-023 (mídia e ordem de boot na tui) em `shared/tests/tui-proxmox-media.test.ts`, com o marcador `SPECSFY: AC-023` — Refs: AC-023, US-004, FR-008, NFR-003 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-media.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T024 [TEST] [TDD] [US-004] Escrever o teste RED de AC-024 (mover disco e rodar agendamento na tui) em `shared/tests/tui-proxmox-media.test.ts`, com o marcador `SPECSFY: AC-024` — Refs: AC-024, US-004, FR-008 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-media.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

- [x] T025 [TEST] [TDD] [US-004] Escrever o teste RED de AC-025 (tui: validação, plano e falha) em `shared/tests/tui-proxmox-media.test.ts`, com o marcador `SPECSFY: AC-025` — Refs: AC-025, US-004, FR-008, NFR-001 — Depends: none
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-media.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

#### Fase 2 — Código, por história

- [x] T026 [CODE] [US-001] Implementar a troca e a retirada de mídia e a leitura e a gravação da ordem de boot, com validação e plano, em `shared/proxmox/guest-media.ts`, e `bootOrder` no detalhe do guest em `shared/proxmox/resources.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-008, AC-009, AC-011, AC-012, AC-014, AC-015, AC-020, AC-022, AC-025, US-001, FR-001, FR-002, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-guest-media.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T026","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-008","AC-009","AC-011","AC-012","AC-014","AC-015","AC-020","AC-022","AC-025","US-001","FR-001","FR-002","NFR-001","NFR-002"],"files":["shared/proxmox/guest-media.ts","shared/proxmox/resources.ts"],"commands":[{"run":"bun test shared/tests/proxmox-guest-media.test.ts shared/tests/proxmox-disk-move.test.ts shared/tests/proxmox-job-run.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T027 [CODE] [US-002] Implementar a mudança de armazenamento de disco de VM e de volume de contêiner, com plano e espera da tarefa, em `shared/proxmox/guest-hardware.ts` — Refs: AC-002, AC-003, AC-005, AC-006, AC-007, AC-008, AC-009, AC-011, AC-012, AC-014, AC-015, AC-020, AC-022, AC-025, US-002, FR-003, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-disk-move.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T027","refs":["AC-002","AC-003","AC-005","AC-006","AC-007","AC-008","AC-009","AC-011","AC-012","AC-014","AC-015","AC-020","AC-022","AC-025","US-002","FR-003","NFR-001","NFR-002"],"files":["shared/proxmox/guest-hardware.ts"],"commands":[{"run":"bun test shared/tests/proxmox-guest-media.test.ts shared/tests/proxmox-disk-move.test.ts shared/tests/proxmox-job-run.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T028 [CODE] [US-003] Implementar a execução de um agendamento, com as máquinas por nó, o envio de um backup por nó e a espera das tarefas, em `shared/proxmox/backup-jobs.ts` — Refs: AC-002, AC-003, AC-005, AC-006, AC-008, AC-009, AC-010, AC-011, AC-012, AC-014, AC-015, AC-020, AC-022, AC-025, US-003, FR-004, NFR-001, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-job-run.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T028","refs":["AC-002","AC-003","AC-005","AC-006","AC-008","AC-009","AC-010","AC-011","AC-012","AC-014","AC-015","AC-020","AC-022","AC-025","US-003","FR-004","NFR-001","NFR-002"],"files":["shared/proxmox/backup-jobs.ts"],"commands":[{"run":"bun test shared/tests/proxmox-guest-media.test.ts shared/tests/proxmox-disk-move.test.ts shared/tests/proxmox-job-run.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T029 [CODE] [US-001] Registrar os commands `proxmox guest media`, `proxmox guest boot`, `proxmox guest disk move` e `proxmox backup job run` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run` e `--yes` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, US-001, FR-001, FR-002, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-guest-media.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T029","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","US-001","FR-001","FR-002","FR-003","FR-004"],"files":["shared/commands/proxmox.ts"],"commands":[{"run":"bun test shared/tests/proxmox-guest-media.test.ts shared/tests/proxmox-disk-move.test.ts shared/tests/proxmox-job-run.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T030 [CODE] [US-004] Aceitar os quatro commands em `shared/service/api/operations/catalog.ts`, expor `bootOrder` no esquema do guest em `shared/service/api/routes/proxmox.ts` e descrever as operações em `shared/service/api/openapi.ts` — Refs: AC-003, AC-006, AC-009, AC-012, AC-013, AC-014, AC-015, AC-022, AC-025, US-004, FR-005, NFR-001 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-media-api.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T030","refs":["AC-003","AC-006","AC-009","AC-012","AC-013","AC-014","AC-015","AC-022","AC-025","US-004","FR-005","NFR-001"],"files":["shared/service/api/operations/catalog.ts","shared/service/api/routes/proxmox.ts","shared/service/api/openapi.ts"],"commands":[{"run":"bun test shared/tests/proxmox-media-api.test.ts shared/tests/proxmox-media-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T031 [CODE] [US-004] Registrar as tools `proxmox_guest_media` e `proxmox_guest_boot` e as ações `move` e `run` em `shared/mcp/tools.ts`, e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão — Refs: AC-002, AC-005, AC-008, AC-011, AC-014, AC-016, AC-017, AC-018, AC-020, AC-023, US-004, FR-006, NFR-002, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/proxmox-media-mcp.test.ts`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T031","refs":["AC-002","AC-005","AC-008","AC-011","AC-014","AC-016","AC-017","AC-018","AC-020","AC-023","US-004","FR-006","NFR-002","NFR-003"],"files":["shared/mcp/tools.ts","shared/parity.ts"],"commands":[{"run":"bun test shared/tests/proxmox-media-api.test.ts shared/tests/proxmox-media-mcp.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T032 [CODE] [US-004] Implementar a ação de edição da mídia, que abre com a mídia atual, em `web/src/modules/proxmox/GuestMediaDialog.tsx` e a ação de edição da ordem de boot em `web/src/modules/proxmox/GuestBootDialog.tsx`, com stories e os dados em `mockup/data/proxmox.ts` — Refs: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-019, AC-020, AC-021, AC-022, US-004, FR-007, FR-001, FR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-media.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T032","refs":["AC-001","AC-002","AC-003","AC-004","AC-005","AC-006","AC-019","AC-020","AC-021","AC-022","US-004","FR-007","FR-001","FR-002"],"files":["web/src/modules/proxmox/GuestMediaDialog.tsx","web/src/modules/proxmox/GuestBootDialog.tsx","mockup/data/proxmox.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-media.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T033 [CODE] [US-004] Implementar o modo Mover em `web/src/modules/proxmox/GuestDiskDialog.tsx` e Rodar agora em `web/src/modules/proxmox/JobRunDialog.tsx`, com stories — Refs: AC-007, AC-008, AC-009, AC-010, AC-011, AC-012, AC-019, AC-020, AC-021, AC-022, US-004, FR-007, FR-003, FR-004 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-media.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T033","refs":["AC-007","AC-008","AC-009","AC-010","AC-011","AC-012","AC-019","AC-020","AC-021","AC-022","US-004","FR-007","FR-003","FR-004"],"files":["web/src/modules/proxmox/GuestDiskDialog.tsx","web/src/modules/proxmox/JobRunDialog.tsx"],"commands":[{"run":"bun test web/tests/modules/proxmox-media.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T034 [CODE] [US-004] Ligar Trocar mídia, Ordem de boot e Mover em `web/src/modules/proxmox/GuestDetailPage.tsx`, Rodar agora em `web/src/modules/proxmox/JobList.tsx`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/i18n/web-messages.ts` — Refs: AC-002, AC-005, AC-008, AC-011, AC-014, AC-019, AC-020, AC-021, AC-022, US-004, FR-007, NFR-002 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test web/tests/modules/proxmox-media.test.tsx`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T034","refs":["AC-002","AC-005","AC-008","AC-011","AC-014","AC-019","AC-020","AC-021","AC-022","US-004","FR-007","NFR-002"],"files":["web/src/modules/proxmox/GuestDetailPage.tsx","web/src/modules/proxmox/JobList.tsx","web/src/lib/types.ts","web/src/i18n/web-messages.ts"],"commands":[{"run":"bun test web/tests/modules/proxmox-media.test.tsx","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T035 [CODE] [US-004] Implementar as telas de mídia, ordem de boot, mover disco e rodar agendamento em `shared/tui/proxmox-media.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência — Refs: AC-003, AC-006, AC-009, AC-012, AC-015, AC-016, AC-018, AC-022, AC-023, AC-024, AC-025, US-004, FR-008, NFR-001, NFR-003 — Depends: T001, T002, T003, T004, T005, T006, T007, T008, T009, T010, T011, T012, T013, T014, T015, T016, T017, T018, T019, T020, T021, T022, T023, T024, T025
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun test shared/tests/tui-proxmox-media.test.ts`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T035","refs":["AC-003","AC-006","AC-009","AC-012","AC-015","AC-016","AC-018","AC-022","AC-023","AC-024","AC-025","US-004","FR-008","NFR-001","NFR-003"],"files":["shared/tui/proxmox-media.ts","shared/tui/proxmox.ts","shared/tui/i18n.ts"],"commands":[{"run":"bun test shared/tests/tui-proxmox-media.test.ts","exit":0},{"run":"bun run validate","exit":0}]} -->

#### Fase 3 — Documentação e regressão

- [x] T036 [DOC] [US-004] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de `linux/docs/cli.md`, com `docs/comandos.md` e a página `docs/conceitos/proxmox.md` — Refs: AC-013, AC-014, AC-015, AC-016, AC-017, AC-018, US-004, FR-005, FR-006 — Depends: T026, T027, T028, T029, T030, T031, T032, T033, T034, T035
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run docs:coverage`.
  - [x] **VISUAL**: Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
  <!-- specsfy:evidence {"task":"T036","refs":["AC-013","AC-014","AC-015","AC-016","AC-017","AC-018","US-004","FR-005","FR-006"],"files":["linux/docs/cli.md","docs/comandos.md","docs/conceitos/proxmox.md"],"commands":[{"run":"bun run docs:coverage","exit":0},{"run":"bun run validate","exit":0}]} -->

- [x] T037 [TEST] [US-004] Rodar `bun run validate`, `bun run coverage` e `bun run docs:coverage` pelo orquestrador, com a regressão de paridade em `shared/tests/proxmox-media-mcp.test.ts`, e registrar a evidência na seção 12 — Refs: AC-016, AC-018, AC-023, US-004, NFR-003 — Depends: T036
  - [x] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [x] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [x] **VERIFY**: Rodar `bun run validate`.
  - [x] **VISUAL**: Não aplicável: a tarefa não altera superfície visual da TUI nem da web.
  - [x] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [x] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.

### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T012 e T026 a T029.
2. Lote 2 (API e MCP): T013 a T018, T030 e T031.
3. Lote 3 (web, mockup e Storybook): T019 a T022 e T032 a T034.
4. Lote 4 (TUI): T023 a T025 e T035.
5. Lote 5 (manuais): T036.

T037 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0095 (módulo `shared/proxmox/`), publicadas até a
  `v2.0.0-dev.109`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- VM que não inicia por ordem de boot errada → o plano mostra a ordem atual
  e a nova, só entram dispositivos que existem e a ordem sem disco avisa.
- Perder dado ao mover disco → o volume antigo fica guardado por padrão;
  apagar é escolha explícita, depois da cópia, feita pelo Proxmox.
- Backup pesado disparado sem querer → plano por nó e confirmação; no MCP,
  `dry_run` verdadeiro por padrão.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica devida.

#### Suposições

- O token da conexão tem `VM.Config.CDROM`, `VM.Config.Disk` (ordem de boot),
  `Datastore.AllocateSpace` e `VM.Backup` para o que for
  usar. A lista vem da documentação da API e não foi conferida num
  servidor; o lote dos manuais confere nos fontes públicos do Proxmox.
- Os parâmetros de `move_disk`, `move_volume` e `vzdump` seguem a
  documentação pública; o lote 1 confere nos fontes públicos e registra o
  que divergir.

### 17. Decisões

- **DEC-001**: esta spec cobre mídia, ordem de boot, mover disco e rodar
  agendamento; cloud-init, console, redes do nó, cluster, usuários,
  firewall e Proxmox Backup Server vão para as seguintes.
- **DEC-002**: sem tabela nova — tudo é lido do Proxmox a cada chamada.
- **DEC-003**: mover disco guarda o volume antigo por padrão;
  `--delete-source` apaga depois da cópia, sem confirmação digitada, porque
  o dado continua existindo no destino.
- **DEC-004**: rodar agendamento envia um backup por nó, em sequência, com
  as opções do agendamento — é o que a interface do Proxmox faz, e evita
  carga em todos os nós ao mesmo tempo.
- **DEC-005**: a mudança de armazenamento fica em `guest disk move`, ao
  lado de `disk add` e `disk remove`, e a execução em `backup job run`, ao
  lado dos outros commands de agendamento.
- **DEC-006**: mídia e ordem de boot valem só para VM; em contêiner o
  command recusa com a explicação.
- **DEC-007**: no MCP, a mudança de armazenamento e a execução entram como
  ações das tools `proxmox_guest_disk` e `proxmox_backup_job_action`, e a
  mídia e a ordem ganham tools próprias — a ordem também é leitura.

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
| 2026-12-26 | 8 | Estimativa inicial: amplia o módulo do Proxmox em cinco superfícies, sem tabela nova. |
