// Gera a spec 0096 do SetupVibe (Proxmox: mídia de CD, ordem de boot, mover disco e rodar agendamento) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  med: "shared/tests/proxmox-guest-media.test.ts",
  mov: "shared/tests/proxmox-disk-move.test.ts",
  run: "shared/tests/proxmox-job-run.test.ts",
  api: "shared/tests/proxmox-media-api.test.ts",
  mcp: "shared/tests/proxmox-media-mcp.test.ts",
  web: "web/tests/modules/proxmox-media.test.tsx",
  tui: "shared/tests/tui-proxmox-media.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Plano de trocar a mídia do leitor de CD", "US-001, FR-001", "med", `Feature: Trocar a mídia de uma VM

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
    Then o plano mostra que o leitor "ide2" será criado`],
  ["Mídia trocada e ejetada", "US-001, FR-001, NFR-002", "med", `Feature: Executar a troca de mídia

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
    Then o command falha com a mensagem do Proxmox e o UPID`],
  ["Mídia: entradas recusadas antes de escrever", "US-001, FR-001, NFR-001", "med", `Feature: Validar a troca de mídia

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
    Then o command diz que nada mudou e não escreve`],
  ["Leitura da ordem de boot", "US-001, FR-002", "med", `Feature: Ver a ordem de boot

  Scenario: ordem definida
    Given a VM 100 com boot "order=scsi0;ide2;net0"
    When o operador roda "proxmox guest boot 100 --json"
    Then a saída traz a ordem "scsi0", "ide2" e "net0" e os dispositivos que podem entrar nela, com o tipo de cada um

  Scenario: sem ordem definida
    Given a VM sem a opção boot
    Then a saída traz a ordem vazia e diz que o Proxmox usa o padrão dele

  Scenario: detalhe do guest
    When o operador roda "proxmox guest show 100 --json"
    Then o detalhe traz "bootOrder" com a mesma lista, e "bootOrder" nulo num contêiner`],
  ["Ordem de boot alterada", "US-001, FR-002, NFR-002", "med", `Feature: Mudar a ordem de boot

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
    Then o plano avisa que a ordem nova vale no próximo início`],
  ["Ordem de boot: entradas recusadas antes de escrever", "US-001, FR-002, NFR-001", "med", `Feature: Validar a ordem de boot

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
    Then o command falha dizendo que contêiner não tem ordem de boot`],
  ["Plano de mover um disco", "US-002, FR-003", "mov", `Feature: Mover um disco para outro armazenamento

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
    Then o plano mostra o volume "rootfs" do contêiner desligado`],
  ["Disco movido e tarefa esperada", "US-002, FR-003, NFR-002", "mov", `Feature: Executar a mudança de armazenamento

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
    Then o command falha com a mensagem do Proxmox e o UPID, dizendo que a tarefa continua no Proxmox quando é prazo`],
  ["Mover disco: entradas recusadas antes de escrever", "US-002, FR-003, NFR-001", "mov", `Feature: Validar a mudança de armazenamento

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
    Then o command falha listando os armazenamentos do nó da VM`],
  ["Plano de rodar um agendamento agora", "US-003, FR-004", "run", `Feature: Rodar um agendamento de backup agora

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
    Then o plano avisa que ele está desligado e que rodar agora não o liga`],
  ["Agendamento rodado em cada nó", "US-003, FR-004, NFR-002", "run", `Feature: Executar o agendamento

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
    Then o command falha dizendo que o backup continua no Proxmox, com o UPID`],
  ["Rodar agendamento: recusas antes de escrever", "US-003, FR-004, NFR-001", "run", `Feature: Validar a execução do agendamento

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
    Then o plano avisa que as máquinas de "pve2" ficam de fora e o envio vai só para "pve1"`],
  ["Operações novas na API", "US-004, FR-005", "api", `Feature: API do serviço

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
    Then o documento descreve as quatro operações novas nas descrições das rotas do Proxmox`],
  ["Operação da API espera a tarefa", "US-004, FR-005, NFR-002", "api", `Feature: Tarefa pela API

  Scenario: mover disco
    When o cliente executa "proxmox guest disk move" pela rota de operações
    Then a operação termina quando a tarefa do Proxmox termina e o resultado traz o UPID

  Scenario: tarefa que falha
    Given a tarefa termina com erro
    Then a operação termina com falha e a mensagem do Proxmox

  Scenario: rodar agendamento
    When o cliente executa "proxmox backup job run"
    Then o resultado traz uma linha por nó, com o UPID e o estado`],
  ["API: recusas", "US-004, FR-005, NFR-001", "api", `Feature: Entradas recusadas pela API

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
    Then as operações novas não existem no catálogo`],
  ["Tools novas no MCP", "US-004, FR-006, NFR-003", "mcp", `Feature: MCP

  Scenario: lista de tools
    When o cliente lista as tools por stdio e por HTTP nas edições "remote", "omarchy", "linux" e "server"
    Then "proxmox_guest_media" e "proxmox_guest_boot" aparecem, e o total passa de 78 para 80

  Scenario: ações novas em tools existentes
    Then "proxmox_guest_disk" aceita a ação "move" e "proxmox_backup_job_action" aceita a ação "run"

  Scenario: edição sem Proxmox
    When a edição é "macos", "windows" ou "wsl"
    Then nenhuma das tools aparece`],
  ["Tools de escrita com dry_run", "US-004, FR-006", "mcp", `Feature: Escrita pelo MCP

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
    Then a tool devolve o erro pedindo confirm`],
  ["Paridade dos commands novos", "US-004, FR-006, NFR-003", "mcp", `Feature: Paridade

  Scenario: tabela de paridade
    Then "shared/parity.ts" traz "proxmox guest media", "proxmox guest boot", "proxmox guest disk move" e "proxmox backup job run" com CLI, API, MCP, web e TUI

  Scenario: todo command atrás de uma tool
    Then cada command folha de "proxmox" é chamado por alguma tool do MCP

  Scenario: catálogo de operações
    Then as quatro operações novas existem no catálogo das edições com Proxmox e em nenhuma outra`],
  ["Mídia e ordem de boot na web", "US-004, FR-007", "web", `Feature: Mídia e boot no detalhe da VM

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
    Then Trocar mídia e Ordem de boot não aparecem`],
  ["Mover disco na web", "US-004, FR-007, NFR-002", "web", `Feature: Mover disco no detalhe do guest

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
    Then a operação leva "--delete-source" e o plano avisa`],
  ["Rodar agendamento na web", "US-004, FR-007", "web", `Feature: Rodar agora na seção de agendamentos

  Scenario: rodar
    When o operador clica em Rodar agora no agendamento "backup-a1b2" e confirma o plano
    Then a operação enviada é "proxmox backup job run" com o agendamento

  Scenario: plano por nó
    Then o plano mostra as máquinas de cada nó antes de confirmar

  Scenario: resultado
    Given um nó falhou
    Then o resultado mostra o nó que falhou com a mensagem e os que deram certo`],
  ["Web: validação e estados", "US-004, FR-007, NFR-001", "web", `Feature: Estados da web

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
    Then o diálogo mostra o erro com tentar de novo`],
  ["Mídia e ordem de boot na TUI", "US-004, FR-008, NFR-003", "tui", `Feature: Mídia e boot na aba Proxmox

  Scenario: trocar a mídia
    When o operador abre a mídia da VM selecionada, escolhe uma ISO na lista e confirma o plano
    Then o command "proxmox guest media" é executado e o detalhe é relido

  Scenario: ordem de boot
    When o operador abre a ordem de boot, move um dispositivo para cima e confirma
    Then o command "proxmox guest boot" é executado com a ordem nova

  Scenario: teclas
    Then as teclas novas aparecem na barra de teclas, na ajuda e em "shared/parity.ts"`],
  ["Mover disco e rodar agendamento na TUI", "US-004, FR-008", "tui", `Feature: Mover disco e rodar agendamento na TUI

  Scenario: mover disco
    When o operador escolhe Mover nos discos da máquina, o disco e o armazenamento, e confirma o plano
    Then o command "proxmox guest disk move" é executado, com progresso e resultado

  Scenario: rodar agendamento
    When o operador roda agora o agendamento selecionado e confirma o plano
    Then o command "proxmox backup job run" é executado e o resultado mostra cada nó

  Scenario: contêiner
    Given um contêiner selecionado
    Then a mídia e a ordem de boot dizem que valem só para VM`],
  ["TUI: validação, plano e falha", "US-004, FR-008, NFR-001", "tui", `Feature: Estados da TUI

  Scenario: nada mudou
    When a mídia ou a ordem escolhida é a atual
    Then a tela diz que nada mudou e nenhum command é executado

  Scenario: falha do command
    Given o command falha
    Then a tela mostra a causa e mantém a escolha

  Scenario: quadros de referência
    Then os quadros da mídia, da ordem de boot e do plano de mover disco existem em 80x24, 100x30, 120x40 e 200x60`],
];
const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");

const FR = {
  "FR-001": "`proxmox guest media <vmid>` deve trocar a mídia do leitor de CD de uma VM com `--iso <volume>` ou esvaziá-lo com `--eject`, no leitor de `--drive` (padrão: o primeiro leitor da VM; sem leitor, cria `ide2`). Mostra o plano com a mídia atual e a nova, pede confirmação (`--yes` dispensa) e confere que a ISO existe no nó da VM.",
  "FR-002": "`proxmox guest boot <vmid>` deve mostrar a ordem de boot de uma VM e os dispositivos que podem entrar nela e, com `--order <lista>`, gravar a ordem nova, com plano e confirmação. O detalhe do guest passa a trazer `bootOrder`.",
  "FR-003": "`proxmox guest disk move <vmid> --disk <disco> --storage <destino>` deve mover um disco de VM ou um volume de contêiner para outro armazenamento do mesmo nó, com `--delete-source` e, em VM, `--format raw|qcow2|vmdk`. Mostra o plano, espera a tarefa (`--timeout`, 3600 s) e devolve o volume novo.",
  "FR-004": "`proxmox backup job run <id>` deve rodar agora um agendamento de backup: um backup por nó com as máquinas do agendamento que estão nele, com as opções que o agendamento usa no horário. Aceita `--node`, mostra o plano por nó, espera as tarefas (`--timeout`, 14400 s) e devolve o resultado de cada nó.",
  "FR-005": "A API do serviço deve aceitar os quatro commands novos em `POST /api/v1/operations`, trazer `bootOrder` no detalhe do guest e descrever tudo no OpenAPI.",
  "FR-006": "O MCP deve registrar `proxmox_guest_media` e `proxmox_guest_boot`, a ação `move` em `proxmox_guest_disk` e a ação `run` em `proxmox_backup_job_action`, por stdio e HTTP, nas quatro edições com Proxmox. As escritas vêm com `dry_run` verdadeiro.",
  "FR-007": "A web deve oferecer, no detalhe da VM, Trocar mídia e Ordem de boot; em cada disco, Mover; e, em cada agendamento, Rodar agora, cada ação com plano, progresso e resultado.",
  "FR-008": "A aba Proxmox da TUI deve oferecer a troca de mídia, a ordem de boot, a mudança de armazenamento de um disco e a execução de um agendamento, com escolha em lista, plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; máquina, leitor, ISO, dispositivo, disco, armazenamento, agendamento e nó são conferidos antes de escrever.",
  "NFR-002": "operação que o Proxmox executa como tarefa é esperada até o fim, com progresso; falha e prazo trazem a mensagem do Proxmox e o UPID.",
  "NFR-003": "paridade: o teste de paridade cobre os commands novos nas quatro edições e nas quatro superfícies.",
};
const coverOf = (id) => AC.map((a, i) => (a[1].split(", ").includes(id) ? acId(i) : null)).filter(Boolean);
const fileOf = (id) => { const first = AC.find((a) => a[1].split(", ").includes(id)); return FILES[first[2]]; };
const level = (f) => (f.includes("web/") || f.includes("tui-") ? "Componente" : f.includes("-api") || f.includes("-mcp") ? "Integração" : "Unidade");
const trace = [...Object.keys(FR), ...Object.keys(NFR)].map((id) => `| ${id} | ${coverOf(id).join(", ")} | ${level(fileOf(id))} | \`${fileOf(id)}\` | Pending |`).join("\n");

const usOf = (covers) => covers.split(", ")[0];
const visual = (f) => f.includes("web/") || f.includes("tui-");
const sub = (verify, vis) => `  - [ ] **PREP**: Ler o código citado, a spec e o brief do lote.
  - [ ] **EXECUTE**: Fazer o que a tarefa descreve, nos arquivos citados.
  - [ ] **VERIFY**: Rodar \`${verify}\`.
  - [ ] **VISUAL**: ${vis ? "Conferir bordas, espaçamentos, margens, padding e tipografia nos tamanhos de referência e registrar no relatório." : "Não aplicável: a tarefa não altera superfície visual da TUI nem da web."}
  - [ ] **EVIDENCE**: Registrar comandos e resultados no relatório do lote.
  - [ ] **IMPROVE**: Corrigir o que a revisão do orquestrador apontar.
`;
const tdd = AC.map(([title, covers, file], i) => {
  const f = FILES[file];
  return `- [ ] T${pad(i + 1)} [TEST] [TDD] [${usOf(covers)}] Escrever o teste RED de ${acId(i)} (${title.toLowerCase()}) em \`${f}\`, com o marcador \`SPECSFY: ${acId(i)}\` — Refs: ${acId(i)}, ${covers} — Depends: none\n${sub("bun test " + f, visual(f))}`;
}).join("\n");
const allTdd = AC.map((_, i) => `T${pad(i + 1)}`).join(", ");
const acsOf = (...ids) => [...new Set(ids.flatMap(coverOf))].sort().join(", ");
const CODE = [
  [26, "US-001", "Implementar a troca e a retirada de mídia e a leitura e a gravação da ordem de boot, com validação e plano, em `shared/proxmox/guest-media.ts`, e `bootOrder` no detalhe do guest em `shared/proxmox/resources.ts`", ["FR-001", "FR-002", "NFR-001", "NFR-002"], FILES.med, 0],
  [27, "US-002", "Implementar a mudança de armazenamento de disco de VM e de volume de contêiner, com plano e espera da tarefa, em `shared/proxmox/guest-hardware.ts`", ["FR-003", "NFR-001", "NFR-002"], FILES.mov, 0],
  [28, "US-003", "Implementar a execução de um agendamento, com as máquinas por nó, o envio de um backup por nó e a espera das tarefas, em `shared/proxmox/backup-jobs.ts`", ["FR-004", "NFR-001", "NFR-002"], FILES.run, 0],
  [29, "US-001", "Registrar os commands `proxmox guest media`, `proxmox guest boot`, `proxmox guest disk move` e `proxmox backup job run` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run` e `--yes`", ["FR-001", "FR-002", "FR-003", "FR-004"], FILES.med, 0],
  [30, "US-004", "Aceitar os quatro commands em `shared/service/api/operations/catalog.ts`, expor `bootOrder` no esquema do guest em `shared/service/api/routes/proxmox.ts` e descrever as operações em `shared/service/api/openapi.ts`", ["FR-005", "NFR-001"], FILES.api, 0],
  [31, "US-004", "Registrar as tools `proxmox_guest_media` e `proxmox_guest_boot` e as ações `move` e `run` em `shared/mcp/tools.ts`, e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão", ["FR-006", "NFR-002", "NFR-003"], FILES.mcp, 0],
  [32, "US-004", "Implementar a ação de edição da mídia, que abre com a mídia atual, em `web/src/modules/proxmox/GuestMediaDialog.tsx` e a ação de edição da ordem de boot em `web/src/modules/proxmox/GuestBootDialog.tsx`, com stories e os dados em `mockup/data/proxmox.ts`", ["FR-007", "FR-001", "FR-002"], FILES.web, 1],
  [33, "US-004", "Implementar o modo Mover em `web/src/modules/proxmox/GuestDiskDialog.tsx` e Rodar agora em `web/src/modules/proxmox/JobRunDialog.tsx`, com stories", ["FR-007", "FR-003", "FR-004"], FILES.web, 1],
  [34, "US-004", "Ligar Trocar mídia, Ordem de boot e Mover em `web/src/modules/proxmox/GuestDetailPage.tsx`, Rodar agora em `web/src/modules/proxmox/JobList.tsx`, os tipos em `web/src/lib/types.ts` e os textos em `web/src/i18n/web-messages.ts`", ["FR-007", "NFR-002"], FILES.web, 1],
  [35, "US-004", "Implementar as telas de mídia, ordem de boot, mover disco e rodar agendamento em `shared/tui/proxmox-media.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-008", "NFR-001", "NFR-003"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T036 [DOC] [US-004] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-005", "FR-006")}, US-004, FR-005, FR-006 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T037 [TEST] [US-004] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-003")}, US-004, NFR-003 — Depends: T036
${sub("bun run validate", 0)}`;
const T = fs.readFileSync(new URL("./tpl95.txt", import.meta.url), "utf8").split("\n");
const tpl = (a, b) => eval("`" + T.slice(a - 1, b).join("\n") + "`");
const raw = (name) => fs.readFileSync(new URL("./" + name, import.meta.url), "utf8");
const dod = T.findIndex((l) => l.startsWith("### 18. Definition of Done")) + 1;
const eff = T.findIndex((l) => l.startsWith("## Effort history")) + 1;
const spec = [
  raw("blk-a.md"),
  tpl(205, 217) + "\n",
  raw("blk-b.md"),
  tpl(237, 244) + "\n",
  raw("blk-c.md"),
  tpl(261, 268) + "\n",
  raw("blk-d.md"),
  tpl(281, 284) + "\n",
  raw("blk-e.md"),
  tpl(327, 331) + "\n",
  raw("blk-f.md"),
  tpl(403, 475).replace("Seção 7, FR-007 e FR-008.", "Seção 7, FR-005 e FR-006.").replace("specs 0090 a 0094", "specs 0090 a 0095") + "\n",
  raw("blk-g.md"),
  tpl(dod, eff - 1),
  "## Effort history\n\n| Data | Effort | Motivo |\n| --- | --- | --- |\n| 2026-12-26 | 8 | Estimativa inicial: amplia o módulo do Proxmox em cinco superfícies, sem tabela nova. |\n",
].join("");
fs.writeFileSync(out, spec);
