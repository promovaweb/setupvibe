// Gera a spec 0095 do SetupVibe (Proxmox: imagens, discos e placas de rede) a partir de dados.
import fs from "node:fs";
const out = process.argv[2];
const FILES = {
  img: "shared/tests/proxmox-images.test.ts",
  hw: "shared/tests/proxmox-guest-hardware.test.ts",
  api: "shared/tests/proxmox-hardware-api.test.ts",
  mcp: "shared/tests/proxmox-hardware-mcp.test.ts",
  web: "web/tests/modules/proxmox-hardware.test.tsx",
  tui: "shared/tests/tui-proxmox-hardware.test.ts",
};
// título, cobre, arquivo, gherkin
const AC = [
  ["Catálogo de templates de contêiner", "US-001, FR-002", "img", `Feature: Catálogo de templates do Proxmox

  Scenario: lista do catálogo
    Given o catálogo do nó "pve1" com "debian-13-standard_13.0-1_amd64.tar.zst" (seção "system") e "alpine-3.22-default_20250617_amd64.tar.xz"
    When o operador roda "proxmox image catalog --node pve1 --json"
    Then a saída traz, por template, nome do arquivo, pacote, versão, seção, sistema e descrição curta
    And a única leitura do catálogo foi GET /nodes/pve1/aplinfo

  Scenario: sem --node
    When o operador roda "proxmox image catalog --json" num cluster de dois nós
    Then o catálogo é lido do primeiro nó online`],
  ["Catálogo: filtros, já baixado e estados", "US-001, FR-002, NFR-001", "img", `Feature: Filtrar o catálogo

  Scenario Outline: filtros
    When o operador roda "proxmox image catalog <filtro> --json"
    Then a saída traz só <resultado>

    Examples:
      | filtro            | resultado                              |
      | --section system  | os templates da seção system           |
      | --search debian   | os templates com debian no nome        |

  Scenario: template que já está num armazenamento
    Given "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst" no armazenamento "local"
    When o operador roda "proxmox image catalog --node pve1 --json"
    Then o template "debian-13-standard_13.0-1_amd64.tar.zst" vem com o volume em que já está

  Scenario: catálogo vazio
    Given o nó sem catálogo carregado
    When o operador roda "proxmox image catalog"
    Then a saída diz que o catálogo está vazio e que "pveam update" o carrega no nó, e o command termina com 0

  Scenario: nó que não existe
    When o operador roda "proxmox image catalog --node pve9"
    Then o command falha dizendo que o nó "pve9" não existe e lista os nós`],
  ["Plano do download por URL", "US-001, FR-001", "img", `Feature: Baixar uma imagem por URL

  Scenario: plano de uma ISO
    When o operador roda "proxmox image download --node pve1 --storage local --url https://cdimage.debian.org/debian-13.1.0-amd64-netinst.iso --dry-run"
    Then o plano mostra nó, armazenamento, tipo "iso", nome do arquivo "debian-13.1.0-amd64-netinst.iso" e a URL
    And nenhuma requisição de escrita foi feita

  Scenario: tipo pelo nome do arquivo
    When a URL termina em ".tar.zst", ".tar.xz" ou ".tar.gz"
    Then o tipo do plano é "template" e o conteúdo enviado é "vztmpl"

  Scenario: nome e tipo informados
    When o operador passa "--filename debian.iso --kind iso"
    Then o plano usa esses valores no lugar dos deduzidos da URL`],
  ["Download por URL enviado e esperado", "US-001, FR-001, NFR-002", "img", `Feature: Executar o download

  Scenario: download com sucesso
    When o operador roda "proxmox image download --node pve1 --storage local --url https://example.org/debian.iso --yes"
    Then a requisição é POST /nodes/pve1/storage/local/download-url com content "iso", filename "debian.iso" e url
    And o command espera a tarefa do Proxmox e devolve o volume "local:iso/debian.iso"

  Scenario: soma de conferência
    When o operador passa "--checksum abc123 --checksum-algorithm sha256"
    Then a requisição leva "checksum" e "checksum-algorithm"

  Scenario: tarefa que falha
    Given a tarefa termina com "download failed: 404 Not Found"
    Then o command falha com a mensagem do Proxmox e o UPID

  Scenario: prazo
    When a tarefa passa de "--timeout" (padrão 1800 segundos)
    Then o command falha dizendo que a tarefa continua no Proxmox, com o UPID`],
  ["Download: entradas recusadas antes de escrever", "US-001, FR-001, NFR-001", "img", `Feature: Validar o download

  Scenario Outline: entrada inválida
    When o operador roda "proxmox image download <argumentos>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | argumentos                                                        | motivo                                                    |
      | --node pve1 --storage local                                       | falta --url ou --template                                 |
      | --node pve1 --storage local --url ftp://x/debian.iso              | a URL precisa começar com http:// ou https://             |
      | --node pve1 --storage local --url https://x/arquivo.zip           | a extensão não é de ISO nem de template                   |
      | --node pve1 --storage ssd --url https://x/debian.iso              | o armazenamento ssd não aceita ISO, com os que aceitam    |
      | --node pve1 --storage local --url https://x/a.iso --checksum abc  | --checksum pede --checksum-algorithm                      |
      | --node pve1 --storage local --url https://x/a.iso --filename ../a | o nome do arquivo tem caractere que não é aceito          |
      | --node pve1 --storage local --url https://x/a.iso --template t    | --url e --template não andam juntos                       |

  Scenario: arquivo que já existe
    Given "local:iso/debian.iso" no armazenamento
    When o operador baixa "https://example.org/debian.iso" para "local"
    Then o command falha dizendo que o arquivo já existe e como apagá-lo

  Scenario: URL com usuário e senha
    When a URL traz "usuario:senha@"
    Then o command recusa a URL e a mensagem não repete a senha`],
  ["Download de um template do catálogo", "US-001, FR-001, FR-002, NFR-002", "img", `Feature: Baixar do catálogo

  Scenario: plano e envio
    When o operador roda "proxmox image download --node pve1 --storage local --template debian-13-standard_13.0-1_amd64.tar.zst --yes"
    Then a requisição é POST /nodes/pve1/aplinfo com storage "local" e template "debian-13-standard_13.0-1_amd64.tar.zst"
    And o command espera a tarefa e devolve o volume "local:vztmpl/debian-13-standard_13.0-1_amd64.tar.zst"

  Scenario: template fora do catálogo
    When o operador passa "--template nao-existe.tar.zst"
    Then o command falha dizendo que o template não está no catálogo, antes de escrever

  Scenario: armazenamento que não aceita template
    When o armazenamento não tem "vztmpl" no conteúdo
    Then o command falha listando os armazenamentos que aceitam`],
  ["Plano e confirmação de apagar imagem", "US-001, FR-003", "img", `Feature: Apagar uma imagem

  Scenario: plano
    When o operador roda "proxmox image remove local:iso/debian.iso --dry-run"
    Then o plano mostra volume, tipo, armazenamento, nó e tamanho, e avisa que não tem volta
    And nenhuma requisição de escrita foi feita

  Scenario: sem confirmação digitada
    When o operador roda "proxmox image remove local:iso/debian.iso --yes"
    Then o command falha pedindo "--confirm local:iso/debian.iso"
    And nenhuma requisição de escrita foi feita`],
  ["Imagem apagada e tarefa esperada", "US-001, FR-003, NFR-002", "img", `Feature: Executar a remoção da imagem

  Scenario: remoção
    When o operador roda "proxmox image remove local:iso/debian.iso --confirm local:iso/debian.iso"
    Then a requisição é DELETE /nodes/pve1/storage/local/content/local:iso/debian.iso
    And o command espera a tarefa quando o Proxmox devolve um UPID e diz que a imagem foi apagada

  Scenario: resposta sem tarefa
    Given o Proxmox responde sem UPID
    Then o command termina com sucesso sem esperar

  Scenario: tarefa que falha
    Given a tarefa termina com erro
    Then o command falha com a mensagem do Proxmox e o UPID`],
  ["Remoção de imagem: recusas", "US-001, FR-003, NFR-001", "img", `Feature: Recusar a remoção

  Scenario: volume que não é imagem
    When o operador roda "proxmox image remove local-lvm:vm-100-disk-0 --confirm local-lvm:vm-100-disk-0"
    Then o command falha dizendo que só apaga ISO e template, e aponta "proxmox backup remove" para backups

  Scenario: imagem que não existe
    When o volume não está no armazenamento
    Then o command falha dizendo que não achou a imagem e sugere "proxmox image list"

  Scenario: ISO em uso
    Given a VM 100 com "local:iso/debian.iso" no leitor de CD
    When o operador pede o plano da remoção
    Then o plano avisa que a VM 100 usa a ISO`],
  ["Disco novo numa VM", "US-002, FR-004, NFR-002", "hw", `Feature: Acrescentar disco a uma VM

  Scenario: plano
    Given a VM 100 com o disco "scsi0"
    When o operador roda "proxmox guest disk add 100 --storage local-lvm --size 50 --dry-run"
    Then o plano mostra a VM, o disco "scsi1", o armazenamento e 50 GiB
    And nenhuma requisição de escrita foi feita

  Scenario: envio
    When o operador roda o mesmo command com "--yes"
    Then a requisição é POST /nodes/pve1/qemu/100/config com scsi1 igual a "local-lvm:50"
    And o command espera a tarefa e devolve o disco criado

  Scenario: barramento informado
    When o operador passa "--bus virtio"
    Then o disco do plano é o primeiro "virtioN" livre

  Scenario: opções do disco
    When o operador passa "--ssd --discard"
    Then o valor enviado termina com ",ssd=1,discard=on"`],
  ["Ponto de montagem novo num contêiner", "US-002, FR-004", "hw", `Feature: Acrescentar disco a um contêiner

  Scenario: plano e envio
    Given o contêiner 102 só com "rootfs"
    When o operador roda "proxmox guest disk add 102 --storage local-lvm --size 8 --path /dados --yes"
    Then a requisição é PUT /nodes/pve1/lxc/102/config com mp0 igual a "local-lvm:8,mp=/dados"

  Scenario: fora do backup
    When o operador passa "--no-backup"
    Then o valor enviado termina com ",backup=0"

  Scenario: contêiner sem --path
    When o operador roda "proxmox guest disk add 102 --storage local-lvm --size 8"
    Then o command falha dizendo que contêiner pede --path com o caminho de montagem`],
  ["Disco novo: entradas recusadas", "US-002, FR-004, NFR-001", "hw", `Feature: Validar o disco novo

  Scenario Outline: entrada inválida
    When o operador roda "proxmox guest disk add <argumentos>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | argumentos                                              | motivo                                                       |
      | 100 --storage local-lvm --size 0                        | o tamanho é um número inteiro de GiB maior que zero          |
      | 100 --storage local --size 10                           | o armazenamento local não aceita disco de VM, com os que aceitam |
      | 100 --storage local-lvm --size 10 --bus usb             | --bus aceita scsi, virtio ou sata                            |
      | 100 --storage local-lvm --size 10 --path /dados         | --path vale só para contêiner                                |
      | 102 --storage local-lvm --size 8 --path dados           | o caminho de montagem começa com /                           |
      | 102 --storage local-lvm --size 8 --path /               | / é o disco principal do contêiner                           |
      | 102 --storage local-lvm --size 8 --path /dados --bus scsi | --bus vale só para VM                                      |
      | 999 --storage local-lvm --size 10                       | não há VM nem contêiner com o ID 999                         |

  Scenario: caminho já montado
    Given o contêiner 102 com "mp0" em "/dados"
    When o operador acrescenta outro disco em "/dados"
    Then o command falha dizendo que o caminho já está em uso

  Scenario: barramento cheio
    Given a VM com todos os discos "sata0" a "sata5" ocupados
    When o operador passa "--bus sata"
    Then o command falha dizendo que não há posição livre nesse barramento

  Scenario: modelo
    Given o guest 110 é um modelo
    Then o command falha dizendo que modelo não recebe disco novo`],
  ["Disco destacado do guest", "US-002, FR-005", "hw", `Feature: Remover um disco, guardando o volume

  Scenario: plano
    Given a VM 100 com "scsi1" em "local-lvm:vm-100-disk-1"
    When o operador roda "proxmox guest disk remove 100 --disk scsi1 --dry-run"
    Then o plano mostra o disco, o volume e avisa que o volume fica guardado como disco sem uso

  Scenario: envio
    When o operador roda o mesmo command com "--yes"
    Then a requisição de configuração leva delete igual a "scsi1"
    And a saída diz que o volume ficou como disco sem uso e como apagá-lo

  Scenario: contêiner
    When o operador roda "proxmox guest disk remove 102 --disk mp0 --yes"
    Then a requisição é PUT /nodes/pve1/lxc/102/config com delete igual a "mp0"`],
  ["Disco apagado com confirmação digitada", "US-002, FR-005, NFR-002", "hw", `Feature: Remover e apagar o volume

  Scenario: sem confirmação digitada
    When o operador roda "proxmox guest disk remove 100 --disk scsi1 --destroy --yes"
    Then o command falha pedindo "--confirm 100"
    And nenhuma requisição de escrita foi feita

  Scenario: remoção com --destroy
    When o operador roda "proxmox guest disk remove 100 --disk scsi1 --destroy --confirm 100"
    Then o disco é destacado e o disco sem uso que surgiu é apagado numa segunda requisição com delete igual a "unused0"
    And o command espera as tarefas e diz que o volume foi apagado

  Scenario: disco sem uso
    Given a VM 100 com "unused0"
    When o operador roda "proxmox guest disk remove 100 --disk unused0 --confirm 100"
    Then o volume é apagado, porque disco sem uso só pode ser apagado

  Scenario: falha na segunda requisição
    Given o Proxmox recusa apagar o disco sem uso
    Then o command falha dizendo que o disco foi destacado e o volume continua guardado`],
  ["Remoção de disco: recusas", "US-002, FR-005, NFR-001", "hw", `Feature: Recusar a remoção do disco

  Scenario Outline: disco que não sai
    When o operador roda "proxmox guest disk remove <vmid> --disk <disco> --yes"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | vmid | disco  | motivo                                                       |
      | 100  | scsi9  | a VM não tem o disco scsi9, com os que tem                   |
      | 102  | rootfs | rootfs é o disco principal do contêiner                      |
      | 100  | ide2   | ide2 é leitor de CD, não disco                               |
      | 100  | scsi0  | scsi0 é o disco de boot: troque a ordem de boot antes        |

  Scenario: sem --disk
    When o operador roda "proxmox guest disk remove 100"
    Then o command falha listando os discos da VM

  Scenario: guest ligado
    Given a VM 100 ligada
    When o operador pede o plano da remoção de "scsi1"
    Then o plano avisa que a máquina está ligada e que o sistema pode estar usando o disco`],
  ["Placa de rede nova", "US-003, FR-006", "hw", `Feature: Acrescentar placa de rede

  Scenario: VM
    Given a VM 100 com "net0"
    When o operador roda "proxmox guest nic add 100 --bridge vmbr1 --yes"
    Then a requisição de configuração leva net1 igual a "virtio,bridge=vmbr1"

  Scenario: VLAN, firewall e modelo
    When o operador passa "--vlan 20 --firewall --model e1000"
    Then o valor enviado é "e1000,bridge=vmbr1,tag=20,firewall=1"

  Scenario: contêiner
    When o operador roda "proxmox guest nic add 102 --bridge vmbr1 --ip 10.0.0.5/24 --gateway 10.0.0.1 --yes"
    Then a requisição leva net1 igual a "name=eth1,bridge=vmbr1,ip=10.0.0.5/24,gw=10.0.0.1"

  Scenario: contêiner sem --ip
    Then o valor enviado usa "ip=dhcp"`],
  ["Placa de rede alterada sem trocar o MAC", "US-003, FR-006", "hw", `Feature: Alterar uma placa de rede

  Scenario: plano com o antes e o depois
    Given a VM 100 com net0 igual a "virtio=BC:24:11:AA:BB:CC,bridge=vmbr0"
    When o operador roda "proxmox guest nic set 100 --nic net0 --bridge vmbr1 --vlan 30 --dry-run"
    Then o plano mostra bridge de "vmbr0" para "vmbr1" e VLAN de nenhuma para 30

  Scenario: envio
    When o operador roda o mesmo command com "--yes"
    Then o valor enviado é "virtio=BC:24:11:AA:BB:CC,bridge=vmbr1,tag=30"

  Scenario: opções que não foram citadas
    Given net0 com "firewall=1" e "rate=10"
    When o operador muda só a bridge
    Then o valor enviado mantém "firewall=1" e "rate=10"

  Scenario: tirar a VLAN
    When o operador passa "--vlan none"
    Then o valor enviado não tem "tag"

  Scenario: nada mudou
    When o operador passa a bridge que a placa já tem
    Then o command diz que não há o que mudar e não escreve`],
  ["Placa de rede removida e entradas recusadas", "US-003, FR-006, NFR-001", "hw", `Feature: Remover placa e validar

  Scenario: remoção
    When o operador roda "proxmox guest nic remove 100 --nic net1 --yes"
    Then a requisição de configuração leva delete igual a "net1"

  Scenario: última placa
    Given a VM 100 só com "net0"
    When o operador pede o plano da remoção de "net0"
    Then o plano avisa que a máquina fica sem rede

  Scenario Outline: entrada inválida
    When o operador roda "proxmox guest nic <argumentos>"
    Then o command falha com <motivo>
    And nenhuma requisição de escrita foi feita

    Examples:
      | argumentos                                   | motivo                                             |
      | add 100 --bridge vmbr9                       | o nó não tem a bridge vmbr9, com as que tem        |
      | add 100 --bridge vmbr0 --vlan 5000           | a VLAN vai de 1 a 4094                             |
      | add 100 --bridge vmbr0 --model rtl           | --model aceita virtio, e1000, rtl8139 ou vmxnet3   |
      | add 100 --bridge vmbr0 --ip 10.0.0.5/24      | --ip vale só para contêiner                        |
      | add 102 --bridge vmbr0 --model e1000         | --model vale só para VM                            |
      | add 102 --bridge vmbr0 --ip 10.0.0.5         | o endereço precisa do prefixo, como 10.0.0.5/24    |
      | add 102 --bridge vmbr0 --gateway 10.0.0.1    | --gateway pede --ip fixo                           |
      | set 100 --nic net7 --bridge vmbr0            | a VM não tem a placa net7, com as que tem          |
      | set 100 --nic net0                           | falta dizer o que mudar                            |
      | remove 100                                   | falta --nic, com as placas da VM                   |`],
  ["Rota de leitura do catálogo na API", "US-004, FR-007", "api", `Feature: Catálogo pela API do serviço

  Scenario: leitura
    When o cliente chama GET /api/v1/proxmox/casa/image-catalog?node=pve1
    Then a resposta 200 traz o mesmo JSON de "proxmox image catalog --node pve1 --json"

  Scenario: filtros
    When o cliente passa "section=system" e "search=debian"
    Then a resposta traz só os templates filtrados

  Scenario: descrita no OpenAPI
    Then o OpenAPI lista a rota, os parâmetros e o formato da resposta

  Scenario: sem sessão
    When o cliente chama a rota sem sessão nem token
    Then a resposta é 401`],
  ["Operações de imagem, disco e placa pela API", "US-004, FR-007, NFR-002", "api", `Feature: Escrita pela rota de operações

  Scenario Outline: commands aceitos
    When o cliente envia POST /api/v1/operations com o command "<command>" e dry_run verdadeiro
    Then a resposta 201 traz o plano do command

    Examples:
      | command                    |
      | proxmox image download     |
      | proxmox image remove       |
      | proxmox guest disk add     |
      | proxmox guest disk remove  |
      | proxmox guest nic add      |
      | proxmox guest nic set      |
      | proxmox guest nic remove   |

  Scenario: execução
    When o cliente executa o plano de "proxmox image download"
    Then os eventos da operação trazem o andamento da tarefa e o resultado com o volume

  Scenario: confirmação digitada
    When o cliente executa "proxmox image remove" sem "--confirm"
    Then a operação falha pedindo a confirmação, como na CLI`],
  ["Erros das rotas novas na API", "US-004, FR-007, NFR-001", "api", `Feature: Erros da API

  Scenario Outline: leitura inválida
    When o cliente chama GET /api/v1/proxmox/<conexao>/image-catalog<consulta>
    Then a resposta é <status> com o código "<codigo>"

    Examples:
      | conexao | consulta     | status | codigo    |
      | nada    |              | 404    | connection_not_found |
      | casa    | ?node=pve9   | 404    | not_found |

  Scenario: opção que o catálogo de operações não conhece
    When o cliente envia "proxmox guest disk add" com a opção "--password"
    Then a resposta é 400 e nada é executado

  Scenario: edição sem Proxmox
    When a edição do serviço é "macos"
    Then a rota responde 404`],
  ["Tools novas do Proxmox no MCP", "US-004, FR-008, NFR-003", "mcp", `Feature: Tools do MCP

  Scenario: lista
    When o cliente lista as tools do MCP numa edição com Proxmox
    Then aparecem "proxmox_image_catalog", "proxmox_image_manage", "proxmox_guest_disk" e "proxmox_guest_nic"

  Scenario: leitura do catálogo
    When o cliente chama "proxmox_image_catalog" com connection "casa" e node "pve1"
    Then o resultado é o JSON de "proxmox image catalog --node pve1 --json"

  Scenario: ações por tool
    Then "proxmox_image_manage" aceita action "download" ou "remove", "proxmox_guest_disk" aceita "add" ou "remove" e "proxmox_guest_nic" aceita "add", "set" ou "remove"`],
  ["Tools de escrita com dry_run por padrão", "US-004, FR-008, NFR-002", "mcp", `Feature: Escrita pelo MCP

  Scenario: plano por padrão
    When o cliente chama "proxmox_guest_disk" com action "add", vmid 100, storage "local-lvm" e size 50
    Then o resultado é o plano e nenhuma requisição de escrita foi feita

  Scenario: execução
    When o cliente repete a chamada com dry_run falso
    Then o disco é criado e o resultado traz o disco e o andamento

  Scenario: confirmação digitada
    When o cliente chama "proxmox_image_manage" com action "remove", dry_run falso e confirm verdadeiro, sem confirm_name
    Then a tool devolve o erro pedindo confirm_name com o volume

  Scenario: prazo
    Then "proxmox_image_manage" aceita "timeout" em segundos no download`],
  ["Paridade das superfícies e das edições", "US-004, FR-008, NFR-003", "mcp", `Feature: Paridade

  Scenario: registro de paridade
    Then "shared/parity.ts" tem os commands novos com CLI, API, MCP, web e TUI

  Scenario Outline: edições
    When o MCP sobe na edição "<edicao>"
    Then as quatro tools novas <estado>

    Examples:
      | edicao  | estado        |
      | remote  | aparecem      |
      | omarchy | aparecem      |
      | linux   | aparecem      |
      | server  | aparecem      |
      | macos   | não aparecem  |

  Scenario: stdio e HTTP
    Then as tools respondem igual por stdio e por HTTP`],
  ["Seção Imagens com o download na web", "US-004, FR-009", "web", `Feature: Imagens na página do Proxmox

  Scenario: lista
    When o operador abre /proxmox numa conexão com ISOs e templates
    Then a seção Imagens mostra, por imagem, nome, tipo, armazenamento, nó e tamanho

  Scenario: baixar por URL
    When o operador abre Baixar imagem, escolhe nó e armazenamento, cola a URL e pede o plano
    Then o diálogo da operação mostra o plano de "proxmox image download"

  Scenario: baixar do catálogo
    When o operador troca para Catálogo e escolhe um template
    Then o plano leva "--template" com o nome escolhido

  Scenario: estados
    Then a seção tem carregando, vazio com a ação de baixar, e erro de leitura com tentar de novo`],
  ["Imagem apagada na web com o nome digitado", "US-004, FR-009, NFR-001", "web", `Feature: Apagar imagem na web

  Scenario: confirmação
    When o operador escolhe Apagar numa imagem
    Then o diálogo pede o volume digitado e o botão só libera quando o texto confere

  Scenario: envio
    When o operador confirma
    Then a operação enviada é "proxmox image remove" com "--confirm" igual ao volume

  Scenario: URL inválida no download
    When o operador cola "ftp://x/a.iso" no download
    Then o campo mostra o erro e o plano não é pedido`],
  ["Discos no detalhe do guest na web", "US-004, FR-009, NFR-002", "web", `Feature: Discos na web

  Scenario: adicionar disco
    When o operador abre Adicionar disco no detalhe da VM 100 e informa armazenamento e 50 GiB
    Then o plano enviado é "proxmox guest disk add 100" com "--storage" e "--size 50"

  Scenario: contêiner
    When o guest é contêiner
    Then o formulário pede o caminho de montagem e não mostra o barramento

  Scenario: remover disco
    When o operador escolhe Remover num disco e marca apagar o volume
    Then o diálogo pede o ID digitado e a operação leva "--destroy" e "--confirm"

  Scenario: andamento
    Then o diálogo da operação mostra o andamento da tarefa e o resultado`],
  ["Placas de rede no detalhe do guest na web", "US-004, FR-009", "web", `Feature: Placas na web

  Scenario: adicionar placa
    When o operador abre Adicionar placa e escolhe a bridge "vmbr1"
    Then o plano enviado é "proxmox guest nic add" com "--bridge vmbr1"

  Scenario: editar placa
    When o operador abre Editar numa placa
    Then o formulário vem com a bridge, a VLAN e o firewall atuais e o botão libera quando algo muda

  Scenario: remover placa
    When o operador escolhe Remover na única placa
    Then o diálogo avisa que a máquina fica sem rede`],
  ["Imagens na aba Proxmox da TUI", "US-004, FR-010, NFR-003", "tui", `Feature: Imagens na TUI

  Scenario: painel de imagens
    When o operador abre as imagens na aba Proxmox
    Then o painel lista as ISOs e os templates com tipo, armazenamento e tamanho

  Scenario: baixar
    When o operador pede o download e preenche nó, armazenamento e URL
    Then a TUI mostra o plano, a confirmação, o andamento e o resultado

  Scenario: apagar
    When o operador pede para apagar uma imagem
    Then a TUI pede o volume digitado antes de enviar`],
  ["Discos na aba Proxmox da TUI", "US-004, FR-010, NFR-001", "tui", `Feature: Discos na TUI

  Scenario: adicionar
    When o operador pede um disco novo para a máquina selecionada
    Then o formulário pede armazenamento e tamanho e, em contêiner, o caminho

  Scenario: campo inválido
    When o tamanho é zero
    Then o formulário mostra o erro e não pede o plano

  Scenario: remover
    When o operador remove um disco com a opção de apagar o volume
    Then a TUI pede o ID digitado`],
  ["Placas de rede na aba Proxmox da TUI", "US-004, FR-010, NFR-003", "tui", `Feature: Placas na TUI

  Scenario: adicionar
    When o operador pede uma placa nova
    Then o formulário mostra as bridges do nó da máquina

  Scenario: alterar e remover
    When o operador altera a bridge de uma placa ou a remove
    Then a TUI mostra o plano com o antes e o depois, o andamento e o resultado

  Scenario: teclas
    Then as teclas das ações novas aparecem na barra de teclas e em "shared/parity.ts"`],
];

const pad = (n) => String(n).padStart(3, "0");
const acId = (i) => `AC-${pad(i + 1)}`;
const acs = AC.map(([title, covers, file, body], i) => {
  const tags = covers.split(", ").map((x) => "@" + x).join(" ");
  return `#### ${acId(i)} — ${title}\n\n**Cobre**: ${covers}\n\n\`\`\`gherkin\n${tags} @${acId(i)}\n${body}\n\`\`\`\n`;
}).join("\n");

const FR = {
  "FR-001": "`proxmox image download` deve baixar uma ISO ou um template para um armazenamento com `--node`, `--storage` e `--url <http(s)>` (com `--filename`, `--kind iso|template`, `--checksum` e `--checksum-algorithm`) ou com `--template <nome do catálogo>`. Mostra o plano, pede confirmação (`--yes` dispensa), espera a tarefa do Proxmox (`--timeout`, 1800 s) e devolve o volume.",
  "FR-002": "`proxmox image catalog` deve listar os templates de contêiner do catálogo do Proxmox, com nome do arquivo, pacote, versão, seção, sistema, descrição e o volume quando o template já está num armazenamento, e aceitar `--node`, `--section`, `--search`, `--connection` e `--json`.",
  "FR-003": "`proxmox image remove <volume>` deve apagar uma ISO ou um template, com plano e confirmação digitada (`--confirm <volume>`, que `--yes` não substitui), recusando volume que não é imagem; `--node` escolhe o nó quando a mesma imagem existe em mais de um.",
  "FR-004": "`proxmox guest disk add <vmid>` deve acrescentar um disco com `--storage` e `--size <GiB>`: em VM, na primeira posição livre do barramento (`--bus scsi|virtio|sata`, padrão `scsi`), com `--ssd` e `--discard`; em contêiner, como ponto de montagem em `--path`, com `--no-backup`.",
  "FR-005": "`proxmox guest disk remove <vmid> --disk <disco>` deve destacar o disco, deixando o volume como disco sem uso; com `--destroy` apaga o volume e exige `--confirm <vmid>`. Recusa o disco de boot, o `rootfs` e o leitor de CD.",
  "FR-006": "`proxmox guest nic add|set|remove <vmid>` deve acrescentar, alterar e remover placas de rede, com `--bridge`, `--vlan <1-4094|none>`, `--firewall true|false`, `--model` (VM) e `--ip`, `--gateway` (contêiner). A alteração preserva o MAC e as opções que não foram citadas.",
  "FR-007": "A API do serviço deve expor `GET /api/v1/proxmox/:connection/image-catalog` e aceitar os sete commands de escrita em `POST /api/v1/operations`, descritos no OpenAPI.",
  "FR-008": "O MCP deve registrar `proxmox_image_catalog`, `proxmox_image_manage`, `proxmox_guest_disk` e `proxmox_guest_nic`, por stdio e HTTP, nas quatro edições com Proxmox. As tools de escrita vêm com `dry_run` verdadeiro.",
  "FR-009": "A web deve oferecer a seção Imagens na página do Proxmox, com Baixar imagem e Apagar, e, no detalhe do guest, Adicionar disco, Remover disco, Adicionar placa, Editar placa e Remover placa, cada ação com plano, progresso e resultado.",
  "FR-010": "A aba Proxmox da TUI deve oferecer as imagens (listar, baixar e apagar), os discos (acrescentar e remover) e as placas de rede (acrescentar, alterar e remover), com formulário, plano, confirmação, progresso e resultado.",
};
const NFR = {
  "NFR-001": "erro com causa legível e nenhuma requisição de escrita quando a entrada é inválida; nó, armazenamento, bridge, disco, placa e volume são conferidos antes de escrever.",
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
  [32, "US-001", "Implementar a leitura do catálogo de templates, o download por URL e pelo catálogo e a remoção de imagem, com validação, plano e espera da tarefa, em `shared/proxmox/images.ts`", ["FR-001", "FR-002", "FR-003", "NFR-001", "NFR-002"], FILES.img, 0],
  [33, "US-002", "Implementar o disco novo de VM e de contêiner e a remoção de disco, com a posição livre do barramento, o destaque e o apagamento do volume, em `shared/proxmox/guest-hardware.ts`", ["FR-004", "FR-005", "NFR-001", "NFR-002"], FILES.hw, 0],
  [34, "US-003", "Implementar o acréscimo, a alteração (preservando o MAC e as opções não citadas) e a remoção de placa de rede em `shared/proxmox/guest-hardware.ts`", ["FR-006", "NFR-001"], FILES.hw, 0],
  [35, "US-001", "Registrar os commands `proxmox image catalog`, `proxmox image download`, `proxmox image remove`, `proxmox guest disk add`, `proxmox guest disk remove` e `proxmox guest nic add|set|remove` em `shared/commands/proxmox.ts`, com `--connection`, `--json`, `--dry-run`, `--yes` e `--confirm`", ["FR-001", "FR-002", "FR-003", "FR-004", "FR-005", "FR-006"], FILES.img, 0],
  [36, "US-004", "Implementar a rota de leitura do catálogo em `shared/service/api/routes/proxmox.ts`, descrevê-la em `shared/service/api/openapi.ts` e aceitar os sete commands de escrita em `shared/service/api/operations/catalog.ts`", ["FR-007", "NFR-001"], FILES.api, 0],
  [37, "US-004", "Registrar as quatro tools novas em `shared/mcp/tools.ts` e os commands novos em `shared/parity.ts`, com `dry_run` verdadeiro por padrão", ["FR-008", "NFR-002", "NFR-003"], FILES.mcp, 0],
  [38, "US-004", "Implementar a seção de imagens em `web/src/modules/proxmox/ImageSection.tsx`, com o formulário de criação do download em `web/src/modules/proxmox/ImageDownloadDialog.tsx` e a ação de apagar com o volume digitado em `web/src/modules/proxmox/ImageRemoveDialog.tsx`, com stories e os dados do catálogo em `mockup/data/proxmox.ts`", ["FR-009", "FR-001", "FR-003"], FILES.web, 1],
  [39, "US-004", "Implementar o formulário de criação de disco e a ação de apagar disco em `web/src/modules/proxmox/GuestDiskDialog.tsx` e, em `web/src/modules/proxmox/GuestNicDialog.tsx`, o formulário de criação de placa, a ação de edição que abre com os valores atuais e libera o botão quando algo mudou e a ação de apagar placa, com stories", ["FR-009", "FR-004", "FR-005", "FR-006"], FILES.web, 1],
  [40, "US-004", "Ligar a seção Imagens em `web/src/modules/proxmox/ProxmoxPage.tsx`, os discos e as placas em `web/src/modules/proxmox/GuestDetailPage.tsx`, a leitura do catálogo em `web/src/lib/api.ts` e os textos em `web/src/i18n/web-messages.ts`", ["FR-009", "NFR-002"], FILES.web, 1],
  [41, "US-004", "Implementar o painel de imagens e os formulários de download, de disco e de placa em `shared/tui/proxmox-hardware.ts`, a ligação em `shared/tui/proxmox.ts`, os textos em `shared/tui/i18n.ts` e os quadros de referência", ["FR-010", "NFR-001", "NFR-003"], FILES.tui, 1],
];
const code = CODE.map(([n, us, text, ids, verify, vis]) => `- [ ] T${pad(n)} [CODE] [${us}] ${text} — Refs: ${acsOf(...ids)}, ${us}, ${ids.join(", ")} — Depends: ${allTdd}\n${sub("bun test " + verify, vis)}`).join("\n");
const allCode = CODE.map(([n]) => `T${pad(n)}`).join(", ");
const tail = `- [ ] T042 [DOC] [US-004] Documentar os commands, as tools, as telas e os privilégios do token nos manuais das quatro edições em português e inglês, a partir de \`linux/docs/cli.md\`, com \`docs/comandos.md\` e a página \`docs/conceitos/proxmox.md\` — Refs: ${acsOf("FR-007", "FR-008")}, US-004, FR-007, FR-008 — Depends: ${allCode}
${sub("bun run docs:coverage", 1)}
- [ ] T043 [TEST] [US-004] Rodar \`bun run validate\`, \`bun run coverage\` e \`bun run docs:coverage\` pelo orquestrador, com a regressão de paridade em \`${FILES.mcp}\`, e registrar a evidência na seção 12 — Refs: ${acsOf("NFR-003")}, US-004, NFR-003 — Depends: T042
${sub("bun run validate", 0)}`;

const spec = `# Especificação integrada: Proxmox VE: imagens, discos e placas de rede

| Campo | Valor |
| --- | --- |
| Formato | Specsfy/2.0 |
| ID | SPEC-0095 |
| Slug | 0095-proxmox-imagens-discos-placas |
| Status | Draft |
| Effort | 9 |
| Effort updated at | 2026-12-26 |
| Effort rationale | Amplia o módulo do Proxmox das specs 0090 a 0094 com o download e a remoção de imagens, os discos e as placas de rede: dois módulos de lógica novos, oito commands, uma rota de leitura, quatro tools do MCP, cinco componentes novos na web com mockup e Storybook, painel e formulários novos na TUI e manuais de quatro edições em dois idiomas. Sem tabela nova. |
| ClickUp Task | 17tr6jhmp7p |
| Milestones | |
| Especialistas | |
| Definition Gate | Pending |
| Plan Gate | Pending |
| Delivery Gate | Pending |
| Evidence Contract | 1 |
| Interface para pessoas | Sim (seção Imagens, discos e placas de rede na web e na aba Proxmox da TUI) |
| Atualizada em | 2026-12-26 |

## Ato I — Definir

### 1. Problema e resultado

#### Problema

A spec 0094 deixou o SetupVibe 2 criar VM e contêiner a partir das ISOs e
dos templates que já estão no armazenamento, com um disco e uma placa de
rede. Para trazer uma ISO nova, baixar um template, dar um segundo disco a
uma máquina ou ligar uma placa em outra bridge, o operador ainda precisa
abrir a interface do Proxmox. O Luiz pediu em 23/12/2026 o "suport total
para manipulação do proxmox tanto por api quando local" e "tudo que for
possivel fazer", e em 26/12/2026 mandou seguir o programa até o fim; a spec
0094 deixou o envio de imagens e os discos e placas adicionais para esta.

#### Resultado desejado

O operador vê o catálogo de templates do Proxmox, baixa uma ISO ou um
template por URL ou pelo catálogo, apaga uma imagem que não usa mais,
acrescenta e remove discos e acrescenta, altera e remove placas de rede,
sempre com plano antes e com a tarefa do Proxmox acompanhada até o fim.
Tudo existe na CLI, na TUI, na web, na API e no MCP, pelo mesmo command
registrado.

#### Métricas de sucesso

- Uma ISO e um template chegam ao armazenamento sem abrir a interface do
  Proxmox.
- Nenhuma requisição de escrita sai com nó, armazenamento, bridge, disco,
  placa ou volume inválido.
- Nenhum volume é apagado sem confirmação digitada.
- \`bun run validate\` e \`bun run docs:coverage\` passam com os commands novos.

### 2. Research e esclarecimentos

#### Researchs executados

- Leitura do módulo entregue pelas specs 0090 a 0094 em 26/12/2026:
  \`shared/proxmox/provision.ts\` lista imagens (\`listImages\`) e bridges
  (\`listBridges\`); \`shared/proxmox/guest-config.ts\` altera recursos e
  aumenta disco; \`shared/proxmox/backups.ts\` confere o armazenamento pelo
  conteúdo aceito (\`requireStorage\`) e envia tarefas (\`sendCopyTask\`,
  \`sendInstant\`); \`shared/proxmox/actions.ts\` tem a trava por conexão e a
  espera da tarefa; \`shared/proxmox/resources.ts\` lê o detalhe do guest com
  discos e redes.

#### Fontes e contexto consultados

- \`specs/completed/0094-proxmox-criar-configurar/spec.md\` e os relatórios
  dos cinco lotes.
- \`shared/proxmox/\`, \`shared/commands/proxmox.ts\`,
  \`shared/service/api/routes/proxmox.ts\`,
  \`shared/service/api/operations/catalog.ts\`, \`shared/mcp/tools.ts\`,
  \`shared/parity.ts\`, \`shared/tui/proxmox.ts\`,
  \`shared/tui/proxmox-create.ts\`, \`web/src/modules/proxmox/\`.

#### Documentação consultada

- API do Proxmox VE (\`/api2/json\`): download por URL em
  \`POST /nodes/{node}/storage/{storage}/download-url\` (\`content\` igual a
  \`iso\` ou \`vztmpl\`, \`filename\`, \`url\`, \`checksum\`,
  \`checksum-algorithm\`), que devolve o UPID; catálogo de templates em
  \`GET /nodes/{node}/aplinfo\` e download do catálogo em
  \`POST /nodes/{node}/aplinfo\` (\`storage\`, \`template\`), que devolve o
  UPID; remoção de volume em
  \`DELETE /nodes/{node}/storage/{storage}/content/{volume}\`, que pode
  devolver um UPID. Disco novo de VM em
  \`POST /nodes/{node}/qemu/{vmid}/config\` (\`scsiN\`, \`virtioN\` ou \`sataN\`
  como \`<armazenamento>:<GiB>\`), que devolve o UPID; ponto de montagem de
  contêiner em \`PUT /nodes/{node}/lxc/{vmid}/config\` (\`mpN\` como
  \`<armazenamento>:<GiB>,mp=<caminho>\`). Remover uma chave com \`delete\`:
  o disco destacado vira \`unusedN\`, e apagar o \`unusedN\` apaga o volume.
  Placa de VM em \`netN\` como
  \`<modelo>[=<MAC>],bridge=<bridge>[,tag=<vlan>][,firewall=1]\`; de
  contêiner como
  \`name=ethN,bridge=<bridge>,ip=<dhcp ou CIDR>[,gw=<gateway>][,hwaddr=<MAC>]\`.
- \`pvesh get|create|set|delete <caminho>\` usa os mesmos caminhos no próprio
  nó.

#### Artefatos de pesquisa armazenados

Nenhum arquivo em \`research/\`: as fontes são o código do repositório e a
documentação pública da API, citadas acima.

#### Dúvidas respondidas

- Recorte: imagens, discos e placas ficam nesta spec; cloud-init, console,
  redes do nó, cluster, usuários, firewall e Proxmox Backup Server vão para
  as seguintes (DEC-001).
- Envio de arquivo do computador do operador: fora desta spec; a imagem
  chega por URL ou pelo catálogo, baixada pelo próprio nó (DEC-002).

#### Dúvidas abertas

Nenhuma que impeça a entrega. O Luiz mandou seguir sem perguntas em
25/12/2026 e sem parar em 26/12/2026; as escolhas estão na seção 17.

### 3. Escopo e atores

#### Incluído

- Leitura do catálogo de templates de contêiner do Proxmox.
- Download de ISO e de template por URL e de template pelo catálogo.
- Remoção de ISO e de template.
- Disco novo em VM e ponto de montagem novo em contêiner; remoção de disco,
  com ou sem apagar o volume.
- Placa de rede nova, alterada e removida, em VM e em contêiner.
- CLI, TUI, web, API e MCP (stdio e HTTP), nas edições \`remote\`, \`omarchy\`,
  \`linux\` e \`server\`.
- Manuais das quatro edições em português e inglês, mockup e Storybook.

#### Fora de escopo

- Enviar um arquivo do computador do operador para o armazenamento.
- Mover disco entre armazenamentos e trocar o barramento de um disco.
- Trocar a mídia do leitor de CD e a ordem de boot.
- Cloud-init, TPM e passagem de dispositivos.
- Console, redes do nó, cluster, usuários e firewall do Proxmox.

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
  contexto de um agente; URL com usuário e senha é recusada.
- PR-005: os testes usam transporte falso; nenhum teste chama um servidor
  Proxmox real, baixa arquivo nem roda \`pvesh\`.
- PR-006: código, mensagens da CLI e identificadores em inglês; textos da
  TUI e da web pelos arquivos de i18n existentes.

### 5. Histórias de usuário

#### US-001 — Trazer e apagar imagens (P1)

Como operador, quero baixar uma ISO ou um template e apagar o que não uso,
para preparar o armazenamento antes de criar máquinas.

**Por que P1**: sem imagem no armazenamento a criação da spec 0094 não tem
de onde partir.
**Teste independente**: \`image catalog --json\` trazer o catálogo e
\`image download ... --yes\` enviar o download e esperar a tarefa.
**Requisitos**: FR-001, FR-002, FR-003, NFR-001, NFR-002

#### US-002 — Acrescentar e remover discos (P1)

Como operador, quero dar um disco a mais a uma máquina e tirar um disco que
sobrou, para separar dados do sistema.

**Por que P1**: disco de dados é o ajuste mais comum depois da criação.
**Teste independente**: \`guest disk add 100 --storage local-lvm --size 50
--yes\` enviar \`scsi1\` e \`guest disk remove 100 --disk scsi0\` recusar o
disco de boot.
**Requisitos**: FR-004, FR-005, NFR-001, NFR-002

#### US-003 — Ligar a máquina em outra rede (P2)

Como operador, quero acrescentar, alterar e remover placas de rede, para
pôr a máquina em outra bridge ou em outra VLAN.

**Por que P2**: é um ajuste sobre máquinas que já existem.
**Teste independente**: \`guest nic set 100 --nic net0 --bridge vmbr1 --yes\`
enviar a placa com o mesmo MAC.
**Requisitos**: FR-006, NFR-001

#### US-004 — Operar pela TUI, pela web e pelo MCP (P1)

Como operador, quero as mesmas ações na TUI, na web e no MCP, para que eu
ou um agente trabalhe de onde estiver.

**Por que P1**: a paridade é regra do projeto.
**Teste independente**: as quatro tools novas aparecem no MCP e a seção
Imagens aparece na web e na aba Proxmox da TUI.
**Requisitos**: FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-002, NFR-003

### 6. Cenários BDD de aceite

${acs}
### 7. Requisitos

#### Funcionais

${Object.entries(FR).map(([k, v]) => `- **${k}**: ${v}`).join("\n")}

#### Não funcionais

${Object.entries(NFR).map(([k, v]) => `- **${k}**: ${v}`).join("\n")}

#### Erros e casos-limite

- Catálogo vazio: o nó nunca rodou \`pveam update\`; a leitura devolve lista
  vazia e a mensagem explica.
- Download grande: a tarefa pode passar de meia hora; o prazo é opção e a
  tarefa continua no Proxmox quando ele vence.
- Disco destacado vira \`unusedN\`; o número é o primeiro livre e é lido da
  configuração depois do destaque.
- VM ligada: disco e placa novos entram a quente quando o hotplug permite;
  o plano avisa que a mudança pode ficar pendente até reiniciar.
- Contêiner ligado: ponto de montagem novo entra a quente; remover pede o
  contêiner desligado em alguns armazenamentos, e a recusa do Proxmox chega
  inteira.
- Alterar a placa pela qual o operador chega à máquina pode cortar o acesso:
  o plano avisa.
- Token sem \`Datastore.AllocateTemplate\`, \`Datastore.AllocateSpace\`,
  \`Datastore.Audit\`, \`Sys.Audit\`, \`Sys.AccessNetwork\`, \`VM.Config.Disk\`,
  \`VM.Config.Network\` ou \`SDN.Use\`: a ação falha com a permissão que falta.

## Ato II — Projetar e provar

### 8. Plano técnico

#### Especialistas

Não se aplica: um subagente de código por lote, com revisão do orquestrador.

#### Contexto existente

O módulo \`shared/proxmox/\` das specs 0090 a 0094 é a base: transporte com
leitura, criação, alteração e exclusão, conexões, leitura de nós, guests,
armazenamentos, imagens e bridges, espera de tarefa, plano e trava por
conexão.

#### Arquitetura e módulos

- \`shared/proxmox/images.ts\`: catálogo, plano e execução do download e da
  remoção de imagem, usando \`listImages\`, \`requireStorage\`,
  \`withConnectionLock\` e \`waitForTask\`.
- \`shared/proxmox/guest-hardware.ts\`: discos e placas de rede, lendo a
  configuração do guest e as bridges do nó.
- \`shared/commands/proxmox.ts\`: os oito commands novos.

#### Migrations

Nenhuma: a spec não cria nem altera tabela.

#### Models

Sem ORM e sem tabela nova.

#### Controllers e casos de uso

\`shared/service/api/routes/proxmox.ts\` ganha a leitura do catálogo; as
escritas seguem pela rota de operações.

#### Views e experiência

Web: \`ImageSection\`, \`ImageDownloadDialog\`, \`ImageRemoveDialog\`,
\`GuestDiskDialog\` e \`GuestNicDialog\` em \`web/src/modules/proxmox/\`, ligados
em \`ProxmoxPage\` e \`GuestDetailPage\`. TUI: painel e formulários em
\`shared/tui/proxmox-hardware.ts\`, ligados em \`shared/tui/proxmox.ts\`.

#### Queries e repositórios

Nenhuma consulta nova ao \`service.db\`.

#### Jobs e processamento assíncrono

Nenhum job do SetupVibe: o download, a remoção e o disco novo são tarefas
do Proxmox, esperadas pelo command.

#### Estrutura de arquivos

\`\`\`text
shared/proxmox/{images,guest-hardware}.ts
shared/commands/proxmox.ts
shared/service/api/routes/proxmox.ts
shared/mcp/tools.ts, shared/parity.ts
shared/tui/{proxmox,proxmox-hardware}.ts
shared/tests/proxmox-{images,guest-hardware,hardware-api,hardware-mcp}.test.ts
shared/tests/tui-proxmox-hardware.test.ts
web/src/modules/proxmox/{ImageSection,ImageDownloadDialog,ImageRemoveDialog,GuestDiskDialog,GuestNicDialog}.tsx
web/tests/modules/proxmox-hardware.test.tsx
\`\`\`

### 9. Modelo de dados

#### Entidades

Nenhuma tabela nova. Imagens, catálogo, discos e placas vivem no Proxmox e
são lidos a cada chamada.

#### Estados e transições

O download passa por plano, tarefa em andamento e imagem no armazenamento.
O disco removido passa por ligado ao guest, sem uso e apagado.

#### Migração e retenção

Não se aplica: nada é gravado no \`service.db\`.

### 10. Interfaces e contratos

#### Interface para pessoas

Sim: seção Imagens na página do Proxmox, discos e placas de rede no detalhe
do guest, e as mesmas ações na aba Proxmox da TUI.

#### Stack e convenções de interface

As da web atual (React 19, Tailwind 4, componentes de \`web/src/components\`)
e da TUI (\`TUI.md\`, tokens de tema).

#### Telas e responsabilidades

| Tela | Responsabilidade |
| --- | --- |
| \`/proxmox\` | conexões, nós, guests, armazenamento, imagens (com Baixar imagem e Apagar), backups e agendamentos |
| \`/proxmox/:connection/guests/:vmid\` | detalhe do guest, com os discos (Adicionar e Remover) e as placas (Adicionar, Editar e Remover) |
| Aba Proxmox (TUI) | os mesmos dados e ações |

#### Fluxo de informação e navegação

\`/proxmox\` → seção Imagens → Baixar imagem → plano → progresso → a lista
mostra a imagem nova. \`/proxmox\` → linha do guest → detalhe → disco ou
placa → plano → resultado no detalhe.

#### Menus e navegação principal

- **Menu**: barra lateral da web — **Rótulo**: Proxmox — **Destino**:
  \`/proxmox\`, nas edições remote, omarchy, linux e server.
- **Menu**: cabeçalho da seção Imagens — **Rótulo**: Baixar imagem —
  **Destino**: diálogo de download.
- **Menu**: linha da imagem — **Rótulo**: Apagar — **Destino**: diálogo de
  confirmação com o volume digitado.
- **Menu**: discos do detalhe do guest — **Rótulo**: Adicionar disco —
  **Destino**: diálogo de disco.
- **Menu**: linha do disco — **Rótulo**: Remover — **Destino**: diálogo de
  remoção.
- **Menu**: placas do detalhe do guest — **Rótulo**: Adicionar placa —
  **Destino**: diálogo de placa.
- **Menu**: linha da placa — **Rótulo**: Editar e Remover — **Destino**:
  diálogo de placa.
- **Menu**: abas da TUI — **Rótulo**: Proxmox — **Destino**: aba Proxmox.

#### Formulários e ações

Baixar imagem: origem (URL ou Catálogo), nó, armazenamento e, por URL, o
endereço, o nome do arquivo, o tipo e a soma de conferência; pelo catálogo,
o template. Apagar imagem: o volume digitado. Adicionar disco: armazenamento
e tamanho e, em VM, barramento, SSD e descarte; em contêiner, caminho de
montagem e o toggle de entrar no backup. Remover disco: o toggle de apagar
o volume e, com ele, o ID digitado. Placa: bridge, VLAN, firewall e, em VM,
modelo; em contêiner, endereço (DHCP ou fixo com gateway).

#### Composição e disposição

Todas as ações abrem em diálogo, com o resumo do plano antes de confirmar.
A seção Imagens fica depois do armazenamento na página do Proxmox, em lista
de largura inteira. Em 390 px os diálogos ocupam a tela e os campos ficam
empilhados.

#### Blocos React e componentes selecionados

Os já existentes em \`web/src/components\` (diálogo, diálogo de plano das
operações, formulário, toggle, seletor, segmentado, estado vazio) e os do
módulo Proxmox das specs 0091 a 0094 (\`RadioCards\`, \`Meta\`,
\`GuestRemoveDialog\` como modelo da confirmação digitada). Componente novo
ganha story.

#### Estados e acessibilidade

Carregando imagens, catálogo e bridges, sem imagem, catálogo vazio, erro de
leitura, campo inválido, plano, tarefa em andamento, tarefa com falha e
resultado. Ações com nome acessível, foco visível e diálogo com foco preso.

#### Contrato CRUD

- **Operações**: criar, editar, apagar
- As telas usam o mesmo \`PageHeader\` reutilizável.
- **criar**: formulário de criação do download de imagem, do disco e da placa, aberto pelos botões Baixar imagem, Adicionar disco e Adicionar placa — Tarefa: T038
- **editar**: ação de edição da placa que abre o diálogo com os valores atuais, com o botão de atualizar liberado quando algo mudou — Tarefa: T039
- **apagar**: ação de apagar independente, na imagem, no disco e na placa, que confirma a consequência antes de executar — Tarefa: T039

#### Revisão visual durante o desenvolvimento

- A revisão visual ocorre em cada tarefa de interface e no Delivery Gate:
  bordas, espaçamentos, margens, padding e tipografia nos temas \`terminal\`,
  \`night\` e \`day\`, nas larguras 1440, 1024 e 390 da web (Storybook e
  mockup) e nos tamanhos de referência da TUI, com os quadros versionados.
- Registre método, viewport, estados, achados e ajustes na tarefa.

#### APIs expostas

Seção 7, FR-007 e FR-008.

#### APIs externas utilizadas

API REST do Proxmox VE (\`/api2/json\`), pelos caminhos da seção 2.

#### Documentação das APIs consultadas

Documentação pública da API do Proxmox VE, citada na seção 2.

#### Eventos e outros contratos

Nenhum evento novo. As operações usam o registro de operações existente.

### 11. Estratégia TDD

Um teste RED por cenário, com o marcador \`SPECSFY: AC-NNN\`, antes do
código. O transporte é injetado, como nas specs 0090 a 0094: os testes usam
um transporte falso que registra as requisições e devolve respostas
gravadas.

#### Evidência RED-GREEN-REFACTOR

Cada lote registra no relatório o RED observado e o GREEN de cada cenário.

### 12. Plano de testes e rastreabilidade

| Requisito | Cenário BDD | Nível | Arquivo/comando esperado | Evidência |
| --- | --- | --- | --- | --- |
${trace}

### 13. Validações

\`\`\`bash
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 300 bun test ${Object.values(FILES).join(" ")} < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp timeout 900 bun run validate < /dev/null)
(cd setupvibe && TMPDIR=$HOME/.cache/tmp bun run coverage)
(cd setupvibe && bun run docs:coverage)
\`\`\`

#### Gate do Ato I — Definição

Pending.

#### Gate do Ato II — Plano

Pending.

#### Gate do Ato III — Entrega

Pending.

### 14. Tarefas

#### Fase 1 — RED TDD informado pelo BDD

${tdd}
#### Fase 2 — Código, por história

${code}
#### Fase 3 — Documentação e regressão

${tail}
### 15. Ordem de execução

Um lote por vez, com o Claude Opus 5.6 em esforço médio:

1. Lote 1 (núcleo e CLI): T001 a T018 e T032 a T035.
2. Lote 2 (API e MCP): T019 a T024, T036 e T037.
3. Lote 3 (web, mockup e Storybook): T025 a T028 e T038 a T040.
4. Lote 4 (TUI): T029 a T031 e T041.
5. Lote 5 (manuais): T042.

T043 fica com o orquestrador, junto do commit e da release.

## Ato III — Entregar e validar

### 16. Dependências, riscos e suposições

#### Dependências

- Specs 0090 a 0094 (módulo \`shared/proxmox/\`), publicadas até a
  \`v2.0.0-dev.108\`.
- Proxmox VE 8 ou superior para o uso real.

#### Riscos

- Apagar a imagem ou o volume errado → confirmação digitada com o volume ou
  o ID, que \`--yes\` não substitui, e plano com tipo, tamanho e quem usa.
- Tirar o disco de boot ou o disco principal → recusado antes de escrever.
- Cortar a rede da máquina ao alterar ou remover a placa → o plano avisa.
- Baixar de endereço indevido → só \`http\` e \`https\`, sem usuário e senha
  na URL, e quem baixa é o nó do Proxmox, com o privilégio do token.
- Não há servidor Proxmox nos testes → transporte injetado com respostas no
  formato da API; a conferência real fica devida.

#### Suposições

- O token da conexão tem \`Datastore.AllocateTemplate\`,
  \`Datastore.AllocateSpace\`, \`Datastore.Audit\`, \`Sys.Audit\`,
  \`Sys.AccessNetwork\` (download por URL), \`VM.Config.Disk\`,
  \`VM.Config.Network\` e \`SDN.Use\` para o que for usar. A lista vem da
  documentação da API e não foi conferida num servidor; o lote dos manuais
  confere nos fontes públicos do Proxmox.
- O formato das respostas de \`aplinfo\` e de \`download-url\` segue a
  documentação pública; o lote 1 confere e registra o que divergir.

### 17. Decisões

- **DEC-001**: esta spec cobre imagens, discos e placas de rede; cloud-init,
  console, redes do nó, cluster, usuários, firewall e Proxmox Backup Server
  vão para as seguintes — o conjunto inteiro passaria de sessenta tarefas.
- **DEC-002**: a imagem chega por URL ou pelo catálogo, baixada pelo nó; o
  envio de arquivo pelo navegador ou pela CLI fica de fora — passaria
  gigabytes pelo serviço do SetupVibe e pela operação.
- **DEC-003**: sem tabela nova — imagens, catálogo, discos e placas são
  lidos do Proxmox a cada chamada.
- **DEC-004**: remover disco destaca por padrão e guarda o volume;
  \`--destroy\` apaga e pede o ID digitado — apagar dado não tem volta.
- **DEC-005**: apagar imagem pede o volume digitado, como \`backup remove\`.
- **DEC-006**: alterar placa lê o valor atual e troca só o que foi pedido,
  mantendo o MAC — MAC novo muda o endereço dado pelo DHCP.
- **DEC-007**: discos e placas ficam em \`guest disk\` e \`guest nic\`, para os
  dois tipos de guest, como \`guest set\` e \`guest resize\`.
- **DEC-008**: o tamanho do disco é em GiB inteiros, como na spec 0094.

### 18. Definition of Done

- [ ] \`Definition Gate\` está \`Passed\`.
- [ ] \`Plan Gate\` está \`Passed\`.
- [ ] \`Delivery Gate\` está \`Passed\`.
- [ ] Todos os cenários \`AC\` aplicáveis passam.
- [ ] Todos os requisitos possuem evidência de verificação.
- [ ] Todas as tarefas na seção 14 estão concluídas.
- [ ] Testes e checks estáticos disponíveis passam.

## Effort history

| Data | Effort | Motivo |
| --- | --- | --- |
| 2026-12-26 | 9 | Estimativa inicial: amplia o módulo do Proxmox em cinco superfícies, sem tabela nova. |
`;
fs.writeFileSync(out, spec);
